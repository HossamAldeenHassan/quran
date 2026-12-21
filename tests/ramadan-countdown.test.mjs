// Noor 1.9.17 — Ramadan countdown («باقي على رمضان كام يوم»).
// Run: node tests/ramadan-countdown.test.mjs
// The countdown walks the Umm al-Qura calendar day by day; these
// anchors are the published Umm al-Qura dates (1 Ramadan 1448 =
// Monday 8 Feb 2027, 1 Ramadan 1449 = 28 Jan 2028). The actual
// start of fasting is announced after the crescent sighting and
// may differ by a day — the UI must say so.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const root = fileURLToPath(new URL('..', import.meta.url));

// --- version surfaces agree ---
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
assert.equal(ver.version, pkg.version);
assert.ok(readFileSync(root + 'js/update-check.js', 'utf8')
  .includes(`APP_VERSION = '${pkg.version}'`), 'APP_VERSION bumped');
assert.equal(ver.apkUrl,
  `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${pkg.version}.apk`);

// --- load seasons module with an Umm al-Qura stub (Africa/Cairo) ---
const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Africa/Cairo'
});
assert.equal(fmt.resolvedOptions().calendar, 'islamic-umalqura');
function hijriParts(date) {
  const o = {};
  for (const p of fmt.formatToParts(date)) o[p.type] = Number(p.value);
  return { day: o.day, month: o.month, year: o.year, monthName: '' };
}
globalThis.window = {
  NoorApp: { S: {}, sv() {}, N: (n) => String(n), icon: () => '', toast() {} },
  NoorPrayer: { getHijriNumericParts: hijriParts }
};
eval(readFileSync(root + 'js/seasons-zakat.js', 'utf8'));
const SZ = globalThis.window.NoorSeasonsZakat;
assert.equal(typeof SZ.ramadanCountdown, 'function');
assert.equal(typeof SZ._computeRamadanCountdown, 'function');

function countdownFrom(dateKey) {
  const base = new Date(dateKey + 'T12:00:00Z').getTime();
  return SZ._computeRamadanCountdown(
    (offset) => hijriParts(new Date(base + offset * 86400000)));
}

// 21 Dec 2026 -> 1 Ramadan 1448 (8 Feb 2027) is 49 days, today not counted
assert.deepEqual(countdownFrom('2026-12-21'),
  { state: 'before', days: 49, hijriYear: 1448 });
// eve and first day
assert.deepEqual(countdownFrom('2027-02-07'),
  { state: 'before', days: 1, hijriYear: 1448 });
assert.deepEqual(countdownFrom('2027-02-08'),
  { state: 'in', days: 0, hijriYear: 1448, hijriDay: 1 });
// after Eid it rolls to next year, never negative or stuck
assert.deepEqual(countdownFrom('2027-03-09'),
  { state: 'before', days: 325, hijriYear: 1449 });
// no calendar -> no countdown, never a substituted-calendar guess
assert.equal(SZ._computeRamadanCountdown(() => null), null);

// --- card wording: number, expected date, source, sighting caution ---
const html = SZ._countdownHtml(
  { state: 'before', days: 49, hijriYear: 1448, dateKey: '2027-02-08' }, true);
assert.match(html, /باقي على رمضان/);
assert.match(html, />49</);
assert.match(html, /8 فبراير 2027/);
assert.match(html, /أم القرى/);
assert.match(html, /رؤية الهلال/);
assert.equal(SZ._countdownHtml({ state: 'in', days: 0 }, true), '');

// --- home shows it only in the last 60 days, off-mode hides it ---
const src = readFileSync(root + 'js/seasons-zakat.js', 'utf8');
assert.match(src, /cd\.days <= 60/);
assert.match(src, /seasonsStore\(\)\.mode === 'off'/);

console.log('ramadan countdown tests passed');
