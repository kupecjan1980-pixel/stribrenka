"""What Stříbrenka can clean, and the cleaning itself.

Each target is a list of folders (and file patterns) with a group, a name, a note, whether it's ticked by
default and whether it needs the administrator. Analysis only measures; cleaning deletes files that aren't in use
(a locked one is skipped and counted, never forced). Browser data is left alone while that browser runs.
Nothing outside the listed caches, temp folders and logs is ever touched; personal data (cookies, history,
sessions) is off by default and said so."""

import glob
import os
import shutil
import subprocess
import sys
import time

WIN = sys.platform == "win32"
E = os.environ.get
LOCAL, ROAMING = E("LOCALAPPDATA", ""), E("APPDATA", "")
WINDIR, PROGRAMDATA, TEMP = E("WINDIR", r"C:\Windows"), E("PROGRAMDATA", r"C:\ProgramData"), E("TEMP", "")

# Chromium-based browsers: their user-data folder and their process
CHROMIUM = {
    "Google Chrome": (os.path.join(LOCAL, "Google", "Chrome", "User Data"), "chrome.exe"),
    "Microsoft Edge": (os.path.join(LOCAL, "Microsoft", "Edge", "User Data"), "msedge.exe"),
    "Brave": (os.path.join(LOCAL, "BraveSoftware", "Brave-Browser", "User Data"), "brave.exe"),
    "Vivaldi": (os.path.join(LOCAL, "Vivaldi", "User Data"), "vivaldi.exe"),
    "Opera": (os.path.join(ROAMING, "Opera Software", "Opera Stable"), "opera.exe"),
}
CHROMIUM_CACHE = ("Cache", "Code Cache", "GPUCache", os.path.join("Service Worker", "CacheStorage"),
                  os.path.join("Service Worker", "ScriptCache"), "DawnCache", "GrShaderCache", "ShaderCache")


def _profiles(root: str) -> list[str]:
    """A Chromium browser's profiles (Default, Profile 1…; Opera keeps its one profile at the root)."""
    if not os.path.isdir(root):
        return []
    if os.path.exists(os.path.join(root, "Preferences")):
        return [root]
    return [p for p in glob.glob(os.path.join(root, "*")) if os.path.exists(os.path.join(p, "Preferences"))]


def _targets() -> list[dict]:
    t = []

    def add(group, key, name, paths, note="", default=True, admin=False, process=None, files=None):
        t.append({"group": group, "key": key, "name": name, "paths": [p for p in paths if p], "note": note,
                  "default": default, "admin": admin, "process": process, "files": files})

    add("Windows", "user_temp", "Dočasné soubory uživatele", [TEMP], "složka %TEMP%")
    add("Windows", "win_temp", "Dočasné soubory Windows", [os.path.join(WINDIR, "Temp")], admin=True)
    add("Windows", "thumbs", "Mezipaměť náhledů", [os.path.join(LOCAL, "Microsoft", "Windows", "Explorer")],
        "náhledy obrázků se znovu vytvoří", files=("thumbcache_*.db", "iconcache_*.db"))
    add("Windows", "wer", "Hlášení o chybách", [os.path.join(PROGRAMDATA, "Microsoft", "Windows", "WER", "ReportArchive"),
                                               os.path.join(PROGRAMDATA, "Microsoft", "Windows", "WER", "ReportQueue"),
                                               os.path.join(LOCAL, "CrashDumps")])
    add("Windows", "update", "Stažené aktualizace Windows", [os.path.join(WINDIR, "SoftwareDistribution", "Download")],
        "už nainstalované aktualizace", admin=True)
    add("Windows", "delivery", "Mezipaměť optimalizace doručení",
        [os.path.join(WINDIR, "ServiceProfiles", "NetworkService", "AppData", "Local", "Microsoft", "Windows",
                      "DeliveryOptimization", "Cache")], admin=True)
    add("Windows", "shaders", "Mezipaměť shaderů (DirectX, NVIDIA, AMD)",
        [os.path.join(LOCAL, "D3DSCache"), os.path.join(LOCAL, "NVIDIA", "DXCache"), os.path.join(LOCAL, "NVIDIA", "GLCache"),
         os.path.join(LOCAL, "AMD", "DxCache"), os.path.join(LOCAL, "AMD", "GLCache")], "hry si je znovu sestaví")
    add("Windows", "logs", "Protokoly Windows", [os.path.join(WINDIR, "Logs", "CBS"), os.path.join(WINDIR, "Logs", "DISM")],
        default=False, admin=True, files=("*.log", "*.cab"))
    add("Windows", "prefetch", "Prefetch", [os.path.join(WINDIR, "Prefetch")],
        "první spuštění programů pak chvíli trvá déle", default=False, admin=True, files=("*.pf",))
    add("Windows", "recent", "Nedávné dokumenty", [os.path.join(ROAMING, "Microsoft", "Windows", "Recent")],
        "jen zástupci, ne soubory samotné", default=False, files=("*.lnk",))
    add("Windows", "recycle", "Koš", [], "vysype koš na všech discích")
    for name, (root, proc) in CHROMIUM.items():
        profiles = _profiles(root)
        add("Prohlížeče", f"{name}:cache", f"{name}: mezipaměť", [os.path.join(p, c) for p in profiles for c in CHROMIUM_CACHE],
            process=proc)
        add("Prohlížeče", f"{name}:cookies", f"{name}: cookies", [], "odhlásí vás z webů", default=False, process=proc,
            files=tuple(os.path.join(p, f) for p in profiles for f in (os.path.join("Network", "Cookies"), "Cookies")))
        add("Prohlížeče", f"{name}:history", f"{name}: historie", [], "historie procházení", default=False, process=proc,
            files=tuple(os.path.join(p, f) for p in profiles for f in ("History", "Visited Links", "Top Sites")))
    ff = glob.glob(os.path.join(LOCAL, "Mozilla", "Firefox", "Profiles", "*"))
    add("Prohlížeče", "firefox:cache", "Firefox: mezipaměť", [os.path.join(p, "cache2") for p in ff], process="firefox.exe")
    add("Prohlížeče", "firefox:cookies", "Firefox: cookies", [], "odhlásí vás z webů", default=False, process="firefox.exe",
        files=tuple(os.path.join(p, "cookies.sqlite") for p in glob.glob(os.path.join(ROAMING, "Mozilla", "Firefox", "Profiles", "*"))))
    add("Aplikace", "discord", "Discord: mezipaměť", [os.path.join(ROAMING, "discord", c) for c in ("Cache", "Code Cache", "GPUCache")],
        process="Discord.exe")
    add("Aplikace", "spotify", "Spotify: mezipaměť", [os.path.join(LOCAL, "Spotify", "Data")], process="Spotify.exe")
    add("Aplikace", "teams", "Microsoft Teams: mezipaměť",
        [os.path.join(LOCAL, "Packages", "MSTeams_8wekyb3d8bbwe", "LocalCache", "Microsoft", "MSTeams", "EBWebView", "Default", c)
         for c in ("Cache", "Code Cache", "GPUCache")], process="ms-teams.exe")
    add("Aplikace", "steam", "Steam: mezipaměť webu", [os.path.join(LOCAL, "Steam", "htmlcache")], process="steam.exe")
    return t


TARGETS: list[dict] = []


def targets() -> list[dict]:
    """The targets (built once: the folders don't move while running)."""
    if not TARGETS:
        TARGETS.extend(_targets())
    return TARGETS


def running(process: str | None) -> bool:
    if not process or not WIN:
        return False
    try:
        out = subprocess.run(["tasklist", "/FI", f"IMAGENAME eq {process}", "/NH"], capture_output=True, text=True,
                             timeout=10, creationflags=0x08000000).stdout
        return process.lower() in out.lower()
    except (OSError, subprocess.SubprocessError):
        return False


def _files(target: dict):
    """Every file the target would delete: under its folders (only matching names, when it has patterns), or its
    listed files."""
    pats = target.get("files")
    if target["paths"]:
        for root in target["paths"]:
            if not os.path.isdir(root):
                continue
            if pats and all(not os.path.isabs(p) for p in pats):
                for p in pats:
                    yield from glob.glob(os.path.join(root, p))
                continue
            for d, _, files in os.walk(root):
                for f in files:
                    yield os.path.join(d, f)
    elif pats:
        for p in pats:
            if os.path.isfile(p):
                yield p


def _size(path: str) -> int:
    try:
        return os.path.getsize(path)
    except OSError:
        return 0


def recycle_size() -> tuple[int, int]:
    """(bytes, items) in the Recycle Bin."""
    if not WIN:
        return 0, 0
    import ctypes

    class Q(ctypes.Structure):
        _fields_ = [("cbSize", ctypes.c_ulong), ("i64Size", ctypes.c_longlong), ("i64NumItems", ctypes.c_longlong)]
    q = Q()
    q.cbSize = ctypes.sizeof(q)
    ctypes.windll.shell32.SHQueryRecycleBinW(None, ctypes.byref(q))
    return q.i64Size, q.i64NumItems


def analyze(keys: list[str], admin: bool) -> list[dict]:
    """For each chosen target: how much it would free, how many files; why it's skipped, if it is."""
    out = []
    for t in targets():
        if t["key"] not in keys:
            continue
        row = {"key": t["key"], "name": t["name"], "bytes": 0, "files": 0, "skip": ""}
        if t["admin"] and not admin:
            row["skip"] = "potřebuje správce"
        elif running(t["process"]):
            row["skip"] = f"zavřete {t['process'].removesuffix('.exe')}"
        elif t["key"] == "recycle":
            row["bytes"], row["files"] = recycle_size()
        else:
            for f in _files(t):
                row["bytes"] += _size(f)
                row["files"] += 1
        out.append(row)
    return out


def clean(keys: list[str], admin: bool, progress=None) -> list[dict]:
    """Deletes what analyze() counted (files in use skipped); empty folders under the cleaned ones removed too, the
    folders themselves kept. Returns per target: freed bytes, deleted files, skipped (in use)."""
    out = []
    for t in targets():
        if t["key"] not in keys:
            continue
        row = {"key": t["key"], "name": t["name"], "bytes": 0, "files": 0, "locked": 0, "skip": ""}
        if t["admin"] and not admin:
            row["skip"] = "potřebuje správce"
        elif running(t["process"]):
            row["skip"] = f"zavřete {t['process'].removesuffix('.exe')}"
        elif t["key"] == "recycle":
            row["bytes"], row["files"] = recycle_size()
            if WIN and row["files"]:
                import ctypes
                ctypes.windll.shell32.SHEmptyRecycleBinW(None, None, 0x7)  # (no confirmation, no sound, no progress)
        else:
            for f in list(_files(t)):
                s = _size(f)
                try:
                    os.remove(f)
                    row["bytes"] += s
                    row["files"] += 1
                except OSError:
                    row["locked"] += 1
            for root in t["paths"]:
                if os.path.isdir(root):
                    for d, dirs, files in os.walk(root, topdown=False):
                        if d != root and not os.listdir(d):
                            try:
                                os.rmdir(d)
                            except OSError:
                                pass
        if progress:
            progress(row)
        out.append(row)
    return out


def flush_dns() -> bool:
    """The DNS cache emptied (ipconfig /flushdns)."""
    if not WIN:
        return False
    r = subprocess.run(["ipconfig", "/flushdns"], capture_output=True, timeout=20, creationflags=0x08000000)
    return r.returncode == 0


def human(n: float) -> str:
    for unit in ("B", "kB", "MB", "GB", "TB"):
        if n < 1024 or unit == "TB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}".replace(".", ",")
        n /= 1024
    return str(n)
