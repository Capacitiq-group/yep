/**
 * Supabase database types for Yep.
 *
 * NOTE: these types mirror supabase/migrations/*.sql by hand so the
 * application gets end-to-end typing before a Supabase project exists.
 * They are a faithful mirror of migrations 0001/0002/0003 (tables,
 * columns, enums and relationships) — but GENERATED types are the source of
 * truth. As soon as the Supabase project is provisioned, regenerate
 * this file (see docs/SUPABASE-SETUP.md):
 *
 *   npx supabase gen types typescript \
 *     --project-id "$SUPABASE_PROJECT_ID" \
 *     --schema public > src/lib/supabase/database.types.ts
 *
 * The hand-written shape below matches what the generator emits, so
 * regeneration should be a no-op until the schema evolves.
 */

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
      user_profiles: {
        Row: {
          id: string;
          display_name: string | null;
          username: string | null;
          avatar_url: string | null;
          timezone: string;
          country: string | null;
          preferred_language: string;
          account_status: Database["public"]["Enums"]["user_account_status"];
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          username?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          country?: string | null;
          preferred_language?: string;
          account_status?: Database["public"]["Enums"]["user_account_status"];
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          username?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          country?: string | null;
          preferred_language?: string;
          account_status?: Database["public"]["Enums"]["user_account_status"];
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          user_id: string;
          theme: Database["public"]["Enums"]["user_theme"];
          scheduling_style: string | null;
          reminder_settings: Json;
          weekly_review_day: number | null;
          reduced_motion: boolean;
          accessibility_preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          theme?: Database["public"]["Enums"]["user_theme"];
          scheduling_style?: string | null;
          reminder_settings?: Json;
          weekly_review_day?: number | null;
          reduced_motion?: boolean;
          accessibility_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          theme?: Database["public"]["Enums"]["user_theme"];
          scheduling_style?: string | null;
          reminder_settings?: Json;
          weekly_review_day?: number | null;
          reduced_motion?: boolean;
          accessibility_preferences?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          plan_id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          billing_interval: Database["public"]["Enums"]["billing_interval"] | null;
          provider: string | null;
          provider_reference: string | null;
          starts_at: string;
          renews_at: string | null;
          cancelled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          plan_id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          billing_interval?: Database["public"]["Enums"]["billing_interval"] | null;
          provider?: string | null;
          provider_reference?: string | null;
          starts_at?: string;
          renews_at?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          plan_id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          billing_interval?: Database["public"]["Enums"]["billing_interval"] | null;
          provider?: string | null;
          provider_reference?: string | null;
          starts_at?: string;
          renews_at?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          user_id: string;
          role: Database["public"]["Enums"]["user_role"];
          granted_by: string | null;
          granted_at: string;
        };
        Insert: {
          user_id: string;
          role: Database["public"]["Enums"]["user_role"];
          granted_by?: string | null;
          granted_at?: string;
        };
        Update: {
          user_id?: string;
          role?: Database["public"]["Enums"]["user_role"];
          granted_by?: string | null;
          granted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_roles_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      user_onboarding: {
        Row: {
          user_id: string;
          current_step: number;
          occupation_status: string | null;
          life_categories: string[];
          joining_reasons: string[];
          joining_notes: string | null;
          planning_frequency: string | null;
          planning_style: string | null;
          reminder_preference: string | null;
          starting_path: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          current_step?: number;
          occupation_status?: string | null;
          life_categories?: string[];
          joining_reasons?: string[];
          joining_notes?: string | null;
          planning_frequency?: string | null;
          planning_style?: string | null;
          reminder_preference?: string | null;
          starting_path?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          current_step?: number;
          occupation_status?: string | null;
          life_categories?: string[];
          joining_reasons?: string[];
          joining_notes?: string | null;
          planning_frequency?: string | null;
          planning_style?: string | null;
          reminder_preference?: string | null;
          starting_path?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_onboarding_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      template_favourites: {
        Row: {
          user_id: string;
          template_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          template_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          template_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "template_favourites_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_template_selections: {
        Row: {
          id: string;
          user_id: string;
          template_id: string;
          template_name_snapshot: string;
          plan_name: string;
          desired_outcome: string | null;
          planning_frequency: string | null;
          target_date: string | null;
          milestones: string[];
          activities: string[];
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          template_id: string;
          template_name_snapshot: string;
          plan_name: string;
          desired_outcome?: string | null;
          planning_frequency?: string | null;
          target_date?: string | null;
          milestones?: string[];
          activities?: string[];
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          template_id?: string;
          template_name_snapshot?: string;
          plan_name?: string;
          desired_outcome?: string | null;
          planning_frequency?: string | null;
          target_date?: string | null;
          milestones?: string[];
          activities?: string[];
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_template_selections_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_activity_log: {
        Row: {
          id: string;
          user_id: string;
          event_type: string;
          event_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          event_type: string;
          event_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          event_type?: string;
          event_metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_activity_log_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      complete_user_onboarding: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      log_user_activity: {
        Args: { p_event_type: string; p_metadata?: Json };
        Returns: undefined;
      };
      set_updated_at: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      handle_new_user: {
        Args: Record<string, never>;
        Returns: undefined;
      };
    };
    Enums: {
      user_account_status: "active" | "suspended" | "deletion_requested" | "closed";
      user_role: "user" | "admin" | "support_agent";
      user_theme: "system" | "light" | "dark";
      subscription_status: "trialing" | "active" | "past_due" | "paused" | "cancelled" | "expired";
      billing_interval: "monthly" | "yearly";
    };
    CompositeTypes: Record<string, never>;
  };
};

/*
 * Convenience accessors for the default (public) schema. When the
 * types are regenerated by `supabase gen types`, the generator emits
 * its own helper block — these simple versions keep the same call
 * shape (`Tables<'user_profiles'>`) for application code.
 */
export type Tables<TTableName extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][TTableName]["Row"];

export type TablesInsert<TTableName extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][TTableName]["Insert"];

export type TablesUpdate<TTableName extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][TTableName]["Update"];

export type Enums<TEnumName extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][TEnumName];
