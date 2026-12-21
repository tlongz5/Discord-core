import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ServerResponse } from "../../shared/contracts";
import { useI18n } from "../../shared/i18n";
import { PikoIcon } from "../../components/piko/PikoIcon";
import { PikoModal } from "../../components/piko/PikoModal";

interface NicknameModalProps {
  open: boolean;
  onClose: () => void;
  server: ServerResponse;
  currentNickname: string | null;
  token: string;
  api: PikoApiClient;
  onSaved: () => Promise<void>;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({
  open,
  onClose,
  server,
  currentNickname,
  token,
  api,
  onSaved,
}) => {
  const { tx } = useI18n();
  const [nickname, setNickname] = useState(currentNickname || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNickname(currentNickname || "");
      setError(null);
    }
  }, [open, currentNickname]);

  const submit = async (value: string | null) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateMyNickname(token, server.id, value);
      await onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not update nickname", "Không cập nhật được biệt danh")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <PikoModal
      open={open}
      onClose={onClose}
      title={tx("Space Nickname", "Biệt Danh Trong Không Gian")}
      subtitle={tx(`Your custom display name inside ${server.name}`, `Tên hiển thị riêng của bạn tại ${server.name}`)}
      icon="badge"
      maxWidthClass="max-w-sm"
    >
      <div className="p-6">
        {error && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs font-semibold text-coral-400">
            <PikoIcon name="warning" size={14} />
            <span>{error}</span>
          </div>
        )}

        <label className="mb-1.5 block text-xs font-bold text-ink-soft">
          {tx("New Nickname", "Biệt danh mới")}
        </label>
        <input
          type="text"
          autoFocus
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder={tx("Leave blank to use original username", "Để trống để dùng tên tài khoản gốc")}
          maxLength={64}
          className="piko-sunken w-full rounded-xl px-3.5 py-2.5 text-sm font-semibold text-ink outline-none focus:border-coral-400"
        />

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(null)}
            className="piko-pill flex-1 rounded-xl py-2.5 text-xs font-bold text-ink-soft hover:text-ink"
          >
            {tx("Reset Default", "Đặt lại mặc định")}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(nickname.trim() || null)}
            className="flex-1 rounded-xl bg-gradient-to-r from-coral-500 to-coral-400 py-2.5 text-xs font-extrabold text-white shadow-glow-coral hover:brightness-110"
          >
            {tx("Save Nickname", "Lưu biệt danh")}
          </button>
        </div>
      </div>
    </PikoModal>
  );
};
