// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Problem log — saab.org", description: "Every problem answered in a recorded run, by day, with its answer and solution." };

export default function ProgressLogLayout({ children }: { children: ReactNode }) { return children; }
