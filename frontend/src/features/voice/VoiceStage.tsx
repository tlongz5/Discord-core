import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LocalTrack,
  Participant,
  RemoteAudioTrack,
  RemoteParticipant,
  RemoteVideoTrack,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";
import { PikoApiClient } from "../../core/apiClient";
import { ChannelResponse, ServerMemberResponse, UserResponse } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface VoiceStageProps {
  channel: ChannelResponse;
  currentUser: UserResponse;
  members: ServerMemberResponse[];
  token: string;
  api: PikoApiClient;
  canSpeakFallback: boolean;
  onHangup: () => void;
  showMembers: boolean;
  onToggleMembers: () => void;
}

interface RemotePeerView {
  sid: string;
  identity: string;
  name: string;
  isSpeaking: boolean;
  micOn: boolean;
  cameraTrack: RemoteVideoTrack | null;
  screenTrack: RemoteVideoTrack | null;
  audioTrack: RemoteAudioTrack | null;
}

const TrackVideo: React.FC<{
  track: RemoteVideoTrack | LocalTrack;
  muted?: boolean;
  className?: string;
}> = ({ track, muted = false, className = "" }) => {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    el.muted = muted;
    return () => {
      track.detach(el);
    };
  }, [track, muted]);

  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
};

const RemoteAudio: React.FC<{ track: RemoteAudioTrack; deafened: boolean }> = ({ track, deafened }) => {
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    el.muted = deafened;
    el.play().catch(() => {});
    return () => {
      track.detach(el);
    };
  }, [track]);

  useEffect(() => {
    if (ref.current) {
      ref.current.muted = deafened;
    }
  }, [deafened]);

  return <audio ref={ref} autoPlay muted={deafened} className="hidden" />;
};

function snapshotRemotePeers(room: Room, activeSpeakerIds: Set<string>): RemotePeerView[] {
  return Array.from(room.remoteParticipants.values()).map((p: RemoteParticipant) => {
    const camPub = p.getTrackPublication(Track.Source.Camera);
    const screenPub = p.getTrackPublication(Track.Source.ScreenShare);
    const micPub = p.getTrackPublication(Track.Source.Microphone);

    const cameraTrack =
      camPub && !camPub.isMuted && camPub.videoTrack instanceof RemoteVideoTrack ? camPub.videoTrack : null;
    const screenTrack =
      screenPub && !screenPub.isMuted && screenPub.videoTrack instanceof RemoteVideoTrack
        ? screenPub.videoTrack
        : null;
    const audioTrack =
      micPub && !micPub.isMuted && micPub.audioTrack instanceof RemoteAudioTrack ? micPub.audioTrack : null;

    return {
      sid: p.sid,
      identity: p.identity,
      name: p.name || p.identity,
      isSpeaking: activeSpeakerIds.has(p.identity) || p.isSpeaking,
      micOn: Boolean(micPub && !micPub.isMuted),
      cameraTrack,
      screenTrack,
      audioTrack,
    };
  });
}

export const VoiceStage: React.FC<VoiceStageProps> = ({
  channel,
  currentUser,
  members,
  token,
  api,
  canSpeakFallback,
  onHangup,
  showMembers,
  onToggleMembers,
}) => {
  const { tx } = useI18n();
  const [liveConnected, setLiveConnected] = useState(false);
  const [connecting, setConnecting] = useState(true);
  const [canSpeak, setCanSpeak] = useState(canSpeakFallback);
  const [micOn, setMicOn] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeerView[]>([]);
  const [localCamTrack, setLocalCamTrack] = useState<LocalTrack | null>(null);
  const [localScreenTrack, setLocalScreenTrack] = useState<LocalTrack | null>(null);

  const fallbackVideoRef = useRef<HTMLVideoElement>(null);
  const fallbackScreenRef = useRef<HTMLVideoElement>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const activeSpeakersRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const memberByUsername = useMemo(() => {
    const map = new Map<string, ServerMemberResponse>();
    for (const m of members) {
      map.set(m.username, m);
    }
    return map;
  }, [members]);

  const stopMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }, []);

  const stopLocalMedia = useCallback(() => {
    stopMeter();
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    camStreamRef.current = null;
    screenStreamRef.current = null;
    roomRef.current?.disconnect();
    roomRef.current = null;
    activeSpeakersRef.current = new Set();
    setLocalCamTrack(null);
    setLocalScreenTrack(null);
    setRemotePeers([]);
    setLiveConnected(false);
    setMicOn(false);
    setCamOn(false);
    setScreenOn(false);
    setIsSpeaking(false);
  }, [stopMeter]);

  const startVolumeMeter = useCallback(
    (stream: MediaStream) => {
      stopMeter();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
          setIsSpeaking(avg > 14);
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Ignore if AudioContext cannot start
      }
    },
    [stopMeter]
  );

  useEffect(() => {
    let cancelled = false;
    setNotice(null);
    setConnecting(true);

    const syncLocalTracks = (room: Room) => {
      const lp = room.localParticipant;
      const camPub = lp.getTrackPublication(Track.Source.Camera);
      const screenPub = lp.getTrackPublication(Track.Source.ScreenShare);
      const micPub = lp.getTrackPublication(Track.Source.Microphone);

      setMicOn(Boolean(micPub && !micPub.isMuted));
      setCamOn(Boolean(camPub && !camPub.isMuted && camPub.videoTrack));
      setLocalCamTrack(camPub && !camPub.isMuted && camPub.videoTrack ? camPub.videoTrack : null);
      setScreenOn(Boolean(screenPub && !screenPub.isMuted && screenPub.videoTrack));
      setLocalScreenTrack(screenPub && !screenPub.isMuted && screenPub.videoTrack ? screenPub.videoTrack : null);
    };

    const join = async () => {
      try {
        const vt = await api.createVoiceToken(token, channel.id);
        if (cancelled) return;
        setCanSpeak(vt.canSpeak);

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
        });
        roomRef.current = room;

        const refreshPeers = () => {
          if (cancelled) return;
          setRemotePeers(snapshotRemotePeers(room, activeSpeakersRef.current));
        };

        room.on(RoomEvent.ParticipantConnected, refreshPeers);
        room.on(RoomEvent.ParticipantDisconnected, refreshPeers);
        room.on(RoomEvent.TrackSubscribed, refreshPeers);
        room.on(RoomEvent.TrackUnsubscribed, refreshPeers);
        room.on(RoomEvent.TrackMuted, () => {
          refreshPeers();
          syncLocalTracks(room);
        });
        room.on(RoomEvent.TrackUnmuted, () => {
          refreshPeers();
          syncLocalTracks(room);
        });
        room.on(RoomEvent.LocalTrackPublished, () => syncLocalTracks(room));
        room.on(RoomEvent.LocalTrackUnpublished, () => syncLocalTracks(room));
        room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
          if (cancelled) return;
          const ids = new Set(speakers.map((s) => s.identity));
          activeSpeakersRef.current = ids;
          setIsSpeaking(ids.has(room.localParticipant.identity));
          setRemotePeers(snapshotRemotePeers(room, ids));
        });
        room.on(RoomEvent.Disconnected, () => {
          if (cancelled) return;
          setLiveConnected(false);
          setRemotePeers([]);
        });

        await room.connect(vt.serverUrl, vt.token);
        if (cancelled) {
          room.disconnect();
          return;
        }
        setLiveConnected(true);
        setConnecting(false);
        refreshPeers();
        syncLocalTracks(room);
      } catch (err) {
        if (cancelled) return;
        roomRef.current?.disconnect();
        roomRef.current = null;
        setLiveConnected(false);
        setConnecting(false);
        setNotice(
          err instanceof Error
            ? err.message
            : tx("Voice server is currently unavailable.", "Máy chủ thoại hiện chưa sẵn sàng.")
        );
      }
    };

    join();

    return () => {
      cancelled = true;
      stopLocalMedia();
    };
  }, [channel.id, token, api, stopLocalMedia, tx]);

  const toggleMic = async () => {
    if (!canSpeak) {
      setNotice(tx("You don't have permission to speak in this room.", "Bạn không có quyền nói trong phòng này."));
      return;
    }
    const room = roomRef.current;
    if (room && liveConnected) {
      try {
        const next = !micOn;
        await room.localParticipant.setMicrophoneEnabled(next);
        setMicOn(next);
        setNotice(null);
        if (!next) setIsSpeaking(false);
      } catch {
        setNotice(tx("Cannot access microphone.", "Không truy cập được Micro."));
      }
      return;
    }

    if (micOn) {
      stopMeter();
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicOn(false);
      setIsSpeaking(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setMicOn(true);
      setNotice(null);
      startVolumeMeter(stream);
    } catch {
      setNotice(tx("Cannot access microphone.", "Không truy cập được Micro."));
    }
  };

  useEffect(() => {
    if (camOn && !localCamTrack && fallbackVideoRef.current && camStreamRef.current) {
      fallbackVideoRef.current.srcObject = camStreamRef.current;
    }
  }, [camOn, localCamTrack]);

  useEffect(() => {
    if (screenOn && !localScreenTrack && fallbackScreenRef.current && screenStreamRef.current) {
      fallbackScreenRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenOn, localScreenTrack]);

  const toggleCam = async () => {
    if (!canSpeak) return;
    const room = roomRef.current;
    if (room && liveConnected) {
      try {
        const next = !camOn;
        await room.localParticipant.setCameraEnabled(next);
        const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera);
        setCamOn(next);
        setLocalCamTrack(next && camPub?.videoTrack ? camPub.videoTrack : null);
        setNotice(null);
      } catch {
        setNotice(tx("Cannot access camera.", "Không truy cập được Camera."));
      }
      return;
    }

    if (camOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      if (fallbackVideoRef.current) fallbackVideoRef.current.srcObject = null;
      setCamOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      setCamOn(true);
    } catch {
      setNotice(tx("Cannot access camera.", "Không truy cập được Camera."));
    }
  };

  const toggleScreen = async () => {
    if (!canSpeak) return;
    const room = roomRef.current;
    if (room && liveConnected) {
      try {
        const next = !screenOn;
        await room.localParticipant.setScreenShareEnabled(next);
        const screenPub = room.localParticipant.getTrackPublication(Track.Source.ScreenShare);
        setScreenOn(next && Boolean(screenPub?.videoTrack));
        setLocalScreenTrack(next && screenPub?.videoTrack ? screenPub.videoTrack : null);
        setNotice(null);
      } catch {
        setNotice(tx("Screen sharing cancelled.", "Đã hủy chia sẻ màn hình."));
      }
      return;
    }

    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      if (fallbackScreenRef.current) fallbackScreenRef.current.srcObject = null;
      setScreenOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      setScreenOn(true);
      stream.getVideoTracks()[0].onended = () => setScreenOn(false);
    } catch {
      setNotice(tx("Screen sharing cancelled.", "Đã hủy chia sẻ màn hình."));
    }
  };

  const remoteScreenPeers = remotePeers.filter((p) => p.screenTrack !== null);

  return (
    <section className="bento-card relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      {liveConnected &&
        remotePeers.map(
          (peer) =>
            peer.audioTrack && (
              <RemoteAudio key={`audio-${peer.sid}`} track={peer.audioTrack} deafened={deafened} />
            )
        )}

      <header className="bento-header flex h-[56px] shrink-0 items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-mint-400/25 to-coral-500/20 ring-1 ring-white/15">
            <PikoIcon name={channel.type === "STAGE" ? "live" : "voice"} size={18} />
          </div>
          <div>
            <h3 className="text-sm font-extrabold tracking-tight text-ink">{channel.name}</h3>
            <p className="text-[10px] font-semibold text-mint-400">
              {connecting
                ? tx("Connecting...", "Đang kết nối...")
                : liveConnected
                ? tx(`${remotePeers.length + 1} connected`, `${remotePeers.length + 1} đang kết nối`)
                : tx("Local device preview", "Thiết bị cục bộ")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMembers}
          className={`piko-pill flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold ${
            showMembers ? "border-mint-400/45 text-mint-400" : "text-ink-soft hover:text-ink"
          }`}
        >
          <PikoIcon name="friends" size={15} />
          <span className="hidden sm:inline">{tx("Members", "Thành viên")}</span>
        </button>
      </header>

      {notice && (
        <div className="mx-4 mt-3 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 px-3.5 py-2 text-xs text-amberwarm-400">
          {notice}
        </div>
      )}

      {/* Real Participants Grid */}
      <div className="piko-scroll flex-1 overflow-y-auto p-5">
        {screenOn && (
          <div className="mb-4 overflow-hidden rounded-2xl border border-mint-400/40 bg-black/60 shadow-glow-mint">
            {localScreenTrack ? (
              <TrackVideo track={localScreenTrack} muted className="max-h-80 w-full object-contain" />
            ) : (
              <video ref={fallbackScreenRef} autoPlay playsInline muted className="max-h-80 w-full object-contain" />
            )}
            <div className="bg-black/40 px-3 py-1 text-[11px] font-semibold text-mint-400">
              {tx("Sharing your screen", "Bạn đang chia sẻ màn hình")}
            </div>
          </div>
        )}

        {liveConnected &&
          remoteScreenPeers.map((peer) => {
            const member = memberByUsername.get(peer.identity);
            return (
              <div
                key={`screen-${peer.sid}`}
                className="mb-4 overflow-hidden rounded-2xl border border-amberwarm-400/40 bg-black/60 shadow-glow-mint"
              >
                {peer.screenTrack && (
                  <TrackVideo track={peer.screenTrack} muted className="max-h-96 w-full object-contain" />
                )}
                <div className="bg-black/40 px-3 py-1 text-[11px] font-semibold text-amberwarm-400">
                  {member?.displayName || peer.name}
                </div>
              </div>
            );
          })}

        <div
          className={`grid gap-4 ${
            remotePeers.length === 0 ? "mx-auto max-w-xl grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
          }`}
        >
          {/* Current User Tile */}
          <div
            className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-3xl border bg-gradient-to-br from-twilight-900/95 via-twilight-800/90 to-twilight-950/95 shadow-md transition ${
              camOn ? "p-0" : "p-4"
            } ${
              isSpeaking && micOn ? "animate-speaking border-mint-400" : "border-white/15"
            }`}
          >
            {camOn ? (
              localCamTrack ? (
                <TrackVideo
                  track={localCamTrack}
                  muted
                  className="absolute inset-0 h-full w-full -scale-x-100 object-cover object-center"
                />
              ) : (
                <video
                  ref={fallbackVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full -scale-x-100 object-cover object-center"
                />
              )
            ) : (
              <PikoAvatar
                avatarUrl={currentUser.avatarUrl}
                decorationUrl={currentUser.avatarDecorationUrl}
                name={currentUser.username}
                size={96}
                animated={true}
              />
            )}
            <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-twilight-950/75 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
              <PikoIcon name={micOn ? "mic" : "mic-off"} size={13} />
              {currentUser.username}
            </div>
            {!canSpeak && (
              <span className="absolute right-3 top-3 rounded-full bg-coral-500/25 px-2.5 py-0.5 text-[10px] font-extrabold text-coral-300">
                {tx("Listen Only", "Chỉ nghe")}
              </span>
            )}
          </div>

          {/* Real Remote Participants Only */}
          {remotePeers.map((peer) => {
            const member = memberByUsername.get(peer.identity);
            const label = member?.displayName || peer.name;
            const speaking = peer.isSpeaking && !deafened;
            return (
              <div
                key={peer.sid}
                className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-3xl border bg-gradient-to-br from-twilight-900/95 via-twilight-800/85 to-twilight-950/95 shadow-md transition ${
                  peer.cameraTrack ? "p-0" : "p-4"
                } ${
                  speaking ? "border-mint-400 shadow-glow-mint" : "border-white/15"
                }`}
              >
                {peer.cameraTrack ? (
                  <TrackVideo
                    track={peer.cameraTrack}
                    muted
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                ) : (
                  <PikoAvatar
                    avatarUrl={member?.avatarUrl}
                    decorationUrl={member?.avatarDecorationUrl}
                    name={label}
                    size={92}
                    animated={speaking}
                  />
                )}
                <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-twilight-950/75 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-md">
                  <PikoIcon name={peer.micOn ? (speaking ? "speaker" : "mic") : "mic-off"} size={13} />
                  {label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Control Dock */}
      <div className="flex shrink-0 justify-center pb-4 pt-2">
        <div className="bento-modal flex items-center gap-2 rounded-full px-4 py-2">
          <button
            type="button"
            disabled={!canSpeak}
            onClick={toggleMic}
            className={`rounded-full p-2.5 transition disabled:opacity-40 ${
              micOn ? "bg-mint-400/25 ring-1 ring-mint-400" : "piko-pill hover:bg-white/10"
            }`}
            title={micOn ? tx("Mute", "Tắt mic") : tx("Unmute", "Bật mic")}
          >
            <PikoIcon name={micOn ? "mic" : "mic-off"} size={18} />
          </button>
          <button
            type="button"
            onClick={() => setDeafened((d) => !d)}
            className={`rounded-full p-2.5 transition ${
              deafened ? "bg-coral-500/25 ring-1 ring-coral-400" : "piko-pill hover:bg-white/10"
            }`}
            title={deafened ? tx("Undeafen", "Bật loa") : tx("Deafen", "Tắt loa")}
          >
            <PikoIcon name={deafened ? "speaker-off" : "headset"} size={18} />
          </button>
          <button
            type="button"
            disabled={!canSpeak}
            onClick={toggleCam}
            className={`rounded-full p-2.5 transition disabled:opacity-40 ${
              camOn ? "bg-mint-400/25 ring-1 ring-mint-400" : "piko-pill hover:bg-white/10"
            }`}
            title={camOn ? tx("Turn off camera", "Tắt camera") : tx("Turn on camera", "Bật camera")}
          >
            <PikoIcon name={camOn ? "camera" : "video-off"} size={18} />
          </button>
          <button
            type="button"
            disabled={!canSpeak}
            onClick={toggleScreen}
            className={`rounded-full p-2.5 transition disabled:opacity-40 ${
              screenOn ? "bg-amberwarm-400/25 ring-1 ring-amberwarm-400" : "piko-pill hover:bg-white/10"
            }`}
            title={tx("Share screen", "Chia sẻ màn hình")}
          >
            <PikoIcon name="share-screen" size={18} />
          </button>
          <div className="mx-1 h-6 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => {
              stopLocalMedia();
              onHangup();
            }}
            className="flex items-center gap-1.5 rounded-full bg-coral-500 px-4 py-2 text-xs font-bold text-white shadow-glow-coral hover:brightness-110"
          >
            <PikoIcon name="hangup" size={16} />
            {tx("Disconnect", "Rời phòng")}
          </button>
        </div>
      </div>
    </section>
  );
};
