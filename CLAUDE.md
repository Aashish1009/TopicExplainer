# CLAUDE.md — Research Paper Learning App

## Project Overview

A full-stack single-page web application that takes any research paper (PDF), topic name, or URL as input and generates an exhaustive, structured explanation with a built-in RAG chatbot.

**Personal tool — free-tier APIs only (Groq + Google Gemini). No database. No authentication. Session-only memory.**

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), TailwindCSS, React Markdown, PDF.js |
| Backend | Node.js + Express (API proxy to protect keys) |
| AI — Long context | Google Gemini (`gemini-1.5-flash`) |
| AI — Fast chat | Groq (`llama-3.3-70b-versatile`) |
| PDF Parsing | `pdf-parse` (backend), fallback `pdf.js` (frontend) |
| Persistence | None — in-memory session state only |

---

## Project Structure

```
research-explainer/
├── backend/
│   ├── server.js              # Express server, API proxy
│   ├── routes/
│   │   ├── explain.js         # POST /api/explain
│   │   ├── chat.js            # POST /api/chat
│   │   └── parse-pdf.js       # POST /api/parse-pdf
│   ├── services/
│   │   ├── gemini.js          # Gemini API wrapper
│   │   ├── groq.js            # Groq API wrapper
│   │   └── chunker.js         # Text chunking + TF-IDF retrieval
│   ├── prompts/
│   │   └── system-prompt.js   # Master explanation prompt builder
│   ├── .env                   # PORT only (keys passed per-request)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── components/
│   │   │   ├── InputPanel.jsx
│   │   │   ├── ExplanationView.jsx
│   │   │   ├── ChatPanel.jsx
│   │   │   ├── SectionNav.jsx
│   │   │   ├── LoadingState.jsx
│   │   │   └── ResourceCard.jsx
│   │   ├── hooks/
│   │   │   ├── useExplainer.js
│   │   │   ├── useChat.js
│   │   │   └── useSession.js
│   │   ├── utils/
│   │   │   └── markdownParser.js
│   │   ├── index.css
│   │   └── vite.config.js
│   └── package.json
└── README.md
```

---

## Implementation Order

Build strictly in this sequence — each step depends on the previous:

1. Backend scaffold: `server.js` + `.env` + `GET /api/health → { status: "ok" }`
2. PDF parsing route: `parse-pdf.js` — test with a sample PDF
3. Gemini service: `gemini.js` — SSE streaming working end-to-end
4. Explain route: `explain.js` + system prompt + session Map
5. Groq service: `groq.js` + streaming
6. Chat route: `chat.js` + `chunker.js` + RAG retrieval
7. Frontend scaffold: Vite + Tailwind + phase-based routing (INPUT → LOADING → RESULT)
8. `InputPanel` — all three tabs + API key inputs + validation
9. `LoadingState` — animated steps
10. `ExplanationView` — markdown rendering + custom renderers + streaming display
11. `SectionNav` — heading extraction + scroll tracking
12. `ChatPanel` — full chat UI + SSE streaming + suggested questions
13. `ResourceCard` — styled cards
14. All hooks: `useExplainer`, `useChat`, `useSession`
15. Responsive layout: chat drawer on mobile, hide nav on small screens
16. Error handling: all edge cases
17. `README.md` — full setup instructions

---

## Backend Implementation Details

### `server.js`
- Express on `PORT` from `.env` (default `3001`)
- CORS enabled for `localhost:5173` only
- Body parser: JSON with 50 MB limit + `urlencoded`
- Multipart: `multer` with memory storage (no disk writes)
- Routes: `/api/parse-pdf`, `/api/explain`, `/api/chat`
- Global error handler returning `{ error: message }` JSON

### `routes/parse-pdf.js` — `POST /api/parse-pdf`
- Accepts multipart upload, field name `"pdf"`, max 20 MB
- Uses `pdf-parse` to extract raw text from buffer
- Clean extracted text: remove excessive whitespace, fix broken words, normalize unicode
- Detect sections: numbered headings, ALL CAPS, or markdown-style headings
- Returns `{ text, pageCount, wordCount, detectedSections }`

### `routes/explain.js` — `POST /api/explain`
- Body: `{ inputType: "pdf"|"topic"|"url", content: string, apiKeys: { gemini, groq } }`
- For `"url"`: fetch server-side with `node-fetch`, strip HTML (remove all tags/scripts/styles)
- Build prompt from `prompts/system-prompt.js`
- Call Gemini 1.5 Flash with streaming via SSE:
  - `res.setHeader('Content-Type', 'text/event-stream')`
  - Chunks: `data: {"chunk": "..."}\n\n`
  - Completion: `data: {"done": true}\n\n`
- Store `{ explanation, chunks }` in server-side `Map` keyed by UUID `sessionId`
- Return `sessionId` to client
- Auto-clear session after 2 hours via `setTimeout`

### `routes/chat.js` — `POST /api/chat`
- Body: `{ sessionId, message, history: [{role, content}], apiKeys: { gemini, groq } }`
- Retrieve session from Map; if missing → `"Session expired. Please re-upload your document."`
- RAG context: score chunks with TF-IDF against the user message, take top 5
- System prompt: include top 5 chunks as material context
- Include full conversation history + user message
- Call Groq (`llama-3.3-70b-versatile`) — stream response via SSE
- If question is beyond source material: answer from general knowledge, clearly label as `"Beyond the source material:"`

### `services/gemini.js`
- Package: `@google/generative-ai`
- Export: `async streamGemini({ apiKey, prompt, systemInstruction, onChunk, onDone })`
- Model: `gemini-1.5-flash`
- Config: `temperature: 0.3`, `maxOutputTokens: 8192`, `topP: 0.95`
- Retry once after 5 seconds on 429 rate limit errors

### `services/groq.js`
- Package: `groq-sdk`
- Export: `async streamGroq({ apiKey, messages, onChunk, onDone })`
- Model: `llama-3.3-70b-versatile`
- Config: `temperature: 0.4`, `max_tokens: 4096`, `stream: true`

### `services/chunker.js`
- `chunkText(text, chunkSize = 1500, overlap = 200)` — split on paragraph → sentence → hard boundary
- `findRelevantChunks(chunks, query, topK = 5)` — TF-IDF term frequency scoring

### `prompts/system-prompt.js`
- Export: `buildExplanationPrompt(content, inputType)`
- Inject at top: `"The user has provided a [research paper PDF / topic name / URL]. Here is the content: [content]"`
- Instruct model to produce output in this **exact** markdown structure:

```
## 🗺️ OVERVIEW SNAPSHOT
## 📖 SECTION 1: WHAT IS IT?
## 📖 SECTION 2: THE PROBLEM IT SOLVES
## 📖 SECTION 3: HOW IT WORKS
## 📖 SECTION 4: KEY CONCEPTS & TERMINOLOGY
## 📖 SECTION 5: ARCHITECTURE / STRUCTURE
## 📖 SECTION 6: EXAMPLES & ANALOGIES
## 📖 SECTION 7: DESIGN DECISIONS & TRADE-OFFS
## 📖 SECTION 8: RESULTS & EVIDENCE
## 📖 SECTION 9: LIMITATIONS & OPEN QUESTIONS
## 📖 SECTION 10: CONNECTIONS & BIGGER PICTURE
## 📖 SECTION 11: PRACTICAL APPLICATIONS
## 📖 SECTION 12: PREREQUISITES TO UNDERSTAND THIS
## 📚 RESOURCES & FURTHER READING
```

- Rules injected into prompt: never truncate, never say "etc", complete every thought, use formatting aggressively, explain every equation and symbol, no filler phrases

---

## Frontend Implementation Details

### `App.jsx`
- State machine: `INPUT → LOADING → RESULT`
- `INPUT`: `InputPanel` centered on screen
- `LOADING`: `LoadingState` with animated steps
- `RESULT`: three-column layout:
  - Left (220px fixed): `SectionNav` sticky sidebar
  - Center (flex-1, max-width 860px): `ExplanationView`
  - Right (380px fixed): `ChatPanel`
- All state via `useSession` hook; nothing persisted on page unload

### `InputPanel.jsx`
Three tabs:
1. **PDF Upload** — drag-and-drop zone, click-to-browse fallback, shows filename/page count/word count after parse, "Analyze Paper" button
2. **Topic** — large textarea with example chips ("Transformer Architecture", "CRISPR Gene Editing", "Reinforcement Learning", "Black Holes"), "Generate Explanation" button
3. **URL** — URL input, "Fetch & Explain" button

API Keys section (collapsible):
- Fields for Gemini API Key + Groq API Key, with eye toggle
- Label: `"Keys are sent to the local backend only. Never stored anywhere."`
- Stored in React state only — never `localStorage`
- Submit disabled if no content or no API keys

### `ExplanationView.jsx`
- Renders full markdown string with `react-markdown` + `remark-gfm`
- Custom renderers:
  - `h2`: add slugified `id` for anchor nav + amber left border accent
  - `code` blocks: `react-syntax-highlighter` (Prism, `vsDark` theme)
  - `blockquote`: callout box with left accent bar
  - `table`: full-width, striped rows, sticky header
  - `a`: open in new tab + external link icon
- Overview Snapshot section: bullets rendered as 2-column card-chip grid with icons
- Resources section: parse entries → render as `ResourceCard` components
- ASCII/diagram code blocks (`language="diagram"` or `"ascii"`): monospace scrollable box, dark background
- Blinking cursor at end while streaming

### `SectionNav.jsx`
- Fixed left sidebar, all section headings auto-generated from parsed markdown
- Active section via `IntersectionObserver`
- Smooth scroll on click
- Reading progress bar at top (`X%`)
- Collapses to icons-only below 1400px

### `ChatPanel.jsx`
- Fixed right sidebar, full height
- Header: "Ask about this paper" + session status chip
- Messages: scrollable, auto-scroll to latest
  - User: right-aligned, accent background
  - Assistant: left-aligned, "📚 Source:" label showing chunk used
- Input: textarea at bottom (Enter = send, Shift+Enter = newline)
- Suggested questions before first message (dynamically generated from explanation):
  - "Can you explain [Section 3] in simpler terms?"
  - "What are the main limitations?"
  - "Give me a concrete example of how this works"
  - "What should I read next to go deeper?"
  - "Quiz me on this topic"
- Typing indicator (animated dots) while waiting
- Token-by-token streaming
- Copy button on each response

### `LoadingState.jsx`
5 sequential animated steps:
1. Parsing document...
2. Extracting key concepts...
3. Building explanation structure...
4. Generating deep-dive content...
5. Compiling resources...

- Each step animates in as streaming progresses (fake timing is acceptable)
- Live character count of generated content so far
- Subtle animated background

### `ResourceCard.jsx`
- Fields: bold title, clickable truncated URL, one-line description
- Category badge: `Primary | Blog | Video | Code | Course | Paper`
- Favicon placeholder using a colored initial
- Hover: slight lift effect

### Hooks

**`useExplainer.js`**
- Manages SSE connection to `/api/explain`
- Parses chunks, appends to explanation state
- Status: `idle | loading | streaming | done | error`
- Stores `sessionId` returned from backend on done

**`useChat.js`**
- Manages `messages` array
- POSTs to `/api/chat` with `sessionId + message + history`
- Appends SSE stream to last assistant message in real-time
- Handles session-expired error: inline banner with "Re-upload document" button

**`useSession.js`**
- Stores: `sessionId`, `inputType`, `inputLabel`, `extractedText`, `explanationMarkdown`
- Pure React state — nothing touches `localStorage` or `sessionStorage`
- Exports `clearSession()` — called on new upload

---

## Styling & UI Design

**Aesthetic: Dark Academic**

| Token | Value |
|---|---|
| Background | `#0f1117` (slate-900 / slate-800, never full black) |
| Text | Off-white |
| Primary accent | Amber `#f59e0b` |
| Secondary accent | Blue `#3b82f6` |
| Body font | Geist (Google Fonts / CDN) |
| Code font | JetBrains Mono |

**Layout rules:**
- All three panels scroll independently — the page itself does NOT scroll
- Below 1200px: `ChatPanel` moves to a bottom drawer triggered by a floating button
- Below 768px: `SectionNav` hides completely
- Center column body: `max-width: 720px`, `line-height: 1.8`, `font-size: 16px`

**Component styling:**
- `h2` sections: large, thin amber underline, generous top margin
- Inline code: amber-tinted background, monospace
- Overview Snapshot cards: dark card + hover glow in amber
- Smooth fade-in animation for each section as it streams in

---

## Environment & Setup

### Backend `.env`
```
PORT=3001
```
> API keys are passed per-request from the frontend — never stored in `.env`.

### Scripts

**Backend `package.json`:**
```json
"start": "node server.js",
"dev": "nodemon server.js"
```

**Frontend `package.json`:**
```json
"dev": "vite",
"build": "vite build"
```

### `vite.config.js`
```js
server: {
  proxy: {
    '/api': 'http://localhost:3001'
  }
}
```

### Running locally
```bash
# Terminal 1
cd backend && npm install && npm run dev

# Terminal 2
cd frontend && npm install && npm run dev
```

API key sources:
- Gemini: https://aistudio.google.com
- Groq: https://console.groq.com

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Scanned/image PDF (no text) | "This appears to be a scanned PDF. Text extraction failed. Try copy-pasting the content as a topic instead." |
| Invalid API key (401/403) | Inline error with link to get keys |
| Rate limit (429) | "Rate limit reached. Wait 60 seconds and try again." + countdown timer |
| Network error mid-stream | "Connection interrupted. The partial explanation has been saved. Retry to continue." — keep streamed content |
| Empty topic input | Disable submit button + hint text |
| URL fetch fails | "Could not fetch this URL. Try copy-pasting the text content directly." |
| Session expired in chat | "Your session has expired (2 hour limit). Re-upload your document to continue." |
| File > 20 MB | Client-side check before upload — show error immediately |

---

## Quality Requirements

- Everything streams — no spinner-then-dump pattern
- Explanation text streams visibly in real-time
- Chat responses stream token by token
- Zero configuration beyond entering API keys in the UI
- Two browser tabs must have fully independent sessions
- Must handle papers up to 50 pages without breaking (chunker handles this)
- API keys: passed at request time only — never hardcoded, never logged, never stored beyond React state
- Zero extra dependencies — no LangChain, no LlamaIndex, no vector DBs
