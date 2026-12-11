-- Migración de seguridad, RLS endurecido y sincronización de esquema

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 1. Columnas faltantes en tablas existentes
ALTER TABLE public.usuarios
  ADD COLUMN IF NOT EXISTS push_token text,
  ADD COLUMN IF NOT EXISTS preferencias_notificaciones jsonb NOT NULL DEFAULT '{"nuevosGastos": true, "pagosReportados": true, "recordatorios": true}'::jsonb;

ALTER TABLE public.eventos
  ADD COLUMN IF NOT EXISTS google_event_id text;

-- 2. Tabla privada para tokens OAuth de Google (solo service_role / Edge Functions)
CREATE TABLE IF NOT EXISTS public.usuario_google_tokens (
  usuario_id uuid PRIMARY KEY REFERENCES public.usuarios(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  refresh_token text,
  actualizado_en timestamptz DEFAULT now()
);

ALTER TABLE public.usuario_google_tokens ENABLE ROW LEVEL SECURITY;

-- 3. Funciones auxiliares SECURITY DEFINER
CREATE OR REPLACE FUNCTION public.es_participante_evento(p_evento_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.participantes_evento pe
    JOIN public.contactos c ON c.id = pe.contacto_id
    WHERE pe.evento_id = p_evento_id
      AND c.referencia_usuario_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.es_creador_evento(p_evento_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.eventos e
    WHERE e.id = p_evento_id
      AND e.creador_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.es_admin_evento(p_evento_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT public.es_creador_evento(p_evento_id)
    OR EXISTS (
      SELECT 1
      FROM public.participantes_evento pe
      JOIN public.contactos c ON c.id = pe.contacto_id
      WHERE pe.evento_id = p_evento_id
        AND pe.rol = 'administrador'
        AND c.referencia_usuario_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.evento_esta_abierto(p_evento_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.eventos e
    WHERE e.id = p_evento_id
      AND e.estado = 'abierto'
  );
$$;

CREATE OR REPLACE FUNCTION public.obtener_creador_evento(p_evento_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT e.creador_id
  FROM public.eventos e
  WHERE e.id = p_evento_id;
$$;

-- 4. RPCs seguras para reemplazar lecturas directas a public.usuarios
CREATE OR REPLACE FUNCTION public.buscar_usuario_por_telefono(p_telefono text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_usuario_id uuid;
BEGIN
  IF auth.uid() IS NULL OR p_telefono IS NULL OR btrim(p_telefono) = '' THEN
    RETURN NULL;
  END IF;

  SELECT u.id INTO v_usuario_id
  FROM public.usuarios u
  WHERE u.telefono = btrim(p_telefono)
  LIMIT 1;

  RETURN v_usuario_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.obtener_perfiles_publicos(p_usuario_ids uuid[])
RETURNS TABLE (
  id uuid,
  nombre text,
  foto_url text,
  email text
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT u.id, u.nombre, u.foto_url, u.email
  FROM public.usuarios u
  WHERE auth.uid() IS NOT NULL
    AND u.id = ANY(p_usuario_ids)
    AND (
      u.id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.contactos c
        WHERE c.usuario_id = auth.uid()
          AND c.referencia_usuario_id = u.id
      )
      OR EXISTS (
        SELECT 1
        FROM public.participantes_evento pe_yo
        JOIN public.contactos c_yo ON c_yo.id = pe_yo.contacto_id
        JOIN public.participantes_evento pe_otro ON pe_otro.evento_id = pe_yo.evento_id
        JOIN public.contactos c_otro ON c_otro.id = pe_otro.contacto_id
        WHERE c_yo.referencia_usuario_id = auth.uid()
          AND c_otro.referencia_usuario_id = u.id
      )
      OR EXISTS (
        SELECT 1
        FROM public.eventos ev
        JOIN public.participantes_evento pe ON pe.evento_id = ev.id
        JOIN public.contactos c ON c.id = pe.contacto_id
        WHERE ev.creador_id = auth.uid()
          AND c.referencia_usuario_id = u.id
      )
      OR EXISTS (
        SELECT 1
        FROM public.eventos ev
        JOIN public.participantes_evento pe ON pe.evento_id = ev.id
        JOIN public.contactos c ON c.id = pe.contacto_id
        WHERE ev.creador_id = u.id
          AND c.referencia_usuario_id = auth.uid()
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.verificar_duplicados(p_email text, p_telefono text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_email_existe boolean := false;
  v_telefono_existe boolean := false;
BEGIN
  IF p_email IS NOT NULL AND btrim(p_email) <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.usuarios WHERE lower(email) = lower(btrim(p_email))
    ) INTO v_email_existe;
  END IF;

  IF p_telefono IS NOT NULL AND btrim(p_telefono) <> '' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.usuarios WHERE telefono = btrim(p_telefono)
    ) INTO v_telefono_existe;
  END IF;

  RETURN jsonb_build_object(
    'email_existe', v_email_existe,
    'telefono_existe', v_telefono_existe
  );
END;
$$;

-- 5. RPC atómica para crear gastos
CREATE OR REPLACE FUNCTION public.crear_gasto_atomico(
  p_evento_id uuid,
  p_descripcion text,
  p_categoria text,
  p_monto_total numeric,
  p_fecha timestamptz,
  p_tipo_division public.tipo_division,
  p_pagadores jsonb,
  p_consumidores jsonb
)
RETURNS public.gastos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gasto public.gastos;
  v_suma_pagadores numeric := 0;
  v_suma_consumidores numeric := 0;
  v_count_pagadores int := 0;
  v_count_consumidores int := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario no autenticado';
  END IF;

  IF NOT (public.es_participante_evento(p_evento_id) OR public.es_creador_evento(p_evento_id)) THEN
    RAISE EXCEPTION 'No tienes permiso para registrar gastos en este evento';
  END IF;

  IF NOT public.evento_esta_abierto(p_evento_id) THEN
    RAISE EXCEPTION 'El evento esta finalizado. Reabrelo para hacer cambios.';
  END IF;

  IF p_monto_total IS NULL OR p_monto_total <= 0 THEN
    RAISE EXCEPTION 'El monto total debe ser mayor a cero';
  END IF;

  SELECT COALESCE(SUM((elem->>'monto_aportado')::numeric), 0), COUNT(*)
  INTO v_suma_pagadores, v_count_pagadores
  FROM jsonb_array_elements(COALESCE(p_pagadores, '[]'::jsonb)) AS elem;

  IF v_count_pagadores = 0 OR v_suma_pagadores <= 0 THEN
    RAISE EXCEPTION 'Debe haber al menos un pagador con aporte mayor a cero';
  END IF;

  IF ABS(v_suma_pagadores - p_monto_total) > 1 THEN
    RAISE EXCEPTION 'La suma de aportes no coincide con el monto total';
  END IF;

  SELECT COALESCE(SUM((elem->>'parte')::numeric), 0), COUNT(*)
  INTO v_suma_consumidores, v_count_consumidores
  FROM jsonb_array_elements(COALESCE(p_consumidores, '[]'::jsonb)) AS elem;

  IF v_count_consumidores = 0 OR v_suma_consumidores <= 0 THEN
    RAISE EXCEPTION 'Debe haber al menos un consumidor con parte mayor a cero';
  END IF;

  IF ABS(v_suma_consumidores - p_monto_total) > 1 THEN
    RAISE EXCEPTION 'La suma de partes no coincide con el monto total';
  END IF;

  INSERT INTO public.gastos (
    evento_id,
    descripcion,
    categoria,
    monto_total,
    fecha,
    tipo_division
  )
  VALUES (
    p_evento_id,
    btrim(p_descripcion),
    NULLIF(btrim(COALESCE(p_categoria, '')), ''),
    p_monto_total,
    COALESCE(p_fecha, now()),
    p_tipo_division
  )
  RETURNING * INTO v_gasto;

  INSERT INTO public.gastos_pagadores (gasto_id, contacto_id, monto_aportado)
  SELECT
    v_gasto.id,
    (elem->>'contacto_id')::uuid,
    (elem->>'monto_aportado')::numeric
  FROM jsonb_array_elements(p_pagadores) AS elem;

  INSERT INTO public.gastos_consumidores (gasto_id, contacto_id, parte)
  SELECT
    v_gasto.id,
    (elem->>'contacto_id')::uuid,
    (elem->>'parte')::numeric
  FROM jsonb_array_elements(p_consumidores) AS elem;

  RETURN v_gasto;
END;
$$;

-- 6. RPC segura para crear notificaciones respetando preferencias
CREATE OR REPLACE FUNCTION public.crear_notificacion_evento(
  p_evento_id uuid,
  p_tipo text,
  p_titulo text,
  p_cuerpo text DEFAULT NULL,
  p_usuario_ids uuid[] DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_destinatarios uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario no autenticado';
  END IF;

  IF NOT (public.es_participante_evento(p_evento_id) OR public.es_creador_evento(p_evento_id)) THEN
    RAISE EXCEPTION 'No tienes permiso para notificar en este evento';
  END IF;

  IF p_usuario_ids IS NOT NULL THEN
    v_destinatarios := p_usuario_ids;
  ELSE
    SELECT ARRAY(
      SELECT DISTINCT uid FROM (
        SELECT e.creador_id AS uid
        FROM public.eventos e
        WHERE e.id = p_evento_id
        UNION
        SELECT c.referencia_usuario_id AS uid
        FROM public.participantes_evento pe
        JOIN public.contactos c ON c.id = pe.contacto_id
        WHERE pe.evento_id = p_evento_id
          AND c.referencia_usuario_id IS NOT NULL
      ) sub
      WHERE uid IS NOT NULL
    ) INTO v_destinatarios;
  END IF;

  IF v_destinatarios IS NULL OR array_length(v_destinatarios, 1) IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.notificaciones (usuario_id, evento_id, tipo, titulo, cuerpo)
  SELECT
    u.id,
    p_evento_id,
    p_tipo,
    p_titulo,
    p_cuerpo
  FROM public.usuarios u
  WHERE u.id = ANY(v_destinatarios)
    AND (
      (p_tipo = 'gasto_creado' AND COALESCE((u.preferencias_notificaciones->>'nuevosGastos')::boolean, true))
      OR (p_tipo IN ('pago_reportado', 'pago_confirmado', 'pago_devuelto') AND COALESCE((u.preferencias_notificaciones->>'pagosReportados')::boolean, true))
      OR (p_tipo IN ('recordatorio_manual', 'recordatorio_automatico') AND COALESCE((u.preferencias_notificaciones->>'recordatorios')::boolean, true))
      OR (p_tipo NOT IN ('gasto_creado', 'pago_reportado', 'pago_confirmado', 'pago_devuelto', 'recordatorio_manual', 'recordatorio_automatico'))
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.salir_de_evento(
  p_evento_id uuid,
  p_contacto_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nombre text;
  v_eliminados int := 0;
  v_destinatarios uuid[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario no autenticado';
  END IF;

  IF NOT public.evento_esta_abierto(p_evento_id) THEN
    RAISE EXCEPTION 'El evento esta finalizado. Reabrelo para hacer cambios.';
  END IF;

  SELECT c.nombre
  INTO v_nombre
  FROM public.contactos c
  WHERE c.id = p_contacto_id
    AND c.referencia_usuario_id = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No tienes permiso para salir con este contacto.';
  END IF;

  DELETE FROM public.participantes_evento
  WHERE evento_id = p_evento_id
    AND contacto_id = p_contacto_id;

  GET DIAGNOSTICS v_eliminados = ROW_COUNT;

  IF v_eliminados = 0 THEN
    RAISE EXCEPTION 'No se pudo salir del evento.';
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT uid FROM (
      SELECT e.creador_id AS uid
      FROM public.eventos e
      WHERE e.id = p_evento_id
      UNION
      SELECT c.referencia_usuario_id AS uid
      FROM public.participantes_evento pe
      JOIN public.contactos c ON c.id = pe.contacto_id
      WHERE pe.evento_id = p_evento_id
        AND c.referencia_usuario_id IS NOT NULL
    ) sub
    WHERE uid IS NOT NULL
  ) INTO v_destinatarios;

  IF v_destinatarios IS NOT NULL AND array_length(v_destinatarios, 1) IS NOT NULL THEN
    INSERT INTO public.notificaciones (usuario_id, evento_id, tipo, titulo, cuerpo)
    SELECT
      uid,
      p_evento_id,
      'participante_salio',
      'Participante salió del evento',
      COALESCE(v_nombre, 'Un participante') || ' salió del evento.'
    FROM unnest(v_destinatarios) AS uid;
  END IF;
END;
$$;

-- 7. Endurecimiento de políticas RLS

-- usuarios
DROP POLICY IF EXISTS "usuarios: buscar por telefono" ON public.usuarios;

-- datos_bancarios
DROP POLICY IF EXISTS "datos_bancarios: acreedor puede leer" ON public.datos_bancarios;
DROP POLICY IF EXISTS "datos_bancarios: deudor puede leer" ON public.datos_bancarios;
CREATE POLICY "datos_bancarios: deudor puede leer" ON public.datos_bancarios
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.pagos p
      JOIN public.contactos c_deudor ON c_deudor.id = p.deudor_id
      JOIN public.contactos c_acreedor ON c_acreedor.id = p.acreedor_id
      WHERE c_deudor.referencia_usuario_id = auth.uid()
        AND c_acreedor.referencia_usuario_id = datos_bancarios.usuario_id
        AND p.estado <> 'saldado'
    )
  );

-- eventos
DROP POLICY IF EXISTS "eventos: creador gestiona" ON public.eventos;
DROP POLICY IF EXISTS "eventos: creador inserta" ON public.eventos;
DROP POLICY IF EXISTS "eventos: creador o admin actualiza" ON public.eventos;
DROP POLICY IF EXISTS "eventos: creador elimina" ON public.eventos;

CREATE POLICY "eventos: creador inserta" ON public.eventos
  FOR INSERT WITH CHECK (auth.uid() = creador_id);

CREATE POLICY "eventos: creador o admin actualiza" ON public.eventos
  FOR UPDATE USING (
    auth.uid() = creador_id
    OR (public.es_admin_evento(id) AND estado = 'abierto')
  )
  WITH CHECK (
    auth.uid() = creador_id
    OR (
      public.es_admin_evento(id)
      AND estado = 'abierto'
      AND creador_id = public.obtener_creador_evento(id)
    )
  );

CREATE POLICY "eventos: creador elimina" ON public.eventos
  FOR DELETE USING (auth.uid() = creador_id);

-- participantes_evento
DROP POLICY IF EXISTS "participantes_evento: participantes leen" ON public.participantes_evento;
DROP POLICY IF EXISTS "participantes_evento: creador gestiona" ON public.participantes_evento;
DROP POLICY IF EXISTS "participantes_evento: admin inserta" ON public.participantes_evento;
DROP POLICY IF EXISTS "participantes_evento: creador actualiza rol" ON public.participantes_evento;
DROP POLICY IF EXISTS "participantes_evento: admin o propio sale" ON public.participantes_evento;

CREATE POLICY "participantes_evento: participantes leen" ON public.participantes_evento
  FOR SELECT USING (
    public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id)
  );

CREATE POLICY "participantes_evento: admin inserta" ON public.participantes_evento
  FOR INSERT WITH CHECK (
    public.es_admin_evento(evento_id) AND public.evento_esta_abierto(evento_id)
  );

CREATE POLICY "participantes_evento: creador actualiza rol" ON public.participantes_evento
  FOR UPDATE USING (
    public.es_creador_evento(evento_id) AND public.evento_esta_abierto(evento_id)
  );

CREATE POLICY "participantes_evento: admin o propio sale" ON public.participantes_evento
  FOR DELETE USING (
    public.evento_esta_abierto(evento_id)
    AND (
      public.es_admin_evento(evento_id)
      OR EXISTS (
        SELECT 1
        FROM public.contactos c
        WHERE c.id = contacto_id
          AND c.referencia_usuario_id = auth.uid()
      )
    )
  );

-- gastos
DROP POLICY IF EXISTS "gastos: participantes gestionan" ON public.gastos;
DROP POLICY IF EXISTS "gastos: participantes leen" ON public.gastos;
DROP POLICY IF EXISTS "gastos: participantes insertan" ON public.gastos;
DROP POLICY IF EXISTS "gastos: participantes actualizan" ON public.gastos;
DROP POLICY IF EXISTS "gastos: participantes eliminan" ON public.gastos;

CREATE POLICY "gastos: participantes leen" ON public.gastos
  FOR SELECT USING (
    public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id)
  );

CREATE POLICY "gastos: participantes insertan" ON public.gastos
  FOR INSERT WITH CHECK (
    (public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id))
    AND public.evento_esta_abierto(evento_id)
  );

CREATE POLICY "gastos: participantes actualizan" ON public.gastos
  FOR UPDATE USING (
    (public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id))
    AND public.evento_esta_abierto(evento_id)
  );

CREATE POLICY "gastos: participantes eliminan" ON public.gastos
  FOR DELETE USING (
    (public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id))
    AND public.evento_esta_abierto(evento_id)
  );

-- gastos_pagadores
DROP POLICY IF EXISTS "gastos_pagadores: participantes gestionan" ON public.gastos_pagadores;
DROP POLICY IF EXISTS "gastos_pagadores: participantes leen" ON public.gastos_pagadores;
DROP POLICY IF EXISTS "gastos_pagadores: participantes modifican" ON public.gastos_pagadores;

CREATE POLICY "gastos_pagadores: participantes leen" ON public.gastos_pagadores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.gastos g
      WHERE g.id = gasto_id
        AND (public.es_participante_evento(g.evento_id) OR public.es_creador_evento(g.evento_id))
    )
  );

CREATE POLICY "gastos_pagadores: participantes modifican" ON public.gastos_pagadores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.gastos g
      WHERE g.id = gasto_id
        AND (public.es_participante_evento(g.evento_id) OR public.es_creador_evento(g.evento_id))
        AND public.evento_esta_abierto(g.evento_id)
    )
  );

-- gastos_consumidores
DROP POLICY IF EXISTS "gastos_consumidores: participantes gestionan" ON public.gastos_consumidores;
DROP POLICY IF EXISTS "gastos_consumidores: participantes leen" ON public.gastos_consumidores;
DROP POLICY IF EXISTS "gastos_consumidores: participantes modifican" ON public.gastos_consumidores;

CREATE POLICY "gastos_consumidores: participantes leen" ON public.gastos_consumidores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.gastos g
      WHERE g.id = gasto_id
        AND (public.es_participante_evento(g.evento_id) OR public.es_creador_evento(g.evento_id))
    )
  );

CREATE POLICY "gastos_consumidores: participantes modifican" ON public.gastos_consumidores
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.gastos g
      WHERE g.id = gasto_id
        AND (public.es_participante_evento(g.evento_id) OR public.es_creador_evento(g.evento_id))
        AND public.evento_esta_abierto(g.evento_id)
    )
  );

-- pagos
DROP POLICY IF EXISTS "pagos: participantes gestionan" ON public.pagos;
DROP POLICY IF EXISTS "pagos: participantes leen" ON public.pagos;
DROP POLICY IF EXISTS "pagos: deudor reporta" ON public.pagos;
DROP POLICY IF EXISTS "pagos: acreedor confirma o devuelve" ON public.pagos;

CREATE POLICY "pagos: participantes leen" ON public.pagos
  FOR SELECT USING (
    public.es_participante_evento(evento_id) OR public.es_creador_evento(evento_id)
  );

CREATE POLICY "pagos: deudor reporta" ON public.pagos
  FOR INSERT WITH CHECK (
    estado = 'reportado'
    AND (
      EXISTS (
        SELECT 1 FROM public.contactos c
        WHERE c.id = deudor_id
          AND c.referencia_usuario_id = auth.uid()
      )
      OR (
        public.es_creador_evento(evento_id)
        AND EXISTS (
          SELECT 1 FROM public.contactos c
          WHERE c.id = deudor_id
            AND c.referencia_usuario_id IS NULL
        )
      )
    )
  );

CREATE POLICY "pagos: acreedor confirma o devuelve" ON public.pagos
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.contactos c
      WHERE c.id = acreedor_id
        AND c.referencia_usuario_id = auth.uid()
    )
    OR (
      public.es_creador_evento(evento_id)
      AND EXISTS (
        SELECT 1 FROM public.contactos c
        WHERE c.id = acreedor_id
          AND c.referencia_usuario_id IS NULL
      )
    )
  )
  WITH CHECK (estado IN ('pendiente', 'saldado'));

-- comprobantes
DROP POLICY IF EXISTS "comprobantes: participantes crean" ON public.comprobantes;
CREATE POLICY "comprobantes: participantes crean" ON public.comprobantes
  FOR INSERT WITH CHECK (
    (
      gasto_id IS NOT NULL
      AND pago_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.gastos g
        WHERE g.id = gasto_id
          AND (public.es_participante_evento(g.evento_id) OR public.es_creador_evento(g.evento_id))
          AND public.evento_esta_abierto(g.evento_id)
      )
    )
    OR
    (
      pago_id IS NOT NULL
      AND gasto_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.pagos p
        WHERE p.id = pago_id
          AND (public.es_participante_evento(p.evento_id) OR public.es_creador_evento(p.evento_id))
      )
    )
  );

-- notificaciones
DROP POLICY IF EXISTS "notificaciones: usuario propio" ON public.notificaciones;
DROP POLICY IF EXISTS "notificaciones: usuario lee" ON public.notificaciones;
DROP POLICY IF EXISTS "notificaciones: usuario actualiza" ON public.notificaciones;

CREATE POLICY "notificaciones: usuario lee" ON public.notificaciones
  FOR SELECT USING (auth.uid() = usuario_id);

CREATE POLICY "notificaciones: usuario actualiza" ON public.notificaciones
  FOR UPDATE USING (auth.uid() = usuario_id);

-- storage: avatars
DROP POLICY IF EXISTS "avatars storage: usuarios autenticados suben su foto" ON storage.objects;
CREATE POLICY "avatars storage: usuarios autenticados suben su foto"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- 8. Trigger push notifications respetando preferencias y tipo jsonb
CREATE OR REPLACE FUNCTION public.enviar_notificacion_push_expo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_push_token text;
  v_prefs jsonb;
  v_habilitado boolean := true;
BEGIN
  SELECT push_token, preferencias_notificaciones
  INTO v_push_token, v_prefs
  FROM public.usuarios
  WHERE id = NEW.usuario_id;

  IF NEW.tipo = 'gasto_creado' THEN
    v_habilitado := COALESCE((v_prefs->>'nuevosGastos')::boolean, true);
  ELSIF NEW.tipo IN ('pago_reportado', 'pago_confirmado', 'pago_devuelto') THEN
    v_habilitado := COALESCE((v_prefs->>'pagosReportados')::boolean, true);
  ELSIF NEW.tipo IN ('recordatorio_manual', 'recordatorio_automatico') THEN
    v_habilitado := COALESCE((v_prefs->>'recordatorios')::boolean, true);
  END IF;

  IF v_habilitado AND v_push_token IS NOT NULL AND v_push_token LIKE 'ExponentPushToken%' THEN
    PERFORM net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', v_push_token,
        'title', NEW.titulo,
        'body', COALESCE(NEW.cuerpo, ''),
        'sound', 'default',
        'data', jsonb_build_object('eventoId', NEW.evento_id)
      )
    );
  END IF;

  RETURN NEW;
END;
$$;

-- 9. Cron job con deduplicación y preferencias
DO $$
BEGIN
  PERFORM cron.unschedule('recordatorio_deudas_3_dias');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

SELECT cron.schedule('recordatorio_deudas_3_dias', '0 12 * * *', $$
  WITH consumos AS (
    SELECT g.evento_id, gc.contacto_id, SUM(gc.parte) AS total_consumido, MIN(g.fecha) AS fecha_gasto_mas_antiguo
    FROM public.gastos g
    JOIN public.gastos_consumidores gc ON g.id = gc.gasto_id
    GROUP BY g.evento_id, gc.contacto_id
  ),
  aportes AS (
    SELECT g.evento_id, gp.contacto_id, SUM(gp.monto_aportado) AS total_aportado
    FROM public.gastos g
    JOIN public.gastos_pagadores gp ON g.id = gp.gasto_id
    GROUP BY g.evento_id, gp.contacto_id
  ),
  pagos_enviados AS (
    SELECT evento_id, deudor_id AS contacto_id, SUM(monto) AS total_pagado
    FROM public.pagos
    WHERE estado IN ('reportado', 'saldado')
    GROUP BY evento_id, deudor_id
  ),
  pagos_recibidos AS (
    SELECT evento_id, acreedor_id AS contacto_id, SUM(monto) AS total_recibido
    FROM public.pagos
    WHERE estado IN ('reportado', 'saldado')
    GROUP BY evento_id, acreedor_id
  ),
  balances AS (
    SELECT
      c.evento_id,
      c.contacto_id,
      c.fecha_gasto_mas_antiguo,
      COALESCE(a.total_aportado, 0) - COALESCE(c.total_consumido, 0) + COALESCE(pe.total_pagado, 0) - COALESCE(pr.total_recibido, 0) AS balance_neto
    FROM consumos c
    LEFT JOIN aportes a ON c.evento_id = a.evento_id AND c.contacto_id = a.contacto_id
    LEFT JOIN pagos_enviados pe ON c.evento_id = pe.evento_id AND c.contacto_id = pe.contacto_id
    LEFT JOIN pagos_recibidos pr ON c.evento_id = pr.evento_id AND c.contacto_id = pr.contacto_id
  )
  INSERT INTO public.notificaciones (usuario_id, evento_id, tipo, titulo, cuerpo)
  SELECT
    cont.referencia_usuario_id,
    b.evento_id,
    'recordatorio_automatico',
    '¡Tienes saldos pendientes!',
    'Tienes una deuda de $' || ROUND(ABS(b.balance_neto)) || ' originada hace más de 3 días en el evento "' || ev.titulo || '". Por favor, ponte al día.'
  FROM balances b
  JOIN public.contactos cont ON b.contacto_id = cont.id
  JOIN public.eventos ev ON b.evento_id = ev.id
  JOIN public.usuarios u ON u.id = cont.referencia_usuario_id
  WHERE b.balance_neto < -1
    AND b.fecha_gasto_mas_antiguo < NOW() - INTERVAL '3 days'
    AND ev.estado = 'abierto'
    AND cont.referencia_usuario_id IS NOT NULL
    AND COALESCE((u.preferencias_notificaciones->>'recordatorios')::boolean, true) = true
    AND NOT EXISTS (
      SELECT 1
      FROM public.notificaciones n
      WHERE n.usuario_id = cont.referencia_usuario_id
        AND n.evento_id = b.evento_id
        AND n.tipo = 'recordatorio_automatico'
        AND n.creado_en > NOW() - INTERVAL '3 days'
    );
$$);
