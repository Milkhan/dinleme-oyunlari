#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
Dinleme Becerisi Oyunları — Azure Speech Neural (tr-TR) Statik Ses Paketi Üreticisi
- xml:lang="tr-TR" zorunlu SSML kilidi (%0 İngilizce aksan)
- 48 kHz kaynak -> ffmpeg loudnorm (-23 LUFS, -1 dBTP) -> 128 kbps MP3
- Opsiyonel --test modu ile yerel mlx_whisper doğrulaması
"""
import concurrent.futures
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio" / "tr"
MANIFEST_PATH = OUT_DIR / "manifest.json"
PHRASES_JSON = ROOT / "scripts" / "phrases.json"
ENDPOINT = "https://swedencentral.tts.speech.microsoft.com/cognitiveservices/v1"
VOICE = os.environ.get("AZURE_VOICE", "tr-TR-Elif:MAI-Voice-2.1")
STYLE = os.environ.get("AZURE_STYLE", "encouraging")


def get_azure_key() -> str:
    return subprocess.check_output(
        [
            "az", "cognitiveservices", "account", "keys", "list",
            "-g", "videocu-ses-deneme", "-n", "videocu-ses-deneme",
            "--query", "key1", "-o", "tsv",
        ],
        text=True,
    ).strip()


def slug_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]


def synthesize_mp3_bytes(key: str, text: str, voice: str = VOICE, style: str = STYLE) -> bytes:
    inner = escape(text)
    if style and "MAI-Voice" in voice:
        inner = f'<mstts:express-as style="{style}">{inner}</mstts:express-as>'
    ssml = (
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
        'xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="tr-TR">'
        f'<voice name="{voice}">{inner}</voice></speak>'
    )
    req = urllib.request.Request(
        ENDPOINT,
        data=ssml.encode("utf-8"),
        headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-48khz-192kbitrate-mono-mp3",
            "User-Agent": "dinleme-oyunlari",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()


def normalize_mp3(raw_mp3: bytes, out_path: Path) -> None:
    with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
        tf.write(raw_mp3)
        tmp_in = tf.name
    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", tmp_in,
                "-af", "loudnorm=I=-23:TP=-1:LRA=7",
                "-ar", "44100", "-ac", "1", "-b:a", "128k",
                str(out_path),
            ],
            check=True,
        )
    finally:
        os.unlink(tmp_in)


def run_smoke_test() -> None:
    import mlx_whisper

    key = get_azure_key()
    words = ["gemi", "miyav", "bar", "kaş", "taş", "ağaçtan elmayı topla"]
    for w in words:
        raw = synthesize_mp3_bytes(key, w)
        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
            tmp_out = Path(tf.name)
        normalize_mp3(raw, tmp_out)
        dur = float(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(tmp_out)],
                text=True,
            ).strip()
        )
        res = mlx_whisper.transcribe(str(tmp_out), path_or_hf_repo="mlx-community/whisper-large-v3-turbo", fp16=True)
        os.unlink(tmp_out)
        print(f"OK | {w:22s} | dur={dur:.2f}s | lang={res.get('language')} | heard={res.get('text','').strip()!r}")


def synth_one(key: str, text: str) -> tuple[str, str, bool, str]:
    fname = f"{slug_hash(text)}.mp3"
    out_file = OUT_DIR / fname
    last_err = ""
    for attempt in range(3):
        try:
            raw = synthesize_mp3_bytes(key, text)
            if len(raw) < 1500:
                raise RuntimeError(f"MP3 çok kısa ({len(raw)} B)")
            normalize_mp3(raw, out_file)
            return (text, fname, True, "ok")
        except Exception as exc:
            last_err = str(exc)
            time.sleep(1.0 * (attempt + 1))
    return (text, fname, False, last_err)


def run_all() -> None:
    # Önce eski bozuk klipleri temizle
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.mp3"):
        old.unlink()

    key = get_azure_key()
    phrases: list[str] = json.loads(PHRASES_JSON.read_text(encoding="utf-8"))
    print(f"Azure Speech ({VOICE}, style={STYLE}) ile {len(phrases)} klip üretiliyor...", flush=True)

    manifest: dict[str, str] = {}
    ok = 0
    fails: list[tuple[str, str]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(synth_one, key, p) for p in phrases]
        for fut in concurrent.futures.as_completed(futs):
            text, fname, success, err = fut.result()
            if success:
                manifest[text] = f"/audio/tr/{fname}"
                ok += 1
            else:
                fails.append((text, err))

    MANIFEST_PATH.write_text(
        json.dumps(
            {
                "schema": "dinleme-oyunlari-static-pack",
                "version": 2,
                "provider": "azure-speech",
                "voice": VOICE,
                "style": STYLE,
                "clips": manifest,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Tamamlandı: ok={ok}/{len(phrases)}, hata={len(fails)}")
    if fails:
        for t, e in fails[:10]:
            print(f"  HATA [{t}]: {e}")
        sys.exit(1)


if __name__ == "__main__":
    if "--test" in sys.argv:
        run_smoke_test()
    else:
        run_all()
