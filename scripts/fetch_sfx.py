#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
0-3 yaş için 17 gerçek hayvan ve günlük nesne ses efekti toplayıcısı.
Kaynaklar: Google Actions Sound Library + Wikimedia Commons (CC0 / CC BY / Public Domain).
Her dosya 1.5-2.4 sn temiz kesilir, -23 LUFS / -1 dBTP normalize edilip 128 kbps MP3 kaydedilir.
"""
import hashlib
import json
import os
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SFX_DIR = ROOT / "public" / "audio" / "sfx"
UA = "DinlemeOyunlari/2.0 (https://github.com/Milkhan/dinleme-oyunlari; educational audiology PWA)"

# Doğrudan doğrulanmış ücretsiz kaynaklar (Google Actions Sound Library & Wikimedia Commons)
DIRECT_SOURCES: dict[str, tuple[str, str, float]] = {
    # id: (url, license_label, max_dur_sec)
    "araba": ("https://actions.google.com/sounds/v1/transportation/car_horn.ogg", "Google Actions Sound Library", 2.0),
    "saat": ("https://actions.google.com/sounds/v1/household/clock_ticking.ogg", "Google Actions Sound Library", 2.4),
    "zil": ("https://actions.google.com/sounds/v1/alarms/medium_bell_ringing_near.ogg", "Google Actions Sound Library", 2.2),
    "su": ("https://actions.google.com/sounds/v1/water/water_drains_in_pipe.ogg", "Google Actions Sound Library", 2.2),
}

# Wikimedia Commons araması (yalnızca .ogg / .wav / .mp3 gerçek ses kayıtları, 1.2 sn aralıklı)
WIKI_SEARCH: dict[str, list[str]] = {
    "köpek": ["dog bark", "barking dog"],
    "kedi": ["cat meow", "meow cat"],
    "inek": ["cow moo", "cattle moo"],
    "koyun": ["sheep bleat", "sheep baa"],
    "kuş": ["bird chirp", "songbird singing"],
    "ördek": ["duck quack", "mallard quack"],
    "tavuk": ["chicken cluck", "hen clucking"],
    "at": ["horse neigh", "horse whinny"],
    "kurbağa": ["frog croak", "frog ribbit"],
    "aslan": ["lion roar", "lion growl"],
    "kapı": ["door knock", "knocking on door"],
    "tren": ["train whistle", "steam train"],
    "davul": ["snare drum", "bass drum hit"],
}


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read())


def find_wikimedia_audio(queries: list[str]) -> tuple[str, str, str] | None:
    for q in queries:
        time.sleep(1.1)
        search_url = (
            "https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6"
            f"&srlimit=8&format=json&srsearch={urllib.parse.quote(q + ' filetype:audio')}"
        )
        try:
            data = fetch_json(search_url)
            hits = data.get("query", {}).get("search", [])
        except Exception:
            continue
        for h in hits:
            title = h["title"]
            if not any(title.lower().endswith(ext) for ext in (".ogg", ".oga", ".wav", ".mp3", ".flac")):
                continue
            time.sleep(0.8)
            info_url = (
                "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo"
                f"&iiprop=url|extmetadata&format=json&titles={urllib.parse.quote(title)}"
            )
            try:
                info = fetch_json(info_url)
                pages = info.get("query", {}).get("pages", {})
                page = next(iter(pages.values()))
                ii = page.get("imageinfo", [{}])[0]
                file_url = ii.get("url")
                lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "CC")
                if not file_url:
                    continue
                # Kısıtlayıcı NC lisanslarını atla
                if "nc" in lic.lower():
                    continue
                return (file_url, f"Wikimedia Commons ({title}, {lic})", title)
            except Exception:
                continue
    return None


def download_and_normalize(url: str, max_dur: float, out_path: Path) -> tuple[float, str]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as r:
        raw = r.read()
    with tempfile.NamedTemporaryFile(suffix=".audio", delete=False) as tf:
        tf.write(raw)
        tmp_in = tf.name
    try:
        af = (
            "silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB,"
            f"atrim=0:{max_dur},"
            "afade=t=in:st=0:d=0.03,"
            f"afade=t=out:st={max(0.2, max_dur - 0.15)}:d=0.15,"
            "loudnorm=I=-23:TP=-1:LRA=7"
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", tmp_in,
                "-af", af,
                "-ar", "44100", "-ac", "1", "-b:a", "128k",
                str(out_path),
            ],
            check=True,
        )
    finally:
        os.unlink(tmp_in)
    dur = float(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out_path)],
            text=True,
        ).strip()
    )
    h = hashlib.sha1(out_path.read_bytes()).hexdigest()[:8]
    return dur, h


def ascii_id(s: str) -> str:
    return s.lower().translate(str.maketrans("çğıöşü", "cgiosu"))


def main() -> None:
    SFX_DIR.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, str] = {}
    credits: list[dict[str, str]] = []
    missing: list[str] = []

    for item_id, (url, lic, max_dur) in DIRECT_SOURCES.items():
        fname = f"{ascii_id(item_id)}.mp3"
        out = SFX_DIR / fname
        try:
            dur, h = download_and_normalize(url, max_dur, out)
            manifest[item_id] = f"/audio/sfx/{fname}"
            credits.append({"id": item_id, "file": fname, "source": url, "license": lic, "dur": f"{dur:.2f}s", "sha1": h})
            print(f"OK [direct] {item_id:10s} -> {fname} ({dur:.2f}s)", flush=True)
        except Exception as e:
            print(f"ERR [direct] {item_id}: {e}", flush=True)
            missing.append(item_id)

    for item_id, queries in WIKI_SEARCH.items():
        res = find_wikimedia_audio(queries)
        if not res:
            print(f"MISS [wiki] {item_id}", flush=True)
            missing.append(item_id)
            continue
        url, lic, _ = res
        fname = f"{ascii_id(item_id)}.mp3"
        out = SFX_DIR / fname
        try:
            dur, h = download_and_normalize(url, 2.3, out)
            manifest[item_id] = f"/audio/sfx/{fname}"
            credits.append({"id": item_id, "file": fname, "source": url, "license": lic, "dur": f"{dur:.2f}s", "sha1": h})
            print(f"OK [wiki]   {item_id:10s} -> {fname} ({dur:.2f}s) | {lic}", flush=True)
        except Exception as e:
            print(f"ERR [wiki]  {item_id}: {e}", flush=True)
            missing.append(item_id)

    (SFX_DIR / "manifest.json").write_text(
        json.dumps({"schema": "dinleme-oyunlari-sfx", "version": 1, "clips": manifest, "credits": credits}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"SONUC: ok={len(manifest)}/17, missing={missing}")


if __name__ == "__main__":
    main()
