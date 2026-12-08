"""Sarvam AI speech: Marathi speech-to-text (with a language check) and Marathi text-to-speech."""
from __future__ import annotations

import asyncio
import base64
import logging
import re
from typing import List, Optional, Tuple

import httpx

from . import audio as audio_utils
from .audio import PcmAudio
from .config import settings
from .errors import AppError

log = logging.getLogger("grievance.speech")

# Languages written in Devanagari: Marathi speech is sometimes labelled as one of these. Anything else is rejected.
DEVANAGARI_LANGS = {"hi", "ne", "sa", "mai", "doi", "kok", "gom", "brx", "mr"}


async def _post(path: str, attempts: int = 3, **request) -> dict:
    if not settings.sarvam_api_key:
        raise AppError("service_unavailable", "Speech service is not configured.", 503)
    headers = {"api-subscription-key": settings.sarvam_api_key}
    last = "no attempt"
    async with httpx.AsyncClient(timeout=settings.sarvam_timeout_seconds) as client:
        for n in range(attempts):
            try:
                r = await client.post(f"{settings.sarvam_base_url}{path}", headers=headers, **request)
                if r.status_code == 429 or r.status_code >= 500:
                    last = f"HTTP {r.status_code}"
                elif r.status_code >= 400:
                    log.error("Sarvam %s rejected: %s %s", path, r.status_code, r.text[:200])
                    raise AppError("speech_failed", "The speech service rejected the request.", 502)
                else:
                    return r.json()
            except (httpx.HTTPError, ValueError) as exc:
                last = str(exc)
            log.warning("Sarvam %s attempt %d failed: %s", path, n + 1, last)
            await asyncio.sleep(1.5 * (n + 1))
    raise AppError("speech_failed", "The speech service is busy. Please try again.", 503)


async def _stt(chunk: PcmAudio, language: str) -> dict:
    return await _post("/speech-to-text", files={"file": ("grievance.wav", chunk.to_wav(), "audio/wav")},
                       data={"model": settings.sarvam_stt_model, "mode": "transcribe", "language_code": language})


async def transcribe_marathi(audio: PcmAudio) -> Tuple[str, Optional[float]]:
    """Returns (Marathi transcript, language confidence). Rejects speech in a non-Devanagari language."""
    chunks: List[PcmAudio] = audio_utils.split_for_asr(audio)
    first = await _stt(chunks[0], "unknown")
    code = (first.get("language_code") or "mr-IN").split("-")[0].lower()
    if code not in DEVANAGARI_LANGS:
        raise AppError("not_marathi", "Please speak in Marathi.")
    if code == "mr":
        results = [first] + list(await asyncio.gather(*(_stt(c, "mr-IN") for c in chunks[1:])))
    else:  # Marathi spoken in a regional style was labelled as another Devanagari language: force Marathi recognition
        results = list(await asyncio.gather(*(_stt(c, "mr-IN") for c in chunks)))
    text = " ".join((r.get("transcript") or "").strip() for r in results if r.get("transcript")).strip()
    prob = first.get("language_probability")
    return text, (float(prob) if prob is not None else None)


async def synthesize_marathi(text: str) -> bytes:
    result = await _post("/text-to-speech", json={"text": text, "language_code": "mr-IN", "model": settings.sarvam_tts_model,
                                                    "speaker": settings.sarvam_tts_speaker, "speech_sample_rate": 16000})
    try:
        return audio_utils.to_pcm16_wav(base64.b64decode(result["audios"][0]))
    except (KeyError, IndexError, ValueError):
        raise AppError("speech_failed", "Voice is unavailable right now.", 503)


def devanagari_share(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return 0.0
    return sum(1 for c in letters if "ऀ" <= c <= "ॿ") / len(letters)
