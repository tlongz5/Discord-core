import React, { useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  colorHexToCss,
  getHighestRolePosition,
  RoleResponse,
  ServerMemberResponse,
  ServerResponse,
  UserResponse,
} from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface MemberProfilePopoverProps {
  member: ServerMemberResponse;
  server: ServerResponse;
  roles: RoleResponse[];
  currentUser: UserResponse;
  currentMember?: ServerMemberResponse;
  canManageRoles: boolean;
  canKick: boolean;
  canBan: boolean;
  token: string;
  api: PikoApiClient;
  onClose: () => void;
  onRefreshMembers: () => Promise<void>;
}

export const MemberProfilePopover: React.FC<MemberProfilePopoverProps> = ({
  member,
  server,
  roles,
  currentUser,
  currentMember,
  canManageRoles,
  canKick,
  canBan,
  token,
  api,
  onClose,
  onRefreshMembers,
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTargetOwner = member.userId === server.ownerId;
  const isSelf = member.userId === currentUser.id;
  const isActorOwner = currentUser.id === server.ownerId;
  const actorPos = getHighestRolePosition(currentUser.id, server, roles, currentMember);
  const targetPos = getHighestRolePosition(member.userId, server, roles, member);
  const outranks = isActorOwner || actorPos > targetPos;

  const canKickTarget = canKick && !isSelf && !isTargetOwner && outranks;
  const canBanTarget = canBan && !isSelf && !isTargetOwner && outranks;

  const toggleRole = async (role: RoleResponse) => {
    if (role.position === 0) return;
    setBusy(true);
    setError(null);
    try {
      if (member.roleIds.includes(role.roleId)) {
        await api.removeRole(token, server.id, member.userId, role.roleId);
      } else {
        await api.assignRole(token, server.id, member.userId, role.roleId);
      }
      await onRefreshMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật vai trò");
    } finally {
      setBusy(false);
    }
  };

  const handleKick = async () => {
    if (!window.confirm(`Đuổi "${member.displayName}" khỏi ${server.name}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.kickMember(token, server.id, member.userId);
      await onRefreshMembers();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đuổi thành viên");
    } finally {
      setBusy(false);
    }
  };

  const handleBan = async () => {
    if (!window.confirm(`Chặn vĩnh viễn "${member.displayName}" khỏi ${server.name}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await api.banMember(token, server.id, member.userId);
      await onRefreshMembers();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể chặn thành viên");
    } finally {
      setBusy(false);
    }
  };

  const memberRoles = roles.filter((r) => member.roleIds.includes(r.roleId));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bento-modal animate-pop-in w-full max-w-xs overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Banner */}
        <div className="relative h-20 bg-gradient-to-br from-coral-500/45 via-twilight-700 to-mint-400/35">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-lg bg-black/30 p-1 text-white/80 hover:text-white"
          >
            <PikoIcon name="close" size={14} />
          </button>
        </div>

        <div className="px-5 pb-5">
          {/* Animated 32-frame Piko Avatar inside profile popover */}
          <div className="-mt-12 flex items-end justify-between">
            <div className="rounded-full bg-twilight-900 p-1 ring-2 ring-coral-400/50">
              <PikoAvatar
                avatarUrl={member.avatarUrl}
                decorationUrl={member.avatarDecorationUrl}
                name={member.displayName}
                size={84}
                animated={true}
              />
            </div>
            {isTargetOwner && (
              <span className="mb-2 flex items-center gap-1 rounded-full bg-amberwarm-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amberwarm-400">
                <PikoIcon name="crown" size={12} />
                Chủ Không gian
              </span>
            )}
          </div>

          <h3 className="mt-2 text-base font-extrabold text-ink">{member.displayName}</h3>
          <p className="text-xs text-ink-muted">@{member.username}</p>

          {error && (
            <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-[11px] text-coral-400">
              {error}
            </div>
          )}

          {/* Role badges */}
          <div className="mt-4">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              Vai trò
            </div>
            <div className="flex flex-wrap gap-1.5">
              {memberRoles.map((r) => (
                <span
                  key={r.roleId}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/8 px-2.5 py-0.5 text-[11px] font-semibold text-ink"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorHexToCss(r.colorHex) }} />
                  {r.name}
                </span>
              ))}
            </div>
          </div>

          {/* Assign/Revoke Role controls */}
          {canManageRoles && outranks && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                Gán / Gỡ vai trò
              </div>
              <div className="piko-scroll flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {roles
                  .filter((r) => r.position > 0)
                  .map((r) => {
                    const has = member.roleIds.includes(r.roleId);
                    return (
                      <button
                        key={r.roleId}
                        type="button"
                        disabled={busy}
                        onClick={() => toggleRole(r)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          has
                            ? "bg-mint-400/20 text-mint-400 ring-1 ring-mint-400/50"
                            : "piko-pill text-ink-muted hover:text-ink"
                        }`}
                      >
                        {has ? "✓ " : "+ "}
                        {r.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Kick / Ban actions */}
          {(canKickTarget || canBanTarget) && (
            <div className="mt-4 flex gap-2 border-t border-white/10 pt-3">
              {canKickTarget && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleKick}
                  className="flex-1 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 py-2 text-xs font-bold text-amberwarm-400 hover:bg-amberwarm-400/25"
                >
                  Đuổi (Kick)
                </button>
              )}
              {canBanTarget && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBan}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-coral-500/40 bg-coral-500/20 py-2 text-xs font-bold text-coral-400 hover:bg-coral-500/30"
                >
                  <PikoIcon name="ban" size={13} />
                  Chặn (Ban)
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
