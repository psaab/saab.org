// The page is a client component, so its tab title lives here.
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Progress — saab.org", description: "Scores, skills, streaks and milestones, kept in this browser." };

export default function ProgressLayout({ children }: { children: ReactNode }) { return children; }
