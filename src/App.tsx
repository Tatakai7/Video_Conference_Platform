import { useState } from 'react';
import { Home } from './pages/Home';
import { Room } from './pages/Room';

function App() {
  const [currentRoom, setCurrentRoom] = useState<{ roomCode: string; userName: string } | null>(null);

  const handleJoinRoom = (roomCode: string, userName: string) => {
    setCurrentRoom({ roomCode, userName });
  };

  if (currentRoom) {
    return (
      <Room
        roomCode={currentRoom.roomCode}
        userName={currentRoom.userName}
        onLeaveRoom={() => setCurrentRoom(null)}
      />
    );
  }

  return <Home onJoinRoom={handleJoinRoom} />;
}

export default App;
