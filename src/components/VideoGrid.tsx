import { VideoTile } from './VideoTile';

type Participant = {
  id: string;
  userName: string;
  stream?: MediaStream;
  isLocal?: boolean;
  isMuted?: boolean;
};

type VideoGridProps = {
  participants: Participant[];
};

export const VideoGrid = ({ participants }: VideoGridProps) => {
  const getGridClass = () => {
    const count = participants.length;
    if (count === 1) return 'grid-cols-1';
    if (count === 2) return 'grid-cols-2';
    if (count <= 4) return 'grid-cols-2';
    if (count <= 6) return 'grid-cols-3';
    return 'grid-cols-4';
  };

  return (
    <div className={`grid ${getGridClass()} gap-4 w-full h-full p-4`}>
      {participants.map((participant) => (
        <VideoTile
          key={participant.id}
          stream={participant.stream}
          userName={participant.userName}
          isLocal={participant.isLocal}
          isMuted={participant.isMuted}
        />
      ))}
    </div>
  );
};
