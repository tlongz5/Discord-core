import React, { useMemo, useState } from "react";
import {
  colorHexToCss,
  removeVietnameseAccents,
  RoleResponse,
  ServerMemberResponse,
  ServerResponse,
} from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface MembersDrawerProps {
  server: ServerResponse;
  roles: RoleResponse[];
  members: ServerMemberResponse[];
  onSelectMember: (member: ServerMemberResponse) => void;
  onClose?: () => void;
}

export const MembersDrawer: React.FC<MembersDrawerProps> = ({
  server,
  roles,
  members,
  onSelectMember,
  onClose,
}) => {
  const { tx } = useI18n();
  const [search, setSearch] = useState("");
  const [hoveredUserId, setHoveredUserId] = useState<number | null>(null);

  const filteredMembers = useMemo(() => {
    const q = removeVietnameseAccents(search.trim());
    if (!q) return members;
    return members.filter(
      (m) =>
        removeVietnameseAccents(m.displayName).includes(q) ||
        removeVietnameseAccents(m.username).includes(q)
    );
  }, [members, search]);

  const sortedRoles = useMemo(() => [...roles].sort((a, b) => b.position - a.position), [roles]);

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; color: string; members: ServerMemberResponse[] }>();
    for (const m of filteredMembers) {
      const highest = sortedRoles.find((r) => m.roleIds.includes(r.roleId));
      const key = highest ? String(highest.roleId) : "default";
      const label = highest ? highest.name : tx("Members", "Thành viên");
      const color = colorHexToCss(highest?.colorHex, "#B9BCD8");
      if (!map.has(key)) {
        map.set(key, { label, color, members: [] });
      }
      map.get(key)!.members.push(m);
    }
    return Array.from(map.values());
  }, [filteredMembers, sortedRoles, tx]);

  return (
    <aside
      className={`${
        onClose ? "bento-modal" : "bento-card"
      } flex h-full w-[262px] shrink-0 flex-col overflow-hidden`}
    >
      <div className="bento-header shrink-0 px-3.5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PikoIcon name="friends" size={16} />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
              {tx("Community", "Cộng đồng")}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-mint-400/15 px-2 py-0.5 text-[10px] font-extrabold text-mint-400">
              {tx(`${members.length} online`, `${members.length} người`)}
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="piko-pill flex h-6 w-6 items-center justify-center rounded-lg text-ink-soft hover:text-ink"
                aria-label={tx("Close member drawer", "Đóng danh sách thành viên")}
              >
                <PikoIcon name="close" size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="piko-sunken mt-2.5 flex items-center gap-2 rounded-xl px-2.5 py-1.5">
          <PikoIcon name="search" size={13} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx("Find member...", "Tìm thành viên...")}
            className="w-full bg-transparent text-[11px] font-medium text-ink outline-none placeholder:text-ink-muted"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-[10px] font-bold text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="piko-scroll flex-1 space-y-4 overflow-y-auto p-3">
        {groups.map((grp) => (
          <div key={grp.label} className="space-y-1">
            <div className="flex items-center justify-between px-2 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: grp.color }} />
                <span className="truncate">{grp.label}</span>
              </span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.2 text-[9px]">
                {grp.members.length}
              </span>
            </div>

            {grp.members.map((m) => {
              const hovered = hoveredUserId === m.userId;
              return (
                <button
                  key={m.userId}
                  type="button"
                  onMouseEnter={() => setHoveredUserId(m.userId)}
                  onMouseLeave={() => setHoveredUserId(null)}
                  onClick={() => onSelectMember(m)}
                  className="group flex w-full items-center gap-2.5 rounded-2xl border border-transparent px-2 py-1.5 text-left transition hover:border-white/15 hover:bg-white/10"
                >
                  <PikoAvatar
                    avatarUrl={m.avatarUrl}
                    decorationUrl={m.avatarDecorationUrl}
                    name={m.displayName}
                    size={40}
                    animated={hovered}
                    statusDot="online"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span
                        className="truncate text-xs font-extrabold"
                        style={{ color: grp.color }}
                      >
                        {m.displayName}
                      </span>
                      {m.userId === server.ownerId && <PikoIcon name="crown" size={12} />}
                    </div>
                    <div className="truncate font-mono text-[10px] text-ink-muted">
                      @{m.username}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ))}

        {groups.length === 0 && (
          <div className="py-10 text-center text-xs text-ink-muted">
            {tx(`No members match "${search}".`, `Không tìm thấy thành viên khớp "${search}".`)}
          </div>
        )}
      </div>
    </aside>
  );
};
