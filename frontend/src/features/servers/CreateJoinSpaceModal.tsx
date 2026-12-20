import React, { useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { InvitePreview, pikoAsset, ServerResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

const SPACE_ICONS = ["sparkles", "rocket", "game", "music", "compass", "star", "crown", "heart", "diamond", "palette"];

interface CreateJoinSpaceModalProps {
  open: boolean;
  onClose: () => void;
  token: string;
  api: PikoApiClient;
  onJoined: (server: ServerResponse) => void;
}

export const CreateJoinSpaceModal: React.FC<CreateJoinSpaceModalProps> = ({
  open,
  onClose,
  token,
  api,
  onJoined,
}) => {
  const [tab, setTab] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("sparkles");
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const s = await api.createServer(token, name, `piko:${icon}`);
      setName("");
      onJoined(s);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo Không gian");
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const p = await api.previewInvite(code);
      setPreview(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mã mời không hợp lệ hoặc đã hết hạn");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await api.joinInvite(token, code);
      setCode("");
      setPreview(null);
      onJoined(s);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gia nhập Không gian");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in w-full max-w-md p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Tạo hoặc Gia nhập Không gian</h2>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        <div className="piko-pill mt-4 flex rounded-xl p-1">
          <button
            type="button"
            onClick={() => { setTab("create"); setError(null); }}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition ${
              tab === "create" ? "bg-coral-500 text-white" : "text-ink-soft"
            }`}
          >
            + Tạo mới
          </button>
          <button
            type="button"
            onClick={() => { setTab("join"); setError(null); }}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition ${
              tab === "join" ? "bg-mint-400 text-twilight-950" : "text-ink-soft"
            }`}
          >
            Nhập mã mời
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs text-coral-400">
            {error}
          </div>
        )}

        {tab === "create" ? (
          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Tên Không gian</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="CLB Thiết kế Twilight..."
                className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Biểu tượng Piko</label>
              <div className="grid grid-cols-5 gap-2">
                {SPACE_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`flex items-center justify-center rounded-xl border p-2.5 transition ${
                      icon === ic
                        ? "border-coral-400 bg-coral-500/20 shadow-glow-coral"
                        : "border-white/10 bg-white/5 hover:border-white/25"
                    }`}
                  >
                    <img src={pikoAsset(`icons/${ic}.svg`)} alt={ic} className="h-6 w-6" />
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 py-2.5 text-sm font-bold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? "Đang tạo..." : "Tạo Không gian"}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Mã mời (32 ký tự)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => { setCode(e.target.value); setPreview(null); }}
                  placeholder="Dán mã mời vào đây..."
                  className="piko-pill flex-1 rounded-xl px-3.5 py-2 text-xs font-mono text-ink outline-none focus:border-mint-400"
                />
                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={loading}
                  className="rounded-xl bg-white/10 px-3 text-xs font-semibold text-ink hover:bg-white/15"
                >
                  Xem trước
                </button>
              </div>
            </div>

            {preview && (
              <div className="rounded-2xl border border-mint-400/40 bg-mint-400/10 p-4">
                <div className="text-xs text-ink-muted">Bạn được mời vào Không gian</div>
                <div className="mt-1 text-base font-bold text-ink">{preview.serverName}</div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  Hết hạn: {new Date(preview.expiresAt).toLocaleString("vi-VN")}
                </div>
                <button
                  type="button"
                  onClick={handleJoin}
                  disabled={loading}
                  className="mt-3 w-full rounded-xl bg-mint-400 py-2 text-xs font-bold text-twilight-950 transition hover:brightness-110"
                >
                  Xác nhận gia nhập
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
