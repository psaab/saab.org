"use client";
import { useState } from "react";
export default function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  const [theme, setTheme] = useState(initial);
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
