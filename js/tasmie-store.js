(function () {
  'use strict';

  const STORAGE_KEY = 'noor_tasmie_stats_v1';
  const MAX_SESSIONS = 100;
  const MAX_RECURRING = 200;

  function cleanStr(val, maxLen) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/[<>'"`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 120);
  }

  function clampInt(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const r = Math.round(n);
    return r < min ? min : (r > max ? max : r);
  }

  function localDateStr(ts) {
    const d = ts ? new Date(ts) : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseDayIndex(dateStr) {
    const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return Math.floor(Date.UTC(y, mo - 1, d) / 86400000);
  }

  function sanitize(raw) {
    const out = { sessions: [], recurring: {} };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    if (Array.isArray(raw.sessions)) {
      const seenIds = {};
      for (let i = 0; i < raw.sessions.length && out.sessions.length < MAX_SESSIONS; i++) {
        const s = raw.sessions[i];
        if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
        const ts = clampInt(s.ts, 1000000000000, 9999999999999, Date.now());
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(s.date || '')) ? String(s.date) : localDateStr(ts);
        const surah = clampInt(s.surah, 1, 114, 1);
        const fromAyah = clampInt(s.fromAyah, 1, 286, 1);
        const toAyah = clampInt(s.toAyah, fromAyah, 286, fromAyah);
        const kind = (s.kind === 'hifz-voice' || s.kind === 'hifz-mcq') ? s.kind : 'tasmie';
        const id = cleanStr(s.id, 48) || (ts + '-' + surah + '-' + i);
        if (seenIds[id]) continue;
        seenIds[id] = true;
        out.sessions.push({
          id: id,
          ts: ts,
          date: date,
          kind: kind,
          surah: surah,
          surahName: cleanStr(s.surahName, 60) || ('سورة ' + surah),
          fromAyah: fromAyah,
          toAyah: toAyah,
          score: clampInt(s.score, 0, 100, 0),
          correct: clampInt(s.correct, 0, 10000, 0),
          total: clampInt(s.total, 0, 10000, 0),
          errors: clampInt(s.errors, 0, 10000, 0)
        });
      }
      out.sessions.sort(function (a, b) { return b.ts - a.ts; });
      if (out.sessions.length > MAX_SESSIONS) out.sessions = out.sessions.slice(0, MAX_SESSIONS);
    }

    if (raw.recurring && typeof raw.recurring === 'object' && !Array.isArray(raw.recurring)) {
      const entries = [];
      const keys = Object.keys(raw.recurring);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        const r = raw.recurring[k];
        if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
        const km = String(k).trim().match(/^(\d{1,3}):(\d{1,3}):(\d{1,4})$/);
        const surah = km ? clampInt(km[1], 1, 114, 1) : clampInt(r.surah, 1, 114, 1);
        const ayah = km ? clampInt(km[2], 1, 286, 1) : clampInt(r.ayah, 1, 286, 1);
        const word = km ? clampInt(km[3], 0, 500, 0) : clampInt(r.word, 0, 500, 0);
        const safeKey = surah + ':' + ayah + ':' + word;
        entries.push({
          key: safeKey,
          surah: surah,
          surahName: cleanStr(r.surahName, 60) || ('سورة ' + surah),
          ayah: ayah,
          word: word,
          wordText: cleanStr(r.wordText, 80),
          label: cleanStr(r.label, 80),
          count: clampInt(r.count, 1, 10000, 1),
          lastTs: clampInt(r.lastTs, 1000000000000, 9999999999999, Date.now())
        });
      }
      entries.sort(function (a, b) {
        return b.count !== a.count ? (b.count - a.count) : (b.lastTs - a.lastTs);
      });
      entries.slice(0, MAX_RECURRING).forEach(function (item) {
        out.recurring[item.key] = item;
      });
    }

    return out;
  }

  function read() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return sanitize(JSON.parse(raw));
      }
    } catch (e) {}
    return { sessions: [], recurring: {} };
  }

  function write(stats) {
    const clean = sanitize(stats);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (e) {}
    return clean;
  }

  function recordSession(entry) {
    if (!entry || typeof entry !== 'object') return read();
    const stats = read();
    const ts = clampInt(entry.ts, 1000000000000, 9999999999999, Date.now());
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')) ? String(entry.date) : localDateStr(ts);
    const surah = clampInt(entry.surah, 1, 114, 1);
    const fromAyah = clampInt(entry.fromAyah, 1, 286, 1);
    const toAyah = clampInt(entry.toAyah, fromAyah, 286, fromAyah);
    const kind = (entry.kind === 'hifz-voice' || entry.kind === 'hifz-mcq') ? entry.kind : 'tasmie';

    const session = {
      id: cleanStr(entry.id, 48) || (ts + '-' + surah + '-' + Math.floor(Math.random() * 1000)),
      ts: ts,
      date: date,
      kind: kind,
      surah: surah,
      surahName: cleanStr(entry.surahName, 60) || ('سورة ' + surah),
      fromAyah: fromAyah,
      toAyah: toAyah,
      score: clampInt(entry.score, 0, 100, 0),
      correct: clampInt(entry.correct, 0, 10000, 0),
      total: clampInt(entry.total, 0, 10000, 0),
      errors: clampInt(entry.errors, 0, 10000, 0)
    };

    stats.sessions.unshift(session);
    if (stats.sessions.length > MAX_SESSIONS) {
      stats.sessions = stats.sessions.slice(0, MAX_SESSIONS);
    }

    if (Array.isArray(entry.mistakeItems)) {
      const seenInSession = {};
      for (let i = 0; i < entry.mistakeItems.length; i++) {
        const m = entry.mistakeItems[i];
        if (!m || typeof m !== 'object') continue;
        const ms = clampInt(m.surah || surah, 1, 114, surah);
        const ma = clampInt(m.ayah || fromAyah, 1, 286, fromAyah);
        const mw = clampInt(m.word, 0, 500, 0);
        const k = ms + ':' + ma + ':' + mw;
        if (k === '__proto__' || k === 'constructor' || k === 'prototype' || seenInSession[k]) continue;
        seenInSession[k] = true;
        const prev = stats.recurring[k];
        stats.recurring[k] = {
          key: k,
          surah: ms,
          surahName: cleanStr(m.surahName, 60) || session.surahName,
          ayah: ma,
          word: mw,
          wordText: cleanStr(m.wordText, 80) || (prev ? prev.wordText : ''),
          label: cleanStr(m.label, 80) || (prev ? prev.label : 'موضع يحتاج تثبيتًا'),
          count: prev ? Math.min(10000, prev.count + 1) : 1,
          lastTs: ts
        };
      }
    }

    return write(stats);
  }

  function removeRecurring(key) {
    const stats = read();
    if (stats.recurring && Object.prototype.hasOwnProperty.call(stats.recurring, key)) {
      delete stats.recurring[key];
      return write(stats);
    }
    return stats;
  }

  function clearSessions() {
    const stats = read();
    stats.sessions = [];
    return write(stats);
  }

  function clearAll() {
    return write({ sessions: [], recurring: {} });
  }

  function getSummary(inputStats, nowTs) {
    const stats = inputStats ? sanitize(inputStats) : read();
    const sessions = stats.sessions || [];
    const daySet = {};
    let scoreSum = 0;

    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      scoreSum += Number(s.score) || 0;
      const idx = parseDayIndex(s.date);
      if (idx !== null) daySet[idx] = true;
    }

    const dayNums = Object.keys(daySet).map(function (k) { return Number(k); }).sort(function (a, b) { return a - b; });
    let bestStreak = 0;
    let run = 0;
    for (let j = 0; j < dayNums.length; j++) {
      if (j === 0 || dayNums[j] === dayNums[j - 1] + 1) {
        run++;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
    }

    const todayIdx = parseDayIndex(localDateStr(nowTs));
    let currentStreak = 0;
    if (todayIdx !== null) {
      let cursor = daySet[todayIdx] ? todayIdx : (daySet[todayIdx - 1] ? (todayIdx - 1) : null);
      while (cursor !== null && daySet[cursor]) {
        currentStreak++;
        cursor--;
      }
    }

    const topRecurring = Object.keys(stats.recurring || {}).map(function (k) {
      return stats.recurring[k];
    }).sort(function (a, b) {
      return b.count !== a.count ? (b.count - a.count) : (b.lastTs - a.lastTs);
    });

    return {
      currentStreak: currentStreak,
      bestStreak: bestStreak,
      totalSessions: sessions.length,
      avgScore: sessions.length ? Math.round(scoreSum / sessions.length) : 0,
      topRecurring: topRecurring,
      recentSessions: sessions.slice(0, 15)
    };
  }

  function readMainState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('noor') || localStorage.getItem('noor_v2');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      }
    } catch (e) {}
    return {};
  }

  function applySavedTheme() {
    const saved = readMainState();
    const theme = saved.theme || (saved.dark ? 'dark' : 'light');
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('dark', theme === 'dark');
      document.body.classList.toggle('sepia', theme === 'sepia');
    }
    return theme;
  }

  function hapticsEnabled() {
    const saved = readMainState();
    return saved.haptics !== false;
  }

  window.NoorTasmieStore = {
    STORAGE_KEY: STORAGE_KEY,
    MAX_SESSIONS: MAX_SESSIONS,
    MAX_RECURRING: MAX_RECURRING,
    localDateStr: localDateStr,
    sanitize: sanitize,
    read: read,
    write: write,
    recordSession: recordSession,
    removeRecurring: removeRecurring,
    clearSessions: clearSessions,
    clearAll: clearAll,
    getSummary: getSummary,
    applySavedTheme: applySavedTheme,
    hapticsEnabled: hapticsEnabled
  };
})();
