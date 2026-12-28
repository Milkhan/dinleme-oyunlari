#!/opt/homebrew/opt/python@3.13/bin/python3.13
"""
0-3 yaş için 17 hayvan ve günlük nesne ses efekti toplayıcısı.
Tüm 17 kaynak Wikimedia Commons (Public Domain / CC0 / CC BY / CC BY-SA).
Silme adaylığı (Deletion requests) veya telif itirazı (Copyright violations) olan dosyalar atlanır.
"""
import hashlib
import json
import os
import re
import sys
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SFX_DIR = ROOT / "public" / "audio" / "sfx"
MANIFEST_PATH = SFX_DIR / "manifest.json"
UA = "DinlemeOyunlari/2.0.2 (https://github.com/Milkhan/dinleme-oyunlari; educational audiology PWA)"

# İhtilaflı veya aşırı sessiz olanları zorunlu yenile
FORCE_REFRESH = set(sys.argv[1:])

# Silme adaylığı olan dosya kara listesi
BLOCKED_TITLES = {
    "File:Single Cow Moo.ogg",
    "File:Water drops dripping.ogg",
}

WIKI_PREFERRED: dict[str, list[str]] = {
    "inek": ["File:Cow moo.ogg", "File:Cow mooing.ogg", "File:Cattle moo.ogg", "File:Cow-moo.ogg"],
    "su": ["File:Water pouring.ogg", "File:Running water.ogg", "File:Stream water.ogg", "File:Water-pouring.ogg"],
}

WIKI_SEARCH: dict[str, list[str]] = {
    "araba": ["car horn", "automobile horn"],
    "saat": ["clock ticking", "ticking clock"],
    "zil": ["doorbell", "bell ding dong"],
    "su": ["pouring water", "water stream", "faucet water", "flowing water"],
    "köpek": ["dog bark", "barking dog"],
    "kedi": ["cat meow", "meow cat"],
    "inek": ["cow moo", "cow mooing", "cattle lowing", "bovine moo"],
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


def strip_html(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s or "")).strip()


def fetch_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read())


def get_wiki_file_info(title: str) -> dict | None:
    if title in BLOCKED_TITLES:
        return None
    time.sleep(0.8)
    info_url = (
        "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo|categories"
        f"&iiprop=url|extmetadata&cllimit=50&format=json&titles={urllib.parse.quote(title)}"
    )
    try:
        info = fetch_json(info_url)
        pages = info.get("query", {}).get("pages", {})
        page = next(iter(pages.values()))
        if "missing" in page:
            return None
        # Silme adaylığı / telif itirazı kategorilerini reddet
        cats = [c.get("title", "").lower() for c in page.get("categories", [])]
        if any("deletion" in c or "copyright violation" in c or "copyvio" in c or "no permission" in c for c in cats):
            print(f"SKIP [disputed] {title}", flush=True)
            return None
        ii = page.get("imageinfo", [{}])[0]
        file_url = ii.get("url")
        if not file_url:
            return None
        ext = ii.get("extmetadata", {})
        lic = strip_html(ext.get("LicenseShortName", {}).get("value", ""))
        lic_url = strip_html(ext.get("LicenseUrl", {}).get("value", ""))
        artist = strip_html(ext.get("Artist", {}).get("value", "")) or strip_html(ext.get("Credit", {}).get("value", "")) or "Wikimedia Commons contributor"
        desc_url = ii.get("descriptionurl", f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}")
        if not lic or "nc" in lic.lower() or "nd" in lic.lower() or "copyrighted" in lic.lower():
            return None
        return {
            "title": page.get("title", title),
            "url": file_url,
            "sourcePage": desc_url,
            "author": artist[:120],
            "license": lic,
            "licenseUrl": lic_url,
        }
    except Exception:
        return None


def find_wikimedia_audio(item_id: str) -> dict | None:
    for title in WIKI_PREFERRED.get(item_id, []):
        res = get_wiki_file_info(title)
        if res:
            return res
    for q in WIKI_SEARCH.get(item_id, []):
        time.sleep(1.0)
        search_url = (
            "https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6"
            f"&srlimit=10&format=json&srsearch={urllib.parse.quote(q + ' filetype:audio')}"
        )
        try:
            data = fetch_json(search_url)
            hits = data.get("query", {}).get("search", [])
        except Exception:
            continue
        for h in hits:
            title = h["title"]
            if title in BLOCKED_TITLES:
                continue
            if not any(title.lower().endswith(ext) for ext in (".ogg", ".oga", ".wav", ".mp3", ".flac")):
                continue
            res = get_wiki_file_info(title)
            if res:
                return res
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
            "silenceremove=start_periods=1:start_duration=0:start_threshold=-38dB,"
            f"atrim=0:{max_dur},"
            "afade=t=in:st=0:d=0.03,"
            f"afade=t=out:st={max(0.2, max_dur - 0.15)}:d=0.15,"
            "loudnorm=I=-20:TP=-1.5:LRA=7"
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
    existing = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}
    old_credits = {c["id"]: c for c in existing.get("credits", [])}

    manifest: dict[str, str] = {}
    credits: list[dict[str, str]] = []
    missing: list[str] = []

    for item_id in WIKI_SEARCH:
        fname = f"{ascii_id(item_id)}.mp3"
        out = SFX_DIR / fname
        old = old_credits.get(item_id)
        old_src = (old.get("sourcePage", "") or old.get("source", "")) if old else ""

        if (
            item_id not in FORCE_REFRESH
            and old
            and out.exists()
            and "wikimedia.org" in old_src.lower()
            and old.get("title") not in BLOCKED_TITLES
        ):
            manifest[item_id] = f"/audio/sfx/{fname}"
            entry = dict(old)
            entry.setdefault("modifications", "Trimmed to <=2.3s, mono 44.1kHz, loudness normalized")
            credits.append(entry)
            print(f"KEEP [wiki] {item_id:10s} -> {fname} | {entry.get('license','')}", flush=True)
            continue

        res = find_wikimedia_audio(item_id)
        if not res:
            print(f"MISS [wiki] {item_id}", flush=True)
            missing.append(item_id)
            continue
        try:
            dur, h = download_and_normalize(res["url"], 2.2, out)
            manifest[item_id] = f"/audio/sfx/{fname}"
            credits.append({
                "id": item_id,
                "file": fname,
                "title": res["title"],
                "author": res["author"],
                "license": res["license"],
                "licenseUrl": res["licenseUrl"],
                "sourcePage": res["sourcePage"],
                "modifications": "Trimmed to <=2.2s, mono 44.1kHz, loudness normalized",
                "dur": f"{dur:.2f}s",
                "sha1": h,
            })
            print(f"NEW  [wiki] {item_id:10s} -> {fname} ({dur:.2f}s) | {res['license']} | {res['title']}", flush=True)
        except Exception as e:
            print(f"ERR  [wiki] {item_id}: {e}", flush=True)
            missing.append(item_id)

    if missing or len(manifest) != len(WIKI_SEARCH):
        print(f"HATA: eksik SFX var: {missing}; manifest üzerine yazılmadı.", file=sys.stderr)
        sys.exit(1)

    MANIFEST_PATH.write_text(
        json.dumps({"schema": "dinleme-oyunlari-sfx", "version": 3, "clips": manifest, "credits": credits}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"SONUC: ok={len(manifest)}/17, missing=[]")


if __name__ == "__main__":
    main()
