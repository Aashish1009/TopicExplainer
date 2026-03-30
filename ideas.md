Build a full-stack Research Paper Learning App — a single-page web application that takes any research paper (PDF), topic name, or URL as input and generates an exhaustive, structured explanation with a built-in RAG chatbot. This is a personal tool, so use only free-tier APIs (Groq + Google Gemini). No database. No authentication. Session-only memory — all data is lost on page close/refresh.

---

## TECH STACK

Frontend: React (Vite), TailwindCSS, React Markdown, PDF.js
Backend: Node.js + Express (minimal API proxy to protect API keys)
AI APIs: Google Gemini (gemini-1.5-flash for long context + vision), Groq (llama-3.3-70b-versatile for fast chat)
PDF Parsing: pdf-parse (Node backend), fallback to pdf.js on frontend
No database. No vector store. In-memory session state only.

---

## PROJECT STRUCTURE

research-explainer/
├── backend/
│   ├── server.js              # Express server, API proxy
│   ├── routes/
│   │   ├── explain.js         # POST /api/explain — generates full explanation
│   │   ├── chat.js            # POST /api/chat — RAG chatbot
│   │   └── parse-pdf.js       # POST /api/parse-pdf — extracts text from PDF
│   ├── services/
│   │   ├── gemini.js          # Gemini API wrapper
│   │   ├── groq.js            # Groq API wrapper
│   │   └── chunker.js         # Text chunking utility
│   ├── prompts/
│   │   └── system-prompt.js   # The master explanation prompt
│   ├── .env                   # GEMINI_API_KEY, GROQ_API_KEY, PORT
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── components/
│   │   │   ├── InputPanel.jsx       # Upload PDF / enter topic / paste URL
│   │   │   ├── ExplanationView.jsx  # Renders the full structured explanation
│   │   │   ├── ChatPanel.jsx        # RAG chatbot sidebar
│   │   │   ├── SectionNav.jsx       # Sticky left nav for jumping to sections
│   │   │   ├── LoadingState.jsx     # Animated loading with progress steps
│   │   │   └── ResourceCard.jsx     # Renders each resource link card
│   │   ├── hooks/
│   │   │   ├── useExplainer.js      # Calls /api/explain, manages state
│   │   │   ├── useChat.js           # Calls /api/chat, manages chat history
│   │   │   └── useSession.js        # Session context — stores extracted text + explanation
│   │   ├── utils/
│   │   │   └── markdownParser.js    # Parses sections from markdown response
│   │   ├── index.css
│   │   └── vite.config.js
│   └── package.json
└── README.md

---

## BACKEND IMPLEMENTATION

### server.js
- Express app on PORT from .env (default 3001)
- CORS enabled for localhost:5173
- Body parser: json with 50mb limit, urlencoded
- Multipart form data: use multer for PDF uploads (memory storage, no disk writes)
- Mount routes: /api/parse-pdf, /api/explain, /api/chat
- Global error handler that returns { error: message } JSON

### routes/parse-pdf.js
- POST /api/parse-pdf
- Accepts multipart form upload (field name: "pdf")
- Use pdf-parse to extract raw text from buffer
- Clean the extracted text: remove excessive whitespace, fix broken words across lines, normalize unicode
- Detect sections by looking for patterns like numbered headings, ALL CAPS headings, or markdown-style headings
- Return JSON: { text: string, pageCount: number, wordCount: number, detectedSections: string[] }
- Max file size: 20MB

### routes/explain.js
- POST /api/explain
- Request body: { inputType: "pdf"|"topic"|"url", content: string, apiKeys: { gemini: string, groq: string } }
- For "url" inputType: fetch the URL server-side using node-fetch, extract readable text using a simple HTML stripper (remove all tags, scripts, styles)
- Build the full prompt: system prompt from prompts/system-prompt.js + the content
- Call Gemini 1.5 Flash via services/gemini.js with streaming enabled
- Stream the response back to the frontend using SSE (Server-Sent Events): res.setHeader('Content-Type', 'text/event-stream')
- Send chunks as: data: {"chunk": "..."}\n\n
- On completion send: data: {"done": true}\n\n
- Store the full explanation text in a server-side Map keyed by a sessionId (generated UUID, returned to client)
- Also store the original extracted content (chunked) in the same Map
- Session Map auto-clears after 2 hours using setTimeout

### routes/chat.js
- POST /api/chat
- Request body: { sessionId: string, message: string, history: [{role, content}], apiKeys: { gemini: string, groq: string } }
- Retrieve session data (explanation + source chunks) from the server-side Map using sessionId
- If sessionId not found: return error "Session expired. Please re-upload your document."
- Build RAG context: take the source text chunks, use a simple keyword + TF-IDF scoring approach to find the top 5 most relevant chunks to the user's message
- Build the chat prompt:
  SYSTEM: "You are a research assistant. You have deep knowledge of the following material. Use it to answer questions thoroughly. Always cite which part of the material you're drawing from. Material: [top 5 relevant chunks joined]"
  Include full conversation history
  Add user message
- Call Groq API (llama-3.3-70b-versatile) for fast response — stream the response back via SSE
- If the question seems to go beyond the source material, answer from general knowledge but clearly label it as "Beyond the source material:"

### services/gemini.js
- Use the @google/generative-ai npm package
- Export async function streamGemini({ apiKey, prompt, systemInstruction, onChunk, onDone })
- Model: gemini-1.5-flash
- Config: temperature 0.3, maxOutputTokens 8192, topP 0.95
- Handle rate limit errors (429): retry once after 5 seconds
- Handle all other errors: throw with message

### services/groq.js
- Use the groq-sdk npm package
- Export async function streamGroq({ apiKey, messages, onChunk, onDone })
- Model: llama-3.3-70b-versatile
- Config: temperature 0.4, max_tokens 4096, stream: true
- Handle errors cleanly

### services/chunker.js
- Export function chunkText(text, chunkSize = 1500, overlap = 200)
- Split text into chunks of ~chunkSize characters with overlap
- Try to split on paragraph boundaries first (double newline), then sentence boundaries (. ), then hard split
- Export function findRelevantChunks(chunks, query, topK = 5)
- Simple TF-IDF: score each chunk by term frequency of query words, return top K

### prompts/system-prompt.js
- Export the master system prompt as a template function: buildExplanationPrompt(content, inputType)
- The prompt instructs the model to produce output in this EXACT markdown structure:

## 🗺️ OVERVIEW SNAPSHOT
[8-15 bullet points covering: what it is, why it exists, key components, key results]

## 📖 SECTION 1: WHAT IS IT?
[Full formal definition + plain language restatement + field context]

## 📖 SECTION 2: THE PROBLEM IT SOLVES
[What was broken before, historical context, who needs this and why]

## 📖 SECTION 3: HOW IT WORKS
[Complete mechanistic walkthrough, numbered steps, explain every component]

## 📖 SECTION 4: KEY CONCEPTS & TERMINOLOGY
[Every technical term defined in context, mini-glossary format]

## 📖 SECTION 5: ARCHITECTURE / STRUCTURE
[ASCII/Unicode diagram of the system, model, or conceptual map]

## 📖 SECTION 6: EXAMPLES & ANALOGIES
[Minimum 3 worked examples, at least one end-to-end walkthrough]

## 📖 SECTION 7: DESIGN DECISIONS & TRADE-OFFS
[Why these choices, what alternatives exist, what was sacrificed]

## 📖 SECTION 8: RESULTS & EVIDENCE
[Quantitative + qualitative findings, explain every metric]

## 📖 SECTION 9: LIMITATIONS & OPEN QUESTIONS
[What it doesn't solve, failure modes, assumptions, open research]

## 📖 SECTION 10: CONNECTIONS & BIGGER PICTURE
[How it fits the field, what it builds on, what it enables]

## 📖 SECTION 11: PRACTICAL APPLICATIONS
[Real-world use cases, who uses it, how, implementation notes]

## 📖 SECTION 12: PREREQUISITES TO UNDERSTAND THIS
[Background knowledge required, ordered foundational to advanced]

## 📚 RESOURCES & FURTHER READING
[Organized by: Primary Sources | Explanatory Resources | Code & Repos | Courses | Related Papers]
[Each resource: Title + URL + one sentence on why it's valuable]

- Instruct the model: never truncate, never say "etc", complete every thought, use formatting aggressively, explain every equation and symbol, no filler phrases
- At the top of the prompt inject the inputType context: "The user has provided a [research paper PDF / topic name / URL]. Here is the content: [content]"

---

## FRONTEND IMPLEMENTATION

### App.jsx
- State machine with 3 phases: INPUT → LOADING → RESULT
- In INPUT phase: show InputPanel centered on screen
- In LOADING phase: show LoadingState with animated steps
- In RESULT phase: show three-column layout:
  Left column (220px fixed): SectionNav sticky sidebar
  Center column (flex-1, max-width 860px): ExplanationView
  Right column (380px fixed): ChatPanel
- Store sessionId, explanation markdown, and source text in React state (useSession hook)
- On page unload: clear everything (no persistence)

### InputPanel.jsx
Three input modes with a tab switcher at the top:
1. PDF Upload tab:
   - Large drag-and-drop zone (dashed border, upload icon)
   - Click to browse fallback
   - Show filename + page count + word count after successful parse
   - "Analyze Paper" button
2. Topic tab:
   - Large textarea: "Enter any topic, concept, or technology..."
   - Example chips below: "Transformer Architecture", "CRISPR Gene Editing", "Reinforcement Learning", "Black Holes"
   - "Generate Explanation" button
3. URL tab:
   - URL input field
   - "Fetch & Explain" button

API Keys section (collapsible, shown below the tabs):
- Two input fields: Gemini API Key, Groq API Key
- Eye toggle to show/hide
- Small text: "Keys are sent to the local backend only. Never stored anywhere."
- Store keys in React state only (not localStorage)

Validation: disable submit button if no content entered or no API keys provided

### ExplanationView.jsx
- Receives the full markdown string (streamed in real-time)
- Render using react-markdown with remark-gfm plugin (tables, strikethrough, etc.)
- Custom renderers:
  - h2 tags get an id attribute (slugified) for anchor navigation + a subtle left border accent
  - code blocks: syntax highlighted using react-syntax-highlighter (Prism, theme: vsDark)
  - blockquote: styled as a callout box with a left accent bar
  - table: full-width, striped rows, sticky header
  - a tags: open in new tab, show external link icon
- The Overview Snapshot section (first ## heading) gets special treatment: render its bullets as card-style chips in a 2-column grid, each with an icon
- The Resources section: parse each resource entry and render as ResourceCard components
- ASCII diagrams (inside code blocks with language "diagram" or "ascii"): render in a monospace scrollable box with a dark background
- Show a blinking cursor at the end while streaming is still in progress

### SectionNav.jsx
- Fixed left sidebar showing all section headings
- Auto-generated from the parsed markdown headings
- Active section highlighted based on scroll position (IntersectionObserver)
- Smooth scroll to section on click
- Shows a small progress bar at the top: "Reading progress X%"
- Collapses to icons-only on screens < 1400px

### ChatPanel.jsx
- Fixed right sidebar, full height
- Header: "Ask about this paper" with a small chip showing the session status
- Message list: scrollable, auto-scrolls to latest
- User messages: right-aligned, accent background
- Assistant messages: left-aligned, with a "📚 Source:" label showing which chunk was used
- Input: textarea at the bottom (Enter to send, Shift+Enter for newline)
- Suggested questions shown before first message:
  "Can you explain [Section 3] in simpler terms?"
  "What are the main limitations?"
  "Give me a concrete example of how this works"
  "What should I read next to go deeper?"
  "Quiz me on this topic"
- These are generated dynamically from the explanation content
- Show typing indicator (animated dots) while waiting for response
- Stream chat responses token by token
- Each response includes a "Copy" button

### LoadingState.jsx
Animated progress with 5 sequential steps shown:
1. ✅ Parsing document...
2. ✅ Extracting key concepts...
3. ✅ Building explanation structure...
4. ✅ Generating deep-dive content...
5. ✅ Compiling resources...
Each step animates in as the streaming progresses (fake timing is fine, just make it feel alive)
Show a live character count of how much has been generated so far
Subtle animated background

### ResourceCard.jsx
- Card with: title (bold), URL (clickable, truncated), one-line description
- Category badge: Primary | Blog | Video | Code | Course | Paper
- Favicon placeholder using a colored initial
- Hover: slight lift effect

### useExplainer.js hook
- Manages the SSE connection to /api/explain
- On call: POST request to get SSE stream
- Parse incoming chunks, append to explanation state
- Track streaming status: idle | loading | streaming | done | error
- On done: store sessionId returned from backend

### useChat.js hook
- Manages chat state: messages array
- On send: POST to /api/chat with sessionId + message + history
- Parse SSE stream, append to last assistant message in real-time
- Handle session-expired error gracefully: show inline error with "Re-upload document" button

### useSession.js hook
- Stores: sessionId, inputType, inputLabel (filename or topic), extractedText, explanationMarkdown
- All in React state — nothing touches localStorage or sessionStorage
- Export clearSession() that resets everything (called on new upload)

---

## STYLING & UI DESIGN

Use TailwindCSS throughout. Design aesthetic: dark academic — dark slate background (#0f1117), off-white text, warm amber accent (#f59e0b), subtle blue secondary accent (#3b82f6).

Specific requirements:
- Font: Use Geist (from Google Fonts or CDN) for UI, JetBrains Mono for code blocks
- The three-column layout must be fully responsive: below 1200px, ChatPanel moves to a bottom drawer triggered by a floating button. Below 768px, SectionNav hides completely.
- All panels scroll independently — the page itself should not scroll
- Smooth fade-in animations for each section as it streams in
- The explanation text must be highly readable: max-width 720px in the center column, line-height 1.8, font-size 16px body
- Inline code: amber-tinted background, monospace
- Section headings (##): large, with a thin amber underline, plenty of top margin
- The Overview Snapshot cards: dark card with hover glow effect in amber
- No harsh full-black backgrounds — use slate-900 or slate-800

---

## ENVIRONMENT & SETUP

.env file (backend):
PORT=3001
(API keys are passed per-request from frontend — not stored in .env)

package.json scripts (backend):
"start": "node server.js"
"dev": "nodemon server.js"

package.json scripts (frontend):
"dev": "vite"
"build": "vite build"

Frontend vite.config.js: proxy /api to http://localhost:3001

README.md must include:
- Prerequisites: Node 18+
- Setup steps: npm install in both /backend and /frontend
- How to run: two terminals, npm run dev in each
- How to get free API keys: link to aistudio.google.com (Gemini) and console.groq.com (Groq)
- Usage instructions

---

## ERROR HANDLING & EDGE CASES

- PDF has no extractable text (scanned image PDF): detect and show error "This appears to be a scanned PDF. Text extraction failed. Try copy-pasting the content as a topic instead."
- API key invalid: catch 401/403 from Gemini/Groq and show inline error with link to get keys
- Rate limit hit: show "Rate limit reached. Wait 60 seconds and try again." with a countdown timer
- Network error during streaming: show "Connection interrupted. The partial explanation has been saved. Retry to continue." — keep whatever was already streamed
- Empty topic input: disable button, show hint text
- URL fetch fails (CORS or 404): show "Could not fetch this URL. Try copy-pasting the text content directly."
- Session expired in chat: show banner "Your session has expired (2 hour limit). Re-upload your document to continue."
- File too large (>20MB): client-side check before upload, show error immediately

---

## IMPLEMENTATION ORDER

Build in this exact sequence:

1. Backend scaffold: server.js + .env + basic health check route GET /api/health → { status: "ok" }
2. PDF parsing route: parse-pdf.js + test with a sample PDF
3. Gemini service: gemini.js + SSE streaming working end-to-end
4. Explain route: explain.js + system prompt + session Map
5. Groq service: groq.js + streaming
6. Chat route: chat.js + chunker.js + RAG retrieval working
7. Frontend scaffold: Vite + Tailwind + basic routing between phases
8. InputPanel: all three tabs + API key inputs + validation
9. LoadingState: animated steps
10. ExplanationView: markdown rendering + custom renderers + streaming display
11. SectionNav: heading extraction + scroll tracking
12. ChatPanel: full chat UI + SSE streaming + suggested questions
13. ResourceCard: styled cards
14. All hooks: useExplainer, useChat, useSession
15. Responsive layout: drawer for chat on mobile, hide nav on small screens
16. Error handling: all edge cases
17. README: full setup instructions

---

## QUALITY REQUIREMENTS

- The explanation must stream visibly in real-time — user sees text appearing as it generates
- Chat responses must also stream token by token
- No spinner-then-dump pattern — everything streams
- The app must work with zero configuration beyond entering API keys in the UI
- Session isolation: two browser tabs must have independent sessions
- The app must handle papers up to 50 pages without breaking (chunking handles this)
- All API keys must be passed at request time — never hardcoded, never logged, never stored beyond React state
- Zero external dependencies beyond what's listed — no LangChain, no LlamaIndex, no vector DBs
