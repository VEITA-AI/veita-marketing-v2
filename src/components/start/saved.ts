import type { Draft } from "./GetStarted";

/**
 * Where an applicant is, kept in their own browser so a refresh or a closed tab
 * doesn't lose it. The unsent form first, then only the id of the saved session.
 * Forgotten after seven days, or when they choose to start over.
 *
 * Browsers can refuse storage, in private windows for example. Intake then
 * works as normal but can't be resumed.
 */

const KEY = "veita-intake";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export type Saved = { draft: Draft } | { sessionId: string };

export function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { at, ...saved } = JSON.parse(raw) as Saved & { at: number };
    if (Date.now() - at < KEEP_MS) return saved as Saved;
    localStorage.removeItem(KEY);
  } catch {}
  return null;
}

export function keep(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...saved, at: Date.now() }));
  } catch {}
}

export function forget(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
