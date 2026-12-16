// 1.9.3 regression tests: widget native recompute wiring, share
// cards, single-word pronunciation segments, Quran font marks in
// every view, and rawatib tracking sanitize/stats.
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// --- Widget: app stores calc inputs, native side recomputes ---
const prayer = read('js/prayer.js');
assert.match(prayer, /calc:\s*\{[^}]*lat: loc\.lat[^}]*tz: getTz\(\)[^}]*methodId/s,
  'widget payload must carry calc inputs');
const widgetScript = read('scripts/setup-android-widget.js');
for (const needle of [
  'recomputeFromCalc', 'computeDayMinutes', 'ACTION_MY_PACKAGE_REPLACED',
  'setInexactRepeating', 'prevEpochMs', 'tomorrowFajrEpochMs',
  'android.intent.action.MY_PACKAGE_REPLACED'
]) {
  assert.ok(widgetScript.includes(needle), 'widget script missing ' + needle);
}
// Egyptian method angles identical to Adhan.js preset.
assert.ok(widgetScript.includes('19.5, 17.5'), 'Egyptian angles');
// No java.time (API 26+) in generated Java.
assert.ok(!/import java\.time|java\.time\./.test(
  widgetScript.replace(/\/\/[^\n]*/g, '')), 'generated Java must not use java.time');

// --- Font marks: no view may put UthmanicHafs first without QuranMarks ---
for (const file of ['styles.css', 'tarteel-test.html', 'hifz-test.html', 'js/quran.js', 'js/share-card.js']) {
  const src = read(file);
  const stacks = (src.match(/font-family:[^;}]+|ctx\.font = [^;]+/g) || [])
    .filter(stack => stack.includes(',')); // skip @font-face declarations
  for (const stack of stacks) {
    if (stack.includes('UthmanicHafs')) {
      assert.ok(stack.includes('QuranMarks'),
        file + ' has a Quran font stack without QuranMarks: ' + stack);
    }
  }
}
const css = read('styles.css');
assert.match(css, /unicode-range: U\+0000-06D5, U\+06EE-08EF/,
  'UthmanicHafs base face must exclude annotation marks');
assert.match(css, /font-family: 'UthmanicHafs';[^}]*scheherazade-new-arabic[^}]*unicode-range: U\+06D6-06ED/s,
  'marks face inside UthmanicHafs family');

// --- Share card wrap + word segment helpers (pure) ---
function loadModule(file) {
  const window = {};
  const ctx = vm.createContext({ window, console, module: { exports: {} } });
  vm.runInContext(read(file), ctx);
  return window;
}
const shareWin = loadModule('js/share-card.js');
const wrap = shareWin.NoorShareCard._wrapLines;
assert.deepEqual(wrap(t => t.length * 10, 'أ ب ج د', 35), ['أ ب', 'ج د']);
assert.deepEqual(wrap(t => t.length * 10, '', 35), []);

const wordWin = loadModule('js/word-audio.js');
const findSegment = wordWin.NoorWordAudio._findSegment;
const segs = [[0, 1, 60, 610], [1, 3, 620, 2450], [3, 4, 2460, 5970]];
assert.deepEqual(findSegment(segs, 0), segs[0]);
assert.deepEqual(findSegment(segs, 2), segs[1], 'merged segment contains word 2');
assert.equal(findSegment(segs, 9), null);
// Real alignment data: Al-Fatiha ayah 1 has 4 word segments.
const align = JSON.parse(read('data/align/Alafasy_128kbps.json'));
assert.equal(align['1']['1'].length, 4);
assert.ok(findSegment(align['2']['5'], 0), 'أولئك segment exists');

// --- Rawatib: sanitize keeps only known items, stats count rakah ---
const worshipWin = {
  NoorApp: {
    S: {}, sv() {}, N: n => String(n), toast() {}, vibrate() {},
    icon: () => '', go() {}
  },
  NoorSearch: { escapeHtml: s => String(s) }
};
const wctx = vm.createContext({ window: worshipWin, console, document: { getElementById: () => null } });
vm.runInContext(read('js/worship.js'), wctx);
const W = worshipWin.NoorWorship;
assert.ok(W && W.sanitize && W.rangeStats);
const today = W.todayKey();
const clean = W.sanitize({
  goals: [],
  days: {
    [today]: {
      p: { fajr: 'ontime' }, g: {},
      r: { 'fajr-before': true, 'dhuhr-before': true, 'bogus': true, 'isha-after': 'yes' }
    },
    '2020-01-01': { p: {}, g: {}, r: { 'maghrib-after': true } }
  },
  qada: {}
});
assert.deepEqual(clean.days[today].r, { 'fajr-before': true, 'dhuhr-before': true });
assert.deepEqual(clean.days['2020-01-01'].r, { 'maghrib-after': true },
  'rawatib-only day is kept');
worshipWin.NoorApp.S.worship = clean;
const stats = W.rangeStats(7);
assert.equal(stats.rawatibItems, 2);
assert.equal(stats.rawatibRakah, 6, '2 before Fajr + 4 before Dhuhr');

// --- Version lockstep (update-check.js bumped manually on GitHub) ---
const pkg = JSON.parse(read('package.json'));
const ver = JSON.parse(read('version.json'));
assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
assert.equal(ver.version, pkg.version);
assert.match(read('sw.js'), /noor-static-v\d+/);
assert.ok(read('index.html').includes('js/share-card.js'));
assert.ok(read('index.html').includes('js/word-audio.js'));

// --- 1.9.7: minute-boundary widget countdown, visible version, trust wording ---
assert.ok(widgetScript.includes('PERIODIC_MS = 60000L'), 'widget cadence is 1 minute, not 15');
assert.ok(!widgetScript.includes('900000'), 'no 15-minute widget cadence left');
assert.ok(widgetScript.includes('((nowMs / 60000L) + 1L) * 60000L + 500L'),
  'countdown repaints on the minute boundary');
const appJs = read('js/app.js');
assert.ok(appJs.indexOf('الإصدار <bdi') > appJs.indexOf('page-title') &&
  appJs.indexOf('الإصدار <bdi') < appJs.indexOf('المظهر العام'),
  'version line sits atop settings, before appearance options');
assert.ok(appJs.includes('باختصار — الثقة والخصوصية'), 'plain trust/privacy summary');
assert.ok(appJs.includes('مرة كل ٦ ساعات على الأكثر وأثناء فتح التطبيق فقط'),
  'privacy wording matches the real 6-hour check');
assert.ok(!appJs.includes('مرة واحدة يوميًا'), 'stale daily-check wording removed');
assert.ok(read('js/update-check.js').includes(`APP_VERSION = '${pkg.version}'`), 'APP_VERSION current');
assert.equal(ver.apkUrl,
  `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${pkg.version}.apk`);

console.log('widget-features tests passed');
