"""Stříbrenka's tools: the registry's broken entries (found, backed up, fixed), what starts with Windows (switched
on and off the way Windows' own Task Manager does it), installed programs, big files, duplicate files."""

import hashlib
import os
import subprocess
import sys
import time

WIN = sys.platform == "win32"
if WIN:
    import winreg
NOWIN = 0x08000000  # CREATE_NO_WINDOW: no console flashing up
BACKUPS = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~")), "Stribrenka", "zalohy-registru")


# --- the registry ----------------------------------------------------------------------------------------------------
def _exists(cmd: str) -> bool:
    """Does the program a registry value points at exist? (its first path, quoted or not; env vars expanded)"""
    cmd = os.path.expandvars(cmd.strip())
    if cmd.startswith('"'):
        path = cmd[1:].split('"', 1)[0]
    else:
        low = cmd.lower()
        cut = max((low.find(e) + len(e) for e in (".exe", ".dll", ".bat", ".cmd", ".lnk") if e in low), default=-1)
        path = cmd[:cut] if cut > 0 else cmd.split(" ")[0]
    if not path or ("\\" not in path and "/" not in path):
        return True  # a bare name (found on PATH, or a system command): not judged
    return os.path.exists(path)


def registry_scan() -> list[dict]:
    """Entries pointing at programs or folders that are gone: startup entries, App Paths, uninstall entries whose
    program folder is gone, file associations' missing programs. [{id, where, name, value, why}]"""
    if not WIN:
        return []
    found = []

    def values(hive, path):
        try:
            with winreg.OpenKey(hive, path) as k:
                i = 0
                while True:
                    try:
                        yield winreg.EnumValue(k, i)
                    except OSError:
                        return
                    i += 1
        except OSError:
            return

    def subkeys(hive, path):
        try:
            with winreg.OpenKey(hive, path) as k:
                i = 0
                while True:
                    try:
                        yield winreg.EnumKey(k, i)
                    except OSError:
                        return
                    i += 1
        except OSError:
            return
    H = {"HKCU": winreg.HKEY_CURRENT_USER, "HKLM": winreg.HKEY_LOCAL_MACHINE}
    for hn in ("HKCU", "HKLM"):
        run = r"Software\Microsoft\Windows\CurrentVersion\Run"
        for name, val, _ in values(H[hn], run):
            if isinstance(val, str) and not _exists(val):
                found.append({"kind": "value", "hive": hn, "key": run, "name": name, "value": val,
                              "why": "spouštění: program už neexistuje"})
        ap = r"Software\Microsoft\Windows\CurrentVersion\App Paths"
        for sub in subkeys(H[hn], ap):
            for name, val, _ in values(H[hn], f"{ap}\\{sub}"):
                if name == "" and isinstance(val, str) and not _exists(val):
                    found.append({"kind": "key", "hive": hn, "key": f"{ap}\\{sub}", "name": "", "value": val,
                                  "why": "cesta k programu vede nikam"})
        un = r"Software\Microsoft\Windows\CurrentVersion\Uninstall"
        for sub in subkeys(H[hn], un):
            loc = dict((n, v) for n, v, _ in values(H[hn], f"{un}\\{sub}"))
            place = loc.get("InstallLocation")
            if isinstance(place, str) and place.strip() and not os.path.exists(os.path.expandvars(place.strip('" '))):
                found.append({"kind": "key", "hive": hn, "key": f"{un}\\{sub}", "name": "", "value": place,
                              "why": f"odinstalace: {loc.get('DisplayName', sub)} už tu není"})
    for i, f in enumerate(found):
        f["id"] = i
    return found


def registry_fix(items: list[dict]) -> dict:
    """The chosen entries backed up (a .reg file per key, restorable by double-click) and deleted."""
    if not WIN:
        return {"fixed": 0, "backup": ""}
    os.makedirs(BACKUPS, exist_ok=True)
    stamp = time.strftime("%Y-%m-%d_%H-%M-%S")
    folder = os.path.join(BACKUPS, stamp)
    os.makedirs(folder, exist_ok=True)
    fixed = 0
    for n, it in enumerate(items):
        full = f"{'HKEY_CURRENT_USER' if it['hive'] == 'HKCU' else 'HKEY_LOCAL_MACHINE'}\\{it['key']}"
        subprocess.run(["reg", "export", full, os.path.join(folder, f"{n:03d}.reg"), "/y"], capture_output=True,
                       creationflags=NOWIN)
        hive = winreg.HKEY_CURRENT_USER if it["hive"] == "HKCU" else winreg.HKEY_LOCAL_MACHINE
        try:
            if it["kind"] == "value":
                with winreg.OpenKey(hive, it["key"], 0, winreg.KEY_SET_VALUE) as k:
                    winreg.DeleteValue(k, it["name"])
            else:
                subprocess.run(["reg", "delete", full, "/f"], capture_output=True, creationflags=NOWIN, check=True)
            fixed += 1
        except (OSError, subprocess.CalledProcessError):
            pass
    return {"fixed": fixed, "backup": folder}


# --- startup -------------------------------------------------------------------------------------------------------
APPROVED = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"


def startup_list() -> list[dict]:
    """What starts with Windows (the Run keys of the user and of the computer): name, command, on or off (as Task
    Manager shows it: StartupApproved)."""
    if not WIN:
        return []
    out = []
    for hn, hive in (("HKCU", winreg.HKEY_CURRENT_USER), ("HKLM", winreg.HKEY_LOCAL_MACHINE)):
        try:
            with winreg.OpenKey(hive, r"Software\Microsoft\Windows\CurrentVersion\Run") as k:
                i = 0
                while True:
                    try:
                        name, val, _ = winreg.EnumValue(k, i)
                    except OSError:
                        break
                    i += 1
                    on = True
                    try:
                        with winreg.OpenKey(hive, APPROVED) as a:
                            data, _ = winreg.QueryValueEx(a, name)
                            on = not data or data[0] in (0x02, 0x06)
                    except OSError:
                        pass
                    out.append({"hive": hn, "name": name, "command": val, "on": on, "ok": _exists(str(val))})
        except OSError:
            continue
    return out


def startup_set(hive: str, name: str, on: bool) -> bool:
    """Switched on or off as Task Manager does (the entry stays: it can be switched back)."""
    if not WIN:
        return False
    h = winreg.HKEY_CURRENT_USER if hive == "HKCU" else winreg.HKEY_LOCAL_MACHINE
    data = bytes([0x02 if on else 0x03]) + bytes(11)
    try:
        with winreg.CreateKeyEx(h, APPROVED, 0, winreg.KEY_SET_VALUE) as k:
            winreg.SetValueEx(k, name, 0, winreg.REG_BINARY, data)
        return True
    except OSError:
        return False


# --- programs ------------------------------------------------------------------------------------------------------
def programs() -> list[dict]:
    """Installed programs (the uninstall keys): name, publisher, version, size, how to uninstall."""
    if not WIN:
        return []
    seen, out = set(), []
    for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        for path in (r"Software\Microsoft\Windows\CurrentVersion\Uninstall",
                     r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"):
            try:
                key = winreg.OpenKey(hive, path)
            except OSError:
                continue
            i = 0
            while True:
                try:
                    sub = winreg.EnumKey(key, i)
                except OSError:
                    break
                i += 1
                try:
                    with winreg.OpenKey(key, sub) as k:
                        v = {}
                        j = 0
                        while True:
                            try:
                                n, val, _ = winreg.EnumValue(k, j)
                            except OSError:
                                break
                            v[n] = val
                            j += 1
                except OSError:
                    continue
                name = v.get("DisplayName")
                if not name or v.get("SystemComponent") == 1 or name in seen or not v.get("UninstallString"):
                    continue
                seen.add(name)
                out.append({"name": name, "publisher": v.get("Publisher", ""), "version": v.get("DisplayVersion", ""),
                            "kb": int(v.get("EstimatedSize") or 0), "uninstall": v.get("UninstallString", "")})
            winreg.CloseKey(key)
    return sorted(out, key=lambda p: p["name"].lower())


def uninstall(command: str) -> bool:
    """The program's own uninstaller (it asks its own questions)."""
    if not WIN or not command:
        return False
    subprocess.Popen(command, shell=True)
    return True


# --- files ---------------------------------------------------------------------------------------------------------
SKIP_DIRS = {"windows", "program files", "program files (x86)", "programdata", "$recycle.bin", "appdata"}


def big_files(root: str, at_least_mb: int = 200, most: int = 60) -> list[dict]:
    """The biggest files under `root` (system folders skipped)."""
    out = []
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x.lower() not in SKIP_DIRS and not x.startswith(".")]
        for f in files:
            p = os.path.join(d, f)
            try:
                s = os.path.getsize(p)
            except OSError:
                continue
            if s >= at_least_mb << 20:
                out.append({"path": p, "bytes": s, "mtime": os.path.getmtime(p)})
    return sorted(out, key=lambda x: -x["bytes"])[:most]


def duplicates(root: str, at_least_kb: int = 256) -> list[list[dict]]:
    """Files with the very same content under `root`: by size, then a quick hash of their start, then a full hash."""
    by_size = {}
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x.lower() not in SKIP_DIRS and not x.startswith(".")]
        for f in files:
            p = os.path.join(d, f)
            try:
                s = os.path.getsize(p)
            except OSError:
                continue
            if s >= at_least_kb << 10:
                by_size.setdefault(s, []).append(p)

    def digest(p, full):
        h = hashlib.blake2b(digest_size=16)
        with open(p, "rb") as f:
            if not full:
                h.update(f.read(65536))
            else:
                for chunk in iter(lambda: f.read(1 << 20), b""):
                    h.update(chunk)
        return h.hexdigest()
    groups = []
    for size, paths in by_size.items():
        if len(paths) < 2:
            continue
        for full in (False, True):
            buckets = {}
            for p in paths:
                try:
                    buckets.setdefault(digest(p, full), []).append(p)
                except OSError:
                    pass
            paths = [p for b in buckets.values() if len(b) > 1 for p in b]
            if not paths:
                break
        if paths:
            for b in buckets.values():
                if len(b) > 1:
                    groups.append([{"path": p, "bytes": size, "mtime": os.path.getmtime(p)} for p in sorted(b)])
    return sorted(groups, key=lambda g: -g[0]["bytes"] * (len(g) - 1))


def to_trash(paths: list[str]) -> int:
    """Files to the Recycle Bin (not deleted for good: they can be put back)."""
    from send2trash import send2trash
    n = 0
    for p in paths:
        try:
            send2trash(p)
            n += 1
        except OSError:
            pass
    return n
