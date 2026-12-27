# DoneFlow
A multilingual AI agent that gets tasks done for professionals, students and everyday users, with your approval.

Status: Day 1 foundation (text chat with Sarvam reasoning, plus mock mode).

## Run
    cp .env.example backend/.env
    cd backend && python -m venv .venv && source .venv/bin/activate
    pip install -r requirements.txt && uvicorn app.main:app --reload
    cd frontend && npm install && npm run dev
On Windows activate with `.venv\Scripts\activate`.
