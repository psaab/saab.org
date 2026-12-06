import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG } from "@/lib/catalog";
import TestClient from "./TestClient";

export function generateStaticParams() {
  return CATALOG.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const e = CATALOG.find((c) => c.id === id);
  return e ? { title: `${e.title} — saab.org`, description: e.desc } : { title: "Test not found — saab.org" };
}

export default async function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!CATALOG.some((c) => c.id === id)) return <main className="wrap"><h1>Test not found</h1><p><Link href="/">Back to all tests</Link></p></main>;
  return <TestClient id={id} />;
}
