import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  readBrief,
  readSession,
  verifyAdminToken,
} from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!verifyAdminToken(token)) {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  }
  const { id } = await params;
  const made = async (kind: "founder" | "team") => {
    const brief = await readBrief(id, kind);
    return brief && { at: brief.at, messages: brief.messages };
  };
  const found = await Promise.all([
    readSession(id),
    made("founder"),
    made("team"),
  ]).catch((e) => {
    console.error("Could not read a founder session:", e);
    return undefined;
  });
  if (!found) {
    return NextResponse.json(
      { error: "Couldn't reach the session store." },
      { status: 502 }
    );
  }
  const [session, founder, team] = found;
  if (!session) {
    return NextResponse.json({ error: "No such session." }, { status: 404 });
  }
  return NextResponse.json({ session, briefs: { founder, team } });
}
