/** Supabase `public` schema — table names should match your database. */
export interface Database {
  public: {
    Tables: {
      habits: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          category: string | null
          category_color: string
          reminder_enabled: boolean
          reminder_time: string | null
          archived_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          category?: string | null
          category_color?: string
          reminder_enabled?: boolean
          reminder_time?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          category?: string | null
          category_color?: string
          reminder_enabled?: boolean
          reminder_time?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          id: string
          habit_id: string
          date: string
          completed: boolean
          created_at: string
        }
        Insert: {
          id?: string
          habit_id: string
          date: string
          completed: boolean
          created_at?: string
        }
        Update: {
          id?: string
          habit_id?: string
          date?: string
          completed?: boolean
          created_at?: string
        }
        Relationships: []
      }
      habit_notes: {
        Row: {
          id: string
          habit_id: string
          date: string
          note: string
          created_at: string
        }
        Insert: {
          id?: string
          habit_id: string
          date: string
          note: string
          created_at?: string
        }
        Update: {
          id?: string
          habit_id?: string
          date?: string
          note?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
  }
}

export type Habit = Database['public']['Tables']['habits']['Row']
export type HabitLog = Database['public']['Tables']['habit_logs']['Row']
export type HabitNote = Database['public']['Tables']['habit_notes']['Row']

export interface HabitWithStats extends Habit {
  currentStreak: number
  longestStreak: number
  completionThisMonth: number
}

export type { Session, User } from '@supabase/supabase-js'
