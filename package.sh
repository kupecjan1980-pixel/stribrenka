#!/bin/sh
# The release zip (stribrenka/…): what updater.install and install.ps1 unpack.
set -e
cd "$(dirname "$0")"
v=$(sed -n 's/^APP_VERSION = "\(.*\)"/\1/p' stribrenka.py)
rm -rf dist && mkdir -p dist/stribrenka
cp -r stribrenka.py cleaner.py tools.py sysinfo.py updater.py stribrenka.ico uninstall.ps1 CHANGELOG.md README.md ui dist/stribrenka/
(cd dist && zip -qr "stribrenka-$v.zip" stribrenka)
cp install.bat dist/
echo "dist/stribrenka-$v.zip"
