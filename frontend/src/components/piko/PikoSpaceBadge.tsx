import React from "react";
import { pikoAsset, PikoManifest } from "../../shared/contracts";
import rawManifest from "../../../public/piko/manifest.json";

const manifest = rawManifest as PikoManifest;
const AVATAR_ID_SET = new Set<string>(manifest.avatars);
const ICON_ID_SET = new Set<string>(manifest.icons);

export function resolvePikoSpaceIconSrc(iconUrl: string | null | undefined): {
  src: string | null;
  kind: "avatar" | "icon" | "custom" | "none";
} {
  if (!iconUrl) return { src: null, kind: "none" };
  if (iconUrl.startsWith("piko:")) {
    const id = iconUrl.slice(5);
    if (ICON_ID_SET.has(id)) {
      return { src: pikoAsset(`icons/${id}.svg`), kind: "icon" };
    }
    if (AVATAR_ID_SET.has(id)) {
      return { src: pikoAsset(`avatars/${id}.svg`), kind: "avatar" };
    }
    return { src: pikoAsset(`icons/${id}.svg`), kind: "icon" };
  }
  return { src: iconUrl, kind: "custom" };
}

interface PikoSpaceBadgeProps {
  iconUrl: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
  active?: boolean;
  className?: string;
}

export const PikoSpaceBadge: React.FC<PikoSpaceBadgeProps> = ({
  iconUrl,
  name,
  size = "sm",
  active = false,
  className = "",
}) => {
  const resolved = resolvePikoSpaceIconSrc(iconUrl);
  const boxCls =
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "md"
      ? "h-9 w-9 rounded-xl"
      : "h-6 w-6 rounded-lg";
  const iconCls =
    size === "lg"
      ? "h-8 w-8"
      : size === "md"
      ? "h-6 w-6"
      : "h-4 w-4";

  if (resolved.src) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${boxCls} ${
          resolved.kind === "icon"
            ? active
              ? "bg-white/20"
              : "bg-gradient-to-br from-coral-500/15 to-mint-400/15 ring-1 ring-white/10"
            : "ring-1 ring-white/15"
        } ${className}`}
      >
        <img
          src={resolved.src}
          alt={name}
          draggable={false}
          className={
            resolved.kind === "icon"
              ? `piko-pixel ${iconCls} object-contain`
              : resolved.kind === "avatar"
              ? "piko-pixel h-full w-full object-cover"
              : "h-full w-full object-cover"
          }
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-coral-500 to-amberwarm-400 font-extrabold text-white shadow-sm ${boxCls} ${
        size === "lg" ? "text-base" : size === "md" ? "text-xs" : "text-[11px]"
      } ${className}`}
    >
      {(name || "P").trim().slice(0, 1).toUpperCase()}
    </span>
  );
};
