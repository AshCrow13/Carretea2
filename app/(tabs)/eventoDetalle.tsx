import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BalancesTab } from "@/components/eventos/BalancesTab";
import { eventoDetalleStyles as styles } from "@/components/eventos/eventoDetalleStyles";
import { FeedTab } from "@/components/eventos/FeedTab";
import { GastosTab } from "@/components/eventos/GastosTab";
import { ModalesEvento } from "@/components/eventos/ModalesEvento";
import { type AvisoPago, ModalesPagos } from "@/components/eventos/ModalesPagos";
import { ParticipantesTab } from "@/components/eventos/ParticipantesTab";
import { Alert } from "@/components/ui/AppAlert";
import GlassCard from "@/components/ui/GlassCard";

import type { Deuda } from "@/lib/balances";
import { useBalancesEvento } from "@/lib/realtime/useBalancesEvento";
import { supabase } from "@/lib/supabase";
import type {
  ComprobanteConUrl,
  ContactoConGrupos,
  DatosBancarios,
  GastoConPagadorItem,
  PagoReportadoConComprobante,
  ParticipanteEventoDetalle,
} from "@/lib/types";
import { formatearMonto } from "@/lib/utils/formato";
import { normalizarTelefono } from "@/lib/utils/telefono";

import { getContactosParaInvitar } from "@/lib/api/contactos";
import {
  actualizarEstadoEvento,
  actualizarRolParticipante,
  deleteEvento,
  eliminarParticipanteDelEvento,
  getEvento,
  invitarContactoAlEvento,
  obtenerAttendeesParaCalendar,
  salirDeEvento,
  updateEventoBasico,
} from "@/lib/api/eventos";
import {
  agregarComprobanteGasto,
  borrarGasto,
  getGastosConPagador,
  obtenerComprobantesGasto,
  obtenerParticipantesEvento,
} from "@/lib/api/gastos";
import { getGrupos } from "@/lib/api/grupos";
import {
  enviarRecordatorioManual,
  obtenerNotificacionesEvento,
} from "@/lib/api/notificaciones";
import {
  confirmarPago,
  devolverPagoAPendiente,
  obtenerPagosEvento,
  obtenerPagosReportadosEvento,
  reportarPago,
} from "@/lib/api/pagos";
import { obtenerEstadoGoogleCalendar } from "@/lib/api/usuarios";
import {
  actualizarEventoCalendar,
  crearEventoCalendar,
  eliminarEventoCalendar,
} from "@/services/googleCalendar";

const formatearFecha = (fechaString?: string | null) => {
  if (!fechaString) return "";
  return new Date(fechaString).toLocaleDateString("es-CL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

type Tab = "gastos" | "balances" | "participantes" | "feed";

export default function EventoDetalleScreen() {
  const { eventoId } = useLocalSearchParams<{ eventoId: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [tabActivo, setTabActivo] = useState<Tab>("gastos");
  const [modalReporteVisible, setModalReporteVisible] = useState(false);
  const [modalConfirmacionVisible, setModalConfirmacionVisible] =
    useState(false);
  const [deudaSeleccionada, setDeudaSeleccionada] = useState<Deuda | null>(
    null,
  );
  const [montoAReportar, setMontoAReportar] = useState<string>("");
  const [comprobante, setComprobante] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [pagosReportados, setPagosReportados] = useState<
    PagoReportadoConComprobante[]
  >([]);
  const [cargandoPagosReportados, setCargandoPagosReportados] = useState(false);
  const [modalBoletasVisible, setModalBoletasVisible] = useState(false);
  const [gastoBoletas, setGastoBoletas] = useState<GastoConPagadorItem | null>(
    null,
  );
  const [boletasGasto, setBoletasGasto] = useState<ComprobanteConUrl[]>([]);
  const [cargandoBoletas, setCargandoBoletas] = useState(false);
  const [imagenAmpliada, setImagenAmpliada] = useState<string | null>(null);
  const [modalOpcionesGastoVisible, setModalOpcionesGastoVisible] =
    useState(false);
  const [gastoSeleccionado, setGastoSeleccionado] =
    useState<GastoConPagadorItem | null>(null);
  const [avisoPago, setAvisoPago] = useState<AvisoPago | null>(null);
  const [modalInvitarVisible, setModalInvitarVisible] = useState(false);
  const [modalEliminarVisible, setModalEliminarVisible] = useState(false);
  const [modalEditarEventoVisible, setModalEditarEventoVisible] =
    useState(false);
  const [
    participanteBancarioSeleccionado,
    setParticipanteBancarioSeleccionado,
  ] = useState<ParticipanteEventoDetalle | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editDescripcion, setEditDescripcion] = useState("");
  const [editUbicacion, setEditUbicacion] = useState("");
  const [editFecha, setEditFecha] = useState(new Date());
  const [showEditDatePicker, setShowEditDatePicker] = useState(false);
  const [editModoFecha, setEditModoFecha] = useState<"date" | "time">("date");
  const botonGrupoInvitarRef = useRef<View | null>(null);
  const [posDropdownInvitar, setPosDropdownInvitar] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const [grupoSeleccionadoInvitar, setGrupoSeleccionadoInvitar] = useState({
    id: "todos",
    nombre: "Todos",
  });
  const [modalGruposInvitarVisible, setModalGruposInvitarVisible] =
    useState(false);

  const { data: evento, isLoading: loadingEvento } = useQuery({
    queryKey: ["evento", eventoId],
    queryFn: () => getEvento(eventoId),
    enabled: Boolean(eventoId),
  });

  const { data: gastos = [], isLoading: loadingGastos } = useQuery({
    queryKey: ["gastos-detalle", eventoId],
    queryFn: () => getGastosConPagador(eventoId),
    enabled: Boolean(eventoId),
  });

  const { data: participantes = [], isLoading: loadingParticipantes } =
    useQuery({
      queryKey: ["participantes", eventoId],
      queryFn: () => obtenerParticipantesEvento(eventoId),
      enabled: Boolean(eventoId),
    });

  const { data: contactosInvitar = [], isLoading: loadingContactosInvitar } =
    useQuery({
      queryKey: ["contactos-invitar"],
      queryFn: getContactosParaInvitar,
      enabled: Boolean(eventoId),
    });

  const { data: grupos = [] } = useQuery({
    queryKey: ["grupos"],
    queryFn: getGrupos,
  });

  const { balances, deudas, detalleParticipantes } =
    useBalancesEvento(eventoId);

  const { data: pagosEvento = [], isLoading: loadingPagosEvento } = useQuery({
    queryKey: ["pagos", eventoId],
    queryFn: () => obtenerPagosEvento(eventoId),
    enabled: Boolean(eventoId),
  });

  const { data: feedEvento = [], isLoading: loadingFeedEvento } = useQuery({
    queryKey: ["notificaciones-evento", eventoId],
    queryFn: () => obtenerNotificacionesEvento(eventoId, 40),
    enabled: Boolean(eventoId),
  });

  const { data: usuarioActualId } = useQuery({
    queryKey: ["usuario-actual-id"],
    queryFn: async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error) throw error;
      return user?.id ?? null;
    },
  });

  const obtenerNombreContacto = useCallback(
    (participante: ParticipanteEventoDetalle, fallback = "Participante") => {
      if (!participante) return fallback;
      const contacto = Array.isArray(participante.contactos)
        ? participante.contactos[0]
        : participante.contactos;
      if (!contacto) return fallback;

      const userId = contacto.referencia_usuario_id;
      if (userId) {
        if (userId === usuarioActualId) return "Tú";
        const miContacto = contactosInvitar.find(
          (c) => c.referencia_usuario_id === userId,
        );
        if (miContacto?.nombre) return miContacto.nombre;
        if (participante.usuario_nombre_real)
          return participante.usuario_nombre_real;
      }

      return contacto.nombre ?? fallback;
    },
    [contactosInvitar, usuarioActualId],
  );

  const obtenerContactoParticipante = (
    participante: ParticipanteEventoDetalle,
  ) =>
    Array.isArray(participante?.contactos)
      ? participante.contactos[0]
      : participante?.contactos;

  const obtenerClavePersona = (
    contacto: {
      id?: string;
      telefono?: string | null;
      referencia_usuario_id?: string | null;
    } | null | undefined,
    fallbackId?: string,
  ) => {
    if (!contacto && fallbackId) return `contacto:${fallbackId}`;
    if (!contacto) return null;
    if (contacto.referencia_usuario_id) {
      return `usuario:${contacto.referencia_usuario_id}`;
    }
    const telefonoNormalizado = contacto.telefono
      ? normalizarTelefono(contacto.telefono)
      : "";
    if (telefonoNormalizado) return `telefono:${telefonoNormalizado}`;
    return `contacto:${contacto.id ?? fallbackId}`;
  };

  const clavesParticipantes = useMemo(() => {
    const claves = new Set<string>();
    for (const participante of participantes) {
      const contacto = obtenerContactoParticipante(participante);
      const clave = obtenerClavePersona(contacto, participante.contacto_id);
      if (clave) claves.add(clave);
    }
    return claves;
  }, [participantes]);

  const yaEstaInvitado = (contacto: ContactoConGrupos) => {
    const clave = obtenerClavePersona(contacto, contacto?.id);
    return Boolean(clave && clavesParticipantes.has(clave));
  };

  const contactosParaInvitarFiltrados = contactosInvitar.filter((c) => {
    if (grupoSeleccionadoInvitar.id === "todos") return true;
    return c.gruposAsignados?.some(
      (g) => g.id === grupoSeleccionadoInvitar.id,
    );
  });

  const participantesPorId = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const participante of participantes) {
      mapa.set(participante.contacto_id, obtenerNombreContacto(participante));
    }
    return mapa;
  }, [participantes, obtenerNombreContacto]);

  const usuariosPorContactoId = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const participante of participantes) {
      const contacto = Array.isArray(participante.contactos)
        ? participante.contactos[0]
        : participante.contactos;
      if (contacto?.referencia_usuario_id) {
        mapa.set(participante.contacto_id, contacto.referencia_usuario_id);
      }
    }
    return mapa;
  }, [participantes]);

  const montoReportadoPorPar = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const pago of pagosEvento) {
      if (pago.estado !== "reportado") continue;
      const clave = `${pago.deudor_id}-${pago.acreedor_id}`;
      mapa.set(clave, (mapa.get(clave) ?? 0) + Number(pago.monto ?? 0));
    }
    return mapa;
  }, [pagosEvento]);

  const miContactoId = useMemo(() => {
    const participante = participantes.find((p) => {
      const contacto = Array.isArray(p.contactos)
        ? p.contactos[0]
        : p.contactos;
      return contacto?.referencia_usuario_id === usuarioActualId;
    });
    return participante?.contacto_id;
  }, [participantes, usuarioActualId]);

  const miResumen = useMemo(() => {
    if (!miContactoId || !balances) return { debe: 0, leDeben: 0 };
    const miBalance =
      balances.find((b) => b.contactoId === miContactoId)?.balance || 0;
    return {
      debe: miBalance < 0 ? Math.abs(miBalance) : 0,
      leDeben: miBalance > 0 ? miBalance : 0,
    };
  }, [balances, miContactoId]);

  const deudasDelUsuario = useMemo(
    () =>
      deudas
        .filter((deuda) => {
          const esDeudaDelUsuario =
            usuariosPorContactoId.get(deuda.deudorId) === usuarioActualId;
          const contactoDeudorId = usuariosPorContactoId.get(deuda.deudorId);
          const esInvitado = !contactoDeudorId;
          const soyOrganizador = evento?.creador_id === usuarioActualId;
          return esDeudaDelUsuario || (esInvitado && soyOrganizador);
        })
        .map((deuda) => {
          const clavePar = `${deuda.deudorId}-${deuda.acreedorId}`;
          const reportado = montoReportadoPorPar.get(clavePar) ?? 0;
          const montoRestante = Math.max(
            0,
            Number((deuda.monto - reportado).toFixed(2)),
          );
          return { ...deuda, monto: montoRestante };
        })
        .filter((deuda) => deuda.monto >= 0.01),
    [
      deudas,
      montoReportadoPorPar,
      usuarioActualId,
      usuariosPorContactoId,
      evento,
    ],
  );

  const esCreador = evento?.creador_id === usuarioActualId;
  const esAdministrador = participantes.some(
    (p) => p.contacto_id === miContactoId && p.rol === "administrador",
  );
  const puedeGestionar = esCreador || esAdministrador;
  const eventoCerrado = evento?.estado === "finalizado";
  const puedeModificarEvento = !eventoCerrado;
  const puedeGestionarParticipantes = puedeGestionar && puedeModificarEvento;

  useEffect(() => {
    if (puedeGestionarParticipantes) return;
    setModalInvitarVisible(false);
    setModalEliminarVisible(false);
    setModalEditarEventoVisible(false);
    setModalGruposInvitarVisible(false);
  }, [puedeGestionarParticipantes]);

  const invalidarQueriesPagosYGastos = () => {
    queryClient.invalidateQueries({ queryKey: ["gastos-detalle", eventoId] });
    queryClient.invalidateQueries({ queryKey: ["gastos", eventoId] });
    queryClient.invalidateQueries({ queryKey: ["total-gastos"] });
    queryClient.invalidateQueries({ queryKey: ["actividad-reciente"] });
    queryClient.invalidateQueries({ queryKey: ["balances", eventoId] });
    queryClient.invalidateQueries({ queryKey: ["pagos", eventoId] });
    queryClient.invalidateQueries({ queryKey: ["notificaciones"] });
    queryClient.invalidateQueries({ queryKey: ["notificaciones-no-leidas"] });
    queryClient.invalidateQueries({
      queryKey: ["notificaciones-evento", eventoId],
    });
  };

  const mostrarAvisoPago = (
    titulo: string,
    mensaje: string,
    icono: AvisoPago["icono"] = "info",
    color = "#FFFFFF",
  ) => setAvisoPago({ titulo, mensaje, icono, color });

  const actualizarEstadoMutation = useMutation({
    mutationFn: (estado: "abierto" | "finalizado") =>
      actualizarEstadoEvento(eventoId, estado),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
    },
    onError: (error: Error) => {
      Alert.alert(
        "Error",
        error?.message ?? "No se pudo actualizar el estado del evento.",
      );
    },
  });

  const actualizarEventoMutation = useMutation({
    mutationFn: async () => {
      const datos = {
        titulo: editNombre.trim(),
        descripcion: editDescripcion.trim(),
        ubicacion: editUbicacion.trim(),
        fechaEvento: editFecha.toISOString(),
      };
      if (evento?.google_event_id) {
        const { attendees } = await obtenerAttendeesParaCalendar(
          evento?.participantes_evento ?? [],
          evento?.creador_id,
        );
        await actualizarEventoCalendar(eventoId, evento.google_event_id, {
          titulo: datos.titulo,
          descripcion: datos.descripcion,
          fechaInicio: datos.fechaEvento,
          attendees,
        });
      }
      return updateEventoBasico(eventoId, datos);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
      setModalEditarEventoVisible(false);
    },
    onError: (error: Error) => {
      Alert.alert("Error", error?.message ?? "No se pudo actualizar el evento.");
    },
  });

  const cambiarRolParticipanteMutation = useMutation({
    mutationFn: ({
      contactoId,
      rol,
    }: {
      contactoId: string;
      rol: "invitado" | "administrador";
    }) => actualizarRolParticipante(eventoId, contactoId, rol),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["participantes", eventoId] });
    },
    onError: (error: Error) => {
      Alert.alert(
        "Error",
        error?.message ??
          "No se pudo actualizar los privilegios del participante.",
      );
    },
  });

  const eliminarParticipanteMutation = useMutation({
    mutationFn: (contactoId: string) =>
      eliminarParticipanteDelEvento(eventoId, contactoId),
    onSuccess: async () => {
      try {
        const eventoActualizado = await getEvento(eventoId);
        if (eventoActualizado?.google_event_id) {
          const { attendees } = await obtenerAttendeesParaCalendar(
            eventoActualizado.participantes_evento ?? [],
            eventoActualizado.creador_id,
          );
          await actualizarEventoCalendar(
            eventoId,
            eventoActualizado.google_event_id,
            {
              titulo: eventoActualizado.titulo,
              descripcion: eventoActualizado.descripcion ?? "",
              fechaInicio: eventoActualizado.fecha_evento,
              attendees,
            },
          );
        }
      } catch (e) {
        console.log("Error al sincronizar participante quitado con Calendar:", e);
      }
      queryClient.invalidateQueries({ queryKey: ["participantes", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
    },
    onError: (error: Error) => {
      Alert.alert("Error", error?.message ?? "No se pudo quitar al participante.");
    },
  });

  const invitarMutation = useMutation({
    mutationFn: (contactoId: string) =>
      invitarContactoAlEvento(eventoId, contactoId),
    onSuccess: async (_data, contactoId) => {
      try {
        const eventoActualizado = await getEvento(eventoId);
        if (eventoActualizado?.google_event_id) {
          const participantesTodos =
            eventoActualizado.participantes_evento ?? [];
          const participantesSinNuevo = participantesTodos.filter(
            (p) => p.contacto_id !== contactoId,
          );
          const { attendees: attendeesSinNuevo } =
            await obtenerAttendeesParaCalendar(
              participantesSinNuevo,
              eventoActualizado.creador_id,
            );
          const { attendees } = await obtenerAttendeesParaCalendar(
            participantesTodos,
            eventoActualizado.creador_id,
          );
          const datosEvento = {
            titulo: eventoActualizado.titulo,
            descripcion: eventoActualizado.descripcion ?? "",
            fechaInicio: eventoActualizado.fecha_evento,
          };
          await actualizarEventoCalendar(
            eventoId,
            eventoActualizado.google_event_id,
            { ...datosEvento, attendees: attendeesSinNuevo },
            "none",
          );
          await actualizarEventoCalendar(
            eventoId,
            eventoActualizado.google_event_id,
            { ...datosEvento, attendees },
            "all",
          );
        }
      } catch (e) {
        console.log("Error al sincronizar invitado con Calendar:", e);
      }

      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["participantes", eventoId] });
      setModalInvitarVisible(false);
      Alert.alert("¡Invitado!", "Contacto agregado al evento.");
    },
    onError: (error: Error) =>
      Alert.alert("Error", error.message || "No se pudo invitar al contacto."),
  });

  const eliminarEventoMutation = useMutation({
    mutationFn: async () => {
      if (evento?.google_event_id) {
        try {
          await eliminarEventoCalendar(eventoId, evento.google_event_id);
        } catch (e) {
          console.log("No se pudo eliminar de Google Calendar:", e);
        }
      }
      return deleteEvento(eventoId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
      router.back();
      Alert.alert("Eliminado", "El evento fue borrado.");
    },
    onError: () => Alert.alert("Error", "No se pudo eliminar el evento."),
  });

  const salirEventoMutation = useMutation({
    mutationFn: async () => {
      if (!miContactoId) {
        throw new Error(
          "No pudimos identificar tu participación en este evento.",
        );
      }
      await salirDeEvento(eventoId, miContactoId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["eventos"] });
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      queryClient.invalidateQueries({ queryKey: ["participantes", eventoId] });
      router.back();
      Alert.alert("Listo", "Saliste del evento.");
    },
    onError: (error: Error) =>
      Alert.alert("Error", error?.message ?? "No se pudo salir del evento."),
  });

  const borrarGastoMutation = useMutation({
    mutationFn: borrarGasto,
    onSuccess: invalidarQueriesPagosYGastos,
    onError: (error: Error) =>
      Alert.alert("No se pudo borrar", error?.message ?? "Intenta nuevamente."),
  });

  const reportarPagoMutation = useMutation({
    mutationFn: (params: {
      eventoId: string;
      deudorId: string;
      acreedorId: string;
      monto: number;
      comprobante: {
        uri: string;
        mimeType?: string | null;
        fileName?: string | null;
      };
    }) =>
      reportarPago(
        params.eventoId,
        params.deudorId,
        params.acreedorId,
        params.monto,
        params.comprobante,
      ),
    onSuccess: () => {
      invalidarQueriesPagosYGastos();
      cerrarModalReporte();
      mostrarAvisoPago(
        "Pago reportado",
        "El pago fue reportado correctamente.",
        "check-circle",
        "#4CAF50",
      );
    },
    onError: (error: Error) => {
      mostrarAvisoPago(
        "No se pudo reportar",
        error?.message ?? "Intenta nuevamente.",
        "alert-circle",
        "#FF6B6B",
      );
    },
  });

  const agregarBoletaGastoMutation = useMutation({
    mutationFn: (params: {
      gasto: GastoConPagadorItem;
      comprobante: {
        uri: string;
        mimeType?: string | null;
        fileName?: string | null;
      };
    }) => agregarComprobanteGasto(params.gasto.id, params.comprobante),
    onSuccess: async (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["gastos-detalle", eventoId] });
      Alert.alert("Boleta agregada", "La boleta quedó asociada al gasto.");
      if (modalBoletasVisible && gastoBoletas?.id === variables.gasto.id) {
        await cargarBoletasGasto(variables.gasto);
      }
    },
    onError: (error: Error) =>
      Alert.alert("No se pudo agregar", error?.message ?? "Intenta nuevamente."),
  });

  const confirmarPagoMutation = useMutation({
    mutationFn: (pagoId: string) => confirmarPago(pagoId),
    onSuccess: () => {
      invalidarQueriesPagosYGastos();
      cerrarModalConfirmacion();
      mostrarAvisoPago(
        "Pago confirmado",
        "El pago ha sido confirmado.",
        "check-circle",
        "#4CAF50",
      );
    },
    onError: (error: Error) =>
      mostrarAvisoPago(
        "No se pudo confirmar",
        error?.message ?? "Intenta nuevamente.",
        "alert-circle",
        "#FF6B6B",
      ),
  });

  const devolverPagoMutation = useMutation({
    mutationFn: (pagoId: string) => devolverPagoAPendiente(pagoId),
    onSuccess: () => {
      invalidarQueriesPagosYGastos();
      cerrarModalConfirmacion();
      mostrarAvisoPago(
        "Pago devuelto",
        "El pago volvió al estado pendiente.",
        "rotate-ccw",
      );
    },
    onError: (error: Error) =>
      mostrarAvisoPago(
        "No se pudo devolver",
        error?.message ?? "Intenta nuevamente.",
        "alert-circle",
        "#FF6B6B",
      ),
  });

  const enviarRecordatorioMutation = useMutation({
    mutationFn: ({ deudorId, monto }: { deudorId: string; monto: number }) =>
      enviarRecordatorioManual(eventoId, deudorId, monto),
    onSuccess: () => {
      mostrarAvisoPago(
        "Recordatorio enviado",
        "Se ha enviado una notificación al participante.",
        "bell",
        "#4CAF50",
      );
    },
    onError: (error: Error) => {
      mostrarAvisoPago(
        "No se pudo enviar",
        error?.message ?? "Hubo un problema al enviar el recordatorio.",
        "alert-circle",
        "#FF6B6B",
      );
    },
  });

  const tieneSaldoPendiente = miResumen.debe > 0 || miResumen.leDeben > 0;

  const confirmarSalirEvento = () => {
    if (eventoCerrado) {
      Alert.alert("Evento finalizado", "No puedes salir de un evento finalizado.");
      return;
    }
    if (tieneSaldoPendiente) {
      Alert.alert(
        "No puedes salir todavía",
        "Tienes saldos pendientes en este evento (deudas o pagos por recibir). Debes saldarlos antes de salir.",
      );
      return;
    }
    Alert.alert(
      "¿Salir del evento?",
      "Dejarás de ver este evento. Esta acción no se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Salir",
          style: "destructive",
          onPress: () => salirEventoMutation.mutate(),
        },
      ],
    );
  };

  const abrirModalEditarEvento = () => {
    if (!evento) return;
    setEditNombre(evento.titulo ?? "");
    setEditDescripcion(evento.descripcion ?? "");
    setEditUbicacion(evento.ubicacion ?? "");
    setEditFecha(
      evento.fecha_evento ? new Date(evento.fecha_evento) : new Date(),
    );
    setModalEditarEventoVisible(true);
  };

  const confirmarQuitarParticipante = (contactoId: string, nombre: string) => {
    if (eventoCerrado) {
      Alert.alert("Evento finalizado", "Reabre el evento para quitar participantes.");
      return;
    }
    Alert.alert("Quitar participante", `¿Quitar a ${nombre} del evento?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Quitar",
        style: "destructive",
        onPress: () => eliminarParticipanteMutation.mutate(contactoId),
      },
    ]);
  };

  const confirmarCambioEstado = () => {
    const finalizando = evento?.estado !== "finalizado";
    Alert.alert(
      finalizando ? "Finalizar evento" : "Reabrir evento",
      finalizando
        ? "¿Quieres marcar este evento como finalizado? Podrás reabrirlo después si lo necesitas."
        : "¿Quieres reabrir este evento?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: finalizando ? "Finalizar" : "Reabrir",
          onPress: () =>
            actualizarEstadoMutation.mutate(
              finalizando ? "finalizado" : "abierto",
            ),
        },
      ],
    );
  };

  const confirmarEliminar = () => {
    Alert.alert("¿Eliminar evento?", "Esta acción no se puede deshacer.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => eliminarEventoMutation.mutate(),
      },
    ]);
  };

  const confirmarBorradoGasto = (gastoId: string, descripcion: string) => {
    if (eventoCerrado) {
      Alert.alert("Evento finalizado", "Reabre el evento para borrar gastos.");
      return;
    }
    Alert.alert("Borrar gasto", `¿Quieres borrar "${descripcion}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Borrar",
        style: "destructive",
        onPress: () => borrarGastoMutation.mutate(gastoId),
      },
    ]);
  };

  const cerrarModalReporte = () => {
    setModalReporteVisible(false);
    setDeudaSeleccionada(null);
    setComprobante(null);
    setMontoAReportar("");
  };

  const cerrarModalConfirmacion = () => {
    setModalConfirmacionVisible(false);
    setPagosReportados([]);
  };

  const cerrarModalBoletas = () => {
    setModalBoletasVisible(false);
    setGastoBoletas(null);
    setBoletasGasto([]);
  };

  const abrirModalReporte = () => {
    if (!usuarioActualId) {
      mostrarAvisoPago("Un momento", "Aun estamos preparando tus datos.", "clock");
      return;
    }
    if (loadingPagosEvento) {
      mostrarAvisoPago("Un momento", "Estamos revisando tus pagos pendientes.", "loader");
      return;
    }
    if (deudasDelUsuario.length === 0) {
      mostrarAvisoPago(
        "Sin deudas",
        "No tienes pagos pendientes por reportar en este evento.",
        "check-circle",
        "#4CAF50",
      );
      return;
    }
    setDeudaSeleccionada(deudasDelUsuario[0]);
    setMontoAReportar(deudasDelUsuario[0].monto.toString());
    setComprobante(null);
    setModalReporteVisible(true);
  };

  const seleccionarComprobante = async () => {
    const permisos = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permisos.granted) {
      mostrarAvisoPago(
        "Permiso necesario",
        "Necesitamos acceso a tus fotos para adjuntar el comprobante.",
        "image",
      );
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.85,
    });
    if (!resultado.canceled) setComprobante(resultado.assets[0]);
  };

  const seleccionarBoletaGasto = async (gasto: GastoConPagadorItem) => {
    const permisos = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permisos.granted) {
      Alert.alert(
        "Permiso necesario",
        "Necesitamos acceso a tus fotos para adjuntar la boleta.",
      );
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.85,
    });
    if (resultado.canceled) return;
    agregarBoletaGastoMutation.mutate({
      gasto,
      comprobante: {
        uri: resultado.assets[0].uri,
        mimeType: resultado.assets[0].mimeType,
        fileName: resultado.assets[0].fileName,
      },
    });
  };

  const enviarReportePago = () => {
    if (!deudaSeleccionada) {
      mostrarAvisoPago("Selecciona una deuda", "Elige que deuda quieres reportar.", "list");
      return;
    }
    if (!comprobante) {
      mostrarAvisoPago(
        "Falta comprobante",
        "Agrega una imagen del comprobante antes de reportar.",
        "upload",
      );
      return;
    }
    const montoFinal = parseFloat(montoAReportar.replace(/[^0-9.]/g, ""));
    if (isNaN(montoFinal) || montoFinal <= 0) {
      mostrarAvisoPago(
        "Monto inválido",
        "Ingresa un monto válido mayor a 0.",
        "alert-circle",
        "#FF6B6B",
      );
      return;
    }
    if (montoFinal > deudaSeleccionada.monto) {
      mostrarAvisoPago(
        "Monto excedido",
        "No puedes reportar un pago mayor a tu deuda actual.",
        "alert-circle",
        "#FF6B6B",
      );
      return;
    }
    reportarPagoMutation.mutate({
      eventoId,
      deudorId: deudaSeleccionada.deudorId,
      acreedorId: deudaSeleccionada.acreedorId,
      monto: montoFinal,
      comprobante: {
        uri: comprobante.uri,
        mimeType: comprobante.mimeType,
        fileName: comprobante.fileName,
      },
    });
  };

  const cargarPagosReportados = async () => {
    if (!usuarioActualId) {
      mostrarAvisoPago("Un momento", "Aun estamos preparando tus datos.", "clock");
      return;
    }
    setCargandoPagosReportados(true);
    try {
      const pagos = await obtenerPagosReportadosEvento(eventoId);
      const pagosDelAcreedor = pagos.filter((pago) => {
        const acreedorUsuarioId = usuariosPorContactoId.get(pago.acreedor_id);
        const esInvitado = !acreedorUsuarioId;
        const soyOrganizador = evento?.creador_id === usuarioActualId;
        return (
          acreedorUsuarioId === usuarioActualId ||
          (esInvitado && soyOrganizador)
        );
      });
      if (pagosDelAcreedor.length === 0) {
        setPagosReportados([]);
        mostrarAvisoPago(
          "No hay reportes",
          "No hay pagos reportados donde aparezcas como acreedor (o responsable de un invitado).",
          "inbox",
        );
        return;
      }
      setPagosReportados(pagosDelAcreedor);
      setModalConfirmacionVisible(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudo consultar pagos.";
      mostrarAvisoPago("Error", msg, "alert-circle", "#FF6B6B");
    } finally {
      setCargandoPagosReportados(false);
    }
  };

  const cargarBoletasGasto = async (gasto: GastoConPagadorItem) => {
    setGastoBoletas(gasto);
    setCargandoBoletas(true);
    setModalBoletasVisible(true);
    try {
      const comprobantes = await obtenerComprobantesGasto(gasto.id);
      setBoletasGasto(comprobantes);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "No se pudieron cargar boletas.";
      Alert.alert("Error", msg);
      cerrarModalBoletas();
    } finally {
      setCargandoBoletas(false);
    }
  };

  const copiarDatosBancarios = async () => {
    const datos = participanteBancarioSeleccionado?.datos_bancarios as
      | DatosBancarios
      | null
      | undefined;
    if (!datos || !participanteBancarioSeleccionado) return;
    const nombre = obtenerNombreContacto(participanteBancarioSeleccionado);
    const texto = [
      nombre,
      `Banco: ${datos.banco}`,
      `Tipo de cuenta: ${datos.tipo_cuenta}`,
      `Numero de cuenta: ${datos.numero_cuenta}`,
      `RUT: ${datos.rut}`,
    ].join("\n");
    await Clipboard.setStringAsync(texto);
    setParticipanteBancarioSeleccionado(null);
    mostrarAvisoPago(
      "Copiado",
      "Los datos bancarios quedaron en el portapapeles.",
      "copy",
      "#4CAF50",
    );
  };

  const agregarACalendar = async () => {
    try {
      const conectado = await obtenerEstadoGoogleCalendar();
      if (!conectado) {
        Alert.alert(
          "Conecta Google",
          "Ve a tu perfil y conecta Google Calendar primero.",
        );
        return;
      }
      const { attendees, sinEmail } = await obtenerAttendeesParaCalendar(
        evento?.participantes_evento ?? [],
        evento?.creador_id,
      );
      await crearEventoCalendar(eventoId, {
        titulo: evento?.titulo ?? "Evento",
        descripcion: evento?.descripcion ?? "",
        fechaInicio: evento?.fecha_evento ?? new Date().toISOString(),
        attendees,
      });
      queryClient.invalidateQueries({ queryKey: ["evento", eventoId] });
      if (sinEmail.length > 0) {
        Alert.alert(
          "Agregado con aviso",
          `Evento agregado a Google Calendar. Estos participantes no tienen email y no recibieron invitación: ${sinEmail.join(", ")}`,
        );
      } else {
        Alert.alert(
          "¡Listo!",
          "Evento agregado a Google Calendar con invitaciones enviadas.",
        );
      }
    } catch (error) {
      console.log("Error:", error);
      Alert.alert("Error", "No se pudo agregar a Google Calendar.");
    }
  };

  const montoTotal = gastos.reduce(
    (acc, g) => acc + (g.monto_total ?? 0),
    0,
  );

  if (loadingEvento) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.container}>
        <GlassCard style={styles.headerCard}>
          <View style={styles.headerLeft}>
            <View style={styles.titleRow}>
              <Text style={styles.eventoTitulo} numberOfLines={1}>
                {evento?.titulo}
              </Text>
              <View
                style={[
                  styles.estadoBadge,
                  evento?.estado === "finalizado" && styles.estadoBadgeCerrado,
                ]}
              >
                <Text
                  style={[
                    styles.estadoBadgeText,
                    evento?.estado === "finalizado" &&
                      styles.estadoBadgeTextCerrado,
                  ]}
                >
                  {evento?.estado}
                </Text>
              </View>
            </View>

            {evento?.descripcion ? (
              <Text style={styles.eventoDesc} numberOfLines={2}>
                {evento.descripcion}
              </Text>
            ) : null}

            <View style={styles.infoPillsWrap}>
              <View style={styles.infoPills}>
                <View style={styles.pill}>
                  <Feather
                    name="calendar"
                    size={11}
                    color="rgba(255,255,255,0.5)"
                  />
                  <Text style={styles.pillText}>
                    {formatearFecha(evento?.fecha_evento)}
                  </Text>
                </View>
                <View style={styles.pill}>
                  <Feather
                    name="users"
                    size={11}
                    color="rgba(255,255,255,0.5)"
                  />
                  <Text style={styles.pillText}>
                    {participantes.length} personas
                  </Text>
                </View>
              </View>
              {puedeGestionarParticipantes || esCreador ? (
                <View style={styles.infoPills}>
                  {puedeGestionarParticipantes ? (
                    <TouchableOpacity
                      style={[styles.pill, styles.pillBoton]}
                      onPress={abrirModalEditarEvento}
                    >
                      <Feather
                        name="edit-3"
                        size={11}
                        color="rgba(255,255,255,0.5)"
                      />
                      <Text style={styles.pillText}>Editar</Text>
                    </TouchableOpacity>
                  ) : null}
                  {esCreador ? (
                    <TouchableOpacity
                      style={[styles.pill, styles.pillBoton]}
                      onPress={confirmarCambioEstado}
                      disabled={actualizarEstadoMutation.isPending}
                    >
                      <Feather
                        name={
                          evento?.estado === "finalizado"
                            ? "rotate-ccw"
                            : "check-circle"
                        }
                        size={11}
                        color="rgba(255,255,255,0.5)"
                      />
                      <Text style={styles.pillText}>
                        {evento?.estado === "finalizado"
                          ? "Reabrir evento"
                          : "Finalizar evento"}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>

            {(puedeGestionar || evento?.google_event_id) && (
              <TouchableOpacity
                style={[
                  styles.calendarBtn,
                  evento?.google_event_id && styles.calendarBtnSynced,
                ]}
                onPress={agregarACalendar}
                disabled={Boolean(evento?.google_event_id) || !puedeGestionar}
              >
                <Feather
                  name={evento?.google_event_id ? "check-circle" : "calendar"}
                  size={13}
                  color={evento?.google_event_id ? "#4CAF50" : "#FFFFFF"}
                />
                <Text
                  style={[
                    styles.calendarBtnText,
                    evento?.google_event_id && styles.calendarBtnTextSynced,
                  ]}
                >
                  {evento?.google_event_id
                    ? "Agregado a Google Calendar"
                    : "Agregar a Google Calendar"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.headerRight}>
            <View style={styles.iconosRow}>
              {esCreador ? (
                <TouchableOpacity
                  onPress={confirmarEliminar}
                  accessibilityRole="button"
                  accessibilityLabel="Eliminar evento"
                >
                  <Feather
                    name="trash-2"
                    size={16}
                    color="rgba(255,82,82,0.7)"
                  />
                </TouchableOpacity>
              ) : eventoCerrado ? null : (
                <TouchableOpacity
                  onPress={confirmarSalirEvento}
                  disabled={salirEventoMutation.isPending}
                  accessibilityRole="button"
                  accessibilityLabel="Salir del evento"
                >
                  <Feather
                    name="log-out"
                    size={16}
                    color="rgba(255,82,82,0.7)"
                  />
                </TouchableOpacity>
              )}
            </View>
            <View
              style={{
                alignItems: "flex-end",
                flex: 1,
                justifyContent: "center",
              }}
            >
              <Text style={styles.totalMonto}>
                {formatearMonto(montoTotal)}
              </Text>
              <Text style={styles.totalLabel}>Total gastado</Text>
            </View>
          </View>
        </GlassCard>

        <View style={styles.tabBar}>
          {(["gastos", "balances", "participantes", "feed"] as Tab[]).map(
            (tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tab, tabActivo === tab && styles.tabActivo]}
                onPress={() => setTabActivo(tab)}
              >
                <Text
                  style={[
                    styles.tabText,
                    tabActivo === tab && styles.tabTextActivo,
                  ]}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.contenido}
          contentContainerStyle={styles.scrollPadding}
        >
          {tabActivo === "gastos" && (
            <GastosTab
              gastos={gastos}
              loadingGastos={loadingGastos}
              participantesPorId={participantesPorId}
              puedeModificarEvento={puedeModificarEvento}
              agregandoBoleta={agregarBoletaGastoMutation.isPending}
              borrandoGasto={borrarGastoMutation.isPending}
              formatearFecha={formatearFecha}
              onAbrirOpcionesGasto={(gasto) => {
                setGastoSeleccionado(gasto);
                setModalOpcionesGastoVisible(true);
              }}
              onConfirmarBorradoGasto={confirmarBorradoGasto}
            />
          )}

          {tabActivo === "balances" && (
            <BalancesTab
              miResumen={miResumen}
              deudas={deudas}
              detalleParticipantes={detalleParticipantes}
              participantesPorId={participantesPorId}
              usuariosPorContactoId={usuariosPorContactoId}
              usuarioActualId={usuarioActualId}
              creadorId={evento?.creador_id}
              enviandoRecordatorio={enviarRecordatorioMutation.isPending}
              reportandoPago={reportarPagoMutation.isPending}
              cargandoPagosReportados={cargandoPagosReportados}
              procesandoConfirmacion={
                confirmarPagoMutation.isPending ||
                devolverPagoMutation.isPending
              }
              onEnviarRecordatorio={(deudorId, monto) =>
                enviarRecordatorioMutation.mutate({ deudorId, monto })
              }
              onAbrirModalReporte={abrirModalReporte}
              onCargarPagosReportados={cargarPagosReportados}
            />
          )}

          {tabActivo === "participantes" && (
            <ParticipantesTab
              participantes={participantes}
              loadingParticipantes={loadingParticipantes}
              balances={balances}
              puedeGestionarParticipantes={puedeGestionarParticipantes}
              esCreador={esCreador}
              puedeModificarEvento={puedeModificarEvento}
              cambiandoRol={cambiarRolParticipanteMutation.isPending}
              obtenerNombreContacto={obtenerNombreContacto}
              onAbrirModalInvitar={() => {
                if (!puedeGestionarParticipantes) return;
                setGrupoSeleccionadoInvitar({ id: "todos", nombre: "Todos" });
                setModalInvitarVisible(true);
              }}
              onAbrirModalEliminar={() => {
                if (!puedeGestionarParticipantes) return;
                setModalEliminarVisible(true);
              }}
              onSeleccionarParticipante={setParticipanteBancarioSeleccionado}
              onCambiarRol={(contactoId, rol) =>
                cambiarRolParticipanteMutation.mutate({ contactoId, rol })
              }
            />
          )}

          {tabActivo === "feed" && (
            <FeedTab
              feedEvento={feedEvento}
              loadingFeedEvento={loadingFeedEvento}
            />
          )}
        </ScrollView>
      </View>

      {tabActivo === "gastos" && puedeModificarEvento && (
        <View style={styles.fabWrapper}>
          <TouchableOpacity
            style={styles.mainFab}
            onPress={() =>
              router.push(`/(tabs)/gastoNuevo?eventoId=${eventoId}`)
            }
            accessibilityRole="button"
            accessibilityLabel="Agregar nuevo gasto"
          >
            <Feather name="plus" size={28} color="#000000" />
          </TouchableOpacity>
        </View>
      )}

      <ModalesPagos
        bottomInset={insets.bottom}
        participanteBancarioSeleccionado={participanteBancarioSeleccionado}
        obtenerNombreContacto={obtenerNombreContacto}
        onCerrarDatosBancarios={() => setParticipanteBancarioSeleccionado(null)}
        onCopiarDatosBancarios={copiarDatosBancarios}
        avisoPago={avisoPago}
        onCerrarAvisoPago={() => setAvisoPago(null)}
        modalReporteVisible={modalReporteVisible}
        deudasDelUsuario={deudasDelUsuario}
        deudaSeleccionada={deudaSeleccionada}
        participantesPorId={participantesPorId}
        montoAReportar={montoAReportar}
        comprobante={comprobante}
        reportandoPago={reportarPagoMutation.isPending}
        onCerrarReporte={cerrarModalReporte}
        onSeleccionarDeuda={(deuda) => {
          setDeudaSeleccionada(deuda);
          setMontoAReportar(deuda.monto.toString());
        }}
        onChangeMontoAReportar={(texto) =>
          setMontoAReportar(texto.replace(/[^0-9]/g, ""))
        }
        onSeleccionarComprobante={seleccionarComprobante}
        onEnviarReportePago={enviarReportePago}
        modalConfirmacionVisible={modalConfirmacionVisible}
        pagosReportados={pagosReportados}
        confirmandoPago={confirmarPagoMutation.isPending}
        devolviendoPago={devolverPagoMutation.isPending}
        onCerrarConfirmacion={cerrarModalConfirmacion}
        onAmpliarImagen={setImagenAmpliada}
        onDevolverPago={(pagoId) => devolverPagoMutation.mutate(pagoId)}
        onConfirmarPago={(pagoId) => confirmarPagoMutation.mutate(pagoId)}
      />

      <ModalesEvento
        topInset={insets.top}
        bottomInset={insets.bottom}
        modalInvitarVisible={modalInvitarVisible}
        puedeGestionarParticipantes={puedeGestionarParticipantes}
        botonGrupoInvitarRef={botonGrupoInvitarRef}
        grupoSeleccionadoInvitar={grupoSeleccionadoInvitar}
        loadingContactosInvitar={loadingContactosInvitar}
        contactosParaInvitarFiltrados={contactosParaInvitarFiltrados}
        invitandoContacto={invitarMutation.isPending}
        invitandoContactoId={invitarMutation.variables}
        yaEstaInvitado={yaEstaInvitado}
        onAbrirDropdownGrupos={() => {
          botonGrupoInvitarRef.current?.measureInWindow(
            (x, y, _width, height) => {
              setPosDropdownInvitar({ top: y + height + 6, left: x });
              setModalGruposInvitarVisible(true);
            },
          );
        }}
        onInvitarContacto={(contactoId) => invitarMutation.mutate(contactoId)}
        onCerrarInvitar={() => setModalInvitarVisible(false)}
        modalEliminarVisible={modalEliminarVisible}
        loadingParticipantes={loadingParticipantes}
        participantes={participantes}
        eliminandoParticipante={eliminarParticipanteMutation.isPending}
        obtenerNombreContacto={obtenerNombreContacto}
        onConfirmarQuitarParticipante={confirmarQuitarParticipante}
        onCerrarEliminar={() => setModalEliminarVisible(false)}
        modalOpcionesGastoVisible={modalOpcionesGastoVisible}
        gastoSeleccionado={gastoSeleccionado}
        agregandoBoleta={agregarBoletaGastoMutation.isPending}
        onCerrarOpcionesGasto={() => {
          setModalOpcionesGastoVisible(false);
          setGastoSeleccionado(null);
        }}
        onAgregarBoletaSeleccionado={() => {
          if (!gastoSeleccionado) return;
          const gasto = gastoSeleccionado;
          setModalOpcionesGastoVisible(false);
          setGastoSeleccionado(null);
          seleccionarBoletaGasto(gasto);
        }}
        onVerBoletasSeleccionado={() => {
          if (!gastoSeleccionado) return;
          const gasto = gastoSeleccionado;
          setModalOpcionesGastoVisible(false);
          setGastoSeleccionado(null);
          cargarBoletasGasto(gasto);
        }}
        modalBoletasVisible={modalBoletasVisible}
        gastoBoletas={gastoBoletas}
        cargandoBoletas={cargandoBoletas}
        boletasGasto={boletasGasto}
        onCerrarBoletas={cerrarModalBoletas}
        onAmpliarImagen={setImagenAmpliada}
        onSeleccionarBoletaGasto={seleccionarBoletaGasto}
        imagenAmpliada={imagenAmpliada}
        onCerrarImagenAmpliada={() => setImagenAmpliada(null)}
        modalEditarEventoVisible={modalEditarEventoVisible}
        editNombre={editNombre}
        editDescripcion={editDescripcion}
        editUbicacion={editUbicacion}
        editFecha={editFecha}
        showEditDatePicker={showEditDatePicker}
        editModoFecha={editModoFecha}
        actualizandoEvento={actualizarEventoMutation.isPending}
        onChangeEditNombre={setEditNombre}
        onChangeEditDescripcion={setEditDescripcion}
        onChangeEditUbicacion={setEditUbicacion}
        onAbrirPickerFecha={(modo) => {
          setEditModoFecha(modo);
          setShowEditDatePicker(true);
        }}
        onChangeFecha={setEditFecha}
        onCerrarPickerFecha={() => setShowEditDatePicker(false)}
        onGuardarEdicionEvento={() => actualizarEventoMutation.mutate()}
        onCerrarEditarEvento={() => setModalEditarEventoVisible(false)}
        modalGruposInvitarVisible={modalGruposInvitarVisible}
        posDropdownInvitar={posDropdownInvitar}
        grupos={grupos}
        onSeleccionarGrupoInvitar={setGrupoSeleccionadoInvitar}
        onCerrarGruposInvitar={() => setModalGruposInvitarVisible(false)}
      />
    </View>
  );
}
