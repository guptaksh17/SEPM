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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      batch_custody: {
        Row: {
          batch_id: string
          created_at: string
          custody_type: string
          entity_id: string
          id: string
          location: string | null
          user_id: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          custody_type: string
          entity_id: string
          id?: string
          location?: string | null
          user_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          custody_type?: string
          entity_id?: string
          id?: string
          location?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "batch_custody_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          cert_type: string
          created_at: string
          expiry_date: string
          id: string
          ipfs_hash: string | null
          issue_date: string
          issuer_id: string
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          cert_type?: string
          created_at?: string
          expiry_date: string
          id?: string
          ipfs_hash?: string | null
          issue_date?: string
          issuer_id: string
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          cert_type?: string
          created_at?: string
          expiry_date?: string
          id?: string
          ipfs_hash?: string | null
          issue_date?: string
          issuer_id?: string
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      crops: {
        Row: {
          created_at: string
          entity_id: string
          expected_yield: string | null
          id: string
          notes: string | null
          planted_date: string
          species: string
          status: string
        }
        Insert: {
          created_at?: string
          entity_id: string
          expected_yield?: string | null
          id?: string
          notes?: string | null
          planted_date?: string
          species: string
          status?: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          expected_yield?: string | null
          id?: string
          notes?: string | null
          planted_date?: string
          species?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crops_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
      entities: {
        Row: {
          accreditation: string | null
          created_at: string
          details: Json | null
          entity_type: string
          gmp_license: string | null
          id: string
          license_number: string | null
          location: string | null
          name: string
          organic_certified: boolean | null
          owner_id: string
          total_acres: number | null
        }
        Insert: {
          accreditation?: string | null
          created_at?: string
          details?: Json | null
          entity_type: string
          gmp_license?: string | null
          id?: string
          license_number?: string | null
          location?: string | null
          name: string
          organic_certified?: boolean | null
          owner_id: string
          total_acres?: number | null
        }
        Update: {
          accreditation?: string | null
          created_at?: string
          details?: Json | null
          entity_type?: string
          gmp_license?: string | null
          id?: string
          license_number?: string | null
          location?: string | null
          name?: string
          organic_certified?: boolean | null
          owner_id?: string
          total_acres?: number | null
        }
        Relationships: []
      }
      facility_inventory: {
        Row: {
          batch_id: string
          created_at: string
          entity_id: string
          id: string
          received_at: string
          status: string
          user_id: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          entity_id: string
          id?: string
          received_at?: string
          status?: string
          user_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          entity_id?: string
          id?: string
          received_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_inventory_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
      finished_products: {
        Row: {
          created_at: string
          id: string
          manufacturer_id: string
          product_batch_id: string
          product_name: string
          source_batch_ids: string[]
        }
        Insert: {
          created_at?: string
          id?: string
          manufacturer_id: string
          product_batch_id: string
          product_name: string
          source_batch_ids?: string[]
        }
        Update: {
          created_at?: string
          id?: string
          manufacturer_id?: string
          product_batch_id?: string
          product_name?: string
          source_batch_ids?: string[]
        }
        Relationships: []
      }
      herb_batches: {
        Row: {
          batch_id: string
          created_at: string
          crop_id: string | null
          current_holder_entity_id: string | null
          entity_id: string | null
          farmer_id: string
          formulated_into: string | null
          gps_lat: number | null
          gps_lng: number | null
          harvest_date: string
          herb_name: string
          id: string
          photo_urls: string[] | null
          quantity: string
          status: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          crop_id?: string | null
          current_holder_entity_id?: string | null
          entity_id?: string | null
          farmer_id: string
          formulated_into?: string | null
          gps_lat?: number | null
          gps_lng?: number | null
          harvest_date?: string
          herb_name: string
          id?: string
          photo_urls?: string[] | null
          quantity: string
          status?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          crop_id?: string | null
          current_holder_entity_id?: string | null
          entity_id?: string | null
          farmer_id?: string
          formulated_into?: string | null
          gps_lat?: number | null
          gps_lng?: number | null
          harvest_date?: string
          herb_name?: string
          id?: string
          photo_urls?: string[] | null
          quantity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "herb_batches_crop_id_fkey"
            columns: ["crop_id"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "herb_batches_current_holder_entity_id_fkey"
            columns: ["current_holder_entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "herb_batches_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_events: {
        Row: {
          batch_id: string
          created_at: string
          event_type: string
          id: string
          immutable_hash: string
          payload: Json
          prev_hash: string
          timestamp: string
          user_id: string
        }
        Insert: {
          batch_id: string
          created_at?: string
          event_type: string
          id?: string
          immutable_hash: string
          payload?: Json
          prev_hash?: string
          timestamp?: string
          user_id: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          event_type?: string
          id?: string
          immutable_hash?: string
          payload?: Json
          prev_hash?: string
          timestamp?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_events_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "herb_batches"
            referencedColumns: ["batch_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          entity_id: string | null
          full_name: string
          id: string
          location: string | null
          organization: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          created_at?: string
          entity_id?: string | null
          full_name?: string
          id: string
          location?: string | null
          organization?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          full_name?: string
          id?: string
          location?: string | null
          organization?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      app_role:
        | "farmer"
        | "logistics"
        | "inspector"
        | "manufacturer"
        | "certifier"
        | "regulator"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "farmer",
        "logistics",
        "inspector",
        "manufacturer",
        "certifier",
        "regulator",
      ],
    },
  },
} as const
