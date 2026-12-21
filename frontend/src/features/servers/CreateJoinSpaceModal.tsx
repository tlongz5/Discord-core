import React, { useCallback, useEffect, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { InvitePreview, ServerResponse } from "../../shared/contracts";
import {
  decodeQrFromImageFile,
  decodeQrFromVideoFrame,
  extractInviteCode,
} from "../../shared/inviteQr";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";
import { PikoSpaceIconPicker } from "../../components/piko/PikoSpaceIconPicker";

interface CreateJoinSpaceModalProps {
  open: boolean;
  onClose: () => void;
  token: string;
  api: PikoApiClient;
  onJoined: (server: ServerResponse) => void;
  initialInviteCode?: string | null;
  onConsumeInitialInvite?: () => void;
}

export const CreateJoinSpaceModal: React.FC<CreateJoinSpaceModalProps> = ({
  open,
  onClose,
  token,
  api,
  onJoined,
  initialInviteCode = null,
  onConsumeInitialInvite,
}) => {
  const { locale, tx } = useI18n();
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [iconUrl, setIconUrl] = useState<string | null>("piko:sparkles");
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const qrFileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopScanner = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }, []);

  const verifyCode = useCallback(
    async (raw: string) => {
      const cleanCode = extractInviteCode(raw);
      if (!cleanCode) return;
      setCode(cleanCode);
      setLoading(true);
      setError(null);
      setPreview(null);
      try {
        const p = await api.previewInvite(cleanCode);
        setPreview(p);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : tx("Invalid or expired invite code", "Mã mời không hợp lệ hoặc đã hết hạn")
        );
      } finally {
        setLoading(false);
      }
    },
    [api, tx]
  );

  useEffect(() => {
    if (!open) {
      stopScanner();
      return;
    }
    if (initialInviteCode) {
      setTab("join");
      verifyCode(initialInviteCode);
      onConsumeInitialInvite?.();
    }
  }, [open, initialInviteCode, onConsumeInitialInvite, verifyCode, stopScanner]);

  useEffect(() => {
    if (tab !== "join") {
      stopScanner();
    }
  }, [tab, stopScanner]);

  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream) return;

    video.srcObject = stream;
    video.play().catch(() => {});

    let active = true;
    const tick = () => {
      if (!active) return;
      const decoded = decodeQrFromVideoFrame(video, canvas);
      if (decoded) {
        stopScanner();
        verifyCode(decoded);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scanning, stopScanner, verifyCode]);

  useEffect(() => () => stopScanner(), [stopScanner]);

  const startScanner = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
    } catch {
      setError(
        tx(
          "Cannot access camera to scan QR code. You can also upload a QR image.",
          "Không truy cập được camera để quét QR. Bạn có thể chọn tải ảnh QR lên."
        )
      );
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setLoading(true);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setError(
          tx("No QR code detected in this image.", "Không nhận diện được mã QR trong ảnh này.")
        );
        return;
      }
      await verifyCode(decoded);
    } catch {
      setError(tx("Could not read QR image.", "Không thể đọc tệp ảnh QR."));
    } finally {
      setLoading(false);
      if (qrFileRef.current) qrFileRef.current.value = "";
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const s = await api.createServer(token, name, iconUrl);
      setName("");
      onJoined(s);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not create Space", "Không thể tạo Không gian")
      );
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    const cleanCode = extractInviteCode(code);
    if (!cleanCode) return;
    setLoading(true);
    setError(null);
    try {
      const s = await api.joinInvite(token, cleanCode);
      setCode("");
      setPreview(null);
      onJoined(s);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not join Space", "Không thể gia nhập Không gian")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <PikoModal
      open={open}
      onClose={() => {
        stopScanner();
        onClose();
      }}
      title={tx("Create or Join Space", "Tạo hoặc Gia nhập Không gian")}
      icon="compass"
      maxWidthClass="max-w-lg"
    >
      <div className="piko-scroll overflow-y-auto p-6">
        <div className="piko-sunken flex rounded-2xl p-1">
          <button
            type="button"
            onClick={() => {
              setTab("create");
              setError(null);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "create"
                ? "bg-gradient-to-r from-coral-500 to-coral-400 text-white shadow-glow-coral"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name="sparkles" size={14} />
            {tx("Create New Space", "Tạo Không gian mới")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("join");
              setError(null);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "join"
                ? "bg-mint-400 text-twilight-950 shadow-glow-mint"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name="invite" size={14} />
            {tx("Join via Code / QR", "Gia nhập qua Mã / QR")}
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2.5 text-xs font-semibold text-coral-400">
            <PikoIcon name="warning" size={15} />
            <span>{error}</span>
          </div>
        )}

        {tab === "create" ? (
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-soft">
                {tx("Community Space Name", "Tên Không gian cộng đồng")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tx("e.g. Twilight Design Hub...", "VD: Trạm Thiết Kế Hoàng Hôn...")}
                className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-coral-400"
              />
            </div>

            <PikoSpaceIconPicker value={iconUrl} spaceName={name} onChange={setIconUrl} />

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-coral-500 to-coral-400 py-2.5 text-sm font-extrabold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-60"
            >
              <PikoIcon name="rocket" size={16} />
              {loading
                ? tx("Launching...", "Đang khởi tạo...")
                : tx("Launch Space", "Khởi tạo Không gian")}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-soft">
                {tx("Invite Code or Link", "Mã mời hoặc đường dẫn")}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setPreview(null);
                  }}
                  placeholder={tx("Paste invite code or link...", "Dán mã mời hoặc link tham gia...")}
                  className="piko-sunken flex-1 rounded-xl px-3.5 py-2.5 font-mono text-xs text-ink outline-none focus:border-mint-400"
                />
                <button
                  type="button"
                  onClick={() => verifyCode(code)}
                  disabled={loading || !code.trim()}
                  className="piko-pill rounded-xl px-4 text-xs font-extrabold text-ink hover:border-mint-400/50 disabled:opacity-50"
                >
                  {tx("Verify", "Kiểm tra")}
                </button>
              </div>
            </div>

            {/* QR Scan Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => (scanning ? stopScanner() : startScanner())}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-extrabold transition ${
                  scanning
                    ? "border-coral-400 bg-coral-500/20 text-coral-400"
                    : "border-mint-400/40 bg-mint-400/12 text-mint-400 hover:bg-mint-400/20"
                }`}
              >
                <PikoIcon name={scanning ? "close" : "camera"} size={15} />
                {scanning
                  ? tx("Stop Camera", "Tắt Camera")
                  : tx("Scan QR (Camera)", "Quét QR (Camera)")}
              </button>

              <input
                ref={qrFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleQrImageUpload}
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => qrFileRef.current?.click()}
                className="piko-pill flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-ink hover:border-coral-400/50"
              >
                <PikoIcon name="image" size={15} />
                {tx("Upload QR Image", "Chọn ảnh QR")}
              </button>
            </div>

            {/* Live Camera QR Scanner Viewport */}
            {scanning && (
              <div className="relative overflow-hidden rounded-2xl border border-mint-400/50 bg-black shadow-glow-mint">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="aspect-video w-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-40 w-40 rounded-2xl border-2 border-mint-400/90 shadow-[0_0_0_9999px_rgba(9,10,24,0.45)]" />
                </div>
                <div className="absolute bottom-2.5 inset-x-0 text-center text-[11px] font-bold text-white drop-shadow">
                  {tx("Point camera at a Piko invite QR code", "Đưa mã QR mời vào khung hình")}
                </div>
              </div>
            )}

            {preview && (
              <div className="rounded-2xl border border-mint-400/40 bg-mint-400/12 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-mint-400">
                  <PikoIcon name="verified" size={15} />
                  {tx("Valid invite! You are invited to:", "Mã mời hợp lệ! Bạn được mời tham gia:")}
                </div>
                <div className="mt-1.5 text-lg font-extrabold text-ink">{preview.serverName}</div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  {tx("Expires:", "Hiệu lực đến:")} {new Date(preview.expiresAt).toLocaleString(locale)}
                </div>
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={loading}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mint-400 py-2.5 text-xs font-extrabold text-twilight-950 transition hover:brightness-110"
                >
                  <PikoIcon name="rocket" size={15} />
                  {tx("Join Space Now", "Gia nhập Không gian ngay")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </PikoModal>
  );
};
