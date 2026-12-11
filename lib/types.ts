import type { Database } from "./database.types";

export type PreferenciasNotificaciones = {
  nuevosGastos: boolean;
  pagosReportados: boolean;
  recordatorios: boolean;
};

export type UsuarioPerfil = Database["public"]["Tables"]["usuarios"]["Row"];
export type DatosBancarios = Pick<
  Database["public"]["Tables"]["datos_bancarios"]["Row"],
  "id" | "banco" | "tipo_cuenta" | "numero_cuenta" | "rut"
>;
export type DatosBancariosConUsuario =
  Database["public"]["Tables"]["datos_bancarios"]["Row"];
export type GrupoContacto =
  Database["public"]["Tables"]["grupos_contacto"]["Row"];

export type ContactoResumen = Pick<
  Database["public"]["Tables"]["contactos"]["Row"],
  "id" | "nombre" | "telefono" | "referencia_usuario_id"
>;

export type ContactoConGrupos =
  Database["public"]["Tables"]["contactos"]["Row"] & {
    foto_url?: string | null;
    gruposAsignados: GrupoContacto[];
  };

export type ParticipanteEventoDetalle = {
  evento_id: string;
  contacto_id: string;
  rol: string | null;
  contactos: ContactoResumen | ContactoResumen[] | null;
  foto_url: string | null;
  usuario_nombre_real: string | null;
  datos_bancarios: DatosBancariosConUsuario | null;
};

export type EventoListaItem = Database["public"]["Tables"]["eventos"]["Row"] & {
  participantes_evento: {
    evento_id: string;
    contacto_id: string;
    rol: string | null;
    contactos: Pick<
      Database["public"]["Tables"]["contactos"]["Row"],
      "id" | "nombre" | "telefono"
    > | null;
  }[];
};

export type EventoConParticipantes =
  Database["public"]["Tables"]["eventos"]["Row"] & {
    participantes_evento: {
      contacto_id: string;
      rol: string | null;
      contactos: Pick<
        Database["public"]["Tables"]["contactos"]["Row"],
        "id" | "nombre" | "referencia_usuario_id"
      > | null;
    }[];
  };

export type GastoPagadorItem =
  Database["public"]["Tables"]["gastos_pagadores"]["Row"];
export type GastoConsumidorItem =
  Database["public"]["Tables"]["gastos_consumidores"]["Row"];

export type GastoCompleto = Database["public"]["Tables"]["gastos"]["Row"] & {
  gastos_pagadores: GastoPagadorItem[];
  gastos_consumidores: GastoConsumidorItem[];
};

export type GastoConPagadorItem =
  Database["public"]["Tables"]["gastos"]["Row"] & {
    gastos_pagadores: {
      contacto_id: string;
      monto_aportado: number;
      contactos: Pick<
        Database["public"]["Tables"]["contactos"]["Row"],
        "id" | "nombre"
      > | null;
    }[];
  };

export type PagoEvento = Database["public"]["Tables"]["pagos"]["Row"];

export type PagoReportadoConComprobante = PagoEvento & {
  comprobantes: Database["public"]["Tables"]["comprobantes"]["Row"][];
  comprobanteUrl: string | null;
};

export type ComprobanteConUrl =
  Database["public"]["Tables"]["comprobantes"]["Row"] & {
    url: string;
  };

export type ActividadRecienteItem = {
  id: string;
  evento_id: string;
  descripcion: string;
  monto_total: number;
  fecha: string | null;
  eventos: { titulo: string } | null;
  gastos_pagadores: {
    contacto_id: string;
    monto_aportado: number;
    contactos: Pick<
      Database["public"]["Tables"]["contactos"]["Row"],
      "id" | "nombre" | "referencia_usuario_id"
    > | null;
  }[];
  pagador_info: Pick<
    Database["public"]["Tables"]["contactos"]["Row"],
    "id" | "nombre" | "referencia_usuario_id"
  > | null;
};
