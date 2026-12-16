import Feather from "@expo/vector-icons/Feather";
import type * as Contacts from "expo-contacts";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type { ContactoConGrupos, GrupoContacto } from "@/lib/types";
import { formatearTelefonoVisual } from "@/lib/utils/telefono";
import { agendaStyles as styles } from "./agendaStyles";

type ModalesAgendaProps = {
  grupos: GrupoContacto[];

  menuGruposVisible: boolean;
  isCreatingGroup: boolean;
  nuevoNombreGrupo: string;
  gruposSeleccionados: string[];
  onCerrarMenuGrupos: () => void;
  onSetIsCreatingGroup: (v: boolean) => void;
  onChangeNuevoNombreGrupo: (v: string) => void;
  onGuardarNuevoGrupo: () => void;
  onToggleGrupoSeleccionado: (id: string) => void;
  onConfirmarBorradoGrupo: (id: string, nombre: string) => void;

  menuFiltroVisible: boolean;
  filtrosActivos: number;
  soloVinculados: boolean;
  gruposFiltro: string[];
  onCerrarMenuFiltro: () => void;
  onLimpiarFiltros: () => void;
  onToggleSoloVinculados: () => void;
  onToggleGrupoFiltro: (id: string) => void;

  modalImportarVisible: boolean;
  importando: boolean;
  progresoImportacion: { actual: number; total: number };
  contactosParaImportar: Contacts.Contact[];
  soloUsuariosCarretea: boolean;
  onCancelarImportacion: () => void;
  onToggleSoloUsuariosCarretea: () => void;
  onEjecutarImportacion: () => void;

  modalEditarVisible: boolean;
  contactoEditando: ContactoConGrupos | null;
  mostrarSelectorGrupos: boolean;
  gruposDisponibles: GrupoContacto[];
  onCerrarModalEditar: () => void;
  onConfirmarBorradoContacto: () => void;
  onChangeContactoEditando: (contacto: ContactoConGrupos) => void;
  onRemoverGrupoDeContacto: (grupoId: string) => void;
  onToggleMostrarSelectorGrupos: () => void;
  onAgregarGrupoAContacto: (grupo: GrupoContacto) => void;
  onGuardarEdicionContacto: () => void;

  menuOpcionesVisible: boolean;
  onCerrarMenuOpciones: () => void;
  onActivarModoSeleccion: () => void;
  onPrepararImportacion: () => void;
};

export function ModalesAgenda({
  grupos,
  menuGruposVisible,
  isCreatingGroup,
  nuevoNombreGrupo,
  gruposSeleccionados,
  onCerrarMenuGrupos,
  onSetIsCreatingGroup,
  onChangeNuevoNombreGrupo,
  onGuardarNuevoGrupo,
  onToggleGrupoSeleccionado,
  onConfirmarBorradoGrupo,
  menuFiltroVisible,
  filtrosActivos,
  soloVinculados,
  gruposFiltro,
  onCerrarMenuFiltro,
  onLimpiarFiltros,
  onToggleSoloVinculados,
  onToggleGrupoFiltro,
  modalImportarVisible,
  importando,
  progresoImportacion,
  contactosParaImportar,
  soloUsuariosCarretea,
  onCancelarImportacion,
  onToggleSoloUsuariosCarretea,
  onEjecutarImportacion,
  modalEditarVisible,
  contactoEditando,
  mostrarSelectorGrupos,
  gruposDisponibles,
  onCerrarModalEditar,
  onConfirmarBorradoContacto,
  onChangeContactoEditando,
  onRemoverGrupoDeContacto,
  onToggleMostrarSelectorGrupos,
  onAgregarGrupoAContacto,
  onGuardarEdicionContacto,
  menuOpcionesVisible,
  onCerrarMenuOpciones,
  onActivarModoSeleccion,
  onPrepararImportacion,
}: ModalesAgendaProps) {
  return (
    <>
      <Modal visible={menuGruposVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onCerrarMenuGrupos}
        >
          <TouchableOpacity activeOpacity={1} style={styles.groupDropdown}>
            <TouchableOpacity
              style={styles.createGroupRow}
              onPress={() => onSetIsCreatingGroup(true)}
            >
              <Text style={styles.createGroupText}>Crear Grupo</Text>
            </TouchableOpacity>
            <View style={styles.groupDivider} />
            {isCreatingGroup && (
              <View style={styles.groupRowContainer}>
                <View style={[styles.groupCheckRow, { paddingVertical: 0 }]}>
                  <View style={styles.checkbox} />
                  <TextInput
                    style={styles.inlineInput}
                    value={nuevoNombreGrupo}
                    onChangeText={onChangeNuevoNombreGrupo}
                    placeholder="Nombre..."
                    placeholderTextColor="#666666"
                    autoFocus
                    onSubmitEditing={onGuardarNuevoGrupo}
                  />
                </View>
                <TouchableOpacity
                  style={styles.deleteGroupBtn}
                  onPress={onGuardarNuevoGrupo}
                  accessibilityRole="button"
                  accessibilityLabel="Guardar nuevo grupo"
                >
                  <Feather name="check" size={18} color="#4CAF50" />
                </TouchableOpacity>
              </View>
            )}
            {grupos.map((grupo) => (
              <View key={grupo.id} style={styles.groupRowContainer}>
                <TouchableOpacity
                  style={styles.groupCheckRow}
                  onPress={() => onToggleGrupoSeleccionado(grupo.id)}
                >
                  <View style={styles.checkbox}>
                    {gruposSeleccionados.includes(grupo.id) && (
                      <Feather name="check" size={12} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.groupText}>{grupo.nombre}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.deleteGroupBtn}
                  onPress={() => onConfirmarBorradoGrupo(grupo.id, grupo.nombre)}
                  accessibilityRole="button"
                  accessibilityLabel={`Eliminar grupo ${grupo.nombre}`}
                >
                  <Feather name="trash-2" size={16} color="#FF5555" />
                </TouchableOpacity>
              </View>
            ))}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal visible={menuFiltroVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onCerrarMenuFiltro}
        >
          <TouchableOpacity activeOpacity={1} style={styles.groupDropdown}>
            <View style={styles.filterHeaderRow}>
              <Text style={styles.createGroupText}>Filtrar</Text>
              {filtrosActivos > 0 && (
                <TouchableOpacity onPress={onLimpiarFiltros}>
                  <Text style={styles.filterClearText}>Limpiar</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={styles.groupDivider} />
            <TouchableOpacity
              style={styles.groupCheckRow}
              onPress={onToggleSoloVinculados}
            >
              <View style={styles.checkbox}>
                {soloVinculados && (
                  <Feather name="check" size={12} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.groupText}>Agrupar por Vinculados</Text>
            </TouchableOpacity>
            <View style={styles.groupDivider} />
            <Text style={styles.filtroGruposLabel}>Por grupo</Text>
            {grupos.length === 0 ? (
              <Text style={styles.noMoreGroupsText}>
                Todavía no creaste grupos.
              </Text>
            ) : (
              grupos.map((grupo) => (
                <TouchableOpacity
                  key={grupo.id}
                  style={styles.groupCheckRow}
                  onPress={() => onToggleGrupoFiltro(grupo.id)}
                >
                  <View style={styles.checkbox}>
                    {gruposFiltro.includes(grupo.id) && (
                      <Feather name="check" size={12} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.groupText}>{grupo.nombre}</Text>
                </TouchableOpacity>
              ))
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={modalImportarVisible}
        transparent
        animationType="fade"
        onRequestClose={onCancelarImportacion}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.importCard}>
            <Text style={styles.editTitle}>Importar contactos</Text>
            {importando ? (
              <View style={styles.importProgresoContainer}>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.importProgresoText}>
                  Importando {progresoImportacion.actual} de{" "}
                  {progresoImportacion.total}...
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.importSubtitle}>
                  Se importarán {contactosParaImportar.length} contactos nuevos.
                </Text>
                <TouchableOpacity
                  style={styles.importCheckboxRow}
                  onPress={onToggleSoloUsuariosCarretea}
                >
                  <View style={styles.checkbox}>
                    {soloUsuariosCarretea && (
                      <Feather name="check" size={12} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.importCheckboxLabel}>
                    Solo importar contactos usuarios de Carretea
                  </Text>
                </TouchableOpacity>
                <View style={styles.importBotonesRow}>
                  <TouchableOpacity
                    style={styles.cancelSelectionBtn}
                    onPress={onCancelarImportacion}
                  >
                    <Text style={styles.cancelSelectionText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveBtn}
                    onPress={onEjecutarImportacion}
                  >
                    <Text style={styles.saveBtnText}>Importar</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={modalEditarVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onCerrarModalEditar}
          />
          <View style={styles.editContactCard}>
            <View style={styles.editHeader}>
              <Text style={styles.editTitle}>Editar Contacto</Text>
              <TouchableOpacity
                onPress={onConfirmarBorradoContacto}
                accessibilityRole="button"
                accessibilityLabel="Eliminar contacto"
              >
                <Feather name="trash-2" size={20} color="#FF5555" />
              </TouchableOpacity>
            </View>
            {contactoEditando && (
              <>
                <View style={styles.editInputGroup}>
                  <Feather
                    name="user"
                    size={16}
                    color="#AAAAAA"
                    style={styles.editIcon}
                  />
                  <TextInput
                    style={styles.editInput}
                    value={contactoEditando.nombre}
                    onChangeText={(text) =>
                      onChangeContactoEditando({
                        ...contactoEditando,
                        nombre: text,
                      })
                    }
                    placeholder="Nombre"
                    placeholderTextColor="#666666"
                  />
                </View>
                <View style={styles.editInputGroup}>
                  <Feather
                    name="phone"
                    size={16}
                    color="#AAAAAA"
                    style={styles.editIcon}
                  />
                  <TextInput
                    style={styles.editInput}
                    value={contactoEditando.telefono ?? ""}
                    onChangeText={(text) =>
                      onChangeContactoEditando({
                        ...contactoEditando,
                        telefono: formatearTelefonoVisual(text),
                      })
                    }
                    placeholder="Número (opcional)"
                    placeholderTextColor="#666666"
                    keyboardType="phone-pad"
                    maxLength={15}
                  />
                </View>
                <Text style={styles.groupsLabel}>Grupos asignados:</Text>
                <View style={styles.tagsContainer}>
                  {contactoEditando.gruposAsignados.map((grupo) => (
                    <View key={grupo.id} style={styles.groupTag}>
                      <Text style={styles.groupTagText}>{grupo.nombre}</Text>
                      <TouchableOpacity
                        style={styles.groupTagRemove}
                        onPress={() => onRemoverGrupoDeContacto(grupo.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Quitar grupo ${grupo.nombre}`}
                      >
                        <Feather name="x" size={12} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.addGroupTagBtn}
                    onPress={onToggleMostrarSelectorGrupos}
                    accessibilityRole="button"
                    accessibilityLabel={
                      mostrarSelectorGrupos
                        ? "Ocultar selector de grupos"
                        : "Mostrar selector de grupos"
                    }
                  >
                    <Feather
                      name={mostrarSelectorGrupos ? "minus" : "plus"}
                      size={14}
                      color="#AAAAAA"
                    />
                  </TouchableOpacity>
                </View>
                {mostrarSelectorGrupos && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.availableGroupsScroll}
                  >
                    {gruposDisponibles.length === 0 ? (
                      <Text style={styles.noMoreGroupsText}>
                        No hay más grupos disponibles.
                      </Text>
                    ) : (
                      gruposDisponibles.map((grupo) => (
                        <TouchableOpacity
                          key={grupo.id}
                          style={styles.availableGroupBadge}
                          onPress={() => onAgregarGrupoAContacto(grupo)}
                        >
                          <Feather name="plus" size={12} color="#4CAF50" />
                          <Text style={styles.availableGroupText}>
                            {grupo.nombre}
                          </Text>
                        </TouchableOpacity>
                      ))
                    )}
                  </ScrollView>
                )}
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={onGuardarEdicionContacto}
                >
                  <Text style={styles.saveBtnText}>Guardar Cambios</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={menuOpcionesVisible} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onCerrarMenuOpciones}
        >
          <TouchableOpacity activeOpacity={1} style={styles.optionsDropdown}>
            <TouchableOpacity
              style={styles.optionsRow}
              onPress={onActivarModoSeleccion}
            >
              <Feather
                name="check-square"
                size={16}
                color="#FFFFFF"
                style={styles.optionsIcon}
              />
              <Text style={styles.optionsText}>Seleccionar varios</Text>
            </TouchableOpacity>
            <View style={styles.groupDivider} />
            <TouchableOpacity
              style={styles.optionsRow}
              onPress={onPrepararImportacion}
            >
              <Feather
                name="download"
                size={16}
                color="#FFFFFF"
                style={styles.optionsIcon}
              />
              <Text style={styles.optionsText}>Importar contactos</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}
