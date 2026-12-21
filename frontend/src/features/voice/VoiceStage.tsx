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
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface VoiceStageProps {
  channel: ChannelResponse;
  currentUser: UserResponse;
  members: ServerMemberResponse[];
  token: string;
  apiMode: "mock" | "real";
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

const SIM_PEERS = [
  { id: "sim-1", name: "Minh Backend", avatar: "piko:byte", fx: "piko:nova" },
  { id: "sim-2", name: "An UI/Bento", avatar: "piko:dau", fx: "piko:sakura" },
  { id: "sim-3", name: "DJ Khánh", avatar: "piko:dj", fx: "piko:equalizer" },
];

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
  apiMode,
  api,
  canSpeakFallback,
  onHangup,
  showMembers,
  onToggleMembers,
}) => {
  const [modeLabel, setModeLabel] = useState("Đang kết nối...");
  const [liveConnected, setLiveConnected] = useState(false);
  const [canSpeak, setCanSpeak] = useState(canSpeakFallback);
  const [micOn, setMicOn] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSimPeerId, setActiveSimPeerId] = useState<string>("sim-1");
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
    setModeLabel("Đang kết nối...");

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

        if (apiMode === "real") {
          try {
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
            setModeLabel(`LiveKit WebRTC • ${vt.roomName}`);
            refreshPeers();
            syncLocalTracks(room);
            return;
          } catch (err) {
            roomRef.current?.disconnect();
            roomRef.current = null;
            setNotice(
              `Không kết nối được LiveKit (${err instanceof Error ? err.message : "lỗi mạng"}) — chuyển sang chế độ mô phỏng.`
            );
          }
        }
        setLiveConnected(false);
        setModeLabel(`Phòng Sóng Âm Mô Phỏng • channel-${channel.id}`);
      } catch (err) {
        if (cancelled) return;
        setLiveConnected(false);
        setNotice(err instanceof Error ? err.message : "Không thể lấy Voice Token");
        setModeLabel("Chế độ Mô Phỏng");
      }
    };

    join();

    const peerTimer = setInterval(() => {
      setActiveSimPeerId((prev) => {
        const idx = SIM_PEERS.findIndex((p) => p.id === prev);
        return SIM_PEERS[(idx + 1) % SIM_PEERS.length].id;
      });
    }, 2800);

    return () => {
      cancelled = true;
      clearInterval(peerTimer);
      stopLocalMedia();
    };
  }, [channel.id, apiMode, token, api, stopLocalMedia]);

  const toggleMic = async () => {
    if (!canSpeak) {
      setNotice("Bạn không có quyền SPEAK trong phòng này.");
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
        setNotice("Không truy cập được Micro (hãy cấp quyền Micro cho ứng dụng).");
      }
      return;
    }

    // Fallback / Mock mode with real local mic volume halo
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
      setNotice("Không truy cập được Micro (hãy cấp quyền Micro trên trình duyệt/Electron).");
    }
  };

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
        setNotice("Không truy cập được Camera.");
      }
      return;
    }

    // Fallback / Mock mode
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
      setTimeout(() => {
        if (fallbackVideoRef.current) fallbackVideoRef.current.srcObject = stream;
      }, 20);
    } catch {
      setNotice("Không truy cập được Camera.");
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
        setNotice("Đã hủy hoặc không hỗ trợ chia sẻ màn hình.");
      }
      return;
    }

    // Fallback / Mock mode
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
      setTimeout(() => {
        if (fallbackScreenRef.current) fallbackScreenRef.current.srcObject = stream;
      }, 20);
    } catch {
      setNotice("Đã hủy hoặc không hỗ trợ chia sẻ màn hình.");
    }
  };

  const remoteScreenPeers = remotePeers.filter((p) => p.screenTrack !== null);

  return (
    <section className="bento-card relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      {/* Hidden audio elements for real LiveKit remote participants */}
      {liveConnected &&
        remotePeers.map(
          (peer) =>
            peer.audioTrack && (
              <RemoteAudio key={`audio-${peer.sid}`} track={peer.audioTrack} deafened={deafened} />
            )
        )}

      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-mint-400/20">
            <PikoIcon name={channel.type === "STAGE" ? "live" : "voice"} size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">{channel.name}</h3>
            <p className="text-[10px] font-medium text-mint-400">
              {modeLabel}
              {liveConnected ? ` • ${remotePeers.length + 1} người trong phòng` : ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMembers}
          className={`piko-pill flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            showMembers ? "border-mint-400/40 text-mint-400" : "text-ink-soft"
          }`}
        >
          <PikoIcon name="friends" size={15} />
          <span className="hidden sm:inline">Thành viên</span>
        </button>
      </header>

      {notice && (
        <div className="mx-4 mt-3 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 px-3.5 py-2 text-xs text-amberwarm-400">
          {notice}
        </div>
      )}

      {/* Bento Audio/Video Grid */}
      <div className="piko-scroll flex-1 overflow-y-auto p-5">
        {/* Local Screen Share Spotlight */}
        {screenOn && (
          <div className="mb-4 overflow-hidden rounded-2xl border border-mint-400/40 bg-black/60 shadow-glow-mint">
            {localScreenTrack ? (
              <TrackVideo track={localScreenTrack} muted className="max-h-80 w-full object-contain" />
            ) : (
              <video ref={fallbackScreenRef} autoPlay playsInline muted className="max-h-80 w-full object-contain" />
            )}
            <div className="bg-black/40 px-3 py-1 text-[11px] font-semibold text-mint-400">
              Bạn đang chia sẻ màn hình
            </div>
          </div>
        )}

        {/* Remote Screen Share Spotlights (LiveKit) */}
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
                  {member?.displayName || peer.name} đang chia sẻ màn hình
                </div>
              </div>
            );
          })}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Self card */}
          <div
            className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-br from-coral-500/15 via-twilight-800/70 to-mint-400/10 p-4 transition ${
              isSpeaking && micOn ? "animate-speaking border-mint-400" : "border-white/10"
            }`}
          >
            {camOn ? (
              localCamTrack ? (
                <TrackVideo track={localCamTrack} muted className="h-full w-full rounded-xl object-cover" />
              ) : (
                <video ref={fallbackVideoRef} autoPlay playsInline muted className="h-full w-full rounded-xl object-cover" />
              )
            ) : (
              <PikoAvatar
                avatarUrl={currentUser.avatarUrl}
                decorationUrl={currentUser.avatarDecorationUrl}
                name={currentUser.username}
                size={88}
                animated={true}
              />
            )}
            <div className="piko-pill absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-ink">
              <PikoIcon name={micOn ? "mic" : "mic-off"} size={12} />
              {currentUser.username} (Bạn)
            </div>
            {!canSpeak && (
              <span className="absolute right-2.5 top-2.5 rounded-full bg-coral-500/25 px-2 py-0.5 text-[10px] font-bold text-coral-400">
                Chỉ nghe
              </span>
            )}
          </div>

          {/* Real LiveKit Remote Peers */}
          {liveConnected ? (
            remotePeers.length > 0 ? (
              remotePeers.map((peer) => {
                const member = memberByUsername.get(peer.identity);
                const label = member?.displayName || peer.name;
                const speaking = peer.isSpeaking && !deafened;
                return (
                  <div
                    key={peer.sid}
                    className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-br from-twilight-800/80 to-twilight-900/80 p-4 transition ${
                      speaking ? "border-mint-400 shadow-glow-mint" : "border-white/10"
                    }`}
                  >
                    {peer.cameraTrack ? (
                      <TrackVideo track={peer.cameraTrack} muted className="h-full w-full rounded-xl object-cover" />
                    ) : (
                      <PikoAvatar
                        avatarUrl={member?.avatarUrl}
                        decorationUrl={member?.avatarDecorationUrl}
                        name={label}
                        size={84}
                        animated={speaking}
                      />
                    )}
                    <div className="piko-pill absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-ink">
                      <PikoIcon name={peer.micOn ? (speaking ? "speaker" : "mic") : "mic-off"} size={12} />
                      {label}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-twilight-900/40 p-4 text-center">
                <PikoIcon name="voice" size={26} />
                <p className="text-xs font-semibold text-ink">Đã vào phòng LiveKit WebRTC</p>
                <p className="max-w-xs text-[11px] text-ink-muted">
                  Chờ thành viên khác bấm vào kênh <strong>{channel.name}</strong> để gọi thoại, bật camera hoặc chia sẻ màn hình cùng nhau.
                </p>
              </div>
            )
          ) : (
            /* Simulated Demo Peers (Mock / Offline fallback only) */
            SIM_PEERS.map((peer) => {
              const speaking = activeSimPeerId === peer.id && !deafened;
              return (
                <div
                  key={peer.id}
                  className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-br from-twilight-800/80 to-twilight-900/80 p-4 transition ${
                    speaking ? "border-mint-400 shadow-glow-mint" : "border-white/10"
                  }`}
                >
                  <PikoAvatar
                    avatarUrl={peer.avatar}
                    decorationUrl={peer.fx}
                    name={peer.name}
                    size={84}
                    animated={speaking}
                  />
                  <div className="piko-pill absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-ink">
                    <PikoIcon name={speaking ? "speaker" : "mic-off"} size={12} />
                    {peer.name}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Floating Capsule Control Dock */}
      <div className="flex shrink-0 justify-center pb-4 pt-2">
        <div className="bento-modal flex items-center gap-2 rounded-full px-4 py-2">
          <button
            type="button"
            disabled={!canSpeak}
            onClick={toggleMic}
            className={`rounded-full p-2.5 transition disabled:opacity-40 ${
              micOn ? "bg-mint-400/25 ring-1 ring-mint-400" : "piko-pill hover:bg-white/10"
            }`}
            title={micOn ? "Tắt Micro" : "Bật Micro"}
          >
            <PikoIcon name={micOn ? "mic" : "mic-off"} size={18} />
          </button>
          <button
            type="button"
            onClick={() => setDeafened((d) => !d)}
            className={`rounded-full p-2.5 transition ${
              deafened ? "bg-coral-500/25 ring-1 ring-coral-400" : "piko-pill hover:bg-white/10"
            }`}
            title={deafened ? "Bật âm thanh" : "Tắt tai nghe"}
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
            title={camOn ? "Tắt Camera" : "Bật Camera"}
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
            title="Chia sẻ màn hình"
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
            Rời phòng
          </button>
        </div>
      </div>
    </section>
  );
};
