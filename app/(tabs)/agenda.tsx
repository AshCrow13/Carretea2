import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Contacts from "expo-contacts";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { agendaStyles as styles } from "@/components/agenda/agendaStyles";
import { ModalesAgenda } from "@/components/agenda/ModalesAgenda";
import { Alert } from "@/components/ui/AppAlert";
import {
  buscarUsuarioPorTelefono,
  createContactoConGrupos,
  deleteContacto,
  deleteContactos,
  getContactos,
  updateContactoConGrupos,
} from "@/lib/api/contactos";
import { createGrupo, deleteGrupo, getGrupos } from "@/lib/api/grupos";
import type { ContactoConGrupos, GrupoContacto } from "@/lib/types";
import {
  formatearTelefonoVisual,
  normalizarTelefono,
} from "@/lib/utils/telefono";

const ALFABETO = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export default function AgendaScreen() {
  "use no memo";
  const queryClient = useQueryClient();

  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoNumero, setNuevoNumero] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [menuGruposVisible, setMenuGruposVisible] = useState(false);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [nuevoNombreGrupo, setNuevoNombreGrupo] = useState("");
  const [modalEditarVisible, setModalEditarVisible] = useState(false);
  const [contactoEditando, setContactoEditando] =
    useState<ContactoConGrupos | null>(null);
  const [mostrarSelectorGrupos, setMostrarSelectorGrupos] = useState(false);
  const [menuOpcionesVisible, setMenuOpcionesVisible] = useState(false);
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [gruposSeleccionados, setGruposSeleccionados] = useState<string[]>([]);
  const [contactosSeleccionados, setContactosSeleccionados] = useState<
    string[]
  >([]);
  const [menuFiltroVisible, setMenuFiltroVisible] = useState(false);
  const [gruposFiltro, setGruposFiltro] = useState<string[]>([]);
  const [soloVinculados, setSoloVinculados] = useState(false);

  const [modalImportarVisible, setModalImportarVisible] = useState(false);
  const [contactosParaImportar, setContactosParaImportar] = useState<
    Contacts.Contact[]
  >([]);
  const [soloUsuariosCarretea, setSoloUsuariosCarretea] = useState(false);
  const [importando, setImportando] = useState(false);
  const [progresoImportacion, setProgresoImportacion] = useState({
    actual: 0,
    total: 0,
  });

  const listaScrollRef = useRef<ScrollView>(null);
  const offsetsPorLetra = useRef<Record<string, number>>({});

  const { data: contactos = [], isLoading: loadingContactos } = useQuery({
    queryKey: ["contactos"],
    queryFn: getContactos,
  });

  const { data: grupos = [], isLoading: loadingGrupos } = useQuery({
    queryKey: ["grupos"],
    queryFn: getGrupos,
  });

  useFocusEffect(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      queryClient.invalidateQueries({ queryKey: ["contactos-invitar"] });
      queryClient.invalidateQueries({ queryKey: ["grupos"] });
    }, [queryClient]),
  );

  useEffect(() => {
    offsetsPorLetra.current = {};
  }, [busqueda, gruposFiltro, soloVinculados, contactos.length]);

  const crearContactoMutation = useMutation({
    mutationFn: ({
      nombre,
      numero,
      gruposIds,
    }: {
      nombre: string;
      numero: string;
      gruposIds: string[];
    }) => createContactoConGrupos(nombre, numero, gruposIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      setNuevoNombre("");
      setNuevoNumero("");
      setGruposSeleccionados([]);
    },
    onError: () => Alert.alert("Error", "No se pudo guardar el contacto."),
  });

  const actualizarContactoMutation = useMutation({
    mutationFn: ({
      id,
      nombre,
      numero,
      gruposIds,
    }: {
      id: string;
      nombre: string;
      numero: string;
      gruposIds: string[];
    }) => updateContactoConGrupos(id, nombre, numero, gruposIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      setModalEditarVisible(false);
    },
    onError: () => Alert.alert("Error", "No se pudieron guardar los cambios."),
  });

  const borrarContactoMutation = useMutation({
    mutationFn: deleteContacto,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      setModalEditarVisible(false);
    },
  });

  const borrarContactosMutation = useMutation({
    mutationFn: deleteContactos,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contactos"] });
      setModoSeleccion(false);
      setContactosSeleccionados([]);
    },
  });

  const crearGrupoMutation = useMutation({
    mutationFn: createGrupo,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grupos"] });
      setNuevoNombreGrupo("");
      setIsCreatingGroup(false);
    },
    onError: (error: Error) => {
      Alert.alert("Error", error?.message ?? "No se pudo crear el grupo.");
    },
  });

  const borrarGrupoMutation = useMutation({
    mutationFn: deleteGrupo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["grupos"] }),
  });

  const toggleGrupoSeleccionado = (id: string) => {
    setGruposSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  };

  const toggleGrupoFiltro = (id: string) => {
    setGruposFiltro((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  };

  const irALetra = (letra: string) => {
    const offset = offsetsPorLetra.current[letra];
    if (offset === undefined) return;
    listaScrollRef.current?.scrollTo({ y: offset, animated: true });
  };

  const agregarContacto = () => {
    if (nuevoNombre.trim() === "") return;
    crearContactoMutation.mutate({
      nombre: nuevoNombre.trim(),
      numero: nuevoNumero,
      gruposIds: gruposSeleccionados,
    });
  };

  const guardarNuevoGrupo = () => {
    const nombreLimpio = nuevoNombreGrupo.trim();
    if (nombreLimpio === "") return setIsCreatingGroup(false);
    crearGrupoMutation.mutate(nombreLimpio);
  };

  const confirmarBorradoGrupo = (id: string, nombre: string) => {
    Alert.alert("Eliminar Grupo", `¿Deseas eliminar el grupo "${nombre}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => borrarGrupoMutation.mutate(id),
      },
    ]);
  };

  const abrirModalEditar = (contacto: ContactoConGrupos) => {
    setContactoEditando({
      ...contacto,
      gruposAsignados: contacto.gruposAsignados || [],
    });
    setMostrarSelectorGrupos(false);
    setModalEditarVisible(true);
  };

  const guardarEdicionContacto = () => {
    if (!contactoEditando) return;
    const gruposIds = contactoEditando.gruposAsignados.map((g) => g.id);
    actualizarContactoMutation.mutate({
      id: contactoEditando.id,
      nombre: contactoEditando.nombre,
      numero: contactoEditando.telefono || "",
      gruposIds,
    });
  };

  const confirmarBorradoContacto = () => {
    if (!contactoEditando) return;
    Alert.alert(
      "Eliminar Contacto",
      `¿Deseas eliminar a ${contactoEditando.nombre}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: () => borrarContactoMutation.mutate(contactoEditando.id),
        },
      ],
    );
  };

  const removerGrupoDeContacto = (grupoId: string) => {
    if (!contactoEditando) return;
    setContactoEditando({
      ...contactoEditando,
      gruposAsignados: contactoEditando.gruposAsignados.filter(
        (g) => g.id !== grupoId,
      ),
    });
  };

  const agregarGrupoAContacto = (grupo: GrupoContacto) => {
    if (!contactoEditando) return;
    setContactoEditando({
      ...contactoEditando,
      gruposAsignados: [...contactoEditando.gruposAsignados, grupo],
    });
    setMostrarSelectorGrupos(false);
  };

  const toggleSeleccionContacto = (id: string) => {
    setContactosSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id],
    );
  };

  const contactosFiltrados = contactos.filter((c) => {
    const coincideBusqueda = c.nombre
      .toLowerCase()
      .includes(busqueda.toLowerCase());
    const coincideGrupo =
      gruposFiltro.length === 0 ||
      c.gruposAsignados?.some((g) => gruposFiltro.includes(g.id));
    const coincideVinculado =
      !soloVinculados || Boolean(c.referencia_usuario_id);
    return coincideBusqueda && coincideGrupo && coincideVinculado;
  });

  const toggleSeleccionarTodos = () => {
    const idsVisibles = contactosFiltrados.map((c) => c.id);
    const todos =
      idsVisibles.length > 0 &&
      idsVisibles.every((id) => contactosSeleccionados.includes(id));
    setContactosSeleccionados(todos ? [] : idsVisibles);
  };

  const borrarContactosSeleccionados = () => {
    if (contactosSeleccionados.length === 0) return setModoSeleccion(false);
    Alert.alert(
      "Borrar Contactos",
      `¿Estás seguro de borrar ${contactosSeleccionados.length} contactos?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar",
          style: "destructive",
          onPress: () => borrarContactosMutation.mutate(contactosSeleccionados),
        },
      ],
    );
  };

  const prepararImportacion = async () => {
    const { status } = await Contacts.requestPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Aviso", "Permiso denegado para leer contactos.");
      return;
    }
    const { data } = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
    });
    if (data.length === 0) {
      Alert.alert("Aviso", "No hay contactos en este teléfono.");
      return;
    }

    const telefonosExistentes = new Set(
      contactos
        .map((c) => (c.telefono ? normalizarTelefono(String(c.telefono)) : ""))
        .filter(Boolean),
    );
    const nuevos = data.filter((c) => {
      const rawTel = c.phoneNumbers?.[0]?.number ?? "";
      const tel = rawTel ? normalizarTelefono(rawTel) : "";
      return c.name && tel && !telefonosExistentes.has(tel);
    });

    if (nuevos.length === 0) {
      Alert.alert(
        "Aviso",
        "Todos los contactos del teléfono ya están en tu agenda.",
      );
      return;
    }

    setContactosParaImportar(nuevos);
    setSoloUsuariosCarretea(false);
    setModalImportarVisible(true);
  };

  const cancelarImportacion = () => {
    if (importando) return;
    setModalImportarVisible(false);
    setContactosParaImportar([]);
  };

  const ejecutarImportacion = async () => {
    setImportando(true);
    setProgresoImportacion({ actual: 0, total: contactosParaImportar.length });

    let importados = 0;
    let omitidos = 0;
    let fallidos = 0;

    for (let i = 0; i < contactosParaImportar.length; i++) {
      const c = contactosParaImportar[i];
      const tel = c.phoneNumbers?.[0]?.number?.replace(/\s/g, "") || "";
      try {
        let usuarioIdResuelto: string | null | undefined;
        if (soloUsuariosCarretea) {
          const { usuarioId } = await buscarUsuarioPorTelefono(tel);
          if (!usuarioId) {
            omitidos++;
            setProgresoImportacion({
              actual: i + 1,
              total: contactosParaImportar.length,
            });
            continue;
          }
          usuarioIdResuelto = usuarioId;
        }
        await createContactoConGrupos(c.name!, tel, [], usuarioIdResuelto);
        importados++;
      } catch {
        fallidos++;
      }
      setProgresoImportacion({
        actual: i + 1,
        total: contactosParaImportar.length,
      });
    }

    queryClient.invalidateQueries({ queryKey: ["contactos"] });
    setImportando(false);
    setModalImportarVisible(false);
    setContactosParaImportar([]);

    if (fallidos === 0 && omitidos === 0) {
      Alert.alert("Listo", `${importados} contactos importados.`);
    } else {
      const detalle = [
        omitidos > 0 && `${omitidos} omitidos (sin cuenta en Carretea)`,
        fallidos > 0 && `${fallidos} fallaron`,
      ]
        .filter(Boolean)
        .join(", ");
      Alert.alert(
        "Importación finalizada",
        `Se importaron ${importados} contactos. ${detalle}.`,
      );
    }
  };

  const filtrosActivos = gruposFiltro.length + (soloVinculados ? 1 : 0);
  const todosSeleccionados =
    contactosFiltrados.length > 0 &&
    contactosFiltrados.every((c) => contactosSeleccionados.includes(c.id));

  const primeraLetraDe = (nombre: string) => {
    const letra = nombre.trim().charAt(0).toUpperCase();
    return ALFABETO.includes(letra) ? letra : "#";
  };

  const inicialContacto = (nombre: string) => {
    const inicial = nombre.trim().charAt(0).toUpperCase();
    return inicial || "?";
  };

  const letrasConContactos = new Set(
    contactosFiltrados.map((c) => primeraLetraDe(c.nombre)),
  );

  const gruposDisponibles = grupos.filter(
    (g) => !contactoEditando?.gruposAsignados?.some((cg) => cg.id === g.id),
  );

  return (
    <View style={styles.root}>
      <View style={styles.container}>
        <View style={styles.formCard}>
          <View style={styles.headerForm}>
            <View style={styles.headerTextContainer}>
              <Text style={styles.title}>Agenda</Text>
              <Text style={styles.subtitle}>
                agregar contactos para gestionar y compartir eventos
              </Text>
            </View>
            <View style={styles.iconCircle}>
              <Feather name="hash" size={28} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.addRow}>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={agregarContacto}
              accessibilityRole="button"
              accessibilityLabel="Agregar contacto"
            >
              <Feather name="plus" size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={styles.miniInputContainer}>
              <Feather
                name="user"
                size={12}
                color="#AAAAAA"
                style={styles.miniIcon}
              />
              <TextInput
                style={styles.miniInput}
                placeholder="Nombre"
                placeholderTextColor="#666666"
                value={nuevoNombre}
                onChangeText={setNuevoNombre}
              />
            </View>
            <View style={styles.miniInputContainer}>
              <Feather
                name="phone"
                size={12}
                color="#AAAAAA"
                style={styles.miniIcon}
              />
              <TextInput
                style={styles.miniInput}
                placeholder="Número"
                placeholderTextColor="#666666"
                keyboardType="phone-pad"
                value={nuevoNumero}
                onChangeText={(text) =>
                  setNuevoNumero(formatearTelefonoVisual(text))
                }
                maxLength={15}
              />
            </View>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => setMenuGruposVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Gestionar grupos"
            >
              <Feather name="users" size={14} color="#AAAAAA" />
            </TouchableOpacity>
          </View>

          {modoSeleccion ? (
            <View style={styles.selectionModeRow}>
              <TouchableOpacity
                style={styles.selectAllRow}
                onPress={toggleSeleccionarTodos}
              >
                <View style={styles.checkbox}>
                  {todosSeleccionados && (
                    <Feather name="check" size={12} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.selectAllText}>Todos</Text>
              </TouchableOpacity>
              <Text style={styles.selectionCountText}>
                {contactosSeleccionados.length} seleccionados
              </Text>
              <TouchableOpacity
                style={styles.cancelSelectionBtn}
                onPress={() => {
                  setModoSeleccion(false);
                  setContactosSeleccionados([]);
                }}
              >
                <Text style={styles.cancelSelectionText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteSelectionBtn}
                onPress={borrarContactosSeleccionados}
                accessibilityRole="button"
                accessibilityLabel="Eliminar contactos seleccionados"
              >
                <Feather name="trash-2" size={20} color="#FF5555" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.searchRow}>
              <View style={styles.searchInputContainer}>
                <Feather
                  name="search"
                  size={18}
                  color="#AAAAAA"
                  style={styles.searchIcon}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Buscar"
                  placeholderTextColor="#666666"
                  value={busqueda}
                  onChangeText={setBusqueda}
                />
              </View>
              <TouchableOpacity
                style={styles.filterBtn}
                onPress={() => setMenuFiltroVisible(true)}
              >
                <Feather
                  name="filter"
                  size={20}
                  color={filtrosActivos > 0 ? "#4CAF50" : "#AAAAAA"}
                />
                {filtrosActivos > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{filtrosActivos}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => setMenuOpcionesVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Más opciones de agenda"
              >
                <Feather name="more-vertical" size={16} color="#AAAAAA" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.listAndIndexContainer}>
            {loadingContactos || loadingGrupos ? (
              <View style={styles.estadoVacioContainer}>
                <ActivityIndicator color="#FFFFFF" />
              </View>
            ) : contactosFiltrados.length === 0 ? (
              <View style={styles.estadoVacioContainer}>
                <Feather
                  name={contactos.length === 0 ? "users" : "search"}
                  size={22}
                  color="rgba(255,255,255,0.35)"
                />
                <Text style={styles.estadoVacioText}>
                  {contactos.length === 0
                    ? "Todavía no tienes contactos en tu agenda."
                    : "Sin resultados para tu búsqueda o filtro."}
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  ref={listaScrollRef}
                  style={styles.contactsColumn}
                  showsVerticalScrollIndicator={false}
                >
                  {contactosFiltrados.map((contacto) => {
                    const letra = primeraLetraDe(contacto.nombre);
                    return (
                      <View
                        key={contacto.id}
                        style={styles.contactRow}
                        onLayout={(evento) => {
                          if (offsetsPorLetra.current[letra] === undefined) {
                            offsetsPorLetra.current[letra] =
                              evento.nativeEvent.layout.y;
                          }
                        }}
                      >
                        <View style={styles.contactInfo}>
                          {modoSeleccion && (
                            <TouchableOpacity
                              style={styles.multiSelectCheckbox}
                              onPress={() =>
                                toggleSeleccionContacto(contacto.id)
                              }
                              accessibilityRole="checkbox"
                              accessibilityLabel={`Seleccionar a ${contacto.nombre}`}
                              accessibilityState={{
                                checked: contactosSeleccionados.includes(
                                  contacto.id,
                                ),
                              }}
                            >
                              {contactosSeleccionados.includes(contacto.id) && (
                                <Feather
                                  name="check"
                                  size={14}
                                  color="#FFFFFF"
                                />
                              )}
                            </TouchableOpacity>
                          )}
                          <View
                            style={[
                              styles.contactAvatar,
                              contacto.referencia_usuario_id &&
                                styles.contactAvatarVinculado,
                            ]}
                          >
                            {contacto.foto_url ? (
                              <Image
                                source={{ uri: contacto.foto_url }}
                                style={styles.contactAvatarImage}
                                resizeMode="cover"
                              />
                            ) : (
                              <Text style={styles.contactAvatarText}>
                                {inicialContacto(contacto.nombre)}
                              </Text>
                            )}
                          </View>
                          <View style={styles.contactTextContainer}>
                            <View style={styles.contactNameRow}>
                              <Text style={styles.contactName}>
                                {contacto.nombre}
                              </Text>
                              {contacto.gruposAsignados?.length > 0 && (
                                <View style={styles.miniTagsContainer}>
                                  {contacto.gruposAsignados.map((grupo) => (
                                    <View
                                      key={grupo.id}
                                      style={styles.miniTag}
                                    >
                                      <Text style={styles.miniTagText}>
                                        {grupo.nombre}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              )}
                            </View>
                            {contacto.telefono ? (
                              <Text style={styles.contactPhone}>
                                {contacto.telefono}
                              </Text>
                            ) : (
                              <Text style={styles.contactPhoneEmpty}>
                                número (opcional)
                              </Text>
                            )}
                          </View>
                        </View>
                        {!modoSeleccion && (
                          <TouchableOpacity
                            style={styles.editBtn}
                            onPress={() => abrirModalEditar(contacto)}
                            accessibilityRole="button"
                            accessibilityLabel={`Editar a ${contacto.nombre}`}
                          >
                            <Feather name="edit-2" size={16} color="#FFFFFF" />
                          </TouchableOpacity>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
                <View style={styles.indexColumn}>
                  {ALFABETO.map((letra) => (
                    <TouchableOpacity
                      key={letra}
                      onPress={() => irALetra(letra)}
                      hitSlop={{ top: 1, bottom: 1, left: 4, right: 4 }}
                    >
                      <Text
                        style={[
                          styles.indexLetter,
                          !letrasConContactos.has(letra) &&
                            styles.indexLetterVacia,
                        ]}
                      >
                        {letra}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
          </View>
        </View>
      </View>

      <ModalesAgenda
        grupos={grupos}
        menuGruposVisible={menuGruposVisible}
        isCreatingGroup={isCreatingGroup}
        nuevoNombreGrupo={nuevoNombreGrupo}
        gruposSeleccionados={gruposSeleccionados}
        onCerrarMenuGrupos={() => {
          setMenuGruposVisible(false);
          setIsCreatingGroup(false);
        }}
        onSetIsCreatingGroup={setIsCreatingGroup}
        onChangeNuevoNombreGrupo={setNuevoNombreGrupo}
        onGuardarNuevoGrupo={guardarNuevoGrupo}
        onToggleGrupoSeleccionado={toggleGrupoSeleccionado}
        onConfirmarBorradoGrupo={confirmarBorradoGrupo}
        menuFiltroVisible={menuFiltroVisible}
        filtrosActivos={filtrosActivos}
        soloVinculados={soloVinculados}
        gruposFiltro={gruposFiltro}
        onCerrarMenuFiltro={() => setMenuFiltroVisible(false)}
        onLimpiarFiltros={() => {
          setGruposFiltro([]);
          setSoloVinculados(false);
        }}
        onToggleSoloVinculados={() => setSoloVinculados((prev) => !prev)}
        onToggleGrupoFiltro={toggleGrupoFiltro}
        modalImportarVisible={modalImportarVisible}
        importando={importando}
        progresoImportacion={progresoImportacion}
        contactosParaImportar={contactosParaImportar}
        soloUsuariosCarretea={soloUsuariosCarretea}
        onCancelarImportacion={cancelarImportacion}
        onToggleSoloUsuariosCarretea={() =>
          setSoloUsuariosCarretea((prev) => !prev)
        }
        onEjecutarImportacion={ejecutarImportacion}
        modalEditarVisible={modalEditarVisible}
        contactoEditando={contactoEditando}
        mostrarSelectorGrupos={mostrarSelectorGrupos}
        gruposDisponibles={gruposDisponibles}
        onCerrarModalEditar={() => setModalEditarVisible(false)}
        onConfirmarBorradoContacto={confirmarBorradoContacto}
        onChangeContactoEditando={setContactoEditando}
        onRemoverGrupoDeContacto={removerGrupoDeContacto}
        onToggleMostrarSelectorGrupos={() =>
          setMostrarSelectorGrupos((prev) => !prev)
        }
        onAgregarGrupoAContacto={agregarGrupoAContacto}
        onGuardarEdicionContacto={guardarEdicionContacto}
        menuOpcionesVisible={menuOpcionesVisible}
        onCerrarMenuOpciones={() => setMenuOpcionesVisible(false)}
        onActivarModoSeleccion={() => {
          setModoSeleccion(true);
          setMenuOpcionesVisible(false);
        }}
        onPrepararImportacion={() => {
          setMenuOpcionesVisible(false);
          setTimeout(() => prepararImportacion(), 300);
        }}
      />
    </View>
  );
}
