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
    repeatFor: '',
    speedIdx: 1,
    drawerOpen: false,
    rangeActive: false,
    rangeStart: 1,
    rangeEnd: 7,
    sleepSec: 0,
    dlProgress: '',
    queue: null,      // { items:[surah..], idx, name } تشغيل قائمة بالتتابع
    pausedForAdhan: false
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
  // Native foreground-service / audio-focus reconciliation state.
  // nativeServiceStopped: we explicitly stopped the Android service
  // (ended/stop/error/sleep timer); a late 'pause' event must not
  // resurrect a paused notification after that.
  let nativeServiceStopped = false;
  let resumeAfterFocusLoss = false;
  let pendingFocusResume = false;
  let pausedForFocusLoss = false;
  let ducked = false;
  let lastFlagRevalidateAt = 0;
  let lastDownloadCounts = {};
  let ayahCountMap = null;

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

  // Alignment anomaly guard: the bundled quran-align data contains
  // a few dozen malformed segments (end time before start time,
  // out-of-range word indices). Sanitize once per ayah: skip
  // non-numeric / time-inverted segments, clamp word ranges to
  // [0, maxEnd] with end >= start, so a bad segment can never
  // highlight the wrong words or throw.
  function sanitizeSegments(raw) {
    if (!Array.isArray(raw)) return null;
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const s = raw[i];
      if (!Array.isArray(s) || s.length < 4) continue;
      const w0 = Math.floor(Number(s[0]));
      const w1 = Math.floor(Number(s[1]));
      const t0 = Number(s[2]);
      const t1 = Number(s[3]);
      if (!Number.isFinite(w0) || !Number.isFinite(w1) ||
          !Number.isFinite(t0) || !Number.isFinite(t1)) continue;
      if (t1 < t0 || t0 < 0) continue;
      const start = Math.max(0, w0);
      const end = Math.max(start, w1);
      if (end === start) continue;
      out.push([start, end, t0, t1]);
    }
    return out.length ? out : null;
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
    // Segments index post-basmala words. With basmala separation ON
    // (default) the DOM matches exactly; with it OFF ayah 1 shows
    // the 4 basmala words too, so shift by 4. Any other mismatch:
    // no highlight rather than a wrong one.
    let wordOffset = 0;
    if (maxEnd === domCount) {
      wordOffset = 0;
    } else if (state.ayah === 1 && state.surah !== 1 && state.surah !== 9 &&
               maxEnd + 4 === domCount) {
      wordOffset = 4;
    } else {
      clearWordHighlights();
      return;
    }
    if (!domCount) {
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
    const startW = Math.max(0, Math.min(domCount, seg[0] + wordOffset));
    const endW = Math.max(startW, Math.min(domCount, seg[1] + wordOffset));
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
          state.repeatFor = '';
          const rStart = Math.max(1, Math.min(state.ayahCount, state.rangeStart));
          const rEnd = Math.max(rStart, Math.min(state.ayahCount, state.rangeEnd));
          if (state.ayah >= rEnd || state.ayah < rStart) {
            play(state.surah, rStart, true, true);
          } else {
            play(state.surah, state.ayah + 1, true, true);
          }
        } else if (state.ayah < state.ayahCount) {
          state.repeatMode = 1;
          state.repeatFor = '';
          play(state.surah, state.ayah + 1, true, true);
        } else if (state.queue && state.queue.idx < state.queue.items.length - 1) {
          state.repeatMode = 1;
          state.repeatFor = '';
          state.queue.idx += 1;
          play(state.queue.items[state.queue.idx], 1, true, true);
        } else {
          state.queue = null;
          // Last ayah finished: clear the playing notification and stop
          // the foreground service now, not after the pause grace period.
          state.repeatMode = 1;
          state.repeatFor = '';
          state.playing = false;
          state.loading = false;
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          renderBar();
          stopNativeService('ended');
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
    resumeAfterFocusLoss = false;
    pendingFocusResume = false;
    pausedForFocusLoss = false;
    restoreDuckVolume();
    if (!state.active) {
      stopNativeService('error-inactive');
      return;
    }
    state.playing = false;
    state.loading = false;
    state.errorMsg = msg || 'تعذّر تحميل التلاوة — تأكد من الاتصال بالإنترنت.';
    // Stop the foreground service/WakeLock and abandon audio focus
    // before pausing the element, so the resulting 'pause' event cannot
    // leave a paused notification behind after an error.
    stopNativeService('error');
    if (elAudio) {
      try { elAudio.pause(); } catch (e) {}
    }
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
    // The stored flag is only a claim: revalidate it against the actual
    // cache (throttled) so browser/OS eviction or a partial download
    // cannot keep showing "متاحة أوفلاين" for files that are not there.
    revalidateDownloadedFlags();
    return !!(S.dlAudio && S.dlAudio[rec + ':' + surahNum]);
  }

  function getDownloadStatus(surahNum, reciter) {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const rec = reciter ? resolveExactReciter(reciter) : normalizeReciter(S.rec);
    if (!rec) return { files: 0, expected: 0, complete: false };
    return lastDownloadCounts[rec + ':' + Number(surahNum)] || { files: 0, expected: 0, complete: false };
  }

  function revalidateDownloadedFlags(force) {
    const now = Date.now();
    if (!force && now - lastFlagRevalidateAt < 15000) return;
    lastFlagRevalidateAt = now;
    syncDownloadedFlags().catch(function () {});
  }

  // Exact reciter id for cache operations: a known legacy id maps to its
  // known successor, an unknown id stays itself (so deleting a legacy/
  // imported reciter's files can never fall back to deleting Alafasy),
  // and anything that is not a safe id is rejected outright.
  function resolveExactReciter(reciter) {
    if (!reciter || typeof reciter !== 'string') return null;
    if (RECITERS[reciter]) return reciter;
    if (LEGACY_MAP[reciter]) return LEGACY_MAP[reciter];
    if (/^[A-Za-z0-9._-]+$/.test(reciter)) return reciter;
    return null;
  }

  function baseVolume() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    return S.vol !== undefined && S.vol !== null ? S.vol : 1;
  }

  function applyDuckVolume() {
    ducked = true;
    if (elAudio) elAudio.volume = Math.max(0, Math.min(1, baseVolume() * 0.2));
  }

  function restoreDuckVolume() {
    if (!ducked) return;
    ducked = false;
    if (elAudio) elAudio.volume = baseVolume();
  }

  function nativeMediaPlugin() {
    try {
      const cap = window.Capacitor;
      if (cap && cap.Plugins && cap.Plugins.QuranMedia) return cap.Plugins.QuranMedia;
    } catch (e) {}
    return null;
  }

  function mediaTitleArtist() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const rec = normalizeReciter(S.rec);
    const recName = (RECITERS[rec] && RECITERS[rec].name) ? RECITERS[rec].name : 'نور الإسلام';
    const N = window.NoorApp && window.NoorApp.N ? window.NoorApp.N : String;
    return {
      title: state.active ? (state.surahName + ' · الآية ' + N(state.ayah)) : 'القرآن الكريم',
      artist: recName
    };
  }

  // Web limit, documented: browsers expose navigator.mediaSession only.
  // There is no web Audio Focus API, so on the web we cannot request
  // focus, duck for a call/other app, or guarantee background playback;
  // the browser/OS may pause us, and the resulting 'pause' event is what
  // reconciles state here. Native focus handling lives in
  // scripts/setup-android-audio.js (QuranMediaPlugin).
  function syncWebMediaSession() {
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && navigator.mediaSession) {
        const meta = mediaTitleArtist();
        if (state.active && typeof window.MediaMetadata === 'function') {
          navigator.mediaSession.metadata = new window.MediaMetadata({
            title: meta.title,
            artist: meta.artist,
            album: 'نور الإسلام'
          });
        }
        navigator.mediaSession.playbackState = state.active ? (state.playing ? 'playing' : 'paused') : 'none';
        navigator.mediaSession.setActionHandler('play', function () { if (state.active) retry(); });
        navigator.mediaSession.setActionHandler('pause', function () {
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          const a = ensureAudioEl();
          if (a && !a.paused) a.pause();
        });
        navigator.mediaSession.setActionHandler('previoustrack', function () { prevAyah(); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { nextAyah(); });
        navigator.mediaSession.setActionHandler('stop', function () { stop(); });
      }
    } catch (e) {}
  }

  function stopNativeService(reason) {
    nativeServiceStopped = true;
    pausedForFocusLoss = false;
    syncWebMediaSession();
    const plugin = nativeMediaPlugin();
    if (!plugin || !plugin.stopService) return;
    try {
      const r = plugin.stopService();
      if (r && r.catch) {
        r.catch(function (e) {
          console.error('[NoorAudio] stopService failed (' + reason + ')', e);
        });
      }
    } catch (e) {
      console.error('[NoorAudio] stopService threw (' + reason + ')', e);
    }
  }

  function onNativeStartDenied(result) {
    const reason = result && result.reason ? result.reason : 'unknown';
    console.error('[NoorAudio] native playback start denied:', reason, result && result.message ? result.message : '');
    if (!state.active) return;
    state.playing = false;
    state.loading = false;
    if (reason === 'audio-focus-delayed') {
      // A call/other audio is in progress; focusGain will retry.
      pendingFocusResume = true;
      state.errorMsg = 'بانتظار انتهاء المكالمة أو الصوت الآخر لبدء التلاوة…';
    } else if (reason === 'audio-focus-denied') {
      pendingFocusResume = false;
      state.errorMsg = 'تطبيق آخر يستخدم الصوت الآن — أوقفه ثم حاول التشغيل مرة أخرى.';
    } else {
      pendingFocusResume = false;
      state.errorMsg = 'تعذّر إبقاء التلاوة تعمل في الخلفية على هذا الجهاز — افتح التطبيق وحاول مرة أخرى.';
    }
    if (elAudio && !elAudio.paused) {
      try { elAudio.pause(); } catch (e) {}
    }
    renderBar();
    window.NoorApp.toast(state.errorMsg);
    // Reconcile the notification to "paused" (or no-op if the service
    // never started) instead of leaving a false "playing" state.
    syncMediaSession();
  }

  // Ask native side for audio focus + foreground service BEFORE the
  // element starts playing, so a denial never becomes audible playback
  // over a call or a false playing notification.
  async function ensureNativePlaying() {
    const plugin = nativeMediaPlugin();
    if (!plugin || !plugin.updateState) return true;
    bindNativeMediaListener();
    nativeServiceStopped = false;
    const meta = mediaTitleArtist();
    try {
      const result = await plugin.updateState({
        title: meta.title,
        artist: meta.artist,
        playing: true
      });
      if (result && result.ok === false) {
        onNativeStartDenied(result);
        return false;
      }
      return true;
    } catch (e) {
      console.error('[NoorAudio] updateState(playing) failed', e);
      onNativeStartDenied({ ok: false, reason: 'bridge-error', message: String(e && e.message || e) });
      return false;
    }
  }

  let nativeMediaBound = false;

  function bindNativeMediaListener() {
    if (nativeMediaBound) return;
    const plugin = nativeMediaPlugin();
    if (!plugin || !plugin.addListener) return;
    nativeMediaBound = true;
    plugin.addListener('mediaAction', function (ev) {
      const act = ev && ev.action ? ev.action : '';
      if (act === 'play') {
        if (state.active) retry();
      } else if (act === 'pause') {
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        pausedForFocusLoss = false;
        const a = ensureAudioEl();
        if (a && !a.paused) a.pause();
        else syncMediaSession();
      } else if (act === 'toggle') {
        togglePlay();
      } else if (act === 'next') {
        nextAyah();
      } else if (act === 'prev') {
        prevAyah();
      } else if (act === 'stop') {
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        stop();
      } else if (act === 'focusDuck') {
        if (state.active && state.playing) applyDuckVolume();
      } else if (act === 'focusGain') {
        restoreDuckVolume();
        pausedForFocusLoss = false;
        if (state.active && (resumeAfterFocusLoss || pendingFocusResume)) {
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          retry();
        }
      } else if (act === 'focusLossTransient') {
        // Call / adhan from another app / transient interruption:
        // pause and resume automatically when focus returns.
        if (state.active && elAudio && !elAudio.paused) {
          resumeAfterFocusLoss = true;
          pausedForFocusLoss = true;
          elAudio.pause();
        }
      } else if (act === 'focusLoss') {
        // Another app took audio permanently: pause, do not auto-resume.
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        pausedForFocusLoss = false;
        restoreDuckVolume();
        if (state.active && elAudio && !elAudio.paused) elAudio.pause();
        else syncMediaSession();
      } else if (act === 'fgsFailed') {
        console.error('[NoorAudio] foreground service failed to start; pausing playback');
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        if (state.active) {
          state.playing = false;
          state.loading = false;
          state.errorMsg = 'تعذّر إبقاء التلاوة تعمل في الخلفية على هذا الجهاز — افتح التطبيق وحاول مرة أخرى.';
          stopNativeService('fgs-failed');
          if (elAudio && !elAudio.paused) {
            try { elAudio.pause(); } catch (e) {}
          }
          renderBar();
          window.NoorApp.toast(state.errorMsg);
        }
      }
    });
  }

  function syncMediaSession() {
    syncWebMediaSession();
    const plugin = nativeMediaPlugin();
    if (!plugin) return;
    bindNativeMediaListener();
    if (!state.active) {
      stopNativeService('inactive');
      return;
    }
    const meta = mediaTitleArtist();
    if (state.playing) {
      nativeServiceStopped = false;
      try {
        const r = plugin.updateState({ title: meta.title, artist: meta.artist, playing: true });
        if (r && r.then) {
          r.then(function (result) {
            if (result && result.ok === false && state.playing) onNativeStartDenied(result);
          }).catch(function (e) {
            console.error('[NoorAudio] updateState(playing) rejected', e);
            if (state.playing) onNativeStartDenied({ ok: false, reason: 'bridge-error' });
          });
        }
      } catch (e) {
        console.error('[NoorAudio] updateState(playing) threw', e);
        onNativeStartDenied({ ok: false, reason: 'bridge-error' });
      }
    } else if (!nativeServiceStopped) {
      // Paused: native side releases the WakeLock immediately, abandons
      // focus (unless keepFocus for a transient-loss/delayed-gain wait),
      // and keeps the paused notification only for a bounded grace
      // period before stopping itself.
      try {
        const r = plugin.updateState({
          title: meta.title,
          artist: meta.artist,
          playing: false,
          keepFocus: !!(pausedForFocusLoss || pendingFocusResume)
        });
        if (r && r.catch) {
          r.catch(function (e) { console.error('[NoorAudio] updateState(paused) rejected', e); });
        }
      } catch (e) {
        console.error('[NoorAudio] updateState(paused) threw', e);
      }
    }
  }

  function parseAudioCacheUrl(url) {
    const m = String(url || '').match(/\/([^\/]+)\/(\d{3})(\d{3})\.mp3(?:$|\?)/);
    if (!m) return null;
    return { reciter: m[1], surah: Number(m[2]), ayah: Number(m[3]) };
  }

  async function loadAyahCountMap() {
    if (ayahCountMap) return ayahCountMap;
    try {
      if (window.NoorQuran && window.NoorQuran.loadQuran) {
        const data = await window.NoorQuran.loadQuran();
        if (data && data.surahs && data.surahs.length === 114) {
          const map = {};
          data.surahs.forEach(function (sur) { map[sur.number] = sur.ayahCount; });
          ayahCountMap = map;
          return map;
        }
      }
    } catch (e) {}
    return null;
  }

  // Distinct cached ayahs per reciter:surah (cache keys are unique URLs,
  // but count distinct ayah numbers so a stray file cannot fake a set).
  function countCachedBySurah(keys) {
    const sets = {};
    for (let i = 0; i < keys.length; i++) {
      const req = keys[i];
      const url = typeof req === 'string' ? req : (req && req.url ? req.url : '');
      const parsed = parseAudioCacheUrl(url);
      if (!parsed) continue;
      const k = parsed.reciter + ':' + parsed.surah;
      if (!sets[k]) sets[k] = {};
      sets[k][parsed.ayah] = true;
    }
    const counts = {};
    Object.keys(sets).forEach(function (k) {
      counts[k] = Object.keys(sets[k]).length;
    });
    return counts;
  }

  function refreshDownloadUi() {
    const readerBtn = document.getElementById('dl-surah-btn');
    if (readerBtn && window.NoorApp && window.NoorApp.icon) {
      const btnSurah = Number(readerBtn.getAttribute('data-surah') || 0);
      if (btnSurah) {
        const st = getDownloadStatus(btnSurah);
        const N = window.NoorApp.N || String;
        if (st.complete) {
          readerBtn.classList.add('active');
          readerBtn.innerHTML = window.NoorApp.icon('check', 18) + ' متاحة أوفلاين ✓';
        } else if (st.files > 0) {
          readerBtn.classList.remove('active');
          readerBtn.innerHTML = window.NoorApp.icon('download', 18) + ' منزّلة جزئيًا ' + N(st.files) + '/' + N(st.expected || st.files) + ' — أكمل التنزيل';
        } else {
          readerBtn.classList.remove('active');
          readerBtn.innerHTML = window.NoorApp.icon('download', 18) + ' نزّل السورة';
        }
      }
    }
    if (state.active) renderBar();
  }

  // The downloaded flag means "the complete ayah set is in the cache",
  // nothing less. Partial sets and evicted caches clear the flag; a
  // complete set found in cache sets it even if the flag was lost.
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
      const counts = countCachedBySurah(keys);
      const expectedMap = await loadAyahCountMap();
      const nextCounts = {};
      Object.keys(counts).forEach(function (k) {
        const surahNum = Number(k.split(':')[1]);
        const expected = expectedMap ? (expectedMap[surahNum] || 0) : 0;
        nextCounts[k] = {
          files: counts[k],
          expected: expected,
          complete: !!(expected && counts[k] >= expected)
        };
      });
      lastDownloadCounts = nextCounts;

      let changed = false;
      Object.keys(S.dlAudio).forEach(function (k) {
        const entry = nextCounts[k];
        if (!entry || !entry.files) {
          delete S.dlAudio[k];
          changed = true;
        } else if (expectedMap && !entry.complete) {
          delete S.dlAudio[k];
          changed = true;
        }
      });
      if (expectedMap) {
        Object.keys(nextCounts).forEach(function (k) {
          if (nextCounts[k].complete && !S.dlAudio[k]) {
            S.dlAudio[k] = true;
            changed = true;
          }
        });
      }
      if (changed) {
        if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
        refreshDownloadUi();
      }
    } catch (e) {
      console.error('[NoorAudio] syncDownloadedFlags failed', e);
    }
    return S.dlAudio;
  }

  async function getAudioCacheStats() {
    const out = {
      fileCount: 0, estBytes: 0, surahs: [],
      maxBytes: MAX_AUDIO_CACHE_BYTES, maxFiles: MAX_AUDIO_CACHE_FILES,
      sampleCount: 0, avgBytes: 0, estimateMethod: 'sample'
    };
    if (typeof caches === 'undefined') return out;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const keys = await cache.keys();
      out.fileCount = keys.length;
      if (!keys.length) {
        await syncDownloadedFlags([]);
        return out;
      }

      const counts = countCachedBySurah(keys);
      const expectedMap = await loadAyahCountMap();

      // Estimate only, labelled as such in the UI: sample up to 24
      // responses spread evenly across the whole cache (the first few
      // keys are usually one surah/reciter and bias the average), then
      // extrapolate. Exact per-file bytes are enforced during download.
      let sampleBytes = 0;
      let sampleCount = 0;
      const sampleTarget = Math.min(24, keys.length);
      const step = keys.length / sampleTarget;
      for (let j = 0; j < sampleTarget; j++) {
        const idx = Math.min(keys.length - 1, Math.floor(j * step));
        try {
          const resp = await cache.match(keys[idx]);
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
      out.sampleCount = sampleCount;
      out.avgBytes = avgSize;
      out.estBytes = out.fileCount * avgSize;
      out.surahs = Object.keys(counts).map(function (k) {
        const parts = k.split(':');
        const rec = parts[0];
        const sNum = Number(parts[1]);
        const expected = expectedMap ? (expectedMap[sNum] || 0) : 0;
        return {
          key: k,
          reciter: rec,
          surah: sNum,
          files: counts[k],
          expected: expected,
          complete: !!(expected && counts[k] >= expected),
          estBytes: counts[k] * avgSize
        };
      }).sort(function (a, b) {
        return a.surah !== b.surah ? (a.surah - b.surah) : a.reciter.localeCompare(b.reciter);
      });

      await syncDownloadedFlags(keys);
    } catch (e) {
      console.error('[NoorAudio] getAudioCacheStats failed', e);
    }
    return out;
  }

  function formatMb(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1);
  }

  // Bulk deletes always confirm first, with the (estimated) size shown.
  // If no confirm dialog is available we refuse rather than delete
  // silently.
  function confirmBulkDelete(message) {
    try {
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return !!window.confirm(message);
      }
    } catch (e) {}
    return false;
  }

  // Returns deleted file count, 0 if nothing was cached, -1 if the user
  // cancelled the confirmation.
  async function deleteSurahDownload(reciter, surahNum) {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    // Exact id only: an unknown reciter deletes its own files or
    // nothing, never Alafasy's (the old normalizeReciter fallback did).
    const rec = reciter ? resolveExactReciter(reciter) : normalizeReciter(S.rec);
    const sNum = Number(surahNum) || 0;
    if (!rec || !sNum || typeof caches === 'undefined') return 0;

    const stats = await getAudioCacheStats();
    const entry = (stats.surahs || []).filter(function (it) {
      return it.reciter === rec && it.surah === sNum;
    })[0];
    if (!entry || !entry.files) {
      if (S.dlAudio && S.dlAudio[rec + ':' + sNum]) {
        delete S.dlAudio[rec + ':' + sNum];
        if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
        refreshDownloadUi();
      }
      return 0;
    }

    const recName = (RECITERS[rec] && RECITERS[rec].name) ? RECITERS[rec].name : rec;
    const ok = confirmBulkDelete(
      'حذف تلاوة سورة ' + sNum + ' بصوت ' + recName + ' من الجهاز؟\n' +
      'الملفات: ' + entry.files + (entry.expected ? '/' + entry.expected : '') + ' آية · الحجم التقديري: ~' + formatMb(entry.estBytes) + ' MB (تقدير بالعينة)\n' +
      'يمكنك إعادة تنزيلها لاحقًا عند وجود إنترنت.'
    );
    if (!ok) return -1;

    let deleted = 0;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const keys = await cache.keys();
      for (let i = 0; i < keys.length; i++) {
        const parsed = parseAudioCacheUrl(keys[i] && keys[i].url ? keys[i].url : '');
        if (parsed && parsed.reciter === rec && parsed.surah === sNum) {
          await cache.delete(keys[i]);
          deleted++;
        }
      }
      if (S.dlAudio && S.dlAudio[rec + ':' + sNum]) {
        delete S.dlAudio[rec + ':' + sNum];
        if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
      }
      lastFlagRevalidateAt = 0;
      await syncDownloadedFlags();
      refreshDownloadUi();
    } catch (e) {
      console.error('[NoorAudio] deleteSurahDownload failed', e);
    }
    return deleted;
  }

  // Returns {cleared:true,...} or {cleared:false, reason:'empty'|'cancelled'}.
  async function clearAllAudioCache() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const stats = await getAudioCacheStats();
    if (!stats.fileCount) {
      S.dlAudio = {};
      if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
      refreshDownloadUi();
      return { cleared: false, reason: 'empty', files: 0, estBytes: 0 };
    }
    const ok = confirmBulkDelete(
      'مسح كل التلاوات المنزّلة من الجهاز؟\n' +
      'الملفات: ' + stats.fileCount + ' آية في ' + (stats.surahs ? stats.surahs.length : 0) + ' سورة/قارئ · الحجم التقديري: ~' + formatMb(stats.estBytes) + ' MB (تقدير بالعينة)\n' +
      'يمكنك إعادة تنزيلها لاحقًا عند وجود إنترنت.'
    );
    if (!ok) return { cleared: false, reason: 'cancelled', files: stats.fileCount, estBytes: stats.estBytes };
    try {
      if (typeof caches !== 'undefined') await caches.delete(AUDIO_CACHE);
    } catch (e) {
      console.error('[NoorAudio] clearAllAudioCache failed', e);
    }
    S.dlAudio = {};
    lastDownloadCounts = {};
    if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
    refreshDownloadUi();
    return { cleared: true, files: stats.fileCount, estBytes: stats.estBytes };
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

    const data = await window.NoorQuran.loadQuran();
    const s = data.surahs[Number(surahNum) - 1];
    if (!s) return;
    const total = s.ayahCount;

    function updateDlLabel(txt, active) {
      state.dlProgress = txt;
      const readerBtn = btnEl || document.getElementById('dl-surah-btn');
      if (readerBtn) {
        readerBtn.classList.toggle('active', !!active);
        readerBtn.innerHTML = ic(active ? 'check' : 'download', 18) + ' ' + txt;
      }
      renderBar();
    }

    // Revalidate first: an already-complete set needs no download, and
    // a partial set resumes from the ayahs already cached.
    const curStats = await getAudioCacheStats();
    const existing = (curStats.surahs || []).filter(function (it) { return it.key === key; })[0];
    if (existing && existing.complete) {
      updateDlLabel('متاحة أوفلاين ✓', true);
      window.NoorApp.toast('السورة منزّلة كاملة ومتاحة دون إنترنت ✓');
      return;
    }
    if (curStats.fileCount >= MAX_AUDIO_CACHE_FILES || curStats.estBytes >= MAX_AUDIO_CACHE_BYTES) {
      window.NoorApp.toast('بلغت ذاكرة التلاوات الحد الأقصى (250 ميجابايت) — احذف بعض السور من الإعدادات أولًا');
      return;
    }

    downloadingKey = key;
    let done = existing ? existing.files : 0;
    // Cap accounting during the download, not just before it: the
    // starting figure is the labelled sample estimate, every new file
    // then adds its exact byte length, reserved synchronously before
    // the async cache.put so parallel batches cannot overshoot.
    let projectedBytes = curStats.estBytes;
    let projectedFiles = curStats.fileCount;
    let firstError = null;

    updateDlLabel('جاري التنزيل ' + N(done) + '/' + N(total) + '…', false);

    try {
      if (typeof caches === 'undefined') throw new Error('Cache API unavailable');
      const cache = await caches.open(AUDIO_CACHE);

      // Also pre-fetch alignment timing if available for this reciter
      loadAlignmentForSurah(rec, s.number).catch(function () {});

      const batchSize = 4;
      for (let start = 1; start <= total && !firstError; start += batchSize) {
        const tasks = [];
        for (let a = start; a < start + batchSize && a <= total; a++) {
          tasks.push((async function (ayahNum) {
            try {
              if (firstError) return;
              const url = buildUrl(rec, s.number, ayahNum);
              const hit = await cache.match(url);
              if (hit) return;
              const resp = await fetch(url);
              if (!resp.ok) throw new Error('HTTP ' + resp.status);
              const buf = await resp.arrayBuffer();
              const size = buf ? buf.byteLength : 0;
              if (projectedBytes + size > MAX_AUDIO_CACHE_BYTES || projectedFiles + 1 > MAX_AUDIO_CACHE_FILES) {
                const capErr = new Error('Audio cache cap reached');
                capErr.code = 'cap';
                throw capErr;
              }
              projectedBytes += size;
              projectedFiles += 1;
              await cache.put(url, new Response(buf, {
                status: 200,
                headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(size) }
              }));
              done++;
            } catch (e) {
              if (!firstError) firstError = e;
            }
          })(a));
        }
        await Promise.all(tasks);
        updateDlLabel('جاري التنزيل ' + N(Math.min(done, total)) + '/' + N(total) + '…', false);
      }
      if (firstError) throw firstError;

      // Only claim offline availability for a verified complete set.
      await syncDownloadedFlags();
      const status = getDownloadStatus(s.number, rec);
      downloadingKey = '';
      state.dlProgress = '';
      if (status.complete && status.files >= total) {
        if (!S.dlAudio || typeof S.dlAudio !== 'object') S.dlAudio = {};
        S.dlAudio[key] = true;
        window.NoorApp.sv();
        updateDlLabel('متاحة أوفلاين ✓', true);
        window.NoorApp.toast('تم تنزيل السورة كاملة للاستماع دون إنترنت ✓');
      } else {
        updateDlLabel('منزّلة جزئيًا ' + N(status.files) + '/' + N(total) + ' — أكمل التنزيل', false);
        window.NoorApp.toast('التنزيل غير مكتمل (' + N(status.files) + '/' + N(total) + ' آية) — اضغط «أكمل التنزيل» عند عودة الاتصال.');
      }
    } catch (e) {
      downloadingKey = '';
      state.dlProgress = '';
      await syncDownloadedFlags().catch(function () {});
      const status = getDownloadStatus(s.number, rec);
      const partialLabel = status.files > 0
        ? 'منزّلة جزئيًا ' + N(status.files) + '/' + N(total) + ' — أكمل التنزيل'
        : 'نزّل السورة';
      updateDlLabel(partialLabel, false);
      if (e && e.code === 'cap') {
        window.NoorApp.toast('توقف التنزيل عند حد ذاكرة التلاوات (250 ميجابايت) — حُفظ ' + N(status.files) + '/' + N(total) + ' آية، احذف بعض السور من الإعدادات ثم أكمل التنزيل.');
      } else if (e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')))) {
        window.NoorApp.toast('مساحة الجهاز/المتصفح ممتلئة — توقف التنزيل عند ' + N(status.files) + '/' + N(total) + ' آية. حرّر مساحة ثم أكمل التنزيل.');
      } else {
        window.NoorApp.toast('تعذّر إكمال التنزيل — تحقق من الاتصال بالإنترنت. المحفوظ الآن: ' + N(status.files) + '/' + N(total) + ' آية.');
      }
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

  async function play(surahNum, ayahNum, keepRepeat, fromQueue) {
    const audio = ensureAudioEl();
    if (!audio) return;
    const myGen = ++playGen;
    if (!fromQueue) state.queue = null;
    state.pausedForAdhan = false;
    if (!keepRepeat) {
      state.repeatMode = 1;
      state.repeat = false;
      state.repeatLeft = 0;
      state.repeatFor = '';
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
    if (window.NoorApp.recordResume) window.NoorApp.recordResume('listen', s.number, aNum);

    const url = buildUrl(activeRec, s.number, aNum);
    const cached = await isUrlCached(url);
    if (myGen !== playGen) return;
    if (!cached && typeof navigator !== 'undefined' && navigator.onLine === false) {
      clearLoadTimeout();
      stopWordSync();
      resumeAfterFocusLoss = false;
      pendingFocusResume = false;
      state.playing = false;
      state.loading = false;
      state.errorMsg = 'التلاوة تحتاج إلى إنترنت. القراءة والتفسير يعملان دون إنترنت.';
      stopNativeService('offline');
      renderBar();
      highlightCurrent();
      window.NoorApp.toast(state.errorMsg);
      return;
    }

    currentSegments = null;
    loadAlignmentForSurah(activeRec, s.number).then(function (map) {
      if (myGen !== playGen) return;
      if (map && state.surah === s.number && state.ayah === aNum) {
        currentSegments = sanitizeSegments(map[String(aNum)]);
        if (state.playing) startWordSync();
      }
    }).catch(function () {});

    if (audio.src !== url) audio.src = url;
    audio.volume = ducked ? Math.max(0, Math.min(1, baseVolume() * 0.2)) : baseVolume();
    audio.playbackRate = SPEEDS[state.speedIdx];
    state.loading = true;
    startLoadTimeout();

    renderBar();
    highlightCurrent();

    // Audio focus + foreground service first: if focus is denied/delayed
    // (call, other app) or the background FGS start is rejected, do not
    // start audible playback and do not claim a playing state.
    const nativeOk = await ensureNativePlaying();
    if (myGen !== playGen) return;
    if (!nativeOk) {
      clearLoadTimeout();
      return;
    }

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

  // Retry after a network error restarts the SAME ayah with the SAME
  // repeat session (xN remaining / infinite / range): keepRepeat.
  function retry() {
    if (!state.active) return;
    play(state.surah, state.ayah, true, !!state.queue);
  }

  function togglePlay() {
    const audio = ensureAudioEl();
    if (!audio || !state.active) return;
    if (audio.paused) {
      if (state.errorMsg || !audio.src || audio.ended) {
        retry();
      } else {
        // Plain pause/resume: resume in place so position AND the
        // remaining repeat count survive untouched.
        ensureNativePlaying().then(function (ok) {
          if (!ok) return;
          audio.play().catch(function () { onAudioFail(); });
        });
      }
    } else {
      resumeAfterFocusLoss = false;
      pendingFocusResume = false;
      pausedForFocusLoss = false;
      audio.pause();
    }
  }

  function prevAyah() {
    if (!state.active) return;
    if (state.ayah > 1) play(state.surah, state.ayah - 1, false, !!state.queue);
  }

  function nextAyah() {
    if (!state.active) return;
    if (state.ayah < state.ayahCount) { play(state.surah, state.ayah + 1, false, !!state.queue); return; }
    if (state.queue && state.queue.idx < state.queue.items.length - 1) {
      state.queue.idx += 1;
      play(state.queue.items[state.queue.idx], 1, false, true);
    }
  }

  // تشغيل قائمة سور بالتتابع (قوائم الاستماع/المفضلة/المنزّلة).
  function playQueue(surahs, startIdx, name) {
    const items = (Array.isArray(surahs) ? surahs : [])
      .map(function (n) { return Math.round(Number(n)); })
      .filter(function (n) { return n >= 1 && n <= 114; })
      .slice(0, 114);
    if (!items.length) return;
    const idx = Math.max(0, Math.min(items.length - 1, Number(startIdx) || 0));
    state.queue = { items: items, idx: idx, name: String(name || 'قائمة الاستماع').slice(0, 60) };
    play(items[idx], 1, false, true);
  }

  function queueInfo() {
    return state.queue
      ? { name: state.queue.name, idx: state.queue.idx, total: state.queue.items.length }
      : null;
  }

  // الأذان أولى من التلاوة: نوقفها مؤقتًا ونستأنفها بعد إغلاق شاشة
  // الأذان إن كانت تعمل فعلًا (لا نبدأ تلاوة لم تكن تعمل).
  function pauseForAdhan() {
    const audio = ensureAudioEl();
    state.pausedForAdhan = state.pausedForAdhan || !!(state.active && audio && !audio.paused);
    if (state.pausedForAdhan) {
      resumeAfterFocusLoss = false;
      pendingFocusResume = false;
      pausedForFocusLoss = false;
      audio.pause(); // يمر بمسار syncMediaSession المعتاد (FGS/تركيز A2)
    }
    return state.pausedForAdhan;
  }

  function resumeAfterAdhan() {
    if (!state.pausedForAdhan) return;
    state.pausedForAdhan = false;
    if (state.active) togglePlay();
  }

  function toggleRepeat() {
    // Any active repeat (infinite or xN remaining) toggles OFF;
    // otherwise the bar button enables infinite repeat.
    const anyRepeat = state.repeat || state.repeatLeft > 0;
    if (anyRepeat) {
      state.repeat = false;
      state.repeatMode = 1;
      state.repeatLeft = 0;
      state.repeatFor = '';
    } else {
      state.rangeActive = false;
      state.repeat = true;
      state.repeatMode = 'inf';
      state.repeatLeft = 0;
      state.repeatFor = state.surah + ':' + state.ayah;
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
      // Changing reciter restarts the ayah in the new voice but keeps
      // the repeat session (xN remaining / infinite / range).
      play(state.surah, state.ayah, true, !!state.queue);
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
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          // Stop the foreground service/WakeLock/focus now, before the
          // pause event: a sleep-timer pause must not leave a paused
          // notification or service running overnight.
          state.playing = false;
          stopNativeService('sleep-timer');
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
      state.repeatFor = '';
      window.NoorApp.toast('تكرار الحفظ من الآية ' + window.NoorApp.N(a1) + ' إلى ' + window.NoorApp.N(a2));
      if (state.ayah < a1 || state.ayah > a2) {
        play(state.surah, a1, false, !!state.queue);
        return;
      }
    } else {
      window.NoorApp.toast('تم إيقاف تكرار الحفظ');
    }
    renderBar();
  }

  function stop() {
    playGen++;
    resumeAfterFocusLoss = false;
    pendingFocusResume = false;
    pausedForFocusLoss = false;
    restoreDuckVolume();
    const audio = ensureAudioEl();
    clearLoadTimeout();
    stopWordSync();
    state.active = false;
    state.playing = false;
    state.loading = false;
    state.errorMsg = '';
    state.drawerOpen = false;
    state.queue = null;
    state.pausedForAdhan = false;
    state.rangeActive = false;
    state.repeat = false;
    state.repeatMode = 1;
    state.repeatLeft = 0;
    state.repeatFor = '';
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
    const dlStatus = getDownloadStatus(state.surah);
    const dlLabel = state.dlProgress || (isDl
      ? 'متاحة أوفلاين ✓'
      : (dlStatus.files > 0
        ? 'منزّلة جزئيًا ' + N(dlStatus.files) + '/' + N(dlStatus.expected || state.ayahCount) + ' — أكمل التنزيل'
        : 'نزّل السورة'));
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
            '<button class="btn-mini ' + (state.rangeActive ? 'on' : '') + '" type="button" aria-pressed="' + state.rangeActive + '" onclick="NoorAudio.toggleRangeLoop()">' + (state.rangeActive ? 'إيقاف التكرار' : 'تفعيل التكرار') + '</button>' +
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
          (state.queue ? '<span class="badge">' + window.NoorApp.escHtml(state.queue.name) + ' · سورة ' + N(state.queue.idx + 1) + '/' + N(state.queue.items.length) + '</span>' : '') +
          (state.sleepSec > 0 && !state.drawerOpen ? '<span id="sleep-rem" class="badge">' + formatSleepRem() + '</span>' : '') +
        '</div>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn-mini" type="button" aria-label="الآية السابقة" onclick="NoorAudio.prevAyah()">' + ic('skipPrev', 18) + '</button>' +
          '<button class="btn-mini on" type="button" aria-label="' + (state.playing ? 'إيقاف مؤقت' : 'تشغيل') + '" onclick="NoorAudio.togglePlay()">' + (state.playing ? ic('pause', 18) : ic('play', 18)) + '</button>' +
          '<button class="btn-mini" type="button" aria-label="الآية التالية" onclick="NoorAudio.nextAyah()">' + ic('skipNext', 18) + '</button>' +
          '<button class="btn-mini ' + ((state.repeat || state.repeatLeft > 0) ? 'on' : '') + '" type="button" aria-label="تكرار الآية" aria-pressed="' + (state.repeat || state.repeatLeft > 0) + '" onclick="NoorAudio.toggleRepeat()">' + ic('repeat', 17) + ' <span>تكرار</span></button>' +
          '<button class="btn-mini" type="button" aria-label="سرعة التلاوة" onclick="NoorAudio.cycleSpeed()">' + speed + 'x</button>' +
          '<button class="btn-mini ' + (isDl ? 'on' : '') + '" type="button" onclick="NoorAudio.downloadSurah(' + state.surah + ')">' + ic(isDl ? 'check' : 'download', 17) + '<span>' + dlLabel + '</span></button>' +
          '<button class="btn-mini ' + (state.drawerOpen || state.rangeActive || state.sleepSec > 0 ? 'on' : '') + '" type="button" aria-expanded="' + state.drawerOpen + '" onclick="NoorAudio.toggleDrawer()">' + ic('timer', 17) + ' <span>الحفظ والمؤقت</span></button>' +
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
    // Choosing an ayah-repeat pill takes over from an active range
    // loop (mutually exclusive, like toggleRepeat/toggleRangeLoop):
    // the range must not silently resume after the xN finishes.
    state.rangeActive = false;
    state.repeatFor = surahNum + ':' + ayahNum;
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
      state.repeatFor = '';
      window.NoorApp.toast('تشغيل الآية مرة واحدة');
    }
    return play(surahNum, ayahNum, true);
  }

  function getRepeatMode() {
    if (state.repeat) return 'inf';
    // Still xN during the final play (repeatLeft already 0) as long
    // as we are on the ayah the repeat was chosen for.
    if ((state.repeatMode === 3 || state.repeatMode === 5) &&
        state.repeatFor === state.surah + ':' + state.ayah) return state.repeatMode;
    return 1;
  }

  window.NoorAudio = {
    RECITERS: RECITERS,
    ALIGN_RECITERS: ALIGN_RECITERS,
    normalizeReciter: normalizeReciter,
    buildUrl: buildUrl,
    isSurahDownloaded: isSurahDownloaded,
    getDownloadStatus: getDownloadStatus,
    downloadSurah: downloadSurah,
    getAudioCacheStats: getAudioCacheStats,
    syncDownloadedFlags: syncDownloadedFlags,
    deleteSurahDownload: deleteSurahDownload,
    clearAllAudioCache: clearAllAudioCache,
    play: play,
    playQueue: playQueue,
    queueInfo: queueInfo,
    pauseForAdhan: pauseForAdhan,
    resumeAfterAdhan: resumeAfterAdhan,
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
