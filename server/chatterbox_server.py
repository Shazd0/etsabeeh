import base64
import io
import os
from pathlib import Path
from typing import Optional

import soundfile as sf
import torch
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from chatterbox.mtl_tts import ChatterboxMultilingualTTS


def load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        clean = line.strip()
        if not clean or clean.startswith("#") or "=" not in clean:
            continue
        key, value = clean.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_dotenv(Path(".env"))

PORT = int(os.getenv("TTS_PORT", "8787"))
REFERENCE_AUDIO = Path(os.getenv("LATHEEF_REFERENCE_AUDIO", "server/voice/latheef_reference.wav")).resolve()
DEVICE = os.getenv("CHATTERBOX_DEVICE", "cuda" if torch.cuda.is_available() else "cpu")

app = FastAPI(title="Etsabeeh Local Chatterbox TTS")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

model: Optional[ChatterboxMultilingualTTS] = None


class ReciteRequest(BaseModel):
    text: str
    title: Optional[str] = None
    zikrId: Optional[str] = None


def get_model() -> ChatterboxMultilingualTTS:
    global model
    if model is None:
      model = ChatterboxMultilingualTTS.from_pretrained(device=DEVICE)
      model.prepare_conditionals(str(REFERENCE_AUDIO), exaggeration=0.5)
    return model


def wav_to_data_url(wav, sample_rate: int) -> str:
    array = wav.squeeze().detach().cpu().numpy()
    buffer = io.BytesIO()
    sf.write(buffer, array, sample_rate, format="WAV")
    audio_b64 = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:audio/wav;base64,{audio_b64}"


@app.get("/health")
def health():
    return {
        "ok": True,
        "engine": "chatterbox-multilingual",
        "device": DEVICE,
        "referenceAudio": str(REFERENCE_AUDIO),
        "referenceExists": REFERENCE_AUDIO.exists(),
    }


@app.post("/api/recite")
def recite(payload: ReciteRequest):
    text = payload.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Missing text")
    if not REFERENCE_AUDIO.exists():
        raise HTTPException(status_code=500, detail=f"Reference audio not found: {REFERENCE_AUDIO}")

    try:
        tts = get_model()
        wav = tts.generate(
            text,
            language_id="ar",
            audio_prompt_path=str(REFERENCE_AUDIO),
            exaggeration=0.5,
            cfg_weight=0.5,
            temperature=0.72,
            repetition_penalty=2.0,
            min_p=0.05,
            top_p=1.0,
        )
        return {"audioDataUrl": wav_to_data_url(wav, tts.sr)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=PORT)
