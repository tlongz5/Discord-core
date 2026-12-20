import React, { useEffect, useState } from "react";
import { PikoApiClient } from "../../core/apiClient";
import { ServerResponse } from "../../shared/contracts";
import { PikoIcon } from "../../components/piko/PikoIcon";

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
  const [nickname, setNickname] = useState(currentNickname || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNickname(currentNickname || "");
      setError(null);
    }
  }, [open, currentNickname]);

  if (!open) return null;

  const submit = async (value: string | null) => {
    setSaving(true);
    setError(null);
    try {
      await api.updateMyNickname(token, server.id, value);
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được biệt danh");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="bento-modal animate-pop-in w-full max-w-sm p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Đổi biệt danh</h2>
          <button onClick={onClose} className="piko-pill rounded-xl p-1.5 text-ink-soft hover:text-ink">
            <PikoIcon name="close" size={16} />
          </button>
        </div>
        <p className="mt-1 text-xs text-ink-muted">Áp dụng riêng trong {server.name}</p>

        {error && (
          <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 px-3 py-2 text-xs text-coral-400">
            {error}
          </div>
        )}

        <input
          type="text"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Để trống để dùng username gốc"
          maxLength={64}
          className="piko-pill mt-4 w-full rounded-xl px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-400"
        />

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(null)}
            className="piko-pill flex-1 rounded-xl py-2 text-xs font-semibold text-ink-soft hover:text-ink"
          >
            Xóa biệt danh
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => submit(nickname.trim() || null)}
            className="flex-1 rounded-xl bg-coral-500 py-2 text-xs font-bold text-white hover:brightness-110"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
};
