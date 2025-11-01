import { useState } from 'react';
import { Video, Plus, LogIn } from 'lucide-react';
import { createRoom } from '../services/roomService';

type HomeProps = {
  onJoinRoom: (roomCode: string, userName: string) => void;
};

export const Home = ({ onJoinRoom }: HomeProps) => {
  const [roomName, setRoomName] = useState('');
  const [userName, setUserName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinUserName, setJoinUserName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim() || !userName.trim()) return;

    setIsCreating(true);
    try {
      const room = await createRoom(roomName.trim());
      onJoinRoom(room.room_code, userName.trim());
    } catch (error) {
      console.error('Error creating room:', error);
      alert('Failed to create room. Please try again.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim() || !joinUserName.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase(), joinUserName.trim());
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-6">
      <div className="max-w-6xl w-full">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-6">
            <div className="bg-blue-500 p-4 rounded-2xl">
              <Video className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-5xl font-bold text-white mb-4">
            Syncora 
          </h1>
          <p className="text-xl text-slate-300">
            Professional video conferencing with screen sharing and real-time chat
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-blue-500 p-3 rounded-lg">
                <Plus className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white">Create Room</h2>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Room Name
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Team Meeting"
                  className="w-full px-4 py-3 bg-slate-900 text-white rounded-lg border border-slate-700 focus:outline-none focus:border-blue-500 transition-colors"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full px-4 py-3 bg-slate-900 text-white rounded-lg border border-slate-700 focus:outline-none focus:border-blue-500 transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-3 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-700 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {isCreating ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    Create & Join
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700">
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-green-500 p-3 rounded-lg">
                <LogIn className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-white">Join Room</h2>
            </div>

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Room Code
                </label>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="w-full px-4 py-3 bg-slate-900 text-white rounded-lg border border-slate-700 focus:outline-none focus:border-green-500 transition-colors uppercase"
                  maxLength={6}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  value={joinUserName}
                  onChange={(e) => setJoinUserName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full px-4 py-3 bg-slate-900 text-white rounded-lg border border-slate-700 focus:outline-none focus:border-green-500 transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-green-500 hover:bg-green-600 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <LogIn className="w-5 h-5" />
                Join Room
              </button>
            </form>
          </div>
        </div>

        <div className="mt-12 grid md:grid-cols-3 gap-6">
          <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <div className="text-blue-400 mb-3">
              <Video className="w-8 h-8" />
            </div>
            <h3 className="text-white font-semibold text-lg mb-2">HD Video Quality</h3>
            <p className="text-slate-400 text-sm">
              Crystal clear video with multiple participants support
            </p>
          </div>

          <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <div className="text-green-400 mb-3">
              <Plus className="w-8 h-8" />
            </div>
            <h3 className="text-white font-semibold text-lg mb-2">Screen Sharing</h3>
            <p className="text-slate-400 text-sm">
              Share your screen with all participants instantly
            </p>
          </div>

          <div className="bg-slate-800/30 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <div className="text-purple-400 mb-3">
              <LogIn className="w-8 h-8" />
            </div>
            <h3 className="text-white font-semibold text-lg mb-2">Real-time Chat</h3>
            <p className="text-slate-400 text-sm">
              Message participants during your video call
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
