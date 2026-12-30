import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, readSession, verifyAdminToken } from "@/lib/sessions";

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
  const session = await readSession(id).catch((e) => {
    console.error("Could not read a founder session:", e);
    return undefined;
  });
  if (session === undefined) {
    return NextResponse.json(
      { error: "Couldn't reach the session store." },
      { status: 502 }
    );
  }
  if (!session) {
    return NextResponse.json({ error: "No such session." }, { status: 404 });
  }
  return NextResponse.json({ session });
}
