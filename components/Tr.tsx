"use client";
// A line of the interface in the page's language, for server components (the layout).
import { useT } from "@/lib/lang";

export default function Tr({ children }: { children: string }) {
  return <>{useT().t(children)}</>;
}
