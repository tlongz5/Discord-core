import React, { useEffect, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ChannelResponse, MessageResponse, UserResponse } from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { ChatConnection, connectMockChat, connectRealChat, SocketStatus } from "./chatSocket";

interface ChatStageProps {
  channel: ChannelResponse;
  currentUser: UserResponse;
  token: string;
  wsUrl: string;
  apiMode: "mock" | "real";
  api: PikoApiClient;
  canSend: boolean;
  canAttach: boolean;
  canManageMessages: boolean;
  showMembers: boolean;
  onToggleMembers: () => void;
  onInspectUser?: (userId: number) => void;
}

function mergeUniqueMessages(existing: MessageResponse[], incoming: MessageResponse[]): MessageResponse[] {
  const map = new Map<number, MessageResponse>();
  for (const m of existing) map.set(m.id, m);
  for (const m of incoming) map.set(m.id, m);
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

export const ChatStage: React.FC<ChatStageProps> = ({
  channel,
  currentUser,
  token,
  wsUrl,
  apiMode,
  api,
  canSend,
  canAttach,
  canManageMessages,
  showMembers,
  onToggleMembers,
  onInspectUser,
}) => {
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [statusReason, setStatusReason] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [draft, setDraft] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const connRef = useRef<ChatConnection | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([]);
    setHasMore(true);
    setStatus("connecting");
    setStatusReason(null);
    setToastError(null);
    setEditingId(null);

    const handlers = {
      onStatus: (next: SocketStatus, reason?: string) => {
        setStatus(next);
        setStatusReason(reason ?? null);
      },
      onHistory: (rows: MessageResponse[], isOlder: boolean) => {
        if (rows.length < 50) setHasMore(false);
        setMessages((prev) => mergeUniqueMessages(isOlder ? prev : [], rows));
        if (!isOlder) {
          setTimeout(() => endRef.current?.scrollIntoView({ behavior: "auto" }), 30);
        }
      },
      onCreated: (msg: MessageResponse) => {
        setMessages((prev) => mergeUniqueMessages(prev, [msg]));
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 30);
      },
      onUpdated: (msg: MessageResponse) => {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      },
      onDeleted: (messageId: number) => {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
      },
      onError: (_code: number, message: string) => {
        setToastError(message);
        setTimeout(() => setToastError(null), 4000);
      },
    };

    const conn =
      apiMode === "mock"
        ? connectMockChat(channel.id, token, handlers)
        : connectRealChat(wsUrl, channel.id, token, handlers);
    connRef.current = conn;

    return () => {
      conn.close();
      connRef.current = null;
    };
  }, [channel.id, token, wsUrl, apiMode]);

  const handleLoadOlder = () => {
    const oldestId = messages[0]?.id;
    if (oldestId && connRef.current) {
      connRef.current.loadOlder(oldestId, 50);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!canAttach) {
      setToastError("Bạn không có quyền ATTACH_FILES ở kênh này.");
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadImage(token, file);
      setAttachmentUrl(res.url);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : "Tải ảnh thất bại");
    } finally {
      setUploading(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    if (!draft.trim() && !attachmentUrl) return;
    connRef.current?.send(draft.trim(), attachmentUrl);
    setDraft("");
    setAttachmentUrl(null);
  };

  const handleSaveEdit = () => {
    if (editingId === null || !editingText.trim()) return;
    connRef.current?.edit(editingId, editingText.trim());
    setEditingId(null);
    setEditingText("");
  };

  return (
    <section
      className={`bento-card relative flex h-full min-w-0 flex-1 flex-col overflow-hidden ${
        dragOver ? "ring-2 ring-mint-400" : ""
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        if (canAttach) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith("image/")) {
          handleFileUpload(file);
        }
      }}
    >
      {/* Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-coral-500/15">
            <PikoIcon name={channel.type === "FORUM" ? "thread" : "chat"} size={16} />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-ink">{channel.name}</h3>
            <div className="flex items-center gap-1.5 text-[10px] font-medium">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status === "connected"
                    ? "bg-mint-400"
                    : status === "forbidden"
                    ? "bg-coral-500"
                    : "bg-amberwarm-400 animate-pulse"
                }`}
              />
              <span className="text-ink-muted">
                {status === "connected"
                  ? apiMode === "mock"
                    ? "WebSocket Mô phỏng (Offline)"
                    : "WebSocket Trực tiếp (/ws/messages)"
                  : status === "forbidden"
                  ? "Mất quyền truy cập"
                  : status === "connecting"
                  ? "Đang kết nối..."
                  : "Đang kết nối lại..."}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleMembers}
          className={`piko-pill flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            showMembers ? "text-mint-400 border-mint-400/40" : "text-ink-soft hover:text-ink"
          }`}
        >
          <PikoIcon name="friends" size={15} />
          <span className="hidden sm:inline">Thành viên</span>
        </button>
      </header>

      {/* Banners */}
      {statusReason && (
        <div className="mx-4 mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2 text-xs font-medium text-coral-400">
          {statusReason}
        </div>
      )}
      {toastError && (
        <div className="mx-4 mt-2 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 px-3.5 py-2 text-xs font-medium text-amberwarm-400">
          {toastError}
        </div>
      )}

      {/* Modern Chat Bubbles Feed */}
      <div className="piko-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {hasMore && messages.length >= 50 && (
          <div className="text-center">
            <button
              type="button"
              onClick={handleLoadOlder}
              className="piko-pill rounded-full px-4 py-1 text-[11px] font-semibold text-ink-soft hover:text-ink"
            >
              ↑ Tải tin nhắn cũ hơn
            </button>
          </div>
        )}

        {messages.length === 0 && status === "connected" && (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <div className="rounded-3xl bg-gradient-to-br from-coral-500/20 to-mint-400/20 p-5">
              <PikoIcon name="sparkles" size={32} />
            </div>
            <h4 className="mt-4 text-sm font-bold text-ink">Bắt đầu câu chuyện tại #{channel.name}</h4>
            <p className="mt-1 text-xs text-ink-muted">Hãy gửi lời chào hoặc kéo-thả một tấm ảnh vào đây!</p>
          </div>
        )}

        {messages.map((m) => {
          const isMe = m.authorId === currentUser.id;
          const canDelete = isMe || canManageMessages;
          const isEditing = editingId === m.id;

          return (
            <div
              key={m.id}
              className={`group flex items-end gap-2.5 ${isMe ? "flex-row-reverse" : "flex-row"}`}
            >
              <button
                type="button"
                onClick={() => onInspectUser?.(m.authorId)}
                className="shrink-0 transition hover:scale-105"
                title={`Xem hồ sơ ${m.username}`}
              >
                <PikoAvatar
                  avatarUrl={m.avatarUrl}
                  decorationUrl={m.avatarDecorationUrl}
                  name={m.username}
                  size={44}
                  animated={false}
                />
              </button>

              <div className={`flex max-w-[74%] flex-col ${isMe ? "items-end" : "items-start"}`}>
                <div className={`mb-1 flex items-center gap-2 text-[11px] ${isMe ? "flex-row-reverse" : ""}`}>
                  <span className={`font-bold ${isMe ? "text-coral-400" : "text-mint-400"}`}>
                    {m.username}
                  </span>
                  <span className="text-[10px] text-ink-muted">
                    {new Date(m.createdAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {m.editedAt && <span className="text-[10px] italic text-ink-muted">(đã sửa)</span>}
                </div>

                <div
                  className={`relative rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                    isMe
                      ? "rounded-br-md border border-coral-400/35 bg-gradient-to-br from-coral-500/25 to-mint-400/15 text-ink"
                      : "rounded-bl-md border border-white/10 bg-white/8 text-ink"
                  }`}
                >
                  {isEditing ? (
                    <div className="min-w-[220px] space-y-2">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="w-full rounded-lg bg-black/25 px-2.5 py-1.5 text-xs text-ink outline-none"
                        autoFocus
                      />
                      <div className="flex justify-end gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded px-2 py-0.5 text-ink-muted hover:text-ink"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          className="rounded bg-mint-400 px-2.5 py-0.5 font-bold text-twilight-950"
                        >
                          Lưu
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                      {m.attachmentUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(m.attachmentUrl)}
                          className="mt-2 block overflow-hidden rounded-xl border border-white/15 transition hover:brightness-110"
                        >
                          <img
                            src={m.attachmentUrl}
                            alt="Đính kèm"
                            className="max-h-72 max-w-full rounded-xl object-cover"
                          />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Floating hover toolbar */}
              {!isEditing && (isMe || canDelete) && (
                <div className="piko-pill mb-1 flex items-center gap-0.5 rounded-xl px-1 py-0.5 opacity-0 transition group-hover:opacity-100">
                  {isMe && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(m.id);
                        setEditingText(m.content);
                      }}
                      className="rounded-lg p-1.5 hover:bg-white/15"
                      title="Sửa tin nhắn"
                    >
                      <PikoIcon name="edit" size={13} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => connRef.current?.remove(m.id)}
                      className="rounded-lg p-1.5 hover:bg-coral-500/25"
                      title="Xóa tin nhắn"
                    >
                      <PikoIcon name="trash" size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Attachment Preview */}
      {attachmentUrl && (
        <div className="mx-4 mb-2 flex items-center gap-3 rounded-2xl border border-mint-400/35 bg-mint-400/10 p-2">
          <img src={attachmentUrl} alt="Preview" className="h-14 w-14 rounded-xl object-cover" />
          <div className="flex-1 text-xs text-ink-soft">Ảnh đã sẵn sàng gửi kèm tin nhắn</div>
          <button
            type="button"
            onClick={() => setAttachmentUrl(null)}
            className="rounded-lg p-1.5 hover:bg-white/10"
          >
            <PikoIcon name="close" size={14} />
          </button>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={handleSend} className="shrink-0 border-t border-white/10 p-3">
        {!canSend ? (
          <div className="piko-pill flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-medium text-ink-muted">
            <PikoIcon name="lock" size={14} />
            Bạn không có quyền gửi tin nhắn ở kênh này.
          </div>
        ) : (
          <div className="piko-pill flex items-center gap-2 rounded-2xl px-2.5 py-2 focus-within:border-coral-400/60">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                if (fileRef.current) fileRef.current.value = "";
              }}
            />
            <button
              type="button"
              disabled={!canAttach || uploading}
              onClick={() => fileRef.current?.click()}
              className="rounded-xl p-2 text-ink-soft transition hover:bg-white/10 hover:text-ink disabled:opacity-40"
              title={canAttach ? "Đính kèm ảnh (Cloudinary)" : "Thiếu quyền ATTACH_FILES"}
            >
              <PikoIcon name={uploading ? "clock" : "image"} size={18} />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Nhắn gì đó vào #${channel.name}...`}
              maxLength={2000}
              className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            <button
              type="submit"
              disabled={(!draft.trim() && !attachmentUrl) || status !== "connected"}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-3.5 py-1.5 text-xs font-bold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-40"
            >
              <PikoIcon name="send" size={14} />
              Gửi
            </button>
          </div>
        )}
      </form>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-sm"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Phóng to"
            className="max-h-[90vh] max-w-[90vw] rounded-2xl border border-white/20 shadow-2xl"
          />
        </div>
      )}
    </section>
  );
};
