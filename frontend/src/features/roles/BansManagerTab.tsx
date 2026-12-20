import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ServerBanResponse, ServerResponse } from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";

interface BansManagerTabProps {
  server: ServerResponse;
  token: string;
  api: PikoApiClient;
}

export const BansManagerTab: React.FC<BansManagerTabProps> = ({ server, token, api }) => {
  const [bans, setBans] = useState<ServerBanResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setBans(await api.getBans(token, server.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bạn không có quyền xem danh sách bị chặn");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [server.id]);

  const handleUnban = async (userId: number) => {
    try {
      await api.unbanMember(token, server.id, userId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gỡ chặn");
    }
  };

  if (loading) {
    return <div className="py-10 text-center text-xs text-ink-muted">Đang tải danh sách bị chặn...</div>;
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs text-coral-400">
          {error}
        </div>
      )}
      {bans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 py-12 text-center text-xs text-ink-muted">
          Không có thành viên nào đang bị chặn.
        </div>
      ) : (
        <div className="piko-scroll max-h-[52vh] space-y-2 overflow-y-auto">
          {bans.map((b) => (
            <div key={b.userId} className="piko-pill flex items-center justify-between rounded-2xl px-4 py-2.5">
              <div className="flex items-center gap-3">
                <PikoAvatar
                  avatarUrl={b.avatarUrl}
                  decorationUrl={b.avatarDecorationUrl}
                  name={b.username}
                  size={40}
                  animated={false}
                />
                <div>
                  <div className="text-sm font-semibold text-ink">{b.username}</div>
                  <div className="text-[11px] text-ink-muted">
                    {b.bannedAt ? `Bị chặn lúc ${new Date(b.bannedAt).toLocaleString("vi-VN")}` : "Đã bị chặn"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleUnban(b.userId)}
                className="rounded-xl border border-mint-400/40 bg-mint-400/15 px-3.5 py-1.5 text-xs font-bold text-mint-400 hover:bg-mint-400/25"
              >
                Gỡ chặn
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
