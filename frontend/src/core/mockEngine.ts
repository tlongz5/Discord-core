import {
  ALL_PERMISSIONS,
  AuthResponse,
  ChannelPermissionResponse,
  ChannelResponse,
  ChannelType,
  computeEffectivePermissions,
  computeServerPermissions,
  CreatedInviteResponse,
  DEFAULT_MEMBER_PERMISSIONS,
  getHighestRolePosition,
  hasPerm,
  InvitePreview,
  InviteResponse,
  MessageResponse,
  Permissions,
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

interface StoredUser extends UserResponse {
  password: string;
}

interface StoredInvite extends InviteResponse {
  serverId: number;
  code: string;
}

interface StoredChannelOverwrite extends ChannelPermissionResponse {
  channelId: number;
}

export interface MockDbState {
  nextId: number;
  users: StoredUser[];
  servers: ServerResponse[];
  roles: RoleResponse[];
  members: ServerMemberResponse[];
  bans: ServerBanResponse[];
  invites: StoredInvite[];
  channels: ChannelResponse[];
  overwrites: StoredChannelOverwrite[];
  messages: MessageResponse[];
}

const STORAGE_KEY = "piko_space_mock_db_v1";

function nowIso(offsetMinutes = 0): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function createSeedDb(): MockDbState {
  const users: StoredUser[] = [
    { id: 1, username: "linh.piko", email: "linh@piko.space", password: "password123", role: "USER", avatarUrl: "piko:mun", avatarDecorationUrl: "piko:reef" },
    { id: 2, username: "minh.dev", email: "minh@piko.space", password: "password123", role: "USER", avatarUrl: "piko:byte", avatarDecorationUrl: "piko:nova" },
    { id: 3, username: "an.design", email: "an@piko.space", password: "password123", role: "USER", avatarUrl: "piko:dau", avatarDecorationUrl: "piko:sakura" },
    { id: 4, username: "khanh.audio", email: "khanh@piko.space", password: "password123", role: "USER", avatarUrl: "piko:dj", avatarDecorationUrl: "piko:equalizer" },
    { id: 5, username: "trang.matcha", email: "trang@piko.space", password: "password123", role: "USER", avatarUrl: "piko:matcha", avatarDecorationUrl: "piko:clover" },
    { id: 6, username: "huy.astro", email: "huy@piko.space", password: "password123", role: "USER", avatarUrl: "piko:astro", avatarDecorationUrl: "piko:saturn" },
    { id: 7, username: "vy.luna", email: "vy@piko.space", password: "password123", role: "USER", avatarUrl: "piko:luna", avatarDecorationUrl: "piko:crescent" },
    { id: 8, username: "nam.gamer", email: "nam@piko.space", password: "password123", role: "USER", avatarUrl: "piko:gamer", avatarDecorationUrl: "piko:pixel" },
    { id: 9, username: "thao.miso", email: "thao@piko.space", password: "password123", role: "USER", avatarUrl: "piko:miso", avatarDecorationUrl: "piko:cupcake" },
    { id: 10, username: "khoa.frost", email: "khoa@piko.space", password: "password123", role: "USER", avatarUrl: "piko:frost", avatarDecorationUrl: "piko:snow" },
    { id: 11, username: "ha.peach", email: "ha@piko.space", password: "password123", role: "USER", avatarUrl: "piko:peach", avatarDecorationUrl: "piko:rainbow" },
    { id: 12, username: "duc.mecha", email: "duc@piko.space", password: "password123", role: "USER", avatarUrl: "piko:mecha", avatarDecorationUrl: "piko:volt" },
  ];

  const servers: ServerResponse[] = [
    { id: 101, name: "Trạm Sáng Tạo Piko", iconUrl: "piko:sparkles", ownerId: 1, createdAt: nowIso(-24000) },
    { id: 102, name: "Quán Cà Phê Code", iconUrl: "piko:latte", ownerId: 2, createdAt: nowIso(-18000) },
    { id: 103, name: "Phòng Nhạc Hoàng Hôn", iconUrl: "piko:music", ownerId: 4, createdAt: nowIso(-12000) },
  ];

  const roles: RoleResponse[] = [
    // Server 101
    { roleId: 201, serverId: 101, name: "Quản trị viên", colorHex: 0xff6b8b, permissions: ALL_PERMISSIONS, position: 3 },
    { roleId: 202, serverId: 101, name: "Điều phối", colorHex: 0x2dd4bf, permissions: DEFAULT_MEMBER_PERMISSIONS | Permissions.MANAGE_MESSAGES | Permissions.KICK_MEMBERS | Permissions.BAN_MEMBERS | Permissions.MANAGE_CHANNELS, position: 2 },
    { roleId: 203, serverId: 101, name: "Nghệ sĩ Piko", colorHex: 0xfbbf24, permissions: DEFAULT_MEMBER_PERMISSIONS, position: 1 },
    { roleId: 204, serverId: 101, name: "Thành viên", colorHex: 0xb9bcd8, permissions: DEFAULT_MEMBER_PERMISSIONS, position: 0 },
    // Server 102
    { roleId: 205, serverId: 102, name: "Maintainer", colorHex: 0x2dd4bf, permissions: ALL_PERMISSIONS, position: 2 },
    { roleId: 206, serverId: 102, name: "Contributor", colorHex: 0xfbbf24, permissions: DEFAULT_MEMBER_PERMISSIONS | Permissions.MANAGE_MESSAGES, position: 1 },
    { roleId: 207, serverId: 102, name: "Thành viên", colorHex: 0xb9bcd8, permissions: DEFAULT_MEMBER_PERMISSIONS, position: 0 },
    // Server 103
    { roleId: 208, serverId: 103, name: "DJ Host", colorHex: 0xff6b8b, permissions: ALL_PERMISSIONS, position: 1 },
    { roleId: 209, serverId: 103, name: "Thính giả", colorHex: 0xb9bcd8, permissions: DEFAULT_MEMBER_PERMISSIONS, position: 0 },
  ];

  const memberAssignments: Array<[number, number, string | null, number[]]> = [
    // Server 101 (all 12 members)
    [101, 1, "Linh · Piko Lead", [204, 201]],
    [101, 2, "Minh Backend", [204, 202]],
    [101, 3, "An UI/Bento", [204, 202]],
    [101, 4, null, [204, 203]],
    [101, 5, "Trang Matcha", [204, 203]],
    [101, 6, null, [204, 203]],
    [101, 7, "Vy Luna", [204]],
    [101, 8, null, [204]],
    [101, 9, null, [204]],
    [101, 10, null, [204]],
    [101, 11, "Hà Đào", [204]],
    [101, 12, null, [204]],
    // Server 102
    [102, 2, "Minh", [207, 205]],
    [102, 1, "Linh", [207, 206]],
    [102, 3, null, [207, 206]],
    [102, 6, null, [207]],
    [102, 8, null, [207]],
    [102, 12, null, [207]],
    // Server 103
    [103, 4, "DJ Khánh", [209, 208]],
    [103, 1, null, [209]],
    [103, 5, null, [209]],
    [103, 7, null, [209]],
    [103, 9, null, [209]],
  ];

  const members: ServerMemberResponse[] = memberAssignments.map(([serverId, userId, nickname, roleIds], i) => {
    const u = users.find((x) => x.id === userId)!;
    return {
      serverId,
      userId,
      username: u.username,
      nickname,
      displayName: nickname || u.username,
      avatarUrl: u.avatarUrl,
      avatarDecorationUrl: u.avatarDecorationUrl,
      roleIds,
      joinedAt: nowIso(-10000 + i * 300),
    };
  });

  const channels: ChannelResponse[] = [
    // Server 101
    { id: 301, serverId: 101, parentId: null, name: "Chào mừng & Tin tức", type: "CATEGORY", position: 0 },
    { id: 302, serverId: 101, parentId: 301, name: "trò-chuyện-chung", type: "TEXT", position: 0 },
    { id: 303, serverId: 101, parentId: 301, name: "khoe-avatar-piko", type: "TEXT", position: 1 },
    { id: 304, serverId: 101, parentId: 301, name: "góp-ý-sản-phẩm", type: "FORUM", position: 2 },
    { id: 305, serverId: 101, parentId: null, name: "Phòng Sóng Âm", type: "CATEGORY", position: 1 },
    { id: 306, serverId: 101, parentId: 305, name: "Trà chiều Chill", type: "VOICE", position: 0 },
    { id: 307, serverId: 101, parentId: 305, name: "Sân khấu Demo", type: "STAGE", position: 1 },
    { id: 308, serverId: 101, parentId: null, name: "Nội bộ điều phối", type: "CATEGORY", position: 2 },
    { id: 309, serverId: 101, parentId: 308, name: "họp-nhóm-đồ-án", type: "TEXT", position: 0 },
    // Server 102
    { id: 310, serverId: 102, parentId: null, name: "Kỹ thuật & Review", type: "CATEGORY", position: 0 },
    { id: 311, serverId: 102, parentId: 310, name: "spring-boot-api", type: "TEXT", position: 0 },
    { id: 312, serverId: 102, parentId: 310, name: "react-electron", type: "TEXT", position: 1 },
    { id: 313, serverId: 102, parentId: 310, name: "Pair Programming", type: "VOICE", position: 2 },
    // Server 103
    { id: 314, serverId: 103, parentId: null, name: "Sân khấu Hoàng hôn", type: "CATEGORY", position: 0 },
    { id: 315, serverId: 103, parentId: 314, name: "yêu-cầu-bài-hát", type: "TEXT", position: 0 },
    { id: 316, serverId: 103, parentId: 314, name: "Lo-fi Lounge", type: "VOICE", position: 1 },
  ];

  // Make category 308 hidden from regular members (role 204), allowed for mod (202)
  const overwrites: StoredChannelOverwrite[] = [
    { channelId: 308, roleId: 204, allow: 0, deny: Permissions.VIEW_CHANNEL },
    { channelId: 308, roleId: 202, allow: Permissions.VIEW_CHANNEL | Permissions.SEND_MESSAGES, deny: 0 },
  ];

  const msg = (
    id: number,
    channelId: number,
    authorId: number,
    content: string,
    offsetMin: number,
    attachmentUrl: string | null = null,
    edited = false
  ): MessageResponse => {
    const u = users.find((x) => x.id === authorId)!;
    return {
      id,
      channelId,
      authorId,
      username: u.username,
      avatarUrl: u.avatarUrl,
      avatarDecorationUrl: u.avatarDecorationUrl,
      content,
      attachmentUrl,
      createdAt: nowIso(offsetMin),
      editedAt: edited ? nowIso(offsetMin + 2) : null,
    };
  };

  const messages: MessageResponse[] = [
    msg(401, 302, 2, "Chào mọi người! Backend Spring Boot 4.2 + WebSocket `/ws/messages` vừa pass 21/21 test rồi nhé.", -180),
    msg(402, 302, 3, "Giao diện Twilight Glass Bento trông khác hẳn Discord, mấy hiệu ứng `fx` động nổi bật cực kỳ luôn ✨", -165),
    msg(403, 302, 5, "Ai muốn thử gọi thoại thì vào phòng **Trà chiều Chill** bên cột trái nha, có đo âm lượng mic thật luôn.", -120),
    msg(404, 302, 1, "Bấm vào avatar của mình ở góc trên phải để mở **Kho trang trí Piko 300** (100 avatar + 100 khung động 32 frame) nhé!", -90, null, true),
    msg(405, 302, 6, "Mình vừa build thử bản Electron trên Windows với Linux, mở mượt không bị trắng trang nhờ `base: './'`.", -45),
    msg(406, 302, 7, "Hôm nay nhóm review slide bảo vệ lúc 20:00 nha mọi người 🌙", -15),
    msg(407, 303, 3, "Combo `piko:dau` + khung `piko:sakura` siêu hợp luôn nè!", -110),
    msg(408, 303, 9, "Của mình là `piko:miso` + `piko:cupcake` — ai bấm vào thẻ tên mình sẽ thấy khung động 32 frame chạy.", -75),
    msg(409, 309, 1, "Kênh nội bộ điều phối: kiểm tra lại quyền `VIEW_CHANNEL` ở category xem thành viên thường có bị ẩn không.", -60),
    msg(410, 311, 2, "Nhớ cấu hình `.env` cho Cloudinary & LiveKit trước khi demo bản thật nhé!", -130),
    msg(411, 312, 3, "Custom protocol `app://piko` giúp Electron gọi CORS và WebSocket sạch hơn `file://` nhiều.", -50),
    msg(412, 315, 4, "Tối nay playlist Lo-fi Twilight mở lúc 21:00. Thả tên bài hát mọi người thích ở đây!", -30),
  ];

  return {
    nextId: 1000,
    users,
    servers,
    roles,
    members,
    bans: [
      {
        serverId: 101,
        userId: 99,
        username: "spam.bot.99",
        avatarUrl: "piko:glitch",
        avatarDecorationUrl: "piko:battery",
        bannedAt: nowIso(-5000),
      },
    ],
    invites: [
      {
        id: 501,
        serverId: 101,
        creatorId: 1,
        code: "PIKO2026WELCOME7DAYDEMO123456789",
        createdAt: nowIso(-1440),
        expiresAt: nowIso(6 * 1440),
      },
    ],
    channels,
    overwrites,
    messages,
  };
}

export class MockEngine {
  private db: MockDbState;
  private listeners = new Set<() => void>();

  constructor() {
    this.db = this.load();
  }

  private load(): MockDbState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as MockDbState;
      }
    } catch {
      // Fallback to seed
    }
    const seed = createSeedDb();
    this.save(seed);
    return seed;
  }

  private save(next: MockDbState = this.db): void {
    this.db = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors in demo mode
    }
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  resetDemoData(): void {
    this.save(createSeedDb());
  }

  private allocId(): number {
    const id = this.db.nextId++;
    return id;
  }

  private encodeToken(username: string): string {
    return `mock.${btoa(unescape(encodeURIComponent(username)))}.${Date.now()}`;
  }

  private requireUser(token: string): StoredUser {
    if (!token || !token.startsWith("mock.")) {
      // Gracefully fall back to default demo user if token missing? No — check cleanly.
      throw new ApiError(401, "Phiên đăng nhập Mock không hợp lệ");
    }
    const part = token.split(".")[1];
    let username = "";
    try {
      username = decodeURIComponent(escape(atob(part)));
    } catch {
      throw new ApiError(401, "Token không hợp lệ");
    }
    const user = this.db.users.find((u) => u.username === username);
    if (!user) throw new ApiError(401, "Không tìm thấy người dùng");
    return user;
  }

  private toPublicUser(u: StoredUser): UserResponse {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      avatarUrl: u.avatarUrl,
      avatarDecorationUrl: u.avatarDecorationUrl,
    };
  }

  private requireServer(serverId: number): ServerResponse {
    const s = this.db.servers.find((x) => x.id === serverId);
    if (!s) throw new ApiError(404, "Không tìm thấy Không gian");
    return s;
  }

  private requireMember(serverId: number, userId: number): ServerMemberResponse {
    const m = this.db.members.find((x) => x.serverId === serverId && x.userId === userId);
    if (!m) throw new ApiError(403, "Bạn không phải thành viên Không gian này");
    return m;
  }

  private getServerRoles(serverId: number): RoleResponse[] {
    return this.db.roles.filter((r) => r.serverId === serverId).sort((a, b) => b.position - a.position);
  }

  private getEffective(userId: number, channel: ChannelResponse): number {
    const server = this.requireServer(channel.serverId);
    const member = this.requireMember(channel.serverId, userId);
    const roles = this.getServerRoles(channel.serverId);
    const catOw = channel.parentId ? this.db.overwrites.filter((o) => o.channelId === channel.parentId) : [];
    const chOw = this.db.overwrites.filter((o) => o.channelId === channel.id);
    return computeEffectivePermissions(userId, server, roles, member, catOw, chOw);
  }

  // AUTH
  login(username: string, password: string): AuthResponse {
    const user = this.db.users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
    if (!user || user.password !== password) {
      throw new ApiError(401, "Sai tên đăng nhập hoặc mật khẩu (Mock: linh.piko / password123)");
    }
    return { accessToken: this.encodeToken(user.username), tokenType: "Bearer", expiresInSeconds: 30 * 86400 };
  }

  register(username: string, email: string, password: string): AuthResponse {
    const name = username.trim();
    const mail = email.trim().toLowerCase();
    if (name.length < 3 || name.length > 30) throw new ApiError(400, "Username phải từ 3–30 ký tự");
    if (password.length < 8 || password.length > 72) throw new ApiError(400, "Mật khẩu phải từ 8–72 ký tự");
    if (this.db.users.some((u) => u.username.toLowerCase() === name.toLowerCase() || u.email.toLowerCase() === mail)) {
      throw new ApiError(409, "Username hoặc email đã tồn tại");
    }
    const newUser: StoredUser = {
      id: this.allocId(),
      username: name,
      email: mail,
      password,
      role: "USER",
      avatarUrl: "piko:pip",
      avatarDecorationUrl: "piko:nova",
    };
    this.db.users.push(newUser);
    // Join welcome space so new users immediately see data
    const defaultRole = this.db.roles.find((r) => r.serverId === 101 && r.position === 0);
    if (defaultRole) {
      this.db.members.push({
        serverId: 101,
        userId: newUser.id,
        username: newUser.username,
        nickname: null,
        displayName: newUser.username,
        avatarUrl: newUser.avatarUrl,
        avatarDecorationUrl: newUser.avatarDecorationUrl,
        roleIds: [defaultRole.roleId],
        joinedAt: nowIso(),
      });
    }
    this.save();
    return { accessToken: this.encodeToken(newUser.username), tokenType: "Bearer", expiresInSeconds: 30 * 86400 };
  }

  changePassword(token: string, currentPassword: string, newPassword: string): void {
    const user = this.requireUser(token);
    if (user.password !== currentPassword) throw new ApiError(403, "Mật khẩu hiện tại không đúng");
    if (newPassword.length < 8 || newPassword.length > 72) throw new ApiError(400, "Mật khẩu mới phải từ 8–72 ký tự");
    user.password = newPassword;
    this.save();
  }

  // USER
  getMe(token: string): UserResponse {
    return this.toPublicUser(this.requireUser(token));
  }

  patchMe(token: string, payload: { avatarUrl?: string | null; avatarDecorationUrl?: string | null }): UserResponse {
    const user = this.requireUser(token);
    if ("avatarUrl" in payload) user.avatarUrl = payload.avatarUrl ?? null;
    if ("avatarDecorationUrl" in payload) user.avatarDecorationUrl = payload.avatarDecorationUrl ?? null;
    // Sync denormalized snapshots in members & messages
    for (const m of this.db.members) {
      if (m.userId === user.id) {
        m.avatarUrl = user.avatarUrl;
        m.avatarDecorationUrl = user.avatarDecorationUrl;
      }
    }
    for (const msg of this.db.messages) {
      if (msg.authorId === user.id) {
        msg.avatarUrl = user.avatarUrl;
        msg.avatarDecorationUrl = user.avatarDecorationUrl;
      }
    }
    this.save();
    return this.toPublicUser(user);
  }

  // UPLOAD
  async uploadImage(file: File): Promise<UploadResponse> {
    if (!file || file.size === 0) throw new ApiError(400, "Chưa chọn ảnh");
    if (file.size > 8 * 1024 * 1024) throw new ApiError(400, "Ảnh tối đa 8MB");
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new ApiError(400, "Không đọc được file ảnh"));
      reader.readAsDataURL(file);
    });
    return { url: dataUrl, publicId: `mock_uploads/${Date.now()}` };
  }

  // SERVERS
  getServers(token: string): ServerResponse[] {
    const user = this.requireUser(token);
    const ids = new Set(this.db.members.filter((m) => m.userId === user.id).map((m) => m.serverId));
    return this.db.servers.filter((s) => ids.has(s.id));
  }

  getServer(token: string, serverId: number): ServerResponse {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    return this.requireServer(serverId);
  }

  createServer(token: string, name: string, iconUrl: string | null): ServerResponse {
    const user = this.requireUser(token);
    const clean = name.trim();
    if (clean.length < 2) throw new ApiError(400, "Tên Không gian phải từ 2 ký tự trở lên");
    const server: ServerResponse = {
      id: this.allocId(),
      name: clean,
      iconUrl: iconUrl ?? null,
      ownerId: user.id,
      createdAt: nowIso(),
    };
    const defaultRole: RoleResponse = {
      roleId: this.allocId(),
      serverId: server.id,
      name: "Thành viên",
      colorHex: 0xb9bcd8,
      permissions: DEFAULT_MEMBER_PERMISSIONS,
      position: 0,
    };
    const cat: ChannelResponse = {
      id: this.allocId(),
      serverId: server.id,
      parentId: null,
      name: "Chung",
      type: "CATEGORY",
      position: 0,
    };
    const text: ChannelResponse = {
      id: this.allocId(),
      serverId: server.id,
      parentId: cat.id,
      name: "trò-chuyện",
      type: "TEXT",
      position: 0,
    };
    const voice: ChannelResponse = {
      id: this.allocId(),
      serverId: server.id,
      parentId: cat.id,
      name: "Phòng thoại chung",
      type: "VOICE",
      position: 1,
    };
    this.db.servers.push(server);
    this.db.roles.push(defaultRole);
    this.db.members.push({
      serverId: server.id,
      userId: user.id,
      username: user.username,
      nickname: null,
      displayName: user.username,
      avatarUrl: user.avatarUrl,
      avatarDecorationUrl: user.avatarDecorationUrl,
      roleIds: [defaultRole.roleId],
      joinedAt: nowIso(),
    });
    this.db.channels.push(cat, text, voice);
    this.db.messages.push({
      id: this.allocId(),
      channelId: text.id,
      authorId: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      avatarDecorationUrl: user.avatarDecorationUrl,
      content: `Chào mừng đến với **${clean}**! Hãy mời bạn bè cùng tham gia nhé ✨`,
      attachmentUrl: null,
      createdAt: nowIso(),
      editedAt: null,
    });
    this.save();
    return server;
  }

  updateServer(token: string, serverId: number, payload: { name?: string; iconUrl?: string | null }): ServerResponse {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    if (server.ownerId !== user.id) throw new ApiError(403, "Chỉ Chủ Không gian mới được sửa thông tin");
    if (payload.name !== undefined) {
      const clean = payload.name.trim();
      if (clean.length < 2) throw new ApiError(400, "Tên Không gian tối thiểu 2 ký tự");
      server.name = clean;
    }
    if ("iconUrl" in payload) server.iconUrl = payload.iconUrl ?? null;
    this.save();
    return server;
  }

  deleteServer(token: string, serverId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    if (server.ownerId !== user.id) throw new ApiError(403, "Chỉ Chủ Không gian mới được xóa Không gian");
    const channelIds = new Set(this.db.channels.filter((c) => c.serverId === serverId).map((c) => c.id));
    this.db.servers = this.db.servers.filter((s) => s.id !== serverId);
    this.db.roles = this.db.roles.filter((r) => r.serverId !== serverId);
    this.db.members = this.db.members.filter((m) => m.serverId !== serverId);
    this.db.bans = this.db.bans.filter((b) => b.serverId !== serverId);
    this.db.invites = this.db.invites.filter((i) => i.serverId !== serverId);
    this.db.channels = this.db.channels.filter((c) => c.serverId !== serverId);
    this.db.overwrites = this.db.overwrites.filter((o) => !channelIds.has(o.channelId));
    this.db.messages = this.db.messages.filter((m) => !channelIds.has(m.channelId));
    this.save();
  }

  // MEMBERS & BANS
  getMembers(token: string, serverId: number): ServerMemberResponse[] {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    return this.db.members.filter((m) => m.serverId === serverId).map((m) => ({ ...m, roleIds: [...m.roleIds] }));
  }

  updateMyNickname(token: string, serverId: number, nickname: string | null): ServerMemberResponse {
    const user = this.requireUser(token);
    const member = this.requireMember(serverId, user.id);
    const clean = nickname?.trim() || null;
    member.nickname = clean;
    member.displayName = clean || member.username;
    this.save();
    return { ...member };
  }

  leaveServer(token: string, serverId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    if (server.ownerId === user.id) throw new ApiError(409, "Chủ Không gian không thể rời (hãy xóa Không gian)");
    this.requireMember(serverId, user.id);
    this.db.members = this.db.members.filter((m) => !(m.serverId === serverId && m.userId === user.id));
    this.save();
  }

  kickMember(token: string, serverId: number, targetUserId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const roles = this.getServerRoles(serverId);
    const perms = computeServerPermissions(user.id, server, roles, actor);
    if (!hasPerm(perms, Permissions.KICK_MEMBERS)) throw new ApiError(403, "Bạn không có quyền KICK_MEMBERS");
    if (targetUserId === server.ownerId) throw new ApiError(403, "Không thể đuổi Chủ Không gian");
    const target = this.requireMember(serverId, targetUserId);
    if (
      user.id !== server.ownerId &&
      getHighestRolePosition(user.id, server, roles, actor) <= getHighestRolePosition(targetUserId, server, roles, target)
    ) {
      throw new ApiError(403, "Không thể đuổi thành viên có role ngang hoặc cao hơn bạn");
    }
    this.db.members = this.db.members.filter((m) => !(m.serverId === serverId && m.userId === targetUserId));
    this.save();
  }

  getBans(token: string, serverId: number): ServerBanResponse[] {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.BAN_MEMBERS)) throw new ApiError(403, "Cần quyền BAN_MEMBERS");
    return this.db.bans.filter((b) => b.serverId === serverId);
  }

  banMember(token: string, serverId: number, targetUserId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const roles = this.getServerRoles(serverId);
    const perms = computeServerPermissions(user.id, server, roles, actor);
    if (!hasPerm(perms, Permissions.BAN_MEMBERS)) throw new ApiError(403, "Cần quyền BAN_MEMBERS");
    if (targetUserId === server.ownerId) throw new ApiError(403, "Không thể chặn Chủ Không gian");
    const targetMember = this.db.members.find((m) => m.serverId === serverId && m.userId === targetUserId);
    if (
      targetMember &&
      user.id !== server.ownerId &&
      getHighestRolePosition(user.id, server, roles, actor) <= getHighestRolePosition(targetUserId, server, roles, targetMember)
    ) {
      throw new ApiError(403, "Không thể chặn thành viên có role ngang hoặc cao hơn");
    }
    const targetUser = this.db.users.find((u) => u.id === targetUserId);
    this.db.members = this.db.members.filter((m) => !(m.serverId === serverId && m.userId === targetUserId));
    if (!this.db.bans.some((b) => b.serverId === serverId && b.userId === targetUserId)) {
      this.db.bans.push({
        serverId,
        userId: targetUserId,
        username: targetUser?.username ?? targetMember?.username ?? `user-${targetUserId}`,
        avatarUrl: targetUser?.avatarUrl ?? targetMember?.avatarUrl ?? null,
        avatarDecorationUrl: targetUser?.avatarDecorationUrl ?? targetMember?.avatarDecorationUrl ?? null,
        bannedAt: nowIso(),
      });
    }
    this.save();
  }

  unbanMember(token: string, serverId: number, targetUserId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.BAN_MEMBERS)) throw new ApiError(403, "Cần quyền BAN_MEMBERS");
    this.db.bans = this.db.bans.filter((b) => !(b.serverId === serverId && b.userId === targetUserId));
    this.save();
  }

  // INVITES
  createInvite(token: string, serverId: number): CreatedInviteResponse {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.CREATE_INSTANT_INVITE)) throw new ApiError(403, "Cần quyền CREATE_INSTANT_INVITE");
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 32; i++) code += chars[Math.floor(Math.random() * chars.length)];
    const inv: StoredInvite = {
      id: this.allocId(),
      serverId,
      creatorId: user.id,
      code,
      createdAt: nowIso(),
      expiresAt: nowIso(7 * 1440),
    };
    this.db.invites.push(inv);
    this.save();
    return { id: inv.id, code: inv.code, expiresAt: inv.expiresAt };
  }

  getInvites(token: string, serverId: number): InviteResponse[] {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    return this.db.invites
      .filter((i) => i.serverId === serverId && new Date(i.expiresAt).getTime() > Date.now())
      .map(({ id, creatorId, createdAt, expiresAt }) => ({ id, creatorId, createdAt, expiresAt }));
  }

  previewInvite(code: string): InvitePreview {
    const inv = this.db.invites.find((i) => i.code === code.trim());
    if (!inv) throw new ApiError(404, "Mã mời không tồn tại");
    if (new Date(inv.expiresAt).getTime() <= Date.now()) throw new ApiError(410, "Mã mời đã hết hạn");
    const s = this.requireServer(inv.serverId);
    return { serverName: s.name, expiresAt: inv.expiresAt };
  }

  joinInvite(token: string, code: string): ServerResponse {
    const user = this.requireUser(token);
    const inv = this.db.invites.find((i) => i.code === code.trim());
    if (!inv) throw new ApiError(404, "Mã mời không tồn tại");
    if (new Date(inv.expiresAt).getTime() <= Date.now()) throw new ApiError(410, "Mã mời đã hết hạn");
    if (this.db.bans.some((b) => b.serverId === inv.serverId && b.userId === user.id)) {
      throw new ApiError(403, "Bạn đã bị chặn khỏi Không gian này");
    }
    const server = this.requireServer(inv.serverId);
    if (!this.db.members.some((m) => m.serverId === inv.serverId && m.userId === user.id)) {
      const defaultRole = this.db.roles.find((r) => r.serverId === inv.serverId && r.position === 0);
      this.db.members.push({
        serverId: inv.serverId,
        userId: user.id,
        username: user.username,
        nickname: null,
        displayName: user.username,
        avatarUrl: user.avatarUrl,
        avatarDecorationUrl: user.avatarDecorationUrl,
        roleIds: defaultRole ? [defaultRole.roleId] : [],
        joinedAt: nowIso(),
      });
      this.save();
    }
    return server;
  }

  deleteInvite(token: string, serverId: number, inviteId: number): void {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    this.db.invites = this.db.invites.filter((i) => !(i.serverId === serverId && i.id === inviteId));
    this.save();
  }

  // ROLES
  getRoles(token: string, serverId: number): RoleResponse[] {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    return this.getServerRoles(serverId);
  }

  createRole(token: string, serverId: number, req: RoleRequest): RoleResponse {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_ROLES)) throw new ApiError(403, "Cần quyền MANAGE_ROLES");
    const role: RoleResponse = {
      roleId: this.allocId(),
      serverId,
      name: req.name.trim(),
      colorHex: req.colorHex,
      permissions: req.permissions,
      position: Math.max(1, req.position),
    };
    this.db.roles.push(role);
    this.save();
    return role;
  }

  updateRole(token: string, serverId: number, roleId: number, req: RoleRequest): RoleResponse {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_ROLES)) throw new ApiError(403, "Cần quyền MANAGE_ROLES");
    const role = this.db.roles.find((r) => r.serverId === serverId && r.roleId === roleId);
    if (!role) throw new ApiError(404, "Không tìm thấy vai trò");
    role.name = req.name.trim();
    role.colorHex = req.colorHex;
    role.permissions = req.permissions;
    if (role.position !== 0) role.position = Math.max(1, req.position);
    this.save();
    return { ...role };
  }

  deleteRole(token: string, serverId: number, roleId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_ROLES)) throw new ApiError(403, "Cần quyền MANAGE_ROLES");
    const role = this.db.roles.find((r) => r.serverId === serverId && r.roleId === roleId);
    if (!role) throw new ApiError(404, "Không tìm thấy vai trò");
    if (role.position === 0) throw new ApiError(409, "Không thể xóa vai trò mặc định (position=0)");
    this.db.roles = this.db.roles.filter((r) => r.roleId !== roleId);
    this.db.overwrites = this.db.overwrites.filter((o) => o.roleId !== roleId);
    for (const m of this.db.members) {
      if (m.serverId === serverId) m.roleIds = m.roleIds.filter((id) => id !== roleId);
    }
    this.save();
  }

  assignRole(token: string, serverId: number, targetUserId: number, roleId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_ROLES)) throw new ApiError(403, "Cần quyền MANAGE_ROLES");
    const member = this.requireMember(serverId, targetUserId);
    if (!member.roleIds.includes(roleId)) member.roleIds.push(roleId);
    this.save();
  }

  removeRole(token: string, serverId: number, targetUserId: number, roleId: number): void {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_ROLES)) throw new ApiError(403, "Cần quyền MANAGE_ROLES");
    const role = this.db.roles.find((r) => r.roleId === roleId);
    if (role && role.position === 0) throw new ApiError(409, "Không thể gỡ vai trò mặc định");
    const member = this.requireMember(serverId, targetUserId);
    member.roleIds = member.roleIds.filter((id) => id !== roleId);
    this.save();
  }

  // CHANNELS & OVERWRITES
  getChannels(token: string, serverId: number): ChannelResponse[] {
    const user = this.requireUser(token);
    this.requireMember(serverId, user.id);
    return this.db.channels
      .filter((c) => c.serverId === serverId)
      .filter((c) => hasPerm(this.getEffective(user.id, c), Permissions.VIEW_CHANNEL))
      .sort((a, b) => a.position - b.position || a.id - b.id);
  }

  createChannel(
    token: string,
    serverId: number,
    payload: { name: string; type: ChannelType; parentId: number | null }
  ): ChannelResponse {
    const user = this.requireUser(token);
    const server = this.requireServer(serverId);
    const actor = this.requireMember(serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_CHANNELS)) throw new ApiError(403, "Cần quyền MANAGE_CHANNELS");
    const clean = payload.name.trim();
    if (!clean) throw new ApiError(400, "Tên kênh không được trống");
    const siblings = this.db.channels.filter((c) => c.serverId === serverId && c.parentId === payload.parentId);
    const ch: ChannelResponse = {
      id: this.allocId(),
      serverId,
      parentId: payload.type === "CATEGORY" ? null : payload.parentId,
      name: clean,
      type: payload.type,
      position: siblings.length,
    };
    this.db.channels.push(ch);
    this.save();
    return ch;
  }

  renameChannel(token: string, channelId: number, name: string): ChannelResponse {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const server = this.requireServer(ch.serverId);
    const actor = this.requireMember(ch.serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(ch.serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_CHANNELS)) throw new ApiError(403, "Cần quyền MANAGE_CHANNELS");
    ch.name = name.trim();
    this.save();
    return { ...ch };
  }

  deleteChannel(token: string, channelId: number): void {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const server = this.requireServer(ch.serverId);
    const actor = this.requireMember(ch.serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(ch.serverId), actor);
    if (!hasPerm(perms, Permissions.MANAGE_CHANNELS)) throw new ApiError(403, "Cần quyền MANAGE_CHANNELS");
    if (ch.type === "CATEGORY" && this.db.channels.some((c) => c.parentId === ch.id)) {
      throw new ApiError(409, "Hãy xóa hoặc di chuyển hết kênh con trước khi xóa danh mục");
    }
    this.db.channels = this.db.channels.filter((c) => c.id !== channelId);
    this.db.overwrites = this.db.overwrites.filter((o) => o.channelId !== channelId);
    this.db.messages = this.db.messages.filter((m) => m.channelId !== channelId);
    this.save();
  }

  getChannelPermissions(token: string, channelId: number): ChannelPermissionResponse[] {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    this.requireMember(ch.serverId, user.id);
    return this.db.overwrites
      .filter((o) => o.channelId === channelId)
      .map(({ roleId, allow, deny }) => ({ roleId, allow, deny }));
  }

  putChannelPermission(
    token: string,
    channelId: number,
    roleId: number,
    allow: number,
    deny: number
  ): ChannelPermissionResponse {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const server = this.requireServer(ch.serverId);
    const actor = this.requireMember(ch.serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(ch.serverId), actor);
    if (!hasPerm(perms, Permissions.ADMINISTRATOR)) {
      throw new ApiError(403, "Chỉ Chủ Không gian hoặc Quản trị viên được sửa phân quyền ghi đè");
    }
    if ((allow & deny) !== 0) {
      throw new ApiError(400, "Một quyền không được bật ở cả allow và deny");
    }
    this.db.overwrites = this.db.overwrites.filter((o) => !(o.channelId === channelId && o.roleId === roleId));
    this.db.overwrites.push({ channelId, roleId, allow, deny });
    this.save();
    return { roleId, allow, deny };
  }

  deleteChannelPermission(token: string, channelId: number, roleId: number): void {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const server = this.requireServer(ch.serverId);
    const actor = this.requireMember(ch.serverId, user.id);
    const perms = computeServerPermissions(user.id, server, this.getServerRoles(ch.serverId), actor);
    if (!hasPerm(perms, Permissions.ADMINISTRATOR)) {
      throw new ApiError(403, "Chỉ Chủ Không gian hoặc Quản trị viên được xóa phân quyền ghi đè");
    }
    this.db.overwrites = this.db.overwrites.filter((o) => !(o.channelId === channelId && o.roleId === roleId));
    this.save();
  }

  // VOICE TOKEN
  getVoiceToken(token: string, channelId: number): VoiceTokenResponse {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    if (ch.type !== "VOICE" && ch.type !== "STAGE") {
      throw new ApiError(400, "Chỉ kênh VOICE/STAGE mới hỗ trợ phòng thoại");
    }
    const eff = this.getEffective(user.id, ch);
    if (!hasPerm(eff, Permissions.VIEW_CHANNEL) || !hasPerm(eff, Permissions.CONNECT)) {
      throw new ApiError(403, "Bạn không có quyền kết nối phòng thoại này");
    }
    return {
      token: `mock-voice-token-${channelId}-${user.id}`,
      serverUrl: "ws://localhost:7880",
      roomName: `channel-${channelId}`,
      canSpeak: hasPerm(eff, Permissions.SPEAK),
    };
  }

  // MESSAGES (used by MockChatSocket)
  getHistory(token: string, channelId: number, before?: number, limit = 50): MessageResponse[] {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    if (!hasPerm(this.getEffective(user.id, ch), Permissions.VIEW_CHANNEL)) {
      throw new ApiError(403, "Không có quyền xem kênh này");
    }
    return this.db.messages
      .filter((m) => m.channelId === channelId && (before === undefined || m.id < before))
      .sort((a, b) => b.id - a.id)
      .slice(0, limit);
  }

  sendMessage(token: string, channelId: number, content: string, attachmentUrl: string | null): MessageResponse {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const eff = this.getEffective(user.id, ch);
    if (!hasPerm(eff, Permissions.SEND_MESSAGES)) throw new ApiError(403, "Bạn không có quyền gửi tin nhắn ở kênh này");
    if (attachmentUrl && !hasPerm(eff, Permissions.ATTACH_FILES)) throw new ApiError(403, "Bạn không có quyền đính kèm ảnh");
    if (!content.trim() && !attachmentUrl) throw new ApiError(400, "Nội dung hoặc ảnh không được rỗng");
    const msg: MessageResponse = {
      id: this.allocId(),
      channelId,
      authorId: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      avatarDecorationUrl: user.avatarDecorationUrl,
      content,
      attachmentUrl: attachmentUrl ?? null,
      createdAt: nowIso(),
      editedAt: null,
    };
    this.db.messages.push(msg);
    this.save();
    return msg;
  }

  editMessage(token: string, channelId: number, messageId: number, content: string): MessageResponse {
    const user = this.requireUser(token);
    const msg = this.db.messages.find((m) => m.channelId === channelId && m.id === messageId);
    if (!msg) throw new ApiError(404, "Không tìm thấy tin nhắn");
    if (msg.authorId !== user.id) throw new ApiError(403, "Chỉ tác giả mới được sửa tin nhắn");
    if (!content.trim()) throw new ApiError(400, "Nội dung không được rỗng");
    msg.content = content;
    msg.editedAt = nowIso();
    this.save();
    return { ...msg };
  }

  deleteMessage(token: string, channelId: number, messageId: number): void {
    const user = this.requireUser(token);
    const ch = this.db.channels.find((c) => c.id === channelId);
    if (!ch) throw new ApiError(404, "Không tìm thấy kênh");
    const msg = this.db.messages.find((m) => m.channelId === channelId && m.id === messageId);
    if (!msg) throw new ApiError(404, "Không tìm thấy tin nhắn");
    const eff = this.getEffective(user.id, ch);
    if (msg.authorId !== user.id && !hasPerm(eff, Permissions.MANAGE_MESSAGES)) {
      throw new ApiError(403, "Bạn không có quyền xóa tin nhắn này");
    }
    this.db.messages = this.db.messages.filter((m) => m.id !== messageId);
    this.save();
  }
}

export const mockEngine = new MockEngine();
