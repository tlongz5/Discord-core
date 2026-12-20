# Piko Space (Discord-core)

Ứng dụng cộng đồng & giao tiếp thời gian thực đa nền tảng (**Windows, Linux, macOS**) với giao diện **Piko Twilight Bento** và bộ tài nguyên đồ họa động **Piko 300**.

## Kiến trúc & Công nghệ

- **Backend (`/`)**: Java 17/21, Spring Boot 4.2, Spring Security OAuth2 Resource Server (JWT), Spring Data JPA (MySQL 8 `utf8mb4`), Raw WebSocket (`/ws/messages`), Cloudinary Upload API (`/api/uploads`), LiveKit WebRTC Token (`/api/channels/{id}/voice-token`).
- **Frontend & Desktop (`/frontend`)**: React 18, TypeScript, Vite, TailwindCSS, `livekit-client`, Electron + `electron-builder` (`.exe`, `.AppImage`/`.deb`, `.dmg`).
- **Tài nguyên đồ họa (`frontend/public/piko/`)**: 100 Avatar, 100 Hiệu ứng khung động WebP 32 frame, 100 Icon giao diện.
- **Đặc tả kỹ thuật chuẩn**: Xem [`docs/AI_SPEC.md`](docs/AI_SPEC.md).

## Chạy nhanh Backend

```bash
cp .env.example .env
# Điền JWT_SECRET (Base64 >= 32 bytes), DB_*, tuỳ chọn CLOUDINARY_* và LIVEKIT_*
./mvnw spring-boot:run
```

Chạy kiểm thử tự động Backend (H2 in-memory chế độ MySQL):

```bash
./mvnw test
```

## Chạy bằng Docker Compose

```bash
cp .env.example .env
docker compose up --build
# Kèm LiveKit dev server cho phòng thoại/video thật:
docker compose --profile voice up --build
```

## Chạy Frontend (Web & Electron Desktop)

```bash
cd frontend
npm install
npm run dev          # Chế độ web (mặc định hỗ trợ cả Mock Mode & Real Backend)
npm run build        # Build production (base './' tương thích Electron)
npm run electron:dev # Chạy cửa sổ Desktop Electron
npm run dist:win     # Đóng gói Windows (.exe)
npm run dist:linux   # Đóng gói Linux (.AppImage / .deb)
npm run dist:mac     # Đóng gói macOS (.dmg / .zip)
```
