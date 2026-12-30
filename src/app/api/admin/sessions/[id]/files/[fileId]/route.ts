import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  readSession,
  uploadedFile,
  verifyAdminToken,
} from "@/lib/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Downloads one uploaded file. Always a download, never opened on the site. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> }
) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!verifyAdminToken(token))
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });

  const { id, fileId } = await params;
  try {
    const entry = (await readSession(id))?.files?.find((f) => f.id === fileId);
    const file = uploadedFile(id, fileId);
    if (!entry || !file || !(await file.exists())[0])
      return NextResponse.json({ error: "No such file." }, { status: 404 });
    return new Response(
      Readable.toWeb(file.createReadStream()) as ReadableStream,
      {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(entry.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  } catch (e) {
    console.error("Could not download an uploaded file:", e);
    return NextResponse.json(
      { error: "Couldn't reach the session store." },
      { status: 502 }
    );
  }
}
