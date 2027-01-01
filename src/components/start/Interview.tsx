"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { briefReady } from "@/lib/interview";
import { CONTACT_EMAIL } from "@/lib/site";
import type { ChatMessage } from "./data";
import { StartingBrief } from "./StartingBrief";
import { Bubble } from "./ui";

const UNAVAILABLE = `Kyndred isn't available right now. Your intake answers are saved. You can try again, or email us at ${CONTACT_EMAIL}.`;

/**
 * Sends one message and streams the reply, appending deltas to the last
 * assistant message as they arrive. An empty message opens the interview.
 */
async function streamReply(
  sessionId: string,
  message: string,
  onDelta: (full: string) => void,
): Promise<void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, message }),
  }).catch(() => null);

  if (!response?.ok || !response.body) {
    const detail = await response?.json().catch(() => null);
    throw new Error(detail?.error ?? UNAVAILABLE);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";

  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new Error(UNAVAILABLE);
    });
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline: number;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);
      if (!line || line.startsWith(":") || !line.startsWith("data: ")) continue;

      const payload = line.slice(6).trim();
      if (payload === "[DONE]") return;

      const parsed = JSON.parse(payload) as { text?: string; error?: string };
      if (parsed.error) throw new Error(parsed.error);
      if (parsed.text) {
        text += parsed.text;
        onDelta(text);
      }
    }
  }

  // The connection dropped before the reply was finished.
  throw new Error(UNAVAILABLE);
}

/**
 * The conversation so far. Empty for an interview that hasn't opened yet, and
 * null when the session is gone.
 */
async function loadMessages(sessionId: string): Promise<ChatMessage[] | null> {
  const res = await fetch("/api/session/resume", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  }).catch(() => null);
  if (res?.status === 404) return null;
  const data = await res?.json().catch(() => null);
  if (!res?.ok || !data) throw new Error(UNAVAILABLE);
  return data.messages;
}

export function Interview({
  sessionId,
  onStartOver,
}: {
  sessionId: string;
  onStartOver: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  const exchange = useCallback(
    async (before: ChatMessage[], text: string) => {
      const shown: ChatMessage[] = text
        ? [...before, { role: "user", content: text }]
        : before;
      setMessages(shown);
      setThinking(true);
      setError(null);
      try {
        await streamReply(sessionId, text, (full) =>
          setMessages([...shown, { role: "assistant", content: full }]),
        );
      } catch (e) {
        // Nothing from a failed turn is saved, so take it off the screen and
        // give the applicant their words back to send again.
        setMessages(before);
        setDraft(text);
        setError((e as Error).message);
      } finally {
        setThinking(false);
      }
    },
    [sessionId],
  );

  /** Picks up the saved conversation, or opens it when there isn't one yet. */
  const open = useCallback(async () => {
    setThinking(true);
    setError(null);
    try {
      const earlier = await loadMessages(sessionId);
      if (!earlier) return onStartOver();
      if (earlier.length === 0) return await exchange([], "");
      setMessages(earlier);
    } catch (e) {
      setError((e as Error).message);
    }
    setThinking(false);
  }, [sessionId, exchange, onStartOver]);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    open();
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, thinking, error]);

  const ready = messages.length > 0;

  function send() {
    const text = draft.trim();
    if (!text || thinking || !ready) return;
    setDraft("");
    exchange(messages, text);
  }

  // Shown once a reply is complete. A later reply leaves it where it is.
  const showBrief = briefReady(thinking ? messages.slice(0, -1) : messages);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={scrollRef}
        className="scrollbar-thin flex-1 overflow-y-auto px-8 py-8 max-md:px-5"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.map((msg, i) => (
            <Bubble key={i} msg={msg} />
          ))}
          {thinking && (
            <div className="pl-12 text-[12px] text-[var(--muted-fg)]">
              Kyndred is thinking…
            </div>
          )}
          {showBrief && (
            <StartingBrief
              sessionId={sessionId}
              messageCount={messages.length}
              busy={thinking}
            />
          )}
          {error && (
            <div
              role="alert"
              className="px-4 py-2.5 text-[12.5px]"
              style={{
                background: "rgba(228, 0, 20, 0.08)",
                border: "1px solid rgba(228, 0, 20, 0.28)",
                color: "#ff8a94",
              }}
            >
              {error}
              {!ready && (
                <button onClick={open} className="ml-2 underline">
                  Try again
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[var(--border)] px-8 pb-6 pt-3 max-md:px-5">
        <div className="mx-auto max-w-3xl">
          <p className="mb-3 text-[12px] leading-relaxed text-[var(--muted-fg)]">
            Your conversation is saved after each reply. Close this page when
            you&apos;re done, and the Veita team will follow up by email. You
            can come back to it in this browser for 7 days.{" "}
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Clear this conversation from this browser? The Veita team keeps what you've already sent.",
                  )
                )
                  onStartOver();
              }}
              className="underline"
            >
              Clear it from this browser
            </button>
          </p>
          <div className="flex items-end gap-2 border border-[var(--border)] bg-[var(--surface)] px-3 py-2 transition-colors focus-within:border-[var(--border-active)]">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={4000}
              aria-label="Your reply"
              placeholder="Reply to Kyndred…"
              className="max-h-32 flex-1 resize-none bg-transparent py-1.5 text-[14px] text-[var(--foreground)] outline-none placeholder:text-[var(--muted-fg)]"
            />
            <button
              onClick={send}
              disabled={!draft.trim() || thinking || !ready}
              aria-label="Send"
              className="flex h-9 w-9 items-center justify-center bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
