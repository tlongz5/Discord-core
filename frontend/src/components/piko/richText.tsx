import React from "react";
import { pikoAsset, PikoManifest } from "../../shared/contracts";
import rawManifest from "../../../public/piko/manifest.json";

const manifest = rawManifest as PikoManifest;
const VALID_ICON_SET = new Set<string>(manifest.icons);
const VALID_AVATAR_SET = new Set<string>(manifest.avatars);

export function renderRichPikoText(content: string): React.ReactNode {
  const tokenRegex = /(:[a-z0-9-]+:|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = content.split(tokenRegex);
  const onlyStickers =
    parts.filter((p) => p.trim() !== "").length > 0 &&
    parts
      .filter((p) => p.trim() !== "")
      .every((p) => {
        if (!p.startsWith(":") || !p.endsWith(":")) return false;
        const id = p.slice(1, -1);
        return VALID_ICON_SET.has(id) || VALID_AVATAR_SET.has(id);
      });

  return parts.map((part, idx) => {
    if (part.startsWith(":") && part.endsWith(":") && part.length > 2) {
      const id = part.slice(1, -1);
      if (VALID_ICON_SET.has(id)) {
        return (
          <img
            key={idx}
            src={pikoAsset(`icons/${id}.svg`)}
            alt={part}
            title={part}
            className={`piko-pixel inline-block align-middle ${
              onlyStickers ? "mx-1 my-0.5 h-11 w-11" : "mx-0.5 -mt-0.5 h-5 w-5"
            }`}
          />
        );
      }
      if (VALID_AVATAR_SET.has(id)) {
        return (
          <img
            key={idx}
            src={pikoAsset(`avatars/${id}.svg`)}
            alt={part}
            title={part}
            className={`piko-pixel inline-block rounded-full align-middle ring-1 ring-white/15 ${
              onlyStickers ? "mx-1 my-0.5 h-14 w-14" : "mx-0.5 -mt-0.5 h-6 w-6"
            }`}
          />
        );
      }
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-md bg-coral-500/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-coral-400"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
