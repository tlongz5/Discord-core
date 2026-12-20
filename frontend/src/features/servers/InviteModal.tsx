import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { CreatedInviteResponse, InviteResponse, ServerResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  server: ServerResponse;
  token: string;
  api: PikoApiClient;
}

export const InviteModal: React.FC<InviteModalProps> = ({ open, onClose, server, token, api }) => {
  const [invites, setInvites] = useState<InviteResponse[]>([]);
  const [created, setCreated] = useState<CreatedInviteResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const list = await api.getInvites(token, server.id);
      setInvites(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được danh sách lời mời");
    }
  };

  useEffect(() => {
    if (open) {
      setCreated(null);
      setError(null);
      setCopied(false);
      load();
    }
  }, [open, server.id]);

  if (!open) return null;

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const inv = await api.createInvite(token, server.id);
      setCreated(inv);
      setCopied(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không có quyền tạo mã mời");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRevoke = async (id: number) => {
    try {
      await api.deleteInvite(token, server.id, id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thu hồi được lời mời");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in w-full max-w-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PikoIcon name="invite" size={20} />
            <div>
              <h2 className="text-base font-bold text-ink">Mời bạn vào {server.name}</h2>
              <p className="text-xs text-ink-muted">Mã mời 32 ký tự • hiệu lực 7 ngày • lưu băm SHA-256</p>
            </div>
          </div>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs text-coral-400">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleCreate}
          disabled={loading}
          className="mt-4 w-full rounded-xl bg-gradient-to-r from-mint-500 to-mint-400 py-2.5 text-sm font-bold text-twilight-950 transition hover:brightness-110 disabled:opacity-60"
        >
          {loading ? "Đang tạo mã..." : "+ Tạo mã mời mới (7 ngày)"}
        </button>

        {created && (
          <div className="mt-3 rounded-2xl border border-mint-400/40 bg-mint-400/10 p-3.5">
            <div className="text-[11px] font-semibold text-mint-400">Mã mời mới (chỉ hiển thị một lần!):</div>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-black/25 px-2.5 py-1.5 font-mono text-xs text-ink">
                {created.code}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-lg bg-mint-400 px-3 py-1.5 text-xs font-bold text-twilight-950"
              >
                {copied ? "Đã chép!" : "Chép"}
              </button>
            </div>
            <div className="mt-1 text-[11px] text-ink-muted">
              Hết hạn: {new Date(created.expiresAt).toLocaleString("vi-VN")}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 text-xs font-semibold text-ink-soft">
            Lời mời đang hoạt động ({invites.length})
          </div>
          <div className="piko-scroll max-h-56 space-y-2 overflow-y-auto">
            {invites.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 py-6 text-center text-xs text-ink-muted">
                Chưa có lời mời nào đang hoạt động.
              </div>
            ) : (
              invites.map((inv) => (
                <div key={inv.id} className="piko-pill flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-ink">Lời mời #{inv.id}</div>
                    <div className="text-[11px] text-ink-muted">
                      Hết hạn: {new Date(inv.expiresAt).toLocaleString("vi-VN")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevoke(inv.id)}
                    className="rounded-lg border border-coral-500/30 bg-coral-500/15 px-2.5 py-1 text-[11px] font-semibold text-coral-400 hover:bg-coral-500/25"
                  >
                    Thu hồi
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
