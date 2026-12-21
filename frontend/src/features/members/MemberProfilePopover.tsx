import React, { useEffect, useId, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  colorHexToCss,
  getHighestRolePosition,
  pikoAsset,
  RoleResponse,
  ServerMemberResponse,
  ServerResponse,
  UserResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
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
  const { tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      try {
        dialog.showModal();
      } catch {
        dialog.setAttribute("open", "");
      }
    }
  }, []);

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
      setError(
        err instanceof Error ? err.message : tx("Could not update roles", "Không thể cập nhật vai trò")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleKick = async () => {
    if (
      !window.confirm(
        tx(`Kick "${member.displayName}" from ${server.name}?`, `Đuổi "${member.displayName}" khỏi ${server.name}?`)
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await api.kickMember(token, server.id, member.userId);
      await onRefreshMembers();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not kick member", "Không thể đuổi thành viên")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleBan = async () => {
    if (
      !window.confirm(
        tx(
          `Permanently ban "${member.displayName}" from ${server.name}?`,
          `Chặn vĩnh viễn "${member.displayName}" khỏi ${server.name}?`
        )
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await api.banMember(token, server.id, member.userId);
      await onRefreshMembers();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not ban member", "Không thể chặn thành viên")
      );
    } finally {
      setBusy(false);
    }
  };

  const memberRoles = roles.filter((r) => member.roleIds.includes(r.roleId));

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) onClose();
        pressedOutsideRef.current = false;
      }}
      className="piko-dialog w-full max-w-sm"
    >
      <div className="bento-modal animate-pop-in overflow-hidden">
        <div
          className="piko-pixel relative h-24 bg-cover bg-bottom"
          style={{ backgroundImage: `url(${pikoAsset("twilight.png")})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-twilight-950/90 via-twilight-900/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile card"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
          >
            <PikoIcon name="close" size={14} />
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-14 flex items-end justify-between">
            <div className="rounded-full bg-twilight-950 p-1.5 shadow-lg ring-2 ring-coral-400/55">
              <PikoAvatar
                avatarUrl={member.avatarUrl}
                decorationUrl={member.avatarDecorationUrl}
                name={member.displayName}
                size={92}
                animated={true}
                statusDot="online"
              />
            </div>
            {isTargetOwner && (
              <span className="mb-2 flex items-center gap-1 rounded-full bg-amberwarm-400/20 px-2.5 py-1 text-[10px] font-extrabold text-amberwarm-400 ring-1 ring-amberwarm-400/40">
                <PikoIcon name="crown" size={12} />
                {tx("Space Owner", "Chủ Không gian")}
              </span>
            )}
          </div>

          <h1 id={titleId} className="mt-2.5 text-base font-extrabold text-ink">
            {member.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span className="font-mono">@{member.username}</span>
            {member.avatarDecorationUrl?.startsWith("piko:") && (
              <span className="inline-flex items-center gap-1 rounded-full bg-mint-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-mint-400">
                <PikoIcon name="sparkles" size={11} />
                {member.avatarDecorationUrl}
              </span>
            )}
          </div>

          {error && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-[11px] font-semibold text-coral-400">
              <PikoIcon name="warning" size={14} />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-4">
            <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
              {tx("Active Roles", "Vai trò hiện giữ")}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {memberRoles.map((r) => (
                <span
                  key={r.roleId}
                  className="piko-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-ink"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: colorHexToCss(r.colorHex) }}
                  />
                  {r.name}
                </span>
              ))}
            </div>
          </div>

          {canManageRoles && outranks && (
            <div className="mt-4 border-t piko-divider pt-3">
              <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
                {tx("Assign / Revoke Roles", "Cấp / Thu hồi vai trò")}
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
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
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

          {(canKickTarget || canBanTarget) && (
            <div className="mt-4 flex gap-2 border-t piko-divider pt-3">
              {canKickTarget && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleKick}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-amberwarm-400/40 bg-amberwarm-400/15 py-2 text-xs font-extrabold text-amberwarm-400 hover:bg-amberwarm-400/25"
                >
                  <PikoIcon name="moderate" size={13} />
                  {tx("Kick", "Đuổi (Kick)")}
                </button>
              )}
              {canBanTarget && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBan}
                  className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-coral-500/40 bg-coral-500/20 py-2 text-xs font-extrabold text-coral-400 hover:bg-coral-500/30"
                >
                  <PikoIcon name="ban" size={13} />
                  {tx("Ban", "Chặn (Ban)")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
