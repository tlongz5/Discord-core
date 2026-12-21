import React, { useEffect, useMemo, useRef, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import {
  pikoAsset,
  PikoCatalog,
  PikoCatalogItem,
  removeVietnameseAccents,
  UserResponse,
} from "../../shared/contracts";
import { formatCatalogItemName, translateCatalogGroup, useI18n } from "../../shared/i18n";
import { PikoAvatar } from "../../components/piko/PikoAvatar";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";

interface ProfileWardrobeModalProps {
  open: boolean;
  onClose: () => void;
  user: UserResponse;
  token: string;
  api: PikoApiClient;
  onUserUpdated: (user: UserResponse) => void;
  onLogout: () => void;
}

type WardrobeTab = "avatars" | "fx" | "icons" | "password";

export const ProfileWardrobeModal: React.FC<ProfileWardrobeModalProps> = ({
  open,
  onClose,
  user,
  token,
  api,
  onUserUpdated,
  onLogout,
}) => {
  const { lang, tx } = useI18n();
  const [tab, setTab] = useState<WardrobeTab>("avatars");
  const [catalog, setCatalog] = useState<PikoCatalog | null>(null);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("Tất cả");
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(user.avatarUrl);
  const [selectedFx, setSelectedFx] = useState<string | null>(user.avatarDecorationUrl);
  const [hoveredFxId, setHoveredFxId] = useState<string | null>(null);
  const [copiedIconId, setCopiedIconId] = useState<string | null>(null);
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
        .catch(() =>
          setStatus({
            type: "err",
            msg: tx("Failed to load Piko 300 catalog", "Không tải được danh mục Piko 300"),
          })
        );
    }
  }, [open, user.avatarUrl, user.avatarDecorationUrl, catalog, tx]);

  const activeItems: PikoCatalogItem[] = useMemo(() => {
    if (!catalog) return [];
    if (tab === "fx") return catalog.fx;
    if (tab === "icons") return catalog.icons;
    return catalog.avatars;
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
      const enGroup = translateCatalogGroup(item.group, "en").toLowerCase();
      return (
        removeVietnameseAccents(item.name).includes(q) ||
        removeVietnameseAccents(item.id).includes(q) ||
        removeVietnameseAccents(item.group).includes(q) ||
        enGroup.includes(q)
      );
    });
  }, [activeItems, group, search]);

  const selectedAvatarMeta = useMemo(() => {
    if (!catalog || !selectedAvatar?.startsWith("piko:")) return null;
    const id = selectedAvatar.slice(5);
    return catalog.avatars.find((a) => a.id === id) || null;
  }, [catalog, selectedAvatar]);

  const selectedFxMeta = useMemo(() => {
    if (!catalog || !selectedFx?.startsWith("piko:")) return null;
    const id = selectedFx.slice(5);
    return catalog.fx.find((f) => f.id === id) || null;
  }, [catalog, selectedFx]);

  const isDirty = selectedAvatar !== user.avatarUrl || selectedFx !== user.avatarDecorationUrl;

  const handleRandomCombo = () => {
    if (!catalog || catalog.avatars.length === 0 || catalog.fx.length === 0) return;
    const randAv = catalog.avatars[Math.floor(Math.random() * catalog.avatars.length)];
    const randFx = catalog.fx[Math.floor(Math.random() * catalog.fx.length)];
    setSelectedAvatar(`piko:${randAv.id}`);
    setSelectedFx(`piko:${randFx.id}`);
    const avLabel = formatCatalogItemName(randAv.id, randAv.name, lang);
    const fxLabel = formatCatalogItemName(randFx.id, randFx.name, lang);
    setStatus({
      type: "ok",
      msg: tx(
        `Shuffled combo: ${avLabel} + ${fxLabel} frame! Click "Save Outfit" to apply.`,
        `Phối ngẫu nhiên: ${avLabel} + Khung ${fxLabel}! Nhấn "Lưu trang phục" để áp dụng.`
      ),
    });
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const updated = await api.patchMe(token, {
        avatarUrl: selectedAvatar,
        avatarDecorationUrl: selectedFx,
      });
      onUserUpdated(updated);
      setStatus({
        type: "ok",
        msg: tx("Saved Piko outfit & decoration!", "Đã lưu trang phục & hiệu ứng Piko lên hồ sơ!"),
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : tx("Failed to save profile", "Lỗi lưu hồ sơ"),
      });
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
      setStatus({
        type: "ok",
        msg: tx("Image uploaded! Click 'Save Outfit' to apply.", "Đã tải ảnh riêng lên! Nhấn 'Lưu trang phục' để áp dụng."),
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : tx("Image upload failed", "Lỗi tải ảnh"),
      });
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
      ctx.imageSmoothingEnabled = false;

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
      setStatus({
        type: "ok",
        msg: tx("Exported transparent 800×800 PNG!", "Đã xuất ảnh ghép PNG 800×800 nền trong suốt!"),
      });
    } catch {
      setStatus({
        type: "err",
        msg: tx("Could not composite image (external CORS or missing asset).", "Không ghép được ảnh (CORS trên URL ngoài hoặc thiếu ảnh)."),
      });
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
      setStatus({
        type: "ok",
        msg: tx("Password updated successfully!", "Đổi mật khẩu thành công!"),
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : tx("Failed to update password", "Đổi mật khẩu thất bại"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyIconCode = async (id: string) => {
    const code = `:${id}:`;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore
    }
    setCopiedIconId(id);
    setTimeout(() => setCopiedIconId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <PikoModal
      open={open}
      onClose={onClose}
      title={tx("Profile & Wardrobe", "Hồ sơ & Tủ đồ")}
      icon="palette"
      maxWidthClass="max-w-5xl"
    >
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
        {/* Left Live Stage & Profile Card */}
        <div className="piko-scroll flex flex-col justify-between overflow-y-auto border-b piko-divider bg-gradient-to-b from-coral-500/12 via-transparent to-mint-400/12 p-5 md:col-span-4 md:border-b-0 md:border-r">
          <div className="flex flex-col items-center text-center">
            <div className="relative flex w-full flex-col items-center overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-twilight-900/90 via-twilight-800/85 to-twilight-900/95 px-4 py-5 shadow-inner">
              <PikoAvatar
                avatarUrl={selectedAvatar}
                decorationUrl={selectedFx}
                name={user.username}
                size={148}
                animated={true}
              />
              <h3 className="mt-2 text-base font-extrabold text-white">{user.username}</h3>
              <p className="text-[11px] text-slate-300">{user.email}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-xl bg-coral-500/20 px-2.5 py-1 font-bold text-coral-300 ring-1 ring-coral-400/30">
                  <PikoIcon name="profile" size={12} />
                  {selectedAvatarMeta
                    ? `${formatCatalogItemName(selectedAvatarMeta.id, selectedAvatarMeta.name, lang)} (${selectedAvatarMeta.id})`
                    : selectedAvatar
                    ? tx("Custom Photo", "Ảnh tải lên riêng")
                    : tx("No Avatar", "Chưa chọn Avatar")}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-mint-400/20 px-2.5 py-1 font-bold text-mint-300 ring-1 ring-mint-400/30">
                  <PikoIcon name="sparkles" size={12} />
                  {selectedFxMeta
                    ? `${formatCatalogItemName(selectedFxMeta.id, selectedFxMeta.name, lang)} (${selectedFxMeta.id})`
                    : selectedFx
                    ? tx("Custom Frame", "Khung tùy chỉnh")
                    : tx("No Frame", "Chưa đeo khung")}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRandomCombo}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-amberwarm-400/45 bg-amberwarm-400/15 py-2 text-xs font-extrabold text-amberwarm-400 transition hover:bg-amberwarm-400/25"
            >
              <PikoIcon name="gift" size={15} />
              {tx("Shuffle Random Avatar + FX", "Phối ngẫu nhiên Avatar + Khung FX")}
            </button>
          </div>

          <div className="mt-4 w-full space-y-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={handleUploadCustomAvatar}
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="piko-pill flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-ink hover:border-mint-400/50"
              >
                <PikoIcon name="upload" size={14} />
                {uploading ? tx("Uploading...", "Đang tải...") : tx("Custom Photo", "Ảnh riêng")}
              </button>
              <button
                type="button"
                onClick={handleDownloadComposite}
                className="piko-pill flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-ink-soft hover:text-ink"
                title={tx("Export 800×800 PNG combining Avatar and Piko Frame", "Xuất file PNG 800×800 ghép cả Avatar và Khung Piko")}
              >
                <PikoIcon name="download" size={14} />
                {tx("Export PNG", "Xuất PNG")}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedFx(null)}
                className="piko-pill rounded-xl py-1.5 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                {tx("Remove Frame", "Tháo khung FX")}
              </button>
              <button
                type="button"
                onClick={() => setSelectedAvatar(null)}
                className="piko-pill rounded-xl py-1.5 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                {tx("Clear Avatar", "Gỡ Avatar")}
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-extrabold text-white transition disabled:opacity-60 ${
                isDirty
                  ? "bg-gradient-to-r from-coral-500 via-coral-400 to-amberwarm-400 shadow-glow-coral hover:brightness-110"
                  : "bg-coral-500/85 hover:bg-coral-500"
              }`}
            >
              <PikoIcon name="verified" size={16} />
              {saving
                ? tx("Saving...", "Đang lưu...")
                : isDirty
                ? tx("Save New Outfit *", "Lưu trang phục mới *")
                : tx("Save Outfit", "Lưu trang phục")}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-bold text-coral-400 transition hover:bg-coral-500/15"
            >
              <PikoIcon name="logout" size={14} />
              {tx("Sign Out", "Đăng xuất tài khoản")}
            </button>
          </div>
        </div>

        {/* Right Catalog Browser & Security */}
        <div className="flex min-h-0 flex-col overflow-hidden md:col-span-8">
          <div className="piko-scroll flex shrink-0 items-center gap-2 overflow-x-auto border-b piko-divider px-5 py-3">
            {(
              [
                ["avatars", tx("Avatars", "Ảnh đại diện"), "profile"],
                ["fx", tx("Decorations", "Khung trang trí"), "sparkles"],
                ["icons", tx("Stickers", "Nhãn dán"), "sticker"],
                ["password", tx("Password", "Mật khẩu"), "key"],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setGroup("Tất cả");
                  setStatus(null);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  tab === id
                    ? "bg-gradient-to-r from-coral-500 to-coral-400 text-white shadow-glow-coral"
                    : "piko-pill text-ink-soft hover:text-ink"
                }`}
              >
                <PikoIcon name={icon} size={15} />
                {label}
              </button>
            ))}
          </div>

          {status && (
            <div
              className={`mx-5 mt-3 flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                status.type === "ok"
                  ? "border border-mint-400/40 bg-mint-400/15 text-mint-400"
                  : "border border-coral-500/40 bg-coral-500/15 text-coral-400"
              }`}
            >
              <PikoIcon name={status.type === "ok" ? "verified" : "warning"} size={15} />
              <span>{status.msg}</span>
            </div>
          )}

          {tab === "password" ? (
            <form onSubmit={handleChangePassword} className="max-w-md space-y-4 p-6">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                  <PikoIcon name="lock" size={14} />
                  {tx("Current Password", "Mật khẩu hiện tại")}
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
                />
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                  <PikoIcon name="password" size={14} />
                  {tx("New Password (8–72 characters)", "Mật khẩu mới (8–72 ký tự)")}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-mint-400 px-5 py-2.5 text-sm font-extrabold text-twilight-950 transition hover:brightness-110 disabled:opacity-60"
              >
                <PikoIcon name="shield" size={16} />
                {tx("Update Password", "Cập nhật mật khẩu")}
              </button>
            </form>
          ) : (
            <>
              <div className="shrink-0 space-y-2.5 px-5 pt-3">
                <div className="piko-sunken flex items-center gap-2 rounded-xl px-3 py-2 focus-within:border-mint-400">
                  <PikoIcon name="search" size={15} />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      tab === "icons"
                        ? tx(
                            "Search 100 Piko stickers (click to copy :code: for chat)...",
                            "Tìm trong 100 biểu tượng Piko (bấm để chép mã :icon: dán vào khung chat)..."
                          )
                        : tx(
                            "Search by name, ID code, or theme collection...",
                            "Tìm tên tiếng Việt có dấu / không dấu, mã ID hoặc nhóm chủ đề..."
                          )
                    }
                    className="flex-1 bg-transparent text-xs font-medium text-ink outline-none placeholder:text-ink-muted"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="text-[11px] font-bold text-ink-muted hover:text-ink"
                    >
                      {tx("Clear", "Xóa")}
                    </button>
                  )}
                </div>

                <div className="piko-scroll flex gap-1.5 overflow-x-auto pb-1">
                  {groups.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGroup(g)}
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        group === g
                          ? "bg-mint-400/20 text-mint-400 ring-1 ring-mint-400/50"
                          : "piko-pill text-ink-muted hover:text-ink"
                      }`}
                    >
                      {translateCatalogGroup(g, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="piko-scroll grid min-h-0 flex-1 grid-cols-3 content-start gap-2.5 overflow-y-auto p-5 sm:grid-cols-4 lg:grid-cols-5">
                {filtered.map((item) => {
                  const code = `piko:${item.id}`;
                  const active =
                    tab === "avatars"
                      ? selectedAvatar === code
                      : tab === "fx"
                      ? selectedFx === code
                      : copiedIconId === item.id;
                  const animateFx = tab === "fx" && (active || hoveredFxId === item.id);
                  const displayName = formatCatalogItemName(item.id, item.name, lang);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => tab === "fx" && setHoveredFxId(item.id)}
                      onMouseLeave={() => tab === "fx" && setHoveredFxId(null)}
                      onClick={() => {
                        if (tab === "avatars") setSelectedAvatar(code);
                        else if (tab === "fx") setSelectedFx(code);
                        else handleCopyIconCode(item.id);
                      }}
                      className={`group relative flex flex-col items-center rounded-2xl border p-2.5 text-center transition ${
                        active
                          ? "border-coral-400 bg-coral-500/20 shadow-glow-coral"
                          : "piko-pill hover:border-mint-400/50"
                      }`}
                    >
                      {tab === "avatars" ? (
                        <img
                          src={pikoAsset(`avatars/${item.id}.svg`)}
                          alt={displayName}
                          loading="lazy"
                          className="piko-pixel h-14 w-14 rounded-full bg-twilight-900/40 ring-1 ring-white/10 transition group-hover:scale-105"
                        />
                      ) : tab === "fx" ? (
                        <div className="relative flex h-14 w-14 items-center justify-center">
                          {selectedAvatar && (
                            <img
                              src={
                                selectedAvatar.startsWith("piko:")
                                  ? pikoAsset(`avatars/${selectedAvatar.slice(5)}.svg`)
                                  : selectedAvatar
                              }
                              alt=""
                              aria-hidden="true"
                              className="piko-pixel h-10 w-10 rounded-full object-cover opacity-55"
                            />
                          )}
                          <img
                            src={pikoAsset(`fx/${item.id}.${animateFx ? "webp" : "png"}`)}
                            alt={displayName}
                            loading="lazy"
                            className="piko-pixel absolute inset-0 h-14 w-14 transition group-hover:scale-110"
                          />
                        </div>
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-twilight-900/35 ring-1 ring-white/10">
                          <img
                            src={pikoAsset(`icons/${item.id}.svg`)}
                            alt={displayName}
                            loading="lazy"
                            className="piko-pixel h-7 w-7 transition group-hover:scale-110"
                          />
                        </div>
                      )}

                      <span className="mt-1.5 line-clamp-1 text-[11px] font-bold text-ink">
                        {tab === "icons" && copiedIconId === item.id
                          ? tx("Copied!", "Đã chép!")
                          : displayName}
                      </span>
                      <span className="font-mono text-[9px] text-ink-muted">
                        {tab === "icons" ? `:${item.id}:` : translateCatalogGroup(item.group, lang)}
                      </span>
                    </button>
                  );
                })}

                {filtered.length === 0 && (
                  <div className="col-span-full py-12 text-center text-xs text-ink-muted">
                    {tx(
                      `No collectibles match "${search}".`,
                      `Không tìm thấy vật phẩm phù hợp với từ khóa "${search}".`
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </PikoModal>
  );
};
