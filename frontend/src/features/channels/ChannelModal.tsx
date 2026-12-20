import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ChannelResponse, ChannelType, ServerResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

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

const CHANNEL_TYPES: Array<{ type: ChannelType; label: string; icon: string }> = [
  { type: "TEXT", label: "Trò chuyện (TEXT)", icon: "chat" },
  { type: "VOICE", label: "Phòng thoại (VOICE)", icon: "voice" },
  { type: "STAGE", label: "Sân khấu (STAGE)", icon: "live" },
  { type: "FORUM", label: "Diễn đàn (FORUM)", icon: "thread" },
  { type: "CATEGORY", label: "Danh mục (CATEGORY)", icon: "folder" },
];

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
  const [name, setName] = useState("");
  const [type, setType] = useState<ChannelType>("TEXT");
  const [parentId, setParentId] = useState<number | null>(defaultParentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  if (!open) return null;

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
      setError(err instanceof Error ? err.message : "Không thể lưu kênh");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!targetChannel) return;
    const msg =
      targetChannel.type === "CATEGORY"
        ? `Xóa danh mục "${targetChannel.name}"? (Phải xóa hết kênh con trước.)`
        : `Xóa kênh "${targetChannel.name}" và toàn bộ tin nhắn bên trong?`;
    if (!window.confirm(msg)) return;
    setSaving(true);
    setError(null);
    try {
      await api.deleteChannel(token, targetChannel.id);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa kênh");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in w-full max-w-md p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            {mode === "edit" ? `Chỉnh sửa: ${targetChannel?.name}` : "Tạo danh mục / kênh mới"}
          </h2>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs text-coral-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === "create" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Loại kênh</label>
              <div className="grid grid-cols-1 gap-1.5">
                {CHANNEL_TYPES.map((ct) => (
                  <button
                    key={ct.type}
                    type="button"
                    onClick={() => setType(ct.type)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      type === ct.type
                        ? "border-coral-400 bg-coral-500/20 text-ink"
                        : "border-white/10 bg-white/5 text-ink-soft hover:border-white/25"
                    }`}
                  >
                    <PikoIcon name={ct.icon} size={16} />
                    {ct.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "create" && type !== "CATEGORY" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Thuộc danh mục</label>
              <select
                value={parentId ?? ""}
                onChange={(e) => setParentId(e.target.value ? Number(e.target.value) : null)}
                className="piko-pill w-full rounded-xl px-3 py-2 text-xs text-ink outline-none"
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
            <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Tên</label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "CATEGORY" ? "Khu vực dự án" : "thảo-luận-chung"}
              className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {mode === "edit" && targetChannel ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2 text-xs font-bold text-coral-400 hover:bg-coral-500/25"
              >
                Xóa
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="rounded-xl bg-coral-500 px-5 py-2 text-xs font-bold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : mode === "edit" ? "Cập nhật" : "Tạo mới"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
