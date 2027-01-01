import { NextResponse } from "next/server";
import { briefName, briefPdf, currentFounderBrief } from "@/brief/brief";
import { downloadHeaders } from "@/lib/download";
import { briefReady } from "@/lib/interview";
import { readSession } from "@/lib/sessions";

export const runtime = "nodejs";
/** Writing a brief takes the agent a while. */
export const maxDuration = 120;

/**
 * Gives an applicant their starting brief as a PDF, writing it if needed.
 *
 * Like the other applicant routes, the session id in the body is the key. It
 * only ever returns the applicant's own brief, never the team's.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    sessionId?: unknown;
  } | null;
  try {
    const session = await readSession(String(body?.sessionId ?? ""));
    if (!session)
      return NextResponse.json(
        { error: "We couldn't find your intake session." },
        { status: 404 },
      );
    if (!briefReady(session.messages))
      return NextResponse.json(
        { error: "Your brief is ready to create once the interview is done." },
        { status: 409 },
      );
    const brief = await currentFounderBrief(session);
    const pdf = await briefPdf("founder", session, brief);
    return new Response(new Uint8Array(pdf), {
      headers: downloadHeaders(
        briefName("founder", session),
        "application/pdf",
      ),
    });
  } catch (e) {
    console.error("Could not create a starting brief:", e);
    return NextResponse.json(
      {
        error:
          "We couldn't create your brief just now. Your conversation is saved, so you can try again.",
      },
      { status: 503 },
    );
  }
}
