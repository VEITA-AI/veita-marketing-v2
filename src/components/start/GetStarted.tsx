"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, Link2, Rocket, X } from "lucide-react";
import {
  EXISTING_GREETING,
  STARTUP_GREETING,
  TRACK_PROMPT,
  type ChatMessage,
  type StepKey,
  type Track,
} from "./data";
import { CONTACT_EMAIL } from "@/lib/site";
import {
  Bubble,
  ChoiceCard,
  Field,
  FormBlock,
  PrimaryButton,
  SectionLabel,
  TextArea,
  TextInput,
} from "./ui";

type Stage =
  | "track"
  | "identity"
  | "company"
  | "operations"
  | "commercial"
  | "stack"
  | "challenges"
  | "links";

type BusinessContext = {
  years_operating?: string;
  employees?: string;
  annual_revenue?: string;
  profitability?: string;
  icp?: string;
  pricing_model?: string;
  acv?: string;
  tech_stack: Record<string, string>;
  challenges?: string;
  goals?: string;
};

export type IntakeResult = {
  track: Track;
  name: string;
  email: string;
  company: string;
  oneLiner: string;
  context: BusinessContext;
  links: string[];
};

const LINKS_PROMPT =
  "Add any links you'd like the team to see, such as your website or LinkedIn. We can't take files here yet. You can bring them to the live discussion.";

/** Which of the visible steps each form stage belongs to. */
const STAGE_STEP: Record<Stage, StepKey> = {
  track: "you",
  identity: "you",
  company: "business",
  operations: "business",
  commercial: "business",
  stack: "business",
  challenges: "business",
  links: "links",
};

export function GetStarted({
  onStep,
  onComplete,
}: {
  onStep: (step: StepKey) => void;
  /** Resolves to false when the answers could not be saved. */
  onComplete: (result: IntakeResult) => Promise<boolean>;
}) {
  const [stage, setStage] = useState<Stage>("track");
  const [track, setTrack] = useState<Track | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([TRACK_PROMPT]);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [context, setContext] = useState<BusinessContext>({ tech_stack: {} });
  const [linkDraft, setLinkDraft] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, stage, links, error]);

  useEffect(() => {
    onStep(STAGE_STEP[stage]);
  }, [stage, onStep]);

  function say(user: string, agent: string, next: Stage) {
    setError(null);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: user },
      { role: "assistant", content: agent },
    ]);
    setStage(next);
  }

  function chooseTrack(next: Track) {
    setTrack(next);
    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content:
          next === "startup"
            ? "I'm building a startup."
            : "I have an existing business.",
      },
      next === "existing" ? EXISTING_GREETING : STARTUP_GREETING,
    ]);
    setStage("identity");
  }

  function submitIdentity() {
    const n = name.trim();
    const e = email.trim();
    if (!n || !e) return setError("Please add your name and email.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
      return setError("That email doesn't look right.");
    say(
      `${n} · ${e}`,
      track === "existing"
        ? `Good to meet you, ${n.split(" ")[0]}. What's the business called, and how would you describe what it does in one line?`
        : `Good to meet you, ${n.split(" ")[0]}. What's the company called, and how would you describe it in one line?`,
      "company"
    );
  }

  function submitCompany() {
    const c = company.trim();
    const o = oneLiner.trim();
    if (!c || !o)
      return setError("Please add the name and a one-line description.");
    if (track === "startup") {
      say(`${c}: ${o}`, LINKS_PROMPT, "links");
    } else {
      say(
        `${c}: ${o}`,
        "How long has the business been running, how many people work there, what is the annual revenue, and is it profitable?",
        "operations"
      );
    }
  }

  function submitOperations() {
    if (
      !context.years_operating ||
      !context.employees ||
      !context.annual_revenue
    )
      return setError("Please fill in years, employees and revenue.");
    say(
      `${context.years_operating} yrs · ${context.employees} people · ${context.annual_revenue} revenue · ${context.profitability || "profitability not given"}`,
      "Who is your ideal customer, how do you price, and what is a typical contract worth in a year?",
      "commercial"
    );
  }

  function submitCommercial() {
    if (!context.icp || !context.pricing_model)
      return setError("Please add your ideal customer and pricing model.");
    say(
      `ICP: ${context.icp} · ${context.pricing_model}${context.acv ? ` · ACV ${context.acv}` : ""}`,
      "Which tools do you use today? List the actual names. Skip any that don't apply.",
      "stack"
    );
  }

  function submitStack() {
    const s = context.tech_stack;
    const summary = [
      s.sales && `Sales: ${s.sales}`,
      s.marketing && `Marketing: ${s.marketing}`,
      s.accounting && `Accounting: ${s.accounting}`,
      s.development && `Dev: ${s.development}`,
      s.support && `Support: ${s.support}`,
    ]
      .filter(Boolean)
      .join(" · ");
    say(
      summary || "No tools listed.",
      "What is slow, expensive or manual today? And what would a good result look like in twelve months?",
      "challenges"
    );
  }

  function submitChallenges() {
    if (!context.challenges || !context.goals)
      return setError("Please fill in both fields.");
    say(
      `${context.challenges}\n\nGoal: ${context.goals}`,
      LINKS_PROMPT,
      "links"
    );
  }

  /** Null when the text isn't a web address. */
  function parseLink(raw: string): string | null {
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      return url.hostname.includes(".") ? url.href : null;
    } catch {
      return null;
    }
  }

  function addLink() {
    const raw = linkDraft.trim();
    if (!raw) return;
    const link = parseLink(raw);
    if (!link) return setError("That link doesn't look right.");
    setLinks((prev) => [...prev, link]);
    setLinkDraft("");
    setError(null);
  }

  async function finish() {
    if (saving) return;
    // A link that was typed but not added still counts.
    const raw = linkDraft.trim();
    const typed = raw ? parseLink(raw) : null;
    if (raw && !typed) return setError("That link doesn't look right.");

    setSaving(true);
    setError(null);
    const saved = await onComplete({
      track: track ?? "startup",
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      oneLiner: oneLiner.trim(),
      context,
      links: typed ? [...links, typed] : links,
    });
    // When it worked, the interview has already replaced this form.
    if (!saved) {
      setSaving(false);
      setError(
        `We couldn't save your answers. Please try again, or email us at ${CONTACT_EMAIL}. Keep this page open so you don't lose what you typed.`
      );
    }
  }

  const setCtx = (patch: Partial<BusinessContext>) =>
    setContext((prev) => ({ ...prev, ...patch }));
  const setStack = (key: string, value: string) =>
    setContext((prev) => ({
      ...prev,
      tech_stack: { ...prev.tech_stack, [key]: value },
    }));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={scrollRef}
        className="scrollbar-thin flex-1 overflow-y-auto px-8 py-8 max-md:px-5"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {stage === "track" && (
            <div className="mb-2">
              <h1 className="font-display text-[30px] leading-tight">
                Tell us what you&apos;re working on
              </h1>
              <p className="mt-3 text-[14px] leading-relaxed text-[var(--body-fg)]">
                Answer a few questions, then talk your plan through with
                Kyndred, our AI onboarding agent. The Veita team reads what you
                write. We hold a live discussion before anyone joins Veita.
              </p>
              <div className="hair-rule mt-7" />
            </div>
          )}

          {messages.map((msg, i) => (
            <Bubble key={i} msg={msg} />
          ))}

          {stage === "track" && (
            <div className="ml-11 grid grid-cols-1 gap-3 md:grid-cols-2">
              <ChoiceCard
                icon={<Rocket className="h-4 w-4" />}
                title="I'm building a startup"
                body="You have an idea or an early product and want to test the plan."
                onClick={() => chooseTrack("startup")}
              />
              <ChoiceCard
                icon={<Building2 className="h-4 w-4" />}
                title="I have an existing business"
                body="You have customers and revenue and want to see where AI agents could help."
                onClick={() => chooseTrack("existing")}
              />
            </div>
          )}

          {stage === "identity" && (
            <FormBlock>
              <Field label="Your name">
                <TextInput
                  value={name}
                  onChange={setName}
                  placeholder="Alex Rivera"
                />
              </Field>
              <Field label="Email">
                <TextInput
                  value={email}
                  onChange={setEmail}
                  placeholder="alex@company.com"
                  type="email"
                />
              </Field>
              <PrimaryButton onClick={submitIdentity}>Continue</PrimaryButton>
              <PrivacyNote />
            </FormBlock>
          )}

          {stage === "company" && (
            <FormBlock>
              <Field label={track === "existing" ? "Business" : "Company"}>
                <TextInput
                  value={company}
                  onChange={setCompany}
                  placeholder="Loadlight"
                />
              </Field>
              <Field label="One-line description">
                <TextInput
                  value={oneLiner}
                  onChange={setOneLiner}
                  placeholder={
                    track === "existing"
                      ? "B2B logistics brokerage serving mid-market shippers in the Midwest."
                      : "Real-time shipment visibility for mid-market 3PLs."
                  }
                />
              </Field>
              <PrimaryButton onClick={submitCompany}>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "operations" && (
            <FormBlock>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Years operating">
                  <TextInput
                    value={context.years_operating ?? ""}
                    onChange={(v) => setCtx({ years_operating: v })}
                    placeholder="6"
                  />
                </Field>
                <Field label="Employees / FTEs">
                  <TextInput
                    value={context.employees ?? ""}
                    onChange={(v) => setCtx({ employees: v })}
                    placeholder="24"
                  />
                </Field>
                <Field label="Annual revenue">
                  <TextInput
                    value={context.annual_revenue ?? ""}
                    onChange={(v) => setCtx({ annual_revenue: v })}
                    placeholder="$4.5M ARR"
                  />
                </Field>
                <Field label="Profitability">
                  <TextInput
                    value={context.profitability ?? ""}
                    onChange={(v) => setCtx({ profitability: v })}
                    placeholder="Breakeven / 12% net margin"
                  />
                </Field>
              </div>
              <PrimaryButton onClick={submitOperations}>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "commercial" && (
            <FormBlock>
              <Field label="Ideal customer (ICP)">
                <TextInput
                  value={context.icp ?? ""}
                  onChange={(v) => setCtx({ icp: v })}
                  placeholder="Mid-market 3PLs, $20–200M revenue, US-based"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Pricing model">
                  <TextInput
                    value={context.pricing_model ?? ""}
                    onChange={(v) => setCtx({ pricing_model: v })}
                    placeholder="Annual SaaS + usage"
                  />
                </Field>
                <Field label="Typical ACV">
                  <TextInput
                    value={context.acv ?? ""}
                    onChange={(v) => setCtx({ acv: v })}
                    placeholder="$48k"
                  />
                </Field>
              </div>
              <PrimaryButton onClick={submitCommercial}>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "stack" && (
            <FormBlock>
              <SectionLabel>Current tech stack</SectionLabel>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="Sales">
                  <TextInput
                    value={context.tech_stack.sales ?? ""}
                    onChange={(v) => setStack("sales", v)}
                    placeholder="HubSpot, Apollo"
                  />
                </Field>
                <Field label="Marketing">
                  <TextInput
                    value={context.tech_stack.marketing ?? ""}
                    onChange={(v) => setStack("marketing", v)}
                    placeholder="Webflow, Customer.io"
                  />
                </Field>
                <Field label="Accounting / Finance">
                  <TextInput
                    value={context.tech_stack.accounting ?? ""}
                    onChange={(v) => setStack("accounting", v)}
                    placeholder="QuickBooks, Ramp"
                  />
                </Field>
                <Field label="Product / Development">
                  <TextInput
                    value={context.tech_stack.development ?? ""}
                    onChange={(v) => setStack("development", v)}
                    placeholder="Linear, GitHub, AWS"
                  />
                </Field>
                <Field label="Customer support">
                  <TextInput
                    value={context.tech_stack.support ?? ""}
                    onChange={(v) => setStack("support", v)}
                    placeholder="Intercom, Zendesk"
                  />
                </Field>
              </div>
              <PrimaryButton onClick={submitStack}>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "challenges" && (
            <FormBlock>
              <Field label="Biggest operational challenges today">
                <TextArea
                  value={context.challenges ?? ""}
                  onChange={(v) => setCtx({ challenges: v })}
                  placeholder="Sales ops team spends 15 hrs/week on manual quote generation. Support backlog growing 20% MoM. No unified view of customer health."
                />
              </Field>
              <Field label="What does a good outcome look like in 12 months?">
                <TextArea
                  value={context.goals ?? ""}
                  onChange={(v) => setCtx({ goals: v })}
                  placeholder="Cut manual sales-ops time by 70%, deflect 40% of tier-1 support tickets, keep headcount flat while doubling revenue."
                />
              </Field>
              <PrimaryButton onClick={submitChallenges}>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "links" && (
            <FormBlock>
              <SectionLabel>Links (optional)</SectionLabel>
              <div className="flex gap-2">
                <div className="flex-1">
                  <TextInput
                    value={linkDraft}
                    onChange={setLinkDraft}
                    placeholder="yourcompany.com"
                  />
                </div>
                <button
                  onClick={addLink}
                  aria-label="Add link"
                  className="px-4 text-[13px] text-[var(--muted-fg)] transition-colors hover:text-[var(--foreground)]"
                  style={{ border: "1px solid var(--border)" }}
                >
                  <Link2 className="h-4 w-4" />
                </button>
              </div>
              {links.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {links.map((link, i) => (
                    <Row
                      key={`${link}-${i}`}
                      label={link}
                      onRemove={() =>
                        setLinks((prev) =>
                          prev.filter((_, index) => index !== i)
                        )
                      }
                    />
                  ))}
                </div>
              )}
              <PrimaryButton onClick={finish} disabled={saving}>
                {saving ? "Saving…" : "Begin the interview"}
              </PrimaryButton>
            </FormBlock>
          )}

          {error && (
            <div
              role="alert"
              className="ml-11 px-4 py-2.5 text-[12.5px]"
              style={{
                background: "rgba(228, 0, 20, 0.08)",
                border: "1px solid rgba(228, 0, 20, 0.28)",
                color: "#ff8a94",
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PrivacyNote() {
  return (
    <p className="text-[12.5px] leading-relaxed text-[var(--muted-fg)]">
      We save your answers when you begin the interview.{" "}
      <Link href="/privacy" target="_blank" className="underline">
        How we use them
      </Link>
      .
    </p>
  );
}

function Row({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px]"
      style={{
        background: "var(--background)",
        border: "1px solid var(--border)",
      }}
    >
      <span className="truncate text-[var(--foreground)]">{label}</span>
      <button
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="text-[var(--muted-fg)] transition-colors hover:text-[var(--foreground)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
