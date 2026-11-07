# Stribrenka: silent installer. Puts in what's missing (Python, WebView2, the Python packages), the newest
# release from GitHub, Start menu and desktop shortcuts, an entry in Settings > Apps, then starts the app.
# No questions, no admin rights needed (everything per user).
#
#   powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kupecjan1980-pixel/stribrenka/main/install.ps1 | iex"

# (Not "Stop": in Windows PowerShell 5.1 any line a program writes to stderr, like pip's warnings, would then end
# the script. Errors that matter are checked and thrown by hand.)
$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$Repo = "kupecjan1980-pixel/stribrenka"
$App = Join-Path $env:LOCALAPPDATA "Stribrenka"
$Log = Join-Path $env:TEMP "stribrenka-install.log"
$Name = "St" + [char]0x0159 + [char]0x00ED + "brenka"   # (Czech letters by code: the file stays plain ASCII)
$Needs = @("pywebview", "psutil", "send2trash")

# Only one installer at a time (a second double-click while the first works quietly in the background: nothing)
$mutex = New-Object Threading.Mutex($false, "Local\StribrenkaInstall")
if (-not $mutex.WaitOne(0)) { exit }

# What it's doing, shown by the clock (the installer has no window of its own)
$tray = New-Object Windows.Forms.NotifyIcon
$tray.Icon = [Drawing.SystemIcons]::Information
$tray.Text = $Name
$tray.Visible = $true
function Say($m, [switch]$Balloon) {
    "$(Get-Date -Format s)  $m" | Out-File -Append -Encoding utf8 $Log
    Write-Host $m
    $tray.Text = ("${Name}: $m").Substring(0, [Math]::Min(63, ("${Name}: $m").Length))
    if ($Balloon) { $tray.ShowBalloonTip(4000, $Name, $m, "Info") }
}
function Fail($m) {
    Say "CHYBA: $m"
    $tray.Visible = $false
    [Windows.Forms.MessageBox]::Show("$m`n`nPodrobnosti: $Log", "$Name - instalace", "OK", "Error") | Out-Null
    exit 1
}

# A program run quietly, its output into the log; its exit code back
function Run($exe, [string[]]$argv) {
    $o = [IO.Path]::GetTempFileName(); $e = [IO.Path]::GetTempFileName()
    $quoted = $argv | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }
    $p = Start-Process -FilePath $exe -ArgumentList $quoted -Wait -PassThru -WindowStyle Hidden `
        -RedirectStandardOutput $o -RedirectStandardError $e
    Get-Content $o, $e -ErrorAction SilentlyContinue | Out-File -Append -Encoding utf8 $Log
    Remove-Item $o, $e -ErrorAction SilentlyContinue
    return $p.ExitCode
}

# --- Python 3 (a real one, not the Microsoft Store stub) ---
function Py-Version($x) {
    $v = (& $x -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null | Select-Object -First 1)
    if ($v -match '^\d+\.\d+$') { return [version]$v } else { return $null }
}
function Find-Pythons {
    $c = @()
    foreach ($root in @("$env:LOCALAPPDATA\Programs\Python", "$env:LOCALAPPDATA\Python", "$env:ProgramFiles\Python*")) {
        $c += Get-ChildItem -Path $root -Filter python.exe -Recurse -Depth 2 -ErrorAction SilentlyContinue | ForEach-Object FullName
    }
    if (Get-Command py -ErrorAction SilentlyContinue) { $c += (& py -3 -c "import sys; print(sys.executable)" 2>$null) }
    $p = Get-Command python -ErrorAction SilentlyContinue
    if ($p -and $p.Source -notlike "*WindowsApps*") { $c += $p.Source }
    # newest first, 3.10 and newer, each once
    $c | Where-Object { $_ -and (Test-Path $_) -and (Test-Path (Join-Path (Split-Path $_) "pythonw.exe")) } |
        Select-Object -Unique | ForEach-Object { [pscustomobject]@{ Path = $_; Ver = (Py-Version $_) } } |
        Where-Object { $_.Ver -and $_.Ver -ge [version]"3.10" } | Sort-Object Ver -Descending | ForEach-Object Path
}
function Install-Python {
    Say "Instaluji Python 3.13..." -Balloon
    $exe = Join-Path $env:TEMP "python-3.13-setup.exe"
    try { Invoke-WebRequest "https://www.python.org/ftp/python/3.13.12/python-3.13.12-amd64.exe" -OutFile $exe -UseBasicParsing -ErrorAction Stop }
    catch { Fail "Python se nepodarilo stahnout: $($_.Exception.Message)" }
    Run $exe @("/quiet", "InstallAllUsers=0", "PrependPath=0", "Include_test=0", "Include_launcher=0", "Shortcuts=0") | Out-Null
    Remove-Item $exe -ErrorAction SilentlyContinue
    $p = Join-Path $env:LOCALAPPDATA "Programs\Python\Python313\python.exe"
    if (Test-Path $p) { return $p }
    Fail "Python se nepodarilo nainstalovat."
}
# The libraries into this Python; true when they import afterwards
function Libs-Into($py) {
    Say "Instaluji knihovny do $py..."
    if ((Run $py @("-m", "pip", "--version")) -ne 0) { Run $py @("-m", "ensurepip", "--user") | Out-Null }
    Run $py (@("-m", "pip", "install", "--quiet", "--disable-pip-version-check", "--upgrade", "--user") + $Needs) | Out-Null
    return (Run $py @("-c", "import webview, psutil, send2trash")) -eq 0
}

Say "Instaluji $Name, chvili to potrva..." -Balloon
$Python = $null
foreach ($py in @(Find-Pythons)) {
    if (Libs-Into $py) { $Python = $py; break }
    Say "Do $py knihovny nejdou, zkousim jiny Python."
}
if (-not $Python) {
    $py = Install-Python
    if (Libs-Into $py) { $Python = $py } else { Fail "Knihovny (pywebview, psutil, send2trash) se nepodarilo nainstalovat." }
}
$Pythonw = Join-Path (Split-Path $Python) "pythonw.exe"
Say "Python: $Python"

# --- WebView2 (the window's engine; Windows 11 has it, older Windows 10 may not) ---
$wv = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
$has = @("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$wv", "HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$wv",
         "HKCU:\Software\Microsoft\EdgeUpdate\Clients\$wv") | Where-Object { Test-Path $_ }
if (-not $has) {
    Say "Instaluji WebView2..."
    $exe = Join-Path $env:TEMP "webview2-setup.exe"
    try { Invoke-WebRequest "https://go.microsoft.com/fwlink/p/?LinkId=2124703" -OutFile $exe -UseBasicParsing -ErrorAction Stop
          Run $exe @("/silent", "/install") | Out-Null }
    catch { Say "WebView2 se nepodarilo stahnout: $($_.Exception.Message)" }
    Remove-Item $exe -ErrorAction SilentlyContinue
}

# --- the app: the newest release (the main branch if there's none yet) ---
Say "Stahuji $Name..."
$zipUrl = $null
try {
    $rel = Invoke-RestMethod "https://api.github.com/repos/$Repo/releases/latest" -Headers @{ "User-Agent" = "Stribrenka" }
    $zipUrl = ($rel.assets | Where-Object { $_.name -like "*.zip" } | Select-Object -First 1).browser_download_url
} catch {}
if (-not $zipUrl) { $zipUrl = "https://github.com/$Repo/archive/refs/heads/main.zip" }
$zip = Join-Path $env:TEMP "stribrenka.zip"
$tmp = Join-Path $env:TEMP "stribrenka-new"
try { Invoke-WebRequest $zipUrl -OutFile $zip -UseBasicParsing -ErrorAction Stop } catch { Fail "Stazeni selhalo: $($_.Exception.Message)" }
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $zip $tmp -Force
$src = Get-ChildItem $tmp -Recurse -Filter stribrenka.py | Select-Object -First 1
if (-not $src) { Fail "V balicku chybi stribrenka.py." }
Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*stribrenka*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force $App | Out-Null
Copy-Item (Join-Path $src.DirectoryName "*") $App -Recurse -Force
Remove-Item $zip, $tmp -Recurse -Force -ErrorAction SilentlyContinue

# --- shortcuts and the entry in Settings > Apps ---
$main = Join-Path $App "stribrenka.py"
$icon = Join-Path $App "stribrenka.ico"
$sh = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath("Programs"), [Environment]::GetFolderPath("Desktop"))) {
    $l = $sh.CreateShortcut((Join-Path $dir "$Name.lnk"))
    $l.TargetPath = $Pythonw
    $l.Arguments = "`"$main`""
    $l.WorkingDirectory = $App
    $l.IconLocation = $icon
    $l.Description = "${Name}: " + [char]0x00FA + "klid Windows"
    $l.Save()
}
$ver = (Select-String -Path $main -Pattern 'APP_VERSION = "(.+)"').Matches[0].Groups[1].Value
$un = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Stribrenka"
New-Item -Force $un | Out-Null
Set-ItemProperty $un DisplayName $Name
Set-ItemProperty $un DisplayVersion $ver
Set-ItemProperty $un Publisher "kupecjan1980-pixel"
Set-ItemProperty $un DisplayIcon $icon
Set-ItemProperty $un InstallLocation $App
Set-ItemProperty $un UninstallString "powershell -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$App\uninstall.ps1`""
Set-ItemProperty $un NoModify 1 -Type DWord
Set-ItemProperty $un NoRepair 1 -Type DWord

Say "Hotovo: $Name $ver je nainstalovana. Spoustim..." -Balloon
Start-Process $Pythonw -ArgumentList "`"$main`"" -WorkingDirectory $App
Start-Sleep 4
$tray.Visible = $false
$tray.Dispose()
