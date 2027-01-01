import "server-only";
import { Storage, type File } from "@google-cloud/storage";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { googleCredentials, googleProject } from "./google";
import type {
  Session,
  SessionSummary,
  StoredBrief,
  StoredFile,
  StoredMessage,
} from "./session-types";

export type { Session, SessionSummary, StoredMessage } from "./session-types";

/**
 * Where founder conversations are kept.
 *
 * One JSON object per session in a private Cloud Storage bucket, authenticated
 * the same way as the agent. Uploaded files sit beside them, in a folder named
 * after the session. Object storage rather than a database
 * because the write volume is a handful of sessions, the shape is a document,
 * there is no query surface beyond "list" and "read one", and the whole archive
 * can be downloaded or handed to Saga without an export step.
 *
 * The bucket has uniform bucket-level access and public access prevention
 * enforced — this holds names, emails and business plans.
 */

const BUCKET = process.env.SESSIONS_BUCKET ?? "veita-marketing-sessions";
const PREFIX = "sessions/";

/** Configured only when a project is available; the site works without it. */
export function sessionsEnabled(): boolean {
  return !!googleProject();
}

let cached: Storage | null = null;
function storage(): Storage {
  if (!cached) {
    cached = new Storage({
      projectId: googleProject(),
      credentials: googleCredentials(),
    });
  }
  return cached;
}

const file = (id: string) =>
  storage().bucket(BUCKET).file(`${PREFIX}${id}.json`);

/** Ids are unguessable: the id alone authorises appending to a session. */
export function newSessionId(): string {
  return randomUUID();
}

export async function createSession(
  input: Omit<Session, "id" | "createdAt" | "updatedAt" | "messages">,
): Promise<Session> {
  const now = new Date().toISOString();
  const session: Session = {
    ...input,
    id: newSessionId(),
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  await file(session.id).save(JSON.stringify(session, null, 2), {
    contentType: "application/json",
    resumable: false,
  });
  return session;
}

const SESSION_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Null when there is no such session. Throws when storage can't be reached. */
export async function readSession(id: string): Promise<Session | null> {
  if (!SESSION_ID.test(id)) return null;
  try {
    const [buf] = await file(id).download();
    return JSON.parse(buf.toString()) as Session;
  } catch (e) {
    if ((e as { code?: unknown }).code === 404) return null;
    throw e;
  }
}

/**
 * Appends turns to a session. Read-modify-write is safe here because a session
 * is a single conversation with one writer, and turns are strictly sequential.
 */
export async function appendMessages(
  id: string,
  messages: StoredMessage[],
): Promise<void> {
  const session = await readSession(id);
  if (!session) throw new Error(`Session ${id} no longer exists.`);
  session.messages.push(...messages);
  session.updatedAt = new Date().toISOString();
  await file(id).save(JSON.stringify(session, null, 2), {
    contentType: "application/json",
    resumable: false,
  });
}

/** Where an uploaded file is kept. Null when either id isn't one of ours. */
export function uploadedFile(sessionId: string, fileId: string): File | null {
  if (!SESSION_ID.test(sessionId) || !SESSION_ID.test(fileId)) return null;
  return storage().bucket(BUCKET).file(`uploads/${sessionId}/${fileId}`);
}

/** Adds a file to a session, or updates it when it is already there. */
export const recordFile = (id: string, entry: StoredFile) =>
  updateFiles(id, (files) => [
    ...files.filter((f) => f.id !== entry.id),
    entry,
  ]);

/** Takes a file off a session and deletes it. */
export async function removeFile(id: string, fileId: string): Promise<void> {
  await updateFiles(id, (files) => files.filter((f) => f.id !== fileId));
  await uploadedFile(id, fileId)?.delete({ ignoreNotFound: true });
}

async function updateFiles(
  id: string,
  change: (files: StoredFile[]) => StoredFile[],
): Promise<void> {
  const session = await readSession(id);
  if (!session) throw new Error(`Session ${id} no longer exists.`);
  session.files = change(session.files ?? []);
  session.updatedAt = new Date().toISOString();
  await file(id).save(JSON.stringify(session, null, 2), {
    contentType: "application/json",
    resumable: false,
  });
}

const briefFile = (id: string, kind: "founder" | "team") =>
  storage().bucket(BUCKET).file(`briefs/${id}/${kind}.json`);

/** Null when it hasn't been written yet. */
export async function readBrief(
  id: string,
  kind: "founder" | "team"
): Promise<StoredBrief | null> {
  if (!SESSION_ID.test(id)) return null;
  try {
    const [buf] = await briefFile(id, kind).download();
    return JSON.parse(buf.toString()) as StoredBrief;
  } catch (e) {
    if ((e as { code?: unknown }).code === 404) return null;
    throw e;
  }
}

export async function saveBrief(
  id: string,
  kind: "founder" | "team",
  brief: StoredBrief
): Promise<void> {
  await briefFile(id, kind).save(JSON.stringify(brief, null, 2), {
    contentType: "application/json",
    resumable: false,
  });
}

export async function listSessions(): Promise<SessionSummary[]> {
  const [files] = await storage().bucket(BUCKET).getFiles({ prefix: PREFIX });
  const sessions = await Promise.all(
    files.map(async (f) => {
      try {
        const [buf] = await f.download();
        const s = JSON.parse(buf.toString()) as Session;
        return {
          id: s.id,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          name: s.name,
          email: s.email,
          company: s.company,
          track: s.track,
          messageCount: s.messages?.length ?? 0,
        };
      } catch {
        return null;
      }
    }),
  );
  return sessions
    .filter((s): s is SessionSummary => s !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/* ---- Admin auth -----------------------------------------------------------
 * A signed, expiring token in an httpOnly cookie. The passcode is the HMAC key,
 * so changing it invalidates every existing session. Enough for a gate over an
 * internal dashboard; not a user system.
 * ------------------------------------------------------------------------ */

export const ADMIN_COOKIE = "veita_admin";
export const ADMIN_TTL_SECONDS = 12 * 60 * 60;

const TOKEN_TTL_MS = ADMIN_TTL_SECONDS * 1000;

export function issueAdminToken(passcode: string): string {
  const expires = Date.now() + TOKEN_TTL_MS;
  const sig = createHmac("sha256", passcode)
    .update(String(expires))
    .digest("hex");
  return `${expires}.${sig}`;
}

export function verifyAdminToken(token: string | undefined): boolean {
  const passcode = process.env.ADMIN_PASSCODE;
  if (!passcode || !token) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig) return false;
  if (Number(expires) < Date.now()) return false;
  const expected = createHmac("sha256", passcode).update(expires).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
