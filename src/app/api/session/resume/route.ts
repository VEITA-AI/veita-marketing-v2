import { NextResponse } from "next/server";
import { readSession } from "@/lib/sessions";

export const runtime = "nodejs";

/**
 * Gives an applicant's browser its conversation back after a refresh.
 *
 * Returns the messages only. The id is unguessable and stays in that browser,
 * and is sent in the body so it doesn't end up in request logs.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    sessionId?: unknown;
  } | null;
  try {
    const session = await readSession(String(body?.sessionId ?? ""));
    if (!session)
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({
      messages: session.messages.map(({ role, content }) => ({
        role,
        content,
      })),
    });
  } catch (e) {
    console.error("Could not resume an intake session:", e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
