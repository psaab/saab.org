// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Math & Finance Tools — saab.org", description: "A fraction calculator with step-by-step solutions and a loan amortization schedule." };

export default function ToolsLayout({ children }: { children: ReactNode }) { return children; }
