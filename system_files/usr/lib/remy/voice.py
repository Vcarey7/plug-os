#!/usr/bin/python3
"""Remy voice helper (runs inside /usr/lib/remy/venv).

  voice.py stt <file.wav>      -> prints the transcript (faster-whisper, on this computer)
  voice.py tts <out.wav>       -> reads text on stdin, writes speech (Piper, on this computer)

Models are downloaded once into ~/.local/share/remy/voice the first time they are needed.
"""
import os
import sys
import warnings
import wave
from pathlib import Path

warnings.filterwarnings("ignore")
DATA = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share")) / "remy" / "voice"
DATA.mkdir(parents=True, exist_ok=True)
STT_MODEL = os.environ.get("REMY_STT_MODEL", "base.en")
TTS_VOICE = os.environ.get("REMY_TTS_VOICE", "en_US-lessac-medium")


def load_wav(path):
    """16 kHz mono float32 samples from a WAV file (no ffmpeg/av needed)."""
    import numpy as np
    with wave.open(path, "rb") as w:
        rate, ch, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(w.getnframes())
    dtype = {1: np.uint8, 2: np.int16, 4: np.int32}[width]
    a = np.frombuffer(raw, dtype=dtype).astype(np.float32)
    if width == 1:
        a = (a - 128.0) / 128.0
    else:
        a /= float(2 ** (8 * width - 1))
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    if rate != 16000 and len(a):
        n = int(len(a) * 16000 / rate)
        a = np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)
    return a


def stt(path):
    from faster_whisper import WhisperModel
    model = WhisperModel(STT_MODEL, device="cpu", compute_type="int8", download_root=str(DATA / "whisper"))
    segments, _ = model.transcribe(load_wav(path), beam_size=1, vad_filter=True)
    print(" ".join(s.text.strip() for s in segments).strip())


def tts(out_path):
    try:
        from piper_tts import PiperVoice
        from piper_tts.download_voices import download_voice
    except ImportError:
        from piper import PiperVoice
        from piper.download_voices import download_voice
    text = sys.stdin.read().strip()
    if not text:
        return
    model = DATA / f"{TTS_VOICE}.onnx"
    if not model.exists():
        download_voice(TTS_VOICE, DATA)
    voice = PiperVoice.load(str(model))
    with wave.open(out_path, "wb") as wf:
        voice.synthesize_wav(text, wf)


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("stt", "tts"):
        sys.exit(__doc__)
    {"stt": stt, "tts": tts}[sys.argv[1]](sys.argv[2])
