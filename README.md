# Stříbrenka

Úklid Windows ve skle: co umí CCleaner (a Měděnka), jen hezčí a česky, i v nářečích.

![Stříbrenka](docs/prehled.png)

## Instalace

**[Stáhnout instalátor (install.bat)](https://github.com/kupecjan1980-pixel/stribrenka/releases/latest/download/install.bat)**: stáhněte, dvakrát klikněte, hotovo.

Nebo do PowerShellu:

```powershell
powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kupecjan1980-pixel/stribrenka/main/install.ps1 | iex"
```

Instalace je tichá a bez otázek. Co chybí, doinstaluje sama na pozadí: Python, WebView2 a knihovny (pywebview, psutil, send2trash).
Práva správce nepotřebuje. Nainstaluje se do `%LOCALAPPDATA%\Stribrenka` a dá zástupce do nabídky Start a na plochu.
Odinstalujete ji v Nastavení → Aplikace.

## Co umí

- **Čištění**: dočasné soubory Windows i uživatele, náhledy, hlášení chyb, mezipaměť Windows Update a Delivery Optimization, shadery, protokoly, Prefetch, nedávné dokumenty, koš.
  Prohlížeče Chrome, Edge, Brave, Vivaldi, Opera a Firefox (mezipaměť, volitelně cookies a historie). Aplikace Discord, Spotify, Teams, Steam.
  Analýza nejdřív jen spočítá, kolik místa se uvolní. Programy, které právě běží, se přeskočí.
- **Registr**: najde položky vedoucí na programy, které už nejsou. Před opravou se každá uloží do zálohy (.reg).
- **Spouštění**: zapnutí a vypnutí programů, které startují s Windows (stejně jako Správce úloh).
- **Programy**: seznam nainstalovaných programů s hledáním a odinstalací.
- **Velké soubory** a **Duplikáty**: duplikáty se porovnávají podle obsahu. Vybrané soubory jdou do koše, nikdy ne pryč napořád.
- **Systém**: procesor (název, takt teď a nejvyšší, vytížení), paměť, grafika, disky (SSD/HDD, obsazeno a volno) a verze Windows.
- **O aplikaci**: verze, co je nového a tlačítko Aktualizovat. Aplikace sama hlídá nové verze na GitHubu.
- **Vzhled**: motivy z Handheld Control (Stříbrná je výchozí), vlastní obrázek na pozadí a skleněná tlačítka a přepínače.
- **Řeč**: čeština spisovně, ostravsky, brněnsky, hanácky, jihomoravsky a pražsky. Výchozí je Míchat, stejně jako v Rádiu Beat.
