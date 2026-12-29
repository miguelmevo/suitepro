export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      asignaciones_capitan_fijas: {
        Row: {
          activo: boolean
          capitan_id: string
          congregacion_id: string
          created_at: string
          dia_semana: number
          horario_id: string
          id: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          capitan_id: string
          congregacion_id: string
          created_at?: string
          dia_semana: number
          horario_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          capitan_id?: string
          congregacion_id?: string
          created_at?: string
          dia_semana?: number
          horario_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_capitan_fijas_capitan_id_fkey"
            columns: ["capitan_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_capitan_fijas_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_capitan_fijas_horario_id_fkey"
            columns: ["horario_id"]
            isOneToOne: false
            referencedRelation: "horarios_salida"
            referencedColumns: ["id"]
          },
        ]
      }
      asignaciones_servicio_dias_especiales: {
        Row: {
          color: string
          color_pdf: string | null
          congregacion_id: string
          created_at: string
          fecha: string
          id: string
          mensaje: string
          origen_dia_especial_id: string | null
          slot: number
          updated_at: string
        }
        Insert: {
          color?: string
          color_pdf?: string | null
          congregacion_id: string
          created_at?: string
          fecha: string
          id?: string
          mensaje: string
          origen_dia_especial_id?: string | null
          slot?: number
          updated_at?: string
        }
        Update: {
          color?: string
          color_pdf?: string | null
          congregacion_id?: string
          created_at?: string
          fecha?: string
          id?: string
          mensaje?: string
          origen_dia_especial_id?: string | null
          slot?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_servicio_dias_especial_origen_dia_especial_id_fkey"
            columns: ["origen_dia_especial_id"]
            isOneToOne: false
            referencedRelation: "dias_especiales"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          campos_modificados: string[] | null
          congregacion_id: string | null
          created_at: string
          datos_anteriores: Json | null
          datos_nuevos: Json | null
          id: string
          operacion: string
          registro_id: string | null
          tabla: string
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          campos_modificados?: string[] | null
          congregacion_id?: string | null
          created_at?: string
          datos_anteriores?: Json | null
          datos_nuevos?: Json | null
          id?: string
          operacion: string
          registro_id?: string | null
          tabla: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          campos_modificados?: string[] | null
          congregacion_id?: string | null
          created_at?: string
          datos_anteriores?: Json | null
          datos_nuevos?: Json | null
          id?: string
          operacion?: string
          registro_id?: string | null
          tabla?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      carritos: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          direccion: string | null
          id: string
          numero: number
          ubicacion: string
          updated_at: string
          url_maps: string | null
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          direccion?: string | null
          id?: string
          numero: number
          ubicacion: string
          updated_at?: string
          url_maps?: string | null
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          direccion?: string | null
          id?: string
          numero?: number
          ubicacion?: string
          updated_at?: string
          url_maps?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "carritos_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ciclos_territorio: {
        Row: {
          bloqueado: boolean
          ciclo_numero: number
          completado: boolean
          congregacion_id: string
          created_at: string
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          territorio_id: string
        }
        Insert: {
          bloqueado?: boolean
          ciclo_numero?: number
          completado?: boolean
          congregacion_id: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          territorio_id: string
        }
        Update: {
          bloqueado?: boolean
          ciclo_numero?: number
          completado?: boolean
          congregacion_id?: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          territorio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ciclos_territorio_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ciclos_territorio_territorio_id_fkey"
            columns: ["territorio_id"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["id"]
          },
        ]
      }
      conductores_atalaya: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          id: string
          orden: number
          participante_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          id?: string
          orden?: number
          participante_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          id?: string
          orden?: number
          participante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conductores_atalaya_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracion_sistema: {
        Row: {
          clave: string
          congregacion_id: string
          created_at: string
          id: string
          programa_tipo: string
          updated_at: string
          valor: Json
        }
        Insert: {
          clave: string
          congregacion_id: string
          created_at?: string
          id?: string
          programa_tipo: string
          updated_at?: string
          valor?: Json
        }
        Update: {
          clave?: string
          congregacion_id?: string
          created_at?: string
          id?: string
          programa_tipo?: string
          updated_at?: string
          valor?: Json
        }
        Relationships: [
          {
            foreignKeyName: "configuracion_sistema_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      congregaciones: {
        Row: {
          activo: boolean
          codigo_publico: string
          color_primario: string | null
          created_at: string
          id: string
          nombre: string
          slug: string
          solicitud_pendiente: boolean
          updated_at: string
          url_oculta: boolean
        }
        Insert: {
          activo?: boolean
          codigo_publico?: string
          color_primario?: string | null
          created_at?: string
          id?: string
          nombre: string
          slug: string
          solicitud_pendiente?: boolean
          updated_at?: string
          url_oculta?: boolean
        }
        Update: {
          activo?: boolean
          codigo_publico?: string
          color_primario?: string | null
          created_at?: string
          id?: string
          nombre?: string
          slug?: string
          solicitud_pendiente?: boolean
          updated_at?: string
          url_oculta?: boolean
        }
        Relationships: []
      }
      device_tokens: {
        Row: {
          created_at: string
          id: string
          plataforma: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          plataforma: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          plataforma?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      dias_especiales: {
        Row: {
          activo: boolean
          bloqueo_tipo: string
          color: string
          congregacion_id: string
          created_at: string
          fecha: string | null
          fecha_fin: string | null
          id: string
          mostrar_en_inicio: boolean
          nombre: string
          programas: string[]
        }
        Insert: {
          activo?: boolean
          bloqueo_tipo: string
          color?: string
          congregacion_id: string
          created_at?: string
          fecha?: string | null
          fecha_fin?: string | null
          id?: string
          mostrar_en_inicio?: boolean
          nombre: string
          programas?: string[]
        }
        Update: {
          activo?: boolean
          bloqueo_tipo?: string
          color?: string
          congregacion_id?: string
          created_at?: string
          fecha?: string | null
          fecha_fin?: string | null
          id?: string
          mostrar_en_inicio?: boolean
          nombre?: string
          programas?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "dias_especiales_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      direcciones_bloqueadas: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          direccion: string
          id: string
          motivo: string | null
          territorio_id: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          direccion: string
          id?: string
          motivo?: string | null
          territorio_id: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          direccion?: string
          id?: string
          motivo?: string | null
          territorio_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "direcciones_bloqueadas_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direcciones_bloqueadas_territorio_id_fkey"
            columns: ["territorio_id"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["id"]
          },
        ]
      }
      disponibilidad_capitanes: {
        Row: {
          activo: boolean
          bloque_horario: string
          capitan_id: string
          congregacion_id: string
          created_at: string
          dia_semana: number
          id: string
        }
        Insert: {
          activo?: boolean
          bloque_horario: string
          capitan_id: string
          congregacion_id: string
          created_at?: string
          dia_semana: number
          id?: string
        }
        Update: {
          activo?: boolean
          bloque_horario?: string
          capitan_id?: string
          congregacion_id?: string
          created_at?: string
          dia_semana?: number
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "disponibilidad_capitanes_capitan_id_fkey"
            columns: ["capitan_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disponibilidad_capitanes_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ejecucion_sync_plantillas_vym: {
        Row: {
          detenido_en: string | null
          duracion_segundos: number | null
          fecha_ejecucion: string
          id: string
          origen: string
          semanas_actualizadas: number
          semanas_creadas: number
          semanas_error: number
          semanas_procesadas: number
          semanas_sin_cambio: number
          ultima_semana_revisada: string | null
        }
        Insert: {
          detenido_en?: string | null
          duracion_segundos?: number | null
          fecha_ejecucion?: string
          id?: string
          origen: string
          semanas_actualizadas?: number
          semanas_creadas?: number
          semanas_error?: number
          semanas_procesadas?: number
          semanas_sin_cambio?: number
          ultima_semana_revisada?: string | null
        }
        Update: {
          detenido_en?: string | null
          duracion_segundos?: number | null
          fecha_ejecucion?: string
          id?: string
          origen?: string
          semanas_actualizadas?: number
          semanas_creadas?: number
          semanas_error?: number
          semanas_procesadas?: number
          semanas_sin_cambio?: number
          ultima_semana_revisada?: string | null
        }
        Relationships: []
      }
      grupos_predicacion: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          id: string
          numero: number
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          id?: string
          numero: number
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          id?: string
          numero?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grupos_predicacion_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos_predicacion_ficticios: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          habilitado_en_formulario: boolean
          id: string
          nombre: string
          orden: number
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          habilitado_en_formulario?: boolean
          id?: string
          nombre: string
          orden?: number
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          habilitado_en_formulario?: boolean
          id?: string
          nombre?: string
          orden?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grupos_predicacion_ficticios_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos_servicio: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          descripcion: string | null
          id: string
          nombre: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grupos_servicio_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      historial_participacion_vym: {
        Row: {
          congregacion_id: string
          created_at: string
          created_by: string | null
          fecha_semana: string
          id: string
          origen: string
          parte: string
          participante_id: string
          titulo_parte: string | null
        }
        Insert: {
          congregacion_id: string
          created_at?: string
          created_by?: string | null
          fecha_semana: string
          id?: string
          origen?: string
          parte: string
          participante_id: string
          titulo_parte?: string | null
        }
        Update: {
          congregacion_id?: string
          created_at?: string
          created_by?: string | null
          fecha_semana?: string
          id?: string
          origen?: string
          parte?: string
          participante_id?: string
          titulo_parte?: string | null
        }
        Relationships: []
      }
      historial_sesiones: {
        Row: {
          activo: boolean
          congregacion_id: string | null
          email: string
          fecha_login: string
          fecha_logout: string | null
          id: string
          ip_address: string | null
          nombre_completo: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id?: string | null
          email: string
          fecha_login?: string
          fecha_logout?: string | null
          id?: string
          ip_address?: string | null
          nombre_completo?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string | null
          email?: string
          fecha_login?: string
          fecha_logout?: string | null
          id?: string
          ip_address?: string | null
          nombre_completo?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "historial_sesiones_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      horarios_salida: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          franja: string
          hora: string
          id: string
          libre: boolean
          nombre: string
          orden: number
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          franja?: string
          hora: string
          id?: string
          libre?: boolean
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          franja?: string
          hora?: string
          id?: string
          libre?: boolean
          nombre?: string
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "horarios_salida_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_uso_mensual: {
        Row: {
          congregacion_id: string
          periodo: string
          updated_at: string
          usos: number
        }
        Insert: {
          congregacion_id: string
          periodo: string
          updated_at?: string
          usos?: number
        }
        Update: {
          congregacion_id?: string
          periodo?: string
          updated_at?: string
          usos?: number
        }
        Relationships: [
          {
            foreignKeyName: "ia_uso_mensual_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      indisponibilidad_participantes: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          motivo: string | null
          participante_id: string
          tipo_responsabilidad: string[]
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          motivo?: string | null
          participante_id: string
          tipo_responsabilidad?: string[]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          motivo?: string | null
          participante_id?: string
          tipo_responsabilidad?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "indisponibilidad_participantes_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "indisponibilidad_participantes_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      lectores_atalaya_elegibles: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          id: string
          participante_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          id?: string
          participante_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          id?: string
          participante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lectores_atalaya_elegibles_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      lectores_ebc_elegibles: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          id: string
          participante_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          id?: string
          participante_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          id?: string
          participante_id?: string
        }
        Relationships: []
      }
      log_actualizacion_plantillas_vym: {
        Row: {
          cambios: Json
          ejecucion_id: string | null
          estado: string | null
          fecha_ejecucion: string
          fecha_semana: string
          id: string
          mensaje: string | null
          url_origen: string | null
        }
        Insert: {
          cambios?: Json
          ejecucion_id?: string | null
          estado?: string | null
          fecha_ejecucion?: string
          fecha_semana: string
          id?: string
          mensaje?: string | null
          url_origen?: string | null
        }
        Update: {
          cambios?: Json
          ejecucion_id?: string | null
          estado?: string | null
          fecha_ejecucion?: string
          fecha_semana?: string
          id?: string
          mensaje?: string | null
          url_origen?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "log_actualizacion_plantillas_vym_ejecucion_id_fkey"
            columns: ["ejecucion_id"]
            isOneToOne: false
            referencedRelation: "ejecucion_sync_plantillas_vym"
            referencedColumns: ["id"]
          },
        ]
      }
      manzanas_territorio: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          id: string
          letra: string
          territorio_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          id?: string
          letra: string
          territorio_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          id?: string
          letra?: string
          territorio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manzanas_territorio_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manzanas_territorio_territorio_id_fkey"
            columns: ["territorio_id"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["id"]
          },
        ]
      }
      manzanas_trabajadas: {
        Row: {
          capitan_participante_id: string | null
          ciclo_id: string
          congregacion_id: string
          created_at: string
          fecha_trabajada: string
          id: string
          manzana_id: string
          marcado_por: string
          registrado_por: string | null
          territorio_id: string
        }
        Insert: {
          capitan_participante_id?: string | null
          ciclo_id: string
          congregacion_id: string
          created_at?: string
          fecha_trabajada?: string
          id?: string
          manzana_id: string
          marcado_por: string
          registrado_por?: string | null
          territorio_id: string
        }
        Update: {
          capitan_participante_id?: string | null
          ciclo_id?: string
          congregacion_id?: string
          created_at?: string
          fecha_trabajada?: string
          id?: string
          manzana_id?: string
          marcado_por?: string
          registrado_por?: string | null
          territorio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manzanas_trabajadas_ciclo_id_fkey"
            columns: ["ciclo_id"]
            isOneToOne: false
            referencedRelation: "ciclos_territorio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manzanas_trabajadas_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manzanas_trabajadas_manzana_id_fkey"
            columns: ["manzana_id"]
            isOneToOne: false
            referencedRelation: "manzanas_territorio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manzanas_trabajadas_territorio_id_fkey"
            columns: ["territorio_id"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["id"]
          },
        ]
      }
      mensajes_adicionales: {
        Row: {
          activo: boolean
          color: string
          congregacion_id: string
          created_at: string
          fecha: string
          id: string
          mensaje: string
          modulo: string
        }
        Insert: {
          activo?: boolean
          color?: string
          congregacion_id: string
          created_at?: string
          fecha: string
          id?: string
          mensaje: string
          modulo?: string
        }
        Update: {
          activo?: boolean
          color?: string
          congregacion_id?: string
          created_at?: string
          fecha?: string
          id?: string
          mensaje?: string
          modulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_adicionales_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      miembros_grupo: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          es_capitan: boolean
          grupo_id: string
          id: string
          participante_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          es_capitan?: boolean
          grupo_id: string
          id?: string
          participante_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          es_capitan?: boolean
          grupo_id?: string
          id?: string
          participante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "miembros_grupo_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miembros_grupo_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "grupos_servicio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "miembros_grupo_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacion_preferencias: {
        Row: {
          activo: boolean
          categoria: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          activo?: boolean
          categoria: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          activo?: boolean
          categoria?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      participantes: {
        Row: {
          activo: boolean
          alias: string | null
          apellido: string
          cargo_comite: string | null
          congregacion_id: string
          conyuge_id: string | null
          created_at: string
          es_capitan_grupo: boolean
          es_casado: boolean
          es_publicador_inactivo: boolean
          estado_aprobado: boolean
          genero: string | null
          grupo_predicacion_id: string | null
          id: string
          inscrito_emc: boolean
          nombre: string
          responsabilidad: string[]
          responsabilidad_adicional: string | null
          restriccion_disponibilidad: string | null
          telefono: string | null
          tiene_hijos: boolean
          updated_at: string
          user_id: string | null
        }
        Insert: {
          activo?: boolean
          alias?: string | null
          apellido: string
          cargo_comite?: string | null
          congregacion_id: string
          conyuge_id?: string | null
          created_at?: string
          es_capitan_grupo?: boolean
          es_casado?: boolean
          es_publicador_inactivo?: boolean
          estado_aprobado?: boolean
          genero?: string | null
          grupo_predicacion_id?: string | null
          id?: string
          inscrito_emc?: boolean
          nombre: string
          responsabilidad?: string[]
          responsabilidad_adicional?: string | null
          restriccion_disponibilidad?: string | null
          telefono?: string | null
          tiene_hijos?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activo?: boolean
          alias?: string | null
          apellido?: string
          cargo_comite?: string | null
          congregacion_id?: string
          conyuge_id?: string | null
          created_at?: string
          es_capitan_grupo?: boolean
          es_casado?: boolean
          es_publicador_inactivo?: boolean
          estado_aprobado?: boolean
          genero?: string | null
          grupo_predicacion_id?: string | null
          id?: string
          inscrito_emc?: boolean
          nombre?: string
          responsabilidad?: string[]
          responsabilidad_adicional?: string | null
          restriccion_disponibilidad?: string | null
          telefono?: string | null
          tiene_hijos?: boolean
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "participantes_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participantes_conyuge_id_fkey"
            columns: ["conyuge_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participantes_grupo_predicacion_id_fkey"
            columns: ["grupo_predicacion_id"]
            isOneToOne: false
            referencedRelation: "grupos_predicacion"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles_permisos: {
        Row: {
          app_role: string | null
          color: string | null
          congregacion_id: string | null
          created_at: string
          descripcion: string | null
          es_sistema: boolean
          icono: string
          id: string
          nombre: string
          permisos: Json
          updated_at: string
        }
        Insert: {
          app_role?: string | null
          color?: string | null
          congregacion_id?: string | null
          created_at?: string
          descripcion?: string | null
          es_sistema?: boolean
          icono?: string
          id?: string
          nombre: string
          permisos?: Json
          updated_at?: string
        }
        Update: {
          app_role?: string | null
          color?: string | null
          congregacion_id?: string | null
          created_at?: string
          descripcion?: string | null
          es_sistema?: boolean
          icono?: string
          id?: string
          nombre?: string
          permisos?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_permisos_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      permisos_usuario_congregacion: {
        Row: {
          congregacion_id: string
          created_at: string
          modulo: string
          puede_crear: boolean
          puede_editar: boolean
          puede_eliminar: boolean
          puede_ver: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          congregacion_id: string
          created_at?: string
          modulo: string
          puede_crear?: boolean
          puede_editar?: boolean
          puede_eliminar?: boolean
          puede_ver?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          congregacion_id?: string
          created_at?: string
          modulo?: string
          puede_crear?: boolean
          puede_editar?: boolean
          puede_eliminar?: boolean
          puede_ver?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      plantillas_vida_ministerio_oficial: {
        Row: {
          cantico_final: number | null
          cantico_inicial: number | null
          cantico_intermedio: number | null
          created_at: string
          estudio_biblico: Json
          fecha_semana: string
          id: string
          idioma: string
          importado_por: string | null
          lectura_biblica: Json
          lectura_semana: string | null
          maestros: Json
          perlas: Json
          tesoros: Json
          updated_at: string
          url_origen: string | null
          vida_cristiana: Json
        }
        Insert: {
          cantico_final?: number | null
          cantico_inicial?: number | null
          cantico_intermedio?: number | null
          created_at?: string
          estudio_biblico?: Json
          fecha_semana: string
          id?: string
          idioma?: string
          importado_por?: string | null
          lectura_biblica?: Json
          lectura_semana?: string | null
          maestros?: Json
          perlas?: Json
          tesoros?: Json
          updated_at?: string
          url_origen?: string | null
          vida_cristiana?: Json
        }
        Update: {
          cantico_final?: number | null
          cantico_inicial?: number | null
          cantico_intermedio?: number | null
          created_at?: string
          estudio_biblico?: Json
          fecha_semana?: string
          id?: string
          idioma?: string
          importado_por?: string | null
          lectura_biblica?: Json
          lectura_semana?: string | null
          maestros?: Json
          perlas?: Json
          tesoros?: Json
          updated_at?: string
          url_origen?: string | null
          vida_cristiana?: Json
        }
        Relationships: []
      }
      profiles: {
        Row: {
          apellido: string | null
          aprobado: boolean | null
          aprobado_por: string | null
          congregacion_principal_id: string | null
          created_at: string
          debe_cambiar_password: boolean | null
          debe_completar_onboarding: boolean
          email: string
          fecha_aprobacion: string | null
          id: string
          nombre: string | null
          telefono: string | null
          updated_at: string
        }
        Insert: {
          apellido?: string | null
          aprobado?: boolean | null
          aprobado_por?: string | null
          congregacion_principal_id?: string | null
          created_at?: string
          debe_cambiar_password?: boolean | null
          debe_completar_onboarding?: boolean
          email: string
          fecha_aprobacion?: string | null
          id: string
          nombre?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          apellido?: string | null
          aprobado?: boolean | null
          aprobado_por?: string | null
          congregacion_principal_id?: string | null
          created_at?: string
          debe_cambiar_password?: boolean | null
          debe_completar_onboarding?: boolean
          email?: string
          fecha_aprobacion?: string | null
          id?: string
          nombre?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_congregacion_principal_id_fkey"
            columns: ["congregacion_principal_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_asignaciones_servicio: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          dia_reunion: string
          fecha: string
          grupo_predicacion_id: string | null
          id: string
          nombres_snapshot: Json | null
          notas: string | null
          participante_id: string | null
          tipo_asignacion: Database["public"]["Enums"]["tipo_asignacion_servicio"]
          updated_at: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          dia_reunion: string
          fecha: string
          grupo_predicacion_id?: string | null
          id?: string
          nombres_snapshot?: Json | null
          notas?: string | null
          participante_id?: string | null
          tipo_asignacion: Database["public"]["Enums"]["tipo_asignacion_servicio"]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          dia_reunion?: string
          fecha?: string
          grupo_predicacion_id?: string | null
          id?: string
          nombres_snapshot?: Json | null
          notas?: string | null
          participante_id?: string | null
          tipo_asignacion?: Database["public"]["Enums"]["tipo_asignacion_servicio"]
          updated_at?: string
        }
        Relationships: []
      }
      programa_predicacion: {
        Row: {
          activo: boolean
          asignaciones_grupos: Json | null
          capitan_id: string | null
          colspan_completo: boolean
          congregacion_id: string
          created_at: string
          es_mensaje_especial: boolean
          es_por_grupos: boolean
          fecha: string
          horario_id: string | null
          id: string
          mensaje_especial: string | null
          modalidad: string
          nombres_snapshot: Json | null
          notificado_16h: boolean
          notificado_1h: boolean
          punto_encuentro_id: string | null
          territorio_id: string | null
          territorio_ids: string[] | null
          tipo_salida: string | null
          updated_at: string
        }
        Insert: {
          activo?: boolean
          asignaciones_grupos?: Json | null
          capitan_id?: string | null
          colspan_completo?: boolean
          congregacion_id: string
          created_at?: string
          es_mensaje_especial?: boolean
          es_por_grupos?: boolean
          fecha: string
          horario_id?: string | null
          id?: string
          mensaje_especial?: string | null
          modalidad?: string
          nombres_snapshot?: Json | null
          notificado_16h?: boolean
          notificado_1h?: boolean
          punto_encuentro_id?: string | null
          territorio_id?: string | null
          territorio_ids?: string[] | null
          tipo_salida?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          asignaciones_grupos?: Json | null
          capitan_id?: string | null
          colspan_completo?: boolean
          congregacion_id?: string
          created_at?: string
          es_mensaje_especial?: boolean
          es_por_grupos?: boolean
          fecha?: string
          horario_id?: string | null
          id?: string
          mensaje_especial?: string | null
          modalidad?: string
          nombres_snapshot?: Json | null
          notificado_16h?: boolean
          notificado_1h?: boolean
          punto_encuentro_id?: string | null
          territorio_id?: string | null
          territorio_ids?: string[] | null
          tipo_salida?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programa_predicacion_capitan_id_fkey"
            columns: ["capitan_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_predicacion_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_predicacion_horario_id_fkey"
            columns: ["horario_id"]
            isOneToOne: false
            referencedRelation: "horarios_salida"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_predicacion_punto_encuentro_id_fkey"
            columns: ["punto_encuentro_id"]
            isOneToOne: false
            referencedRelation: "puntos_encuentro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_predicacion_territorio_id_fkey"
            columns: ["territorio_id"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_reunion_publica: {
        Row: {
          activo: boolean
          conductor_atalaya_id: string | null
          congregacion_id: string
          created_at: string
          fecha: string
          id: string
          lector_atalaya_id: string | null
          nombres_snapshot: Json | null
          notas: string | null
          orador_congregacion: string | null
          orador_id: string | null
          orador_nombre: string | null
          orador_saliente_id: string | null
          orador_suplente_id: string | null
          presidente_id: string | null
          tema_discurso: string | null
          updated_at: string
        }
        Insert: {
          activo?: boolean
          conductor_atalaya_id?: string | null
          congregacion_id: string
          created_at?: string
          fecha: string
          id?: string
          lector_atalaya_id?: string | null
          nombres_snapshot?: Json | null
          notas?: string | null
          orador_congregacion?: string | null
          orador_id?: string | null
          orador_nombre?: string | null
          orador_saliente_id?: string | null
          orador_suplente_id?: string | null
          presidente_id?: string | null
          tema_discurso?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          conductor_atalaya_id?: string | null
          congregacion_id?: string
          created_at?: string
          fecha?: string
          id?: string
          lector_atalaya_id?: string | null
          nombres_snapshot?: Json | null
          notas?: string | null
          orador_congregacion?: string | null
          orador_id?: string | null
          orador_nombre?: string | null
          orador_saliente_id?: string | null
          orador_suplente_id?: string | null
          presidente_id?: string | null
          tema_discurso?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programa_reunion_publica_conductor_atalaya_id_fkey"
            columns: ["conductor_atalaya_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_reunion_publica_lector_atalaya_id_fkey"
            columns: ["lector_atalaya_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_reunion_publica_orador_id_fkey"
            columns: ["orador_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_reunion_publica_orador_saliente_id_fkey"
            columns: ["orador_saliente_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_reunion_publica_orador_suplente_id_fkey"
            columns: ["orador_suplente_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_reunion_publica_presidente_id_fkey"
            columns: ["presidente_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      programa_vida_ministerio: {
        Row: {
          activo: boolean
          cantico_final: number | null
          cantico_inicial: number | null
          cantico_intermedio: number | null
          congregacion_id: string
          created_at: string
          encargado_sala_b_id: string | null
          encargado_sala_c_id: string | null
          estado: string
          estudio_biblico: Json
          fecha_semana: string
          id: string
          lectura_biblica: Json
          lectura_semana: string | null
          maestros: Json
          nombres_snapshot: Json | null
          notas: string | null
          oracion_final_id: string | null
          oracion_inicial_id: string | null
          perlas_id: string | null
          presidente_id: string | null
          salas_auxiliares_override: number | null
          sin_reunion: boolean
          sin_reunion_motivo: string | null
          sin_reunion_motivo_2: string | null
          sin_reunion_origen_1_id: string | null
          sin_reunion_origen_2_id: string | null
          tesoros: Json
          updated_at: string
          vida_cristiana: Json
        }
        Insert: {
          activo?: boolean
          cantico_final?: number | null
          cantico_inicial?: number | null
          cantico_intermedio?: number | null
          congregacion_id: string
          created_at?: string
          encargado_sala_b_id?: string | null
          encargado_sala_c_id?: string | null
          estado?: string
          estudio_biblico?: Json
          fecha_semana: string
          id?: string
          lectura_biblica?: Json
          lectura_semana?: string | null
          maestros?: Json
          nombres_snapshot?: Json | null
          notas?: string | null
          oracion_final_id?: string | null
          oracion_inicial_id?: string | null
          perlas_id?: string | null
          presidente_id?: string | null
          salas_auxiliares_override?: number | null
          sin_reunion?: boolean
          sin_reunion_motivo?: string | null
          sin_reunion_motivo_2?: string | null
          sin_reunion_origen_1_id?: string | null
          sin_reunion_origen_2_id?: string | null
          tesoros?: Json
          updated_at?: string
          vida_cristiana?: Json
        }
        Update: {
          activo?: boolean
          cantico_final?: number | null
          cantico_inicial?: number | null
          cantico_intermedio?: number | null
          congregacion_id?: string
          created_at?: string
          encargado_sala_b_id?: string | null
          encargado_sala_c_id?: string | null
          estado?: string
          estudio_biblico?: Json
          fecha_semana?: string
          id?: string
          lectura_biblica?: Json
          lectura_semana?: string | null
          maestros?: Json
          nombres_snapshot?: Json | null
          notas?: string | null
          oracion_final_id?: string | null
          oracion_inicial_id?: string | null
          perlas_id?: string | null
          presidente_id?: string | null
          salas_auxiliares_override?: number | null
          sin_reunion?: boolean
          sin_reunion_motivo?: string | null
          sin_reunion_motivo_2?: string | null
          sin_reunion_origen_1_id?: string | null
          sin_reunion_origen_2_id?: string | null
          tesoros?: Json
          updated_at?: string
          vida_cristiana?: Json
        }
        Relationships: [
          {
            foreignKeyName: "programa_vida_ministerio_sin_reunion_origen_1_id_fkey"
            columns: ["sin_reunion_origen_1_id"]
            isOneToOne: false
            referencedRelation: "dias_especiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programa_vida_ministerio_sin_reunion_origen_2_id_fkey"
            columns: ["sin_reunion_origen_2_id"]
            isOneToOne: false
            referencedRelation: "dias_especiales"
            referencedColumns: ["id"]
          },
        ]
      }
      programas_publicados: {
        Row: {
          activo: boolean
          cerrado: boolean
          cerrado_por: string | null
          congregacion_id: string
          created_at: string
          fecha_cierre: string | null
          fecha_fin: string
          fecha_inicio: string
          id: string
          pdf_path: string
          pdf_url: string
          periodo: string
          publicado_por: string | null
          tipo_programa: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          cerrado?: boolean
          cerrado_por?: string | null
          congregacion_id: string
          created_at?: string
          fecha_cierre?: string | null
          fecha_fin: string
          fecha_inicio: string
          id?: string
          pdf_path: string
          pdf_url: string
          periodo: string
          publicado_por?: string | null
          tipo_programa?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          cerrado?: boolean
          cerrado_por?: string | null
          congregacion_id?: string
          created_at?: string
          fecha_cierre?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          pdf_path?: string
          pdf_url?: string
          periodo?: string
          publicado_por?: string | null
          tipo_programa?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programas_publicados_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      puntos_encuentro: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          direccion: string | null
          id: string
          nombre: string
          numero_salida: number | null
          updated_at: string
          url_maps: string | null
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          direccion?: string | null
          id?: string
          nombre: string
          numero_salida?: number | null
          updated_at?: string
          url_maps?: string | null
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          direccion?: string | null
          id?: string
          nombre?: string
          numero_salida?: number | null
          updated_at?: string
          url_maps?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "puntos_encuentro_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      puntos_encuentro_deshabilitados: {
        Row: {
          congregacion_id: string
          created_at: string
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          motivo: string | null
          punto_encuentro_id: string
        }
        Insert: {
          congregacion_id: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          motivo?: string | null
          punto_encuentro_id: string
        }
        Update: {
          congregacion_id?: string
          created_at?: string
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          motivo?: string | null
          punto_encuentro_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "puntos_encuentro_deshabilitados_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puntos_encuentro_deshabilitados_punto_encuentro_id_fkey"
            columns: ["punto_encuentro_id"]
            isOneToOne: false
            referencedRelation: "puntos_encuentro"
            referencedColumns: ["id"]
          },
        ]
      }
      reunion_publica_dias_especiales: {
        Row: {
          color: string
          color_pdf: string | null
          congregacion_id: string
          created_at: string
          fecha: string
          id: string
          mensaje: string
          origen_dia_especial_id: string | null
          slot: number
          updated_at: string
        }
        Insert: {
          color?: string
          color_pdf?: string | null
          congregacion_id: string
          created_at?: string
          fecha: string
          id?: string
          mensaje: string
          origen_dia_especial_id?: string | null
          slot?: number
          updated_at?: string
        }
        Update: {
          color?: string
          color_pdf?: string | null
          congregacion_id?: string
          created_at?: string
          fecha?: string
          id?: string
          mensaje?: string
          origen_dia_especial_id?: string | null
          slot?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reunion_publica_dias_especiales_origen_dia_especial_id_fkey"
            columns: ["origen_dia_especial_id"]
            isOneToOne: false
            referencedRelation: "dias_especiales"
            referencedColumns: ["id"]
          },
        ]
      }
      territorios: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          grupo_predicacion_id: string | null
          id: string
          imagen_url: string | null
          incluir_en_estadisticas: boolean
          nombre: string | null
          numero: string
          tiene_manzanas: boolean
          updated_at: string
          url_maps: string | null
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          grupo_predicacion_id?: string | null
          id?: string
          imagen_url?: string | null
          incluir_en_estadisticas?: boolean
          nombre?: string | null
          numero: string
          tiene_manzanas?: boolean
          updated_at?: string
          url_maps?: string | null
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          grupo_predicacion_id?: string | null
          id?: string
          imagen_url?: string | null
          incluir_en_estadisticas?: boolean
          nombre?: string | null
          numero?: string
          tiene_manzanas?: boolean
          updated_at?: string
          url_maps?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "territorios_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "territorios_grupo_predicacion_id_fkey"
            columns: ["grupo_predicacion_id"]
            isOneToOne: false
            referencedRelation: "grupos_predicacion"
            referencedColumns: ["id"]
          },
        ]
      }
      territorios_grupos_predicacion: {
        Row: {
          congregacion_id: string
          created_at: string
          grupo_predicacion_id: string
          id: string
          territorio_id: string
        }
        Insert: {
          congregacion_id: string
          created_at?: string
          grupo_predicacion_id: string
          id?: string
          territorio_id: string
        }
        Update: {
          congregacion_id?: string
          created_at?: string
          grupo_predicacion_id?: string
          id?: string
          territorio_id?: string
        }
        Relationships: []
      }
      tipos_programa: {
        Row: {
          activo: boolean
          created_at: string
          descripcion: string | null
          icono: string | null
          id: string
          nombre: string
          orden: number
        }
        Insert: {
          activo?: boolean
          created_at?: string
          descripcion?: string | null
          icono?: string | null
          id?: string
          nombre: string
          orden?: number
        }
        Update: {
          activo?: boolean
          created_at?: string
          descripcion?: string | null
          icono?: string | null
          id?: string
          nombre?: string
          orden?: number
        }
        Relationships: []
      }
      user_presence: {
        Row: {
          congregacion_id: string | null
          current_page: string | null
          email: string
          id: string
          is_online: boolean
          last_seen: string
          nombre_completo: string | null
          user_id: string
        }
        Insert: {
          congregacion_id?: string | null
          current_page?: string | null
          email: string
          id?: string
          is_online?: boolean
          last_seen?: string
          nombre_completo?: string | null
          user_id: string
        }
        Update: {
          congregacion_id?: string | null
          current_page?: string | null
          email?: string
          id?: string
          is_online?: boolean
          last_seen?: string
          nombre_completo?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_presence_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      usuario_perfiles_asignados: {
        Row: {
          congregacion_id: string
          created_at: string
          perfil_id: string
          user_id: string
        }
        Insert: {
          congregacion_id: string
          created_at?: string
          perfil_id: string
          user_id: string
        }
        Update: {
          congregacion_id?: string
          created_at?: string
          perfil_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_perfiles_asignados_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_perfiles_asignados_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles_permisos"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios_congregacion: {
        Row: {
          activo: boolean
          congregacion_id: string
          created_at: string
          es_principal: boolean
          id: string
          participante_id: string | null
          pendiente: boolean
          rol: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          activo?: boolean
          congregacion_id: string
          created_at?: string
          es_principal?: boolean
          id?: string
          participante_id?: string | null
          pendiente?: boolean
          rol?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          activo?: boolean
          congregacion_id?: string
          created_at?: string
          es_principal?: boolean
          id?: string
          participante_id?: string | null
          pendiente?: boolean
          rol?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_congregacion_congregacion_id_fkey"
            columns: ["congregacion_id"]
            isOneToOne: false
            referencedRelation: "congregaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_congregacion_participante_id_fkey"
            columns: ["participante_id"]
            isOneToOne: false
            referencedRelation: "participantes"
            referencedColumns: ["id"]
          },
        ]
      }
      web_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activar_usuario: {
        Args: { p_congregacion_id: string; p_user_id: string }
        Returns: undefined
      }
      aprobar_congregacion: {
        Args: { _congregacion_id: string }
        Returns: string
      }
      rechazar_congregacion: {
        Args: { _congregacion_id: string }
        Returns: undefined
      }
      agregar_capitan_grupo: {
        Args: { _participante_id: string }
        Returns: undefined
      }
      aplicar_sin_reunion_vym: {
        Args: {
          _congregacion_id: string
          _fecha_semana: string
          _mensaje: string
          _origen_id: string
        }
        Returns: undefined
      }
      aplicar_slot_dia_especial: {
        Args: {
          _color: string
          _congregacion_id: string
          _fecha: string
          _mensaje: string
          _origen_id: string
          _tabla: string
        }
        Returns: undefined
      }
      approve_congregation_creator: {
        Args: { _congregacion_id: string }
        Returns: undefined
      }
      assign_user_to_congregation: {
        Args: { _congregacion_id: string }
        Returns: undefined
      }
      can_cerrar_programa: {
        Args: { _congregacion_id: string; _tipo_programa: string }
        Returns: boolean
      }
      can_create_congregation: { Args: never; Returns: boolean }
      can_edit_asignaciones_servicio: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      can_edit_mensaje_adicional: {
        Args: { _congregacion_id: string; _modulo: string }
        Returns: boolean
      }
      can_edit_predicacion: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      can_edit_vida_ministerio: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      can_publicar_programa: {
        Args: { _congregacion_id: string; _tipo_programa: string }
        Returns: boolean
      }
      cerrar_programa: { Args: { _programa_id: string }; Returns: undefined }
      check_congregation_name_exists: {
        Args: { _nombre: string }
        Returns: boolean
      }
      collect_uuid_names_from_jsonb: { Args: { _data: Json }; Returns: Json }
      create_congregation_and_admin: {
        Args: { _nombre: string; _slug: string; _url_oculta?: boolean }
        Returns: {
          id: string
          slug: string
        }[]
      }
      cron_secret_notificaciones: { Args: never; Returns: string }
      cron_sync_secret_vym: { Args: never; Returns: string }
      delete_congregation_cascade: {
        Args: { _congregacion_id: string }
        Returns: undefined
      }
      delete_orphan_user:
        | { Args: { _user_id: string }; Returns: undefined }
        | {
            Args: { _caller_id?: string; _user_id: string }
            Returns: undefined
          }
      desmarcar_manzana_trabajada: {
        Args: { _manzana_trabajada_id: string }
        Returns: undefined
      }
      despublicar_programas_mes_concluido: { Args: never; Returns: undefined }
      eliminar_ciclo_territorio: {
        Args: { _ciclo_id: string }
        Returns: undefined
      }
      fecha_reunion_en_semana: {
        Args: { _dia_semana_nombre: string; _fecha: string }
        Returns: string
      }
      generate_codigo_publico: { Args: never; Returns: string }
      get_asignaciones_servicio_publico_completo: {
        Args: { _congregacion_id: string; _desde: string; _hasta: string }
        Returns: Json
      }
      get_capitanes_autorizados: {
        Args: { _congregacion_id: string }
        Returns: {
          apellido: string
          cuenta_activa: boolean
          email: string
          nombre: string
          participante_id: string
          tiene_usuario: boolean
        }[]
      }
      get_congregacion_by_codigo: {
        Args: { _codigo: string }
        Returns: {
          activo: boolean
          codigo_publico: string
          color_primario: string
          id: string
          nombre: string
          slug: string
        }[]
      }
      get_congregacion_by_slug: {
        Args: { _slug: string }
        Returns: {
          activo: boolean
          id: string
          nombre: string
          slug: string
        }[]
      }
      get_direcciones_bloqueadas_publico: {
        Args: { _territorio_id: string }
        Returns: {
          direccion: string
          id: string
          motivo: string
        }[]
      }
      get_historial_manzanas_territorio_publico: {
        Args: { _territorio_id: string }
        Returns: {
          fecha_trabajada: string
          id: string
          letra: string
          marcado_por: string
          responsable_nombre: string
        }[]
      }
      get_liderazgo_grupos: {
        Args: { _congregacion_id: string }
        Returns: {
          apellido: string
          grupo_predicacion_id: string
          id: string
          nombre: string
          responsabilidad_adicional: string
        }[]
      }
      get_link_registro_manzanas: {
        Args: { _congregacion_id: string }
        Returns: string
      }
      get_manzanas_territorio_publico: {
        Args: { _territorio_id: string }
        Returns: {
          id: string
          letra: string
        }[]
      }
      get_manzanas_trabajadas_ciclo_activo: {
        Args: { _territorio_id: string }
        Returns: {
          fecha_trabajada: string
          letra: string
          manzana_id: string
        }[]
      }
      get_my_permissions: {
        Args: { _congregacion_id: string }
        Returns: {
          modulo: string
          puede_crear: boolean
          puede_editar: boolean
          puede_eliminar: boolean
          puede_ver: boolean
        }[]
      }
      get_or_create_ciclo_activo: {
        Args: { _congregacion_id: string; _territorio_id: string }
        Returns: string
      }
      get_orphan_users: {
        Args: never
        Returns: {
          apellido: string
          created_at: string
          email: string
          id: string
          nombre: string
        }[]
      }
      get_participantes_seguros: {
        Args: { _congregacion_id?: string }
        Returns: {
          activo: boolean
          alias: string
          apellido: string
          cargo_comite: string
          conyuge_id: string
          created_at: string
          es_capitan_grupo: boolean
          es_casado: boolean
          es_publicador_inactivo: boolean
          estado_aprobado: boolean
          genero: string
          grupo_predicacion_id: string
          id: string
          inscrito_emc: boolean
          nombre: string
          responsabilidad: string[]
          responsabilidad_adicional: string
          restriccion_disponibilidad: string
          telefono: string
          tiene_hijos: boolean
          updated_at: string
          user_id: string
        }[]
      }
      get_predicacion_publico_completo: {
        Args: { _congregacion_id: string; _desde: string; _hasta: string }
        Returns: Json
      }
      get_reunion_publica_publico_completo: {
        Args: { _congregacion_id: string; _desde: string; _hasta: string }
        Returns: Json
      }
      get_territorio_publico: {
        Args: { _territorio_id: string }
        Returns: {
          congregacion_id: string
          id: string
          imagen_url: string
          nombre: string
          numero: string
          tiene_manzanas: boolean
          url_maps: string
        }[]
      }
      get_territorios_publicos: {
        Args: { _congregacion_id: string }
        Returns: {
          id: string
          nombre: string
          numero: string
        }[]
      }
      get_user_congregacion_id: { Args: never; Returns: string }
      get_vym_publico_completo: {
        Args: { _congregacion_id: string; _desde: string; _hasta: string }
        Returns: Json
      }
      guardar_permisos_usuario: {
        Args: { _congregacion_id: string; _rows: Json; _target_user_id: string }
        Returns: undefined
      }
      has_permission: {
        Args: {
          _accion: string
          _congregacion_id: string
          _modulo: string
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role_in_congregacion: {
        Args: {
          _congregacion_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      inactivar_usuario: { Args: { p_user_id: string }; Returns: undefined }
      incrementar_ia_uso_mensual: {
        Args: { _congregacion_id: string; _limite: number; _periodo: string }
        Returns: number
      }
      is_admin_in_congregacion: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      is_admin_or_editor: { Args: { _user_id: string }; Returns: boolean }
      is_admin_or_editor_in_congregacion: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      is_capitan_in_congregacion: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      is_congregation_admin: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      marcar_manzana_trabajada: {
        Args: {
          _capitan_participante_id?: string
          _congregacion_id: string
          _desde_historial?: boolean
          _fecha_trabajada?: string
          _manzana_id: string
          _marcado_por?: string
          _territorio_id: string
        }
        Returns: Json
      }
      participante_nombre_completo: { Args: { _id: string }; Returns: string }
      programa_bloqueado:
        | {
            Args: { _congregacion_id: string; _fecha: string }
            Returns: boolean
          }
        | {
            Args: {
              _congregacion_id: string
              _fecha: string
              _prog_tipo?: string
            }
            Returns: boolean
          }
      programa_mes_cerrado: {
        Args: {
          _congregacion_id: string
          _fecha_fin: string
          _fecha_inicio: string
          _tipo_programa: string
        }
        Returns: boolean
      }
      quitar_capitan_grupo: {
        Args: { _participante_id: string; _reemplazos?: Json }
        Returns: undefined
      }
      reabrir_programa: { Args: { _programa_id: string }; Returns: undefined }
      restore_super_admin_access: { Args: never; Returns: undefined }
      sincronizar_fecha_inicio_ciclo: {
        Args: { _ciclo_id: string }
        Returns: undefined
      }
      storage_plano_general_congregacion_id: {
        Args: { _name: string }
        Returns: string
      }
      storage_programa_congregacion_id: {
        Args: { _name: string }
        Returns: string
      }
      storage_programa_tipo: { Args: { _name: string }; Returns: string }
      storage_territorio_congregacion_id: {
        Args: { _name: string }
        Returns: string
      }
      toggle_bloqueo_ciclo: {
        Args: { _bloqueado: boolean; _ciclo_id: string }
        Returns: undefined
      }
      trigger_sync_plantillas_vym: { Args: never; Returns: undefined }
      user_has_access_to_congregacion: {
        Args: { _congregacion_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "editor"
        | "user"
        | "super_admin"
        | "viewer"
        | "sservicio"
        | "srpublica"
        | "svministerio"
        | "saservicio"
      tipo_asignacion_servicio:
        | "audio"
        | "video"
        | "zoom"
        | "plataforma"
        | "pasillo_1"
        | "pasillo_2"
        | "acomodador_auditorio"
        | "acomodador_entrada_1"
        | "acomodador_entrada_2"
        | "aseo_1"
        | "aseo_2"
        | "hospitalidad"
        | "aseo_3"
        | "aseo_4"
        | "aseo_5"
        | "hospitalidad_2"
        | "hospitalidad_3"
        | "hospitalidad_4"
        | "hospitalidad_5"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: [
        "admin",
        "editor",
        "user",
        "super_admin",
        "viewer",
        "sservicio",
        "srpublica",
        "svministerio",
        "saservicio",
      ],
      tipo_asignacion_servicio: [
        "audio",
        "video",
        "zoom",
        "plataforma",
        "pasillo_1",
        "pasillo_2",
        "acomodador_auditorio",
        "acomodador_entrada_1",
        "acomodador_entrada_2",
        "aseo_1",
        "aseo_2",
        "hospitalidad",
        "aseo_3",
        "aseo_4",
        "aseo_5",
        "hospitalidad_2",
        "hospitalidad_3",
        "hospitalidad_4",
        "hospitalidad_5",
      ],
    },
  },
} as const
