import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  ChannelPermissionResponse,
  ChannelResponse,
  colorHexToCss,
  Permissions,
  RoleResponse,
} from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

const CHANNEL_PERMS: Array<{ key: keyof typeof Permissions; label: string; desc: string }> = [
  { key: "VIEW_CHANNEL", label: "Xem kênh", desc: "Ẩn kênh con nếu bị từ chối ở Danh mục." },
  { key: "SEND_MESSAGES", label: "Gửi tin nhắn", desc: "Gửi và sửa tin nhắn trong kênh." },
  { key: "ATTACH_FILES", label: "Đính kèm ảnh", desc: "Tải ảnh lên và gửi kèm tin nhắn." },
  { key: "MANAGE_MESSAGES", label: "Quản lý tin nhắn", desc: "Xóa tin nhắn của thành viên khác." },
  { key: "CONNECT", label: "Kết nối phòng thoại", desc: "Vào phòng VOICE / STAGE." },
  { key: "SPEAK", label: "Phát biểu / Micro", desc: "Cho phép bật mic, camera và chia sẻ màn hình." },
];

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
  const [overwrites, setOverwrites] = useState<ChannelPermissionResponse[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number>(roles[0]?.roleId ?? 0);
  const [allow, setAllow] = useState(0);
  const [deny, setDeny] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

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
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Chỉ Chủ/Admin mới xem được ghi đè quyền" });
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

  if (!open || !channel) return null;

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
      setMsg({ type: "ok", text: "Đã cập nhật ghi đè quyền kênh!" });
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Không thể lưu quyền kênh" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2">
            <PikoIcon name="lock" size={20} />
            <div>
              <h2 className="text-base font-bold text-ink">Phân quyền riêng: {channel.name}</h2>
              <p className="text-xs text-ink-muted">
                Loại {channel.type} • Quy tắc: (perms &amp; ~deny) | allow (1 bit chỉ ở allow hoặc deny)
              </p>
            </div>
          </div>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-12">
          <div className="space-y-1.5 sm:col-span-4">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Chọn vai trò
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
                  <span className="flex items-center gap-2 truncate font-semibold text-ink">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorHexToCss(r.colorHex) }} />
                    {r.name}
                  </span>
                  {hasOw && <span className="h-2 w-2 rounded-full bg-amberwarm-400" title="Có ghi đè" />}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 sm:col-span-8">
            {msg && (
              <div
                className={`rounded-xl px-3 py-2 text-xs font-medium ${
                  msg.type === "ok"
                    ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                    : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
                }`}
              >
                {msg.text}
              </div>
            )}

            {CHANNEL_PERMS.map((p) => {
              const bit = Permissions[p.key];
              const state = getState(bit);
              return (
                <div key={p.key} className="piko-pill flex items-center justify-between gap-3 rounded-2xl p-3">
                  <div>
                    <div className="text-xs font-bold text-ink">{p.label}</div>
                    <div className="text-[10px] text-ink-muted">{p.desc}</div>
                  </div>
                  <div className="inline-flex shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/20">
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
                        className={`px-2.5 py-1 text-xs font-bold transition ${
                          state === st ? activeCls : "text-ink-muted hover:text-ink"
                        }`}
                        title={st === "deny" ? "Từ chối" : st === "allow" ? "Cho phép" : "Kế thừa"}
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
                className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white shadow-glow-coral hover:brightness-110"
              >
                {saving ? "Đang lưu..." : "Lưu ghi đè"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
