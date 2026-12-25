// Noor 1.9.23 — error closure, link drills, group-khatmah touches.
// Run: node tests/noor-1923.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
assert.equal(pkg.version, '1.9.23');
assert.equal(ver.version, pkg.version);
assert.ok(readFileSync(root + 'js/update-check.js', 'utf8').includes(`APP_VERSION = '${pkg.version}'`));
assert.ok(readFileSync(root + 'sw.js', 'utf8').includes('noor-static-v97'));
assert.ok(readFileSync(root + 'sw.js', 'utf8').includes('./js/error-closure.js'));
assert.ok(readFileSync(root + 'hifz-test.html', 'utf8').includes('./js/error-closure.js'));

const muta = readFileSync(root + 'js/muta-drills.js', 'utf8');
for (const needle of ['إغلاق الأخطاء', 'تدريبات الربط', 'سقف اليوم المعلن',
  'لا تُغلق بإجابة صح فورية', 'آخر آية'])
  assert.ok(muta.includes(needle), needle);
const seasons = readFileSync(root + 'js/seasons-zakat.js', 'utf8');
for (const needle of ['سلّم حصتي عند حد الجزء/الحزب', 'تراجع عن آخر تعليم',
  'تقدم المجموعة', 'حصتي', 'قراءتي الخاصة',
  'التذكير هادئ الآن لأن ورد اليوم تم', 'خفّفنا التذكير'])
  assert.ok(seasons.includes(needle), needle);

function load(file) {
  const mem = {};
  const sandbox = { console, TextEncoder, TextDecoder, btoa, atob, Uint8Array,
    setInterval, clearInterval,
    localStorage: {
      getItem: k => (k in mem ? mem[k] : null),
      setItem: (k, v) => { mem[k] = String(v); }
    } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(root + file, 'utf8'), sandbox);
  return sandbox;
}

const EC = load('js/error-closure.js').NoorErrorClosure;
EC.noteMistakes([{ surah: 2, ayah: 255, surahName: 'البقرة', wordText: 'ٱللَّهُ' }], '2026-12-25');
// Immediate correct answer must not count or close.
let r = EC.grade(2, 255, true, '2026-12-25');
assert.equal(r.counted, false); assert.equal(r.closed, false);
assert.equal(EC.dueItems('2026-12-25').length, 0);
assert.equal(EC.dueItems('2026-12-26').length, 1);
// First delayed proof schedules the second; same-day repeat ignored.
r = EC.grade(2, 255, true, '2026-12-26');
assert.equal(r.counted, true); assert.equal(r.closed, false); assert.equal(r.dueDay, '2026-12-29');
r = EC.grade(2, 255, true, '2026-12-26');
assert.equal(r.counted, false);
// Second delayed proof closes.
r = EC.grade(2, 255, true, '2026-12-29');
assert.equal(r.closed, true);
assert.equal(EC.openItems().length, 0);
// Wrong answer resets proofs.
EC.noteMistakes([{ surah: 1, ayah: 5, surahName: 'الفاتحة' }], '2026-12-25');
EC.grade(1, 5, true, '2026-12-26');
r = EC.grade(1, 5, false, '2026-12-29');
assert.equal(r.proofs, 0); assert.equal(r.dueDay, '2026-12-30');

// Link drills: page/surah seams, stumble-adjacent first, daily cap.
const ayahs = [
  { surah: 1, ayah: 6, page: 1, surahName: 'الفاتحة', words: ['أ'] },
  { surah: 1, ayah: 7, page: 1, surahName: 'الفاتحة', words: ['ب'] },
  { surah: 2, ayah: 1, page: 2, surahName: 'البقرة', words: ['ج'] },
  { surah: 2, ayah: 2, page: 2, surahName: 'البقرة', words: ['د'] },
  { surah: 2, ayah: 3, page: 3, surahName: 'البقرة', words: ['ه'] }
];
const seams = EC.buildLinkDrills(ayahs, ['2:3'], 5);
assert.equal(seams.length, 2);
assert.equal(seams[0].to.ayah, 3, 'stumble-adjacent seam first');
assert.equal(EC.LINK_DAILY_CAP, 5);
assert.equal(EC.noteLinkDone('2026-12-25'), 1);
assert.equal(EC.linkDoneToday('2026-12-26'), 0);

const SZ = load('js/seasons-zakat.js').NoorSeasonsZakat;
const c = SZ._groupCounters(
  { code: 'NOOR-X', myJuz: 7, doneJuz: [1, 2, 7], handedOverJuz: [1, 2] }, 120);
assert.equal(c.groupDone, 3); assert.equal(c.myShareDone, 3); assert.equal(c.ownPage, 120);
assert.equal(SZ._nextGroupJuz({ doneJuz: [1, 2, 3] }), 4);
const g = { code: 'NOOR-X', reminder: true, lastWirdDay: '', lastActiveDay: '2026-12-25' };
assert.equal(SZ._groupReminderState(g, '2026-12-25', true), 'quiet');
assert.equal(SZ._groupReminderState(g, '2026-12-26', false), 'normal');
assert.equal(SZ._groupReminderState(g, '2026-12-29', false), 'soft');
assert.equal(SZ._groupReminderState({ code: 'NOOR-X', reminder: false }, '2026-12-25', false), 'off');
// Extended group fields survive sanitising (backup/restore).
const clean = SZ.sanitizeSeasons({ group: { code: 'NOOR-X', myJuz: 7, doneJuz: [7],
  handedOverJuz: [3, 3, 99], lastMark: { juz: 7, at: 123, wasDone: false },
  reminder: false, lastWirdDay: '2026-12-25', lastActiveDay: 'bad' } });
assert.deepEqual(clean.group.handedOverJuz, [3]);
assert.equal(clean.group.lastMark.juz, 7);
assert.equal(clean.group.reminder, false);
assert.equal(clean.group.lastActiveDay, '');
console.log('noor 1.9.23 tests passed');
