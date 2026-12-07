export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: {
          active: boolean;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      companies: {
        Row: {
          created_at: string;
          created_by: string | null;
          document: string | null;
          email: string | null;
          id: string;
          logo_url: string | null;
          name: string;
          phone: string | null;
          segment: string | null;
          settings: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name: string;
          phone?: string | null;
          segment?: string | null;
          settings?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name?: string;
          phone?: string | null;
          segment?: string | null;
          settings?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      company_counters: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          key: string;
          updated_at: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          key: string;
          updated_at?: string;
          value?: number;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          key?: string;
          updated_at?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'company_counters_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_invites: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          email: string;
          expires_at: string;
          id: string;
          role: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          email: string;
          expires_at?: string;
          id?: string;
          role?: string;
          updated_at?: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          email?: string;
          expires_at?: string;
          id?: string;
          role?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_invites_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_members: {
        Row: {
          active: boolean;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          role: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          role: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          role?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_members_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      company_modules: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          enabled_at: string;
          id: string;
          module_key: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          enabled_at?: string;
          id?: string;
          module_key: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          enabled_at?: string;
          id?: string;
          module_key?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'company_modules_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      customers: {
        Row: {
          active: boolean;
          address: NonNullable<Json>;
          birthday: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          document: string | null;
          email: string | null;
          id: string;
          name: string;
          notes: string | null;
          phone: string | null;
          stage: string;
          stage_since: string;
          tags: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          address?: NonNullable<Json>;
          birthday?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          phone?: string | null;
          stage?: string;
          stage_since?: string;
          tags?: string[];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          address?: NonNullable<Json>;
          birthday?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          stage?: string;
          stage_since?: string;
          tags?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'customers_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      products: {
        Row: {
          active: boolean;
          category_id: string | null;
          company_id: string;
          cost_cents: number;
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          kind: string;
          min_stock: number;
          name: string;
          photo_url: string | null;
          price_cents: number;
          sku: string | null;
          track_stock: boolean;
          unit: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          category_id?: string | null;
          company_id: string;
          cost_cents?: number;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          kind?: string;
          min_stock?: number;
          name: string;
          photo_url?: string | null;
          price_cents?: number;
          sku?: string | null;
          track_stock?: boolean;
          unit?: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          category_id?: string | null;
          company_id?: string;
          cost_cents?: number;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          kind?: string;
          min_stock?: number;
          name?: string;
          photo_url?: string | null;
          price_cents?: number;
          sku?: string | null;
          track_stock?: boolean;
          unit?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'products_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      sale_items: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          discount_cents: number;
          id: string;
          position: number;
          product_id: string;
          quantity: number;
          sale_id: string;
          surcharge_cents: number;
          total_cents: number;
          unit_cost_cents: number;
          unit_price_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          discount_cents?: number;
          id?: string;
          position?: number;
          product_id: string;
          quantity: number;
          sale_id: string;
          surcharge_cents?: number;
          total_cents: number;
          unit_cost_cents?: number;
          unit_price_cents: number;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          discount_cents?: number;
          id?: string;
          position?: number;
          product_id?: string;
          quantity?: number;
          sale_id?: string;
          surcharge_cents?: number;
          total_cents?: number;
          unit_cost_cents?: number;
          unit_price_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sale_items_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sale_items_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sale_items_sale_id_fkey';
            columns: ['sale_id'];
            isOneToOne: false;
            referencedRelation: 'sales';
            referencedColumns: ['id'];
          },
        ];
      };
      sale_payments: {
        Row: {
          amount_cents: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          due_date: string | null;
          id: string;
          method: string;
          paid_at: string | null;
          received_cents: number | null;
          sale_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          method: string;
          paid_at?: string | null;
          received_cents?: number | null;
          sale_id: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          method?: string;
          paid_at?: string | null;
          received_cents?: number | null;
          sale_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sale_payments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sale_payments_sale_id_fkey';
            columns: ['sale_id'];
            isOneToOne: false;
            referencedRelation: 'sales';
            referencedColumns: ['id'];
          },
        ];
      };
      sales: {
        Row: {
          cancel_reason: string | null;
          canceled_at: string | null;
          canceled_by: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          discount_cents: number;
          id: string;
          notes: string | null;
          number: number;
          sold_at: string;
          status: string;
          subtotal_cents: number;
          surcharge_cents: number;
          total_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_reason?: string | null;
          canceled_at?: string | null;
          canceled_by?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          discount_cents?: number;
          id?: string;
          notes?: string | null;
          number: number;
          sold_at?: string;
          status?: string;
          subtotal_cents: number;
          surcharge_cents?: number;
          total_cents: number;
          updated_at?: string;
        };
        Update: {
          cancel_reason?: string | null;
          canceled_at?: string | null;
          canceled_by?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          discount_cents?: number;
          id?: string;
          notes?: string | null;
          number?: number;
          sold_at?: string;
          status?: string;
          subtotal_cents?: number;
          surcharge_cents?: number;
          total_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sales_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sales_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
        ];
      };
      stock_levels: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          product_id: string;
          quantity: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          product_id: string;
          quantity?: number;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          product_id?: string;
          quantity?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'stock_levels_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_levels_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: true;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      stock_movements: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          note: string | null;
          product_id: string;
          quantity: number;
          reason: string | null;
          ref_id: string | null;
          ref_type: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          note?: string | null;
          product_id: string;
          quantity: number;
          reason?: string | null;
          ref_id?: string | null;
          ref_type?: string | null;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          note?: string | null;
          product_id?: string;
          quantity?: number;
          reason?: string | null;
          ref_id?: string | null;
          ref_type?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'stock_movements_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'stock_movements_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invite: { Args: { p_invite: string }; Returns: string };
      adjust_stock: {
        Args: {
          p_kind?: string;
          p_note?: string;
          p_product: string;
          p_quantity: number;
          p_reason?: string;
        };
        Returns: number;
      };
      can: { Args: { p_company: string; p_perm: string }; Returns: boolean };
      can_write: { Args: { p_company: string }; Returns: boolean };
      cancel_sale: { Args: { p_reason: string; p_sale: string }; Returns: undefined };
      company_team: {
        Args: { p_company: string };
        Returns: {
          active: boolean;
          email: string;
          name: string;
          role: string;
          user_id: string;
        }[];
      };
      create_company: {
        Args: { p_document?: string; p_modules?: string[]; p_name: string; p_segment?: string };
        Returns: string;
      };
      create_sale: { Args: { p_company: string; p_sale: Json }; Returns: Json };
      customer_stats: {
        Args: { p_company: string; p_customer?: string };
        Returns: {
          avg_ticket_cents: number;
          customer_id: string;
          last_purchase_at: string;
          purchases: number;
          total_cents: number;
        }[];
      };
      finish_onboarding: { Args: { p_company: string }; Returns: string };
      has_role: { Args: { p_company: string; p_role: string }; Returns: boolean };
      import_rows: { Args: { p_company: string; p_kind: string; p_rows: Json }; Returns: Json };
      is_member: { Args: { p_company: string }; Returns: boolean };
      module_dependencies: { Args: { p_key: string }; Returns: string[] };
      module_enabled: { Args: { p_company: string; p_key: string }; Returns: boolean };
      my_pending_invites: {
        Args: Record<PropertyKey, never>;
        Returns: {
          company_id: string;
          company_name: string;
          expires_at: string;
          id: string;
          role: string;
        }[];
      };
      next_number: { Args: { p_company: string; p_key: string }; Returns: number };
      product_costs: {
        Args: { p_company: string };
        Returns: {
          cost_cents: number;
          product_id: string;
        }[];
      };
      product_has_history: { Args: { p_product: string }; Returns: boolean };
      sale_costs: {
        Args: { p_company: string; p_sales: string[] };
        Returns: {
          cost_cents: number;
          sale_id: string;
        }[];
      };
      set_company_module: {
        Args: { p_company: string; p_enabled: boolean; p_key: string };
        Returns: undefined;
      };
      set_company_settings: { Args: { p_company: string; p_settings: Json }; Returns: Json };
      set_initial_stock: { Args: { p_product: string; p_quantity: number }; Returns: number };
      stock_policy: { Args: { p_company: string }; Returns: string };
      storage_company: { Args: { p_name: string }; Returns: string };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
