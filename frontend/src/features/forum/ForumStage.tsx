import React, { useEffect, useMemo, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  ChannelResponse,
  MessageResponse,
  removeVietnameseAccents,
  UserResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";
import { renderRichPikoText } from "../../components/piko/richText";
import { ChatConnection, connectRealChat, SocketStatus } from "../chat/chatSocket";

interface ForumStageProps {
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

type ForumTagId = "idea" | "feedback" | "showcase" | "question" | "bug";

const FORUM_TAGS: Array<{
  id: ForumTagId;
  en: string;
  vi: string;
  icon: string;
  badgeCls: string;
}> = [
  { id: "idea", en: "Idea", vi: "Ý tưởng", icon: "sparkles", badgeCls: "bg-mint-400/15 text-mint-400 ring-mint-400/35" },
  { id: "feedback", en: "Feedback", vi: "Góp ý", icon: "chat", badgeCls: "bg-coral-500/15 text-coral-400 ring-coral-400/35" },
  { id: "showcase", en: "Showcase", vi: "Trưng bày", icon: "palette", badgeCls: "bg-amberwarm-400/15 text-amberwarm-400 ring-amberwarm-400/35" },
  { id: "question", en: "Question", vi: "Hỏi đáp", icon: "compass", badgeCls: "bg-sky-400/15 text-sky-400 ring-sky-400/35" },
  { id: "bug", en: "Bug", vi: "Báo lỗi", icon: "warning", badgeCls: "bg-rose-500/15 text-rose-400 ring-rose-400/35" },
];

interface ParsedPost {
  raw: MessageResponse;
  title: string;
  tag: ForumTagId;
  body: string;
  replies: Array<{ raw: MessageResponse; body: string }>;
}

const QUICK_STICKERS = ["sparkles", "rocket", "heart", "star", "palette", "trophy", "music", "game"];

function encodeTopicContent(title: string, tag: ForumTagId, body: string): string {
  return `[TOPIC] ${title.trim()}\n[TAG] ${tag}\n\n${body.trim()}`;
}

function encodeReplyContent(parentPostId: number, body: string): string {
  return `[REPLY:#${parentPostId}]\n${body.trim()}`;
}

function parseReplyPrefix(content: string): { parentId: number; body: string } | null {
  const match = content.match(/^\[REPLY:#(\d+)\]\r?\n([\s\S]*)$/);
  if (!match) return null;
  return { parentId: Number(match[1]), body: match[2].trim() };
}

function parseTopicContent(content: string): { title: string; tag: ForumTagId; body: string } {
  const match = content.match(/^\[TOPIC\]\s*(.+?)\r?\n\[TAG\]\s*([a-z]+)\r?\n\r?\n([\s\S]*)$/);
  if (match) {
    const tagRaw = match[2].toLowerCase() as ForumTagId;
    const validTag = FORUM_TAGS.some((t) => t.id === tagRaw) ? tagRaw : "idea";
    return { title: match[1].trim(), tag: validTag, body: match[3].trim() };
  }
  const lines = content.split(/\r?\n/);
  const first = (lines[0] || "").replace(/^#+\s*/, "").trim();
  const rest = lines.slice(1).join("\n").trim();
  return {
    title: first.slice(0, 90) || "Discussion",
    tag: "idea",
    body: rest || first,
  };
}

function mergeUniqueMessages(existing: MessageResponse[], incoming: MessageResponse[]): MessageResponse[] {
  const map = new Map<number, MessageResponse>();
  for (const m of existing) map.set(m.id, m);
  for (const m of incoming) map.set(m.id, m);
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

export const ForumStage: React.FC<ForumStageProps> = ({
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
  const [toastError, setToastError] = useState<string | null>(null);

  const [selectedTag, setSelectedTag] = useState<ForumTagId | "all">("all");
  const [search, setSearch] = useState("");
  const [activePostId, setActivePostId] = useState<number | null>(null);

  // New Post Modal state
  const [composerOpen, setComposerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTag, setNewTag] = useState<ForumTagId>("idea");
  const [newBody, setNewBody] = useState("");
  const [newAttachment, setNewAttachment] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Reply state
  const [replyDraft, setReplyDraft] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<string | null>(null);

  // Edit state
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTag, setEditTag] = useState<ForumTagId>("idea");
  const [editBody, setEditBody] = useState("");
  const [editIsReplyParentId, setEditIsReplyParentId] = useState<number | null>(null);

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const connRef = useRef<ChatConnection | null>(null);
  const postFileRef = useRef<HTMLInputElement>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([]);
    setStatus("connecting");
    setToastError(null);
    setActivePostId(null);
    setEditingMsgId(null);

    const conn = connectRealChat(wsUrl, channel.id, token, {
      onStatus: (next) => setStatus(next),
      onHistory: (rows, isOlder) => {
        setMessages((prev) => mergeUniqueMessages(isOlder ? prev : [], rows));
      },
      onCreated: (msg) => {
        setMessages((prev) => mergeUniqueMessages(prev, [msg]));
      },
      onUpdated: (msg) => {
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      },
      onDeleted: (messageId) => {
        setMessages((prev) => prev.filter((m) => m.id !== messageId));
        setActivePostId((prev) => (prev === messageId ? null : prev));
      },
      onError: (_code, message) => {
        setToastError(message);
        setTimeout(() => setToastError(null), 4000);
      },
    });
    connRef.current = conn;
    return () => {
      conn.close();
      connRef.current = null;
    };
  }, [channel.id, token, wsUrl]);

  // Organize messages into Topic Posts + nested Replies
  const posts = useMemo<ParsedPost[]>(() => {
    const postMap = new Map<number, ParsedPost>();
    const orphanReplies: Array<{ parentId: number; raw: MessageResponse; body: string }> = [];

    for (const m of messages) {
      const replyInfo = parseReplyPrefix(m.content);
      if (replyInfo) {
        orphanReplies.push({ parentId: replyInfo.parentId, raw: m, body: replyInfo.body });
      } else {
        const parsed = parseTopicContent(m.content);
        postMap.set(m.id, {
          raw: m,
          title: parsed.title,
          tag: parsed.tag,
          body: parsed.body,
          replies: [],
        });
      }
    }

    for (const r of orphanReplies) {
      const parent = postMap.get(r.parentId);
      if (parent) {
        parent.replies.push({ raw: r.raw, body: r.body });
      } else {
        // Fallback if parent topic was deleted: render standalone
        postMap.set(r.raw.id, {
          raw: r.raw,
          title: r.body.slice(0, 72) || tx("Reply", "Phản hồi"),
          tag: "feedback",
          body: r.body,
          replies: [],
        });
      }
    }

    // Sort newest posts first
    return Array.from(postMap.values()).sort((a, b) => b.raw.id - a.raw.id);
  }, [messages, tx]);

  const filteredPosts = useMemo(() => {
    const q = removeVietnameseAccents(search.trim());
    return posts.filter((p) => {
      if (selectedTag !== "all" && p.tag !== selectedTag) return false;
      if (!q) return true;
      return (
        removeVietnameseAccents(p.title).includes(q) ||
        removeVietnameseAccents(p.body).includes(q) ||
        removeVietnameseAccents(p.raw.username).includes(q)
      );
    });
  }, [posts, selectedTag, search]);

  const activePost = useMemo(
    () => (activePostId === null ? null : posts.find((p) => p.raw.id === activePostId) ?? null),
    [posts, activePostId]
  );

  const handleUploadImage = async (file: File, target: "post" | "reply") => {
    if (!canAttach) {
      setToastError(tx("Missing ATTACH_FILES permission.", "Bạn không có quyền đính kèm ảnh."));
      return;
    }
    setUploading(true);
    try {
      const res = await api.uploadImage(token, file);
      if (target === "post") setNewAttachment(res.url);
      else setReplyAttachment(res.url);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : tx("Upload failed", "Tải ảnh thất bại"));
    } finally {
      setUploading(false);
    }
  };

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend || !newTitle.trim() || (!newBody.trim() && !newAttachment)) return;
    const payload = encodeTopicContent(newTitle, newTag, newBody || newTitle);
    connRef.current?.send(payload, newAttachment);
    setNewTitle("");
    setNewBody("");
    setNewTag("idea");
    setNewAttachment(null);
    setComposerOpen(false);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !canSend || (!replyDraft.trim() && !replyAttachment)) return;
    const payload = encodeReplyContent(activePost.raw.id, replyDraft.trim() || " ");
    connRef.current?.send(payload, replyAttachment);
    setReplyDraft("");
    setReplyAttachment(null);
  };

  const handleStartEditPost = (post: ParsedPost) => {
    setEditingMsgId(post.raw.id);
    setEditIsReplyParentId(null);
    setEditTitle(post.title);
    setEditTag(post.tag);
    setEditBody(post.body);
  };

  const handleStartEditReply = (parentId: number, replyRaw: MessageResponse, body: string) => {
    setEditingMsgId(replyRaw.id);
    setEditIsReplyParentId(parentId);
    setEditBody(body);
  };

  const handleSaveEdit = () => {
    if (editingMsgId === null || !editBody.trim()) return;
    const nextContent =
      editIsReplyParentId !== null
        ? encodeReplyContent(editIsReplyParentId, editBody)
        : encodeTopicContent(editTitle || "Topic", editTag, editBody);
    connRef.current?.edit(editingMsgId, nextContent);
    setEditingMsgId(null);
  };

  const tagMeta = (id: ForumTagId) => FORUM_TAGS.find((t) => t.id === id) || FORUM_TAGS[0];

  return (
    <section className="bento-card relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      {/* Header */}
      <header className="bento-header flex h-[56px] shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {activePost ? (
            <button
              type="button"
              onClick={() => {
                setActivePostId(null);
                setEditingMsgId(null);
              }}
              className="piko-pill flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-ink hover:border-coral-400/50"
            >
              <PikoIcon name="back" size={14} />
              <span>{tx("All Topics", "Tất cả chủ đề")}</span>
            </button>
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amberwarm-400/25 to-coral-500/20 ring-1 ring-white/15">
              <PikoIcon name="thread" size={17} />
            </div>
          )}

          <h3 className="truncate text-sm font-extrabold tracking-tight text-ink">
            {activePost ? activePost.title : channel.name}
          </h3>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              status === "connected"
                ? "bg-mint-400"
                : status === "forbidden"
                ? "bg-coral-500"
                : "animate-pulse bg-amberwarm-400"
            }`}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!activePost && canSend && (
            <button
              type="button"
              disabled={status !== "connected"}
              onClick={() => setComposerOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-3.5 text-xs font-extrabold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-50"
            >
              <PikoIcon name="add" size={14} />
              <span>{tx("New Post", "Đăng chủ đề")}</span>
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

      {toastError && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 px-3.5 py-2 text-xs font-semibold text-amberwarm-400">
          <PikoIcon name="warning" size={15} />
          <span>{toastError}</span>
        </div>
      )}

      {/* Main Content: Either Topic List Board OR Active Topic Thread */}
      {activePost ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="piko-scroll flex-1 space-y-4 overflow-y-auto p-5">
            {/* Main Topic Card */}
            <article className="piko-bubble-other rounded-3xl p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onInspectUser?.(activePost.raw.authorId)}
                    className="shrink-0"
                  >
                    <PikoAvatar
                      avatarUrl={
                        activePost.raw.authorId === currentUser.id
                          ? currentUser.avatarUrl
                          : activePost.raw.avatarUrl
                      }
                      decorationUrl={
                        activePost.raw.authorId === currentUser.id
                          ? currentUser.avatarDecorationUrl
                          : activePost.raw.avatarDecorationUrl
                      }
                      name={activePost.raw.username}
                      size={48}
                      animated={true}
                    />
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ring-1 ${
                          tagMeta(activePost.tag).badgeCls
                        }`}
                      >
                        <PikoIcon name={tagMeta(activePost.tag).icon} size={11} />
                        {lang === "en" ? tagMeta(activePost.tag).en : tagMeta(activePost.tag).vi}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectUser?.(activePost.raw.authorId)}
                        className="text-xs font-extrabold text-mint-400 hover:underline"
                      >
                        {activePost.raw.username}
                      </button>
                      <span className="text-[11px] text-ink-muted">
                        {new Date(activePost.raw.createdAt).toLocaleString(locale)}
                      </span>
                      {activePost.raw.editedAt && (
                        <span className="text-[10px] italic text-ink-muted">
                          {tx("(edited)", "(đã sửa)")}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-lg font-extrabold text-ink">{activePost.title}</h2>
                  </div>
                </div>

                {/* Edit / Delete post controls */}
                {(activePost.raw.authorId === currentUser.id || canManageMessages) && (
                  <div className="flex items-center gap-1">
                    {activePost.raw.authorId === currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleStartEditPost(activePost)}
                        className="piko-pill rounded-xl p-2 hover:text-ink"
                        title={tx("Edit post", "Sửa bài viết")}
                      >
                        <PikoIcon name="edit" size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(tx("Delete this topic?", "Xóa chủ đề này?"))) {
                          connRef.current?.remove(activePost.raw.id);
                        }
                      }}
                      className="piko-pill rounded-xl p-2 hover:border-coral-400/60"
                      title={tx("Delete post", "Xóa bài viết")}
                    >
                      <PikoIcon name="trash" size={14} />
                    </button>
                  </div>
                )}
              </div>

              {editingMsgId === activePost.raw.id ? (
                <div className="mt-4 space-y-3">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="piko-sunken w-full rounded-xl px-3.5 py-2 text-sm font-bold text-ink outline-none focus:border-coral-400"
                  />
                  <textarea
                    rows={4}
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    className="piko-sunken w-full rounded-xl px-3.5 py-2 text-sm text-ink outline-none focus:border-coral-400"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingMsgId(null)}
                      className="piko-pill rounded-xl px-3.5 py-1.5 text-xs font-bold text-ink-soft"
                    >
                      {tx("Cancel", "Hủy")}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="rounded-xl bg-mint-400 px-4 py-1.5 text-xs font-extrabold text-twilight-950"
                    >
                      {tx("Save", "Lưu")}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                    {renderRichPikoText(activePost.body)}
                  </p>
                  {activePost.raw.attachmentUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(activePost.raw.attachmentUrl)}
                      className="mt-4 block overflow-hidden rounded-2xl border piko-divider"
                    >
                      <img
                        src={activePost.raw.attachmentUrl}
                        alt=""
                        className="max-h-96 max-w-full rounded-2xl object-cover"
                      />
                    </button>
                  )}
                </>
              )}
            </article>

            {/* Replies Section */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 px-1 text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                <PikoIcon name="reply" size={14} />
                <span>
                  {tx(
                    `${activePost.replies.length} Replies`,
                    `${activePost.replies.length} Phản hồi`
                  )}
                </span>
              </div>

              {activePost.replies.length === 0 ? (
                <div className="rounded-2xl border border-dashed piko-divider py-8 text-center text-xs text-ink-muted">
                  {tx("No replies yet. Start the conversation below!", "Chưa có phản hồi nào. Hãy bình luận đầu tiên bên dưới!")}
                </div>
              ) : (
                activePost.replies.map((rep) => {
                  const isMine = rep.raw.authorId === currentUser.id;
                  const canDel = isMine || canManageMessages;
                  return (
                    <div
                      key={rep.raw.id}
                      className="group piko-pill flex items-start gap-3 rounded-2xl p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectUser?.(rep.raw.authorId)}
                        className="shrink-0"
                      >
                        <PikoAvatar
                          avatarUrl={isMine ? currentUser.avatarUrl : rep.raw.avatarUrl}
                          decorationUrl={
                            isMine ? currentUser.avatarDecorationUrl : rep.raw.avatarDecorationUrl
                          }
                          name={rep.raw.username}
                          size={38}
                          animated={false}
                        />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className={`font-extrabold ${isMine ? "text-coral-400" : "text-mint-400"}`}>
                            {rep.raw.username}
                          </span>
                          <span className="text-[10px] text-ink-muted">
                            {new Date(rep.raw.createdAt).toLocaleString(locale)}
                          </span>
                          {rep.raw.editedAt && (
                            <span className="text-[10px] italic text-ink-muted">
                              {tx("(edited)", "(đã sửa)")}
                            </span>
                          )}
                        </div>

                        {editingMsgId === rep.raw.id ? (
                          <div className="mt-2 space-y-2">
                            <input
                              type="text"
                              value={editBody}
                              onChange={(e) => setEditBody(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveEdit();
                                if (e.key === "Escape") setEditingMsgId(null);
                              }}
                              className="piko-sunken w-full rounded-xl px-3 py-1.5 text-xs text-ink outline-none"
                              autoFocus
                            />
                            <div className="flex justify-end gap-1.5 text-[11px]">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="px-2 py-1 text-ink-muted"
                              >
                                {tx("Cancel", "Hủy")}
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEdit}
                                className="rounded-lg bg-mint-400 px-3 py-1 font-extrabold text-twilight-950"
                              >
                                {tx("Save", "Lưu")}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">
                              {renderRichPikoText(rep.body)}
                            </p>
                            {rep.raw.attachmentUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxUrl(rep.raw.attachmentUrl)}
                                className="mt-2 block overflow-hidden rounded-xl border piko-divider"
                              >
                                <img
                                  src={rep.raw.attachmentUrl}
                                  alt=""
                                  className="max-h-60 rounded-xl object-cover"
                                />
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      {editingMsgId !== rep.raw.id && (isMine || canDel) && (
                        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => handleStartEditReply(activePost.raw.id, rep.raw, rep.body)}
                              className="rounded-lg p-1.5 hover:bg-white/15"
                            >
                              <PikoIcon name="edit" size={13} />
                            </button>
                          )}
                          {canDel && (
                            <button
                              type="button"
                              onClick={() => connRef.current?.remove(rep.raw.id)}
                              className="rounded-lg p-1.5 hover:bg-coral-500/25"
                            >
                              <PikoIcon name="trash" size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Reply Composer */}
          {replyAttachment && (
            <div className="mx-4 mb-2 flex items-center gap-3 rounded-2xl border border-mint-400/40 bg-mint-400/10 p-2">
              <img src={replyAttachment} alt="" className="h-12 w-12 rounded-xl object-cover" />
              <span className="flex-1 text-xs font-semibold text-mint-400">
                {tx("Image attached", "Đã đính kèm ảnh")}
              </span>
              <button type="button" onClick={() => setReplyAttachment(null)} className="p-1">
                <PikoIcon name="close" size={14} />
              </button>
            </div>
          )}

          <form onSubmit={handleSendReply} className="shrink-0 border-t piko-divider p-3">
            {!canSend ? (
              <div className="piko-sunken flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs text-ink-muted">
                <PikoIcon name="lock" size={14} />
                {tx("You don't have permission to reply here.", "Bạn không có quyền bình luận ở đây.")}
              </div>
            ) : (
              <div className="piko-sunken flex items-center gap-2 rounded-2xl px-2.5 py-2 focus-within:border-mint-400/60">
                <input
                  ref={replyFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadImage(f, "reply");
                    if (replyFileRef.current) replyFileRef.current.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={!canAttach || uploading}
                  onClick={() => replyFileRef.current?.click()}
                  className="piko-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:text-ink disabled:opacity-40"
                >
                  <PikoIcon name={uploading ? "clock" : "image"} size={17} />
                </button>
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder={tx("Write a reply...", "Viết bình luận phản hồi...")}
                  maxLength={1800}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
                />
                <button
                  type="submit"
                  disabled={(!replyDraft.trim() && !replyAttachment) || status !== "connected"}
                  className="flex h-9 items-center gap-1.5 rounded-xl bg-mint-400 px-4 text-xs font-extrabold text-twilight-950 transition hover:brightness-110 disabled:opacity-40"
                >
                  <PikoIcon name="reply" size={14} />
                  <span>{tx("Reply", "Trả lời")}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      ) : (
        /* Forum Board: Search + Tag Filters + Topic Cards */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="shrink-0 space-y-2.5 border-b piko-divider px-4 py-3">
            <div className="piko-sunken flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-mint-400">
              <PikoIcon name="search" size={15} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tx("Search forum topics...", "Tìm kiếm chủ đề thảo luận...")}
                className="flex-1 bg-transparent text-xs font-medium text-ink outline-none placeholder:text-ink-muted"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-xs font-bold text-ink-muted hover:text-ink"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="piko-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedTag("all")}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  selectedTag === "all"
                    ? "bg-coral-500 text-white shadow-glow-coral"
                    : "piko-pill text-ink-soft hover:text-ink"
                }`}
              >
                {tx(`All (${posts.length})`, `Tất cả (${posts.length})`)}
              </button>
              {FORUM_TAGS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTag(t.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    selectedTag === t.id
                      ? `${t.badgeCls} ring-1`
                      : "piko-pill text-ink-soft hover:text-ink"
                  }`}
                >
                  <PikoIcon name={t.icon} size={12} />
                  <span>{lang === "en" ? t.en : t.vi}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="piko-scroll flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
            {filteredPosts.length === 0 && status === "connected" ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amberwarm-400/20 to-coral-500/20 ring-1 ring-white/15">
                  <PikoIcon name="thread" size={30} />
                </div>
                <h4 className="mt-4 text-sm font-extrabold text-ink">
                  {tx("No forum topics yet", "Chưa có chủ đề nào")}
                </h4>
                {canSend && (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-coral-500 to-coral-400 px-4 py-2 text-xs font-extrabold text-white shadow-glow-coral"
                  >
                    <PikoIcon name="add" size={14} />
                    {tx("Create First Post", "Tạo chủ đề đầu tiên")}
                  </button>
                )}
              </div>
            ) : (
              filteredPosts.map((post) => {
                const tag = tagMeta(post.tag);
                return (
                  <button
                    key={post.raw.id}
                    type="button"
                    onClick={() => setActivePostId(post.raw.id)}
                    className="piko-bubble-other group flex w-full items-start justify-between gap-4 rounded-3xl p-4 text-left transition hover:border-coral-400/50 hover:shadow-md"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ring-1 ${tag.badgeCls}`}
                        >
                          <PikoIcon name={tag.icon} size={11} />
                          {lang === "en" ? tag.en : tag.vi}
                        </span>
                        <span className="text-[11px] font-bold text-mint-400">
                          {post.raw.username}
                        </span>
                        <span className="text-[10px] text-ink-muted">
                          {new Date(post.raw.createdAt).toLocaleDateString(locale)}
                        </span>
                      </div>

                      <h4 className="mt-1.5 text-base font-extrabold text-ink transition group-hover:text-coral-400">
                        {post.title}
                      </h4>

                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                        {renderRichPikoText(post.body)}
                      </p>

                      <div className="mt-3 flex items-center gap-3 text-[11px] font-bold text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <PikoIcon name="reply" size={13} />
                          {tx(
                            `${post.replies.length} replies`,
                            `${post.replies.length} phản hồi`
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      {post.raw.attachmentUrl ? (
                        <img
                          src={post.raw.attachmentUrl}
                          alt=""
                          className="h-20 w-24 rounded-2xl border piko-divider object-cover"
                        />
                      ) : (
                        <PikoAvatar
                          avatarUrl={
                            post.raw.authorId === currentUser.id
                              ? currentUser.avatarUrl
                              : post.raw.avatarUrl
                          }
                          decorationUrl={
                            post.raw.authorId === currentUser.id
                              ? currentUser.avatarDecorationUrl
                              : post.raw.avatarDecorationUrl
                          }
                          name={post.raw.username}
                          size={44}
                          animated={false}
                        />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* New Forum Post Modal */}
      <PikoModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title={tx(`New Post in #${channel.name}`, `Đăng chủ đề mới tại #${channel.name}`)}
        icon="thread"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handlePublishPost} className="piko-scroll space-y-4 overflow-y-auto p-6">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-soft">
              {tx("Topic Title", "Tiêu đề chủ đề")}
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={140}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={tx("Enter a clear discussion title...", "Nhập tiêu đề ngắn gọn, rõ ràng...")}
              className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-ink outline-none focus:border-coral-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-soft">
              {tx("Tag", "Thẻ phân loại")}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {FORUM_TAGS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNewTag(t.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                    newTag === t.id
                      ? `${t.badgeCls} ring-1`
                      : "piko-pill text-ink-soft hover:text-ink"
                  }`}
                >
                  <PikoIcon name={t.icon} size={13} />
                  {lang === "en" ? t.en : t.vi}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink-soft">
              {tx("Details", "Nội dung chi tiết")}
            </label>
            <textarea
              rows={5}
              required={!newAttachment}
              maxLength={1700}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder={tx("Share your proposal, question, or showcase...", "Viết nội dung thảo luận, câu hỏi hoặc ý tưởng của bạn...")}
              className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {QUICK_STICKERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNewBody((prev) => `${prev}${prev ? " " : ""}:${st}: `)}
                  className="piko-pill rounded-lg p-1.5 hover:border-coral-400/50"
                  title={`:${st}:`}
                >
                  <PikoIcon name={st} size={15} />
                </button>
              ))}
            </div>
          </div>

          {newAttachment && (
            <div className="flex items-center gap-3 rounded-2xl border border-mint-400/40 bg-mint-400/10 p-2">
              <img src={newAttachment} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <span className="flex-1 text-xs font-semibold text-mint-400">
                {tx("Cover image ready", "Ảnh đính kèm đã sẵn sàng")}
              </span>
              <button type="button" onClick={() => setNewAttachment(null)} className="p-1.5">
                <PikoIcon name="close" size={14} />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div>
              <input
                ref={postFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadImage(f, "post");
                  if (postFileRef.current) postFileRef.current.value = "";
                }}
              />
              {canAttach && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => postFileRef.current?.click()}
                  className="piko-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-ink-soft hover:text-ink"
                >
                  <PikoIcon name={uploading ? "clock" : "image"} size={15} />
                  {uploading ? tx("Uploading...", "Đang tải...") : tx("Attach Image", "Đính kèm ảnh")}
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={!newTitle.trim() || (!newBody.trim() && !newAttachment)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 px-5 py-2.5 text-xs font-extrabold text-white shadow-glow-coral hover:brightness-110 disabled:opacity-50"
            >
              <PikoIcon name="rocket" size={14} />
              {tx("Publish Post", "Đăng chủ đề")}
            </button>
          </div>
        </form>
      </PikoModal>

      {/* Lightbox */}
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
