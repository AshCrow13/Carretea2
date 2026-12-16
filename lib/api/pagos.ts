import { supabase } from "../supabase";
import type { PagoReportadoConComprobante } from "../types";
import { obtenerExtensionArchivo } from "../utils/formato";
import { crearNotificacionEvento } from "./notificaciones";

const COMPROBANTES_BUCKET = "comprobantes";

type ComprobantePago = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
};

export const obtenerPagosEvento = async (eventoId: string) => {
  const { data, error } = await supabase
    .from("pagos")
    .select("*")
    .eq("evento_id", eventoId)
    .order("creado_en", { ascending: false });

  if (error) throw error;
  return data;
};

export const obtenerPagosReportadosEvento = async (
  eventoId: string,
): Promise<PagoReportadoConComprobante[]> => {
  const { data, error } = await supabase
    .from("pagos")
    .select("*, comprobantes(*)")
    .eq("evento_id", eventoId)
    .eq("estado", "reportado")
    .order("creado_en", { ascending: false });

  if (error) throw error;

  return Promise.all(
    (data ?? []).map(async (pago) => {
      const comprobante = pago.comprobantes?.[0] ?? null;

      if (!comprobante?.storage_path) {
        return { ...pago, comprobanteUrl: null };
      }

      const { data: signedUrl, error: signedUrlError } = await supabase.storage
        .from(COMPROBANTES_BUCKET)
        .createSignedUrl(comprobante.storage_path, 60 * 10);

      if (signedUrlError) throw signedUrlError;

      return {
        ...pago,
        comprobanteUrl: signedUrl.signedUrl,
      };
    }),
  );
};

const subirComprobantePago = async (
  eventoId: string,
  deudorId: string,
  comprobante: ComprobantePago,
) => {
  const extension = obtenerExtensionArchivo(comprobante);
  const storagePath = `pagos/${eventoId}/${deudorId}/${Date.now()}.${extension}`;
  const archivo = await fetch(comprobante.uri);
  const arrayBuffer = await archivo.arrayBuffer();

  const { error } = await supabase.storage
    .from(COMPROBANTES_BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: comprobante.mimeType ?? "image/jpeg",
      upsert: false,
    });

  if (error) throw error;

  return {
    storagePath,
    mimeType: comprobante.mimeType ?? "image/jpeg",
  };
};

export const reportarPago = async (
  eventoId: string,
  deudorId: string,
  acreedorId: string,
  monto: number,
  comprobante: ComprobantePago,
) => {
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new Error("El monto del pago debe ser mayor a cero.");
  }

  const archivo = await subirComprobantePago(eventoId, deudorId, comprobante);

  const { data, error } = await supabase
    .from("pagos")
    .insert([
      {
        evento_id: eventoId,
        deudor_id: deudorId,
        acreedor_id: acreedorId,
        monto,
        estado: "reportado",
      },
    ])
    .select()
    .single();
  if (error) {
    await supabase.storage
      .from(COMPROBANTES_BUCKET)
      .remove([archivo.storagePath]);
    throw error;
  }

  const { error: comprobanteError } = await supabase
    .from("comprobantes")
    .insert([
      {
        pago_id: data.id,
        storage_path: archivo.storagePath,
        mime_type: archivo.mimeType,
      },
    ]);
  if (comprobanteError) {
    await Promise.allSettled([
      supabase.from("pagos").delete().eq("id", data.id),
      supabase.storage
        .from(COMPROBANTES_BUCKET)
        .remove([archivo.storagePath]),
    ]);
    throw comprobanteError;
  }

  const [
    { data: evento },
    { data: deudor },
    { data: acreedor },
    { data: participantes },
  ] = await Promise.all([
    supabase.from("eventos").select("titulo, creador_id").eq("id", eventoId).single(),
    supabase.from("contactos").select("nombre").eq("id", deudorId).single(),
    supabase
      .from("contactos")
      .select("referencia_usuario_id")
      .eq("id", acreedorId)
      .single(),
    supabase
      .from("participantes_evento")
      .select("contactos(referencia_usuario_id)")
      .eq("evento_id", eventoId),
  ]);

  const acreedorUsuarioId = acreedor?.referencia_usuario_id ?? null;

  if (acreedorUsuarioId) {
    try {
      await crearNotificacionEvento({
        eventoId,
        tipo: "pago_reportado",
        titulo: "¡Tienes un pago por confirmar!",
        cuerpo: `${deudor?.nombre || "Alguien"} ha reportado un pago de $${monto} en el evento "${evento?.titulo || ""}".`,
        usuarioIds: [acreedorUsuarioId],
      });
    } catch {
      // No bloquear el reporte si falla la notificación
    }
  }

  const otrosUsuarios = Array.from(
    new Set(
      [
        evento?.creador_id,
        ...(participantes ?? []).map((p) => {
          const contacto = Array.isArray(p.contactos)
            ? p.contactos[0]
            : p.contactos;
          return contacto?.referencia_usuario_id;
        }),
      ].filter((id): id is string => Boolean(id) && id !== acreedorUsuarioId),
    ),
  );

  if (otrosUsuarios.length > 0) {
    try {
      await crearNotificacionEvento({
        eventoId,
        tipo: "feed_evento",
        titulo: "Pago reportado",
        cuerpo: `${deudor?.nombre || "Un participante"} reportó un pago de $${monto} en ${evento?.titulo || "el evento"}.`,
        usuarioIds: otrosUsuarios,
      });
    } catch {
      // No bloquear el reporte si falla la notificación
    }
  }

  return data;
};

export const actualizarEstadoPago = async (
  pagoId: string,
  estado: "pendiente" | "saldado",
) => {
  const { data, error } = await supabase
    .from("pagos")
    .update({
      estado,
      confirmado_en: estado === "saldado" ? new Date().toISOString() : null,
    })
    .eq("id", pagoId)
    .select()
    .single();

  if (error) throw error;

  const [{ data: evento }, { data: deudor }, { data: acreedor }] =
    await Promise.all([
      supabase
        .from("eventos")
        .select("titulo")
        .eq("id", data.evento_id)
        .single(),
      supabase
        .from("contactos")
        .select("nombre")
        .eq("id", data.deudor_id)
        .single(),
      supabase
        .from("contactos")
        .select("nombre")
        .eq("id", data.acreedor_id)
        .single(),
    ]);

  try {
    await crearNotificacionEvento({
      eventoId: data.evento_id,
      tipo: estado === "saldado" ? "pago_confirmado" : "pago_devuelto",
      titulo:
        estado === "saldado" ? "Pago confirmado" : "Pago devuelto a pendiente",
      cuerpo:
        estado === "saldado"
          ? `${acreedor?.nombre || "El acreedor"} confirmó un pago de $${data.monto} de ${deudor?.nombre || "un participante"} en ${evento?.titulo || "el evento"}.`
          : `${acreedor?.nombre || "El acreedor"} volvió a dejar pendiente un pago de $${data.monto} de ${deudor?.nombre || "un participante"} en ${evento?.titulo || "el evento"}.`,
    });
  } catch {
    // No bloquear confirmación si falla la notificación
  }

  return data;
};

export const confirmarPago = async (pagoId: string) =>
  actualizarEstadoPago(pagoId, "saldado");

export const devolverPagoAPendiente = async (pagoId: string) =>
  actualizarEstadoPago(pagoId, "pendiente");
