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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action_type: string
          created_at: string
          details: string | null
          id: string
          new_value: string | null
          old_value: string | null
          performed_by: string
          target_user_id: string
          target_username: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          details?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          performed_by: string
          target_user_id: string
          target_username?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          details?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          performed_by?: string
          target_user_id?: string
          target_username?: string | null
        }
        Relationships: []
      }
      auction_bids: {
        Row: {
          auction_id: string
          bid_amount: number
          booster_bot_user_id: string
          created_at: string
          id: string
          message: string | null
        }
        ComputedFields: never
        Insert: {
          auction_id: string
          bid_amount: number
          booster_bot_user_id: string
          created_at?: string
          id?: string
          message?: string | null
        }
        Update: {
          auction_id?: string
          bid_amount?: number
          booster_bot_user_id?: string
          created_at?: string
          id?: string
          message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auction_bids_auction_id_fkey"
            columns: ["auction_id"]
            isOneToOne: false
            referencedRelation: "auctions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_bids_booster_bot_user_id_fkey"
            columns: ["booster_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      auctions: {
        Row: {
          created_at: string
          current_bid: number | null
          ends_at: string
          id: string
          min_bid: number
          order_id: string | null
          starts_at: string
          status: string
          type: string
          updated_at: string
          winning_booster_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_bid?: number | null
          ends_at: string
          id?: string
          min_bid?: number
          order_id?: string | null
          starts_at?: string
          status?: string
          type?: string
          updated_at?: string
          winning_booster_id?: string | null
        }
        Update: {
          created_at?: string
          current_bid?: number | null
          ends_at?: string
          id?: string
          min_bid?: number
          order_id?: string | null
          starts_at?: string
          status?: string
          type?: string
          updated_at?: string
          winning_booster_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auctions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auctions_winning_booster_id_fkey"
            columns: ["winning_booster_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      booster_games: {
        Row: {
          bot_user_id: string
          created_at: string
          game_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          bot_user_id: string
          created_at?: string
          game_id: string
          id?: string
        }
        Update: {
          bot_user_id?: string
          created_at?: string
          game_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booster_games_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booster_games_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      booster_gamification: {
        Row: {
          badge: string
          bot_user_id: string
          created_at: string
          id: string
          level: number
          monthly_xp: number
          streak_days: number
          total_earnings: number
          total_orders_completed: number
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          badge?: string
          bot_user_id: string
          created_at?: string
          id?: string
          level?: number
          monthly_xp?: number
          streak_days?: number
          total_earnings?: number
          total_orders_completed?: number
          updated_at?: string
          xp?: number
        }
        Update: {
          badge?: string
          bot_user_id?: string
          created_at?: string
          id?: string
          level?: number
          monthly_xp?: number
          streak_days?: number
          total_earnings?: number
          total_orders_completed?: number
          updated_at?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "booster_gamification_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: true
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      booster_ratings: {
        Row: {
          booster_bot_user_id: string
          client_bot_user_id: string
          comment: string | null
          created_at: string
          id: string
          order_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          booster_bot_user_id: string
          client_bot_user_id: string
          comment?: string | null
          created_at?: string
          id?: string
          order_id: string
          rating: number
        }
        Update: {
          booster_bot_user_id?: string
          client_bot_user_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          order_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "booster_ratings_booster_bot_user_id_fkey"
            columns: ["booster_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booster_ratings_client_bot_user_id_fkey"
            columns: ["client_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booster_ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_user_states: {
        Row: {
          chat_id: number
          state: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          state?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          chat_id?: number
          state?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      bot_users: {
        Row: {
          created_at: string
          first_name: string | null
          id: string
          is_blocked: boolean
          last_name: string | null
          linked_auth_user_id: string | null
          telegram_id: number
          type_changes_count: number
          updated_at: string
          user_type: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name?: string | null
          id?: string
          is_blocked?: boolean
          last_name?: string | null
          linked_auth_user_id?: string | null
          telegram_id: number
          type_changes_count?: number
          updated_at?: string
          user_type?: string
          username?: string | null
        }
        Update: {
          created_at?: string
          first_name?: string | null
          id?: string
          is_blocked?: boolean
          last_name?: string | null
          linked_auth_user_id?: string | null
          telegram_id?: number
          type_changes_count?: number
          updated_at?: string
          user_type?: string
          username?: string | null
        }
        Relationships: []
      }
      broadcasts: {
        Row: {
          created_at: string
          id: string
          message: string
          sent_count: number
          status: string
          total_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          sent_count?: number
          status?: string
          total_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          sent_count?: number
          status?: string
          total_count?: number
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          room_id: string
          sender_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          room_id: string
          sender_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          room_id?: string
          sender_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_rooms: {
        Row: {
          assigned_user_id: string | null
          client_user_id: string
          created_at: string
          id: string
          order_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_id?: string | null
          client_user_id: string
          created_at?: string
          id?: string
          order_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          assigned_user_id?: string | null
          client_user_id?: string
          created_at?: string
          id?: string
          order_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_rooms_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_coupons: {
        Row: {
          code: string
          created_at: string
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_discount_amount: number | null
          max_uses: number | null
          min_order_amount: number
          used_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_order_amount?: number
          used_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          max_uses?: number | null
          min_order_amount?: number
          used_count?: number
        }
        Relationships: []
      }
      discount_tiers: {
        Row: {
          created_at: string
          discount_percentage: number
          id: string
          is_active: boolean
          max_quantity: number | null
          min_quantity: number
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_percentage?: number
          id?: string
          is_active?: boolean
          max_quantity?: number | null
          min_quantity?: number
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          discount_percentage?: number
          id?: string
          is_active?: boolean
          max_quantity?: number | null
          min_quantity?: number
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      disputes: {
        Row: {
          admin_decision: string | null
          created_at: string
          escrow_id: string | null
          evidence: Json | null
          id: string
          order_id: string | null
          reason: string
          reporter_bot_user_id: string
          resolved_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_decision?: string | null
          created_at?: string
          escrow_id?: string | null
          evidence?: Json | null
          id?: string
          order_id?: string | null
          reason: string
          reporter_bot_user_id: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_decision?: string | null
          created_at?: string
          escrow_id?: string | null
          evidence?: Json | null
          id?: string
          order_id?: string | null
          reason?: string
          reporter_bot_user_id?: string
          resolved_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_escrow_id_fkey"
            columns: ["escrow_id"]
            isOneToOne: false
            referencedRelation: "escrow_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disputes_reporter_bot_user_id_fkey"
            columns: ["reporter_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      dynamic_modifiers: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          name_ar: string | null
          percentage_increase: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          name_ar?: string | null
          percentage_increase?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          name_ar?: string | null
          percentage_increase?: number
          sort_order?: number
        }
        Relationships: []
      }
      escrow_transactions: {
        Row: {
          account_id: string
          admin_resolution: string | null
          amount: number
          buyer_bot_user_id: string
          commission_amount: number
          commission_rate: number
          created_at: string
          dispute_reason: string | null
          disputed_at: string | null
          id: string
          released_at: string | null
          seller_bot_user_id: string
          seller_payout: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          admin_resolution?: string | null
          amount: number
          buyer_bot_user_id: string
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          dispute_reason?: string | null
          disputed_at?: string | null
          id?: string
          released_at?: string | null
          seller_bot_user_id: string
          seller_payout?: number
          status?: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          admin_resolution?: string | null
          amount?: number
          buyer_bot_user_id?: string
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          dispute_reason?: string | null
          disputed_at?: string | null
          id?: string
          released_at?: string | null
          seller_bot_user_id?: string
          seller_payout?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escrow_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "marketplace_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escrow_transactions_buyer_bot_user_id_fkey"
            columns: ["buyer_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escrow_transactions_seller_bot_user_id_fkey"
            columns: ["seller_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          banner_url: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          banner_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      kyc_verifications: {
        Row: {
          admin_notes: string | null
          bot_user_id: string
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          id_photo_url: string | null
          selfie_photo_url: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          bot_user_id: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          id_photo_url?: string | null
          selfie_photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          bot_user_id?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          id_photo_url?: string | null
          selfie_photo_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kyc_verifications_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: true
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_accounts: {
        Row: {
          account_details: Json | null
          admin_notes: string | null
          buyer_bot_user_id: string | null
          created_at: string
          description: string | null
          game_id: string
          id: string
          images: Json | null
          is_featured: boolean
          price: number
          seller_bot_user_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_details?: Json | null
          admin_notes?: string | null
          buyer_bot_user_id?: string | null
          created_at?: string
          description?: string | null
          game_id: string
          id?: string
          images?: Json | null
          is_featured?: boolean
          price?: number
          seller_bot_user_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          account_details?: Json | null
          admin_notes?: string | null
          buyer_bot_user_id?: string | null
          created_at?: string
          description?: string | null
          game_id?: string
          id?: string
          images?: Json | null
          is_featured?: boolean
          price?: number
          seller_bot_user_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_accounts_buyer_bot_user_id_fkey"
            columns: ["buyer_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_accounts_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_accounts_seller_bot_user_id_fkey"
            columns: ["seller_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          assigned_booster_id: string | null
          base_amount: number
          booster_profit: number
          bot_user_id: string
          commission_amount: number
          commission_rate: number
          coupon_code: string | null
          coupon_discount: number
          created_at: string
          estimated_hours: number | null
          final_price: number
          quantity_discount_percentage: number
          quantity_discount_amount: number
          referral_commission_rate: number
          referral_commission_amount: number
          guest_contact: string | null
          guest_name: string | null
          id: string
          notes: string | null
          package_id: string
          payment_method_id: string | null
          payment_proof_url: string | null
          quantity: number
          referred_by_bot_user_id: string | null
          selected_modifiers: Json | null
          service_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_booster_id?: string | null
          base_amount?: number
          booster_profit?: number
          bot_user_id: string
          commission_amount?: number
          commission_rate?: number
          coupon_code?: string | null
          coupon_discount?: number
          created_at?: string
          estimated_hours?: number | null
          final_price?: number
          quantity_discount_percentage?: number
          quantity_discount_amount?: number
          referral_commission_rate?: number
          referral_commission_amount?: number
          guest_contact?: string | null
          guest_name?: string | null
          id?: string
          notes?: string | null
          package_id: string
          payment_method_id?: string | null
          payment_proof_url?: string | null
          quantity?: number
          referred_by_bot_user_id?: string | null
          selected_modifiers?: Json | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_booster_id?: string | null
          base_amount?: number
          booster_profit?: number
          bot_user_id?: string
          commission_amount?: number
          commission_rate?: number
          coupon_code?: string | null
          coupon_discount?: number
          created_at?: string
          estimated_hours?: number | null
          final_price?: number
          quantity_discount_percentage?: number
          quantity_discount_amount?: number
          referral_commission_rate?: number
          referral_commission_amount?: number
          guest_contact?: string | null
          guest_name?: string | null
          id?: string
          notes?: string | null
          package_id?: string
          payment_method_id?: string | null
          payment_proof_url?: string | null
          quantity?: number
          referred_by_bot_user_id?: string | null
          selected_modifiers?: Json | null
          service_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_assigned_booster_id_fkey"
            columns: ["assigned_booster_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_referred_by_bot_user_id_fkey"
            columns: ["referred_by_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          created_at: string
          description: string | null
          game_id: string
          id: string
          is_active: boolean
          name: string
          price: number
          service_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          game_id: string
          id?: string
          is_active?: boolean
          name: string
          price?: number
          service_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          game_id?: string
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          service_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packages_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          icon: string | null
          id: string
          instructions: string | null
          instructions_ar: string | null
          is_active: boolean
          name: string
          name_ar: string
          sort_order: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          icon?: string | null
          id?: string
          instructions?: string | null
          instructions_ar?: string | null
          is_active?: boolean
          name: string
          name_ar: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          icon?: string | null
          id?: string
          instructions?: string | null
          instructions_ar?: string | null
          is_active?: boolean
          name?: string
          name_ar?: string
          sort_order?: number
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      role_applications: {
        Row: {
          additional_answers: Json
          availability: string | null
          created_at: string
          experience_summary: string
          experience_years: number
          id: string
          portfolio_urls: string[]
          requested_role: Database["public"]["Enums"]["app_role"]
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_note: string | null
          site_verification_code: string
          skill_level: string
          skills: string[]
          social_links: Json
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          additional_answers?: Json
          availability?: string | null
          created_at?: string
          experience_summary: string
          experience_years?: number
          id?: string
          portfolio_urls?: string[]
          requested_role: Database["public"]["Enums"]["app_role"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          site_verification_code?: string
          skill_level: string
          skills?: string[]
          social_links?: Json
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_answers?: Json
          availability?: string | null
          created_at?: string
          experience_summary?: string
          experience_years?: number
          id?: string
          portfolio_urls?: string[]
          requested_role?: Database["public"]["Enums"]["app_role"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_note?: string | null
          site_verification_code?: string
          skill_level?: string
          skills?: string[]
          social_links?: Json
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      role_application_evidence: {
        Row: {
          application_id: string
          content_type: string
          created_at: string
          description: string | null
          evidence_type: string
          file_name: string
          file_size_bytes: number
          game_id: string | null
          id: string
          object_path: string
          retention_until: string | null
          user_id: string
        }
        Insert: {
          application_id: string
          content_type: string
          created_at?: string
          description?: string | null
          evidence_type?: string
          file_name: string
          file_size_bytes: number
          game_id?: string | null
          id?: string
          object_path: string
          retention_until?: string | null
          user_id: string
        }
        Update: {
          application_id?: string
          content_type?: string
          created_at?: string
          description?: string | null
          evidence_type?: string
          file_name?: string
          file_size_bytes?: number
          game_id?: string | null
          id?: string
          object_path?: string
          retention_until?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_application_evidence_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "role_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_application_evidence_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      role_application_games: {
        Row: {
          account_identifier: string
          account_level: string | null
          account_notes: string | null
          account_region: string | null
          application_id: string
          created_at: string
          game_id: string
          id: string
          user_id: string
        }
        Insert: {
          account_identifier: string
          account_level?: string | null
          account_notes?: string | null
          account_region?: string | null
          application_id: string
          created_at?: string
          game_id: string
          id?: string
          user_id: string
        }
        Update: {
          account_identifier?: string
          account_level?: string | null
          account_notes?: string | null
          account_region?: string | null
          application_id?: string
          created_at?: string
          game_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_application_games_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "role_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_application_games_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          bot_user_id: string
          code: string
          commission_rate: number
          created_at: string
          id: string
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          bot_user_id: string
          code: string
          commission_rate?: number
          created_at?: string
          id?: string
          is_active?: boolean
        }
        Update: {
          bot_user_id?: string
          code?: string
          commission_rate?: number
          created_at?: string
          id?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "referral_codes_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: true
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_earnings: {
        Row: {
          account_id: string | null
          amount: number
          commission_rate: number
          created_at: string
          id: string
          order_id: string | null
          referrer_bot_user_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount?: number
          commission_rate?: number
          created_at?: string
          id?: string
          order_id?: string | null
          referrer_bot_user_id: string
          source_type?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          commission_rate?: number
          created_at?: string
          id?: string
          order_id?: string | null
          referrer_bot_user_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_earnings_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "marketplace_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_earnings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_earnings_referrer_bot_user_id_fkey"
            columns: ["referrer_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_bot_user_id: string
          referrer_bot_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referred_bot_user_id: string
          referrer_bot_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_bot_user_id?: string
          referrer_bot_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_bot_user_id_fkey"
            columns: ["referred_bot_user_id"]
            isOneToOne: true
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_bot_user_id_fkey"
            columns: ["referrer_bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          base_price: number
          commission_rate: number
          created_at: string
          description: string | null
          difficulty_multiplier: number
          game_id: string
          id: string
          is_active: boolean
          is_dynamic: boolean
          max_price: number | null
          min_price: number
          name: string
          pricing_type: string
          service_type: string
          sort_order: number
          unit_label: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price?: number
          commission_rate?: number
          created_at?: string
          description?: string | null
          difficulty_multiplier?: number
          game_id: string
          id?: string
          is_active?: boolean
          is_dynamic?: boolean
          max_price?: number | null
          min_price?: number
          name: string
          pricing_type?: string
          service_type?: string
          sort_order?: number
          unit_label?: string | null
          updated_at?: string
        }
        Update: {
          base_price?: number
          commission_rate?: number
          created_at?: string
          description?: string | null
          difficulty_multiplier?: number
          game_id?: string
          id?: string
          is_active?: boolean
          is_dynamic?: boolean
          max_price?: number | null
          min_price?: number
          name?: string
          pricing_type?: string
          service_type?: string
          sort_order?: number
          unit_label?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          balance: number
          bot_user_id: string
          created_at: string
          id: string
          pending_withdrawal: number
          total_earned: number
          total_withdrawn: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          bot_user_id: string
          created_at?: string
          id?: string
          pending_withdrawal?: number
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
        }
        Update: {
          balance?: number
          bot_user_id?: string
          created_at?: string
          id?: string
          pending_withdrawal?: number
          total_earned?: number
          total_withdrawn?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: true
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
        ]
      }
      withdraw_requests: {
        Row: {
          admin_note: string | null
          amount: number
          bot_user_id: string
          created_at: string
          id: string
          payment_details: string | null
          payment_method: string | null
          processed_at: string | null
          status: string
          updated_at: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount: number
          bot_user_id: string
          created_at?: string
          id?: string
          payment_details?: string | null
          payment_method?: string | null
          processed_at?: string | null
          status?: string
          updated_at?: string
          wallet_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          bot_user_id?: string
          created_at?: string
          id?: string
          payment_details?: string | null
          payment_method?: string | null
          processed_at?: string | null
          status?: string
          updated_at?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdraw_requests_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: false
            referencedRelation: "bot_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "withdraw_requests_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      confirm_order_completion: {
        Args: {
          _actor_bot_user_id: string
          _order_id: string
          _request_id: string
        }
        Returns: {
          already_processed: boolean
          amount: number
          balance_after?: number
          ledger_entry_id?: string
          order_id: string
          status: string
        }
      }
      create_telegram_link_challenge: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      confirm_order_payment: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string }
        Returns: Json
      }
      create_order_from_bot: {
        Args: {
          _bot_user_id: string
          _coupon_code: string | null
          _notes: string | null
          _payment_method_id: string | null
          _quantity: number
          _request_id: string
          _selected_modifiers: Json
          _service_id: string
        }
        Returns: Json
      }
      admin_assign_order_booster: {
        Args: { _actor_bot_user_id?: string | null; _booster_id: string; _order_id: string }
        Returns: Json
      }
      start_assigned_order: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string }
        Returns: Json
      }
      mark_order_delivered: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string }
        Returns: Json
      }
      confirm_order_receipt: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string }
        Returns: Json
      }
      cancel_unpaid_order: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string; _reason?: string | null }
        Returns: Json
      }
      submit_order_payment_proof: {
        Args: { _actor_bot_user_id?: string | null; _order_id: string; _storage_path: string }
        Returns: Json
      }
      update_order_note: {
        Args: { _actor_bot_user_id?: string | null; _note: string; _order_id: string }
        Returns: Json
      }
      get_booster_assigned_orders: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned_booster_id: string
          booster_profit: number
          bot_user_id: string
          client_first_name: string
          client_telegram_id: number
          client_username: string
          created_at: string
          estimated_hours: number
          game_id: string
          game_name: string
          id: string
          notes: string
          package_id: string
          package_name: string
          quantity: number
          selected_modifiers: Json
          service_id: string
          status: string
          updated_at: string
        }[]
      }
      get_landing_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      process_withdrawal: {
        Args: {
          _admin_note?: string | null
          _decision: string
          _withdrawal_id: string
        }
        Returns: {
          already_processed: boolean
          status: string
          withdrawal_id: string
        }
      }
      request_withdrawal: {
        Args: {
          _amount: number
          _payment_details: string
          _payment_method: string
          _request_id: string
        }
        Returns: {
          already_processed: boolean
          amount: number
          request_id: string
          status: string
          withdrawal_id: string
        }
      }
      get_public_payment_methods: {
        Args: Record<PropertyKey, never>
        Returns: {
          details: Json
          icon: string
          id: string
          instructions: string
          instructions_ar: string
          name: string
          name_ar: string
          sort_order: number
          type: string
        }[]
      }
      get_recent_completed_orders: {
        Args: { _limit?: number }
        Returns: {
          completed_at: string
          final_price: number
          game_name: string
          id: string
          package_name: string
          service_type: string
        }[]
      }
      get_top_boosters_public: {
        Args: { _limit?: number }
        Returns: {
          avg_rating: number
          badge: string
          completed_orders: number
          display_name: string
          id: string
          level: number
          total_ratings: number
        }[]
      }
      guest_create_order: { Args: { _payload: Json }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      validate_coupon: {
        Args: { _base_amount: number; _code: string }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "booster"
        | "client"
        | "seller"
        | "employee"
        | "marketer"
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
        "admin",
        "booster",
        "client",
        "seller",
        "employee",
        "marketer",
      ],
    },
  },
} as const
