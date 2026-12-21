import React, { useEffect, useState } from "react";
import { pikoAsset } from "../../shared/contracts";

interface PikoAvatarProps {
  avatarUrl?: string | null;
  decorationUrl?: string | null;
  name?: string;
  size?: number;
  animated?: boolean;
  statusDot?: "online" | "speaking" | null;
  className?: string;
}

export function resolveAvatarSrc(url?: string | null): { src: string | null; isPiko: boolean } {
  if (!url) return { src: null, isPiko: false };
  if (url.startsWith("piko:")) {
    return { src: pikoAsset(`avatars/${url.slice(5)}.svg`), isPiko: true };
  }
  return { src: url, isPiko: false };
}

export function resolveDecorationSrc(url?: string | null, animated = true): string | null {
  if (!url) return null;
  if (url.startsWith("piko:")) {
    const id = url.slice(5);
    return pikoAsset(`fx/${id}.${animated ? "webp" : "png"}`);
  }
  return url;
}

export const PikoAvatar: React.FC<PikoAvatarProps> = ({
  avatarUrl,
  decorationUrl,
  name = "Piko",
  size = 44,
  animated = true,
  statusDot = null,
  className = "",
}) => {
  const [imgError, setImgError] = useState(false);
  const [fxError, setFxError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  useEffect(() => {
    setFxError(false);
  }, [decorationUrl]);

  const avatar = resolveAvatarSrc(avatarUrl);
  const fxSrc = resolveDecorationSrc(decorationUrl, animated);
  const fxStaticSrc = resolveDecorationSrc(decorationUrl, false);
  const initials = (name || "P").trim().slice(0, 2).toUpperCase();

  return (
    <span
      className={`piko-avatar relative shrink-0 select-none ${className}`}
      style={{ ["--piko-size" as string]: `${size}px` }}
      title={name}
    >
      {avatar.src && !imgError ? (
        <img
          src={avatar.src}
          alt={name}
          onError={() => setImgError(true)}
          className={
            avatar.isPiko
              ? "piko-svg-art bg-twilight-800/70 ring-1 ring-white/10"
              : "piko-custom-photo bg-twilight-800/70 ring-1 ring-white/10"
          }
          draggable={false}
        />
      ) : (
        <span
          className="col-start-1 row-start-1 flex items-center justify-center rounded-full bg-gradient-to-br from-coral-500 to-amberwarm-400 font-bold text-white shadow-inner"
          style={{ width: "70%", height: "70%", fontSize: Math.max(10, Math.round(size * 0.28)) }}
        >
          {initials}
        </span>
      )}

      {fxSrc && !fxError && (
        <picture className="pointer-events-none">
          {animated && fxStaticSrc && (
            <source media="(prefers-reduced-motion: reduce)" srcSet={fxStaticSrc} />
          )}
          <img
            src={fxSrc}
            alt=""
            aria-hidden="true"
            className="piko-pixel"
            onError={() => setFxError(true)}
            draggable={false}
          />
        </picture>
      )}

      {statusDot && (
        <span
          className={`pointer-events-none absolute bottom-[12%] right-[12%] rounded-full ring-2 ring-twilight-900 ${
            statusDot === "speaking" ? "bg-mint-300 animate-pulse" : "bg-mint-400"
          }`}
          style={{
            width: Math.max(8, Math.round(size * 0.2)),
            height: Math.max(8, Math.round(size * 0.2)),
          }}
        />
      )}
    </span>
  );
};
