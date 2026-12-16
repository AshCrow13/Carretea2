import Feather from "@expo/vector-icons/Feather";
import type * as ImagePicker from "expo-image-picker";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type { Deuda } from "@/lib/balances";
import type {
  PagoReportadoConComprobante,
  ParticipanteEventoDetalle,
} from "@/lib/types";
import { formatearMonto } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

export type AvisoPago = {
  titulo: string;
  mensaje: string;
  icono: keyof typeof Feather.glyphMap;
  color: string;
};

type ModalesPagosProps = {
  bottomInset: number;
  participanteBancarioSeleccionado: ParticipanteEventoDetalle | null;
  obtenerNombreContacto: (
    participante: ParticipanteEventoDetalle,
    fallback?: string,
  ) => string;
  onCerrarDatosBancarios: () => void;
  onCopiarDatosBancarios: () => void;

  avisoPago: AvisoPago | null;
  onCerrarAvisoPago: () => void;

  modalReporteVisible: boolean;
  deudasDelUsuario: Deuda[];
  deudaSeleccionada: Deuda | null;
  participantesPorId: Map<string, string>;
  montoAReportar: string;
  comprobante: ImagePicker.ImagePickerAsset | null;
  reportandoPago: boolean;
  onCerrarReporte: () => void;
  onSeleccionarDeuda: (deuda: Deuda) => void;
  onChangeMontoAReportar: (texto: string) => void;
  onSeleccionarComprobante: () => void;
  onEnviarReportePago: () => void;

  modalConfirmacionVisible: boolean;
  pagosReportados: PagoReportadoConComprobante[];
  confirmandoPago: boolean;
  devolviendoPago: boolean;
  onCerrarConfirmacion: () => void;
  onAmpliarImagen: (url: string) => void;
  onDevolverPago: (pagoId: string) => void;
  onConfirmarPago: (pagoId: string) => void;
};

export function ModalesPagos({
  bottomInset,
  participanteBancarioSeleccionado,
  obtenerNombreContacto,
  onCerrarDatosBancarios,
  onCopiarDatosBancarios,
  avisoPago,
  onCerrarAvisoPago,
  modalReporteVisible,
  deudasDelUsuario,
  deudaSeleccionada,
  participantesPorId,
  montoAReportar,
  comprobante,
  reportandoPago,
  onCerrarReporte,
  onSeleccionarDeuda,
  onChangeMontoAReportar,
  onSeleccionarComprobante,
  onEnviarReportePago,
  modalConfirmacionVisible,
  pagosReportados,
  confirmandoPago,
  devolviendoPago,
  onCerrarConfirmacion,
  onAmpliarImagen,
  onDevolverPago,
  onConfirmarPago,
}: ModalesPagosProps) {
  const accionesDeshabilitadas = confirmandoPago || devolviendoPago;

  return (
    <>
      <Modal
        visible={Boolean(participanteBancarioSeleccionado)}
        transparent
        animationType="fade"
        onRequestClose={onCerrarDatosBancarios}
      >
        <View style={styles.modalOverlayCenter}>
          <View style={styles.modalBancoCard}>
            <View style={styles.modalHeader}>
              <View style={styles.deudaOptionInfo}>
                <Text style={styles.modalTitulo}>Datos bancarios</Text>
                <Text style={styles.deudaOptionSub}>
                  {participanteBancarioSeleccionado
                    ? obtenerNombreContacto(participanteBancarioSeleccionado)
                    : ""}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarDatosBancarios}
                accessibilityRole="button"
                accessibilityLabel="Cerrar datos bancarios"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {participanteBancarioSeleccionado?.datos_bancarios ? (
              <>
                {[
                  {
                    label: "Banco",
                    value:
                      participanteBancarioSeleccionado.datos_bancarios.banco,
                    icon: "credit-card" as const,
                  },
                  {
                    label: "Tipo de cuenta",
                    value:
                      participanteBancarioSeleccionado.datos_bancarios
                        .tipo_cuenta,
                    icon: "list" as const,
                  },
                  {
                    label: "Numero de cuenta",
                    value:
                      participanteBancarioSeleccionado.datos_bancarios
                        .numero_cuenta,
                    icon: "hash" as const,
                  },
                  {
                    label: "RUT",
                    value: participanteBancarioSeleccionado.datos_bancarios.rut,
                    icon: "user" as const,
                  },
                ].map((campo) => (
                  <View key={campo.label} style={styles.datoBancoRow}>
                    <View style={styles.datoBancoIcon}>
                      <Feather
                        name={campo.icon}
                        size={16}
                        color="rgba(255,255,255,0.65)"
                      />
                    </View>
                    <View style={styles.deudaOptionInfo}>
                      <Text style={styles.datoBancoLabel}>{campo.label}</Text>
                      <Text style={styles.datoBancoValor}>{campo.value}</Text>
                    </View>
                  </View>
                ))}

                <TouchableOpacity
                  style={[styles.botonReportarFinal, styles.copiarBancoBtn]}
                  onPress={onCopiarDatosBancarios}
                >
                  <Feather name="copy" size={17} color="#000000" />
                  <Text style={styles.botonReportarFinalText}>
                    Copiar datos
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.datosBancoVacios}>
                <Feather
                  name="lock"
                  size={24}
                  color="rgba(255,255,255,0.45)"
                />
                <Text style={styles.emptyText}>
                  No hay datos bancarios disponibles para este participante.
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(avisoPago)}
        transparent
        animationType="slide"
        onRequestClose={onCerrarAvisoPago}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.avisoPagoCard, { paddingBottom: 22 + bottomInset }]}
          >
            <View
              style={[
                styles.avisoPagoIcono,
                { borderColor: avisoPago?.color ?? "#FFFFFF" },
              ]}
            >
              <Feather
                name={avisoPago?.icono ?? "info"}
                size={24}
                color={avisoPago?.color ?? "#FFFFFF"}
              />
            </View>
            <Text style={styles.avisoPagoTitulo}>{avisoPago?.titulo}</Text>
            <Text style={styles.avisoPagoMensaje}>{avisoPago?.mensaje}</Text>
            <TouchableOpacity
              style={[styles.botonReportarFinal, styles.avisoPagoBoton]}
              onPress={onCerrarAvisoPago}
            >
              <Text style={styles.botonReportarFinalText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalReporteVisible}
        transparent
        animationType="slide"
        onRequestClose={onCerrarReporte}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: 20 + bottomInset }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>Reportar pago</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarReporte}
                disabled={reportandoPago}
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal de reportar pago"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Tus deudas del evento</Text>
            <ScrollView style={styles.deudasSelector}>
              {deudasDelUsuario.map((deuda, index) => {
                const seleccionada =
                  deudaSeleccionada?.deudorId === deuda.deudorId &&
                  deudaSeleccionada?.acreedorId === deuda.acreedorId &&
                  deudaSeleccionada?.monto === deuda.monto;
                const deudorNombre =
                  participantesPorId.get(deuda.deudorId) ?? deuda.deudorId;
                const acreedorNombre =
                  participantesPorId.get(deuda.acreedorId) ?? deuda.acreedorId;

                return (
                  <TouchableOpacity
                    key={`${deuda.deudorId}-${deuda.acreedorId}-${index}`}
                    style={[
                      styles.deudaOption,
                      seleccionada && styles.deudaOptionActiva,
                    ]}
                    onPress={() => onSeleccionarDeuda(deuda)}
                    disabled={reportandoPago}
                  >
                    <View style={styles.deudaOptionInfo}>
                      <Text style={styles.deudaOptionTitle}>
                        {deudorNombre}
                      </Text>
                      <Text style={styles.deudaOptionSub}>
                        Paga a {acreedorNombre}
                      </Text>
                      <Text style={styles.deudaOptionMonto}>
                        {formatearMonto(deuda.monto)}
                      </Text>
                    </View>
                    {seleccionada ? (
                      <Feather name="check-circle" size={20} color="#4CAF50" />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.modalLabel}>Monto a pagar</Text>
            <View style={styles.editarInputGroup}>
              <Text style={{ color: "#AAAAAA", fontSize: 18, marginRight: 8 }}>
                $
              </Text>
              <TextInput
                style={styles.editarInput}
                value={montoAReportar}
                onChangeText={onChangeMontoAReportar}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#666666"
              />
            </View>

            <Text style={styles.modalLabel}>Comprobante</Text>
            <TouchableOpacity
              style={styles.comprobanteBox}
              onPress={onSeleccionarComprobante}
              disabled={reportandoPago}
            >
              {comprobante ? (
                <>
                  <Image
                    source={{ uri: comprobante.uri }}
                    style={styles.comprobantePreview}
                  />
                  <View style={styles.comprobanteOverlay}>
                    <Feather name="image" size={16} color="#FFFFFF" />
                    <Text style={styles.comprobanteOverlayText}>Cambiar</Text>
                  </View>
                </>
              ) : (
                <>
                  <Feather name="upload" size={22} color="#FFFFFF" />
                  <Text style={styles.comprobanteText}>Seleccionar imagen</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.botonReportarFinal,
                reportandoPago && styles.botonDeshabilitado,
              ]}
              onPress={onEnviarReportePago}
              disabled={reportandoPago}
            >
              {reportandoPago ? (
                <ActivityIndicator color="#000000" />
              ) : (
                <Text style={styles.botonReportarFinalText}>Reportar</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalConfirmacionVisible}
        transparent
        animationType="slide"
        onRequestClose={onCerrarConfirmacion}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: 20 + bottomInset }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>Confirmar pagos</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarConfirmacion}
                disabled={accionesDeshabilitadas}
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal de confirmar pagos"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.pagosReportadosLista}>
              {pagosReportados.length === 0 ? (
                <Text style={styles.emptyText}>
                  No hay pagos reportados para revisar.
                </Text>
              ) : (
                pagosReportados.map((pago) => {
                  const deudorNombre =
                    participantesPorId.get(pago.deudor_id) ?? pago.deudor_id;
                  const acreedorNombre =
                    participantesPorId.get(pago.acreedor_id) ??
                    pago.acreedor_id;

                  return (
                    <View key={pago.id} style={styles.pagoReportadoCard}>
                      <View style={styles.pagoReportadoHeader}>
                        <View style={styles.deudaOptionInfo}>
                          <Text style={styles.deudaOptionTitle}>
                            {deudorNombre}
                          </Text>
                          <Text style={styles.deudaOptionSub}>
                            Reportó pago a {acreedorNombre}
                          </Text>
                        </View>
                        <Text style={styles.deudaOptionMonto}>
                          {formatearMonto(pago.monto)}
                        </Text>
                      </View>

                      <View style={styles.comprobanteLecturaBox}>
                        {pago.comprobanteUrl ? (
                          <TouchableOpacity
                            style={styles.imagenTocable}
                            onPress={() =>
                              onAmpliarImagen(pago.comprobanteUrl!)
                            }
                            activeOpacity={0.88}
                          >
                            <Image
                              source={{ uri: pago.comprobanteUrl }}
                              style={styles.comprobantePreview}
                              resizeMode="contain"
                            />
                            <View style={styles.verImagenBadge}>
                              <Feather
                                name="maximize-2"
                                size={14}
                                color="#FFFFFF"
                              />
                              <Text style={styles.verImagenText}>Ampliar</Text>
                            </View>
                          </TouchableOpacity>
                        ) : (
                          <View style={styles.comprobanteVacio}>
                            <Feather
                              name="image"
                              size={22}
                              color="rgba(255,255,255,0.45)"
                            />
                            <Text style={styles.cardSub}>
                              Sin comprobante disponible
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.accionesPagoRow}>
                        <TouchableOpacity
                          style={[
                            styles.botonPagoPendiente,
                            accionesDeshabilitadas && styles.botonDeshabilitado,
                          ]}
                          onPress={() => onDevolverPago(pago.id)}
                          disabled={accionesDeshabilitadas}
                        >
                          <Text style={styles.botonPagoPendienteText}>
                            Volver a pendiente
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.botonPagoSaldado,
                            accionesDeshabilitadas && styles.botonDeshabilitado,
                          ]}
                          onPress={() => onConfirmarPago(pago.id)}
                          disabled={accionesDeshabilitadas}
                        >
                          <Text style={styles.botonPagoSaldadoText}>
                            Saldado
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
