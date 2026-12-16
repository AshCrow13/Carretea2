import Feather from "@expo/vector-icons/Feather";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

import type { GastoConPagadorItem } from "@/lib/types";
import { formatearMonto } from "@/lib/utils/formato";
import { eventoDetalleStyles as styles } from "./eventoDetalleStyles";

type GastosTabProps = {
  gastos: GastoConPagadorItem[];
  loadingGastos: boolean;
  participantesPorId: Map<string, string>;
  puedeModificarEvento: boolean;
  agregandoBoleta: boolean;
  borrandoGasto: boolean;
  formatearFecha: (fechaString?: string | null) => string;
  onAbrirOpcionesGasto: (gasto: GastoConPagadorItem) => void;
  onConfirmarBorradoGasto: (gastoId: string, descripcion: string) => void;
};

export function GastosTab({
  gastos,
  loadingGastos,
  participantesPorId,
  puedeModificarEvento,
  agregandoBoleta,
  borrandoGasto,
  formatearFecha,
  onAbrirOpcionesGasto,
  onConfirmarBorradoGasto,
}: GastosTabProps) {
  if (loadingGastos) {
    return <ActivityIndicator color="#FFFFFF" style={{ marginTop: 20 }} />;
  }

  if (gastos.length === 0) {
    return (
      <Text style={styles.emptyText}>Aún no hay gastos registrados.</Text>
    );
  }

  return (
    <>
      <Text style={styles.listaHint}>
        Pulsa un gasto para ver sus boletas asociadas
      </Text>
      {gastos.map((g) => {
        const pagadorId = g.gastos_pagadores?.[0]?.contacto_id;
        const pagadorOriginal = g.gastos_pagadores?.[0]?.contactos?.nombre ?? "?";
        const pagador = pagadorId
          ? (participantesPorId.get(pagadorId) ?? pagadorOriginal)
          : pagadorOriginal;

        return (
          <TouchableOpacity
            key={g.id}
            style={styles.gastoCard}
            onPress={() => onAbrirOpcionesGasto(g)}
            disabled={agregandoBoleta}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {pagador.substring(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitulo}>{g.descripcion}</Text>
              <Text style={styles.cardSub}>Pagado por {pagador}</Text>
              <View style={styles.fechaRow}>
                <Feather
                  name="calendar"
                  size={11}
                  color="rgba(255,255,255,0.3)"
                />
                <Text style={styles.cardFecha}>{formatearFecha(g.fecha)}</Text>
              </View>
            </View>
            <Text style={styles.gastoMonto}>
              {formatearMonto(g.monto_total)}
            </Text>
            {puedeModificarEvento ? (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => onConfirmarBorradoGasto(g.id, g.descripcion)}
                disabled={borrandoGasto}
                accessibilityRole="button"
                accessibilityLabel={`Eliminar gasto ${g.descripcion}`}
              >
                <Feather name="trash-2" size={17} color="#FF6B6B" />
              </TouchableOpacity>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </>
  );
}
