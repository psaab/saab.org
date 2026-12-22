// About saab.org: where the tests came from (Elias Saab) and what this site is.
import type { Metadata } from "next";
import AboutText from "@/components/AboutText";

export const metadata: Metadata = { title: "About — saab.org", description: "saab.org was created by Elias Saab, PhD, Professor Emeritus of Mathematics at the University of Missouri." };

export default function About() {
  return <AboutText />;
}
