// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Review — saab.org", description: "Missed problems come back here, spaced out, with mixed review of the skills already practiced." };

export default function ReviewLayout({ children }: { children: ReactNode }) { return children; }
