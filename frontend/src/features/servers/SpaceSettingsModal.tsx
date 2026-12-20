import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { pikoAsset, RoleResponse, ServerResponse, UserResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { RolesManagerTab } from "../roles/RolesManagerTab";
import { BansManagerTab } from "../roles/BansManagerTab";

const ICON_CHOICES = ["sparkles", "rocket", "game", "music", "compass", "star", "crown", "heart", "diamond", "palette", "latte", "server"];

interface SpaceSettingsModalProps {
  open: boolean;
  onClose: () => void;
  server: ServerResponse;
  currentUser: UserResponse;
  roles: RoleResponse[];
  token: string;
  api: PikoApiClient;
  onRefreshRoles: () => Promise<void>;
  onServerUpdated: (server: ServerResponse) => void;
  onServerDeleted: (serverId: number) => void;
}

export const SpaceSettingsModal: React.FC<SpaceSettingsModalProps> = ({
  open,
  onClose,
  server,
  currentUser,
  roles,
  token,
  api,
  onRefreshRoles,
  onServerUpdated,
  onServerDeleted,
}) => {
  const [tab, setTab] = useState<"general" | "roles" | "bans">("general");
  const [name, setName] = useState(server.name);
  const [iconUrl, setIconUrl] = useState<string | null>(server.iconUrl);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const isOwner = server.ownerId === currentUser.id;

  useEffect(() => {
    if (open) {
      setName(server.name);
      setIconUrl(server.iconUrl);
      setMsg(null);
    }
  }, [open, server]);

  if (!open) return null;

  const handleSaveGeneral = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const updated = await api.updateServer(token, server.id, { name, iconUrl });
      onServerUpdated(updated);
      setMsg({ type: "ok", text: "Đã cập nhật thông tin Không gian!" });
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Không thể cập nhật" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSpace = async () => {
    if (!window.confirm(`Xóa vĩnh viễn Không gian "${server.name}"? Mọi kênh và tin nhắn sẽ mất.`)) return;
    setSaving(true);
    try {
      await api.deleteServer(token, server.id);
      onServerDeleted(server.id);
      onClose();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Không thể xóa Không gian" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <PikoIcon name="settings" size={20} />
            <div>
              <h2 className="text-base font-bold text-ink">Cài đặt Không gian — {server.name}</h2>
              <p className="text-xs text-ink-muted">Quản lý thông tin, Vai trò Bitmask và Danh sách bị chặn</p>
            </div>
          </div>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        <div className="flex gap-2 border-b border-white/10 px-6 py-3">
          {(
            [
              ["general", "Tổng quan"],
              ["roles", `Vai trò (${roles.length})`],
              ["bans", "Danh sách bị chặn"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                tab === id
                  ? "bg-coral-500 text-white shadow-glow-coral"
                  : "piko-pill text-ink-soft hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-6">
          {tab === "general" && (
            <div className="max-w-lg space-y-4">
              {msg && (
                <div
                  className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                    msg.type === "ok"
                      ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                      : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
                  }`}
                >
                  {msg.text}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Tên Không gian</label>
                <input
                  type="text"
                  disabled={!isOwner}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Biểu tượng Piko</label>
                <div className="grid grid-cols-6 gap-2">
                  {ICON_CHOICES.map((ic) => {
                    const code = `piko:${ic}`;
                    return (
                      <button
                        key={ic}
                        type="button"
                        disabled={!isOwner}
                        onClick={() => setIconUrl(code)}
                        className={`flex items-center justify-center rounded-xl border p-2.5 transition disabled:opacity-50 ${
                          iconUrl === code
                            ? "border-coral-400 bg-coral-500/20"
                            : "border-white/10 bg-white/5 hover:border-white/25"
                        }`}
                      >
                        <img
                          src={pikoAsset(ic === "latte" ? `avatars/${ic}.svg` : `icons/${ic}.svg`)}
                          alt={ic}
                          className="h-6 w-6"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {isOwner ? (
                <div className="flex items-center justify-between pt-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeleteSpace}
                    className="rounded-xl border border-coral-500/40 bg-coral-500/15 px-4 py-2 text-xs font-bold text-coral-400 hover:bg-coral-500/25"
                  >
                    Xóa Không gian
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveGeneral}
                    className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white shadow-glow-coral hover:brightness-110"
                  >
                    {saving ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">Chỉ Chủ Không gian mới có thể đổi tên, biểu tượng hoặc xóa.</p>
              )}
            </div>
          )}

          {tab === "roles" && (
            <RolesManagerTab
              server={server}
              roles={roles}
              token={token}
              api={api}
              onRefreshRoles={onRefreshRoles}
            />
          )}

          {tab === "bans" && <BansManagerTab server={server} token={token} api={api} />}
        </div>
      </div>
    </div>
  );
};
