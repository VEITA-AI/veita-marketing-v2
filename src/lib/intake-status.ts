import "server-only";
import { resolveProvider } from "./provider";
import { sessionsEnabled } from "./sessions";

/**
 * Intake needs somewhere to save answers and an agent to run the interview.
 * Without both, /start says it is paused instead of letting someone fill in a
 * form that goes nowhere.
 *
 * This checks configuration only. An outage while someone is using the page is
 * handled where it happens.
 */
export function intakeReady(): boolean {
  return sessionsEnabled() && resolveProvider() !== null;
}
