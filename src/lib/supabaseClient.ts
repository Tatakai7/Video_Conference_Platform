import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Room = {
  id: string;
  name: string;
  room_code: string;
  created_by: string | null;
  is_active: boolean;
  created_at: string;
  ended_at: string | null;
};

export type Participant = {
  id: string;
  room_id: string;
  user_name: string;
  joined_at: string;
  left_at: string | null;
  is_connected: boolean;
  peer_id: string | null;
};

export type ChatMessage = {
  id: string;
  room_id: string;
  participant_id: string;
  message: string;
  created_at: string;
};

export type SessionEvent = {
  id: string;
  room_id: string;
  participant_id: string | null;
  event_type: string;
  event_data: Record<string, unknown>;
  created_at: string;
};
