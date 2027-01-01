import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  extensionOf,
  FILE_TYPES,
  fileProblem,
  MAX_FILES,
} from "@/lib/intake-files";
import { readSession, removeFile, uploadedFile } from "@/lib/sessions";

export const runtime = "nodejs";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/**
 * Opens an upload and returns a one-off address the browser sends the file to.
 *
 * The file goes straight to the private bucket, because Vercel refuses request
 * bodies over 4.5 MB. The address works for this one file only and gives no way
 * to read anything. /api/files/complete then checks what arrived.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const sessionId = String(body?.sessionId ?? "");
  const name = String(body?.name ?? "")
    .replace(/[\u0000-\u001f\u007f/\\]/g, "")
    .trim()
    .slice(-150);
  const size = Number(body?.size);
  if (!name || !Number.isInteger(size) || size < 0)
    return fail("That file couldn't be uploaded.", 400);
  const problem = fileProblem(name, size);
  if (problem) return fail(problem, 400);

  try {
    const session = await readSession(sessionId);
    if (!session) return fail("We couldn't find your intake session.", 404);
    // Files belong to the form. Once the interview opens, that part is closed.
    if (session.messages.length > 0)
      return fail("The interview has already started.", 409);
    if ((session.files?.length ?? 0) >= MAX_FILES)
      return fail(`You can add up to ${MAX_FILES} files.`, 409);

    const fileId = randomUUID();
    const [uploadUrl] = await uploadedFile(
      sessionId,
      fileId
    )!.createResumableUpload({
      origin: request.headers.get("origin") ?? undefined,
      metadata: {
        contentType: FILE_TYPES[extensionOf(name)],
        contentLength: size,
        metadata: { name },
      },
    });
    return NextResponse.json({ fileId, uploadUrl });
  } catch (e) {
    console.error("Could not open an upload:", e);
    return fail("That file couldn't be uploaded.", 503);
  }
}

/** Removes a file the applicant decided not to send after all. */
export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const sessionId = String(body?.sessionId ?? "");
  try {
    const session = await readSession(sessionId);
    if (!session) return fail("We couldn't find your intake session.", 404);
    if (session.messages.length > 0)
      return fail("The interview has already started.", 409);
    await removeFile(sessionId, String(body?.fileId ?? ""));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("Could not remove an upload:", e);
    return fail("That file couldn't be removed.", 503);
  }
}
