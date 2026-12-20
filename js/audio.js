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

  const SPEEDS = [0.75, 1, 1.25, 1.5];
  const AUDIO_CACHE = 'noor-audio-v1';
  const session = (typeof NoorPlayback !== 'undefined')
    ? NoorPlayback.createSession() : null;
  let assignedGen = 0;
  let assignedPlayGen = 0;
  let switchingSrc = false;
  let legacyPreloadPurged = false;
  let preloadedNext = null; // { url, blobUrl, duration } — RAM only, never cached to disk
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
    awayFromQuran: false,
    rangeActive: false,
    rangeStart: 1,
    rangeEnd: 7,
    sleepSec: 0,
    dlProgress: '',
    dlPct: null, // 0-100 أثناء تنزيل صريح، null بلا تنزيل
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
  let lastNativeSig = '';
  let resumeAfterFocusLoss = false;
  let pendingFocusResume = false;
  let pausedForFocusLoss = false;
  let ducked = false;
  let lastFlagRevalidateAt = 0;
  let lastDownloadCounts = {};
  let lastVerifiedBytes = {}; // rec:surah -> exact verified bytes
  let ayahCountMap = null;
  let autoRetry = 0; // consecutive auto-retries (reset: user action or 10s good playback)
  let preloadUrl = '';
  let preloadAbort = null;
  // Identity of the source currently assigned to the element. Event
  // handlers (error/ended/watchdog) act only while elAudio.src still
  // equals this; play()/stop() invalidate it before swapping sources
  // so a late event from the previous ayah can never advance, retry
  // or kill the new one.
  let assignedSrc = '';
  let currentBlobUrl = '';   // object URL backing assignedSrc, if cached
  let currentRemoteUrl = ''; // everyayah URL of the current ayah
  let currentWasBlob = false;
  let currentSuspect = false; // current source failed/stalled: tap= fresh attempt
  let currentParsedDur = 0;   // frame-parsed duration of cached current ayah
  let expectedDurSec = 0;    // alignment end-of-last-word for current ayah
  let expectedFor = '';      // 'rec:surah:ayah' expectedDurSec belongs to
  let pendingResume = null;  // {gen, src, pos} seek after retry reload
  let playingSince = 0;      // start of current continuous good playback
  let watchdogTimer = null;
  let wd = { gen: 0, src: '', lastTime: 0, lastBuffered: 0, lastProgressAt: 0 };
  const MIN_AUDIO_BYTES = 4096; // below this it is an error page, not an ayah

  function currentSpeed() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    const idx = SPEEDS.indexOf(Number(S.audioSpeed));
    state.speedIdx = idx === -1 ? 1 : idx;
    return SPEEDS[state.speedIdx];
  }

  function bufferedEnd() {
    try {
      const b = elAudio && elAudio.buffered;
      let m = 0;
      if (b) for (let i = 0; i < b.length; i++) m = Math.max(m, b.end(i));
      return m;
    } catch (e) { return 0; }
  }

  function stopWatchdog() {
    if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
    if (loadTimer) { clearTimeout(loadTimer); loadTimer = null; }
  }
  // Back-compat name used across the file: stopping the watchdog.
  function clearLoadTimeout() { stopWatchdog(); }

  // Progress watchdog (replaces the old fixed 20s load timeout, which
  // killed long ayahs on slow connections even while data was still
  // arriving, and never noticed a mid-ayah stall once readyState>=2).
  // Every 5s while playing/loading: fail only after ~20s with ZERO
  // progress in BOTH currentTime and buffered end. Bound to the
  // play generation + assigned source it was armed for.
  function armWatchdog() {
    if (!state.active || !elAudio || !elAudio.src) return;
    const gen = playGen;
    const src = elAudio.src;
    // Re-arming (waiting/stalled/resume) for the same source must NOT
    // reset the stall clock, or a permanently stalled stream that
    // keeps firing 'stalled' would never fail.
    if (watchdogTimer && wd.gen === gen && wd.src === src) return;
    stopWatchdog();
    wd = {
      gen: gen, src: src,
      lastTime: elAudio.currentTime || 0,
      lastBuffered: bufferedEnd(),
      lastProgressAt: Date.now()
    };
    watchdogTimer = setInterval(watchdogTick, 5000);
  }
  function startLoadTimeout() { armWatchdog(); }

  function watchdogTick() {
    if (!state.active || !elAudio || elAudio.ended ||
        (elAudio.paused && !state.loading)) {
      // User pause: stop. But elAudio.paused is ALSO true while a
      // source is still loading (play() pending) — the old guard
      // disarmed the watchdog exactly then, so a start that hung
      // (network stall, wedged blob decode, native bridge) sat
      // silent forever with a play icon and no error. While
      // state.loading, keep watching for zero progress.
      stopWatchdog();
      return;
    }
    if (wd.gen !== playGen || wd.src !== elAudio.src || wd.src !== assignedSrc) {
      stopWatchdog();
      return;
    }
    const now = Date.now();
    // 10s of continuous successful playback earns a fresh retry budget.
    if (playingSince && now - playingSince >= 10000 && autoRetry > 0) {
      autoRetry = 0;
      playingSince = now;
    }
    const t = elAudio.currentTime || 0;
    const buf = bufferedEnd();
    if (t > wd.lastTime + 0.25 || buf > wd.lastBuffered + 0.25) {
      wd.lastTime = t;
      wd.lastBuffered = buf;
      wd.lastProgressAt = now;
      return;
    }
    if (t < wd.lastTime - 1) { // seek/repeat restart: new baseline
      wd.lastTime = t;
      wd.lastBuffered = buf;
      wd.lastProgressAt = now;
      return;
    }
    if (now - wd.lastProgressAt >= (state.loading && !state.playing ? 15000 : 20000)) {
      const pos = t;
      stopWatchdog();
      onAudioFail('توقفت التلاوة لضعف الاتصال — تحقق من الإنترنت.', true, pos);
    }
  }

  function clearPreloadedNext() {
    if (preloadedNext) {
      revokeBlobUrl(preloadedNext.blobUrl);
      preloadedNext = null;
    }
  }

  function cancelPreload() {
    if (preloadAbort) {
      try { preloadAbort.abort(); } catch (e) {}
      preloadAbort = null;
    }
    preloadUrl = '';
    clearPreloadedNext();
  }

  function currentBufferedToEnd() {
    if (!elAudio) return false;
    if (elAudio.readyState >= 4) return true; // HAVE_ENOUGH_DATA
    const d = elAudio.duration;
    return isFinite(d) && d > 0 && bufferedEnd() >= d - 0.75;
  }

  function isValidAudioBlob(blob) {
    if (!blob || blob.size < MIN_AUDIO_BYTES) return false;
    const t = String(blob.type || '');
    return !t || t.indexOf('audio/') === 0 || t === 'application/octet-stream';
  }

  // --- Full MP3 structural validation (1.7.7) ---
  // Root cause of "some ayahs work, some don't" (Fatiha 1/2/5 dead,
  // 3/4 fine, UI "partial 5/7"): every check was existence + MP3
  // header + >=4KB. A truncated download has a valid header and
  // passes 4KB easily, so it was counted as downloaded forever,
  // skipped by download-resume, never refetched, and played as a
  // stub that ended early or hung. Now a cached/fetched ayah must
  // parse as complete MPEG frames covering (nearly) the whole file,
  // and its frame-derived duration must not fall materially short
  // of the alignment's expected ayah length when that is known
  // (catches truncation exactly at a frame boundary too).
  const MP3_BR_V1 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
  const MP3_BR_V2 = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
  const MP3_SR = { 3: [44100,48000,32000], 2: [22050,24000,16000], 0: [11025,12000,8000] };

  function parseMp3Frames(u8) {
    if (!u8 || u8.length < MIN_AUDIO_BYTES) return null;
    let pos = 0;
    // Skip ID3v2 tag (syncsafe size; optional footer).
    if (u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33 && u8.length > 10) {
      const sz = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) |
                 ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
      pos = 10 + sz + ((u8[5] & 0x10) ? 10 : 0);
    }
    const audioStart = pos;
    let end = u8.length;
    // ID3v1 trailer.
    if (end - pos > 128 && u8[end-128] === 0x54 && u8[end-127] === 0x41 && u8[end-126] === 0x47) end -= 128;
    let frames = 0, duration = 0;
    while (pos + 4 <= end) {
      const b0 = u8[pos], b1 = u8[pos+1], b2 = u8[pos+2];
      if (b0 !== 0xFF || (b1 & 0xE0) !== 0xE0) break;
      const ver = (b1 >> 3) & 0x03;          // 3=V1 2=V2 0=V2.5 1=reserved
      const layer = (b1 >> 1) & 0x03;        // 1=Layer III
      if (ver === 1 || layer !== 1) break;
      const brIdx = (b2 >> 4) & 0x0F, srIdx = (b2 >> 2) & 0x03;
      const padding = (b2 >> 1) & 0x01;
      if (!brIdx || brIdx === 15 || srIdx === 3) break;
      const br = (ver === 3 ? MP3_BR_V1 : MP3_BR_V2)[brIdx] * 1000;
      const sr = MP3_SR[ver][srIdx];
      const frameLen = Math.floor((ver === 3 ? 144 : 72) * br / sr) + padding;
      if (frameLen < 24 || pos + frameLen > end) break; // truncated tail frame
      duration += (ver === 3 ? 1152 : 576) / sr;
      frames++;
      pos += frameLen;
    }
    const audioBytes = end - audioStart;
    const covered = pos - audioStart;
    if (frames < 8 || duration < 0.5) return null;
    // Frames must cover essentially the whole audio payload; a stub
    // or a file cut mid-stream leaves a large uncovered remainder.
    if (covered < audioBytes * 0.98 && audioBytes - covered > 2048) return null;
    return { duration: duration, frames: frames, bytes: u8.length };
  }

  function validateAudioBuffer(buf, expectedDur) {
    if (!buf || buf.byteLength < MIN_AUDIO_BYTES) return null;
    const info = parseMp3Frames(new Uint8Array(buf));
    if (!info) return null;
    // Truncated exactly at a frame boundary parses cleanly but is
    // materially shorter than the ayah should be.
    if (expectedDur > 2 && info.duration < expectedDur - 1.5 &&
        info.duration < expectedDur * 0.85) return null;
    return info;
  }

  function verifiedHeaders(size, duration) {
    return {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(size),
      'X-Noor-Audio-Verified': '1',
      'X-Noor-Audio-Bytes': String(size),
      'X-Noor-Audio-Duration': String(Math.round(duration * 1000) / 1000)
    };
  }

  async function putVerifiedAudio(cache, url, buf, info) {
    await cache.put(url, new Response(buf, {
      status: 200, headers: verifiedHeaders(buf.byteLength, info.duration)
    }));
  }

  // Fetch + fully verify BEFORE anything is written: a download is
  // stored atomically, only complete. Content-Length must match the
  // received body (unless transport encoding makes CL incomparable).
  async function fetchVerifiedAudio(url, signal, expectedDur) {
    const resp = await fetch(url, signal ? { signal: signal } : undefined);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const ct = String(resp.headers && resp.headers.get
      ? (resp.headers.get('content-type') || '') : '');
    if (ct && ct.indexOf('audio/') !== 0 &&
        ct.indexOf('application/octet-stream') !== 0) {
      throw new Error('invalid audio content-type: ' + ct);
    }
    const buf = await resp.arrayBuffer();
    const enc = resp.headers && resp.headers.get
      ? String(resp.headers.get('content-encoding') || '') : '';
    const cl = resp.headers && resp.headers.get
      ? Number(resp.headers.get('content-length')) : 0;
    if (!enc && cl > 0 && buf.byteLength !== cl) {
      throw new Error('truncated audio: ' + buf.byteLength + '/' + cl);
    }
    const info = validateAudioBuffer(buf, expectedDur);
    if (!info) throw new Error('invalid/truncated audio body');
    return { buf: buf, info: info };
  }

  // Validate a cache entry in place. Returns null on miss,
  // {ok:false} on a suspect entry (caller evicts + refetches), or
  // {ok:true, buf, info, wasVerified}. Legacy entries that pass full
  // validation are stamped with verified metadata so download
  // counts heal through use, without any network.
  async function validateCachedEntry(cache, url, expectedDur) {
    const hit = await cache.match(url);
    if (!hit) return null;
    const wasVerified = !!(hit.headers && hit.headers.get &&
      hit.headers.get('x-noor-audio-verified') === '1');
    const declared = hit.headers && hit.headers.get
      ? Number(hit.headers.get('x-noor-audio-bytes')) : 0;
    const buf = await hit.arrayBuffer();
    if (declared > 0 && buf.byteLength !== declared) return { ok: false };
    const info = validateAudioBuffer(buf, expectedDur);
    if (!info) return { ok: false };
    if (!wasVerified) {
      try { await putVerifiedAudio(cache, url, buf, info); } catch (e) {}
    }
    return { ok: true, buf: buf, info: info, wasVerified: wasVerified };
  }

  function expectedFromMap(map, ayahNum) {
    if (!map) return 0;
    const seg = sanitizeSegments(map[String(ayahNum)]);
    return (seg && seg.length) ? seg[seg.length - 1][3] / 1000 : 0;
  }
  function expectedFromAlignMem(rec, surahNum, ayahNum) {
    return expectedFromMap(alignMem[rec + ':' + surahNum], ayahNum);
  }

  // Preload the next ayah ONLY in RAM while current plays, so 'ended'
  // advances smoothly without writing anything to noor-audio-v1 or any
  // persistent cache (offline playback is strictly explicit via downloadSurah).
  function preloadNext() {
    try {
      if (!legacyPreloadPurged && typeof caches !== 'undefined') {
        legacyPreloadPurged = true;
        caches.delete('noor-preload-v1').catch(function () {});
      }
      if (!state.active || state.repeat || state.repeatLeft > 0) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!currentBufferedToEnd()) return;
      let nSurah = state.surah, nAyah = null;
      if (state.rangeActive) {
        const rEnd = Math.max(state.rangeStart, Math.min(state.ayahCount, state.rangeEnd));
        nAyah = state.ayah >= rEnd ? state.rangeStart : state.ayah + 1;
      } else if (state.ayah < state.ayahCount) nAyah = state.ayah + 1;
      else if (state.queue && state.queue.idx < state.queue.items.length - 1) {
        nSurah = state.queue.items[state.queue.idx + 1]; nAyah = 1;
      }
      if (!nAyah) return;
      const S = window.NoorApp.S;
      const activeRec = normalizeReciter(S.rec);
      const url = buildUrl(activeRec, nSurah, nAyah);
      if (preloadedNext && preloadedNext.url === url) return;
      if (url === preloadUrl) return;
      cancelPreload();
      preloadUrl = url;
      const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      preloadAbort = ctrl;
      (async function () {
        try {
          const expDur = expectedFromAlignMem(activeRec, nSurah, nAyah);
          if (typeof caches !== 'undefined') {
            const dlCache = await caches.open(AUDIO_CACHE);
            const hit = await dlCache.match(url);
            if (hit) return; // already explicitly downloaded
          }
          const got = await fetchVerifiedAudio(url, ctrl ? ctrl.signal : null, expDur);
          if (preloadUrl !== url || !state.active) return;
          clearPreloadedNext();
          const blob = new Blob([got.buf], { type: 'audio/mpeg' });
          preloadedNext = {
            url: url,
            blobUrl: URL.createObjectURL(blob),
            duration: got.info.duration
          };
        } catch (e) {
          if (preloadUrl === url) preloadUrl = ''; // allow a later retry
        } finally {
          if (preloadAbort === ctrl) preloadAbort = null;
        }
      })();
    } catch (e) {}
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

  function isCurrentAudioEvent() {
    return !!(state.active && elAudio && elAudio.src &&
      elAudio.src === assignedSrc && assignedPlayGen === playGen);
  }

  function ensureAudioEl() {
    if (!elAudio) elAudio = document.getElementById('quran-audio');
    if (elAudio && !bound) {
      bound = true;
      elAudio.addEventListener('canplay', function () {
        if (!isCurrentAudioEvent()) return;
        state.loading = false;
        // Retry reload: seek back to where playback broke.
        if (pendingResume && pendingResume.gen === playGen &&
            pendingResume.src === elAudio.src && pendingResume.pos > 0.5) {
          const pos = pendingResume.pos;
          pendingResume = null;
          try {
            const d = elAudio.duration;
            elAudio.currentTime = (isFinite(d) && d > 0)
              ? Math.min(pos, Math.max(0, d - 0.3)) : pos;
          } catch (e) {}
        }
        armWatchdog();
        preloadNext();
      });
      elAudio.addEventListener('canplaythrough', function () {
        if (isCurrentAudioEvent()) preloadNext();
      });
      elAudio.addEventListener('progress', function () {
        if (isCurrentAudioEvent()) preloadNext();
      });
      elAudio.addEventListener('playing', function () {
        if (!isCurrentAudioEvent()) return;
        if (session) session.markPlaying(assignedGen);
        state.loading = false;
        state.playing = true;
        state.errorMsg = '';
        // NOTE: autoRetry is NOT reset here (that broke the retry cap:
        // every brief 'playing' forgave the failure). It resets on a
        // user action or after 10s continuous playback (watchdog).
        if (!playingSince) playingSince = Date.now();
        currentSuspect = false;
        armWatchdog();
        renderBar();
        syncMediaSession();
        startWordSync();
        preloadNext();
      });
      elAudio.addEventListener('play', function () {
        if (!isCurrentAudioEvent()) return;
        state.playing = true;
        armWatchdog();
        renderBar();
        syncMediaSession();
      });
      elAudio.addEventListener('waiting', function () {
        if (isCurrentAudioEvent() && !elAudio.paused) armWatchdog();
      });
      elAudio.addEventListener('pause', function () {
        // Ignore natural end-of-ayah pause (fires right before 'ended'),
        // source-switch pauses during loading/advancing, stale queued
        // pauses after play() has already resumed (!elAudio.paused), or
        // events from a previous source/generation.
        if (switchingSrc || !state.active || !elAudio.paused || elAudio.ended ||
            elAudio.src !== assignedSrc || assignedPlayGen !== playGen) {
          return;
        }
        if (session && !session.markPaused(assignedGen)) return;
        stopWatchdog();
        playingSince = 0;
        state.playing = false;
        state.loading = false;
        stopWordSync();
        renderBar();
        syncMediaSession();
      });
      elAudio.addEventListener('timeupdate', syncWordHighlight);
      elAudio.addEventListener('stalled', function () {
        if (isCurrentAudioEvent() && !elAudio.paused) armWatchdog();
      });
      elAudio.addEventListener('ended', function () {
        if (!isCurrentAudioEvent()) return;
        // Exactly one accepted 'ended' per load, only from playing:
        // duplicate/stale/preload-adjacent ended events can no
        // longer jump the queue (1 -> 5 -> 3 -> 1).
        if (session && !session.acceptEnded(assignedGen)) return;
        stopWatchdog();
        stopWordSync();
        const ct = elAudio.currentTime || 0;
        let exp = (expectedFor === currentExpectedKey()) ? expectedDurSec : 0;
        if (!exp && isFinite(elAudio.duration) && elAudio.duration > 0) {
          exp = elAudio.duration;
        }
        if ((exp > 1.5 && ct < exp - 1.5 && ct < exp * 0.85) ||
            (ct < 0.35 && (!isFinite(elAudio.duration) || elAudio.duration === 0 || elAudio.duration > 0.6))) {
          currentSuspect = true;
          onAudioFail('انقطعت التلاوة قبل نهاية الآية — جاري الاستئناف…', true, ct);
          return;
        }
        const next = (typeof NoorPlayback !== 'undefined')
          ? NoorPlayback.nextTarget(state) : { action: 'stop' };
        if (next.action === 'repeat' || next.action === 'repeat-count') {
          if (next.action === 'repeat-count') { state.repeatLeft = next.left; renderBar(); }
          const endPlayGen = playGen;
          if (session) { assignedGen = session.begin(); session.markPlaying(assignedGen); }
          elAudio.currentTime = 0;
          elAudio.play().catch(function () { if (endPlayGen === playGen) onAudioFail(); });
        } else if (next.action === 'play' || next.action === 'queue') {
          state.repeatMode = 1;
          state.repeatFor = '';
          if (next.action === 'queue') state.queue.idx = next.idx;
          play(next.surah, next.ayah, true, true, { internal: true });
        } else {
          state.queue = null;
          assignedSrc = '';
          assignedPlayGen = 0;
          playingSince = 0;
          state.repeatMode = 1;
          state.repeatFor = '';
          state.playing = false;
          state.loading = false;
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          if (session) session.markIdle();
          renderBar();
          stopNativeService('ended');
        }
      });
      elAudio.addEventListener('error', function () {
        // Only the currently assigned source may fail the session; an
        // error from a source we already replaced/stopped is stale.
        if (!isCurrentAudioEvent()) return;
        onAudioFail('تعذّر تشغيل التلاوة — تحقق من الاتصال بالإنترنت.', true,
          elAudio.currentTime || 0);
      });
    }
    return elAudio;
  }

  function currentExpectedKey() {
    const S = window.NoorApp && window.NoorApp.S ? window.NoorApp.S : {};
    return normalizeReciter(S.rec) + ':' + state.surah + ':' + state.ayah;
  }

  function onAudioFail(msg, retryable, preservePos) {
    currentSuspect = true;
    stopWatchdog();
    cancelPreload(); // free the connection for the retry itself
    playingSince = 0;
    // Transient network/load failure mid-surah: retry same ayah up to
    // twice automatically instead of stopping continuous playback.
    // The cap is real now: autoRetry resets only on a user action or
    // after 10s of continuous successful playback, never merely
    // because playback briefly started. The retry force-reloads the
    // source (a wedged element/network stack does not recover by
    // calling play() again on the same src) and resumes from the
    // preserved position.
    if (retryable && state.active && autoRetry < 2) {
      autoRetry += 1;
      state.loading = true;
      state.errorMsg = '';
      renderBar();
      const gen = playGen;
      const surah = state.surah;
      const ayah = state.ayah;
      const pos = (typeof preservePos === 'number' && preservePos > 0.5)
        ? preservePos : 0;
      setTimeout(function () {
        if (gen === playGen && state.active) {
          play(surah, ayah, true, !!state.queue,
            { internal: true, forceReload: true, resumeAt: pos });
        }
      }, 900 * autoRetry);
      return;
    }
    stopWordSync();
    switchingSrc = false;
    if (session) session.markError(assignedGen);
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

  // Position/duration/rate snapshot for media notifications (web
  // setPositionState + native MediaSession). The OS extrapolates the
  // progress bar from position+speed, so we sync on play/pause/seek/
  // ayah/speed changes, not every timeupdate tick.
  function mediaPosition() {
    const a = elAudio;
    let dur = 0, pos = 0;
    if (a) {
      if (isFinite(a.duration) && a.duration > 0) dur = a.duration;
      else if (currentParsedDur > 0) dur = currentParsedDur;
      if (isFinite(a.currentTime) && a.currentTime > 0) pos = a.currentTime;
    }
    if (dur > 0 && pos > dur) pos = dur;
    return {
      durationMs: Math.round(dur * 1000),
      positionMs: Math.round(pos * 1000),
      rate: currentSpeed()
    };
  }

  function mediaPayload(playing) {
    const meta = mediaTitleArtist();
    const pos = mediaPosition();
    return {
      title: meta.title,
      artist: meta.artist,
      album: 'نور الإسلام',
      playing: !!playing,
      durationMs: pos.durationMs,
      positionMs: pos.positionMs,
      rate: pos.rate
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
          // Artwork is the app's own launcher icon (assets/icon-512.png,
          // same file as the home-screen icon), never a substitute logo.
          const icon512 = new URL('assets/icon-512.png', document.baseURI).href;
          const icon192 = new URL('assets/icon-192.png', document.baseURI).href;
          navigator.mediaSession.metadata = new window.MediaMetadata({
            title: meta.title,
            artist: meta.artist,
            album: 'نور الإسلام',
            artwork: [
              { src: icon512, sizes: '512x512', type: 'image/png' },
              { src: icon192, sizes: '192x192', type: 'image/png' }
            ]
          });
        }
        navigator.mediaSession.playbackState = state.active ? (state.playing ? 'playing' : 'paused') : 'none';
        if (state.active && navigator.mediaSession.setPositionState) {
          const mp = mediaPosition();
          if (mp.durationMs > 0) {
            try {
              navigator.mediaSession.setPositionState({
                duration: mp.durationMs / 1000,
                position: mp.positionMs / 1000,
                playbackRate: state.playing ? mp.rate : 0
              });
            } catch (e) {}
          }
        }
        navigator.mediaSession.setActionHandler('play', function () {
          if (!state.active) return;
          const a = ensureAudioEl();
          if (a && a.paused) togglePlay(true);
          else if (!a) retry(true);
        });
        navigator.mediaSession.setActionHandler('pause', function () {
          resumeAfterFocusLoss = false;
          pendingFocusResume = false;
          const a = ensureAudioEl();
          if (a && !a.paused) a.pause();
        });
        navigator.mediaSession.setActionHandler('previoustrack', function () { prevAyah(); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { nextAyah(); });
        navigator.mediaSession.setActionHandler('stop', function () { stop(); });
        navigator.mediaSession.setActionHandler('seekto', function (ev) {
          const a = ensureAudioEl();
          if (a && ev && isFinite(ev.seekTime)) {
            try { a.currentTime = Math.max(0, ev.seekTime); } catch (e) {}
            syncMediaSession();
          }
        });
      }
    } catch (e) {}
  }

  function nativeSig(p) {
    return p.title + '|' + p.artist + '|' + (p.playing ? 1 : 0) + '|' +
      p.rate + '|' + Math.round((p.durationMs || 0) / 1000);
  }

  function isAppVisible() {
    return typeof document === 'undefined' || !document.visibilityState ||
      document.visibilityState === 'visible';
  }

  function stopNativeService(reason) {
    nativeServiceStopped = true;
    lastNativeSig = '';
    pausedForFocusLoss = false;
    const plugin = nativeMediaPlugin();
    if (!plugin) {
      syncWebMediaSession();
      return;
    }
    if (!plugin.stopService) return;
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
    switchingSrc = false;
    const reason = result && result.reason ? result.reason : 'unknown';
    // Never kill audible foreground recitation just because the Android
    // notification/FGS couldn't start while the user has the app open.
    if (isAppVisible()) {
      nativeServiceStopped = true;
      lastNativeSig = '';
      console.warn('[NoorAudio] native FGS unavailable in foreground:', reason, result && result.message ? result.message : '');
      return;
    }
    if (session) session.markError(assignedGen);
    console.error('[NoorAudio] native playback start denied:', reason, result && result.message ? result.message : '');
    if (!state.active) return;
    state.playing = false;
    state.loading = false;
    if (reason === 'audio-focus-delayed') {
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
    syncMediaSession(true);
  }

  // Ask native foreground service to prepare the media notification; never
  // block or abort foreground <audio>.play() while the app screen is visible.
  async function ensureNativePlaying() {
    const plugin = nativeMediaPlugin();
    if (!plugin || !plugin.updateState) return true;
    bindNativeMediaListener();
    nativeServiceStopped = false;
    const payload = mediaPayload(true);
    lastNativeSig = nativeSig(payload);
    try {
      const result = await Promise.race([
        plugin.updateState(payload),
        new Promise(function (resolve) {
          setTimeout(function () { resolve({ ok: true, via: 'timeout-proceed' }); }, 3000);
        })
      ]);
      if (result && result.ok === false) {
        onNativeStartDenied(result);
        return isAppVisible();
      }
      return true;
    } catch (e) {
      console.error('[NoorAudio] updateState(playing) failed', e);
      onNativeStartDenied({ ok: false, reason: 'bridge-error', message: String(e && e.message || e) });
      return isAppVisible();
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
        if (state.active) {
          const a = ensureAudioEl();
          if (a && a.paused) togglePlay(true);
          else if (!a) retry(true);
        }
      } else if (act === 'pause') {
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        pausedForFocusLoss = false;
        const a = ensureAudioEl();
        if (a && !a.paused) a.pause();
        else syncMediaSession(true);
      } else if (act === 'toggle') {
        togglePlay();
      } else if (act === 'next') {
        nextAyah();
      } else if (act === 'prev') {
        prevAyah();
      } else if (act === 'seek') {
        const a = ensureAudioEl();
        const ms = ev && isFinite(ev.positionMs) ? ev.positionMs : -1;
        if (a && ms >= 0) {
          try { a.currentTime = ms / 1000; } catch (e) {}
          syncMediaSession(true);
        }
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
          retry(false);
        }
      } else if (act === 'focusLossTransient') {
        if (state.active && elAudio && !elAudio.paused) {
          resumeAfterFocusLoss = true;
          pausedForFocusLoss = true;
          elAudio.pause();
        }
      } else if (act === 'focusLoss') {
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        pausedForFocusLoss = false;
        restoreDuckVolume();
        if (state.active && elAudio && !elAudio.paused) elAudio.pause();
        else syncMediaSession(true);
      } else if (act === 'fgsFailed') {
        if (isAppVisible()) {
          nativeServiceStopped = true;
          lastNativeSig = '';
          console.warn('[NoorAudio] foreground service failed while visible; keeping foreground audio');
          return;
        }
        console.error('[NoorAudio] foreground service failed to start; pausing playback');
        resumeAfterFocusLoss = false;
        pendingFocusResume = false;
        if (state.active) {
          if (session) session.markError(assignedGen);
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

  function syncMediaSession(force) {
    const plugin = nativeMediaPlugin();
    if (!plugin) {
      // Web / PWA only: on Android APK QuranAudioService owns the single MediaSession.
      syncWebMediaSession();
      return;
    }
    bindNativeMediaListener();
    if (!state.active) {
      stopNativeService('inactive');
      return;
    }
    if (state.playing) {
      nativeServiceStopped = false;
      const payload = mediaPayload(true);
      const sig = nativeSig(payload);
      if (!force && sig === lastNativeSig) return;
      lastNativeSig = sig;
      try {
        const r = plugin.updateState(payload);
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
      const payload = mediaPayload(false);
      payload.keepFocus = !!(pausedForFocusLoss || pendingFocusResume);
      const sig = nativeSig(payload);
      if (!force && sig === lastNativeSig) return;
      lastNativeSig = sig;
      try {
        const r = plugin.updateState(payload);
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

  // Download counts include ONLY verified entries (written after
  // full frame validation, or legacy entries stamped after passing
  // it). A truncated stub no longer inflates "منزّلة جزئيًا x/y" or
  // fakes a complete set. Header-only check: bodies are not read.
  async function countVerifiedBySurah(keys) {
    const sets = {};
    if (typeof caches === 'undefined') return {};
    let cache = null;
    try { cache = await caches.open(AUDIO_CACHE); } catch (e) { return {}; }
    await Promise.all((keys || []).map(async function (req) {
      const url = typeof req === 'string' ? req : (req && req.url ? req.url : '');
      const parsed = parseAudioCacheUrl(url);
      if (!parsed) return;
      try {
        const hit = await cache.match(url);
        if (!hit || !hit.headers || hit.headers.get('x-noor-audio-verified') !== '1') return;
        const declared = Number(hit.headers.get('x-noor-audio-bytes'));
        if (!(declared >= MIN_AUDIO_BYTES)) return;
        const k = parsed.reciter + ':' + parsed.surah;
        if (!sets[k]) sets[k] = {};
        sets[k][parsed.ayah] = declared;
      } catch (e) {}
    }));
    const counts = {};
    const bytes = {};
    Object.keys(sets).forEach(function (k) {
      counts[k] = Object.keys(sets[k]).length;
      bytes[k] = Object.keys(sets[k]).reduce(function (a, ay) { return a + sets[k][ay]; }, 0);
    });
    lastVerifiedBytes = bytes;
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
          readerBtn.innerHTML = window.NoorApp.icon('download', 18) + ' منزّلة جزئيًا ' + N(st.expected ? Math.floor((st.files / st.expected) * 100) : 0) + '% (' + N(st.files) + '/' + N(st.expected || st.files) + ') — أكمل التنزيل';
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
      const counts = await countVerifiedBySurah(keys);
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
      await syncDownloadedFlags(keys);
      out.exactBytes = Object.keys(lastVerifiedBytes).reduce(function (a, k) { return a + lastVerifiedBytes[k]; }, 0);
      out.surahs = Object.keys(lastDownloadCounts).map(function (k) {
        const parts = k.split(':');
        const rec = parts[0];
        const sNum = Number(parts[1]);
        const entry = lastDownloadCounts[k];
        return {
          key: k,
          reciter: rec,
          surah: sNum,
          files: entry.files,
          expected: entry.expected,
          complete: entry.complete,
          estBytes: lastVerifiedBytes[k] || entry.files * avgSize,
          exactBytes: lastVerifiedBytes[k] || 0
        };
      }).sort(function (a, b) {
        return a.surah !== b.surah ? (a.surah - b.surah) : a.reciter.localeCompare(b.reciter);
      });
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
      if (typeof caches !== 'undefined') {
        await caches.delete(AUDIO_CACHE);
        await caches.delete('noor-preload-v1').catch(function () {});
      }
    } catch (e) {
      console.error('[NoorAudio] clearAllAudioCache failed', e);
    }
    S.dlAudio = {};
    lastDownloadCounts = {};
    if (window.NoorApp && window.NoorApp.sv) window.NoorApp.sv();
    refreshDownloadUi();
    return { cleared: true, files: stats.fileCount, estBytes: stats.estBytes };
  }

  // Estimated bytes for the not-yet-downloaded ayahs: HEAD a small
  // even sample (everyayah exposes Content-Length with CORS *) and
  // scale by the remaining count. 0 = could not estimate.
  async function estimateDownloadBytes(rec, surahNum, total, remaining) {
    try {
      const sampleIdx = [];
      const step = Math.max(1, Math.floor(total / 5));
      for (let a = 1; a <= total && sampleIdx.length < 5; a += step) sampleIdx.push(a);
      if (sampleIdx[sampleIdx.length - 1] !== total) sampleIdx.push(total);
      const sizes = await Promise.all(sampleIdx.map(async function (a) {
        try {
          const r = await fetch(buildUrl(rec, surahNum, a), { method: 'HEAD' });
          const cl = r.headers && r.headers.get ? Number(r.headers.get('content-length')) : 0;
          return cl > 0 ? cl : 0;
        } catch (e) { return 0; }
      }));
      const good = sizes.filter(function (x) { return x > 0; });
      if (!good.length) return 0;
      const avg = good.reduce(function (a, b) { return a + b; }, 0) / good.length;
      return Math.round(avg * remaining);
    } catch (e) { return 0; }
  }

  async function downloadSurah(surahNum, btnEl, reciterOverride) {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    // مدير التنزيلات يستكمل سورة قارئ بعينه دون تغيير قارئك الافتراضي.
    const rec = reciterOverride && RECITERS[reciterOverride]
      ? reciterOverride : normalizeReciter(S.rec);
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

    function updateDlLabel(txt, active, pct) {
      state.dlProgress = txt;
      state.dlPct = (typeof pct === 'number') ? Math.max(0, Math.min(100, Math.round(pct))) : null;
      const readerBtn = btnEl || document.getElementById('dl-surah-btn');
      if (readerBtn && readerBtn.id !== 'dl-manager-start') {
        readerBtn.classList.toggle('active', !!active);
        readerBtn.innerHTML = ic(active ? 'check' : 'download', 18) + ' ' + txt;
      }
      // مدير التنزيلات: شريط 0-100 حيّ إن كانت الصفحة مفتوحة.
      const live = document.getElementById('dl-live');
      if (live) {
        if (state.dlPct === null) { live.hidden = true; }
        else {
          live.hidden = false;
          const fill = document.getElementById('dl-live-fill');
          const txtEl = document.getElementById('dl-live-text');
          const bar = document.getElementById('dl-live-bar');
          if (fill) fill.style.width = state.dlPct + '%';
          if (bar) bar.setAttribute('aria-valuenow', String(state.dlPct));
          if (txtEl) txtEl.textContent = txt;
        }
      }
      renderBar();
    }
    function dlLabel(doneCount) {
      const pct = total ? Math.floor((Math.min(doneCount, total) / total) * 100) : 0;
      return { pct: pct, txt: 'جاري التنزيل ' + N(pct) + '% (' + N(Math.min(doneCount, total)) + '/' + N(total) + ' آية)…' };
    }

    // Revalidate first: an already-complete set needs no download, and
    // a partial set resumes from the ayahs already cached.
    const curStats = await getAudioCacheStats();
    const existing = (curStats.surahs || []).filter(function (it) { return it.key === key; })[0];
    const rawExisting = await (async function () {
      try {
        const c = await caches.open(AUDIO_CACHE);
        const ks = await c.keys();
        return countCachedBySurah(ks)[key] || 0;
      } catch (e) { return 0; }
    })();
    if (existing && existing.complete) {
      updateDlLabel('متاحة أوفلاين ✓', true);
      window.NoorApp.toast('السورة منزّلة كاملة ومتاحة دون إنترنت ✓');
      return;
    }
    if (curStats.fileCount >= MAX_AUDIO_CACHE_FILES || curStats.estBytes >= MAX_AUDIO_CACHE_BYTES) {
      window.NoorApp.toast('بلغت ذاكرة التلاوات الحد الأقصى (250 ميجابايت) — احذف بعض السور من الإعدادات أولًا');
      return;
    }

    // Product decision: recitation is an ONLINE feature by default;
    // offline only via this explicit download (no bundled audio).
    // Confirm with the estimated size first, unless every ayah is
    // already on device and this is only local verification/stamping.
    if (rawExisting < total) {
      const remaining = total - (existing ? existing.files : 0);
      const estBytes = await estimateDownloadBytes(rec, s.number, total, remaining);
      const sizeTxt = estBytes > 0
        ? 'الحجم التقديري: ~' + formatMb(estBytes) + ' MB. '
        : '';
      const okDl = (typeof window !== 'undefined' && typeof window.confirm === 'function')
        ? window.confirm('التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت.\n' +
            'تنزيل سورة ' + surahNum + ' بصوت ' + ((RECITERS[rec] && RECITERS[rec].name) || rec) +
            ' (' + remaining + ' آية متبقية من ' + total + '). ' + sizeTxt +
            'المصدر: everyayah.com. متابعة؟')
        : true;
      if (!okDl) return;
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

    { const l0 = dlLabel(done); updateDlLabel(l0.txt, false, l0.pct); }

    try {
      if (typeof caches === 'undefined') throw new Error('Cache API unavailable');
      const cache = await caches.open(AUDIO_CACHE);

      // Alignment timing gives the expected ayah length used to
      // reject frame-boundary truncations during validation.
      const alignMap = await loadAlignmentForSurah(rec, s.number).catch(function () { return null; });

      const batchSize = 4;
      for (let start = 1; start <= total && !firstError; start += batchSize) {
        const tasks = [];
        for (let a = start; a < start + batchSize && a <= total; a++) {
          tasks.push((async function (ayahNum) {
            try {
              if (firstError) return;
              const url = buildUrl(rec, s.number, ayahNum);
              const expDur = expectedFromMap(alignMap, ayahNum);
              // An existing entry is NOT trusted by existence: a
              // truncated stub used to be skipped here forever and
              // counted as downloaded. Validate fully; a valid legacy
              // entry is stamped locally (no network), a suspect one
              // is evicted and refetched below.
              const v = await validateCachedEntry(cache, url, expDur);
              if (v && v.ok) {
                if (!v.wasVerified) done++;
                return;
              }
              const replacing = !!(v && !v.ok);
              if (replacing) await cache.delete(url).catch(function () {});
              // Atomic verified fetch: complete body, Content-Length
              // match, full MP3 frame parse, expected-duration check.
              // Nothing is written unless all of it passes.
              const got = await fetchVerifiedAudio(url, null, expDur);
              const size = got.buf.byteLength;
              if (!replacing &&
                  (projectedBytes + size > MAX_AUDIO_CACHE_BYTES || projectedFiles + 1 > MAX_AUDIO_CACHE_FILES)) {
                const capErr = new Error('Audio cache cap reached');
                capErr.code = 'cap';
                throw capErr;
              }
              if (!replacing) { projectedBytes += size; projectedFiles += 1; }
              await putVerifiedAudio(cache, url, got.buf, got.info);
              done++;
            } catch (e) {
              if (!firstError) firstError = e;
            }
          })(a));
        }
        await Promise.all(tasks);
        { const lb = dlLabel(done); updateDlLabel(lb.txt, false, lb.pct); }
      }
      if (firstError) throw firstError;

      // Only claim offline availability for a verified complete set.
      await syncDownloadedFlags();
      const status = getDownloadStatus(s.number, rec);
      downloadingKey = '';
      state.dlProgress = '';
      state.dlPct = null;
      if (status.complete && status.files >= total) {
        if (!S.dlAudio || typeof S.dlAudio !== 'object') S.dlAudio = {};
        S.dlAudio[key] = true;
        window.NoorApp.sv();
        updateDlLabel('متاحة أوفلاين ✓', true);
        window.NoorApp.toast('تم تنزيل السورة كاملة للاستماع دون إنترنت ✓');
      } else {
        updateDlLabel('منزّلة جزئيًا ' + N(Math.floor((status.files / total) * 100)) + '% (' + N(status.files) + '/' + N(total) + ') — أكمل التنزيل', false);
        window.NoorApp.toast('التنزيل غير مكتمل (' + N(status.files) + '/' + N(total) + ' آية) — اضغط «أكمل التنزيل» عند عودة الاتصال.');
      }
    } catch (e) {
      downloadingKey = '';
      state.dlProgress = '';
      state.dlPct = null;
      await syncDownloadedFlags().catch(function () {});
      const status = getDownloadStatus(s.number, rec);
      const partialLabel = status.files > 0
        ? 'منزّلة جزئيًا ' + N(Math.floor((status.files / total) * 100)) + '% (' + N(status.files) + '/' + N(total) + ') — أكمل التنزيل'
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

  // Resolve what the element should actually play for an ayah URL.
  // Root cause of "downloaded surah does not play offline in the
  // APK": downloads go to Cache Storage (noor-audio-v1), but play()
  // always assigned the remote everyayah URL and relied on the
  // service worker to intercept it — and the SW is deliberately not
  // registered under Capacitor, so offline playback hit the network
  // and failed despite the file being on the device. Fix: if the
  // ayah is in the cache, play it from a blob: URL directly (works
  // in the APK and on the web, no SW needed); only a cache miss
  // uses the remote URL. A cached entry that is not plausible audio
  // (error page / truncated stub) is evicted and treated as a miss.
  async function resolvePlayableSrc(url, forceRemote, expectedDur) {
    const isOnline = (typeof navigator === 'undefined' || navigator.onLine !== false);
    if (!forceRemote && isOnline && preloadedNext && preloadedNext.url === url) {
      const hit = preloadedNext;
      preloadedNext = null;
      if (preloadUrl === url) preloadUrl = '';
      return { src: hit.blobUrl, blob: true, duration: hit.duration || 0, fromMemoryPreload: true };
    }
    if (!forceRemote && typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE);
        const v = await validateCachedEntry(cache, url, expectedDur || 0);
        if (v && v.ok) {
          const blob = new Blob([v.buf], { type: 'audio/mpeg' });
          return { src: URL.createObjectURL(blob), blob: true, duration: v.info.duration };
        }
        if (v && !v.ok) await cache.delete(url).catch(function () {});
      } catch (e) {}
    }
    return { src: url, blob: false, duration: 0 };
  }

  async function hasMp3Header(blob) {
    try {
      const buf = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
      // ID3 tag or MPEG frame sync (0xFF 0xFB/F3/F2...). A cached
      // error page/partial stub with audio mime poisoned playback:
      // play() hung on undecodable bytes with no error event.
      return (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
             (buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0);
    } catch (e) { return false; }
  }

  function revokeBlobUrl(u) {
    if (u) { try { URL.revokeObjectURL(u); } catch (e) {} }
  }

  // opts: { internal } automatic advance/retry (does NOT reset the
  // retry budget; absence = user-initiated, which does),
  // { forceReload } reset the element source before assigning,
  // { resumeAt } seek to this position once the new source can play.
  async function play(surahNum, ayahNum, keepRepeat, fromQueue, opts) {
    opts = opts || {};
    const audio = ensureAudioEl();
    if (!audio) return;
    const myGen = ++playGen;
    switchingSrc = true;
    assignedPlayGen = 0;
    assignedSrc = ''; // invalidate old source identity immediately
    if (session) assignedGen = session.begin();
    pendingResume = null;
    stopWatchdog();
    stopWordSync();
    if (!audio.paused) {
      try { audio.pause(); } catch (e) {}
    }
    if (!fromQueue) state.queue = null;
    if (!opts.internal) autoRetry = 0; // user-initiated: fresh budget
    if (preloadAbort) {
      try { preloadAbort.abort(); } catch (e) {}
      preloadAbort = null;
    }
    preloadUrl = '';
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
    if (!s) {
      switchingSrc = false;
      if (session) session.markIdle();
      return;
    }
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
    if (preloadedNext && preloadedNext.url !== url) clearPreloadedNext();
    // A retry of a blob source that just failed, while online, means
    // the cached copy itself is suspect (truncated/corrupt): evict
    // it and fetch fresh instead of failing on the same bytes twice.
    const evictBlob = !!(opts.forceReload && currentWasBlob &&
      currentRemoteUrl === url && currentSuspect &&
      (typeof navigator === 'undefined' || navigator.onLine !== false));
    if (evictBlob && typeof caches !== 'undefined') {
      try {
        const c = await caches.open(AUDIO_CACHE);
        await c.delete(url);
      } catch (e) {}
      if (myGen !== playGen) return;
    }
    // Load word-timing alignment without stalling first-tap playback:
    // use cached in-memory alignment synchronously if ready, and populate
    // in the background otherwise so user gesture stays intact.
    currentSegments = null;
    expectedDurSec = 0;
    expectedFor = activeRec + ':' + s.number + ':' + aNum;
    const applyAlign = function (map) {
      if (!map || state.surah !== s.number || state.ayah !== aNum || myGen !== playGen) return;
      currentSegments = sanitizeSegments(map[String(aNum)]);
      if (currentSegments && currentSegments.length) {
        expectedDurSec = currentSegments[currentSegments.length - 1][3] / 1000;
      }
      if (state.playing) startWordSync();
    };
    const memMap = alignMem[activeRec + ':' + s.number];
    if (memMap) applyAlign(memMap);
    else loadAlignmentForSurah(activeRec, s.number).then(applyAlign).catch(function () {});

    const resolved = await resolvePlayableSrc(url, evictBlob, expectedDurSec);
    if (myGen !== playGen) { if (resolved.blob) revokeBlobUrl(resolved.src); return; }
    if (!resolved.blob && typeof navigator !== 'undefined' && navigator.onLine === false) {
      switchingSrc = false;
      stopWatchdog();
      stopWordSync();
      resumeAfterFocusLoss = false;
      pendingFocusResume = false;
      state.playing = false;
      state.loading = false;
      state.errorMsg = 'التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت. القراءة والتفسير يعملان دون إنترنت.';
      if (session) session.markIdle();
      stopNativeService('offline');
      renderBar();
      highlightCurrent();
      window.NoorApp.toast(state.errorMsg);
      return;
    }

    const prevBlobUrl = currentBlobUrl;
    if (opts.forceReload) {
      // Force a genuinely fresh load: a wedged element does not
      // recover by re-playing the same src.
      try { audio.pause(); } catch (e) {}
      audio.removeAttribute('src');
      try { audio.load(); } catch (e) {}
    }
    if (audio.src !== resolved.src) audio.src = resolved.src;
    else { try { audio.currentTime = 0; } catch (e) {} }
    assignedSrc = resolved.src;
    assignedPlayGen = myGen;
    currentRemoteUrl = url;
    currentWasBlob = resolved.blob;
    currentParsedDur = resolved.duration || 0;
    if (!opts.internal) currentSuspect = false;
    currentBlobUrl = resolved.blob ? resolved.src : '';
    if (prevBlobUrl && prevBlobUrl !== currentBlobUrl) revokeBlobUrl(prevBlobUrl);
    if (opts.resumeAt && opts.resumeAt > 0.5) {
      pendingResume = { gen: myGen, src: resolved.src, pos: opts.resumeAt };
    }
    audio.volume = ducked ? Math.max(0, Math.min(1, baseVolume() * 0.2)) : baseVolume();
    audio.playbackRate = currentSpeed();
    state.loading = true;
    armWatchdog();

    renderBar();
    highlightCurrent();

    // Audio focus + foreground service first: if focus is denied/delayed
    // (call, other app) or the background FGS start is rejected, do not
    // start audible playback and do not claim a playing state.
    if (fromQueue && !nativeServiceStopped) {
      // Continuous advance within a playing session: focus/service
      // already held; just refresh metadata, never block the next
      // ayah on a fresh focus request.
      state.playing = true;
      syncMediaSession();
    } else {
      const nativeOk = await ensureNativePlaying();
      if (myGen !== playGen) return;
      if (!nativeOk) {
        switchingSrc = false;
        stopWatchdog();
        return;
      }
    }

    switchingSrc = false;
    try {
      await audio.play();
      if (myGen !== playGen) return;
      if (session) session.markPlaying(assignedGen);
      state.loading = false;
      state.playing = true;
      if (!playingSince) playingSince = Date.now();
      armWatchdog();
      renderBar();
      startWordSync();
    } catch (e) {
      if (myGen !== playGen) return;
      // NotAllowedError = autoplay/focus policy, not a network
      // failure: retrying in a loop cannot fix it.
      if (e && e.name === 'NotAllowedError') {
        onAudioFail('اضغط زر التشغيل لبدء التلاوة.', false);
        return;
      }
      onAudioFail('تعذّر تشغيل التلاوة — تحقق من الاتصال بالإنترنت.', true,
        audio.currentTime || 0);
    }
  }

  // Retry after a network error restarts the SAME ayah with the SAME
  // repeat session (xN remaining / infinite / range): keepRepeat.
  // User-initiated by default (fresh retry budget, force reload,
  // resume from current position); system resumes (audio-focus
  // regain) pass userInitiated=false so they cannot launder the cap.
  function retry(userInitiated) {
    if (!state.active) return;
    const audio = ensureAudioEl();
    const pos = (!currentSuspect && audio && !audio.ended && audio.currentTime > 0.5)
      ? audio.currentTime : 0;
    play(state.surah, state.ayah, true, !!state.queue, {
      internal: userInitiated === false,
      forceReload: true,
      resumeAt: pos
    });
  }

  function togglePlay(userInitiated) {
    const audio = ensureAudioEl();
    if (!audio || !state.active) return;
    // Tapping during load/advance used to spawn a retry of the same
    // ayah and fight the in-flight load; ignore until it settles.
    if (session && session.toggleAction(audio.paused, !!state.errorMsg) === 'ignore' &&
        !state.errorMsg) return;
    if (audio.paused) {
      if (state.errorMsg || state.loading || !audio.src || audio.ended ||
          currentSuspect || (audio.currentTime === 0 && audio.readyState < 2 && assignedSrc)) {
        retry(userInitiated);
      } else {
        // Plain pause/resume: resume in place so position AND the
        // remaining repeat count survive untouched.
        if (userInitiated !== false) autoRetry = 0;
        const myGen = playGen;
        ensureNativePlaying().then(function (ok) {
          if (!ok || myGen !== playGen || !state.active) return;
          switchingSrc = false;
          audio.play().then(function () {
            if (myGen === playGen) {
              if (session) session.markPlaying(assignedGen);
              armWatchdog();
            }
          }).catch(function () {
            if (myGen === playGen) onAudioFail();
          });
        });
      }
    } else {
      switchingSrc = false;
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
    if (state.active) togglePlay(false);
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
    currentSpeed();
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    const S = window.NoorApp.S;
    S.audioSpeed = SPEEDS[state.speedIdx];
    window.NoorApp.sv();
    if (elAudio) elAudio.playbackRate = S.audioSpeed;
    renderBar();
    if (state.active) syncMediaSession();
  }

  function setReciter(rec) {
    const S = window.NoorApp.S;
    S.rec = normalizeReciter(rec);
    window.NoorApp.sv();
    if (state.active) {
      // Changing reciter restarts the ayah in the new voice but keeps
      // the repeat session (xN remaining / infinite / range).
      clearPreloadedNext();
      play(state.surah, state.ayah, true, !!state.queue);
    } else {
      playGen++;
      cancelPreload();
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
    switchingSrc = false;
    lastNativeSig = '';
    resumeAfterFocusLoss = false;
    pendingFocusResume = false;
    pausedForFocusLoss = false;
    restoreDuckVolume();
    const audio = ensureAudioEl();
    stopWatchdog();
    cancelPreload();
    playingSince = 0;
    assignedSrc = '';
    assignedPlayGen = 0;
    if (session) session.markIdle();
    pendingResume = null;
    currentRemoteUrl = '';
    currentWasBlob = false;
    expectedDurSec = 0;
    expectedFor = '';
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
    revokeBlobUrl(currentBlobUrl);
    currentBlobUrl = '';
    highlightCurrent();
    renderBar();
    syncMediaSession();
  }

  var QURAN_ROUTES = { quran: 1, surah: 1, mushaf: 1, page: 1 };
  function onRouteChange(page) {
    var away = !QURAN_ROUTES[page];
    if (away) state.drawerOpen = false; // «المزيد» never follows the user
    if (away !== state.awayFromQuran) {
      state.awayFromQuran = away;
      renderBar();
    } else if (away) {
      renderBar();
    }
  }

  function renderBar() {
    const bar = document.getElementById('audio-bar');
    if (!bar) return;
    if (!state.active) {
      bar.classList.add('hidden');
      bar.classList.remove('audio-bar-mini');
      bar.innerHTML = '';
      return;
    }
    if (state.awayFromQuran) {
      // Sheet belongs to the mushaf page only. Away from it: nothing
      // when paused; a slim mini indicator while playing/loading so
      // background playback is visible and pausable, tap returns.
      state.drawerOpen = false;
      if (!state.playing && !state.loading) {
        bar.classList.add('hidden');
        bar.classList.remove('audio-bar-mini');
        bar.innerHTML = '';
        return;
      }
      const N2 = window.NoorApp.N;
      const ic2 = window.NoorApp.icon;
      bar.classList.remove('hidden');
      bar.classList.add('audio-bar-mini');
      bar.innerHTML =
        '<button class="audio-mini-open" type="button" onclick="NoorApp.go(\'surah\',\'' + state.surah + ':' + state.ayah + '\')" aria-label="العودة إلى التلاوة">' +
          '<strong class="quran-text" translate="no">' + state.surahName + '</strong>' +
          '<span>آية ' + N2(state.ayah) + '/' + N2(state.ayahCount) + (state.loading && !state.playing ? ' · جاري التحميل…' : '') + '</span>' +
        '</button>' +
        '<button class="btn-mini on audio-play" type="button" aria-label="' + (state.playing ? 'إيقاف مؤقت' : 'تشغيل') + '" onclick="NoorAudio.togglePlay()">' + (state.playing ? ic2('pause', 20) : ic2('play', 20)) + '</button>' +
        '<button class="btn-mini" type="button" aria-label="إغلاق المشغل" onclick="NoorAudio.stop()">' + ic2('close', 18) + '</button>';
      return;
    }
    bar.classList.remove('audio-bar-mini');
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const ic = window.NoorApp.icon;
    const rec = normalizeReciter(S.rec);
    const speed = currentSpeed();
    const isDl = isSurahDownloaded(state.surah);
    const dlStatus = getDownloadStatus(state.surah);
    const dlLabel = state.dlProgress || (isDl
      ? 'متاحة أوفلاين ✓'
      : (dlStatus.files > 0
        ? 'منزّلة جزئيًا ' + N(Math.floor((dlStatus.files / (dlStatus.expected || state.ayahCount)) * 100)) + '% (' + N(dlStatus.files) + '/' + N(dlStatus.expected || state.ayahCount) + ') — أكمل التنزيل'
        : 'نزّل السورة'));
    bar.classList.remove('hidden');

    const loadingHtml = (state.loading && !state.playing)
      ? '<div class="audio-error" role="status"><span>جاري تحميل التلاوة…</span></div>'
      : '';
    const errorHtml = state.errorMsg
      ? '<div class="audio-error" role="alert">' +
          '<span>' + ic('alert', 16) + ' ' + state.errorMsg + '</span>' +
          '<button class="btn-mini on" type="button" onclick="NoorAudio.retry()">' + ic('refresh', 16) + ' حاول تاني</button>' +
        '</div>'
      : '';

    const extraHtml = state.drawerOpen
      ? '<div class="audio-extra">' +
          '<div class="row audio-secondary">' +
            '<button class="btn-mini ' + ((state.repeat || state.repeatLeft > 0) ? 'on' : '') + '" type="button" aria-label="تكرار الآية" aria-pressed="' + (state.repeat || state.repeatLeft > 0) + '" onclick="NoorAudio.toggleRepeat()">' + ic('repeat', 17) + ' <span>تكرار</span></button>' +
            '<button class="btn-mini" type="button" aria-label="السرعة" onclick="NoorAudio.cycleSpeed()">السرعة ' + speed + '×</button>' +
            '<button class="btn-mini ' + (isDl ? 'on' : '') + '" type="button" onclick="NoorAudio.downloadSurah(' + state.surah + ')">' + ic(isDl ? 'check' : 'download', 17) + '<span>' + dlLabel + '</span></button>' +
            (isDl ? '<button class="btn-mini" type="button" onclick="NoorAudio.deleteSurahDownload(null,' + state.surah + ').then(function(){NoorAudio.refreshBar();})">' + ic('x', 17) + '<span>حذف التنزيل</span></button>' : '') +
          '</div>' +
          '<div class="mut" style="font-size:0.82rem;margin-top:6px">' + (isDl
            ? 'هذه السورة منزّلة وتعمل دون إنترنت.'
            : 'التلاوة تعمل بالإنترنت، ونزّل السورة لسماعها دون إنترنت.') + '</div>' +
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
        '<div class="audio-title">' +
          '<strong class="quran-text" translate="no">' + state.surahName + '</strong>' +
          '<span>آية ' + N(state.ayah) + '/' + N(state.ayahCount) + '</span>' +
          (state.repeat ? '<span class="badge">تكرار مستمر</span>' : (state.repeatLeft > 0 ? '<span class="badge">متبقي ' + N(state.repeatLeft) + '</span>' : '')) +
          (state.queue ? '<span class="badge">' + window.NoorApp.escHtml(state.queue.name) + ' · سورة ' + N(state.queue.idx + 1) + '/' + N(state.queue.items.length) + '</span>' : '') +
          (state.sleepSec > 0 && !state.drawerOpen ? '<span id="sleep-rem" class="badge">' + formatSleepRem() + '</span>' : '') +
        '</div>' +
        '<select class="audio-reciter" aria-label="تغيير القارئ" onchange="NoorAudio.setReciter(this.value)">' +
          Object.entries(RECITERS).map(function (kv) {
            return '<option value="' + kv[0] + '" ' + (kv[0] === rec ? 'selected' : '') + '>' + kv[1].name + '</option>';
          }).join('') +
        '</select>' +
        '<div class="audio-controls">' +
          '<button class="btn-mini" type="button" aria-label="الآية السابقة" onclick="NoorAudio.prevAyah()">' + ic('skipPrev', 18) + '</button>' +
          '<button class="btn-mini on audio-play" type="button" aria-label="' + (state.playing ? 'إيقاف مؤقت' : 'تشغيل') + '" onclick="NoorAudio.togglePlay()">' + (state.playing ? ic('pause', 20) : ic('play', 20)) + '</button>' +
          '<button class="btn-mini" type="button" aria-label="الآية التالية" onclick="NoorAudio.nextAyah()">' + ic('skipNext', 18) + '</button>' +
          '<button class="btn-mini audio-more ' + (state.drawerOpen || state.rangeActive || state.sleepSec > 0 ? 'on' : '') + '" type="button" aria-expanded="' + state.drawerOpen + '" onclick="NoorAudio.toggleDrawer()">' + ic('timer', 17) + ' <span>المزيد</span></button>' +
          '<button class="btn-mini" type="button" aria-label="إغلاق المشغل" onclick="NoorAudio.stop()">' + ic('close', 18) + '</button>' +
        '</div>' +
      '</div>' +
      loadingHtml +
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
    refreshBar: renderBar,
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
    onRouteChange: onRouteChange,
    setSleepTimer: setSleepTimer,
    toggleRangeLoop: toggleRangeLoop,
    stop: stop,
    highlightCurrent: highlightCurrent
  };
})();
