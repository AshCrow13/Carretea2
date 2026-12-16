import Feather from "@expo/vector-icons/Feather";
import {
  ActivityIndicator,
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { TIPOS_CUENTA_CHILE } from "@/constants/tiposCuentaChile";
import type { PreferenciasNotificaciones } from "@/lib/types";
import { perfilStyles as styles } from "./perfilStyles";

type ModalesPerfilProps = {
  selectorBancoVisible: boolean;
  busquedaBanco: string;
  bancosFiltrados: string[];
  bancoSeleccionado: string;
  onChangeBusquedaBanco: (v: string) => void;
  onSeleccionarBanco: (nombre: string) => void;
  onCerrarSelectorBanco: () => void;

  selectorTipoCuentaVisible: boolean;
  tipoCuentaSeleccionado: string;
  onSeleccionarTipoCuenta: (tipo: string) => void;
  onCerrarSelectorTipoCuenta: () => void;

  panelEmailVisible: boolean;
  translateXEmail: Animated.Value;
  codigoEnviado: boolean;
  emailUsuario: string | null | undefined;
  codigoEmail: string;
  enviandoCodigoEmail: boolean;
  verificandoCodigoEmail: boolean;
  onChangeCodigoEmail: (v: string) => void;
  onEnviarCodigoEmail: () => void;
  onVerificarCodigoEmail: () => void;
  onCerrarPanelEmail: () => void;

  panelNotifVisible: boolean;
  translateXNotif: Animated.Value;
  prefNotif: PreferenciasNotificaciones;
  onTogglePreferencia: (
    llave: keyof PreferenciasNotificaciones,
    valor: boolean,
  ) => void;
  onCerrarPanelNotif: () => void;
};

export function ModalesPerfil({
  selectorBancoVisible,
  busquedaBanco,
  bancosFiltrados,
  bancoSeleccionado,
  onChangeBusquedaBanco,
  onSeleccionarBanco,
  onCerrarSelectorBanco,
  selectorTipoCuentaVisible,
  tipoCuentaSeleccionado,
  onSeleccionarTipoCuenta,
  onCerrarSelectorTipoCuenta,
  panelEmailVisible,
  translateXEmail,
  codigoEnviado,
  emailUsuario,
  codigoEmail,
  enviandoCodigoEmail,
  verificandoCodigoEmail,
  onChangeCodigoEmail,
  onEnviarCodigoEmail,
  onVerificarCodigoEmail,
  onCerrarPanelEmail,
  panelNotifVisible,
  translateXNotif,
  prefNotif,
  onTogglePreferencia,
  onCerrarPanelNotif,
}: ModalesPerfilProps) {
  return (
    <>
      <Modal
        visible={selectorBancoVisible}
        transparent
        animationType="fade"
        onRequestClose={onCerrarSelectorBanco}
      >
        <View style={styles.selectorOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onCerrarSelectorBanco}
          />
          <View style={styles.selectorCard}>
            <View style={styles.selectorHeader}>
              <Text style={styles.cardTitle}>Seleccionar banco</Text>
              <TouchableOpacity
                onPress={onCerrarSelectorBanco}
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector de banco"
              >
                <Feather name="x" size={22} color="#AAAAAA" />
              </TouchableOpacity>
            </View>
            <View style={styles.selectorSearch}>
              <Feather name="search" size={16} color="#777777" />
              <TextInput
                style={styles.selectorSearchInput}
                value={busquedaBanco}
                onChangeText={onChangeBusquedaBanco}
                placeholder="Buscar banco"
                placeholderTextColor="#666666"
                autoFocus
              />
            </View>
            <ScrollView
              style={styles.selectorLista}
              showsVerticalScrollIndicator={false}
            >
              {bancosFiltrados.length === 0 ? (
                <Text style={styles.selectorVacio}>Sin resultados.</Text>
              ) : (
                bancosFiltrados.map((nombreBanco) => (
                  <TouchableOpacity
                    key={nombreBanco}
                    style={styles.selectorOpcion}
                    onPress={() => onSeleccionarBanco(nombreBanco)}
                  >
                    <Text style={styles.selectorOpcionText}>
                      {nombreBanco}
                    </Text>
                    {bancoSeleccionado === nombreBanco && (
                      <Feather name="check" size={16} color="#50C878" />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={selectorTipoCuentaVisible}
        transparent
        animationType="fade"
        onRequestClose={onCerrarSelectorTipoCuenta}
      >
        <View style={styles.selectorOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onCerrarSelectorTipoCuenta}
          />
          <View style={styles.selectorCard}>
            <View style={styles.selectorHeader}>
              <Text style={styles.cardTitle}>Tipo de cuenta</Text>
              <TouchableOpacity
                onPress={onCerrarSelectorTipoCuenta}
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector de tipo de cuenta"
              >
                <Feather name="x" size={22} color="#AAAAAA" />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.selectorLista}
              showsVerticalScrollIndicator={false}
            >
              {TIPOS_CUENTA_CHILE.map((tipo) => (
                <TouchableOpacity
                  key={tipo}
                  style={styles.selectorOpcion}
                  onPress={() => onSeleccionarTipoCuenta(tipo)}
                >
                  <Text style={styles.selectorOpcionText}>{tipo}</Text>
                  {tipoCuentaSeleccionado === tipo && (
                    <Feather name="check" size={16} color="#50C878" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={panelEmailVisible}
        transparent
        animationType="fade"
        onRequestClose={onCerrarPanelEmail}
      >
        <View style={styles.overlayEmail}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onCerrarPanelEmail}
          />
          <Animated.View
            style={[
              styles.panelEmail,
              { transform: [{ translateX: translateXEmail }] },
            ]}
          >
            <View style={styles.panelEmailHeader}>
              <Text style={styles.cardTitle}>Verificar email</Text>
              <TouchableOpacity
                onPress={onCerrarPanelEmail}
                accessibilityRole="button"
                accessibilityLabel="Cerrar panel de verificación de email"
              >
                <Feather name="x" size={22} color="#AAAAAA" />
              </TouchableOpacity>
            </View>

            {!codigoEnviado ? (
              <>
                <Text style={styles.panelEmailTexto}>
                  Te enviaremos un código a{"\n"}
                  <Text style={{ color: "#fff" }}>{emailUsuario}</Text>
                </Text>
                <TouchableOpacity
                  style={[
                    styles.btnGuardar,
                    styles.btnPanelEmail,
                    enviandoCodigoEmail && { opacity: 0.5 },
                  ]}
                  onPress={onEnviarCodigoEmail}
                  disabled={enviandoCodigoEmail}
                >
                  {enviandoCodigoEmail ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.btnGuardarText}>Enviar código</Text>
                  )}
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.panelEmailTexto}>
                  Ingresa el código que enviamos a{"\n"}
                  <Text style={{ color: "#fff" }}>{emailUsuario}</Text>
                </Text>
                <TextInput
                  style={styles.codigoInput}
                  placeholder="········"
                  placeholderTextColor="#555"
                  value={codigoEmail}
                  onChangeText={onChangeCodigoEmail}
                  keyboardType="number-pad"
                  maxLength={8}
                  autoFocus
                />
                <TouchableOpacity
                  style={[
                    styles.btnGuardar,
                    styles.btnPanelEmail,
                    verificandoCodigoEmail && { opacity: 0.5 },
                  ]}
                  onPress={onVerificarCodigoEmail}
                  disabled={verificandoCodigoEmail}
                >
                  {verificandoCodigoEmail ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.btnGuardarText}>Verificar</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onEnviarCodigoEmail}
                  disabled={enviandoCodigoEmail}
                >
                  <Text style={styles.link}>Reenviar código</Text>
                </TouchableOpacity>
              </>
            )}
          </Animated.View>
        </View>
      </Modal>

      <Modal
        visible={panelNotifVisible}
        transparent
        animationType="fade"
        onRequestClose={onCerrarPanelNotif}
      >
        <View style={styles.overlayEmail}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onCerrarPanelNotif}
          />
          <Animated.View
            style={[
              styles.panelEmail,
              { transform: [{ translateX: translateXNotif }] },
            ]}
          >
            <View style={styles.panelEmailHeader}>
              <Text style={styles.cardTitle}>Notificaciones</Text>
              <TouchableOpacity
                onPress={onCerrarPanelNotif}
                accessibilityRole="button"
                accessibilityLabel="Cerrar panel de notificaciones"
              >
                <Feather name="x" size={22} color="#AAAAAA" />
              </TouchableOpacity>
            </View>

            <Text style={styles.panelEmailTexto}>
              Elige qué alertas quieres recibir en tu teléfono.
            </Text>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchTitle}>Nuevos Gastos</Text>
                <Text style={styles.switchSub}>
                  Cuando alguien anota una cuenta nueva.
                </Text>
              </View>
              <Switch
                value={prefNotif.nuevosGastos}
                onValueChange={(val) =>
                  onTogglePreferencia("nuevosGastos", val)
                }
                trackColor={{ false: "#333", true: "#4CAF50" }}
                thumbColor={prefNotif.nuevosGastos ? "#fff" : "#888"}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchTitle}>Pagos y Confirmaciones</Text>
                <Text style={styles.switchSub}>
                  Cuando te transfieren o confirman un pago.
                </Text>
              </View>
              <Switch
                value={prefNotif.pagosReportados}
                onValueChange={(val) =>
                  onTogglePreferencia("pagosReportados", val)
                }
                trackColor={{ false: "#333", true: "#4CAF50" }}
                thumbColor={prefNotif.pagosReportados ? "#fff" : "#888"}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchTitle}>Recordatorios de Deuda</Text>
                <Text style={styles.switchSub}>
                  Avisos automáticos si te olvidas de pagar.
                </Text>
              </View>
              <Switch
                value={prefNotif.recordatorios}
                onValueChange={(val) =>
                  onTogglePreferencia("recordatorios", val)
                }
                trackColor={{ false: "#333", true: "#4CAF50" }}
                thumbColor={prefNotif.recordatorios ? "#fff" : "#888"}
              />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
