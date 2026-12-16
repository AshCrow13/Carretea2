import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DatosBancariosCard } from "@/components/perfil/DatosBancariosCard";
import { ModalesPerfil } from "@/components/perfil/ModalesPerfil";
import { perfilStyles as styles } from "@/components/perfil/perfilStyles";
import { Alert } from "@/components/ui/AppAlert";
import GlassCard from "@/components/ui/GlassCard";
import { BANCOS_CHILE } from "@/constants/bancosChile";
import {
  enviarCodigoVerificacionEmail,
  getDatosBancarios,
  getEstadoEmail,
  getUsuarioPerfil,
  signOut,
  updateUsuarioPerfil,
  upsertDatosBancarios,
  verificarCodigoEmail,
} from "@/lib/api/auth";
import {
  desconectarGoogleCalendar,
  guardarGoogleToken,
  limpiarPushToken,
  obtenerEstadoGoogleCalendar,
  subirFotoPerfil,
} from "@/lib/api/usuarios";
import { supabase } from "@/lib/supabase";
import type { PreferenciasNotificaciones } from "@/lib/types";
import { formatearRut, validarRut } from "@/lib/utils/rut";
import {
  esTelefonoValido,
  formatearTelefonoVisual,
  normalizarTelefono,
} from "@/lib/utils/telefono";

WebBrowser.maybeCompleteAuthSession();

export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const queryClient = useQueryClient();

  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");

  const [panelEmailVisible, setPanelEmailVisible] = useState(false);
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [codigoEmail, setCodigoEmail] = useState("");
  const translateXEmail = useRef(new Animated.Value(width)).current;

  const [panelNotifVisible, setPanelNotifVisible] = useState(false);
  const translateXNotif = useRef(new Animated.Value(width)).current;

  const [prefNotif, setPrefNotif] = useState<PreferenciasNotificaciones>({
    nuevosGastos: true,
    pagosReportados: true,
    recordatorios: true,
  });

  const [editandoBanco, setEditandoBanco] = useState(false);
  const [banco, setBanco] = useState("");
  const [selectorBancoVisible, setSelectorBancoVisible] = useState(false);
  const [busquedaBanco, setBusquedaBanco] = useState("");
  const [selectorTipoCuentaVisible, setSelectorTipoCuentaVisible] =
    useState(false);
  const [tipoCuenta, setTipoCuenta] = useState("");
  const [numeroCuenta, setNumeroCuenta] = useState("");
  const [rut, setRut] = useState("");

  const { data: perfil, isLoading } = useQuery({
    queryKey: ["perfil"],
    queryFn: getUsuarioPerfil,
  });

  const { data: datosBancarios } = useQuery({
    queryKey: ["datos-bancarios"],
    queryFn: getDatosBancarios,
  });

  const { data: estadoEmail } = useQuery({
    queryKey: ["estado-email"],
    queryFn: getEstadoEmail,
  });

  const { data: googleCalendarVinculado } = useQuery({
    queryKey: ["google-calendar-vinculado"],
    queryFn: obtenerEstadoGoogleCalendar,
  });

  useEffect(() => {
    const prefs = perfil?.preferencias_notificaciones;
    if (prefs && typeof prefs === "object" && !Array.isArray(prefs)) {
      const obj = prefs as Record<string, unknown>;
      setPrefNotif({
        nuevosGastos:
          typeof obj.nuevosGastos === "boolean" ? obj.nuevosGastos : true,
        pagosReportados:
          typeof obj.pagosReportados === "boolean" ? obj.pagosReportados : true,
        recordatorios:
          typeof obj.recordatorios === "boolean" ? obj.recordatorios : true,
      });
    }
  }, [perfil]);

  useEffect(() => {
    if (!panelEmailVisible) return;
    translateXEmail.setValue(width);
    Animated.timing(translateXEmail, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [panelEmailVisible, translateXEmail, width]);

  const actualizarPreferenciasMutation = useMutation({
    mutationFn: (nuevasPrefs: PreferenciasNotificaciones) =>
      updateUsuarioPerfil({ preferencias_notificaciones: nuevasPrefs }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["perfil"] });
    },
    onError: () => {
      Alert.alert(
        "Error",
        "No pudimos guardar tus cambios. Revisa tu conexión.",
      );
    },
  });

  const enviarCodigoEmailMutation = useMutation({
    mutationFn: () => enviarCodigoVerificacionEmail(estadoEmail!.email!),
    onSuccess: () => setCodigoEnviado(true),
    onError: (error: Error) =>
      Alert.alert("Error", error?.message ?? "No se pudo enviar el código."),
  });

  const verificarCodigoEmailMutation = useMutation({
    mutationFn: () => verificarCodigoEmail(estadoEmail!.email!, codigoEmail),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estado-email"] });
      cerrarPanelEmail();
      Alert.alert("Listo", "Tu email quedó verificado.");
    },
    onError: (error: Error) =>
      Alert.alert("Error", error?.message ?? "Código incorrecto."),
  });

  const actualizarMutation = useMutation({
    mutationFn: () => updateUsuarioPerfil({ nombre: nombre.trim(), telefono }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["perfil"] });
      setEditando(false);
      Alert.alert("Guardado", "Tu perfil fue actualizado.");
    },
    onError: () => Alert.alert("Error", "No se pudo actualizar el perfil."),
  });

  const fotoPerfilMutation = useMutation({
    mutationFn: subirFotoPerfil,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["perfil"] });
      Alert.alert("Listo", "Tu foto de perfil fue actualizada.");
    },
    onError: (error: Error) =>
      Alert.alert(
        "Error",
        error?.message ?? "No se pudo actualizar la foto de perfil.",
      ),
  });

  const guardarBancoMutation = useMutation({
    mutationFn: () =>
      upsertDatosBancarios({
        banco: banco.trim(),
        tipo_cuenta: tipoCuenta.trim(),
        numero_cuenta: numeroCuenta.trim(),
        rut: formatearRut(rut.trim()),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["datos-bancarios"] });
      setEditandoBanco(false);
      Alert.alert("Guardado", "Datos bancarios actualizados.");
    },
    onError: () =>
      Alert.alert("Error", "No se pudieron guardar los datos bancarios."),
  });

  const desconectarGoogleMutation = useMutation({
    mutationFn: desconectarGoogleCalendar,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["google-calendar-vinculado"],
      });
      Alert.alert("Desvinculado", "Google Calendar fue desconectado.");
    },
    onError: (error: Error) =>
      Alert.alert(
        "Error",
        error?.message ?? "No se pudo desconectar Google Calendar.",
      ),
  });

  const togglePreferencia = (
    llave: keyof PreferenciasNotificaciones,
    valor: boolean,
  ) => {
    const nuevasPrefs = { ...prefNotif, [llave]: valor };
    setPrefNotif(nuevasPrefs);
    actualizarPreferenciasMutation.mutate(nuevasPrefs);
  };

  const abrirPanelNotif = () => {
    setPanelNotifVisible(true);
    Animated.timing(translateXNotif, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start();
  };

  const cerrarPanelNotif = () => {
    Animated.timing(translateXNotif, {
      toValue: width,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setPanelNotifVisible(false));
  };

  const abrirPanelEmail = () => {
    if (estadoEmail?.verificado) return;
    setCodigoEnviado(false);
    setCodigoEmail("");
    setPanelEmailVisible(true);
  };

  const cerrarPanelEmail = () => {
    Animated.timing(translateXEmail, {
      toValue: width,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setPanelEmailVisible(false));
  };

  const iniciarEdicionBanco = () => {
    setBanco(datosBancarios?.banco ?? "");
    setTipoCuenta(datosBancarios?.tipo_cuenta ?? "");
    setNumeroCuenta(datosBancarios?.numero_cuenta ?? "");
    setRut(formatearRut(datosBancarios?.rut ?? ""));
    setEditandoBanco(true);
  };

  const handleGuardarBanco = () => {
    if (
      !banco.trim() ||
      !tipoCuenta.trim() ||
      !numeroCuenta.trim() ||
      !rut.trim()
    ) {
      Alert.alert("Error", "Todos los campos bancarios son obligatorios.");
      return;
    }
    if (!validarRut(rut)) {
      Alert.alert("Error", "El RUT ingresado no es válido.");
      return;
    }
    guardarBancoMutation.mutate();
  };

  const bancosFiltrados = BANCOS_CHILE.filter((nombreBanco) =>
    nombreBanco.toLowerCase().includes(busquedaBanco.trim().toLowerCase()),
  );

  const iniciarEdicion = () => {
    setNombre(perfil?.nombre ?? "");
    setTelefono(perfil?.telefono ?? "");
    setEditando(true);
  };

  const handleGuardar = () => {
    if (nombre.trim() === "") {
      Alert.alert("Error", "El nombre no puede estar vacío.");
      return;
    }
    if (
      telefono.trim() !== "" &&
      !esTelefonoValido(normalizarTelefono(telefono))
    ) {
      Alert.alert(
        "Error",
        "Ingresa un número de teléfono válido (ej: +56 9 1234 5678).",
      );
      return;
    }
    actualizarMutation.mutate();
  };

  const handleCambiarFoto = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert(
        "Permiso necesario",
        "Necesitamos acceso a tus fotos para cambiar la foto de perfil.",
      );
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      legacy: true,
      presentationStyle: ImagePicker.UIImagePickerPresentationStyle.FULL_SCREEN,
      quality: 0.85,
    });

    if (resultado.canceled || !resultado.assets[0]) return;
    const foto = resultado.assets[0];
    fotoPerfilMutation.mutate({
      uri: foto.uri,
      mimeType: foto.mimeType,
      fileName: foto.fileName,
    });
  };

  const handleCerrarSesion = () => {
    Alert.alert("Cerrar sesión", "¿Estás seguro?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar sesión",
        style: "destructive",
        onPress: async () => {
          try {
            await limpiarPushToken();
          } catch {
            // Ignorar error de red al limpiar token en logout
          }
          await signOut();
          queryClient.clear();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const handleConectarGoogle = async () => {
    try {
      const redirectUrl = "proyectogpscarreteaapp://";
      const { data, error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          scopes: "https://www.googleapis.com/auth/calendar",
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (error) throw error;

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        redirectUrl,
      );
      if (result.type === "success" && result.url) {
        const params = new URLSearchParams(result.url.split("#")[1]);
        const providerToken = params.get("provider_token");
        const providerRefreshToken = params.get("provider_refresh_token");

        if (providerToken) {
          await guardarGoogleToken(providerToken, providerRefreshToken);
          queryClient.invalidateQueries({
            queryKey: ["google-calendar-vinculado"],
          });
          Alert.alert("¡Listo!", "Google Calendar conectado correctamente.");
        } else {
          Alert.alert(
            "Error",
            "No se recibió el token de Google. Intenta nuevamente.",
          );
        }
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Error inesperado.";
      console.log("Error:", error);
      Alert.alert("Error", msg);
    }
  };

  const handleToggleGoogleCalendar = () => {
    if (googleCalendarVinculado) {
      Alert.alert(
        "Desvincular Google Calendar",
        "¿Quieres desconectar tu cuenta de Google Calendar?",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Desvincular",
            style: "destructive",
            onPress: () => desconectarGoogleMutation.mutate(),
          },
        ],
      );
      return;
    }
    handleConectarGoogle();
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <ActivityIndicator color="#FFFFFF" style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={styles.avatarContainer}>
              <TouchableOpacity
                style={styles.avatarButton}
                onPress={handleCambiarFoto}
                disabled={fotoPerfilMutation.isPending}
                activeOpacity={0.85}
              >
                <View style={styles.avatar}>
                  {perfil?.foto_url ? (
                    <Image
                      source={{ uri: perfil.foto_url }}
                      style={styles.avatarImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={styles.avatarText}>
                      {perfil?.nombre?.substring(0, 1).toUpperCase() ?? "?"}
                    </Text>
                  )}
                  {fotoPerfilMutation.isPending && (
                    <View style={styles.avatarLoading}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    </View>
                  )}
                </View>
                <View style={styles.avatarEditBadge}>
                  <Feather name="camera" size={14} color="#000000" />
                </View>
              </TouchableOpacity>
              <Text style={styles.nombreDisplay}>{perfil?.nombre}</Text>
              <Text style={styles.emailDisplay}>{perfil?.email}</Text>
            </View>

            <GlassCard style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Información personal</Text>
                {!editando && (
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={iniciarEdicion}
                    accessibilityRole="button"
                    accessibilityLabel="Editar información personal"
                  >
                    <Feather name="edit-2" size={16} color="#AAAAAA" />
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.campo}>
                <View style={styles.campoIcon}>
                  <Feather name="user" size={16} color="#AAAAAA" />
                </View>
                <View style={styles.campoBody}>
                  <Text style={styles.campoLabel}>Nombre</Text>
                  {editando ? (
                    <TextInput
                      style={styles.campoInput}
                      value={nombre}
                      onChangeText={setNombre}
                      placeholder="Tu nombre"
                      placeholderTextColor="#555"
                      autoFocus
                      maxLength={60}
                    />
                  ) : (
                    <Text style={styles.campoValor}>
                      {perfil?.nombre ?? "—"}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.divisor} />

              <View style={styles.campo}>
                <View style={styles.campoIcon}>
                  <Feather name="mail" size={16} color="#AAAAAA" />
                </View>
                <View style={styles.campoBody}>
                  <Text style={styles.campoLabel}>Email</Text>
                  <Text style={styles.campoValor}>{perfil?.email ?? "—"}</Text>
                </View>
              </View>

              <View style={styles.divisor} />

              <View style={styles.campo}>
                <View style={styles.campoIcon}>
                  <Feather name="phone" size={16} color="#AAAAAA" />
                </View>
                <View style={styles.campoBody}>
                  <Text style={styles.campoLabel}>Teléfono</Text>
                  {editando ? (
                    <TextInput
                      style={styles.campoInput}
                      value={telefono}
                      onChangeText={(t) =>
                        setTelefono(formatearTelefonoVisual(t))
                      }
                      placeholder="+56 9 XXXX XXXX"
                      placeholderTextColor="#555"
                      keyboardType="phone-pad"
                      maxLength={15}
                    />
                  ) : (
                    <Text style={styles.campoValor}>
                      {perfil?.telefono ?? "Sin teléfono"}
                    </Text>
                  )}
                </View>
              </View>

              {editando && (
                <View style={styles.botonesEdicion}>
                  <TouchableOpacity
                    style={styles.btnCancelar}
                    onPress={() => setEditando(false)}
                  >
                    <Text style={styles.btnCancelarText}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.btnGuardar,
                      actualizarMutation.isPending && { opacity: 0.5 },
                    ]}
                    onPress={handleGuardar}
                    disabled={actualizarMutation.isPending}
                  >
                    {actualizarMutation.isPending ? (
                      <ActivityIndicator size="small" color="#000" />
                    ) : (
                      <Text style={styles.btnGuardarText}>Guardar</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </GlassCard>

            <DatosBancariosCard
              datosBancarios={datosBancarios}
              editandoBanco={editandoBanco}
              banco={banco}
              tipoCuenta={tipoCuenta}
              numeroCuenta={numeroCuenta}
              rut={rut}
              guardando={guardarBancoMutation.isPending}
              onIniciarEdicion={iniciarEdicionBanco}
              onCancelarEdicion={() => setEditandoBanco(false)}
              onGuardar={handleGuardarBanco}
              onAbrirSelectorBanco={() => setSelectorBancoVisible(true)}
              onAbrirSelectorTipoCuenta={() =>
                setSelectorTipoCuentaVisible(true)
              }
              onChangeNumeroCuenta={setNumeroCuenta}
              onChangeRut={setRut}
            />

            <GlassCard style={styles.card}>
              <Text style={styles.cardTitle}>Configuración</Text>
              <View style={{ marginTop: 16 }}>
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={abrirPanelEmail}
                  disabled={estadoEmail?.verificado}
                >
                  <View style={styles.settingLeft}>
                    <Feather name="mail" size={18} color="#AAAAAA" />
                    <Text style={styles.settingLabel}>Email</Text>
                  </View>
                  {estadoEmail?.verificado ? (
                    <View style={styles.badgeVerificado}>
                      <Feather name="check" size={12} color="#50C878" />
                      <Text style={styles.badgeVerificadoText}>Verificado</Text>
                    </View>
                  ) : (
                    <Text style={styles.settingAction}>Verificar</Text>
                  )}
                </TouchableOpacity>
                <View style={styles.divisor} />
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={handleToggleGoogleCalendar}
                  disabled={desconectarGoogleMutation.isPending}
                >
                  <View style={styles.settingLeft}>
                    <Feather name="calendar" size={18} color="#4285F4" />
                    <Text style={styles.settingLabel}>Google Calendar</Text>
                  </View>
                  {desconectarGoogleMutation.isPending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : googleCalendarVinculado ? (
                    <View style={styles.badgeVerificado}>
                      <Feather name="check" size={12} color="#50C878" />
                      <Text style={styles.badgeVerificadoText}>
                        Vinculado · Desconectar
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.settingAction}>Conectar</Text>
                  )}
                </TouchableOpacity>
                <View style={styles.divisor} />
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={abrirPanelNotif}
                >
                  <View style={styles.settingLeft}>
                    <Feather name="bell" size={18} color="#AAAAAA" />
                    <Text style={styles.settingLabel}>Notificaciones</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#444444" />
                </TouchableOpacity>
                <View style={styles.divisor} />
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={() =>
                    Alert.alert(
                      "Carretea",
                      `Versión ${Constants.expoConfig?.version ?? "2.0.0"}\nGestión colaborativa de eventos y gastos.`,
                    )
                  }
                >
                  <View style={styles.settingLeft}>
                    <Feather name="info" size={18} color="#AAAAAA" />
                    <Text style={styles.settingLabel}>Acerca de</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#444444" />
                </TouchableOpacity>
              </View>
            </GlassCard>

            <TouchableOpacity
              style={styles.btnLogout}
              onPress={handleCerrarSesion}
            >
              <Feather name="log-out" size={18} color="#FF5252" />
              <Text style={styles.btnLogoutText}>Cerrar sesión</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <ModalesPerfil
        selectorBancoVisible={selectorBancoVisible}
        busquedaBanco={busquedaBanco}
        bancosFiltrados={bancosFiltrados}
        bancoSeleccionado={banco}
        onChangeBusquedaBanco={setBusquedaBanco}
        onSeleccionarBanco={(nombreBanco) => {
          setBanco(nombreBanco);
          setBusquedaBanco("");
          setSelectorBancoVisible(false);
        }}
        onCerrarSelectorBanco={() => setSelectorBancoVisible(false)}
        selectorTipoCuentaVisible={selectorTipoCuentaVisible}
        tipoCuentaSeleccionado={tipoCuenta}
        onSeleccionarTipoCuenta={(tipo) => {
          setTipoCuenta(tipo);
          setSelectorTipoCuentaVisible(false);
        }}
        onCerrarSelectorTipoCuenta={() => setSelectorTipoCuentaVisible(false)}
        panelEmailVisible={panelEmailVisible}
        translateXEmail={translateXEmail}
        codigoEnviado={codigoEnviado}
        emailUsuario={estadoEmail?.email}
        codigoEmail={codigoEmail}
        enviandoCodigoEmail={enviarCodigoEmailMutation.isPending}
        verificandoCodigoEmail={verificarCodigoEmailMutation.isPending}
        onChangeCodigoEmail={setCodigoEmail}
        onEnviarCodigoEmail={() => enviarCodigoEmailMutation.mutate()}
        onVerificarCodigoEmail={() => verificarCodigoEmailMutation.mutate()}
        onCerrarPanelEmail={cerrarPanelEmail}
        panelNotifVisible={panelNotifVisible}
        translateXNotif={translateXNotif}
        prefNotif={prefNotif}
        onTogglePreferencia={togglePreferencia}
        onCerrarPanelNotif={cerrarPanelNotif}
      />
    </View>
  );
}
