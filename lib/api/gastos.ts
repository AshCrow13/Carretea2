import { z } from "zod";
import { supabase } from "../supabase";
import type {
  ActividadRecienteItem,
  ComprobanteConUrl,
  GastoConPagadorItem,
  ParticipanteEventoDetalle,
} from "../types";
import { obtenerExtensionArchivo } from "../utils/formato";
import { asegurarEventoAbierto } from "./eventos";
import { crearNotificacionEvento } from "./notificaciones";

export const gastoFormSchema = z.object({
  evento_id: z.string().uuid(),
  descripcion: z.string().min(1, "La descripción es obligatoria"),
  categoria: z.string().optional(),
  monto_total: z.coerce
    .number()
    .positive("El monto total debe ser mayor a cero"),
  fecha: z.string().optional(),
  tipo_division: z.enum([
    "equitativo",
    "montos_exactos",
    "porcentual",
    "por_cuotas",
  ]),
});

export const gastoSchema = gastoFormSchema.extend({
  id: z.string().optional(),

  gastos_pagadores: z
    .array(
      z.object({
        id: z.string().optional(),
        gasto_id: z.string().optional(),
        contacto_id: z.string().uuid(),
        monto_aportado: z.coerce
          .number()
          .positive("El monto aportado debe ser mayor a cero"),
      }),
    )
    .min(1, "Debe haber al menos un pagador"),

  gastos_consumidores: z
    .array(
      z.object({
        contacto_id: z.string().uuid(),
        gasto_id: z.string().optional(),
        parte: z.coerce.number().positive("La parte debe ser mayor a cero"),
      }),
    )
    .min(1, "Debe haber al menos un consumidor"),
});

export type GastoFormValues = z.infer<typeof gastoFormSchema>;
export type GastoFormInput = z.input<typeof gastoFormSchema>;
export type GastoFormData = z.infer<typeof gastoSchema>;

const COMPROBANTES_BUCKET = "comprobantes";

export type ComprobanteArchivo = {
  uri: string;
  mimeType?: string | null;
  fileName?: string | null;
};

const subirArchivoComprobante = async (
  storagePath: string,
  comprobante: ComprobanteArchivo,
) => {
  const archivo = await fetch(comprobante.uri);
  const arrayBuffer = await archivo.arrayBuffer();
  const mimeType = comprobante.mimeType ?? "image/jpeg";

  const { error } = await supabase.storage
    .from(COMPROBANTES_BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) throw error;

  return {
    storagePath,
    mimeType,
  };
};

const crearUrlFirmadaComprobante = async (storagePath: string) => {
  const { data, error } = await supabase.storage
    .from(COMPROBANTES_BUCKET)
    .createSignedUrl(storagePath, 60 * 10);

  if (error) throw error;
  return data.signedUrl;
};

export async function crearGasto(data: GastoFormData) {
  const validado = gastoSchema.parse(data);

  const { gastos_pagadores, gastos_consumidores, ...gasto } = validado;

  await asegurarEventoAbierto(gasto.evento_id);

  // Validaciones de aportes
  const sumaPagadores = (gastos_pagadores || []).reduce(
    (s, p) => s + Number(p.monto_aportado || 0),
    0,
  );
  if (sumaPagadores <= 0) {
    throw new Error("La suma de aportes de pagadores debe ser mayor a cero.");
  }
  if (gasto.monto_total && Math.abs(sumaPagadores - gasto.monto_total) > 1) {
    throw new Error(
      `La suma de aportes (${sumaPagadores}) no coincide con el monto total (${gasto.monto_total}).`,
    );
  }

  // Validaciones de partes para todos los tipos de división
  const sumaPartes = (gastos_consumidores || []).reduce(
    (s, c) => s + Number(c.parte || 0),
    0,
  );
  if (gasto.monto_total && Math.abs(sumaPartes - gasto.monto_total) > 1) {
    throw new Error(
      `La suma de partes calculadas (${sumaPartes}) no coincide con el monto total (${gasto.monto_total}).`,
    );
  }

  const { data: nuevoGasto, error: errorGasto } = await supabase.rpc(
    "crear_gasto_atomico",
    {
      p_evento_id: gasto.evento_id,
      p_descripcion: gasto.descripcion,
      p_categoria: gasto.categoria ?? null,
      p_monto_total: gasto.monto_total,
      p_fecha: gasto.fecha || new Date().toISOString(),
      p_tipo_division: gasto.tipo_division,
      p_pagadores: gastos_pagadores.map((pagador) => ({
        contacto_id: pagador.contacto_id,
        monto_aportado: pagador.monto_aportado,
      })),
      p_consumidores: gastos_consumidores.map((consumidor) => ({
        contacto_id: consumidor.contacto_id,
        parte: consumidor.parte,
      })),
    },
  );

  if (errorGasto) throw errorGasto;

  try {
    await crearNotificacionEvento({
      eventoId: gasto.evento_id,
      tipo: "gasto_creado",
      titulo: "Nuevo gasto registrado",
      cuerpo: `${gasto.descripcion} por $${Number(gasto.monto_total).toLocaleString("es-CL")} fue agregado al evento.`,
    });
  } catch {
    // No revertir el gasto si falla la notificación
  }

  return nuevoGasto;
}

export async function obtenerParticipantesEvento(
  eventoId: string,
): Promise<ParticipanteEventoDetalle[]> {
  const { data, error } = await supabase
    .from("participantes_evento")
    .select(
      `
      evento_id,
      contacto_id,
      rol,
      contactos (
        id,
        nombre,
        telefono,
        referencia_usuario_id
        )
      `,
    )
    .eq("evento_id", eventoId);

  if (error) throw error;

  const participantes = data ?? [];
  const usuarioIds = Array.from(
    new Set(
      participantes
        .map((participante) => {
          const contacto = Array.isArray(participante.contactos)
            ? participante.contactos[0]
            : participante.contactos;

          return contacto?.referencia_usuario_id;
        })
        .filter((id): id is string => Boolean(id)),
    ),
  );

  if (usuarioIds.length === 0) {
    return participantes.map((participante) => ({
      ...participante,
      foto_url: null,
      usuario_nombre_real: null,
      datos_bancarios: null,
    }));
  }

  const [
    { data: datosBancarios, error: errorDatosBancarios },
    { data: usuarios, error: errorUsuarios },
  ] = await Promise.all([
    supabase
      .from("datos_bancarios")
      .select("id, usuario_id, banco, tipo_cuenta, numero_cuenta, rut, creado_en")
      .in("usuario_id", usuarioIds),
    supabase.rpc("obtener_perfiles_publicos", {
      p_usuario_ids: usuarioIds,
    }),
  ]);

  if (errorDatosBancarios) throw errorDatosBancarios;
  if (errorUsuarios) throw errorUsuarios;

  const datosPorUsuarioId = new Map(
    (datosBancarios ?? []).map((datos) => [datos.usuario_id, datos]),
  );
  const fotosPorUsuarioId = new Map(
    (usuarios ?? []).map((usuario) => [usuario.id, usuario.foto_url]),
  );

  const nombresPorUsuarioId = new Map(
    (usuarios ?? []).map((usuario) => [usuario.id, usuario.nombre]),
  );

  return participantes.map((participante) => {
    const contacto = Array.isArray(participante.contactos)
      ? participante.contactos[0]
      : participante.contactos;
    const refId = contacto?.referencia_usuario_id;

    return {
      ...participante,
      foto_url: refId ? (fotosPorUsuarioId.get(refId) ?? null) : null,
      usuario_nombre_real: refId
        ? (nombresPorUsuarioId.get(refId) ?? null)
        : null,
      datos_bancarios: refId ? (datosPorUsuarioId.get(refId) ?? null) : null,
    };
  });
}

export const getGastosByEvento = async (eventoId: string) => {
  const { data, error } = await supabase
    .from("gastos")
    .select(`*, gastos_pagadores(*), gastos_consumidores(*)`)
    .eq("evento_id", eventoId)
    .order("fecha", { ascending: false });

  if (error) throw error;

  return data;
};

export const borrarGasto = async (gastoId: string) => {
  const gastoIdValido = z.string().uuid().parse(gastoId);

  const { data: gasto, error: errorGasto } = await supabase
    .from("gastos")
    .select("evento_id")
    .eq("id", gastoIdValido)
    .single();

  if (errorGasto) throw errorGasto;
  await asegurarEventoAbierto(gasto.evento_id);

  const { data, error } = await supabase
    .from("gastos")
    .delete()
    .select(`*, gastos_pagadores(*), gastos_consumidores(*)`)
    .eq("id", gastoIdValido)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const getActividadReciente = async (
  limit = 8,
): Promise<ActividadRecienteItem[]> => {
  const { data, error } = await supabase
    .from("gastos")
    .select(
      `
      id,
      evento_id,
      descripcion,
      monto_total,
      fecha,
      eventos(titulo),
      gastos_pagadores(
        contacto_id,
        monto_aportado,
        contactos(id, nombre, referencia_usuario_id)
      )
    `,
    )
    .order("fecha", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((gasto) => {
    const pagadorData = gasto.gastos_pagadores?.[0];
    const pagadorContacto = pagadorData?.contactos ?? null;

    return {
      ...gasto,
      pagador_info: pagadorContacto,
    };
  });
};

export const getTotalGastos = async (): Promise<number> => {
  const { data, error } = await supabase.from("gastos").select("monto_total");
  if (error) throw error;
  return (data ?? []).reduce((acc, g) => acc + (g.monto_total ?? 0), 0);
};

export const getGastosConPagador = async (
  eventoId: string,
): Promise<GastoConPagadorItem[]> => {
  const { data, error } = await supabase
    .from("gastos")
    .select(
      `
      *,
      gastos_pagadores(
        contacto_id,
        monto_aportado,
        contactos(id, nombre)
      )
    `,
    )
    .eq("evento_id", eventoId)
    .order("fecha", { ascending: false });
  if (error) throw error;
  return (data ?? []) as GastoConPagadorItem[];
};

export const agregarComprobanteGasto = async (
  gastoId: string,
  comprobante: ComprobanteArchivo,
) => {
  const { data: gasto, error: errorGasto } = await supabase
    .from("gastos")
    .select("evento_id")
    .eq("id", gastoId)
    .single();
  if (errorGasto) throw errorGasto;
  await asegurarEventoAbierto(gasto.evento_id);

  const extension = obtenerExtensionArchivo(comprobante);
  const storagePath = `gastos/${gastoId}/${Date.now()}.${extension}`;
  const archivo = await subirArchivoComprobante(storagePath, comprobante);

  const { data, error } = await supabase
    .from("comprobantes")
    .insert([
      {
        gasto_id: gastoId,
        storage_path: archivo.storagePath,
        mime_type: archivo.mimeType,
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

  return data;
};

export const obtenerComprobantesGasto = async (
  gastoId: string,
): Promise<ComprobanteConUrl[]> => {
  const { data, error } = await supabase
    .from("comprobantes")
    .select("*")
    .eq("gasto_id", gastoId)
    .order("creado_en", { ascending: false });

  if (error) throw error;

  return Promise.all(
    (data ?? []).map(async (comprobante) => ({
      ...comprobante,
      url: await crearUrlFirmadaComprobante(comprobante.storage_path),
    })),
  );
};
