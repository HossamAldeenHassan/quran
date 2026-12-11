(function () {
  'use strict';

  /* تسجيل جلسة التسميع (اختياري، موقوف افتراضيًا).
     - يعمل بميكروفون ثانٍ مستقل عن محرك Tilawa (المحرك لا يعرض
       الـstream الخاص به)؛ فشله لا يوقف الجلسة ولا يمس المؤشر الصارم.
     - التخزين IndexedDB محلي فقط، بسقف: آخر 10 جلسات و50MB إجمالًا
       (الأقدم يُحذف تلقائيًا)، وسقف 25MB للجلسة الواحدة.
     - لا يدخل النسخة الاحتياطية JSON لحجمه؛ المشاركة/التنزيل يدويًا.
     - إن غاب MediaRecorder أو getUserMedia تُخفى الميزة بهدوء. */
  const DB_NAME = 'noor-tasmie-recordings';
  const STORE = 'recordings';
  const MAX_SESSIONS = 10;
  const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
  const MAX_ONE_BYTES = 25 * 1024 * 1024;

  let recorder = null;
  let recStream = null;
  let recChunks = [];
  let recBytes = 0;
  let recMeta = null;
  let recStartedAt = 0;
  let recStopPromise = null;

  function supported() {
    return typeof window !== 'undefined' &&
      typeof window.MediaRecorder === 'function' &&
      !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
      typeof indexedDB !== 'undefined';
  }

  function readMainState() {
    try {
      const raw = localStorage.getItem('noor');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function enabled() {
    return supported() && readMainState().recTasmie === true;
  }

  function setEnabled(v) {
    try {
      const st = readMainState();
      st.recTasmie = !!v;
      localStorage.setItem('noor', JSON.stringify(st));
      return true;
    } catch (e) {
      return false;
    }
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function txDone(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error || new Error('aborted')); };
    });
  }

  async function list() {
    if (typeof indexedDB === 'undefined') return [];
    const db = await openDb();
    try {
      const rows = await new Promise(function (resolve, reject) {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
      return rows
        .filter(function (r) { return r && r.id && r.blob; })
        .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    } finally {
      db.close();
    }
  }

  async function usage() {
    const rows = await list().catch(function () { return []; });
    let bytes = 0;
    rows.forEach(function (r) { bytes += Number(r.size) || (r.blob ? r.blob.size : 0); });
    return { count: rows.length, bytes: bytes, maxSessions: MAX_SESSIONS, maxBytes: MAX_TOTAL_BYTES };
  }

  async function remove(id) {
    const db = await openDb();
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      await txDone(tx);
    } finally {
      db.close();
    }
  }

  async function clearAll() {
    const db = await openDb();
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      await txDone(tx);
    } finally {
      db.close();
    }
  }

  // فرض السقف بعد كل حفظ: الأحدث يبقى، وما زاد عن العدد/الحجم يُحذف.
  async function enforceCaps() {
    const rows = await list();
    let total = 0;
    const doomed = [];
    rows.forEach(function (r, i) {
      total += Number(r.size) || (r.blob ? r.blob.size : 0);
      if (i >= MAX_SESSIONS || total > MAX_TOTAL_BYTES) doomed.push(r.id);
    });
    for (let i = 0; i < doomed.length; i++) {
      await remove(doomed[i]).catch(function () {});
    }
    return doomed.length;
  }

  function pickMime() {
    const candidates = [
      'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg'
    ];
    for (let i = 0; i < candidates.length; i++) {
      try {
        if (window.MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
      } catch (e) {}
    }
    return '';
  }

  function isRecording() {
    return !!(recorder && recorder.state !== 'inactive');
  }

  // يبدأ التسجيل إن كان مفعّلًا؛ أي فشل يرجع false دون كسر الجلسة.
  async function start(meta) {
    if (!enabled() || isRecording()) return false;
    try {
      recStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      const mime = pickMime();
      const opts = { audioBitsPerSecond: 32000 };
      if (mime) opts.mimeType = mime;
      recorder = new window.MediaRecorder(recStream, opts);
      recChunks = [];
      recBytes = 0;
      recMeta = meta || {};
      recStartedAt = Date.now();
      recorder.ondataavailable = function (ev) {
        if (ev.data && ev.data.size) {
          recChunks.push(ev.data);
          recBytes += ev.data.size;
          if (recBytes >= MAX_ONE_BYTES && recorder && recorder.state === 'recording') {
            try { recorder.stop(); } catch (e) {}
          }
        }
      };
      recorder.start(1000);
      return true;
    } catch (e) {
      stopStream();
      recorder = null;
      return false;
    }
  }

  function stopStream() {
    if (recStream) {
      try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      recStream = null;
    }
  }

  // يوقف ويحفظ (إن وُجد صوت فعلي ≥ ثانيتين) ويرجع سجل التسجيل أو null.
  function stopAndSave() {
    if (recStopPromise) return recStopPromise;
    if (!recorder) return Promise.resolve(null);
    const rec = recorder;
    const meta = recMeta || {};
    const startedAt = recStartedAt;
    recStopPromise = new Promise(function (resolve) {
      let settled = false;
      const finish = async function () {
        if (settled) return;
        settled = true;
        recorder = null;
        recMeta = null;
        stopStream();
        try {
          const type = rec.mimeType || (recChunks[0] && recChunks[0].type) || 'audio/webm';
          const blob = new Blob(recChunks, { type: type });
          recChunks = [];
          const durationSec = Math.round((Date.now() - startedAt) / 1000);
          if (!blob.size || durationSec < 2) { resolve(null); return; }
          const row = {
            id: String(meta.id || ('rec-' + startedAt)),
            ts: startedAt,
            surah: Math.max(1, Math.min(114, Number(meta.surah) || 1)),
            surahName: String(meta.surahName || '').slice(0, 60),
            fromAyah: Math.max(1, Number(meta.fromAyah) || 1),
            toAyah: Math.max(1, Number(meta.toAyah) || 1),
            durationSec: durationSec,
            size: blob.size,
            type: type,
            blob: blob
          };
          const db = await openDb();
          try {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put(row);
            await txDone(tx);
          } finally {
            db.close();
          }
          await enforceCaps().catch(function () {});
          resolve(row);
        } catch (e) {
          resolve(null);
        }
      };
      rec.onstop = finish;
      rec.onerror = finish;
      try {
        if (rec.state !== 'inactive') rec.stop();
        else finish();
      } catch (e) {
        finish();
      }
      // لا تعلّق الإيقاف أبدًا إن لم يصل حدث stop من المتصفح.
      setTimeout(finish, 4000);
    }).then(function (row) {
      recStopPromise = null;
      return row;
    });
    return recStopPromise;
  }

  function extFor(type) {
    if (/mp4/.test(type || '')) return 'm4a';
    if (/ogg/.test(type || '')) return 'ogg';
    return 'webm';
  }

  // مشاركة عبر Web Share إن أمكن، وإلا تنزيل الملف. يرجع 'shared'|'downloaded'|'cancelled'.
  async function share(id) {
    const rows = await list();
    const row = rows.filter(function (r) { return r.id === id; })[0];
    if (!row) throw new Error('not-found');
    const name = 'tasmie-' + row.surah + '-' + row.fromAyah + '-' + row.toAyah + '.' + extFor(row.type);
    try {
      const file = new File([row.blob], name, { type: row.type || 'audio/webm' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: 'تسجيل جلسة تسميع' });
        return 'shared';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // سقوط للتنزيل أدناه
    }
    const url = URL.createObjectURL(row.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return 'downloaded';
  }

  window.NoorTasmieRec = {
    supported: supported,
    enabled: enabled,
    setEnabled: setEnabled,
    start: start,
    stopAndSave: stopAndSave,
    isRecording: isRecording,
    list: list,
    usage: usage,
    remove: remove,
    clearAll: clearAll,
    share: share,
    MAX_SESSIONS: MAX_SESSIONS,
    MAX_TOTAL_BYTES: MAX_TOTAL_BYTES
  };
})();
