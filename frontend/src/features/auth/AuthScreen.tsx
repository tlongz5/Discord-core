import React, { useState } from "react";
import { ApiMode, createApiClient } from "../../core/apiClient";
import { AuthResponse, pikoAsset } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface AuthScreenProps {
  apiMode: ApiMode;
  apiBaseUrl: string;
  onChangeMode: (mode: ApiMode) => void;
  onChangeBaseUrl: (url: string) => void;
  onAuthenticated: (auth: AuthResponse) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  apiMode,
  apiBaseUrl,
  onChangeMode,
  onChangeBaseUrl,
  onAuthenticated,
  darkMode,
  onToggleTheme,
}) => {
  const [tab, setTab] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("linh.piko");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("password123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const api = createApiClient({ mode: apiMode, baseUrl: apiBaseUrl });
      const res =
        tab === "login"
          ? await api.login(username, password)
          : await api.register(username, email, password);
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      onChangeMode("mock");
      const api = createApiClient({ mode: "mock", baseUrl: apiBaseUrl });
      const res = await api.login("linh.piko", "password123");
      onAuthenticated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể mở bản Demo");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 flex h-full w-full items-center justify-center p-4">
      <div className="bento-modal animate-pop-in w-full max-w-4xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Brand showcase panel */}
          <div className="relative flex flex-col justify-between bg-gradient-to-br from-coral-500/20 via-twilight-800/40 to-mint-400/20 p-8 md:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={pikoAsset("Piko.png")}
                    alt="Piko Space"
                    className="h-12 w-12 rounded-2xl object-cover shadow-glow-coral"
                  />
                  <div>
                    <h1 className="text-xl font-extrabold tracking-tight text-ink">Piko Space</h1>
                    <p className="text-xs font-medium text-mint-400">Twilight Glass Bento</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="piko-pill rounded-xl px-2.5 py-1.5 text-xs font-medium text-ink-soft transition hover:text-ink"
                  title="Chuyển giao diện Sáng / Tối"
                >
                  {darkMode ? "☀️ Sáng" : "🌙 Tối"}
                </button>
              </div>

              <h2 className="mt-8 text-2xl font-bold leading-snug text-ink">
                Không gian cộng đồng thời gian thực mang bản sắc riêng
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Trò chuyện tức thì qua WebSocket, phòng sóng âm LiveKit, và kho trang trí{" "}
                <span className="font-semibold text-coral-400">300 tài nguyên Piko</span> động 32 khung hình — chạy mượt trên Windows, Linux và macOS.
              </p>
            </div>

            <div className="mt-8 flex items-center gap-3">
              <div className="flex -space-x-3">
                {["mun", "dau", "matcha", "astro"].map((id) => (
                  <img
                    key={id}
                    src={pikoAsset(`avatars/${id}.svg`)}
                    alt={id}
                    className="h-10 w-10 rounded-full border-2 border-twilight-900 bg-twilight-700"
                  />
                ))}
              </div>
              <span className="text-xs font-medium text-ink-soft">100 Avatar • 100 Hiệu ứng FX</span>
            </div>
          </div>

          {/* Form panel */}
          <div className="p-8 md:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="piko-pill inline-flex rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => { setTab("login"); setError(null); }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                    tab === "login"
                      ? "bg-coral-500 text-white shadow-glow-coral"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => { setTab("register"); setError(null); }}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                    tab === "register"
                      ? "bg-coral-500 text-white shadow-glow-coral"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  Đăng ký
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowConfig((v) => !v)}
                className="piko-pill flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:text-ink"
              >
                <PikoIcon name="settings" size={14} />
                {apiMode === "mock" ? "Chế độ Mock" : "Server thật"}
              </button>
            </div>

            {showConfig && (
              <div className="piko-pill mt-4 space-y-2.5 rounded-2xl p-3.5 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeMode("mock")}
                    className={`flex-1 rounded-xl py-1.5 font-semibold transition ${
                      apiMode === "mock"
                        ? "bg-mint-400/20 text-mint-400 ring-1 ring-mint-400/50"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    🧪 Chế độ Mock (Offline)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeMode("real")}
                    className={`flex-1 rounded-xl py-1.5 font-semibold transition ${
                      apiMode === "real"
                        ? "bg-coral-500/20 text-coral-400 ring-1 ring-coral-500/50"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    🌐 Server Backend thật
                  </button>
                </div>
                {apiMode === "real" && (
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                      Địa chỉ Backend API (vd: http://localhost:8080/api)
                    </label>
                    <input
                      type="text"
                      value={apiBaseUrl}
                      onChange={(e) => onChangeBaseUrl(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-black/20 px-3 py-1.5 text-xs text-ink outline-none focus:border-mint-400"
                    />
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Tên đăng nhập</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="linh.piko"
                  className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
                />
              </div>

              {tab === "register" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ban@piko.space"
                    className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-soft">Mật khẩu</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="piko-pill w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2.5 text-xs font-medium text-coral-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 py-2.5 text-sm font-bold text-white shadow-glow-coral transition hover:brightness-110 disabled:opacity-60"
              >
                {loading
                  ? "Đang xử lý..."
                  : tab === "login"
                  ? "Vào Piko Space"
                  : "Tạo tài khoản mới"}
              </button>
            </form>

            <div className="mt-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-medium text-ink-muted">HOẶC TRẢI NGHIỆM NGAY</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleQuickDemo}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-mint-400/40 bg-mint-400/15 py-2.5 text-sm font-semibold text-mint-400 transition hover:bg-mint-400/25"
            >
              <PikoIcon name="sparkles" size={16} />
              Vào nhanh bản Demo Offline (linh.piko)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
