import {
  AuthResponse,
  ChannelPermissionResponse,
  ChannelResponse,
  ChannelType,
  CreatedInviteResponse,
  InvitePreview,
  InviteResponse,
  RoleRequest,
  RoleResponse,
  ServerBanResponse,
  ServerMemberResponse,
  ServerResponse,
  UploadResponse,
  UserResponse,
  VoiceTokenResponse,
} from "../shared/contracts";
import { ApiError, mockEngine } from "./mockEngine";

export type ApiMode = "mock" | "real";

export interface ApiConfig {
  mode: ApiMode;
  baseUrl: string;
}

export function deriveWsUrl(apiBaseUrl: string): string {
  const trimmed = apiBaseUrl.trim().replace(/\/+$/, "");
  const withoutApi = trimmed.replace(/\/api$/, "");
  if (withoutApi.startsWith("https://")) return `wss://${withoutApi.slice(8)}/ws/messages`;
  if (withoutApi.startsWith("http://")) return `ws://${withoutApi.slice(7)}/ws/messages`;
  return "ws://localhost:8080/ws/messages";
}

async function request<T>(
  baseUrl: string,
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const cleanBase = baseUrl.trim().replace(/\/+$/, "");
  const url = `${cleanBase}${path}`;
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers });
  } catch {
    throw new ApiError(0, `Không thể kết nối Backend tại ${cleanBase}. Hãy kiểm tra server hoặc chuyển sang chế độ Mock.`);
  }

  if (!res.ok) {
    let message = `Yêu cầu thất bại (${res.status})`;
    try {
      const data = await res.json();
      message = data.detail || data.message || data.title || message;
    } catch {
      // Keep fallback message
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export function createApiClient(config: ApiConfig) {
  const isMock = () => config.mode === "mock";

  return {
    // Auth
    register: (username: string, email: string, password: string): Promise<AuthResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.register(username, email, password))
        : request(config.baseUrl, "/auth/register", {
            method: "POST",
            body: JSON.stringify({ username, email, password }),
          }),

    login: (username: string, password: string): Promise<AuthResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.login(username, password))
        : request(config.baseUrl, "/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
          }),

    changePassword: (token: string, currentPassword: string, newPassword: string): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.changePassword(token, currentPassword, newPassword))
        : request(
            config.baseUrl,
            "/me/password",
            { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) },
            token
          ),

    // User
    getMe: (token: string): Promise<UserResponse> =>
      isMock() ? Promise.resolve(mockEngine.getMe(token)) : request(config.baseUrl, "/me", {}, token),

    patchMe: (
      token: string,
      payload: { avatarUrl?: string | null; avatarDecorationUrl?: string | null }
    ): Promise<UserResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.patchMe(token, payload))
        : request(config.baseUrl, "/me", { method: "PATCH", body: JSON.stringify(payload) }, token),

    // Upload
    uploadImage: (token: string, file: File): Promise<UploadResponse> => {
      if (isMock()) return mockEngine.uploadImage(file);
      const fd = new FormData();
      fd.append("file", file);
      return request(config.baseUrl, "/uploads", { method: "POST", body: fd }, token);
    },

    // Servers
    getServers: (token: string): Promise<ServerResponse[]> =>
      isMock() ? Promise.resolve(mockEngine.getServers(token)) : request(config.baseUrl, "/servers", {}, token),

    getServer: (token: string, serverId: number): Promise<ServerResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.getServer(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}`, {}, token),

    createServer: (token: string, name: string, iconUrl: string | null): Promise<ServerResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.createServer(token, name, iconUrl))
        : request(
            config.baseUrl,
            "/server/create",
            { method: "POST", body: JSON.stringify({ name, iconUrl }) },
            token
          ),

    updateServer: (
      token: string,
      serverId: number,
      payload: { name?: string; iconUrl?: string | null }
    ): Promise<ServerResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.updateServer(token, serverId, payload))
        : request(config.baseUrl, `/servers/${serverId}`, { method: "PATCH", body: JSON.stringify(payload) }, token),

    deleteServer: (token: string, serverId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.deleteServer(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}`, { method: "DELETE" }, token),

    // Members & Bans
    getMembers: (token: string, serverId: number): Promise<ServerMemberResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getMembers(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/members`, {}, token),

    updateMyNickname: (token: string, serverId: number, nickname: string | null): Promise<ServerMemberResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.updateMyNickname(token, serverId, nickname))
        : request(
            config.baseUrl,
            `/servers/${serverId}/members/me`,
            { method: "PATCH", body: JSON.stringify({ nickname }) },
            token
          ),

    leaveServer: (token: string, serverId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.leaveServer(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/members/me`, { method: "DELETE" }, token),

    kickMember: (token: string, serverId: number, userId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.kickMember(token, serverId, userId))
        : request(config.baseUrl, `/servers/${serverId}/members/${userId}`, { method: "DELETE" }, token),

    getBans: (token: string, serverId: number): Promise<ServerBanResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getBans(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/bans`, {}, token),

    banMember: (token: string, serverId: number, userId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.banMember(token, serverId, userId))
        : request(config.baseUrl, `/servers/${serverId}/bans/${userId}`, { method: "PUT" }, token),

    unbanMember: (token: string, serverId: number, userId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.unbanMember(token, serverId, userId))
        : request(config.baseUrl, `/servers/${serverId}/bans/${userId}`, { method: "DELETE" }, token),

    // Invites
    createInvite: (token: string, serverId: number): Promise<CreatedInviteResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.createInvite(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/invites`, { method: "POST" }, token),

    getInvites: (token: string, serverId: number): Promise<InviteResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getInvites(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/invites`, {}, token),

    previewInvite: (code: string): Promise<InvitePreview> =>
      isMock()
        ? Promise.resolve(mockEngine.previewInvite(code))
        : request(config.baseUrl, `/invites/${encodeURIComponent(code.trim())}`),

    joinInvite: (token: string, code: string): Promise<ServerResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.joinInvite(token, code))
        : request(config.baseUrl, `/invites/${encodeURIComponent(code.trim())}/join`, { method: "POST" }, token),

    deleteInvite: (token: string, serverId: number, inviteId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.deleteInvite(token, serverId, inviteId))
        : request(config.baseUrl, `/servers/${serverId}/invites/${inviteId}`, { method: "DELETE" }, token),

    // Roles
    getRoles: (token: string, serverId: number): Promise<RoleResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getRoles(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/roles`, {}, token),

    createRole: (token: string, serverId: number, body: RoleRequest): Promise<RoleResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.createRole(token, serverId, body))
        : request(config.baseUrl, `/servers/${serverId}/roles`, { method: "POST", body: JSON.stringify(body) }, token),

    updateRole: (token: string, serverId: number, roleId: number, body: RoleRequest): Promise<RoleResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.updateRole(token, serverId, roleId, body))
        : request(
            config.baseUrl,
            `/servers/${serverId}/roles/${roleId}`,
            { method: "PUT", body: JSON.stringify(body) },
            token
          ),

    deleteRole: (token: string, serverId: number, roleId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.deleteRole(token, serverId, roleId))
        : request(config.baseUrl, `/servers/${serverId}/roles/${roleId}`, { method: "DELETE" }, token),

    assignRole: (token: string, serverId: number, userId: number, roleId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.assignRole(token, serverId, userId, roleId))
        : request(config.baseUrl, `/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: "PUT" }, token),

    removeRole: (token: string, serverId: number, userId: number, roleId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.removeRole(token, serverId, userId, roleId))
        : request(config.baseUrl, `/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: "DELETE" }, token),

    // Channels & Overwrites
    getChannels: (token: string, serverId: number): Promise<ChannelResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getChannels(token, serverId))
        : request(config.baseUrl, `/servers/${serverId}/channels`, {}, token),

    createChannel: (
      token: string,
      serverId: number,
      body: { name: string; type: ChannelType; parentId: number | null }
    ): Promise<ChannelResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.createChannel(token, serverId, body))
        : request(config.baseUrl, `/servers/${serverId}/channels`, { method: "POST", body: JSON.stringify(body) }, token),

    renameChannel: (token: string, channelId: number, name: string): Promise<ChannelResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.renameChannel(token, channelId, name))
        : request(config.baseUrl, `/channels/${channelId}`, { method: "PATCH", body: JSON.stringify({ name }) }, token),

    deleteChannel: (token: string, channelId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.deleteChannel(token, channelId))
        : request(config.baseUrl, `/channels/${channelId}`, { method: "DELETE" }, token),

    getChannelPermissions: (token: string, channelId: number): Promise<ChannelPermissionResponse[]> =>
      isMock()
        ? Promise.resolve(mockEngine.getChannelPermissions(token, channelId))
        : request(config.baseUrl, `/channels/${channelId}/permissions`, {}, token),

    putChannelPermission: (
      token: string,
      channelId: number,
      roleId: number,
      allow: number,
      deny: number
    ): Promise<ChannelPermissionResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.putChannelPermission(token, channelId, roleId, allow, deny))
        : request(
            config.baseUrl,
            `/channels/${channelId}/permissions/${roleId}`,
            { method: "PUT", body: JSON.stringify({ allow, deny }) },
            token
          ),

    deleteChannelPermission: (token: string, channelId: number, roleId: number): Promise<void> =>
      isMock()
        ? Promise.resolve(mockEngine.deleteChannelPermission(token, channelId, roleId))
        : request(config.baseUrl, `/channels/${channelId}/permissions/${roleId}`, { method: "DELETE" }, token),

    // Voice Token
    createVoiceToken: (token: string, channelId: number): Promise<VoiceTokenResponse> =>
      isMock()
        ? Promise.resolve(mockEngine.getVoiceToken(token, channelId))
        : request(config.baseUrl, `/channels/${channelId}/voice-token`, { method: "POST" }, token),
  };
}

export type PikoApiClient = ReturnType<typeof createApiClient>;
export { ApiError };
