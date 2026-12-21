import React, { useMemo, useState } from "react";
import {
  ChannelResponse,
  ChannelType,
  removeVietnameseAccents,
  ServerResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoSpaceBadge } from "../../components/piko/PikoSpaceBadge";

function channelIcon(type: ChannelType): string {
  switch (type) {
    case "VOICE":
      return "voice";
    case "STAGE":
      return "live";
    case "FORUM":
      return "thread";
    default:
      return "chat";
  }
}

interface ChannelSidebarProps {
  server: ServerResponse;
  channels: ChannelResponse[];
  activeChannelId: number | null;
  activeVoiceChannel: ChannelResponse | null;
  memberCount?: number;
  canManageChannels: boolean;
  canManagePermissions: boolean;
  isOwner: boolean;
  onSelectChannel: (channel: ChannelResponse) => void;
  onCreateChannel: (defaultParentId?: number | null) => void;
  onEditChannel: (channel: ChannelResponse) => void;
  onOpenChannelPerms: (channel: ChannelResponse) => void;
  onOpenInvite: () => void;
  onOpenNickname: () => void;
  onOpenSettings?: () => void;
  onLeaveServer: () => void;
  onHangupVoice: () => void;
}

export const ChannelSidebar: React.FC<ChannelSidebarProps> = ({
  server,
  channels,
  activeChannelId,
  activeVoiceChannel,
  memberCount,
  canManageChannels,
  canManagePermissions,
  isOwner,
  onSelectChannel,
  onCreateChannel,
  onEditChannel,
  onOpenChannelPerms,
  onOpenInvite,
  onOpenNickname,
  onOpenSettings,
  onLeaveServer,
  onHangupVoice,
}) => {
  const { tx } = useI18n();
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [filter, setFilter] = useState("");

  const categories = useMemo(() => channels.filter((c) => c.type === "CATEGORY"), [channels]);
  const q = useMemo(() => removeVietnameseAccents(filter.trim()), [filter]);

  const matchesFilter = (c: ChannelResponse) =>
    !q || removeVietnameseAccents(c.name).includes(q);

  const uncategorized = channels.filter(
    (c) => c.type !== "CATEGORY" && !c.parentId && matchesFilter(c)
  );

  const toggleCat = (id: number) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <aside className="bento-card flex h-full w-[274px] shrink-0 flex-col overflow-hidden">
      {/* Space Cover Card */}
      <div className="relative overflow-hidden border-b piko-divider bg-gradient-to-br from-coral-500/22 via-twilight-700/25 to-mint-400/18 p-4">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <PikoSpaceBadge iconUrl={server.iconUrl} name={server.name} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h2 className="truncate text-sm font-extrabold tracking-tight text-ink">
                  {server.name}
                </h2>
                {isOwner && <PikoIcon name="crown" size={13} />}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-mint-400">
                <span className="h-1.5 w-1.5 rounded-full bg-mint-400" />
                {memberCount !== undefined
                  ? tx(`${memberCount} members`, `${memberCount} thành viên`)
                  : tx("Piko Space", "Không gian Piko")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="piko-pill flex h-8 w-8 items-center justify-center rounded-xl text-ink-soft hover:border-coral-400/50 hover:text-ink"
                title={tx("Space Settings", "Quản trị Không gian")}
              >
                <PikoIcon name="settings" size={14} />
              </button>
            )}
            {canManageChannels && (
              <button
                type="button"
                onClick={() => onCreateChannel(categories[0]?.id ?? null)}
                className="piko-pill flex h-8 w-8 items-center justify-center rounded-xl text-ink-soft hover:border-mint-400/50 hover:text-ink"
                title={tx("Create category or room", "Tạo danh mục hoặc kênh mới")}
              >
                <PikoIcon name="add" size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Action pills */}
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenInvite}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-mint-400/35 bg-mint-400/15 py-1.5 text-[11px] font-extrabold text-mint-400 transition hover:bg-mint-400/25"
          >
            <PikoIcon name="invite" size={13} />
            {tx("Invite", "Mời bạn bè")}
          </button>
          <button
            type="button"
            onClick={onOpenNickname}
            className="piko-pill flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold text-ink-soft hover:text-ink"
            title={tx("Set your nickname in this Space", "Đổi biệt danh hiển thị riêng trong Không gian này")}
          >
            <PikoIcon name="badge" size={13} />
            {tx("Nickname", "Biệt danh")}
          </button>
        </div>

        {/* Channel quick filter */}
        <div className="piko-sunken mt-2.5 flex items-center gap-2 rounded-xl px-2.5 py-1.5">
          <PikoIcon name="search" size={13} />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={tx("Filter rooms / channels...", "Lọc nhanh phòng / kênh...")}
            className="w-full bg-transparent text-[11px] font-medium text-ink outline-none placeholder:text-ink-muted"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter("")}
              className="text-[10px] font-bold text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category + Channel Tree */}
      <div className="piko-scroll flex-1 space-y-3 overflow-y-auto p-2.5">
        {uncategorized.length > 0 && (
          <div className="space-y-1">
            {uncategorized.map((ch) => (
              <ChannelRow
                key={ch.id}
                channel={ch}
                active={activeChannelId === ch.id}
                connectedVoice={activeVoiceChannel?.id === ch.id}
                canManage={canManageChannels}
                canPerms={canManagePermissions}
                onSelect={() => onSelectChannel(ch)}
                onEdit={() => onEditChannel(ch)}
                onPerms={() => onOpenChannelPerms(ch)}
              />
            ))}
          </div>
        )}

        {categories.map((cat) => {
          const isCollapsed = !q && !!collapsed[cat.id];
          const children = channels.filter((c) => c.parentId === cat.id && matchesFilter(c));
          if (q && children.length === 0 && !matchesFilter(cat)) return null;

          return (
            <div key={cat.id} className="space-y-1">
              <div className="group flex items-center justify-between rounded-xl px-2 py-1">
                <button
                  type="button"
                  onClick={() => toggleCat(cat.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-muted transition hover:text-ink"
                >
                  <PikoIcon
                    name={isCollapsed ? "next" : "expand"}
                    size={12}
                    className="opacity-75"
                  />
                  <span className="truncate">{cat.name}</span>
                  <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[9px] font-bold text-ink-muted">
                    {children.length}
                  </span>
                </button>

                <div className="flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                  {canManagePermissions && (
                    <button
                      type="button"
                      onClick={() => onOpenChannelPerms(cat)}
                      className="rounded-lg p-1 hover:bg-white/15"
                      title={tx("Category permissions", "Phân quyền danh mục")}
                    >
                      <PikoIcon name="lock" size={12} />
                    </button>
                  )}
                  {canManageChannels && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditChannel(cat)}
                        className="rounded-lg p-1 hover:bg-white/15"
                        title={tx("Rename / Delete category", "Đổi tên / Xóa danh mục")}
                      >
                        <PikoIcon name="edit" size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateChannel(cat.id)}
                        className="rounded-lg p-1 hover:bg-white/15"
                        title={tx("Add room to category", "Thêm kênh vào danh mục này")}
                      >
                        <PikoIcon name="add" size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!isCollapsed && (
                <div className="space-y-1 pl-1.5">
                  {children.map((ch) => (
                    <ChannelRow
                      key={ch.id}
                      channel={ch}
                      active={activeChannelId === ch.id}
                      connectedVoice={activeVoiceChannel?.id === ch.id}
                      canManage={canManageChannels}
                      canPerms={canManagePermissions}
                      onSelect={() => onSelectChannel(ch)}
                      onEdit={() => onEditChannel(ch)}
                      onPerms={() => onOpenChannelPerms(ch)}
                    />
                  ))}
                  {children.length === 0 && !q && (
                    <div className="px-3 py-1.5 text-[11px] italic text-ink-muted">
                      {tx("No rooms yet", "Danh mục đang trống")}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Connected Voice Lounge Mini-Dock */}
      {activeVoiceChannel && (
        <div className="mx-2.5 mb-2.5 flex items-center justify-between gap-2 rounded-2xl border border-mint-400/45 bg-gradient-to-r from-mint-400/20 to-coral-500/10 px-3 py-2.5 shadow-glow-mint">
          <button
            type="button"
            onClick={() => onSelectChannel(activeVoiceChannel)}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-mint-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-mint-400" />
              {tx("Audio Lounge Live", "Sóng âm đang bật")}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-extrabold text-ink">
              <PikoIcon name="voice" size={13} />
              <span className="truncate">{activeVoiceChannel.name}</span>
            </div>
          </button>
          <button
            type="button"
            onClick={onHangupVoice}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-coral-500 text-white shadow-glow-coral transition hover:brightness-110"
            title={tx("Disconnect from audio lounge", "Ngắt kết nối phòng thoại")}
          >
            <PikoIcon name="hangup" size={14} />
          </button>
        </div>
      )}

      {/* Footer Leave Space button (Non-owners) */}
      {!isOwner && (
        <div className="border-t piko-divider p-2.5">
          <button
            type="button"
            onClick={onLeaveServer}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold text-coral-400 transition hover:bg-coral-500/15"
          >
            <PikoIcon name="logout" size={13} />
            {tx("Leave Space", "Rời Không gian này")}
          </button>
        </div>
      )}
    </aside>
  );
};

interface ChannelRowProps {
  channel: ChannelResponse;
  active: boolean;
  connectedVoice: boolean;
  canManage: boolean;
  canPerms: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onPerms: () => void;
}

const ChannelRow: React.FC<ChannelRowProps> = ({
  channel,
  active,
  connectedVoice,
  canManage,
  canPerms,
  onSelect,
  onEdit,
  onPerms,
}) => {
  const { tx } = useI18n();
  const badge =
    channel.type === "VOICE"
      ? tx("Audio Lounge", "Sóng âm")
      : channel.type === "STAGE"
      ? tx("Live Stage", "Sân khấu")
      : channel.type === "FORUM"
      ? tx("Forum", "Diễn đàn")
      : null;
  const isAudio = channel.type === "VOICE" || channel.type === "STAGE";

  return (
    <div
      className={`group relative flex items-center justify-between gap-1 rounded-2xl px-2.5 py-2 transition ${
        active
          ? isAudio
            ? "border border-mint-400/45 bg-gradient-to-r from-mint-400/22 to-coral-500/12 text-ink shadow-sm"
            : "border border-coral-400/45 bg-gradient-to-r from-coral-500/22 to-mint-400/12 text-ink shadow-sm"
          : "border border-transparent text-ink-soft hover:bg-white/10 hover:text-ink"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
            active
              ? isAudio
                ? "bg-mint-400/25"
                : "bg-coral-500/25"
              : "piko-sunken"
          }`}
        >
          <PikoIcon name={channelIcon(channel.type)} size={15} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-bold">{channel.name}</div>
          {connectedVoice ? (
            <div className="text-[10px] font-bold text-mint-400">
              {tx("Connected", "Đang tham gia")}
            </div>
          ) : (
            badge && <div className="text-[10px] font-medium text-ink-muted">{badge}</div>
          )}
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        {canPerms && (
          <button
            type="button"
            onClick={onPerms}
            className="rounded-lg p-1 hover:bg-white/15"
            title={tx("Channel permissions", "Phân quyền riêng cho kênh")}
          >
            <PikoIcon name="lock" size={12} />
          </button>
        )}
        {canManage && (
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg p-1 hover:bg-white/15"
            title={tx("Edit / Delete room", "Sửa hoặc xóa kênh")}
          >
            <PikoIcon name="edit" size={12} />
          </button>
        )}
      </div>
    </div>
  );
};
