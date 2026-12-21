// Noor 1.9.15 — 7-station review + overdue rescheduling + unified
// today + explicit download manager + home order (basics first,
// khalwa last). Run: node tests/noor-1915.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const root = fileURLToPath(new URL('..', import.meta.url));
const appJs = readFileSync(root + 'js/app.js', 'utf8');
const audioJs = readFileSync(root + 'js/audio.js', 'utf8');
const quranJs = readFileSync(root + 'js/quran.js', 'utf8');

// --- version surfaces agree ---
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
assert.equal(ver.version, pkg.version);
assert.ok(readFileSync(root + 'js/update-check.js', 'utf8')
  .includes(`APP_VERSION = '${pkg.version}'`));
assert.equal(ver.apkUrl,
  `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${pkg.version}.apk`);

// --- hifz plan engine with in-memory storage ---
const store = {};
globalThis.window = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
eval(readFileSync(root + 'js/hifz-plan.js', 'utf8'));
const P = globalThis.window.NoorPlan;

assert.deepEqual(P.STATIONS, [0, 1, 3, 7, 14, 30, 60], 'seven stations');
assert.equal(P.STATION_LABELS.length, 7);

// Walk one unit through all seven stations with grade "good".
P.setSettings({ startSurah: 112, startAyah: 1, dailyNewAyahs: 4, daysPerWeek: 7, resetCursor: true });
const dueOf = () => P.read().units[0].dueAt;
const stationOf = () => P.read().units[0].station;
let r = P.completeTask('sabaq', 'good', { date: '2026-01-01' });
assert.equal(r.ok, true);
assert.equal(dueOf(), '2026-01-01', 'station 0: same-day consolidation');
assert.equal(stationOf(), 1);
const walk = [
  ['2026-01-01', '2026-01-02'], // +1
  ['2026-01-02', '2026-01-05'], // +3
  ['2026-01-05', '2026-01-12'], // +7
  ['2026-01-12', '2026-01-26'], // +14
  ['2026-01-26', '2026-02-25'], // +30 (manzil cap must not shorten it)
  ['2026-02-25', '2026-04-26']  // +60
];
for (const [on, expectedDue] of walk) {
  const kind = P.getToday({ date: on }).sabqi ? 'sabqi' : 'manzil';
  r = P.completeTask(kind, 'good', { date: on });
  assert.equal(r.ok, true, 'complete on ' + on);
  assert.equal(dueOf(), expectedDue, 'due after review on ' + on);
}
assert.equal(stationOf(), 7, 'all seven stations completed');

// Overdue rescheduling: 13 overdue units, daily cap 6 ->
// 6 stay due today, 6 move to tomorrow, 1 to the day after.
const units = Array.from({ length: 13 }, (_, i) => ({
  id: 'u-test-' + i, surah: 2, fromAyah: i * 5 + 1, toAyah: i * 5 + 5,
  state: 'learning', stability: 1, difficulty: 5,
  dueAt: '2026-01-01', station: 2, createdAt: '2025-12-20', source: 'plan'
}));
P.importBlob({
  version: 1,
  config: {
    startSurah: 2, startAyah: 1, endSurah: 114, endAyah: 6,
    dailyNewAyahs: 5, daysPerWeek: 7, dailyReviewCap: 6,
    createdAt: '2025-12-20', updatedAt: '2025-12-20'
  },
  cursor: { surah: 2, ayah: 100 }, units, lastSeenDate: '2026-01-09'
});
const today = P.getToday({ date: '2026-01-10' });
const dues = P.read().units.map((u) => u.dueAt).sort();
assert.deepEqual(dues, [
  ...Array(6).fill('2026-01-10'),
  ...Array(6).fill('2026-01-11'),
  '2026-01-12'
], 'overdue excess redistributed by daily cap');
assert.equal(today.returnPlan.deferred, 7);
assert.match(today.note, /أُعيدت جدولة المتأخر/);
// Idempotent: a second look the same day moves nothing further.
P.getToday({ date: '2026-01-10' });
assert.deepEqual(P.read().units.map((u) => u.dueAt).sort(), dues);

// --- unified today + home order + khalwa last ---
assert.ok(appJs.includes("'today', 'continue', 'khatmah', 'adhkar', 'worship', 'plan'"),
  'home default starts with basics');
assert.ok(appJs.includes('مطلوب النهارده'), 'unified today card present');
assert.ok(appJs.includes('todayCardHtml'), 'today card wired');
assert.ok(appJs.includes("today: 'مطلوب النهارده (موحد)'"), 'today card toggleable in settings');
const khalwaAt = appJs.lastIndexOf("serviceTile('khalwa'");
assert.ok(khalwaAt > appJs.lastIndexOf("serviceTile('settings'"), 'khalwa after settings');
assert.ok(khalwaAt > appJs.lastIndexOf("serviceTile('sources'"), 'khalwa is the last service tile');
assert.ok(!appJs.slice(khalwaAt + 20).includes('serviceTile('), 'no service tile after khalwa');

// --- explicit download manager: route, %, size, source, resume, delete ---
assert.ok(appJs.includes("downloads: function () { return renderDownloads(); }"), 'downloads route');
assert.ok(appJs.includes('مدير التنزيلات'), 'manager title');
assert.ok(appJs.includes('استكمال التنزيل'), 'resume action');
assert.ok(appJs.includes('المصدر: everyayah.com'), 'recitation source shown');
assert.ok(appJs.includes('cdn.jsdelivr.net'), 'hadith/tafsir source shown');
assert.ok(appJs.includes('aria-valuenow'), 'progress bars are accessible');
assert.ok(audioJs.includes('جاري التنزيل '), 'audio progress label');
assert.ok(audioJs.includes("N(pct) + '% ('"), 'audio progress shows 0-100%');
assert.ok(audioJs.includes('reciterOverride'), 'resume a specific reciter');
assert.ok(appJs.includes("N(pct) + '% — حُفظ '"), 'hadith progress shows %');
assert.ok(quranJs.includes('استكمال'), 'downloaded tab can resume');

// --- sources page covers the new scheduling/downloads honestly ---
assert.ok(appJs.includes('جدولة المراجعة ومدير التنزيلات'), 'sources entry for 1.9.15');
assert.ok(appJs.includes('ليست حكمًا شرعيًا'), 'stations are not presented as a ruling');
// Quran badge stays exactly the one documented source.
assert.ok(quranJs.includes('النص العثماني · Tanzil 1.1'), 'single documented badge');

assert.ok(appJs.includes("'again'") && appJs.includes('نسيت'), 'again rating button in plan card');
assert.ok(appJs.includes('عندك كام دقيقة؟') && appJs.includes('planSetMinutes'), 'minutes selector in plan card');
console.log('noor-1915.test.mjs: all assertions passed');
