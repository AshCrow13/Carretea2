-- extensiones requeridas
CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- tipos enum
CREATE TYPE tipo_division AS ENUM ('equitativo', 'porcentual', 'montos_exactos', 'por_cuotas');
create type estado_evento as enum ('abierto', 'finalizado');
create type estado_pago as enum ('pendiente', 'reportado', 'saldado');

-- tablas
create table usuarios (
    id uuid primary key references auth.users(id) on delete cascade,
    email text not null unique,
    nombre text not null,
    telefono text unique,
    foto_url text,
    push_token text,
    preferencias_notificaciones jsonb not null default '{"nuevosGastos": true, "pagosReportados": true, "recordatorios": true}'::jsonb,
    creado_en timestamptz default now()
);

create table usuario_google_tokens (
    usuario_id uuid primary key references usuarios(id) on delete cascade,
    access_token text not null,
    refresh_token text,
    actualizado_en timestamptz default now()
);

create table datos_bancarios (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null unique references usuarios(id) on delete cascade,
    banco text not null,
    tipo_cuenta text not null,
    numero_cuenta text not null,
    rut text not null,
    creado_en timestamptz default now()
);

create table contactos (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios(id) on delete cascade,
    referencia_usuario_id uuid references usuarios(id) on delete set null,
    nombre text not null,
    telefono text,
    es_temporal boolean default false,
    creado_en timestamptz default now()
);

create table grupos_contacto (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios(id) on delete cascade,
    nombre text not null
);

create table contactos_grupos (
    contacto_id uuid references contactos(id) on delete cascade,
    grupo_id uuid references grupos_contacto(id) on delete cascade,
    primary key (contacto_id, grupo_id)
);

create table eventos (
    id uuid primary key default gen_random_uuid(),
    creador_id uuid not null references usuarios(id) on delete cascade,
    titulo text not null,
    descripcion text,
    ubicacion text,
    fecha_evento timestamptz not null,
    estado estado_evento default 'abierto',
    google_event_id text,
    creado_en timestamptz default now()
);

create table participantes_evento (
    evento_id uuid references eventos(id) on delete cascade,
    contacto_id uuid references contactos(id) on delete cascade,
    rol text default 'participante',
    primary key (evento_id, contacto_id)
);

create table gastos (
    id uuid primary key default gen_random_uuid(),
    evento_id uuid not null references eventos(id) on delete cascade,
    descripcion text not null,
    categoria text,
    monto_total numeric(12, 2) not null check (monto_total > 0),
    fecha timestamptz default now(),
    tipo_division tipo_division not null
);

create table gastos_pagadores (
    gasto_id uuid references gastos(id) on delete cascade,
    contacto_id uuid references contactos(id) on delete cascade,
    monto_aportado numeric(12, 2) not null check (monto_aportado > 0),
    primary key (gasto_id, contacto_id)
);

create table gastos_consumidores (
    gasto_id uuid references gastos(id) on delete cascade,
    contacto_id uuid references contactos(id) on delete cascade,
    parte numeric(12, 4) not null check (parte > 0),
    primary key (gasto_id, contacto_id)
);

create table pagos (
    id uuid primary key default gen_random_uuid(),
    evento_id uuid not null references eventos(id) on delete cascade,
    deudor_id uuid not null references contactos(id) on delete cascade,
    acreedor_id uuid not null references contactos(id) on delete cascade,
    monto numeric(12, 2) not null check (monto > 0),
    estado estado_pago default 'pendiente',
    confirmado_en timestamptz,
    creado_en timestamptz default now()
);

create table comprobantes (
    id uuid primary key default gen_random_uuid(),
    gasto_id uuid references gastos(id) on delete cascade,
    pago_id uuid references pagos(id) on delete cascade,
    storage_path text not null,
    mime_type text not null,
    creado_en timestamptz default now(),
    constraint comprobantes_origen_unico_check check (
        (gasto_id is not null and pago_id is null)
        or
        (gasto_id is null and pago_id is not null)
    )
);

create table log_auditoria (
    id uuid primary key default gen_random_uuid(),
    evento_id uuid references eventos(id) on delete cascade,
    usuario_id uuid references usuarios(id) on delete set null,
    accion text not null,
    payload jsonb,
    timestamp timestamptz default now()
);

create table notificaciones (
    id uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios(id) on delete cascade,
    evento_id uuid references eventos(id) on delete cascade,
    tipo text not null,
    titulo text not null,
    cuerpo text,
    leida boolean default false,
    creado_en timestamptz default now()
);

-- row level security
alter table usuarios enable row level security;
alter table usuario_google_tokens enable row level security;
alter table datos_bancarios enable row level security;
alter table contactos enable row level security;
alter table grupos_contacto enable row level security;
alter table contactos_grupos enable row level security;
alter table eventos enable row level security;
alter table participantes_evento enable row level security;
alter table gastos enable row level security;
alter table gastos_pagadores enable row level security;
alter table gastos_consumidores enable row level security;
alter table pagos enable row level security;
alter table comprobantes enable row level security;
alter table log_auditoria enable row level security;
alter table notificaciones enable row level security;

-- funciones para evitar recursión infinita en RLS
create or replace function es_participante_evento(p_evento_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from participantes_evento pe
    join contactos c on c.id = pe.contacto_id
    where pe.evento_id = p_evento_id
    and c.referencia_usuario_id = auth.uid()
  );
$$;

create or replace function es_creador_evento(p_evento_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from eventos e
    where e.id = p_evento_id and e.creador_id = auth.uid()
  );
$$;

create or replace function es_admin_evento(p_evento_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select es_creador_evento(p_evento_id)
    or exists (
      select 1 from participantes_evento pe
      join contactos c on c.id = pe.contacto_id
      where pe.evento_id = p_evento_id
        and pe.rol = 'administrador'
        and c.referencia_usuario_id = auth.uid()
    );
$$;

create or replace function evento_esta_abierto(p_evento_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from eventos e
    where e.id = p_evento_id and e.estado = 'abierto'
  );
$$;

create or replace function obtener_creador_evento(p_evento_id uuid)
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select e.creador_id from eventos e where e.id = p_evento_id;
$$;

create or replace function es_contacto_de_evento_compartido(p_contacto_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.participantes_evento pe
    where pe.contacto_id = p_contacto_id
      and (
        es_participante_evento(pe.evento_id)
        or es_creador_evento(pe.evento_id)
      )
  );
$$;

create or replace function salir_de_evento(p_evento_id uuid, p_contacto_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nombre text;
  v_eliminados int := 0;
  v_destinatarios uuid[];
begin
  if auth.uid() is null then
    raise exception 'Usuario no autenticado';
  end if;
  if not evento_esta_abierto(p_evento_id) then
    raise exception 'El evento esta finalizado. Reabrelo para hacer cambios.';
  end if;

  select c.nombre into v_nombre
  from public.contactos c
  where c.id = p_contacto_id and c.referencia_usuario_id = auth.uid();

  if not found then
    raise exception 'No tienes permiso para salir con este contacto.';
  end if;

  delete from public.participantes_evento
  where evento_id = p_evento_id and contacto_id = p_contacto_id;

  get diagnostics v_eliminados = row_count;
  if v_eliminados = 0 then
    raise exception 'No se pudo salir del evento.';
  end if;

  select array(
    select distinct uid from (
      select e.creador_id as uid from public.eventos e where e.id = p_evento_id
      union
      select c.referencia_usuario_id as uid
      from public.participantes_evento pe
      join public.contactos c on c.id = pe.contacto_id
      where pe.evento_id = p_evento_id and c.referencia_usuario_id is not null
    ) sub where uid is not null
  ) into v_destinatarios;

  if v_destinatarios is not null and array_length(v_destinatarios, 1) is not null then
    insert into public.notificaciones (usuario_id, evento_id, tipo, titulo, cuerpo)
    select uid, p_evento_id, 'participante_salio', 'Participante salió del evento', coalesce(v_nombre, 'Un participante') || ' salió del evento.'
    from unnest(v_destinatarios) as uid;
  end if;
end;
$$;

create or replace function buscar_usuario_por_telefono(p_telefono text)
returns uuid
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_usuario_id uuid;
begin
  if auth.uid() is null or p_telefono is null or btrim(p_telefono) = '' then
    return null;
  end if;

  select u.id into v_usuario_id
  from public.usuarios u
  where u.telefono = btrim(p_telefono)
  limit 1;

  return v_usuario_id;
end;
$$;

create or replace function obtener_perfiles_publicos(p_usuario_ids uuid[])
returns table (id uuid, nombre text, foto_url text, email text)
language sql
security definer
stable
set search_path = public
as $$
  select u.id, u.nombre, u.foto_url, u.email
  from public.usuarios u
  where auth.uid() is not null
    and u.id = any(p_usuario_ids)
    and (
      u.id = auth.uid()
      or exists (
        select 1 from public.contactos c
        where c.usuario_id = auth.uid() and c.referencia_usuario_id = u.id
      )
      or exists (
        select 1
        from public.participantes_evento pe_yo
        join public.contactos c_yo on c_yo.id = pe_yo.contacto_id
        join public.participantes_evento pe_otro on pe_otro.evento_id = pe_yo.evento_id
        join public.contactos c_otro on c_otro.id = pe_otro.contacto_id
        where c_yo.referencia_usuario_id = auth.uid() and c_otro.referencia_usuario_id = u.id
      )
      or exists (
        select 1
        from public.eventos ev
        join public.participantes_evento pe on pe.evento_id = ev.id
        join public.contactos c on c.id = pe.contacto_id
        where ev.creador_id = auth.uid() and c.referencia_usuario_id = u.id
      )
      or exists (
        select 1
        from public.eventos ev
        join public.participantes_evento pe on pe.evento_id = ev.id
        join public.contactos c on c.id = pe.contacto_id
        where ev.creador_id = u.id and c.referencia_usuario_id = auth.uid()
      )
    );
$$;

create or replace function verificar_duplicados(p_email text, p_telefono text)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_email_existe boolean := false;
  v_telefono_existe boolean := false;
begin
  if p_email is not null and btrim(p_email) <> '' then
    select exists (
      select 1 from public.usuarios where lower(email) = lower(btrim(p_email))
    ) into v_email_existe;
  end if;

  if p_telefono is not null and btrim(p_telefono) <> '' then
    select exists (
      select 1 from public.usuarios where telefono = btrim(p_telefono)
    ) into v_telefono_existe;
  end if;

  return jsonb_build_object(
    'email_existe', v_email_existe,
    'telefono_existe', v_telefono_existe
  );
end;
$$;

create or replace function crear_gasto_atomico(
  p_evento_id uuid,
  p_descripcion text,
  p_categoria text,
  p_monto_total numeric,
  p_fecha timestamptz,
  p_tipo_division public.tipo_division,
  p_pagadores jsonb,
  p_consumidores jsonb
)
returns public.gastos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gasto public.gastos;
  v_suma_pagadores numeric := 0;
  v_suma_consumidores numeric := 0;
  v_count_pagadores int := 0;
  v_count_consumidores int := 0;
begin
  if auth.uid() is null then
    raise exception 'Usuario no autenticado';
  end if;
  if not (es_participante_evento(p_evento_id) or es_creador_evento(p_evento_id)) then
    raise exception 'No tienes permiso para registrar gastos en este evento';
  end if;
  if not evento_esta_abierto(p_evento_id) then
    raise exception 'El evento esta finalizado. Reabrelo para hacer cambios.';
  end if;
  if p_monto_total is null or p_monto_total <= 0 then
    raise exception 'El monto total debe ser mayor a cero';
  end if;

  select coalesce(sum((elem->>'monto_aportado')::numeric), 0), count(*)
  into v_suma_pagadores, v_count_pagadores
  from jsonb_array_elements(coalesce(p_pagadores, '[]'::jsonb)) as elem;

  if v_count_pagadores = 0 or v_suma_pagadores <= 0 then
    raise exception 'Debe haber al menos un pagador con aporte mayor a cero';
  end if;
  if abs(v_suma_pagadores - p_monto_total) > 1 then
    raise exception 'La suma de aportes no coincide con el monto total';
  end if;

  select coalesce(sum((elem->>'parte')::numeric), 0), count(*)
  into v_suma_consumidores, v_count_consumidores
  from jsonb_array_elements(coalesce(p_consumidores, '[]'::jsonb)) as elem;

  if v_count_consumidores = 0 or v_suma_consumidores <= 0 then
    raise exception 'Debe haber al menos un consumidor con parte mayor a cero';
  end if;
  if abs(v_suma_consumidores - p_monto_total) > 1 then
    raise exception 'La suma de partes no coincide con el monto total';
  end if;

  insert into public.gastos (evento_id, descripcion, categoria, monto_total, fecha, tipo_division)
  values (p_evento_id, btrim(p_descripcion), nullif(btrim(coalesce(p_categoria, '')), ''), p_monto_total, coalesce(p_fecha, now()), p_tipo_division)
  returning * into v_gasto;

  insert into public.gastos_pagadores (gasto_id, contacto_id, monto_aportado)
  select v_gasto.id, (elem->>'contacto_id')::uuid, (elem->>'monto_aportado')::numeric
  from jsonb_array_elements(p_pagadores) as elem;

  insert into public.gastos_consumidores (gasto_id, contacto_id, parte)
  select v_gasto.id, (elem->>'contacto_id')::uuid, (elem->>'parte')::numeric
  from jsonb_array_elements(p_consumidores) as elem;

  return v_gasto;
end;
$$;

create or replace function crear_notificacion_evento(
  p_evento_id uuid,
  p_tipo text,
  p_titulo text,
  p_cuerpo text default null,
  p_usuario_ids uuid[] default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_destinatarios uuid[];
begin
  if auth.uid() is null then
    raise exception 'Usuario no autenticado';
  end if;
  if not (es_participante_evento(p_evento_id) or es_creador_evento(p_evento_id)) then
    raise exception 'No tienes permiso para notificar en este evento';
  end if;

  if p_usuario_ids is not null then
    v_destinatarios := p_usuario_ids;
  else
    select array(
      select distinct uid from (
        select e.creador_id as uid from public.eventos e where e.id = p_evento_id
        union
        select c.referencia_usuario_id as uid
        from public.participantes_evento pe
        join public.contactos c on c.id = pe.contacto_id
        where pe.evento_id = p_evento_id and c.referencia_usuario_id is not null
      ) sub where uid is not null
    ) into v_destinatarios;
  end if;

  if v_destinatarios is null or array_length(v_destinatarios, 1) is null then
    return;
  end if;

  insert into public.notificaciones (usuario_id, evento_id, tipo, titulo, cuerpo)
  select u.id, p_evento_id, p_tipo, p_titulo, p_cuerpo
  from public.usuarios u
  where u.id = any(v_destinatarios)
    and (
      (p_tipo = 'gasto_creado' and coalesce((u.preferencias_notificaciones->>'nuevosGastos')::boolean, true))
      or (p_tipo in ('pago_reportado', 'pago_confirmado', 'pago_devuelto') and coalesce((u.preferencias_notificaciones->>'pagosReportados')::boolean, true))
      or (p_tipo in ('recordatorio_manual', 'recordatorio_automatico') and coalesce((u.preferencias_notificaciones->>'recordatorios')::boolean, true))
      or (p_tipo not in ('gasto_creado', 'pago_reportado', 'pago_confirmado', 'pago_devuelto', 'recordatorio_manual', 'recordatorio_automatico'))
    );
end;
$$;

-- usuarios: cada uno ve y edita solo su perfil
create policy "usuarios: ver propio" on usuarios for select using (auth.uid() = id);
create policy "usuarios: editar propio" on usuarios for update using (auth.uid() = id);
create policy "usuarios: insertar propio" on usuarios for insert with check (auth.uid() = id);

-- datos_bancarios: solo el dueño edita; acreedores con deuda activa pueden leer
create policy "datos_bancarios: dueño gestiona" on datos_bancarios
    for all using (auth.uid() = usuario_id);

create policy "datos_bancarios: participantes del evento leen" on datos_bancarios
    for select using (
    exists (
        select 1
        from participantes_evento pe_objetivo
        join contactos c_objetivo on c_objetivo.id = pe_objetivo.contacto_id
        where c_objetivo.referencia_usuario_id = datos_bancarios.usuario_id
        and (
            es_participante_evento(pe_objetivo.evento_id)
            or es_creador_evento(pe_objetivo.evento_id)
        )
    )
    );

create policy "datos_bancarios: deudor puede leer" on datos_bancarios
    for select using (
    exists (
        select 1 from pagos p
        join contactos c_deudor on c_deudor.id = p.deudor_id
        join contactos c_acreedor on c_acreedor.id = p.acreedor_id
        where c_deudor.referencia_usuario_id = auth.uid()
        and c_acreedor.referencia_usuario_id = datos_bancarios.usuario_id
        and p.estado != 'saldado'
    )
    );

-- contactos: el dueño gestiona los suyos; participantes de un evento compartido leen
create policy "contactos: dueño gestiona" on contactos
    for all using (auth.uid() = usuario_id);

create policy "contactos: participantes del evento leen" on contactos
    for select using (
        es_contacto_de_evento_compartido(id)
    );

-- grupos_contacto: el dueño gestiona los suyos
create policy "grupos_contacto: dueño gestiona" on grupos_contacto
    for all using (auth.uid() = usuario_id);

-- contactos_grupos: el dueño del contacto gestiona
create policy "contactos_grupos: dueño gestiona" on contactos_grupos
    for all using (
    exists (
        select 1 from contactos c where c.id = contacto_id and c.usuario_id = auth.uid()
    )
    );

-- eventos: participantes pueden leer; creador puede modificar
create policy "eventos: participantes leen" on eventos
    for select using (
    auth.uid() = creador_id or
    exists (
        select 1 from participantes_evento pe
        join contactos c on c.id = pe.contacto_id
        where pe.evento_id = eventos.id and c.referencia_usuario_id = auth.uid()
    )
    );

create policy "eventos: creador inserta" on eventos
    for insert with check (auth.uid() = creador_id);

create policy "eventos: creador o admin actualiza" on eventos
    for update using (
        auth.uid() = creador_id or (es_admin_evento(id) and estado = 'abierto')
    )
    with check (
        auth.uid() = creador_id
        or (
            es_admin_evento(id)
            and estado = 'abierto'
            and creador_id = obtener_creador_evento(id)
        )
    );

create policy "eventos: creador elimina" on eventos
    for delete using (auth.uid() = creador_id);

-- participantes_evento: participantes del evento pueden leer
create policy "participantes_evento: participantes leen" on participantes_evento
    for select using (
        es_participante_evento(evento_id) or es_creador_evento(evento_id)
    );

create policy "participantes_evento: admin inserta" on participantes_evento
    for insert with check (
        es_admin_evento(evento_id) and evento_esta_abierto(evento_id)
    );

create policy "participantes_evento: creador actualiza rol" on participantes_evento
    for update using (
        es_creador_evento(evento_id) and evento_esta_abierto(evento_id)
    );

create policy "participantes_evento: admin o propio sale" on participantes_evento
    for delete using (
        evento_esta_abierto(evento_id)
        and (
            es_admin_evento(evento_id)
            or exists (
                select 1 from contactos c
                where c.id = contacto_id and c.referencia_usuario_id = auth.uid()
            )
        )
    );

-- gastos_pagadores y gastos_consumidores: igual que gastos (solo eventos abiertos para modificar)
create policy "gastos_pagadores: participantes leen" on gastos_pagadores
    for select using (
    exists (
        select 1 from gastos g
        where g.id = gasto_id and (es_participante_evento(g.evento_id) or es_creador_evento(g.evento_id))
    )
    );

create policy "gastos_pagadores: participantes modifican" on gastos_pagadores
    for all using (
    exists (
        select 1 from gastos g
        where g.id = gasto_id
        and (es_participante_evento(g.evento_id) or es_creador_evento(g.evento_id))
        and evento_esta_abierto(g.evento_id)
    )
    );

create policy "gastos_consumidores: participantes leen" on gastos_consumidores
    for select using (
    exists (
        select 1 from gastos g
        where g.id = gasto_id and (es_participante_evento(g.evento_id) or es_creador_evento(g.evento_id))
    )
    );

create policy "gastos_consumidores: participantes modifican" on gastos_consumidores
    for all using (
    exists (
        select 1 from gastos g
        where g.id = gasto_id
        and (es_participante_evento(g.evento_id) or es_creador_evento(g.evento_id))
        and evento_esta_abierto(g.evento_id)
    )
    );

-- pagos: participantes leen; deudor reporta; acreedor confirma o devuelve
create policy "pagos: participantes leen" on pagos
    for select using (
        es_participante_evento(evento_id) or es_creador_evento(evento_id)
    );

create policy "pagos: deudor reporta" on pagos
    for insert with check (
        estado = 'reportado'
        and (
            exists (select 1 from contactos c where c.id = deudor_id and c.referencia_usuario_id = auth.uid())
            or (es_creador_evento(evento_id) and exists (select 1 from contactos c where c.id = deudor_id and c.referencia_usuario_id is null))
        )
    );

create policy "pagos: acreedor confirma o devuelve" on pagos
    for update using (
        exists (select 1 from contactos c where c.id = acreedor_id and c.referencia_usuario_id = auth.uid())
        or (es_creador_evento(evento_id) and exists (select 1 from contactos c where c.id = acreedor_id and c.referencia_usuario_id is null))
    )
    with check (estado in ('pendiente', 'saldado'));

-- gastos: participantes leen; solo modifican en eventos abiertos
create policy "gastos: participantes leen" on gastos
    for select using (
        es_participante_evento(evento_id) or es_creador_evento(evento_id)
    );

create policy "gastos: participantes insertan" on gastos
    for insert with check (
        (es_participante_evento(evento_id) or es_creador_evento(evento_id))
        and evento_esta_abierto(evento_id)
    );

create policy "gastos: participantes actualizan" on gastos
    for update using (
        (es_participante_evento(evento_id) or es_creador_evento(evento_id))
        and evento_esta_abierto(evento_id)
    );

create policy "gastos: participantes eliminan" on gastos
    for delete using (
        (es_participante_evento(evento_id) or es_creador_evento(evento_id))
        and evento_esta_abierto(evento_id)
    );

-- comprobantes: participantes del evento del gasto o pago pueden leer
create policy "comprobantes: participantes leen" on comprobantes
    for select using (
    (
        gasto_id is not null
        and exists (
            select 1 from gastos g
            join participantes_evento pe on pe.evento_id = g.evento_id
            join contactos c on c.id = pe.contacto_id
            where g.id = gasto_id and c.referencia_usuario_id = auth.uid()
        )
    )
    or
    (
        pago_id is not null
        and exists (
            select 1 from pagos p
            join participantes_evento pe on pe.evento_id = p.evento_id
            join contactos c on c.id = pe.contacto_id
            where p.id = pago_id and c.referencia_usuario_id = auth.uid()
        )
    )
    );

create policy "comprobantes: participantes crean" on comprobantes
    for insert with check (
    (
        gasto_id is not null
        and pago_id is null
        and exists (
            select 1 from gastos g
            where g.id = gasto_id
            and (es_participante_evento(g.evento_id) or es_creador_evento(g.evento_id))
            and evento_esta_abierto(g.evento_id)
        )
    )
    or
    (
        pago_id is not null
        and gasto_id is null
        and exists (
            select 1 from pagos p
            where p.id = pago_id
            and (es_participante_evento(p.evento_id) or es_creador_evento(p.evento_id))
        )
    )
    );

-- log_auditoria: participantes leen; escritura solo vía service role (Edge Functions)
-- storage: bucket privado para imagenes de comprobantes
insert into storage.buckets (id, name, public)
values ('comprobantes', 'comprobantes', false)
on conflict (id) do nothing;

create policy "comprobantes storage: usuarios autenticados suben"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'comprobantes');

create policy "comprobantes storage: participantes leen"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'comprobantes'
  and exists (
    select 1
    from comprobantes comp
    left join pagos p on p.id = comp.pago_id
    left join gastos g on g.id = comp.gasto_id
    join participantes_evento pe on pe.evento_id = coalesce(p.evento_id, g.evento_id)
    join contactos c on c.id = pe.contacto_id
    where comp.storage_path = storage.objects.name
      and c.referencia_usuario_id = auth.uid()
  )
);

create policy "comprobantes storage: dueño limpia huérfanos"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'comprobantes'
  and owner = auth.uid()
  and not exists (
    select 1
    from public.comprobantes c
    where c.storage_path = storage.objects.name
  )
);

-- storage: bucket publico para fotos de perfil
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

update storage.buckets
set public = true
where id = 'avatars';

drop policy if exists "avatars storage: usuarios autenticados suben su foto"
on storage.objects;

drop policy if exists "avatars storage: usuarios leen su carpeta"
on storage.objects;

drop policy if exists "avatars storage: usuarios actualizan su foto"
on storage.objects;

drop policy if exists "avatars storage: usuarios borran su foto"
on storage.objects;

create policy "avatars storage: usuarios autenticados suben su foto"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "avatars storage: usuarios leen su carpeta"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "avatars storage: usuarios actualizan su foto"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "avatars storage: usuarios borran su foto"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "log_auditoria: participantes leen" on log_auditoria
    for select using (
    exists (
        select 1 from participantes_evento pe
        join contactos c on c.id = pe.contacto_id
        where pe.evento_id = log_auditoria.evento_id and c.referencia_usuario_id = auth.uid()
    )
    );

-- notificaciones: cada usuario ve y actualiza las suyas (creación vía RPC crear_notificacion_evento)
create policy "notificaciones: usuario lee" on notificaciones
    for select using (auth.uid() = usuario_id);
create policy "notificaciones: usuario actualiza" on notificaciones
    for update using (auth.uid() = usuario_id);

-- trigger: crear fila en usuarios al registrarse
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.usuarios (id, email, nombre, telefono)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'telefono'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Crear la función interna que procesa el registro e interactúa con la API de Expo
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

-- Vincular la función mediante un trigger automático posterior a cada inserción
CREATE OR REPLACE TRIGGER on_notification_created
AFTER INSERT ON public.notificaciones
FOR EACH ROW
EXECUTE FUNCTION public.enviar_notificacion_push_expo();

-- 1. Habilitamos la extensión del reloj interno de Supabase (si no está activa)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 2. Programamos el Cron Job para que corra todos los días a las 12:00 PM ('0 12 * * *')
SELECT cron.schedule('recordatorio_deudas_3_dias', '0 12 * * *', $$
    WITH consumos AS (
        -- Sumamos todo lo que consumió cada contacto por evento y sacamos la fecha del gasto más viejo
        SELECT g.evento_id, gc.contacto_id, SUM(gc.parte) as total_consumido, MIN(g.fecha) as fecha_gasto_mas_antiguo
        FROM public.gastos g
        JOIN public.gastos_consumidores gc ON g.id = gc.gasto_id
        GROUP BY g.evento_id, gc.contacto_id
    ),
    aportes AS (
        -- Sumamos todo lo que aportó (pagó por el grupo) cada contacto
        SELECT g.evento_id, gp.contacto_id, SUM(gp.monto_aportado) as total_aportado
        FROM public.gastos g
        JOIN public.gastos_pagadores gp ON g.id = gp.gasto_id
        GROUP BY g.evento_id, gp.contacto_id
    ),
    pagos_enviados AS (
        -- Sumamos lo que el usuario ya devolvió/saldó
        SELECT evento_id, deudor_id AS contacto_id, SUM(monto) as total_pagado
        FROM public.pagos
        WHERE estado IN ('reportado', 'saldado')
        GROUP BY evento_id, deudor_id
    ),
    pagos_recibidos AS (
        -- Sumamos lo que le han devuelto a él
        SELECT evento_id, acreedor_id AS contacto_id, SUM(monto) as total_recibido
        FROM public.pagos
        WHERE estado IN ('reportado', 'saldado')
        GROUP BY evento_id, acreedor_id
    ),
    balances AS (
        -- Recreamos la matemática de tu app: (Aportes - Consumos + Pagos Enviados - Pagos Recibidos)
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
    -- Insertamos la notificación para los que deben dinero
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
    -- LAS REGLAS DEL RF_08.1 + deduplicación + preferencias:
    WHERE b.balance_neto < -1                                   -- 1. Que su balance sea negativo (Debe dinero)
      AND b.fecha_gasto_mas_antiguo < NOW() - INTERVAL '3 days' -- 2. Que el gasto tenga más de 3 días
      AND ev.estado = 'abierto'                                 -- 3. Que el evento no esté cerrado
      AND cont.referencia_usuario_id IS NOT NULL                -- 4. Que sea un usuario real con la app instalada
      AND COALESCE((u.preferencias_notificaciones->>'recordatorios')::boolean, true) = true
      AND NOT EXISTS (
          SELECT 1 FROM public.notificaciones n
          WHERE n.usuario_id = cont.referencia_usuario_id
            AND n.evento_id = b.evento_id
            AND n.tipo = 'recordatorio_automatico'
            AND n.creado_en > NOW() - INTERVAL '3 days'
      );
$$);
