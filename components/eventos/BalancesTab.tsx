import Feather from "@expo/vector-icons/Feather";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

import type { Deuda } from "@/lib/balances";
import type { DetalleParticipanteSaldo } from "@/lib/realtime/useBalancesEvento";
import { formatearMonto } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

type BalancesTabProps = {
  miResumen: { debe: number; leDeben: number };
  deudas: Deuda[];
  detalleParticipantes: DetalleParticipanteSaldo[];
  participantesPorId: Map<string, string>;
  usuariosPorContactoId: Map<string, string>;
  usuarioActualId: string | null | undefined;
  creadorId?: string | null;
  enviandoRecordatorio: boolean;
  reportandoPago: boolean;
  cargandoPagosReportados: boolean;
  procesandoConfirmacion: boolean;
  onEnviarRecordatorio: (deudorId: string, monto: number) => void;
  onAbrirModalReporte: () => void;
  onCargarPagosReportados: () => void;
};

export function BalancesTab({
  miResumen,
  deudas,
  detalleParticipantes,
  participantesPorId,
  usuariosPorContactoId,
  usuarioActualId,
  creadorId,
  enviandoRecordatorio,
  reportandoPago,
  cargandoPagosReportados,
  procesandoConfirmacion,
  onEnviarRecordatorio,
  onAbrirModalReporte,
  onCargarPagosReportados,
}: BalancesTabProps) {
  return (
    <>
      <View style={styles.resumenContainer}>
        {miResumen.debe > 0 && (
          <Text style={styles.textoResumen}>
            Debes un total de:{" "}
            <Text style={styles.deudaMonto}>
              {formatearMonto(miResumen.debe)}
            </Text>
          </Text>
        )}
        {miResumen.leDeben > 0 && (
          <Text style={styles.textoResumen}>
            Te deben un total de:{" "}
            <Text style={styles.positivo}>
              {formatearMonto(miResumen.leDeben)}
            </Text>
          </Text>
        )}
        {miResumen.debe === 0 && miResumen.leDeben === 0 && (
          <Text style={styles.textoResumen}>
            Estás al día. No debes ni te deben nada.
          </Text>
        )}
      </View>

      {deudas.length === 0 ? (
        <Text style={styles.emptyText}>No hay deudas pendientes.</Text>
      ) : (
        deudas.map((d, i) => {
          const soyDeudor =
            usuariosPorContactoId.get(d.deudorId) === usuarioActualId;
          const esInvitado = !usuariosPorContactoId.get(d.deudorId);
          const soyOrganizador = creadorId === usuarioActualId;
          const soyAcreedor =
            usuariosPorContactoId.get(d.acreedorId) === usuarioActualId;
          const puedeRecordar =
            (soyOrganizador || soyAcreedor) && !esInvitado && !soyDeudor;

          return (
            <View
              key={`${d.deudorId}-${d.acreedorId}-${i}`}
              style={styles.gastoCard}
            >
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitulo}>
                  {participantesPorId.get(d.deudorId) ?? d.deudorId}{" "}
                  {esInvitado ? (
                    <Text style={{ color: "#AAAAAA", fontSize: 12 }}>
                      (Invitado){" "}
                    </Text>
                  ) : (
                    ""
                  )}
                  <Text style={styles.flecha}>→</Text>{" "}
                  {participantesPorId.get(d.acreedorId) ?? d.acreedorId}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[styles.gastoMonto, styles.deudaMonto]}>
                  {formatearMonto(d.monto)}
                </Text>

                {puedeRecordar && (
                  <TouchableOpacity
                    style={styles.btnRecordatorio}
                    onPress={() => onEnviarRecordatorio(d.deudorId, d.monto)}
                    disabled={enviandoRecordatorio}
                  >
                    <Feather name="bell" size={12} color="#AAAAAA" />
                    <Text style={styles.btnRecordatorioText}>Recordar</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}

      <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
        Detalle por participante
      </Text>
      {detalleParticipantes.length === 0 ? (
        <Text style={styles.emptyText}>No hay detalle disponible.</Text>
      ) : (
        detalleParticipantes.map((detalle) => {
          const nombre =
            participantesPorId.get(detalle.contactoId) ?? detalle.contactoId;

          return (
            <View key={detalle.contactoId} style={styles.gastoCard}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardTitulo}>{nombre}</Text>
                <Text style={styles.cardSub}>
                  Aportó {formatearMonto(detalle.totalAportado)} · Consumió{" "}
                  {formatearMonto(detalle.totalConsumido)} · Pagos confirmados{" "}
                  {formatearMonto(detalle.pagosSaldados)}
                </Text>
                {detalle.movimientos.length > 0 ? (
                  <Text style={styles.cardSub}>
                    {detalle.movimientos.length} movimientos registrados
                  </Text>
                ) : null}
              </View>
              <Text
                style={[
                  styles.gastoMonto,
                  detalle.saldoNeto >= 0 ? styles.positivo : styles.negativo,
                ]}
              >
                {detalle.saldoNeto >= 0 ? "+" : ""}
                {formatearMonto(detalle.saldoNeto)}
              </Text>
            </View>
          );
        })
      )}

      <TouchableOpacity
        style={[styles.botonSecundario, { marginTop: 12 }]}
        onPress={onAbrirModalReporte}
        disabled={reportandoPago}
      >
        <Text style={styles.botonSecundarioText}>Reportar pago</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.botonSecundario, { marginTop: 12 }]}
        onPress={onCargarPagosReportados}
        disabled={cargandoPagosReportados || procesandoConfirmacion}
      >
        {cargandoPagosReportados ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.botonSecundarioText}>Confirmar pago</Text>
        )}
      </TouchableOpacity>
    </>
  );
}
