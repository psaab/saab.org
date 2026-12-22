// Numbers written out in words (Place Value asks for "one hundred forty two thousand three
// hundred nine"): read from English and written in the page's language, 0 to 999,999. A phrase
// book cannot list them all.
import type { Lang } from "./i18n";

const EN_ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** "one hundred forty two thousand three hundred nine" -> 142309; null when it is not a number in words. */
export function parseEnglishNumber(text: string): number | null {
  const words = text.toLowerCase().replace(/[,.]/g, " ").replace(/-/g, " ").trim().split(/\s+/).filter((w) => w !== "and");
  if (!words.length || words[0] === "") return null;
  let total = 0, cur = 0, any = false;
  for (const w of words) {
    const o = EN_ONES.indexOf(w), t = EN_TENS.indexOf(w);
    if (o >= 0) cur += o;
    else if (t >= 2) cur += t * 10;
    else if (w === "hundred") cur = (cur || 1) * 100;
    else if (w === "thousand") { total += (cur || 1) * 1000; cur = 0; }
    else return null;
    any = true;
  }
  return any ? total + cur : null;
}

const FR_ONES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const FR_TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
function fr99(n: number): string {
  if (n < 20) return FR_ONES[n];
  if (n < 70) { const t = Math.floor(n / 10), o = n % 10; return o === 0 ? FR_TENS[t] : o === 1 ? `${FR_TENS[t]} et un` : `${FR_TENS[t]}-${FR_ONES[o]}`; }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${FR_ONES[n - 60]}`;
  return n === 80 ? "quatre-vingts" : `quatre-vingt-${FR_ONES[n - 80]}`;
}
// `last`: nothing follows, so "cents" and "quatre-vingts" keep their s.
function fr999(n: number, last: boolean): string {
  const h = Math.floor(n / 100), r = n % 100;
  const tens = r ? (last ? fr99(r) : fr99(r).replace(/^quatre-vingts$/, "quatre-vingt")) : "";
  if (!h) return tens;
  const hundred = h === 1 ? "cent" : `${FR_ONES[h]} cent${r === 0 && last ? "s" : ""}`;
  return r ? `${hundred} ${tens}` : hundred;
}
function french(n: number): string {
  if (n === 0) return "zéro";
  const k = Math.floor(n / 1000), r = n % 1000;
  const thousands = k === 0 ? "" : k === 1 ? "mille" : `${fr999(k, false)} mille`;
  return [thousands, r ? fr999(r, true) : ""].filter(Boolean).join(" ");
}

const ES_ONES = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
  "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
const ES_TENS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const ES_HUNDREDS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
function es99(n: number): string {
  if (n < 30) return ES_ONES[n];
  const t = Math.floor(n / 10), o = n % 10;
  return o ? `${ES_TENS[t]} y ${ES_ONES[o]}` : ES_TENS[t];
}
function es999(n: number): string {
  if (n === 100) return "cien";
  const h = Math.floor(n / 100), r = n % 100;
  return [ES_HUNDREDS[h], r ? es99(r) : ""].filter(Boolean).join(" ");
}
function spanish(n: number): string {
  if (n === 0) return "cero";
  const k = Math.floor(n / 1000), r = n % 1000;
  // Before "mil", uno is shortened: veintiún mil, treinta y un mil.
  const thousands = k === 0 ? "" : k === 1 ? "mil" : `${es999(k).replace(/veintiuno$/, "veintiún").replace(/uno$/, "un")} mil`;
  return [thousands, r ? es999(r) : ""].filter(Boolean).join(" ");
}

const AR_ONES = ["صفر", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة",
  "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const AR_TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const AR_HUNDREDS = ["", "مئة", "مئتان", "ثلاثمئة", "أربعمئة", "خمسمئة", "ستمئة", "سبعمئة", "ثمانمئة", "تسعمئة"];
function ar99(n: number): string {
  if (n < 20) return AR_ONES[n];
  const t = Math.floor(n / 10), o = n % 10;
  return o ? `${AR_ONES[o]} و${AR_TENS[t]}` : AR_TENS[t];
}
function ar999(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  return [AR_HUNDREDS[h], r ? ar99(r) : ""].filter(Boolean).join(" و");
}
// The thousands: ألف, ألفان, ثلاثة آلاف … عشرة آلاف, أحد عشر ألفاً … then مئة ألف.
function arThousands(k: number): string {
  if (k === 1) return "ألف";
  if (k === 2) return "ألفان";
  if (k <= 10) return `${AR_ONES[k]} آلاف`;
  const r = k % 100, h = k - r;
  if (r === 0) return `${ar999(k)} ألف`;
  if (r === 1) return h ? `${ar999(h)} ألف وألف` : "ألف";
  if (r === 2) return h ? `${ar999(h)} ألف وألفان` : "ألفان";
  return `${ar999(k)} ${r <= 10 ? "آلاف" : "ألفاً"}`;
}
function arabic(n: number): string {
  if (n === 0) return "صفر";
  const k = Math.floor(n / 1000), r = n % 1000;
  return [k ? arThousands(k) : "", r ? ar999(r) : ""].filter(Boolean).join(" و");
}

/** n in words (0 to 999,999); null outside that range or for English. */
export function spellNumber(n: number, lang: Lang): string | null {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return null;
  return lang === "fr" ? french(n) : lang === "es" ? spanish(n) : lang === "ar" ? arabic(n) : null;
}
