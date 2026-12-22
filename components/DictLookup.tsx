"use client";
// "Look it up": the word's entry in the site's dictionary (Webster 1913, the original
// saab.org dictionary), loaded only when asked — often with an example ("as, …").
import { useState } from "react";
import { lookUpDictionary } from "@/lib/dictionary";
import { useT } from "@/lib/lang";

export default function DictLookup({ word }: { word: string }) {
  const { t } = useT();
  const [entry, setEntry] = useState<null | "loading" | "none" | string>(null);
  if (entry === null) return (
    <button type="button" className="link small" onClick={async () => {
      setEntry("loading");
      try { setEntry((await lookUpDictionary([word])).get(word.toLowerCase()) ?? "none"); } catch { setEntry("none"); }
    }}>{t("Look up “{word}” in Webster’s (1913)", { word })}</button>
  );
  if (entry === "loading") return <p className="muted small">{t("Looking up “{word}”…", { word })}</p>;
  if (entry === "none") return <p className="muted small">{t("“{word}” isn’t in the 1913 dictionary.", { word })}</p>;
  const text = entry.length > 600 ? entry.slice(0, 600).replace(/\s+\S*$/, "") + " …" : entry;
  return <blockquote className="dictEntry"><strong>{word}</strong>: {text} <span className="muted small">{t("— Webster’s (1913)")}</span></blockquote>;
}
