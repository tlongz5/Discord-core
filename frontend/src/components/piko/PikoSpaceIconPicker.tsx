import React, { useEffect, useMemo, useState } from "react";
import {
  pikoAsset,
  PikoCatalog,
  PikoCatalogItem,
  removeVietnameseAccents,
} from "../../shared/contracts";
import { formatCatalogItemName, useI18n } from "../../shared/i18n";
import { PikoIcon } from "./PikoIcon";
import { PikoSpaceBadge } from "./PikoSpaceBadge";

interface PikoSpaceIconPickerProps {
  value: string | null;
  spaceName: string;
  disabled?: boolean;
  onChange: (nextValue: string | null) => void;
}

export const PikoSpaceIconPicker: React.FC<PikoSpaceIconPickerProps> = ({
  value,
  spaceName,
  disabled = false,
  onChange,
}) => {
  const { lang, tx } = useI18n();
  const [catalog, setCatalog] = useState<PikoCatalog | null>(null);
  const [source, setSource] = useState<"icons" | "avatars">("icons");
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(pikoAsset("catalog.json"))
      .then((r) => r.json())
      .then((data: PikoCatalog) => setCatalog(data))
      .catch(() => {});
  }, []);

  const items: PikoCatalogItem[] = useMemo(() => {
    if (!catalog) return [];
    const list = source === "icons" ? catalog.icons : catalog.avatars;
    const q = removeVietnameseAccents(search.trim());
    if (!q) return list;
    return list.filter(
      (i) =>
        removeVietnameseAccents(i.name).includes(q) ||
        removeVietnameseAccents(i.id).includes(q) ||
        removeVietnameseAccents(i.group).includes(q)
    );
  }, [catalog, source, search]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-ink-soft">
          {tx("Icon", "Biểu tượng")}
        </label>
        <div className="piko-sunken inline-flex rounded-xl p-0.5 text-[11px] font-bold">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setSource("icons")}
            className={`rounded-lg px-2.5 py-1 transition ${
              source === "icons" ? "bg-coral-500 text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {tx("Icons", "Biểu tượng")}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setSource("avatars")}
            className={`rounded-lg px-2.5 py-1 transition ${
              source === "avatars" ? "bg-mint-400 text-twilight-950" : "text-ink-soft hover:text-ink"
            }`}
          >
            {tx("Characters", "Nhân vật")}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <PikoSpaceBadge iconUrl={value} name={spaceName || "P"} size="lg" />
        <div className="piko-sunken flex flex-1 items-center gap-2 rounded-xl px-3 py-2">
          <PikoIcon name="search" size={14} />
          <input
            type="text"
            disabled={disabled}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tx("Search emblem name or ID...", "Tìm biểu tượng tiếng Việt hoặc mã...")}
            className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-ink-muted"
          />
        </div>
      </div>

      <div className="piko-scroll grid max-h-44 grid-cols-6 gap-1.5 overflow-y-auto rounded-2xl border piko-divider p-2 sm:grid-cols-8">
        {items.map((item) => {
          const code = `piko:${item.id}`;
          const selected = value === code;
          const label = formatCatalogItemName(item.id, item.name, lang);
          return (
            <button
              key={`${source}-${item.id}`}
              type="button"
              disabled={disabled}
              onClick={() => onChange(code)}
              title={`${label} (${code})`}
              className={`flex flex-col items-center justify-center rounded-xl border p-1.5 transition disabled:opacity-50 ${
                selected
                  ? "border-coral-400 bg-coral-500/25 shadow-glow-coral"
                  : "piko-pill hover:border-mint-400/50"
              }`}
            >
              <img
                src={pikoAsset(`${source}/${item.id}.svg`)}
                alt={label}
                loading="lazy"
                className={`piko-pixel h-7 w-7 ${source === "avatars" ? "rounded-full" : ""}`}
              />
              <span className="mt-0.5 w-full truncate text-center text-[9px] font-semibold text-ink-soft">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
