// Stříbrenka's window: the panels, the glass windows (system, about), themes and the background picture.
// Python (stribrenka.py, Api) answers through window.pywebview.api; opened in a plain browser, a demo answers.

// --- themes: Handheld Control's, and Stříbrenka's own silver (the default) ---
const THEMES = {
  silver: { label: "Stříbrná", bg: "linear-gradient(180deg, rgba(200, 210, 222, 0.22) 0%, rgba(60, 70, 85, 0.32) 100%)",
    title: "#eef3f8", label2: "#cfd8e3", text: "#f2f6fa", desc: "#a3b0bd", button: [170, 182, 196] },
  default: { label: "Černá", bg: "linear-gradient(180deg, rgba(20, 20, 22, 0.70) 0%, rgba(5, 5, 8, 0.60) 100%)",
    title: "#ffffff", label2: "#dddddd", text: "#f0f0f0", desc: "#a0a0a0", button: [255, 255, 255] },
  red: { label: "Červená", bg: "linear-gradient(180deg, rgba(170, 25, 35, 0.40) 0%, rgba(70, 10, 15, 0.25) 100%)",
    title: "#ff6b6b", label2: "#ff9e9e", text: "#ffd6d6", desc: "#d49a9a", button: [150, 30, 40] },
  redgold: { label: "Červená + zlatá", bg: "linear-gradient(180deg, rgba(225, 25, 35, 0.55) 0%, rgba(130, 10, 18, 0.38) 100%)",
    title: "#ffc940", label2: "#ffe2a0", text: "#fff0e6", desc: "#f0b0a8", button: [175, 25, 35] },
  redyellow: { label: "Červená + žlutá", bg: "linear-gradient(180deg, rgba(235, 20, 25, 0.60) 0%, rgba(150, 8, 12, 0.42) 100%)",
    title: "#ffe600", label2: "#fff27a", text: "#fff8e0", desc: "#f5b8a8", button: [255, 215, 0], buttonText: "#2a0505" },
  blue: { label: "Modrá", bg: "linear-gradient(180deg, rgba(25, 80, 190, 0.40) 0%, rgba(10, 30, 80, 0.25) 100%)",
    title: "#6aa8ff", label2: "#9cc4ff", text: "#d6e6ff", desc: "#93a9c9", button: [35, 85, 170] },
  green: { label: "Zelená", bg: "linear-gradient(180deg, rgba(25, 140, 60, 0.40) 0%, rgba(10, 60, 25, 0.25) 100%)",
    title: "#5fd877", label2: "#92e6a0", text: "#d4f5da", desc: "#8fb898", button: [30, 120, 55] },
  gold: { label: "Zlatá", bg: "linear-gradient(180deg, rgba(185, 140, 20, 0.40) 0%, rgba(80, 60, 10, 0.25) 100%)",
    title: "#ffc940", label2: "#ffd97a", text: "#fff0cc", desc: "#c9b07a", button: [150, 110, 20] },
  beat: { label: "Beat (černá + červená)", bg: "linear-gradient(180deg, rgba(22, 22, 24, 0.86) 0%, rgba(8, 8, 10, 0.76) 100%)",
    title: "#ff3b3b", label2: "#ffffff", text: "#f2f2f2", desc: "#b4b4b4", button: [227, 5, 26] },
  yellowred: { label: "Žlutá + červená", bg: "linear-gradient(180deg, rgba(255, 215, 0, 0.66) 0%, rgba(215, 160, 0, 0.5) 100%)",
    title: "#c4000e", label2: "#3a0800", text: "#2a0505", desc: "#5e3a0c", button: [227, 5, 26] },
  orange: { label: "Oranžová", bg: "linear-gradient(180deg, rgba(240, 120, 20, 0.45) 0%, rgba(110, 45, 5, 0.3) 100%)",
    title: "#ffae5c", label2: "#ffc894", text: "#fff0e0", desc: "#d9a77a", button: [200, 95, 20] },
  purple: { label: "Fialová", bg: "linear-gradient(180deg, rgba(130, 40, 200, 0.42) 0%, rgba(50, 15, 80, 0.28) 100%)",
    title: "#c58cff", label2: "#d8b4ff", text: "#f0e4ff", desc: "#ab93c9", button: [110, 45, 170] },
};

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const T = (s) => esc(t(s)); // in the dialect, safe in HTML

function human(n) {
  for (const u of ["B", "KB", "MB", "GB", "TB"]) {
    if (Math.abs(n) < 1024 || u === "TB") return u === "B" ? `${Math.round(n)} B` : `${n.toFixed(1).replace(".", ",")} ${u}`;
    n /= 1024;
  }
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const bar = (p) => `<div class="bar"><div style="width:${Math.max(0, Math.min(100, p))}%"></div></div>`;

let S = { version: "", admin: false, settings: {}, windows: true, background: "" };
let api = null;

// --- the toast ---
let toastTimer = 0;
function toast(msg) {
  const el = $("#toast");
  el.textContent = t(msg);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3500);
}

// --- the look ---
function applyTheme() {
  const th = THEMES[S.settings.theme] || THEMES.silver, r = document.documentElement.style;
  r.setProperty("--bg", th.bg);
  r.setProperty("--title", th.title);
  r.setProperty("--label", th.label2);
  r.setProperty("--text", th.text);
  r.setProperty("--desc", th.desc);
  r.setProperty("--btn", th.button.join(", "));
  r.setProperty("--btn-text", th.buttonText || "#ffffff");
  r.setProperty("--accent", th.title);
  const bg = $("#bg");
  bg.style.backgroundImage = S.background ? `url("${S.background}")` : "";
  bg.classList.toggle("picture", !!S.background);
  document.body.classList.toggle("no-glass", S.settings.glass === false);
  glassAll();
}

// Glass buttons and toggles as in HHC: what's behind shows through like through a thick drop of glass (a fish-eye
// lens: the middle magnified, the rim bent the other way). An SVG displacement map per size, as backdrop filter.
const GLASS_MAG = 1.25, GLASS_REACH = 0.45, GLASS_CURVE = 1.7;
const glassIds = new Map();
let glassSvg = null;
function glassMap(w, h, r) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d"), img = ctx.createImageData(w, h);
  const lens = Math.max(2, Math.min(w, h) / 2), most = lens * GLASS_REACH;
  const zx = 1 / (1 + (2 * most) / w), zy = 1 / (1 + (2 * most) / h), R = Math.min(r, w / 2, h / 2);
  const dx = new Float32Array(w * h), dy = new Float32Array(w * h);
  let top = 1;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - R), qy = Math.abs(py) - (h / 2 - R);
      const edge = R - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0));
      const bend = Math.max(0, 1 - edge / lens) ** GLASS_CURVE;
      const sx = GLASS_MAG + (zx - GLASS_MAG) * bend, sy = GLASS_MAG + (zy - GLASS_MAG) * bend, k = j * w + i;
      dx[k] = px * (1 / sx - 1); dy[k] = py * (1 / sy - 1);
      top = Math.max(top, Math.abs(dx[k]), Math.abs(dy[k]));
    }
  for (let k = 0; k < w * h; k++) {
    img.data[k * 4] = 128 + (127 * dx[k]) / top;
    img.data[k * 4 + 1] = 128 + (127 * dy[k]) / top;
    img.data[k * 4 + 2] = 128;
    img.data[k * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { url: c.toDataURL(), scale: 2 * top };
}
function glassFilter(w, h, r) {
  const key = `${w}x${h}r${r}`;
  if (glassIds.has(key)) return glassIds.get(key);
  const NS = "http://www.w3.org/2000/svg";
  if (!glassSvg) {
    glassSvg = document.createElementNS(NS, "svg");
    glassSvg.setAttribute("style", "position:absolute;width:0;height:0;pointer-events:none");
    document.body.appendChild(glassSvg);
  }
  const id = `glass-${glassIds.size}`, { url, scale } = glassMap(w, h, r);
  const f = document.createElementNS(NS, "filter");
  const set = (el, a) => Object.entries(a).forEach(([k, v]) => el.setAttribute(k, String(v)));
  set(f, { id, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse",
    "color-interpolation-filters": "sRGB" });
  const map = document.createElementNS(NS, "feImage");
  set(map, { x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "map", href: url });
  const move = document.createElementNS(NS, "feDisplacementMap");
  set(move, { in: "SourceGraphic", in2: "map", scale, xChannelSelector: "R", yChannelSelector: "G" });
  f.append(map, move);
  glassSvg.appendChild(f);
  glassIds.set(key, id);
  return id;
}
const glassDone = new WeakMap();
function glassAll() {
  const on = S.settings.glass !== false;
  document.querySelectorAll(".btn, .toggle, select, .nav-item.on").forEach((el) => {
    const w = el.offsetWidth, h = el.offsetHeight, was = `${on}${w}x${h}`;
    if (glassDone.get(el) === was || !w || !h || w * h > 160000) return;
    glassDone.set(el, was);
    const r = Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
    el.style.backdropFilter = on ? `url(#${glassFilter(w, h, r)}) saturate(1.25) brightness(1.06)` : "";
  });
}
new MutationObserver(() => requestAnimationFrame(glassAll)).observe(document.body, { childList: true, subtree: true });
window.addEventListener("resize", () => requestAnimationFrame(glassAll));

// --- building blocks ---
function toggle(on, onChange, disabled = false) {
  const el = document.createElement("div");
  el.className = "toggle" + (on ? " on" : "");
  el.setAttribute("role", "switch");
  if (disabled) el.style.opacity = ".45";
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    if (disabled) return;
    el.classList.toggle("on");
    onChange(el.classList.contains("on"));
  });
  return el;
}
async function busy(btn, label, fn) {
  const was = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span> ${T(label)}`;
  try { return await fn(); }
  catch (e) { toast("Něco se nepovedlo: " + (e?.message || e)); }
  finally { btn.disabled = false; btn.innerHTML = was; }
}
const html = (s) => { const d = document.createElement("div"); d.innerHTML = s.trim(); return d.firstElementChild; };

// --- the panels ---
const PANELS = [
  ["Čištění", [["overview", "Přehled"], ["clean", "Čištění"], ["registry", "Registr"]]],
  ["Nástroje", [["startup", "Spouštění"], ["programs", "Programy"], ["big", "Velké soubory"], ["dupes", "Duplikáty"]]],
  ["Aplikace", [["settings", "Nastavení"]]],
];
let current = "overview";

function buildNav() {
  const nav = $("#nav");
  nav.innerHTML = "";
  for (const [group, items] of PANELS) {
    nav.appendChild(html(`<div class="nav-group">${T(group)}</div>`));
    for (const [key, label] of items) {
      const b = html(`<button class="nav-item${key === current ? " on" : ""}">${NAV_ICON[key] || ""}<span>${T(label)}</span></button>`);
      b.onclick = () => show(key);
      nav.appendChild(b);
    }
  }
  $("#btn-sys").textContent = t("Systém");
  $("#btn-about").textContent = t("O aplikaci");
  $("#brand-ver").textContent = t("verze") + " " + S.version;
}

// The panels' marks: drawn here, simple line pictures in the text's colour (no emoji)
const ico = (d) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const NAV_ICON = {
  overview: ico('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  clean: ico('<path d="M14 3l-4 9"/><path d="M6 12h10l2 9H4z"/><path d="M8 16v5M12 16v5M16 16v5"/>'),
  registry: ico('<path d="M4 5c0-1 3.6-2 8-2s8 1 8 2-3.6 2-8 2-8-1-8-2z"/><path d="M4 5v14c0 1 3.6 2 8 2s8-1 8-2V5"/><path d="M4 12c0 1 3.6 2 8 2s8-1 8-2"/>'),
  startup: ico('<path d="M12 3v9"/><path d="M6.3 7.5a8 8 0 1 0 11.4 0"/>'),
  programs: ico('<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><path d="M17 13v8M13 17h8"/>'),
  big: ico('<path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5"/><path d="M10 13h6M10 17h6"/>'),
  dupes: ico('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a2 2 0 0 1 2-2h11"/>'),
  settings: ico('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
};

function show(key) {
  current = key;
  buildNav();
  const v = $("#view");
  v.innerHTML = "";
  v.scrollTop = 0;
  VIEWS[key](v);
}

const VIEWS = {
  async overview(v) {
    v.innerHTML = `<h1>${T("Přehled")}</h1><p class="sub">${T("Jak je na tom počítač a co se dá uklidit jedním tlačítkem.")}</p>
      <div class="cards" id="ov-cards"><div class="card"><span class="spin"></span></div></div>
      <h2>${T("Rychlé čištění")}</h2>
      <p class="desc">${T("Dočasné soubory, mezipaměti prohlížečů a aplikací, koš: co je vybráno v Čištění. Hesla ani přihlášení na webech nemaže, pokud to sami nezapnete.")}</p>
      <div class="row" style="margin-top:12px"><button class="btn big" id="ov-go">${T("Analyzovat a vyčistit")}</button>
      <button class="btn" id="ov-sys">${T("Podrobnosti o systému")}</button></div><div id="ov-res"></div>`;
    $("#ov-sys").onclick = openSystem;
    $("#ov-go").onclick = (e) => busy(e.currentTarget, "Čistím…", async () => {
      const keys = (await api.targets()).filter((x) => x.on).map((x) => x.key);
      const r = await api.clean(keys);
      $("#ov-res").innerHTML = `<div class="result">${T("Uvolněno")} ${human(r.total)}</div>` + resultRows(r.rows);
    });
    const s = await api.sysinfo();
    const sys = s.drives.find((d) => /^c/i.test(d.name)) || s.drives[0] || { used: 0, total: 0, name: "" };
    $("#ov-cards").innerHTML = `
      <div class="card"><div class="lab">${T("Procesor")}</div><div class="big">${s.cpu_pct.toFixed(0)} %</div><div class="desc ellipsis">${esc(s.cpu)}</div>${bar(s.cpu_pct)}</div>
      <div class="card"><div class="lab">${T("Paměť")}</div><div class="big">${human(s.ram_used)}</div><div class="desc">${T("z")} ${human(s.ram_total)}</div>${bar(s.ram_pct)}</div>
      <div class="card"><div class="lab">${T("Disk")} ${esc(sys.name)}</div><div class="big">${human(sys.total - sys.used)}</div><div class="desc">${T("volno z")} ${human(sys.total)}</div>${bar(pct(sys.used, sys.total))}</div>
      <div class="card"><div class="lab">${T("Systém")}</div><div class="big" style="font-size:16px">${esc(s.os)}</div><div class="desc">${T("zapnuto")} ${uptime(s.uptime)}</div></div>`;
  },

  async clean(v) {
    v.innerHTML = `<h1>${T("Čištění")}</h1><p class="sub">${T("Vyberte, co uklidit. Analýza nic nemaže, jen spočítá, kolik místa se uvolní.")}</p>
      <div class="row"><button class="btn" id="cl-an">${T("Analyzovat")}</button><button class="btn red" id="cl-go">${T("Vyčistit")}</button>
      <button class="btn small" id="cl-dns">${T("Vyprázdnit mezipaměť DNS")}</button></div>
      <div id="cl-res"></div><div id="cl-list"></div>`;
    const tg = await api.targets();
    const box = $("#cl-list");
    let group = "";
    for (const x of tg) {
      if (x.group !== group) { group = x.group; box.appendChild(html(`<h2>${T(group)}</h2>`)); }
      const row = html(`<div class="item"><div class="grow"><div class="name">${T(x.name)} ${x.admin && !S.admin ? `<span class="tag warn">${T("správce")}</span>` : ""}</div><div class="note">${T(x.note || "")}</div></div></div>`);
      row.appendChild(toggle(x.on, (on) => (x.on = on)));
      box.appendChild(row);
    }
    const keys = () => tg.filter((x) => x.on).map((x) => x.key);
    $("#cl-an").onclick = (e) => busy(e.currentTarget, "Počítám…", async () => {
      const r = await api.analyze(keys());
      $("#cl-res").innerHTML = `<div class="result">${T("Lze uvolnit")} ${human(r.total)}</div>` + resultRows(r.rows);
    });
    $("#cl-go").onclick = (e) => busy(e.currentTarget, "Čistím…", async () => {
      const r = await api.clean(keys());
      $("#cl-res").innerHTML = `<div class="result">${T("Uvolněno")} ${human(r.total)}</div>` + resultRows(r.rows);
    });
    $("#cl-dns").onclick = async () => toast((await api.flush_dns()) ? "Mezipaměť DNS vyprázdněna." : "Nepovedlo se.");
  },

  async registry(v) {
    v.innerHTML = `<h1>${T("Registr")}</h1><p class="sub">${T("Najde položky, které vedou na programy, co už v počítači nejsou. Před opravou se každá uloží do zálohy (.reg), dvojklikem ji vrátíte.")}</p>
      <div class="row"><button class="btn" id="rg-scan">${T("Hledat problémy")}</button><button class="btn red" id="rg-fix" disabled>${T("Opravit vybrané")}</button>
      <button class="btn small" id="rg-bk">${T("Otevřít zálohy")}</button></div><div id="rg-list" class="list" style="margin-top:16px"></div>`;
    let rows = [];
    const chosen = new Set();
    $("#rg-bk").onclick = () => api.open_backups();
    $("#rg-scan").onclick = (e) => busy(e.currentTarget, "Hledám…", async () => {
      rows = await api.registry_scan();
      chosen.clear();
      rows.forEach((r) => chosen.add(r.id));
      const box = $("#rg-list");
      box.innerHTML = rows.length ? "" : `<div class="result">${T("Žádné problémy, registr je v pořádku.")}</div>`;
      for (const r of rows) {
        const row = html(`<div class="item"><div class="grow"><div class="name">${T(r.why)}</div><div class="note ellipsis">${esc(r.hive)}\\${esc(r.key)}${r.name ? " · " + esc(r.name) : ""}</div><div class="note ellipsis">${esc(r.value)}</div></div></div>`);
        row.appendChild(toggle(true, (on) => (on ? chosen.add(r.id) : chosen.delete(r.id))));
        box.appendChild(row);
      }
      $("#rg-fix").disabled = !rows.length;
    });
    $("#rg-fix").onclick = (e) => busy(e.currentTarget, "Opravuji…", async () => {
      const r = await api.registry_fix([...chosen]);
      toast(`Opraveno ${r.fixed}, záloha uložena.`);
      $("#rg-scan").click();
    });
  },

  async startup(v) {
    v.innerHTML = `<h1>${T("Spouštění")}</h1><p class="sub">${T("Programy, které se spouští se systémem. Vypnutím se nic nesmaže, jen se přestanou spouštět (stejně jako ve Správci úloh).")}</p><div id="st-list" class="list"><span class="spin"></span></div>`;
    const rows = await api.startup_list(), box = $("#st-list");
    box.innerHTML = rows.length ? "" : `<p class="desc">${T("Nic se nespouští.")}</p>`;
    for (const r of rows) {
      const row = html(`<div class="item"><div class="grow"><div class="name">${esc(r.name)} ${r.ok ? "" : `<span class="tag bad">${T("program chybí")}</span>`}</div><div class="note ellipsis">${esc(r.command)}</div></div><span class="tag">${r.hive === "HKLM" ? T("všichni") : T("vy")}</span></div>`);
      row.appendChild(toggle(r.on, async (on) => { if (!(await api.startup_set(r.hive, r.name, on))) toast("Nepovedlo se (zkuste jako správce)."); },
        r.hive === "HKLM" && !S.admin));
      box.appendChild(row);
    }
  },

  async programs(v) {
    v.innerHTML = `<h1>${T("Programy")}</h1><p class="sub">${T("Nainstalované programy. Odinstalace spustí jejich vlastního průvodce.")}</p>
      <input type="text" id="pg-q" placeholder="${T("Hledat…")}" style="width:100%;margin-bottom:12px"><div id="pg-list" class="list"><span class="spin"></span></div>`;
    const all = await api.programs();
    const draw = () => {
      const q = $("#pg-q").value.toLowerCase(), box = $("#pg-list");
      box.innerHTML = "";
      for (const p of all.filter((p) => !q || (p.name + p.publisher).toLowerCase().includes(q)).slice(0, 400)) {
        const row = html(`<div class="item"><div class="grow"><div class="name ellipsis">${esc(p.name)}</div><div class="note">${esc(p.publisher)} ${p.version ? "· " + esc(p.version) : ""}</div></div><div class="size">${p.kb ? human(p.kb * 1024) : ""}</div></div>`);
        const b = html(`<button class="btn small">${T("Odinstalovat")}</button>`);
        b.disabled = !p.uninstall;
        b.onclick = async () => toast((await api.uninstall(p.uninstall)) ? "Spuštěn průvodce odinstalací." : "Nepovedlo se.");
        row.appendChild(b);
        box.appendChild(row);
      }
    };
    $("#pg-q").oninput = draw;
    draw();
  },

  async big(v) { fileFinder(v, "big"); },
  async dupes(v) { fileFinder(v, "dupes"); },

  async settings(v) {
    const st = S.settings;
    v.innerHTML = `<h1>${T("Nastavení")}</h1><p class="sub">${T("Vzhled a řeč aplikace.")}</p><div class="list" id="se"></div>`;
    const box = $("#se");
    const row = (name, note, ctl) => { const r = html(`<div class="item"><div class="grow"><div class="name">${T(name)}</div><div class="note">${T(note)}</div></div></div>`); r.appendChild(ctl); box.appendChild(r); };
    const sel = (opts, val, on) => { const s = document.createElement("select"); for (const [k, l] of opts) s.add(new Option(l, k, false, k === val)); s.onchange = () => on(s.value); return s; };
    row("Motiv", "Barvy jako v Handheld Control; Stříbrná je výchozí.", sel(Object.entries(THEMES).map(([k, x]) => [k, x.label]), st.theme, async (k) => { await set("theme", k); applyTheme(); }));
    row("Nářečí", "Míchat: každý text má na den svoje: půlka spisovně, zbytek po 10 % ostravsky, brněnsky, hanácky, jihomoravsky a pražsky.",
      sel(Object.entries(DIALECT_NAMES), st.dialect, async (k) => { await set("dialect", k); DIALECT = k; show("settings"); }));
    const pic = html(`<div class="row"></div>`);
    const pick = html(`<button class="btn small">${T("Vybrat obrázek")}</button>`), clear = html(`<button class="btn small">${T("Bez obrázku")}</button>`);
    pick.onclick = async () => { const u = await api.pick_background(); if (u) { S.background = u; applyTheme(); } };
    clear.onclick = async () => { await api.clear_background(); S.background = ""; applyTheme(); };
    pic.append(pick, clear);
    row("Obrázek na pozadí", "Vlastní obrázek za průhlednými panely, jako v HHC.", pic);
    row("Skleněná tlačítka", "Co je za tlačítkem, je vidět jako přes kapku skla. Vypnutím ploché a méně náročné.",
      toggle(st.glass !== false, async (on) => { await set("glass", on); applyTheme(); }));
    row("Hledat aktualizace", "Po spuštění se podívá na GitHub, jestli není novější verze, a nabídne ji.",
      toggle(st.auto_update !== false, (on) => set("auto_update", on)));
  },
};

async function set(key, value) { S.settings = await api.set_setting(key, value); }

function resultRows(rows) {
  return `<div class="list">` + rows.filter((r) => r.bytes || r.skip).map((r) => `<div class="item"><div class="grow"><div class="name">${T(r.name)}</div>
    <div class="note">${r.skip ? T(r.skip) : `${r.files} ${T("souborů")}${r.locked ? ` · ${r.locked} ${T("používaných vynecháno")}` : ""}`}</div></div><div class="size">${human(r.bytes)}</div></div>`).join("") + `</div>`;
}

function uptime(s) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return (d ? `${d} d ` : "") + `${h} h ${m} min`;
}

// Big files and duplicates: a folder, a scan, things to throw in the Recycle Bin (never deleted outright)
function fileFinder(v, kind) {
  const big = kind === "big";
  v.innerHTML = `<h1>${T(big ? "Velké soubory" : "Duplikáty")}</h1>
    <p class="sub">${T(big ? "Největší soubory ve složce. Co vyberete, jde do koše, ne pryč napořád." : "Stejné soubory na více místech (porovnává se obsah, ne jméno). U každé skupiny se první kopie nechá.")}</p>
    <div class="row"><button class="btn small" id="ff-pick">${T("Složka")}…</button><span class="desc" id="ff-root">${T("Domovská složka")}</span></div>
    <div class="row" style="margin-top:12px"><button class="btn" id="ff-go">${T("Hledat")}</button><button class="btn red" id="ff-del" disabled>${T("Do koše")}</button><span class="desc" id="ff-sum"></span></div>
    <div id="ff-list" class="list" style="margin-top:16px"></div>`;
  let root = "";
  const chosen = new Map();
  const sum = () => {
    let n = 0; chosen.forEach((b) => (n += b));
    $("#ff-sum").textContent = chosen.size ? `${chosen.size} · ${human(n)}` : "";
    $("#ff-del").disabled = !chosen.size;
  };
  const fileRow = (f, on) => {
    const row = html(`<div class="item"><div class="grow"><div class="name ellipsis">${esc(f.path.split(/[\\/]/).pop())}</div><div class="note ellipsis">${esc(f.path)}</div></div><div class="size">${human(f.bytes)}</div></div>`);
    const look = html(`<button class="btn small">${T("Ukázat")}</button>`);
    look.onclick = () => api.show_file(f.path);
    row.append(look, toggle(on, (o) => { o ? chosen.set(f.path, f.bytes) : chosen.delete(f.path); sum(); }));
    if (on) chosen.set(f.path, f.bytes);
    return row;
  };
  $("#ff-pick").onclick = async () => { const r = await api.pick_folder(); if (r) { root = r; $("#ff-root").textContent = r; } };
  $("#ff-go").onclick = (e) => busy(e.currentTarget, "Hledám…", async () => {
    chosen.clear();
    const box = $("#ff-list");
    box.innerHTML = "";
    if (big) {
      const files = await api.big_files(root);
      files.forEach((f) => box.appendChild(fileRow(f, false)));
      if (!files.length) box.innerHTML = `<p class="desc">${T("Nic velkého nenalezeno.")}</p>`;
    } else {
      const groups = await api.duplicates(root);
      for (const g of groups) {
        box.appendChild(html(`<h2 style="font-size:14px">${g.length} × ${human(g[0].bytes)}</h2>`));
        g.forEach((f, i) => box.appendChild(fileRow(f, i > 0)));
      }
      if (!groups.length) box.innerHTML = `<p class="desc">${T("Žádné duplikáty.")}</p>`;
    }
    sum();
  });
  $("#ff-del").onclick = (e) => busy(e.currentTarget, "Přesouvám…", async () => {
    const n = await api.to_trash([...chosen.keys()]);
    toast(`Přesunuto do koše: ${n}.`);
    $("#ff-go").click();
  });
}

// --- the glass windows ---
function modal(inner) {
  $("#modal-body").innerHTML = inner;
  $("#modal").hidden = false;
}
$("#modal-close").onclick = () => ($("#modal").hidden = true);
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") $("#modal").hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("#modal").hidden = true; });

let sysTimer = 0;
async function openSystem() {
  modal(`<h1>${T("Systém")}</h1><p class="sub">${T("Co je to za počítač a jak je vytížený (obnovuje se každé 2 sekundy).")}</p><div id="sys-body"><span class="spin"></span></div>`);
  const draw = async () => {
    if ($("#modal").hidden || !$("#sys-body")) { clearInterval(sysTimer); return; }
    const s = await api.sysinfo();
    const ghz = (m) => (m / 1000).toFixed(2).replace(".", ",") + " GHz";
    $("#sys-body").innerHTML = `
      <div class="kv">
        <div class="k">${T("Systém")}</div><div class="v">${esc(s.os)}</div>
        <div class="k">${T("Počítač")}</div><div class="v">${esc(s.machine)} · ${T("zapnuto")} ${uptime(s.uptime)}</div>
        <div class="k">${T("Procesor")}</div><div class="v">${esc(s.cpu)}</div>
        <div class="k">${T("Jádra")}</div><div class="v">${s.cores} ${T("jader")}, ${s.threads} ${T("vláken")}</div>
        <div class="k">${T("Takt teď / nejvyšší")}</div><div class="v">${s.mhz_now ? ghz(s.mhz_now) : "–"} / ${s.mhz_max ? ghz(s.mhz_max) : "–"}</div>
        <div class="k"></div><div>${bar(s.mhz_max ? pct(s.mhz_now, s.mhz_max) : 0)}</div>
        <div class="k">${T("Vytížení")}</div><div class="v">${s.cpu_pct.toFixed(0)} %</div>
        <div class="k"></div><div>${bar(s.cpu_pct)}</div>
        <div class="k">${T("Paměť")}</div><div class="v">${human(s.ram_used)} ${T("z")} ${human(s.ram_total)} (${s.ram_pct.toFixed(0)} %)</div>
        <div class="k"></div><div>${bar(s.ram_pct)}</div>
        ${(s.gpu || []).map((g) => `<div class="k">${T("Grafika")}</div><div class="v">${esc(g)}</div>`).join("")}
      </div>
      <h2>${T("Disky")}</h2>
      <div class="list">${s.drives.map((d) => `<div class="item" style="display:block"><div class="row" style="justify-content:space-between">
        <div><span class="name">${esc(d.name)}</span> <span class="note">${esc(d.kind || d.fs)}</span></div>
        <div class="size">${human(d.used)} / ${human(d.total)}</div></div>
        <div style="margin-top:8px">${bar(pct(d.used, d.total))}</div><div class="note" style="margin-top:4px">${T("volno")} ${human(d.free)}</div></div>`).join("")}</div>`;
  };
  await draw();
  clearInterval(sysTimer);
  sysTimer = setInterval(draw, 2000);
}

async function openAbout() {
  modal(`<div class="row"><img src="stribrenka.svg" width="64" height="64"><div><h1>Stříbrenka</h1>
    <div class="desc">${T("verze")} ${esc(S.version)}</div></div></div><div id="ab-body" style="margin-top:16px"><span class="spin"></span></div>`);
  const a = await api.about();
  const notes = a.releases.map((r) => `<h2>${esc(r.version)} <span class="desc">${esc(r.date)}</span></h2><div class="notes">${esc(r.notes || t("Bez poznámek."))}</div>`).join("");
  $("#ab-body").innerHTML = `
    <p>${T("Uklízí Windows jako CCleaner: dočasné soubory, mezipaměti, koš, registr, spouštění, programy, velké soubory a duplikáty. Ve skle, česky a v nářečích.")}</p>
    <div class="row" style="margin:14px 0">
      <button class="btn${a.update ? " red" : ""}" id="ab-up" ${a.update ? "" : "disabled"}>${a.update ? T("Aktualizovat na") + " " + esc(a.newest) : a.online ? T("Máte nejnovější verzi") : T("Bez připojení")}</button>
      <span class="desc">github.com/kupecjan1980-pixel/stribrenka</span></div>
    <h2>${T("Co je nového")}</h2>${notes}`;
  $("#ab-up").onclick = (e) => busy(e.currentTarget, "Aktualizuji…", async () => {
    const r = await api.update();
    toast(r.ok ? `Nainstalována verze ${r.version}, spouštím znovu…` : r.why);
  });
}

$("#btn-sys").onclick = openSystem;
$("#btn-about").onclick = openAbout;

// --- start ---
async function start() {
  S = await api.state();
  DIALECT = S.settings.dialect || "auto";
  applyTheme();
  const bar = $("#admin-bar");
  if (S.windows && !S.admin) {
    bar.hidden = false;
    bar.innerHTML = `<div class="grow" style="flex:1">${T("Bez práv správce se některé věci (mezipaměť Windows Update, Prefetch, protokoly) vynechají.")}</div>`;
    const b = html(`<button class="btn small">${T("Spustit jako správce")}</button>`);
    b.onclick = () => api.relaunch_admin();
    bar.appendChild(b);
  }
  // (#system, #about, #<panel>, #theme=<name>, #bg=<url>: opened that way, for checking the look)
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.has("theme")) { S.settings.theme = h.get("theme"); }
  if (h.has("bg")) { S.background = h.get("bg"); }
  applyTheme();
  show(VIEWS[[...h.keys()][0]] ? [...h.keys()][0] : "overview");
  if (h.has("system")) openSystem();
  if (h.has("about")) openAbout();
  if (S.settings.auto_update !== false) {
    setTimeout(async () => {
      try { const a = await api.about(); if (a.update) toast(`Je tu nová verze ${a.newest}: O aplikaci → Aktualizovat.`); } catch (e) { /* offline */ }
    }, 4000);
  }
}

function demoApi() {
  // Opened in a browser (no Python): believable answers, so the look can be checked anywhere.
  const settings = { theme: "silver", dialect: "auto", glass: true, auto_update: true };
  const wait = (v, ms = 300) => new Promise((r) => setTimeout(() => r(v), ms));
  const tg = [["Windows", "temp", "Dočasné soubory", "Složka Temp uživatele i systému"], ["Windows", "thumbs", "Mezipaměť náhledů", ""],
    ["Windows", "recycle", "Koš", ""], ["Prohlížeče", "chrome_cache", "Chrome: mezipaměť", ""], ["Prohlížeče", "edge_cache", "Edge: mezipaměť", ""],
    ["Aplikace", "discord", "Discord: mezipaměť", "Jen když Discord neběží"]];
  return {
    state: () => wait({ version: "0.1.0", admin: false, settings, windows: true, background: "" }, 10),
    set_setting: (k, v) => wait(Object.assign(settings, { [k]: v }), 10),
    targets: () => wait(tg.map(([group, key, name, note]) => ({ group, key, name, note, admin: false, on: true }))),
    analyze: () => wait({ total: 2.4e9, rows: [{ name: "Dočasné soubory", bytes: 1.6e9, files: 3120, skip: "" }, { name: "Chrome: mezipaměť", bytes: 0.8e9, files: 840, skip: "" }] }),
    clean: () => wait({ total: 2.3e9, rows: [{ name: "Dočasné soubory", bytes: 1.5e9, files: 3020, locked: 100, skip: "" }] }, 900),
    flush_dns: () => wait(true),
    sysinfo: () => wait({ cpu: "AMD Ryzen 7 8700G w/ Radeon 780M Graphics", cores: 8, threads: 16, mhz_max: 5100, mhz_now: 4380 + Math.random() * 300,
      cpu_pct: 12 + Math.random() * 10, ram_total: 32e9, ram_used: 11.2e9, ram_pct: 35, gpu: ["AMD Radeon 780M Graphics"], os: "Windows 11 Pro 24H2 (26100)",
      machine: "DESKMINI", uptime: 93000, drives: [{ name: "C:\\", fs: "NTFS", total: 1e12, used: 4.1e11, free: 5.9e11, kind: "SSD · Samsung 990 PRO" },
        { name: "D:\\", fs: "NTFS", total: 4e12, used: 2.9e12, free: 1.1e12, kind: "HDD · WDC WD40EFRX" }] }),
    registry_scan: () => wait([{ id: 0, why: "spouštění: program už neexistuje", hive: "HKCU", key: "Software\\Microsoft\\Windows\\CurrentVersion\\Run", name: "OldUpdater", value: "C:\\Program Files\\Old\\upd.exe" }]),
    registry_fix: () => wait({ fixed: 1, backup: "" }),
    open_backups: () => wait(null),
    startup_list: () => wait([{ hive: "HKCU", name: "Discord", command: "C:\\Users\\Jan\\AppData\\Local\\Discord\\Update.exe --processStart Discord.exe", on: true, ok: true },
      { hive: "HKLM", name: "SecurityHealth", command: "C:\\Windows\\system32\\SecurityHealthSystray.exe", on: true, ok: true }]),
    startup_set: () => wait(true),
    programs: () => wait([{ name: "Steam", publisher: "Valve Corporation", version: "2.10", kb: 900000, uninstall: "x" }, { name: "VLC media player", publisher: "VideoLAN", version: "3.0.21", kb: 160000, uninstall: "x" }]),
    uninstall: () => wait(true), pick_folder: () => wait(""), pick_background: () => wait(""), clear_background: () => wait(null),
    big_files: () => wait([{ path: "C:\\Users\\Jan\\Downloads\\Win11_24H2.iso", bytes: 5.8e9 }]),
    duplicates: () => wait([[{ path: "C:\\Users\\Jan\\Pictures\\a.jpg", bytes: 4.2e6 }, { path: "C:\\Users\\Jan\\Downloads\\a.jpg", bytes: 4.2e6 }]]),
    to_trash: (p) => wait(p.length), show_file: () => wait(null), relaunch_admin: () => wait(false),
    about: () => wait({ version: "0.1.0", newest: "0.1.0", online: true, update: false, releases: [{ version: "0.1.0", date: "2026-11-07", notes: "První verze." }] }),
    update: () => wait({ ok: false, why: "Už máte nejnovější verzi." }),
  };
}

let started = false;
function go(a) { if (started) return; started = true; api = a; start(); }
window.addEventListener("pywebviewready", () => go(window.pywebview.api));
setTimeout(() => {
  if (!window.pywebview) go(demoApi());
  else if (window.pywebview.api?.state) go(window.pywebview.api);
}, 1200);
