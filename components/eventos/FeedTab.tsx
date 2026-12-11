import Feather from "@expo/vector-icons/Feather";
import { ActivityIndicator, Text, View } from "react-native";

import type { Notificacion } from "@/lib/api/notificaciones";
import { formatearTiempoRelativo } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

type FeedTabProps = {
  feedEvento: Notificacion[];
  loadingFeedEvento: boolean;
};

const obtenerEstiloFeed = (
  tipo: string,
): { icon: keyof typeof Feather.glyphMap; color: string; bg: string } => {
  switch (tipo) {
    case "gasto_creado":
      return {
        icon: "shopping-cart",
        color: "#EAB308",
        bg: "rgba(234, 179, 8, 0.15)",
      };
    case "pago_reportado":
      return {
        icon: "clock",
        color: "#3B82F6",
        bg: "rgba(59, 130, 246, 0.15)",
      };
    case "pago_confirmado":
      return {
        icon: "check-circle",
        color: "#10B981",
        bg: "rgba(16, 185, 129, 0.15)",
      };
    case "pago_devuelto":
      return {
        icon: "rotate-ccw",
        color: "#EF4444",
        bg: "rgba(239, 68, 68, 0.15)",
      };
    case "nuevo_participante":
      return {
        icon: "user-plus",
        color: "#A855F7",
        bg: "rgba(168, 85, 247, 0.15)",
      };
    case "participante_salio":
    case "participante_eliminado":
      return {
        icon: "user-x",
        color: "#EF4444",
        bg: "rgba(239, 68, 68, 0.15)",
      };
    default:
      return {
        icon: "activity",
        color: "#FFFFFF",
        bg: "rgba(255, 255, 255, 0.1)",
      };
  }
};

export function FeedTab({ feedEvento, loadingFeedEvento }: FeedTabProps) {
  if (loadingFeedEvento) {
    return <ActivityIndicator color="#FFFFFF" style={{ marginTop: 20 }} />;
  }

  if (feedEvento.length === 0) {
    return (
      <Text style={styles.emptyText}>
        Aún no hay actividad interna para este evento.
      </Text>
    );
  }

  return (
    <>
      {feedEvento.map((notificacion) => {
        const estilo = obtenerEstiloFeed(notificacion.tipo);

        return (
          <View key={notificacion.id} style={styles.gastoCard}>
            <View style={[styles.avatar, { backgroundColor: estilo.bg }]}>
              <Feather name={estilo.icon} size={16} color={estilo.color} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitulo}>{notificacion.titulo}</Text>
              {notificacion.cuerpo ? (
                <Text style={styles.cardSub}>{notificacion.cuerpo}</Text>
              ) : null}
              <Text style={styles.cardFecha}>
                {formatearTiempoRelativo(notificacion.creado_en)}
              </Text>
            </View>
          </View>
        );
      })}
    </>
  );
}
