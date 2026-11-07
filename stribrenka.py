"""Stříbrenka: a Windows cleaner in glass (the look of Handheld Control), in Czech and its dialects.

Cleans what CCleaner cleans (temp files, caches of Windows, browsers and apps, the Recycle Bin, broken registry
entries backed up first), manages what starts with Windows, lists programs, finds big and duplicate files, shows
what the computer is, and updates itself from GitHub.

    pythonw stribrenka.py          (installed by install.ps1: Start menu and desktop shortcuts)
"""

import base64
import ctypes
import json
import os
import subprocess
import sys
import threading

APP_VERSION = "0.1.0"
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.environ.get("APPDATA", os.path.expanduser("~/.config")), "Stribrenka")
SETTINGS = os.path.join(DATA, "settings.json")
DEFAULTS = {"theme": "silver", "font": "default", "dialect": "auto", "background": "", "glass": True,
            "keys": None, "auto_update": True}
WIN = sys.platform == "win32"

sys.path.insert(0, HERE)
NEEDS = {"webview": "pywebview", "psutil": "psutil", "send2trash": "send2trash"}


def ensure_deps() -> None:
    """What the app needs, installed quietly if missing (an update may bring a new need): no window, no questions."""
    import importlib.util
    missing = [pkg for mod, pkg in NEEDS.items() if importlib.util.find_spec(mod) is None]
    if not missing:
        return
    exe = sys.executable.replace("pythonw.exe", "python.exe")
    subprocess.run([exe, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--user", *missing],
                   creationflags=0x08000000 if WIN else 0, check=False)  # (CREATE_NO_WINDOW)
    import site
    importlib.invalidate_caches()
    if site.getusersitepackages() not in sys.path:
        sys.path.append(site.getusersitepackages())


ensure_deps()
import cleaner  # noqa: E402
import sysinfo  # noqa: E402
import tools  # noqa: E402
import updater  # noqa: E402


def load_settings() -> dict:
    try:
        with open(SETTINGS, encoding="utf-8") as f:
            return {**DEFAULTS, **json.load(f)}
    except (OSError, ValueError):
        return dict(DEFAULTS)


def save_settings(s: dict) -> None:
    os.makedirs(DATA, exist_ok=True)
    tmp = SETTINGS + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(s, f, ensure_ascii=False, indent=2)
    os.replace(tmp, SETTINGS)


def is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except (AttributeError, OSError):
        return os.geteuid() == 0 if hasattr(os, "geteuid") else False


class Api:
    """What the window (ui/app.js) asks for; each call runs in pywebview's own thread, not the window's."""

    def __init__(self):
        self.settings = load_settings()
        self.window = None
        self._rows: list = []

    # --- the app ---
    def state(self) -> dict:
        return {"version": APP_VERSION, "admin": is_admin(), "settings": self.settings, "windows": WIN,
                "background": self._background_url()}

    def set_setting(self, key: str, value) -> dict:
        self.settings[key] = value
        save_settings(self.settings)
        return self.settings

    def _background_url(self) -> str:
        path = self.settings.get("background") or ""
        if not path or not os.path.exists(path):
            return ""
        ext = os.path.splitext(path)[1].lower().lstrip(".") or "jpeg"
        with open(path, "rb") as f:
            return f"data:image/{'jpeg' if ext == 'jpg' else ext};base64,{base64.b64encode(f.read()).decode()}"

    def pick_background(self) -> str:
        """A picture of the user's for the background (copied into the app's data: the original may move)."""
        import shutil
        import webview
        got = self.window.create_file_dialog(webview.OPEN_DIALOG, file_types=("Obrázky (*.jpg;*.jpeg;*.png;*.webp)",))
        if not got:
            return ""
        src = got[0]
        os.makedirs(DATA, exist_ok=True)
        dest = os.path.join(DATA, "pozadi" + os.path.splitext(src)[1].lower())
        shutil.copyfile(src, dest)
        self.set_setting("background", dest)
        return self._background_url()

    def clear_background(self) -> None:
        self.set_setting("background", "")

    def relaunch_admin(self) -> bool:
        """Started again as the administrator (Windows asks); this one closes."""
        if not WIN:
            return False
        exe = sys.executable.replace("python.exe", "pythonw.exe")
        r = ctypes.windll.shell32.ShellExecuteW(None, "runas", exe, f'"{os.path.abspath(__file__)}"', HERE, 1)
        if r > 32:
            threading.Timer(0.5, lambda: os._exit(0)).start()
            return True
        return False

    # --- cleaning ---
    def targets(self) -> list[dict]:
        keys = self.settings.get("keys")
        return [{k: t[k] for k in ("group", "key", "name", "note", "admin")} | {"on": (t["key"] in keys) if keys else t["default"]}
                for t in cleaner.targets()]

    def analyze(self, keys: list) -> dict:
        self.set_setting("keys", keys)
        rows = cleaner.analyze(keys, is_admin())
        return {"rows": rows, "total": sum(r["bytes"] for r in rows)}

    def clean(self, keys: list) -> dict:
        self.set_setting("keys", keys)
        rows = cleaner.clean(keys, is_admin())
        return {"rows": rows, "total": sum(r["bytes"] for r in rows)}

    def flush_dns(self) -> bool:
        return cleaner.flush_dns()

    # --- the registry ---
    def registry_scan(self) -> list:
        self._rows = tools.registry_scan()
        return self._rows

    def registry_fix(self, ids: list) -> dict:
        return tools.registry_fix([r for r in self._rows if r["id"] in ids])

    def open_backups(self) -> None:
        os.makedirs(tools.BACKUPS, exist_ok=True)
        if WIN:
            os.startfile(tools.BACKUPS)

    # --- tools ---
    def startup_list(self) -> list:
        return tools.startup_list()

    def startup_set(self, hive: str, name: str, on: bool) -> bool:
        return tools.startup_set(hive, name, on)

    def programs(self) -> list:
        return tools.programs()

    def uninstall(self, command: str) -> bool:
        return tools.uninstall(command)

    def pick_folder(self) -> str:
        import webview
        got = self.window.create_file_dialog(webview.FOLDER_DIALOG)
        return got[0] if got else ""

    def big_files(self, root: str) -> list:
        return tools.big_files(root or os.path.expanduser("~"))

    def duplicates(self, root: str) -> list:
        return tools.duplicates(root or os.path.expanduser("~"))

    def to_trash(self, paths: list) -> int:
        return tools.to_trash(paths)

    def show_file(self, path: str) -> None:
        if WIN:
            subprocess.Popen(["explorer", "/select,", path])

    # --- the system, the app itself ---
    def sysinfo(self) -> dict:
        return sysinfo.now()

    def about(self) -> dict:
        """The version, and the release notes (from GitHub; the bundled CHANGELOG when offline)."""
        try:
            rel = updater.releases()
            newest = rel[0]["version"] if rel else APP_VERSION
            return {"version": APP_VERSION, "newest": newest, "releases": rel[:10], "online": True,
                    "update": updater._ver(newest) > updater._ver(APP_VERSION)}
        except OSError:
            try:
                with open(os.path.join(HERE, "CHANGELOG.md"), encoding="utf-8") as f:
                    notes = f.read()
            except OSError:
                notes = ""
            return {"version": APP_VERSION, "newest": APP_VERSION, "online": False, "update": False,
                    "releases": [{"version": APP_VERSION, "date": "", "notes": notes}]}

    def update(self) -> dict:
        """The newest release installed in place of this one, then the app started again."""
        rel = updater.newer(APP_VERSION)
        if not rel:
            return {"ok": False, "why": "Už máte nejnovější verzi."}
        try:
            updater.install(rel["zip"], HERE)
        except (OSError, ValueError) as e:
            return {"ok": False, "why": f"Aktualizace selhala: {e}"}
        exe = sys.executable.replace("python.exe", "pythonw.exe")
        subprocess.Popen([exe, os.path.join(HERE, "stribrenka.py")], cwd=HERE)
        threading.Timer(1.0, lambda: os._exit(0)).start()
        return {"ok": True, "version": rel["version"]}


def main() -> None:
    import webview
    api = Api()
    win = webview.create_window("Stříbrenka", os.path.join(HERE, "ui", "index.html"), js_api=api, width=1180,
                                height=780, min_size=(900, 600), background_color="#14181d", text_select=False)
    api.window = win
    webview.start(debug=os.environ.get("STRIBRENKA_DEBUG") == "1", private_mode=False)


if __name__ == "__main__":
    main()
