# DoneFlow

A multilingual, approval-first personal assistant ("Today's desk") for professionals, students, and everyday users. Powered by Sarvam AI, FastAPI, Supabase, and a mobile-first React 19 + TypeScript + Tailwind v4 PWA.

Nothing external sends, schedules, or deletes until you explicitly approve it.

## Working Features

- **Today's desk timeline**: upcoming Google Calendar meetings, overdue and due-today tasks, and waiting approval slips in one IST (`Asia/Kolkata`) chronological timeline.
- **Brief me**: builds a concise daily summary purely in code (no model call) from `GET /api/tasks` and `GET /api/calendar/upcoming` — today's meetings first, then overdue and due-today tasks — stays under 500 characters, reports how many items are left when truncated, handles empty days, and reads it aloud via `POST /api/speech`.
- **Voice & text composer**: record up to 29 seconds via `POST /api/voice`. Transcripts are placed in the text box for review and editing — **voice never auto-sends**. Pressing **Send** runs `POST /api/chat` with recent conversation history, and optional spoken replies play back via `POST /api/speech` with cached replay (**Listen** / **Stop**).
- **11 Indian languages**: auto-detects and supports English (`en-IN`), Hindi (`hi-IN`), Marathi (`mr-IN`), Bengali (`bn-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), and Odia (`od-IN`), with a header language picker override and matching Noto Sans script fonts.
- **Tasks**: quick add (with optional due date and priority), Open / Done / All filters, complete, inline edit, and two-step delete with confirmation.
- **Tear-off approval slips**: swipe right to approve / left to reject (or use the visible 44px buttons) for Calendar events (editable title, IST start, duration), Gmail drafts, and chat-requested task deletions. Slips stamp **Done** only after the server confirms success.
- **Email draft composer**: recipient, subject, body (max 1000 characters with live counter), and **Translate to English** toggle sent to `POST /api/email/drafts`. Saves a Gmail draft only, shows the exact returned final text on an approval slip, and sends only when you press **Approve & send**.
- **Activity view**: newest-first log of `action_runs` from `GET /api/activity` with tool name, status badge, summary, IST timestamp, and Refresh button.
- **Mobile-first PWA**: `manifest.json`, 192px and 512px icons (including maskable and Apple touch icon), light/dark `theme-color` meta tags, and a minimal service worker that caches static icons/manifest only and never caches `/api/` responses.
- **Light & dark modes**: warm paper palette with ink text and one marigold accent, respecting system preference with a persistent toggle.

## Sarvam AI Products Used

- **Sarvam 105B** — reasoning and tool calling for chat (`POST /api/chat`).
- **Saaras** — speech-to-text transcription (`POST /api/voice`).
- **Mayura / Sarvam Translate** — translating email drafts to English before review (`POST /api/email/drafts` with `translate_to_english: true`).
- **Bulbul** — text-to-speech playback (`POST /api/speech`), configured via environment variables in `backend/.env`.

## Setup

### 1. Backend (`backend/.env`)

Copy `.env.example` to `backend/.env` and fill in your credentials:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `TOKEN_ENCRYPTION_KEY`
- `SARVAM_ENABLED`, `SARVAM_API_KEY`, `SARVAM_REASONING_MODEL`, `SARVAM_STT_MODEL`
- `SARVAM_TTS_ENABLED` and your private TTS model, URL, and speaker variables (optional per-language overrides using `SARVAM_TTS_SPEAKER_<XX>`, e.g. `_KN`, `_TA`, `_BN`, `_OD`)
- `FRONTEND_ORIGIN` (e.g. `http://localhost:5173`)

Run the backend **from inside `backend/`**:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Verify `http://127.0.0.1:8000/api/health` responds with `{"ok": true, ...}`.

### 2. Frontend (`frontend/.env.local`)

Add **only** these two public client values to `frontend/.env.local` (never put backend secrets in the frontend):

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

Open `http://localhost:5173` (Vite proxies `/api` to `http://127.0.0.1:8000`). Sign in with a user created in **Supabase Dashboard → Authentication → Users**.

### 3. Build & Tests

```bash
# Frontend type-check and production build
cd frontend && npm run build

# Backend unit tests
cd backend && pytest
```
