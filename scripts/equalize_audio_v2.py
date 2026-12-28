#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
257 tr-v2 MP3 klibinin tamamını aktif konuşma RMS = -20.0 dBFS hedefine eşitler
(400 ms'den kısa kliplerde EBU R128 loudnorm sapmasını tamamen giderir).
Tepe tavanı -1.5 dBFS (alimiter) ile korunur, içerik hash'i ve manifest güncellenir.
"""
import array
import hashlib
import json
import math
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio" / "tr-v2"
STAGING = ROOT / "public" / "audio" / ".staging-eq-v2"
TARGET_RMS_DB = -20.0


def measure_active_rms_and_dur(mp3_path: Path) -> tuple[float, float]:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(mp3_path), "-f", "s16le", "-ac", "1", "-ar", "44100", "-"]
    )
    samples = array.array("h")
    samples.frombytes(raw)
    dur = len(samples) / 44100.0
    # Aktif örnekler (> -45 dBFS ≈ 184 / 32768)
    sq_sum = 0.0
    cnt = 0
    for s in samples:
        if abs(s) >= 184:
            v = s / 32768.0
            sq_sum += v * v
            cnt += 1
    if cnt == 0:
        return (-60.0, dur)
    rms = math.sqrt(sq_sum / cnt)
    return (20.0 * math.log10(max(rms, 1e-6)), dur)


def main() -> None:
    if STAGING.exists():
        shutil.rmtree(STAGING)
    STAGING.mkdir(parents=True, exist_ok=True)

    meta = json.loads((OUT_DIR / "manifest.json").read_text(encoding="utf-8"))
    old_clips: dict[str, str] = meta["clips"]
    new_clips: dict[str, str] = {}
    new_durs: dict[str, float] = {}

    short_rms = []
    long_rms = []

    for text, rel in old_clips.items():
        src = ROOT / "public" / rel.lstrip("/")
        cur_rms, dur = measure_active_rms_and_dur(src)
        gain_db = max(-14.0, min(14.0, TARGET_RMS_DB - cur_rms))

        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tf:
            tmp_out = Path(tf.name)
        try:
            af = f"volume={gain_db:.2f}dB,alimiter=limit=0.84:attack=3:release=40"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-loglevel", "error",
                    "-i", str(src),
                    "-af", af,
                    "-ar", "44100", "-ac", "1", "-b:a", "128k",
                    str(tmp_out),
                ],
                check=True,
            )
            after_rms, after_dur = measure_active_rms_and_dur(tmp_out)
            if after_dur < 0.4:
                short_rms.append(after_rms)
            else:
                long_rms.append(after_rms)

            mp3_bytes = tmp_out.read_bytes()
            h = hashlib.sha1(mp3_bytes).hexdigest()[:8]
            slug = src.stem.rsplit("-", 1)[0]
            fname = f"{slug}-{h}.mp3"
            (STAGING / fname).write_bytes(mp3_bytes)
            new_clips[text] = f"/audio/tr-v2/{fname}"
            new_durs[text] = round(after_dur, 3)
        finally:
            if tmp_out.exists():
                tmp_out.unlink()

    meta["version"] = 3
    meta["clips"] = new_clips
    meta["durations"] = new_durs
    (STAGING / "manifest.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    shutil.rmtree(OUT_DIR)
    STAGING.rename(OUT_DIR)

    short_rms.sort()
    long_rms.sort()
    s_med = short_rms[len(short_rms) // 2] if short_rms else 0.0
    l_med = long_rms[len(long_rms) // 2] if long_rms else 0.0
    print(f"Esitlendi: {len(new_clips)} klip | <400ms medyan={s_med:.2f} dBFS (n={len(short_rms)}) | >=400ms medyan={l_med:.2f} dBFS (n={len(long_rms)}) | fark={abs(s_med - l_med):.2f} dB")


if __name__ == "__main__":
    main()
