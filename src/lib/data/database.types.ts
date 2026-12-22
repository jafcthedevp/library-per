// Archivo generado con `generate_typescript_types` de Supabase. No editar a mano:
// regenerarlo después de cada migración (ver spec 0002).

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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      books: {
        Row: {
          category: string
          classic_author_born: number | null
          classic_author_died: number | null
          classic_author_name: string | null
          cover_color: string
          created_at: string
          hook: string | null
          id: string
          owner_id: string | null
          position: number
          shelf: Database["public"]["Enums"]["shelf"]
          slug: string
          source_revision: number | null
          source_url: string | null
          status: Database["public"]["Enums"]["book_status"]
          synopsis: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          classic_author_born?: number | null
          classic_author_died?: number | null
          classic_author_name?: string | null
          cover_color: string
          created_at?: string
          hook?: string | null
          id?: string
          owner_id?: string | null
          position: number
          shelf: Database["public"]["Enums"]["shelf"]
          slug: string
          source_revision?: number | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          synopsis: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          classic_author_born?: number | null
          classic_author_died?: number | null
          classic_author_name?: string | null
          cover_color?: string
          created_at?: string
          hook?: string | null
          id?: string
          owner_id?: string | null
          position?: number
          shelf?: Database["public"]["Enums"]["shelf"]
          slug?: string
          source_revision?: number | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["book_status"]
          synopsis?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "books_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chapter_drafts: {
        Row: {
          blocks: NonNullable<Json>
          chapter_id: string
          title: string
          updated_at: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          blocks: NonNullable<Json>
          chapter_id: string
          title: string
          updated_at?: string
          word_count?: never
        }
        Update: {
          blocks?: NonNullable<Json>
          chapter_id?: string
          title?: string
          updated_at?: string
          word_count?: never
        }
        Relationships: [
          {
            foreignKeyName: "chapter_drafts_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: true
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      chapters: {
        Row: {
          blocks: NonNullable<Json>
          book_id: string
          created_at: string
          id: string
          number: number
          published_at: string | null
          status: Database["public"]["Enums"]["chapter_status"]
          title: string
          updated_at: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          book_id: string
          created_at?: string
          id?: string
          number: number
          published_at?: string | null
          status?: Database["public"]["Enums"]["chapter_status"]
          title: string
          updated_at?: string
          word_count?: never
        }
        Update: {
          blocks?: NonNullable<Json>
          book_id?: string
          created_at?: string
          id?: string
          number?: number
          published_at?: string | null
          status?: Database["public"]["Enums"]["chapter_status"]
          title?: string
          updated_at?: string
          word_count?: never
        }
        Relationships: [
          {
            foreignKeyName: "chapters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          book_id: string | null
          chapter_id: string | null
          citation_chapter_id: string | null
          citation_text: string | null
          created_at: string
          edited_at: string | null
          hidden_at: string | null
          id: string
          parent_id: string | null
          pinned: boolean
          quote_id: string | null
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          book_id?: string | null
          chapter_id?: string | null
          citation_chapter_id?: string | null
          citation_text?: string | null
          created_at?: string
          edited_at?: string | null
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          pinned?: boolean
          quote_id?: string | null
          thread_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          book_id?: string | null
          chapter_id?: string | null
          citation_chapter_id?: string | null
          citation_text?: string | null
          created_at?: string
          edited_at?: string | null
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          pinned?: boolean
          quote_id?: string | null
          thread_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_citation_chapter_id_fkey"
            columns: ["citation_chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "threads"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id?: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      muted_accounts: {
        Row: {
          created_at: string
          muted_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          muted_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          muted_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "muted_accounts_muted_id_fkey"
            columns: ["muted_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "muted_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_contacts: {
        Row: {
          phone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          phone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          bio: string | null
          created_at: string
          display_name: string
          id: string
          initials: string
          name_chosen: boolean
          role: Database["public"]["Enums"]["user_role"]
          username: string | null
          username_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          display_name: string
          id: string
          initials: string
          name_chosen?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          username?: string | null
          username_changed_at?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          initials?: string
          name_chosen?: boolean
          role?: Database["public"]["Enums"]["user_role"]
          username?: string | null
          username_changed_at?: string | null
        }
        Relationships: []
      }
      quote_dismissals: {
        Row: {
          created_at: string
          quote_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          quote_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          quote_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_dismissals_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_dismissals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_likes: {
        Row: {
          created_at: string
          quote_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          quote_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          quote_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_likes_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          chapter_id: string
          color: string
          created_at: string
          feed_position: number | null
          hidden_at: string | null
          id: string
          missing_since: string | null
          note: string | null
          owner_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          chapter_id: string
          color?: string
          created_at?: string
          feed_position?: number | null
          hidden_at?: string | null
          id?: string
          missing_since?: string | null
          note?: string | null
          owner_id: string
          text: string
        }
        Update: {
          chapter_id?: string
          color?: string
          created_at?: string
          feed_position?: number | null
          hidden_at?: string | null
          id?: string
          missing_since?: string | null
          note?: string | null
          owner_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          book_id: string | null
          chapter_id: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["reaction_kind"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id?: string | null
          chapter_id?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["reaction_kind"]
          user_id?: string
        }
        Update: {
          book_id?: string | null
          chapter_id?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["reaction_kind"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reader_preferences: {
        Row: {
          favorite_categories: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          favorite_categories?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          favorite_categories?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          comment_id: string | null
          created_at: string
          id: string
          quote_id: string | null
          reason: string | null
          reporter_id: string
          thread_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          id?: string
          quote_id?: string | null
          reason?: string | null
          reporter_id?: string
          thread_id?: string | null
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          id?: string
          quote_id?: string | null
          reason?: string | null
          reporter_id?: string
          thread_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "threads"
            referencedColumns: ["id"]
          },
        ]
      }
      threads: {
        Row: {
          body: string
          book_id: string
          created_at: string
          edited_at: string | null
          hidden_at: string | null
          id: string
          opened_by: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          body: string
          book_id: string
          created_at?: string
          edited_at?: string | null
          hidden_at?: string | null
          id?: string
          opened_by?: string
          topic: string
        }
        Update: {
          body?: string
          book_id?: string
          created_at?: string
          edited_at?: string | null
          hidden_at?: string | null
          id?: string
          opened_by?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "threads_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threads_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      moderation_queue: {
        Row: {
          body: string | null
          book_slug: string | null
          book_title: string | null
          chapter_number: number | null
          citation_text: string | null
          created_at: string | null
          hidden_at: string | null
          id: string | null
          is_hidden: boolean | null
          is_reply: boolean | null
          kind: string | null
          last_reported_at: string | null
          note: string | null
          place: string | null
          quote_id: string | null
          report_count: number | null
          thread_id: string | null
          thread_topic: string | null
          topic: string | null
          writer_name: string | null
          writer_username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      create_own_book: {
        Args: {
          p_base_slug: string
          p_category: string
          p_cover_color: string
          p_hook: string
          p_synopsis: string
          p_title: string
        }
        Returns: string
      }
      create_own_chapter: { Args: { p_book_slug: string }; Returns: number }
      create_quotes: {
        Args: { p_chapter_id: string; p_texts: string[] }
        Returns: string[]
      }
      feed_for_you: {
        Args: { p_book_id?: string; p_exclude?: string[]; p_limit: number }
        Returns: {
          quote_id: string
          reason: string
          reason_detail: string
          score: number
        }[]
      }
      following_quotes: {
        Args: { p_before?: string; p_before_id?: string; p_limit: number }
        Returns: {
          chapter_id: string
          color: string
          created_at: string
          feed_position: number | null
          hidden_at: string | null
          id: string
          missing_since: string | null
          note: string | null
          owner_id: string
          text: string
        }[]
        SetofOptions: {
          from: "*"
          to: "quotes"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      login_email: { Args: { p_username: string }; Returns: string }
      publish_chapter: {
        Args: { p_chapter_id: string; p_expected_updated_at?: string }
        Returns: string
      }
      publish_quote: {
        Args: {
          p_chapter_id: string
          p_color: string
          p_note?: string
          p_text: string
        }
        Returns: string
      }
      reaction_counts: {
        Args: { book_slug: string }
        Returns: {
          kind: Database["public"]["Enums"]["reaction_kind"]
          total: number
        }[]
      }
      save_chapter: {
        Args: {
          p_blocks: Json
          p_chapter_id: string
          p_expected_updated_at: string
          p_title: string
        }
        Returns: string
      }
    }
    Enums: {
      book_status: "en-curso" | "completo"
      chapter_status: "publicado" | "borrador"
      reaction_kind: "Me encantó" | "Me hizo reír" | "Me dejó pensando"
      shelf: "mine" | "classics"
      user_role: "reader" | "author"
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
      book_status: ["en-curso", "completo"],
      chapter_status: ["publicado", "borrador"],
      reaction_kind: ["Me encantó", "Me hizo reír", "Me dejó pensando"],
      shelf: ["mine", "classics"],
      user_role: ["reader", "author"],
    },
  },
} as const
