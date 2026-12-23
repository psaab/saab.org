// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Worksheet Generator — saab.org", description: "Printable arithmetic worksheets with an answer key, or done online." };

export default function WorksheetLayout({ children }: { children: ReactNode }) { return children; }
