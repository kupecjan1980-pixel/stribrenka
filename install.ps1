# Stribrenka: silent installer. Puts in what's missing (Python, WebView2, the Python packages), the newest
# release from GitHub, Start menu and desktop shortcuts, an entry in Settings > Apps, then starts the app.
# No questions, no admin rights needed (everything per user).
#
#   powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kupecjan1980-pixel/stribrenka/main/install.ps1 | iex"

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Repo = "kupecjan1980-pixel/stribrenka"
$App = Join-Path $env:LOCALAPPDATA "Stribrenka"
$Log = Join-Path $env:TEMP "stribrenka-install.log"
$Name = "St" + [char]0x0159 + [char]0x00ED + "brenka"   # (Czech letters by code: the file stays plain ASCII)
function Say($m) { "$(Get-Date -Format s)  $m" | Out-File -Append -Encoding utf8 $Log; Write-Host $m }

# --- Python 3 (a real one, not the Microsoft Store stub) ---
function Find-Python {
    $c = @()
    foreach ($root in @("$env:LOCALAPPDATA\Programs\Python", "$env:ProgramFiles\Python*", "${env:ProgramFiles(x86)}\Python*")) {
        $c += Get-ChildItem -Path $root -Filter python.exe -Recurse -Depth 2 -ErrorAction SilentlyContinue | ForEach-Object FullName
    }
    $py = Get-Command py -ErrorAction SilentlyContinue
    if ($py) { try { $c += (& py -3 -c "import sys; print(sys.executable)" 2>$null) } catch {} }
    $p = Get-Command python -ErrorAction SilentlyContinue
    if ($p -and $p.Source -notlike "*WindowsApps*") { $c += $p.Source }
    foreach ($x in $c | Where-Object { $_ } | Select-Object -Unique) {
        try {
            $v = & $x -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null
            if ($v -and [version]$v -ge [version]"3.9") { return $x }
        } catch {}
    }
    return $null
}

$Python = Find-Python
if (-not $Python) {
    Say "Instaluji Python..."
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if ($winget) {
        & winget install -e --id Python.Python.3.13 --scope user --silent --disable-interactivity `
            --accept-package-agreements --accept-source-agreements *>> $Log
        $Python = Find-Python
    }
    if (-not $Python) {
        $exe = Join-Path $env:TEMP "python-setup.exe"
        Invoke-WebRequest "https://www.python.org/ftp/python/3.12.10/python-3.12.10-amd64.exe" -OutFile $exe -UseBasicParsing
        Start-Process $exe -Wait -ArgumentList "/quiet", "InstallAllUsers=0", "PrependPath=1", "Include_test=0", "Include_launcher=0"
        Remove-Item $exe -ErrorAction SilentlyContinue
        $Python = Find-Python
    }
    if (-not $Python) { throw "Python se nepodarilo nainstalovat (podrobnosti v $Log)." }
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
    Invoke-WebRequest "https://go.microsoft.com/fwlink/p/?LinkId=2124703" -OutFile $exe -UseBasicParsing
    Start-Process $exe -Wait -ArgumentList "/silent", "/install"
    Remove-Item $exe -ErrorAction SilentlyContinue
}

# --- the Python packages ---
Say "Instaluji knihovny..."
& $Python -m pip install --quiet --disable-pip-version-check --upgrade --user pywebview psutil send2trash *>> $Log
if ($LASTEXITCODE -ne 0) {
    & $Python -m ensurepip --user *>> $Log
    & $Python -m pip install --quiet --disable-pip-version-check --upgrade --user pywebview psutil send2trash *>> $Log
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
Invoke-WebRequest $zipUrl -OutFile $zip -UseBasicParsing
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $zip $tmp -Force
$src = Get-ChildItem $tmp -Recurse -Filter stribrenka.py | Select-Object -First 1
if (-not $src) { throw "V balicku chybi stribrenka.py." }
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

Say "Hotovo: $Name $ver je nainstalovana. Spoustim..."
Start-Process $Pythonw -ArgumentList "`"$main`"" -WorkingDirectory $App
