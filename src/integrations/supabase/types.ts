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
      ai_usage: {
        Row: {
          day: string
          member_id: string
          used: number
        }
        ComputedFields: never
        Insert: {
          day: string
          member_id: string
          used?: number
        }
        Update: {
          day?: string
          member_id?: string
          used?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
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
      attendance: {
        Row: {
          day: string
          id: string
          marked_by: string | null
          member_id: string
          notes: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          day: string
          id?: string
          marked_by?: string | null
          member_id: string
          notes?: string | null
          status?: string
        }
        Update: {
          day?: string
          id?: string
          marked_by?: string | null
          member_id?: string
          notes?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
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
      calendar_events: {
        Row: {
          attendee_ids: string[]
          created_by: string
          description: string | null
          end_date: string | null
          event_date: string
          event_type: string
          id: string
          location: string | null
          project_id: string | null
          reminder_days: number
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          attendee_ids?: string[]
          created_by?: string
          description?: string | null
          end_date?: string | null
          event_date: string
          event_type?: string
          id?: string
          location?: string | null
          project_id?: string | null
          reminder_days?: number
          title: string
          visibility?: string
        }
        Update: {
          attendee_ids?: string[]
          created_by?: string
          description?: string | null
          end_date?: string | null
          event_date?: string
          event_type?: string
          id?: string
          location?: string | null
          project_id?: string | null
          reminder_days?: number
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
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
      checklists: {
        Row: {
          created_at: string
          description: string | null
          id: string
          items: NonNullable<Json>
          kind: string
          last_reset: string
          owner_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          items?: NonNullable<Json>
          kind?: string
          last_reset?: string
          owner_id?: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          items?: NonNullable<Json>
          kind?: string
          last_reset?: string
          owner_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklists_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          color: string
          description: string | null
          head_id: string | null
          head_role: string
          id: string
          is_active: boolean
          is_default: boolean
          logo_url: string | null
          name: string
          short_code: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          description?: string | null
          head_id?: string | null
          head_role?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          logo_url?: string | null
          name: string
          short_code?: string
          sort_order?: number
        }
        Update: {
          color?: string
          description?: string | null
          head_id?: string | null
          head_role?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          logo_url?: string | null
          name?: string
          short_code?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "companies_head_id_fkey"
            columns: ["head_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          color: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          color?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      evaluation_ratings: {
        Row: {
          comment: string | null
          criterion: string
          evaluation_id: string
          how_measured: string | null
          id: string
          rating: number | null
          sort_order: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          criterion: string
          evaluation_id: string
          how_measured?: string | null
          id?: string
          rating?: number | null
          sort_order?: number
          weight: number
        }
        Update: {
          comment?: string | null
          criterion?: string
          evaluation_id?: string
          how_measured?: string | null
          id?: string
          rating?: number | null
          sort_order?: number
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_ratings_evaluation_id_fkey"
            columns: ["evaluation_id"]
            isOneToOne: false
            referencedRelation: "evaluations"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_templates: {
        Row: {
          company_type: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          version: number
        }
        ComputedFields: never
        Insert: {
          company_type?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          version?: number
        }
        Update: {
          company_type?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          version?: number
        }
        Relationships: []
      }
      evaluations: {
        Row: {
          acknowledged_at: string | null
          action_plan: string | null
          auto_score: number | null
          auto_weight: number
          created_at: string
          cycle: string
          employee_comment: string | null
          employee_id: string
          evaluator_id: string
          final_score: number
          grade: string | null
          id: string
          improvement_areas: string | null
          manual_score: number
          period_end: string
          period_start: string
          status: string
          strengths: string | null
          submitted_at: string | null
          template_id: string | null
          template_name: string
          template_version: number
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          action_plan?: string | null
          auto_score?: number | null
          auto_weight?: number
          created_at?: string
          cycle?: string
          employee_comment?: string | null
          employee_id: string
          evaluator_id: string
          final_score?: number
          grade?: string | null
          id?: string
          improvement_areas?: string | null
          manual_score?: number
          period_end: string
          period_start: string
          status?: string
          strengths?: string | null
          submitted_at?: string | null
          template_id?: string | null
          template_name: string
          template_version?: number
        }
        Update: {
          acknowledged_at?: string | null
          action_plan?: string | null
          auto_score?: number | null
          auto_weight?: number
          created_at?: string
          cycle?: string
          employee_comment?: string | null
          employee_id?: string
          evaluator_id?: string
          final_score?: number
          grade?: string | null
          id?: string
          improvement_areas?: string | null
          manual_score?: number
          period_end?: string
          period_start?: string
          status?: string
          strengths?: string | null
          submitted_at?: string | null
          template_id?: string | null
          template_name?: string
          template_version?: number
        }
        Relationships: [
          {
            foreignKeyName: "evaluations_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_evaluator_id_fkey"
            columns: ["evaluator_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluations_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "evaluation_templates"
            referencedColumns: ["id"]
          },
        ]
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
      management_reviews: {
        Row: {
          action_items: string | null
          created_at: string
          created_by: string | null
          findings: string | null
          id: string
          next_review_date: string | null
          objectives: string | null
          project_id: string | null
          review_date: string
          reviewer_id: string | null
          score: number | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          action_items?: string | null
          created_at?: string
          created_by?: string | null
          findings?: string | null
          id?: string
          next_review_date?: string | null
          objectives?: string | null
          project_id?: string | null
          review_date?: string
          reviewer_id?: string | null
          score?: number | null
          status?: string
          title: string
        }
        Update: {
          action_items?: string | null
          created_at?: string
          created_by?: string | null
          findings?: string | null
          id?: string
          next_review_date?: string | null
          objectives?: string | null
          project_id?: string | null
          review_date?: string
          reviewer_id?: string | null
          score?: number | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "management_reviews_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "management_reviews_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "management_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_groups: {
        Row: {
          id: string
          member_ids: string[]
          name: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          member_ids?: string[]
          name: string
          owner_id?: string
        }
        Update: {
          id?: string
          member_ids?: string[]
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_groups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_permissions: {
        Row: {
          allowed_project_ids: string[]
          can_delete: string[]
          hidden_modules: string[]
          member_id: string
        }
        ComputedFields: never
        Insert: {
          allowed_project_ids?: string[]
          can_delete?: string[]
          hidden_modules?: string[]
          member_id: string
        }
        Update: {
          allowed_project_ids?: string[]
          can_delete?: string[]
          hidden_modules?: string[]
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_permissions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe: string | null
          id: string
          kind: string
          link: string | null
          member_id: string
          read_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          dedupe?: string | null
          id?: string
          kind: string
          link?: string | null
          member_id: string
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe?: string | null
          id?: string
          kind?: string
          link?: string | null
          member_id?: string
          read_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_member_id_fkey"
            columns: ["member_id"]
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
      project_members: {
        Row: {
          member_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          member_id: string
          project_id: string
        }
        Update: {
          member_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          assigned_to_id: string | null
          auto_progress: boolean
          budget: number | null
          client: string | null
          code: string | null
          color: string
          company_id: string
          description: string | null
          director_id: string | null
          end_date: string | null
          id: string
          is_active: boolean
          name: string
          priority: string
          progress: number
          sort_order: number
          spent: number
          start_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_id?: string | null
          auto_progress?: boolean
          budget?: number | null
          client?: string | null
          code?: string | null
          color?: string
          company_id: string
          description?: string | null
          director_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name: string
          priority?: string
          progress?: number
          sort_order?: number
          spent?: number
          start_date?: string | null
          status?: string
        }
        Update: {
          assigned_to_id?: string | null
          auto_progress?: boolean
          budget?: number | null
          client?: string | null
          code?: string | null
          color?: string
          company_id?: string
          description?: string | null
          director_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name?: string
          priority?: string
          progress?: number
          sort_order?: number
          spent?: number
          start_date?: string | null
          status?: string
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
          {
            foreignKeyName: "projects_director_id_fkey"
            columns: ["director_id"]
            isOneToOne: false
            referencedRelation: "team_members"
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
          hours: number
          id: string
          is_done: boolean
          mark: number | null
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
          hours?: number
          id?: string
          is_done?: boolean
          mark?: number | null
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
          hours?: number
          id?: string
          is_done?: boolean
          mark?: number | null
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
      task_extras: {
        Row: {
          evaluation_mark: number | null
          progress: number
          start_date: string | null
          tags: string[]
          task_id: string
        }
        ComputedFields: never
        Insert: {
          evaluation_mark?: number | null
          progress?: number
          start_date?: string | null
          tags?: string[]
          task_id: string
        }
        Update: {
          evaluation_mark?: number | null
          progress?: number
          start_date?: string | null
          tags?: string[]
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_extras_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_extras_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks_v"
            referencedColumns: ["id"]
          },
        ]
      }
      task_quarantine: {
        Row: {
          quarantined_at: string
          quarantined_by: string | null
          reason: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          quarantined_at?: string
          quarantined_by?: string | null
          reason: string
          task_id: string
        }
        Update: {
          quarantined_at?: string
          quarantined_by?: string | null
          reason?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_quarantine_quarantined_by_fkey"
            columns: ["quarantined_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_quarantine_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_quarantine_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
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
          attendance_enabled: boolean
          department_id: string | null
          email: string | null
          evaluator_id: string | null
          full_name: string
          id: string
          is_active: boolean
          leadership_role: string | null
          phone: string | null
          responsible_to_id: string | null
          role: string
          seniority: number
          short_code: string
          skills: string | null
          staff_role: string | null
          user_id: string | null
          weekly_capacity: number
        }
        ComputedFields: never
        Insert: {
          access?: string
          attendance_enabled?: boolean
          department_id?: string | null
          email?: string | null
          evaluator_id?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          leadership_role?: string | null
          phone?: string | null
          responsible_to_id?: string | null
          role?: string
          seniority?: number
          short_code: string
          skills?: string | null
          staff_role?: string | null
          user_id?: string | null
          weekly_capacity?: number
        }
        Update: {
          access?: string
          attendance_enabled?: boolean
          department_id?: string | null
          email?: string | null
          evaluator_id?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          leadership_role?: string | null
          phone?: string | null
          responsible_to_id?: string | null
          role?: string
          seniority?: number
          short_code?: string
          skills?: string | null
          staff_role?: string | null
          user_id?: string | null
          weekly_capacity?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_evaluator_id_fkey"
            columns: ["evaluator_id"]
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
      template_criteria: {
        Row: {
          how_measured: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number
          template_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          how_measured?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number
          template_id: string
          weight: number
        }
        Update: {
          how_measured?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          template_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "template_criteria_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "evaluation_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          hours: number
          id: string
          member_id: string
          notes: string | null
          project_id: string | null
          task_id: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hours: number
          id?: string
          member_id: string
          notes?: string | null
          project_id?: string | null
          task_id?: string | null
          work_date?: string
        }
        Update: {
          created_at?: string
          hours?: number
          id?: string
          member_id?: string
          notes?: string | null
          project_id?: string | null
          task_id?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks_v"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_messages: {
        Row: {
          audio_path: string
          created_at: string
          drafts: NonNullable<Json>
          english: string | null
          heard_at: string | null
          id: string
          note: string | null
          recipient_id: string | null
          recipient_removed: boolean
          seconds: number
          sender_id: string
          sender_removed: boolean
          tasks: NonNullable<Json>
          transcript: string | null
        }
        ComputedFields: never
        Insert: {
          audio_path: string
          created_at?: string
          drafts?: NonNullable<Json>
          english?: string | null
          heard_at?: string | null
          id?: string
          note?: string | null
          recipient_id?: string | null
          recipient_removed?: boolean
          seconds?: number
          sender_id?: string
          sender_removed?: boolean
          tasks?: NonNullable<Json>
          transcript?: string | null
        }
        Update: {
          audio_path?: string
          created_at?: string
          drafts?: NonNullable<Json>
          english?: string | null
          heard_at?: string | null
          id?: string
          note?: string | null
          recipient_id?: string | null
          recipient_removed?: boolean
          seconds?: number
          sender_id?: string
          sender_removed?: boolean
          tasks?: NonNullable<Json>
          transcript?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voice_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      work_report_history: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          id: string
          note: string | null
          report_id: string
          to_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          id?: string
          note?: string | null
          report_id: string
          to_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          id?: string
          note?: string | null
          report_id?: string
          to_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "work_report_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_report_history_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "work_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_report_history_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      work_reports: {
        Row: {
          author_id: string
          created_at: string
          id: string
          key_findings: string | null
          period: string | null
          project_id: string | null
          recommendations: string | null
          report_date: string
          report_type: string
          reviewer_id: string | null
          status: string
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          created_at?: string
          id?: string
          key_findings?: string | null
          period?: string | null
          project_id?: string | null
          recommendations?: string | null
          report_date?: string
          report_type?: string
          reviewer_id?: string | null
          status?: string
          summary?: string | null
          title: string
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          key_findings?: string | null
          period?: string | null
          project_id?: string | null
          recommendations?: string | null
          report_date?: string
          report_type?: string
          reviewer_id?: string | null
          status?: string
          summary?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_reports_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_reports_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_reports_reviewer_id_fkey"
            columns: ["reviewer_id"]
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
      acknowledge_evaluation: {
        Args: { p_comment?: string; p_id: string }
        Returns: undefined
      }
      admin_unclaimed: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_add_subtask: { Args: { tid: string }; Returns: boolean }
      can_evaluate: { Args: { p_employee: string }; Returns: boolean }
      can_hear: { Args: { p_path: string }; Returns: boolean }
      can_see_report: { Args: { rid: string }; Returns: boolean }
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
      is_quarantined: { Args: { tid: string }; Returns: boolean }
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
      make_reminders: { Args: Record<PropertyKey, never>; Returns: undefined }
      max_task_number: { Args: Record<PropertyKey, never>; Returns: number }
      may_delete: { Args: { area: string }; Returns: boolean }
      module_ok: { Args: { m: string }; Returns: boolean }
      my_access: { Args: Record<PropertyKey, never>; Returns: string }
      my_member_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_role: { Args: Record<PropertyKey, never>; Returns: string }
      my_tier: { Args: Record<PropertyKey, never>; Returns: string }
      my_voice: {
        Args: { p_id: string }
        Returns: {
          audio_path: string
          created_at: string
          drafts: NonNullable<Json>
          english: string | null
          heard_at: string | null
          id: string
          note: string | null
          recipient_id: string | null
          recipient_removed: boolean
          seconds: number
          sender_id: string
          sender_removed: boolean
          tasks: NonNullable<Json>
          transcript: string | null
        }
        SetofOptions: {
          from: "*"
          to: "voice_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      not_guest: { Args: Record<PropertyKey, never>; Returns: boolean }
      notify: {
        Args: {
          p_body: string
          p_kind: string
          p_link: string
          p_member: string
          p_title: string
        }
        Returns: undefined
      }
      project_ok: { Args: { p: string }; Returns: boolean }
      project_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          closed: number
          hours: number
          overdue: number
          project_id: string
          total: number
        }[]
      }
      quarantine_task: {
        Args: { p_reason: string; p_task: string }
        Returns: undefined
      }
      recalc_evaluation: { Args: { p_id: string }; Returns: undefined }
      report_action: {
        Args: { p_action: string; p_id: string; p_note?: string; p_to?: string }
        Returns: undefined
      }
      restore_task: { Args: { p_task: string }; Returns: undefined }
      role_tier: { Args: { r: string }; Returns: string }
      set_subtask_work: {
        Args: {
          p_hours: number
          p_id: string
          p_mark?: number
          p_set_mark?: boolean
        }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      start_evaluation: {
        Args: {
          p_auto_weight?: number
          p_cycle: string
          p_employee: string
          p_from: string
          p_template: string
          p_to: string
        }
        Returns: string
      }
      submit_evaluation: { Args: { p_id: string }; Returns: undefined }
      sync_next_task_number: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      task_assignee: { Args: { tid: string }; Returns: string }
      task_number: { Args: { code: string }; Returns: number }
      task_score: {
        Args: { p_from: string; p_member: string; p_to: string }
        Returns: number
      }
      today_pk: { Args: Record<PropertyKey, never>; Returns: string }
      voice_action: {
        Args: { p_action: string; p_id: string }
        Returns: undefined
      }
      voice_ai_save: {
        Args: {
          p_drafts: Json
          p_english: string
          p_id: string
          p_transcript: string
        }
        Returns: undefined
      }
      voice_ai_start: { Args: { p_id: string }; Returns: undefined }
      voice_task_made: {
        Args: { p_code: string; p_draft: number; p_id: string }
        Returns: undefined
      }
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
