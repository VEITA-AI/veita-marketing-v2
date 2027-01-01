import "server-only";
import type { Session } from "./session-types";

/** The saved intake answers and file notes, as text for the agent. */
export function intakeAnswers(session: Session): string {
  const lines = [
    `Track: ${session.track === "existing" ? "Existing business (Transform)" : "New company (Origin)"}`,
    session.name && `Name: ${session.name}`,
    session.company && `Company: ${session.company}`,
    session.oneLiner && `One-line description: ${session.oneLiner}`,
    session.links.length &&
      `Links given (you cannot open these): ${session.links.join(", ")}`,
  ].filter(Boolean);

  for (const [key, value] of Object.entries(session.context ?? {})) {
    if (!value) continue;
    if (typeof value === "object") {
      const entries = Object.entries(value as Record<string, string>)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`);
      if (entries.length) lines.push(`${key}: ${entries.join("; ")}`);
    } else {
      lines.push(`${key}: ${String(value)}`);
    }
  }

  for (const f of session.files ?? [])
    lines.push(
      f.notes
        ? `\nNotes on the uploaded file "${f.name}":\n${f.notes}`
        : `\nUploaded file "${f.name}": saved for the Veita team, but it could not be read for you.`,
    );

  return `What the applicant wrote during intake:\n${lines.join("\n")}`;
}
