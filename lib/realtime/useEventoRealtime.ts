import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "../supabase";

const DEBOUNCE_EVENTO_MS = 300;

export const useEventoRealtime = (eventoId: string) => {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!eventoId) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const refrescarResumenes = () => {
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
      queryClient.invalidateQueries({ queryKey: ["total-gastos"] });
      queryClient.invalidateQueries({ queryKey: ["actividad-reciente"] });
    };

    const refrescarFeedEvento = () => {
      queryClient.invalidateQueries({
        queryKey: ["notificaciones-evento", eventoId],
      });
      queryClient.invalidateQueries({ queryKey: ["notificaciones"] });
      queryClient.invalidateQueries({ queryKey: ["notificaciones-no-leidas"] });
    };

    const refrescarEventoCompleto = () => {
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["participantes", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["gastos", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["gastos-detalle", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["pagos", eventoId] });
      refrescarResumenes();
      refrescarFeedEvento();
    };

    const refrescarDebounced = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        refrescarEventoCompleto();
      }, DEBOUNCE_EVENTO_MS);
    };

    const channel = supabase
      .channel(`evento-${eventoId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "gastos",
          filter: `evento_id=eq.${eventoId}`,
        },
        refrescarDebounced,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pagos",
          filter: `evento_id=eq.${eventoId}`,
        },
        refrescarDebounced,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "participantes_evento",
          filter: `evento_id=eq.${eventoId}`,
        },
        refrescarDebounced,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "eventos",
          filter: `id=eq.${eventoId}`,
        },
        refrescarDebounced,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notificaciones",
          filter: `evento_id=eq.${eventoId}`,
        },
        refrescarFeedEvento,
      )
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [eventoId, queryClient]);
};
