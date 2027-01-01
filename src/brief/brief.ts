import "server-only";
import type { Session, StoredBrief } from "@/lib/session-types";
import { readBrief, saveBrief } from "@/lib/sessions";
import type { FounderContent, Kind, TeamContent } from "./content";
import { founderPdf, teamPdf } from "./pdf";
import { writeBrief } from "./write";

/**
 * The words of a brief are stored and the PDF is made from them each time, so
 * the applicant and the team always download the same thing.
 */

/** Writes a brief from everything in the session so far, and keeps it. */
export async function createBrief(
  kind: Kind,
  session: Session,
): Promise<StoredBrief> {
  const brief: StoredBrief = {
    at: new Date().toISOString(),
    messages: session.messages.length,
    content: await writeBrief(kind, session),
  };
  await saveBrief(session.id, kind, brief);
  return brief;
}

/** The applicant's brief, written again only when the conversation moved on. */
export async function currentFounderBrief(
  session: Session,
): Promise<StoredBrief> {
  const kept = await readBrief(session.id, "founder");
  return kept && kept.messages >= session.messages.length
    ? kept
    : createBrief("founder", session);
}

export const briefPdf = (kind: Kind, session: Session, brief: StoredBrief) =>
  kind === "founder"
    ? founderPdf(session, brief.content as FounderContent, brief.at)
    : teamPdf(session, brief.content as TeamContent, brief.at);

export const briefName = (kind: Kind, session: Session) =>
  `${
    (session.company || "Veita")
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .trim()
      .slice(0, 60) || "Veita"
  } ${kind === "founder" ? "starting" : "team"} brief.pdf`;
