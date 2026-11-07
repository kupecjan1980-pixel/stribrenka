@echo off
rem Stribrenka: double-click to install (silent; everything it needs is fetched in the background).
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "irm https://raw.githubusercontent.com/kupecjan1980-pixel/stribrenka/main/install.ps1 | iex"
