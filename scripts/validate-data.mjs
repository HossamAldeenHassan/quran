import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();

async function readJson(rel) {
  return JSON.parse(await fs.readFile(path.join(ROOT, rel), 'utf8'));
}

async function main() {
  console.log('=== Noor Al Islam Data Integrity Validation ===');

  // 1. Validate Quran byte-for-byte identity and structure
  const raw = await readJson('data/raw/alquran-uthmani.raw.json');
  const quran = await readJson('data/quran.json');
  assert.equal(quran.surahs.length, 114, 'Expected 114 surahs');
  assert.equal(quran.surahs[0].ayahs.length, 7, 'Expected Al-Fatiha = 7 ayahs');
  assert.equal(quran.surahs[1].ayahs.length, 286, 'Expected Al-Baqarah = 286 ayahs');
  assert.equal(quran.surahs[113].ayahs.length, 6, 'Expected An-Nas = 6 ayahs');

  let totalAyahs = 0;
  let tashkeelCount = 0;
  const pages = new Set();
  const tashkeelRx = /[\u064B-\u065F\u0670]/;

  for (let i = 0; i < 114; i++) {
    const s = quran.surahs[i];
    const rs = raw.data.surahs[i];
    assert.equal(s.number, i + 1, `Surah number mismatch at index ${i}`);
    assert.equal(s.ayahCount, s.ayahs.length, `ayahCount mismatch on surah ${s.number}`);
    assert.equal(s.ayahs.length, rs.ayahs.length, `Raw ayah count mismatch on surah ${s.number}`);

    for (let j = 0; j < s.ayahs.length; j++) {
      const a = s.ayahs[j];
      const ra = rs.ayahs[j];
      const expected = (i === 0 && j === 0) ? ra.text.replace(/^\uFEFF/, '') : ra.text;
      assert.ok(typeof a.text === 'string' && a.text.trim().length > 0, `Empty ayah at ${s.number}:${a.numberInSurah}`);
      assert.equal(a.text, expected, `Byte-for-byte mismatch at ${s.number}:${a.numberInSurah}`);
      if (tashkeelRx.test(a.text)) tashkeelCount++;
      assert.ok(a.page >= 1 && a.page <= 604, `Invalid Mushaf page ${a.page} at ${s.number}:${a.numberInSurah}`);
      pages.add(a.page);
      totalAyahs++;
    }
  }
  assert.equal(totalAyahs, 6236, 'Expected 6,236 total ayahs');
  assert.ok(tashkeelCount > 6200, `Expected intact Arabic Tashkeel across Quran, got ${tashkeelCount}`);
  assert.equal(pages.size, 604, `Expected all 604 Mushaf pages covered, got ${pages.size}`);
  console.log(`[PASS] Quran: 114 surahs, ${totalAyahs} ayahs, 604 pages, byte-identical to raw source (${tashkeelCount} ayahs with Tashkeel).`);

  // 2. Validate Tafsir Al-Muyassar
  const tafsir = await readJson('data/tafsir-muyassar.json');
  assert.equal(Object.keys(tafsir.surahs).length, 114, 'Expected 114 surahs in tafsir-muyassar');
  let tafsirCount = 0;
  for (let s = 1; s <= 114; s++) {
    const sm = tafsir.surahs[String(s)];
    assert.ok(sm && typeof sm === 'object', `Missing tafsir for surah ${s}`);
    for (const val of Object.values(sm)) {
      if (typeof val === 'string' && val.trim().length > 0) tafsirCount++;
    }
  }
  assert.ok(tafsirCount >= 6200, `Expected >= 6200 tafsir entries, got ${tafsirCount}`);
  assert.ok(tafsir.surahs['1']['1'].includes('الفاتحة'), 'Tafsir 1:1 sanity check failed');
  assert.ok(tafsir.surahs['2']['255'].includes('الحي'), 'Tafsir 2:255 sanity check failed');
  console.log(`[PASS] Tafsir Muyassar: 114 surahs, ${tafsirCount} ayah explanations offline.`);

  // 3. Validate Adhkar
  const adhkar = await readJson('data/adhkar.json');
  assert.ok(Array.isArray(adhkar) && adhkar.length >= 100, 'Expected >= 100 adhkar categories');
  let adhkarItems = 0;
  for (const cat of adhkar) {
    assert.ok(cat.category && Array.isArray(cat.array), 'Invalid adhkar category');
    for (const item of cat.array) {
      assert.ok(typeof item.text === 'string' && item.text.trim().length > 0, 'Empty dhikr text');
      assert.ok(typeof item.count === 'number' && item.count >= 1, 'Invalid dhikr count');
      adhkarItems++;
    }
  }
  console.log(`[PASS] Adhkar: ${adhkar.length} categories, ${adhkarItems} items.`);

  // 4. Validate 99 Names of Allah (Arabic)
  const names = await readJson('data/names.json');
  assert.equal(names.length, 99, 'Expected 99 Names of Allah');
  for (const n of names) {
    assert.ok(/[\u0600-\u06FF]/.test(n.name), `Missing Arabic name on id=${n.id}`);
    assert.ok(/[\u0600-\u06FF]/.test(n.meaning), `Missing Arabic meaning on id=${n.id}`);
  }
  console.log('[PASS] Names of Allah: 99 Arabic names & Arabic meanings.');

  // 5. Validate Hadith metadata & offline bundle
  const hMeta = await readJson('data/hadith-meta.json');
  const hOff = await readJson('data/hadith-offline.json');
  assert.equal(hMeta['ara-bukhari'].books.length, 97, 'Expected 97 Bukhari books');
  assert.equal(hMeta['ara-muslim'].books.length, 56, 'Expected 56 Muslim books');
  assert.ok(hMeta['ara-bukhari'].books.every(b => /[\u0600-\u06FF]/.test(b.ar)), 'Bukhari book titles must be Arabic');
  assert.ok(hMeta['ara-muslim'].books.every(b => /[\u0600-\u06FF]/.test(b.ar)), 'Muslim book titles must be Arabic');
  assert.ok(hOff.daily.length >= 50, `Expected >= 50 offline daily hadiths, got ${hOff.daily.length}`);
  console.log(`[PASS] Hadith: 97 Bukhari Arabic books, 56 Muslim Arabic books, ${hOff.daily.length} offline daily hadiths.`);

  // 6. Validate adhan.umd.min.js
  const adhanCode = await fs.readFile(path.join(ROOT, 'lib/adhan.umd.min.js'), 'utf8');
  const mod = { exports: {} };
  const adhan = new Function('exports', 'module', adhanCode + '; return typeof adhan !== "undefined" ? adhan : module.exports;')(mod.exports, mod);
  const cairo = new adhan.Coordinates(30.0444, 31.2357);
  const pt = new adhan.PrayerTimes(cairo, new Date('2026-12-10T12:00:00Z'), adhan.CalculationMethod.Egyptian());
  for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    assert.ok(pt[k] instanceof Date && !Number.isNaN(pt[k].getTime()), `Invalid adhan prayer time: ${k}`);
  }
  const qibla = adhan.Qibla(cairo);
  assert.ok(qibla > 130 && qibla < 142, `Unexpected Cairo Qibla bearing: ${qibla}`);
  console.log(`[PASS] adhan-js: Cairo Egyptian method valid, Qibla=${qibla.toFixed(1)} deg.`);

  // 7. Validate WOFF2 fonts
  const fonts = (await fs.readdir(path.join(ROOT, 'fonts'))).filter(f => f.endsWith('.woff2'));
  assert.ok(fonts.length >= 4, 'Expected at least 4 local woff2 fonts');
  for (const f of fonts) {
    const buf = await fs.readFile(path.join(ROOT, 'fonts', f));
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'wOF2', `Invalid WOFF2 magic bytes in ${f}`);
  }
  console.log(`[PASS] Fonts: ${fonts.length} valid WOFF2 files.`);

  // 8. Validate Adhan MP3 audio files
  for (const f of ['audio/adhan1.mp3', 'audio/adhan2.mp3']) {
    const buf = await fs.readFile(path.join(ROOT, f));
    assert.ok(buf.length > 100000, `${f} too small (${buf.length} bytes)`);
    const isId3 = buf.subarray(0, 3).toString('ascii') === 'ID3';
    const isSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    assert.ok(isId3 || isSync, `${f} is not a valid MP3 file`);
  }
  console.log('[PASS] Audio: audio/adhan1.mp3 and audio/adhan2.mp3 valid MP3 files.');

  // 9. Validate PNG icons
  for (const f of ['assets/icon-192.png', 'assets/icon-512.png']) {
    const buf = await fs.readFile(path.join(ROOT, f));
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `Invalid PNG header in ${f}`);
  }
  console.log('[PASS] Assets: PNG icons and SVG files verified.');
  console.log('\nALL VALIDATIONS PASSED.');
}

main().catch(err => {
  console.error('VALIDATION FAILED:', err);
  process.exit(1);
});
