import React, { useState } from "react";
import { createApiClient, DEFAULT_API_BASE_URL } from "../../core/apiClient";
import { AuthResponse } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoBrandMark } from "../../components/piko/PikoBrandMark";
import { PikoIcon } from "../../components/piko/PikoIcon";

interface AuthScreenProps {
  apiBaseUrl: string;
  onAuthenticated: (auth: AuthResponse) => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  apiBaseUrl,
  onAuthenticated,
  darkMode,
  onToggleTheme,
}) => {
  const { lang, toggleLang, tx } = useI18n();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const api = createApiClient(apiBaseUrl || DEFAULT_API_BASE_URL);
      const res =
        tab === "login"
          ? await api.login(username, password)
          : await api.register(username, email, password);
      onAuthenticated(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Authentication failed", "Đăng nhập thất bại")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="piko-scroll relative z-10 flex h-full w-full items-center justify-center overflow-y-auto p-4 sm:p-6">
      <div className="bento-modal animate-pop-in w-full max-w-md overflow-hidden p-7 sm:p-8">
        {/* Header: Brand + Language & Theme Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <PikoBrandMark size={44} animated={true} />
            <h1 className="text-xl font-extrabold tracking-tight text-ink">Piko Space</h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLang}
              className="piko-pill flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-extrabold text-mint-400 hover:border-mint-400/60"
              title={tx("Switch to Vietnamese", "Chuyển sang Tiếng Anh")}
            >
              <PikoIcon name="language" size={14} />
              <span>{lang === "en" ? "EN" : "VI"}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="piko-pill flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-ink-soft hover:border-coral-400/50 hover:text-ink"
              title={tx("Toggle theme", "Đổi giao diện")}
            >
              <PikoIcon name="palette" size={14} />
              <span>{darkMode ? tx("Light", "Sáng") : tx("Dark", "Tối")}</span>
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="piko-sunken mt-6 flex rounded-2xl p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "login"
                ? "bg-gradient-to-r from-coral-500 to-coral-400 text-white shadow-glow-coral"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name="key" size={14} />
            {tx("Sign In", "Đăng nhập")}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              tab === "register"
                ? "bg-gradient-to-r from-coral-500 to-coral-400 text-white shadow-glow-coral"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            <PikoIcon name="rocket" size={14} />
            {tx("Create Account", "Đăng ký")}
          </button>
        </div>

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
              <PikoIcon name="profile" size={14} />
              {tx("Username", "Tên đăng nhập")}
            </label>
            <input
              type="text"
              required
              autoFocus
              minLength={3}
              maxLength={30}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={tx("Enter your username", "Nhập tên đăng nhập")}
              className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
            />
          </div>

          {tab === "register" && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
                <PikoIcon name="inbox" size={14} />
                {tx("Email", "Email")}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
              <PikoIcon name="password" size={14} />
              {tx("Password", "Mật khẩu")}
            </label>
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink outline-none transition focus:border-coral-400 focus:ring-2 focus:ring-coral-500/25"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2.5 text-xs font-semibold text-coral-400">
              <PikoIcon name="warning" size={15} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-coral-500 via-coral-400 to-amberwarm-400 py-3 text-sm font-extrabold text-white shadow-glow-coral transition hover:brightness-105 disabled:opacity-60"
          >
            <PikoIcon name={tab === "login" ? "rocket" : "sparkles"} size={17} />
            {loading
              ? tx("Signing in...", "Đang xử lý...")
              : tab === "login"
              ? tx("Sign In", "Đăng nhập")
              : tx("Create Account", "Tạo tài khoản")}
          </button>
        </form>
      </div>
    </div>
  );
};
