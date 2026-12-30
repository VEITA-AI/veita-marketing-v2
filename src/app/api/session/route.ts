import { after, NextResponse } from "next/server";
import { alertTeam } from "@/lib/alert";
import { createSession, sessionsEnabled } from "@/lib/sessions";

export const runtime = "nodejs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The whole intake as sent. Long answers fit; a pasted document doesn't. */
const MAX_BODY_CHARS = 50_000;

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

/**
 * Saves the intake answers and opens a session for the interview.
 *
 * Returns an id only when the answers are saved. Anything else is an error the
 * client shows, so nobody carries on believing Veita has their details.
 */
export async function POST(request: Request) {
  if (!sessionsEnabled()) {
    console.error("Intake can't be saved: GOOGLE_CLOUD_PROJECT is not set.");
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS)
    return NextResponse.json({ error: "too_long" }, { status: 413 });

  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    // Handled with the other invalid input below.
  }

  const name = text(body?.name);
  const email = text(body?.email);
  const company = text(body?.company);
  const track = text(body?.track);
  if (
    !name ||
    !company ||
    !EMAIL.test(email) ||
    (track !== "startup" && track !== "existing")
  )
    return NextResponse.json({ error: "invalid" }, { status: 400 });

  const context =
    body?.context && typeof body.context === "object"
      ? (body.context as Record<string, unknown>)
      : {};
  const links = Array.isArray(body?.links)
    ? body.links.filter((l): l is string => typeof l === "string")
    : [];

  try {
    const session = await createSession({
      track,
      name,
      email,
      company,
      oneLiner: text(body?.oneLiner),
      context,
      documents: [],
      files: [],
      links,
    });
    after(() => alertTeam(session));
    return NextResponse.json({ id: session.id });
  } catch (e) {
    console.error("Could not save an intake session:", e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
