import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { briefName, briefPdf, createBrief } from "@/brief/brief";
import { downloadHeaders } from "@/lib/download";
import {
  ADMIN_COOKIE,
  readBrief,
  readSession,
  verifyAdminToken,
} from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Params = { params: Promise<{ id: string; kind: string }> };

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });
const signedIn = async () =>
  verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);

/** Downloads a brief that has already been written. */
export async function GET(_request: Request, { params }: Params) {
  if (!(await signedIn())) return fail("Not authorised.", 401);
  const { id, kind } = await params;
  if (kind !== "founder" && kind !== "team") return fail("No such brief.", 404);
  try {
    const session = await readSession(id);
    const brief = session && (await readBrief(id, kind));
    if (!brief) return fail("No such brief.", 404);
    const pdf = await briefPdf(kind, session, brief);
    return new Response(new Uint8Array(pdf), {
      headers: downloadHeaders(briefName(kind, session), "application/pdf"),
    });
  } catch (e) {
    console.error("Could not download a brief:", e);
    return fail("Couldn't open that brief.", 502);
  }
}

/** Writes the team brief, or writes it again. The applicant's is theirs to ask for. */
export async function POST(_request: Request, { params }: Params) {
  if (!(await signedIn())) return fail("Not authorised.", 401);
  const { id, kind } = await params;
  if (kind !== "team") return fail("No such brief.", 404);
  try {
    const session = await readSession(id);
    if (!session) return fail("No such session.", 404);
    const { at, messages } = await createBrief("team", session);
    return NextResponse.json({ at, messages });
  } catch (e) {
    console.error("Could not create a team brief:", e);
    return fail("Couldn't create the brief. Please try again.", 503);
  }
}
