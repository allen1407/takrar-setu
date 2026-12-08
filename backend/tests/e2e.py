"""End-to-end check against a running API: python tests/e2e.py [base_url]. Uses Sarvam TTS to create Marathi test recordings."""
import asyncio, sys, httpx
sys.path.insert(0, ".")
from app import speech

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8100"
SAMPLES = {
    "water": "नमस्कार, मी रामपूर गावातून बोलतोय. आमच्या गावात गेल्या पाच दिवसांपासून पिण्याचे पाणी येत नाही. लहान मुले आणि वृद्ध लोक खूप त्रस्त आहेत. कृपया लवकर पाणीपुरवठा सुरू करा.",
    "road": "आमच्या वाडीतला रस्ता खूप खराब झाला आहे. मोठे खड्डे पडले आहेत आणि पावसाळ्यात गाड्या अडकतात. रस्त्याची दुरुस्ती करावी.",
}
fails = []
def check(n, c, extra=""):
    print(("PASS " if c else "FAIL ") + n + (f"  {extra}" if extra and not c else "")); (not c) and fails.append(n)

async def main():
    wavs = {k: await speech.synthesize_marathi(t) for k, t in SAMPLES.items()}
    c = httpx.AsyncClient(base_url=BASE, timeout=120)
    r = await c.post("/api/transcribe", files={"audio": ("a.wav", wavs["water"], "audio/wav")})
    check("transcribe Marathi", r.status_code == 200 and "पाणी" in r.json().get("transcript", ""), r.text[:200])
    t = r.json()
    print("   transcript:", t["transcript"][:120])
    body = {"name": "रामचंद्र पाटील", "phone": "98765 43210", "village": "रामपूर", "transcript": t["transcript"], "consent": "true"}
    post = lambda b: c.post("/api/grievances", data=b, files={"audio": ("a.wav", wavs["water"], "audio/wav")})
    g = await post(body)
    check("grievance registered", g.status_code == 200 and g.json()["grievance_id"].startswith("GRV-"), g.text[:200])
    d = g.json(); print("  ", d["grievance_id"], d["category"]["mr"], d["priority"]["mr"], "|", d["summary_mr"][:80], "|", d["analysis_mode"])
    check("categorised as water", d["category"]["key"] == "water", d["category"]["key"])
    check("phone masked", d["phone_masked"].startswith("+91 XXXXX"))
    s = await c.get(f"/api/grievances/{d['grievance_id']}/speak"); check("receipt read-back audio", s.status_code == 200 and len(s.content) > 5000)
    b = {**body, "consent": "false"}; check("consent required", (await post(b)).status_code == 400)
    b = {**body, "phone": "12345"}; check("bad phone rejected", (await post(b)).status_code == 400)
    b = {**body, "transcript": "This is an English sentence about a broken road in my village"}; check("English text rejected", (await post(b)).status_code == 400)
    r = await c.post("/api/transcribe", files={"audio": ("a.wav", wavs["road"], "audio/wav")}); check("second sample transcribed", r.status_code == 200, r.text[:150])
    check("officer list needs key", (await c.get("/api/officer/grievances")).status_code in (401, 503))
    print("failures:", len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())
