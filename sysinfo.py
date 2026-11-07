"""What the computer is: the processor (its name, its top and present speed, its cores, how busy), the memory, the
graphics card, every drive (its size, how full, SSD or HDD) and Windows itself (edition, version, build, uptime)."""

import os
import platform
import subprocess
import sys
import time

import psutil

WIN = sys.platform == "win32"
NOWIN = 0x08000000
_STATIC: dict = {}


def _ps(cmd: str) -> str:
    """A PowerShell answer (CIM, the physical disks), quietly; '' on failure."""
    try:
        return subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", cmd], capture_output=True,
                              text=True, timeout=20, creationflags=NOWIN if WIN else 0).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def _static() -> dict:
    """What doesn't change while running (looked up once: PowerShell takes a moment)."""
    if _STATIC:
        return _STATIC
    s = {"cpu": platform.processor(), "cpu_max": 0, "gpu": [], "os": platform.platform(), "media": {}}
    if WIN:
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as k:
                s["cpu"] = winreg.QueryValueEx(k, "ProcessorNameString")[0].strip()
                s["cpu_max"] = int(winreg.QueryValueEx(k, "~MHz")[0])
        except OSError:
            pass
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion") as k:
                q = lambda n: winreg.QueryValueEx(k, n)[0]
                build = int(q("CurrentBuild"))
                name = q("ProductName")
                if build >= 22000:  # (Windows 11 still says "Windows 10" in ProductName)
                    name = name.replace("Windows 10", "Windows 11")
                try:
                    ver = q("DisplayVersion")
                except OSError:
                    ver = q("ReleaseId")
                try:
                    ubr = q("UBR")
                except OSError:
                    ubr = 0
                s["os"] = f"{name} {ver} (sestavení {build}.{ubr})"
        except OSError:
            pass
        s["gpu"] = [g for g in _ps("(Get-CimInstance Win32_VideoController).Name").splitlines() if g.strip()]
        mx = _ps("(Get-CimInstance Win32_Processor).MaxClockSpeed")
        if mx.isdigit():
            s["cpu_max"] = int(mx)
        for line in _ps("Get-PhysicalDisk | ForEach-Object { \"$($_.DeviceId)|$($_.MediaType)|$($_.FriendlyName)\" }").splitlines():
            parts = line.split("|")
            if len(parts) == 3:
                s["media"][parts[0]] = (parts[1], parts[2])
        s["drive_disk"] = {}
        for line in _ps("Get-Partition | Where-Object DriveLetter | ForEach-Object { \"$($_.DriveLetter)|$($_.DiskNumber)\" }").splitlines():
            parts = line.split("|")
            if len(parts) == 2:
                s["drive_disk"][parts[0] + ":"] = parts[1]
    else:
        try:
            with open("/proc/cpuinfo") as f:
                s["cpu"] = next((l.split(":", 1)[1].strip() for l in f if l.startswith("model name")), s["cpu"])
        except OSError:
            pass
    _STATIC.update(s)
    return _STATIC


def now() -> dict:
    """The system as it is now."""
    s = _static()
    freq = psutil.cpu_freq()
    cur = 0
    if WIN:
        # Windows' psutil gives the base clock; the present one is the base times "% Processor Performance"
        pct = _ps("(Get-Counter '\\Processor Information(_Total)\\% Processor Performance' -ErrorAction "
                  "SilentlyContinue).CounterSamples.CookedValue")
        try:
            cur = round((freq.max or s["cpu_max"]) * float(pct.replace(",", ".")) / 100)
        except (ValueError, AttributeError):
            cur = round(freq.current) if freq else 0
    elif freq:
        cur = round(freq.current)
    vm = psutil.virtual_memory()
    drives = []
    for p in psutil.disk_partitions(all=False):
        if WIN and "cdrom" in p.opts:
            continue
        try:
            u = psutil.disk_usage(p.mountpoint)
        except (OSError, PermissionError):
            continue
        kind = ""
        disk = s.get("drive_disk", {}).get(p.device.rstrip("\\"))
        if disk is not None and disk in s.get("media", {}):
            media, model = s["media"][disk]
            kind = {"SSD": "SSD", "HDD": "HDD"}.get(media, media if media != "Unspecified" else "")
            kind = f"{kind} · {model}" if kind else model
        drives.append({"name": p.mountpoint, "fs": p.fstype, "total": u.total, "used": u.used, "free": u.free,
                       "kind": kind})
    return {
        "cpu": s["cpu"], "cores": psutil.cpu_count(logical=False), "threads": psutil.cpu_count(),
        "mhz_max": s["cpu_max"] or (round(freq.max) if freq and freq.max else 0), "mhz_now": cur,
        "cpu_pct": psutil.cpu_percent(interval=0.3),
        "ram_total": vm.total, "ram_used": vm.total - vm.available, "ram_pct": vm.percent,
        "gpu": s["gpu"], "drives": drives, "os": s["os"], "machine": platform.node(),
        "uptime": int(time.time() - psutil.boot_time()), "python": platform.python_version(),
    }
