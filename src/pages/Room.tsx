import { useState, useEffect, useRef } from 'react';
import { Clock, Copy, Check } from 'lucide-react';
import { VideoGrid } from '../components/VideoGrid';
import { ControlBar } from '../components/ControlBar';
import { Chat } from '../components/Chat';
import { SessionHistory } from '../components/SessionHistory';
import { WebRTCService } from '../services/webrtcService';
import {
  getRoomByCode,
  joinRoom,
  leaveRoom,
  getActiveParticipants,
  sendChatMessage,
  getChatMessages,
  logSessionEvent,
} from '../services/roomService';
import { supabase, ChatMessage, Participant } from '../lib/supabaseClient';

type RoomProps = {
  roomCode: string;
  userName: string;
  onLeaveRoom?: () => void;
};

type ParticipantState = {
  id: string;
  userName: string;
  stream?: MediaStream;
  isLocal?: boolean;
  isMuted?: boolean;
};

export const Room = ({ roomCode, userName, onLeaveRoom }: RoomProps) => {
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('');
  const [participantId, setParticipantId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<ParticipantState[]>([]);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [chatMessages, setChatMessages] = useState<(ChatMessage & { participants?: { user_name: string } })[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const webrtcServiceRef = useRef<WebRTCService | null>(null);
  const localPeerId = useRef<string>(`peer-${Math.random().toString(36).substring(7)}`);

  useEffect(() => {
    initializeRoom();

    return () => {
      cleanup();
    };
  }, [roomCode]);

  useEffect(() => {
    if (!roomId) return;

    const messagesChannel = supabase
      .channel(`chat:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        async () => {
          const messages = await getChatMessages(roomId);
          setChatMessages(messages);
        }
      )
      .subscribe();

    const participantsChannel = supabase
      .channel(`participants:${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'participants',
          filter: `room_id=eq.${roomId}`,
        },
        async () => {
          const activeParticipants = await getActiveParticipants(roomId);
          await connectToNewPeers(activeParticipants);
        }
      )
      .subscribe();

    return () => {
      messagesChannel.unsubscribe();
      participantsChannel.unsubscribe();
    };
  }, [roomId]);

  const initializeRoom = async () => {
    try {
      const room = await getRoomByCode(roomCode);

      if (!room) {
        setError('Room not found or is no longer active');
        return;
      }

      setRoomId(room.id);
      setRoomName(room.name);

      const webrtcService = new WebRTCService(room.id, localPeerId.current);
      webrtcServiceRef.current = webrtcService;

      const localStream = await webrtcService.initializeLocalStream();

      setParticipants([
        {
          id: 'local',
          userName,
          stream: localStream,
          isLocal: true,
          isMuted: false,
        },
      ]);

      const participant = await joinRoom(room.id, userName, localPeerId.current);
      setParticipantId(participant.id);

      webrtcService.setupSignaling(handleRemoteStream, handlePeerLeft);

      const activeParticipants = await getActiveParticipants(room.id);
      await connectToNewPeers(activeParticipants);

      const messages = await getChatMessages(room.id);
      setChatMessages(messages);
    } catch (err) {
      console.error('Error initializing room:', err);
      setError('Failed to join room. Please check camera/microphone permissions.');
    } finally {
      setLoading(false);
    }
  };

  const connectToNewPeers = async (activeParticipants: Participant[]) => {
    if (!webrtcServiceRef.current) return;

    for (const participant of activeParticipants) {
      if (participant.peer_id && participant.peer_id !== localPeerId.current) {
        const existingPeer = participants.find((p) => p.id === participant.peer_id);
        if (!existingPeer) {
          await webrtcServiceRef.current.connectToPeer(participant.peer_id, handleRemoteStream);
        }
      }
    }
  };

  const handleRemoteStream = (peerId: string, stream: MediaStream) => {
    setParticipants((prev) => {
      const existing = prev.find((p) => p.id === peerId);
      if (existing) {
        return prev.map((p) => (p.id === peerId ? { ...p, stream } : p));
      }
      return [...prev, { id: peerId, userName: 'Participant', stream, isMuted: false }];
    });
  };

  const handlePeerLeft = (peerId: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== peerId));
  };

  const handleToggleAudio = () => {
    if (webrtcServiceRef.current) {
      const newState = !isAudioEnabled;
      webrtcServiceRef.current.toggleAudio(newState);
      setIsAudioEnabled(newState);

      setParticipants((prev) =>
        prev.map((p) => (p.isLocal ? { ...p, isMuted: !newState } : p))
      );
    }
  };

  const handleToggleVideo = () => {
    if (webrtcServiceRef.current) {
      const newState = !isVideoEnabled;
      webrtcServiceRef.current.toggleVideo(newState);
      setIsVideoEnabled(newState);
    }
  };

  const handleToggleScreenShare = async () => {
    if (!webrtcServiceRef.current || !roomId || !participantId) return;

    try {
      if (isScreenSharing) {
        webrtcServiceRef.current.stopScreenShare();
        setIsScreenSharing(false);
        await logSessionEvent(roomId, participantId, 'screen_share_stopped', {});
      } else {
        await webrtcServiceRef.current.startScreenShare();
        setIsScreenSharing(true);
        await logSessionEvent(roomId, participantId, 'screen_share_started', {});
      }
    } catch (error) {
      console.error('Error toggling screen share:', error);
    }
  };

  const handleSendMessage = async (message: string) => {
    if (!roomId || !participantId) return;

    try {
      await sendChatMessage(roomId, participantId, message);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const handleLeave = async () => {
    if (roomId && participantId) {
      await leaveRoom(participantId, roomId);
    }
    cleanup();
    if (onLeaveRoom) {
      onLeaveRoom();
    }
  };

  const cleanup = () => {
    if (webrtcServiceRef.current) {
      webrtcServiceRef.current.broadcastPeerLeft();
      webrtcServiceRef.current.cleanup();
    }
  };

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-white text-lg">Joining room...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="bg-red-500 rounded-full p-4 inline-block mb-4">
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-white text-2xl font-bold mb-2">Unable to Join</h2>
          <p className="text-slate-400 mb-6">{error}</p>
          <button
            onClick={() => onLeaveRoom?.()}
            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-slate-900 pb-24">
      <div className="fixed top-0 left-0 right-0 bg-slate-900/95 backdrop-blur-sm border-b border-slate-700 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">{roomName}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm text-slate-400">Room Code:</span>
              <button
                onClick={copyRoomCode}
                className="flex items-center gap-2 px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <code className="text-blue-400 font-mono">{roomCode}</code>
                {copied ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <Copy className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          <button
            onClick={() => setShowHistory(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors"
          >
            <Clock className="w-4 h-4" />
            <span>History</span>
          </button>
        </div>
      </div>

      <div className={`pt-24 h-screen ${isChatOpen ? 'mr-96' : ''}`}>
        <VideoGrid participants={participants} />
      </div>

      <ControlBar
        isAudioEnabled={isAudioEnabled}
        isVideoEnabled={isVideoEnabled}
        isScreenSharing={isScreenSharing}
        onToggleAudio={handleToggleAudio}
        onToggleVideo={handleToggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        onToggleChat={() => setIsChatOpen(!isChatOpen)}
        onLeave={handleLeave}
      />

      {isChatOpen && (
        <Chat
          messages={chatMessages}
          onSendMessage={handleSendMessage}
          onClose={() => setIsChatOpen(false)}
          currentUserName={userName}
        />
      )}

      {showHistory && roomId && (
        <SessionHistory roomId={roomId} onClose={() => setShowHistory(false)} />
      )}
    </div>
  );
};
