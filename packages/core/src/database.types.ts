export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      sites: {
        Row: {
          company_id: string;
          content: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          id: string;
          model: string;
          published: boolean;
          published_at: string | null;
          slug: string;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          content?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          model?: string;
          published?: boolean;
          published_at?: string | null;
          slug: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          content?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          model?: string;
          published?: boolean;
          published_at?: string | null;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      support_tickets: {
        Row: {
          attachment_path: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          due_at: string | null;
          id: string;
          last_reply_at: string | null;
          number: number;
          resolved_at: string | null;
          response_hours: number | null;
          status: string;
          subject: string;
          updated_at: string;
        };
        Insert: {
          attachment_path?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          due_at?: string | null;
          id?: string;
          last_reply_at?: string | null;
          number: number;
          resolved_at?: string | null;
          response_hours?: number | null;
          status?: string;
          subject: string;
          updated_at?: string;
        };
        Update: {
          attachment_path?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          due_at?: string | null;
          id?: string;
          last_reply_at?: string | null;
          number?: number;
          resolved_at?: string | null;
          response_hours?: number | null;
          status?: string;
          subject?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      support_replies: {
        Row: {
          author: string;
          author_id: string | null;
          body: string;
          company_id: string;
          created_at: string;
          id: string;
          ticket_id: string;
        };
        Insert: {
          author: string;
          author_id?: string | null;
          body: string;
          company_id: string;
          created_at?: string;
          id?: string;
          ticket_id: string;
        };
        Update: {
          author?: string;
          author_id?: string | null;
          body?: string;
          company_id?: string;
          created_at?: string;
          id?: string;
          ticket_id?: string;
        };
        Relationships: [];
      };
      training_requests: {
        Row: {
          admin_note: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          notes: string | null;
          preferred_date: string;
          preferred_time: string;
          scheduled_at: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          admin_note?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          preferred_date: string;
          preferred_time: string;
          scheduled_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          admin_note?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          notes?: string | null;
          preferred_date?: string;
          preferred_time?: string;
          scheduled_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_leads: {
        Row: {
          company_id: string;
          created_at: string;
          id: string;
          ip_hash: string | null;
          message: string;
          name: string;
          phone: string;
          read_at: string | null;
          site_id: string;
        };
        Insert: {
          company_id: string;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          message: string;
          name: string;
          phone: string;
          read_at?: string | null;
          site_id: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          id?: string;
          ip_hash?: string | null;
          message?: string;
          name?: string;
          phone?: string;
          read_at?: string | null;
          site_id?: string;
        };
        Relationships: [];
      };
      admin_access_logs: {
        Row: {
          action: string;
          admin_id: string | null;
          company_id: string | null;
          created_at: string;
          detail: NonNullable<Json>;
          id: number;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          admin_id?: string | null;
          company_id?: string | null;
          created_at?: string;
          detail?: NonNullable<Json>;
          id?: never;
        };
        Update: {
          action?: string;
          admin_id?: string | null;
          company_id?: string | null;
          created_at?: string;
          detail?: NonNullable<Json>;
          id?: never;
        };
        Relationships: [
          {
            foreignKeyName: 'admin_access_logs_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          company_id: string;
          created_at: string;
          detail: NonNullable<Json>;
          id: number;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          company_id: string;
          created_at?: string;
          detail?: NonNullable<Json>;
          id?: never;
          user_id?: string | null;
        };
        Update: {
          action?: string;
          company_id?: string;
          created_at?: string;
          detail?: NonNullable<Json>;
          id?: never;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      cash_entries: {
        Row: {
          amount_cents: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          method: string;
          note: string | null;
          sale_id: string | null;
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          method: string;
          note?: string | null;
          sale_id?: string | null;
          session_id: string;
        };
        Update: {
          amount_cents?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          method?: string;
          note?: string | null;
          sale_id?: string | null;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cash_entries_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cash_entries_sale_id_fkey';
            columns: ['sale_id'];
            isOneToOne: false;
            referencedRelation: 'sales';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'cash_entries_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'cash_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      cash_sessions: {
        Row: {
          closed_at: string | null;
          closed_by: string | null;
          company_id: string;
          counted_cents: number | null;
          created_at: string;
          expected_cents: number | null;
          id: string;
          opened_at: string;
          opened_by: string | null;
          opening_cents: number;
          updated_at: string;
          unit_id: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          closed_by?: string | null;
          company_id: string;
          counted_cents?: number | null;
          created_at?: string;
          expected_cents?: number | null;
          id?: string;
          opened_at?: string;
          opened_by?: string | null;
          opening_cents?: number;
          updated_at?: string;
          unit_id?: string;
        };
        Update: {
          closed_at?: string | null;
          closed_by?: string | null;
          company_id?: string;
          counted_cents?: number | null;
          created_at?: string;
          expected_cents?: number | null;
          id?: string;
          opened_at?: string;
          opened_by?: string | null;
          opening_cents?: number;
          updated_at?: string;
          unit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cash_sessions_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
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
          brand: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          customer_term: string;
          deletion_requested_at: string | null;
          deletion_scheduled_for: string | null;
          document: string | null;
          email: string | null;
          id: string;
          logo_url: string | null;
          name: string;
          pains: string[];
          phone: string | null;
          profile_done_at: string | null;
          sales_channels: string[];
          segment: string | null;
          segment_other: string | null;
          settings: NonNullable<Json>;
          team_size: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          brand?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          customer_term?: string;
          deletion_requested_at?: string | null;
          deletion_scheduled_for?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name: string;
          pains?: string[];
          phone?: string | null;
          profile_done_at?: string | null;
          sales_channels?: string[];
          segment?: string | null;
          segment_other?: string | null;
          settings?: NonNullable<Json>;
          team_size?: string | null;
          updated_at?: string;
        };
        Update: {
          brand?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          customer_term?: string;
          deletion_requested_at?: string | null;
          deletion_scheduled_for?: string | null;
          document?: string | null;
          email?: string | null;
          id?: string;
          logo_url?: string | null;
          name?: string;
          pains?: string[];
          phone?: string | null;
          profile_done_at?: string | null;
          sales_channels?: string[];
          segment?: string | null;
          segment_other?: string | null;
          settings?: NonNullable<Json>;
          team_size?: string | null;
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
          blocked_at: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          permissions: Json;
          profile: string;
          role: string;
          updated_at: string;
          user_id: string;
          unit_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          blocked_at?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          permissions?: Json;
          profile?: string;
          role: string;
          updated_at?: string;
          user_id: string;
          unit_id?: string | null;
        };
        Update: {
          active?: boolean;
          blocked_at?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          permissions?: Json;
          profile?: string;
          role?: string;
          updated_at?: string;
          user_id?: string;
          unit_id?: string | null;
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
      customer_notes: {
        Row: {
          body: string;
          company_id: string;
          created_at: string;
          created_by: string | null;
          customer_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          customer_id: string;
          id?: string;
        };
        Update: {
          body?: string;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'customer_notes_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'customer_notes_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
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
          reminders_paused: boolean;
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
          reminders_paused?: boolean;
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
          reminders_paused?: boolean;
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
      employees: {
        Row: {
          active: boolean;
          amount_cents: number;
          commission_pct: number;
          company_id: string;
          cpf: string | null;
          created_at: string;
          created_by: string | null;
          goal_cents: number;
          id: string;
          name: string;
          pay_day: number;
          pay_type: string;
          phone: string | null;
          pix_key: string | null;
          role: string | null;
          updated_at: string;
          user_id: string | null;
          unit_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount_cents?: number;
          commission_pct?: number;
          company_id: string;
          cpf?: string | null;
          created_at?: string;
          created_by?: string | null;
          goal_cents?: number;
          id?: string;
          name: string;
          pay_day?: number;
          pay_type?: string;
          phone?: string | null;
          pix_key?: string | null;
          role?: string | null;
          updated_at?: string;
          user_id?: string | null;
          unit_id?: string | null;
        };
        Update: {
          active?: boolean;
          amount_cents?: number;
          commission_pct?: number;
          company_id?: string;
          cpf?: string | null;
          created_at?: string;
          created_by?: string | null;
          goal_cents?: number;
          id?: string;
          name?: string;
          pay_day?: number;
          pay_type?: string;
          phone?: string | null;
          pix_key?: string | null;
          role?: string | null;
          updated_at?: string;
          user_id?: string | null;
          unit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'employees_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      invite_sends: {
        Row: {
          company_id: string;
          email: string;
          id: string;
          sent_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          email: string;
          id?: string;
          sent_at?: string;
        };
        Update: {
          company_id?: string;
          email?: string;
          id?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invite_sends_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          company_id: string;
          created_at: string;
          dedupe_key: string;
          dismissed_at: string | null;
          id: string;
          kind: string;
          read_at: string | null;
          ref_id: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          dedupe_key: string;
          dismissed_at?: string | null;
          id?: string;
          kind: string;
          read_at?: string | null;
          ref_id?: string | null;
          title: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          dedupe_key?: string;
          dismissed_at?: string | null;
          id?: string;
          kind?: string;
          read_at?: string | null;
          ref_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      payables: {
        Row: {
          amount_cents: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          due_on: string;
          id: string;
          note: string | null;
          paid_at: string | null;
          paid_by: string | null;
          supplier: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          due_on: string;
          id?: string;
          note?: string | null;
          paid_at?: string | null;
          paid_by?: string | null;
          supplier?: string | null;
        };
        Update: {
          amount_cents?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          due_on?: string;
          id?: string;
          note?: string | null;
          paid_at?: string | null;
          paid_by?: string | null;
          supplier?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payables_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      payroll_advances: {
        Row: {
          amount_cents: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          employee_id: string;
          id: string;
          kind: string;
          note: string | null;
          occurred_on: string;
          payment_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          employee_id: string;
          id?: string;
          kind: string;
          note?: string | null;
          occurred_on?: string;
          payment_id?: string | null;
        };
        Update: {
          amount_cents?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          employee_id?: string;
          id?: string;
          kind?: string;
          note?: string | null;
          occurred_on?: string;
          payment_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payroll_advances_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payroll_advances_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payroll_advances_payment_id_fkey';
            columns: ['payment_id'];
            isOneToOne: false;
            referencedRelation: 'payroll_payments';
            referencedColumns: ['id'];
          },
        ];
      };
      payroll_payments: {
        Row: {
          advances_cents: number;
          base_cents: number;
          commission_cents: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          days: number | null;
          discounts_cents: number;
          due_date: string;
          employee_id: string;
          id: string;
          paid_at: string | null;
          period: string;
          public_code: string;
          sales_cents: number;
          status: string;
          total_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          advances_cents?: number;
          base_cents?: number;
          commission_cents?: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          days?: number | null;
          discounts_cents?: number;
          due_date: string;
          employee_id: string;
          id?: string;
          paid_at?: string | null;
          period: string;
          public_code?: string;
          sales_cents?: number;
          status?: string;
          total_cents?: number;
          updated_at?: string;
        };
        Update: {
          advances_cents?: number;
          base_cents?: number;
          commission_cents?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          days?: number | null;
          discounts_cents?: number;
          due_date?: string;
          employee_id?: string;
          id?: string;
          paid_at?: string | null;
          period?: string;
          public_code?: string;
          sales_cents?: number;
          status?: string;
          total_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payroll_payments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payroll_payments_employee_id_fkey';
            columns: ['employee_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      plan_features: {
        Row: {
          feature: string;
          min_plan: string;
        };
        ComputedFields: never;
        Insert: {
          feature: string;
          min_plan: string;
        };
        Update: {
          feature?: string;
          min_plan?: string;
        };
        Relationships: [];
      };
      plan_limits: {
        Row: {
          customers: number | null;
          plan: string;
          products: number | null;
          sales_month: number | null;
          users: number | null;
          units: number | null;
        };
        ComputedFields: never;
        Insert: {
          customers?: number | null;
          plan: string;
          products?: number | null;
          sales_month?: number | null;
          users?: number | null;
          units?: number | null;
        };
        Update: {
          customers?: number | null;
          plan?: string;
          products?: number | null;
          sales_month?: number | null;
          users?: number | null;
          units?: number | null;
        };
        Relationships: [];
      };
      plan_module_levels: {
        Row: {
          level: string;
          module_key: string;
          plan: string;
        };
        ComputedFields: never;
        Insert: {
          level: string;
          module_key: string;
          plan: string;
        };
        Update: {
          level?: string;
          module_key?: string;
          plan?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          active: boolean;
          barcode: string | null;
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
          parent_id: string | null;
          photo_url: string | null;
          price_cents: number;
          sku: string | null;
          track_stock: boolean;
          unit: string;
          updated_at: string;
          variant: Json | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          barcode?: string | null;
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
          parent_id?: string | null;
          photo_url?: string | null;
          price_cents?: number;
          sku?: string | null;
          track_stock?: boolean;
          unit?: string;
          updated_at?: string;
          variant?: Json | null;
        };
        Update: {
          active?: boolean;
          barcode?: string | null;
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
          parent_id?: string | null;
          photo_url?: string | null;
          price_cents?: number;
          sku?: string | null;
          track_stock?: boolean;
          unit?: string;
          updated_at?: string;
          variant?: Json | null;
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
          {
            foreignKeyName: 'products_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
        ];
      };
      purchase_items: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          position: number;
          product_id: string | null;
          purchase_id: string;
          quantity: number;
          total_cents: number;
          unit_cost_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          id?: string;
          position: number;
          product_id?: string | null;
          purchase_id: string;
          quantity: number;
          total_cents: number;
          unit_cost_cents: number;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          position?: number;
          product_id?: string | null;
          purchase_id?: string;
          quantity?: number;
          total_cents?: number;
          unit_cost_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchase_items_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_items_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchase_items_purchase_id_fkey';
            columns: ['purchase_id'];
            isOneToOne: false;
            referencedRelation: 'purchases';
            referencedColumns: ['id'];
          },
        ];
      };
      purchases: {
        Row: {
          cancel_reason: string | null;
          canceled_at: string | null;
          canceled_by: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          due_date: string | null;
          id: string;
          installments: number | null;
          notes: string | null;
          number: number;
          paid_at: string | null;
          payment_method: string | null;
          purchased_at: string;
          received_at: string | null;
          status: string;
          supplier_id: string | null;
          total_cents: number;
          update_cost: boolean;
          updated_at: string;
          unit_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_reason?: string | null;
          canceled_at?: string | null;
          canceled_by?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          installments?: number | null;
          notes?: string | null;
          number: number;
          paid_at?: string | null;
          payment_method?: string | null;
          purchased_at?: string;
          received_at?: string | null;
          status?: string;
          supplier_id?: string | null;
          total_cents: number;
          update_cost?: boolean;
          updated_at?: string;
          unit_id?: string;
        };
        Update: {
          cancel_reason?: string | null;
          canceled_at?: string | null;
          canceled_by?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          due_date?: string | null;
          id?: string;
          installments?: number | null;
          notes?: string | null;
          number?: number;
          paid_at?: string | null;
          payment_method?: string | null;
          purchased_at?: string;
          received_at?: string | null;
          status?: string;
          supplier_id?: string | null;
          total_cents?: number;
          update_cost?: boolean;
          updated_at?: string;
          unit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'purchases_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'purchases_supplier_id_fkey';
            columns: ['supplier_id'];
            isOneToOne: false;
            referencedRelation: 'suppliers';
            referencedColumns: ['id'];
          },
        ];
      };
      quote_items: {
        Row: {
          company_id: string;
          description: string;
          discount_cents: number;
          id: string;
          position: number;
          product_id: string;
          quantity: number;
          quote_id: string;
          total_cents: number;
          unit_price_cents: number;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          description: string;
          discount_cents?: number;
          id?: string;
          position?: number;
          product_id: string;
          quantity: number;
          quote_id: string;
          total_cents: number;
          unit_price_cents: number;
        };
        Update: {
          company_id?: string;
          description?: string;
          discount_cents?: number;
          id?: string;
          position?: number;
          product_id?: string;
          quantity?: number;
          quote_id?: string;
          total_cents?: number;
          unit_price_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'quote_items_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'quote_items_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'quote_items_quote_id_fkey';
            columns: ['quote_id'];
            isOneToOne: false;
            referencedRelation: 'quotes';
            referencedColumns: ['id'];
          },
        ];
      };
      quotes: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          customer_name: string | null;
          decided_at: string | null;
          decided_ip: string | null;
          discount_cents: number;
          id: string;
          notes: string | null;
          number: number;
          public_code: string;
          sale_id: string | null;
          status: string;
          subtotal_cents: number;
          total_cents: number;
          updated_at: string;
          valid_until: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          customer_name?: string | null;
          decided_at?: string | null;
          decided_ip?: string | null;
          discount_cents?: number;
          id?: string;
          notes?: string | null;
          number: number;
          public_code?: string;
          sale_id?: string | null;
          status?: string;
          subtotal_cents?: number;
          total_cents?: number;
          updated_at?: string;
          valid_until: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          customer_name?: string | null;
          decided_at?: string | null;
          decided_ip?: string | null;
          discount_cents?: number;
          id?: string;
          notes?: string | null;
          number?: number;
          public_code?: string;
          sale_id?: string | null;
          status?: string;
          subtotal_cents?: number;
          total_cents?: number;
          updated_at?: string;
          valid_until?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'quotes_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'quotes_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'quotes_sale_id_fkey';
            columns: ['sale_id'];
            isOneToOne: false;
            referencedRelation: 'sales';
            referencedColumns: ['id'];
          },
        ];
      };
      receivable_payments: {
        Row: {
          amount_cents: number;
          charge_id: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          method: string;
          paid_at: string;
          sale_payment_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          charge_id?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          method: string;
          paid_at?: string;
          sale_payment_id: string;
        };
        Update: {
          amount_cents?: number;
          charge_id?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          method?: string;
          paid_at?: string;
          sale_payment_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'receivable_payments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'receivable_payments_sale_payment_id_fkey';
            columns: ['sale_payment_id'];
            isOneToOne: false;
            referencedRelation: 'sale_payments';
            referencedColumns: ['id'];
          },
        ];
      };
      recipe_items: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          product_id: string;
          quantity: number;
          supply_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          product_id: string;
          quantity: number;
          supply_id: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          product_id?: string;
          quantity?: number;
          supply_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recipe_items_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recipe_items_product_id_fkey';
            columns: ['product_id'];
            isOneToOne: false;
            referencedRelation: 'products';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recipe_items_supply_id_fkey';
            columns: ['supply_id'];
            isOneToOne: false;
            referencedRelation: 'products';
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
          receipt_token: string;
          seller_id: string | null;
          sold_at: string;
          status: string;
          subtotal_cents: number;
          surcharge_cents: number;
          total_cents: number;
          updated_at: string;
          unit_id: string;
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
          receipt_token?: string;
          seller_id?: string | null;
          sold_at?: string;
          status?: string;
          subtotal_cents: number;
          surcharge_cents?: number;
          total_cents: number;
          updated_at?: string;
          unit_id?: string;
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
          receipt_token?: string;
          seller_id?: string | null;
          sold_at?: string;
          status?: string;
          subtotal_cents?: number;
          surcharge_cents?: number;
          total_cents?: number;
          updated_at?: string;
          unit_id?: string;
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
          {
            foreignKeyName: 'sales_seller_id_fkey';
            columns: ['seller_id'];
            isOneToOne: false;
            referencedRelation: 'employees';
            referencedColumns: ['id'];
          },
        ];
      };
      staff_tasks: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          done: boolean;
          done_at: string | null;
          due_on: string;
          employee_id: string;
          id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          done?: boolean;
          done_at?: string | null;
          due_on?: string;
          employee_id: string;
          id?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          done?: boolean;
          done_at?: string | null;
          due_on?: string;
          employee_id?: string;
          id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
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
          unit_id: string;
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
          unit_id?: string;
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
          unit_id?: string;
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
      subscriptions: {
        Row: {
          billing_cycle: string;
          company_id: string;
          created_at: string;
          notes: string | null;
          paid_until: string | null;
          plan: string;
          price_cents: number | null;
          requested_at: string | null;
          requested_cycle: string | null;
          requested_plan: string | null;
          status: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          billing_cycle?: string;
          company_id: string;
          created_at?: string;
          notes?: string | null;
          paid_until?: string | null;
          plan?: string;
          price_cents?: number | null;
          requested_at?: string | null;
          requested_cycle?: string | null;
          requested_plan?: string | null;
          status?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing_cycle?: string;
          company_id?: string;
          created_at?: string;
          notes?: string | null;
          paid_until?: string | null;
          plan?: string;
          price_cents?: number | null;
          requested_at?: string | null;
          requested_cycle?: string | null;
          requested_plan?: string | null;
          status?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'subscriptions_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: true;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      suppliers: {
        Row: {
          active: boolean;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          link: string | null;
          links: NonNullable<Json>;
          name: string;
          notes: string | null;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          link?: string | null;
          links?: NonNullable<Json>;
          name: string;
          notes?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          link?: string | null;
          links?: NonNullable<Json>;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'suppliers_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      units: {
        Row: {
          active: boolean;
          address: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_main: boolean;
          manager_name: string | null;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          address?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_main?: boolean;
          manager_name?: string | null;
          name: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          address?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_main?: boolean;
          manager_name?: string | null;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      unit_stock_levels: {
        Row: {
          company_id: string;
          product_id: string;
          quantity: number;
          unit_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          product_id: string;
          quantity?: number;
          unit_id: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          product_id?: string;
          quantity?: number;
          unit_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          active: boolean;
          amount_cents: number;
          category: string;
          company_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          ends_on: string | null;
          id: string;
          kind: string;
          paid: boolean;
          recurrence: string;
          starts_on: string;
          unit_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount_cents: number;
          category: string;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          ends_on?: string | null;
          id?: string;
          kind?: string;
          paid?: boolean;
          recurrence?: string;
          starts_on: string;
          unit_id?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          amount_cents?: number;
          category?: string;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          ends_on?: string | null;
          id?: string;
          kind?: string;
          paid?: boolean;
          recurrence?: string;
          starts_on?: string;
          unit_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      statement_imports: {
        Row: {
          company_id: string;
          created_at: string;
          created_by: string | null;
          file_name: string;
          id: string;
          lines_new: number;
          lines_total: number;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          file_name: string;
          id?: string;
          lines_new?: number;
          lines_total?: number;
          source: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          file_name?: string;
          id?: string;
          lines_new?: number;
          lines_total?: number;
          source?: string;
        };
        Relationships: [];
      };
      statement_lines: {
        Row: {
          amount_cents: number;
          bank_id: string | null;
          company_id: string;
          created_at: string;
          description: string;
          id: string;
          import_id: string;
          line_hash: string;
          match_id: string | null;
          match_kind: string | null;
          matched_at: string | null;
          matched_by: string | null;
          note: string | null;
          posted_on: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          bank_id?: string | null;
          company_id: string;
          created_at?: string;
          description: string;
          id?: string;
          import_id: string;
          line_hash: string;
          match_id?: string | null;
          match_kind?: string | null;
          matched_at?: string | null;
          matched_by?: string | null;
          note?: string | null;
          posted_on: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          bank_id?: string | null;
          company_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          import_id?: string;
          line_hash?: string;
          match_id?: string | null;
          match_kind?: string | null;
          matched_at?: string | null;
          matched_by?: string | null;
          note?: string | null;
          posted_on?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      charges: {
        Row: {
          amount_cents: number;
          boleto_line: string | null;
          canceled_at: string | null;
          company_id: string;
          created_at: string;
          created_by: string | null;
          customer_id: string;
          description: string;
          due_on: string;
          environment: string;
          id: string;
          link: string | null;
          method: string;
          number: number;
          paid_at: string | null;
          paid_cents: number | null;
          pix_code: string | null;
          provider: string;
          provider_ref: string;
          sale_payment_id: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          boleto_line?: string | null;
          canceled_at?: string | null;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          customer_id: string;
          description: string;
          due_on: string;
          environment: string;
          id?: string;
          link?: string | null;
          method: string;
          number: number;
          paid_at?: string | null;
          paid_cents?: number | null;
          pix_code?: string | null;
          provider?: string;
          provider_ref: string;
          sale_payment_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          boleto_line?: string | null;
          canceled_at?: string | null;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string;
          description?: string;
          due_on?: string;
          environment?: string;
          id?: string;
          link?: string | null;
          method?: string;
          number?: number;
          paid_at?: string | null;
          paid_cents?: number | null;
          pix_code?: string | null;
          provider?: string;
          provider_ref?: string;
          sale_payment_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      gateway_accounts: {
        Row: {
          company_id: string;
          connected_at: string;
          connected_by: string | null;
          environment: string;
          fees: Json;
          key_hint: string;
          provider: string;
          secret_id: string;
          updated_at: string;
          webhook_ref: string | null;
          webhook_token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          connected_at?: string;
          connected_by?: string | null;
          environment: string;
          fees?: Json;
          key_hint: string;
          provider?: string;
          secret_id: string;
          updated_at?: string;
          webhook_ref?: string | null;
          webhook_token_hash: string;
        };
        Update: {
          company_id?: string;
          connected_at?: string;
          connected_by?: string | null;
          environment?: string;
          fees?: Json;
          key_hint?: string;
          provider?: string;
          secret_id?: string;
          updated_at?: string;
          webhook_ref?: string | null;
          webhook_token_hash?: string;
        };
        Relationships: [];
      };
      reminder_queue: {
        Row: {
          charge_id: string | null;
          company_id: string;
          created_at: string;
          customer_id: string;
          due_on: string;
          id: string;
          kind: string;
          notified_at: string | null;
          sale_payment_id: string | null;
          scheduled_at: string;
          sent_at: string | null;
          sent_by: string | null;
          source_key: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          charge_id?: string | null;
          company_id: string;
          created_at?: string;
          customer_id: string;
          due_on: string;
          id?: string;
          kind: string;
          notified_at?: string | null;
          sale_payment_id?: string | null;
          scheduled_at: string;
          sent_at?: string | null;
          sent_by?: string | null;
          source_key: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          charge_id?: string | null;
          company_id?: string;
          created_at?: string;
          customer_id?: string;
          due_on?: string;
          id?: string;
          kind?: string;
          notified_at?: string | null;
          sale_payment_id?: string | null;
          scheduled_at?: string;
          sent_at?: string | null;
          sent_by?: string | null;
          source_key?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invite: { Args: { p_invite: string }; Returns: string };
      add_payable: {
        Args: {
          p_amount_cents: number;
          p_company: string;
          p_description: string;
          p_due_on: string;
          p_note?: string;
          p_supplier: string;
        };
        Returns: string;
      };
      add_payroll_advance: {
        Args: {
          p_amount_cents: number;
          p_employee: string;
          p_kind: string;
          p_note?: string;
          p_on?: string;
        };
        Returns: string;
      };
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
      admin_access_log: {
        Args: { p_company?: string; p_limit?: number };
        Returns: {
          action: string;
          admin_email: string;
          company_id: string;
          company_name: string;
          created_at: string;
          detail: Json;
          id: number;
        }[];
      };
      admin_company_detail: { Args: { p_company: string }; Returns: Json };
      admin_list_companies: {
        Args: { p_search?: string };
        Returns: {
          created_at: string;
          customers: number;
          document: string;
          id: string;
          last_sale_at: string;
          members: number;
          modules: string[];
          name: string;
          onboarded: boolean;
          owner_email: string;
          products: number;
          sales: number;
          segment: string;
        }[];
      };
      admin_pending_deletions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          company_id: string;
          requested_at: string;
          scheduled_for: string;
        }[];
      };
      admin_set_module: {
        Args: { p_company: string; p_enabled: boolean; p_key: string };
        Returns: undefined;
      };
      admin_set_subscription: {
        Args: {
          p_company: string;
          p_cycle?: string;
          p_notes?: string;
          p_paid_until?: string;
          p_plan?: string;
          p_price_cents?: number;
          p_status: string;
          p_trial_ends_at?: string;
        };
        Returns: undefined;
      };
      admin_subscription: { Args: { p_company: string }; Returns: Json };
      apply_company_module: {
        Args: { p_company: string; p_enabled: boolean; p_key: string };
        Returns: undefined;
      };
      apply_legacy_permission: { Args: { p_company: string; p_on: boolean; p_perm: string }; Returns: undefined };
      apply_purchase_receipt: {
        Args: { p_purchase: string; p_update_cost: boolean };
        Returns: undefined;
      };
      audit_entries: {
        Args: { p_before?: number; p_company: string; p_limit?: number };
        Returns: {
          action: string;
          created_at: string;
          detail: Json;
          id: number;
          user_id: string;
          user_name: string;
        }[];
      };
      audit_write: {
        Args: { p_action: string; p_company: string; p_detail: Json };
        Returns: undefined;
      };
      best_customers: {
        Args: { p_company: string; p_from: string; p_limit?: number; p_to: string };
        Returns: {
          customer_id: string;
          last_sale_at: string;
          name: string;
          sales_count: number;
          total_cents: number;
        }[];
      };
      birthday_in_year: { Args: { p_birthday: string; p_year: number }; Returns: string };
      can: { Args: { p_company: string; p_perm: string }; Returns: boolean };
      can_purchase: { Args: { p_company: string }; Returns: boolean };
      can_screen_any: { Args: { p_action?: string; p_company: string; p_screens: string[] }; Returns: boolean };
      can_screen: { Args: { p_action?: string; p_company: string; p_screen: string }; Returns: boolean };
      can_write: { Args: { p_company: string }; Returns: boolean };
      cancel_company_deletion: { Args: { p_company: string }; Returns: undefined };
      cancel_payroll_payment: { Args: { p_payment: string }; Returns: undefined };
      cancel_purchase: { Args: { p_purchase: string; p_reason: string }; Returns: undefined };
      cancel_sale: { Args: { p_reason: string; p_sale: string }; Returns: undefined };
      cash_expected: { Args: { p_session: string }; Returns: number };
      cash_guard: { Args: { p_company: string }; Returns: undefined };
      cash_move: {
        Args: { p_amount_cents: number; p_company: string; p_kind: string; p_note: string };
        Returns: undefined;
      };
      close_cash_session: { Args: { p_company: string; p_counted_cents?: number }; Returns: Json };
      company_team: {
        Args: { p_company: string };
        Returns: {
          active: boolean;
          blocked_at: string;
          email: string;
          name: string;
          permissions: Json;
          profile: string;
          role: string;
          user_id: string;
        }[];
      };
      convert_quote_to_sale: { Args: { p_payments: Json; p_quote: string }; Returns: Json };
      create_company: {
        Args: { p_document?: string; p_modules?: string[]; p_name: string; p_segment?: string };
        Returns: string;
      };
      create_purchase: { Args: { p_company: string; p_purchase: Json }; Returns: string };
      create_sale: { Args: { p_company: string; p_sale: Json }; Returns: Json };
      current_plan: { Args: { p_company: string }; Returns: string };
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
      customer_top_products: {
        Args: { p_customer: string };
        Returns: {
          last_at: string;
          name: string;
          product_id: string;
          quantity: number;
          total_cents: number;
        }[];
      };
      dashboard_metrics: {
        Args: { p_company: string; p_month: number; p_year: number };
        Returns: Json;
      };
      decide_quote: {
        Args: { p_approve: boolean; p_code: string; p_ip?: string; p_server_key?: string };
        Returns: Json;
      };
      decline_quote_internal: { Args: { p_quote: string }; Returns: undefined };
      delete_my_account: { Args: { p_confirm: string }; Returns: undefined };
      delete_payable: { Args: { p_id: string }; Returns: undefined };
      deletion_scheduled: { Args: { p_company: string }; Returns: boolean };
      dismiss_notifications: { Args: { p_company: string; p_ids?: string[] }; Returns: undefined };
      employee_list: {
        Args: { p_company: string };
        Returns: {
          active: boolean;
          cpf_masked: string;
          id: string;
          name: string;
          pay_type: string;
          phone: string;
          pix_masked: string;
          role: string;
        }[];
      };
      export_company_data: { Args: { p_company: string; p_what: string }; Returns: Json };
      find_duplicate_customers: {
        Args: { p_company: string; p_document: string; p_exclude?: string; p_phone: string };
        Returns: {
          customer_id: string;
          document: string;
          name: string;
          phone: string;
          reason: string;
        }[];
      };
      finish_onboarding: { Args: { p_company: string }; Returns: string };
      has_role: { Args: { p_company: string; p_role: string }; Returns: boolean };
      import_rows: { Args: { p_company: string; p_kind: string; p_rows: Json }; Returns: Json };
      is_evo_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_member: { Args: { p_company: string }; Returns: boolean };
      log_admin_access: {
        Args: { p_action: string; p_company: string; p_detail?: Json };
        Returns: undefined;
      };
      mark_notifications_read: {
        Args: { p_company: string; p_ids?: string[] };
        Returns: undefined;
      };
      mark_payable_paid: { Args: { p_id: string; p_paid?: boolean }; Returns: undefined };
      mark_payroll_paid: { Args: { p_payment: string }; Returns: undefined };
      module_dependencies: { Args: { p_key: string }; Returns: string[] };
      module_enabled: { Args: { p_company: string; p_key: string }; Returns: boolean };
      module_level: { Args: { p_company: string; p_module: string }; Returns: string };
      module_writable: { Args: { p_company: string; p_key: string }; Returns: boolean };
      linkable_members: { Args: { p_company: string }; Returns: { label: string; user_id: string }[] };
      current_unit: { Args: { p_company: string }; Returns: string };
      main_unit: { Args: { p_company: string }; Returns: string };
      cash_flow: { Args: { p_company: string; p_from: string; p_to: string }; Returns: Json };
      finance_dre: { Args: { p_company: string; p_from: string; p_to: string; p_unit?: string }; Returns: Json };
      set_opening_balance: { Args: { p_cents: number; p_company: string }; Returns: undefined };
      charge_cancel_check: { Args: { p_charge: string }; Returns: Json };
      charge_prepare: {
        Args: { p_amount_cents: number; p_company: string; p_customer: string; p_due_on: string; p_method: string; p_sale_payment: string; p_user?: string };
        Returns: Json;
      };
      gateway_connect_check: { Args: { p_company: string }; Returns: Json };
      reminders_today: {
        Args: { p_company: string };
        Returns: {
          amount_cents: number;
          charge_number: number | null;
          customer_id: string;
          customer_name: string;
          customer_phone: string | null;
          due_on: string;
          id: string;
          kind: string;
          link: string | null;
          sale_number: number | null;
          scheduled_at: string;
          sent_at: string | null;
          status: string;
        }[];
      };
      set_customer_reminders_paused: { Args: { p_customer: string; p_paused: boolean }; Returns: undefined };
      set_reminder_settings: { Args: { p: Json; p_company: string }; Returns: undefined };
      set_company_brand: { Args: { p_brand: Json; p_company: string }; Returns: Json };
      save_site: { Args: { p_company: string; p_content: Json; p_model: string; p_slug: string }; Returns: Json };
      set_site_published: { Args: { p_company: string; p_published: boolean }; Returns: undefined };
      history_entries: {
        Args: { p_before?: number; p_company: string; p_entity?: string; p_limit?: number };
        Returns: {
          changes: Json;
          created_at: string;
          entity: string;
          id: number;
          record_id: string;
          reverted_at: string | null;
          reverted_fields: string[];
          table_name: string;
          title: string;
          user_name: string;
        }[];
      };
      revert_change: { Args: { p_field?: string; p_id: number }; Returns: undefined };
      open_support_ticket: { Args: { p_attachment?: string; p_company: string; p_description: string; p_subject: string }; Returns: Json };
      reply_support_ticket: { Args: { p_body: string; p_ticket: string }; Returns: undefined };
      resolve_support_ticket: { Args: { p_ticket: string }; Returns: undefined };
      request_training: { Args: { p_company: string; p_date: string; p_notes?: string; p_time: string }; Returns: string };
      implantation_status: { Args: { p_company: string }; Returns: Json };
      admin_support_queue: {
        Args: { p_status?: string };
        Returns: {
          company_id: string;
          company_name: string;
          created_at: string;
          due_at: string | null;
          id: string;
          last_reply_at: string | null;
          number: number;
          plan: string;
          replies: number;
          status: string;
          subject: string;
        }[];
      };
      admin_support_ticket: { Args: { p_ticket: string }; Returns: Json };
      admin_reply_ticket: { Args: { p_body: string; p_resolve?: boolean; p_ticket: string }; Returns: undefined };
      admin_resolve_ticket: { Args: { p_ticket: string }; Returns: undefined };
      admin_training_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          admin_note: string | null;
          company_id: string;
          company_name: string;
          created_at: string;
          id: string;
          notes: string | null;
          owner_email: string | null;
          preferred_date: string;
          preferred_time: string;
          scheduled_at: string | null;
          status: string;
        }[];
      };
      admin_set_training: { Args: { p_id: string; p_note?: string; p_scheduled_at?: string; p_status: string }; Returns: undefined };
      set_history_retention: { Args: { p_company: string; p_days: number }; Returns: undefined };
      backup_company_data: { Args: { p_company: string }; Returns: Json };
      mark_site_leads_read: { Args: { p_company: string }; Returns: undefined };
      reset_company_brand: { Args: { p_company: string }; Returns: undefined };
      set_reminder_status: { Args: { p_reminder: string; p_status: string }; Returns: undefined };
      set_gateway_fees: { Args: { p_company: string; p_fees: Json }; Returns: undefined };
      create_entry_from_line: { Args: { p_category?: string; p_line: string }; Returns: undefined };
      import_statement: { Args: { p_company: string; p_file_name: string; p_lines: Json; p_source: string }; Returns: Json };
      match_statement_line: { Args: { p_kind: string; p_line: string; p_match: string }; Returns: undefined };
      reconcile_candidates: {
        Args: { p_company: string; p_from: string; p_to: string };
        Returns: { amount_cents: number; id: string; kind: string; label: string; on_date: string }[];
      };
      set_statement_line_status: { Args: { p_line: string; p_note?: string; p_status: string }; Returns: undefined };
      my_access: { Args: { p_company: string }; Returns: Json };
      set_my_unit: { Args: { p_company: string; p_unit: string | null }; Returns: undefined };
      transfer_stock: { Args: { p_from: string; p_note?: string; p_product: string; p_quantity: number; p_to: string }; Returns: string };
      customer_costs: { Args: { p_company: string }; Returns: { cost_cents: number; customer_id: string }[] };
      units_detail: {
        Args: { p_company: string; p_month?: string };
        Returns: { received_today_cents: number; staff_count: number | null; top_items: string[]; unit_id: string }[];
      };
      units_overview: {
        Args: { p_company: string; p_month?: string };
        Returns: { is_main: boolean; name: string; open_cash: boolean; profit_cents: number | null; sales_count: number; total_cents: number; unit_id: string }[];
      };
      my_employee_id: { Args: { p_company: string }; Returns: string };
      my_panel: { Args: { p_company: string; p_employee?: string }; Returns: Json };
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
      my_subscription: { Args: { p_company: string }; Returns: Json };
      next_birthday: { Args: { p_birthday: string; p_hoje: string }; Returns: string };
      next_number: { Args: { p_company: string; p_key: string }; Returns: number };
      open_cash_session: { Args: { p_company: string; p_opening_cents?: number }; Returns: string };
      payables_guard: { Args: { p_company: string }; Returns: undefined };
      payroll_guard: { Args: { p_company: string }; Returns: undefined };
      plan_allows: { Args: { p_company: string; p_feature: string }; Returns: boolean };
      plan_limit: { Args: { p_company: string; p_kind: string }; Returns: number };
      plan_rank: { Args: { p_plan: string }; Returns: number };
      prepare_payroll_payment: {
        Args: { p_days?: number; p_employee: string; p_period: string };
        Returns: string;
      };
      product_by_barcode: { Args: { p_barcode: string; p_company: string }; Returns: string };
      product_costs: {
        Args: { p_company: string };
        Returns: {
          cost_cents: number;
          product_id: string;
        }[];
      };
      product_has_history: { Args: { p_product: string }; Returns: boolean };
      product_supplier_prices: {
        Args: { p_product: string };
        Returns: {
          last_at: string;
          last_cost_cents: number;
          lowest_cost_cents: number;
          purchases: number;
          supplier_id: string | null;
          supplier_name: string;
        }[];
      };
      public_payroll_receipt: { Args: { p_code: string }; Returns: Json };
      public_quote: { Args: { p_code: string }; Returns: Json };
      public_receipt: { Args: { p_token: string }; Returns: Json };
      purchases_breakdown: {
        Args: {
          p_company: string;
          p_from: string;
          p_group?: string;
          p_method?: string;
          p_paid?: boolean;
          p_rows?: number;
          p_supplier?: string;
          p_to: string;
        };
        Returns: Json;
      };
      purchases_summary: {
        Args: { p_company: string; p_from: string; p_group?: string; p_to: string };
        Returns: Json;
      };
      purge_scheduled_companies: { Args: Record<PropertyKey, never>; Returns: number };
      quote_effective_status: {
        Args: { p_status: string; p_valid_until: string };
        Returns: string;
      };
      receivables: {
        Args: { p_company: string };
        Returns: {
          amount_cents: number;
          customer_id: string;
          customer_name: string;
          customer_phone: string;
          due_date: string;
          received_cents: number;
          sale_id: string;
          sale_number: number;
          sale_payment_id: string;
          sold_at: string;
        }[];
      };
      receive_payment: {
        Args: {
          p_amount_cents: number;
          p_method: string;
          p_paid_at?: string;
          p_sale_payment: string;
        };
        Returns: number;
      };
      receive_purchase: {
        Args: { p_purchase: string; p_update_cost?: boolean };
        Returns: undefined;
      };
      recipe_cost: { Args: { p_product: string }; Returns: number };
      refresh_notifications: { Args: { p_company: string }; Returns: undefined };
      refresh_notifications_base: { Args: { p_company: string }; Returns: undefined };
      register_invite_send: { Args: { p_company: string; p_email: string }; Returns: undefined };
      request_company_deletion: { Args: { p_company: string; p_confirm: string }; Returns: string };
      request_plan: {
        Args: { p_company: string; p_cycle: string; p_plan: string };
        Returns: undefined;
      };
      require_evo_admin: { Args: Record<PropertyKey, never>; Returns: undefined };
      require_module_writable: { Args: { p_company: string; p_key: string }; Returns: boolean };
      restock_list: {
        Args: { p_company: string };
        Returns: {
          kind: string;
          last_supplier_id: string;
          last_supplier_name: string;
          min_stock: number;
          name: string;
          product_id: string;
          quantity: number;
          suggested: number;
          unit: string;
        }[];
      };
      restore_notifications: { Args: { p_company: string; p_ids: string[] }; Returns: undefined };
      sale_costs: {
        Args: { p_company: string; p_sales: string[] };
        Returns: {
          cost_cents: number;
          sale_id: string;
        }[];
      };
      sales_breakdown: {
        Args: {
          p_company: string;
          p_customer?: string;
          p_from: string;
          p_group?: string;
          p_product?: string;
          p_rows?: number;
          p_to: string;
        };
        Returns: Json;
      };
      sales_in_period: {
        Args: { p_company: string; p_from: string; p_to: string };
        Returns: {
          dia: string;
          id: string;
          status: string;
          total_cents: number;
        }[];
      };
      sales_summary: {
        Args: { p_company: string; p_from: string; p_group?: string; p_to: string };
        Returns: Json;
      };
      save_quote: { Args: { p_company: string; p_quote: Json }; Returns: Json };
      seller_sales: {
        Args: { p_company: string; p_period: string };
        Returns: { employee_id: string; total_cents: number }[];
      };
      set_company_module: {
        Args: { p_company: string; p_enabled: boolean; p_key: string };
        Returns: undefined;
      };
      set_company_settings: { Args: { p_company: string; p_settings: Json }; Returns: Json };
      set_initial_stock: { Args: { p_product: string; p_quantity: number }; Returns: number };
      set_member_access: { Args: { p_company: string; p_permissions: Json; p_profile: string; p_user: string }; Returns: undefined };
      set_member_blocked: { Args: { p_blocked: boolean; p_company: string; p_user: string }; Returns: undefined };
      set_purchase_paid: { Args: { p_paid: boolean; p_purchase: string }; Returns: undefined };
      set_recipe: { Args: { p_items: Json; p_product: string }; Returns: undefined };
      set_sale_seller: { Args: { p_employee: string; p_sale: string }; Returns: undefined };
      stock_count: { Args: { p_company: string; p_items: Json }; Returns: Json };
      stock_policy: { Args: { p_company: string }; Returns: string };
      storage_company: { Args: { p_name: string }; Returns: string };
      subscription_state: { Args: { p_company: string }; Returns: string };
      validate_member_permissions: { Args: { p_perms: Json }; Returns: undefined };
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
