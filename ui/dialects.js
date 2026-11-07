// Czech as shown, in the dialects Rádio Beat speaks: 50 % standard and 10 % each of ostravština, brněnština,
// hanáčtina, south Moravian and pražština ("auto": by the text and the day, the same all day), or one of them.
// The dialects change only ordinary lowercase words, never a name.
const DIALECT_WORDS = {
  ostrava: { velmi: "fest", hodně: "fest", moc: "fest", dobrý: "fajny", dobrá: "fajna", dobré: "fajne", dobře: "fajně",
    pěkný: "fajny", teď: "ted", kamarád: "kamoš", taky: "tež", také: "tež", potom: "potym" },
  brno: { práce: "hokna", velmi: "hustě", hodně: "hustě", moc: "hustě", teď: "teďka", peníze: "love", město: "štatl",
    zábava: "čurina", jít: "valit", chce: "baží", kamarád: "kámoš" },
  hana: { teď: "teďka", velmi: "moc", hodně: "moc", jenom: "enem", jen: "enem" },
  morava: { teď: "teďka", vždyť: "šak", velmi: "velice", hodně: "moc", jenom: "enom", jen: "enom" },
  praha: { velmi: "hrozně", hodně: "hrozně", kamarád: "kámoš", jsem: "sem", jsi: "seš", jsme: "sme", jste: "ste" },
};
const DIALECT_SOUND = {
  ostrava: null, // (whole text: the long vowels short)
  brno: null,
  hana: (w) => w.replace(/ou/g, "ó").replace(/ý/g, "é").replace(/ej/g, "é"),
  morava: (w) => w.replace(/ou/g, "ú"),
  praha: (w) => {
    w = w.replace(/ý/g, "ej");
    if (w.endsWith("é") && w.length > 2) w = w.slice(0, -1) + "ý";
    if (w.startsWith("o") && w.length > 1) w = "v" + w;
    return w;
  },
};
const DIALECTS = [["std", 50], ["ostrava", 10], ["brno", 10], ["hana", 10], ["morava", 10], ["praha", 10]];
const DIALECT_NAMES = { auto: "Míchat (50 % spisovně, po 10 % ostatní)", std: "Spisovně", ostrava: "Ostravsky",
  brno: "Brněnsky", hana: "Hanácky", morava: "Jihomoravsky", praha: "Pražsky" };
const SHORT = { á: "a", é: "e", í: "i", ý: "y", ú: "u", ů: "u", Á: "A", É: "E", Í: "I", Ý: "Y", Ú: "U", Ů: "U" };

function crc(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

function dialectOf(text) {
  const day = new Date().toISOString().slice(0, 10);
  let n = crc(day + "|" + text) % 100;
  for (const [k, share] of DIALECTS) { if (n < share) return k; n -= share; }
  return "std";
}

function inDialect(text, key) {
  if (!text || key === "std") return text;
  const words = DIALECT_WORDS[key] || {}, sound = DIALECT_SOUND[key];
  let out = text.replace(/[\p{L}]+/gu, (w) => {
    if (w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase()) { // a name or a sentence's first word
      const o = words[w.toLowerCase()];
      return o ? o[0].toUpperCase() + o.slice(1) : w;
    }
    if (words[w] !== undefined) return words[w];
    return sound ? sound(w) : w;
  });
  if (key === "ostrava") out = out.replace(/[áéíýúůÁÉÍÝÚŮ]/g, (c) => SHORT[c]);
  return out;
}

// The text in the chosen dialect ("auto": its own for the day)
let DIALECT = "auto";
function t(text) {
  const key = DIALECT === "auto" ? dialectOf(text) : DIALECT;
  return inDialect(text, key);
}
