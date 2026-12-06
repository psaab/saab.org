"use client";
import { useEffect, useState } from "react";
export default function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  const [theme, setTheme] = useState(initial);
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
  return <button className="themeBtn" onClick={toggle} aria-label="Toggle dark mode" aria-pressed={theme === "dark"}>{theme === "dark" ? "Light mode" : "Dark mode"}</button>;
}
