export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      comprobantes: {
        Row: {
          creado_en: string | null;
          gasto_id: string | null;
          id: string;
          mime_type: string;
          pago_id: string | null;
          storage_path: string;
        };
        Insert: {
          creado_en?: string | null;
          gasto_id?: string | null;
          id?: string;
          mime_type: string;
          pago_id?: string | null;
          storage_path: string;
        };
        Update: {
          creado_en?: string | null;
          gasto_id?: string | null;
          id?: string;
          mime_type?: string;
          pago_id?: string | null;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comprobantes_gasto_id_fkey";
            columns: ["gasto_id"];
            isOneToOne: false;
            referencedRelation: "gastos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comprobantes_pago_id_fkey";
            columns: ["pago_id"];
            isOneToOne: false;
            referencedRelation: "pagos";
            referencedColumns: ["id"];
          },
        ];
      };
      contactos: {
        Row: {
          creado_en: string | null;
          es_temporal: boolean | null;
          id: string;
          nombre: string;
          referencia_usuario_id: string | null;
          telefono: string | null;
          usuario_id: string;
        };
        Insert: {
          creado_en?: string | null;
          es_temporal?: boolean | null;
          id?: string;
          nombre: string;
          referencia_usuario_id?: string | null;
          telefono?: string | null;
          usuario_id: string;
        };
        Update: {
          creado_en?: string | null;
          es_temporal?: boolean | null;
          id?: string;
          nombre?: string;
          referencia_usuario_id?: string | null;
          telefono?: string | null;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contactos_referencia_usuario_id_fkey";
            columns: ["referencia_usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contactos_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      contactos_grupos: {
        Row: {
          contacto_id: string;
          grupo_id: string;
        };
        Insert: {
          contacto_id: string;
          grupo_id: string;
        };
        Update: {
          contacto_id?: string;
          grupo_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contactos_grupos_contacto_id_fkey";
            columns: ["contacto_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contactos_grupos_grupo_id_fkey";
            columns: ["grupo_id"];
            isOneToOne: false;
            referencedRelation: "grupos_contacto";
            referencedColumns: ["id"];
          },
        ];
      };
      datos_bancarios: {
        Row: {
          banco: string;
          creado_en: string | null;
          id: string;
          numero_cuenta: string;
          rut: string;
          tipo_cuenta: string;
          usuario_id: string;
        };
        Insert: {
          banco: string;
          creado_en?: string | null;
          id?: string;
          numero_cuenta: string;
          rut: string;
          tipo_cuenta: string;
          usuario_id: string;
        };
        Update: {
          banco?: string;
          creado_en?: string | null;
          id?: string;
          numero_cuenta?: string;
          rut?: string;
          tipo_cuenta?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "datos_bancarios_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: true;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      eventos: {
        Row: {
          creado_en: string | null;
          creador_id: string;
          descripcion: string | null;
          estado: Database["public"]["Enums"]["estado_evento"] | null;
          fecha_evento: string;
          google_event_id: string | null;
          id: string;
          titulo: string;
          ubicacion: string | null;
        };
        Insert: {
          creado_en?: string | null;
          creador_id: string;
          descripcion?: string | null;
          estado?: Database["public"]["Enums"]["estado_evento"] | null;
          fecha_evento: string;
          google_event_id?: string | null;
          id?: string;
          titulo: string;
          ubicacion?: string | null;
        };
        Update: {
          creado_en?: string | null;
          creador_id?: string;
          descripcion?: string | null;
          estado?: Database["public"]["Enums"]["estado_evento"] | null;
          fecha_evento?: string;
          google_event_id?: string | null;
          id?: string;
          titulo?: string;
          ubicacion?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "eventos_creador_id_fkey";
            columns: ["creador_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      gastos: {
        Row: {
          categoria: string | null;
          descripcion: string;
          evento_id: string;
          fecha: string | null;
          id: string;
          monto_total: number;
          tipo_division: Database["public"]["Enums"]["tipo_division"];
        };
        Insert: {
          categoria?: string | null;
          descripcion: string;
          evento_id: string;
          fecha?: string | null;
          id?: string;
          monto_total: number;
          tipo_division: Database["public"]["Enums"]["tipo_division"];
        };
        Update: {
          categoria?: string | null;
          descripcion?: string;
          evento_id?: string;
          fecha?: string | null;
          id?: string;
          monto_total?: number;
          tipo_division?: Database["public"]["Enums"]["tipo_division"];
        };
        Relationships: [
          {
            foreignKeyName: "gastos_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "eventos";
            referencedColumns: ["id"];
          },
        ];
      };
      gastos_consumidores: {
        Row: {
          contacto_id: string;
          gasto_id: string;
          parte: number;
        };
        Insert: {
          contacto_id: string;
          gasto_id: string;
          parte: number;
        };
        Update: {
          contacto_id?: string;
          gasto_id?: string;
          parte?: number;
        };
        Relationships: [
          {
            foreignKeyName: "gastos_consumidores_contacto_id_fkey";
            columns: ["contacto_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gastos_consumidores_gasto_id_fkey";
            columns: ["gasto_id"];
            isOneToOne: false;
            referencedRelation: "gastos";
            referencedColumns: ["id"];
          },
        ];
      };
      gastos_pagadores: {
        Row: {
          contacto_id: string;
          gasto_id: string;
          monto_aportado: number;
        };
        Insert: {
          contacto_id: string;
          gasto_id: string;
          monto_aportado: number;
        };
        Update: {
          contacto_id?: string;
          gasto_id?: string;
          monto_aportado?: number;
        };
        Relationships: [
          {
            foreignKeyName: "gastos_pagadores_contacto_id_fkey";
            columns: ["contacto_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "gastos_pagadores_gasto_id_fkey";
            columns: ["gasto_id"];
            isOneToOne: false;
            referencedRelation: "gastos";
            referencedColumns: ["id"];
          },
        ];
      };
      grupos_contacto: {
        Row: {
          id: string;
          nombre: string;
          usuario_id: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          usuario_id: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "grupos_contacto_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      log_auditoria: {
        Row: {
          accion: string;
          evento_id: string | null;
          id: string;
          payload: Json | null;
          timestamp: string | null;
          usuario_id: string | null;
        };
        Insert: {
          accion: string;
          evento_id?: string | null;
          id?: string;
          payload?: Json | null;
          timestamp?: string | null;
          usuario_id?: string | null;
        };
        Update: {
          accion?: string;
          evento_id?: string | null;
          id?: string;
          payload?: Json | null;
          timestamp?: string | null;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "log_auditoria_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "eventos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "log_auditoria_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      notificaciones: {
        Row: {
          creado_en: string;
          cuerpo: string | null;
          evento_id: string | null;
          id: string;
          leida: boolean;
          tipo: string;
          titulo: string;
          usuario_id: string;
        };
        Insert: {
          creado_en?: string;
          cuerpo?: string | null;
          evento_id?: string | null;
          id?: string;
          leida?: boolean;
          tipo: string;
          titulo: string;
          usuario_id: string;
        };
        Update: {
          creado_en?: string;
          cuerpo?: string | null;
          evento_id?: string | null;
          id?: string;
          leida?: boolean;
          tipo?: string;
          titulo?: string;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notificaciones_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "eventos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notificaciones_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: false;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      pagos: {
        Row: {
          acreedor_id: string;
          confirmado_en: string | null;
          creado_en: string | null;
          deudor_id: string;
          estado: Database["public"]["Enums"]["estado_pago"] | null;
          evento_id: string;
          id: string;
          monto: number;
        };
        Insert: {
          acreedor_id: string;
          confirmado_en?: string | null;
          creado_en?: string | null;
          deudor_id: string;
          estado?: Database["public"]["Enums"]["estado_pago"] | null;
          evento_id: string;
          id?: string;
          monto: number;
        };
        Update: {
          acreedor_id?: string;
          confirmado_en?: string | null;
          creado_en?: string | null;
          deudor_id?: string;
          estado?: Database["public"]["Enums"]["estado_pago"] | null;
          evento_id?: string;
          id?: string;
          monto?: number;
        };
        Relationships: [
          {
            foreignKeyName: "pagos_acreedor_id_fkey";
            columns: ["acreedor_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pagos_deudor_id_fkey";
            columns: ["deudor_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pagos_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "eventos";
            referencedColumns: ["id"];
          },
        ];
      };
      participantes_evento: {
        Row: {
          contacto_id: string;
          evento_id: string;
          rol: string | null;
        };
        Insert: {
          contacto_id: string;
          evento_id: string;
          rol?: string | null;
        };
        Update: {
          contacto_id?: string;
          evento_id?: string;
          rol?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "participantes_evento_contacto_id_fkey";
            columns: ["contacto_id"];
            isOneToOne: false;
            referencedRelation: "contactos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "participantes_evento_evento_id_fkey";
            columns: ["evento_id"];
            isOneToOne: false;
            referencedRelation: "eventos";
            referencedColumns: ["id"];
          },
        ];
      };
      usuario_google_tokens: {
        Row: {
          access_token: string;
          actualizado_en: string | null;
          refresh_token: string | null;
          usuario_id: string;
        };
        Insert: {
          access_token: string;
          actualizado_en?: string | null;
          refresh_token?: string | null;
          usuario_id: string;
        };
        Update: {
          access_token?: string;
          actualizado_en?: string | null;
          refresh_token?: string | null;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "usuario_google_tokens_usuario_id_fkey";
            columns: ["usuario_id"];
            isOneToOne: true;
            referencedRelation: "usuarios";
            referencedColumns: ["id"];
          },
        ];
      };
      usuarios: {
        Row: {
          creado_en: string | null;
          email: string;
          foto_url: string | null;
          id: string;
          nombre: string;
          preferencias_notificaciones: Json;
          push_token: string | null;
          telefono: string | null;
        };
        Insert: {
          creado_en?: string | null;
          email: string;
          foto_url?: string | null;
          id: string;
          nombre: string;
          preferencias_notificaciones?: Json;
          push_token?: string | null;
          telefono?: string | null;
        };
        Update: {
          creado_en?: string | null;
          email?: string;
          foto_url?: string | null;
          id?: string;
          nombre?: string;
          preferencias_notificaciones?: Json;
          push_token?: string | null;
          telefono?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      buscar_usuario_por_telefono: {
        Args: { p_telefono: string };
        Returns: string | null;
      };
      crear_gasto_atomico: {
        Args: {
          p_evento_id: string;
          p_descripcion: string;
          p_categoria: string | null;
          p_monto_total: number;
          p_fecha: string;
          p_tipo_division: Database["public"]["Enums"]["tipo_division"];
          p_pagadores: Json;
          p_consumidores: Json;
        };
        Returns: Database["public"]["Tables"]["gastos"]["Row"];
      };
      crear_notificacion_evento: {
        Args: {
          p_evento_id: string;
          p_tipo: string;
          p_titulo: string;
          p_cuerpo?: string | null;
          p_usuario_ids?: string[] | null;
        };
        Returns: undefined;
      };
      es_admin_evento: {
        Args: { p_evento_id: string };
        Returns: boolean;
      };
      es_contacto_de_evento_compartido: {
        Args: { p_contacto_id: string };
        Returns: boolean;
      };
      es_creador_evento: {
        Args: { p_evento_id: string };
        Returns: boolean;
      };
      es_participante_evento: {
        Args: { p_evento_id: string };
        Returns: boolean;
      };
      evento_esta_abierto: {
        Args: { p_evento_id: string };
        Returns: boolean;
      };
      obtener_creador_evento: {
        Args: { p_evento_id: string };
        Returns: string;
      };
      obtener_perfiles_publicos: {
        Args: { p_usuario_ids: string[] };
        Returns: {
          id: string;
          nombre: string;
          foto_url: string | null;
          email: string;
        }[];
      };
      salir_de_evento: {
        Args: { p_evento_id: string; p_contacto_id: string };
        Returns: undefined;
      };
      verificar_duplicados: {
        Args: { p_email: string; p_telefono: string };
        Returns: {
          email_existe: boolean;
          telefono_existe: boolean;
        };
      };
    };
    Enums: {
      estado_evento: "abierto" | "finalizado";
      estado_pago: "pendiente" | "reportado" | "saldado";
      tipo_division:
        | "equitativo"
        | "porcentual"
        | "montos_exactos"
        | "por_cuotas";
    };
    CompositeTypes: Record<string, never>;
  };
};
