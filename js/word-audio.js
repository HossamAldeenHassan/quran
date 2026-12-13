/* NoorWordAudio — نطق كلمة مفردة أثناء القراءة.
   لا مصدر صوتي جديد: يُشغَّل مقطع الكلمة نفسه من تلاوة الآية
   بتوقيتات الكلمات المدمجة أصلًا (data/align لأربعة قراء)، من
   النسخة المنزّلة إن وجدت وإلا بثًا بالإنترنت كالتلاوة نفسها.
   قارئ بلا توقيتات كلمات: يُستخدم العفاسي ويُقال ذلك صراحة. */
(() => {
  'use strict';

  const ALIGN_RECITERS = {
    'Alafasy_128kbps': true,
    'Husary_128kbps': true,
    'Minshawy_Murattal_128kbps': true,
    'Abdul_Basit_Murattal_192kbps': true
  };
  const alignCache = {};
  let el = null;
  let stopTimer = null;
  let playSeq = 0;

  function pickReciter() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    let rec = S.rec || 'Alafasy_128kbps';
    if (window.NoorAudio && window.NoorAudio.normalizeReciter) {
      rec = window.NoorAudio.normalizeReciter(rec);
    }
    if (ALIGN_RECITERS[rec]) return { rec, fallback: false };
    return { rec: 'Alafasy_128kbps', fallback: true };
  }

  async function loadAlign(rec) {
    if (alignCache[rec]) return alignCache[rec];
    const res = await fetch('./data/align/' + rec + '.json');
    if (!res.ok) throw new Error('align-load-failed');
    const data = await res.json();
    alignCache[rec] = data;
    return data;
  }

  // segments: [startWord, endWord, startMs, endMs][] — بعضها يدمج
  // أكثر من كلمة في مقطع واحد، فيُشغَّل المقطع كله كما هو.
  function findSegment(segments, wordIdx) {
    if (!Array.isArray(segments)) return null;
    for (const seg of segments) {
      if (Array.isArray(seg) && wordIdx >= seg[0] && wordIdx < seg[1]) return seg;
    }
    return null;
  }

  function stop() {
    playSeq++;
    if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
    if (el) {
      try { el.pause(); } catch (e) {}
      el.removeAttribute('src');
      try { el.load(); } catch (e) {}
    }
  }

  // wordIdx: فهرس الكلمة كما يُعرض (data-w). البسملة المنفصلة
  // عرضيًا تعني أن كلمات الآية الأولى بعدها مباشرة كالتوقيتات؛
  // وغير المنفصلة تعني أول 4 كلمات هي البسملة نفسها وتُنطق من
  // الفاتحة 1:1.
  async function playWord(surahNum, ayahNum, wordIdx, wordEl) {
    const toast = window.NoorApp ? window.NoorApp.toast : function () {};
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    let s = Number(surahNum), a = Number(ayahNum), w = Number(wordIdx);
    if (!(s >= 1 && s <= 114 && a >= 1 && w >= 0)) return;
    if (a === 1 && s !== 1 && s !== 9 && S.basmalaSep === false) {
      if (w < 4) { s = 1; a = 1; }
      else w -= 4;
    }
    const picked = pickReciter();
    let seg = null;
    try {
      const align = await loadAlign(picked.rec);
      seg = findSegment(align[String(s)] && align[String(s)][String(a)], w);
    } catch (e) {}
    if (!seg) {
      toast('تعذّر نطق هذه الكلمة الآن — جرّب الاستماع للآية كاملة');
      return;
    }
    if (picked.fallback) {
      toast('نطق الكلمة بصوت مشاري راشد العفاسي (قارئك الحالي بلا توقيتات كلمات)');
    }
    const url = window.NoorAudio && window.NoorAudio.buildUrl
      ? window.NoorAudio.buildUrl(picked.rec, s, a)
      : 'https://everyayah.com/data/' + picked.rec + '/' +
        String(s).padStart(3, '0') + String(a).padStart(3, '0') + '.mp3';
    // النسخة المنزّلة أولًا حتى يعمل دون إنترنت إن نُزّلت السورة.
    let src = url;
    let blobUrl = '';
    try {
      if ('caches' in window) {
        const cached = await caches.match(url);
        if (cached && cached.ok) {
          blobUrl = URL.createObjectURL(await cached.blob());
          src = blobUrl;
        }
      }
    } catch (e) {}

    stop();
    const mySeq = ++playSeq;
    if (window.NoorAudio && window.NoorAudio.stop) {
      try { window.NoorAudio.stop(); } catch (e) {}
    }
    if (!el) el = new Audio();
    const startSec = Math.max(0, (seg[2] - 60) / 1000);
    const endSec = seg[3] / 1000 + 0.12;
    el.src = src;
    el.preload = 'auto';
    const begin = () => {
      if (mySeq !== playSeq) return;
      try { el.currentTime = startSec; } catch (e) {}
      const pr = el.play();
      if (pr && pr.catch) pr.catch(() => {
        if (mySeq === playSeq) {
          toast('التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت');
        }
      });
      if (wordEl) {
        wordEl.classList.add('w-active');
        setTimeout(() => wordEl.classList.remove('w-active'),
          Math.max(400, (endSec - startSec) * 1000));
      }
      stopTimer = setTimeout(() => {
        if (mySeq === playSeq) {
          try { el.pause(); } catch (e) {}
          if (blobUrl) URL.revokeObjectURL(blobUrl);
        }
      }, Math.max(300, (endSec - startSec) * 1000));
    };
    if (el.readyState >= 1) begin();
    else {
      el.addEventListener('loadedmetadata', begin, { once: true });
      el.load();
    }
  }

  const api = { playWord, stop, _findSegment: findSegment, _pickReciter: pickReciter };
  if (typeof window !== 'undefined') window.NoorWordAudio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
