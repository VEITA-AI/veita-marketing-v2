"use client";

import { useState } from "react";
import { STEPS, type StepKey } from "./data";
import { GetStarted, type IntakeResult } from "./GetStarted";
import { Interview } from "./Interview";
import { AppHeader, Sidebar } from "./Shell";

/**
 * Form, then interview, in one direction. There is no way back to the form once
 * the answers are saved, so nothing can wipe the conversation or save twice.
 */
export function StartFlow() {
  const [step, setStep] = useState<StepKey>("you");
  const [sessionId, setSessionId] = useState<string | null>(null);

  /** Returns false when the answers weren't saved, and the form says so. */
  async function save(result: IntakeResult): Promise<boolean> {
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result),
      });
      const { id } = (await res.json()) as { id?: string };
      if (!res.ok || !id) return false;
      setSessionId(id);
      setStep("interview");
      return true;
    } catch {
      return false;
    }
  }

  const activeIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      <AppHeader activeIndex={activeIndex} />
      <div className="flex min-h-0 flex-1">
        <Sidebar activeIndex={activeIndex} />
        <main className="min-h-0 min-w-0 flex-1">
          {sessionId ? (
            <Interview sessionId={sessionId} />
          ) : (
            <GetStarted onStep={setStep} onComplete={save} />
          )}
        </main>
      </div>
    </div>
  );
}
