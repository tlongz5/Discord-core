import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ChannelResponse, ChannelType, ServerResponse } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";

interface ChannelModalProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  server: ServerResponse;
  categories: ChannelResponse[];
  defaultParentId?: number | null;
  targetChannel?: ChannelResponse | null;
  token: string;
  api: PikoApiClient;
  onSaved: (createdOrUpdated?: ChannelResponse) => Promise<void>;
}

export const ChannelModal: React.FC<ChannelModalProps> = ({
  open,
  onClose,
  mode,
  server,
  categories,
  defaultParentId = null,
  targetChannel = null,
  token,
  api,
  onSaved,
}) => {
  const { tx } = useI18n();
  const [name, setName] = useState("");
  const [type, setType] = useState<ChannelType>("TEXT");
  const [parentId, setParentId] = useState<number | null>(defaultParentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelTypes: Array<{ type: ChannelType; label: string; desc: string; icon: string }> = [
    {
      type: "TEXT",
      label: tx("Chat Room (TEXT)", "Phòng Trò chuyện"),
      desc: tx("Instant messages, images & Piko stickers", "Tin nhắn tức thì, hình ảnh & nhãn dán Piko"),
      icon: "chat",
    },
    {
      type: "VOICE",
      label: tx("Audio Lounge (VOICE)", "Phòng Sóng âm"),
      desc: tx("Voice chat, camera & screen sharing", "Đàm thoại giọng nói, bật camera & chia sẻ màn hình"),
      icon: "voice",
    },
    {
      type: "STAGE",
      label: tx("Live Stage (STAGE)", "Sân khấu Trực tiếp"),
      desc: tx("Moderated talks & showcases via SPEAK perm", "Phát biểu và trình diễn theo quyền SPEAK"),
      icon: "live",
    },
    {
      type: "FORUM",
      label: tx("Topic Forum (FORUM)", "Diễn đàn Chủ đề"),
      desc: tx("Structured ideas, feedback & discussions", "Thảo luận theo mạch ý kiến và góp ý"),
      icon: "thread",
    },
    {
      type: "CATEGORY",
      label: tx("Room Category (CATEGORY)", "Danh mục Nhóm kênh"),
      desc: tx("Group related rooms & apply shared permissions", "Gom các phòng liên quan và áp dụng quyền chung"),
      icon: "folder",
    },
  ];

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (mode === "edit" && targetChannel) {
      setName(targetChannel.name);
      setType(targetChannel.type);
      setParentId(targetChannel.parentId);
    } else {
      setName("");
      setType("TEXT");
      setParentId(defaultParentId ?? categories[0]?.id ?? null);
    }
  }, [open, mode, targetChannel, defaultParentId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      let result: ChannelResponse;
      if (mode === "edit" && targetChannel) {
        result = await api.renameChannel(token, targetChannel.id, name);
      } else {
        result = await api.createChannel(token, server.id, {
          name,
          type,
          parentId: type === "CATEGORY" ? null : parentId,
        });
      }
      await onSaved(result);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not save room", "Không thể lưu kênh")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!targetChannel) return;
    const msg =
      targetChannel.type === "CATEGORY"
        ? tx(
            `Delete category "${targetChannel.name}"? (All child rooms must be deleted first.)`,
            `Xóa danh mục "${targetChannel.name}"? (Phải xóa hết kênh con trước.)`
          )
        : tx(
            `Delete room "${targetChannel.name}" and all messages inside?`,
            `Xóa kênh "${targetChannel.name}" và toàn bộ tin nhắn bên trong?`
          );
    if (!window.confirm(msg)) return;
    setSaving(true);
    setError(null);
    try {
      await api.deleteChannel(token, targetChannel.id);
      await onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not delete room", "Không thể xóa kênh")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <PikoModal
      open={open}
      onClose={onClose}
      title={
        mode === "edit"
          ? tx(`Edit: ${targetChannel?.name}`, `Chỉnh sửa: ${targetChannel?.name}`)
          : tx("Create New Room / Category", "Tạo Phòng / Danh Mục Mới")
      }
      subtitle={`${tx("Space:", "Không gian:")} ${server.name}`}
      icon="channel"
      maxWidthClass="max-w-md"
    >
      <div className="piko-scroll overflow-y-auto p-6">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs font-semibold text-coral-400">
            <PikoIcon name="warning" size={14} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "create" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-soft">
                {tx("Select Room Type", "Chọn loại phòng")}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {channelTypes.map((ct) => (
                  <button
                    key={ct.type}
                    type="button"
                    onClick={() => setType(ct.type)}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-2 text-left transition ${
                      type === ct.type
                        ? "border-coral-400 bg-coral-500/20 text-ink shadow-glow-coral"
                        : "piko-pill text-ink-soft hover:text-ink"
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10">
                      <PikoIcon name={ct.icon} size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold">{ct.label}</div>
                      <div className="truncate text-[10px] text-ink-muted">{ct.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "create" && type !== "CATEGORY" && categories.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink-soft">
                {tx("Parent Category", "Đặt trong danh mục")}
              </label>
              <select
                value={parentId ?? ""}
                onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}
                className="piko-sunken w-full rounded-xl px-3 py-2.5 text-xs font-semibold text-ink outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id} className="bg-twilight-900 text-white">
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-soft">
              {tx("Display Name", "Tên hiển thị")}
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                type === "CATEGORY"
                  ? tx("Creative Studio", "Khu vực Sáng tạo")
                  : tx("late-night-lounge", "trò-chuyện-đêm")
              }
              className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-coral-400"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {mode === "edit" && targetChannel ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex items-center gap-1 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2 text-xs font-extrabold text-coral-400 hover:bg-coral-500/25"
              >
                <PikoIcon name="trash" size={14} />
                {tx("Delete", "Xóa")}
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-5 py-2.5 text-xs font-extrabold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50"
            >
              <PikoIcon name="verified" size={14} />
              {saving
                ? tx("Saving...", "Đang lưu...")
                : mode === "edit"
                ? tx("Save Changes", "Lưu thay đổi")
                : tx("Create Now", "Tạo ngay")}
            </button>
          </div>
        </form>
      </div>
    </PikoModal>
  );
};
