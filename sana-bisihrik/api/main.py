"""
سيرفر تجريبي لـ «صنع بسحرك».
يرجع نفس شكل الرد اللي تتوقعه الواجهة، حتى تجربون الربط قبل ما يجهز المودل.

التشغيل:
    pip install fastapi uvicorn python-multipart
    uvicorn main:app --reload --port 8000

إذا الطلب بيه Accept: application/x-ndjson يرجع الرد كسطور JSON، سطر لكل مرحلة:
    {"type":"stage","stage":"denoise"}
    {"type":"stage","stage":"pitch"}
    {"type":"stage","stage":"tonic","detail":"D3"}
    {"type":"stage","stage":"features"}
    {"type":"result","result":{...}}
وإذا صار خطأ أثناء التحليل:
    {"type":"error","detail":"..."}
بدون هذا الـ header يرجع JSON عادي مثل قبل.

بعدين بدّل دوال المراحل تحت بالمودل الحقيقي (librosa + MERT + تحديد القرار).
"""

import asyncio
import json
from typing import Any, AsyncIterator, Optional

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

app = FastAPI(title="صنع بسحرك API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://10.101.37.67:3002",
    ],
    allow_methods=["POST"],
    allow_headers=["*"],
)

MAX_BYTES = 20 * 1024 * 1024

# تأخير وهمي حتى تبين المراحل بالواجهة — احذفه لما تربط المودل
STUB_DELAY = 0.7


# ===== مراحل التحليل — TODO: بدّلها بالمودل =====
# ملاحظة: كود المودل الحقيقي (librosa / torch) متزامن وثقيل، شغّله بـ
#     await asyncio.to_thread(func, args...)
# حتى ما يوقف الـ event loop وتوصل أحداث المراحل للواجهة أول بأول.

async def denoise(audio_bytes: bytes) -> Any:
    """02 إزالة الضوضاء → صوت نظيف"""
    await asyncio.sleep(STUB_DELAY)
    return audio_bytes


async def extract_pitch(clean: Any) -> Any:
    """03 استخراج الـ Pitch Contour → منحنى النغمة (Hz)"""
    await asyncio.sleep(STUB_DELAY)
    return None


async def find_tonic(contour: Any) -> dict:
    """04 التقطيع واستخراج نغمة القرار → المقاطع + الطبقة"""
    await asyncio.sleep(STUB_DELAY)
    return {"note": "D3", "hz": 146.8}


async def classify(clean: Any, contour: Any) -> dict:
    """05 استخراج الميزات بـ MERT → المقام + الاحتمالات"""
    await asyncio.sleep(STUB_DELAY)
    # خط زمني تجريبي: احتمالات لكل مقطع 5 ثواني + الفترات بعد التنعيم
    chunks = [
        {"start": i * 5.0, "end": i * 5.0 + 5,
         "probabilities": {m: (0.8 if m == top else 0.05) for m in ("kurd", "hijaz", "nahawand", "ajam", "bayati")}}
        for i, top in enumerate(["kurd"] * 4 + ["hijaz"] * 3 + ["kurd"] * 3 + ["nahawand"] * 2)
    ]
    segments = [
        {"start": a, "end": b, "maqam": m, "confidence": 0.8,
         "probabilities": {k: (0.8 if k == m else 0.05) for k in ("kurd", "hijaz", "nahawand", "ajam", "bayati")}}
        for a, b, m in [(0, 20, "kurd"), (20, 35, "hijaz"), (35, 50, "kurd"), (50, 60, "nahawand")]
    ]
    return {
        "maqam": "kurd",
        "confidence": 0.91,
        "probabilities": {"kurd": 0.91, "nahawand": 0.07, "ajam": 0.02},
        "duration": 60.0,
        "chunks": chunks,
        "segments": segments,
    }


# ===== المسار =====

def stage(name: str, detail: Optional[str] = None) -> dict:
    event = {"type": "stage", "stage": name}
    if detail:
        event["detail"] = detail
    return event


async def run_pipeline(audio_bytes: bytes) -> AsyncIterator[dict]:
    """يمر على المراحل بالترتيب ويطلع حدث لكل مرحلة، وآخر حدث هو النتيجة."""
    yield stage("denoise")
    clean = await denoise(audio_bytes)

    yield stage("pitch")
    contour = await extract_pitch(clean)

    yield stage("features")
    prediction = await classify(clean, contour)

    yield stage("tonic")
    tonic = await find_tonic(contour)
    # نرسل القرار أول ما ينعرف حتى يبين بالواجهة قبل النتيجة النهائية
    yield stage("tonic", tonic["note"])

    yield {"type": "result", "result": {**prediction, "tonic": tonic}}


async def ndjson(events: AsyncIterator[dict]) -> AsyncIterator[bytes]:
    try:
        async for event in events:
            yield (json.dumps(event, ensure_ascii=False) + "\n").encode()
    except Exception as e:  # noqa: BLE001 — نرجّع الخطأ للواجهة بدل ما ينقطع الاتصال
        detail = str(e) or "صار خطأ أثناء التحليل."
        yield (json.dumps({"type": "error", "detail": detail}, ensure_ascii=False) + "\n").encode()


@app.post("/predict")
async def predict(request: Request, file: UploadFile = File(...)):
    if not (file.content_type or "").startswith("audio/"):
        raise HTTPException(status_code=400, detail="الملف لازم يكون صوتي.")
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="حجم الملف أكبر من 20 ميگابايت.")

    if "application/x-ndjson" in request.headers.get("accept", ""):
        return StreamingResponse(
            ndjson(run_pipeline(data)),
            media_type="application/x-ndjson",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    # بدون stream: نشغّل المسار كامل ونرجع النتيجة بس
    result = None
    async for event in run_pipeline(data):
        if event["type"] == "result":
            result = event["result"]
    return result
