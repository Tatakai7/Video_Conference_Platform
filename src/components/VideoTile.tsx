import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, User } from 'lucide-react';

type VideoTileProps = {
  stream?: MediaStream;
  userName: string;
  isLocal?: boolean;
  isMuted?: boolean;
};

export const VideoTile = ({ stream, userName, isLocal = false, isMuted = false }: VideoTileProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasVideo, setHasVideo] = useState(true);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;

      const videoTrack = stream.getVideoTracks()[0];
      setHasVideo(videoTrack?.enabled ?? false);

      const handleTrackChange = () => {
        setHasVideo(videoTrack?.enabled ?? false);
      };

      if (videoTrack) {
        videoTrack.addEventListener('ended', handleTrackChange);
      }

      return () => {
        if (videoTrack) {
          videoTrack.removeEventListener('ended', handleTrackChange);
        }
      };
    }
  }, [stream]);

  return (
    <div className="relative bg-slate-800 rounded-lg overflow-hidden aspect-video group">
      {hasVideo && stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900">
          <div className="bg-slate-600 rounded-full p-6">
            <User className="w-12 h-12 text-slate-300" />
          </div>
        </div>
      )}

      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
        <div className="flex items-center justify-between">
          <span className="text-white font-medium text-sm flex items-center gap-2">
            {userName}
            {isLocal && <span className="text-xs text-slate-300">(You)</span>}
          </span>
          <div className="flex items-center gap-2">
            {isMuted ? (
              <div className="bg-red-500 rounded-full p-1.5">
                <MicOff className="w-3 h-3 text-white" />
              </div>
            ) : (
              <div className="bg-slate-700 rounded-full p-1.5">
                <Mic className="w-3 h-3 text-white" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
