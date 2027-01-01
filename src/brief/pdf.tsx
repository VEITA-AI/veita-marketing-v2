import "server-only";
import path from "node:path";
import {
  Document,
  Font,
  Page,
  Path,
  renderToBuffer,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { MARK_BOTTOM, MARK_TOP } from "@/components/site/VeitaLogo";
import { recapGiven } from "@/lib/interview";
import type { Session } from "@/lib/session-types";
import { CONTACT_EMAIL } from "@/lib/site";
import type { FounderContent, Source, TeamContent, Track } from "./content";
import { trackOf } from "./write";

/* ---- Fonts ----------------------------------------------------------------
 * The site's typefaces as fixed-weight TTF files, which the PDF library needs.
 * Each has a second file for accented Latin letters, used as a fallback.
 * ------------------------------------------------------------------------ */

const font = (file: string) =>
  path.join(process.cwd(), "src/brief/fonts", `${file}.ttf`);
const DISPLAY = ["Display", "DisplayExt"];
const SANS = ["Sans", "SansExt"];
for (const [suffix, script] of [
  ["", "latin"],
  ["Ext", "latin-ext"],
]) {
  Font.register({
    family: `Display${suffix}`,
    src: font(`bricolage-grotesque-${script}-600`),
  });
  Font.register({
    family: `Sans${suffix}`,
    fonts: [400, 600].map((fontWeight) => ({
      src: font(`schibsted-grotesk-${script}-${fontWeight}`),
      fontWeight,
    })),
  });
}
Font.register({ family: "Wordmark", src: font("outfit-latin-700") });
// Words stay whole, except ones too long for a line, such as a web address.
Font.registerHyphenationCallback((word) =>
  word.length > 24 ? (word.match(/.{1,12}/g) ?? [word]) : [word],
);

/* ---- Look ---------------------------------------------------------------- */

const INK = "#0e1a24";
const BODY = "#1c2b38";
const MUTED = "#566877";
const RULE = "#cfdae2";
const BLUE = "#367bc0";

const TAGS: Record<Source, { backgroundColor: string; color: string }> = {
  file: { backgroundColor: "#dcebf8", color: "#1d5488" },
  told: { backgroundColor: "#e8edf1", color: "#3b4d5c" },
  open: { backgroundColor: "#fbe5d3", color: "#8a4510" },
};

const s = StyleSheet.create({
  page: {
    fontFamily: SANS,
    fontSize: 10.5,
    color: BODY,
    paddingBottom: 58,
  },
  // Line spacing is set here and not on the page, where it would make the
  // library drop the page numbers.
  inner: { paddingHorizontal: 45, fontSize: 10.5, lineHeight: 1.4 },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  h1: { fontFamily: DISPLAY, lineHeight: 1.15 },
  h2: {
    fontFamily: DISPLAY,
    fontSize: 15,
    lineHeight: 1.2,
    color: INK,
    marginTop: 16,
    marginBottom: 6,
  },
  h3: { fontWeight: 600, fontSize: 11, lineHeight: 1.25, color: INK },
  sub: { color: "#3b4d5c", marginBottom: 7 },
  small: { fontSize: 9, fontWeight: 600, color: MUTED },
  step: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: RULE,
    borderTopWidth: 3,
    borderTopColor: BLUE,
    paddingHorizontal: 7,
    paddingTop: 7,
    paddingBottom: 8,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    borderTopWidth: 0.75,
    borderTopColor: RULE,
    paddingVertical: 5,
  },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 45,
    right: 45,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.75,
    borderTopColor: RULE,
    paddingTop: 6,
    fontSize: 8.5,
    color: MUTED,
  },
});

/* ---- Shared pieces ------------------------------------------------------- */

function Logo({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Svg viewBox="0 0 200 125" width={21} height={13}>
        <Path d={MARK_TOP} fill={BLUE} />
        <Path d={MARK_BOTTOM} fill="#234c9c" />
      </Svg>
      <Text
        style={{
          fontFamily: "Wordmark",
          fontSize: 12,
          letterSpacing: 1.8,
          lineHeight: 1,
          color,
        }}
      >
        VEITA
      </Text>
    </View>
  );
}

function Tag({ source, labels }: { source: Source; labels: Labels }) {
  return (
    <Text
      style={{
        ...TAGS[source],
        alignSelf: "flex-start",
        fontSize: 8.5,
        fontWeight: 600,
        lineHeight: 1.2,
        paddingVertical: 2,
        paddingHorizontal: 5,
        borderRadius: 2,
      }}
    >
      {labels[source]}
    </Text>
  );
}

type Labels = Record<Source, string>;
const TO_THEM: Labels = {
  file: "From your files",
  told: "You told us",
  open: "Still open",
};
const ABOUT_THEM: Labels = {
  file: "From files",
  told: "They told us",
  open: "Still open",
};

type Fact = { text: string; source: Source };
const KEYS = ["one", "two", "three", "four", "five"] as const;

/** The five-step picture of the business. */
function Steps({
  titles,
  facts,
  labels,
}: {
  titles: string[];
  facts: FounderContent["steps"];
  labels: Labels;
}) {
  return (
    <View style={{ flexDirection: "row" }} wrap={false}>
      {KEYS.map((key, i) => (
        <View key={key} style={{ flexDirection: "row", flex: 1 }}>
          <View style={s.step}>
            <Text style={s.h3}>{titles[i]}</Text>
            <Text
              style={{
                fontSize: 9.5,
                lineHeight: 1.36,
                marginVertical: 4,
                flexGrow: 1,
              }}
            >
              {facts[key].text}
            </Text>
            <Tag source={facts[key].source} labels={labels} />
          </View>
          {i < 4 && (
            <View style={{ width: 10, justifyContent: "center" }}>
              <Svg viewBox="0 0 6 10" width={6} height={10}>
                <Path d="M0 0l6 5-6 5z" fill={BLUE} />
              </Svg>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

function Figures({
  title,
  figures,
  labels,
}: {
  title: string;
  figures: FounderContent["figures"];
  labels: Labels;
}) {
  if (figures.length === 0) return null;
  return (
    <View wrap={false}>
      <Text style={s.h2}>{title}</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {[0, 1, 2, 3].map((i) => {
          const f = figures[i];
          if (!f) return <View key={i} style={{ flex: 1 }} />;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                borderTopWidth: 0.75,
                borderTopColor: RULE,
                paddingTop: 7,
              }}
            >
              <Text
                style={{
                  fontFamily: DISPLAY,
                  fontSize: f.value.length > 7 ? 16 : 24,
                  lineHeight: 1.1,
                  color: f.source === "open" ? "#c0661f" : "#1f5f9f",
                }}
              >
                {f.value}
              </Text>
              <Text style={{ fontSize: 9.5, marginTop: 2, marginBottom: 5 }}>
                {f.label}
              </Text>
              <Tag source={f.source} labels={labels} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Statements with a label on the left and where each came from on the right. */
function Facts({ rows, labels }: { rows: [string, Fact][]; labels: Labels }) {
  return rows.map(([title, fact], i) => (
    <View
      key={title}
      wrap={false}
      style={[
        s.row,
        i === rows.length - 1
          ? { borderBottomWidth: 0.75, borderBottomColor: RULE }
          : {},
      ]}
    >
      <Text style={[s.h3, { width: 105 }]}>{title}</Text>
      <Text style={{ flex: 1 }}>{fact.text}</Text>
      <View style={{ width: 78, alignItems: "flex-end" }}>
        <Tag source={fact.source} labels={labels} />
      </View>
    </View>
  ));
}

const WIDTHS = [112, 186, undefined];

/** Three columns. The heading stays with the first row across a page break. */
function Table({
  title,
  sub,
  head,
  rows,
}: {
  title: string;
  sub?: string;
  head: [string, string, string];
  rows: string[][];
}) {
  if (rows.length === 0) return null;
  const cells = (row: string[], heading = false) =>
    row.map((cell, i) => (
      <Text
        key={i}
        style={[
          WIDTHS[i] ? { width: WIDTHS[i] } : { flex: 1 },
          heading ? s.small : i === 0 ? s.h3 : {},
        ]}
      >
        {cell}
      </Text>
    ));
  return (
    <>
      <View wrap={false}>
        <Text style={s.h2}>{title}</Text>
        {sub && <Text style={s.sub}>{sub}</Text>}
        <View style={{ flexDirection: "row", gap: 10, paddingBottom: 4 }}>
          {cells(head, true)}
        </View>
        <View style={s.row}>{cells(rows[0])}</View>
      </View>
      {rows.slice(1).map((row, i) => (
        <View key={i} style={s.row} wrap={false}>
          {cells(row)}
        </View>
      ))}
    </>
  );
}

function Lines({
  items,
  none = "Not covered yet.",
  open,
}: {
  items: string[];
  /** Shown when there is nothing to list. */
  none?: string;
  open?: boolean;
}) {
  if (items.length === 0) return <Text>{none}</Text>;
  return items.map((item, i) => (
    <View key={i} style={{ flexDirection: "row", gap: 8, marginBottom: 5 }}>
      <View
        style={{
          width: 5,
          height: 5,
          marginTop: 5,
          borderRadius: 3,
          ...(open
            ? { borderWidth: 1, borderColor: "#c0661f" }
            : { backgroundColor: BLUE }),
        }}
      />
      <Text style={{ flex: 1 }}>{item}</Text>
    </View>
  ));
}

function Questions({ items, columns }: { items: string[]; columns: 1 | 2 }) {
  if (items.length === 0) return null;
  return (
    <View wrap={false}>
      <Text style={s.h2}>For the live discussion</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {items.map((q, i) => (
          <View
            key={i}
            style={{
              flexDirection: "row",
              width: columns === 2 ? "50%" : "100%",
              gap: 8,
              paddingRight: 14,
              marginBottom: 6,
            }}
          >
            <Text style={{ fontFamily: DISPLAY, color: "#2a68a6", width: 12 }}>
              {i + 1}
            </Text>
            <Text style={{ flex: 1 }}>{q}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Footer({ text, mail }: { text: string; mail?: boolean }) {
  return (
    <View style={s.footer} fixed>
      <Text>{text}</Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `${mail ? `${CONTACT_EMAIL}    ` : ""}${pageNumber} of ${totalPages}`
        }
      />
    </View>
  );
}

const shorten = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
const titleSize = (text: string, full: number) =>
  text.length > 26 ? full * 0.66 : full;
const day = (at: string) =>
  new Date(at).toLocaleDateString("en-CA", {
    dateStyle: "long",
    timeZone: "America/Toronto",
  });

/** The tools named in the form, for businesses that are already running. */
const tools = (session: Session) =>
  Object.values((session.context?.tech_stack ?? {}) as Record<string, unknown>)
    .filter((v): v is string => typeof v === "string" && !!v.trim())
    .map((v) => v.trim());

/* ---- For the applicant --------------------------------------------------- */

const FOUNDER_STEPS: Record<Track, string[]> = {
  startup: [
    "Who it's for",
    "Their problem",
    "What you offer",
    "How you reach them",
    "What you charge",
  ],
  existing: [
    "Who you serve",
    "What you sell",
    "How customers find you",
    "What you charge",
    "Where time is lost",
  ],
};

function FounderBrief({
  session,
  content,
  at,
}: {
  session: Session;
  content: FounderContent;
  at: string;
}) {
  const track = trackOf(session);
  const startup = track === "startup";
  const company = shorten(session.company || "Your business", 80);
  const used = tools(session);
  const [one, two, three, four] = startup
    ? ["First customers", "After that", "What they use now", "Proof they'd pay"]
    : [
        "Customers today",
        "How they find you",
        "What else they'd use",
        "What holds sales back",
      ];
  const footer = (
    <Footer
      mail
      text="Draft, written from what you told us. Not a decision or an offer from Veita."
    />
  );

  return (
    <Document title={`${company} starting brief`} author="Veita" language="en">
      <Page size="LETTER" style={s.page}>
        <View
          style={{
            backgroundColor: INK,
            color: "#b9c8d4",
            paddingHorizontal: 45,
            paddingTop: 30,
            paddingBottom: 26,
          }}
        >
          <View style={s.top}>
            <Logo color="#ffffff" />
            <Text>Starting brief</Text>
          </View>
          <Text
            style={[
              s.h1,
              {
                fontSize: titleSize(company, 30),
                color: "#ffffff",
                marginTop: 20,
              },
            ]}
          >
            {company}
          </Text>
          {session.oneLiner ? (
            <Text style={{ fontSize: 13, color: "#dbe5ec", marginTop: 3 }}>
              {shorten(session.oneLiner, 150)}
            </Text>
          ) : null}
          <Text style={{ marginTop: 8 }}>
            {[
              shorten(session.name, 60),
              startup ? "Startup" : "Existing business",
              day(at),
            ]
              .filter(Boolean)
              .join("  ·  ")}
          </Text>
        </View>
        <View style={s.inner}>
          <Text style={s.h2}>In short</Text>
          <Text style={{ fontSize: 11.5, lineHeight: 1.45 }}>
            {content.summary}
          </Text>
          <Text style={s.h2}>How the business works</Text>
          <Steps
            titles={FOUNDER_STEPS[track]}
            facts={content.steps}
            labels={TO_THEM}
          />
          <Figures
            title="The numbers so far"
            figures={content.figures}
            labels={TO_THEM}
          />
        </View>
        {footer}
      </Page>

      <Page size="LETTER" style={[s.page, { paddingTop: 16 }]}>
        <View style={s.inner}>
          {(content.before.length > 0 || content.after.length > 0) && (
            <View wrap={false}>
              <Text style={s.h2}>
                {startup
                  ? "What changes for the customer"
                  : "Today and in 12 months"}
              </Text>
              <View style={{ flexDirection: "row" }}>
                {[
                  { title: "Today", items: content.before, fill: "#eef2f5" },
                  {
                    title: startup
                      ? `With ${shorten(company, 30)}`
                      : "In 12 months",
                    items: content.after,
                    fill: "#dcebf8",
                  },
                ].map((side, i) => (
                  <View
                    key={side.title}
                    style={{
                      flex: 1,
                      backgroundColor: side.fill,
                      padding: 11,
                      marginLeft: i ? 12 : 0,
                    }}
                  >
                    <Text style={[s.h3, { marginBottom: 6 }]}>
                      {side.title}
                    </Text>
                    <Lines items={side.items} />
                  </View>
                ))}
              </View>
            </View>
          )}
          <Text style={s.h2}>Getting customers</Text>
          <Facts
            labels={TO_THEM}
            rows={[
              [one, content.customers.one],
              [two, content.customers.two],
              [three, content.customers.three],
              [four, content.customers.four],
              ...(used.length
                ? ([
                    [
                      "Tools you use",
                      { text: shorten(used.join(", "), 160), source: "told" },
                    ],
                  ] as [string, Fact][])
                : []),
            ]}
          />
          <View style={{ flexDirection: "row", gap: 24 }} wrap={false}>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>What we know</Text>
              <Lines items={content.known} none="Nothing firm yet." />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>What&apos;s still open</Text>
              <Lines items={content.open} none="Nothing listed." open />
            </View>
          </View>
          <Questions items={content.questions} columns={2} />
        </View>
        {footer}
      </Page>
    </Document>
  );
}

/* ---- For the Veita team -------------------------------------------------- */

const TEAM_STEPS: Record<Track, string[]> = {
  startup: ["Customer", "Problem", "Product", "Reach", "Price"],
  existing: ["Customer", "Product", "Reach", "Price", "Lost time"],
};

/** What the brief was written from. Counted here, not by the agent. */
function sources(session: Session): string {
  const replies = session.messages.filter((m) => m.role === "user").length;
  const files = session.files ?? [];
  const names = (read: boolean) =>
    files.filter((f) => !!f.notes === read).map((f) => shorten(f.name, 50));
  const read = names(true);
  const unread = names(false);
  return [
    "The form.",
    replies
      ? `An interview with ${replies} ${replies === 1 ? "reply" : "replies"}${recapGiven(session.messages) ? " that reached the recap" : " that hadn't reached the recap"}.`
      : "No interview replies yet.",
    read.length && `Files read by Kyndred: ${read.join(", ")}.`,
    unread.length && `Files Kyndred couldn't read: ${unread.join(", ")}.`,
    session.links.length &&
      `Links given but not opened: ${shorten(session.links.join(", "), 200)}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

function TeamBrief({
  session,
  content,
  at,
}: {
  session: Session;
  content: TeamContent;
  at: string;
}) {
  const track = trackOf(session);
  const startup = track === "startup";
  const company = shorten(session.company || "Unnamed business", 80);
  const used = tools(session);
  const meta: [string, string, number][] = [
    ["Applicant", shorten(session.name || "Not given", 40), 1.1],
    ["Email", shorten(session.email || "Not given", 60), 1.6],
    ["Path", startup ? "Startup" : "Existing business", 1],
    ["Written", day(at), 1],
  ];
  const market = [
    startup ? "First customers" : "Customers today",
    "Next channel",
    "Price",
    "Proof",
    "Message",
  ];
  const footer = (
    <Footer text="Veita team only. Written from the applicant's answers, files and interview. Not a recommendation." />
  );

  return (
    <Document title={`${company} team brief`} author="Veita" language="en">
      <Page size="LETTER" style={s.page}>
        <View
          style={{
            paddingHorizontal: 45,
            paddingTop: 30,
            paddingBottom: 16,
            borderBottomWidth: 3,
            borderBottomColor: BLUE,
          }}
        >
          <View style={s.top}>
            <Logo color={INK} />
            <Text
              style={{
                backgroundColor: INK,
                color: "#ffffff",
                fontSize: 9,
                fontWeight: 600,
                lineHeight: 1.2,
                paddingVertical: 3,
                paddingHorizontal: 7,
                borderRadius: 2,
              }}
            >
              Team brief, internal
            </Text>
          </View>
          <Text
            style={[
              s.h1,
              { fontSize: titleSize(company, 26), color: INK, marginTop: 13 },
            ]}
          >
            {company}
          </Text>
          {session.oneLiner ? (
            <Text style={{ fontSize: 12.5, marginTop: 2 }}>
              {shorten(session.oneLiner, 150)}
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", gap: 12, marginTop: 10 }}>
            {meta.map(([label, value, flex]) => (
              <View key={label} style={{ flex }}>
                <Text style={s.small}>{label}</Text>
                <Text style={{ fontSize: 9.5 }}>{value}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={s.inner}>
          <Text style={[s.h2, { marginTop: 15 }]}>In short</Text>
          <Text>{content.summary}</Text>
          <Text style={[s.h2, { marginTop: 15 }]}>How the business works</Text>
          <Steps
            titles={TEAM_STEPS[track]}
            facts={content.steps}
            labels={ABOUT_THEM}
          />
          <Figures
            title="Where it stands"
            figures={content.figures}
            labels={ABOUT_THEM}
          />
        </View>
        {footer}
      </Page>

      <Page size="LETTER" style={[s.page, { paddingTop: 16 }]}>
        <View style={s.inner}>
          <Text style={s.h2}>
            {startup ? "Why now and who else" : "Why change and who else"}
          </Text>
          <Facts
            labels={ABOUT_THEM}
            rows={[
              [startup ? "Why now" : "Why change now", content.context.one],
              ["Competition", content.context.two],
              ["Team", content.context.three],
              ...(used.length
                ? ([
                    [
                      "Tools they use",
                      { text: shorten(used.join(", "), 180), source: "told" },
                    ],
                  ] as [string, Fact][])
                : []),
            ]}
          />
          <Table
            title="Claims to check"
            sub="Claims with nothing behind them, or where the sources disagree."
            head={["Claim", "What we have", "Why check it"]}
            rows={content.claims.map((c) => [c.claim, c.have, c.why])}
          />
          {(content.unanswered.length > 0 || content.partly.length > 0) && (
            <View wrap={false}>
              <Text style={s.h2}>Gaps</Text>
              <View style={{ flexDirection: "row", gap: 24 }}>
                {(
                  [
                    ["Not answered", content.unanswered],
                    ["Answered in part", content.partly],
                  ] as const
                ).map(([title, items]) => (
                  <View key={title} style={{ flex: 1 }}>
                    <Text style={[s.h3, { marginBottom: 5 }]}>{title}</Text>
                    <Lines items={items} none="None." open />
                  </View>
                ))}
              </View>
            </View>
          )}
          <Table
            title="Where Veita could help"
            sub="Possibilities for the team to consider. Nothing here has been offered."
            head={["Need", "What they said", "What that could involve"]}
            rows={content.help.map((h) => [h.need, h.said, h.could])}
          />
          <Table
            title="Getting to market"
            sub="What they have so far, and where it's thin. This isn't a strategy."
            head={["Part", "What they have", "Where it's thin"]}
            rows={KEYS.map((key, i) => [
              market[i],
              content.market[key].have || "Not covered yet.",
              content.market[key].thin,
            ])}
          />
          <Questions items={content.questions} columns={1} />
          <View wrap={false}>
            <Text style={s.h2}>What this was written from</Text>
            <Text>{sources(session)}</Text>
          </View>
        </View>
        {footer}
      </Page>
    </Document>
  );
}

export const founderPdf = (
  session: Session,
  content: FounderContent,
  at: string,
) =>
  renderToBuffer(<FounderBrief session={session} content={content} at={at} />);

export const teamPdf = (session: Session, content: TeamContent, at: string) =>
  renderToBuffer(<TeamBrief session={session} content={content} at={at} />);
