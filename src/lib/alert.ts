import "server-only";
import type { Session } from "./session-types";

/**
 * Tells the team someone has completed intake, through a Slack incoming
 * webhook. Names the company only. Contact details and answers stay in /admin.
 */
export async function alertTeam(session: Session): Promise<void> {
  const url = process.env.INTAKE_ALERT_WEBHOOK;
  if (!url) {
    console.warn("INTAKE_ALERT_WEBHOOK is not set, so nobody was alerted.");
    return;
  }
  const track = session.track === "existing" ? "existing business" : "startup";
  // Slack reads <, > and & as markup.
  const company = session.company
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `New intake: ${company} (${track}). Read it at https://veita.ai/admin`,
      }),
    });
    if (!res.ok) console.error("Intake alert was refused:", res.status);
  } catch (e) {
    console.error("Could not send the intake alert:", e);
  }
}
