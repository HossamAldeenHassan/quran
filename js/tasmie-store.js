(function () {
  'use strict';

  const STORAGE_KEY = 'noor_tasmie_stats_v1';
  const MAX_SESSIONS = 100;
  const MAX_RECURRING = 200;
  // حد فحص عند الاستيراد فقط حتى لا يعلّق ملف ضخم الصفحة؛ الترتيب قبل القصّ
  // يضمن بقاء الأحدث حتى لو كانت الجلسات المستوردة غير مرتبة.
  const MAX_SESSIONS_SCAN = 5000;

  let lastWriteOk = true;
  let lastWriteError = null;
  // نسخة بالذاكرة لآخر حالة تعذّر حفظها (امتلاء الحصة مثلًا) حتى لا تضيع
  // الجلسة بصمت: read() يرجعها، وأي كتابة ناجحة بعدها تحفظها وتمسحها.
  let pendingStats = null;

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

  function sanitizeSurahs(val, fallbackSurah) {
    const seen = {};
    const list = [];
    if (Array.isArray(val)) {
      for (let i = 0; i < val.length && list.length < 114; i++) {
        const n = Math.round(Number(val[i]));
        if (n >= 1 && n <= 114 && !seen[n]) { seen[n] = true; list.push(n); }
      }
    }
    if (!list.length && fallbackSurah) list.push(fallbackSurah);
    return list;
  }

  // أنواع الجلسات المعروفة: تسميع صوتي، اختبار حفظ (صوت/اختيار من
  // متعدد)، تدريبات متشابهات، واختبارات استرجاع متنوعة/إخفاء تدريجي.
  const SESSION_KINDS = ['tasmie', 'hifz-voice', 'hifz-mcq', 'muta-drill', 'retrieval'];
  function sanitizeKind(v) {
    return SESSION_KINDS.indexOf(v) !== -1 ? v : 'tasmie';
  }
  // العدّ الفعّال لموضع متكرر: الاعتراضات («كنت صحيحًا») تُستبعد من
  // كل الإحصائيات والجدولة، وتبقى محفوظة كإشارة جودة فقط.
  function effectiveCount(r) {
    if (!r) return 0;
    return Math.max(0, clampInt(r.count, 0, 10000, 0) - clampInt(r.disputedCount, 0, 10000, 0));
  }

  function sanitize(raw) {
    const out = { sessions: [], recurring: {}, totalSessionsLifetime: 0, disputedTotal: 0 };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

    let parsedSessionCount = 0;
    if (Array.isArray(raw.sessions)) {
      const seenIds = {};
      for (let i = 0; i < raw.sessions.length && i < MAX_SESSIONS_SCAN; i++) {
        const s = raw.sessions[i];
        if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
        const ts = clampInt(s.ts, 1000000000000, 9999999999999, Date.now());
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(s.date || '')) ? String(s.date) : localDateStr(ts);
        const surah = clampInt(s.surah, 1, 114, 1);
        const fromAyah = clampInt(s.fromAyah, 1, 286, 1);
        const toAyah = clampInt(s.toAyah, fromAyah, 286, fromAyah);
        const kind = sanitizeKind(s.kind);
        const id = cleanStr(s.id, 48) || (ts + '-' + surah + '-' + i);
        if (seenIds[id]) continue;
        seenIds[id] = true;
        parsedSessionCount++;
        out.sessions.push({
          id: id,
          ts: ts,
          date: date,
          kind: kind,
          surah: surah,
          surahName: cleanStr(s.surahName, 60) || ('سورة ' + surah),
          // جلسات الاختيار من متعدد قد تغطي سورًا عدة: surahs/rangeLabel
          // يصفان ما غطّته الجلسة فعلًا بدل نسبتها لأول سؤال فقط.
          surahs: sanitizeSurahs(s.surahs, surah),
          rangeLabel: cleanStr(s.rangeLabel, 140),
          fromAyah: fromAyah,
          toAyah: toAyah,
          score: clampInt(s.score, 0, 100, 0),
          correct: clampInt(s.correct, 0, 10000, 0),
          total: clampInt(s.total, 0, 10000, 0),
          errors: clampInt(s.errors, 0, 10000, 0),
          // اعتراضات «كنت صحيحًا» ومواضع «غير مؤكد» وتلميحات مستخدمة
          // في هذه الجلسة: تُحفظ معها حتى تُستبعد من الجدولة/الإحصاء.
          disputed: clampInt(s.disputed, 0, 10000, 0),
          uncertain: clampInt(s.uncertain, 0, 10000, 0),
          hints: clampInt(s.hints, 0, 10000, 0)
        });
      }
      // الترتيب قبل القصّ: الأحدث يبقى دائمًا حتى لو جاءت البيانات غير مرتبة.
      out.sessions.sort(function (a, b) { return b.ts - a.ts; });
      if (out.sessions.length > MAX_SESSIONS) out.sessions = out.sessions.slice(0, MAX_SESSIONS);
    }
    // عدّاد عمر صادق فوق سقف الـ100 جلسة المحفوظة. النسخ القديمة بلا عدّاد
    // تبدأ من عدد الجلسات الموجودة فعلًا (قبل القصّ) لا من الصفر.
    out.totalSessionsLifetime = Math.max(
      clampInt(raw.totalSessionsLifetime, 0, 1000000, 0),
      parsedSessionCount,
      out.sessions.length
    );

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
        const grossCount = clampInt(r.count, 1, 10000, 1);
        const disputedCount = Math.min(grossCount, clampInt(r.disputedCount, 0, 10000, 0));
        const effCount = Math.max(0, grossCount - disputedCount);
        const suspectedCount = Math.min(effCount,
          clampInt(r.suspectedCount, 0, 10000, r.suspected ? 1 : 0));
        entries.push({
          key: safeKey,
          surah: surah,
          surahName: cleanStr(r.surahName, 60) || ('سورة ' + surah),
          ayah: ayah,
          word: word,
          wordText: cleanStr(r.wordText, 80),
          label: cleanStr(r.label, 80),
          count: grossCount,
          // مرات اعترض عليها المستخدم («كنت صحيحًا»): لا تدخل العدّ
          // الفعّال ولا الجدولة، وتبقى إشارة جودة لضبط المحرك لاحقًا.
          disputedCount: disputedCount,
          // confirmed + suspected معًا في العدّ الفعّال، والعلم يفرّق
          // بينهما في العرض: المشتبه فيه لا يُقدَّم كخطأ مؤكد.
          suspectedCount: suspectedCount,
          suspected: effCount > 0 && suspectedCount >= effCount,
          lastTs: clampInt(r.lastTs, 1000000000000, 9999999999999, Date.now())
        });
      }
      entries.sort(function (a, b) {
        const ea = effectiveCount(a), eb = effectiveCount(b);
        return eb !== ea ? (eb - ea) : (b.lastTs - a.lastTs);
      });
      entries.slice(0, MAX_RECURRING).forEach(function (item) {
        out.recurring[item.key] = item;
      });
    }
    // إشارة جودة محلية فقط: كم مرة قال المستخدم «كنت صحيحًا».
    // النسخ القديمة بلا عدّاد تبدأ من مجموع اعتراضات المواضع المحفوظة.
    let disputedFromRecurring = 0;
    Object.keys(out.recurring).forEach(function (k) {
      disputedFromRecurring += out.recurring[k].disputedCount || 0;
    });
    out.disputedTotal = Math.max(
      clampInt(raw.disputedTotal, 0, 1000000, 0), disputedFromRecurring);

    return out;
  }

  function read() {
    if (pendingStats) return sanitize(pendingStats);
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return sanitize(JSON.parse(raw));
      }
    } catch (e) {}
    return { sessions: [], recurring: {}, totalSessionsLifetime: 0, disputedTotal: 0 };
  }

  function notifyWriteProblem(text) {
    // تنبيه مرئي من المخزن نفسه حتى يصل للمستخدم في أي صفحة (تسميع/حفظ/إعدادات)
    // بدل ابتلاع خطأ الحصة بصمت.
    try {
      if (typeof document === 'undefined' || !document.body) return;
      let el = document.getElementById('noor-tasmie-save-toast');
      if (!el) {
        el = document.createElement('div');
        el.id = 'noor-tasmie-save-toast';
        el.setAttribute('role', 'alert');
        el.style.cssText = 'position:fixed;inset-inline:16px;bottom:16px;z-index:9999;' +
          'background:#8a1f1f;color:#fff;border-radius:12px;padding:12px 14px;' +
          'font-weight:700;line-height:1.7;box-shadow:0 8px 24px rgba(0,0,0,.35)';
        document.body.appendChild(el);
      }
      el.textContent = text;
      el.style.display = 'block';
      if (el._hideTimer) clearTimeout(el._hideTimer);
      el._hideTimer = setTimeout(function () { el.style.display = 'none'; }, 9000);
    } catch (e) {}
    try {
      if (typeof window !== 'undefined' && window.dispatchEvent && typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent('noor-tasmie-write-failed'));
      }
    } catch (e) {}
  }

  function trySet(clean) {
    if (typeof localStorage === 'undefined') throw new Error('localStorage unavailable');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  }

  function write(stats) {
    const clean = sanitize(stats);
    try {
      trySet(clean);
      lastWriteOk = true;
      lastWriteError = null;
      pendingStats = null;
    } catch (e) {
      lastWriteError = e;
      // محاولة أخيرة بحجم أصغر (أحدث ٥٠ جلسة وأهم ١٠٠ موضع) قبل الاستسلام:
      // حفظ الجلسة الجديدة أهم من الاحتفاظ بأقدم السجل عند امتلاء الحصة.
      let trimmed = null;
      try {
        const recKeys = Object.keys(clean.recurring).sort(function (a, b) {
          const ra = clean.recurring[a], rb = clean.recurring[b];
          const ea = effectiveCount(ra), eb = effectiveCount(rb);
          return eb !== ea ? eb - ea : rb.lastTs - ra.lastTs;
        }).slice(0, 100);
        const rec = {};
        recKeys.forEach(function (k) { rec[k] = clean.recurring[k]; });
        trimmed = {
          sessions: clean.sessions.slice(0, 50),
          recurring: rec,
          totalSessionsLifetime: clean.totalSessionsLifetime,
          disputedTotal: clean.disputedTotal
        };
        trySet(trimmed);
        lastWriteOk = true;
        lastWriteError = null;
        pendingStats = null;
        notifyWriteProblem('مساحة التخزين المحلي ممتلئة تقريبًا: حُفظت جلستك بعد تقليص أقدم سجل التسميع. يُفضّل تصدير نسخة احتياطية أو مسح بيانات قديمة.');
        return markWriteResult(trimmed, true);
      } catch (e2) {
        lastWriteOk = false;
        lastWriteError = e2;
        pendingStats = clean;
        notifyWriteProblem('تعذّر حفظ إحصائيات التسميع على الجهاز (مساحة التخزين ممتلئة غالبًا). الجلسة ظاهرة الآن لكنها قد تضيع عند إغلاق التطبيق — صدّر نسخة احتياطية أو امسح بيانات قديمة ثم أعد المحاولة.');
      }
    }
    return markWriteResult(clean, lastWriteOk);
  }

  function markWriteResult(stats, ok) {
    // خاصية غير قابلة للعدّ: لا تدخل JSON ولا النسخ الاحتياطي، لكن الصفحات
    // تستطيع فحص result._writeOk لعرض تحذير داخل الملخص أيضًا.
    try {
      Object.defineProperty(stats, '_writeOk', { value: Boolean(ok), enumerable: false });
    } catch (e) {}
    return stats;
  }

  function recordSession(entry) {
    if (!entry || typeof entry !== 'object') return read();
    const stats = read();
    const ts = clampInt(entry.ts, 1000000000000, 9999999999999, Date.now());
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(entry.date || '')) ? String(entry.date) : localDateStr(ts);
    const surah = clampInt(entry.surah, 1, 114, 1);
    const fromAyah = clampInt(entry.fromAyah, 1, 286, 1);
    const toAyah = clampInt(entry.toAyah, fromAyah, 286, fromAyah);
    const kind = sanitizeKind(entry.kind);

    const session = {
      id: cleanStr(entry.id, 48) || (ts + '-' + surah + '-' + Math.floor(Math.random() * 1000)),
      ts: ts,
      date: date,
      kind: kind,
      surah: surah,
      surahName: cleanStr(entry.surahName, 60) || ('سورة ' + surah),
      surahs: sanitizeSurahs(entry.surahs, surah),
      rangeLabel: cleanStr(entry.rangeLabel, 140),
      fromAyah: fromAyah,
      toAyah: toAyah,
      score: clampInt(entry.score, 0, 100, 0),
      correct: clampInt(entry.correct, 0, 10000, 0),
      total: clampInt(entry.total, 0, 10000, 0),
      errors: clampInt(entry.errors, 0, 10000, 0),
      disputed: clampInt(entry.disputed, 0, 10000, 0),
      uncertain: clampInt(entry.uncertain, 0, 10000, 0),
      hints: clampInt(entry.hints, 0, 10000, 0)
    };

    // منع الازدواج على مستوى المخزن نفسه: نفس معرّف الجلسة (رمز التشغيلة
    // من الصفحة) لا يُسجَّل مرتين مهما تعددت مسارات الإنهاء المتزامنة،
    // ولا يزيد عدّاد الأخطاء المتكررة مرة ثانية.
    for (let d = 0; d < stats.sessions.length; d++) {
      if (stats.sessions[d].id === session.id) return markWriteResult(stats, lastWriteOk);
    }

    stats.sessions.unshift(session);
    stats.sessions.sort(function (a, b) { return b.ts - a.ts; });
    if (stats.sessions.length > MAX_SESSIONS) {
      stats.sessions = stats.sessions.slice(0, MAX_SESSIONS);
    }
    stats.totalSessionsLifetime = Math.max(
      clampInt(stats.totalSessionsLifetime, 0, 1000000, 0) + 1,
      stats.sessions.length
    );

    if (Array.isArray(entry.mistakeItems)) {
      const seenInSession = {};
      for (let i = 0; i < entry.mistakeItems.length; i++) {
        const m = entry.mistakeItems[i];
        if (!m || typeof m !== 'object') continue;
        // المعترَض عليه («كنت صحيحًا») لا يدخل الأخطاء المتكررة أصلًا.
        if (m.disputed) continue;
        const ms = clampInt(m.surah || surah, 1, 114, surah);
        const ma = clampInt(m.ayah || fromAyah, 1, 286, fromAyah);
        const mw = clampInt(m.word, 0, 500, 0);
        const k = ms + ':' + ma + ':' + mw;
        if (k === '__proto__' || k === 'constructor' || k === 'prototype' || seenInSession[k]) continue;
        seenInSession[k] = true;
        const prev = stats.recurring[k];
        const isSuspected = Boolean(m.suspected);
        const prevDisputed = prev ? clampInt(prev.disputedCount, 0, 10000, 0) : 0;
        const prevSuspected = prev ? clampInt(prev.suspectedCount, 0, 10000, prev.suspected ? effectiveCount(prev) : 0) : 0;
        const newCount = prev ? Math.min(10000, prev.count + 1) : 1;
        const newEff = Math.max(0, newCount - prevDisputed);
        const newSuspectedCount = Math.min(newEff, prevSuspected + (isSuspected ? 1 : 0));
        stats.recurring[k] = {
          key: k,
          surah: ms,
          surahName: cleanStr(m.surahName, 60) || (prev ? prev.surahName : session.surahName),
          ayah: ma,
          word: mw,
          wordText: cleanStr(m.wordText, 80) || (prev ? prev.wordText : ''),
          label: cleanStr(m.label, 80) || (prev ? prev.label : 'موضع يحتاج تثبيتًا'),
          count: newCount,
          disputedCount: prevDisputed,
          suspectedCount: newSuspectedCount,
          // العلم يعني «كل مرات هذا الموضع الفعّالة مشتبه فيها»؛ وجود
          // مرة مؤكدة واحدة يجعله مؤكدًا مع بقاء عدد المشتبه فيه محفوظًا.
          suspected: newEff > 0 && newSuspectedCount >= newEff,
          lastTs: ts
        };
      }
    }

    return write(stats);
  }

  // «كنت صحيحًا»: اعتراض المستخدم على خطأ مؤكد سجّله المحرك.
  // alreadyRecorded=true (من قائمة التقييم بعد حفظ الجلسة): تُستبعد
  // هذه المرة من العدّ الفعّال للموضع وتُحسب في جلسة sessionId.
  // alreadyRecorded=false (أثناء التسميع قبل الحفظ): الصفحة تستبعد
  // الموضع من mistakeItems أصلًا، فلا نمسّ عدّاد مرات سابقة حقيقية
  // لنفس الكلمة؛ يُحسب الاعتراض إشارةَ جودة فقط (disputedTotal).
  function disputeMistake(opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const stats = read();
    stats.disputedTotal = clampInt(stats.disputedTotal, 0, 1000000, 0) + 1;
    if (o.alreadyRecorded) {
      const surah = clampInt(o.surah, 1, 114, 0);
      const ayah = clampInt(o.ayah, 1, 286, 0);
      const word = clampInt(o.word, 0, 500, 0);
      const k = surah + ':' + ayah + ':' + word;
      const r = (surah && ayah) ? stats.recurring[k] : null;
      if (r) {
        r.disputedCount = Math.min(r.count, clampInt(r.disputedCount, 0, 10000, 0) + 1);
        const eff = effectiveCount(r);
        r.suspectedCount = Math.min(eff, clampInt(r.suspectedCount, 0, 10000, 0));
        r.suspected = eff > 0 && r.suspectedCount >= eff;
      }
      if (o.sessionId) {
        const sid = cleanStr(o.sessionId, 48);
        for (let i = 0; i < stats.sessions.length; i++) {
          if (stats.sessions[i].id === sid) {
            stats.sessions[i].disputed = clampInt(stats.sessions[i].disputed, 0, 10000, 0) + 1;
            break;
          }
        }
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
    // مسح السجل يصفّر عدّاد العمر أيضًا حتى لا يعرض «إجمالي جلسات» بلا جلسات.
    stats.totalSessionsLifetime = 0;
    return write(stats);
  }

  function clearAll() {
    return write({ sessions: [], recurring: {}, totalSessionsLifetime: 0, disputedTotal: 0 });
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

    // المعترَض عليه لا يظهر في «الأكثر تكرارًا» ولا يُحسب فيه:
    // count المعروض هو العدّ الفعّال بعد استبعاد الاعتراضات.
    const topRecurring = Object.keys(stats.recurring || {}).map(function (k) {
      const r = stats.recurring[k];
      const eff = effectiveCount(r);
      if (eff <= 0) return null;
      const copy = {};
      Object.keys(r).forEach(function (f) { copy[f] = r[f]; });
      copy.count = eff;
      return copy;
    }).filter(Boolean).sort(function (a, b) {
      return b.count !== a.count ? (b.count - a.count) : (b.lastTs - a.lastTs);
    });

    return {
      currentStreak: currentStreak,
      bestStreak: bestStreak,
      // الإجمالي من عدّاد العمر (صادق فوق سقف الـ100)، والمحفوظ فعليًا منفصل.
      totalSessions: Math.max(clampInt(stats.totalSessionsLifetime, 0, 1000000, 0), sessions.length),
      storedSessions: sessions.length,
      avgScore: sessions.length ? Math.round(scoreSum / sessions.length) : 0,
      topRecurring: topRecurring,
      disputedTotal: clampInt(stats.disputedTotal, 0, 1000000, 0),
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
    /* #9: standalone tasmie'/test pages must honour the settings
       font-size slider (localStorage.noor -> fs, default 24,
       range 16-42) instead of always using the CSS default. */
    if (typeof document !== 'undefined' && document.documentElement) {
      const fs = Math.max(16, Math.min(42, Number(saved.fs) || 24));
      document.documentElement.style.setProperty('--fs', fs + 'px');
      document.documentElement.style.setProperty('--mz', fs + 'px');
    }
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('dark', theme === 'dark');
      document.body.classList.toggle('sepia', theme === 'sepia');
      const accents = ['gold', 'teal', 'indigo', 'rose'];
      document.body.dataset.accent = accents.indexOf(saved.accent) !== -1 ? saved.accent : 'gold';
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
    disputeMistake: disputeMistake,
    effectiveCount: effectiveCount,
    removeRecurring: removeRecurring,
    clearSessions: clearSessions,
    clearAll: clearAll,
    getSummary: getSummary,
    applySavedTheme: applySavedTheme,
    hapticsEnabled: hapticsEnabled,
    lastWriteOk: function () { return lastWriteOk; },
    lastWriteError: function () { return lastWriteError; }
  };
})();
