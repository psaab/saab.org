"use client";
import { useEffect, useState } from "react";
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("saab-theme", next); } catch { /* private mode: theme just won't persist */ }
    setDark(!dark);
  };
  return <button className="themeBtn" onClick={toggle} aria-label="Toggle dark mode">{dark ? "☀ Light" : "☾ Dark"}</button>;
}
