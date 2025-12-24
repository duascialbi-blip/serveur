import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    storageKey: 'banking-session',
    storage: {
      getItem: (key) => {
        const item = sessionStorage.getItem(key);
        return item;
      },
      setItem: (key, value) => {
        sessionStorage.setItem(key, value);
      },
      removeItem: (key) => {
        sessionStorage.removeItem(key);
      },
    },
  },
});

export type Database = {
  public: {
    Tables: {
      institutions: {
        Row: {
          id: string;
          name: string;
          bic_code: string;
          country_code: string;
          is_active: boolean;
          created_at: string;
        };
      };
      users: {
        Row: {
          id: string;
          institution_id: string;
          full_name: string;
          email: string;
          role: 'admin' | 'operator' | 'viewer';
          mfa_enabled: boolean;
          last_login: string | null;
          is_active: boolean;
          created_at: string;
        };
      };
      messages: {
        Row: {
          id: string;
          sender_institution_id: string;
          receiver_institution_id: string;
          sender_user_id: string | null;
          message_type: string;
          reference_number: string;
          amount: number | null;
          currency: string;
          message_content: any;
          status: 'pending' | 'sent' | 'received' | 'failed';
          sent_at: string | null;
          received_at: string | null;
          created_at: string;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          user_id: string | null;
          action: string;
          resource_type: string;
          resource_id: string | null;
          ip_address: string | null;
          metadata: any;
          created_at: string;
        };
      };
    };
  };
};
