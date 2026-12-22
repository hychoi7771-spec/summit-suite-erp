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
  public: {
    Tables: {
      approval_steps: {
        Row: {
          acted_at: string | null
          approval_id: string
          approver_id: string
          comment: string | null
          created_at: string
          id: string
          status: Database["public"]["Enums"]["approval_status"]
          step_order: number
        }
        ComputedFields: never
        Insert: {
          acted_at?: string | null
          approval_id: string
          approver_id: string
          comment?: string | null
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["approval_status"]
          step_order?: number
        }
        Update: {
          acted_at?: string | null
          approval_id?: string
          approver_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["approval_status"]
          step_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_steps_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_steps_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      approvals: {
        Row: {
          approved_at: string | null
          attachment_urls: string[] | null
          content: string
          created_at: string
          current_approver_id: string | null
          id: string
          rejected_at: string | null
          rejected_reason: string | null
          requester_id: string
          status: Database["public"]["Enums"]["approval_status"]
          subcategory: string | null
          title: string
          type: Database["public"]["Enums"]["approval_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          attachment_urls?: string[] | null
          content?: string
          created_at?: string
          current_approver_id?: string | null
          id?: string
          rejected_at?: string | null
          rejected_reason?: string | null
          requester_id: string
          status?: Database["public"]["Enums"]["approval_status"]
          subcategory?: string | null
          title: string
          type: Database["public"]["Enums"]["approval_type"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          attachment_urls?: string[] | null
          content?: string
          created_at?: string
          current_approver_id?: string | null
          id?: string
          rejected_at?: string | null
          rejected_reason?: string | null
          requester_id?: string
          status?: Database["public"]["Enums"]["approval_status"]
          subcategory?: string | null
          title?: string
          type?: Database["public"]["Enums"]["approval_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_current_approver_id_fkey"
            columns: ["current_approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      approved_staff: {
        Row: {
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          profile_id: string
        }
        Update: {
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approved_staff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_files: {
        Row: {
          category: string
          created_at: string
          id: string
          name: string
          size: string | null
          type: string
          uploaded_by: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          name: string
          size?: string | null
          type: string
          uploaded_by: string
          url?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          name?: string
          size?: string | null
          type?: string
          uploaded_by?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_docs: {
        Row: {
          category: string
          doc_date: string | null
          id: string
          note: string | null
          project_id: string
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          doc_date?: string | null
          id: string
          note?: string | null
          project_id: string
          title: string
          url?: string | null
        }
        Update: {
          category?: string
          doc_date?: string | null
          id?: string
          note?: string | null
          project_id?: string
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_docs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "broadcast_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_projects: {
        Row: {
          brand: string | null
          broadcast_type: string | null
          channel: string
          channel_contact: string | null
          composition: string | null
          conditions: string | null
          corp: string
          created_at: string
          folder_url: string | null
          id: string
          is_visible: boolean
          next_action: string | null
          price: number | null
          product: string
          recent: string | null
          stage: string
          to_check: string | null
          updated_at: string
          updated_on: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          broadcast_type?: string | null
          channel: string
          channel_contact?: string | null
          composition?: string | null
          conditions?: string | null
          corp: string
          created_at?: string
          folder_url?: string | null
          id: string
          is_visible?: boolean
          next_action?: string | null
          price?: number | null
          product: string
          recent?: string | null
          stage: string
          to_check?: string | null
          updated_at?: string
          updated_on?: string | null
        }
        Update: {
          brand?: string | null
          broadcast_type?: string | null
          channel?: string
          channel_contact?: string | null
          composition?: string | null
          conditions?: string | null
          corp?: string
          created_at?: string
          folder_url?: string | null
          id?: string
          is_visible?: boolean
          next_action?: string | null
          price?: number | null
          product?: string
          recent?: string | null
          stage?: string
          to_check?: string | null
          updated_at?: string
          updated_on?: string | null
        }
        Relationships: []
      }
      broadcast_schedules: {
        Row: {
          assignee_id: string | null
          auto_generated: boolean
          created_at: string
          date_status: string
          end_date: string | null
          id: string
          kind: string
          note: string | null
          project_id: string
          recording_offset_days: number | null
          start_date: string | null
          start_time: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          auto_generated?: boolean
          created_at?: string
          date_status?: string
          end_date?: string | null
          id?: string
          kind?: string
          note?: string | null
          project_id: string
          recording_offset_days?: number | null
          start_date?: string | null
          start_time?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          auto_generated?: boolean
          created_at?: string
          date_status?: string
          end_date?: string | null
          id?: string
          kind?: string
          note?: string | null
          project_id?: string
          recording_offset_days?: number | null
          start_date?: string | null
          start_time?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_schedules_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_schedules_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "broadcast_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      business_trips: {
        Row: {
          accommodation: boolean
          approval_id: string | null
          approved_at: string | null
          approved_by: string | null
          calendar_event_id: string | null
          companions: string | null
          created_at: string
          destination: string
          end_date: string
          end_time: string | null
          estimated_cost: number | null
          id: string
          note: string | null
          purpose: string | null
          start_date: string
          start_time: string | null
          status: Database["public"]["Enums"]["approval_status"]
          transport: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accommodation?: boolean
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_event_id?: string | null
          companions?: string | null
          created_at?: string
          destination: string
          end_date: string
          end_time?: string | null
          estimated_cost?: number | null
          id?: string
          note?: string | null
          purpose?: string | null
          start_date: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          transport?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accommodation?: boolean
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_event_id?: string | null
          companions?: string | null
          created_at?: string
          destination?: string
          end_date?: string
          end_time?: string | null
          estimated_cost?: number | null
          id?: string
          note?: string | null
          purpose?: string | null
          start_date?: string
          start_time?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          transport?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_trips_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_trips_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_trips_calendar_event_id_fkey"
            columns: ["calendar_event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_trips_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          date: string
          description: string | null
          end_time: string | null
          id: string
          start_time: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          date?: string
          description?: string | null
          end_time?: string | null
          id?: string
          start_time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          date?: string
          description?: string | null
          end_time?: string | null
          id?: string
          start_time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_created_by"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_price_policies: {
        Row: {
          channel_id: string | null
          created_at: string
          created_by: string | null
          id: string
          max_price: number | null
          min_price: number | null
          note: string | null
          product_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          max_price?: number | null
          min_price?: number | null
          note?: string | null
          product_id: string
          updated_at?: string
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          max_price?: number | null
          min_price?: number | null
          note?: string | null
          product_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_price_policies_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "sales_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_price_policies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_price_policies_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      company_holidays: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          date: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          date: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          date?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      cost_analysis: {
        Row: {
          category: string
          created_at: string
          estimate_file_id: string | null
          id: string
          item_name: string
          notes: string | null
          product_id: string
          quantity: number
          total_cost: number
          unit_cost: number
          updated_at: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          estimate_file_id?: string | null
          id?: string
          item_name: string
          notes?: string | null
          product_id: string
          quantity?: number
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          version_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          estimate_file_id?: string | null
          id?: string
          item_name?: string
          notes?: string | null
          product_id?: string
          quantity?: number
          total_cost?: number
          unit_cost?: number
          updated_at?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_analysis_estimate_file_id_fkey"
            columns: ["estimate_file_id"]
            isOneToOne: false
            referencedRelation: "asset_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_analysis_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_analysis_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "cost_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_versions: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          product_id: string
          total_cost: number
          updated_at: string
          version_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id: string
          total_cost?: number
          updated_at?: string
          version_name: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string
          total_cost?: number
          updated_at?: string
          version_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_versions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          blockers: string
          created_at: string
          date: string
          id: string
          today_work: string
          tomorrow_plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blockers?: string
          created_at?: string
          date?: string
          id?: string
          today_work?: string
          tomorrow_plan?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          blockers?: string
          created_at?: string
          date?: string
          id?: string
          today_work?: string
          tomorrow_plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_report_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          report_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_report_comments_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_work_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_report_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_report_reactions: {
        Row: {
          created_at: string
          emoji_code: string
          id: string
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji_code: string
          id?: string
          report_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji_code?: string
          id?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_report_reactions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_work_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_report_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_work_reports: {
        Row: {
          ceo_approved: boolean
          ceo_approved_at: string | null
          ceo_approved_by: string | null
          ceo_comment: string | null
          ceo_stamp_url: string | null
          checked_at: string | null
          completion_checked: boolean
          created_at: string
          date: string
          director_approved: boolean
          director_approved_at: string | null
          director_approved_by: string | null
          director_comment: string | null
          id: string
          morning_tasks: NonNullable<Json>
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ceo_approved?: boolean
          ceo_approved_at?: string | null
          ceo_approved_by?: string | null
          ceo_comment?: string | null
          ceo_stamp_url?: string | null
          checked_at?: string | null
          completion_checked?: boolean
          created_at?: string
          date?: string
          director_approved?: boolean
          director_approved_at?: string | null
          director_approved_by?: string | null
          director_comment?: string | null
          id?: string
          morning_tasks?: NonNullable<Json>
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ceo_approved?: boolean
          ceo_approved_at?: string | null
          ceo_approved_by?: string | null
          ceo_comment?: string | null
          ceo_stamp_url?: string | null
          checked_at?: string | null
          completion_checked?: boolean
          created_at?: string
          date?: string
          director_approved?: boolean
          director_approved_at?: string | null
          director_approved_by?: string | null
          director_comment?: string | null
          id?: string
          morning_tasks?: NonNullable<Json>
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_work_reports_ceo_approved_by_fkey"
            columns: ["ceo_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_work_reports_director_approved_by_fkey"
            columns: ["director_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_work_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      design_annotations: {
        Row: {
          created_at: string
          id: string
          image_index: number
          review_id: string
          strokes: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_index?: number
          review_id: string
          strokes?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_index?: number
          review_id?: string
          strokes?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_annotations_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "design_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_annotations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      design_review_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          is_revision_request: boolean | null
          pin_image_index: number | null
          pin_x: number | null
          pin_y: number | null
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_revision_request?: boolean | null
          pin_image_index?: number | null
          pin_x?: number | null
          pin_y?: number | null
          review_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_revision_request?: boolean | null
          pin_image_index?: number | null
          pin_x?: number | null
          pin_y?: number | null
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_review_comments_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "design_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_review_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      design_reviews: {
        Row: {
          assignee_id: string | null
          created_at: string
          description: string | null
          file_urls: string[] | null
          id: string
          project_id: string | null
          status: string
          title: string
          updated_at: string
          uploaded_by: string
          version: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          created_at?: string
          description?: string | null
          file_urls?: string[] | null
          id?: string
          project_id?: string | null
          status?: string
          title: string
          updated_at?: string
          uploaded_by: string
          version?: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          description?: string | null
          file_urls?: string[] | null
          id?: string
          project_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          uploaded_by?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "design_reviews_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_reviews_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "design_reviews_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      drafts: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          title?: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          account_subject: string | null
          allowed_viewer_ids: string[]
          amount: number
          bank_account_holder: string | null
          bank_account_number: string | null
          bank_name: string | null
          category: Database["public"]["Enums"]["expense_category"]
          created_at: string
          date: string
          department: string | null
          description: string | null
          id: string
          is_confidential: boolean
          items: NonNullable<Json>
          payment_method: Database["public"]["Enums"]["payment_method"]
          position: string | null
          receipt_url: string | null
          receipt_urls: string[]
          status: Database["public"]["Enums"]["expense_status"]
          submitted_by: string
          supply_amount: number | null
          tax_invoice_issued_at: string | null
          tax_invoice_status: string | null
          title: string | null
          updated_at: string
          vat_amount: number | null
          vat_invoice: boolean
        }
        ComputedFields: never
        Insert: {
          account_subject?: string | null
          allowed_viewer_ids?: string[]
          amount: number
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          category: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          date?: string
          department?: string | null
          description?: string | null
          id?: string
          is_confidential?: boolean
          items?: NonNullable<Json>
          payment_method?: Database["public"]["Enums"]["payment_method"]
          position?: string | null
          receipt_url?: string | null
          receipt_urls?: string[]
          status?: Database["public"]["Enums"]["expense_status"]
          submitted_by: string
          supply_amount?: number | null
          tax_invoice_issued_at?: string | null
          tax_invoice_status?: string | null
          title?: string | null
          updated_at?: string
          vat_amount?: number | null
          vat_invoice?: boolean
        }
        Update: {
          account_subject?: string | null
          allowed_viewer_ids?: string[]
          amount?: number
          bank_account_holder?: string | null
          bank_account_number?: string | null
          bank_name?: string | null
          category?: Database["public"]["Enums"]["expense_category"]
          created_at?: string
          date?: string
          department?: string | null
          description?: string | null
          id?: string
          is_confidential?: boolean
          items?: NonNullable<Json>
          payment_method?: Database["public"]["Enums"]["payment_method"]
          position?: string | null
          receipt_url?: string | null
          receipt_urls?: string[]
          status?: Database["public"]["Enums"]["expense_status"]
          submitted_by?: string
          supply_amount?: number | null
          tax_invoice_issued_at?: string | null
          tax_invoice_status?: string | null
          title?: string | null
          updated_at?: string
          vat_amount?: number | null
          vat_invoice?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "expenses_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_balances: {
        Row: {
          created_at: string
          fiscal_end: string | null
          fiscal_start: string | null
          id: string
          monthly_total_days: number
          monthly_used_days: number
          next_grant_date: string | null
          notes: string | null
          total_days: number
          updated_at: string
          used_days: number
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fiscal_end?: string | null
          fiscal_start?: string | null
          id?: string
          monthly_total_days?: number
          monthly_used_days?: number
          next_grant_date?: string | null
          notes?: string | null
          total_days?: number
          updated_at?: string
          used_days?: number
          user_id: string
          year: number
        }
        Update: {
          created_at?: string
          fiscal_end?: string | null
          fiscal_start?: string | null
          id?: string
          monthly_total_days?: number
          monthly_used_days?: number
          next_grant_date?: string | null
          notes?: string | null
          total_days?: number
          updated_at?: string
          used_days?: number
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "leave_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          approval_id: string | null
          approved_at: string | null
          approved_by: string | null
          calendar_event_id: string | null
          created_at: string
          days: number
          end_date: string
          half_day_period: string | null
          id: string
          leave_type: Database["public"]["Enums"]["leave_type"]
          reason: string | null
          start_date: string
          status: Database["public"]["Enums"]["leave_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_event_id?: string | null
          created_at?: string
          days?: number
          end_date: string
          half_day_period?: string | null
          id?: string
          leave_type: Database["public"]["Enums"]["leave_type"]
          reason?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["leave_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          approval_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_event_id?: string | null
          created_at?: string
          days?: number
          end_date?: string
          half_day_period?: string | null
          id?: string
          leave_type?: Database["public"]["Enums"]["leave_type"]
          reason?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["leave_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_calendar_event_id_fkey"
            columns: ["calendar_event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_templates: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          fields: NonNullable<Json>
          id: string
          is_default: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          fields?: NonNullable<Json>
          id?: string
          is_default?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          fields?: NonNullable<Json>
          id?: string
          is_default?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_updates: {
        Row: {
          blockers: string | null
          created_at: string
          done: string | null
          id: string
          meeting_id: string
          profile_id: string
          todo: string | null
        }
        ComputedFields: never
        Insert: {
          blockers?: string | null
          created_at?: string
          done?: string | null
          id?: string
          meeting_id: string
          profile_id: string
          todo?: string | null
        }
        Update: {
          blockers?: string | null
          created_at?: string
          done?: string | null
          id?: string
          meeting_id?: string
          profile_id?: string
          todo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_updates_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_updates_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          achievement_comment: string | null
          achievement_status: string | null
          attendee_ids: string[] | null
          category: string | null
          created_at: string
          date: string
          goal: string | null
          id: string
          kpi_notes: string | null
          meeting_link: string | null
          notes: string | null
          raw_transcript: string | null
          roadmap_aligned: boolean | null
          schedule_adjustment_needed: boolean | null
          template_data: NonNullable<Json>
          template_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          achievement_comment?: string | null
          achievement_status?: string | null
          attendee_ids?: string[] | null
          category?: string | null
          created_at?: string
          date?: string
          goal?: string | null
          id?: string
          kpi_notes?: string | null
          meeting_link?: string | null
          notes?: string | null
          raw_transcript?: string | null
          roadmap_aligned?: boolean | null
          schedule_adjustment_needed?: boolean | null
          template_data?: NonNullable<Json>
          template_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          achievement_comment?: string | null
          achievement_status?: string | null
          attendee_ids?: string[] | null
          category?: string | null
          created_at?: string
          date?: string
          goal?: string | null
          id?: string
          kpi_notes?: string | null
          meeting_link?: string | null
          notes?: string | null
          raw_transcript?: string | null
          roadmap_aligned?: boolean | null
          schedule_adjustment_needed?: boolean | null
          template_data?: NonNullable<Json>
          template_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "meeting_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      notices: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          show_as_popup: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          show_as_popup?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          show_as_popup?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notices_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string | null
          related_id: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          related_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      one_on_one_feedback: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          target_id: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          target_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          target_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "one_on_one_feedback_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "one_on_one_feedback_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          mentioned_user_ids: string[] | null
          parent_id: string | null
          product_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[] | null
          parent_id?: string | null
          product_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[] | null
          parent_id?: string | null
          product_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "product_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_comments_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          assignee_id: string | null
          category: Database["public"]["Enums"]["product_category"]
          created_at: string
          deadline: string | null
          description: string | null
          folder_id: string | null
          id: string
          name: string
          participant_ids: string[] | null
          progress: number
          project_status: string
          stage: Database["public"]["Enums"]["product_stage"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          category: Database["public"]["Enums"]["product_category"]
          created_at?: string
          deadline?: string | null
          description?: string | null
          folder_id?: string | null
          id?: string
          name: string
          participant_ids?: string[] | null
          progress?: number
          project_status?: string
          stage?: Database["public"]["Enums"]["product_stage"]
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          category?: Database["public"]["Enums"]["product_category"]
          created_at?: string
          deadline?: string | null
          description?: string | null
          folder_id?: string | null
          id?: string
          name?: string
          participant_ids?: string[] | null
          progress?: number
          project_status?: string
          stage?: Database["public"]["Enums"]["product_stage"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string
          created_at: string
          deleted_at: string | null
          hire_date: string | null
          id: string
          leave_cycle: string
          manager_id: string | null
          name: string
          name_kr: string
          phone: string | null
          presence: Database["public"]["Enums"]["presence_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          created_at?: string
          deleted_at?: string | null
          hire_date?: string | null
          id?: string
          leave_cycle?: string
          manager_id?: string | null
          name: string
          name_kr: string
          phone?: string | null
          presence?: Database["public"]["Enums"]["presence_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar?: string
          created_at?: string
          deleted_at?: string | null
          hire_date?: string | null
          id?: string
          leave_cycle?: string
          manager_id?: string | null
          name?: string
          name_kr?: string
          phone?: string | null
          presence?: Database["public"]["Enums"]["presence_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_folders: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_folders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          actual_revenue: number | null
          attachment_url: string | null
          channel_id: string | null
          competitor_price: number | null
          created_at: string
          created_by: string | null
          end_date: string | null
          expected_revenue: number | null
          id: string
          kind: Database["public"]["Enums"]["promotion_kind"]
          market_lowest_price: number | null
          md_id: string | null
          memo: string | null
          monitoring_note: string | null
          placement: string | null
          planned_qty: number | null
          product_id: string | null
          promo_price: number | null
          regular_price: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["promotion_status"]
          status_override: boolean
          stock_qty: number | null
          task_id: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_revenue?: number | null
          attachment_url?: string | null
          channel_id?: string | null
          competitor_price?: number | null
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          expected_revenue?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["promotion_kind"]
          market_lowest_price?: number | null
          md_id?: string | null
          memo?: string | null
          monitoring_note?: string | null
          placement?: string | null
          planned_qty?: number | null
          product_id?: string | null
          promo_price?: number | null
          regular_price?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["promotion_status"]
          status_override?: boolean
          stock_qty?: number | null
          task_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          actual_revenue?: number | null
          attachment_url?: string | null
          channel_id?: string | null
          competitor_price?: number | null
          created_at?: string
          created_by?: string | null
          end_date?: string | null
          expected_revenue?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["promotion_kind"]
          market_lowest_price?: number | null
          md_id?: string | null
          memo?: string | null
          monitoring_note?: string | null
          placement?: string | null
          planned_qty?: number | null
          product_id?: string | null
          promo_price?: number | null
          regular_price?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["promotion_status"]
          status_override?: boolean
          stock_qty?: number | null
          task_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "sales_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_md_id_fkey"
            columns: ["md_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          target_id: string
          target_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      routine_completions: {
        Row: {
          completed_at: string | null
          created_at: string
          date: string
          id: string
          skip_reason: string | null
          status: string
          template_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          date?: string
          id?: string
          skip_reason?: string | null
          status?: string
          template_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          date?: string
          id?: string
          skip_reason?: string | null
          status?: string
          template_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_completions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "routine_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      routine_templates: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          estimated_minutes: number | null
          frequency: string
          id: string
          is_active: boolean
          month_day: number | null
          sort_order: number
          time_of_day: string | null
          title: string
          updated_at: string
          user_id: string
          weekdays: number[] | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          frequency?: string
          id?: string
          is_active?: boolean
          month_day?: number | null
          sort_order?: number
          time_of_day?: string | null
          title: string
          updated_at?: string
          user_id: string
          weekdays?: number[] | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          estimated_minutes?: number | null
          frequency?: string
          id?: string
          is_active?: boolean
          month_day?: number | null
          sort_order?: number
          time_of_day?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          weekdays?: number[] | null
        }
        Relationships: []
      }
      sales_channel_actuals: {
        Row: {
          actual_profit: number | null
          actual_revenue: number | null
          channel_name: string
          created_at: string
          created_by: string | null
          id: string
          md_name: string
          note: string | null
          target_profit: number | null
          target_revenue: number | null
          updated_at: string
          year_month: string
        }
        ComputedFields: never
        Insert: {
          actual_profit?: number | null
          actual_revenue?: number | null
          channel_name: string
          created_at?: string
          created_by?: string | null
          id?: string
          md_name: string
          note?: string | null
          target_profit?: number | null
          target_revenue?: number | null
          updated_at?: string
          year_month: string
        }
        Update: {
          actual_profit?: number | null
          actual_revenue?: number | null
          channel_name?: string
          created_at?: string
          created_by?: string | null
          id?: string
          md_name?: string
          note?: string | null
          target_profit?: number | null
          target_revenue?: number | null
          updated_at?: string
          year_month?: string
        }
        Relationships: []
      }
      sales_channels: {
        Row: {
          created_at: string
          created_by: string | null
          default_md_id: string | null
          id: string
          is_active: boolean
          name: string
          note: string | null
          type: Database["public"]["Enums"]["channel_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          default_md_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          note?: string | null
          type?: Database["public"]["Enums"]["channel_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          default_md_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          note?: string | null
          type?: Database["public"]["Enums"]["channel_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_channels_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_channels_default_md_id_fkey"
            columns: ["default_md_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_data: {
        Row: {
          created_at: string
          id: string
          month: string
          orders: number
          platform: string
          revenue: number
          roas: number
          target: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          orders?: number
          platform: string
          revenue?: number
          roas?: number
          target?: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          orders?: number
          platform?: string
          revenue?: number
          roas?: number
          target?: number
        }
        Relationships: []
      }
      sales_md_targets: {
        Row: {
          channel_count: number | null
          created_at: string
          created_by: string | null
          growth_rate: number | null
          id: string
          md_name: string
          note: string | null
          target_profit: number
          target_revenue: number
          updated_at: string
          year_month: string
        }
        ComputedFields: never
        Insert: {
          channel_count?: number | null
          created_at?: string
          created_by?: string | null
          growth_rate?: number | null
          id?: string
          md_name: string
          note?: string | null
          target_profit?: number
          target_revenue?: number
          updated_at?: string
          year_month: string
        }
        Update: {
          channel_count?: number | null
          created_at?: string
          created_by?: string | null
          growth_rate?: number | null
          id?: string
          md_name?: string
          note?: string | null
          target_profit?: number
          target_revenue?: number
          updated_at?: string
          year_month?: string
        }
        Relationships: []
      }
      stock_alert_shipments: {
        Row: {
          alert_id: string
          created_at: string
          created_by: string
          id: string
          note: string | null
          qty: number
          ship_date: string
        }
        ComputedFields: never
        Insert: {
          alert_id: string
          created_at?: string
          created_by: string
          id?: string
          note?: string | null
          qty: number
          ship_date?: string
        }
        Update: {
          alert_id?: string
          created_at?: string
          created_by?: string
          id?: string
          note?: string | null
          qty?: number
          ship_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_alert_shipments_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "stock_urgent_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_alert_shipments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_urgent_alerts: {
        Row: {
          created_at: string
          created_by: string
          expiry_date: string | null
          id: string
          incentive_note: string | null
          message: string | null
          notice_id: string | null
          product_name: string
          resolved_at: string | null
          sales_channel: string | null
          status: string
          stock_qty: number | null
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expiry_date?: string | null
          id?: string
          incentive_note?: string | null
          message?: string | null
          notice_id?: string | null
          product_name: string
          resolved_at?: string | null
          sales_channel?: string | null
          status?: string
          stock_qty?: number | null
          updated_at?: string
          urgency?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expiry_date?: string | null
          id?: string
          incentive_note?: string | null
          message?: string | null
          notice_id?: string | null
          product_name?: string
          resolved_at?: string | null
          sales_channel?: string | null
          status?: string
          stock_qty?: number | null
          updated_at?: string
          urgency?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_urgent_alerts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_urgent_alerts_notice_id_fkey"
            columns: ["notice_id"]
            isOneToOne: false
            referencedRelation: "notices"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_options: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          option_text: string
          sort_order: number
          survey_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          option_text: string
          sort_order?: number
          survey_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          option_text?: string
          sort_order?: number
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_options_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_votes: {
        Row: {
          created_at: string
          id: string
          option_id: string
          survey_id: string
          voter_token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          survey_id: string
          voter_token: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          survey_id?: string
          voter_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "survey_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "survey_votes_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          description_image_urls: string[] | null
          expires_at: string | null
          id: string
          is_active: boolean
          share_token: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          description_image_urls?: string[] | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          share_token?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          description_image_urls?: string[] | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          share_token?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "surveys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_categories: {
        Row: {
          color: string
          created_at: string
          icon: string | null
          id: string
          name: string
          sort_order: number
          system_slug: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          sort_order?: number
          system_slug?: string | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          sort_order?: number
          system_slug?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      task_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          mentioned_user_ids: string[] | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[] | null
          task_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mentioned_user_ids?: string[] | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_history: {
        Row: {
          created_at: string
          field_name: string
          id: string
          new_value: string | null
          old_value: string | null
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_name: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          field_name?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_history_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_links: {
        Row: {
          created_at: string
          id: string
          source_task_id: string
          target_task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          source_task_id: string
          target_task_id: string
        }
        Update: {
          created_at?: string
          id?: string
          source_task_id?: string
          target_task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_links_source_task_id_fkey"
            columns: ["source_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_target_task_id_fkey"
            columns: ["target_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_templates: {
        Row: {
          assignee_id: string | null
          category_id: string | null
          created_at: string
          created_by: string
          description: string | null
          due_offset_days: number
          id: string
          is_active: boolean
          last_generated_date: string | null
          month_day: number | null
          name: string
          priority: Database["public"]["Enums"]["task_priority"]
          project_name: string | null
          recurrence: string
          tags: string[] | null
          title: string
          updated_at: string
          weekdays: number[] | null
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_offset_days?: number
          id?: string
          is_active?: boolean
          last_generated_date?: string | null
          month_day?: number | null
          name: string
          priority?: Database["public"]["Enums"]["task_priority"]
          project_name?: string | null
          recurrence?: string
          tags?: string[] | null
          title: string
          updated_at?: string
          weekdays?: number[] | null
        }
        Update: {
          assignee_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_offset_days?: number
          id?: string
          is_active?: boolean
          last_generated_date?: string | null
          month_day?: number | null
          name?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          project_name?: string | null
          recurrence?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          weekdays?: number[] | null
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_templates_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string | null
          attachments: string[] | null
          category_id: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          is_design_request: boolean
          key_story: string | null
          meeting_id: string | null
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          project_name: string | null
          promotion_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["task_status"]
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          attachments?: string[] | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_design_request?: boolean
          key_story?: string | null
          meeting_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_name?: string | null
          promotion_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          attachments?: string[] | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          is_design_request?: boolean
          key_story?: string | null
          meeting_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_name?: string | null
          promotion_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "task_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotion_conflicts"
            referencedColumns: ["promotion_id"]
          },
          {
            foreignKeyName: "tasks_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_sales_meetings: {
        Row: {
          ai_summary: string | null
          attendees: string | null
          channel_review: string | null
          checklist: Json | null
          created_at: string
          created_by: string | null
          event_review: string | null
          highlights: Json | null
          id: string
          inventory_review: string | null
          marketing_review: string | null
          md_review: string | null
          meeting_date: string
          season_calendar: Json | null
          source_file_id: string | null
          title: string | null
          updated_at: string
          weather_note: string | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          attendees?: string | null
          channel_review?: string | null
          checklist?: Json | null
          created_at?: string
          created_by?: string | null
          event_review?: string | null
          highlights?: Json | null
          id?: string
          inventory_review?: string | null
          marketing_review?: string | null
          md_review?: string | null
          meeting_date: string
          season_calendar?: Json | null
          source_file_id?: string | null
          title?: string | null
          updated_at?: string
          weather_note?: string | null
        }
        Update: {
          ai_summary?: string | null
          attendees?: string | null
          channel_review?: string | null
          checklist?: Json | null
          created_at?: string
          created_by?: string | null
          event_review?: string | null
          highlights?: Json | null
          id?: string
          inventory_review?: string | null
          marketing_review?: string | null
          md_review?: string | null
          meeting_date?: string
          season_calendar?: Json | null
          source_file_id?: string | null
          title?: string | null
          updated_at?: string
          weather_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "weekly_sales_meetings_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "asset_files"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      promotion_conflicts: {
        Row: {
          cheaper_overlap_count: number | null
          policy_max: number | null
          policy_min: number | null
          policy_violation: string | null
          promotion_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sales_md_summary: {
        Row: {
          actual_profit: number | null
          actual_revenue: number | null
          channel_count: number | null
          growth_rate: number | null
          md_name: string | null
          profit_achievement_pct: number | null
          profit_rate_pct: number | null
          revenue_achievement_pct: number | null
          target_profit: number | null
          target_revenue: number | null
          year_month: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      approval_meta: {
        Args: { _approval_id: string }
        Returns: {
          current_approver_id: string
          requester_id: string
        }[]
      }
      broadcast_project_conditions: {
        Args: Record<PropertyKey, never>
        Returns: {
          conditions: string
          id: string
        }[]
      }
      broadcast_project_is_visible: {
        Args: { _project_id: string }
        Returns: boolean
      }
      calculate_leave_grant: {
        Args: { _profile_id: string; _today?: string }
        Returns: undefined
      }
      can_cast_survey_vote: {
        Args: { _option_id: string; _survey_id: string }
        Returns: boolean
      }
      can_read_expense: {
        Args: { _confidential: boolean; _submitter: string; _viewers: string[] }
        Returns: boolean
      }
      can_read_expense_receipt: { Args: { _path: string }; Returns: boolean }
      can_view_approval: {
        Args: { _approval_id: string; _user_id: string }
        Returns: boolean
      }
      copy_broadcast_project: {
        Args: { _doc_ids?: string[]; _project: Json; _source_id: string }
        Returns: Json
      }
      get_public_survey: { Args: { _token: string }; Returns: Json }
      global_search: {
        Args: { _q: string }
        Returns: {
          created_at: string
          id: string
          kind: string
          subtitle: string
          title: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_broadcast_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_sales_admin: { Args: { _uid: string }; Returns: boolean }
      is_step_approver: {
        Args: { _approval_id: string; _user_id: string }
        Returns: boolean
      }
      leave_type_label: {
        Args: { t: Database["public"]["Enums"]["leave_type"] }
        Returns: string
      }
      manage_staff_leave: {
        Args: { _action: string; _expected_status: string; _request_id: string }
        Returns: undefined
      }
      profile_is_director: { Args: { _profile_id: string }; Returns: boolean }
      recalc_leave_grant: {
        Args: { _profile_id: string; _today?: string }
        Returns: undefined
      }
      run_monthly_leave_grant: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      send_notifications: {
        Args: {
          _message: string
          _related_id?: string
          _title: string
          _type?: string
          _user_ids: string[]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "ceo"
        | "general_director"
        | "deputy_gm"
        | "md"
        | "designer"
        | "staff"
        | "assistant_manager"
        | "managing_director"
      approval_status: "pending" | "approved" | "rejected"
      approval_type: "document" | "expense" | "project" | "leave" | "trip"
      channel_type: "online" | "offline"
      expense_category: "샘플링" | "마케팅" | "일반" | "출장" | "장비"
      expense_status: "Pending" | "Approved" | "Reimbursed" | "Rejected"
      leave_status: "pending" | "approved" | "rejected" | "cancelled"
      leave_type:
        | "annual"
        | "half_day"
        | "summer"
        | "family_event"
        | "sick"
        | "other"
        | "monthly"
      payment_method:
        | "personal"
        | "card"
        | "corporate"
        | "other"
        | "personal_card"
        | "corporate_card"
      presence_status: "working" | "away" | "offline"
      product_category: "의약외품" | "뷰티" | "건강기능식품"
      product_stage:
        | "Planning"
        | "R&D/Sampling"
        | "Design"
        | "Certification"
        | "Production"
        | "Launch"
      project_status: "active" | "on_hold" | "completed"
      promotion_kind:
        | "coupon"
        | "deal"
        | "plan_exhibit"
        | "live"
        | "timesale"
        | "bundle"
        | "other"
      promotion_status: "planned" | "ongoing" | "ended" | "cancelled"
      task_priority: "low" | "medium" | "high" | "urgent"
      task_status: "todo" | "in-progress" | "review" | "done" | "scheduled"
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
    Enums: {
      app_role: [
        "ceo",
        "general_director",
        "deputy_gm",
        "md",
        "designer",
        "staff",
        "assistant_manager",
        "managing_director",
      ],
      approval_status: ["pending", "approved", "rejected"],
      approval_type: ["document", "expense", "project", "leave", "trip"],
      channel_type: ["online", "offline"],
      expense_category: ["샘플링", "마케팅", "일반", "출장", "장비"],
      expense_status: ["Pending", "Approved", "Reimbursed", "Rejected"],
      leave_status: ["pending", "approved", "rejected", "cancelled"],
      leave_type: [
        "annual",
        "half_day",
        "summer",
        "family_event",
        "sick",
        "other",
        "monthly",
      ],
      payment_method: [
        "personal",
        "card",
        "corporate",
        "other",
        "personal_card",
        "corporate_card",
      ],
      presence_status: ["working", "away", "offline"],
      product_category: ["의약외품", "뷰티", "건강기능식품"],
      product_stage: [
        "Planning",
        "R&D/Sampling",
        "Design",
        "Certification",
        "Production",
        "Launch",
      ],
      project_status: ["active", "on_hold", "completed"],
      promotion_kind: [
        "coupon",
        "deal",
        "plan_exhibit",
        "live",
        "timesale",
        "bundle",
        "other",
      ],
      promotion_status: ["planned", "ongoing", "ended", "cancelled"],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: ["todo", "in-progress", "review", "done", "scheduled"],
    },
  },
} as const
