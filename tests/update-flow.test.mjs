// محاكاة آلة حالة المحدّث (current): بانر -> تنزيل -> busy/فحص ثانٍ أثناء
// التنزيل -> اكتمال في الخلفية -> تثبيت عند العودة. + تطابق الإصدارات.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = fs.readFileSync(root + 'js/update-check.js', 'utf8');
const nativeSrc = fs.readFileSync(root + 'scripts/setup-android-update.js', 'utf8');

// ملفات الإصدار الثلاثة + الرابط المباشر
const versionJson = JSON.parse(fs.readFileSync(root + 'version.json', 'utf8'));
const pkg = JSON.parse(fs.readFileSync(root + 'package.json', 'utf8'));
assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
assert.equal(versionJson.version, pkg.version);
// APP_VERSION يطابق package.json ديناميكيًا (لا رقم ثابت يبلى كل إصدار)
const appVersionMatch = src.match(/APP_VERSION = '([^']+)'/);
assert.ok(appVersionMatch, 'APP_VERSION present');
assert.equal(appVersionMatch[1], pkg.version);
// الإصدار «الجديد» في المحاكاة = الحالي + ١ دائمًا، فلا تنكسر
// السيناريوهات عند كل رفع إصدار (كانت ثابتة برقم يبلى).
const nextVersion = pkg.version.replace(/\.(\d+)$/, (_, n) => '.' + (Number(n) + 1));
assert.equal(versionJson.apkUrl,
  `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${pkg.version}.apk`);
// الأصلي: التحاق بالتنزيل الجاري لا رفض busy، ودالة status للاكتشاف
assert.match(nativeSrc, /waitingCalls/);
assert.match(nativeSrc, /public void status\(PluginCall call\)/);
// busy فقط لتنزيل مختلف؛ نفس الرابط/الملف يلتحق بالمنتظرين
assert.match(nativeSrc, /url\.equals\(activeUrl\) && fileName\.equals\(activeFileName\)/);
// تحقق أرشيف حقيقي + حارس هوية الملف عند الاستئناف (خلط رأس/ذيل ملفين)
assert.match(nativeSrc, /getPackageArchiveInfo/);
assert.match(nativeSrc, /isValidApk\(file, call\.getString\("expectedVersion"\)\)/);
assert.match(nativeSrc, /isValidApk\(file, call\.getString\("expectedVersion"\)\)/);
assert.match(nativeSrc, /Content-Range/);
assert.match(nativeSrc, /respEtag/);

// 1.9.12: بطاقة تقدّم مرئية + حارس حلقة التثبيت + تحقق توقيع/حجم
// 1.9.12: تثبيت بجلسة PackageInstaller لا FileProvider + فحص ZIP كامل
assert.match(nativeSrc, /PackageInstaller/);
assert.match(nativeSrc, /verifyZipIntegrity/);
assert.match(nativeSrc, /InstallStatusReceiver/);
// 1.9.12: فئة مزوّد مستقلة لا تكرر اسم Capacitor + queries للمثبّت
assert.match(nativeSrc, /class ApkFileProvider extends FileProvider/);
assert.match(nativeSrc, /android:name=".ApkFileProvider"/);
assert.doesNotMatch(nativeSrc, /android:name="androidx\.core\.content\.FileProvider"[^']*apkprovider/);
assert.match(nativeSrc, /<queries>/);
assert.match(nativeSrc, /ApkFileProvider\.getUriForFile/);
const css = fs.readFileSync(root + 'styles.css', 'utf8');
assert.match(css, /\.update-progress\{[^}]*position:fixed/);
assert.match(css, /\.update-progress-bar\{/);
assert.match(css, /\.update-progress-pct\{/);
assert.match(src, /autoInstallTriedPath/);
assert.match(src, /aria-valuenow/);
// 1.9.14: تقدّم مسموع على مراحل لا كل نسبة + إلغاء لا يتكرر + تباين قسري
assert.match(src, /aria-label', 'تقدّم تنزيل التحديث'/);
assert.match(src, /aria-valuetext/);
assert.match(src, /update-progress-live/);
assert.match(src, /lastAnnouncedMilestone/);
assert.match(src, /جاري الإلغاء/);
assert.doesNotMatch(src, /card\.setAttribute\('role', 'status'\)/);
assert.match(css, /forced-colors: active/);
assert.match(nativeSrc, /signaturesMatch/);
assert.match(nativeSrc, /got > total/);
assert.match(nativeSrc, /\.part/);

class El {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.dataset = {};
    this.style = {}; this.className = ''; this.textContent = '';
    this.parentNode = null; this.listeners = {};
    this.classList = { add() {}, remove() {} };
  }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; }
  setAttribute() {}
  addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  click() { (this.listeners.click || []).forEach(fn => fn()); }
  querySelector(sel) {
    const cls = sel.slice(1);
    const walk = el => {
      for (const c of el.children) {
        if ((c.className || '').split(' ').includes(cls)) return c;
        const hit = walk(c); if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
  findButtons() {
    const out = [];
    const walk = el => { for (const c of el.children) { if (c.tagName === 'button') out.push(c); walk(c); } };
    walk(this); return out;
  }
}

function makeSandbox(updater) {
  const body = new El('body');
  const store = new Map();
  const docListeners = {};
  const appListeners = {};
  const document = {
    body, hidden: false, readyState: 'complete',
    createElement: t => new El(t),
    getElementById: id => body.children.find(c => c.id === id) || null,
    addEventListener: (ev, fn) => { (docListeners[ev] ||= []).push(fn); },
  };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Date, Number, String,
    navigator: { onLine: true },
    document,
    fetch: async () => ({
      ok: true,
      json: async () => ({ version: nextVersion, notes: 'test',
        apkUrl: `https://github.com/HossamAldeenHassan/quran/releases/latest/download/noor-al-islam-v${nextVersion}.apk` }),
    }),
  };
  sandbox.window = sandbox;
  sandbox.localStorage = {
    getItem: k => store.has(k) ? store.get(k) : null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
  sandbox.Capacitor = {
    isNativePlatform: () => true,
    Plugins: { ApkUpdater: updater, App: { addListener(ev, fn) { (appListeners[ev] ||= []).push(fn); } } },
  };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return { sandbox, body, document, docListeners, appListeners, store };
}
const tick = () => new Promise(r => setTimeout(r, 10));

// --- سيناريو ١: ضغط مزدوج + فحص أثناء التنزيل + اكتمال في الخلفية
{
  let resolveDownload; let downloadCalls = 0; let installCalls = 0;
  const updater = {
    canInstall: async () => ({ granted: true, downloading: downloadCalls > 0 && !resolveDownload.done }),
    status: async () => ({}),
    addListener: async () => ({ remove() {} }),
    download: () => { downloadCalls++; return new Promise(res => { resolveDownload = res; }); },
    install: async () => { installCalls++; return { launched: true }; },
    cancel() {}, openInstallSettings() {},
  };
  const { sandbox, body, document, docListeners, store } = makeSandbox(updater);
  await sandbox.NoorUpdate.check(true);
  const banner = body.children.find(c => c.id === 'update-banner');
  assert.ok(banner, 'banner shown');
  banner.findButtons()[0].click(); // تحديث الآن
  await tick();
  assert.equal(downloadCalls, 1);
  assert.equal(sandbox.NoorUpdate._getState(), 'downloading');
  assert.ok(body.children.find(c => c.id === 'update-progress'), 'progress card');

  // الاستدعاءات المتنافسة التي كانت تسبب busy + بديل يدوي
  sandbox.NoorUpdate.startUpdate({ version: nextVersion, notes: '' });
  await sandbox.NoorUpdate.check(true);
  await tick();
  assert.equal(downloadCalls, 1, 'no second download');
  assert.ok(body.children.find(c => c.id === 'update-progress'), 'progress kept');
  assert.ok(!body.children.find(c => c.id === 'update-banner'), 'no manual fallback banner');
  assert.equal(store.has('noorUpdate.snoozeUntil'), false, 'no snooze on press');

  // اكتمل في الخلفية: لا تثبيت حتى العودة للمقدمة
  document.hidden = true;
  resolveDownload({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk` });
  await tick();
  assert.equal(installCalls, 0, 'install deferred while hidden');
  assert.ok(store.has('noorUpdate.pendingApk'), 'pending apk persisted');
  document.hidden = false;
  (docListeners.visibilitychange || []).forEach(fn => fn());
  await tick();
  assert.equal(installCalls, 1, 'install on return to foreground');
}

// --- سيناريو ٢: busy من نسخة أصلية أقدم -> مراقبة ثم تثبيت، لا بديل يدوي
{
  let polls = 0; let installCalls = 0;
  const updater = {
    canInstall: async () => ({ granted: true, downloading: ++polls < 3 }),
    status: async () => ({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk`,
      name: `noor-al-islam-v${nextVersion}.apk`, bytes: 123 }),
    addListener: async () => ({ remove() {} }),
    download: async () => { const e = new Error('busy'); e.code = 'busy'; throw e; },
    install: async () => { installCalls++; return { launched: true }; },
    cancel() {}, openInstallSettings() {},
  };
  const { sandbox, body } = makeSandbox(updater);
  await sandbox.NoorUpdate.check(true);
  body.children.find(c => c.id === 'update-banner').findButtons()[0].click();
  // انتظر دورات المراقبة (٢ ثانية لكل دورة)
  for (let i = 0; i < 40 && installCalls === 0; i++) await new Promise(r => setTimeout(r, 250));
  assert.equal(installCalls, 1, 'busy path ends in install, not manual fallback');
  const afterBusyBanner = body.children.find(c => c.id === 'update-banner');
  assert.ok(!afterBusyBanner || (afterBusyBanner.dataset && afterBusyBanner.dataset.kind === 'installing'), 'no fallback banner after busy');
}


// --- سيناريو ٣: تنزيل تالف (bad-file) -> بانر إعادة محاولة، لا صفحة إصدار
{
  let downloadCalls = 0; let installCalls = 0;
  const updater = {
    canInstall: async () => ({ granted: true, downloading: false }),
    status: async () => ({}),
    addListener: async () => ({ remove() {} }),
    download: async () => {
      downloadCalls++;
      if (downloadCalls === 1) { const e = new Error('bad'); e.code = 'bad-file'; throw e; }
      return { path: `/cache/updates/noor-al-islam-v${nextVersion}.apk` };
    },
    install: async () => { installCalls++; return { launched: true }; },
    cancel() {}, openInstallSettings() {},
  };
  const { sandbox, body } = makeSandbox(updater);
  await sandbox.NoorUpdate.check(true);
  body.children.find(c => c.id === 'update-banner').findButtons()[0].click();
  await tick(); await tick();
  const retry = body.children.find(c => c.id === 'update-banner');
  assert.ok(retry, 'retry banner after bad-file');
  assert.equal(retry.findButtons()[0].textContent, 'حاول مرة أخرى');
  retry.findButtons()[0].click();
  await tick(); await tick();
  assert.equal(downloadCalls, 2, 'retry re-downloads in-app');
  assert.equal(installCalls, 1, 'valid retry ends in install');
}

// --- سيناريو ٤: ملف محفوظ تالف عند التثبيت -> يُمسح الانتظار ويُعرض التنزيل
{
  let installCalls = 0;
  const updater = {
    canInstall: async () => ({ granted: true, downloading: false }),
    status: async () => ({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk`,
      name: `noor-al-islam-v${nextVersion}.apk`, bytes: 123 }),
    addListener: async () => ({ remove() {} }),
    download: async () => ({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk` }),
    install: async () => {
      installCalls++;
      const e = new Error('bad'); e.code = 'bad-file'; throw e;
    },
    cancel() {}, openInstallSettings() {},
  };
  const { sandbox, body, store } = makeSandbox(updater);
  await sandbox.NoorUpdate.check(true);
  const banner = body.children.find(c => c.id === 'update-banner');
  assert.equal(banner.findButtons()[0].textContent, 'تثبيت الآن');
  banner.findButtons()[0].click();
  await tick(); await tick();
  assert.equal(installCalls, 1);
  assert.equal(store.has('noorUpdate.pendingApk'), false, 'corrupt pending cleared');
  const again = body.children.find(c => c.id === 'update-banner');
  assert.ok(again, 'banner re-shown');
  assert.equal(again.findButtons()[0].textContent, 'تحديث الآن', 'offers re-download');
}


// --- سيناريو ٥: عودة من شاشة التثبيت أثناء جلسة جارية (بلاغ 1.9.13->1.9.15)
// لا بانر تحديث ثانٍ ولا جلسة ثانية؛ الإلغاء الحقيقي وحده يعيد «تثبيت الآن».
{
  let installCalls = 0;
  let nativeStatus = { status: -1, message: '', at: Date.now(), version: nextVersion };
  const updater = {
    canInstall: async () => ({ granted: true, downloading: false }),
    status: async () => ({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk`,
      name: `noor-al-islam-v${nextVersion}.apk`, bytes: 123 }),
    installStatus: async () => nativeStatus,
    addListener: async () => ({ remove() {} }),
    download: async () => ({ path: `/cache/updates/noor-al-islam-v${nextVersion}.apk` }),
    install: async () => { installCalls++; return { launched: true, via: 'session' }; },
    cancel() {}, openInstallSettings() {},
  };
  const { sandbox, body, docListeners, appListeners, store } = makeSandbox(updater);
  await sandbox.NoorUpdate.check(true);
  body.children.find(c => c.id === 'update-banner').findButtons()[0].click(); // تثبيت الآن
  await tick(); await tick();
  assert.equal(installCalls, 1);
  assert.equal(sandbox.NoorUpdate._getState(), 'installing', 'state stays installing after launch');
  assert.ok(store.has('noorUpdate.installing'), 'installing marker persisted');
  let banner = body.children.find(c => c.id === 'update-banner');
  assert.equal(banner.dataset.kind, 'installing');
  assert.equal(banner.findButtons()[0].textContent, 'جاري التثبيت…');
  assert.equal(banner.findButtons()[0].disabled, true, 'no second update action');

  // عودة متكررة للمقدمة + فحص يدوي + startUpdate: لا شيء يعيد الجلسة
  (appListeners.appStateChange || []).forEach(fn => fn({ isActive: true }));
  (docListeners.visibilitychange || []).forEach(fn => fn());
  await sandbox.NoorUpdate.check(true);
  sandbox.NoorUpdate.startUpdate({ version: nextVersion, notes: '' });
  await tick();
  assert.equal(installCalls, 1, 'resume/check never start a second install session');
  banner = body.children.find(c => c.id === 'update-banner');
  assert.equal(banner.dataset.kind, 'installing', 'clarifying banner, not update banner again');

  // إلغاء حقيقي من النظام (STATUS_FAILURE_ABORTED=3): يعود «تثبيت الآن» فقط
  nativeStatus = { status: 3, message: 'aborted', at: Date.now(), version: nextVersion };
  for (let i = 0; i < 20 && sandbox.NoorUpdate._getState() === 'installing'; i++)
    await new Promise(r => setTimeout(r, 250));
  assert.equal(sandbox.NoorUpdate._getState(), 'idle');
  assert.equal(store.has('noorUpdate.installing'), false, 'marker cleared on abort');
  banner = body.children.find(c => c.id === 'update-banner');
  assert.equal(banner.findButtons()[0].textContent, 'تثبيت الآن', 'install from downloaded file, no re-download');
  assert.equal(installCalls, 1);
}
assert.match(src, /LS_INSTALLING/);
assert.match(src, /showInstallingBanner/);
assert.match(src, /installStatus\(\)/);
assert.match(nativeSrc, /noor_version/);

console.log('update-flow tests passed');

// 1.9.10: هوية استئناف مغلقة، نسخة متوقعة، لا حلقة إذن، محوّلات SOLID
assert.match(nativeSrc, /identityOk/);
assert.match(nativeSrc, /If-Range/);
assert.match(nativeSrc, /expectedVersion/);
assert.match(nativeSrc, /MAX_APK_BYTES/);
assert.match(nativeSrc, /getFilesDir/);
assert.match(src, /StorageAdapter/);
assert.match(src, /NativeUpdateAdapter/);
assert.match(src, /VersionFeedAdapter/);
assert.match(src, /isRetryableCode/);
assert.match(src, /fromResume/);
assert.match(src, /checkInFlight/);
// Scenario 2 leaves the sandbox's 2s poll interval handle alive after all assertions pass.
process.exit(0);
