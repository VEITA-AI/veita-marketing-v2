/** The shape of a founder session, shared by the store and the dashboard. */

export type StoredMessage = {
  role: "user" | "assistant";
  content: string;
  at: string;
};

/** An uploaded file. The file itself is in the bucket, under the session's id. */
export type StoredFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  at: string;
  /** What Kyndred took from it. Null when it couldn't be read. */
  notes: string | null;
};

export type Session = {
  id: string;
  createdAt: string;
  updatedAt: string;
  track: string;
  name: string;
  email: string;
  company: string;
  oneLiner: string;
  context: Record<string, unknown>;
  /** File names only, from before uploads worked. */
  documents: string[];
  /** Missing on sessions from before uploads worked. */
  files?: StoredFile[];
  links: string[];
  messages: StoredMessage[];
};

/** A written brief. Kept apart from the session, so writing one can't clash with a reply. */
export type StoredBrief = {
  at: string;
  /** How many messages it was written from. More since means it is behind. */
  messages: number;
  content: unknown;
};

export type SessionSummary = Pick<
  Session,
  "id" | "createdAt" | "updatedAt" | "name" | "email" | "company" | "track"
> & { messageCount: number };
