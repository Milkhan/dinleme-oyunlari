#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
273 ses klibinin tamamını yerel mlx_whisper ile denetler:
- Dil tespiti (tr dışı dil -> İngilizce/aksan hatası)
- Metin eşleşmesi (beklenen Türkçe metin vs okunan metin)
- Süre anomalisi (tek kelimede >1.8 sn veya <0.25 sn)
"""
import json
import re
import subprocess
from pathlib import Path
import mlx_whisper

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "public" / "audio" / "tr" / "manifest.json"
MODEL = "mlx-community/whisper-large-v3-turbo"


def norm(s: str) -> str:
    s = s.lower().strip()
    s = re.sub(r"[^a-zçğıöşü0-9\s]", "", s)
    s = re.sub(r"\s+", " ", s)
    return s


def main() -> None:
    clips: dict[str, str] = json.loads(MANIFEST.read_text(encoding="utf-8"))["clips"]
    bad = []
    ok = 0

    for idx, (text, rel) in enumerate(clips.items(), 1):
        p = ROOT / "public" / rel.lstrip("/")
        dur = float(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)]
            )
            .decode()
            .strip()
        )
        res = mlx_whisper.transcribe(str(p), path_or_hf_repo=MODEL, fp16=True)
        lang = res.get("language", "?")
        heard = (res.get("text") or "").strip()

        expected_n = norm(text)
        heard_n = norm(heard)
        words = len(expected_n.split())

        reasons = []
        if lang != "tr":
            reasons.append(f"lang={lang}")
        if heard_n != expected_n:
            reasons.append(f"heard={heard!r}")
        if (words == 1 and dur > 1.8) or dur < 0.25 or dur > 4.5:
            reasons.append(f"dur={dur:.2f}s")

        if reasons:
            bad.append({"text": text, "rel": rel, "dur": round(dur, 2), "lang": lang, "heard": heard, "reasons": reasons})
        else:
            ok += 1

        if idx % 50 == 0:
            print(f"  [{idx}/{len(clips)}] ok={ok}, flagged={len(bad)}", flush=True)

    report_path = ROOT / "scripts" / "audio_audit_report.json"
    report_path.write_text(json.dumps({"total": len(clips), "ok": ok, "flagged": len(bad), "items": bad}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SONUC: total={len(clips)}, ok={ok}, flagged={len(bad)}")
    for b in bad[:30]:
        print(f"  FLAG: {b['text']!r} -> lang={b['lang']} heard={b['heard']!r} dur={b['dur']}s ({b['rel']})")


if __name__ == "__main__":
    main()
