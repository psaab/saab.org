"use client";
// A row of symbol keys under a typed answer, on touch screens only (see
// lib/keys.ts). A key inserts its symbol at the caret of the answer box that
// last had focus; pressing a key does not take focus, so the phone keyboard
// stays up.
import { useEffect, useState } from "react";
import { KEY_LABEL } from "@/lib/keys";
import { useT } from "@/lib/lang";

const setNative = Object.getOwnPropertyDescriptor(typeof HTMLInputElement !== "undefined" ? HTMLInputElement.prototype : {}, "value")?.set;

export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(any-pointer: coarse)");
    const on = () => setCoarse(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return coarse;
}

export default function SymbolBar({ keys, target }: { keys: string[]; target: () => HTMLInputElement | null }) {
  const { t } = useT();
  if (!keys.length) return null;
  const insert = (k: string) => {
    const el = target();
    if (!el || el.disabled) return;
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    const v = el.value.slice(0, a) + k + el.value.slice(b);
    // A React-controlled input: set the DOM value and fire "input" so onChange sees it.
    setNative?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
    requestAnimationFrame(() => el.setSelectionRange(a + k.length, a + k.length));
  };
  return (
    <div className="symbolBar" role="group" aria-label={t("Math symbols")}>
      {keys.map((k) => {
        const [text, name] = KEY_LABEL[k] ?? [k, k];
        return (
          <button key={k} type="button" aria-label={t(name)} title={t(name)}
            onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(k)}>{text === "space" ? t("space") : text}</button>
        );
      })}
    </div>
  );
}
