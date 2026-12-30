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
      seasons: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          outcome: string | null;
          category: Database["public"]["Enums"]["season_category"];
          custom_category: string | null;
          start_date: string;
          target_date: string | null;
          review_date: string | null;
          status: Database["public"]["Enums"]["season_status"];
          template_id: string | null;
          template_selection_id: string | null;
          completed_at: string | null;
          submission_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          outcome?: string | null;
          category?: Database["public"]["Enums"]["season_category"];
          custom_category?: string | null;
          start_date?: string;
          target_date?: string | null;
          review_date?: string | null;
          status?: Database["public"]["Enums"]["season_status"];
          template_id?: string | null;
          template_selection_id?: string | null;
          completed_at?: string | null;
          submission_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          outcome?: string | null;
          category?: Database["public"]["Enums"]["season_category"];
          custom_category?: string | null;
          start_date?: string;
          target_date?: string | null;
          review_date?: string | null;
          status?: Database["public"]["Enums"]["season_status"];
          template_id?: string | null;
          template_selection_id?: string | null;
          completed_at?: string | null;
          submission_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seasons_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seasons_template_selection_id_fkey";
            columns: ["template_selection_id"];
            isOneToOne: false;
            referencedRelation: "user_template_selections";
            referencedColumns: ["id"];
          },
        ];
      };
      season_milestones: {
        Row: {
          id: string;
          season_id: string;
          user_id: string;
          title: string;
          description: string | null;
          target_date: string | null;
          position: number;
          status: Database["public"]["Enums"]["milestone_status"];
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          season_id: string;
          user_id: string;
          title: string;
          description?: string | null;
          target_date?: string | null;
          position?: number;
          status?: Database["public"]["Enums"]["milestone_status"];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          season_id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          target_date?: string | null;
          position?: number;
          status?: Database["public"]["Enums"]["milestone_status"];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "season_milestones_season_id_fkey";
            columns: ["season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "season_milestones_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      season_activities: {
        Row: {
          id: string;
          season_id: string;
          milestone_id: string | null;
          parent_activity_id: string | null;
          user_id: string;
          title: string;
          description: string | null;
          due_date: string | null;
          estimated_minutes: number | null;
          priority: Database["public"]["Enums"]["activity_priority"];
          status: Database["public"]["Enums"]["activity_status"];
          position: number;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          season_id: string;
          milestone_id?: string | null;
          parent_activity_id?: string | null;
          user_id: string;
          title: string;
          description?: string | null;
          due_date?: string | null;
          estimated_minutes?: number | null;
          priority?: Database["public"]["Enums"]["activity_priority"];
          status?: Database["public"]["Enums"]["activity_status"];
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          season_id?: string;
          milestone_id?: string | null;
          parent_activity_id?: string | null;
          user_id?: string;
          title?: string;
          description?: string | null;
          due_date?: string | null;
          estimated_minutes?: number | null;
          priority?: Database["public"]["Enums"]["activity_priority"];
          status?: Database["public"]["Enums"]["activity_status"];
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "season_activities_season_id_fkey";
            columns: ["season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "season_activities_milestone_id_fkey";
            columns: ["milestone_id"];
            isOneToOne: false;
            referencedRelation: "season_milestones";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "season_activities_parent_activity_id_fkey";
            columns: ["parent_activity_id"];
            isOneToOne: false;
            referencedRelation: "season_activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "season_activities_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_outcomes: {
        Row: {
          id: string;
          activity_id: string;
          user_id: string;
          outcome: Database["public"]["Enums"]["activity_outcome"];
          note: string | null;
          achieved: string | null;
          remaining: string | null;
          scene_date: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          activity_id: string;
          user_id: string;
          outcome: Database["public"]["Enums"]["activity_outcome"];
          note?: string | null;
          achieved?: string | null;
          remaining?: string | null;
          scene_date?: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          activity_id?: string;
          user_id?: string;
          outcome?: Database["public"]["Enums"]["activity_outcome"];
          note?: string | null;
          achieved?: string | null;
          remaining?: string | null;
          scene_date?: string;
          recorded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_outcomes_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "season_activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_outcomes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_waiting_on: {
        Row: {
          id: string;
          activity_id: string;
          user_id: string;
          reason: string;
          involved: string | null;
          expected_follow_up: string | null;
          status: Database["public"]["Enums"]["waiting_status"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          activity_id: string;
          user_id: string;
          reason: string;
          involved?: string | null;
          expected_follow_up?: string | null;
          status?: Database["public"]["Enums"]["waiting_status"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          activity_id?: string;
          user_id?: string;
          reason?: string;
          involved?: string | null;
          expected_follow_up?: string | null;
          status?: Database["public"]["Enums"]["waiting_status"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_waiting_on_activity_id_fkey";
            columns: ["activity_id"];
            isOneToOne: false;
            referencedRelation: "season_activities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_waiting_on_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      season_changes: {
        Row: {
          id: string;
          season_id: string;
          user_id: string;
          kind: Database["public"]["Enums"]["season_change_kind"];
          summary: string;
          adjustments: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          season_id: string;
          user_id: string;
          kind: Database["public"]["Enums"]["season_change_kind"];
          summary: string;
          adjustments?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          season_id?: string;
          user_id?: string;
          kind?: Database["public"]["Enums"]["season_change_kind"];
          summary?: string;
          adjustments?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "season_changes_season_id_fkey";
            columns: ["season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "season_changes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_scenes: {
        Row: {
          user_id: string;
          scene_date: string;
          focus: string | null;
          reflection: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          scene_date?: string;
          focus?: string | null;
          reflection?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          scene_date?: string;
          focus?: string | null;
          reflection?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_scenes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      weekly_reviews: {
        Row: {
          id: string;
          user_id: string;
          week_start: string;
          learned: string | null;
          focus_next: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          week_start: string;
          learned?: string | null;
          focus_next?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          week_start?: string;
          learned?: string | null;
          focus_next?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "weekly_reviews_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      timeline_events: {
        Row: {
          id: string;
          user_id: string;
          season_id: string | null;
          event_type: string;
          metadata: Json;
          occurred_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          season_id?: string | null;
          event_type: string;
          metadata?: Json;
          occurred_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          season_id?: string | null;
          event_type?: string;
          metadata?: Json;
          occurred_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "timeline_events_season_id_fkey";
            columns: ["season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "timeline_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_profiles: {
        Row: {
          id: string;
          display_name: string | null;
          username: string | null;
          bio: string | null;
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
          bio?: string | null;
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
          bio?: string | null;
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
          density: Database["public"]["Enums"]["user_density"];
          motivational_messages: boolean;
          informational_prompts: boolean;
          default_landing: Database["public"]["Enums"]["user_landing_destination"];
          date_style: Database["public"]["Enums"]["user_date_style"];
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
          density?: Database["public"]["Enums"]["user_density"];
          motivational_messages?: boolean;
          informational_prompts?: boolean;
          default_landing?: Database["public"]["Enums"]["user_landing_destination"];
          date_style?: Database["public"]["Enums"]["user_date_style"];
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
          density?: Database["public"]["Enums"]["user_density"];
          motivational_messages?: boolean;
          informational_prompts?: boolean;
          default_landing?: Database["public"]["Enums"]["user_landing_destination"];
          date_style?: Database["public"]["Enums"]["user_date_style"];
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
          first_focus_title: string | null;
          first_focus_outcome: string | null;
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
          first_focus_title?: string | null;
          first_focus_outcome?: string | null;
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
          first_focus_title?: string | null;
          first_focus_outcome?: string | null;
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
      create_season_with_content: {
        Args: { p_season: Json; p_milestones?: Json; p_activities?: Json };
        Returns: string;
      };
      log_user_activity: {
        Args: { p_event_type: string; p_metadata?: Json };
        Returns: undefined;
      };
      mark_template_selection_converted: {
        Args: { p_selection_id: string };
        Returns: undefined;
      };
      set_template_selection_status: {
        Args: { p_selection_id: string; p_status: string };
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
      user_density: "spacious" | "compact";
      user_landing_destination: "now" | "seasons" | "templates";
      user_date_style: "day_month_year" | "month_day_year" | "iso";
      subscription_status: "trialing" | "active" | "past_due" | "paused" | "cancelled" | "expired";
      billing_interval: "monthly" | "yearly";
      season_status:
        | "draft"
        | "active"
        | "paused"
        | "waiting"
        | "completed"
        | "archived"
        | "abandoned";
      season_category:
        | "money_finance"
        | "education_learning"
        | "business_career"
        | "personal_development"
        | "life_events"
        | "wellbeing_relationships"
        | "custom";
      milestone_status: "active" | "completed";
      activity_status: "todo" | "done" | "paused" | "waiting" | "cancelled";
      activity_priority: "low" | "normal" | "high";
      activity_outcome: "done" | "couldnt" | "done_differently" | "partial";
      waiting_status: "waiting" | "resolved";
      season_change_kind: "plot_twist" | "adjustment";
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
