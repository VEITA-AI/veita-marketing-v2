/**
 * What goes in each brief.
 *
 * One description of each brief gives three things: the JSON schema the agent
 * answers in, the TypeScript type, and the cleaning that makes any answer safe
 * to lay out. Lengths are generous limits for the layout. The agent is asked
 * for less.
 */

export type Kind = "founder" | "team";
export type Track = "startup" | "existing";
/** Where a statement came from. */
export type Source = "file" | "told" | "open";

type Spec =
  | { k: "text"; max: number; hint: string }
  | { k: "source" }
  | { k: "list"; max: number; hint: string; of: Spec }
  | { k: "group"; of: Record<string, Spec> };

type Out<S> = S extends { k: "text" }
  ? string
  : S extends { k: "source" }
    ? Source
    : S extends { k: "list"; of: infer I }
      ? Out<I>[]
      : S extends { k: "group"; of: infer F }
        ? { [K in keyof F]: Out<F[K]> }
        : never;

const text = (max: number, hint: string) => ({ k: "text", max, hint }) as const;
const list = <S extends Spec>(max: number, hint: string, of: S) =>
  ({ k: "list", max, hint, of }) as const;
const group = <F extends Record<string, Spec>>(of: F) =>
  ({ k: "group", of }) as const;
/** A statement and where it came from. */
const fact = (max: number, hint: string) =>
  group({ text: text(max, hint), source: { k: "source" } as const });

const figures = list(
  4,
  "The numbers that say most about where the business is now. If an important one is missing, include it with the value ? and source open.",
  group({
    value: text(12, "The number exactly as it was given, such as $200 or 3."),
    label: text(48, "What it counts, in a few words."),
    source: { k: "source" } as const,
  }),
);

const steps = (track: Track, max: number) =>
  track === "startup"
    ? {
        one: fact(max, "Who it is for."),
        two: fact(max, "The problem those customers have."),
        three: fact(max, "What the business offers them."),
        four: fact(max, "How it would reach customers."),
        five: fact(max, "What it would charge."),
      }
    : {
        one: fact(max, "Who the business serves."),
        two: fact(max, "What it sells."),
        three: fact(max, "How customers find it."),
        four: fact(max, "What it charges."),
        five: fact(max, "Where the business loses the most time."),
      };

export const founderSpec = (track: Track) => {
  const startup = track === "startup";
  return group({
    summary: text(
      460,
      "Three or four sentences: the business, where it is now, what they want to do, and what is still open.",
    ),
    steps: group(steps(track, 88)),
    figures,
    before: list(
      3,
      startup
        ? "How the customer deals with the problem today."
        : "How the business runs today.",
      text(66, "One short line."),
    ),
    after: list(
      3,
      startup
        ? "What changes for the customer with this product."
        : "What they want to be true in 12 months.",
      text(66, "One short line."),
    ),
    customers: group({
      one: fact(
        125,
        startup ? "Who the first customers are." : "Who buys today.",
      ),
      two: fact(
        125,
        startup
          ? "Who or what comes after them."
          : "Which channels bring customers.",
      ),
      three: fact(125, "What customers use now, or would use otherwise."),
      four: fact(
        125,
        startup
          ? "Any proof that customers would pay."
          : "What holds back more sales.",
      ),
    }),
    known: list(4, "The most solid facts.", text(72, "One short line.")),
    open: list(4, "What isn't answered yet.", text(72, "One short line.")),
    questions: list(
      4,
      "Questions worth talking through in the live discussion.",
      text(72, "One short question to them."),
    ),
  });
};

/** One part of getting to market. */
const row = (hint: string) =>
  group({
    have: text(100, `${hint} What they have.`),
    thin: text(100, "Where it is thin. Empty if it isn't."),
  });

export const teamSpec = (track: Track) => {
  const startup = track === "startup";
  return group({
    summary: text(
      560,
      "Four or five sentences: who they are, where the business is, the plan, and the main doubts.",
    ),
    steps: group(steps(track, 78)),
    figures,
    context: group({
      one: fact(
        170,
        startup
          ? "Why they say now is the time."
          : "Why they want to change now.",
      ),
      two: fact(170, "Who else offers this, and what customers use now."),
      three: fact(170, "Who is on the team and what each person does."),
    }),
    claims: list(
      5,
      "Claims that have nothing behind them, or where the form, files and interview disagree. Empty if there are none.",
      group({
        claim: text(70, "The claim."),
        have: text(100, "What supports it, and which source says what."),
        why: text(100, "Why it matters."),
      }),
    ),
    unanswered: list(
      4,
      "Questions that weren't answered at all.",
      text(84, "One short line."),
    ),
    partly: list(
      4,
      "Questions that were answered only in part.",
      text(84, "One short line, with what they did say."),
    ),
    help: list(
      4,
      "Needs they described that a company studio could help with. Only needs they stated.",
      group({
        need: text(32, "One or two words, such as Building or Selling."),
        said: text(100, "What they said about it."),
        could: text(
          100,
          "What help could involve. A possibility for the team to consider, never a promise.",
        ),
      }),
    ),
    market: group({
      one: row(startup ? "The first customers." : "The customers today."),
      two: row("The next channel."),
      three: row("The price."),
      four: row("Proof that people pay or would pay."),
      five: row("The message: how they describe it to customers."),
    }),
    questions: list(
      6,
      "Specific questions for the live discussion, the most important first.",
      text(105, "One direct question to the applicant."),
    ),
  });
};

export type FounderContent = Out<ReturnType<typeof founderSpec>>;
export type TeamContent = Out<ReturnType<typeof teamSpec>>;

export function toSchema(spec: Spec): Record<string, unknown> {
  if (spec.k === "text")
    return {
      type: "string",
      description: `${spec.hint} About ${Math.round(spec.max * 0.75)} characters at most.`,
    };
  if (spec.k === "source")
    return {
      type: "string",
      enum: ["file", "told", "open"],
      description:
        "file: an uploaded file says it. told: they said it in the form or the interview. open: not answered or not backed up.",
    };
  if (spec.k === "list")
    return {
      type: "array",
      description: `${spec.hint} At most ${spec.max}.`,
      items: toSchema(spec.of),
    };
  return {
    type: "object",
    properties: Object.fromEntries(
      Object.entries(spec.of).map(([key, s]) => [key, toSchema(s)]),
    ),
    required: Object.keys(spec.of),
    additionalProperties: false,
  };
}

/** Makes whatever came back fit the description, so the layout can rely on it. */
export function clean<S extends Spec>(spec: S, value: unknown): Out<S> {
  return cleanAny(spec, value) as Out<S>;
}

function cleanAny(spec: Spec, value: unknown): unknown {
  if (spec.k === "text") return clip(value, spec.max);
  if (spec.k === "source")
    return value === "file" || value === "told" ? value : "open";
  if (spec.k === "list")
    return (Array.isArray(value) ? value : [])
      .map((v) => cleanAny(spec.of, v))
      .filter((v) =>
        typeof v === "string" ? v : Object.values(v as object)[0],
      )
      .slice(0, spec.max);
  const from = (value ?? {}) as Record<string, unknown>;
  const out = Object.fromEntries(
    Object.entries(spec.of).map(([key, s]) => [key, cleanAny(s, from[key])]),
  );
  // A statement with no words in it is a gap, whatever source it claims.
  if ("source" in out && "text" in out && !out.text)
    return { text: "Not covered yet.", source: "open" };
  return out;
}

function clip(value: unknown, max: number): string {
  const s = (typeof value === "string" ? value : "")
    .replace(/\s*\u2014\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,.;:]+$/, "")}…`;
}
