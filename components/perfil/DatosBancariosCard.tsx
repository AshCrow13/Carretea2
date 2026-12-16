import Feather from "@expo/vector-icons/Feather";
import {
  ActivityIndicator,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import GlassCard from "@/components/ui/GlassCard";
import type { DatosBancarios } from "@/lib/types";
import { formatearRut } from "@/lib/utils/rut";
import { perfilStyles as styles } from "./perfilStyles";

type DatosBancariosCardProps = {
  datosBancarios: DatosBancarios | null | undefined;
  editandoBanco: boolean;
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  rut: string;
  guardando: boolean;
  onIniciarEdicion: () => void;
  onCancelarEdicion: () => void;
  onGuardar: () => void;
  onAbrirSelectorBanco: () => void;
  onAbrirSelectorTipoCuenta: () => void;
  onChangeNumeroCuenta: (v: string) => void;
  onChangeRut: (v: string) => void;
};

export function DatosBancariosCard({
  datosBancarios,
  editandoBanco,
  banco,
  tipoCuenta,
  numeroCuenta,
  rut,
  guardando,
  onIniciarEdicion,
  onCancelarEdicion,
  onGuardar,
  onAbrirSelectorBanco,
  onAbrirSelectorTipoCuenta,
  onChangeNumeroCuenta,
  onChangeRut,
}: DatosBancariosCardProps) {
  return (
    <GlassCard style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>Datos bancarios</Text>
        {!editandoBanco && (
          <TouchableOpacity
            style={styles.editBtn}
            onPress={onIniciarEdicion}
            accessibilityRole="button"
            accessibilityLabel={
              datosBancarios
                ? "Editar datos bancarios"
                : "Agregar datos bancarios"
            }
          >
            <Feather
              name={datosBancarios ? "edit-2" : "plus"}
              size={16}
              color="#AAAAAA"
            />
          </TouchableOpacity>
        )}
      </View>

      {editandoBanco ? (
        <>
          {[
            {
              label: "Banco",
              value: banco,
              placeholder: "Selecciona tu banco",
              icon: "credit-card" as const,
              selector: true,
              onPress: onAbrirSelectorBanco,
            },
            {
              label: "Tipo de cuenta",
              value: tipoCuenta,
              placeholder: "Selecciona el tipo de cuenta",
              icon: "list" as const,
              selector: true,
              onPress: onAbrirSelectorTipoCuenta,
            },
            {
              label: "Número de cuenta",
              value: numeroCuenta,
              setter: onChangeNumeroCuenta,
              placeholder: "Ej: 12345678",
              icon: "hash" as const,
              keyboard: "numeric" as const,
            },
            {
              label: "RUT",
              value: rut,
              setter: (valor: string) => onChangeRut(formatearRut(valor)),
              placeholder: "Ej: 12.345.678-9",
              icon: "user" as const,
              autoCapitalize: "characters" as const,
            },
          ].map((campo, i, arr) => (
            <View key={campo.label}>
              <View style={styles.campo}>
                <View style={styles.campoIcon}>
                  <Feather name={campo.icon} size={16} color="#AAAAAA" />
                </View>
                <View style={styles.campoBody}>
                  <Text style={styles.campoLabel}>{campo.label}</Text>
                  {campo.selector ? (
                    <TouchableOpacity
                      style={styles.campoSelector}
                      onPress={campo.onPress}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.campoSelectorText,
                          !campo.value && styles.campoPlaceholder,
                        ]}
                        numberOfLines={1}
                      >
                        {campo.value || campo.placeholder}
                      </Text>
                      <Feather name="chevron-down" size={16} color="#777777" />
                    </TouchableOpacity>
                  ) : (
                    <TextInput
                      style={styles.campoInput}
                      value={campo.value}
                      onChangeText={campo.setter}
                      placeholder={campo.placeholder}
                      placeholderTextColor="#555"
                      keyboardType={campo.keyboard ?? "default"}
                      autoCapitalize={campo.autoCapitalize ?? "none"}
                      autoFocus={i === 0}
                    />
                  )}
                </View>
              </View>
              {i < arr.length - 1 && <View style={styles.divisor} />}
            </View>
          ))}
          <View style={styles.botonesEdicion}>
            <TouchableOpacity
              style={styles.btnCancelar}
              onPress={onCancelarEdicion}
            >
              <Text style={styles.btnCancelarText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnGuardar, guardando && { opacity: 0.5 }]}
              onPress={onGuardar}
              disabled={guardando}
            >
              {guardando ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <Text style={styles.btnGuardarText}>Guardar</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      ) : datosBancarios ? (
        <>
          {[
            {
              label: "Banco",
              valor: datosBancarios.banco,
              icon: "credit-card" as const,
            },
            {
              label: "Tipo de cuenta",
              valor: datosBancarios.tipo_cuenta,
              icon: "list" as const,
            },
            {
              label: "Número de cuenta",
              valor: datosBancarios.numero_cuenta,
              icon: "hash" as const,
            },
            {
              label: "RUT",
              valor: datosBancarios.rut,
              icon: "user" as const,
            },
          ].map((campo, i, arr) => (
            <View key={campo.label}>
              <View style={styles.campo}>
                <View style={styles.campoIcon}>
                  <Feather name={campo.icon} size={16} color="#AAAAAA" />
                </View>
                <View style={styles.campoBody}>
                  <Text style={styles.campoLabel}>{campo.label}</Text>
                  <Text style={styles.campoValor}>{campo.valor}</Text>
                </View>
              </View>
              {i < arr.length - 1 && <View style={styles.divisor} />}
            </View>
          ))}
        </>
      ) : (
        <Text style={styles.sinDatos}>
          Sin datos bancarios. Toca + para agregar.
        </Text>
      )}
    </GlassCard>
  );
}
