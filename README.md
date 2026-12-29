<div align="center">
  <img src="frontend/public/logo-mark.png" alt="DoneFlow logo" width="96" height="96" />

  <h1>DoneFlow · Today's Desk</h1>

  <p><strong>A multilingual, approval-first AI assistant for everyday tasks, meetings, and emails.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=1D1A15" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
  </p>
  <p>
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/Sarvam_AI-E09124?style=for-the-badge&logoColor=1D1A15" alt="Sarvam AI" />
    <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=1D1A15" alt="Supabase" />
    <img src="https://img.shields.io/badge/Google_Calendar-4285F4?style=for-the-badge&logo=googlecalendar&logoColor=white" alt="Google Calendar" />
    <img src="https://img.shields.io/badge/Gmail_API-EA4335?style=for-the-badge&logo=gmail&logoColor=white" alt="Gmail API" />
    <img src="https://img.shields.io/badge/Vercel-1D1A15?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
    <img src="https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=1D1A15" alt="Render" />
  </p>
</div>

Built for professionals, students, and anyone managing daily work across Indian languages — powered by **Sarvam AI**, **FastAPI**, **Supabase**, **Google Workspace APIs**, and a mobile-first **React 19 + TypeScript + Tailwind v4 PWA**.

> **Core promise:** Nothing is scheduled, sent, or deleted behind your back. Every external action waits on a tear-off approval slip until you explicitly approve it.

---

## Quick Start: How to Sign In & Connect Gmail and Calendar

Getting started takes about a minute:

### 1. Sign in (or create an account)
1. Open DoneFlow and click **Sign in** (or **Open your desk**).
2. **Already have an account?** Enter your email and password, then click **Sign in to your desk**.
3. **New here?** Click **New here? Create an account**, enter your email and a password (at least **8 characters**), and click **Create account** to go straight into your desk.

### 2. Connect your Gmail & Google Calendar
1. Once you are inside your desk, click **Connect Google** on the banner at the top (you can also find it under the **Approvals** tab).
2. Choose your Google account.
3. Click **Allow** when Google asks for permission to access:
   - **Google Calendar** — so DoneFlow can check for overlapping meetings and add or update events after you approve them.
   - **Gmail** — so DoneFlow can save email drafts and send them only after you approve them.
4. Stay in the same browser tab while signing in — Google will bring you straight back to DoneFlow, ready to use.

> **Note:** Your Google connection is saved safely and encrypted, so you don't have to reconnect every time. If Google shows an *"app isn't verified"* warning, click **Advanced → Go to DoneFlow (unsafe) → Continue** to proceed.

### 3. Start using your desk
- **Type or speak in your language:** Use the chat box or mic button in any of **11 Indian languages**. Spoken words appear in the box first so you can check or edit them before pressing **Send**.
- **Hear your day:** Tap **Brief me** on the **Today** tab for a short spoken summary of your meetings and tasks.
- **Draft, attach & translate emails:** Go to **Approvals → New draft** (or click **Edit draft** / **Attach file** on a pending slip). You can attach files up to **10 MB** total, and DoneFlow only translates the email **subject and body** to English when you tick **Translate to English** or ask to translate it in chat.
- **Chat with PDFs & images:** Tap the paperclip icon beside the mic to attach a PDF, PNG, or JPG (up to **10 MB**). **Sarvam Document AI** reads it for that one message so you can summarize it or extract tasks and meetings — it clears automatically afterward.
- **Approve before anything happens:** Every meeting invite, email draft, and chat-requested task deletion waits on a tear-off slip. **Swipe right** (or tap **Approve**) to confirm, or **swipe left** (or tap **Reject**) to cancel.
- **Track everything:** Add, edit, or finish tasks in **Tasks** (with **Red / Yellow / Green** squares for **High / Med / Low** priority), and check a full history of what DoneFlow did in **Activity**.

---

## Why DoneFlow?

Most productivity assistants either force you into rigid English forms or act autonomously in ways you cannot trust. DoneFlow combines:

- **Multilingual voice & text input** across **11 Indian languages** — speak or type naturally in your preferred script.
- **Human-in-the-loop safety** — calendar invites, emails, and task deletions require explicit review and confirmation.
- **Calm, mobile-first design ("Today's desk")** — adapts from a focused `360px` phone screen to a two-column laptop workspace with a persistent chat desk.
- **Server-confirmed state** — the interface never stamps **Done** until the backend confirms the action succeeded.

---

## Architecture

```mermaid
flowchart TD
  node_user(("User<br/>(11 Indian languages)"))

  subgraph group_frontend["Frontend — React 19 + TypeScript + Tailwind v4 (PWA · Vercel)"]
    node_welcome["Welcome & Demo<br/>[LandingPage.tsx]"]
    node_signin["Auth Screen<br/>[SignIn.tsx]"]
    node_desk["Adaptive Desk<br/>[App.tsx · Today/Tasks/Approvals/Activity]"]
    node_slips["Tear-off Approval Slips<br/>[TearOffSlip.tsx · ApprovalSlips.tsx]"]
    node_voice_ui["Voice, Chat & Brief<br/>[Composer.tsx · BriefPanel.tsx · ListenButton.tsx]"]
  end

  subgraph group_api["Backend API — FastAPI (Render · same-origin /api/* proxy)"]
    node_main["App & Chat Entry<br/>[main.py · /api/health, /api/chat]"]
    node_auth["JWT Auth<br/>[auth.py]"]
    node_tasks_api["Task Routes<br/>[tasks_read.py · tasks_write.py]"]
    node_cal_api["Calendar Routes<br/>[calendar.py]"]
    node_email_api["Email Draft Routes<br/>[email.py]"]
    node_voice_api["Voice STT Route<br/>[voice.py · /api/voice]"]
    node_activity_api["Activity & Speech Routes<br/>[activity.py · /api/activity, /api/speech]"]
  end

  subgraph group_agent["Agent & Safety Layer"]
    node_agent["Tool-calling Agent<br/>[agent.py]"]
    node_actions["Action Executor<br/>[actions.py]"]
    node_approvals["Approval Guard<br/>[approvals.py]"]
    node_localize["Script Localization<br/>[localize.py]"]
  end

  subgraph group_integrations["Integrations & State"]
    node_sarvam["Sarvam Client<br/>[sarvam.py · 105B + Saaras]"]
    node_translate["Translation<br/>[translate.py · Mayura]"]
    node_tts["Text-to-Speech<br/>[tts.py]"]
    node_google_auth["Google OAuth<br/>[google_auth.py · Fernet]"]
    node_gmail_int["Gmail Client<br/>[gmail.py]"]
    node_supabase_db["Supabase Client<br/>[supabase.py · RLS]"]
  end

  subgraph group_external["External Services"]
    node_ext_sarvam{{"Sarvam AI API"}}
    node_ext_supabase{{"Supabase Auth & Postgres"}}
    node_ext_calendar{{"Google Calendar API"}}
    node_ext_gmail{{"Gmail API"}}
  end

  %% User to Frontend
  node_user -->|"Explores welcome & slip demo"| node_welcome
  node_welcome -->|"Signs in"| node_signin
  node_signin -->|"Opens desk"| node_desk
  node_user -->|"Speaks or types"| node_voice_ui
  node_user -->|"Swipes / approves slips"| node_slips

  %% Frontend to Backend (/api/*)
  node_signin -.->|"Bearer JWT"| node_ext_supabase
  node_desk -->|"Tasks & activity"| node_tasks_api
  node_desk -->|"Activity ledger"| node_activity_api
  node_slips -->|"Approve / reject"| node_cal_api
  node_slips -->|"Approve & send draft"| node_email_api
  node_voice_ui -->|"Chat prompt"| node_main
  node_voice_ui -->|"Audio (max 29s)"| node_voice_api
  node_voice_ui -->|"Brief / reply audio"| node_activity_api

  %% Auth check across protected API routes
  node_main -->|"Verifies token"| node_auth
  node_auth -->|"Validates JWT"| node_ext_supabase

  %% Request handling & Agent orchestration
  node_main -->|"Loads tasks & meetings"| node_tasks_api
  node_main -->|"Loads upcoming events"| node_cal_api
  node_main -->|"Runs reasoning"| node_agent
  node_main -->|"Saves proposed events"| node_cal_api
  node_main -->|"Executes task actions"| node_actions
  node_main -->|"Localizes reply"| node_localize

  node_agent -->|"Calls Sarvam 105B"| node_sarvam
  node_actions -->|"Updates / completes / confirm-delete"| node_tasks_api
  node_voice_api -->|"Transcribes audio (Saaras)"| node_sarvam
  node_activity_api -->|"Synthesizes WAV"| node_tts
  node_email_api -->|"Optional EN translation"| node_translate
  node_email_api -->|"Idempotent state transitions"| node_approvals
  node_email_api -->|"Drafts & approved send"| node_gmail_int
  node_email_api -->|"Refreshes OAuth token"| node_google_auth
  node_cal_api -->|"Refreshes OAuth token"| node_google_auth

  %% External connections
  node_sarvam --> node_ext_sarvam
  node_translate --> node_ext_sarvam
  node_tts --> node_ext_sarvam
  node_gmail_int --> node_ext_gmail
  node_cal_api -->|"Creates / lists events"| node_ext_calendar
  node_google_auth -->|"Encrypted tokens"| node_supabase_db
  node_tasks_api --> node_supabase_db
  node_activity_api --> node_supabase_db
  node_approvals --> node_supabase_db
  node_cal_api --> node_supabase_db
  node_supabase_db -->|"User-scoped RLS"| node_ext_supabase

  %% Clickable source links
  click node_welcome "https://github.com/samcode-16/doneflow/blob/main/frontend/src/components/LandingPage.tsx"
  click node_signin "https://github.com/samcode-16/doneflow/blob/main/frontend/src/components/SignIn.tsx"
  click node_desk "https://github.com/samcode-16/doneflow/blob/main/frontend/src/App.tsx"
  click node_slips "https://github.com/samcode-16/doneflow/blob/main/frontend/src/components/TearOffSlip.tsx"
  click node_voice_ui "https://github.com/samcode-16/doneflow/blob/main/frontend/src/components/Composer.tsx"
  click node_main "https://github.com/samcode-16/doneflow/blob/main/backend/app/main.py"
  click node_auth "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/auth.py"
  click node_tasks_api "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/tasks_read.py"
  click node_cal_api "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/calendar.py"
  click node_email_api "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/email.py"
  click node_voice_api "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/voice.py"
  click node_activity_api "https://github.com/samcode-16/doneflow/blob/main/backend/app/api/activity.py"
  click node_agent "https://github.com/samcode-16/doneflow/blob/main/backend/app/agents/agent.py"
  click node_actions "https://github.com/samcode-16/doneflow/blob/main/backend/app/agents/actions.py"
  click node_approvals "https://github.com/samcode-16/doneflow/blob/main/backend/app/services/approvals.py"
  click node_localize "https://github.com/samcode-16/doneflow/blob/main/backend/app/services/localize.py"
  click node_sarvam "https://github.com/samcode-16/doneflow/blob/main/backend/app/integrations/sarvam.py"
  click node_translate "https://github.com/samcode-16/doneflow/blob/main/backend/app/integrations/translate.py"
  click node_tts "https://github.com/samcode-16/doneflow/blob/main/backend/app/integrations/tts.py"
  click node_google_auth "https://github.com/samcode-16/doneflow/blob/main/backend/app/integrations/google_auth.py"
  click node_gmail_int "https://github.com/samcode-16/doneflow/blob/main/backend/app/integrations/gmail.py"
  click node_supabase_db "https://github.com/samcode-16/doneflow/blob/main/backend/app/database/supabase.py"

  %% DoneFlow warm-paper & marigold palette
  classDef dfFrontend fill:#FCF9F2,stroke:#1D1A15,stroke-width:1.5px,color:#1D1A15
  classDef dfApi fill:#F5E6CD,stroke:#C97B12,stroke-width:1.5px,color:#1D1A15
  classDef dfAgent fill:#ECE4D5,stroke:#8C4E00,stroke-width:1.5px,color:#1D1A15
  classDef dfIntegration fill:#F2E2DE,stroke:#8C2F23,stroke-width:1.5px,color:#1D1A15
  classDef dfExternal fill:#1D1A15,stroke:#E09124,stroke-width:2px,color:#F6F1E7
  classDef dfUser fill:#E09124,stroke:#1D1A15,stroke-width:2px,color:#1B160F

  class node_user dfUser
  class node_welcome,node_signin,node_desk,node_slips,node_voice_ui dfFrontend
  class node_main,node_auth,node_tasks_api,node_cal_api,node_email_api,node_voice_api,node_activity_api dfApi
  class node_agent,node_actions,node_approvals,node_localize dfAgent
  class node_sarvam,node_translate,node_tts,node_google_auth,node_gmail_int,node_supabase_db dfIntegration
  class node_ext_sarvam,node_ext_supabase,node_ext_calendar,node_ext_gmail dfExternal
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

### 3. Voice, text & document composer (review before sending)
- Records up to 29 seconds via `MediaRecorder` and transcribes through `POST /api/voice`.
- **Voice never auto-sends**: tapping **Stop** places the transcript into the text input so you can check, edit, and press **Send** yourself.
- **Single-use document attachments**: tap the paperclip button to upload a PDF, PNG, or JPG (up to **10 MB**) parsed via **Sarvam Document AI** (`POST /api/documents/parse`). The extracted text is sent strictly as data for that one message and automatically cleared afterward.
- Live **Chat** conversation stays visible on the main screen (no hidden history drawer), displays `You` and `DoneFlow` turns side by side, and optionally reads voice-prompted replies back aloud via `POST /api/speech`.

### 4. Tear-off approval slips
- Every pending **Calendar event** (editable title, IST start, duration), **Gmail draft**, and **chat-requested task delete** renders as a perforated slip showing **who, what, and when**.
- Supports horizontal **swipe right to approve / left to reject** alongside visible `44px` buttons and keyboard focus states.
- Stamps **Done** only after the server confirms success. Uncertain email sends display a clear warning to check Gmail's **Sent** folder before retrying.

### 5. Email draft composer with attachments & on-demand translation
- Fields for **recipient**, **subject**, **body** (max 1000 characters with live counter), an optional **Translate to English** toggle (`translate_to_english`), and **Attach file** (PDF, PNG, JPG, TXT, CSV, DOCX — up to **10 MB total** per draft, stored directly inside the Gmail draft).
- Calls `POST /api/email/drafts` to **save a Gmail draft only** — never sends automatically and never translates unless explicitly requested.
- Translates **both subject and body** when you check **Translate to English** in **New draft** / **Edit draft**, or when you ask in chat to translate a pending draft (updating the existing slip and Gmail draft in place while keeping attachments intact).
- Preserves attached files when you press **Approve & send** and shows the exact final text on the slip before sending.

### 6. Tasks & Activity
- **Tasks**: always-ready quick add (optional due date and priority), **Open / Done / All** filters, complete, inline edit, and two-step delete confirmation (`DELETE /api/tasks/{id}?confirm=true`).
- **Priority color coding**: open task checkboxes use high-contrast **Red (High)**, **Yellow (Med)**, and **Green (Low)** `3px` borders and tinted fills with a compact **High · Med · Low** legend in both light and dark modes.
- **Activity**: newest-first ledger of `action_runs` from `GET /api/activity` with tool name, status badge, summary, IST timestamp, and **Refresh** feedback.

### 7. File Attachments (Chat & Email Drafts)

| Where | Supported Types | Max Size | How It Works |
| --- | --- | --- | --- |
| **Chat composer** (paperclip icon) | **PDF**, **PNG**, **JPG / JPEG** | **10 MB** per file | Parsed asynchronously via **Sarvam Document AI** (`POST /api/documents/parse` → polls `/job/{id}/status` checking `status` for `completed` / `partially_completed` vs `failed` / `rejected` → fetches Markdown up to 8,000 chars). **Single-use only**: cleared automatically after you send that one message. |
| **Email drafts** (**New draft** / pending slip) | **PDF**, **PNG**, **JPG / JPEG**, **TXT**, **CSV**, **DOCX** | **10 MB total** per draft | Stored directly inside the **Gmail draft** via the Gmail Drafts API (no extra database bucket needed). Users can attach or remove files before sending; attachments are automatically preserved when translating via chat and when pressing **Approve & send**. |

> **Deployment note:** Both frontend and backend allow up to **10 MB**. In production, if requests route through **Vercel's `/api/*` rewrite proxy**, keep uploads under **~4 MB** to stay within Vercel's request body limit.

### 8. 11 Indian languages & PWA
- Supports **English (`en-IN`)**, **Hindi (`hi-IN`)**, **Marathi (`mr-IN`)**, **Bengali (`bn-IN`)**, **Tamil (`ta-IN`)**, **Telugu (`te-IN`)**, **Kannada (`kn-IN`)**, **Malayalam (`ml-IN`)**, **Gujarati (`gu-IN`)**, **Punjabi (`pa-IN`)**, and **Odia (`od-IN`)** with auto-detection, Noto Sans script fonts, and a header language picker override.
- Installable mobile-first PWA with `manifest.json`, `192×192` and `512×512` (including maskable) icons, light/dark `theme-color` meta tags, and a minimal service worker that caches static icons/manifest only and **never caches `/api/` responses**.
- Designed warm-paper light and dark modes with accessible `44px` touch targets and zero gradients, glows, or emoji icons.

---

## Sarvam AI Products Used

| Product | Role in DoneFlow | Endpoint |
| --- | --- | --- |
| **Sarvam 105B** | Reasoning, task extraction, and tool calling | `POST /api/chat` |
| **Saaras** | Multilingual speech-to-text transcription | `POST /api/voice` |
| **Sarvam Document AI** | Parsing uploaded PDFs and images (English + 22 Indian languages) for single-use chat context | `POST /api/documents/parse` |
| **Mayura / Sarvam Translate** | On-demand translation of email subjects & bodies to English before review | `POST /api/email/drafts` |
| **Sarvam's latest TTS model** | Text-to-speech playback (configured via private env vars) | `POST /api/speech` |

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
| `GET` | `/api/health` | Server health, mock/live indicator, TTS & Document AI flags |
| `POST` | `/api/chat` | Multilingual reasoning, tool proposals & optional single-use document context |
| `POST` | `/api/documents/parse` | Parse PDF/PNG/JPG with Sarvam Document AI (max 10 MB) |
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
| `GET` / `POST` | `/api/email/drafts` | List or save Gmail drafts (optional on-demand English translation) |
| `GET` / `POST` / `DELETE` | `/api/email/drafts/{id}/attachments` | List, attach, or remove Gmail draft attachments (max 10 MB total) |
| `POST` | `/api/email/drafts/{id}/approve-and-send` · `/reject` | Send approved draft (preserving attachments) or reject it |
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

---

## Authors

- [Samudyatha K Bhat](https://github.com/Samcode-16)
- [Deeksha R](https://github.com/DeekshaR06)

