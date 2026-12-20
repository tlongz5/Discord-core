import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ApiMode, createApiClient, deriveWsUrl } from "./core/apiClient";
import { mockEngine } from "./core/mockEngine";
import {
  AuthResponse,
  pikoAsset,
  RoleResponse,
  ServerMemberResponse,
  ServerResponse,
  ServerWorkspaceProps,
  UserResponse,
} from "./shared/contracts";
import { PikoAvatar } from "./components/piko/PikoAvatar";
import { PikoIcon } from "./components/piko/PikoIcon";
import { AuthScreen } from "./features/auth/AuthScreen";
import { ProfileWardrobeModal } from "./features/profile/ProfileWardrobeModal";
import { CreateJoinSpaceModal } from "./features/servers/CreateJoinSpaceModal";
import { InviteModal } from "./features/servers/InviteModal";
import { NicknameModal } from "./features/servers/NicknameModal";
import { SpaceSettingsModal } from "./features/servers/SpaceSettingsModal";
import { ServerWorkspace } from "./features/workspace/ServerWorkspace";

const SESSION_KEY = "piko_space_session_v1";
const AVATAR_ICON_IDS = new Set(["latte", "matcha", "mun", "dau", "luna", "miso", "astro", "peach", "dj", "byte"]);

function renderSpaceIcon(iconUrl: string | null, name: string) {
  if (iconUrl?.startsWith("piko:")) {
    const id = iconUrl.slice(5);
    const folder = AVATAR_ICON_IDS.has(id) ? "avatars" : "icons";
    return <img src={pikoAsset(`${folder}/${id}.svg`)} alt={name} className="h-5 w-5 rounded-md object-cover" />;
  }
  if (iconUrl) {
    return <img src={iconUrl} alt={name} className="h-5 w-5 rounded-md object-cover" />;
  }
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-coral-500 to-amberwarm-400 text-[10px] font-extrabold text-white">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

interface StoredSession {
  token: string;
  apiMode: ApiMode;
  apiBaseUrl: string;
}

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [apiMode, setApiMode] = useState<ApiMode>(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) return (JSON.parse(saved) as StoredSession).apiMode || "mock";
    } catch {
      // ignore
    }
    return "mock";
  });
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) return (JSON.parse(saved) as StoredSession).apiBaseUrl || "http://localhost:8080/api";
    } catch {
      // ignore
    }
    return "http://localhost:8080/api";
  });
  const [token, setToken] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) return (JSON.parse(saved) as StoredSession).token || null;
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
  const [showModeMenu, setShowModeMenu] = useState(false);

  const api = useMemo(() => createApiClient({ mode: apiMode, baseUrl: apiBaseUrl }), [apiMode, apiBaseUrl]);
  const activeServer = useMemo(
    () => servers.find((s) => s.id === activeServerId) || servers[0] || null,
    [servers, activeServerId]
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    try {
      if (token) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({ token, apiMode, apiBaseUrl }));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [token, apiMode, apiBaseUrl]);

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
      setBootError(err instanceof Error ? err.message : "Phiên làm việc đã hết hạn");
      setCurrentUser(null);
      setToken(null);
    }
  }, [api, token]);

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token, apiMode, refreshAll]);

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
    if (!window.confirm(`Rời khỏi Không gian "${activeServer.name}"?`)) return;
    try {
      await api.leaveServer(token, activeServer.id);
      const next = servers.filter((s) => s.id !== activeServer.id);
      setServers(next);
      setActiveServerId(next[0]?.id ?? null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể rời Không gian");
    }
  };

  const handleSwitchMode = (nextMode: ApiMode) => {
    setApiMode(nextMode);
    setShowModeMenu(false);
    setToken(null);
    setCurrentUser(null);
    setServers([]);
    setActiveServerId(null);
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
          apiMode,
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
            <div className="mx-auto mt-4 rounded-xl border border-coral-500/40 bg-coral-500/20 px-4 py-2 text-xs font-medium text-coral-400 backdrop-blur-md">
              {bootError}
            </div>
          )}
          <AuthScreen
            apiMode={apiMode}
            apiBaseUrl={apiBaseUrl}
            onChangeMode={setApiMode}
            onChangeBaseUrl={setApiBaseUrl}
            onAuthenticated={handleAuthenticated}
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((d) => !d)}
          />
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
          <header className="bento-card mx-3 mt-3 flex h-[60px] shrink-0 items-center justify-between gap-3 px-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="flex shrink-0 items-center gap-2 border-r border-white/10 pr-2">
                <img
                  src={pikoAsset("Piko.png")}
                  alt="Piko Space"
                  className="h-9 w-9 rounded-xl object-cover shadow-glow-coral"
                />
                <div className="hidden sm:block">
                  <div className="text-sm font-extrabold leading-none tracking-tight text-ink">
                    Piko Space
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-mint-400">
                    {apiMode === "mock" ? "DEMO OFFLINE" : "LIVE BACKEND"}
                  </div>
                </div>
              </div>

              <nav className="piko-scroll flex min-w-0 items-center gap-1.5 overflow-x-auto py-1">
                {servers.map((s) => {
                  const active = activeServer?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveServerId(s.id)}
                      className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-gradient-to-r from-coral-500/90 to-coral-400/90 text-white shadow-glow-coral"
                          : "piko-pill text-ink-soft hover:border-mint-400/40 hover:text-ink"
                      }`}
                    >
                      {renderSpaceIcon(s.iconUrl, s.name)}
                      <span className="max-w-[140px] truncate">{s.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCreateJoinOpen(true)}
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-mint-400/50 bg-mint-400/10 px-3 py-1.5 text-xs font-bold text-mint-400 transition hover:bg-mint-400/20"
                  title="Tạo hoặc gia nhập Không gian"
                >
                  <PikoIcon name="add" size={14} />
                  <span className="hidden md:inline">Không gian</span>
                </button>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowModeMenu((v) => !v)}
                  className={`piko-pill flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                    apiMode === "mock" ? "text-mint-400" : "text-amberwarm-400"
                  }`}
                  title="Chuyển chế độ Mock / Server thật"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      apiMode === "mock" ? "bg-mint-400" : "bg-amberwarm-400"
                    }`}
                  />
                  <span className="hidden lg:inline">{apiMode === "mock" ? "Mock" : "Server"}</span>
                </button>
                {showModeMenu && (
                  <div className="bento-modal absolute right-0 top-11 z-40 w-64 space-y-2 p-3 text-xs">
                    <div className="font-bold text-ink">Nguồn dữ liệu Backend</div>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("mock")}
                      className={`w-full rounded-xl px-3 py-2 text-left font-semibold transition ${
                        apiMode === "mock"
                          ? "bg-mint-400/20 text-mint-400 ring-1 ring-mint-400/40"
                          : "piko-pill text-ink-soft"
                      }`}
                    >
                      🧪 Mock Offline (localStorage)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("real")}
                      className={`w-full rounded-xl px-3 py-2 text-left font-semibold transition ${
                        apiMode === "real"
                          ? "bg-amberwarm-400/20 text-amberwarm-400 ring-1 ring-amberwarm-400/40"
                          : "piko-pill text-ink-soft"
                      }`}
                    >
                      🌐 Backend thật (Spring Boot)
                    </button>
                    <input
                      type="text"
                      value={apiBaseUrl}
                      onChange={(e) => setApiBaseUrl(e.target.value)}
                      className="piko-pill w-full rounded-lg px-2.5 py-1.5 font-mono text-[10px] text-ink outline-none"
                    />
                    {apiMode === "mock" && (
                      <button
                        type="button"
                        onClick={() => {
                          mockEngine.resetDemoData();
                          refreshAll();
                          setShowModeMenu(false);
                        }}
                        className="w-full rounded-lg border border-white/10 py-1 text-[11px] text-ink-muted hover:text-ink"
                      >
                        Đặt lại dữ liệu mẫu
                      </button>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="piko-pill rounded-xl px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:text-ink"
                title="Chuyển giao diện Sáng / Tối"
              >
                {darkMode ? "☀️" : "🌙"}
              </button>

              {activeServer && (
                <>
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="piko-pill hidden rounded-xl p-2 text-ink-soft transition hover:border-mint-400/50 hover:text-ink md:flex"
                    title="Mời bạn bè"
                  >
                    <PikoIcon name="invite" size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="piko-pill flex rounded-xl p-2 text-ink-soft transition hover:border-coral-400/50 hover:text-ink"
                    title="Cài đặt Không gian, Vai trò & Danh sách chặn"
                  >
                    <PikoIcon name="settings" size={16} />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setWardrobeOpen(true)}
                className="piko-pill flex items-center gap-2 rounded-2xl py-1 pl-1.5 pr-3 transition hover:border-coral-400/50"
                title="Mở Hồ sơ & Kho Trang trí Piko 300"
              >
                <PikoAvatar
                  avatarUrl={currentUser.avatarUrl}
                  decorationUrl={currentUser.avatarDecorationUrl}
                  name={currentUser.username}
                  size={36}
                  animated={true}
                />
                <div className="hidden text-left lg:block">
                  <div className="max-w-[110px] truncate text-xs font-bold leading-tight text-ink">
                    {currentMember?.displayName || currentUser.username}
                  </div>
                  <div className="text-[10px] font-medium text-coral-400">Kho Piko 300</div>
                </div>
              </button>
            </div>
          </header>

          {workspaceProps ? (
            <div className="min-h-0 flex-1 overflow-hidden">
              <ServerWorkspace {...workspaceProps} />
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="bento-card max-w-md p-8 text-center">
                <img src={pikoAsset("Piko.png")} alt="Piko" className="mx-auto h-16 w-16 rounded-2xl" />
                <h2 className="mt-4 text-lg font-bold text-ink">Chưa có Không gian nào</h2>
                <p className="mt-2 text-xs text-ink-soft">
                  Hãy tạo một Không gian cộng đồng mới hoặc nhập mã mời từ bạn bè để bắt đầu.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateJoinOpen(true)}
                  className="mt-5 rounded-xl bg-coral-500 px-5 py-2.5 text-sm font-bold text-white shadow-glow-coral"
                >
                  + Tạo / Gia nhập Không gian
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
