# Stříbrenka: uninstall (Settings > Apps). Removes the app, its shortcuts and its entry; settings and registry
# backups in %APPDATA%\Stribrenka are kept (delete that folder by hand if you want them gone too).
$App = Join-Path $env:LOCALAPPDATA "Stribrenka"
Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*stribrenka*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
foreach ($dir in @([Environment]::GetFolderPath("Programs"), [Environment]::GetFolderPath("Desktop"))) {
    Remove-Item (Join-Path $dir "Stříbrenka.lnk") -ErrorAction SilentlyContinue
}
Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Stribrenka" -Recurse -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500
Remove-Item $App, "$App.old" -Recurse -Force -ErrorAction SilentlyContinue
