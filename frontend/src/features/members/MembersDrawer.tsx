import React from "react";
import { colorHexToCss, RoleResponse, ServerMemberResponse, ServerResponse } from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface MembersDrawerProps {
  server: ServerResponse;
  roles: RoleResponse[];
  members: ServerMemberResponse[];
  onSelectMember: (member: ServerMemberResponse) => void;
}

export const MembersDrawer: React.FC<MembersDrawerProps> = ({
  server,
  roles,
  members,
  onSelectMember,
}) => {
  // Group members by their highest role position
  const sortedRoles = [...roles].sort((a, b) => b.position - a.position);
  const groups = new Map<string, { label: string; color: string; members: ServerMemberResponse[] }>();

  for (const m of members) {
    const highest = sortedRoles.find((r) => m.roleIds.includes(r.roleId));
    const key = highest ? String(highest.roleId) : "default";
    const label = highest ? highest.name : "Thành viên";
    const color = colorHexToCss(highest?.colorHex, "#B9BCD8");
    if (!groups.has(key)) {
      groups.set(key, { label, color, members: [] });
    }
    groups.get(key)!.members.push(m);
  }

  return (
    <aside className="bento-card flex h-full w-[250px] shrink-0 flex-col overflow-hidden">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2">
          <PikoIcon name="friends" size={16} />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
            Thành viên ({members.length})
          </h3>
        </div>
      </div>

      <div className="piko-scroll flex-1 space-y-4 overflow-y-auto p-3">
        {Array.from(groups.values()).map((grp) => (
          <div key={grp.label} className="space-y-1">
            <div className="flex items-center gap-1.5 px-2 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: grp.color }} />
              <span className="truncate">{grp.label}</span>
              <span>— {grp.members.length}</span>
            </div>

            {grp.members.map((m) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => onSelectMember(m)}
                className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/10"
              >
                {/* GPU optimization: static PNG frame in list; animated WebP in profile popover */}
                <PikoAvatar
                  avatarUrl={m.avatarUrl}
                  decorationUrl={m.avatarDecorationUrl}
                  name={m.displayName}
                  size={38}
                  animated={false}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span
                      className="truncate text-xs font-bold"
                      style={{ color: grp.color }}
                    >
                      {m.displayName}
                    </span>
                    {m.userId === server.ownerId && <PikoIcon name="crown" size={12} />}
                  </div>
                  {m.nickname && (
                    <div className="truncate text-[10px] text-ink-muted">@{m.username}</div>
                  )}
                </div>
              </button>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
};
