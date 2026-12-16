#!/usr/bin/env python3
"""
Dinleme Becerisi Oyunları — Statik Türkçe Ses Paketi Üreticisi
OpenRouter -> google/gemini-3.8-flash-tts (PCM 24kHz 16-bit mono)
-> ffmpeg loudnorm (-23 LUFS, -1 dBTP) -> 128 kbps MP3
"""
import concurrent.futures
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio" / "tr"
MANIFEST_PATH = OUT_DIR / "manifest.json"
PHRASES_JSON = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "scripts" / "phrases.json"
VOICE = os.environ.get("TTS_VOICE", "Achird")
MODEL = "google/gemini-3.8-flash-tts"


def load_key() -> str:
    env_path = Path.home() / "indivitech" / ".env"
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            if line.startswith("OPEN_ROUTER_KEY="):
                return line.strip().split("=", 1)[1].strip("'\"")
    raise RuntimeError("OPEN_ROUTER_KEY bulunamadı")


def slug_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]


def synthesize_one(api_key: str, text: str) -> tuple[str, str, bool, str]:
    file_name = f"{slug_hash(text)}.mp3"
    out_file = OUT_DIR / file_name
    if out_file.exists() and out_file.stat().st_size > 1200:
        return (text, file_name, True, "cached")

    payload = json.dumps(
        {
            "model": MODEL,
            "voice": VOICE,
            "response_format": "pcm",
            "input": f"[warmly, clear Turkish pronunciation] {text}",
        }
    ).encode("utf-8")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    last_err = ""
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                "https://openrouter.ai/api/v1/audio/speech",
                data=payload,
                headers=headers,
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                pcm_bytes = resp.read()
            if len(pcm_bytes) < 2000:
                raise RuntimeError(f"PCM çok kısa ({len(pcm_bytes)} B)")

            with tempfile.NamedTemporaryFile(suffix=".pcm", delete=False) as tf:
                tf.write(pcm_bytes)
                pcm_path = tf.name

            try:
                # 24kHz s16le mono PCM -> -23 LUFS / -1 dBTP normalize -> 128 kbps MP3
                cmd = [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-f",
                    "s16le",
                    "-ar",
                    "24000",
                    "-ac",
                    "1",
                    "-i",
                    pcm_path,
                    "-af",
                    "loudnorm=I=-23:TP=-1:LRA=7",
                    "-ar",
                    "44100",
                    "-b:a",
                    "128k",
                    str(out_file),
                ]
                subprocess.run(cmd, check=True)
            finally:
                os.unlink(pcm_path)

            return (text, file_name, True, "ok")
        except Exception as exc:
            last_err = str(exc)
            time.sleep(1.5 * (attempt + 1))

    return (text, file_name, False, last_err)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    api_key = load_key()
    phrases: list[str] = json.loads(PHRASES_JSON.read_text(encoding="utf-8"))
    print(f"Toplam {len(phrases)} klip üretilecek (ses={VOICE}, model={MODEL})...")

    manifest: dict[str, str] = {}
    if MANIFEST_PATH.exists():
        try:
            old = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            if isinstance(old.get("clips"), dict):
                manifest.update(old["clips"])
        except Exception:
            pass

    ok_count = 0
    cached_count = 0
    fail_list: list[tuple[str, str]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(synthesize_one, api_key, p) for p in phrases]
        for fut in concurrent.futures.as_completed(futs):
            text, fname, ok, status = fut.result()
            if ok:
                manifest[text] = f"/audio/tr/{fname}"
                if status == "cached":
                    cached_count += 1
                else:
                    ok_count += 1
            else:
                fail_list.append((text, status))

    MANIFEST_PATH.write_text(
        json.dumps(
            {
                "schema": "dinleme-oyunlari-static-pack",
                "version": 1,
                "voice": VOICE,
                "model": MODEL,
                "clips": manifest,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(f"Tamamlandı: yeni={ok_count}, önbellek={cached_count}, hata={len(fail_list)}")
    if fail_list:
        for t, e in fail_list[:10]:
            print(f"  HATA [{t}]: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
