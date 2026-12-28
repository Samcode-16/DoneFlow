# DoneFlow — Today's Desk

**A multilingual, approval-first AI assistant for everyday tasks, meetings, and emails.**

Built for professionals, students, and anyone managing daily work across Indian languages — powered by **Sarvam AI**, **FastAPI**, **Supabase**, **Google Workspace APIs**, and a mobile-first **React 19 + TypeScript + Tailwind v4 PWA**.

> **Core promise:** Nothing is scheduled, sent, or deleted behind your back. Every external action waits on a tear-off approval slip until you explicitly approve it.

---

## Why DoneFlow?

Most productivity assistants either force you into rigid English forms or act autonomously in ways you cannot trust. DoneFlow combines:

- **Multilingual voice & text input** across **11 Indian languages** — speak or type naturally in your preferred script.
- **Human-in-the-loop safety** — calendar invites, emails, and task deletions require explicit review and confirmation.
- **Calm, mobile-first design ("Today's desk")** — adapts from a focused `360px` phone screen to a two-column laptop workspace with a persistent chat desk.
- **Server-confirmed state** — the interface never stamps **Done** until the backend confirms the action succeeded.

---

## Architecture

```text
React 19 + TypeScript + Vite + Tailwind v4 (PWA, Vercel)
        │  /api/* proxy (same-origin)
        ▼
FastAPI Backend (Render / local uvicorn)
   ├── Sarvam AI
   │     ├── Sarvam 105B             ── reasoning & tool calling (/api/chat)
   │     ├── Saaras                  ── speech-to-text (/api/voice)
   │     ├── Mayura / Translate      ── formal English email drafts (/api/email/drafts)
   │     └── Bulbul (env-configured) ── spoken replies & daily brief (/api/speech)
   ├── Supabase (Auth + Postgres with Row-Level Security)
   └── Google OAuth (Calendar events & Gmail drafts, Fernet-encrypted tokens)
```

---

## What Actually Works

### 1. Adaptive "Today's desk" home screen
- **Mobile (`360px+`)**: single-column layout with stacked tabs (**Today**, **Tasks**, **Approvals**, **Activity**), inline **Chat** thread when active, and a fixed bottom composer bar.
- **Tablet & Laptop**: expands to a clean two-column workspace with the main desk on the left and a sticky **Chat** panel + docked composer on the right across all tabs.
- Keeps the first screen calm: shows **Today's tasks** (overdue + due today, capped with **View all**), only the **next 1–2 approvals** (with **View all** for the rest), and **Upcoming today** meetings (**past meetings are hidden**).

### 2. "Brief me" — zero-model spoken daily summary
- Fetches fresh data from `GET /api/tasks` and `GET /api/calendar/upcoming`.
- Builds a concise IST (`Asia/Kolkata`) summary purely in code (no LLM call): **today's meetings**, then **overdue tasks**, then **due-today tasks**.
- Always stays **under 500 characters** for `/api/speech`, states how many items are left when truncated, handles an empty day gracefully, and supports **Stop / Listen** replay with cached audio.

### 3. Voice & text composer (review before sending)
- Records up to 29 seconds via `MediaRecorder` and transcribes through `POST /api/voice`.
- **Voice never auto-sends**: tapping **Stop** places the transcript into the text input so you can check, edit, and press **Send** yourself.
- Live **Chat** conversation stays visible on the main screen (no hidden history drawer), displays `You` and `DoneFlow` turns side by side, and optionally reads voice-prompted replies back aloud via `POST /api/speech`.

### 4. Tear-off approval slips
- Every pending **Calendar event** (editable title, IST start, duration), **Gmail draft**, and **chat-requested task delete** renders as a perforated slip showing **who, what, and when**.
- Supports horizontal **swipe right to approve / left to reject** alongside visible `44px` buttons and keyboard focus states.
- Stamps **Done** only after the server confirms success. Uncertain email sends display a clear warning to check Gmail's **Sent** folder before retrying.

### 5. Email draft composer with translation preview
- Fields for **recipient**, **subject**, **body** (max 1000 characters with live counter), and a **Translate to English** toggle (`translate_to_english`).
- Calls `POST /api/email/drafts` to **save a Gmail draft only** — never sends automatically.
- Immediately shows the exact returned final (or translated) text on an approval slip so you verify what will be sent before pressing **Approve & send**.

### 6. Tasks & Activity
- **Tasks**: always-ready quick add (optional due date and priority), **Open / Done / All** filters, complete, inline edit, and two-step delete confirmation (`DELETE /api/tasks/{id}?confirm=true`).
- **Activity**: newest-first ledger of `action_runs` from `GET /api/activity` with tool name, status badge, summary, IST timestamp, and **Refresh** feedback.

### 7. 11 Indian languages & PWA
- Supports **English (`en-IN`)**, **Hindi (`hi-IN`)**, **Marathi (`mr-IN`)**, **Bengali (`bn-IN`)**, **Tamil (`ta-IN`)**, **Telugu (`te-IN`)**, **Kannada (`kn-IN`)**, **Malayalam (`ml-IN`)**, **Gujarati (`gu-IN`)**, **Punjabi (`pa-IN`)**, and **Odia (`od-IN`)** with auto-detection, Noto Sans script fonts, and a header language picker override.
- Installable mobile-first PWA with `manifest.json`, `192×192` and `512×512` (including maskable) icons, light/dark `theme-color` meta tags, and a minimal service worker that caches static icons/manifest only and **never caches `/api/` responses**.
- Designed warm-paper light and dark modes with accessible `44px` touch targets and zero gradients, glows, or emoji icons.

---

## Sarvam AI Products Used

| Product | Role in DoneFlow | Endpoint |
| --- | --- | --- |
| **Sarvam 105B** | Reasoning, task extraction, and tool calling | `POST /api/chat` |
| **Saaras** | Multilingual speech-to-text transcription | `POST /api/voice` |
| **Mayura / Sarvam Translate** | Translating email drafts to English before user review | `POST /api/email/drafts` |
| **Bulbul** | Text-to-speech playback (configured via private env vars) | `POST /api/speech` |

---

## Safety & Reliability

- **User-scoped data**: every database call forwards the signed-in user's Supabase bearer token so Row-Level Security (RLS) applies.
- **No silent side effects**: emails save as drafts first, calendar actions use fixed IDs to prevent duplicates on retry, and task deletions require `confirm=true`.
- **Idempotent approvals**: status transitions use conditional updates so double-clicks cannot send an email or create a calendar event twice.
- **Secret hygiene**: `frontend/vite.config.ts` injects strictly `SUPABASE_URL` and `SUPABASE_ANON_KEY` (never backend secrets), Google refresh tokens are encrypted with Fernet, and `.env*` / `client_secret*.json` are gitignored.

---

## API Routes Used

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server health, mock/live indicator, TTS availability flag |
| `POST` | `/api/chat` | Multilingual reasoning & tool proposals |
| `POST` | `/api/voice` | Audio upload transcription |
| `POST` | `/api/speech` | Text-to-speech WAV generation (max 500 chars) |
| `GET` / `POST` | `/api/tasks` | List or create tasks |
| `PATCH` | `/api/tasks/{id}` | Edit task title, due date, or priority |
| `POST` | `/api/tasks/{id}/complete` | Mark task completed |
| `DELETE` | `/api/tasks/{id}?confirm=true` | Delete task after confirmation |
| `GET` | `/api/google/status` | Check Google connection state |
| `POST` | `/api/google/connect` | Start Google OAuth flow |
| `GET` | `/api/calendar/upcoming` | Upcoming DoneFlow calendar events |
| `GET` | `/api/calendar/pending` | Pending/failed calendar approval runs |
| `POST` | `/api/calendar/{id}/approve` · `/reject` | Approve or reject a calendar event |
| `GET` / `POST` | `/api/email/drafts` | List or save Gmail drafts (optional English translation) |
| `POST` | `/api/email/drafts/{id}/approve-and-send` · `/reject` | Send approved draft or reject it |
| `GET` | `/api/activity` | Latest 50 action runs (newest first) |

---

## Local Setup

### 1. Backend (`backend/.env`)

Copy `.env.example` into `backend/.env` and configure:

- **Supabase**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`
- **Google OAuth** (enable **Google Calendar API** and **Gmail API**; add your Gmail as a Test user): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (e.g. `http://localhost:5173/api/google/callback`), `TOKEN_ENCRYPTION_KEY` (generate with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`)
- **Sarvam AI**: `SARVAM_ENABLED`, `SARVAM_API_KEY`, `SARVAM_REASONING_MODEL`, `SARVAM_STT_MODEL`, plus your private TTS enable flag, model, endpoint URL, and speaker env vars (optional per-language speaker overrides via `SARVAM_TTS_SPEAKER_<XX>`, e.g. `_KN`, `_TA`, `_BN`, `_OD`)
- **CORS**: `FRONTEND_ORIGIN` (e.g. `http://localhost:5173`)

Start the backend **from inside `backend/`**:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Confirm `http://127.0.0.1:8000/api/health` returns `{"ok": true, ...}`.

### 2. Frontend (`frontend/.env.local`)

Add **only** these two public client variables to `frontend/.env.local`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-public-anon-key
```

Install and start the dev server:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` (Vite proxies `/api` to `http://127.0.0.1:8000`). Sign in using a user from **Supabase Dashboard → Authentication → Users**.

### 3. Deployment (Vercel + Render)

- **Backend (Render)**: deploy `backend/` with all backend env vars set, including `GOOGLE_REDIRECT_URI=https://<your-vercel-domain>.vercel.app/api/google/callback` and `FRONTEND_ORIGIN=https://<your-vercel-domain>.vercel.app`.
- **Frontend (Vercel)**: import this repo with **Root Directory** = `frontend`, Framework = `Vite`, Build = `npm run build`, Output = `dist`, and set only `SUPABASE_URL` and `SUPABASE_ANON_KEY`. `frontend/vercel.json` proxies `/api/*` to the backend so requests stay same-origin.

### 4. Build & Tests

```bash
# Frontend type-check & production build
cd frontend && npm run build

# Backend unit tests
cd backend && pytest
```
