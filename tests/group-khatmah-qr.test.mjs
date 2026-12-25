// Noor 1.9.23 — local group-khatmah QR payload + bundled libraries.
// Run: node tests/group-khatmah-qr.test.mjs
import { readFileSync, existsSync } from 'node:fs';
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

for (const lib of ['lib/qrcode-generator.js', 'lib/jsqr.min.js']) {
  assert.ok(existsSync(root + lib), lib);
  assert.ok(readFileSync(root + 'index.html', 'utf8').includes(lib), 'index loads ' + lib);
  assert.ok(readFileSync(root + 'sw.js', 'utf8').includes(lib), 'sw precaches ' + lib);
}
assert.ok(readFileSync(root + 'lib/qrcode-generator.js', 'utf8').includes('MIT license'));
assert.ok(readFileSync(root + 'lib/jsqr.min.js', 'utf8').includes('Apache License 2.0'));

const seasons = readFileSync(root + 'js/seasons-zakat.js', 'utf8');
for (const needle of ['محلي فقط: لا سيرفر ولا قاعدة بيانات ولا API',
  'معاينة قبل الدمج — لم يُحفظ شيء بعد', 'تأكيد الدمج محليًا',
  'مسح بالكاميرا', 'اختيار صورة QR', 'مشاركة صورة QR',
  'التحديث يصل عندما يشارك كل شخص QR جديدًا'])
  assert.ok(seasons.includes(needle), needle);
// No network calls in the QR feature block.
const qrBlock = seasons.slice(seasons.indexOf('ختمة جماعية بـQR محلي'), seasons.indexOf('function setKhatmahDays'));
assert.ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(qrBlock), 'QR block must stay offline');

const sandbox = { window: {}, console, TextEncoder, TextDecoder, btoa, atob, Uint8Array, setInterval, clearInterval };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(seasons, sandbox);
const SZ = sandbox.NoorSeasonsZakat;
const payload = SZ._encodeGroupPayload({ code: 'NOOR-ABC234', title: 'ختمة العائلة', myJuz: 7, doneJuz: [3, 1, 3, 99] });
assert.ok(payload.startsWith('NOORQR1:'));
const decoded = SZ._decodeGroupPayload(payload);
assert.deepEqual(
  { code: decoded.code, title: decoded.title, myJuz: decoded.myJuz, doneJuz: decoded.doneJuz },
  { code: 'NOOR-ABC234', title: 'ختمة العائلة', myJuz: 7, doneJuz: [1, 3] });
assert.equal(SZ._decodeGroupPayload(payload.slice(0, -1) + 'x'), null, 'checksum rejects tampering');
assert.equal(SZ._decodeGroupPayload('https://example.com'), null);
assert.equal(SZ._decodeGroupPayload('الكود: NOOR-XYZ789').code, 'NOOR-XYZ789');
console.log('group khatmah QR tests passed');
