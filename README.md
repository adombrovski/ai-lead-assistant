# AI Lead Assistant: Northwind Dental demo

An AI front desk for a small clinic. Visitors ask questions by **chat or by voice**. The assistant answers only from the clinic's own knowledge base (RAG), qualifies the request, and saves it as a **scored lead** after explicit consent. Hot leads get a **follow-up email draft**, and the clinic watches everything arrive on a **live dashboard**.

**Live demo:** https://ai-lead-assistant-seven.vercel.app · **Dashboard:** https://ai-lead-assistant-seven.vercel.app/dashboard

> Northwind Dental is a fictional clinic. All names, prices and contacts in the knowledge base are made up.

## What it does

| | |
|---|---|
| **RAG chat** | Answers about treatments, prices, hours and insurance from 12 Markdown files (43 chunks in pgvector). Says "I don't have that information" instead of guessing. |
| **Voice calls** (Vapi) | The same assistant by voice, inside the same chat widget, with a live transcript. It looks up the knowledge base with a `search_knowledge` tool. |
| **Confirmation card** | Speech recognition mishears names and numbers. Before saving a voice request, the assistant shows the details on screen: the caller fixes them by typing or by voice, ticks consent and presses *Confirm and send*. |
| **Lead qualification** | A `save_lead` tool collects name, contact, service, urgency and preferred time. One contact method is enough. Inputs are validated with zod. |
| **Consent (GDPR)** | Nothing is stored without consent: a checkbox in chat, a verbal "yes" or the card's checkbox on a call. Visitors can delete their data from the widget. |
| **Lead scoring** | 0–100 plus a hot (≥70), warm (40–69) or cold label, with a one-line reason. |
| **Follow-up draft** | Hot leads get an email draft built from clinic facts. It is shown on the dashboard, marked "Draft — not sent", and never sent. |
| **Live dashboard** | New and updated leads appear without reloading (Supabase Realtime). Your own requests are shown in full; other visitors' names and contacts are masked, including in transcripts. |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    W[Chat + voice widget]
    D[Dashboard]
  end

  subgraph Vercel["Next.js on Vercel"]
    CHAT["/api/chat<br/>streamText + save_lead"]
    VAPI["/api/vapi<br/>webhook: tools + end-of-call"]
    CONF["/api/voice/confirm<br/>card → lead"]
    LEADS["/api/leads<br/>redacted view"]
    SAVE["saveLead()<br/>validate → upsert → score → draft → notify"]
  end

  subgraph Supabase
    DOCS[(documents<br/>pgvector HNSW)]
    L[(leads)]
    U[(usage_daily)]
    RT{{Realtime broadcast}}
  end

  OAI[OpenAI<br/>gpt-4.1-mini + embeddings]
  V[Vapi<br/>Deepgram STT · TTS · LLM]

  W -- text --> CHAT
  W -- audio --> V
  V -- tool calls --> VAPI
  W -- Confirm and send --> CONF
  CHAT -- match_documents --> DOCS
  VAPI -- search_knowledge --> DOCS
  CHAT --> SAVE
  VAPI --> SAVE
  CONF --> SAVE
  SAVE --> L
  SAVE --> OAI
  CHAT --> OAI
  SAVE --> RT
  RT --> D
  D --> LEADS --> L
  CHAT & CONF -.-> U
```

### How RAG works

1. `npm run ingest` splits `knowledge/*.md` into ~800-character chunks with overlap, embeds them with `text-embedding-3-small`, and stores them in `documents` (pgvector with an HNSW index).
2. For every chat turn, the last two user messages are embedded. This keeps follow-ups like "and on Saturday?" in context. `match_documents` returns the 6 closest chunks above a similarity of 0.25.
3. The chunks go into the system prompt inside a `<knowledge>` block that is marked as data. The model answers only from it.
4. On calls, the assistant calls the `search_knowledge` tool, which runs the same search.

Measured on the seed data: "how much is whitening" scores 0.69 against the whitening file. "Do you remove tattoos" scores 0.22, below the threshold, so the assistant says it doesn't know.

## Embed it on any website

The same widget ships as a script for other sites: one snippet, mounted in a shadow root so the host page's CSS and the widget's CSS never touch. Live demo on a deliberately ugly "other site": [/embed-demo.html](https://ai-lead-assistant-seven.vercel.app/embed-demo.html).

```html
<script>
  (function (w, d, s, o, f, js, fjs) {
    w[o] = w[o] || function () { (w[o].q = w[o].q || []).push(arguments); };
    js = d.createElement(s); fjs = d.getElementsByTagName(s)[0];
    js.type = "module"; js.src = f; js.async = true;
    fjs.parentNode.insertBefore(js, fjs);
  })(window, document, "script", "nw", "https://ai-lead-assistant-seven.vercel.app/widget/widget.js");
  nw("init");
</script>
```

- **Control:** `nw("open")`, `nw("close")`, `nw("call")`, `nw("send", "How much is whitening?")`. Calls made before the script loads are queued; a bad call logs a warning and never breaks the page.
- **Events:** `northwind:ready` and `northwind:lead-saved` (`detail.source` is `chat` or `voice`) on `window`.
- **Isolation:** Tailwind CSS is injected into the shadow root, `rem` is rewritten to `px` (the host's root font size can't resize the widget) and `@property` defaults move to `:host` (browsers ignore `@property` in a shadow root). Base styles sit on an inner root, so even `* { color: red !important }` on the page doesn't leak in.
- **Size:** `widget.js` is ~460 KB minified; the voice SDK (~340 KB) loads only when a call starts. No source maps are published.
- **Server:** CORS is open only for the widget's files and the four endpoints it calls (`lib/embed/cors.ts`); the Vapi webhook and the dashboard API stay same-origin. Voice calls work only on origins allowed by the Vapi public key; chat works anywhere.
- **Build:** `npm run build:widget` (part of `npm run build`) → `public/widget/`.

Full integration guide (commands, events, CSP, troubleshooting): [docs/embed.md](docs/embed.md).

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript |
| AI | Vercel AI SDK 7, OpenAI `gpt-4.1-mini`, `text-embedding-3-small` |
| Voice | Vapi Web SDK (Deepgram nova-3 transcription, Vapi voice), assistant created from code |
| Data | Supabase Postgres + pgvector, Realtime broadcast, row-level security on all tables |
| Validation | zod |
| Tests | Vitest: 163 tests |
| Hosting | Vercel |

## Safety and privacy

- **Prompt-injection resistance.** Rules are fixed in the system prompt. Visitor text and knowledge chunks are treated as data. The assistant refuses to reveal its instructions or change role (tested live).
- **Consent first.** `save_lead` refuses without consent (`consent_required`). The consent text is the same in chat and on the card.
- **Redaction.** `/api/leads` returns other visitors' leads with initials, a masked contact, and transcripts scrubbed of emails, phone numbers (typed or spoken) and names. This includes non-Latin names.
- **Server-only secrets.** The service-role key is used only on the server. The browser gets no direct table access (RLS enabled, no policies).
- **Webhook auth.** `/api/vapi` checks a shared secret header with a constant-time comparison.
- **Limits.**
  - Messages: 1000 characters each, 20 messages of history.
  - Rate limit: 20 requests per minute per IP.
  - Daily caps: 300 chat messages and 20 calls. When a cap is hit, the visitor sees "The demo has reached today's limit, please try again tomorrow."
  - Calls end after 3 minutes.
- **Vapi public key** is restricted to this site's origin and this one assistant; transient assistants are disabled.

**Known limitations of a demo:**
- The per-IP rate limit lives in memory, so it is per server instance and not global.
- The voice daily cap is checked when the widget starts a call. A determined user could bypass it with the public key, but only from this site's origin.
- The Realtime channel is public: anyone can trigger a dashboard refetch, but no data travels over it.
- The visitor's session id is sent as a query parameter to `/api/leads`.

## Cost per conversation

Measured from real usage while building the demo:

| | Cost |
|---|---|
| **Voice call** (Vapi, all-in: transcription, voice, LLM, platform) | **≈ $0.09 per minute**; a full 3-minute call ≈ $0.28 |
| **Chat**: 10 turns, ~2.5k input + ~100 output tokens per turn, plus one scoring call and one draft | **≈ $0.01–0.02** |
| Embeddings (whole knowledge base, one-time) | < $0.001 |

Chat cost assumes `gpt-4.1-mini` at $0.40 per 1M input tokens and $1.60 per 1M output tokens; check current pricing. The chat system prompt with 6 knowledge chunks is about 1.8k tokens. For voice, the platform fee ($0.05/min) and text-to-speech (~$0.025/min) are most of the cost.

## Run it locally

You need accounts at OpenAI, Supabase and Vapi.

```bash
npm install
cp .env.example .env.local   # fill in the keys, see comments in the file
```

1. **Database:** in the Supabase SQL editor, run [`supabase/schema.sql`](supabase/schema.sql). It creates the tables, vector search, the usage counter and grants.
2. **Knowledge base and demo leads:**
   ```bash
   npm run ingest
   npm run seed
   ```
3. **Start:**
   ```bash
   npm run dev
   ```
4. **Voice (optional).** Vapi must reach your webhook, so you need a public URL: the Vercel URL, or a tunnel such as `npx cloudflared tunnel --url http://localhost:3000`. Put that URL in `PUBLIC_BASE_URL`, then run:
   ```bash
   npm run vapi:setup
   ```
   The script creates or updates the assistant and prints `NEXT_PUBLIC_VAPI_ASSISTANT_ID`.

Tests:

```bash
npm test
```

## How it was built

This project was built with AI coding agents (Claude Code), with a process meant to keep an AI's speed without its usual mess:

1. **Spec first.** [`SPEC.md`](SPEC.md) fixes goals, anti-goals, data model, safety rules and acceptance checks before any code.
2. **Plan.** [`docs/superpowers/plans/`](docs/superpowers/plans/) splits the spec into 11 tasks, each with exact interfaces and the tests that prove it.
3. **Test-driven tasks.** Every behaviour started as a failing test: validation, redaction, scoring, chat limits, Vapi parsing, the confirmation card, the timeline. There are 163 tests.
4. **Independent review.** A fresh reviewer read the whole branch. Its findings, such as names in non-Latin scripts and spoken phone numbers slipping through redaction, were fixed test-first.
5. **Live testing.** Real calls and chats exposed what tests could not: a missing database grant, retrieval missing multi-part questions, doubled captions on the second call, mis-heard phone numbers, and a call panel that ended up off-screen. The confirmation card and the single chat-and-voice widget came out of this round.

## Project map

```
app/                  pages and API routes (chat, vapi webhook, voice start/confirm, leads, delete)
components/chat/      the chat + voice widget
components/voice/     call hook (Vapi), confirmation card, landing call button
components/dashboard/ live leads table
lib/rag/              chunking and vector search
lib/leads/            validation, scoring, follow-up drafts, redaction, saving
lib/vapi/             tool definitions, webhook parsing, confirmation card logic
lib/prompt.ts         system prompt for chat and voice
knowledge/            the clinic's knowledge base (Markdown)
supabase/             schema
scripts/              ingest, seed, Vapi assistant setup
tests/                Vitest suites
```
