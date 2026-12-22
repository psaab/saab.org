"use client";
// The language of the page (docs/I18N.md): English, or the Elementary tests in French, Spanish
// or Arabic. Loads the phrase book the cookie asks for when the page opens.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LANGS, LANG_NAME, asLang, type Lang } from "@/lib/i18n";
import { bootLang, chosenLang, setLang, useT } from "@/lib/lang";

export default function LangPicker() {
  const { lang, t } = useT();
  const path = usePathname();
  // The menu shows what was chosen, even on a page that is English only (lib/i18n.ts pageLang).
  const [chosen, setChosen] = useState<Lang>("en");
  useEffect(() => { bootLang(path); setChosen(chosenLang()); }, [path, lang]);
  return (
    <label className="langPick">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
      <select value={chosen} aria-label={t("Language")} onChange={(e) => { const l = asLang(e.target.value); setChosen(l); void setLang(l); }}>
        {LANGS.map((l) => <option key={l} value={l} lang={l}>{LANG_NAME[l]}</option>)}
      </select>
    </label>
  );
}
