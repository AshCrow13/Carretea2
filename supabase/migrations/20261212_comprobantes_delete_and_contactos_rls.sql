-- Migración: RLS para lectura de contactos en eventos compartidos y limpieza de huérfanos en comprobantes

CREATE OR REPLACE FUNCTION public.es_contacto_de_evento_compartido(p_contacto_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.participantes_evento pe
    WHERE pe.contacto_id = p_contacto_id
      AND (
        public.es_participante_evento(pe.evento_id)
        OR public.es_creador_evento(pe.evento_id)
      )
  );
$$;

DROP POLICY IF EXISTS "contactos: participantes del evento leen" ON public.contactos;
CREATE POLICY "contactos: participantes del evento leen" ON public.contactos
  FOR SELECT USING (
    public.es_contacto_de_evento_compartido(id)
  );

DROP POLICY IF EXISTS "comprobantes storage: dueño limpia huérfanos" ON storage.objects;
CREATE POLICY "comprobantes storage: dueño limpia huérfanos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'comprobantes'
  AND owner = auth.uid()
  AND NOT EXISTS (
    SELECT 1
    FROM public.comprobantes c
    WHERE c.storage_path = storage.objects.name
  )
);
