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
      .replace(/"/g, '&quot;');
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
    for (let i = 0; i < idx.length; i++) {
      if (idx[i].norm.includes(qNorm)) {
        hits.push({
          surah: idx[i].surah,
          surahName: idx[i].surahName,
          ayah: idx[i].ayah,
          text: idx[i].text,
          highlighted: highlightArabic(idx[i].text, query)
        });
        if (hits.length >= limit) break;
      }
    }
    return hits;
  }

  async function runGlobalSearch() {
    const input = document.getElementById('global-q');
    const out = document.getElementById('global-out');
    if (!input || !out) return;
    const query = input.value.trim();
    if (!query) {
      out.innerHTML = '<div class="card mut">اكتب كلمة أو جملة للبحث في القرآن الكريم والأذكار والأحاديث المحفوظة.</div>';
      return;
    }
    const qNorm = normalizeArabic(query);
    out.innerHTML = '<div class="card mut">جاري البحث…</div>';

    let html = '';
    try {
      const qHits = await searchQuran(query, 30);
      html += `<h3>القرآن الكريم (${window.NoorApp.N(qHits.length)}${qHits.length === 30 ? '+' : ''})</h3>`;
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
              <div>${highlightArabic(d.text, query)}</div>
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
              <div>${highlightArabic(h.text, query)}</div>
              <div class="mut">${escapeHtml(h.sourceAr)} · ${escapeHtml(h.bookAr || '')} · حديث رقم ${window.NoorApp.N(h.hadithnumber)}</div>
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
        <input id="global-q" type="search" value="${escapeHtml(initialQuery)}" placeholder="ابحث مثل: الرحمن، موسى، الاستغفار…" style="flex:1;min-width:200px" onkeydown="if(event.key==='Enter')NoorSearch.runGlobalSearch()">
        <div class="actions-row" style="margin-top:0">
          <button class="btn" type="button" onclick="NoorSearch.runGlobalSearch()">بحث</button>
          <a class="btn btn-outline" href="./tarteel-test.html?mode=finder">البحث بالصوت</a>
        </div>
      </div>
      <div id="global-out"><div class="card mut">ابحث في آيات القرآن الكريم (6,236 آية) والأذكار والأحاديث بدون الحاجة للتشكيل أو الهمزات.</div></div>
    `;
    if (initialQuery) runGlobalSearch();
  }

  window.NoorSearch = {
    normalizeArabic,
    highlightArabic,
    escapeHtml,
    buildQuranIndex,
    searchQuran,
    renderGlobalSearch,
    runGlobalSearch
  };
})();
