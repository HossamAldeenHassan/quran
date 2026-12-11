(function () {
  'use strict';

  const RECITERS = {
    'Alafasy_128kbps': { name: 'مشاري راشد العفاسي' },
    'Husary_128kbps': { name: 'محمود خليل الحصري' },
    'Minshawy_Murattal_128kbps': { name: 'محمد صديق المنشاوي' },
    'Abdul_Basit_Murattal_192kbps': { name: 'عبد الباسط عبد الصمد' },
    'Abdurrahmaan_As-Sudais_192kbps': { name: 'عبد الرحمن السديس' },
    'MaherAlMuaiqly128kbps': { name: 'ماهر المعيقلي' }
  };

  const ALIGN_RECITERS = {
    'Alafasy_128kbps': true,
    'Husary_128kbps': true,
    'Minshawy_Murattal_128kbps': true,
    'Abdul_Basit_Murattal_192kbps': true
  };

  const LEGACY_MAP = {
    'ar.alafasy': 'Alafasy_128kbps',
    'ar.husary': 'Husary_128kbps',
    'ar.minshawi': 'Minshawy_Murattal_128kbps',
    'ar.abdulbasitmurattal': 'Abdul_Basit_Murattal_192kbps',
    'ar.abdurrahmaansudais': 'Abdurrahmaan_As-Sudais_192kbps',
    'ar.mahermuaiqly': 'MaherAlMuaiqly128kbps'
  };

  const SPEEDS = [0.75, 1, 1.25];
  const AUDIO_CACHE = 'noor-audio-v1';
  const MAX_AUDIO_CACHE_BYTES = 250 * 1024 * 1024;
  const MAX_AUDIO_CACHE_FILES = 2500;
  let playGen = 0;
  const ALIGN_DB = 'noor-align-db';
  const ALIGN_STORE = 'alignments';
  const ALIGN_FALLBACK_CDN = 'https://hossamaldeenhassan.github.io/quran/data/align/';

  const state = {
    active: false,
    playing: false,
    loading: false,
    errorMsg: '',
    surah: 1,
    ayah: 1,
    ayahCount: 7,
    surahName: 'سُورَةُ ٱلْفَاتِحَةِ',
    repeat: false,
    repeatMode: 1,
    repeatLeft: 0,
    speedIdx: 1,
    drawerOpen: false,
    rangeActive: false,
    rangeStart: 1,
    rangeEnd: 7,
    sleepSec: 0,
    dlProgress: ''
  };

  let elAudio = null;
  let bound = false;
  let sleepInterval = null;
  let loadTimer = null;
  let wordTimer = null;
  let downloadingKey = '';
  let currentSegments = null;
  const alignMem = {};
  const alignFileMem = {};

  function clearLoadTimeout() {
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
  }

  function startLoadTimeout() {
    clearLoadTimeout();
    loadTimer = setTimeout(function () {
      if (state.loading || (elAudio && elAudio.readyState < 3 && state.active && !elAudio.paused)) {
        onAudioFail('انتهت مهلة تحميل التلاوة — تحقق من الاتصال بالإنترنت.');
      }
    }, 5000);
  }

  function clearWordHighlights() {
    document.querySelectorAll('.w-active').forEach(function (el) {
      el.classList.remove('w-active');
    });
  }

  function stopWordSync() {
    if (wordTimer) {
      clearInterval(wordTimer);
      wordTimer = null;
    }
    clearWordHighlights();
  }

  function syncWordHighlight() {
    if (!elAudio || !currentSegments || !currentSegments.length || !state.playing) return;
    const ayahEl = document.getElementById('ayah-' + state.surah + '-' + state.ayah);
    if (!ayahEl) return;
    const domCount = ayahEl.querySelectorAll('.w').length;
    let maxEnd = 0;
    for (let k = 0; k < currentSegments.length; k++) {
      if (currentSegments[k][1] > maxEnd) maxEnd = currentSegments[k][1];
    }
    if (!domCount || maxEnd !== domCount) {
      clearWordHighlights();
      return;
    }
    const ms = Math.round(elAudio.currentTime * 1000);
    let seg = null;
    for (let i = 0; i < currentSegments.length; i++) {
      const s = currentSegments[i];
      if (ms >= s[2] && ms <= s[3]) {
        seg = s;
        break;
      }
    }
    clearWordHighlights();
    if (!seg) return;
    const startW = seg[0];
    const endW = seg[1];
    for (let w = startW; w < endW; w++) {
      const span = ayahEl.querySelector('.w[data-w="' + w + '"]');
      if (span) span.classList.add('w-active');
    }
  }

  function startWordSync() {
    if (wordTimer) clearInterval(wordTimer);
    if (!currentSegments || !currentSegments.length) return;
    wordTimer = setInterval(syncWordHighlight, 60);
    syncWordHighlight();
  }

  function openAlignDb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(ALIGN_DB, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(ALIGN_STORE)) {
          db.createObjectStore(ALIGN_STORE);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function alignIdbGet(key) {
    try {
      const db = await openAlignDb();
      return await new Promise(function (resolve, reject) {
        const tx = db.transaction(ALIGN_STORE, 'readonly');
        const req = tx.objectStore(ALIGN_STORE).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    } catch (e) {
      return null;
    }
  }

  async function alignIdbSet(key, val) {
    try {
      const db = await openAlignDb();
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(ALIGN_STORE, 'readwrite');
        tx.objectStore(ALIGN_STORE).put(val, key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    } catch (e) {}
  }

  async function loadAlignmentForSurah(reciter, surahNum) {
    if (!ALIGN_RECITERS[reciter]) return null;
    const key = reciter + ':' + surahNum;
    if (alignMem[key]) return alignMem[key];

    const fromIdb = await alignIdbGet(key);
    if (fromIdb) {
      alignMem[key] = fromIdb;
      return fromIdb;
    }

    if (alignFileMem[reciter]) {
      const m = alignFileMem[reciter][String(surahNum)] || null;
      if (m) {
        alignMem[key] = m;
        alignIdbSet(key, m);
      }
      return m;
    }

    let data = null;
    try {
      const r1 = await fetch('./data/align/' + reciter + '.json');
      if (r1.ok) data = await r1.json();
    } catch (e) {}

    if (!data && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        const r2 = await fetch(ALIGN_FALLBACK_CDN + reciter + '.json');
        if (r2.ok) data = await r2.json();
      } catch (e) {}
    }

    if (!data) return null;
    alignFileMem[reciter] = data;
    const surahMap = data[String(surahNum)] || null;
    if (surahMap) {
      alignMem[key] = surahMap;
      alignIdbSet(key, surahMap);
    }
    return surahMap;
  }

  function ensureAudioEl() {
    if (!elAudio) elAudio = document.getElementById('quran-audio');
    if (elAudio && !bound) {
      bound = true;
      elAudio.addEventListener('canplay', function () {
        clearLoadTimeout();
        state.loading = false;
      });
      elAudio.addEventListener('playing', function () {
        clearLoadTimeout();
        state.loading = false;
        state.playing = true;
        state.errorMsg = '';
        renderBar();
        syncMediaSession();
        startWordSync();
      });
      elAudio.addEventListener('play', function () {
        state.playing = true;
        renderBar();
        syncMediaSession();
      });
      elAudio.addEventListener('pause', function () {
        clearLoadTimeout();
        state.playing = false;
        state.loading = false;
        stopWordSync();
        renderBar();
        syncMediaSession();
      });
      elAudio.addEventListener('timeupdate', syncWordHighlight);
      elAudio.addEventListener('stalled', function () {
        if (state.active && !elAudio.paused) startLoadTimeout();
      });
      elAudio.addEventListener('ended', function () {
        clearLoadTimeout();
        stopWordSync();
        if (state.repeat) {
          elAudio.currentTime = 0;
          elAudio.play().catch(function () { onAudioFail(); });
        } else if (state.repeatLeft > 0) {
          state.repeatLeft -= 1;
          renderBar();
          elAudio.currentTime = 0;
          elAudio.play().catch(function () { onAudioFail(); });
        } else if (state.rangeActive) {
          state.repeatMode = 1;
          const rStart = Math.max(1, Math.min(state.ayahCount, state.rangeStart));
          const rEnd = Math.max(rStart, Math.min(state.ayahCount, state.rangeEnd));
          if (state.ayah >= rEnd || state.ayah < rStart) {
            play(state.surah, rStart, true);
          } else {
            play(state.surah, state.ayah + 1, true);
          }
        } else if (state.ayah < state.ayahCount) {
          state.repeatMode = 1;
          play(state.surah, state.ayah + 1, true);
        } else {
          state.repeatMode = 1;
          state.playing = false;
          renderBar();
        }
      });
      elAudio.addEventListener('error', function () {
        onAudioFail('تعذّر تشغيل التلاوة — تحقق من الاتصال بالإنترنت.');
      });
    }
    return elAudio;
  }

  function onAudioFail(msg) {
    clearLoadTimeout();
    stopWordSync();
    if (!state.active) return;
    if (elAudio) {
      try { elAudio.pause(); } catch (e) {}
    }
    state.playing = false;
    state.loading = false;
    state.errorMsg = msg || 'تعذّر تحميل التلاوة — تأكد من الاتصال بالإنترنت.';
    renderBar();
    window.NoorApp.toast(state.errorMsg);
  }

  function normalizeReciter(rec) {
    if (RECITERS[rec]) return rec;
    if (LEGACY_MAP[rec]) return LEGACY_MAP[rec];
    return 'Alafasy_128kbps';
  }

  function buildUrl(reciter, surah, ayah) {
    const s3 = String(surah).padStart(3, '0');
    const a3 = String(ayah).padStart(3, '0');
    return 'https://everyayah.com/data/' + reciter + '/' + s3 + a3 + '.mp3';
  }

  async function isUrlCached(url) {
    try {
      if (typeof caches === 'undefined') return false;
      const cache = await caches.open(AUDIO_CACHE);
      const hit = await cache.match(url);
      return !!hit;
    } catch (e) {
      return false;
    }
  }

  function isSurahDownloaded(surahNum) {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const rec = normalizeReciter(S.rec);
    return !!(S.dlAudio && S.dlAudio[rec + ':' + surahNum]);
  }

  let nativeMediaBound = false;

  function bindNativeMediaListener() {
    if (nativeMediaBound) return;
    try {
      const cap = window.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.QuranMedia && cap.Plugins.QuranMedia.addListener) {
        nativeMediaBound = true;
        cap.Plugins.QuranMedia.addListener('mediaAction', function (ev) {
          const act = ev && ev.action ? ev.action : '';
          if (act === 'play') {
            if (state.active) retry();
          } else if (act === 'pause') {
            const a = ensureAudioEl();
            if (a && !a.paused) a.pause();
          } else if (act === 'toggle') {
            togglePlay();
          } else if (act === 'next') {
            nextAyah();
          } else if (act === 'prev') {
            prevAyah();
          } else if (act === 'stop') {
            stop();
          }
        });
      }
    } catch (e) {}
  }

  function syncMediaSession() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const rec = normalizeReciter(S.rec);
    const recName = (RECITERS[rec] && RECITERS[rec].name) ? RECITERS[rec].name : 'نور الإسلام';
    const N = window.NoorApp && window.NoorApp.N ? window.NoorApp.N : String;
    const title = state.active ? (state.surahName + ' · الآية ' + N(state.ayah)) : 'القرآن الكريم';

    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && navigator.mediaSession) {
        if (state.active && typeof window.MediaMetadata === 'function') {
          navigator.mediaSession.metadata = new window.MediaMetadata({
            title: title,
            artist: recName,
            album: 'نور الإسلام'
          });
        }
        navigator.mediaSession.playbackState = state.active ? (state.playing ? 'playing' : 'paused') : 'none';
        navigator.mediaSession.setActionHandler('play', function () { if (state.active) retry(); });
        navigator.mediaSession.setActionHandler('pause', function () {
          const a = ensureAudioEl();
          if (a && !a.paused) a.pause();
        });
        navigator.mediaSession.setActionHandler('previoustrack', function () { prevAyah(); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { nextAyah(); });
        navigator.mediaSession.setActionHandler('stop', function () { stop(); });
      }
    } catch (e) {}

    try {
      const cap = window.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.QuranMedia) {
        bindNativeMediaListener();
        if (state.active) {
          cap.Plugins.QuranMedia.updateState({
            title: title,
            artist: recName,
            playing: !!state.playing
          });
        } else {
          cap.Plugins.QuranMedia.stopService();
        }
      }
    } catch (e) {}
  }

  async function syncDownloadedFlags(keysInput) {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    if (!S.dlAudio || typeof S.dlAudio !== 'object') S.dlAudio = {};
    if (typeof caches === 'undefined') return S.dlAudio;

    try {
      let keys = keysInput;
      if (!keys) {
        const cache = await caches.open(AUDIO_CACHE);
        keys = await cache.keys();
      }
      const counts = {};
      for (let i = 0; i < keys.length; i++) {
        const req = keys[i];
        const url = typeof req === 'string' ? req : (req && req.url ? req.url : '');
        const m = url.match(/\/([^\/]+)\/(\d{3})(\d{3})\.mp3(?:$|\?)/);
        if (!m) continue;
        const k = m[1] + ':' + Number(m[2]);
        counts[k] = (counts[k] || 0) + 1;
      }
      let changed = false;
      Object.keys(S.dlAudio).forEach(function (k) {
        if (!counts[k]) {
          delete S.dlAudio[k];
          changed = true;
        }
      });
      if (changed && window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
    } catch (e) {}
    return S.dlAudio;
  }

  async function getAudioCacheStats() {
    const out = { fileCount: 0, estBytes: 0, surahs: [], maxBytes: MAX_AUDIO_CACHE_BYTES, maxFiles: MAX_AUDIO_CACHE_FILES };
    if (typeof caches === 'undefined') return out;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const keys = await cache.keys();
      out.fileCount = keys.length;
      if (!keys.length) {
        await syncDownloadedFlags([]);
        return out;
      }

      const bySurah = {};
      for (let i = 0; i < keys.length; i++) {
        const url = keys[i] && keys[i].url ? keys[i].url : '';
        const m = url.match(/\/([^\/]+)\/(\d{3})(\d{3})\.mp3(?:$|\?)/);
        if (!m) continue;
        const rec = m[1];
        const sNum = Number(m[2]);
        const sk = rec + ':' + sNum;
        if (!bySurah[sk]) bySurah[sk] = { key: sk, reciter: rec, surah: sNum, files: 0 };
        bySurah[sk].files++;
      }

      // Sample up to 6 cached responses to estimate average MP3 size safely without blocking UI
      let sampleBytes = 0;
      let sampleCount = 0;
      const sampleLimit = Math.min(6, keys.length);
      for (let j = 0; j < sampleLimit; j++) {
        try {
          const resp = await cache.match(keys[j]);
          if (resp) {
            const cl = Number(resp.headers && resp.headers.get ? resp.headers.get('content-length') : 0);
            if (cl > 0) {
              sampleBytes += cl;
              sampleCount++;
            } else if (resp.clone) {
              const buf = await resp.clone().arrayBuffer();
              if (buf && buf.byteLength) {
                sampleBytes += buf.byteLength;
                sampleCount++;
              }
            }
          }
        } catch (e) {}
      }
      const avgSize = sampleCount ? Math.round(sampleBytes / sampleCount) : (48 * 1024);
      out.estBytes = out.fileCount * avgSize;
      out.surahs = Object.keys(bySurah).map(function (k) {
        const it = bySurah[k];
        it.estBytes = it.files * avgSize;
        return it;
      }).sort(function (a, b) {
        return a.surah !== b.surah ? (a.surah - b.surah) : a.reciter.localeCompare(b.reciter);
      });

      await syncDownloadedFlags(keys);
    } catch (e) {}
    return out;
  }

  async function deleteSurahDownload(reciter, surahNum) {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const rec = normalizeReciter(reciter || S.rec);
    const sNum = Number(surahNum) || 0;
    if (!sNum || typeof caches === 'undefined') return 0;
    let deleted = 0;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const keys = await cache.keys();
      const s3 = String(sNum).padStart(3, '0');
      const prefix = '/' + rec + '/' + s3;
      for (let i = 0; i < keys.length; i++) {
        const u = keys[i] && keys[i].url ? keys[i].url : '';
        if (u.indexOf(prefix) !== -1) {
          await cache.delete(keys[i]);
          deleted++;
        }
      }
      if (S.dlAudio && S.dlAudio[rec + ':' + sNum]) {
        delete S.dlAudio[rec + ':' + sNum];
        if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
      }
      if (state.active && state.surah === sNum) renderBar();
      const readerBtn = document.getElementById('dl-surah-btn');
      if (readerBtn && Number(readerBtn.getAttribute('data-surah') || state.surah) === sNum && window.NoorApp && window.NoorApp.icon) {
        readerBtn.classList.remove('active');
        readerBtn.innerHTML = window.NoorApp.icon('download', 18) + ' نزّل السورة';
      }
    } catch (e) {}
    return deleted;
  }

  async function clearAllAudioCache() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    try {
      if (typeof caches !== 'undefined') await caches.delete(AUDIO_CACHE);
    } catch (e) {}
    S.dlAudio = {};
    if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
    const readerBtn = document.getElementById('dl-surah-btn');
    if (readerBtn && window.NoorApp && window.NoorApp.icon) {
      readerBtn.classList.remove('active');
      readerBtn.innerHTML = window.NoorApp.icon('download', 18) + ' نزّل السورة';
    }
    if (state.active) renderBar();
    return true;
  }

  async function downloadSurah(surahNum, btnEl) {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const rec = normalizeReciter(S.rec);
    const key = rec + ':' + surahNum;
    if (downloadingKey === key) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      window.NoorApp.toast('تنزيل التلاوات يحتاج إلى اتصال بالإنترنت.');
      return;
    }

    const curStats = await getAudioCacheStats();
    if (curStats.fileCount >= MAX_AUDIO_CACHE_FILES || curStats.estBytes >= MAX_AUDIO_CACHE_BYTES) {
      window.NoorApp.toast('بلغت ذاكرة التلاوات الحد الأقصى (250 ميجابايت) — احذف بعض السور من الإعدادات أولًا');
      return;
    }

    const data = await window.NoorQuran.loadQuran();
    const s = data.surahs[Number(surahNum) - 1];
    if (!s) return;

    downloadingKey = key;
    const total = s.ayahCount;
    let done = 0;

    function updateDlLabel(txt, active) {
      state.dlProgress = txt;
      const readerBtn = btnEl || document.getElementById('dl-surah-btn');
      if (readerBtn) {
        readerBtn.classList.toggle('active', !!active);
        readerBtn.innerHTML = ic(active ? 'check' : 'download', 18) + ' ' + txt;
      }
      renderBar();
    }

    updateDlLabel('جاري التنزيل 0/' + N(total) + '…', false);

    try {
      if (typeof caches === 'undefined') throw new Error('Cache API unavailable');
      const cache = await caches.open(AUDIO_CACHE);

      // Also pre-fetch alignment timing if available for this reciter
      loadAlignmentForSurah(rec, s.number).catch(function () {});

      const batchSize = 4;
      for (let start = 1; start <= total; start += batchSize) {
        const tasks = [];
        for (let a = start; a < start + batchSize && a <= total; a++) {
          tasks.push((async function (ayahNum) {
            const url = buildUrl(rec, s.number, ayahNum);
            const hit = await cache.match(url);
            if (!hit) {
              const resp = await fetch(url);
              if (!resp.ok) throw new Error('HTTP ' + resp.status);
              await cache.put(url, resp);
            }
            done++;
          })(a));
        }
        await Promise.all(tasks);
        updateDlLabel('جاري التنزيل ' + N(done) + '/' + N(total) + '…', false);
      }

      if (!S.dlAudio || typeof S.dlAudio !== 'object') S.dlAudio = {};
      S.dlAudio[key] = true;
      window.NoorApp.sv();
      downloadingKey = '';
      state.dlProgress = '';
      updateDlLabel('متاحة أوفلاين ✓', true);
      window.NoorApp.toast('تم تنزيل السورة للاستماع دون إنترنت ✓');
    } catch (e) {
      downloadingKey = '';
      state.dlProgress = '';
      updateDlLabel('نزّل السورة', false);
      window.NoorApp.toast('تعذّر إكمال التنزيل — تحقق من الاتصال بالإنترنت.');
    }
  }

  function highlightCurrent() {
    document.querySelectorAll('.playing').forEach(function (el) { el.classList.remove('playing'); });
    clearWordHighlights();
    if (!state.active) return;
    const target = document.getElementById('ayah-' + state.surah + '-' + state.ayah);
    if (target) {
      target.classList.add('playing');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function play(surahNum, ayahNum, keepRepeat) {
    const audio = ensureAudioEl();
    if (!audio) return;
    const myGen = ++playGen;
    if (!keepRepeat) {
      state.repeatMode = 1;
      state.repeat = false;
      state.repeatLeft = 0;
    }
    const S = window.NoorApp.S;
    S.rec = normalizeReciter(S.rec);
    const activeRec = S.rec;

    const data = await window.NoorQuran.loadQuran();
    if (myGen !== playGen) return;
    const s = data.surahs[Number(surahNum) - 1];
    if (!s) return;
    const aNum = Math.max(1, Math.min(s.ayahCount, Number(ayahNum) || 1));

    const surahChanged = state.surah !== s.number;
    state.active = true;
    state.surah = s.number;
    state.ayah = aNum;
    state.ayahCount = s.ayahCount;
    state.surahName = s.name;
    state.errorMsg = '';
    if (surahChanged) {
      state.rangeStart = 1;
      state.rangeEnd = s.ayahCount;
      state.rangeActive = false;
    }

    S.last = s.number + '-' + aNum;
    window.NoorApp.sv();

    const url = buildUrl(activeRec, s.number, aNum);
    const cached = await isUrlCached(url);
    if (myGen !== playGen) return;
    if (!cached && typeof navigator !== 'undefined' && navigator.onLine === false) {
      clearLoadTimeout();
      stopWordSync();
      state.playing = false;
      state.loading = false;
      state.errorMsg = 'التلاوة تحتاج إلى إنترنت. القراءة والتفسير يعملان دون إنترنت.';
      renderBar();
      highlightCurrent();
      window.NoorApp.toast(state.errorMsg);
      return;
    }

    currentSegments = null;
    loadAlignmentForSurah(activeRec, s.number).then(function (map) {
      if (myGen !== playGen) return;
      if (map && state.surah === s.number && state.ayah === aNum) {
        currentSegments = map[String(aNum)] || null;
        if (state.playing) startWordSync();
      }
    }).catch(function () {});

    if (audio.src !== url) audio.src = url;
    audio.volume = S.vol !== undefined && S.vol !== null ? S.vol : 1;
    audio.playbackRate = SPEEDS[state.speedIdx];
    state.loading = true;
    startLoadTimeout();

    renderBar();
    highlightCurrent();

    try {
      await audio.play();
      if (myGen !== playGen) return;
      clearLoadTimeout();
      state.loading = false;
      state.playing = true;
      renderBar();
      startWordSync();
    } catch (e) {
      if (myGen !== playGen) return;
      onAudioFail('تعذّر تشغيل التلاوة — تحقق من الاتصال بالإنترنت.');
    }
  }

  function retry() {
    if (!state.active) return;
    play(state.surah, state.ayah);
  }

  function togglePlay() {
    const audio = ensureAudioEl();
    if (!audio || !state.active) return;
    if (audio.paused) {
      retry();
    } else {
      audio.pause();
    }
  }

  function prevAyah() {
    if (!state.active) return;
    if (state.ayah > 1) play(state.surah, state.ayah - 1);
  }

  function nextAyah() {
    if (!state.active) return;
    if (state.ayah < state.ayahCount) play(state.surah, state.ayah + 1);
  }

  function toggleRepeat() {
    state.repeat = !state.repeat;
    if (state.repeat) {
      state.rangeActive = false;
      state.repeatMode = 'inf';
      state.repeatLeft = 0;
    } else {
      state.repeatMode = 1;
      state.repeatLeft = 0;
    }
    renderBar();
    window.NoorApp.toast(state.repeat ? 'تم تفعيل تكرار الآية الحالية' : 'تم إيقاف التكرار');
  }

  function cycleSpeed() {
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    if (elAudio) elAudio.playbackRate = SPEEDS[state.speedIdx];
    renderBar();
  }

  function setReciter(rec) {
    const S = window.NoorApp.S;
    S.rec = normalizeReciter(rec);
    window.NoorApp.sv();
    if (state.active) {
      play(state.surah, state.ayah);
    } else {
      playGen++;
    }
  }

  function toggleDrawer() {
    state.drawerOpen = !state.drawerOpen;
    renderBar();
  }

  function setSleepTimer(minutes) {
    if (sleepInterval) {
      clearInterval(sleepInterval);
      sleepInterval = null;
    }
    const mins = Number(minutes) || 0;
    state.sleepSec = mins * 60;
    if (mins > 0) {
      sleepInterval = setInterval(function () {
        if (state.sleepSec <= 1) {
          clearInterval(sleepInterval);
          sleepInterval = null;
          state.sleepSec = 0;
          if (elAudio && !elAudio.paused) elAudio.pause();
          window.NoorApp.toast('توقفت التلاوة بانتهاء مؤقت النوم');
          renderBar();
          return;
        }
        state.sleepSec--;
        const badge = document.getElementById('sleep-rem');
        if (badge) badge.textContent = formatSleepRem();
      }, 1000);
      window.NoorApp.toast('تم ضبط مؤقت النوم على ' + window.NoorApp.N(mins) + ' دقيقة');
    } else {
      window.NoorApp.toast('تم إلغاء مؤقت النوم');
    }
    renderBar();
  }

  function formatSleepRem() {
    const m = Math.floor(state.sleepSec / 60);
    const s = state.sleepSec % 60;
    return window.NoorApp.N(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
  }

  function toggleRangeLoop() {
    const startEl = document.getElementById('hifz-start');
    const endEl = document.getElementById('hifz-end');
    const a1 = Math.max(1, Math.min(state.ayahCount, Number(startEl ? startEl.value : state.rangeStart) || 1));
    const a2 = Math.max(a1, Math.min(state.ayahCount, Number(endEl ? endEl.value : state.rangeEnd) || state.ayahCount));
    state.rangeStart = a1;
    state.rangeEnd = a2;
    state.rangeActive = !state.rangeActive;
    if (state.rangeActive) {
      state.repeat = false;
      state.repeatMode = 1;
      state.repeatLeft = 0;
      window.NoorApp.toast('تكرار الحفظ من الآية ' + window.NoorApp.N(a1) + ' إلى ' + window.NoorApp.N(a2));
      if (state.ayah < a1 || state.ayah > a2) {
        play(state.surah, a1);
        return;
      }
    } else {
      window.NoorApp.toast('تم إيقاف تكرار الحفظ');
    }
    renderBar();
  }

  function stop() {
    playGen++;
    const audio = ensureAudioEl();
    clearLoadTimeout();
    stopWordSync();
    state.active = false;
    state.playing = false;
    state.loading = false;
    state.errorMsg = '';
    state.drawerOpen = false;
    state.rangeActive = false;
    state.repeat = false;
    state.repeatMode = 1;
    state.repeatLeft = 0;
    currentSegments = null;
    if (sleepInterval) {
      clearInterval(sleepInterval);
      sleepInterval = null;
    }
    state.sleepSec = 0;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    highlightCurrent();
    renderBar();
    syncMediaSession();
  }

  function renderBar() {
    const bar = document.getElementById('audio-bar');
    if (!bar) return;
    if (!state.active) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const rec = normalizeReciter(S.rec);
    const speed = SPEEDS[state.speedIdx];
    const isDl = isSurahDownloaded(state.surah);
    bar.classList.remove('hidden');

    const errorHtml = state.errorMsg
      ? '<div class="audio-error" role="alert">' +
          '<span>' + ic('alert', 16) + ' ' + state.errorMsg + '</span>' +
          '<button class="btn-mini on" type="button" onclick="NoorAudio.retry()">' + ic('refresh', 16) + ' حاول تاني</button>' +
        '</div>'
      : '';

    const extraHtml = state.drawerOpen
      ? '<div class="audio-extra">' +
          '<div class="row">' +
            '<span style="font-size:0.88rem">' + ic('repeat', 16) + ' تكرار للحفظ: من آية ' +
              '<input id="hifz-start" type="number" min="1" max="' + state.ayahCount + '" value="' + state.rangeStart + '" aria-label="من آية" style="width:72px"> ' +
              'إلى آية <input id="hifz-end" type="number" min="1" max="' + state.ayahCount + '" value="' + state.rangeEnd + '" aria-label="إلى آية" style="width:72px">' +
            '</span>' +
            '<button class="btn-mini ' + (state.rangeActive ? 'on' : '') + '" type="button" onclick="NoorAudio.toggleRangeLoop()">' + (state.rangeActive ? 'إيقاف التكرار' : 'تفعيل التكرار') + '</button>' +
          '</div>' +
          '<div class="row">' +
            '<span style="font-size:0.88rem">' + ic('timer', 16) + ' مؤقت النوم: ' + (state.sleepSec > 0 ? '<b id="sleep-rem">' + formatSleepRem() + '</b>' : 'موقوف') + '</span>' +
            '<div class="actions-row" style="margin-top:0">' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(15)">15 د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(30)">30 د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(60)">60 د</button>' +
              '<button class="btn-mini" type="button" onclick="NoorAudio.setSleepTimer(0)">إيقاف</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    bar.innerHTML =
      '<div class="audio-main">' +
        '<div class="row" style="gap:6px">' +
          '<strong class="quran-text" translate="no" style="font-size:1rem;line-height:1.3;color:#f4d97a">' + state.surahName + '</strong>' +
          '<span style="font-size:0.86rem">آية ' + N(state.ayah) + '/' + N(state.ayahCount) + '</span>' +
          (state.repeat ? '<span class="badge">تكرار مستمر</span>' : (state.repeatLeft > 0 ? '<span class="badge">متبقي ' + N(state.repeatLeft) + '</span>' : '')) +
          (state.sleepSec > 0 && !state.drawerOpen ? '<span id="sleep-rem" class="badge">' + formatSleepRem() + '</span>' : '') +
        '</div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn-mini" type="button" aria-label="الآية السابقة" onclick="NoorAudio.prevAyah()">' + ic('skipPrev', 18) + '</button>' +
          '<button class="btn-mini on" type="button" aria-label="' + (state.playing ? 'إيقاف مؤقت' : 'تشغيل') + '" onclick="NoorAudio.togglePlay()">' + (state.playing ? ic('pause', 18) : ic('play', 18)) + '</button>' +
          '<button class="btn-mini" type="button" aria-label="الآية التالية" onclick="NoorAudio.nextAyah()">' + ic('skipNext', 18) + '</button>' +
          '<button class="btn-mini ' + (state.repeat ? 'on' : '') + '" type="button" aria-label="تكرار الآية" aria-pressed="' + state.repeat + '" onclick="NoorAudio.toggleRepeat()">' + ic('repeat', 17) + ' <span>تكرار</span></button>' +
          '<button class="btn-mini" type="button" aria-label="سرعة التلاوة" onclick="NoorAudio.cycleSpeed()">' + speed + 'x</button>' +
          '<button class="btn-mini ' + (isDl ? 'on' : '') + '" type="button" onclick="NoorAudio.downloadSurah(' + state.surah + ')">' + ic(isDl ? 'check' : 'download', 17) + ' <span>' + (state.dlProgress || (isDl ? 'متاحة أوفلاين ✓' : 'نزّل السورة')) + '</span></button>' +
          '<button class="btn-mini ' + (state.drawerOpen || state.rangeActive || state.sleepSec > 0 ? 'on' : '') + '" type="button" onclick="NoorAudio.toggleDrawer()">' + ic('timer', 17) + ' <span>الحفظ والمؤقت</span></button>' +
          '<select aria-label="تغيير القارئ" style="max-width:155px" onchange="NoorAudio.setReciter(this.value)">' +
            Object.entries(RECITERS).map(function (kv) {
              return '<option value="' + kv[0] + '" ' + (kv[0] === rec ? 'selected' : '') + '>' + kv[1].name + '</option>';
            }).join('') +
          '</select>' +
          '<button class="btn-mini" type="button" aria-label="إغلاق المشغل" onclick="NoorAudio.stop()">' + ic('close', 18) + '</button>' +
        '</div>' +
      '</div>' +
      errorHtml +
      extraHtml;
  }

  window.addEventListener('keydown', function (e) {
    const active = document.activeElement;
    const tag = active ? active.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const modal = document.getElementById('modal-root');
    if (modal && !modal.classList.contains('hidden')) return;
    if (!state.active) return;

    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      nextAyah();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      prevAyah();
    }
  });

  function playWithRepeat(surahNum, ayahNum, mode) {
    if (mode === 'inf' || mode === Infinity) {
      state.repeatMode = 'inf';
      state.repeat = true;
      state.repeatLeft = 0;
      window.NoorApp.toast('تكرار الآية مستمر للحفظ');
    } else if (mode === 3 || mode === 5) {
      state.repeatMode = mode;
      state.repeat = false;
      state.repeatLeft = mode - 1;
      window.NoorApp.toast('تكرار الآية ' + window.NoorApp.N(mode) + ' مرات');
    } else {
      state.repeatMode = 1;
      state.repeat = false;
      state.repeatLeft = 0;
      window.NoorApp.toast('تشغيل الآية مرة واحدة');
    }
    return play(surahNum, ayahNum, true);
  }

  function getRepeatMode() {
    if (state.repeat) return 'inf';
    if (state.repeatLeft > 0 && (state.repeatMode === 3 || state.repeatMode === 5)) return state.repeatMode;
    return 1;
  }

  window.NoorAudio = {
    RECITERS: RECITERS,
    ALIGN_RECITERS: ALIGN_RECITERS,
    normalizeReciter: normalizeReciter,
    buildUrl: buildUrl,
    isSurahDownloaded: isSurahDownloaded,
    downloadSurah: downloadSurah,
    getAudioCacheStats: getAudioCacheStats,
    syncDownloadedFlags: syncDownloadedFlags,
    deleteSurahDownload: deleteSurahDownload,
    clearAllAudioCache: clearAllAudioCache,
    play: play,
    playWithRepeat: playWithRepeat,
    getRepeatMode: getRepeatMode,
    retry: retry,
    togglePlay: togglePlay,
    prevAyah: prevAyah,
    nextAyah: nextAyah,
    toggleRepeat: toggleRepeat,
    cycleSpeed: cycleSpeed,
    setReciter: setReciter,
    toggleDrawer: toggleDrawer,
    setSleepTimer: setSleepTimer,
    toggleRangeLoop: toggleRangeLoop,
    stop: stop,
    highlightCurrent: highlightCurrent
  };
})();
