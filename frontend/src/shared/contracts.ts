export const Permissions = {
  VIEW_CHANNEL: 1 << 0, // 1
  SEND_MESSAGES: 1 << 1, // 2
  ATTACH_FILES: 1 << 2, // 4
  MANAGE_MESSAGES: 1 << 3, // 8
  CREATE_INSTANT_INVITE: 1 << 4, // 16
  KICK_MEMBERS: 1 << 5, // 32
  BAN_MEMBERS: 1 << 6, // 64
  MANAGE_CHANNELS: 1 << 7, // 128
  MANAGE_ROLES: 1 << 8, // 256
  CONNECT: 1 << 9, // 512
  SPEAK: 1 << 10, // 1024
  ADMINISTRATOR: 1 << 11, // 2048
} as const;

export const DEFAULT_MEMBER_PERMISSIONS =
  Permissions.VIEW_CHANNEL |
  Permissions.SEND_MESSAGES |
  Permissions.ATTACH_FILES |
  Permissions.CREATE_INSTANT_INVITE |
  Permissions.CONNECT |
  Permissions.SPEAK; // 1559

export const ALL_PERMISSIONS =
  Permissions.VIEW_CHANNEL |
  Permissions.SEND_MESSAGES |
  Permissions.ATTACH_FILES |
  Permissions.MANAGE_MESSAGES |
  Permissions.CREATE_INSTANT_INVITE |
  Permissions.KICK_MEMBERS |
  Permissions.BAN_MEMBERS |
  Permissions.MANAGE_CHANNELS |
  Permissions.MANAGE_ROLES |
  Permissions.CONNECT |
  Permissions.SPEAK |
  Permissions.ADMINISTRATOR;

export type ChannelType = "CATEGORY" | "TEXT" | "VOICE" | "STAGE" | "FORUM";

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  avatarUrl: string | null;
  avatarDecorationUrl: string | null;
}

export interface ServerResponse {
  id: number;
  name: string;
  iconUrl: string | null;
  ownerId: number;
  createdAt: string;
}

export interface ServerMemberResponse {
  serverId: number;
  userId: number;
  username: string;
  nickname: string | null;
  displayName: string;
  avatarUrl: string | null;
  avatarDecorationUrl: string | null;
  roleIds: number[];
  joinedAt: string;
}

export interface ServerBanResponse {
  serverId: number;
  userId: number;
  username: string;
  avatarUrl: string | null;
  avatarDecorationUrl: string | null;
  bannedAt: string | null;
}

export interface RoleResponse {
  roleId: number;
  serverId: number;
  name: string;
  colorHex: number | null;
  permissions: number;
  position: number;
}

export interface RoleRequest {
  name: string;
  colorHex: number | null;
  permissions: number;
  position: number;
}

export interface ChannelResponse {
  id: number;
  serverId: number;
  parentId: number | null;
  name: string;
  type: ChannelType;
  position: number;
}

export interface ChannelPermissionResponse {
  roleId: number;
  allow: number;
  deny: number;
}

export interface CreatedInviteResponse {
  id: number;
  code: string;
  expiresAt: string;
}

export interface InviteResponse {
  id: number;
  creatorId: number;
  createdAt: string;
  expiresAt: string;
}

export interface InvitePreview {
  serverName: string;
  expiresAt: string;
}

export interface MessageResponse {
  id: number;
  channelId: number;
  authorId: number;
  username: string;
  avatarUrl: string | null;
  avatarDecorationUrl: string | null;
  content: string;
  attachmentUrl: string | null;
  createdAt: string;
  editedAt: string | null;
}

export interface UploadResponse {
  url: string;
  publicId: string;
}

export interface VoiceTokenResponse {
  token: string;
  serverUrl: string;
  roomName: string;
  canSpeak: boolean;
}

export interface ServerWorkspaceProps {
  currentUser: UserResponse;
  server: ServerResponse;
  roles: RoleResponse[];
  members: ServerMemberResponse[];
  token: string;
  apiBaseUrl: string;
  wsUrl: string;
  apiMode: "mock" | "real";
  onRefreshMembers: () => Promise<void>;
  onRefreshRoles: () => Promise<void>;
  onOpenServerSettings: () => void;
  onOpenInviteModal: () => void;
  onOpenNicknameModal: () => void;
  onLeaveServer: () => void;
}

export interface PikoCatalogItem {
  id: string;
  name: string;
  group: string;
}

export interface PikoCatalog {
  avatars: PikoCatalogItem[];
  fx: PikoCatalogItem[];
  icons: PikoCatalogItem[];
}

export interface PikoManifest {
  avatars: string[];
  fx: string[];
  icons: string[];
}

export function pikoAsset(relativePath: string): string {
  const base = import.meta.env.BASE_URL || "./";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = relativePath.startsWith("/") ? relativePath.slice(1) : relativePath;
  return `${normalizedBase}piko/${normalizedPath}`;
}

export function hasPerm(currentPerms: number, requiredPerm: number): boolean {
  if ((currentPerms & Permissions.ADMINISTRATOR) === Permissions.ADMINISTRATOR) {
    return true;
  }
  return (currentPerms & requiredPerm) === requiredPerm;
}

export function colorHexToCss(colorHex: number | null | undefined, fallback = "#B9BCD8"): string {
  if (colorHex === null || colorHex === undefined) return fallback;
  return `#${Math.max(0, Math.min(0xffffff, colorHex)).toString(16).padStart(6, "0")}`;
}

export function cssToColorHex(hex: string): number {
  const clean = hex.replace("#", "");
  const parsed = Number.parseInt(clean, 16);
  return Number.isNaN(parsed) ? 0x2dd4bf : Math.max(0, Math.min(0xffffff, parsed));
}

export function computeServerPermissions(
  userId: number,
  server: ServerResponse,
  roles: RoleResponse[],
  member: ServerMemberResponse | undefined
): number {
  if (server.ownerId === userId) return ALL_PERMISSIONS;
  if (!member) return 0;
  let perms = 0;
  for (const role of roles) {
    if (member.roleIds.includes(role.roleId)) {
      perms |= role.permissions;
    }
  }
  if ((perms & Permissions.ADMINISTRATOR) === Permissions.ADMINISTRATOR) {
    return ALL_PERMISSIONS;
  }
  return perms;
}

export function getHighestRolePosition(
  userId: number,
  server: ServerResponse,
  roles: RoleResponse[],
  member: ServerMemberResponse | undefined
): number {
  if (server.ownerId === userId) return Number.MAX_SAFE_INTEGER;
  if (!member) return -1;
  let max = 0;
  for (const role of roles) {
    if (member.roleIds.includes(role.roleId) && role.position > max) {
      max = role.position;
    }
  }
  return max;
}

function combineOverwrites(
  roleIds: number[],
  overwrites: ChannelPermissionResponse[]
): { allow: number; deny: number } {
  let allow = 0;
  let deny = 0;
  for (const ow of overwrites) {
    if (roleIds.includes(ow.roleId)) {
      allow |= ow.allow;
      deny |= ow.deny;
    }
  }
  return { allow, deny };
}

export function computeEffectivePermissions(
  userId: number,
  server: ServerResponse,
  roles: RoleResponse[],
  member: ServerMemberResponse | undefined,
  categoryOverwrites: ChannelPermissionResponse[] = [],
  channelOverwrites: ChannelPermissionResponse[] = []
): number {
  if (server.ownerId === userId) return ALL_PERMISSIONS;
  if (!member) return 0;
  let perms = computeServerPermissions(userId, server, roles, member);
  if ((perms & Permissions.ADMINISTRATOR) === Permissions.ADMINISTRATOR) {
    return ALL_PERMISSIONS;
  }
  if (categoryOverwrites.length > 0) {
    const cat = combineOverwrites(member.roleIds, categoryOverwrites);
    perms = (perms & ~cat.deny) | cat.allow;
    if (!hasPerm(perms, Permissions.VIEW_CHANNEL)) {
      return 0;
    }
  }
  if (channelOverwrites.length > 0) {
    const ch = combineOverwrites(member.roleIds, channelOverwrites);
    perms = (perms & ~ch.deny) | ch.allow;
  }
  return perms;
}

export function removeVietnameseAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}
