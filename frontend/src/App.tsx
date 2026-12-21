import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createApiClient, DEFAULT_API_BASE_URL, deriveWsUrl } from "./core/apiClient";
import {
  AuthResponse,
  pikoAsset,
  RoleResponse,
  ServerMemberResponse,
  ServerResponse,
  ServerWorkspaceProps,
  UserResponse,
} from "./shared/contracts";
import { useI18n } from "./shared/i18n";
import { extractInviteCode } from "./shared/inviteQr";
import { PikoAvatar } from "./components/piko/PikoAvatar";
import { PikoBrandMark } from "./components/piko/PikoBrandMark";
import { PikoIcon } from "./components/piko/PikoIcon";
import { PikoSpaceBadge } from "./components/piko/PikoSpaceBadge";
import { AuthScreen } from "./features/auth/AuthScreen";
import { ProfileWardrobeModal } from "./features/profile/ProfileWardrobeModal";
import { CreateJoinSpaceModal } from "./features/servers/CreateJoinSpaceModal";
import { InviteModal } from "./features/servers/InviteModal";
import { NicknameModal } from "./features/servers/NicknameModal";
import { SpaceSettingsModal } from "./features/servers/SpaceSettingsModal";
import { ServerWorkspace } from "./features/workspace/ServerWorkspace";

const SESSION_KEY = "piko_space_session_v2";
const THEME_KEY = "piko_space_theme_v1";
const PENDING_INVITE_KEY = "piko_pending_invite_v1";

interface StoredSession {
  token: string;
  apiBaseUrl?: string;
}

export default function App() {
  const { lang, toggleLang, tx } = useI18n();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light") return false;
    } catch {
      // ignore
    }
    return true;
  });

  const apiBaseUrl = DEFAULT_API_BASE_URL;

  const [token, setToken] = useState<string | null>(() => {
    try {
      // Purge any legacy offline mock keys
      localStorage.removeItem("piko_space_mock_db_v1");
      localStorage.removeItem("piko_space_session_v1");
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredSession;
        if (parsed.token && !parsed.token.startsWith("mock.")) {
          return parsed.token;
        }
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [currentUser, setCurrentUser] = useState<UserResponse | null>(null);
  const [servers, setServers] = useState<ServerResponse[]>([]);
  const [activeServerId, setActiveServerId] = useState<number | null>(null);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [members, setMembers] = useState<ServerMemberResponse[]>([]);
  const [bootError, setBootError] = useState<string | null>(null);

  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [createJoinOpen, setCreateJoinOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get("invite");
      if (fromUrl) {
        const clean = extractInviteCode(fromUrl);
        if (clean) {
          sessionStorage.setItem(PENDING_INVITE_KEY, clean);
          params.delete("invite");
          const nextSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", cleanUrl);
          return clean;
        }
      }
      return sessionStorage.getItem(PENDING_INVITE_KEY) || null;
    } catch {
      return null;
    }
  });

  const api = useMemo(() => createApiClient(apiBaseUrl), [apiBaseUrl]);
  const activeServer = useMemo(
    () => servers.find((s) => s.id === activeServerId) || servers[0] || null,
    [servers, activeServerId]
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      if (token) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ token, apiBaseUrl }));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [token, apiBaseUrl]);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    setBootError(null);
    try {
      const [me, serverList] = await Promise.all([api.getMe(token), api.getServers(token)]);
      setCurrentUser(me);
      setServers(serverList);
      setActiveServerId((prev) =>
        prev && serverList.some((s) => s.id === prev) ? prev : serverList[0]?.id ?? null
      );
    } catch (err) {
      setBootError(
        err instanceof Error ? err.message : tx("Session expired", "Phiên đăng nhập đã hết hạn")
      );
      setCurrentUser(null);
      setToken(null);
    }
  }, [api, token, tx]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token, refreshAll]);

  useEffect(() => {
    if (token && currentUser && pendingInviteCode) {
      setCreateJoinOpen(true);
    }
  }, [token, currentUser, pendingInviteCode]);

  const refreshMembers = useCallback(async () => {
    if (!token || !activeServer) return;
    try {
      setMembers(await api.getMembers(token, activeServer.id));
    } catch {
      // ignore transient error
    }
  }, [api, token, activeServer?.id]);

  const refreshRoles = useCallback(async () => {
    if (!token || !activeServer) return;
    try {
      setRoles(await api.getRoles(token, activeServer.id));
    } catch {
      // ignore transient error
    }
  }, [api, token, activeServer?.id]);

  useEffect(() => {
    if (!token || !activeServer) {
      setRoles([]);
      setMembers([]);
      return;
    }
    refreshRoles();
    refreshMembers();
  }, [token, activeServer?.id, refreshRoles, refreshMembers]);

  const handleAuthenticated = (auth: AuthResponse) => {
    setToken(auth.accessToken);
  };

  const handleLogout = () => {
    setWardrobeOpen(false);
    setToken(null);
    setCurrentUser(null);
    setServers([]);
    setActiveServerId(null);
  };

  const handleLeaveServer = async () => {
    if (!token || !activeServer) return;
    if (
      !window.confirm(
        tx(
          `Leave Space "${activeServer.name}"?`,
          `Rời khỏi Không gian "${activeServer.name}"?`
        )
      )
    )
      return;
    try {
      await api.leaveServer(token, activeServer.id);
      const next = servers.filter((s) => s.id !== activeServer.id);
      setServers(next);
      setActiveServerId(next[0]?.id ?? null);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : tx("Cannot leave Space", "Không thể rời Không gian")
      );
    }
  };

  const currentMember = useMemo(
    () => members.find((m) => m.userId === currentUser?.id),
    [members, currentUser?.id]
  );

  const workspaceProps: ServerWorkspaceProps | null =
    currentUser && activeServer && token
      ? {
          currentUser,
          server: activeServer,
          roles,
          members,
          token,
          apiBaseUrl,
          wsUrl: deriveWsUrl(apiBaseUrl),
          onRefreshMembers: refreshMembers,
          onRefreshRoles: refreshRoles,
          onOpenServerSettings: () => setSettingsOpen(true),
          onOpenInviteModal: () => setInviteOpen(true),
          onOpenNicknameModal: () => setNicknameOpen(true),
          onLeaveServer: handleLeaveServer,
        }
      : null;

  return (
    <div
      className={`piko-bg ${darkMode ? "" : "piko-bg-light"} flex h-full w-full flex-col overflow-hidden`}
      style={{ backgroundImage: `url(${pikoAsset("twilight.png")})` }}
    >
      <div className="piko-bg-scrim" />

      {!token || !currentUser ? (
        <div className="relative z-10 flex h-full flex-col">
          {bootError && (
            <div className="mx-auto mt-4 flex items-center gap-2 rounded-2xl border border-coral-500/40 bg-coral-500/20 px-4 py-2 text-xs font-semibold text-coral-400 backdrop-blur-md">
              <PikoIcon name="warning" size={15} />
              {bootError}
            </div>
          )}
          <AuthScreen
            apiBaseUrl={apiBaseUrl}
            onAuthenticated={handleAuthenticated}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
          />
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
          {/* Top Floating Bento Dock */}
          <header className="bento-card mx-3 mt-3 flex h-[64px] shrink-0 items-center justify-between gap-2.5 px-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              {/* Brand Emblem */}
              <div className="flex shrink-0 items-center gap-2.5 border-r piko-divider pr-3">
                <PikoBrandMark size={38} animated={true} />
                <span className="hidden text-sm font-extrabold tracking-tight text-ink sm:inline">
                  Piko Space
                </span>
              </div>

              {/* Horizontal Space Switcher Dock */}
              <nav
                aria-label={tx("Spaces", "Không gian")}
                className="piko-scroll-none flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1"
              >
                {servers.map((s) => {
                  const active = activeServer?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveServerId(s.id)}
                      className={`group relative flex shrink-0 items-center gap-2 rounded-2xl px-2.5 py-1.5 text-xs font-extrabold transition ${
                        active
                          ? "bg-gradient-to-r from-coral-500 via-coral-500 to-coral-400 text-white shadow-glow-coral"
                          : "piko-pill text-ink-soft hover:border-coral-400/40 hover:text-ink"
                      }`}
                    >
                      <PikoSpaceBadge iconUrl={s.iconUrl} name={s.name} size="sm" active={active} />
                      <span className="max-w-[144px] truncate">{s.name}</span>
                      {s.ownerId === currentUser.id && (
                        <PikoIcon name="crown" size={12} className={active ? "" : "opacity-75"} />
                      )}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => setCreateJoinOpen(true)}
                className="flex shrink-0 items-center gap-1.5 rounded-2xl border border-dashed border-mint-400/55 bg-mint-400/12 px-2.5 py-1.5 text-xs font-extrabold text-mint-400 transition hover:bg-mint-400/22"
                title={tx("Create or join Space", "Tạo hoặc gia nhập Không gian")}
              >
                <PikoIcon name="add" size={15} />
                <span className="hidden xl:inline">{tx("New Space", "Không gian mới")}</span>
              </button>
            </div>

            {/* Right Utility & Profile Capsule */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={toggleLang}
                className="piko-pill flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-extrabold text-mint-400 hover:border-mint-400/60"
                title={tx("Switch to Vietnamese", "Chuyển sang Tiếng Anh")}
              >
                <PikoIcon name="language" size={15} />
                <span>{lang === "en" ? "EN" : "VI"}</span>
              </button>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="piko-pill flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-ink-soft hover:border-amberwarm-400/50 hover:text-ink"
                title={darkMode ? tx("Light theme", "Giao diện Sáng") : tx("Dark theme", "Giao diện Tối")}
              >
                <PikoIcon name="palette" size={16} />
                <span className="hidden 2xl:inline">
                  {darkMode ? tx("Dark", "Tối") : tx("Light", "Sáng")}
                </span>
              </button>

              {activeServer && (
                <>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="piko-pill hidden h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-ink-soft hover:border-mint-400/50 hover:text-ink md:flex"
                    title={tx("Invite", "Mời bạn bè")}
                  >
                    <PikoIcon name="invite" size={16} />
                    <span className="hidden 2xl:inline">{tx("Invite", "Mời")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="piko-pill flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft hover:border-coral-400/50 hover:text-ink"
                    title={tx("Space Settings", "Cài đặt Không gian")}
                  >
                    <PikoIcon name="settings" size={16} />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setWardrobeOpen(true)}
                className="group flex items-center gap-2 rounded-2xl border border-coral-400/35 bg-gradient-to-r from-coral-500/15 via-transparent to-mint-400/15 py-1 pl-1.5 pr-3 transition hover:border-coral-400/70 hover:shadow-glow-coral"
                title={tx("Profile & Wardrobe", "Hồ sơ & Tủ đồ")}
              >
                <PikoAvatar
                  avatarUrl={currentUser.avatarUrl}
                  decorationUrl={currentUser.avatarDecorationUrl}
                  name={currentUser.username}
                  size={38}
                  animated={true}
                  statusDot="online"
                />
                <span className="hidden max-w-[116px] truncate text-xs font-extrabold text-ink lg:inline">
                  {currentMember?.displayName || currentUser.username}
                </span>
              </button>
            </div>
          </header>

          {workspaceProps ? (
            <div className="min-h-0 flex-1 overflow-hidden">
              <ServerWorkspace {...workspaceProps} />
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="bento-card max-w-sm p-8 text-center">
                <PikoBrandMark size={64} animated={true} className="mx-auto" />
                <h2 className="mt-4 text-base font-extrabold text-ink">
                  {tx("No Spaces Yet", "Chưa có Không gian nào")}
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateJoinOpen(true)}
                  className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-coral-500 to-coral-400 px-5 py-2.5 text-sm font-extrabold text-white shadow-glow-coral"
                >
                  <PikoIcon name="add" size={16} />
                  {tx("Create or Join Space", "Tạo / Gia nhập Không gian")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {token && currentUser && (
        <>
          <ProfileWardrobeModal
            open={wardrobeOpen}
            onClose={() => setWardrobeOpen(false)}
            user={currentUser}
            token={token}
            api={api}
            onUserUpdated={(u) => {
              setCurrentUser(u);
              refreshMembers();
            }}
            onLogout={handleLogout}
          />
          <CreateJoinSpaceModal
            open={createJoinOpen}
            onClose={() => setCreateJoinOpen(false)}
            token={token}
            api={api}
            initialInviteCode={pendingInviteCode}
            onConsumeInitialInvite={() => {
              setPendingInviteCode(null);
              try {
                sessionStorage.removeItem(PENDING_INVITE_KEY);
              } catch {
                // ignore
              }
            }}
            onJoined={(s) => {
              setServers((prev) => (prev.some((x) => x.id === s.id) ? prev : [...prev, s]));
              setActiveServerId(s.id);
            }}
          />
          {activeServer && (
            <>
              <InviteModal
                open={inviteOpen}
                onClose={() => setInviteOpen(false)}
                server={activeServer}
                token={token}
                api={api}
              />
              <NicknameModal
                open={nicknameOpen}
                onClose={() => setNicknameOpen(false)}
                server={activeServer}
                currentNickname={currentMember?.nickname ?? null}
                token={token}
                api={api}
                onSaved={refreshMembers}
              />
              <SpaceSettingsModal
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                server={activeServer}
                currentUser={currentUser}
                roles={roles}
                token={token}
                api={api}
                onRefreshRoles={refreshRoles}
                onServerUpdated={(updated) =>
                  setServers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
                }
                onServerDeleted={(id) => {
                  const next = servers.filter((s) => s.id !== id);
                  setServers(next);
                  setActiveServerId(next[0]?.id ?? null);
                }}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
