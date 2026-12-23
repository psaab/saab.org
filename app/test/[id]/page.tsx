import type { Metadata } from "next";
import Link from "@/components/Link";
import { CATALOG } from "@/lib/catalog";
import TestClient from "./TestClient";
import { samplesOf } from "@/lib/samples";
import Tr from "@/components/Tr";
import "../../kid.css";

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
  if (!CATALOG.some((c) => c.id === id)) return <main className="wrap"><h1><Tr>Test not found</Tr></h1><p><Link href="/"><Tr>Back to all tests</Tr></Link></p></main>;
  // A few of its problems, made now so that they are in the page as served (lib/samples.ts).
  return <TestClient id={id} samples={await samplesOf(id)} />;
}
