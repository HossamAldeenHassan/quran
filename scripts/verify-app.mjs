import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();

async function exists(rel) {
  try {
    await fs.access(path.join(ROOT, rel));
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log('=== Noor Al Islam App & Precache Verification ===');

  // 1. Verify sw.js precache paths exist on disk
  const swSrc = await fs.readFile(path.join(ROOT, 'sw.js'), 'utf8');
  const m = swSrc.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(m, 'Could not find PRECACHE_URLS in sw.js');
  const urls = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.ok(urls.length >= 25, `Expected >= 25 precache URLs, got ${urls.length}`);
  for (const u of urls) {
    const rel = u === './' ? 'index.html' : u.replace(/^\.\//, '');
    assert.ok(await exists(rel), `Missing precached file: ${rel}`);
  }
  console.log(`[PASS] sw.js precache: all ${urls.length} files exist on disk.`);

  // 2. Verify index.html script & link references exist on disk
  const html = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('lang="ar" dir="rtl"'), 'Missing Arabic RTL attributes on <html>');
  assert.ok(html.includes('name="google" content="notranslate"'), 'Missing notranslate meta');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map(x => x[1])
    .filter(x => !x.startsWith('#') && !x.startsWith('http'));
  for (const r of refs) {
    assert.ok(await exists(r), `Missing asset referenced in index.html: ${r}`);
  }
  console.log(`[PASS] index.html: all ${refs.length} local asset references exist.`);

  // 3. Verify manifest.json icons exist on disk
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'manifest.json'), 'utf8'));
  for (const icon of manifest.icons) {
    assert.ok(await exists(icon.src), `Missing manifest icon: ${icon.src}`);
  }
  console.log('[PASS] manifest.json: valid JSON and all icons exist.');

  // 4. Verify NoorSearch normalization & highlighting against real data/quran.json
  const searchCode = await fs.readFile(path.join(ROOT, 'js/search.js'), 'utf8');
  const quran = JSON.parse(await fs.readFile(path.join(ROOT, 'data/quran.json'), 'utf8'));
  const win = {
    NoorQuran: { loadQuran: async () => quran },
    NoorApp: { N: n => String(n) }
  };
  new Function('window', searchCode)(win);

  const hitsRahman = await win.NoorSearch.searchQuran('الرحمن', 200);
  assert.ok(hitsRahman.length >= 50, `Expected >= 50 matches for "الرحمن", got ${hitsRahman.length}`);
  assert.equal(hitsRahman[0].surah, 1, 'First match for الرحمن should be Surah 1');
  assert.equal(hitsRahman[0].ayah, 1, 'First match for الرحمن should be Ayah 1');
  assert.ok(hitsRahman[0].highlighted.includes('<mark class="hl">'), 'Missing highlight mark on الرحمن');
  const strippedHighlight = hitsRahman[0].highlighted.replace(/<\/?mark[^>]*>/g, '');
  assert.equal(strippedHighlight, quran.surahs[0].ayahs[0].text, 'Highlighting altered original Quran text!');

  const hitsMusa = await win.NoorSearch.searchQuran('موسى', 200);
  assert.ok(hitsMusa.length >= 130, `Expected >= 130 matches for "موسى", got ${hitsMusa.length}`);
  assert.ok(hitsMusa.some(h => h.surah === 2 && h.ayah === 51), 'Expected Surah 2 Ayah 51 in موسى search');
  assert.ok(hitsMusa[0].highlighted.includes('<mark class="hl">'), 'Missing highlight mark on موسى');
  console.log(`[PASS] NoorSearch: "الرحمن" (${hitsRahman.length} hits), "موسى" (${hitsMusa.length} hits), zero Quran text mutation.`);

  // 5. Verify NoorAudio URL builder & legacy migration
  const audioCode = await fs.readFile(path.join(ROOT, 'js/audio.js'), 'utf8');
  const winAudio = { addEventListener: () => {} };
  new Function('window', audioCode)(winAudio);
  assert.equal(winAudio.NoorAudio.buildUrl('Alafasy_128kbps', 1, 1), 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3');
  assert.equal(winAudio.NoorAudio.normalizeReciter('ar.alafasy'), 'Alafasy_128kbps');
  console.log('[PASS] NoorAudio: URL builder and legacy reciter migration verified.');

  console.log('\nALL STATIC APP CHECKS PASSED.');
}

main().catch(err => {
  console.error('VERIFY FAILED:', err);
  process.exit(1);
});
