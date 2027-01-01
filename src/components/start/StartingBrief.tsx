"use client";

import { useState } from "react";

const FAILED =
  "We couldn't create your brief just now. Your conversation is saved, so you can try again.";

/**
 * Lets an applicant make and download their starting brief. Anything said after
 * it was made counts as a correction, so the button then offers a new one.
 */
export function StartingBrief({
  sessionId,
  messageCount,
  busy,
}: {
  sessionId: string;
  messageCount: number;
  /** A reply is on its way, so the conversation isn't settled. */
  busy: boolean;
}) {
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{
    url: string;
    name: string;
    messages: number;
  } | null>(null);
  const current = made?.messages === messageCount;

  async function create() {
    setWriting(true);
    setError(null);
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw new Error(detail?.error ?? FAILED);
      }
      const name = decodeURIComponent(
        res.headers.get("content-disposition")?.split("''")[1] ??
          "Starting brief.pdf",
      );
      const url = URL.createObjectURL(await res.blob());
      setMade({ url, name, messages: messageCount });
      // Some phones ignore this. The link that now shows works everywhere.
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
    } catch (e) {
      setError(e instanceof TypeError ? FAILED : (e as Error).message);
    } finally {
      setWriting(false);
    }
  }

  const button =
    "inline-flex h-10 items-center self-start px-5 font-mono text-[10.5px] uppercase tracking-[0.16em] disabled:opacity-60";
  const style = { background: "var(--ember)", color: "var(--navy-deep)" };

  return (
    <div
      className="ml-11 flex flex-col gap-3 p-5"
      style={{
        background: "var(--surface)",
        borderLeft: "2px solid var(--border-active)",
      }}
    >
      <h2 className="font-display text-[19px] leading-tight">
        Your starting brief
      </h2>
      <p className="text-[13.5px] leading-relaxed text-[var(--body-fg)]">
        A two-page PDF of what you told us, yours to keep. The Veita team can
        see it too. If anything in the recap is wrong, tell Kyndred first.
      </p>
      {current ? (
        <a
          href={made.url}
          download={made.name}
          className={button}
          style={style}
        >
          Download my starting brief
        </a>
      ) : (
        <button
          onClick={create}
          disabled={writing || busy}
          className={button}
          style={style}
        >
          {writing
            ? "Writing your brief…"
            : made
              ? "Update my starting brief"
              : "Create my starting brief"}
        </button>
      )}
      <p
        role="status"
        className="text-[12px] text-[var(--muted-fg)] empty:hidden"
      >
        {writing &&
          "This can take a minute or two. Please keep this page open."}
      </p>
      {error && (
        <p role="alert" className="text-[12.5px]" style={{ color: "#ff8a94" }}>
          {error}
        </p>
      )}
    </div>
  );
}
