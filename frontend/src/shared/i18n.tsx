import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type PikoLang = "en" | "vi";

const LANG_STORAGE_KEY = "piko_space_lang_v1";

interface I18nContextValue {
  lang: PikoLang;
  setLang: (next: PikoLang) => void;
  toggleLang: () => void;
  tx: (en: string, vi: string) => string;
  locale: string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  tx: (en) => en,
  locale: "en-US",
});

const GROUP_EN_MAP: Record<string, string> = {
  "Tất cả": "All",
  Piko: "Piko",
  "Muông thú": "Critters",
  "Kỳ ảo": "Fantasy",
  "Quán nhỏ": "Cozy Cafe",
  "Hội nghề": "Guilds",
  "Vũ trụ": "Cosmos",
  "Thiên hà": "Galaxy",
  "Cỏ hoa": "Botanical",
  "Đại dương": "Ocean",
  "Mùa trong năm": "Seasons",
  "Quà vặt": "Treats",
  "Phiêu lưu": "Adventure",
  "Lễ hội": "Festivals",
  "Điện tử": "Retro Tech",
  "Bạn nhỏ": "Companions",
  "Thần thoại": "Mythic",
  "Điều hướng": "Navigation",
  "Soạn thảo": "Formatting",
  "Tin nhắn": "Messaging",
  "Tài khoản": "Account",
  "Bảo mật": "Security",
  "Đa phương tiện": "Media",
  "Tiện ích": "Utilities",
  "Cộng đồng": "Community",
};

export function translateCatalogGroup(group: string, lang: PikoLang): string {
  if (lang === "vi") return group;
  return GROUP_EN_MAP[group] || group;
}

export function formatCatalogItemName(id: string, viName: string, lang: PikoLang): string {
  if (lang === "vi") return viName;
  return id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<PikoLang>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "en" || saved === "vi") return saved;
    } catch {
      // ignore
    }
    return "en";
  });

  const setLang = useCallback((next: PikoLang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === "en" ? "vi" : "en");
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === "en"
        ? "Piko Space — Real-Time Community Spaces"
        : "Piko Space — Cộng đồng Thời gian thực";
  }, [lang]);

  const tx = useCallback(
    (en: string, vi: string) => (lang === "en" ? en : vi),
    [lang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      tx,
      locale: lang === "en" ? "en-US" : "vi-VN",
    }),
    [lang, setLang, toggleLang, tx]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
