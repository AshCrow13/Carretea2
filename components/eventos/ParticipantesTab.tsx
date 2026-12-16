import Feather from "@expo/vector-icons/Feather";
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { BalanceParticipante } from "@/lib/balances";
import type { ParticipanteEventoDetalle } from "@/lib/types";
import { formatearMonto } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

type ParticipantesTabProps = {
  participantes: ParticipanteEventoDetalle[];
  loadingParticipantes: boolean;
  balances: BalanceParticipante[];
  puedeGestionarParticipantes: boolean;
  esCreador: boolean;
  puedeModificarEvento: boolean;
  cambiandoRol: boolean;
  obtenerNombreContacto: (
    participante: ParticipanteEventoDetalle,
    fallback?: string,
  ) => string;
  onAbrirModalInvitar: () => void;
  onAbrirModalEliminar: () => void;
  onSeleccionarParticipante: (participante: ParticipanteEventoDetalle) => void;
  onCambiarRol: (
    contactoId: string,
    rol: "invitado" | "administrador",
  ) => void;
};

export function ParticipantesTab({
  participantes,
  loadingParticipantes,
  balances,
  puedeGestionarParticipantes,
  esCreador,
  puedeModificarEvento,
  cambiandoRol,
  obtenerNombreContacto,
  onAbrirModalInvitar,
  onAbrirModalEliminar,
  onSeleccionarParticipante,
  onCambiarRol,
}: ParticipantesTabProps) {
  return (
    <>
      {puedeGestionarParticipantes ? (
        <View style={styles.participantesBotonesRow}>
          <TouchableOpacity
            style={[styles.botonMitad, styles.botonVerde]}
            onPress={onAbrirModalInvitar}
          >
            <View style={styles.invitarBtnContent}>
              <Feather name="user-plus" size={16} color="#FFFFFF" />
              <Text style={styles.botonSecundarioText}>Invitar</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.botonMitad, styles.botonRojo]}
            onPress={onAbrirModalEliminar}
          >
            <View style={styles.invitarBtnContent}>
              <Feather name="user-minus" size={16} color="#FFFFFF" />
              <Text style={styles.botonSecundarioText}>Eliminar</Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : null}

      {loadingParticipantes ? (
        <ActivityIndicator color="#FFFFFF" style={{ marginTop: 20 }} />
      ) : participantes.length === 0 ? (
        <Text style={styles.emptyText}>Sin participantes.</Text>
      ) : (
        <>
          <Text style={styles.listaHint}>
            Pulsa un participante para ver sus datos bancarios
          </Text>
          {participantes.map((p) => {
            const balance = balances.find((b) => b.contactoId === p.contacto_id);
            const monto = balance?.balance ?? 0;
            const nombre = obtenerNombreContacto(p);
            const esAdminFila = p.rol === "administrador";
            const esCreadorFila = p.rol === "creador";

            return (
              <TouchableOpacity
                key={p.contacto_id}
                style={styles.gastoCard}
                onPress={() => onSeleccionarParticipante(p)}
                activeOpacity={0.78}
              >
                <View style={styles.avatar}>
                  {p.foto_url ? (
                    <Image
                      source={{ uri: p.foto_url }}
                      style={styles.avatarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.avatarText}>
                      {nombre.substring(0, 1).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.nombreConBadgeRow}>
                    <Text style={styles.cardTitulo}>{nombre}</Text>
                    {esCreadorFila ? (
                      <Feather name="star" size={12} color="#FFD54F" />
                    ) : esAdminFila ? (
                      <Feather name="shield" size={12} color="#4CAF50" />
                    ) : null}
                  </View>
                  <Text style={styles.cardSub}>
                    {monto >= 0 ? "Recibe" : "Debe"}
                  </Text>
                </View>

                {esCreador && !esCreadorFila && puedeModificarEvento ? (
                  <TouchableOpacity
                    style={styles.adminToggleBtn}
                    onPress={() =>
                      onCambiarRol(
                        p.contacto_id,
                        esAdminFila ? "invitado" : "administrador",
                      )
                    }
                    disabled={cambiandoRol}
                    accessibilityRole="button"
                    accessibilityLabel={
                      esAdminFila
                        ? "Quitar rol de administrador"
                        : "Hacer administrador"
                    }
                  >
                    <Feather
                      name={esAdminFila ? "user-minus" : "shield"}
                      size={16}
                      color={
                        esAdminFila ? "#FF6B6B" : "rgba(255,255,255,0.4)"
                      }
                    />
                  </TouchableOpacity>
                ) : null}

                <Text
                  style={[
                    styles.gastoMonto,
                    monto >= 0 ? styles.positivo : styles.negativo,
                  ]}
                >
                  {monto >= 0 ? "+" : ""}
                  {formatearMonto(monto)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}
    </>
  );
}
