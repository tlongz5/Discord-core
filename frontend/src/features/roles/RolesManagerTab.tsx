import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  colorHexToCss,
  cssToColorHex,
  Permissions,
  RoleResponse,
  ServerResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";

interface RolesManagerTabProps {
  server: ServerResponse;
  roles: RoleResponse[];
  token: string;
  api: PikoApiClient;
  onRefreshRoles: () => Promise<void>;
}

export const RolesManagerTab: React.FC<RolesManagerTabProps> = ({
  server,
  roles,
  token,
  api,
  onRefreshRoles,
}) => {
  const { tx } = useI18n();
  const [selectedId, setSelectedId] = useState<number | "new">(roles[0]?.roleId ?? "new");
  const [name, setName] = useState("");
  const [color, setColor] = useState("#2DD4BF");
  const [position, setPosition] = useState(1);
  const [perms, setPerms] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const permissionMeta: Array<{ key: keyof typeof Permissions; label: string; desc: string }> = [
    { key: "VIEW_CHANNEL", label: tx("View Rooms", "Xem kênh"), desc: tx("See and read room content.", "Cho phép nhìn thấy và đọc nội dung kênh.") },
    { key: "SEND_MESSAGES", label: tx("Send Messages", "Gửi tin nhắn"), desc: tx("Send and edit own messages.", "Gửi và sửa tin nhắn của chính mình.") },
    { key: "ATTACH_FILES", label: tx("Attach Images", "Đính kèm ảnh"), desc: tx("Upload images via Cloudinary.", "Gửi hình ảnh qua Cloudinary trong tin nhắn.") },
    { key: "MANAGE_MESSAGES", label: tx("Manage Messages", "Quản lý tin nhắn"), desc: tx("Delete messages from other members.", "Xóa tin nhắn của người khác trong kênh.") },
    { key: "CREATE_INSTANT_INVITE", label: tx("Create Invites", "Tạo lời mời"), desc: tx("Generate 7-day invite codes.", "Tạo mã mời thành viên mới vào Không gian.") },
    { key: "KICK_MEMBERS", label: tx("Kick Members", "Đuổi thành viên (Kick)"), desc: tx("Remove lower-ranked members.", "Đuổi người có thứ bậc role thấp hơn.") },
    { key: "BAN_MEMBERS", label: tx("Ban Members", "Chặn vĩnh viễn (Ban)"), desc: tx("Ban, unban, and view ban list.", "Chặn, gỡ chặn và xem danh sách bị chặn.") },
    { key: "MANAGE_CHANNELS", label: tx("Manage Rooms", "Quản lý kênh"), desc: tx("Create, rename, and delete rooms.", "Tạo, đổi tên và xóa danh mục / kênh.") },
    { key: "MANAGE_ROLES", label: tx("Manage Roles", "Quản lý vai trò"), desc: tx("Create/edit roles and assign to members.", "Tạo/sửa vai trò và gán role cho thành viên.") },
    { key: "CONNECT", label: tx("Connect Audio", "Kết nối phòng thoại"), desc: tx("Join VOICE and STAGE lounges.", "Vào các kênh VOICE và STAGE.") },
    { key: "SPEAK", label: tx("Speak / Stream", "Phát biểu / Micro"), desc: tx("Use mic, camera, and screen share.", "Bật micro, camera và chia sẻ màn hình.") },
    { key: "ADMINISTRATOR", label: tx("Administrator", "Quản trị tối cao (Admin)"), desc: tx("Full access; bypasses channel overwrites.", "Toàn quyền và bỏ qua mọi ghi đè cấp kênh.") },
  ];

  const selectedRole = selectedId === "new" ? null : roles.find((r) => r.roleId === selectedId) || null;

  useEffect(() => {
    if (selectedId === "new") {
      setName(tx("New Role", "Vai trò mới"));
      setColor("#2DD4BF");
      setPosition(Math.max(1, ...roles.map((r) => r.position + 1)));
      setPerms(1559);
    } else if (selectedRole) {
      setName(selectedRole.name);
      setColor(colorHexToCss(selectedRole.colorHex, "#B9BCD8"));
      setPosition(selectedRole.position);
      setPerms(selectedRole.permissions);
    }
    setMsg(null);
  }, [selectedId, roles.length]);

  const togglePerm = (bit: number) => {
    setPerms((prev) => ((prev & bit) === bit ? prev & ~bit : prev | bit));
  };

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const payload = {
        name: name.trim(),
        colorHex: cssToColorHex(color),
        permissions: perms,
        position: selectedRole?.position === 0 ? 0 : Math.max(1, position),
      };
      if (selectedId === "new") {
        const created = await api.createRole(token, server.id, payload);
        await onRefreshRoles();
        setSelectedId(created.roleId);
        setMsg({
          type: "ok",
          text: tx(`Created role "${created.name}"`, `Đã tạo vai trò "${created.name}"`),
        });
      } else {
        await api.updateRole(token, server.id, selectedId, payload);
        await onRefreshRoles();
        setMsg({
          type: "ok",
          text: tx("Role changes saved!", "Đã lưu thay đổi vai trò!"),
        });
      }
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Could not save role", "Không thể lưu vai trò"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedRole || selectedRole.position === 0) return;
    setSaving(true);
    setMsg(null);
    try {
      await api.deleteRole(token, server.id, selectedRole.roleId);
      await onRefreshRoles();
      setSelectedId("new");
      setMsg({ type: "ok", text: tx("Role deleted", "Đã xóa vai trò") });
    } catch (err) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : tx("Could not delete role", "Không thể xóa vai trò"),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-12">
      <div className="flex flex-col gap-2 md:col-span-4">
        <button
          type="button"
          onClick={() => setSelectedId("new")}
          className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
            selectedId === "new"
              ? "bg-mint-400 text-twilight-950"
              : "piko-pill text-mint-400 hover:border-mint-400/50"
          }`}
        >
          {tx("+ Create New Role", "+ Tạo vai trò mới")}
        </button>
        <div className="piko-scroll flex-1 space-y-1.5 overflow-y-auto">
          {roles.map((r) => (
            <button
              key={r.roleId}
              type="button"
              onClick={() => setSelectedId(r.roleId)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                selectedId === r.roleId
                  ? "bg-coral-500/20 ring-1 ring-coral-400"
                  : "piko-pill hover:bg-white/10"
              }`}
            >
              <span className="flex items-center gap-2 truncate font-semibold text-ink">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: colorHexToCss(r.colorHex) }}
                />
                {r.name}
              </span>
              <span className="font-mono text-[10px] text-ink-muted">p{r.position}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="piko-scroll space-y-4 overflow-y-auto pr-1 md:col-span-8">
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-[11px] font-semibold text-ink-soft">
              {tx("Role Name", "Tên vai trò")}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="piko-pill w-full rounded-xl px-3 py-2 text-xs text-ink outline-none focus:border-coral-400"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-ink-soft">
              {tx("Badge Color", "Màu huy hiệu")}
            </label>
            <div className="piko-pill flex items-center gap-2 rounded-xl px-2 py-1.5">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent"
              />
              <span className="font-mono text-[11px] text-ink-soft">{color}</span>
            </div>
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-ink-soft">
              {tx("Rank (position)", "Thứ bậc (position)")}
            </label>
            <input
              type="number"
              min={selectedRole?.position === 0 ? 0 : 1}
              disabled={selectedRole?.position === 0}
              value={position}
              onChange={(e) => setPosition(Number(e.target.value))}
              className="piko-pill w-full rounded-xl px-3 py-2 text-xs text-ink outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink-soft">
            <span>{tx("Permissions", "Quyền hạn")}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {permissionMeta.map((item) => {
              const bit = Permissions[item.key];
              const enabled = (perms & bit) === bit;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => togglePerm(bit)}
                  className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                    enabled
                      ? "border-mint-400/50 bg-mint-400/12"
                      : "border-white/10 bg-white/5 hover:border-white/20"
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-ink">{item.label}</div>
                    <div className="text-[10px] text-ink-muted">{item.desc}</div>
                  </div>
                  <span
                    className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
                      enabled ? "justify-end bg-mint-400" : "justify-start bg-white/15"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {selectedRole && selectedRole.position !== 0 ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2 text-xs font-semibold text-coral-400 hover:bg-coral-500/25"
            >
              {tx("Delete Role", "Xóa vai trò")}
            </button>
          ) : (
            <span className="text-[11px] text-ink-muted">
              {selectedRole?.position === 0
                ? tx("Default role cannot be deleted", "Vai trò mặc định không thể xóa")
                : ""}
            </span>
          )}
          <button
            type="button"
            disabled={saving || !name.trim()}
            onClick={handleSave}
            className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50"
          >
            {saving
              ? tx("Saving...", "Đang lưu...")
              : selectedId === "new"
              ? tx("Create Role", "Tạo vai trò")
              : tx("Save Role", "Lưu vai trò")}
          </button>
        </div>
      </div>
    </div>
  );
};
