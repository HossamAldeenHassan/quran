// Noor 1.9.5 — adhkar listening queue + version consistency.
// Run: node tests/adhkar-listen.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const root = new URL('..', import.meta.url).pathname;

// --- version files agree on 1.9.5, apkUrl is a direct asset link ---
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
const upd = readFileSync(root + 'js/update-check.js', 'utf8');
assert.equal(pkg.version, '1.9.5');
assert.equal(ver.version, '1.9.5');
assert.ok(upd.includes("APP_VERSION = '1.9.5'"), 'APP_VERSION bumped');
assert.equal(
  ver.apkUrl,
  'https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v1.9.5.apk',
  'apkUrl is direct .apk asset, not release page'
);

// --- adhkar listening: load module with minimal stubs ---
globalThis.window = {
  NoorApp: {
    S: {}, sv() {}, N: (n) => String(n), icon: () => '',
    toast() {}, vibrate() {}, copyText() {}, shareText() {},
    getRouteGen: () => 0
  },
  NoorSearch: {
    escapeHtml: (s) => String(s), displayHtml: (s) => String(s),
    tidyPunct: (s) => String(s), normalizeArabic: (s) => String(s),
    highlightArabic: (s) => String(s), wrapSalla: (s) => String(s)
  }
};
globalThis.document = { getElementById: () => null, querySelectorAll: () => [] };
eval(readFileSync(root + 'js/adhkar.js', 'utf8'));

const A = globalThis.window.NoorAdhkar;
assert.equal(typeof A.listenDhikr, 'function');
assert.equal(typeof A.listenCategory, 'function');
assert.equal(typeof A.stopListening, 'function');

// cleanForSpeech expands ﷺ and strips brackets
assert.equal(A._cleanForSpeech('اللهم صل على محمد ﷺ [ثلاث مرات]'),
  'اللهم صل على محمد صلى الله عليه وسلم ثلاث مرات');

// queue repeats each dhikr by its required count, in order, capped at 100
const q = A._buildListenQueue({
  id: 1,
  array: [
    { id: 1, text: 'سبحان الله', count: 3 },
    { id: 2, text: 'الحمد لله', count: 1 },
    { id: 3, text: 'الله أكبر', count: 500 },
    { id: 4, text: '   ', count: 5 }
  ]
});
assert.equal(q.length, 3 + 1 + 100);
assert.deepEqual(q.slice(0, 3).map((x) => x.rep), [1, 2, 3]);
assert.equal(q[3].text, 'الحمد لله');
assert.equal(q[4].reps, 100);

// real adhkar data: morning/evening category builds a non-empty queue
const data = JSON.parse(readFileSync(root + 'data/adhkar.json', 'utf8'));
const cat1 = data.find((c) => c.id === 1);
const real = A._buildListenQueue(cat1);
assert.ok(real.length > cat1.array.length, 'repeats included');
assert.ok(real.every((x) => x.text.length > 0));

// khatmah tile is visible in services and findable by «ختم»
const appJs = readFileSync(root + 'js/app.js', 'utf8');
assert.ok(appJs.includes("serviceTile('khatmah','الختمة'"), 'khatmah service tile present');
assert.ok(appJs.includes('ختم ختمة ورد اليوم'), 'khatmah search keywords present');

// --- today plan editing: custom task + reset (light day never locks) ---
const store = {};
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
eval(readFileSync(root + 'js/hifz-plan.js', 'utf8'));
const P = globalThis.window.NoorPlan;
P.setSettings({ startSurah: 1, startAyah: 1, dailyNewAyahs: 5, daysPerWeek: 7, resetCursor: true });
P.shrinkToday(true);
assert.equal(P.getToday().shrunk, true);
const added = P.addCustomTask('قراءة سورة الفتح', 48);
assert.equal(added.ok, true);
assert.equal(added.today.custom.length, 1);
assert.equal(added.today.custom[0].surah, 48);
assert.equal(added.today.shrunk, true, 'custom task coexists with light day');
const cid = added.today.custom[0].id;
assert.equal(P.toggleCustomTask(cid).done, true);
const reset = P.resetToday();
assert.equal(reset.today.shrunk, false, 'reset clears light day');
assert.equal(reset.today.custom.length, 1, 'reset keeps custom tasks');
assert.equal(P.removeCustomTask(cid).today.custom.length, 0);
assert.equal(P.addCustomTask('   ', 0).ok, false);

console.log('adhkar-listen.test.mjs: all assertions passed, real queue =', real.length);
