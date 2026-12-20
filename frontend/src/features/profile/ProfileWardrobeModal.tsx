import React, { useEffect, useMemo, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  pikoAsset,
  PikoCatalog,
  PikoCatalogItem,
  removeVietnameseAccents,
  UserResponse,
} from "../../shared/contracts";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface ProfileWardrobeModalProps {
  open: boolean;
  onClose: () => void;
  user: UserResponse;
  token: string;
  api: PikoApiClient;
  onUserUpdated: (user: UserResponse) => void;
  onLogout: () => void;
}

export const ProfileWardrobeModal: React.FC<ProfileWardrobeModalProps> = ({
  open,
  onClose,
  user,
  token,
  api,
  onUserUpdated,
  onLogout,
}) => {
  const [tab, setTab] = useState<"avatars" | "fx" | "password">("avatars");
  const [catalog, setCatalog] = useState<PikoCatalog | null>(null);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("Tất cả");
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(user.avatarUrl);
  const [selectedFx, setSelectedFx] = useState<string | null>(user.avatarDecorationUrl);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedAvatar(user.avatarUrl);
    setSelectedFx(user.avatarDecorationUrl);
    setStatus(null);
    if (!catalog) {
      fetch(pikoAsset("catalog.json"))
        .then((r) => r.json())
        .then((data: PikoCatalog) => setCatalog(data))
        .catch(() => setStatus({ type: "err", msg: "Không tải được danh mục Piko 300" }));
    }
  }, [open, user.avatarUrl, user.avatarDecorationUrl, catalog]);

  const activeItems: PikoCatalogItem[] = useMemo(() => {
    if (!catalog) return [];
    return tab === "fx" ? catalog.fx : catalog.avatars;
  }, [catalog, tab]);

  const groups = useMemo(() => {
    const unique = Array.from(new Set(activeItems.map((i) => i.group)));
    return ["Tất cả", ...unique];
  }, [activeItems]);

  const filtered = useMemo(() => {
    const q = removeVietnameseAccents(search.trim());
    return activeItems.filter((item) => {
      if (group !== "Tất cả" && item.group !== group) return false;
      if (!q) return true;
      return (
        removeVietnameseAccents(item.name).includes(q) ||
        removeVietnameseAccents(item.id).includes(q) ||
        removeVietnameseAccents(item.group).includes(q)
      );
    });
  }, [activeItems, group, search]);

  if (!open) return null;

  const handleSaveProfile = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const updated = await api.patchMe(token, {
        avatarUrl: selectedAvatar,
        avatarDecorationUrl: selectedFx,
      });
      onUserUpdated(updated);
      setStatus({ type: "ok", msg: "Đã lưu hồ sơ & hiệu ứng Piko!" });
    } catch (err) {
      setStatus({ type: "err", msg: err instanceof Error ? err.message : "Lỗi lưu hồ sơ" });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadCustomAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus(null);
    try {
      const res = await api.uploadImage(token, file);
      setSelectedAvatar(res.url);
      setStatus({ type: "ok", msg: "Đã tải ảnh lên! Nhấn 'Lưu hồ sơ' để áp dụng." });
    } catch (err) {
      setStatus({ type: "err", msg: err instanceof Error ? err.message : "Lỗi tải ảnh" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDownloadComposite = async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 800;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      if (selectedAvatar) {
        const avSrc = selectedAvatar.startsWith("piko:")
          ? pikoAsset(`avatars/${selectedAvatar.slice(5)}.png`)
          : selectedAvatar;
        const img = await loadImg(avSrc);
        const size = 560;
        const offset = (800 - size) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(400, 400, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, offset, offset, size, size);
        ctx.restore();
      }

      if (selectedFx && selectedFx.startsWith("piko:")) {
        const fxImg = await loadImg(pikoAsset(`fx/${selectedFx.slice(5)}.png`));
        ctx.drawImage(fxImg, 0, 0, 800, 800);
      }

      const link = document.createElement("a");
      link.download = `piko-${user.username}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      setStatus({ type: "ok", msg: "Đã xuất ảnh PNG 800×800 nền trong suốt!" });
    } catch {
      setStatus({ type: "err", msg: "Không ghép được ảnh (CORS trên URL ngoài hoặc thiếu ảnh)." });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await api.changePassword(token, currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setStatus({ type: "ok", msg: "Đổi mật khẩu thành công!" });
    } catch (err) {
      setStatus({ type: "err", msg: err instanceof Error ? err.message : "Đổi mật khẩu thất bại" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <PikoIcon name="palette" size={22} />
            <div>
              <h2 className="text-base font-bold text-ink">Hồ sơ & Kho Trang Trí Piko 300</h2>
              <p className="text-xs text-ink-muted">100 Avatar • 100 Hiệu ứng động 32 khung hình</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="piko-pill rounded-xl p-2 text-ink-soft hover:text-ink"
          >
            <PikoIcon name="close" size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Live Preview column */}
          <div className="flex flex-col items-center justify-between border-b border-white/10 bg-gradient-to-b from-coral-500/10 to-mint-400/10 p-6 md:col-span-4 md:border-b-0 md:border-r">
            <div className="flex flex-col items-center text-center">
              <div className="relative rounded-3xl bg-twilight-900/50 p-4 ring-1 ring-white/10">
                <PikoAvatar
                  avatarUrl={selectedAvatar}
                  decorationUrl={selectedFx}
                  name={user.username}
                  size={140}
                  animated={true}
                />
              </div>
              <h3 className="mt-4 text-lg font-bold text-ink">{user.username}</h3>
              <p className="text-xs text-ink-muted">{user.email}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px]">
                <span className="rounded-lg bg-coral-500/15 px-2 py-0.5 font-mono text-coral-400">
                  {selectedAvatar || "không có avatar"}
                </span>
                <span className="rounded-lg bg-mint-400/15 px-2 py-0.5 font-mono text-mint-400">
                  {selectedFx || "không có khung"}
                </span>
              </div>
            </div>

            <div className="mt-6 w-full space-y-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleUploadCustomAvatar}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="piko-pill flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold text-ink transition hover:border-mint-400/50"
              >
                <PikoIcon name="upload" size={14} />
                {uploading ? "Đang tải..." : "Tải ảnh riêng (Cloudinary)"}
              </button>
              <button
                type="button"
                onClick={handleDownloadComposite}
                className="piko-pill flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold text-ink-soft transition hover:text-ink"
              >
                <PikoIcon name="download" size={14} />
                Tải ảnh ghép PNG 800×800
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFx(null)}
                  className="piko-pill flex-1 rounded-xl py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  Tháo khung
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAvatar(null)}
                  className="piko-pill flex-1 rounded-xl py-1.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  Gỡ avatar
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={saving}
                className="w-full rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 py-2.5 text-sm font-bold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-60"
              >
                {saving ? "Đang lưu..." : "Lưu hồ sơ"}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold text-coral-400/90 transition hover:bg-coral-500/15"
              >
                <PikoIcon name="logout" size={14} />
                Đăng xuất
              </button>
            </div>
          </div>

          {/* Catalog & Password column */}
          <div className="flex min-h-0 flex-col md:col-span-8">
            <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3">
              {(
                [
                  ["avatars", "100 Avatar"],
                  ["fx", "100 Hiệu ứng FX"],
                  ["password", "Đổi mật khẩu"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setGroup("Tất cả");
                    setStatus(null);
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    tab === id
                      ? "bg-coral-500 text-white shadow-glow-coral"
                      : "piko-pill text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {status && (
              <div
                className={`mx-5 mt-3 rounded-xl px-3.5 py-2 text-xs font-medium ${
                  status.type === "ok"
                    ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                    : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
                }`}
              >
                {status.msg}
              </div>
            )}

            {tab === "password" ? (
              <form onSubmit={handleChangePassword} className="space-y-4 p-6">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-soft">
                    Mật khẩu hiện tại
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-soft">
                    Mật khẩu mới (8–72 ký tự)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-mint-400 px-5 py-2.5 text-sm font-bold text-twilight-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  Cập nhật mật khẩu
                </button>
              </form>
            ) : (
              <>
                <div className="space-y-2.5 px-5 pt-3">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm tiếng Việt có dấu/không dấu, mã hoặc chủ đề..."
                    className="piko-pill w-full rounded-xl px-3.5 py-2 text-xs text-ink outline-none focus:border-mint-400"
                  />
                  <div className="piko-scroll flex gap-1.5 overflow-x-auto pb-1">
                    {groups.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGroup(g)}
                        className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          group === g
                            ? "bg-mint-400/20 text-mint-400 ring-1 ring-mint-400/50"
                            : "piko-pill text-ink-muted hover:text-ink"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="piko-scroll grid flex-1 grid-cols-3 gap-2.5 overflow-y-auto p-5 sm:grid-cols-4 lg:grid-cols-5">
                  {filtered.map((item) => {
                    const code = `piko:${item.id}`;
                    const active = tab === "avatars" ? selectedAvatar === code : selectedFx === code;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          tab === "avatars" ? setSelectedAvatar(code) : setSelectedFx(code)
                        }
                        className={`group flex flex-col items-center rounded-2xl border p-2.5 text-center transition ${
                          active
                            ? "border-coral-400 bg-coral-500/20 shadow-glow-coral"
                            : "border-white/10 bg-white/5 hover:border-mint-400/50 hover:bg-white/10"
                        }`}
                      >
                        {tab === "avatars" ? (
                          <img
                            src={pikoAsset(`avatars/${item.id}.svg`)}
                            alt={item.name}
                            className="h-14 w-14 rounded-full transition group-hover:scale-105"
                          />
                        ) : (
                          <img
                            src={pikoAsset(`fx/${item.id}.png`)}
                            alt={item.name}
                            className="h-14 w-14 transition group-hover:scale-105"
                          />
                        )}
                        <span className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-ink">
                          {item.name}
                        </span>
                        <span className="font-mono text-[9px] text-ink-muted">{item.id}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
