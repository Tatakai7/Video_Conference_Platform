import { supabase } from '../lib/supabaseClient';

export type PeerConnection = {
  peerId: string;
  connection: RTCPeerConnection;
  stream?: MediaStream;
};

export type SignalData = {
  type: 'offer' | 'answer' | 'ice-candidate';
  peerId: string;
  targetPeerId: string;
  data: RTCSessionDescriptionInit | RTCIceCandidateInit;
};

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class WebRTCService {
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private peerConnections: Map<string, PeerConnection> = new Map();
  private roomId: string;
  private peerId: string;
  private realtimeChannel: ReturnType<typeof supabase.channel> | null = null;

  constructor(roomId: string, peerId: string) {
    this.roomId = roomId;
    this.peerId = peerId;
  }

  async initializeLocalStream(): Promise<MediaStream> {
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      return this.localStream;
    } catch (error) {
      console.error('Error accessing media devices:', error);
      throw error;
    }
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  getScreenStream(): MediaStream | null {
    return this.screenStream;
  }

  async startScreenShare(): Promise<MediaStream> {
    try {
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' } as MediaTrackConstraints,
        audio: false,
      });

      this.screenStream.getVideoTracks()[0].onended = () => {
        this.stopScreenShare();
      };

      this.replaceVideoTrack(this.screenStream.getVideoTracks()[0]);

      return this.screenStream;
    } catch (error) {
      console.error('Error starting screen share:', error);
      throw error;
    }
  }

  stopScreenShare(): void {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;

      if (this.localStream) {
        const videoTrack = this.localStream.getVideoTracks()[0];
        this.replaceVideoTrack(videoTrack);
      }
    }
  }

  private replaceVideoTrack(newTrack: MediaStreamTrack): void {
    this.peerConnections.forEach(({ connection }) => {
      const sender = connection.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        sender.replaceTrack(newTrack);
      }
    });
  }

  toggleAudio(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
  }

  toggleVideo(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
  }

  setupSignaling(
    onRemoteStream: (peerId: string, stream: MediaStream) => void,
    onPeerLeft: (peerId: string) => void
  ): void {
    this.realtimeChannel = supabase.channel(`room:${this.roomId}`);

    this.realtimeChannel
      .on('broadcast', { event: 'signal' }, async ({ payload }: { payload: SignalData }) => {
        if (payload.targetPeerId !== this.peerId) return;

        const peerConnection = this.getOrCreatePeerConnection(payload.peerId, onRemoteStream);

        if (payload.type === 'offer') {
          await peerConnection.connection.setRemoteDescription(
            new RTCSessionDescription(payload.data as RTCSessionDescriptionInit)
          );
          const answer = await peerConnection.connection.createAnswer();
          await peerConnection.connection.setLocalDescription(answer);

          this.sendSignal({
            type: 'answer',
            peerId: this.peerId,
            targetPeerId: payload.peerId,
            data: answer,
          });
        } else if (payload.type === 'answer') {
          await peerConnection.connection.setRemoteDescription(
            new RTCSessionDescription(payload.data as RTCSessionDescriptionInit)
          );
        } else if (payload.type === 'ice-candidate') {
          await peerConnection.connection.addIceCandidate(
            new RTCIceCandidate(payload.data as RTCIceCandidateInit)
          );
        }
      })
      .on('broadcast', { event: 'peer-left' }, ({ payload }: { payload: { peerId: string } }) => {
        if (payload.peerId !== this.peerId) {
          this.removePeerConnection(payload.peerId);
          onPeerLeft(payload.peerId);
        }
      })
      .subscribe();
  }

  async connectToPeer(peerId: string, onRemoteStream: (peerId: string, stream: MediaStream) => void): Promise<void> {
    const peerConnection = this.getOrCreatePeerConnection(peerId, onRemoteStream);

    const offer = await peerConnection.connection.createOffer();
    await peerConnection.connection.setLocalDescription(offer);

    this.sendSignal({
      type: 'offer',
      peerId: this.peerId,
      targetPeerId: peerId,
      data: offer,
    });
  }

  private getOrCreatePeerConnection(
    peerId: string,
    onRemoteStream: (peerId: string, stream: MediaStream) => void
  ): PeerConnection {
    let peerConnection = this.peerConnections.get(peerId);

    if (!peerConnection) {
      const connection = new RTCPeerConnection(ICE_SERVERS);

      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => {
          connection.addTrack(track, this.localStream!);
        });
      }

      connection.ontrack = (event) => {
        const [remoteStream] = event.streams;
        peerConnection!.stream = remoteStream;
        onRemoteStream(peerId, remoteStream);
      };

      connection.onicecandidate = (event) => {
        if (event.candidate) {
          this.sendSignal({
            type: 'ice-candidate',
            peerId: this.peerId,
            targetPeerId: peerId,
            data: event.candidate.toJSON(),
          });
        }
      };

      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'disconnected' || connection.connectionState === 'failed') {
          this.removePeerConnection(peerId);
        }
      };

      peerConnection = { peerId, connection };
      this.peerConnections.set(peerId, peerConnection);
    }

    return peerConnection;
  }

  private sendSignal(signal: SignalData): void {
    if (this.realtimeChannel) {
      this.realtimeChannel.send({
        type: 'broadcast',
        event: 'signal',
        payload: signal,
      });
    }
  }

  broadcastPeerLeft(): void {
    if (this.realtimeChannel) {
      this.realtimeChannel.send({
        type: 'broadcast',
        event: 'peer-left',
        payload: { peerId: this.peerId },
      });
    }
  }

  private removePeerConnection(peerId: string): void {
    const peerConnection = this.peerConnections.get(peerId);
    if (peerConnection) {
      peerConnection.connection.close();
      this.peerConnections.delete(peerId);
    }
  }

  cleanup(): void {
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;
    }

    this.peerConnections.forEach(({ connection }) => connection.close());
    this.peerConnections.clear();

    if (this.realtimeChannel) {
      this.realtimeChannel.unsubscribe();
      this.realtimeChannel = null;
    }
  }
}
