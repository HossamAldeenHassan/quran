import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();
const DIRS = ['data', 'data/raw', 'fonts', 'lib', 'audio', 'assets', 'js', 'scripts'];

async function ensureDirs() {
  for (const d of DIRS) {
    await fs.mkdir(path.join(ROOT, d), { recursive: true });
  }
}

async function fetchWithRetry(url, { as = 'buffer', retries = 3 } = {}) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      if (as === 'json') return await res.json();
      if (as === 'text') return await res.text();
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      await new Promise(r => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastErr;
}

async function downloadFile(url, destRel, fallbackUrl) {
  let buf;
  try {
    buf = await fetchWithRetry(url, { as: 'buffer' });
  } catch (err) {
    if (!fallbackUrl) throw err;
    buf = await fetchWithRetry(fallbackUrl, { as: 'buffer' });
  }
  await fs.writeFile(path.join(ROOT, destRel), buf);
  return buf.length;
}

async function buildQuran() {
  console.log('1/9 Fetching AlQuran Cloud Uthmani (verbatim)...');
  const rawText = await fetchWithRetry('https://api.alquran.cloud/v1/quran/quran-uthmani', { as: 'text' });
  await fs.writeFile(path.join(ROOT, 'data/raw/alquran-uthmani.raw.json'), rawText, 'utf8');
  const parsed = JSON.parse(rawText);
  if (parsed.code !== 200 || !Array.isArray(parsed.data?.surahs)) {
    throw new Error('Unexpected AlQuran Cloud payload');
  }
  const surahs = parsed.data.surahs.map(s => ({
    number: s.number,
    name: s.name,
    englishName: s.englishName,
    revelationType: s.revelationType,
    ayahCount: s.ayahs.length,
    ayahs: s.ayahs.map((a, idx) => ({
      number: a.number,
      numberInSurah: a.numberInSurah,
      // Strip ONLY leading UTF-8 BOM on Surah 1 Ayah 1; leave all Arabic chars & diacritics untouched.
      text: (s.number === 1 && idx === 0) ? a.text.replace(/^\uFEFF/, '') : a.text,
      page: a.page,
      juz: a.juz,
      hizbQuarter: a.hizbQuarter,
      sajda: a.sajda
    }))
  }));
  const out = {
    source: 'Tanzil Uthmani v1.1 (via AlQuran Cloud quran-uthmani, unmodified)',
    license: 'CC BY 3.0 (verbatim)',
    surahs
  };
  await fs.writeFile(path.join(ROOT, 'data/quran.json'), JSON.stringify(out), 'utf8');
  console.log(`   -> Saved data/quran.json (${surahs.length} surahs)`);
}

async function buildTafsirMuyassar() {
  console.log('2/9 Fetching Tafsir Al-Muyassar (114 surahs)...');
  const surahs = {};
  const batchSize = 10;
  for (let start = 1; start <= 114; start += batchSize) {
    const nums = [];
    for (let s = start; s < start + batchSize && s <= 114; s++) nums.push(s);
    const results = await Promise.all(
      nums.map(async s => {
        const arr = await fetchWithRetry(
          `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.3/tafsir/ar-tafsir-muyassar/${s}.json`,
          { as: 'json' }
        );
        return { s, arr };
      })
    );
    for (const { s, arr } of results) {
      if (!Array.isArray(arr)) throw new Error(`Tafsir surah ${s} is not an array`);
      const map = {};
      for (const item of arr) {
        map[String(item.ayah)] = item.text;
      }
      surahs[String(s)] = map;
    }
  }
  const out = {
    source: 'التفسير الميسر – مجمع الملك فهد (spa5k/tafsir_api@v1.2.3)',
    edition: 'ar-tafsir-muyassar',
    surahs
  };
  await fs.writeFile(path.join(ROOT, 'data/tafsir-muyassar.json'), JSON.stringify(out), 'utf8');
  console.log('   -> Saved data/tafsir-muyassar.json (114 surahs)');
}

async function buildHadith() {
  console.log('3/9 Fetching Hadith metadata & offline sections...');
  const [abBk, abMs, hInfo] = await Promise.all([
    fetchWithRetry('https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/the_9_books/bukhari.json', { as: 'json' }),
    fetchWithRetry('https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/the_9_books/muslim.json', { as: 'json' }),
    fetchWithRetry('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/info.json', { as: 'json' })
  ]);

  const bkDetail = hInfo.bukhari?.metadata?.section_details || {};
  const bkSecEn = hInfo.bukhari?.metadata?.sections || {};
  const bkMap = new Map((abBk.chapters || []).map(c => [Number(c.id), c]));
  const bukhariBooks = [];
  for (let id = 1; id <= 97; id++) {
    const ch = bkMap.get(id);
    const det = bkDetail[String(id)] || {};
    bukhariBooks.push({
      id,
      ar: ch?.arabic || bkSecEn[String(id)] || `الكتاب ${id}`,
      en: ch?.english || bkSecEn[String(id)] || '',
      first: det.hadithnumber_first || null,
      last: det.hadithnumber_last || null
    });
  }

  const msDetail = hInfo.muslim?.metadata?.section_details || {};
  const msSecEn = hInfo.muslim?.metadata?.sections || {};
  const msMap = new Map((abMs.chapters || []).map(c => [Number(c.id), c]));
  const muslimBooks = [];
  for (let id = 1; id <= 56; id++) {
    const ch = msMap.get(id);
    const det = msDetail[String(id)] || {};
    muslimBooks.push({
      id,
      ar: ch?.arabic || msSecEn[String(id)] || `الكتاب ${id}`,
      en: ch?.english || msSecEn[String(id)] || '',
      first: det.hadithnumber_first || null,
      last: det.hadithnumber_last || null
    });
  }

  const meta = {
    'ara-bukhari': { nameAr: 'صحيح البخاري', books: bukhariBooks },
    'ara-muslim': { nameAr: 'صحيح مسلم', books: muslimBooks }
  };
  await fs.writeFile(path.join(ROOT, 'data/hadith-meta.json'), JSON.stringify(meta), 'utf8');

  const sectionSpecs = [
    ['ara-bukhari', 1],
    ['ara-bukhari', 2],
    ['ara-bukhari', 3],
    ['ara-bukhari', 8],
    ['ara-bukhari', 10],
    ['ara-muslim', 1]
  ];
  const sections = {};
  const daily = [];
  for (const [ed, id] of sectionSpecs) {
    const payload = await fetchWithRetry(
      `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${ed}/sections/${id}.json`,
      { as: 'json' }
    );
    const bookMeta = meta[ed].books.find(b => b.id === id);
    const clean = (payload.hadiths || []).filter(h => typeof h.text === 'string' && h.text.trim().length > 0);
    sections[`${ed}:${id}`] = clean;
    for (const h of clean) {
      const len = h.text.trim().length;
      if (len >= 50 && len <= 450 && daily.length < 150) {
        daily.push({
          ed,
          sourceAr: meta[ed].nameAr,
          bookAr: bookMeta?.ar || '',
          hadithnumber: h.hadithnumber,
          text: h.text
        });
      }
    }
  }
  await fs.writeFile(path.join(ROOT, 'data/hadith-offline.json'), JSON.stringify({ sections, daily }), 'utf8');
  console.log(`   -> Saved hadith-meta.json (97+56 books) and hadith-offline.json (${daily.length} daily hadiths)`);
}

function normalizeTitle(s) {
  return String(s || '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim();
}

async function buildAdhkar() {
  console.log('4/9 Fetching Adhkar & Hisn al-Muslim footnotes...');
  const [adhkar, hisn] = await Promise.all([
    fetchWithRetry('https://raw.githubusercontent.com/rn0x/Adhkar-json/main/adhkar.json', { as: 'json' }),
    fetchWithRetry('https://raw.githubusercontent.com/rn0x/hisn_almuslim_json/main/hisn_almuslim.json', { as: 'json' })
  ]);
  const hisnByNorm = new Map();
  for (const [title, obj] of Object.entries(hisn)) {
    if (obj && Array.isArray(obj.footnote) && obj.footnote.length) {
      hisnByNorm.set(normalizeTitle(title), obj.footnote);
    }
  }
  const merged = adhkar.map(cat => {
    const fn = hisnByNorm.get(normalizeTitle(cat.category));
    return fn ? { ...cat, footnotes: fn } : cat;
  });
  await fs.writeFile(path.join(ROOT, 'data/adhkar.json'), JSON.stringify(merged), 'utf8');
  console.log(`   -> Saved data/adhkar.json (${merged.length} categories)`);
}

async function buildNames() {
  console.log('5/9 Fetching 99 Names of Allah (Arabic)...');
  const names = await fetchWithRetry(
    'https://raw.githubusercontent.com/rn0x/Names_Of_Allah_Json/main/asma_allah_alhusna_saeed_alqahtani.json',
    { as: 'json' }
  );
  await fs.writeFile(path.join(ROOT, 'data/names.json'), JSON.stringify(names), 'utf8');
  console.log(`   -> Saved data/names.json (${names.length} names)`);
}

async function fetchLibsAndAssets() {
  console.log('6/9 Fetching adhan-js standalone bundle...');
  const adhanBytes = await downloadFile(
    'https://cdn.jsdelivr.net/npm/adhan@4.4.3/lib/bundles/adhan.umd.min.js',
    'lib/adhan.umd.min.js'
  );
  console.log(`   -> Saved lib/adhan.umd.min.js (${adhanBytes} bytes)`);

  console.log('7/9 Fetching local fonts...');
  const fontJobs = [
    ['https://raw.githubusercontent.com/nuqayah/qpc-fonts/master/various-woff2/UthmanicHafs1%20Ver09.woff2', 'fonts/UthmanicHafs1-Ver09.woff2'],
    ['https://cdn.jsdelivr.net/npm/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2', 'fonts/amiri-quran-arabic-400.woff2'],
    ['https://cdn.jsdelivr.net/npm/@fontsource/cairo/files/cairo-arabic-400-normal.woff2', 'fonts/cairo-arabic-400.woff2'],
    ['https://cdn.jsdelivr.net/npm/@fontsource/cairo/files/cairo-arabic-700-normal.woff2', 'fonts/cairo-arabic-700.woff2'],
    ['https://cdn.jsdelivr.net/npm/@fontsource/cairo/files/cairo-latin-400-normal.woff2', 'fonts/cairo-latin-400.woff2'],
    ['https://cdn.jsdelivr.net/npm/@fontsource/cairo/files/cairo-latin-700-normal.woff2', 'fonts/cairo-latin-700.woff2']
  ];
  for (const [url, dest] of fontJobs) {
    const n = await downloadFile(url, dest);
    console.log(`   -> ${dest} (${n} bytes)`);
  }

  console.log('8/9 Fetching local Adhan MP3 files...');
  const a1 = await downloadFile(
    'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Makkah.mp3',
    'audio/adhan1.mp3',
    'https://raw.githubusercontent.com/abodehq/Athan-MP3/main/Sounds/Athan%20Makkah.mp3'
  );
  const a2 = await downloadFile(
    'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mohammad%20Ref3at.mp3',
    'audio/adhan2.mp3',
    'https://raw.githubusercontent.com/abodehq/Athan-MP3/main/Sounds/Athan%20Mohammad%20Ref3at.mp3'
  );
  console.log(`   -> audio/adhan1.mp3 (${a1} bytes), audio/adhan2.mp3 (${a2} bytes)`);
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function createIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.34;
  const rInner = size * 0.255;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0;
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      // Rounded square mask
      const pad = size * 0.08;
      const rad = size * 0.18;
      const rx = Math.max(0, Math.abs(dx) - (cx - pad - rad));
      const ry = Math.max(0, Math.abs(dy) - (cy - pad - rad));
      const inRounded = Math.hypot(rx, ry) <= rad;

      // Subtle radial emerald background
      let r = 11, g = 61, b = 46, a = 255;
      if (!inRounded) {
        r = 7; g = 34; b = 26;
      } else if (dist < size * 0.42) {
        const mix = 1 - dist / (size * 0.42);
        r = Math.round(11 + mix * 9);
        g = Math.round(61 + mix * 35);
        b = Math.round(46 + mix * 28);
      }

      // 8-pointed star border ring + crescent in gold (#d4af37 -> 212, 175, 55)
      const angle = Math.atan2(dy, dx);
      const starR = rOuter * (0.86 + 0.14 * Math.cos(8 * angle));
      const inStarBorder = Math.abs(dist - starR) < size * 0.022;

      const cOuter = Math.hypot(dx + size * 0.02, dy) <= rInner * 0.72;
      const cCut = Math.hypot(dx - size * 0.065, dy + size * 0.02) <= rInner * 0.58;
      const inCrescent = cOuter && !cCut;

      const sDx = dx - size * 0.105;
      const sDy = dy + size * 0.025;
      const inDot = Math.hypot(sDx, sDy) <= size * 0.042;

      if (inStarBorder || inCrescent || inDot) {
        r = 212; g = 175; b = 55;
      }

      const p = rowOff + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

async function buildAssets() {
  console.log('9/9 Generating open-source SVG & PNG assets...');
  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#14604a"/>
      <stop offset="100%" stop-color="#0b3d2e"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#bg)"/>
  <rect x="28" y="28" width="456" height="456" rx="76" fill="none" stroke="#d4af37" stroke-width="6" opacity="0.55"/>
  <g transform="translate(256,256)" fill="none" stroke="#d4af37" stroke-width="10">
    <rect x="-120" y="-120" width="240" height="240" rx="8"/>
    <rect x="-120" y="-120" width="240" height="240" rx="8" transform="rotate(45)"/>
  </g>
  <path d="M278 164a92 92 0 1 0 0 184 74 74 0 1 1 0-184z" fill="#d4af37"/>
  <polygon points="318,224 326,244 348,244 330,256 336,276 318,264 300,276 306,256 288,244 310,244" fill="#d4af37"/>
</svg>
`;
  const surahFrameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 84" preserveAspectRatio="none">
  <rect x="3" y="3" width="594" height="78" rx="12" fill="none" stroke="#b8932f" stroke-width="2.5"/>
  <rect x="9" y="9" width="582" height="66" rx="8" fill="none" stroke="#b8932f" stroke-width="1" opacity="0.65"/>
  <circle cx="28" cy="42" r="10" fill="none" stroke="#b8932f" stroke-width="2"/>
  <circle cx="572" cy="42" r="10" fill="none" stroke="#b8932f" stroke-width="2"/>
</svg>
`;
  await fs.writeFile(path.join(ROOT, 'assets/icon.svg'), iconSvg, 'utf8');
  await fs.writeFile(path.join(ROOT, 'assets/surah-frame.svg'), surahFrameSvg, 'utf8');
  await fs.writeFile(path.join(ROOT, 'assets/icon-192.png'), createIconPng(192));
  await fs.writeFile(path.join(ROOT, 'assets/icon-512.png'), createIconPng(512));
  console.log('   -> Saved assets/icon.svg, assets/surah-frame.svg, assets/icon-192.png, assets/icon-512.png');
}

async function main() {
  await ensureDirs();
  await buildQuran();
  await buildTafsirMuyassar();
  await buildHadith();
  await buildAdhkar();
  await buildNames();
  await fetchLibsAndAssets();
  await buildAssets();
  console.log('\nALL ASSETS DOWNLOADED SUCCESSFULLY.');
}

main().catch(err => {
  console.error('FETCH FAILED:', err);
  process.exit(1);
});
