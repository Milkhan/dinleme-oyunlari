#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
Dinleme Becerisi Oyunları — v2.0 Azure Speech (tr-TR-EmelNeural) Ses Paketi Üreticisi
- Deterministik standart Neural (tr-TR-EmelNeural), stil halüsinasyonu yok
- Kayıpsız 48 kHz 16-bit PCM kaynak -> baş/son sessizlik kırpma (sürtünmeli korumalı)
  -> loudnorm (-23 LUFS, -1 dBTP) -> 128 kbps MP3
- İçerik hash'li dosya adları (<slug>-<sha1(bytes)[:8]>.mp3) -> PWA 90 gün önbellek çakışması sıfır
- Staging dizininde üretilir, doğrulamadan geçmeden aktif public/audio/tr-v2/ dizinine taşınmaz
"""
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio" / "tr-v2"
STAGING_DIR = ROOT / "public" / "audio" / ".staging-tr-v2"
PILOT_DIR = ROOT / "scripts" / "pilot-v2"
PHRASES_JSON = ROOT / "scripts" / "phrases_v2.json"
ENDPOINT = "https://swedencentral.tts.speech.microsoft.com/cognitiveservices/v1"
VOICE = os.environ.get("AZURE_VOICE", "tr-TR-EmelNeural")
RATE = os.environ.get("AZURE_RATE", "-4%")

# Özel telaffuz düzeltmeleri (yalnızca gerçekten gerektiğinde — Microsoft tr-TR IPA tablosu)
# Not: Pilot testinde önce doğal tr-TR-EmelNeural denenir; gerekirse buraya eklenir.
SSML_OVERRIDES: dict[str, str] = {}

FRICATIVE_EDGES = set("sşfhvzj")

PILOT_WORDS = [
    "ev",
    "dal",
    "al",
    "bal",
    "sal",
    "can",
    "cam",
    "dava",
    "saat",
    "taşıtlar",
    "kuş",
    "kedi",
    "şemsiye",
    "pak",
    "elmayı kırmızı kutuya koy",
]


def get_azure_key() -> str:
    return subprocess.check_output(
        [
            "az", "cognitiveservices", "account", "keys", "list",
            "-g", "videocu-ses-deneme", "-n", "videocu-ses-deneme",
            "--query", "key1", "-o", "tsv",
        ],
        text=True,
    ).strip()


def has_fricative_edge(text: str) -> bool:
    t = text.lower().strip()
    return bool(t) and (t[0] in FRICATIVE_EDGES or t[-1] in FRICATIVE_EDGES)


def ascii_slug(text: str) -> str:
    tr_map = str.maketrans("çğıöşüâîû ", "cgiosuaiu-")
    s = re.sub(r"[^a-z0-9-]", "", text.lower().translate(tr_map))
    return (s[:28] or "clip").strip("-")


def synthesize_pcm(key: str, text: str) -> bytes:
    if text in SSML_OVERRIDES:
        inner = SSML_OVERRIDES[text]
    else:
        inner = escape(text)
    ssml = (
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="tr-TR">'
        f'<voice name="{VOICE}"><prosody rate="{RATE}">{inner}</prosody></voice></speak>'
    )
    req = urllib.request.Request(
        ENDPOINT,
        data=ssml.encode("utf-8"),
        headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "raw-48khz-16bit-mono-pcm",
            "User-Agent": "dinleme-oyunlari-v2",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()


def pcm_to_clean_mp3(pcm_bytes: bytes, text: str, out_path: Path) -> float:
    with tempfile.NamedTemporaryFile(suffix=".pcm", delete=False) as tf:
        tf.write(pcm_bytes)
        tmp_pcm = tf.name
    try:
        # Sürtünmeli kenarlı (/s, ş, f, h/) sözcüklerde daha hassas eşik (-52 dB) ve 50 ms pay
        thresh = "-52dB" if has_fricative_edge(text) else "-42dB"
        # Baştaki ve sondaki uzun sessizliği kırp (ters çevir-kırp-geri çevir) + 35 ms güvenli pay + loudnorm
        af = (
            f"silenceremove=start_periods=1:start_duration=0:start_threshold={thresh},"
            f"areverse,silenceremove=start_periods=1:start_duration=0:start_threshold={thresh},areverse,"
            "apad=pad_dur=0.04,adelay=25|25,"
            "loudnorm=I=-23:TP=-1:LRA=7"
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-f", "s16le", "-ar", "48000", "-ac", "1", "-i", tmp_pcm,
                "-af", af,
                "-ar", "44100", "-ac", "1", "-b:a", "128k",
                str(out_path),
            ],
            check=True,
        )
    finally:
        os.unlink(tmp_pcm)

    dur = float(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out_path)],
            text=True,
        ).strip()
    )
    return dur


def run_pilot() -> None:
    import mlx_whisper

    if PILOT_DIR.exists():
        shutil.rmtree(PILOT_DIR)
    PILOT_DIR.mkdir(parents=True, exist_ok=True)
    key = get_azure_key()
    print(f"Pilot üretim ({VOICE}, rate={RATE}) — {len(PILOT_WORDS)} kelime...", flush=True)

    for idx, word in enumerate(PILOT_WORDS, 1):
        pcm = synthesize_pcm(key, word)
        out = PILOT_DIR / f"{idx:02d}_{ascii_slug(word)}.mp3"
        dur = pcm_to_clean_mp3(pcm, word, out)
        res = mlx_whisper.transcribe(
            str(out),
            path_or_hf_repo="mlx-community/whisper-large-v3-turbo",
            language="tr",
            fp16=True,
        )
        heard = (res.get("text") or "").strip()
        print(f"  {idx:02d} | {word:28s} | dur={dur:.2f}s | heard={heard!r}", flush=True)


def synth_one(key: str, text: str, target_dir: Path) -> tuple[str, str, float, bool, str]:
    last_err = ""
    for attempt in range(3):
        try:
            pcm = synthesize_pcm(key, text)
            if len(pcm) < 4000:
                raise RuntimeError(f"PCM çok kısa ({len(pcm)} B)")
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
                tmp_mp3 = Path(tf.name)
            try:
                dur = pcm_to_clean_mp3(pcm, text, tmp_mp3)
                mp3_bytes = tmp_mp3.read_bytes()
                content_hash = hashlib.sha1(mp3_bytes).hexdigest()[:8]
                fname = f"{ascii_slug(text)}-{content_hash}.mp3"
                (target_dir / fname).write_bytes(mp3_bytes)
            finally:
                if tmp_mp3.exists():
                    tmp_mp3.unlink()
            return (text, fname, dur, True, "ok")
        except Exception as exc:
            last_err = str(exc)
            time.sleep(1.0 * (attempt + 1))
    return (text, "", 0.0, False, last_err)


def run_all() -> None:
    if STAGING_DIR.exists():
        shutil.rmtree(STAGING_DIR)
    STAGING_DIR.mkdir(parents=True, exist_ok=True)

    key = get_azure_key()
    phrases: list[str] = json.loads(PHRASES_JSON.read_text(encoding="utf-8"))
    print(f"Staging üretim ({VOICE}, rate={RATE}) — {len(phrases)} klip...", flush=True)

    manifest: dict[str, str] = {}
    durations: dict[str, float] = {}
    fails: list[tuple[str, str]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(synth_one, key, p, STAGING_DIR) for p in phrases]
        for fut in concurrent.futures.as_completed(futs):
            text, fname, dur, ok, err = fut.result()
            if ok:
                manifest[text] = f"/audio/tr-v2/{fname}"
                durations[text] = round(dur, 3)
            else:
                fails.append((text, err))

    if fails:
        print(f"HATA: {len(fails)} klip üretilemedi, aktif klasöre dokunulmadı!")
        for t, e in fails[:15]:
            print(f"  [{t}]: {e}")
        sys.exit(1)

    (STAGING_DIR / "manifest.json").write_text(
        json.dumps(
            {
                "schema": "dinleme-oyunlari-static-pack",
                "version": 2,
                "provider": "azure-speech",
                "voice": VOICE,
                "rate": RATE,
                "clips": manifest,
                "durations": durations,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    # Atomik geçiş: eski tr-v2 varsa kaldır, staging'i taşı
    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    STAGING_DIR.rename(OUT_DIR)
    anomalies = [(t, d) for t, d in durations.items() if (len(t.split()) == 1 and d > 1.35) or d < 0.22]
    print(f"Tamamlandı: ok={len(manifest)}/{len(phrases)}, sure_anomalisi={len(anomalies)}")
    for t, d in anomalies[:15]:
        print(f"  SURE_UYARI: {t!r} -> {d:.2f}s")


if __name__ == "__main__":
    if "--pilot" in sys.argv:
        run_pilot()
    else:
        run_all()
