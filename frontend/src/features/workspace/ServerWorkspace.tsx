import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createApiClient } from "../../core/apiClient";
import {
  ChannelPermissionResponse,
  ChannelResponse,
  computeEffectivePermissions,
  computeServerPermissions,
  hasPerm,
  Permissions,
  ServerMemberResponse,
  ServerWorkspaceProps,
} from "../../shared/contracts";
import { ChannelSidebar } from "../channels/ChannelSidebar";
import { ChannelModal } from "../channels/ChannelModal";
import { ChannelPermissionsModal } from "../channels/ChannelPermissionsModal";
import { ChatStage } from "../chat/ChatStage";
import { ForumStage } from "../forum/ForumStage";
import { VoiceStage } from "../voice/VoiceStage";
import { MembersDrawer } from "../members/MembersDrawer";
import { MemberProfilePopover } from "../members/MemberProfilePopover";
import { useI18n } from "../../shared/i18n";

export const ServerWorkspace: React.FC<ServerWorkspaceProps> = ({
  currentUser,
  server,
  roles,
  members,
  token,
  apiBaseUrl,
  wsUrl,
  onRefreshMembers,
  onRefreshRoles,
  onOpenServerSettings,
  onOpenInviteModal,
  onOpenNicknameModal,
  onLeaveServer,
}) => {
  const { tx } = useI18n();
  const api = useMemo(() => createApiClient(apiBaseUrl), [apiBaseUrl]);

  const [channels, setChannels] = useState<ChannelResponse[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<number | null>(null);
  const [activeVoiceChannel, setActiveVoiceChannel] = useState<ChannelResponse | null>(null);
  const [showMembers, setShowMembers] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true
  );
  const [inspectedUserId, setInspectedUserId] = useState<number | null>(null);
  const inspectedMember = useMemo(
    () => (inspectedUserId === null ? null : members.find((m) => m.userId === inspectedUserId) ?? null),
    [members, inspectedUserId]
  );

  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [channelModalMode, setChannelModalMode] = useState<"create" | "edit">("create");
  const [channelModalParentId, setChannelModalParentId] = useState<number | null>(null);
  const [channelModalTarget, setChannelModalTarget] = useState<ChannelResponse | null>(null);
  const [permModalChannel, setPermModalChannel] = useState<ChannelResponse | null>(null);

  const [catOverwrites, setCatOverwrites] = useState<ChannelPermissionResponse[]>([]);
  const [chOverwrites, setChOverwrites] = useState<ChannelPermissionResponse[]>([]);

  const currentMember = useMemo(
    () => members.find((m) => m.userId === currentUser.id),
    [members, currentUser.id]
  );

  const serverPerms = useMemo(
    () => computeServerPermissions(currentUser.id, server, roles, currentMember),
    [currentUser.id, server, roles, currentMember]
  );

  const isOwner = server.ownerId === currentUser.id;
  const canManageChannels = hasPerm(serverPerms, Permissions.MANAGE_CHANNELS);
  const canManageRoles = hasPerm(serverPerms, Permissions.MANAGE_ROLES);
  const canKick = hasPerm(serverPerms, Permissions.KICK_MEMBERS);
  const canBan = hasPerm(serverPerms, Permissions.BAN_MEMBERS);
  const canManagePermissions = isOwner || hasPerm(serverPerms, Permissions.ADMINISTRATOR);

  const loadChannels = useCallback(async () => {
    try {
      const list = await api.getChannels(token, server.id);
      setChannels(list);
      setActiveChannelId((prev) => {
        if (prev && list.some((c) => c.id === prev && c.type !== "CATEGORY")) return prev;
        return list.find((c) => c.type === "TEXT")?.id ?? list.find((c) => c.type !== "CATEGORY")?.id ?? null;
      });
    } catch {
      setChannels([]);
    }
  }, [api, token, server.id]);

  useEffect(() => {
    setActiveVoiceChannel(null);
    setInspectedUserId(null);
    loadChannels();
  }, [server.id, loadChannels]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || null,
    [channels, activeChannelId]
  );

  useEffect(() => {
    if (!activeChannel || !canManagePermissions) {
      setCatOverwrites([]);
      setChOverwrites([]);
      return;
    }
    let cancelled = false;
    const loadOw = async () => {
      try {
        const [chList, catList] = await Promise.all([
          api.getChannelPermissions(token, activeChannel.id),
          activeChannel.parentId ? api.getChannelPermissions(token, activeChannel.parentId) : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setChOverwrites(chList);
          setCatOverwrites(catList);
        }
      } catch {
        if (!cancelled) {
          setChOverwrites([]);
          setCatOverwrites([]);
        }
      }
    };
    loadOw();
    return () => {
      cancelled = true;
    };
  }, [api, token, activeChannel?.id, activeChannel?.parentId, canManagePermissions]);

  const effectivePerms = useMemo(
    () => computeEffectivePermissions(currentUser.id, server, roles, currentMember, catOverwrites, chOverwrites),
    [currentUser.id, server, roles, currentMember, catOverwrites, chOverwrites]
  );

  const handleSelectChannel = (ch: ChannelResponse) => {
    if (ch.type === "CATEGORY") return;
    setActiveChannelId(ch.id);
    if (ch.type === "VOICE" || ch.type === "STAGE") {
      setActiveVoiceChannel(ch);
    }
  };

  const categories = useMemo(() => channels.filter((c) => c.type === "CATEGORY"), [channels]);

  return (
    <div className="relative flex h-full w-full gap-3 overflow-hidden p-3">
      {/* Left Floating Bento Panel: Categories & Channels */}
      <ChannelSidebar
        server={server}
        channels={channels}
        activeChannelId={activeChannelId}
        activeVoiceChannel={activeVoiceChannel}
        memberCount={members.length}
        canManageChannels={canManageChannels}
        canManagePermissions={canManagePermissions}
        isOwner={isOwner}
        onSelectChannel={handleSelectChannel}
        onCreateChannel={(parentId) => {
          setChannelModalMode("create");
          setChannelModalParentId(parentId ?? null);
          setChannelModalTarget(null);
          setChannelModalOpen(true);
        }}
        onEditChannel={(ch) => {
          setChannelModalMode("edit");
          setChannelModalTarget(ch);
          setChannelModalOpen(true);
        }}
        onOpenChannelPerms={(ch) => setPermModalChannel(ch)}
        onOpenInvite={onOpenInviteModal}
        onOpenNickname={onOpenNicknameModal}
        onOpenSettings={onOpenServerSettings}
        onLeaveServer={onLeaveServer}
        onHangupVoice={() => {
          setActiveVoiceChannel(null);
          const fallbackText = channels.find((c) => c.type === "TEXT");
          if (fallbackText) setActiveChannelId(fallbackText.id);
        }}
      />

      {/* Center Floating Bento Stage: Voice Lounge, Forum Board, OR Chat Bubbles */}
      {activeChannel && (activeChannel.type === "VOICE" || activeChannel.type === "STAGE") ? (
        <VoiceStage
          channel={activeChannel}
          currentUser={currentUser}
          members={members}
          token={token}
          api={api}
          canSpeakFallback={hasPerm(effectivePerms, Permissions.SPEAK)}
          onHangup={() => {
            setActiveVoiceChannel(null);
            const fallbackText = channels.find((c) => c.type === "TEXT");
            if (fallbackText) setActiveChannelId(fallbackText.id);
          }}
          showMembers={showMembers}
          onToggleMembers={() => setShowMembers((v) => !v)}
        />
      ) : activeChannel && activeChannel.type === "FORUM" ? (
        <ForumStage
          channel={activeChannel}
          currentUser={currentUser}
          token={token}
          wsUrl={wsUrl}
          api={api}
          canSend={hasPerm(effectivePerms, Permissions.SEND_MESSAGES)}
          canAttach={hasPerm(effectivePerms, Permissions.ATTACH_FILES)}
          canManageMessages={hasPerm(effectivePerms, Permissions.MANAGE_MESSAGES)}
          showMembers={showMembers}
          onToggleMembers={() => setShowMembers((v) => !v)}
          onInspectUser={(uid) => setInspectedUserId(uid)}
        />
      ) : activeChannel ? (
        <ChatStage
          channel={activeChannel}
          currentUser={currentUser}
          token={token}
          wsUrl={wsUrl}
          api={api}
          canSend={hasPerm(effectivePerms, Permissions.SEND_MESSAGES)}
          canAttach={hasPerm(effectivePerms, Permissions.ATTACH_FILES)}
          canManageMessages={hasPerm(effectivePerms, Permissions.MANAGE_MESSAGES)}
          showMembers={showMembers}
          onToggleMembers={() => setShowMembers((v) => !v)}
          onInspectUser={(uid) => setInspectedUserId(uid)}
        />
      ) : (
        <div className="bento-card flex flex-1 items-center justify-center p-6 text-sm text-ink-muted">
          {tx("Select a room on the left to start.", "Hãy chọn một kênh bên trái để bắt đầu.")}
        </div>
      )}

      {/* Right Floating Bento Drawer: Community Members (docked on xl+, floating sheet on smaller screens) */}
      {showMembers && (
        <>
          <div className="hidden xl:flex">
            <MembersDrawer
              server={server}
              roles={roles}
              members={members}
              onSelectMember={(m) => setInspectedUserId(m.userId)}
            />
          </div>
          <div
            className="fixed inset-0 z-30 flex justify-end bg-black/45 p-3 pt-[82px] backdrop-blur-xs xl:hidden"
            onClick={() => setShowMembers(false)}
          >
            <div className="animate-pop-in flex h-full" onClick={(e) => e.stopPropagation()}>
              <MembersDrawer
                server={server}
                roles={roles}
                members={members}
                onSelectMember={(m) => setInspectedUserId(m.userId)}
                onClose={() => setShowMembers(false)}
              />
            </div>
          </div>
        </>
      )}

      {/* Modals & Popovers */}
      <ChannelModal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        mode={channelModalMode}
        server={server}
        categories={categories}
        defaultParentId={channelModalParentId}
        targetChannel={channelModalTarget}
        token={token}
        api={api}
        onSaved={async (saved) => {
          await loadChannels();
          if (saved && saved.type !== "CATEGORY") setActiveChannelId(saved.id);
        }}
      />

      <ChannelPermissionsModal
        open={!!permModalChannel}
        onClose={() => setPermModalChannel(null)}
        channel={permModalChannel}
        roles={roles}
        token={token}
        api={api}
        onSaved={async () => {
          await loadChannels();
          await onRefreshRoles();
        }}
      />

      {inspectedMember && (
        <MemberProfilePopover
          member={inspectedMember}
          server={server}
          roles={roles}
          currentUser={currentUser}
          currentMember={currentMember}
          canManageRoles={canManageRoles}
          canKick={canKick}
          canBan={canBan}
          token={token}
          api={api}
          onClose={() => setInspectedUserId(null)}
          onRefreshMembers={onRefreshMembers}
        />
      )}
    </div>
  );
};
