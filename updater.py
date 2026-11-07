"""Stříbrenka's updates: the newest release on GitHub (its version and its notes), and putting it in place of this
one (the app's folder swapped for the release's zip, the old one kept until the new one is in)."""

import io
import json
import os
import shutil
import sys
import tempfile
import urllib.request
import zipfile

REPO = "kupecjan1980-pixel/stribrenka"
API = f"https://api.github.com/repos/{REPO}/releases"
UA = {"User-Agent": "Stribrenka", "Accept": "application/vnd.github+json"}


def _get(url: str, timeout: float = 20):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def _ver(v: str) -> tuple:
    return tuple(int(x) for x in v.lstrip("v").split(".") if x.isdigit())


def releases(most: int = 15) -> list[dict]:
    """The releases, newest first: version, date, notes (as written on GitHub), the zip to install."""
    out = []
    for r in json.loads(_get(f"{API}?per_page={most}")):
        if r.get("draft"):
            continue
        zips = [a["browser_download_url"] for a in r.get("assets", []) if a["name"].endswith(".zip")]
        out.append({"version": r["tag_name"].lstrip("v"), "date": (r.get("published_at") or "")[:10],
                    "notes": r.get("body") or "", "zip": zips[0] if zips else r.get("zipball_url")})
    return sorted(out, key=lambda r: _ver(r["version"]), reverse=True)


def newer(current: str) -> dict | None:
    rel = releases(5)
    return rel[0] if rel and _ver(rel[0]["version"]) > _ver(current) else None


def install(zip_url: str, app_dir: str) -> None:
    """The release's files put in place of the app's (settings live elsewhere, in %APPDATA%: kept)."""
    data = _get(zip_url, timeout=120)
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            z.extractall(tmp)
        top = [os.path.join(tmp, n) for n in os.listdir(tmp)]
        src = top[0] if len(top) == 1 and os.path.isdir(top[0]) else tmp
        if not os.path.exists(os.path.join(src, "stribrenka.py")):
            raise ValueError("v balíčku chybí stribrenka.py")
        old = app_dir.rstrip("\\/") + ".old"
        shutil.rmtree(old, ignore_errors=True)
        shutil.copytree(app_dir, old)
        for name in os.listdir(src):
            s, d = os.path.join(src, name), os.path.join(app_dir, name)
            if os.path.isdir(s):
                shutil.rmtree(d, ignore_errors=True)
                shutil.copytree(s, d)
            else:
                shutil.copy2(s, d)
