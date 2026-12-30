"use client";

import { useCallback, useEffect, useState } from "react";
import { STEPS, type StepKey } from "./data";
import { GetStarted, type Draft, type IntakeResult } from "./GetStarted";
import { Interview } from "./Interview";
import { forget, keep, loadSaved } from "./saved";
import { AppHeader, Sidebar } from "./Shell";

/**
 * Form, then interview, in one direction. There is no way back to the form once
 * the interview opens, so nothing can wipe the conversation or save twice.
 */
export function StartFlow() {
  const [step, setStep] = useState<StepKey>("you");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  /** False until this browser's saved place has been read. */
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const saved = loadSaved();
    if (saved && "sessionId" in saved) {
      setSessionId(saved.sessionId);
      setStep("interview");
    } else if (saved) setDraft(saved.draft);
    setLoaded(true);
  }, []);

  /** Saves the answers. Null when they weren't saved, and the form says so. */
  async function save(result: IntakeResult): Promise<string | null> {
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result),
      });
      const { id } = (await res.json()) as { id?: string };
      return res.ok && id ? id : null;
    } catch {
      return null;
    }
  }

  function begin(id: string) {
    keep({ sessionId: id });
    setSessionId(id);
    setStep("interview");
  }

  const startOver = useCallback(() => {
    forget();
    window.location.reload();
  }, []);

  const activeIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      <AppHeader activeIndex={activeIndex} />
      <div className="flex min-h-0 flex-1">
        <Sidebar activeIndex={activeIndex} />
        <main className="min-h-0 min-w-0 flex-1">
          {!loaded ? null : sessionId ? (
            <Interview sessionId={sessionId} onStartOver={startOver} />
          ) : (
            <GetStarted
              initial={draft}
              onStep={setStep}
              onSave={save}
              onBegin={begin}
              onStartOver={startOver}
            />
          )}
        </main>
      </div>
    </div>
  );
}
