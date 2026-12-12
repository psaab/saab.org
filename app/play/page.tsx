import type { Metadata } from "next";
import PlayApp from "@/components/play/PlayApp";
import "./play.css";

export const metadata: Metadata = {
  title: "Grade 3 daily practice — saab.org",
  description: "One button: about ten third-grade math problems picked for you, with hints, stars for every lesson and a review of what was missed. No account needed.",
};

export default function PlayPage() {
  return <PlayApp />;
}
