# Takrar Setu (तक्रार सेतू): Marathi-only voice grievance prototype

A citizen speaks a grievance **in Marathi**. The voice becomes Marathi text, the citizen checks and corrects it, and the grievance is registered
with a number, category, department and urgency. The grievance number is read back in Marathi words. UI style follows the Seva Sakhi reference
(saffron and ink, floating pill nav, guided steps, speaker buttons), with a default Marathi interface and an EN/मराठी toggle.

Flow: **1 Details and consent → 2 Speak → 3 Check the text → 4 Registered (number read aloud).**

## Run locally
```bash
# backend (port 8100)
cd backend && python3.11 -m venv .venv && source .venv/bin/activate
pip install fastapi "uvicorn[standard]" sqlalchemy httpx python-multipart pydantic-settings python-dotenv "psycopg[binary]"
cp .env.example .env     # fill SARVAM_API_KEY, OPENROUTER_API_KEY, OFFICER_KEY
uvicorn app.main:app --port 8100

# frontend (port 5180, proxies /api to 8100)
cd frontend && npm install && npm run dev
```
Open http://localhost:5180. Officer view: `/officer` (enter the `OFFICER_KEY` from `backend/.env`).

## How it works
- **Marathi only:** speech is sent to Sarvam `saaras:v4`; speech detected as a non-Devanagari language (for example English) is rejected with a Marathi message.
  The submitted text must also be mostly Devanagari.
- **Structure:** OpenRouter (free model chain) extracts category, urgency, a Marathi and English summary, location, duration and the action asked for. It is told
  never to invent facts; unknown fields say "नमूद नाही". If analysis fails, the grievance is still saved and flagged for manual review.
- **Privacy:** consent is required first; the recording is kept privately and only the officer view can play it; phone numbers are masked for citizens.
- **Voice prompts:** the four instructions and the grievance-number read-back are generated with Sarvam text-to-speech (cached). Arbitrary text cannot be synthesised.

## Tests
`python backend/tests/e2e.py` (backend running) creates Marathi test audio with Sarvam TTS and checks transcription, registration, categorisation, masking,
read-back, consent, phone and non-Marathi rejection, and officer protection.

## Not done / limits
- Not deployed. SQLite locally; set `DATABASE_URL` for Postgres. On serverless hosting, recordings need object storage (local disk is temporary).
- Registration takes ~10-20 s with the free OpenRouter models.
- Tested with a stubbed microphone (a Marathi test clip), not a physical microphone.
- Prototype categories and departments are illustrative, not an official routing table.
