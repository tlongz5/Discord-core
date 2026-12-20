import React, { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { PikoApiClient } from "../../core/apiClient";
import { ChannelResponse, UserResponse } from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface VoiceStageProps {
  channel: ChannelResponse;
  currentUser: UserResponse;
  token: string;
  apiMode: "mock" | "real";
  api: PikoApiClient;
  canSpeakFallback: boolean;
  onHangup: () => void;
  showMembers: boolean;
  onToggleMembers: () => void;
}

const SIM_PEERS = [
  { id: "sim-1", name: "Minh Backend", avatar: "piko:byte", fx: "piko:nova" },
  { id: "sim-2", name: "An UI/Bento", avatar: "piko:dau", fx: "piko:sakura" },
  { id: "sim-3", name: "DJ Khánh", avatar: "piko:dj", fx: "piko:equalizer" },
];

export const VoiceStage: React.FC<VoiceStageProps> = ({
  channel,
  currentUser,
  token,
  apiMode,
  api,
  canSpeakFallback,
  onHangup,
  showMembers,
  onToggleMembers,
}) => {
  const [modeLabel, setModeLabel] = useState("Đang kết nối...");
  const [canSpeak, setCanSpeak] = useState(canSpeakFallback);
  const [micOn, setMicOn] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activePeerId, setActivePeerId] = useState<string>("sim-1");
  const [notice, setNotice] = useState<string | null>(null);
  const [liveParticipants, setLiveParticipants] = useState<string[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Stop all media streams cleanly on unmount or channel change
  const stopLocalMedia = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    camStreamRef.current = null;
    screenStreamRef.current = null;
    roomRef.current?.disconnect();
    roomRef.current = null;
  };

  useEffect(() => {
    let cancelled = false;
    setNotice(null);

    const join = async () => {
      try {
        const vt = await api.createVoiceToken(token, channel.id);
        if (cancelled) return;
        setCanSpeak(vt.canSpeak);

        if (apiMode === "real") {
          try {
            const room = new Room();
            roomRef.current = room;
            room.on(RoomEvent.ParticipantConnected, () => {
              setLiveParticipants(Array.from(room.remoteParticipants.values()).map((p) => p.identity));
            });
            room.on(RoomEvent.ParticipantDisconnected, () => {
              setLiveParticipants(Array.from(room.remoteParticipants.values()).map((p) => p.identity));
            });
            await room.connect(vt.serverUrl, vt.token);
            setModeLabel(`LiveKit WebRTC • ${vt.roomName}`);
            return;
          } catch {
            setNotice("Chưa kết nối được LiveKit Server — đang chạy chế độ Phòng Sóng Âm mô phỏng với mic/cam thật.");
          }
        }
        setModeLabel(`Phòng Sóng Âm Mô Phỏng • channel-${channel.id}`);
      } catch (err) {
        if (cancelled) return;
        setNotice(err instanceof Error ? err.message : "Không thể lấy Voice Token");
        setModeLabel("Chế độ Mô Phỏng");
      }
    };

    join();

    // Rotate simulated speaking halo among demo peers
    const peerTimer = setInterval(() => {
      setActivePeerId((prev) => {
        const idx = SIM_PEERS.findIndex((p) => p.id === prev);
        return SIM_PEERS[(idx + 1) % SIM_PEERS.length].id;
      });
    }, 2800);

    return () => {
      cancelled = true;
      clearInterval(peerTimer);
      stopLocalMedia();
    };
  }, [channel.id, apiMode, token]);

  const toggleMic = async () => {
    if (!canSpeak) {
      setNotice("Bạn không có quyền SPEAK trong phòng này.");
      return;
    }
    if (micOn) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      audioCtxRef.current?.close().catch(() => {});
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicOn(false);
      setIsSpeaking(false);
      if (roomRef.current) {
        roomRef.current.localParticipant.setMicrophoneEnabled(false).catch(() => {});
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      setMicOn(true);
      setNotice(null);

      // Measure real mic volume for Mint Cyan glow halo
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

      if (roomRef.current) {
        roomRef.current.localParticipant.setMicrophoneEnabled(true).catch(() => {});
      }
    } catch {
      setNotice("Không truy cập được Micro (hãy cấp quyền Micro trên trình duyệt/Electron).");
    }
  };

  const toggleCam = async () => {
    if (!canSpeak) return;
    if (camOn) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCamOn(false);
      if (roomRef.current) {
        roomRef.current.localParticipant.setCameraEnabled(false).catch(() => {});
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camStreamRef.current = stream;
      setCamOn(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 20);
      if (roomRef.current) {
        roomRef.current.localParticipant.setCameraEnabled(true).catch(() => {});
      }
    } catch {
      setNotice("Không truy cập được Camera.");
    }
  };

  const toggleScreen = async () => {
    if (!canSpeak) return;
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      if (screenRef.current) screenRef.current.srcObject = null;
      setScreenOn(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = stream;
      setScreenOn(true);
      stream.getVideoTracks()[0].onended = () => setScreenOn(false);
      setTimeout(() => {
        if (screenRef.current) screenRef.current.srcObject = stream;
      }, 20);
      if (roomRef.current) {
        roomRef.current.localParticipant.publishTrack(stream.getVideoTracks()[0], {
          source: Track.Source.ScreenShare,
        }).catch(() => {});
      }
    } catch {
      setNotice("Đã hủy hoặc không hỗ trợ chia sẻ màn hình.");
    }
  };

  return (
    <section className="bento-card relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-mint-400/20">
            <PikoIcon name={channel.type === "STAGE" ? "live" : "voice"} size={16} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">{channel.name}</h3>
            <p className="text-[10px] font-medium text-mint-400">{modeLabel}</p>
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
        {screenOn && (
          <div className="mb-4 overflow-hidden rounded-2xl border border-mint-400/40 bg-black/60 shadow-glow-mint">
            <video ref={screenRef} autoPlay playsInline muted className="max-h-72 w-full object-contain" />
            <div className="bg-black/40 px-3 py-1 text-[11px] font-semibold text-mint-400">
              Bạn đang chia sẻ màn hình
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Self card */}
          <div
            className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-2xl border bg-gradient-to-br from-coral-500/15 via-twilight-800/70 to-mint-400/10 p-4 transition ${
              isSpeaking && micOn
                ? "animate-speaking border-mint-400"
                : "border-white/10"
            }`}
          >
            {camOn ? (
              <video ref={videoRef} autoPlay playsInline muted className="h-full w-full rounded-xl object-cover" />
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

          {/* Simulated / Remote peers */}
          {SIM_PEERS.map((peer) => {
            const speaking = activePeerId === peer.id && !deafened;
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
          })}

          {liveParticipants.map((identity) => (
            <div
              key={identity}
              className="relative flex aspect-video flex-col items-center justify-center rounded-2xl border border-mint-400/30 bg-twilight-800/80 p-4"
            >
              <PikoAvatar name={identity} size={80} animated={false} />
              <div className="piko-pill absolute bottom-2.5 left-2.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-ink">
                {identity}
              </div>
            </div>
          ))}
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
