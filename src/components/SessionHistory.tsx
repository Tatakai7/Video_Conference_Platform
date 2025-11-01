import { useEffect, useState } from 'react';
import { Clock, Users, Activity, X } from 'lucide-react';
import { getSessionHistory } from '../services/roomService';
import { SessionEvent } from '../lib/supabaseClient';

type SessionHistoryProps = {
  roomId: string;
  onClose: () => void;
};

export const SessionHistory = ({ roomId, onClose }: SessionHistoryProps) => {
  const [events, setEvents] = useState<(SessionEvent & { participants?: { user_name: string } })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, [roomId]);

  const loadHistory = async () => {
    try {
      const data = await getSessionHistory(roomId);
      setEvents(data);
    } catch (error) {
      console.error('Error loading session history:', error);
    } finally {
      setLoading(false);
    }
  };

  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case 'room_created':
        return <Activity className="w-4 h-4" />;
      case 'participant_joined':
        return <Users className="w-4 h-4" />;
      case 'participant_left':
        return <Users className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getEventDescription = (event: SessionEvent & { participants?: { user_name: string } }) => {
    const userName = event.participants?.user_name || 'Unknown';
    const eventData = event.event_data as Record<string, string>;

    switch (event.event_type) {
      case 'room_created':
        return `Room "${eventData.room_name}" was created`;
      case 'participant_joined':
        return `${userName} joined the call`;
      case 'participant_left':
        return `${userName} left the call`;
      case 'room_ended':
        return 'Room session ended';
      default:
        return event.event_type;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-900 rounded-xl w-full max-w-2xl max-h-[80vh] flex flex-col border border-slate-700">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">Session History</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="Close Session History"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              No session history available
            </div>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="flex items-start gap-3 p-4 bg-slate-800 rounded-lg hover:bg-slate-750 transition-colors"
                >
                  <div className="p-2 bg-slate-700 rounded-lg text-slate-300">
                    {getEventIcon(event.event_type)}
                  </div>
                  <div className="flex-1">
                    <p className="text-white font-medium">{getEventDescription(event)}</p>
                    <p className="text-sm text-slate-400 mt-1">
                      {new Date(event.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
