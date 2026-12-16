(() => {
  'use strict';

  const STRIP_CHAR_RX = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/;

  function normalizeChar(ch) {
    if (STRIP_CHAR_RX.test(ch)) return '';
    if (ch === '\u0622' || ch === '\u0623' || ch === '\u0625' || ch === '\u0671') return '\u0627';
    if (ch === '\u0649') return '\u064A';
    if (ch === '\u0629') return '\u0647';
    if (ch === '\u0624') return '\u0648';
    if (ch === '\u0626') return '\u064A';
    if (/\s/.test(ch)) return ' ';
    return ch;
  }

  function normalizeArabic(str) {
    if (!str) return '';
    let out = '';
    let prevSpace = false;
    for (let i = 0; i < str.length; i++) {
      const c = normalizeChar(str[i]);
      if (!c) continue;
      if (c === ' ') {
        if (!prevSpace && out.length > 0) {
          out += ' ';
          prevSpace = true;
        }
      } else {
        out += c;
        prevSpace = false;
      }
    }
    return out.trim();
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* Display-only punctuation tidy (#2): source data (hadith CDN,
     adhkar/names JSON) often has a space before ، . ؛ ؟ ! : which
     lets the mark wrap alone onto the next line. Strip that space
     at render time only — never edit data files, never apply to
     Quran text. Apply BEFORE highlightArabic so highlight offsets
     stay correct. */
  function tidyPunct(t) {
    return String(t === undefined || t === null ? '' : t)
      .replace(/[ \t\u00A0]+([،؛؟!.…:])/g, '$1');
  }

  /* ﷺ (U+FDFA) is missing from Cairo, so the browser falls back to
     a system font at a mismatched size (#3). Wrap it in .salla
     (Scheherazade/AmiriQuran, which contain the glyph) at render
     time. Input must already be escaped HTML; never use on
     attribute values or raw notification text. */
  function wrapSalla(html) {
    return String(html === undefined || html === null ? '' : html)
      .replace(/\uFDFA/g, '<span class="salla">\uFDFA</span>');
  }

  /* Plain non-Quran text -> safe display HTML (tidy + escape + ﷺ). */
  function displayHtml(t) {
    return wrapSalla(escapeHtml(tidyPunct(t)));
  }

  function highlightArabic(originalText, query) {
    const text = String(originalText || '');
    const qNorm = normalizeArabic(query);
    if (!qNorm) return escapeHtml(text);

    const normChars = [];
    const origIndices = [];
    let prevSpace = false;
    for (let i = 0; i < text.length; i++) {
      const c = normalizeChar(text[i]);
      if (!c) continue;
      if (c === ' ') {
        if (!prevSpace && normChars.length > 0) {
          normChars.push(' ');
          origIndices.push(i);
          prevSpace = true;
        }
      } else {
        normChars.push(c);
        origIndices.push(i);
        prevSpace = false;
      }
    }
    const normStr = normChars.join('');
    const ranges = [];
    let pos = 0;
    while (pos <= normStr.length - qNorm.length) {
      const idx = normStr.indexOf(qNorm, pos);
      if (idx === -1) break;
      const startOrig = origIndices[idx];
      let endOrig = origIndices[idx + qNorm.length - 1] + 1;
      while (endOrig < text.length && STRIP_CHAR_RX.test(text[endOrig])) {
        endOrig++;
      }
      ranges.push([startOrig, endOrig]);
      pos = idx + qNorm.length;
    }
    if (!ranges.length) return escapeHtml(text);

    let html = '';
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start < cursor) continue;
      html += escapeHtml(text.slice(cursor, start));
      html += '<mark class="hl">' + escapeHtml(text.slice(start, end)) + '</mark>';
      cursor = end;
    }
    html += escapeHtml(text.slice(cursor));
    return html;
  }

  let quranIndex = null;

  function buildQuranIndex(quranData) {
    if (quranIndex) return quranIndex;
    const entries = [];
    for (const s of quranData.surahs) {
      const sNorm = normalizeArabic(s.name);
      for (const a of s.ayahs) {
        entries.push({
          surah: s.number,
          surahName: s.name,
          ayah: a.numberInSurah,
          text: a.text,
          norm: normalizeArabic(a.text),
          sNorm
        });
      }
    }
    quranIndex = entries;
    return quranIndex;
  }

  async function searchQuran(query, limit = 60) {
    const qNorm = normalizeArabic(query);
    if (!qNorm) return [];
    const data = await window.NoorQuran.loadQuran();
    const idx = buildQuranIndex(data);
    const hits = [];
    let total = 0;
    for (let i = 0; i < idx.length; i++) {
      if (idx[i].norm.includes(qNorm)) {
        total++;
        if (hits.length < limit) {
          hits.push({
            surah: idx[i].surah,
            surahName: idx[i].surahName,
            ayah: idx[i].ayah,
            text: idx[i].text,
            highlighted: highlightArabic(idx[i].text, query)
          });
        }
      }
    }
    hits.total = total;
    return hits;
  }

  let tafsirIndex = null;
  let tafsirIndexPromise = null;

  async function buildTafsirIndex() {
    if (tafsirIndex) return tafsirIndex;
    if (tafsirIndexPromise) return tafsirIndexPromise;
    tafsirIndexPromise = (async () => {
      const res = await fetch('./data/tafsir-muyassar.json');
      if (!res.ok) throw new Error('tafsir fetch ' + res.status);
      const data = await res.json();
      const out = [];
      const seen = new Set();
      for (const s in data.surahs) {
        for (const a in data.surahs[s]) {
          const text = String(data.surahs[s][a] || '');
          /* Muyassar explains groups of ayahs with one repeated text:
             index each distinct text once, at its first ayah. */
          const dedupeKey = s + '|' + text;
          if (seen.has(dedupeKey)) continue;
          seen.add(dedupeKey);
          out.push({ surah: +s, ayah: +a, text, norm: normalizeArabic(text) });
        }
      }
      tafsirIndex = out;
      return out;
    })();
    try { return await tafsirIndexPromise; }
    catch (e) { tafsirIndexPromise = null; throw e; }
  }

  async function searchTafsir(query, limit = 30) {
    const qNorm = normalizeArabic(query);
    if (qNorm.length < 3) return [];
    const idx = await buildTafsirIndex();
    const hits = [];
    let total = 0;
    for (const e of idx) {
      if (e.norm.includes(qNorm)) {
        total++;
        if (hits.length < limit) {
          /* Snippet centred on the match (normalized offset mapped
             back approximately by ratio — display only). */
          const at = e.norm.indexOf(qNorm);
          const ratio = e.norm.length ? at / e.norm.length : 0;
          const start = Math.max(0, Math.floor(ratio * e.text.length) - 80);
          const snippet = e.text.slice(start, start + 240);
          hits.push({
            surah: e.surah, ayah: e.ayah, snippet,
            highlighted: wrapSalla(highlightArabic(tidyPunct(snippet), query))
          });
        }
      }
    }
    hits.total = total;
    return hits;
  }

  async function runGlobalSearch() {
    const input = document.getElementById('global-q');
    const out = document.getElementById('global-out');
    if (!input || !out) return;
    const query = input.value.trim();
    if (!query) {
      out.innerHTML = '<div class="card mut">اكتب كلمة أو جملة للبحث في القرآن الكريم والتفسير الميسّر والأذكار والأحاديث المحفوظة.</div>';
      return;
    }
    const qNorm = normalizeArabic(query);
    out.innerHTML = '<div class="card mut">جاري البحث…</div>';

    let html = '';
    try {
      const qHits = await searchQuran(query, 30);
      const qTotal = typeof qHits.total === 'number' ? qHits.total : qHits.length;
      html += `<h3>القرآن الكريم (${window.NoorApp.N(qTotal)} نتيجة${qTotal > qHits.length ? ' — تُعرض أول ' + window.NoorApp.N(qHits.length) : ''})</h3>`;
      html += qHits.length
        ? qHits.map(m => `
            <div class="card surah-row" onclick="NoorApp.go('quran','${m.surah}-${m.ayah}')">
              <div>
                <div class="quran-text" translate="no">${window.NoorApp.formatQuranDisplay ? window.NoorApp.formatQuranDisplay(m.highlighted) : m.highlighted} <span class="ayah-num">﴿${window.NoorApp.toArDigits ? window.NoorApp.toArDigits(m.ayah) : window.NoorApp.N(m.ayah)}﴾</span></div>
                <div class="mut">${escapeHtml(m.surahName)} · الآية ${window.NoorApp.N(m.ayah)}</div>
              </div>
            </div>`).join('')
        : '<div class="card mut">لا توجد نتائج مطابقة في القرآن الكريم.</div>';
    } catch (e) {
      html += `<div class="card mut">تعذّر البحث في القرآن: ${escapeHtml(e.message)}</div>`;
    }

    try {
      if (qNorm.length >= 3) {
        const tHits = await searchTafsir(query, 20);
        const tTotal = typeof tHits.total === 'number' ? tHits.total : tHits.length;
        html += `<h3>التفسير الميسّر (${window.NoorApp.N(tTotal)} نتيجة${tTotal > tHits.length ? ' — تُعرض أول ' + window.NoorApp.N(tHits.length) : ''})</h3>`;
        html += tHits.length
          ? tHits.map(m => `
              <div class="card" onclick="NoorApp.go('quran','${m.surah}-${m.ayah}')" style="cursor:pointer">
                <div>${m.highlighted}…</div>
                <div class="mut">سورة ${window.NoorApp.N(m.surah)} · الآية ${window.NoorApp.N(m.ayah)} · التفسير الميسّر – مجمع الملك فهد</div>
              </div>`).join('')
          : '<div class="card mut">لا توجد نتائج مطابقة في التفسير الميسّر.</div>';
      }
    } catch (e) {
      html += `<div class="card mut">تعذّر البحث في التفسير الميسّر.</div>`;
    }

    try {
      const adhkar = await window.NoorAdhkar.loadAdhkar();
      const dHits = [];
      for (const cat of adhkar) {
        for (const item of cat.array) {
          if (normalizeArabic(item.text).includes(qNorm) || normalizeArabic(cat.category).includes(qNorm)) {
            dHits.push({ cat: cat.category, id: cat.id, text: item.text });
            if (dHits.length >= 20) break;
          }
        }
        if (dHits.length >= 20) break;
      }
      html += `<h3>الأذكار والأدعية (${window.NoorApp.N(dHits.length)})</h3>`;
      html += dHits.length
        ? dHits.map(d => `
            <div class="card" onclick="NoorApp.go('adhkar','${d.id}')" style="cursor:pointer">
              <div>${wrapSalla(highlightArabic(tidyPunct(d.text), query))}</div>
              <div class="mut">${escapeHtml(d.cat)}</div>
            </div>`).join('')
        : '<div class="card mut">لا توجد نتائج مطابقة في الأذكار.</div>';
    } catch (e) {
      html += `<div class="card mut">تعذّر البحث في الأذكار: ${escapeHtml(e.message)}</div>`;
    }

    try {
      const hHits = await window.NoorHadith.searchCachedHadiths(qNorm, 20);
      html += `<h3>الأحاديث المحفوظة (${window.NoorApp.N(hHits.length)})</h3>`;
      html += hHits.length
        ? hHits.map(h => `
            <div class="card">
              <div>${wrapSalla(highlightArabic(tidyPunct(h.text), query))}</div>
              <div class="mut">${escapeHtml(h.sourceAr)} · ${escapeHtml(h.bookAr || '')} · حديث رقم ${window.NoorApp.N(window.NoorHadith && window.NoorHadith.formatHadithNumber ? window.NoorHadith.formatHadithNumber(h.hadithnumber) : h.hadithnumber)}</div>
            </div>`).join('')
        : '<div class="card mut">لا توجد نتائج مطابقة في الكتب المحفوظة حاليًا (افتح أي كتاب من قسم الأحاديث لحفظه والبحث فيه دون إنترنت).</div>';
    } catch (e) {
      html += `<div class="card mut">تعذّر البحث في الأحاديث.</div>`;
    }

    out.innerHTML = html;
  }

  function renderGlobalSearch(initialQuery = '') {
    const app = document.getElementById('app');
    app.innerHTML = `
      <h1 class="page-title">بحث شامل (دون تشكيل)</h1>
      <div class="card row">
        <input id="global-q" type="search" aria-label="بحث شامل في القرآن والأذكار والأحاديث المحفوظة" value="${escapeHtml(initialQuery)}" placeholder="ابحث مثل: الرحمن، موسى، الاستغفار…" style="flex:1;min-width:200px" onkeydown="if(event.key==='Enter')NoorSearch.runGlobalSearch()">
        <div class="actions-row" style="margin-top:0">
          <button class="btn" type="button" onclick="NoorSearch.runGlobalSearch()">بحث</button>
          <a class="btn btn-outline" href="./tarteel-test.html?mode=finder">البحث بالصوت</a>
        </div>
      </div>
      <div id="global-out"><div class="card mut">ابحث في آيات القرآن الكريم (6,236 آية) والتفسير الميسّر والأذكار والأحاديث بدون الحاجة للتشكيل أو الهمزات.</div></div>
    `;
    if (initialQuery) runGlobalSearch();
  }

  window.NoorSearch = {
    normalizeArabic,
    highlightArabic,
    escapeHtml,
    tidyPunct,
    wrapSalla,
    displayHtml,
    buildQuranIndex,
    searchQuran,
    searchTafsir,
    renderGlobalSearch,
    runGlobalSearch
  };
})();
