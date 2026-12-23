// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Progress report — saab.org", description: "A printable progress report from this browser's practice." };

export default function ProgressReportLayout({ children }: { children: ReactNode }) { return children; }
