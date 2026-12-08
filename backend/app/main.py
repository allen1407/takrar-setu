from __future__ import annotations

import asyncio
import hashlib
import hmac
import logging
import os
import re
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional
from zoneinfo import ZoneInfo

from fastapi import FastAPI, File, Form, Header, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from . import analysis, audio as audio_utils, speech
from .config import settings
from .db import Grievance, SessionLocal, create_grievance, init_db
from .errors import AppError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("grievance")
IST = ZoneInfo("Asia/Kolkata")
DATA = Path(settings.data_dir)
SILENCE_PEAK = 300

app = FastAPI(title="Marathi Voice Grievance API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["GET", "POST"], allow_headers=["*"])


@app.on_event("startup")
def _startup() -> None:
    init_db()
    (DATA / "tts").mkdir(parents=True, exist_ok=True)


def _err(status: int, code: str, message: str, field: str = "") -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message, "field": field or None}})


@app.exception_handler(AppError)
async def _app_error(_: Request, e: AppError):
    return _err(e.status, e.code, e.message, e.field)


@app.exception_handler(RequestValidationError)
async def _validation(_: Request, e: RequestValidationError):
    return _err(422, "invalid_request", "Some of the information was invalid.")


@app.exception_handler(Exception)
async def _unexpected(_: Request, e: Exception):
    log.exception("Unhandled error", exc_info=e)
    return _err(500, "internal_error", "Something went wrong. Please try again.")


# ---------------------------------------------------------------- helpers
def mask_phone(p: str) -> str:
    return f"+91 XXXXX {p[-5:]}"


def normalise_phone(raw: str) -> str:
    d = re.sub(r"\D", "", raw or "")
    if d.startswith("91") and len(d) == 12:
        d = d[2:]
    elif d.startswith("0") and len(d) == 11:
        d = d[1:]
    if not re.fullmatch(r"[6-9]\d{9}", d):
        raise AppError("invalid_phone", "Enter a valid 10-digit mobile number.", 400, "phone")
    return d


def public_dict(g: Grievance, officer: bool = False) -> dict:
    cat = analysis.CATEGORIES.get(g.category, analysis.CATEGORIES["other"])
    pri = analysis.PRIORITIES.get(g.priority, analysis.PRIORITIES["medium"])
    d = {
        "grievance_id": g.grievance_id, "status": g.status, "submitted_at": g.created_at.isoformat(), "name": g.name,
        "phone_masked": mask_phone(g.phone), "village": g.village, "transcript": g.transcript, "transcript_english": g.transcript_english,
        "category": {"key": g.category, "mr": cat[0], "en": cat[1]}, "department": {"mr": cat[2], "en": cat[3]},
        "priority": {"key": g.priority, "mr": pri[0], "en": pri[1]}, "summary_mr": g.summary_mr, "summary_en": g.summary_en,
        "location": g.location, "duration": g.duration, "requested_action": g.requested_action, "analysis_mode": g.analysis_mode,
        "has_audio": bool(g.audio_data),
    }
    if officer:
        d["phone"] = g.phone
        d["transcript_edited"] = g.transcript_edited
    return d


MARATHI_DIGITS = ["शून्य", "एक", "दोन", "तीन", "चार", "पाच", "सहा", "सात", "आठ", "नऊ"]

STATIC_TEXTS = {
    "intro": "नमस्कार. तुमची तक्रार मराठीत बोलून नोंदवा. तुमचे नाव आणि मोबाईल क्रमांक टाका आणि संमती द्या.",
    "consent": "तुमचा आवाज फक्त तुमची तक्रार नोंदवण्यासाठी वापरला जाईल. तो फक्त संबंधित अधिकाऱ्यांना ऐकता येईल.",
    "record": "मोठ्या माइक बटणावर दाबा आणि तुमची तक्रार मराठीत सांगा. सांगून झाल्यावर पुन्हा बटण दाबा. समस्या काय आहे, कुठे आहे आणि किती दिवसांपासून आहे, ते सांगा.",
    "review": "तुमचे बोलणे आम्ही असे समजलो आहे. काही चूक असल्यास दुरुस्त करा, आणि मग तक्रार नोंदवा.",
}


def readback_text(gid: str) -> str:
    year, num = gid.split("-")[1], gid.split("-")[2]
    spoken = lambda s: " ".join(MARATHI_DIGITS[int(c)] for c in s)
    return f"तुमची तक्रार नोंदवली गेली आहे. तुमचा तक्रार क्रमांक जी आर व्ही, {spoken(year)}, {spoken(num)}. कृपया हा क्रमांक लिहून ठेवा."


async def tts_cached(text: str) -> bytes:
    path = DATA / "tts" / f"{hashlib.sha1(text.encode()).hexdigest()}.wav"
    if path.exists():
        return path.read_bytes()
    data = await speech.synthesize_marathi(text)
    try:
        path.write_bytes(data)
    except OSError:
        pass
    return data


def require_officer(key: Optional[str]) -> None:
    if not settings.officer_key:
        raise AppError("officer_disabled", "Officer access is not configured.", 503)
    if not key or not hmac.compare_digest(key, settings.officer_key):
        raise AppError("unauthorized", "Incorrect officer key.", 401)


# ---------------------------------------------------------------- API
@app.get("/api/health")
def health():
    return {"status": "ok", "speech_configured": bool(settings.sarvam_api_key), "analysis_configured": bool(settings.openrouter_api_key)}


@app.post("/api/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    """Step 1: Marathi speech to text. The recording is held temporarily until the citizen confirms the text."""
    data = await audio.read()
    if not data:
        raise AppError("audio_missing", "No recording received.")
    if len(data) > 8 * 1024 * 1024:
        raise AppError("audio_too_large", "The recording is too long.")
    pcm = await asyncio.to_thread(audio_utils.load_audio, data)
    if pcm.duration < settings.min_audio_seconds:
        raise AppError("audio_too_short", "The recording is too short.")
    if pcm.duration > settings.max_audio_seconds + 5:
        raise AppError("audio_too_long", "The recording is too long.")
    if await asyncio.to_thread(audio_utils.peak_level, pcm) < SILENCE_PEAK:
        raise AppError("no_speech", "Nothing could be heard in the recording.")
    text, confidence = await speech.transcribe_marathi(pcm)
    if not text.strip():
        raise AppError("no_speech", "Nothing could be heard in the recording.")
    return {"transcript": text, "seconds": round(pcm.duration, 1), "confidence": confidence}


@app.post("/api/grievances")
async def register(name: str = Form(""), phone: str = Form(""), village: str = Form(""), transcript: str = Form(""), consent: bool = Form(False),
                   confidence: Optional[float] = Form(None), audio: Optional[UploadFile] = File(None)):
    """Step 2: validate, analyse the (possibly corrected) Marathi text, save with the recording, return the structured grievance."""
    name = " ".join(name.split())
    if len(name) < 2 or not re.fullmatch(r"[^\d_@#$%^&*()=+\[\]{}<>/\\|~`]{2,80}", name):
        raise AppError("invalid_name", "Enter your full name.", 400, "name")
    phone = normalise_phone(phone)
    if not consent:
        raise AppError("consent_required", "Consent is required to register the grievance.", 400, "consent")
    text = " ".join(transcript.split())
    if len(text) < 10 or len(text) > 4000:
        raise AppError("text_too_short", "The grievance text must be between 10 and 4000 characters.", 400, "transcript")
    if speech.devanagari_share(text) < 0.5:
        raise AppError("not_marathi_text", "The grievance must be in Marathi.", 400, "transcript")

    audio_bytes = None
    if audio is not None:
        raw = await audio.read()
        if raw:
            if len(raw) > 8 * 1024 * 1024:
                raise AppError("audio_too_large", "The recording is too large.")
            pcm = await asyncio.to_thread(audio_utils.load_audio, raw)  # validates that it is real audio
            audio_bytes = pcm.to_wav()

    started = datetime.now(IST)
    try:
        fields, model = await analysis.analyse(text)
        mode = "ai"
    except analysis.AnalysisError as exc:
        log.error("Analysis failed: %s", exc)
        fields, model, mode = analysis.manual_review(text), None, "manual-review"
    try:
        g = await asyncio.to_thread(create_grievance, dict(
            name=name, phone=phone, village=" ".join(village.split())[:120] or None, transcript=text, transcript_edited=False,
            language_confidence=confidence, category=fields["category"], priority=fields["priority"], summary_mr=fields["summary_mr"],
            summary_en=fields["summary_en"], transcript_english=fields["transcript_english"], location=fields["location"],
            duration=fields["duration"], requested_action=fields["requested_action"], analysis_mode=mode, audio_data=audio_bytes, consent=True), started)
    except Exception:
        log.exception("Saving grievance failed")
        raise AppError("save_failed", "The grievance could not be saved. Please try again.", 503)
    out = public_dict(g)
    out["analysis_model"] = model
    return out


@app.get("/api/speak/{key}")
async def speak_static(key: str):
    if key not in STATIC_TEXTS:
        raise AppError("not_found", "Unknown voice prompt.", 404)
    return Response(await tts_cached(STATIC_TEXTS[key]), media_type="audio/wav", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/grievances/{gid}/speak")
async def speak_receipt(gid: str):
    """Reads the grievance number back in Marathi words, so one wrong digit never slips through."""
    if not re.fullmatch(r"GRV-\d{4}-\d{5}", gid):
        raise AppError("not_found", "Grievance not found.", 404)
    with SessionLocal() as s:
        if s.scalar(select(Grievance.id).where(Grievance.grievance_id == gid)) is None:
            raise AppError("not_found", "Grievance not found.", 404)
    return Response(await tts_cached(readback_text(gid)), media_type="audio/wav", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/officer/grievances")
def officer_list(x_officer_key: Optional[str] = Header(default=None), limit: int = Query(100, le=500)):
    require_officer(x_officer_key)
    with SessionLocal() as s:
        rows = s.scalars(select(Grievance).order_by(Grievance.created_at.desc()).limit(limit)).all()
    return [public_dict(g, officer=True) for g in rows]


@app.get("/api/officer/grievances/{gid}/audio")
def officer_audio(gid: str, key: Optional[str] = Query(default=None), x_officer_key: Optional[str] = Header(default=None)):
    require_officer(x_officer_key or key)
    with SessionLocal() as s:
        g = s.scalar(select(Grievance).where(Grievance.grievance_id == gid))
    if not g or not g.audio_data:
        raise AppError("not_found", "Recording not found.", 404)
    return Response(g.audio_data, media_type="audio/wav", headers={"Cache-Control": "private, no-store"})
