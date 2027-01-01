"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, Link2, Rocket, Upload, X } from "lucide-react";
import {
  EXISTING_GREETING,
  STARTUP_GREETING,
  TRACK_PROMPT,
  type ChatMessage,
  type StepKey,
  type Track,
} from "./data";
import { FILE_TYPES, fileProblem, MAX_FILES } from "@/lib/intake-files";
import { CONTACT_EMAIL } from "@/lib/site";
import { keep } from "./saved";
import { removeUpload, uploadFile, type PickedFile } from "./upload";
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
  reaching_customers?: string;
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

/** Everything needed to put the form back after a refresh. Files can't be. */
export type Draft = {
  stage: Stage;
  track: Track | null;
  messages: ChatMessage[];
  name: string;
  email: string;
  company: string;
  oneLiner: string;
  context: BusinessContext;
  linkDraft: string;
  links: string[];
  /** Set when the answers are saved but files are still to come. */
  savedId: string | null;
};

const LINKS_PROMPT =
  "Add any files or links you'd like the team to see, such as a pitch deck, financials or your website. Kyndred reads your files before the interview, but can't open links.";

/** The form's stages in order. Startups skip the ones about running a business. */
const STAGES: Record<Track, Stage[]> = {
  startup: ["track", "identity", "company", "commercial", "links"],
  existing: [
    "track",
    "identity",
    "company",
    "operations",
    "commercial",
    "stack",
    "challenges",
    "links",
  ],
};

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
  initial,
  onStep,
  onSave,
  onBegin,
  onStartOver,
}: {
  /** Where this person left off, if they have been here before. */
  initial: Draft | null;
  onStep: (step: StepKey) => void;
  /** Resolves to the session id, or null when the answers weren't saved. */
  onSave: (result: IntakeResult) => Promise<string | null>;
  onBegin: (sessionId: string) => void;
  onStartOver: () => void;
}) {
  const [stage, setStage] = useState<Stage>(initial?.stage ?? "track");
  const [track, setTrack] = useState<Track | null>(initial?.track ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>(
    initial?.messages ?? [TRACK_PROMPT],
  );
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [company, setCompany] = useState(initial?.company ?? "");
  const [oneLiner, setOneLiner] = useState(initial?.oneLiner ?? "");
  const [context, setContext] = useState<BusinessContext>(
    initial?.context ?? { tech_stack: {} },
  );
  const [linkDraft, setLinkDraft] = useState(initial?.linkDraft ?? "");
  const [links, setLinks] = useState<string[]>(initial?.links ?? []);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [savedId, setSavedId] = useState(initial?.savedId ?? null);
  const [saving, setSaving] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!track) return;
    keep({
      draft: {
        stage,
        track,
        messages,
        name,
        email,
        company,
        oneLiner,
        context,
        linkDraft,
        links,
        savedId,
      },
    });
  }, [
    stage,
    track,
    messages,
    name,
    email,
    company,
    oneLiner,
    context,
    linkDraft,
    links,
    savedId,
  ]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, stage, links, files.length, error]);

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

  /** Undoes the last answer, leaving what was typed in the fields. */
  function goBack() {
    if (!track) return;
    setError(null);
    setMessages((prev) => prev.slice(0, -2));
    setStage(STAGES[track][STAGES[track].indexOf(stage) - 1]);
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
      "company",
    );
  }

  function submitCompany() {
    const c = company.trim();
    const o = oneLiner.trim();
    if (!c || !o)
      return setError("Please add the name and a one-line description.");
    if (track === "startup") {
      say(
        `${c}: ${o}`,
        "Who is it for, how would you reach your first customers, and what would you charge? A best guess is fine.",
        "commercial",
      );
    } else {
      say(
        `${c}: ${o}`,
        "How long has the business been running, how many people work there, what is the annual revenue, and is it profitable?",
        "operations",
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
      "Who is your ideal customer, how do they find you, how do you price, and what is a typical contract worth in a year?",
      "commercial",
    );
  }

  function submitCommercial() {
    const {
      icp,
      reaching_customers: reaching,
      pricing_model: price,
      acv,
    } = context;
    if (track === "startup" && !icp)
      return setError("Please add your ideal customer.");
    if (track === "existing" && (!icp || !price))
      return setError("Please add your ideal customer and pricing model.");
    const summary = [
      `Customer: ${icp}`,
      reaching && `Reaching them: ${reaching}`,
      price && `Pricing: ${price}`,
      track === "existing" && acv && `${acv} a year`,
    ]
      .filter(Boolean)
      .join(" · ");
    if (track === "startup") return say(summary, LINKS_PROMPT, "links");
    say(
      summary,
      "Which tools do you use today? List the actual names. Skip any that don't apply.",
      "stack",
    );
  }

  function submitStack() {
    const s = context.tech_stack;
    const summary = [
      s.sales && `Sales: ${s.sales}`,
      s.marketing && `Marketing: ${s.marketing}`,
      s.accounting && `Accounting: ${s.accounting}`,
      s.development && `Product: ${s.development}`,
      s.support && `Support: ${s.support}`,
    ]
      .filter(Boolean)
      .join(" · ");
    say(
      summary || "No tools listed.",
      "Now tell us where the problems are and what you'd like to change.",
      "challenges",
    );
  }

  function submitChallenges() {
    if (!context.challenges || !context.goals)
      return setError("Please fill in both fields.");
    say(
      `${context.challenges}\n\nGoal: ${context.goals}`,
      LINKS_PROMPT,
      "links",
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

  function addFiles(chosen: File[]) {
    if (saving) return;
    const problems = chosen
      .map((f) => fileProblem(f.name, f.size))
      .filter((p) => p !== null);
    const good = chosen.filter((f) => !fileProblem(f.name, f.size));
    const room = MAX_FILES - files.length;
    if (good.length > room)
      problems.push(`You can add up to ${MAX_FILES} files.`);
    setFiles((prev) => [
      ...prev,
      ...good.slice(0, room).map((file) => ({
        key: crypto.randomUUID(),
        file,
        state: "ready" as const,
      })),
    ]);
    setError(problems.join(" ") || null);
  }

  async function dropFile(picked: PickedFile) {
    setError(null);
    if (savedId && picked.fileId) {
      setSaving(true);
      try {
        await removeUpload(savedId, picked.fileId);
      } catch (e) {
        return setError((e as Error).message);
      } finally {
        setSaving(false);
      }
    }
    setFiles((prev) => prev.filter((f) => f.key !== picked.key));
  }

  /** Sends each file in turn. Returns the reasons for any that failed. */
  async function sendFiles(sessionId: string): Promise<string[]> {
    const failures: string[] = [];
    for (const picked of files) {
      if (picked.state === "done") continue;
      const change = (patch: Partial<PickedFile>) =>
        setFiles((prev) =>
          prev.map((f) => (f.key === picked.key ? { ...f, ...patch } : f)),
        );
      try {
        await uploadFile(sessionId, picked, change);
      } catch (e) {
        change({ state: "failed" });
        failures.push(`${picked.file.name}: ${(e as Error).message}`);
      }
    }
    return failures;
  }

  async function finish() {
    if (saving) return;
    // A link that was typed but not added still counts.
    const raw = linkDraft.trim();
    const typed = raw ? parseLink(raw) : null;
    if (raw && !typed) return setError("That link doesn't look right.");

    // Someone who went back and switched paths may have answers from the other.
    const { icp, reaching_customers, pricing_model } = context;
    const answers =
      track === "startup"
        ? { icp, reaching_customers, pricing_model, tech_stack: {} }
        : context;

    setSaving(true);
    setError(null);
    // Saved once. A second try after a failed file goes straight to the files.
    const id =
      savedId ??
      (await onSave({
        track: track ?? "startup",
        name: name.trim(),
        email: email.trim(),
        company: company.trim(),
        oneLiner: oneLiner.trim(),
        context: answers,
        links: typed ? [...links, typed] : links,
      }));
    if (!id) {
      setSaving(false);
      return setError(
        `We couldn't save your answers. Please try again, or email us at ${CONTACT_EMAIL}. What you typed is still here.`,
      );
    }
    setSavedId(id);
    const failures = await sendFiles(id);
    if (failures.length === 0) return onBegin(id);
    setSaving(false);
    setError(
      `Your answers are saved, but not every file was uploaded. ${failures.join(" ")} Try again, or remove the file to carry on without it.`,
    );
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
            <FormBlock onSubmit={submitIdentity}>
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
              <PrimaryButton>Continue</PrimaryButton>
              <PrivacyNote />
            </FormBlock>
          )}

          {stage === "company" && (
            <FormBlock onSubmit={submitCompany}>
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
                      ? "We arrange freight for mid-sized shippers."
                      : "An app that shows small shippers where their freight is."
                  }
                />
              </Field>
              <PrimaryButton>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "operations" && (
            <FormBlock onSubmit={submitOperations}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Years operating">
                  <TextInput
                    value={context.years_operating ?? ""}
                    onChange={(v) => setCtx({ years_operating: v })}
                    placeholder="6"
                  />
                </Field>
                <Field label="Employees">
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
                    placeholder="$4.5 million"
                  />
                </Field>
                <Field label="Profitability (optional)">
                  <TextInput
                    value={context.profitability ?? ""}
                    onChange={(v) => setCtx({ profitability: v })}
                    placeholder="Breaking even, or 12% profit"
                  />
                </Field>
              </div>
              <PrimaryButton>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "commercial" && (
            <FormBlock onSubmit={submitCommercial}>
              <Field label="Ideal customer">
                <TextInput
                  value={context.icp ?? ""}
                  onChange={(v) => setCtx({ icp: v })}
                  placeholder="Shipping companies with 20 to 200 staff"
                />
              </Field>
              <Field
                label={
                  track === "startup"
                    ? "How would you reach your first customers? (optional)"
                    : "How do customers find you today? (optional)"
                }
              >
                <TextInput
                  value={context.reaching_customers ?? ""}
                  onChange={(v) => setCtx({ reaching_customers: v })}
                  placeholder={
                    track === "startup"
                      ? "Shippers I already know, then a trade association"
                      : "Referrals, trade shows and our website"
                  }
                />
              </Field>
              {track === "startup" ? (
                <Field label="What would you charge? (optional)">
                  <TextInput
                    value={context.pricing_model ?? ""}
                    onChange={(v) => setCtx({ pricing_model: v })}
                    placeholder="$200 a month for each shipper"
                  />
                </Field>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field label="Pricing model">
                    <TextInput
                      value={context.pricing_model ?? ""}
                      onChange={(v) => setCtx({ pricing_model: v })}
                      placeholder="Yearly subscription"
                    />
                  </Field>
                  <Field label="Typical contract per year (optional)">
                    <TextInput
                      value={context.acv ?? ""}
                      onChange={(v) => setCtx({ acv: v })}
                      placeholder="$48,000"
                    />
                  </Field>
                </div>
              )}
              <PrimaryButton>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "stack" && (
            <FormBlock onSubmit={submitStack}>
              <SectionLabel>Tools you use today (all optional)</SectionLabel>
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
              <PrimaryButton>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "challenges" && (
            <FormBlock onSubmit={submitChallenges}>
              <Field label="What is slow, expensive or manual today?">
                <TextArea
                  value={context.challenges ?? ""}
                  onChange={(v) => setCtx({ challenges: v })}
                  placeholder="We write quotes by hand, which takes 15 hours a week. Support requests are piling up."
                />
              </Field>
              <Field label="What would a good result look like in 12 months?">
                <TextArea
                  value={context.goals ?? ""}
                  onChange={(v) => setCtx({ goals: v })}
                  placeholder="Cut quoting time in half and answer routine support requests without adding staff."
                />
              </Field>
              <PrimaryButton>Continue</PrimaryButton>
            </FormBlock>
          )}

          {stage === "links" && (
            <FormBlock onSubmit={finish}>
              <SectionLabel>Files (optional)</SectionLabel>
              <DropZone
                onFiles={addFiles}
                disabled={saving || files.length >= MAX_FILES}
              />
              {files.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {files.map((f) => (
                    <Row
                      key={f.key}
                      label={f.file.name}
                      note={FILE_STATE[f.state]}
                      onRemove={
                        // Once it has been sent, it belongs to the session.
                        saving || f.state === "done"
                          ? undefined
                          : () => dropFile(f)
                      }
                    />
                  ))}
                </div>
              )}
              {!savedId && (
                <>
                  <SectionLabel>Links (optional)</SectionLabel>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <TextInput
                        value={linkDraft}
                        onChange={setLinkDraft}
                        placeholder="yourcompany.com"
                        onEnter={addLink}
                      />
                    </div>
                    <button
                      type="button"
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
                              prev.filter((_, index) => index !== i),
                            )
                          }
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
              <PrimaryButton disabled={saving}>
                {!saving
                  ? "Begin the interview"
                  : files.some((f) => f.state !== "ready")
                    ? "Sending your files…"
                    : "Saving…"}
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

          {stage !== "track" && !saving && (
            <p className="ml-11 text-[12px] leading-relaxed text-[var(--muted-fg)]">
              {initial && "We kept your answers in this browser. "}
              {initial?.stage === "links" &&
                files.length === 0 &&
                "Any files you chose need adding again. "}
              {!savedId && (
                <button onClick={goBack} className="mr-4 underline">
                  Back
                </button>
              )}
              <button onClick={onStartOver} className="underline">
                Start over
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function PrivacyNote() {
  return (
    <p className="text-[12.5px] leading-relaxed text-[var(--muted-fg)]">
      Your answers stay in this browser until you begin the interview. Then we
      save them.{" "}
      <Link href="/privacy" target="_blank" className="underline">
        How we use them
      </Link>
      .
    </p>
  );
}

const FILE_STATE: Record<PickedFile["state"], string> = {
  ready: "",
  uploading: "Uploading…",
  reading: "Kyndred is reading it…",
  done: "Uploaded",
  failed: "Not uploaded",
};

/** Takes files by click, keyboard or drag. */
function DropZone({
  onFiles,
  disabled,
}: {
  onFiles: (files: File[]) => void;
  disabled: boolean;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(!disabled);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onFiles([...e.dataTransfer.files]);
      }}
      className={`flex flex-col items-center gap-2 border border-dashed px-5 py-6 text-center transition-colors focus-within:border-[var(--border-active)] ${
        over
          ? "border-[var(--border-active)] bg-[rgba(54,123,192,0.08)]"
          : "border-[var(--border)]"
      } ${disabled ? "opacity-50" : "cursor-pointer hover:border-[var(--border-active)]"}`}
    >
      <Upload className="h-4 w-4 text-[var(--muted-fg)]" />
      <span className="text-[13px] text-[var(--foreground)]">
        Drop files here or click to choose
      </span>
      <span className="text-[12px] text-[var(--muted-fg)]">
        PDF, Word, PowerPoint, Excel, images or text. Up to {MAX_FILES} files,
        20 MB each.
      </span>
      <input
        type="file"
        multiple
        disabled={disabled}
        aria-label="Add files"
        accept={Object.keys(FILE_TYPES)
          .map((ext) => `.${ext}`)
          .join(",")}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          // So choosing the same file again still counts as a change.
          e.target.value = "";
        }}
        className="sr-only"
      />
    </label>
  );
}

function Row({
  label,
  note,
  onRemove,
}: {
  label: string;
  note?: string;
  onRemove?: () => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px]"
      style={{
        background: "var(--background)",
        border: "1px solid var(--border)",
      }}
    >
      <span className="min-w-0 flex-1 truncate text-[var(--foreground)]">
        {label}
      </span>
      {note && <span className="shrink-0 text-[var(--muted-fg)]">{note}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="text-[var(--muted-fg)] transition-colors hover:text-[var(--foreground)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
