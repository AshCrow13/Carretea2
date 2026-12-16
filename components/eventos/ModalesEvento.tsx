import Feather from "@expo/vector-icons/Feather";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { RefObject } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import GlassCard from "@/components/ui/GlassCard";
import type {
  ComprobanteConUrl,
  ContactoConGrupos,
  GastoConPagadorItem,
  GrupoContacto,
  ParticipanteEventoDetalle,
} from "@/lib/types";
import { formatearMonto } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

type ModalesEventoProps = {
  topInset: number;
  bottomInset: number;

  modalInvitarVisible: boolean;
  puedeGestionarParticipantes: boolean;
  botonGrupoInvitarRef: RefObject<View | null>;
  grupoSeleccionadoInvitar: { id: string; nombre: string };
  loadingContactosInvitar: boolean;
  contactosParaInvitarFiltrados: ContactoConGrupos[];
  invitandoContacto: boolean;
  invitandoContactoId?: string;
  yaEstaInvitado: (contacto: ContactoConGrupos) => boolean;
  onAbrirDropdownGrupos: () => void;
  onInvitarContacto: (contactoId: string) => void;
  onCerrarInvitar: () => void;

  modalEliminarVisible: boolean;
  loadingParticipantes: boolean;
  participantes: ParticipanteEventoDetalle[];
  eliminandoParticipante: boolean;
  obtenerNombreContacto: (
    participante: ParticipanteEventoDetalle,
    fallback?: string,
  ) => string;
  onConfirmarQuitarParticipante: (contactoId: string, nombre: string) => void;
  onCerrarEliminar: () => void;

  modalOpcionesGastoVisible: boolean;
  gastoSeleccionado: GastoConPagadorItem | null;
  agregandoBoleta: boolean;
  onCerrarOpcionesGasto: () => void;
  onAgregarBoletaSeleccionado: () => void;
  onVerBoletasSeleccionado: () => void;

  modalBoletasVisible: boolean;
  gastoBoletas: GastoConPagadorItem | null;
  cargandoBoletas: boolean;
  boletasGasto: ComprobanteConUrl[];
  onCerrarBoletas: () => void;
  onAmpliarImagen: (url: string) => void;
  onSeleccionarBoletaGasto: (gasto: GastoConPagadorItem) => void;

  imagenAmpliada: string | null;
  onCerrarImagenAmpliada: () => void;

  modalEditarEventoVisible: boolean;
  editNombre: string;
  editDescripcion: string;
  editUbicacion: string;
  editFecha: Date;
  showEditDatePicker: boolean;
  editModoFecha: "date" | "time";
  actualizandoEvento: boolean;
  onChangeEditNombre: (texto: string) => void;
  onChangeEditDescripcion: (texto: string) => void;
  onChangeEditUbicacion: (texto: string) => void;
  onAbrirPickerFecha: (modo: "date" | "time") => void;
  onChangeFecha: (fecha: Date) => void;
  onCerrarPickerFecha: () => void;
  onGuardarEdicionEvento: () => void;
  onCerrarEditarEvento: () => void;

  modalGruposInvitarVisible: boolean;
  posDropdownInvitar: { top: number; left: number } | null;
  grupos: GrupoContacto[];
  onSeleccionarGrupoInvitar: (grupo: { id: string; nombre: string }) => void;
  onCerrarGruposInvitar: () => void;
};

export function ModalesEvento({
  topInset,
  bottomInset,
  modalInvitarVisible,
  puedeGestionarParticipantes,
  botonGrupoInvitarRef,
  grupoSeleccionadoInvitar,
  loadingContactosInvitar,
  contactosParaInvitarFiltrados,
  invitandoContacto,
  invitandoContactoId,
  yaEstaInvitado,
  onAbrirDropdownGrupos,
  onInvitarContacto,
  onCerrarInvitar,
  modalEliminarVisible,
  loadingParticipantes,
  participantes,
  eliminandoParticipante,
  obtenerNombreContacto,
  onConfirmarQuitarParticipante,
  onCerrarEliminar,
  modalOpcionesGastoVisible,
  gastoSeleccionado,
  agregandoBoleta,
  onCerrarOpcionesGasto,
  onAgregarBoletaSeleccionado,
  onVerBoletasSeleccionado,
  modalBoletasVisible,
  gastoBoletas,
  cargandoBoletas,
  boletasGasto,
  onCerrarBoletas,
  onAmpliarImagen,
  onSeleccionarBoletaGasto,
  imagenAmpliada,
  onCerrarImagenAmpliada,
  modalEditarEventoVisible,
  editNombre,
  editDescripcion,
  editUbicacion,
  editFecha,
  showEditDatePicker,
  editModoFecha,
  actualizandoEvento,
  onChangeEditNombre,
  onChangeEditDescripcion,
  onChangeEditUbicacion,
  onAbrirPickerFecha,
  onChangeFecha,
  onCerrarPickerFecha,
  onGuardarEdicionEvento,
  onCerrarEditarEvento,
  modalGruposInvitarVisible,
  posDropdownInvitar,
  grupos,
  onSeleccionarGrupoInvitar,
  onCerrarGruposInvitar,
}: ModalesEventoProps) {
  return (
    <>
      <Modal
        visible={modalInvitarVisible && puedeGestionarParticipantes}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlayCentrado}>
          <GlassCard style={styles.invitarPopupCard}>
            <View style={styles.agregarPartHeader}>
              <Text style={styles.modalTitle}>Invitar participante</Text>
              <TouchableOpacity
                ref={botonGrupoInvitarRef}
                style={styles.dropdownGrupo}
                onPress={onAbrirDropdownGrupos}
              >
                <Text style={styles.dropdownText} numberOfLines={1}>
                  {grupoSeleccionadoInvitar.nombre}
                </Text>
                <Feather name="chevron-down" size={16} color="#AAAAAA" />
              </TouchableOpacity>
            </View>

            {loadingContactosInvitar ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : contactosParaInvitarFiltrados.length === 0 ? (
              <Text style={styles.emptyText}>
                No tienes contactos disponibles en este grupo.
              </Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }}>
                {contactosParaInvitarFiltrados.map((c) => {
                  const invitado = yaEstaInvitado(c);
                  const invitandoEste =
                    invitandoContacto && invitandoContactoId === c.id;

                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.contactRow,
                        invitado && styles.contactRowDisabled,
                      ]}
                      onPress={() => !invitado && onInvitarContacto(c.id)}
                      disabled={invitado || invitandoContacto}
                    >
                      <Text
                        style={[
                          styles.contactNombre,
                          invitado && { color: "#555" },
                        ]}
                      >
                        {c.nombre}
                      </Text>
                      {invitado ? (
                        <Text style={styles.yaInvitadoText}>Ya invitado</Text>
                      ) : invitandoEste ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Feather name="plus" size={18} color="#FFFFFF" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.cancelBtn, { marginTop: 12 }]}
              onPress={onCerrarInvitar}
            >
              <Text style={styles.cancelBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>
      </Modal>

      <Modal
        visible={modalEliminarVisible && puedeGestionarParticipantes}
        transparent
        animationType="fade"
      >
        <View style={styles.modalOverlayCentrado}>
          <GlassCard style={styles.invitarPopupCard}>
            <Text style={styles.modalTitle}>Eliminar participante</Text>

            {loadingParticipantes ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : participantes.length === 0 ? (
              <Text style={styles.emptyText}>No hay participantes.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 320 }}>
                {participantes.map((p) => {
                  const nombre = obtenerNombreContacto(p);
                  const esCreadorFila = p.rol === "creador";

                  return (
                    <View
                      key={p.contacto_id}
                      style={styles.editarParticipanteRow}
                    >
                      <Text style={styles.editarParticipanteNombre}>
                        {nombre}
                      </Text>
                      {esCreadorFila ? (
                        <Text style={styles.editarParticipanteCreadorTag}>
                          Organizador
                        </Text>
                      ) : (
                        <TouchableOpacity
                          onPress={() =>
                            onConfirmarQuitarParticipante(p.contacto_id, nombre)
                          }
                          disabled={eliminandoParticipante}
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar a ${nombre} del evento`}
                        >
                          <Feather name="x" size={18} color="#FF6B6B" />
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}

            <TouchableOpacity
              style={[styles.cancelBtn, { marginTop: 12 }]}
              onPress={onCerrarEliminar}
            >
              <Text style={styles.cancelBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </GlassCard>
        </View>
      </Modal>

      <Modal
        visible={modalOpcionesGastoVisible}
        transparent
        animationType="slide"
        onRequestClose={onCerrarOpcionesGasto}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: 20 + bottomInset }]}>
            <View style={styles.opcionesGastoHeader}>
              <View style={styles.opcionesGastoIcono}>
                <Feather name="file-text" size={22} color="#FFFFFF" />
              </View>
              <View style={styles.deudaOptionInfo}>
                <Text style={styles.modalTitulo}>Boletas</Text>
                <Text style={styles.opcionesGastoTitulo} numberOfLines={2}>
                  {gastoSeleccionado?.descripcion ?? "Gasto"}
                </Text>
                {gastoSeleccionado ? (
                  <Text style={styles.opcionesGastoMonto}>
                    {formatearMonto(gastoSeleccionado.monto_total)}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarOpcionesGasto}
                accessibilityRole="button"
                accessibilityLabel="Cerrar opciones de gasto"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.opcionGastoBoton}
              onPress={onAgregarBoletaSeleccionado}
              disabled={agregandoBoleta}
            >
              <View style={styles.opcionGastoIconoAccion}>
                <Feather name="upload" size={20} color="#FFFFFF" />
              </View>
              <View style={styles.deudaOptionInfo}>
                <Text style={styles.opcionGastoTitulo}>Agregar boleta</Text>
                <Text style={styles.opcionGastoSub}>
                  Sube una imagen y asóciala a este gasto.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color="rgba(255,255,255,0.35)"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionGastoBoton}
              onPress={onVerBoletasSeleccionado}
            >
              <View style={styles.opcionGastoIconoAccion}>
                <Feather name="image" size={20} color="#FFFFFF" />
              </View>
              <View style={styles.deudaOptionInfo}>
                <Text style={styles.opcionGastoTitulo}>Ver boletas</Text>
                <Text style={styles.opcionGastoSub}>
                  Revisa las imágenes guardadas por el grupo.
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color="rgba(255,255,255,0.35)"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.opcionesGastoCancelar}
              onPress={onCerrarOpcionesGasto}
            >
              <Text style={styles.opcionesGastoCancelarText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalBoletasVisible}
        transparent
        animationType="slide"
        onRequestClose={onCerrarBoletas}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: 20 + bottomInset }]}>
            <View style={styles.modalHeader}>
              <View style={styles.deudaOptionInfo}>
                <Text style={styles.modalTitulo}>Boletas del gasto</Text>
                {gastoBoletas ? (
                  <Text style={styles.deudaOptionSub}>
                    {gastoBoletas.descripcion}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarBoletas}
                disabled={agregandoBoleta}
                accessibilityRole="button"
                accessibilityLabel="Cerrar boletas del gasto"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {cargandoBoletas ? (
              <ActivityIndicator
                color="#FFFFFF"
                style={{ marginVertical: 28 }}
              />
            ) : boletasGasto.length === 0 ? (
              <View style={styles.comprobanteVacio}>
                <Feather
                  name="image"
                  size={24}
                  color="rgba(255,255,255,0.45)"
                />
                <Text style={styles.emptyText}>
                  Este gasto todavía no tiene boletas.
                </Text>
              </View>
            ) : (
              <ScrollView style={styles.boletasLista}>
                {boletasGasto.map((boleta) => (
                  <View key={boleta.id} style={styles.boletaCard}>
                    <TouchableOpacity
                      style={styles.imagenTocable}
                      onPress={() => onAmpliarImagen(boleta.url)}
                      activeOpacity={0.88}
                    >
                      <Image
                        source={{ uri: boleta.url }}
                        style={styles.comprobantePreview}
                        resizeMode="contain"
                      />
                      <View style={styles.verImagenBadge}>
                        <Feather name="maximize-2" size={14} color="#FFFFFF" />
                        <Text style={styles.verImagenText}>Ampliar</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            {gastoBoletas ? (
              <TouchableOpacity
                style={[
                  styles.botonReportarFinal,
                  agregandoBoleta && styles.botonDeshabilitado,
                ]}
                onPress={() => onSeleccionarBoletaGasto(gastoBoletas)}
                disabled={agregandoBoleta}
              >
                {agregandoBoleta ? (
                  <ActivityIndicator color="#000000" />
                ) : (
                  <Text style={styles.botonReportarFinalText}>
                    Agregar boleta
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(imagenAmpliada)}
        transparent
        animationType="fade"
        onRequestClose={onCerrarImagenAmpliada}
      >
        <View style={styles.imagenAmpliadaOverlay}>
          <TouchableOpacity
            style={[styles.imagenAmpliadaCerrar, { top: 18 + topInset }]}
            onPress={onCerrarImagenAmpliada}
            accessibilityRole="button"
            accessibilityLabel="Cerrar imagen ampliada"
          >
            <Feather name="x" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          {imagenAmpliada ? (
            <Image
              source={{ uri: imagenAmpliada }}
              style={styles.imagenAmpliada}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>

      <Modal
        visible={modalEditarEventoVisible}
        transparent
        animationType="fade"
        onRequestClose={onCerrarEditarEvento}
      >
        <View style={styles.modalOverlayCentrado}>
          <GlassCard style={styles.invitarPopupCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitulo}>Editar evento</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={onCerrarEditarEvento}
                disabled={actualizandoEvento}
                accessibilityRole="button"
                accessibilityLabel="Cerrar edición de evento"
              >
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalLabel}>Nombre</Text>
              <View style={styles.editarInputGroup}>
                <Feather
                  name="edit-3"
                  size={16}
                  color="#AAAAAA"
                  style={styles.editarIcon}
                />
                <TextInput
                  style={styles.editarInput}
                  value={editNombre}
                  onChangeText={onChangeEditNombre}
                  placeholder="Nombre del evento"
                  placeholderTextColor="#666666"
                  maxLength={50}
                />
              </View>

              <Text style={styles.modalLabel}>Descripción</Text>
              <View
                style={[
                  styles.editarInputGroup,
                  styles.editarInputGroupMultiline,
                ]}
              >
                <TextInput
                  style={[styles.editarInput, styles.editarInputMultiline]}
                  value={editDescripcion}
                  onChangeText={onChangeEditDescripcion}
                  placeholder="Detalles adicionales sobre el evento"
                  placeholderTextColor="#666666"
                  multiline
                  maxLength={200}
                />
              </View>

              <Text style={styles.modalLabel}>Ubicación</Text>
              <View style={styles.editarInputGroup}>
                <Feather
                  name="navigation"
                  size={16}
                  color="#AAAAAA"
                  style={styles.editarIcon}
                />
                <TextInput
                  style={styles.editarInput}
                  value={editUbicacion}
                  onChangeText={onChangeEditUbicacion}
                  placeholder="Ubicación (opcional)"
                  placeholderTextColor="#666666"
                  maxLength={100}
                />
              </View>

              <Text style={styles.modalLabel}>Fecha y hora</Text>
              <View style={styles.editarDateRow}>
                <TouchableOpacity
                  style={styles.editarDateBtn}
                  onPress={() => onAbrirPickerFecha("date")}
                >
                  <Feather name="calendar" size={16} color="#AAAAAA" />
                  <Text style={styles.editarDateBtnText}>
                    {editFecha.toLocaleDateString("es-CL")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.editarDateBtn}
                  onPress={() => onAbrirPickerFecha("time")}
                >
                  <Feather name="clock" size={16} color="#AAAAAA" />
                  <Text style={styles.editarDateBtnText}>
                    {editFecha.toLocaleTimeString("es-CL", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </Text>
                </TouchableOpacity>
              </View>
              {showEditDatePicker && (
                <DateTimePicker
                  value={editFecha}
                  mode={editModoFecha}
                  is24Hour={false}
                  display="default"
                  onChange={(_, selected) => {
                    if (Platform.OS !== "ios") {
                      onCerrarPickerFecha();
                    }
                    if (selected) onChangeFecha(selected);
                  }}
                />
              )}

              <TouchableOpacity
                style={[
                  styles.botonReportarFinal,
                  styles.editarGuardarBtn,
                  (actualizandoEvento || !editNombre.trim()) &&
                    styles.botonDeshabilitado,
                ]}
                onPress={onGuardarEdicionEvento}
                disabled={actualizandoEvento || !editNombre.trim()}
              >
                {actualizandoEvento ? (
                  <ActivityIndicator color="#000000" />
                ) : (
                  <Text style={styles.botonReportarFinalText}>
                    Guardar cambios
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </GlassCard>
        </View>
      </Modal>

      <Modal
        visible={modalGruposInvitarVisible}
        transparent
        animationType="fade"
      >
        <TouchableOpacity
          style={styles.dropdownOverlay}
          activeOpacity={1}
          onPress={onCerrarGruposInvitar}
        >
          <View
            style={[
              styles.dropdownModalContainer,
              posDropdownInvitar && {
                position: "absolute",
                top: posDropdownInvitar.top,
                left: posDropdownInvitar.left,
              },
            ]}
          >
            <ScrollView style={{ maxHeight: 300 }}>
              <TouchableOpacity
                style={styles.dropdownItem}
                onPress={() => {
                  onSeleccionarGrupoInvitar({ id: "todos", nombre: "Todos" });
                  onCerrarGruposInvitar();
                }}
              >
                <Text
                  style={[
                    styles.dropdownItemText,
                    grupoSeleccionadoInvitar.id === "todos" && {
                      color: "#FFFFFF",
                      fontWeight: "bold",
                    },
                  ]}
                >
                  Todos
                </Text>
              </TouchableOpacity>
              <View style={styles.divisorDropdown} />
              {grupos.map((grupo) => (
                <TouchableOpacity
                  key={grupo.id}
                  style={styles.dropdownItem}
                  onPress={() => {
                    onSeleccionarGrupoInvitar({
                      id: grupo.id,
                      nombre: grupo.nombre,
                    });
                    onCerrarGruposInvitar();
                  }}
                >
                  <Text
                    style={[
                      styles.dropdownItemText,
                      grupoSeleccionadoInvitar.id === grupo.id && {
                        color: "#FFFFFF",
                        fontWeight: "bold",
                      },
                    ]}
                  >
                    {grupo.nombre}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}
