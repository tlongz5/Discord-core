import React, { useEffect, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { RoleResponse, ServerResponse, UserResponse } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";
import { PikoSpaceIconPicker } from "../../components/piko/PikoSpaceIconPicker";
import { RolesManagerTab } from "../roles/RolesManagerTab";
import { BansManagerTab } from "../roles/BansManagerTab";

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
  const { tx } = useI18n();
  const [tab, setTab] = useState<"general" | "roles" | "bans">("general");
  const [name, setName] = useState(server.name);
  const [iconUrl, setIconUrl] = useState<string | null>(server.iconUrl);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isOwner = server.ownerId === currentUser.id;

  useEffect(() => {
    if (open) {
      setName(server.name);
      setIconUrl(server.iconUrl);
      setMsg(null);
    }
  }, [open, server]);

  const handleSaveGeneral = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const updated = await api.updateServer(token, server.id, { name, iconUrl });
      onServerUpdated(updated);
      setMsg({
        type: "ok",
        text: tx("Space details updated!", "Đã cập nhật thông tin Không gian!"),
      });
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Could not update Space", "Không thể cập nhật"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadIcon = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      const res = await api.uploadImage(token, file);
      setIconUrl(res.url);
      setMsg({
        type: "ok",
        text: tx("Emblem uploaded! Click 'Save Changes' to apply.", "Đã tải ảnh biểu tượng! Nhấn 'Lưu thay đổi' để hoàn tất."),
      });
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Upload failed", "Lỗi tải ảnh"),
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDeleteSpace = async () => {
    if (
      !window.confirm(
        tx(
          `Permanently delete Space "${server.name}"? All channels and messages will be lost.`,
          `Xóa vĩnh viễn Không gian "${server.name}"? Mọi kênh và tin nhắn sẽ mất.`
        )
      )
    )
      return;
    setSaving(true);
    try {
      await api.deleteServer(token, server.id);
      onServerDeleted(server.id);
      onClose();
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Could not delete Space", "Không thể xóa Không gian"),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PikoModal
      open={open}
      onClose={onClose}
      title={`${tx("Space Settings", "Cài đặt Không gian")} — ${server.name}`}
      icon="settings"
      maxWidthClass="max-w-4xl"
    >
      <div className="flex shrink-0 gap-2 border-b piko-divider px-6 py-3">
        {(
          [
            ["general", tx("Overview & Emblem", "Tổng quan & Biểu tượng"), "compass"],
            ["roles", tx(`Roles & Perms (${roles.length})`, `Vai trò & Quyền (${roles.length})`), "shield"],
            ["bans", tx("Banned List", "Danh sách bị chặn"), "ban"],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              tab === id
                ? "bg-gradient-to-r from-coral-500 to-coral-400 text-white shadow-glow-coral"
                : "piko-pill text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name={icon} size={15} />
            {label}
          </button>
        ))}
      </div>

      <div className="piko-scroll flex min-h-0 flex-1 flex-col overflow-y-auto p-6">
        {tab === "general" && (
          <div className="max-w-2xl space-y-5">
            {msg && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  msg.type === "ok"
                    ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                    : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
                }`}
              >
                <PikoIcon name={msg.type === "ok" ? "verified" : "warning"} size={15} />
                <span>{msg.text}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-soft">
                {tx("Space Name", "Tên Không gian")}
              </label>
              <input
                type="text"
                disabled={!isOwner}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-coral-400 disabled:opacity-60"
              />
            </div>

            <PikoSpaceIconPicker
              value={iconUrl}
              spaceName={name}
              disabled={!isOwner}
              onChange={setIconUrl}
            />

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleUploadIcon}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="piko-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-ink-soft hover:text-ink"
                >
                  <PikoIcon name="upload" size={14} />
                  {uploading
                    ? tx("Uploading...", "Đang tải ảnh...")
                    : tx("Upload Custom Emblem", "Tải ảnh biểu tượng riêng")}
                </button>
                {iconUrl && (
                  <button
                    type="button"
                    onClick={() => setIconUrl(null)}
                    className="piko-pill rounded-xl px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                  >
                    {tx("Use Initials Badge", "Dùng chữ cái mặc định")}
                  </button>
                )}
              </div>
            )}

            {isOwner ? (
              <div className="flex items-center justify-between border-t piko-divider pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleDeleteSpace}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-coral-500/40 bg-coral-500/15 px-4 py-2 text-xs font-extrabold text-coral-400 hover:bg-coral-500/25"
                >
                  <PikoIcon name="trash" size={14} />
                  {tx("Delete Space", "Xóa Không gian")}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveGeneral}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-5 py-2.5 text-xs font-extrabold text-white shadow-glow-coral hover:brightness-110"
                >
                  <PikoIcon name="verified" size={15} />
                  {saving ? tx("Saving...", "Đang lưu...") : tx("Save Changes", "Lưu thay đổi")}
                </button>
              </div>
            ) : (
              <p className="rounded-xl border piko-divider p-3 text-xs text-ink-muted">
                {tx(
                  "Only the Space Owner can rename, change the emblem, or delete this Space.",
                  "Chỉ Chủ Không gian mới có quyền đổi tên, thay biểu tượng hoặc xóa Không gian này."
                )}
              </p>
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
    </PikoModal>
  );
};
