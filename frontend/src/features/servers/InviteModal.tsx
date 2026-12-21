import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { CreatedInviteResponse, InviteResponse, ServerResponse } from "../../shared/contracts";
import { buildInviteJoinUrl, generateInviteQrDataUrl } from "../../shared/inviteQr";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";

interface InviteModalProps {
  open: boolean;
  onClose: () => void;
  server: ServerResponse;
  token: string;
  api: PikoApiClient;
}

export const InviteModal: React.FC<InviteModalProps> = ({ open, onClose, server, token, api }) => {
  const { locale, tx } = useI18n();
  const [invites, setInvites] = useState<InviteResponse[]>([]);
  const [created, setCreated] = useState<CreatedInviteResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedMode, setCopiedMode] = useState<"code" | "link" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const list = await api.getInvites(token, server.id);
      setInvites(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not load invites", "Không tải được danh sách lời mời")
      );
    }
  };

  useEffect(() => {
    if (open) {
      setCreated(null);
      setQrDataUrl(null);
      setError(null);
      setCopiedMode(null);
      load();
    }
  }, [open, server.id]);

  useEffect(() => {
    if (!created) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    const joinUrl = buildInviteJoinUrl(created.code);
    generateInviteQrDataUrl(joinUrl)
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [created]);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const inv = await api.createInvite(token, server.id);
      setCreated(inv);
      setCopiedMode(null);
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Missing permission to create invites", "Không có quyền tạo mã mời")
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (mode: "code" | "link") => {
    if (!created) return;
    const text = mode === "link" ? buildInviteJoinUrl(created.code) : created.code;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode((prev) => (prev === mode ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl || !created) return;
    const slug = server.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "space";
    const link = document.createElement("a");
    link.download = `piko-invite-${slug}.png`;
    link.href = qrDataUrl;
    link.click();
  };

  const handleRevoke = async (id: number) => {
    try {
      await api.deleteInvite(token, server.id, id);
      if (created?.id === id) {
        setCreated(null);
      }
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not revoke invite", "Không thu hồi được lời mời")
      );
    }
  };

  return (
    <PikoModal
      open={open}
      onClose={onClose}
      title={tx(`Invite to ${server.name}`, `Mời vào ${server.name}`)}
      icon="invite"
      maxWidthClass="max-w-lg"
    >
      <div className="piko-scroll overflow-y-auto p-6">
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3.5 py-2.5 text-xs font-semibold text-coral-400">
            <PikoIcon name="warning" size={15} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleCreate}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-mint-500 to-mint-400 py-2.5 text-sm font-extrabold text-twilight-950 shadow-glow-mint transition hover:brightness-110 disabled:opacity-60"
        >
          <PikoIcon name="add" size={16} />
          {loading
            ? tx("Generating...", "Đang tạo mã...")
            : tx("Generate Invite Code & QR", "Tạo mã mời & mã QR")}
        </button>

        {created && (
          <div className="mt-4 rounded-2xl border border-mint-400/40 bg-mint-400/10 p-4">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              {/* Auto-generated QR Code */}
              <div className="flex shrink-0 flex-col items-center">
                <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-md ring-2 ring-mint-400/40">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={tx("Invite QR code", "Mã QR tham gia")}
                      className="h-36 w-36"
                    />
                  ) : (
                    <div className="flex h-36 w-36 items-center justify-center text-xs text-slate-500">
                      ...
                    </div>
                  )}
                </div>
                {qrDataUrl && (
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="piko-pill mt-2 inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-[11px] font-bold text-ink hover:border-mint-400/60"
                  >
                    <PikoIcon name="download" size={13} />
                    {tx("Download QR", "Tải ảnh QR")}
                  </button>
                )}
              </div>

              {/* Code & Link Actions */}
              <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
                <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-mint-400 sm:justify-start">
                  <PikoIcon name="key" size={14} />
                  {tx("Scan QR or share code", "Quét QR hoặc chia sẻ mã mời")}
                </div>

                <code className="piko-sunken block truncate rounded-xl px-3 py-2 font-mono text-xs font-bold text-ink">
                  {created.code}
                </code>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy("code")}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-mint-400 px-3 py-2 text-xs font-extrabold text-twilight-950 transition hover:brightness-110"
                  >
                    <PikoIcon name="copy" size={14} />
                    {copiedMode === "code" ? tx("Copied!", "Đã chép!") : tx("Copy Code", "Chép mã")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy("link")}
                    className="piko-pill inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-ink hover:border-coral-400/50"
                  >
                    <PikoIcon name="link" size={14} />
                    {copiedMode === "link" ? tx("Copied!", "Đã chép!") : tx("Copy Link", "Chép link")}
                  </button>
                </div>

                <div className="text-[11px] text-ink-muted">
                  {tx("Expires:", "Hết hạn:")} {new Date(created.expiresAt).toLocaleString(locale)}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between text-xs font-extrabold text-ink-soft">
            <span>{tx("Active Invites", "Lời mời đang hoạt động")}</span>
            <span className="rounded-full bg-mint-400/15 px-2 py-0.5 text-[10px] text-mint-400">
              {invites.length}
            </span>
          </div>
          <div className="piko-scroll max-h-52 space-y-2 overflow-y-auto">
            {invites.length === 0 ? (
              <div className="rounded-2xl border border-dashed piko-divider py-8 text-center text-xs text-ink-muted">
                {tx("No active invites yet.", "Chưa có lời mời nào đang hoạt động.")}
              </div>
            ) : (
              invites.map((inv) => (
                <div
                  key={inv.id}
                  className="piko-pill flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-ink">
                      {tx(`Invite #${inv.id}`, `Mã mời #${inv.id}`)}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {tx("Expires:", "Hết hạn:")} {new Date(inv.expiresAt).toLocaleString(locale)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevoke(inv.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-coral-500/35 bg-coral-500/15 px-3 py-1.5 text-[11px] font-bold text-coral-400 hover:bg-coral-500/25"
                  >
                    <PikoIcon name="trash" size={13} />
                    {tx("Revoke", "Thu hồi")}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PikoModal>
  );
};
