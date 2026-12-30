import type { Metadata } from "next";
import { IntakePaused } from "@/components/start/IntakePaused";
import { StartFlow } from "@/components/start/StartFlow";
import { intakeReady } from "@/lib/intake-status";

export const metadata: Metadata = {
  title: "Get started | Veita",
  description:
    "Tell us about your plan or your business to prepare for a live discussion with the Veita team.",
};

// Read per request, so connecting or disconnecting the agent takes effect
// without this page being stuck with an answer from build time.
export const dynamic = "force-dynamic";

export default function StartPage() {
  return intakeReady() ? <StartFlow /> : <IntakePaused />;
}
