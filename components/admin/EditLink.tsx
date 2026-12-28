"use client";
// "Edit this problem" beside an imported problem, for someone who has signed in to the web editor
// (/cms) in this browser. It only opens the editor there: saving still needs the token.
import { useEffect, useState } from "react";
import type { Problem } from "@/lib/problem";

export const EDITOR_FLAG = "saab-editor";
export default function EditLink({ p }: { p: Problem }) {
  const [on, setOn] = useState(false);
  useEffect(() => { try { setOn(localStorage.getItem(EDITOR_FLAG) === "1"); } catch { /* storage is off */ } }, []);
  if (!on || !p.at) return null;
  return <p className="small muted" lang="en" dir="ltr"><a href={`/cms#edit=${p.at.bank}/${p.at.id}/${p.at.v + 1}`} target="_blank" rel="opener">Edit this problem</a> <code>{p.at.bank} {p.at.id}</code></p>;
}
