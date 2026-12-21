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

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export const DEFAULT_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8080/api";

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
    throw new ApiError(0, `Cannot connect to server (${cleanBase}).`);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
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

export function createApiClient(baseUrl: string = DEFAULT_API_BASE_URL) {
  return {
    register: (username: string, email: string, password: string): Promise<AuthResponse> =>
      request(baseUrl, "/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password }),
      }),

    login: (username: string, password: string): Promise<AuthResponse> =>
      request(baseUrl, "/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),

    changePassword: (token: string, currentPassword: string, newPassword: string): Promise<void> =>
      request(
        baseUrl,
        "/me/password",
        { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) },
        token
      ),

    getMe: (token: string): Promise<UserResponse> => request(baseUrl, "/me", {}, token),

    patchMe: (
      token: string,
      payload: { avatarUrl?: string | null; avatarDecorationUrl?: string | null }
    ): Promise<UserResponse> =>
      request(baseUrl, "/me", { method: "PATCH", body: JSON.stringify(payload) }, token),

    uploadImage: (token: string, file: File): Promise<UploadResponse> => {
      const fd = new FormData();
      fd.append("file", file);
      return request(baseUrl, "/uploads", { method: "POST", body: fd }, token);
    },

    getServers: (token: string): Promise<ServerResponse[]> => request(baseUrl, "/servers", {}, token),

    getServer: (token: string, serverId: number): Promise<ServerResponse> =>
      request(baseUrl, `/servers/${serverId}`, {}, token),

    createServer: (token: string, name: string, iconUrl: string | null): Promise<ServerResponse> =>
      request(
        baseUrl,
        "/server/create",
        { method: "POST", body: JSON.stringify({ name, iconUrl }) },
        token
      ),

    updateServer: (
      token: string,
      serverId: number,
      payload: { name?: string; iconUrl?: string | null }
    ): Promise<ServerResponse> =>
      request(baseUrl, `/servers/${serverId}`, { method: "PATCH", body: JSON.stringify(payload) }, token),

    deleteServer: (token: string, serverId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}`, { method: "DELETE" }, token),

    getMembers: (token: string, serverId: number): Promise<ServerMemberResponse[]> =>
      request(baseUrl, `/servers/${serverId}/members`, {}, token),

    updateMyNickname: (token: string, serverId: number, nickname: string | null): Promise<ServerMemberResponse> =>
      request(
        baseUrl,
        `/servers/${serverId}/members/me`,
        { method: "PATCH", body: JSON.stringify({ nickname }) },
        token
      ),

    leaveServer: (token: string, serverId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/members/me`, { method: "DELETE" }, token),

    kickMember: (token: string, serverId: number, userId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/members/${userId}`, { method: "DELETE" }, token),

    getBans: (token: string, serverId: number): Promise<ServerBanResponse[]> =>
      request(baseUrl, `/servers/${serverId}/bans`, {}, token),

    banMember: (token: string, serverId: number, userId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/bans/${userId}`, { method: "PUT" }, token),

    unbanMember: (token: string, serverId: number, userId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/bans/${userId}`, { method: "DELETE" }, token),

    createInvite: (token: string, serverId: number): Promise<CreatedInviteResponse> =>
      request(baseUrl, `/servers/${serverId}/invites`, { method: "POST" }, token),

    getInvites: (token: string, serverId: number): Promise<InviteResponse[]> =>
      request(baseUrl, `/servers/${serverId}/invites`, {}, token),

    previewInvite: (code: string): Promise<InvitePreview> =>
      request(baseUrl, `/invites/${encodeURIComponent(code.trim())}`),

    joinInvite: (token: string, code: string): Promise<ServerResponse> =>
      request(baseUrl, `/invites/${encodeURIComponent(code.trim())}/join`, { method: "POST" }, token),

    deleteInvite: (token: string, serverId: number, inviteId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/invites/${inviteId}`, { method: "DELETE" }, token),

    getRoles: (token: string, serverId: number): Promise<RoleResponse[]> =>
      request(baseUrl, `/servers/${serverId}/roles`, {}, token),

    createRole: (token: string, serverId: number, body: RoleRequest): Promise<RoleResponse> =>
      request(baseUrl, `/servers/${serverId}/roles`, { method: "POST", body: JSON.stringify(body) }, token),

    updateRole: (token: string, serverId: number, roleId: number, body: RoleRequest): Promise<RoleResponse> =>
      request(
        baseUrl,
        `/servers/${serverId}/roles/${roleId}`,
        { method: "PUT", body: JSON.stringify(body) },
        token
      ),

    deleteRole: (token: string, serverId: number, roleId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/roles/${roleId}`, { method: "DELETE" }, token),

    assignRole: (token: string, serverId: number, userId: number, roleId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: "PUT" }, token),

    removeRole: (token: string, serverId: number, userId: number, roleId: number): Promise<void> =>
      request(baseUrl, `/servers/${serverId}/members/${userId}/roles/${roleId}`, { method: "DELETE" }, token),

    getChannels: (token: string, serverId: number): Promise<ChannelResponse[]> =>
      request(baseUrl, `/servers/${serverId}/channels`, {}, token),

    createChannel: (
      token: string,
      serverId: number,
      body: { name: string; type: ChannelType; parentId: number | null }
    ): Promise<ChannelResponse> =>
      request(baseUrl, `/servers/${serverId}/channels`, { method: "POST", body: JSON.stringify(body) }, token),

    renameChannel: (token: string, channelId: number, name: string): Promise<ChannelResponse> =>
      request(baseUrl, `/channels/${channelId}`, { method: "PATCH", body: JSON.stringify({ name }) }, token),

    deleteChannel: (token: string, channelId: number): Promise<void> =>
      request(baseUrl, `/channels/${channelId}`, { method: "DELETE" }, token),

    getChannelPermissions: (token: string, channelId: number): Promise<ChannelPermissionResponse[]> =>
      request(baseUrl, `/channels/${channelId}/permissions`, {}, token),

    putChannelPermission: (
      token: string,
      channelId: number,
      roleId: number,
      allow: number,
      deny: number
    ): Promise<ChannelPermissionResponse> =>
      request(
        baseUrl,
        `/channels/${channelId}/permissions/${roleId}`,
        { method: "PUT", body: JSON.stringify({ allow, deny }) },
        token
      ),

    deleteChannelPermission: (token: string, channelId: number, roleId: number): Promise<void> =>
      request(baseUrl, `/channels/${channelId}/permissions/${roleId}`, { method: "DELETE" }, token),

    createVoiceToken: (token: string, channelId: number): Promise<VoiceTokenResponse> =>
      request(baseUrl, `/channels/${channelId}/voice-token`, { method: "POST" }, token),
  };
}

export type PikoApiClient = ReturnType<typeof createApiClient>;
