// @ts-nocheck — Deno Edge Function (excluida de tsconfig del cliente Expo)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN")?.trim();

const corsHeaders: Record<string, string> = {
  ...(allowedOrigin ? { "Access-Control-Allow-Origin": allowedOrigin } : {}),
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type CalendarAttendee = { email: string };

type GoogleCalendarRequest =
  | { action: "status" }
  | {
      action: "save_tokens";
      accessToken: string;
      refreshToken?: string | null;
    }
  | { action: "disconnect" }
  | {
      action: "create_event";
      eventoId: string;
      titulo: string;
      descripcion?: string;
      fechaInicio: string;
      fechaFin?: string;
      attendees?: CalendarAttendee[];
    }
  | {
      action: "update_event";
      eventoId: string;
      googleEventId: string;
      titulo: string;
      descripcion?: string;
      fechaInicio: string;
      fechaFin?: string;
      attendees?: CalendarAttendee[];
      sendUpdates?: "all" | "none";
    }
  | {
      action: "delete_event";
      eventoId: string;
      googleEventId: string;
    };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizarFechaFin(fechaInicio: string, fechaFin?: string): string {
  const inicioMs = new Date(fechaInicio).getTime();
  const finMs = fechaFin ? new Date(fechaFin).getTime() : NaN;
  if (!Number.isFinite(inicioMs)) {
    return fechaFin ?? fechaInicio;
  }
  if (!Number.isFinite(finMs) || finMs <= inicioMs) {
    return new Date(inicioMs + 2 * 60 * 60 * 1000).toISOString();
  }
  return new Date(finMs).toISOString();
}

async function refrescarAccessTokenGoogle(
  refreshToken: string,
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });

  const data = await response.json();
  if (!response.ok || !data?.access_token) {
    throw new Error(
      data?.error_description ??
        data?.error ??
        "No se pudo refrescar el token de Google.",
    );
  }

  return data.access_token as string;
}

async function obtenerAccessTokenParaUsuario(
  adminClient: ReturnType<typeof createClient>,
  usuarioId: string,
  googleClientId: string,
  googleClientSecret: string,
): Promise<string | null> {
  const { data: fila, error } = await adminClient
    .from("usuario_google_tokens")
    .select("access_token, refresh_token")
    .eq("usuario_id", usuarioId)
    .maybeSingle();

  if (error) throw error;
  if (!fila) return null;

  if (fila.refresh_token && googleClientId && googleClientSecret) {
    try {
      const nuevoAccessToken = await refrescarAccessTokenGoogle(
        fila.refresh_token,
        googleClientId,
        googleClientSecret,
      );
      await adminClient
        .from("usuario_google_tokens")
        .update({
          access_token: nuevoAccessToken,
          actualizado_en: new Date().toISOString(),
        })
        .eq("usuario_id", usuarioId);
      return nuevoAccessToken;
    } catch {
      return fila.access_token ?? null;
    }
  }

  return fila.access_token ?? null;
}

async function verificarPermisoEvento(
  adminClient: ReturnType<typeof createClient>,
  eventoId: string,
  usuarioId: string,
  soloCreador = false,
): Promise<{ creadorId: string }> {
  const { data: evento, error: eventoError } = await adminClient
    .from("eventos")
    .select("id, creador_id")
    .eq("id", eventoId)
    .single();

  if (eventoError || !evento) {
    throw new Error("Evento no encontrado.");
  }

  if (evento.creador_id === usuarioId) {
    return { creadorId: evento.creador_id };
  }

  if (soloCreador) {
    throw new Error("Solo el creador del evento puede realizar esta acción.");
  }

  const { data: participacion, error: partError } = await adminClient
    .from("participantes_evento")
    .select("rol, contactos!inner(referencia_usuario_id)")
    .eq("evento_id", eventoId)
    .eq("contactos.referencia_usuario_id", usuarioId)
    .eq("rol", "administrador")
    .maybeSingle();

  if (partError || !participacion) {
    throw new Error("No tienes permisos para sincronizar este evento.");
  }

  return { creadorId: evento.creador_id };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const googleClientId = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
    const googleClientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "No autenticado." }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const body = (await req.json()) as GoogleCalendarRequest;

    switch (body.action) {
      case "status": {
        const { data, error } = await adminClient
          .from("usuario_google_tokens")
          .select("usuario_id")
          .eq("usuario_id", user.id)
          .maybeSingle();
        if (error) throw error;
        return jsonResponse({ connected: Boolean(data) });
      }

      case "save_tokens": {
        if (!body.accessToken) {
          return jsonResponse({ error: "Falta accessToken." }, 400);
        }
        const payload: Record<string, string> = {
          usuario_id: user.id,
          access_token: body.accessToken,
          actualizado_en: new Date().toISOString(),
        };
        if (body.refreshToken) {
          payload.refresh_token = body.refreshToken;
        }
        const { error } = await adminClient
          .from("usuario_google_tokens")
          .upsert(payload, { onConflict: "usuario_id" });
        if (error) throw error;
        return jsonResponse({ ok: true });
      }

      case "disconnect": {
        const { error } = await adminClient
          .from("usuario_google_tokens")
          .delete()
          .eq("usuario_id", user.id);
        if (error) throw error;
        return jsonResponse({ ok: true });
      }

      case "create_event": {
        const { creadorId } = await verificarPermisoEvento(
          adminClient,
          body.eventoId,
          user.id,
        );
        const accessToken = await obtenerAccessTokenParaUsuario(
          adminClient,
          creadorId,
          googleClientId,
          googleClientSecret,
        );
        if (!accessToken) {
          return jsonResponse(
            { error: "Google Calendar no está conectado para el organizador." },
            400,
          );
        }

        const fechaFin = normalizarFechaFin(body.fechaInicio, body.fechaFin);
        const response = await fetch(
          "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              summary: body.titulo,
              description: body.descripcion ?? "",
              start: { dateTime: body.fechaInicio },
              end: { dateTime: fechaFin },
              attendees: body.attendees ?? [],
            }),
          },
        );

        const data = await response.json();
        if (!response.ok || !data?.id) {
          return jsonResponse(
            {
              error:
                data?.error?.message ??
                `Error al crear evento en Google Calendar (${response.status})`,
            },
            response.status || 500,
          );
        }

        const { error: updateError } = await adminClient
          .from("eventos")
          .update({ google_event_id: data.id })
          .eq("id", body.eventoId);
        if (updateError) throw updateError;

        return jsonResponse({ id: data.id });
      }

      case "update_event": {
        const { creadorId } = await verificarPermisoEvento(
          adminClient,
          body.eventoId,
          user.id,
        );
        const accessToken = await obtenerAccessTokenParaUsuario(
          adminClient,
          creadorId,
          googleClientId,
          googleClientSecret,
        );
        if (!accessToken) {
          return jsonResponse(
            { error: "Google Calendar no está conectado para el organizador." },
            400,
          );
        }

        const sendUpdates = body.sendUpdates ?? "all";
        const fechaFin = normalizarFechaFin(body.fechaInicio, body.fechaFin);
        const response = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(body.googleEventId)}?sendUpdates=${sendUpdates}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              summary: body.titulo,
              description: body.descripcion ?? "",
              start: { dateTime: body.fechaInicio },
              end: { dateTime: fechaFin },
              attendees: body.attendees ?? [],
            }),
          },
        );

        const data = await response.json();
        if (!response.ok) {
          return jsonResponse(
            {
              error:
                data?.error?.message ??
                `Error al actualizar evento en Google Calendar (${response.status})`,
            },
            response.status || 500,
          );
        }

        return jsonResponse({ ok: true, id: data?.id });
      }

      case "delete_event": {
        const { creadorId } = await verificarPermisoEvento(
          adminClient,
          body.eventoId,
          user.id,
          true,
        );
        const accessToken = await obtenerAccessTokenParaUsuario(
          adminClient,
          creadorId,
          googleClientId,
          googleClientSecret,
        );
        if (!accessToken) {
          return jsonResponse(
            { error: "Google Calendar no está conectado para el organizador." },
            400,
          );
        }

        const response = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(body.googleEventId)}?sendUpdates=all`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        if (!response.ok && response.status !== 410) {
          let errorBody: any = null;
          try {
            errorBody = await response.json();
          } catch {
            // ignorar respuestas sin JSON
          }
          return jsonResponse(
            {
              error:
                errorBody?.error?.message ??
                `No se pudo eliminar el evento de Calendar (${response.status})`,
            },
            response.status || 500,
          );
        }

        return jsonResponse({ ok: true });
      }

      default:
        return jsonResponse({ error: "Acción no soportada." }, 400);
    }
  } catch (error: any) {
    return jsonResponse(
      { error: error?.message ?? "Error interno en google-calendar." },
      500,
    );
  }
});
