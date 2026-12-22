"use client";
import { useEffect, useState } from "react";
import { useT } from "@/lib/lang";

export default function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  const [theme, setTheme] = useState(initial);
  const { t } = useT();
  // First visit on a dark OS: the inline script in layout.tsx sets data-theme="dark"
  // before hydration while SSR sent initial="light". Sync so the button label matches.
  useEffect(() => {
    const dom = document.documentElement.dataset.theme;
    if ((dom === "dark" || dom === "light") && dom !== theme) setTheme(dom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    // Cookie is what the server renders from — this is what preserves the
    // choice across full page loads. localStorage is kept as a mirror.
    document.cookie = `saab-theme=${next};path=/;max-age=31536000;SameSite=Lax`;
    try { localStorage.setItem("saab-theme", next); } catch { /* cookie still persists it */ }
    setTheme(next);
  };
  return (
    <button className="themeBtn" onClick={toggle} aria-label={t("Toggle dark mode")} aria-pressed={theme === "dark"}>
      {theme === "dark" ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
      <span className="themeBtnText">{theme === "dark" ? t("Light") : t("Dark")}</span>
    </button>
  );
}
