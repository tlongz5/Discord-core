import React, { useEffect, useMemo, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  ChannelResponse,
  MessageResponse,
  pikoAsset,
  PikoCatalog,
  PikoManifest,
  removeVietnameseAccents,
  UserResponse,
} from "../../shared/contracts";
import { formatCatalogItemName, useI18n } from "../../shared/i18n";
import rawManifest from "../../../public/piko/manifest.json";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { ChatConnection, connectRealChat, SocketStatus } from "./chatSocket";

const manifest = rawManifest as PikoManifest;
const VALID_ICON_SET = new Set<string>(manifest.icons);
const VALID_AVATAR_SET = new Set<string>(manifest.avatars);

interface ChatStageProps {
  channel: ChannelResponse;
  currentUser: UserResponse;
  token: string;
  wsUrl: string;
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

function renderRichPikoText(content: string): React.ReactNode {
  const tokenRegex = /(:[a-z0-9-]+:|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = content.split(tokenRegex);
  const onlyStickers =
    parts.filter((p) => p.trim() !== "").length > 0 &&
    parts
      .filter((p) => p.trim() !== "")
      .every((p) => {
        if (!p.startsWith(":") || !p.endsWith(":")) return false;
        const id = p.slice(1, -1);
        return VALID_ICON_SET.has(id) || VALID_AVATAR_SET.has(id);
      });

  return parts.map((part, idx) => {
    if (part.startsWith(":") && part.endsWith(":") && part.length > 2) {
      const id = part.slice(1, -1);
      if (VALID_ICON_SET.has(id)) {
        return (
          <img
            key={idx}
            src={pikoAsset(`icons/${id}.svg`)}
            alt={part}
            title={part}
            className={`piko-pixel inline-block align-middle ${
              onlyStickers ? "mx-1 my-0.5 h-11 w-11" : "mx-0.5 -mt-0.5 h-5 w-5"
            }`}
          />
        );
      }
      if (VALID_AVATAR_SET.has(id)) {
        return (
          <img
            key={idx}
            src={pikoAsset(`avatars/${id}.svg`)}
            alt={part}
            title={part}
            className={`piko-pixel inline-block rounded-full align-middle ring-1 ring-white/15 ${
              onlyStickers ? "mx-1 my-0.5 h-14 w-14" : "mx-0.5 -mt-0.5 h-6 w-6"
            }`}
          />
        );
      }
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-coral-500/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-coral-400"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const ChatStage: React.FC<ChatStageProps> = ({
  channel,
  currentUser,
  token,
  wsUrl,
  api,
  canSend,
  canAttach,
  canManageMessages,
  showMembers,
  onToggleMembers,
  onInspectUser,
}) => {
  const { lang, locale, tx } = useI18n();
  const [messages, setMessages] = useState<MessageResponse[]>([]);
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [statusReason, setStatusReason] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const [draft, setDraft] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [stickerOpen, setStickerOpen] = useState(false);
  const [stickerTab, setStickerTab] = useState<"icons" | "avatars">("icons");
  const [stickerFilter, setStickerFilter] = useState("");
  const [catalog, setCatalog] = useState<PikoCatalog | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const connRef = useRef<ChatConnection | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stickerOpen && !catalog) {
      fetch(pikoAsset("catalog.json"))
        .then((r) => r.json())
        .then((data: PikoCatalog) => setCatalog(data))
        .catch(() => {});
    }
  }, [stickerOpen, catalog]);

  useEffect(() => {
    if (!stickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (stickerRef.current && !stickerRef.current.contains(e.target as Node)) {
        setStickerOpen(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    return () => window.removeEventListener("mousedown", onOutside);
  }, [stickerOpen]);

  useEffect(() => {
    setMessages([]);
    setHasMore(true);
    setStatus("connecting");
    setStatusReason(null);
    setToastError(null);
    setEditingId(null);
    setSearchQuery("");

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

    const conn = connectRealChat(wsUrl, channel.id, token, handlers);
    connRef.current = conn;

    return () => {
      conn.close();
      connRef.current = null;
    };
  }, [channel.id, token, wsUrl]);

  const displayedMessages = useMemo(() => {
    const q = removeVietnameseAccents(searchQuery.trim());
    if (!q) return messages;
    return messages.filter(
      (m) =>
        removeVietnameseAccents(m.content).includes(q) ||
        removeVietnameseAccents(m.username).includes(q)
    );
  }, [messages, searchQuery]);

  const stickerItems = useMemo(() => {
    if (!catalog) return [];
    const list = stickerTab === "icons" ? catalog.icons : catalog.avatars;
    const q = removeVietnameseAccents(stickerFilter.trim());
    if (!q) return list;
    return list.filter(
      (i) =>
        removeVietnameseAccents(i.name).includes(q) ||
        removeVietnameseAccents(i.id).includes(q) ||
        removeVietnameseAccents(i.group).includes(q)
    );
  }, [catalog, stickerTab, stickerFilter]);

  const handleLoadOlder = () => {
    const oldestId = messages[0]?.id;
    if (oldestId && connRef.current) {
      connRef.current.loadOlder(oldestId, 50);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!canAttach) {
      setToastError(
        tx("You lack ATTACH_FILES permission in this channel.", "Bạn không có quyền ATTACH_FILES ở kênh này.")
      );
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadImage(token, file);
      setAttachmentUrl(res.url);
    } catch (err) {
      setToastError(
        err instanceof Error ? err.message : tx("Image upload failed", "Tải ảnh thất bại")
      );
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
    setStickerOpen(false);
  };

  const handleInsertSticker = (id: string) => {
    const tokenStr = `:${id}:`;
    setDraft((prev) => (prev ? `${prev} ${tokenStr} ` : `${tokenStr} `));
    inputRef.current?.focus();
  };

  const handleQuickSendSticker = (id: string) => {
    if (!canSend || status !== "connected") return;
    connRef.current?.send(`:${id}:`, null);
    setStickerOpen(false);
  };

  const handleQuoteReply = (m: MessageResponse) => {
    const snippet = m.content.slice(0, 48).replace(/\n/g, " ");
    setDraft((prev) => `@${m.username} "${snippet}${m.content.length > 48 ? "..." : ""}" — ${prev}`);
    inputRef.current?.focus();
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
      {/* Drag & drop overlay */}
      {dragOver && (
        <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-mint-400 bg-twilight-950/75 backdrop-blur-sm">
          <PikoIcon name="upload" size={36} />
          <p className="mt-2 text-sm font-extrabold text-mint-300">
            {tx("Drop image here to attach", "Thả ảnh vào đây để đính kèm ngay")}
          </p>
        </div>
      )}

      {/* Stage Header */}
      <header className="bento-header flex h-[56px] shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-coral-500/20 to-mint-400/20 ring-1 ring-white/15">
            <PikoIcon name={channel.type === "FORUM" ? "thread" : "chat"} size={17} />
          </div>
          <h3 className="truncate text-sm font-extrabold tracking-tight text-ink">
            {channel.name}
          </h3>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              status === "connected"
                ? "bg-mint-400"
                : status === "forbidden"
                ? "bg-coral-500"
                : "animate-pulse bg-amberwarm-400"
            }`}
            title={
              status === "connected"
                ? tx("Online", "Trực tuyến")
                : status === "forbidden"
                ? tx("Access denied", "Không có quyền")
                : tx("Connecting...", "Đang kết nối...")
            }
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {searchOpen ? (
            <div className="piko-sunken flex items-center gap-1.5 rounded-xl px-2.5 py-1.5">
              <PikoIcon name="search" size={14} />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tx("Search messages...", "Tìm tin nhắn...")}
                className="w-32 bg-transparent text-xs text-ink outline-none sm:w-44"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                className="text-xs font-bold text-ink-muted hover:text-ink"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="piko-pill flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft hover:text-ink"
              title={tx("Search in room", "Tìm kiếm trong kênh")}
            >
              <PikoIcon name="search" size={15} />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMembers}
            className={`piko-pill flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition ${
              showMembers ? "border-mint-400/45 text-mint-400" : "text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name="friends" size={15} />
            <span className="hidden sm:inline">{tx("Members", "Thành viên")}</span>
          </button>
        </div>
      </header>

      {/* Alert Banners */}
      {statusReason && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2 text-xs font-semibold text-coral-400">
          <PikoIcon name="warning" size={15} />
          <span>{statusReason}</span>
        </div>
      )}
      {toastError && (
        <div className="mx-4 mt-2 flex items-center gap-2 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 px-3.5 py-2 text-xs font-semibold text-amberwarm-400">
          <PikoIcon name="warning" size={15} />
          <span>{toastError}</span>
        </div>
      )}

      {/* Modern Conversation Feed */}
      <div className="piko-scroll flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
        {hasMore && messages.length >= 50 && !searchQuery && (
          <div className="text-center">
            <button
              type="button"
              onClick={handleLoadOlder}
              className="piko-pill inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-bold text-ink-soft hover:text-ink"
            >
              <PikoIcon name="clock" size={13} />
              {tx("Load 50 older messages", "Tải 50 tin nhắn trước đó")}
            </button>
          </div>
        )}

        {displayedMessages.length === 0 && status === "connected" && (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-coral-500/20 to-mint-400/20 ring-1 ring-white/15">
              <PikoIcon name="sparkles" size={32} />
            </div>
            <h4 className="mt-4 text-sm font-extrabold text-ink">
              {searchQuery
                ? tx(`No messages match "${searchQuery}"`, `Không có tin nhắn nào khớp "${searchQuery}"`)
                : tx(`Welcome to #${channel.name}`, `Chào mừng đến với phòng #${channel.name}`)}
            </h4>
            <p className="mt-1 max-w-xs text-xs text-ink-muted">
              {searchQuery
                ? tx("Try a different search keyword.", "Hãy thử một từ khóa khác.")
                : tx(
                    "Say hello, drop a Piko pixel sticker, or drag & drop an image here!",
                    "Gửi lời chào đầu tiên, thả nhãn dán Piko hoặc kéo-thả hình ảnh vào khung này!"
                  )}
            </p>
          </div>
        )}

        {displayedMessages.map((m) => {
          const isMe = m.authorId === currentUser.id;
          const canDelete = isMe || canManageMessages;
          const isEditing = editingId === m.id;

          return (
            <div
              key={m.id}
              className={`group flex items-end gap-3 ${isMe ? "flex-row-reverse" : "flex-row"}`}
            >
              <button
                type="button"
                onClick={() => onInspectUser?.(m.authorId)}
                className="shrink-0 rounded-full transition hover:scale-105"
                title={tx(`Inspect ${m.username}'s profile card`, `Xem thẻ hồ sơ động của ${m.username}`)}
              >
                <PikoAvatar
                  avatarUrl={isMe ? currentUser.avatarUrl : m.avatarUrl}
                  decorationUrl={isMe ? currentUser.avatarDecorationUrl : m.avatarDecorationUrl}
                  name={m.username}
                  size={44}
                  animated={false}
                />
              </button>

              <div className={`flex max-w-[76%] flex-col ${isMe ? "items-end" : "items-start"}`}>
                <div
                  className={`mb-1 flex items-center gap-2 px-1 text-[11px] ${
                    isMe ? "flex-row-reverse" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectUser?.(m.authorId)}
                    className={`font-extrabold hover:underline ${
                      isMe ? "text-coral-400" : "text-mint-400"
                    }`}
                  >
                    {m.username}
                  </button>
                  <span className="text-[10px] font-medium text-ink-muted">
                    {new Date(m.createdAt).toLocaleTimeString(locale, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {m.editedAt && (
                    <span className="text-[10px] italic text-ink-muted">
                      {tx("(edited)", "(đã chỉnh sửa)")}
                    </span>
                  )}
                </div>

                <div
                  className={`relative rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
                    isMe
                      ? "piko-bubble-me rounded-br-md text-ink"
                      : "piko-bubble-other rounded-bl-md text-ink"
                  }`}
                >
                  {isEditing ? (
                    <div className="min-w-[240px] space-y-2">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveEdit();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="piko-sunken w-full rounded-xl px-3 py-1.5 text-xs text-ink outline-none focus:border-mint-400"
                        autoFocus
                      />
                      <div className="flex justify-end gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-2.5 py-1 font-semibold text-ink-muted hover:text-ink"
                        >
                          {tx("Cancel (Esc)", "Hủy (Esc)")}
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          className="rounded-lg bg-mint-400 px-3 py-1 font-extrabold text-twilight-950"
                        >
                          {tx("Save (Enter)", "Lưu (Enter)")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {m.content && (
                        <p className="whitespace-pre-wrap break-words">
                          {renderRichPikoText(m.content)}
                        </p>
                      )}
                      {m.attachmentUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(m.attachmentUrl)}
                          className="mt-2 block overflow-hidden rounded-xl border piko-divider transition hover:brightness-105"
                        >
                          <img
                            src={m.attachmentUrl}
                            alt={tx("Attachment", "Hình đính kèm")}
                            className="max-h-72 max-w-full rounded-xl object-cover"
                          />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Hover Action Capsule */}
              {!isEditing && (
                <div className="piko-pill mb-1 flex items-center gap-0.5 rounded-xl px-1 py-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  {canSend && (
                    <button
                      type="button"
                      onClick={() => handleQuoteReply(m)}
                      className="rounded-lg p-1.5 hover:bg-white/15"
                      title={tx("Quote reply", "Trích dẫn trả lời")}
                    >
                      <PikoIcon name="reply" size={13} />
                    </button>
                  )}
                  {isMe && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(m.id);
                        setEditingText(m.content);
                      }}
                      className="rounded-lg p-1.5 hover:bg-white/15"
                      title={tx("Edit message", "Chỉnh sửa tin nhắn")}
                    >
                      <PikoIcon name="edit" size={13} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => connRef.current?.remove(m.id)}
                      className="rounded-lg p-1.5 hover:bg-coral-500/25"
                      title={tx("Delete message", "Xóa tin nhắn")}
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

      {/* Pending Image Preview */}
      {attachmentUrl && (
        <div className="mx-4 mb-2 flex items-center gap-3 rounded-2xl border border-mint-400/40 bg-mint-400/12 p-2.5">
          <img src={attachmentUrl} alt="Preview" className="h-14 w-14 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-mint-400">
              {tx("Image ready to send", "Ảnh đính kèm đã sẵn sàng")}
            </div>
            <div className="text-[11px] text-ink-soft">
              {tx("Press Send or add a caption below", "Nhấn Gửi hoặc gõ thêm chú thích bên dưới")}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAttachmentUrl(null)}
            className="piko-pill rounded-xl p-1.5 hover:text-ink"
          >
            <PikoIcon name="close" size={14} />
          </button>
        </div>
      )}

      {/* Piko Sticker & Icon Popover Tray */}
      {stickerOpen && canSend && (
        <div
          ref={stickerRef}
          className="bento-modal animate-pop-in absolute bottom-20 right-4 z-30 flex h-80 w-80 flex-col overflow-hidden sm:w-96"
        >
          <div className="bento-header flex items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setStickerTab("icons")}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                  stickerTab === "icons"
                    ? "bg-coral-500 text-white"
                    : "piko-pill text-ink-soft hover:text-ink"
                }`}
              >
                <PikoIcon name="sparkles" size={13} />
                {tx("100 Stickers", "100 Biểu tượng")}
              </button>
              <button
                type="button"
                onClick={() => setStickerTab("avatars")}
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition ${
                  stickerTab === "avatars"
                    ? "bg-mint-400 text-twilight-950"
                    : "piko-pill text-ink-soft hover:text-ink"
                }`}
              >
                <PikoIcon name="sticker" size={13} />
                {tx("100 Characters", "100 Nhân vật")}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStickerOpen(false)}
              className="rounded-lg p-1 text-ink-muted hover:text-ink"
            >
              <PikoIcon name="close" size={14} />
            </button>
          </div>

          <div className="px-3 pt-2">
            <input
              type="text"
              value={stickerFilter}
              onChange={(e) => setStickerFilter(e.target.value)}
              placeholder={tx(
                "Search Piko stickers (click to insert, double-click to send)...",
                "Tìm nhãn dán Piko (bấm chèn, đúp chuột gửi ngay)..."
              )}
              className="piko-sunken w-full rounded-xl px-3 py-1.5 text-xs text-ink outline-none focus:border-mint-400"
            />
          </div>

          <div className="piko-scroll grid flex-1 grid-cols-5 content-start gap-1.5 overflow-y-auto p-3 sm:grid-cols-6">
            {stickerItems.map((item) => {
              const label = formatCatalogItemName(item.id, item.name, lang);
              return (
                <button
                  key={`${stickerTab}-${item.id}`}
                  type="button"
                  onClick={() => handleInsertSticker(item.id)}
                  onDoubleClick={() => handleQuickSendSticker(item.id)}
                  title={`${label} (:${item.id}:)`}
                  className="piko-pill flex flex-col items-center justify-center rounded-xl p-1.5 hover:border-coral-400/50"
                >
                  <img
                    src={pikoAsset(`${stickerTab}/${item.id}.svg`)}
                    alt={label}
                    loading="lazy"
                    className={`piko-pixel h-7 w-7 ${stickerTab === "avatars" ? "rounded-full" : ""}`}
                  />
                  <span className="mt-0.5 w-full truncate text-center text-[9px] text-ink-muted">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Message Composer */}
      <form onSubmit={handleSend} className="shrink-0 border-t piko-divider p-3">
        {!canSend ? (
          <div className="piko-sunken flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold text-ink-muted">
            <PikoIcon name="lock" size={14} />
            {tx("You don't have permission to send messages here.", "Bạn không có quyền gửi tin nhắn ở kênh này.")}
          </div>
        ) : (
          <div className="piko-sunken flex items-center gap-2 rounded-2xl px-2.5 py-2 transition focus-within:border-coral-400/65">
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
              className="piko-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:border-mint-400/50 hover:text-ink disabled:opacity-40"
              title={canAttach ? tx("Attach image", "Đính kèm hình ảnh") : tx("Missing ATTACH_FILES permission", "Thiếu quyền ATTACH_FILES")}
            >
              <PikoIcon name={uploading ? "clock" : "image"} size={17} />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={tx(`Message #${channel.name}...`, `Nhắn tin tới #${channel.name}...`)}
              maxLength={2000}
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
            />

            <button
              type="button"
              onClick={() => setStickerOpen((v) => !v)}
              className={`piko-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                stickerOpen ? "border-coral-400 text-coral-400" : "text-ink-soft hover:text-ink"
              }`}
              title={tx("Open 200 Piko Stickers & Characters tray", "Mở khay 200 Biểu tượng & Nhãn dán Piko")}
            >
              <PikoIcon name="sticker" size={18} />
            </button>

            <button
              type="submit"
              disabled={(!draft.trim() && !attachmentUrl) || status !== "connected"}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-4 text-xs font-extrabold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-40"
            >
              <PikoIcon name="send" size={14} />
              <span>{tx("Send", "Gửi")}</span>
            </button>
          </div>
        )}
      </form>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-md"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Zoom"
            className="max-h-[90vh] max-w-[90vw] rounded-2xl border border-white/20 shadow-2xl"
          />
        </div>
      )}
    </section>
  );
};
