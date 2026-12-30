import { NextResponse } from "next/server";
import { takeNotes } from "@/lib/file-notes";
import { contentMatches } from "@/lib/file-text";
import {
  extensionOf,
  FILE_TYPES,
  fileProblem,
  MAX_FILES,
} from "@/lib/intake-files";
import type { StoredFile } from "@/lib/session-types";
import { readSession, recordFile, uploadedFile } from "@/lib/sessions";

export const runtime = "nodejs";
/** Reading a long PDF takes a while. */
export const maxDuration = 120;

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/**
 * Checks a finished upload, adds it to the session, and has the agent read it.
 *
 * Safe to call again for the same file. A file that can't be read is still kept
 * for the team, and that isn't an error.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const sessionId = String(body?.sessionId ?? "");
  const fileId = String(body?.fileId ?? "");

  try {
    const session = await readSession(sessionId);
    const file = uploadedFile(sessionId, fileId);
    if (!session || !file)
      return fail("We couldn't find your intake session.", 404);
    const known = session.files?.find((f) => f.id === fileId);
    if (known?.notes) return NextResponse.json({ read: true });
    if (session.messages.length > 0)
      return fail("The interview has already started.", 409);
    if (!known && (session.files?.length ?? 0) >= MAX_FILES)
      return fail(`You can add up to ${MAX_FILES} files.`, 409);

    const [meta] = await file.getMetadata();
    const name = String(meta.metadata?.name ?? "");
    const size = Number(meta.size);
    const ext = extensionOf(name);

    // What arrived is checked, not what the browser said it would send.
    let problem = fileProblem(name, size);
    let data: Buffer | null = null;
    if (!problem) {
      [data] = await file.download();
      if (!contentMatches(ext, data))
        problem = `${name} doesn't look like a .${ext} file.`;
    }
    if (problem || !data) {
      await file.delete({ ignoreNotFound: true });
      return fail(problem ?? "That file couldn't be uploaded.", 400);
    }

    const entry: StoredFile = {
      id: fileId,
      name,
      type: FILE_TYPES[ext],
      size,
      at: new Date().toISOString(),
      notes: null,
    };
    // Recorded first, so the team has the file even if reading it fails.
    await recordFile(sessionId, entry);
    const notes = await takeNotes(ext, entry.type, data);
    if (notes) await recordFile(sessionId, { ...entry, notes });
    return NextResponse.json({ read: !!notes });
  } catch (e) {
    if ((e as { code?: unknown }).code === 404)
      return fail("That file didn't finish uploading.", 404);
    console.error("Could not finish an upload:", e);
    return fail("That file couldn't be uploaded.", 503);
  }
}
