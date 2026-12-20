# ĐẶC TẢ CHUẨN ĐỒNG BỘ CHO AI (SINGLE SOURCE OF TRUTH)

Tài liệu này là **Hợp đồng kỹ thuật & Thiết kế giao diện bắt buộc** dùng chung cho cả 4 thành viên (và 4 AI độc lập) của dự án **Piko — Ứng Dụng Cộng Đồng Thời Gian Thực Đa Nền Tảng (Windows, Linux, macOS)** tại repo `https://github.com/tlongz5/Discord-core`.
Mọi AI khi sinh code Backend, sinh code Frontend (Mock & Real), đóng gói Desktop hoặc viết Báo cáo Đồ án `.docx` **BẮT BUỘC** tuân thủ 100% tên bảng, tên trường JSON, URL endpoint, bitmask, hệ thống giao diện riêng (khác biệt hoàn toàn với Discord) và ranh giới thư mục dưới đây.

---

## 1. Kiến Trúc Tổng Thể & Công Nghệ Cố Định

- **Backend (Thư mục gốc `/`)**: Java 17/21, Spring Boot 4.2, Spring Security OAuth2 Resource Server (JWT), Spring Data JPA (MySQL 8), Raw WebSocket (`/ws/messages`), Cloudinary (upload ảnh), LiveKit (cấp token gọi thoại/video WebRTC), Docker Compose.
- **Frontend & Đa nền tảng (Thư mục `/frontend`)**:
  - **React 18 + TypeScript + Vite + TailwindCSS** đóng gói Desktop bằng **Electron + `electron-builder`**.
  - Chạy và xuất bộ cài cho cả **3 hệ điều hành**:
    - **Windows**: `.exe` (NSIS) / `.msi`
    - **Linux**: `.AppImage` / `.deb`
    - **macOS**: `.dmg` / `.zip`
- **Tài nguyên đồ họa tích hợp sẵn (`Piko-300.zip` -> giải nén vào `frontend/public/piko/`)**:
  - `avatars/`: 100 mẫu avatar (`.svg` và `.png` 480×480).
  - `fx/`: 100 mẫu hiệu ứng khung trang trí avatar (`.webp` động 32 frame lặp liên tục 400×400 và `.png` tĩnh 400×400).
  - `icons/`: 100 mẫu icon giao diện (`.svg` và `.png` 120×120).
  - `piko.css`, `catalog.json` (tên tiếng Việt + chủ đề), `manifest.json` (danh sách ID hợp lệ dùng để validate ở cả BE & FE).
- **Quy ước lưu Avatar & Hiệu ứng khung (`Piko` vs `Cloudinary`)**:
  - Không đổi schema bảng `users` (vẫn giữ 2 cột `avatar_url` và `avatar_decoration_url` kiểu `varchar(2048)`).
  - Nếu chọn từ kho `Piko 300`: lưu chuỗi có tiền tố `"piko:<id>"`, ví dụ: `avatarUrl = "piko:mun"`, `avatarDecorationUrl = "piko:reef"`.
  - Nếu tự tải ảnh lên Cloudinary: lưu URL đầy đủ `"https://res.cloudinary.com/dyyhmesfp/..."`.
  - Nếu gỡ bỏ: lưu `null`.

---

## 1.5. Quy Chuẩn Giao Diện Riêng "Piko Twilight Bento" (BẮT BUỘC KHÁC BIỆT VỚI DISCORD)

**TUYỆT ĐỐI KHÔNG** sao chép giao diện của Discord:
- **CẤM** làm cột dọc chứa các chấm tròn Server sát mép trái kiểu Discord.
- **CẤM** dùng tông xám đặc trưng của Discord (`#313338`, `#2B2D31`, `#1E1F22`) hay màu xanh tím Blurple (`#5865F2`).
- **CẤM** dùng chữ "Discord" trên giao diện người dùng (dùng tên ứng dụng **Piko** / **Piko Space** cùng logo `Piko.png` và ảnh nền `twilight.png` có sẵn trong gói `Piko-300.zip`, trong giao diện gọi `Server` là **Không gian / Cộng đồng (Space)**).

**Ngôn ngữ thiết kế thống nhất cho cả Người 2, Người 3 và Báo cáo `.docx` của Người 4:**
1. **Phong cách "Twilight Glass Bento"**:
   - Nền tổng thể sử dụng phông `twilight.png` phủ lớp tối sâu (`#0F1021` / `rgba(15, 16, 33, 0.82)`) hoặc chế độ sáng ấm (`#FFF9F5`), các khu vực chức năng là những **thẻ nổi bo góc lớn (`rounded-2xl`, `backdrop-blur-xl`, viền mảnh `border-white/10`) tách rời nhau một khoảng `gap-3` (`12px`)** trên khung cửa sổ.
   - Màu nhấn thương hiệu (Accent Palette): **Coral Rose (`#FF6B8B`)** kết hợp **Mint Cyan (`#2DD4BF`)** và **Warm Amber (`#FBBF24`)** — tôn nổi bật bộ 100 Avatar & 100 Hiệu ứng `fx` của Piko.
2. **Bố cục đặc trưng của Piko (Top Dock + Floating Bento Panels)**:
   - **Thanh Đỉnh Ngang (Top Floating Dock — do Người 2 phụ trách)**:
     - Bên trái: Logo `Piko.png` + Bộ chuyển Không gian cộng đồng dạng **Thanh Pill ngang cuộn mượt (Horizontal Space Switcher)** + Nút `+ Tạo / Tham gia Không gian`.
     - Bên phải: Nút chuyển giao diện Sáng/Tối, nút Cài đặt Không gian hiện tại, và Thẻ Hồ sơ cá nhân (`<PikoAvatar />` kèm hiệu ứng `fx` động) mở Kho trang trí Piko.
   - **Không gian Bento bên dưới (do Người 3 phụ trách qua `<ServerWorkspace />`)** gồm các thẻ nổi:
     - **Thẻ Trái (Channel & Lounge Navigator — rộng ~260px, bo góc nổi)**: Header bìa của Không gian + Nút mời bạn bè + Danh sách Nhóm kênh & Kênh dạng thẻ pill mềm + Mini-card trạng thái Phòng Thoại nếu đang kết nối.
     - **Thẻ Trung Tâm (Conversation / Voice Lounge Stage — co giãn `flex-1`, bo góc nổi)**:
       - Với kênh `TEXT`: Tin nhắn hiển thị dạng **Thẻ hội thoại hiện đại (Modern Chat Bubbles / Soft Cards)** — tin nhắn của chính mình căn phải hoặc nổi bật tông Coral/Mint nhẹ, tin nhắn người khác dạng thẻ kính bo mềm kèm `<PikoAvatar />` + khung hiệu ứng `fx`, thanh công cụ nổi khi rê chuột.
       - Với kênh `VOICE` / `STAGE`: Giao diện **Phòng Sóng Âm (Audio/Video Bento Grid)** với các ô thẻ người tham gia phát sáng hào quang Mint Cyan khi đang nói và thanh điều khiển nổi dạng capsule ở đáy.
     - **Thẻ Phải Có Thể Đóng/Mở (Community Members Drawer — rộng ~250px, bo góc nổi)**: Danh sách thành viên chia theo huy hiệu Role màu `colorHex`, bấm vào mở thẻ Hồ sơ nổi (Profile Card) phát hiệu ứng động 32 khung hình của Piko.

---

## 2. Sơ Đồ 8 Bảng Cơ Sở Dữ Liệu MySQL (Khớp 100% `docs/database.svg` + `server_bans`)

*(Lưu ý: Hệ thống gồm 8 bảng cốt lõi trong `docs/database.svg` cộng với bảng `server_bans` và `server_invites` trong code JPA)*:
1. `users`: `id` (PK, bigint), `username` (UQ), `email` (UQ), `password`, `role` (`USER`|`ADMIN`), `avatar_url` (NULL, varchar 2048), `avatar_decoration_url` (NULL, varchar 2048).
2. `servers`: `id` (PK), `owner_id` (bigint), `name` (varchar 255), `icon_url` (NULL, varchar 2048), `created_at` (datetime).
3. `server_members`: `(server_id, user_id)` (PK ghép), `nickname` (NULL, varchar 255), `joined_at` (datetime).
4. `server_roles`: `role_id` (PK), `server_id`, `name`, `permissions` (bigint bitmask), `position` (int, `0` là role mặc định Member), `color_hex` (NULL, int 0..16777215).
5. `server_member_roles`: `(server_id, user_id, role_id)` (PK ghép, FK ghép tới `server_members`).
6. `server_invites`: `id` (PK), `server_id`, `creator_id`, `code_hash` (UQ, SHA-256 64 ký tự hex), `created_at`, `expires_at` (hiệu lực 7 ngày).
7. `server_bans`: `(server_id, user_id)` (PK ghép), `banned_at` (datetime).
8. `channels`: `id` (PK), `server_id`, `parent_id` (NULL với `CATEGORY`, trỏ tới `channels.id` của category cùng server với kênh con), `name`, `type` (`CATEGORY`|`TEXT`|`VOICE`|`STAGE`|`FORUM`), `position` (int).
9. `channel_permission_overwrites`: `id` (PK), `channel_id` (FK ON DELETE CASCADE), `role_id` (FK ON DELETE CASCADE), `allow_mask` (bigint), `deny_mask` (bigint), `UNIQUE(channel_id, role_id)`.
10. `messages`: `id` (PK), `channel_id` (FK ON DELETE CASCADE), `author_id` (FK tới `users`), `content` (varchar 2000), `attachment_url` (NULL, varchar 2048), `created_at` (datetime), `edited_at` (NULL, datetime), `INDEX(channel_id, id)`.

---

## 3. Hằng Số Quyền Bitmask (`Permissions`)

```ts
export const Permissions = {
  VIEW_CHANNEL:          1 << 0,  // 1
  SEND_MESSAGES:         1 << 1,  // 2
  ATTACH_FILES:          1 << 2,  // 4
  MANAGE_MESSAGES:       1 << 3,  // 8
  CREATE_INSTANT_INVITE: 1 << 4,  // 16
  KICK_MEMBERS:          1 << 5,  // 32
  BAN_MEMBERS:           1 << 6,  // 64
  MANAGE_CHANNELS:       1 << 7,  // 128
  MANAGE_ROLES:          1 << 8,  // 256
  CONNECT:               1 << 9,  // 512
  SPEAK:                 1 << 10, // 1024
  ADMINISTRATOR:         1 << 11, // 2048
} as const;
```
- Role mặc định (`position = 0`): `VIEW_CHANNEL | SEND_MESSAGES | ATTACH_FILES | CREATE_INSTANT_INVITE | CONNECT | SPEAK` = `1559`.
- Quy tắc tính quyền hiệu lực trên kênh: Chủ server (`ownerId === userId`) hoặc người có bit `ADMINISTRATOR` có toàn quyền. Với thành viên khác: gộp `OR` các `permissions` của mọi role thành viên đang giữ -> áp dụng ghi đè ở `CATEGORY` (`(perms & ~catDeny) | catAllow`, trong đó nếu nhiều role cùng ghi đè thì `allow` thắng `deny`) -> nếu còn `VIEW_CHANNEL` thì áp dụng tiếp ghi đè ở kênh con `CHANNEL`. Nếu mất `VIEW_CHANNEL` ở Category thì toàn bộ kênh con bên trong cũng bị ẩn.

---

## 4. Hợp Đồng Đầy Đủ Các REST API (`/api`) & WebSocket (`/ws/messages`)

Mặc định local: REST = `http://localhost:8080/api`, WebSocket = `ws://localhost:8080/ws/messages`.
Header xác thực REST: `Authorization: Bearer <accessToken>`.

### 4.1. Auth & User
| Method | Path | Request Body | Response Body | Ghi chú |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | `{"username":"...", "email":"...", "password":"..."}` | `201`: `AuthResponse` | `username` 3-30, `password` 8-72 |
| `POST` | `/api/auth/login` | `{"username":"...", "password":"..."}` | `200`: `AuthResponse` | Không cần JWT |
| `POST` | `/api/me/password` | `{"currentPassword":"...", "newPassword":"..."}` | `200` (trống) | Đổi mật khẩu |
| `GET` | `/api/me` | — | `200`: `UserResponse` | Hồ sơ của tôi |
| `PATCH` | `/api/me` | `{"avatarUrl":"piko:mun", "avatarDecorationUrl":"piko:reef"}` | `200`: `UserResponse` | Nhận `"piko:<id>"`, URL `https://...`, hoặc `null` |

### 4.2. Upload Ảnh (Cloudinary) & Voice Token (LiveKit)
| Method | Path | Request | Response Body | Ghi chú |
|---|---|---|---|---|
| `POST` | `/api/uploads` | `multipart/form-data` trường `file` (ảnh png/jpg/webp/gif <= 8MB) | `201`: `{"url":"https://res.cloudinary.com/...", "publicId":"..."}` | Đẩy lên Cloudinary |
| `POST` | `/api/channels/{id}/voice-token` | — | `200`: `{"token":"...", "serverUrl":"wss://...", "roomName":"channel-15", "canSpeak":true}` | Chỉ cho kênh `VOICE`/`STAGE`, cần `VIEW_CHANNEL` + `CONNECT` |

### 4.3. Server, Invite, Thành Viên & Ban
| Method | Path | Request Body | Response Body | Ghi chú |
|---|---|---|---|---|
| `POST` | `/api/server/create` | `{"name":"Gaming", "iconUrl":null}` | `201`: `ServerResponse` | Tự tạo role Member + Category/Channel General |
| `GET` | `/api/servers` | — | `200`: `ServerResponse[]` | Server đã tham gia |
| `GET` | `/api/servers/{serverId}` | — | `200`: `ServerResponse` | Chi tiết server |
| `PATCH` | `/api/servers/{serverId}` | `{"name":"...", "iconUrl":"..."}` | `200`: `ServerResponse` | Chỉ Owner |
| `DELETE` | `/api/servers/{serverId}` | — | `204` | Chỉ Owner |
| `GET` | `/api/servers/{serverId}/members` | — | `200`: `ServerMemberResponse[]` | Danh sách thành viên |
| `PATCH` | `/api/servers/{serverId}/members/me` | `{"nickname":"Biệt danh"}` hoặc `{"nickname":null}` | `200`: `ServerMemberResponse` | Đổi/xóa nickname của mình |
| `DELETE` | `/api/servers/{serverId}/members/me` | — | `204` | Rời server (Owner gọi trả `409`) |
| `DELETE` | `/api/servers/{serverId}/members/{userId}` | — | `204` | Kick thành viên (cần `KICK_MEMBERS` + role cao hơn) |
| `GET` | `/api/servers/{serverId}/bans` | — | `200`: `ServerBanResponse[]` | Cần `BAN_MEMBERS` |
| `PUT` | `/api/servers/{serverId}/bans/{userId}` | — | `204` | Ban thành viên (cần `BAN_MEMBERS` + role cao hơn) |
| `DELETE` | `/api/servers/{serverId}/bans/{userId}` | — | `204` | Gỡ ban (cần `BAN_MEMBERS`) |
| `POST` | `/api/servers/{serverId}/invites` | — | `201`: `CreatedInviteResponse` | Cần `CREATE_INSTANT_INVITE`, trả `code` 32 ký tự |
| `GET` | `/api/servers/{serverId}/invites` | — | `200`: `InviteResponse[]` | Lời mời còn hạn (không trả lại `code`) |
| `GET` | `/api/invites/{code}` | — | `200`: `InvitePreview` | Không cần JWT; hết hạn trả `410`, sai trả `404` |
| `POST` | `/api/invites/{code}/join` | — | `200`: `ServerResponse` | Tham gia server; bị ban trả `403` |
| `DELETE` | `/api/servers/{serverId}/invites/{inviteId}` | — | `204` | Thu hồi lời mời |

### 4.4. Role & Channel
| Method | Path | Request Body | Response Body | Ghi chú |
|---|---|---|---|---|
| `GET` | `/api/servers/{serverId}/roles` | — | `200`: `RoleResponse[]` | Xếp theo `position` giảm dần |
| `POST` | `/api/servers/{serverId}/roles` | `{"name":"Mod","colorHex":3066993,"permissions":128,"position":2}` | `201`: `RoleResponse` | Cần `MANAGE_ROLES` |
| `PUT` | `/api/servers/{serverId}/roles/{roleId}` | `RoleRequest` | `200`: `RoleResponse` | Cập nhật toàn bộ role |
| `DELETE` | `/api/servers/{serverId}/roles/{roleId}` | — | `204` | Không thể xóa role `position=0` (`409`) |
| `PUT` | `/api/servers/{serverId}/members/{userId}/roles/{roleId}` | — | `204` | Gán role |
| `DELETE` | `/api/servers/{serverId}/members/{userId}/roles/{roleId}` | — | `204` | Thu hồi role |
| `GET` | `/api/servers/{serverId}/channels` | — | `200`: `ChannelResponse[]` | Chỉ trả các kênh user có quyền `VIEW_CHANNEL` |
| `POST` | `/api/servers/{serverId}/channels` | `{"name":"chat","type":"TEXT","parentId":1}` | `201`: `ChannelResponse` | `CATEGORY` có `parentId: null` |
| `GET` | `/api/channels/{id}` | — | `200`: `ChannelResponse` | Chi tiết kênh |
| `PATCH` | `/api/channels/{id}` | `{"name":"new-name"}` | `200`: `ChannelResponse` | Đổi tên kênh |
| `DELETE` | `/api/channels/{id}` | — | `204` | Xóa category còn kênh con trả `409` |
| `GET` | `/api/channels/{id}/permissions` | — | `200`: `ChannelPermissionResponse[]` | Chỉ Owner/Admin |
| `PUT` | `/api/channels/{id}/permissions/{roleId}` | `{"allow":1,"deny":0}` | `200`: `ChannelPermissionResponse` | 1 bit không được bật ở cả `allow` và `deny` |
| `DELETE` | `/api/channels/{id}/permissions/{roleId}` | — | `204` | Xóa ghi đè của role |

### 4.5. Giao Thức WebSocket Chat (`/ws/messages`)
- Mỗi socket gắn với **1 kênh `TEXT`**. Trong 10 giây đầu sau `onopen`, bắt buộc gửi:
  `{"type":"CONNECT", "channelId": 15, "token": "<JWT_KHÔNG_CÓ_BEARER>"}`
- Đợi nhận `{"type":"CONNECTED", "data":{"channelId":15}}` rồi mới gửi lệnh khác:
  - Tải lịch sử: `{"type":"HISTORY", "limit":50, "before":123}` (`before` bỏ trống ở trang đầu; mảng trả về xếp từ **mới -> cũ**) -> nhận `{"type":"HISTORY", "data": MessageResponse[]}`.
  - Gửi tin: `{"type":"SEND", "content":"Xin chào", "attachmentUrl": null}` (có ít nhất `content` không rỗng hoặc `attachmentUrl`) -> cả kênh nhận `{"type":"MESSAGE_CREATED", "data": MessageResponse}`.
  - Sửa tin: `{"type":"EDIT", "messageId":123, "content":"Đã sửa"}` -> cả kênh nhận `{"type":"MESSAGE_UPDATED", "data": MessageResponse}`.
  - Xóa tin: `{"type":"DELETE", "messageId":123}` -> cả kênh nhận `{"type":"MESSAGE_DELETED", "data":{"channelId":15, "messageId":123}}`.
  - Lỗi: `{"type":"ERROR", "data":{"code":403, "message":"Access denied"}}`. Mã đóng `1008` khi mất quyền xem hoặc hết hạn JWT.

---

## 5. TypeScript Interfaces & Điểm Ghép Code Giữa Người 2 và Người 3 (`frontend/src/shared/contracts.ts`)

```ts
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

// Props của Component cầu nối duy nhất giữa Người 2 (App Shell) và Người 3 (Workspace 3 cột phải)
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
```

---

## 6. Ranh Giới Sở Hữu File Tuyệt Đối (Chống Xung Đột Git)

- **Người 1 (Backend)**: Chỉ sửa trong `src/`, `pom.xml`, `.env.example`, `Dockerfile`, `docker-compose.yml`, `README.md`. Không đụng vào `frontend/`.
- **Người 2 (FE Shell, Electron 3 HĐH, Mock Engine, Piko 300, Auth, Server/Invite, Server Settings Roles & Bans)**:
  - Sở hữu: `frontend/package.json`, `frontend/electron/`, `.github/workflows/`, `frontend/public/piko/`, `frontend/src/shared/`, `frontend/src/core/`, `frontend/src/components/piko/`, `frontend/src/features/auth/`, `frontend/src/features/profile/`, `frontend/src/features/servers/`, `frontend/src/features/roles/`, `frontend/src/App.tsx`.
  - Trong `App.tsx`, phần bên dưới Thanh Đỉnh Ngang (Top Floating Dock) gọi `<ServerWorkspace {...workspaceProps} />` import từ `src/features/workspace/ServerWorkspace`.
- **Người 3 (FE Thẻ Trái Channel & Channel Overwrites, Thẻ Trung Tâm WebSocket Chat & Phòng Voice/Video, Thẻ Phải Member Drawer & Kick/Ban)**:
  - Sở hữu: `frontend/src/features/workspace/ServerWorkspace.tsx`, `frontend/src/features/channels/`, `frontend/src/features/chat/`, `frontend/src/features/voice/`, `frontend/src/features/members/`.
  - Chỉ import types, `apiClient`, `<PikoAvatar />`, `<PikoIcon />` từ `src/shared/` và `src/components/piko/`. Không sửa file của Người 2.
- **Người 4 (Báo cáo Đồ án `.docx`, Sơ đồ UML/ERD, Kịch bản Kiểm thử 3 HĐH & Slide)**:
  - Sở hữu: `docs/report/` (hoặc file `.docx`, `.drawio`, bảng Test Case, Slide thuyết trình).
