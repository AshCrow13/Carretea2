import { getUsuarioPerfil } from "@/lib/api/auth";
import { contarNotificacionesNoLeidas } from "@/lib/api/notificaciones";
import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { router, usePathname } from "expo-router";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  mostrarVolver?: boolean;
  onVolver?: () => void;
};

export default function Header({ mostrarVolver = false, onVolver }: Props) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const enNotificaciones = pathname.includes("notificaciones");

  const { data: perfil } = useQuery({
    queryKey: ["perfil"],
    queryFn: getUsuarioPerfil,
    enabled: !mostrarVolver,
  });

  const { data: noLeidas = 0 } = useQuery({
    queryKey: ["notificaciones-no-leidas"],
    queryFn: contarNotificacionesNoLeidas,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={styles.iconBtn}
        onPress={
          mostrarVolver ? onVolver : () => router.push("/(tabs)/perfil")
        }
        hitSlop={16}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={mostrarVolver ? "Volver" : "Ir al perfil"}
      >
        {mostrarVolver ? (
          <Feather name="arrow-left" size={20} color="#FFFFFF" />
        ) : perfil?.foto_url ? (
          <Image
            source={{ uri: perfil.foto_url }}
            style={styles.avatarImage}
            resizeMode="cover"
          />
        ) : (
          <Feather name="user" size={20} color="#FFFFFF" />
        )}
      </TouchableOpacity>

      <Text style={styles.titulo} pointerEvents="none">
        CARRETEA
      </Text>

      {enNotificaciones ? (
        <View style={styles.rightSpacer} />
      ) : (
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => router.push("/(tabs)/notificaciones")}
          hitSlop={16}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={
            noLeidas > 0
              ? `Notificaciones, ${noLeidas} sin leer`
              : "Notificaciones"
          }
        >
          <Feather name="bell" size={19} color="#FFFFFF" />
          {noLeidas > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {noLeidas > 99 ? "99+" : noLeidas}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: "rgba(18, 18, 18, 0.8)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  titulo: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    letterSpacing: 4,
    position: "absolute",
    textAlign: "center",
    left: 0,
    right: 0,
    paddingTop: 24,
    zIndex: 0,
  },
  rightSpacer: { width: 38, height: 38, zIndex: 2 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    elevation: 2,
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 19 },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#FF5252",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: "#121212",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "bold",
  },
});
