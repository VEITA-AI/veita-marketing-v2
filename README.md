# Veita marketing site

Next.js (App Router) marketing site for Veita — the company studio behind Saga,
Kyndred, and the Origin / Transform doors.

## Routes

| Route | What it is |
| --- | --- |
| `/` | Home — the architecture (Studio, Kyn, Kyndred, Saga) and the two doors |
| `/studio` | The company studio and the compounding thesis |
| `/kyn` | What a Kyn is; Origin Kyn vs Transformation Kyn |
| `/kyndred` | The model trained on operating reality |
| `/saga` | The agentic operating platform, with the interactive Kyndred loop diagram |
| `/origin` | The door for companies built from zero |
| `/transform` | The door for established companies |
| `/contact` | Email fallback to the onboarding agent |
| `/start` | Intake form, then an interview with the onboarding agent. Shows a paused notice when either can't run |
| `/privacy` | What intake collects and how it is used |
| `/admin` | Passcode gate for founder sessions |

## Local development

```bash
npm install
npm run dev
```

## Environment

The site builds and renders without any of it. `/start` needs both storage
(`GOOGLE_CLOUD_PROJECT`) and an agent, and shows a paused notice with the contact
address until it has them.

| Variable | Used by | Notes |
| --- | --- | --- |
| `GOOGLE_CLOUD_PROJECT` | storage, agent | Vertex AI and Cloud Storage. No key. Preferred. |
| `GCP_PROJECT_NUMBER` | storage, agent | With the next three, signs in to Google from Vercel without a key |
| `GCP_SERVICE_ACCOUNT_EMAIL` | storage, agent | The account the site acts as |
| `GCP_WORKLOAD_IDENTITY_POOL_ID` | storage, agent | |
| `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID` | storage, agent | |
| `GOOGLE_CLOUD_LOCATION` | `/api/chat` | Defaults to `global` |
| `GEMINI_MODEL` | `/api/chat` | Defaults to `gemini-3.7-flash` |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | `/api/chat` | Gemini Developer API, if key auth is available |
| `ANTHROPIC_API_KEY` | `/api/chat` | Claude path |
| `CHAT_PROVIDER` | `/api/chat` | `gemini` \| `anthropic`; auto-selects otherwise |
| `ADMIN_PASSCODE` | `/api/admin` | `/admin` reports it is unconfigured without this |
| `INTAKE_ALERT_WEBHOOK` | `/api/session` | Slack incoming webhook. Posts the company name when someone completes intake |
| `SESSIONS_BUCKET` | `/api/session`, `/api/chat` | Defaults to `veita-marketing-sessions` |

### The onboarding agent

Runs on Gemini or Claude behind one interface; both stream the same SSE shape,
so the client never knows which answered. Resolution order: an explicit
`CHAT_PROVIDER`, then a configured GCP project, then a Gemini key, then an
Anthropic key.

**Veita's GCP does not permit API keys**, so the Gemini path uses **Vertex AI
with Application Default Credentials**: set `GOOGLE_CLOUD_PROJECT`, supply no
key, and the SDK authenticates through `google-auth-library` — the metadata
server in GCP, `GOOGLE_APPLICATION_CREDENTIALS`, or a local
`gcloud auth application-default login`. On Vercel, set the four `GCP_*` variables
and the site signs in with Vercel's own identity (`src/lib/google.ts`). `.env.local` is already set up for
this; it is gitignored.

Model availability was probed directly against the project rather than assumed:

| Model | On `saga-496018` |
| --- | --- |
| `gemini-3.8-flash` | available |
| `gemini-3.7-flash` | available — the default |
| `gemini-3.6-flash` | available |
| `gemini-3.5-flash-lite` | available |
| any Pro (`gemini-3.1-pro`, `gemini-3-pro`) | **404 — not enabled** |

`gemini-2.5-pro` and `gemini-2.5-flash` shut down on 16 Oct 2026 and are not
used. An id the project can't reach returns a message saying so, rather than a
generic failure.

### Founder sessions

`/start` saves the intake answers before the interview opens. If they can't be
saved, the applicant is told and stays on the form. `/api/chat` takes a session
id and one message, reads the answers and history from the saved session, and
saves each exchange before marking the reply finished. A failed turn is not saved
and the applicant gets their words back.

The limits on message length and number of messages are at the top of
`src/app/api/chat/route.ts`. There is no per-visitor rate limit in the code, since
a serverless function can't keep one reliably. Set one in the Vercel firewall for
`/api/session`, `/api/chat` and `/api/admin`.

Storage is a private Cloud Storage bucket, one JSON object per session under
`sessions/{id}.json`, authenticated with the same ADC as the agent. Object
storage rather than a database: the volume is a handful of sessions, the shape
is a document, the only queries are "list" and "read one", and the whole archive
can be downloaded or handed to Saga without an export step. Firestore would have
forced a permanent choice of database mode and region for no benefit here.

### Uploaded files

The browser sends each file straight to the bucket through a one-off resumable
upload address, because Vercel refuses request bodies over 4.5 MB. Files are kept
at `uploads/{sessionId}/{fileId}`. `/api/files/complete` then checks the real size
and content, adds the file to the session, and has the agent read it once and write
notes. The interview uses the notes. A file the agent can't read is still kept.

The types and limits are in `src/lib/intake-files.ts`. Files are not scanned for
viruses. To delete someone's data, delete `sessions/{id}.json` and everything
under `uploads/{id}/` and `briefs/{id}/`.

### Briefs

`src/brief/` writes two PDFs from the form, the file notes and the interview. The
applicant can create a two-page starting brief once Kyndred has given its recap,
or when messages are running low. The team creates its own brief, up to four
pages, from `/admin`. Applicants can never fetch the team brief.

- `content.ts` lists the sections and the longest text each can hold.
- `write.ts` has the agent's instructions. Figures the applicant never gave are
  dropped.
- `pdf.tsx` is the layout. Its fonts are in `src/brief/fonts/`.

The words are kept at `briefs/{sessionId}/founder.json` and `team.json`, and the
PDF is made from them on each download. The page knows the recap has happened by
the phrase in `src/lib/interview.ts`, which Kyndred is told to use.

### Coming back later

The browser keeps the unsent form, then the session id, in `localStorage` for
seven days (`src/components/start/saved.ts`). The id is all it takes to read and
continue that conversation, so it is never put in a URL.

The bucket holds names, emails, business plans and uploaded files, so it has uniform
bucket-level access with **public access prevention enforced**.

`/admin` is the dashboard — passcode in, then the session list, and a transcript
with the intake answers beside it. The passcode is exchanged for a signed,
12-hour, httpOnly cookie; it is the HMAC key, so changing it signs everyone out.

## Design system

Structure follows SAGA's own theme (`SAGA/packages/frontend/src/theme.ts` and
`MOTION.md`) on Veita's unchanged palette — hairlines in two weights, `§` section
marks, one accent used rarely, a tight grotesque at −0.042em, and SAGA's easings
and durations. Over that sits an atmosphere layer drawn from how Linear, Stripe,
Resend, Railway and Cursor build presence.

Rules of the system:

- **No filled cards, no border radius on content.** Structure is rules and space.
  `IndexList` (numbered rows with a hanging indent) replaces every card grid.
- **Ember is the only fill.** It marks the one action, and underlines one word
  per page (`Mark`) — SAGA's signature move in our accent.
- **Atmosphere, not decoration.** `.atmos` draws two large blooms anchored
  off-canvas and clipped by the section, over a 3.5%-opacity grain. `.sweep` is a
  single raking light across a band. Both are built from the existing palette; no
  new colour is introduced.
- **One anchoring artifact per page.** The Kyndred loop sits in a lifted panel
  (`.panel-lift`) rather than flat on the ground.
- **Motion is one-shot for content.** `Reveal` uses an IntersectionObserver with
  SAGA's outExpo / 320ms / 8px-cap. CSS scroll-driven animation is used *only*
  for the atmosphere: a `view()` timeline is scrubbed rather than one-shot, so
  driving copy with it makes sections render blank at scroll 0 and fade out on
  the way up.
- Everything collapses to a hard cut under `prefers-reduced-motion`.
- **A phone is not a narrow desktop.** Vertical rhythm is roughly two thirds of
  the desktop value under `md`, mono captions have an 10.5px floor, tap targets
  reach ~40px, and any two-up row that would leave either half under ~40ch
  stacks instead. Verified at 320 / 360 / 390 / 430px: no page scrolls
  horizontally.

Tokens live in `src/app/globals.css` (`:root`). Shared furniture is in
`src/components/site/`.

## Assets

Everything is served locally — the site makes **zero external requests**.

- Fonts are self-hosted in `public/fonts` (latin + latin-ext woff2, 220 KB
  total). DM Sans and Outfit are variable fonts, so one file covers each weight
  range. `@font-face` rules are at the top of `globals.css`.
- The logo is inline SVG in `src/components/site/VeitaLogo.tsx` so it inherits
  theme tokens; `public/veita-mark.svg` and `public/favicon.svg` are the
  standalone copies.
