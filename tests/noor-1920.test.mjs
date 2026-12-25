// Noor 1.9.20 — calm exam (random-start passage, first-letter hint
// logged as assistance, comparison with the last exam in the SAME
// passage) inside the existing retrieval tests. No new storage:
// sessions reuse kind "retrieval" + rangeLabel prefix, stumbles feed
// NoorPlan via the existing noteMistakes path.
// Run: node tests/noor-1920.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';

const root = fileURLToPath(new URL('..', import.meta.url));
const mutaJs = readFileSync(root + 'js/muta-drills.js', 'utf8');
const hifzHtml = readFileSync(root + 'hifz-test.html', 'utf8');

// --- version surfaces agree (the three named files + direct apkUrl) ---
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
assert.ok(pkg.version >= '1.9.20', 'version at least 1.9.20');
assert.equal(ver.version, pkg.version);
assert.ok(readFileSync(root + 'js/update-check.js', 'utf8')
  .includes(`APP_VERSION = '${pkg.version}'`));
assert.equal(ver.apkUrl,
  `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${pkg.version}.apk`);
assert.ok(/noor-static-v(9[4-9]|\d{3,})/.test(readFileSync(root + 'sw.js', 'utf8')),
  'static cache bumped so web/PWA picks up the new drills code');

// --- pure helpers, loaded without a DOM ---
globalThis.window = {};
eval(mutaJs);
const R = globalThis.window.NoorRetrievalTests;
assert.ok(R && R.mount, 'retrieval mount still exported');

// Score: stumbles lower it, first-letter assistance costs 10 and is
// never silent, floor at 0, garbage input cannot break it.
assert.equal(R.calmExamScore(5, 0, false), 100);
assert.equal(R.calmExamScore(5, 1, false), 80);
assert.equal(R.calmExamScore(5, 1, true), 70, 'hint logged as -10');
assert.equal(R.calmExamScore(5, 5, true), 0);
assert.equal(R.calmExamScore(0, 9, true), 0);
assert.equal(R.calmExamScore(3, 0, true), 90);

// Passage: contiguous, same surah, inside the chosen scope, max 5.
const byKey = {};
for (let a = 1; a <= 10; a++) {
  byKey['112:' + a] = { surah: 112, ayah: a, words: ['w1', 'w2', 'w3'] };
}
const scopeKeys = {};
for (let a = 3; a <= 6; a++) scopeKeys['112:' + a] = true;
assert.deepEqual(
  R.calmExamPassage(byKey, scopeKeys, byKey['112:3'], 5).map(x => x.ayah),
  [3, 4, 5, 6], 'passage stops at scope end');
assert.deepEqual(
  R.calmExamPassage(byKey, null, byKey['112:8'], 5).map(x => x.ayah),
  [8, 9, 10], 'passage stops at surah data end');
assert.deepEqual(R.calmExamPassage(byKey, scopeKeys, null, 5), []);

// Comparison: only the latest calm exam in the exact same passage;
// other passages / other kinds / other labels never compare.
const sessions = [
  { kind: 'retrieval', rangeLabel: 'امتحان هادئ · الإخلاص 1–4 · تلميحات 0', surah: 112, fromAyah: 1, toAyah: 4, errors: 2, hints: 0, ts: 100 },
  { kind: 'retrieval', rangeLabel: 'امتحان هادئ · الإخلاص 1–4 · تلميحات 1', surah: 112, fromAyah: 1, toAyah: 4, errors: 1, hints: 1, ts: 300 },
  { kind: 'retrieval', rangeLabel: 'امتحان هادئ · الفلق 1–5 · تلميحات 0', surah: 113, fromAyah: 1, toAyah: 5, errors: 0, hints: 0, ts: 400 },
  { kind: 'retrieval', rangeLabel: 'استرجاع متنوع · تلميحات 0', surah: 112, fromAyah: 1, toAyah: 4, errors: 0, hints: 0, ts: 500 },
  { kind: 'tasmie', rangeLabel: 'امتحان هادئ · الإخلاص 1–4', surah: 112, fromAyah: 1, toAyah: 4, errors: 0, hints: 0, ts: 600 }
];
const prev = R.previousCalmExam(sessions, 112, 1, 4);
assert.equal(prev.ts, 300, 'latest same-passage calm exam wins');
assert.equal(prev.errors, 1);
assert.equal(R.previousCalmExam(sessions, 112, 2, 5), null,
  'different passage: no unfair comparison');
assert.equal(R.previousCalmExam(null, 112, 1, 4), null);

// First-letter hint keeps the Uthmani letter + its marks, display only.
assert.equal(R.firstLetter('بِسْمِ'), 'بِ…');

// --- wiring: type listed, dispatch, recording, plan feeding ---
assert.ok(mutaJs.includes("{ id: 'calm-exam', label: 'امتحان هادئ' }"));
assert.ok(mutaJs.includes("if (S.mode === 'calm-exam') return beginCalmExam();"));
assert.ok(mutaJs.includes('يُسجَّل كاستعانة'), 'hint disclosed as logged assistance');
assert.ok(mutaJs.includes("feedPlan(stumbleItems, 'retrieval')"),
  'stumbles enter the existing review scheduling');
assert.ok(mutaJs.includes("record('retrieval'"), 'session reuses existing log');
assert.ok(mutaJs.includes('نفس المقطع'), 'comparison wording is same-passage');
assert.ok(mutaJs.includes('if (!E || E.done || !E.revealed) return;'),
  'double-finish guard');
assert.ok(hifzHtml.includes('امتحان هادئ ببداية عشوائية'),
  'entry description mentions the calm exam');

// --- strict rules untouched ---
assert.ok(!mutaJs.includes('quran.json\'' ) || mutaJs.includes('data/quran.json'),
  'no Quran text handling added');
assert.ok(!/راديو|بث مباشر|ريلز/.test(mutaJs), 'no broadcast/reels added');

console.log('noor-1920 calm-exam tests: all passed');
