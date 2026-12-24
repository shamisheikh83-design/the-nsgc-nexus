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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          actor_id: string | null
          description: string
          event_type: string
          field_name: string | null
          id: string
          new_value: string | null
          occurred_at: string
          old_value: string | null
          source: string
          task_code: string
          task_id: string
          task_title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          description: string
          event_type: string
          field_name?: string | null
          id?: string
          new_value?: string | null
          occurred_at?: string
          old_value?: string | null
          source?: string
          task_code: string
          task_id: string
          task_title: string
        }
        Update: {
          actor_id?: string | null
          description?: string
          event_type?: string
          field_name?: string | null
          id?: string
          new_value?: string | null
          occurred_at?: string
          old_value?: string | null
          source?: string
          task_code?: string
          task_id?: string
          task_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_v"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          dashboard_preferences: NonNullable<Json>
          due_soon_days: number
          id: boolean
          long_pending_days: number
          next_task_number: number
          stale_update_days: number
          task_code_prefix: string
        }
        ComputedFields: never
        Insert: {
          dashboard_preferences?: NonNullable<Json>
          due_soon_days?: number
          id?: boolean
          long_pending_days?: number
          next_task_number?: number
          stale_update_days?: number
          task_code_prefix?: string
        }
        Update: {
          dashboard_preferences?: NonNullable<Json>
          due_soon_days?: number
          id?: boolean
          long_pending_days?: number
          next_task_number?: number
          stale_update_days?: number
          task_code_prefix?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          entity: string
          entity_id: string | null
          id: string
          new_value: Json | null
          occurred_at: string
          old_value: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          entity: string
          entity_id?: string | null
          id?: string
          new_value?: Json | null
          occurred_at?: string
          old_value?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          entity?: string
          entity_id?: string | null
          id?: string
          new_value?: Json | null
          occurred_at?: string
          old_value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color: string
          icon: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          color?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      companies: {
        Row: {
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          short_code: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          short_code?: string
          sort_order?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          short_code?: string
          sort_order?: number
        }
        Relationships: []
      }
      import_batches: {
        Row: {
          file_name: string
          id: string
          imported_at: string
          imported_by: string | null
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          file_name: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          summary?: NonNullable<Json>
        }
        Update: {
          file_name?: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          summary?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "import_batches_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      priorities: {
        Row: {
          color: string
          id: string
          is_active: boolean
          name: string
          rank: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          id?: string
          is_active?: boolean
          name: string
          rank: number
        }
        Update: {
          color?: string
          id?: string
          is_active?: boolean
          name?: string
          rank?: number
        }
        Relationships: []
      }
      projects: {
        Row: {
          assigned_to_id: string | null
          company_id: string
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          assigned_to_id?: string | null
          company_id: string
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          assigned_to_id?: string | null
          company_id?: string
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "projects_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      statuses: {
        Row: {
          color: string
          id: string
          is_active: boolean
          is_closed: boolean
          name: string
          sort_order: number
          system_key: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          id?: string
          is_active?: boolean
          is_closed: boolean
          name: string
          sort_order?: number
          system_key?: string | null
        }
        Update: {
          color?: string
          id?: string
          is_active?: boolean
          is_closed?: boolean
          name?: string
          sort_order?: number
          system_key?: string | null
        }
        Relationships: []
      }
      subtasks: {
        Row: {
          assigned_to_id: string
          created_at: string
          created_by: string | null
          done_at: string | null
          done_by: string | null
          id: string
          is_done: boolean
          sort_order: number
          task_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_id: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id: string
          title: string
        }
        Update: {
          assigned_to_id?: string
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          id?: string
          is_done?: boolean
          sort_order?: number
          task_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_v"
            referencedColumns: ["id"]
          },
        ]
      }
      task_updates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          note: string
          source: string
          task_id: string
          update_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          note: string
          source?: string
          task_id: string
          update_date?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string
          source?: string
          task_id?: string
          update_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_updates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_v"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to_id: string
          category_id: string
          closed_on: string | null
          company_id: string
          created_at: string
          created_by: string | null
          details: string
          due_date: string | null
          id: string
          is_deleted: boolean
          latest_update: string | null
          latest_update_at: string | null
          latest_update_by: string | null
          legacy_s_no: string | null
          mjt_job_id: string | null
          next_step: string | null
          priority_id: string
          project_id: string | null
          raised_date: string
          source: string
          status_id: string
          task_code: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to_id: string
          category_id: string
          closed_on?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          details: string
          due_date?: string | null
          id?: string
          is_deleted?: boolean
          latest_update?: string | null
          latest_update_at?: string | null
          latest_update_by?: string | null
          legacy_s_no?: string | null
          mjt_job_id?: string | null
          next_step?: string | null
          priority_id: string
          project_id?: string | null
          raised_date?: string
          source?: string
          status_id: string
          task_code: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          assigned_to_id?: string
          category_id?: string
          closed_on?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          details?: string
          due_date?: string | null
          id?: string
          is_deleted?: boolean
          latest_update?: string | null
          latest_update_at?: string | null
          latest_update_by?: string | null
          legacy_s_no?: string | null
          mjt_job_id?: string | null
          next_step?: string | null
          priority_id?: string
          project_id?: string | null
          raised_date?: string
          source?: string
          status_id?: string
          task_code?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_latest_update_by_fkey"
            columns: ["latest_update_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_priority_id_fkey"
            columns: ["priority_id"]
            isOneToOne: false
            referencedRelation: "priorities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          access: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          responsible_to_id: string | null
          role: string
          short_code: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          email?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          responsible_to_id?: string | null
          role?: string
          short_code: string
          user_id?: string | null
        }
        Update: {
          access?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          responsible_to_id?: string | null
          role?: string
          short_code?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_responsible_to_id_fkey"
            columns: ["responsible_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      tasks_v: {
        Row: {
          ageing_band: string | null
          assigned_to_id: string | null
          assignee_code: string | null
          assignee_name: string | null
          category_id: string | null
          category_name: string | null
          closed_on: string | null
          company_id: string | null
          company_name: string | null
          created_at: string | null
          created_by: string | null
          days_open: number | null
          details: string | null
          due_date: string | null
          flag: string | null
          id: string | null
          is_deleted: boolean | null
          is_long_pending: boolean | null
          is_stale: boolean | null
          latest_update: string | null
          latest_update_at: string | null
          latest_update_by: string | null
          legacy_s_no: string | null
          mjt_job_id: string | null
          next_step: string | null
          priority_id: string | null
          priority_name: string | null
          priority_rank: number | null
          project_id: string | null
          project_name: string | null
          raised_date: string | null
          responsible_to_id: string | null
          responsible_to_name: string | null
          sort_rank: number | null
          source: string | null
          state: string | null
          status_closed: boolean | null
          status_id: string | null
          status_key: string | null
          status_name: string | null
          subtask_done: number | null
          subtask_total: number | null
          task_code: string | null
          task_no: number | null
          title: string | null
          updated_at: string | null
          updated_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_latest_update_by_fkey"
            columns: ["latest_update_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_priority_id_fkey"
            columns: ["priority_id"]
            isOneToOne: false
            referencedRelation: "priorities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_responsible_to_id_fkey"
            columns: ["responsible_to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      can_add_subtask: { Args: { tid: string }; Returns: boolean }
      can_see_task: { Args: { tid: string }; Returns: boolean }
      change_task_status: {
        Args: {
          p_closed_on?: string
          p_mjt?: string
          p_reason?: string
          p_status: string
          p_task: string
        }
        Returns: {
          assigned_to_id: string
          category_id: string
          closed_on: string | null
          company_id: string
          created_at: string
          created_by: string | null
          details: string
          due_date: string | null
          id: string
          is_deleted: boolean
          latest_update: string | null
          latest_update_at: string | null
          latest_update_by: string | null
          legacy_s_no: string | null
          mjt_job_id: string | null
          next_step: string | null
          priority_id: string
          project_id: string | null
          raised_date: string
          source: string
          status_id: string
          task_code: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_admin: { Args: { p_short_code: string }; Returns: undefined }
      dashboard_data: { Args: { p?: Json }; Returns: Json }
      format_task_code: { Args: { n: number; prefix: string }; Returns: string }
      has_subtask_on: { Args: { tid: string }; Returns: boolean }
      import_batch: { Args: { p: Json }; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_manager_or_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_super_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      link_my_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      log_event: {
        Args: {
          at?: string
          descr: string
          ev: string
          fld: string
          n: string
          o: string
          src?: string
          t: Omit<
            Database["public"]["Tables"]["tasks"]["Row"],
            Database["public"]["Tables"]["tasks"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      log_val: { Args: { field: string; v: string }; Returns: string }
      max_task_number: { Args: Record<PropertyKey, never>; Returns: number }
      my_access: { Args: Record<PropertyKey, never>; Returns: string }
      my_member_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_role: { Args: Record<PropertyKey, never>; Returns: string }
      my_tier: { Args: Record<PropertyKey, never>; Returns: string }
      role_tier: { Args: { r: string }; Returns: string }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      sync_next_task_number: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      task_assignee: { Args: { tid: string }; Returns: string }
      task_number: { Args: { code: string }; Returns: number }
      today_pk: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
