// Noor 1.9.22 — Ramadan preparation features.
// Run: node tests/ramadan-features.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));
const ver = JSON.parse(readFileSync(root + 'version.json', 'utf8'));
assert.equal(pkg.version, '1.9.22');
assert.equal(ver.version, pkg.version);
assert.ok(readFileSync(root + 'js/update-check.js', 'utf8').includes(`APP_VERSION = '${pkg.version}'`));
assert.ok(readFileSync(root + 'sw.js', 'utf8').includes('noor-static-v96'));
const seasons = readFileSync(root + 'js/seasons-zakat.js', 'utf8');
const prayer = readFileSync(root + 'js/prayer.js', 'utf8');
const app = readFileSync(root + 'js/app.js', 'utf8');
for (const needle of ['الإمساك والإفطار','تنبيه السحور','تنبيه التراويح','صيام اليوم والقضاء',
  'ورد العشر الأواخر','ختمة جماعية بـQR','لا سيرفر ولا قاعدة بيانات','أبي داود (2357)','الترمذي (3513)',
  'setKhatmahDays','todayRowData']) assert.ok(seasons.includes(needle), needle);
assert.ok(prayer.includes('function fastingInfo()'));
assert.ok(prayer.includes('noorSuhoor') && prayer.includes('noorTaraweeh'));
assert.ok(app.includes('todayRowData()'));
assert.ok(!seasons.includes('streak') || seasons.includes('بلا سلسلة'));
console.log('ramadan features tests passed');
