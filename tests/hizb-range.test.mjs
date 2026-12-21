// Noor 1.9.18 — hizb divisions + ayah-range scope.
// Run: node tests/hizb-range.test.mjs
// Expected hizb bounds are the Tanzil Project quran-data 1.0
// divisions (the stated source of data/quran.json itself:
// "Tanzil Uthmani v1.1 via AlQuran Cloud"). A user asked for
// hizb 16 and landed in Al-Baqarah: hizb 16 is Al-A'raf 1-87,
// while RUB' (quarter) 16 is Al-Baqarah 243-252 — the UI now
// labels every hizb/rub' with its start and end so the two
// cannot be confused, and a from-to ayah range inside a surah
// is a first-class scope in the hifz test.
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

// --- all 60 hizb bounds from the shipped metadata ---
const EXPECTED = ('1:1-2:74 2:75-2:141 2:142-2:202 2:203-2:252 2:253-3:14 ' +
  '3:15-3:92 3:93-3:170 3:171-4:23 4:24-4:87 4:88-4:147 4:148-5:26 ' +
  '5:27-5:81 5:82-6:35 6:36-6:110 6:111-6:165 7:1-7:87 7:88-7:170 ' +
  '7:171-8:40 8:41-9:33 9:34-9:92 9:93-10:25 10:26-11:5 11:6-11:83 ' +
  '11:84-12:52 12:53-13:18 13:19-14:52 15:1-16:50 16:51-16:128 ' +
  '17:1-17:98 17:99-18:74 18:75-19:98 20:1-20:135 21:1-21:112 ' +
  '22:1-22:78 23:1-24:20 24:21-25:20 25:21-26:110 26:111-27:55 ' +
  '27:56-28:50 28:51-29:45 29:46-31:21 31:22-33:30 33:31-34:23 ' +
  '34:24-36:27 36:28-37:144 37:145-39:31 39:32-40:40 40:41-41:46 ' +
  '41:47-43:23 43:24-45:37 46:1-48:17 48:18-51:30 51:31-54:55 ' +
  '55:1-57:29 58:1-61:14 62:1-66:12 67:1-71:28 72:1-77:50 ' +
  '78:1-86:17 87:1-114:6').split(' ');

const quran = JSON.parse(readFileSync(root + 'data/quran.json', 'utf8'));
const bounds = {};
const rubBounds = {};
for (const s of quran.surahs) {
  for (const a of s.ayahs) {
    const ref = s.number + ':' + a.numberInSurah;
    const hizb = Math.ceil(a.hizbQuarter / 4);
    (bounds[hizb] = bounds[hizb] || [ref, ref])[1] = ref;
    (rubBounds[a.hizbQuarter] = rubBounds[a.hizbQuarter] || [ref, ref])[1] = ref;
  }
}
assert.deepEqual(
  Array.from({ length: 60 }, (_, i) => bounds[i + 1].join('-')),
  EXPECTED, 'all 60 hizb bounds match Tanzil divisions');
assert.equal(bounds[16].join('-'), '7:1-7:87', 'hizb 16 is Al-Araf 1-87');
assert.equal(rubBounds[16].join('-'), '2:243-2:252',
  'rub 16 is Al-Baqarah 243-252 (the confusion source)');

// --- hifz test: range scope, labelled divisions, summary ---
const hifz = readFileSync(root + 'hifz-test.html', 'utf8');
assert.match(hifz, /data-scope="range">آيات</);
assert.match(hifz, /id="range-surah"/);
assert.match(hifz, /id="range-from"/);
assert.match(hifz, /id="range-to"/);
assert.match(hifz, /id="scope-summary"/);
assert.match(hifz, /الحزب 16 مثلًا من الأعراف 1 إلى الأعراف 87/);
assert.match(hifz, /boundsLabel\(ayahsOf\('hizb', i\)\)/);
assert.match(hifz, /boundsLabel\(ayahsOf\('rub', i\)\)/);
// unknown scope fails closed, never falls through to rub'
assert.match(hifz, /if \(scope === 'rub'\) return AY\.filter\(a => a\.hq === key\);\s+return \[\];/);
// voice run for a chosen range starts at its first ayah, in order
assert.match(hifz, /if \(S\.scope === 'range'\) return list\.slice\(0, TOTAL_Q\);/);

// --- tarteel: visible surah/from/to labels ---
const tarteel = readFileSync(root + 'tarteel-test.html', 'utf8');
assert.match(tarteel, /<label>السورة<select id="surah-select"/);
assert.match(tarteel, /<label>من آية<select id="from-ayah"/);
assert.match(tarteel, /<label>إلى آية<select id="to-ayah"/);

// --- quran index: hizb/juz cards show start and end ---
const quranJs = readFileSync(root + 'js/quran.js', 'utf8');
assert.match(quranJs, /endSurahName/);
assert.match(quranJs, /إلى \$\{h\.endSurahName\}/);

console.log('hizb + ayah-range tests passed');
