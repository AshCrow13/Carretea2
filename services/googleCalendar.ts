import { supabase } from "@/lib/supabase";

export interface EventoCalendar {
  titulo: string;
  fechaInicio: string;
  fechaFin?: string;
  descripcion?: string;
  attendees?: { email: string }[];
}

const calcularFechaFin = (fechaInicio: string, fechaFin?: string): string => {
  const inicioMs = new Date(fechaInicio).getTime();
  const finMs = fechaFin ? new Date(fechaFin).getTime() : NaN;
  if (!Number.isFinite(inicioMs)) {
    return fechaFin ?? fechaInicio;
  }
  if (!Number.isFinite(finMs) || finMs <= inicioMs) {
    return new Date(inicioMs + 2 * 60 * 60 * 1000).toISOString();
  }
  return new Date(finMs).toISOString();
};

export const crearEventoCalendar = async (
  eventoId: string,
  evento: EventoCalendar,
): Promise<{ id: string }> => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: {
      action: "create_event",
      eventoId,
      titulo: evento.titulo,
      descripcion: evento.descripcion ?? "",
      fechaInicio: evento.fechaInicio,
      fechaFin: calcularFechaFin(evento.fechaInicio, evento.fechaFin),
      attendees: evento.attendees ?? [],
    },
  });

  if (error) {
    throw new Error(error.message ?? "No se pudo crear el evento en Calendar.");
  }
  if (!data?.id) {
    throw new Error(
      data?.error ?? "No se recibió identificador de Google Calendar.",
    );
  }
  return { id: data.id };
};

export const eliminarEventoCalendar = async (
  eventoId: string,
  googleEventId: string,
): Promise<void> => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: {
      action: "delete_event",
      eventoId,
      googleEventId,
    },
  });

  if (error) {
    throw new Error(
      error.message ?? "No se pudo eliminar el evento de Calendar.",
    );
  }
  if (data?.error) {
    throw new Error(data.error);
  }
};

export const actualizarEventoCalendar = async (
  eventoId: string,
  googleEventId: string,
  evento: EventoCalendar,
  sendUpdates: "all" | "none" = "all",
): Promise<void> => {
  const { data, error } = await supabase.functions.invoke("google-calendar", {
    body: {
      action: "update_event",
      eventoId,
      googleEventId,
      titulo: evento.titulo,
      descripcion: evento.descripcion ?? "",
      fechaInicio: evento.fechaInicio,
      fechaFin: calcularFechaFin(evento.fechaInicio, evento.fechaFin),
      attendees: evento.attendees ?? [],
      sendUpdates,
    },
  });

  if (error) {
    throw new Error(
      error.message ?? "No se pudo actualizar el evento en Calendar.",
    );
  }
  if (data?.error) {
    throw new Error(data.error);
  }
};
