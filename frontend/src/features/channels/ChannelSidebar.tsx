import React, { useState } from "react";
import { ChannelResponse, ChannelType, ServerResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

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
  canManageChannels: boolean;
  canManagePermissions: boolean;
  isOwner: boolean;
  onSelectChannel: (channel: ChannelResponse) => void;
  onCreateChannel: (defaultParentId?: number | null) => void;
  onEditChannel: (channel: ChannelResponse) => void;
  onOpenChannelPerms: (channel: ChannelResponse) => void;
  onOpenInvite: () => void;
  onOpenNickname: () => void;
  onLeaveServer: () => void;
  onHangupVoice: () => void;
}

export const ChannelSidebar: React.FC<ChannelSidebarProps> = ({
  server,
  channels,
  activeChannelId,
  activeVoiceChannel,
  canManageChannels,
  canManagePermissions,
  isOwner,
  onSelectChannel,
  onCreateChannel,
  onEditChannel,
  onOpenChannelPerms,
  onOpenInvite,
  onOpenNickname,
  onLeaveServer,
  onHangupVoice,
}) => {
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const categories = channels.filter((c) => c.type === "CATEGORY");
  const uncategorized = channels.filter((c) => c.type !== "CATEGORY" && !c.parentId);

  const toggleCat = (id: number) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <aside className="bento-card flex h-full w-[260px] shrink-0 flex-col overflow-hidden">
      {/* Space cover header */}
      <div className="bg-gradient-to-br from-coral-500/20 via-transparent to-mint-400/15 p-3.5 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-ink">{server.name}</h2>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-mint-400">
              Không gian cộng đồng
            </p>
          </div>
          {canManageChannels && (
            <button
              type="button"
              onClick={() => onCreateChannel(categories[0]?.id ?? null)}
              className="piko-pill rounded-lg p-1.5 text-ink-soft hover:border-coral-400/50 hover:text-ink"
              title="Tạo danh mục hoặc kênh mới"
            >
              <PikoIcon name="add" size={14} />
            </button>
          )}
        </div>

        <div className="mt-2.5 flex gap-1.5">
          <button
            type="button"
            onClick={onOpenInvite}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-mint-400/15 py-1.5 text-[11px] font-bold text-mint-400 transition hover:bg-mint-400/25"
          >
            <PikoIcon name="invite" size={13} />
            Mời bạn
          </button>
          <button
            type="button"
            onClick={onOpenNickname}
            className="piko-pill rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft hover:text-ink"
            title="Đổi biệt danh trong Không gian"
          >
            Biệt danh
          </button>
        </div>
      </div>

      {/* Category + Channel pills */}
      <div className="piko-scroll flex-1 space-y-3 overflow-y-auto p-2.5">
        {uncategorized.map((ch) => (
          <ChannelRow
            key={ch.id}
            channel={ch}
            active={activeChannelId === ch.id}
            canManage={canManageChannels}
            canPerms={canManagePermissions}
            onSelect={() => onSelectChannel(ch)}
            onEdit={() => onEditChannel(ch)}
            onPerms={() => onOpenChannelPerms(ch)}
          />
        ))}

        {categories.map((cat) => {
          const isCollapsed = !!collapsed[cat.id];
          const children = channels.filter((c) => c.parentId === cat.id);
          return (
            <div key={cat.id} className="space-y-1">
              <div className="group flex items-center justify-between px-2 py-1">
                <button
                  type="button"
                  onClick={() => toggleCat(cat.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-ink-muted hover:text-ink"
                >
                  <span className={`transition ${isCollapsed ? "-rotate-90" : ""}`}>▾</span>
                  <span className="truncate">{cat.name}</span>
                </button>
                <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                  {canManagePermissions && (
                    <button
                      type="button"
                      onClick={() => onOpenChannelPerms(cat)}
                      className="rounded p-0.5 hover:bg-white/10"
                      title="Phân quyền danh mục"
                    >
                      <PikoIcon name="lock" size={12} />
                    </button>
                  )}
                  {canManageChannels && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditChannel(cat)}
                        className="rounded p-0.5 hover:bg-white/10"
                        title="Sửa/Xóa danh mục"
                      >
                        <PikoIcon name="edit" size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateChannel(cat.id)}
                        className="rounded p-0.5 hover:bg-white/10"
                        title="Thêm kênh vào danh mục"
                      >
                        <PikoIcon name="add" size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!isCollapsed && (
                <div className="space-y-1 pl-1">
                  {children.map((ch) => (
                    <ChannelRow
                      key={ch.id}
                      channel={ch}
                      active={activeChannelId === ch.id}
                      canManage={canManageChannels}
                      canPerms={canManagePermissions}
                      onSelect={() => onSelectChannel(ch)}
                      onEdit={() => onEditChannel(ch)}
                      onPerms={() => onOpenChannelPerms(ch)}
                    />
                  ))}
                  {children.length === 0 && (
                    <div className="px-3 py-1 text-[10px] italic text-ink-muted">Chưa có kênh con</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Voice mini-card */}
      {activeVoiceChannel && (
        <div className="mx-2.5 mb-2 flex items-center justify-between gap-2 rounded-2xl border border-mint-400/40 bg-mint-400/15 px-3 py-2">
          <button
            type="button"
            onClick={() => onSelectChannel(activeVoiceChannel)}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-mint-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-mint-400" />
              Đang kết nối
            </div>
            <div className="truncate text-xs font-semibold text-ink">{activeVoiceChannel.name}</div>
          </button>
          <button
            type="button"
            onClick={onHangupVoice}
            className="rounded-xl bg-coral-500/20 p-1.5 text-coral-400 hover:bg-coral-500/35"
            title="Rời phòng thoại"
          >
            <PikoIcon name="hangup" size={14} />
          </button>
        </div>
      )}

      {/* Footer Leave action */}
      {!isOwner && (
        <div className="border-t border-white/10 p-2.5">
          <button
            type="button"
            onClick={onLeaveServer}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-semibold text-coral-400/90 transition hover:bg-coral-500/15"
          >
            <PikoIcon name="logout" size={13} />
            Rời Không gian
          </button>
        </div>
      )}
    </aside>
  );
};

interface ChannelRowProps {
  channel: ChannelResponse;
  active: boolean;
  canManage: boolean;
  canPerms: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onPerms: () => void;
}

const ChannelRow: React.FC<ChannelRowProps> = ({
  channel,
  active,
  canManage,
  canPerms,
  onSelect,
  onEdit,
  onPerms,
}) => (
  <div
    className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 transition ${
      active
        ? "bg-gradient-to-r from-coral-500/25 to-mint-400/15 text-ink ring-1 ring-coral-400/40"
        : "text-ink-soft hover:bg-white/8 hover:text-ink"
    }`}
  >
    <button type="button" onClick={onSelect} className="flex min-w-0 flex-1 items-center gap-2 text-left">
      <PikoIcon name={channelIcon(channel.type)} size={15} />
      <span className="truncate text-xs font-semibold">{channel.name}</span>
    </button>
    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
      {canPerms && (
        <button
          type="button"
          onClick={onPerms}
          className="rounded p-1 hover:bg-white/15"
          title="Phân quyền kênh"
        >
          <PikoIcon name="lock" size={12} />
        </button>
      )}
      {canManage && (
        <button
          type="button"
          onClick={onEdit}
          className="rounded p-1 hover:bg-white/15"
          title="Sửa / Xóa kênh"
        >
          <PikoIcon name="edit" size={12} />
        </button>
      )}
    </div>
  </div>
);
