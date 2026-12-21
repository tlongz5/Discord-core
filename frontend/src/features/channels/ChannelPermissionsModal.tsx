import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  ChannelPermissionResponse,
  ChannelResponse,
  colorHexToCss,
  Permissions,
  RoleResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";

type TriState = "deny" | "inherit" | "allow";

interface ChannelPermissionsModalProps {
  open: boolean;
  onClose: () => void;
  channel: ChannelResponse | null;
  roles: RoleResponse[];
  token: string;
  api: PikoApiClient;
  onSaved: () => Promise<void>;
}

export const ChannelPermissionsModal: React.FC<ChannelPermissionsModalProps> = ({
  open,
  onClose,
  channel,
  roles,
  token,
  api,
  onSaved,
}) => {
  const { tx } = useI18n();
  const [overwrites, setOverwrites] = useState<ChannelPermissionResponse[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(roles[0]?.roleId ?? 0);
  const [allow, setAllow] = useState(0);
  const [deny, setDeny] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const channelPerms: Array<{ key: keyof typeof Permissions; label: string; desc: string }> = [
    {
      key: "VIEW_CHANNEL",
      label: tx("View Room", "Xem kênh"),
      desc: tx("Hides child rooms if denied on Category.", "Ẩn kênh con nếu bị từ chối ở cấp Danh mục."),
    },
    {
      key: "SEND_MESSAGES",
      label: tx("Send Messages", "Gửi tin nhắn"),
      desc: tx("Send and edit own messages in this room.", "Gửi và sửa tin nhắn trong kênh."),
    },
    {
      key: "ATTACH_FILES",
      label: tx("Attach Images", "Đính kèm ảnh"),
      desc: tx("Upload and attach images to messages.", "Tải ảnh lên và gửi kèm tin nhắn."),
    },
    {
      key: "MANAGE_MESSAGES",
      label: tx("Manage Messages", "Quản lý tin nhắn"),
      desc: tx("Delete other members' messages.", "Xóa tin nhắn của thành viên khác."),
    },
    {
      key: "CONNECT",
      label: tx("Connect Audio", "Kết nối phòng thoại"),
      desc: tx("Join VOICE / STAGE audio lounges.", "Tham gia các phòng VOICE / STAGE."),
    },
    {
      key: "SPEAK",
      label: tx("Speak / Stream", "Phát biểu / Micro"),
      desc: tx("Enable mic, camera, and screen share.", "Bật micro, camera và chia sẻ màn hình."),
    },
  ];

  const load = async () => {
    if (!channel) return;
    setMsg(null);
    try {
      const list = await api.getChannelPermissions(token, channel.id);
      setOverwrites(list);
      const roleId = selectedRoleId || roles[0]?.roleId;
      if (roleId) {
        setSelectedRoleId(roleId);
        const found = list.find((o) => o.roleId === roleId);
        setAllow(found?.allow ?? 0);
        setDeny(found?.deny ?? 0);
      }
    } catch (err) {
      setMsg({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : tx("Only Owner/Admin can inspect permission overwrites", "Chỉ Chủ/Admin mới xem được ghi đè quyền"),
      });
    }
  };

  useEffect(() => {
    if (open && channel) {
      load();
    }
  }, [open, channel?.id]);

  useEffect(() => {
    const found = overwrites.find((o) => o.roleId === selectedRoleId);
    setAllow(found?.allow ?? 0);
    setDeny(found?.deny ?? 0);
  }, [selectedRoleId, overwrites]);

  const getState = (bit: number): TriState => {
    if ((allow & bit) === bit) return "allow";
    if ((deny & bit) === bit) return "deny";
    return "inherit";
  };

  const setState = (bit: number, state: TriState) => {
    let nextAllow = allow & ~bit;
    let nextDeny = deny & ~bit;
    if (state === "allow") nextAllow |= bit;
    if (state === "deny") nextDeny |= bit;
    setAllow(nextAllow);
    setDeny(nextDeny);
  };

  const handleSave = async () => {
    if (!channel) return;
    setSaving(true);
    setMsg(null);
    try {
      if (allow === 0 && deny === 0) {
        await api.deleteChannelPermission(token, channel.id, selectedRoleId);
      } else {
        await api.putChannelPermission(token, channel.id, selectedRoleId, allow, deny);
      }
      await load();
      await onSaved();
      setMsg({
        type: "ok",
        text: tx("Permission overwrites saved!", "Đã cập nhật ghi đè quyền kênh!"),
      });
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Could not save overwrites", "Không thể lưu quyền kênh"),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PikoModal
      open={Boolean(open && channel)}
      onClose={onClose}
      title={tx(`Permissions — ${channel?.name ?? ""}`, `Phân quyền — ${channel?.name ?? ""}`)}
      icon="lock"
      maxWidthClass="max-w-2xl"
    >
      {channel && (
        <div className="piko-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-12">
          <div className="space-y-1.5 sm:col-span-4">
            <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
              {tx("Select Role", "Chọn vai trò")}
            </div>
            {roles.map((r) => {
              const hasOw = overwrites.some((o) => o.roleId === r.roleId);
              return (
                <button
                  key={r.roleId}
                  type="button"
                  onClick={() => setSelectedRoleId(r.roleId)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                    selectedRoleId === r.roleId
                      ? "bg-coral-500/20 ring-1 ring-coral-400"
                      : "piko-pill hover:bg-white/10"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate font-bold text-ink">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: colorHexToCss(r.colorHex) }}
                    />
                    {r.name}
                  </span>
                  {hasOw && (
                    <span
                      className="h-2 w-2 rounded-full bg-amberwarm-400"
                      title={tx("Has overwrite", "Có ghi đè")}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 sm:col-span-8">
            {msg && (
              <div
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                  msg.type === "ok"
                    ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                    : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
                }`}
              >
                <PikoIcon name={msg.type === "ok" ? "verified" : "warning"} size={14} />
                <span>{msg.text}</span>
              </div>
            )}

            {channelPerms.map((p) => {
              const bit = Permissions[p.key];
              const state = getState(bit);
              return (
                <div key={p.key} className="piko-pill flex items-center justify-between gap-3 rounded-2xl p-3">
                  <div>
                    <div className="text-xs font-extrabold text-ink">{p.label}</div>
                    <div className="text-[10px] text-ink-muted">{p.desc}</div>
                  </div>
                  <div className="piko-sunken inline-flex shrink-0 overflow-hidden rounded-xl p-0.5">
                    {(
                      [
                        ["deny", "✕", "bg-coral-500 text-white"],
                        ["inherit", "/", "bg-white/20 text-ink"],
                        ["allow", "✓", "bg-mint-400 text-twilight-950"],
                      ] as const
                    ).map(([st, label, activeCls]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setState(bit, st)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                          state === st ? activeCls : "text-ink-muted hover:text-ink"
                        }`}
                        title={
                          st === "deny"
                            ? tx("Deny", "Từ chối")
                            : st === "allow"
                            ? tx("Allow", "Cho phép")
                            : tx("Inherit", "Kế thừa")
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-[10px] text-ink-muted">
                allow={allow} • deny={deny}
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-5 py-2 text-xs font-extrabold text-white shadow-glow-coral hover:brightness-110"
              >
                <PikoIcon name="verified" size={14} />
                {saving ? tx("Saving...", "Đang lưu...") : tx("Save Overwrites", "Lưu ghi đè")}
              </button>
            </div>
          </div>
        </div>
      )}
    </PikoModal>
  );
};
