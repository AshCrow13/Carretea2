import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { supabase } from "../supabase";

const DEBOUNCE_REALTIME_MS = 300;

export const useAppRealtime = (usuarioId: string | undefined) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!usuarioId) return;

    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    const agendar = (clave: string, fn: () => void) => {
      const previo = timers.get(clave);
      if (previo) clearTimeout(previo);
      timers.set(
        clave,
        setTimeout(() => {
          timers.delete(clave);
          fn();
        }, DEBOUNCE_REALTIME_MS),
      );
    };

    const refrescarEventos = () => {
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
      queryClient.invalidateQueries({ queryKey: ["total-gastos"] });
      queryClient.invalidateQueries({ queryKey: ["actividad-reciente"] });
    };

    const refrescarAgenda = () => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      queryClient.invalidateQueries({ queryKey: ["contactos-invitar"] });
      queryClient.invalidateQueries({ queryKey: ["grupos"] });
    };

    const refrescarPerfil = () => {
      queryClient.invalidateQueries({ queryKey: ["perfil"] });
      queryClient.invalidateQueries({ queryKey: ["datos-bancarios"] });
      queryClient.invalidateQueries({ queryKey: ["estado-email"] });
    };

    const refrescarNotificaciones = () => {
      queryClient.invalidateQueries({ queryKey: ["notificaciones"] });
      queryClient.invalidateQueries({ queryKey: ["notificaciones-no-leidas"] });
    };

    const refrescarAppCompleta = () => {
      refrescarEventos();
      refrescarAgenda();
      refrescarPerfil();
      refrescarNotificaciones();
    };

    const channel = supabase
      .channel(`app-realtime-${usuarioId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "eventos" },
        () => agendar("eventos", refrescarEventos),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participantes_evento" },
        () => agendar("eventos", refrescarEventos),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gastos" },
        () => agendar("eventos", refrescarEventos),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pagos" },
        () => agendar("eventos", refrescarEventos),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "contactos",
          filter: `usuario_id=eq.${usuarioId}`,
        },
        () =>
          agendar("contactos", () => {
            refrescarAgenda();
            refrescarEventos();
          }),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "grupos_contacto",
          filter: `usuario_id=eq.${usuarioId}`,
        },
        () => agendar("agenda", refrescarAgenda),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "contactos_grupos" },
        () => agendar("agenda", refrescarAgenda),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "usuarios",
          filter: `id=eq.${usuarioId}`,
        },
        () => agendar("perfil", refrescarPerfil),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "datos_bancarios",
          filter: `usuario_id=eq.${usuarioId}`,
        },
        () => agendar("perfil", refrescarPerfil),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notificaciones",
          filter: `usuario_id=eq.${usuarioId}`,
        },
        () => agendar("notificaciones", refrescarNotificaciones),
      )
      .subscribe();

    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextState) => {
        if (nextState === "active") {
          refrescarAppCompleta();
        }
      },
    );

    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      appStateSubscription.remove();
      supabase.removeChannel(channel);
    };
  }, [queryClient, usuarioId]);
};
