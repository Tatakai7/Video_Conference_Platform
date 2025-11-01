import { supabase } from '../lib/supabaseClient';

export const generateRoomCode = (): string => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

export const createRoom = async (name: string, createdBy?: string) => {
  const roomCode = generateRoomCode();

  const { data, error } = await supabase
    .from('rooms')
    .insert({
      name,
      room_code: roomCode,
      created_by: createdBy || null,
      is_active: true,
    })
    .select()
    .single();

  if (error) throw error;

  await logSessionEvent(data.id, null, 'room_created', { room_name: name });

  return data;
};

export const getRoomByCode = async (roomCode: string) => {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('room_code', roomCode.toUpperCase())
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const endRoom = async (roomId: string) => {
  const { error } = await supabase
    .from('rooms')
    .update({ is_active: false, ended_at: new Date().toISOString() })
    .eq('id', roomId);

  if (error) throw error;

  await logSessionEvent(roomId, null, 'room_ended', {});
};

export const joinRoom = async (roomId: string, userName: string, peerId: string) => {
  const { data, error } = await supabase
    .from('participants')
    .insert({
      room_id: roomId,
      user_name: userName,
      peer_id: peerId,
      is_connected: true,
    })
    .select()
    .single();

  if (error) throw error;

  await logSessionEvent(roomId, data.id, 'participant_joined', { user_name: userName });

  return data;
};

export const leaveRoom = async (participantId: string, roomId: string) => {
  const { error } = await supabase
    .from('participants')
    .update({ is_connected: false, left_at: new Date().toISOString() })
    .eq('id', participantId);

  if (error) throw error;

  await logSessionEvent(roomId, participantId, 'participant_left', {});
};

export const getActiveParticipants = async (roomId: string) => {
  const { data, error } = await supabase
    .from('participants')
    .select('*')
    .eq('room_id', roomId)
    .eq('is_connected', true)
    .order('joined_at', { ascending: true });

  if (error) throw error;
  return data;
};

export const sendChatMessage = async (roomId: string, participantId: string, message: string) => {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      room_id: roomId,
      participant_id: participantId,
      message,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getChatMessages = async (roomId: string) => {
  const { data, error } = await supabase
    .from('chat_messages')
    .select(`
      *,
      participants (
        user_name
      )
    `)
    .eq('room_id', roomId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data;
};

export const logSessionEvent = async (
  roomId: string,
  participantId: string | null,
  eventType: string,
  eventData: Record<string, unknown>
) => {
  await supabase
    .from('session_events')
    .insert({
      room_id: roomId,
      participant_id: participantId,
      event_type: eventType,
      event_data: eventData,
    });
};

export const getSessionHistory = async (roomId: string) => {
  const { data, error } = await supabase
    .from('session_events')
    .select(`
      *,
      participants (
        user_name
      )
    `)
    .eq('room_id', roomId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
};
