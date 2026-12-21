import React, { useEffect, useId, useRef } from "react";
import { PikoIcon } from "./PikoIcon";

interface PikoModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const PikoModal: React.FC<PikoModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = "max-w-lg",
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className={`piko-dialog w-full ${maxWidthClass}`}
    >
      <div className="bento-modal animate-pop-in flex max-h-[88vh] w-full flex-col overflow-hidden">
        <div className="bento-header flex shrink-0 items-center justify-between gap-3 px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-coral-500/20 to-mint-400/20 ring-1 ring-white/15">
                <PikoIcon name={icon} size={22} />
              </span>
            )}
            <div className="min-w-0">
              <h1 id={titleId} className="truncate text-base font-extrabold tracking-tight text-ink">
                {title}
              </h1>
              {subtitle && <p className="truncate text-xs text-ink-muted">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="piko-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:border-coral-400/50 hover:text-ink"
          >
            <PikoIcon name="close" size={16} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
