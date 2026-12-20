(() => {
  'use strict';

  // «ماذا أفعل اليوم؟» — محرك خطة الحفظ اليومية: سبق (جديد) +
  // سبقي (مراجعة قريبة هشّة) + منزل (مراجعة قديمة ثابتة بالتناوب)،
  // بجدولة مراجعة بعد الحفظ في 7 محطات صريحة: نفس اليوم ثم
  // +1/+3/+7/+14/+30/+60 يومًا، تُعدَّل بالتقدير (صعب يقصّر،
  // سهل يتخطى محطة، أعدها تعيد اليوم) وبعدها نمو استقرار خفيف.
  // كل البيانات محلية في localStorage (noor_hifz_plan_v1) وتدخل
  // النسخة الاحتياطية بعد التنقيح. لا حسابات ولا تتبع ولا شبكة:
  // أسماء السور وعدد آياتها وبدايات الصفحات مدمجة هنا حتى يعمل
  // المحرك دون إنترنت ودون تحميل quran.json الثقيل في الرئيسية.

  const STORAGE_KEY = 'noor_hifz_plan_v1';
  const MAX_UNITS = 2000;
  const MAX_LOG = 200;
  // محطات التباعد: الفجوة بالأيام حتى المراجعة التالية بعد إتمام
  // المحطة الحالية بتقدير «جيد». المحطة 0 = تثبيت في نفس اليوم.
  const STATIONS = [0, 1, 3, 7, 14, 30, 60];
  const STATION_LABELS = ['نفس اليوم', '+1 يوم', '+3 أيام', '+7 أيام', '+14 يومًا', '+30 يومًا', '+60 يومًا'];
  const GRADES = ['again', 'hard', 'good', 'easy'];
  const GRADE_AR = { again: 'أعدها', hard: 'صعب', good: 'جيد', easy: 'سهل' };

  const SURAH_NAMES = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
  const AYAH_COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
  // أول آية في كل صفحة (604 صفحات) بصيغة "سورة:آية" مفصولة بفواصل.
  const PAGE_STARTS = '1:1,2:1,2:6,2:17,2:25,2:30,2:38,2:49,2:58,2:62,2:70,2:77,2:84,2:89,2:94,2:102,2:106,2:113,2:120,2:127,2:135,2:142,2:146,2:154,2:164,2:170,2:177,2:182,2:187,2:191,2:197,2:203,2:211,2:216,2:220,2:225,2:231,2:234,2:238,2:246,2:249,2:253,2:257,2:260,2:265,2:270,2:275,2:282,2:283,3:1,3:10,3:16,3:23,3:30,3:38,3:46,3:53,3:62,3:71,3:78,3:84,3:92,3:101,3:109,3:116,3:122,3:133,3:141,3:149,3:154,3:158,3:166,3:174,3:181,3:187,3:195,4:1,4:7,4:12,4:15,4:20,4:24,4:27,4:34,4:38,4:45,4:52,4:60,4:66,4:75,4:80,4:87,4:92,4:95,4:102,4:106,4:114,4:122,4:128,4:135,4:141,4:148,4:155,4:163,4:171,4:176,5:3,5:6,5:10,5:14,5:18,5:24,5:32,5:37,5:42,5:46,5:51,5:58,5:65,5:71,5:77,5:83,5:90,5:96,5:104,5:109,5:114,6:1,6:9,6:19,6:28,6:36,6:45,6:53,6:60,6:69,6:74,6:82,6:91,6:95,6:102,6:111,6:119,6:125,6:132,6:138,6:143,6:147,6:152,6:158,7:1,7:12,7:23,7:31,7:38,7:44,7:52,7:58,7:68,7:74,7:82,7:88,7:96,7:105,7:121,7:131,7:138,7:144,7:150,7:156,7:160,7:164,7:171,7:179,7:188,7:196,8:1,8:9,8:17,8:26,8:34,8:41,8:46,8:53,8:62,8:70,9:1,9:7,9:14,9:21,9:27,9:32,9:37,9:41,9:48,9:55,9:62,9:69,9:73,9:80,9:87,9:94,9:100,9:107,9:112,9:118,9:123,10:1,10:7,10:15,10:21,10:26,10:34,10:43,10:54,10:62,10:71,10:79,10:89,10:98,10:107,11:6,11:13,11:20,11:29,11:38,11:46,11:54,11:63,11:72,11:82,11:89,11:98,11:109,11:118,12:5,12:15,12:23,12:31,12:38,12:44,12:53,12:64,12:70,12:79,12:87,12:96,12:104,13:1,13:6,13:14,13:19,13:29,13:35,13:43,14:6,14:11,14:19,14:25,14:34,14:43,15:1,15:16,15:32,15:52,15:71,15:91,16:7,16:15,16:27,16:35,16:43,16:55,16:65,16:73,16:80,16:88,16:94,16:103,16:111,16:119,17:1,17:8,17:18,17:28,17:39,17:50,17:59,17:67,17:76,17:87,17:97,17:105,18:5,18:16,18:21,18:28,18:35,18:46,18:54,18:62,18:75,18:84,18:98,19:1,19:12,19:26,19:39,19:52,19:65,19:77,19:96,20:13,20:38,20:52,20:65,20:77,20:88,20:99,20:114,20:126,21:1,21:11,21:25,21:36,21:45,21:58,21:73,21:82,21:91,21:102,22:1,22:6,22:16,22:24,22:31,22:39,22:47,22:56,22:65,22:73,23:1,23:18,23:28,23:43,23:60,23:75,23:90,23:105,24:1,24:11,24:21,24:28,24:32,24:37,24:44,24:54,24:59,24:62,25:3,25:12,25:21,25:33,25:44,25:56,25:68,26:1,26:20,26:40,26:61,26:84,26:112,26:137,26:160,26:184,26:207,27:1,27:14,27:23,27:36,27:45,27:56,27:64,27:77,27:89,28:6,28:14,28:22,28:29,28:36,28:44,28:51,28:60,28:71,28:78,28:85,29:7,29:15,29:24,29:31,29:39,29:46,29:53,29:64,30:6,30:16,30:25,30:33,30:42,30:51,31:1,31:12,31:20,31:29,32:1,32:12,32:21,33:1,33:7,33:16,33:23,33:31,33:36,33:44,33:51,33:55,33:63,34:1,34:8,34:15,34:23,34:32,34:40,34:49,35:4,35:12,35:19,35:31,35:39,35:45,36:13,36:28,36:41,36:55,36:71,37:1,37:25,37:52,37:77,37:103,37:127,37:154,38:1,38:17,38:27,38:43,38:62,38:84,39:6,39:11,39:22,39:32,39:41,39:48,39:57,39:68,39:75,40:8,40:17,40:26,40:34,40:41,40:50,40:59,40:67,40:78,41:1,41:12,41:21,41:30,41:39,41:47,42:1,42:11,42:16,42:23,42:32,42:45,42:52,43:11,43:23,43:34,43:48,43:61,43:74,44:1,44:19,44:40,45:1,45:14,45:23,45:33,46:6,46:15,46:21,46:29,47:1,47:12,47:20,47:30,48:1,48:10,48:16,48:24,48:29,49:5,49:12,50:1,50:16,50:36,51:7,51:31,51:52,52:15,52:32,53:1,53:27,53:45,54:7,54:28,54:50,55:17,55:41,55:68,56:17,56:51,56:77,57:4,57:12,57:19,57:25,58:1,58:7,58:12,58:22,59:4,59:10,59:17,60:1,60:6,60:12,61:6,62:1,62:9,63:5,64:1,64:10,65:1,65:6,66:1,66:8,67:1,67:13,67:27,68:16,68:43,69:9,69:35,70:11,70:40,71:11,72:1,72:14,73:1,73:20,74:18,74:48,75:20,76:6,76:26,77:20,78:1,78:31,79:16,80:1,81:1,82:1,83:7,83:35,85:1,86:1,87:16,89:1,89:24,91:1,92:15,95:1,97:1,98:8,100:10,103:1,106:1,109:1,112:1'.split(',').map(function (p) {
    const i = p.indexOf(':');
    return [Number(p.slice(0, i)), Number(p.slice(i + 1))];
  });

  // ---------- أدوات عامة ----------
  function clampInt(v, min, max, fb) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    const r = Math.round(n);
    return r < min ? min : (r > max ? max : r);
  }
  function clampNum(v, min, max, fb) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return n < min ? min : (n > max ? max : n);
  }
  function cleanId(v, max) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/[^A-Za-z0-9:_-]/g, '').slice(0, max || 64);
  }
  function surahName(n) { return SURAH_NAMES[clampInt(n, 1, 114, 1) - 1]; }
  function ayahCount(n) { return AYAH_COUNTS[clampInt(n, 1, 114, 1) - 1]; }

  // اليوم بتوقيت القاهرة كبقية «ورد اليوم» في التطبيق.
  function todayKey(now) {
    const d = now ? new Date(now) : new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d);
    } catch (e) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
        '-' + String(d.getDate()).padStart(2, '0');
    }
  }
  function isDateKey(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const p = String(s).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }
  function dayNum(key) {
    const p = String(key).split('-').map(Number);
    return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }
  function shiftKey(key, delta) {
    const d = new Date((dayNum(key) + delta) * 86400000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') +
      '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function weekdayOf(key) { return new Date(dayNum(key) * 86400000).getUTCDay(); } // 0=الأحد

  // ترتيب خطي للآيات عبر المصحف للمقارنة والتقدم.
  const CUM = [0];
  for (let i = 0; i < 114; i++) CUM.push(CUM[i] + AYAH_COUNTS[i]);
  function linear(surah, ayah) { return CUM[surah - 1] + ayah; }
  function fromLinear(n) {
    n = clampInt(n, 1, CUM[114], 1);
    let s = 1;
    while (s < 114 && CUM[s] < n) s++;
    return { surah: s, ayah: n - CUM[s - 1] };
  }
  function pageOf(surah, ayah) {
    const target = linear(surah, ayah);
    let lo = 0, hi = PAGE_STARTS.length - 1, ans = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (linear(PAGE_STARTS[mid][0], PAGE_STARTS[mid][1]) <= target) { ans = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    return ans + 1;
  }
  function pageRange(page) {
    const p = clampInt(page, 1, 604, 1);
    const start = PAGE_STARTS[p - 1];
    const next = p < 604 ? PAGE_STARTS[p] : null;
    const endLin = next ? linear(next[0], next[1]) - 1 : CUM[114];
    return { from: { surah: start[0], ayah: start[1] }, to: fromLinear(endLin) };
  }
  // تقسيم مدى خطي إلى مقاطع داخل حدود السور (وحدة = سورة واحدة).
  function segmentsOf(fromLin, toLin) {
    const segs = [];
    let cur = fromLin;
    while (cur <= toLin) {
      const pos = fromLinear(cur);
      const surahEnd = CUM[pos.surah];
      const segEnd = Math.min(toLin, surahEnd);
      segs.push({ surah: pos.surah, fromAyah: pos.ayah, toAyah: fromLinear(segEnd).ayah });
      cur = segEnd + 1;
    }
    return segs;
  }
  function rangeLabel(segs) {
    return segs.map(function (s) {
      return surahName(s.surah) + ' ' + s.fromAyah +
        (s.toAyah > s.fromAyah ? '–' + s.toAyah : '');
    }).join(' + ');
  }
  function ayahsOf(segs) {
    return segs.reduce(function (a, s) { return a + (s.toAyah - s.fromAyah + 1); }, 0);
  }

  // ---------- التنقيح (بيانات غير موثوقة: تخزين/نسخة مستعادة) ----------
  function defaultWeekdays(daysPerWeek) {
    // توزيع افتراضي يترك الجمعة راحة أولًا (getDay: 5=الجمعة، 6=السبت).
    const map = {
      1: [6], 2: [6, 2], 3: [6, 1, 3], 4: [6, 1, 3, 4],
      5: [6, 1, 2, 3, 4], 6: [6, 0, 1, 2, 3, 4], 7: [0, 1, 2, 3, 4, 5, 6]
    };
    return map[clampInt(daysPerWeek, 1, 7, 6)].slice();
  }
  function sanitizeConfig(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const startPage = clampInt(raw.startPage, 0, 604, 0);
    const endPage = clampInt(raw.endPage, 0, 604, 0);
    let startSurah = clampInt(raw.startSurah, 1, 114, 1);
    let startAyah = clampInt(raw.startAyah, 1, ayahCount(startSurah), 1);
    let endSurah = clampInt(raw.endSurah, 1, 114, 114);
    let endAyah = clampInt(raw.endAyah, 1, ayahCount(endSurah), ayahCount(endSurah));
    if (startPage && !raw.startSurah) {
      const r = pageRange(startPage); startSurah = r.from.surah; startAyah = r.from.ayah;
    }
    if (endPage && !raw.endSurah) {
      const r = pageRange(endPage); endSurah = r.to.surah; endAyah = r.to.ayah;
    }
    if (linear(endSurah, endAyah) < linear(startSurah, startAyah)) {
      endSurah = 114; endAyah = ayahCount(114);
    }
    const daysPerWeek = clampInt(raw.daysPerWeek, 1, 7, 6);
    let weekdays = null;
    if (Array.isArray(raw.activeWeekdays)) {
      const seen = {};
      weekdays = raw.activeWeekdays.map(function (d) { return clampInt(d, 0, 6, -1); })
        .filter(function (d) { if (d < 0 || seen[d]) return false; seen[d] = true; return true; });
      if (!weekdays.length) weekdays = null;
    }
    return {
      startSurah: startSurah, startAyah: startAyah,
      endSurah: endSurah, endAyah: endAyah,
      startPage: startPage, endPage: endPage,
      dailyNewAyahs: clampInt(raw.dailyNewAyahs, 1, 50, 5),
      dailyPages: clampNum(raw.dailyPages, 0, 10, 0),
      daysPerWeek: weekdays ? weekdays.length : daysPerWeek,
      activeWeekdays: weekdays || defaultWeekdays(daysPerWeek),
      sabqiWindowDays: clampInt(raw.sabqiWindowDays, 1, 30, 7),
      manzilCycleDays: clampInt(raw.manzilCycleDays, 7, 90, 30),
      dailyReviewCap: clampInt(raw.dailyReviewCap, 2, 20, 6),
      createdAt: isDateKey(raw.createdAt) ? raw.createdAt : todayKey(),
      updatedAt: isDateKey(raw.updatedAt) ? raw.updatedAt : todayKey()
    };
  }
  function sanitizeUnit(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const surah = clampInt(raw.surah, 1, 114, 0);
    if (!surah) return null;
    const fromAyah = clampInt(raw.fromAyah, 1, ayahCount(surah), 1);
    const toAyah = clampInt(raw.toAyah, fromAyah, ayahCount(surah), fromAyah);
    const state = ['new', 'learning', 'review'].indexOf(raw.state) !== -1 ? raw.state : 'learning';
    return {
      id: cleanId(raw.id) || ('u' + surah + '-' + fromAyah + '-' + toAyah),
      surah: surah, fromAyah: fromAyah, toAyah: toAyah,
      state: state,
      stability: clampNum(raw.stability, 0.1, 365, 1),
      difficulty: clampNum(raw.difficulty, 1, 10, 5),
      dueAt: isDateKey(raw.dueAt) ? raw.dueAt : todayKey(),
      lastGrade: GRADES.indexOf(raw.lastGrade) !== -1 ? raw.lastGrade : null,
      lapses: clampInt(raw.lapses, 0, 1000, 0),
      reps: clampInt(raw.reps, 0, 10000, 0),
      station: clampInt(raw.station, 0, STATIONS.length, 0),
      mistakeCount: clampInt(raw.mistakeCount, 0, 10000, 0),
      createdAt: isDateKey(raw.createdAt) ? raw.createdAt : todayKey(),
      lastReviewedAt: isDateKey(raw.lastReviewedAt) ? raw.lastReviewedAt : null,
      source: cleanId(raw.source, 24) || 'plan',
      seedKey: cleanId(raw.seedKey, 80)
    };
  }
  function sanitize(raw) {
    const out = {
      version: 1, config: null, cursor: null, units: [],
      seededSessions: {}, seededRecurring: {},
      overrides: {}, lastSeenDate: null, returnPlan: null, log: [], planDone: false
    };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    out.config = sanitizeConfig(raw.config);
    if (raw.cursor && typeof raw.cursor === 'object') {
      const cs = clampInt(raw.cursor.surah, 1, 114, 0);
      if (cs) out.cursor = { surah: cs, ayah: clampInt(raw.cursor.ayah, 1, ayahCount(cs), 1) };
    }
    if (!out.cursor && out.config) {
      out.cursor = { surah: out.config.startSurah, ayah: out.config.startAyah };
    }
    if (Array.isArray(raw.units)) {
      const seen = {};
      for (let i = 0; i < raw.units.length && out.units.length < MAX_UNITS; i++) {
        const u = sanitizeUnit(raw.units[i]);
        if (!u || seen[u.id]) continue;
        seen[u.id] = true;
        out.units.push(u);
      }
    }
    ['seededSessions', 'seededRecurring'].forEach(function (k) {
      const src = raw[k];
      if (!src || typeof src !== 'object' || Array.isArray(src)) return;
      Object.keys(src).slice(0, 600).forEach(function (key) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
        out[k][cleanId(key, 80)] = clampInt(src[key], 0, 10000, 0);
      });
    });
    if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
      const o = raw.overrides;
      out.overrides = {
        date: isDateKey(o.date) ? o.date : null,
        shrink: o.shrink === true,
        postponed: {}
      };
      if (o.postponed && typeof o.postponed === 'object' && !Array.isArray(o.postponed)) {
        ['sabqi', 'manzil', 'sabaq'].forEach(function (k) {
          if (isDateKey(o.postponed[k])) out.overrides.postponed[k] = o.postponed[k];
        });
      }
      out.overrides.custom = [];
      if (Array.isArray(o.custom)) {
        o.custom.slice(0, 20).forEach(function (t) {
          if (!t || typeof t !== 'object') return;
          const title = String(t.title || '').trim().slice(0, 120);
          if (!title) return;
          out.overrides.custom.push({
            id: cleanId(t.id, 40) || ('c' + out.overrides.custom.length),
            title: title,
            surah: clampInt(t.surah, 0, 114, 0),
            done: t.done === true
          });
        });
      }
    }
    out.lastSeenDate = isDateKey(raw.lastSeenDate) ? raw.lastSeenDate : null;
    out.planDone = raw.planDone === true;
    if (raw.returnPlan && typeof raw.returnPlan === 'object' &&
        isDateKey(raw.returnPlan.from) && isDateKey(raw.returnPlan.to)) {
      out.returnPlan = {
        from: raw.returnPlan.from, to: raw.returnPlan.to,
        deferred: clampInt(raw.returnPlan.deferred, 0, MAX_UNITS, 0)
      };
    }
    if (Array.isArray(raw.log)) {
      out.log = raw.log.slice(-MAX_LOG).filter(function (e) {
        return e && typeof e === 'object' && isDateKey(e.date);
      }).map(function (e) {
        return {
          date: e.date,
          kind: ['sabqi', 'manzil', 'sabaq'].indexOf(e.kind) !== -1 ? e.kind : 'sabqi',
          grade: GRADES.indexOf(e.grade) !== -1 ? e.grade : 'good',
          ayahs: clampInt(e.ayahs, 0, 1000, 0)
        };
      });
    }
    return out;
  }

  // ---------- التخزين ----------
  let pending = null; // نسخة بالذاكرة إن تعذّر الحفظ (امتلاء الحصة)
  let lastWriteOk = true;
  function read() {
    if (pending) return sanitize(pending);
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return sanitize(JSON.parse(raw));
      }
    } catch (e) {}
    return sanitize(null);
  }
  function write(state) {
    const clean = sanitize(state);
    try {
      if (typeof localStorage === 'undefined') throw new Error('no-localstorage');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      pending = null;
      lastWriteOk = true;
    } catch (e) {
      // لا تضيع الخطة بصمت: تبقى بالذاكرة لهذه الجلسة، والواجهة
      // تستطيع التحذير عبر lastWriteOk().
      pending = clean;
      lastWriteOk = false;
    }
    return clean;
  }

  // ---------- الجدولة (FSRS-lite) ----------
  // التقدير الفعّال: الأضعف بين التقييم الذاتي وعدد أخطاء التسميع
  // نسبةً لعدد الآيات (0 خطأ=سهل، ≤15% جيد، ≤50% صعب، أكثر=أعدها).
  function effectiveGrade(grade, errors, ayahTotal) {
    let self = 'good';
    let err = null;
    if (grade && typeof grade === 'object') {
      if (GRADES.indexOf(grade.self) !== -1) self = grade.self;
      if (grade.errors !== undefined) err = Number(grade.errors);
    } else if (GRADES.indexOf(grade) !== -1) {
      self = grade;
    }
    if (errors !== undefined && errors !== null) err = Number(errors);
    if (err === null || !Number.isFinite(err)) return self;
    const ratio = Math.max(0, err) / Math.max(1, ayahTotal || 1);
    const byErrors = err <= 0 ? 'easy' : (ratio <= 0.15 ? 'good' : (ratio <= 0.5 ? 'hard' : 'again'));
    return GRADES[Math.min(GRADES.indexOf(self), GRADES.indexOf(byErrors))];
  }

  // يجدول وحدة بعد مراجعتها اليوم. station = المحطة المُتمّة الآن.
  function schedule(unit, grade, today, config) {
    const manzilCap = config ? config.manzilCycleDays : 30;
    unit.reps += 1;
    unit.lastGrade = grade;
    unit.lastReviewedAt = today;
    const diffDelta = { again: 1.2, hard: 0.5, good: -0.2, easy: -0.6 }[grade];
    unit.difficulty = clampNum(unit.difficulty + diffDelta, 1, 10, 5);
    // أخطاء متكررة موثقة تشدّ الموعد: حتى -40% من الفجوة.
    const mistakeFactor = Math.max(0.6, 1 - 0.05 * Math.min(8, unit.mistakeCount));

    if (grade === 'again') {
      if (unit.state === 'review') unit.lapses += 1;
      unit.stability = clampNum(unit.stability * 0.5, 0.1, 365, 0.5);
      unit.station = Math.max(0, unit.station - 1);
      unit.state = 'learning';
      unit.dueAt = today; // إعادة في نفس اليوم، لا عقاب أبعد من ذلك
      return unit;
    }
    let gap;
    const inStations = unit.station < STATIONS.length;
    if (inStations) {
      // الفجوة هي قيمة المحطة الحالية (0،1،3،7،14،30،60): سبق اليوم
      // (محطة 0) يُثبَّت في نفس اليوم سبقيًا، ثم +1 فـ+3 وهكذا.
      // «سهل» يتخطى محطة، و«صعب» يقصّر الفجوة ولا يتقدم من محطة 0.
      if (grade === 'easy') {
        gap = Math.round(STATIONS[Math.min(STATIONS.length - 1, unit.station + 1)] * 1.3);
        unit.station = Math.min(STATIONS.length, unit.station + 2);
      } else if (grade === 'hard') {
        gap = STATIONS[unit.station] === 0 ? 0
          : Math.max(1, Math.round(STATIONS[unit.station] * 0.6));
        if (STATIONS[unit.station] > 0) unit.station += 1;
      } else {
        gap = STATIONS[unit.station];
        unit.station += 1;
      }
    } else {
      // بعد آخر محطة: نمو الاستقرار على طريقة FSRS مخففة بالصعوبة.
      const factor = { hard: 1.2, good: 1.9, easy: 2.6 }[grade] *
        (1 - (unit.difficulty - 5) * 0.04);
      unit.stability = clampNum(unit.stability * Math.max(1.05, factor), 0.1, 365, unit.stability);
      gap = Math.max(7, Math.round(unit.stability));
    }
    gap = Math.round(gap * mistakeFactor);
    if (gap > 0) gap = Math.max(1, gap);
    // المنزل سقف بعد إتمام المحطات السبع فقط: لا وحدة ثابتة تنام
    // أطول من دورة المنزل، أما محطتا +30/+60 فموعدان مقصودان.
    if (!inStations) gap = Math.min(gap, manzilCap);
    unit.stability = clampNum(Math.max(unit.stability, gap || 0.5), 0.1, 365, 1);
    if (unit.station >= 3 || unit.stability >= 11) unit.state = 'review';
    else if (unit.state === 'new') unit.state = 'learning';
    unit.dueAt = shiftKey(today, gap);
    return unit;
  }

  // ---------- البذر من التسميع ----------
  function findOverlap(units, seg) {
    const len = seg.toAyah - seg.fromAyah + 1;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.surah !== seg.surah) continue;
      const overlap = Math.min(u.toAyah, seg.toAyah) - Math.max(u.fromAyah, seg.fromAyah) + 1;
      if (overlap > 0 && overlap >= Math.ceil(len / 2)) return u;
    }
    return null;
  }
  function seedUnit(state, seg, opts, today) {
    const existing = findOverlap(state.units, seg);
    if (existing) {
      existing.mistakeCount = Math.max(existing.mistakeCount, opts.mistakeCount || 0);
      // المؤكد يشدّ الموعد لليوم؛ «غير مؤكد» وحده لا يشدّ شيئًا.
      if (opts.pullDue && existing.dueAt > today) existing.dueAt = today;
      existing.difficulty = clampNum(Math.max(existing.difficulty, opts.difficulty || 5), 1, 10, 5);
      return existing;
    }
    if (state.units.length >= MAX_UNITS) return null;
    const u = sanitizeUnit({
      id: 'seed-' + seg.surah + '-' + seg.fromAyah + '-' + seg.toAyah,
      surah: seg.surah, fromAyah: seg.fromAyah, toAyah: seg.toAyah,
      state: 'learning', stability: 1, difficulty: opts.difficulty || 6,
      dueAt: shiftKey(today, clampInt(opts.dueInDays, 0, 30, 0)),
      station: 1, mistakeCount: opts.mistakeCount || 0,
      createdAt: today, source: opts.source || 'seed', seedKey: opts.seedKey || ''
    });
    state.units.push(u);
    return u;
  }
  // مواضع ضعيفة من إحصائيات التسميع تصبح وحدات مراجعة مستحقة.
  // علامات مائية (seededSessions/seededRecurring) تمنع الازدواج عند
  // إعادة البذر، وازدياد عدّاد موضع يشدّ موعده لليوم من جديد.
  function seedFromTasmie(state, today) {
    let stats = null;
    try {
      if (typeof window !== 'undefined' && window.NoorTasmieStore) {
        stats = window.NoorTasmieStore.read();
      }
    } catch (e) {}
    if (!stats) return false;
    let changed = false;

    const recurring = stats.recurring || {};
    const bySurah = {};
    Object.keys(recurring).forEach(function (k) {
      const r = recurring[k];
      if (!r) return;
      // المعترَض عليه («كنت صحيحًا») خارج العدّ والجدولة تمامًا.
      const effCount = Math.max(0, (r.count || 0) - (r.disputedCount || 0));
      const seen = state.seededRecurring[k] || 0;
      const isNew = effCount > seen;
      if (isNew) { state.seededRecurring[k] = effCount; changed = true; }
      if (effCount <= 0) return;
      if (!bySurah[r.surah]) bySurah[r.surah] = [];
      bySurah[r.surah].push({ ayah: r.ayah, count: effCount, suspected: r.suspectedCount || 0, isNew: isNew });
    });
    Object.keys(bySurah).forEach(function (surahKey) {
      const surah = Number(surahKey);
      const items = bySurah[surahKey].sort(function (a, b) { return a.ayah - b.ayah; });
      let group = [items[0]];
      function flush() {
        if (!group.some(function (g) { return g.isNew; })) return;
        const confirmed = group.reduce(function (a, g) { return a + Math.max(0, g.count - g.suspected); }, 0);
        const seg = {
          surah: surah,
          fromAyah: Math.max(1, group[0].ayah - 1),
          toAyah: Math.min(ayahCount(surah), group[group.length - 1].ayah + 1)
        };
        seedUnit(state, seg, {
          mistakeCount: confirmed,
          difficulty: confirmed > 0 ? 5 + Math.min(4, confirmed / 2) : 5,
          pullDue: true, source: 'seed-mistake',
          seedKey: surah + ':' + group[0].ayah
        }, today);
        changed = true;
      }
      for (let i = 1; i < items.length; i++) {
        if (items[i].ayah - group[group.length - 1].ayah <= 2) group.push(items[i]);
        else { flush(); group = [items[i]]; }
      }
      flush();
    });

    const sessions = Array.isArray(stats.sessions) ? stats.sessions.slice(0, 30) : [];
    sessions.forEach(function (s) {
      if (!s || !s.id || state.seededSessions[s.id]) return;
      state.seededSessions[s.id] = 1;
      changed = true;
      const effErrors = Math.max(0, (s.errors || 0) - (s.disputed || 0));
      const weak = (s.score > 0 && s.score < 85) || effErrors >= 2;
      // جلسات التدريبات/الاسترجاع مواضعها متفرقة وتُغذّى مباشرة
      // عبر noteMistakes، فلا تُبذر كمدى متصل من أولها لآخرها.
      if (!weak || s.kind === 'hifz-mcq' || s.kind === 'muta-drill' ||
          s.kind === 'retrieval') return;
      // مدى الجلسة يُقسَّم وحدات ≤10 آيات حتى لا تبتلع جلسة طويلة اليوم.
      let from = s.fromAyah;
      while (from <= s.toAyah) {
        const to = Math.min(s.toAyah, from + 9);
        seedUnit(state, { surah: s.surah, fromAyah: from, toAyah: to }, {
          mistakeCount: Math.min(10, effErrors),
          difficulty: s.score && s.score < 60 ? 7.5 : 6.5,
          pullDue: true, source: 'seed-session', seedKey: s.id
        }, today);
        from = to + 1;
      }
    });
    return changed;
  }

  // ---------- حلقة الخطأ ← الجدولة (مباشرة من صفحات التسميع/التدريب) ----------
  // قائمة مواضع {surah, ayah, word?, suspected?, disputed?}:
  // المؤكد يشدّ وحدته لليوم ويرفع mistakeCount، و«غير مؤكد» وحده
  // يصنع وحدة مراجعة خفيفة لغدٍ دون شدّ موعد قائم، والمعترَض عليه
  // يُتجاهل. تعمل حتى قبل إنشاء خطة: الوحدات تُحفظ وتظهر عند إنشائها
  // (والعودة الرحيمة توزّع ما تراكم). تُرجع عدد الوحدات المتأثرة.
  function noteMistakes(list, opts) {
    if (!Array.isArray(list) || !list.length) return 0;
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const source = cleanId(opts && opts.source, 24) || 'seed-mistake';
    const bySurah = {};
    list.slice(0, 400).forEach(function (m) {
      if (!m || typeof m !== 'object' || m.disputed) return;
      const surah = clampInt(m.surah, 1, 114, 0);
      if (!surah) return;
      const ayah = clampInt(m.ayah, 1, ayahCount(surah), 0);
      if (!ayah) return;
      if (!bySurah[surah]) bySurah[surah] = [];
      bySurah[surah].push({ ayah: ayah, suspected: Boolean(m.suspected) });
    });
    const state = read();
    let touched = 0;
    Object.keys(bySurah).forEach(function (surahKey) {
      const surah = Number(surahKey);
      const items = bySurah[surahKey].sort(function (a, b) { return a.ayah - b.ayah; });
      let group = [items[0]];
      function flush() {
        const confirmed = group.filter(function (g) { return !g.suspected; }).length;
        const seg = {
          surah: surah,
          fromAyah: Math.max(1, group[0].ayah - 1),
          toAyah: Math.min(ayahCount(surah), group[group.length - 1].ayah + 1)
        };
        const u = seedUnit(state, seg, confirmed > 0 ? {
          mistakeCount: confirmed,
          difficulty: 5 + Math.min(4, confirmed / 2),
          pullDue: true, source: source,
          seedKey: surah + ':' + group[0].ayah
        } : {
          // غير مؤكد فقط: مراجعة خفيفة غدًا، بلا عدّاد أخطاء.
          mistakeCount: 0, difficulty: 5, pullDue: false, dueInDays: 1,
          source: source, seedKey: surah + ':' + group[0].ayah
        }, today);
        if (u) touched++;
      }
      for (let i = 1; i < items.length; i++) {
        if (items[i].ayah - group[group.length - 1].ayah <= 2) group.push(items[i]);
        else { flush(); group = [items[i]]; }
      }
      flush();
    });
    if (touched) write(state);
    return touched;
  }

  // اعتراض «كنت صحيحًا» بعد أن غذّى الخطأُ الجدولةَ: يُنقص عدّاد
  // أخطاء الوحدة المغطية للموضع، وإن صار صفرًا وكانت مستحقة اليوم
  // أو قبله بلا سبب آخر ظاهر خُفّف موعدها لغدٍ بدل عقاب بلا خطأ.
  function disputeMistake(pos, opts) {
    if (!pos || typeof pos !== 'object') return 0;
    const surah = clampInt(pos.surah, 1, 114, 0);
    if (!surah) return 0;
    const ayah = clampInt(pos.ayah, 1, ayahCount(surah), 0);
    if (!ayah) return 0;
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    let touched = 0;
    state.units.forEach(function (u) {
      if (u.surah !== surah || ayah < u.fromAyah || ayah > u.toAyah) return;
      if (u.mistakeCount > 0) { u.mistakeCount -= 1; touched++; }
      if (u.mistakeCount === 0 && u.dueAt <= today &&
          (u.source === 'seed-mistake' || u.source === 'muta-drill' ||
           u.source === 'retrieval' || u.source === 'seed-session')) {
        u.dueAt = shiftKey(today, 1);
        touched++;
      }
    });
    if (touched) write(state);
    return touched;
  }

  // ---------- مهام اليوم ----------
  function isSabqiUnit(u, config, today) {
    if (u.state === 'learning') return true;
    if (u.state !== 'review') return false;
    return dayNum(today) - dayNum(u.createdAt) <= config.sabqiWindowDays ||
      u.difficulty >= 7.5 || u.lapses > 0;
  }
  function urgency(a, b) {
    // الأشد حاجة أولًا: متأخر أكثر، أخطاء أكثر، أصعب.
    if (a.dueAt !== b.dueAt) return a.dueAt < b.dueAt ? -1 : 1;
    if (a.mistakeCount !== b.mistakeCount) return b.mistakeCount - a.mistakeCount;
    return b.difficulty - a.difficulty;
  }
  function makeTask(kind, title, units, segs, today, extra) {
    const ayahs = ayahsOf(segs);
    const perAyah = kind === 'sabaq' ? 2.2 : (kind === 'sabqi' ? 0.9 : 0.6);
    const first = segs[0] || null;
    const task = {
      id: kind + ':' + today,
      kind: kind,
      title: title,
      units: units.map(function (u) { return u.id; }),
      segments: segs,
      rangeLabel: rangeLabel(segs),
      ayahs: ayahs,
      estMinutes: Math.max(2, Math.round(ayahs * perAyah)),
      dueCount: extra && extra.dueCount !== undefined ? extra.dueCount : units.length,
      overdueCount: extra && extra.overdueCount ? extra.overdueCount : 0,
      remainingDue: extra && extra.remainingDue ? extra.remainingDue : 0,
      surah: first ? first.surah : null,
      fromAyah: first ? first.fromAyah : null,
      toAyah: first ? first.toAyah : null,
      href: first
        ? './tarteel-test.html?surah=' + first.surah + '&from=' + first.fromAyah + '&to=' + first.toAyah
        : './tarteel-test.html'
    };
    return task;
  }
  function nextSabaqSegments(state) {
    if (state.planDone) return null;
    const config = state.config;
    const cursorLin = linear(state.cursor.surah, state.cursor.ayah);
    const goalLin = linear(config.endSurah, config.endAyah);
    if (cursorLin > goalLin) return null;
    let endLin;
    if (config.dailyPages > 0) {
      const curPage = pageOf(state.cursor.surah, state.cursor.ayah);
      if (config.dailyPages >= 1) {
        const targetPage = Math.min(604, curPage + Math.floor(config.dailyPages));
        endLin = targetPage < 604
          ? linear(PAGE_STARTS[targetPage][0], PAGE_STARTS[targetPage][1]) - 1
          : CUM[114];
        if (endLin < cursorLin) endLin = cursorLin;
      } else {
        const pr = pageRange(curPage);
        const pageAyahs = linear(pr.to.surah, pr.to.ayah) - linear(pr.from.surah, pr.from.ayah) + 1;
        endLin = cursorLin + Math.max(1, Math.ceil(pageAyahs * config.dailyPages)) - 1;
      }
    } else {
      endLin = cursorLin + config.dailyNewAyahs - 1;
    }
    endLin = Math.min(endLin, goalLin);
    return { segments: segmentsOf(cursorLin, endLin), endLin: endLin };
  }

  // إعادة جدولة المتأخر صراحة: الأشد حاجة حتى سقف اليوم يبقى
  // مستحقًا اليوم، والفائض يُوزَّع على أيام قادمة بسقف يومي بدل
  // كومة عقابية — سواء كان التأخر يومًا أو غيابًا طويلًا. لا تُمسّ
  // محطة الوحدة ولا تقديرها، يتغير موعدها فقط.
  function gentleReturn(state, today) {
    const config = state.config;
    const cap = Math.max(1, config.dailyReviewCap);
    const overdue = state.units.filter(function (u) {
      return u.state !== 'new' && u.dueAt < today;
    }).sort(urgency);
    if (overdue.length <= cap) return 0;
    overdue.slice(0, cap).forEach(function (u) { u.dueAt = today; });
    const excess = overdue.slice(cap);
    excess.forEach(function (u, i) {
      u.dueAt = shiftKey(today, 1 + Math.floor(i / cap));
    });
    state.returnPlan = {
      from: today,
      to: shiftKey(today, Math.ceil(excess.length / cap)),
      deferred: excess.length
    };
    return excess.length;
  }

  function getToday(opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    if (!state.config) {
      return {
        date: today, hasPlan: false, config: null,
        sabqi: null, manzil: null, sabaq: null,
        totalEstMinutes: 0, restDay: false, shrunk: false,
        custom: (state.overrides && state.overrides.date === today && state.overrides.custom) || [],
        returnPlan: null, note: 'لا خطة حفظ بعد'
      };
    }
    const config = state.config;
    let dirty = seedFromTasmie(state, today);
    if (gentleReturn(state, today) > 0) dirty = true;
    if (state.lastSeenDate !== today) { state.lastSeenDate = today; dirty = true; }
    if (state.returnPlan && state.returnPlan.to < today) { state.returnPlan = null; dirty = true; }
    if (dirty) write(state);

    const ov = state.overrides && state.overrides.date === today ? state.overrides : {};
    const shrunk = ov.shrink === true;
    const postponed = ov.postponed || {};
    const cap = shrunk
      ? Math.max(1, Math.ceil(config.dailyReviewCap / 2))
      : config.dailyReviewCap;

    const due = state.units.filter(function (u) {
      return u.state !== 'new' && u.dueAt <= today;
    }).sort(urgency);
    const sabqiDue = due.filter(function (u) { return isSabqiUnit(u, config, today); });
    const manzilDue = due.filter(function (u) { return !isSabqiUnit(u, config, today); });

    let sabqiUnits = postponed.sabqi === today ? [] : sabqiDue.slice(0, cap);
    let manzilUnits = postponed.manzil === today
      ? [] : manzilDue.slice(0, Math.max(0, cap - sabqiUnits.length));

    // شريحة المنزل التناوبية: إن قلّ المستحق عن حصة الدورة
    // (إجمالي آيات الثابت ÷ أيام الدورة) تُكمل بأقدم ما رُوجع،
    // حتى يمرّ المنزل كله خلال الدورة دون انتظار الاستحقاق.
    if (postponed.manzil !== today && manzilUnits.length < cap - sabqiUnits.length) {
      const stable = state.units.filter(function (u) {
        return u.state === 'review' && !isSabqiUnit(u, config, today);
      });
      const stableAyahs = stable.reduce(function (a, u) { return a + u.toAyah - u.fromAyah + 1; }, 0);
      const sliceAyahs = Math.min(40, Math.ceil(stableAyahs / config.manzilCycleDays));
      let have = manzilUnits.reduce(function (a, u) { return a + u.toAyah - u.fromAyah + 1; }, 0);
      const fill = stable.filter(function (u) {
        return u.dueAt > today && u.lastReviewedAt && u.lastReviewedAt < today &&
          manzilUnits.indexOf(u) === -1;
      }).sort(function (a, b) {
        return (a.lastReviewedAt || '') < (b.lastReviewedAt || '') ? -1 : 1;
      });
      for (let i = 0; i < fill.length && have < sliceAyahs &&
           manzilUnits.length < cap - sabqiUnits.length; i++) {
        manzilUnits.push(fill[i]);
        have += fill[i].toAyah - fill[i].fromAyah + 1;
      }
    }

    function unitSegs(units) {
      return units.map(function (u) {
        return { surah: u.surah, fromAyah: u.fromAyah, toAyah: u.toAyah };
      });
    }
    const sabqi = sabqiUnits.length ? makeTask('sabqi', 'سبقي', sabqiUnits,
      unitSegs(sabqiUnits), today, {
        dueCount: sabqiDue.length,
        overdueCount: sabqiDue.filter(function (u) { return u.dueAt < today; }).length,
        remainingDue: Math.max(0, sabqiDue.length - sabqiUnits.length)
      }) : null;
    const manzil = manzilUnits.length ? makeTask('manzil', 'منزل', manzilUnits,
      unitSegs(manzilUnits), today, {
        dueCount: manzilDue.length,
        overdueCount: manzilDue.filter(function (u) { return u.dueAt < today; }).length,
        remainingDue: Math.max(0, manzilDue.length - manzilUnits.length)
      }) : null;

    const restDay = config.activeWeekdays.indexOf(weekdayOf(today)) === -1;
    let sabaq = null;
    let planComplete = false;
    if (!shrunk && !restDay && postponed.sabaq !== today) {
      const next = nextSabaqSegments(state);
      if (!next) planComplete = true;
      else sabaq = makeTask('sabaq', 'سبق', [], next.segments, today, { dueCount: 1 });
    } else if (!nextSabaqSegments(state)) {
      planComplete = true;
    }

    const total = [sabqi, manzil, sabaq].reduce(function (a, t) {
      return a + (t ? t.estMinutes : 0);
    }, 0);
    return {
      date: today, hasPlan: true, config: config,
      sabqi: sabqi, manzil: manzil, sabaq: sabaq,
      totalEstMinutes: total, restDay: restDay, shrunk: shrunk,
      planComplete: planComplete,
      custom: ov.custom || [],
      returnPlan: state.returnPlan,
      cursor: state.cursor,
      unitsCount: state.units.length,
      stations: STATIONS.slice(),
      stationLabels: STATION_LABELS.slice(),
      note: state.returnPlan
        ? 'أُعيدت جدولة المتأخر: الأهم اليوم والباقي موزّع على أيام قادمة، لا كومة اليوم'
        : (restDay ? 'يوم راحة من الجديد، المراجعة فقط إن أردت' : '')
    };
  }

  // ---------- أفعال ----------
  function logDone(state, today, kind, grade, ayahs) {
    state.log.push({ date: today, kind: kind, grade: grade, ayahs: ayahs });
    if (state.log.length > MAX_LOG) state.log = state.log.slice(-MAX_LOG);
  }
  function completeTask(id, grade, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    let state = read();
    if (!state.config) return { ok: false, reason: 'no-plan' };
    if (seedFromTasmie(state, today)) write(state);
    const kind = ['sabqi', 'manzil', 'sabaq'].indexOf(String(id).split(':')[0]) !== -1 &&
      String(id).indexOf('seed-') !== 0 && String(id).indexOf('u') !== 0
      ? String(id).split(':')[0] : null;

    if (kind === 'sabaq') {
      const next = nextSabaqSegments(state);
      if (!next) return { ok: false, reason: 'plan-complete' };
      const eff = effectiveGrade(grade, opts && opts.errors, ayahsOf(next.segments));
      next.segments.forEach(function (seg) {
        let u = findOverlap(state.units, seg);
        if (!u) {
          u = sanitizeUnit({
            id: 'u' + seg.surah + '-' + seg.fromAyah + '-' + seg.toAyah + '-' + today,
            surah: seg.surah, fromAyah: seg.fromAyah, toAyah: seg.toAyah,
            state: 'new', stability: 1, difficulty: 5, dueAt: today,
            station: 0, createdAt: today, source: 'plan'
          });
          state.units.push(u);
        }
        // سبق اليوم يُجدول من المحطة 0: تثبيت نفس اليوم ثم +1...
        u.station = 0;
        if (u.state === 'review') u.state = 'learning';
        schedule(u, eff, today, state.config);
      });
      const goalLin = linear(state.config.endSurah, state.config.endAyah);
      if (next.endLin >= goalLin) {
        state.planDone = true;
        state.cursor = { surah: state.config.endSurah, ayah: state.config.endAyah };
      } else {
        state.cursor = fromLinear(next.endLin + 1);
      }
      logDone(state, today, 'sabaq', eff, ayahsOf(next.segments));
      write(state);
      return { ok: true, grade: eff, today: getToday({ date: today }) };
    }

    let units = [];
    if (kind === 'sabqi' || kind === 'manzil') {
      const t = getToday({ date: today })[kind];
      if (!t) return { ok: false, reason: 'nothing-due' };
      state = read(); // getToday قد يكون بذر/رحّل وكتب؛ لا نكتب فوقه بنسخة أقدم
      units = state.units.filter(function (u) { return t.units.indexOf(u.id) !== -1; });
    } else {
      const u = state.units.filter(function (x) { return x.id === id; })[0];
      if (!u) return { ok: false, reason: 'unknown-task' };
      units = [u];
    }
    const totalAyahs = units.reduce(function (a, u) { return a + u.toAyah - u.fromAyah + 1; }, 0);
    const eff = effectiveGrade(grade, opts && opts.errors, totalAyahs);
    units.forEach(function (u) { schedule(u, eff, today, state.config); });
    logDone(state, today, kind || 'sabqi', eff, totalAyahs);
    write(state);
    return { ok: true, grade: eff, today: getToday({ date: today }) };
  }

  function postpone(id, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    if (!state.config) return { ok: false, reason: 'no-plan' };
    const kind = ['sabqi', 'manzil', 'sabaq'].indexOf(String(id).split(':')[0]) !== -1
      ? String(id).split(':')[0] : null;
    if (kind) {
      if (!state.overrides || state.overrides.date !== today) {
        state.overrides = { date: today, shrink: false, postponed: {} };
      }
      state.overrides.postponed[kind] = today;
    } else {
      const u = state.units.filter(function (x) { return x.id === id; })[0];
      if (!u) return { ok: false, reason: 'unknown-task' };
      u.dueAt = shiftKey(today, 1); // غدًا فقط، لا ترحيل بعيد
    }
    write(state);
    return { ok: true, today: getToday({ date: today }) };
  }

  // يوم خفيف: يُسقط الجديد أولًا ويُخفَّض سقف المراجعة للنصف،
  // المراجعة الهشة تبقى قبل أي سبق جديد دائمًا.
  function shrinkToday(on, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    if (!state.config) return { ok: false, reason: 'no-plan' };
    if (!state.overrides || state.overrides.date !== today) {
      state.overrides = { date: today, shrink: false, postponed: {} };
    }
    state.overrides.shrink = on === false ? false : true;
    write(state);
    return { ok: true, today: getToday({ date: today }) };
  }

  // ---------- مهام اليوم المخصصة وتحرير اليوم (1.9.5) ----------
  // اليوم الخفيف لا يقفل الخطة: يمكن إلغاؤه، وإعادة ضبط اليوم
  // (مسح التخفيف والتأجيلات)، وإضافة مهمة خاصة مثل «قراءة سورة
  // الفتح» تبقى لليوم فقط ولا تمس جدولة الحفظ.
  function todayOverrides(state, today) {
    if (!state.overrides || state.overrides.date !== today) {
      state.overrides = { date: today, shrink: false, postponed: {}, custom: [] };
    }
    if (!Array.isArray(state.overrides.custom)) state.overrides.custom = [];
    if (!state.overrides.postponed) state.overrides.postponed = {};
    return state.overrides;
  }
  function addCustomTask(title, surah, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const clean = String(title || '').trim().slice(0, 120);
    if (!clean) return { ok: false, reason: 'empty-title' };
    const state = read();
    const ov = todayOverrides(state, today);
    if (ov.custom.length >= 20) return { ok: false, reason: 'too-many' };
    ov.custom.push({
      id: 'c' + Date.now().toString(36) + ov.custom.length,
      title: clean, surah: clampInt(surah, 0, 114, 0), done: false
    });
    write(state);
    return { ok: true, today: getToday({ date: today }) };
  }
  function toggleCustomTask(id, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    const ov = todayOverrides(state, today);
    const t = ov.custom.filter(function (x) { return x.id === id; })[0];
    if (!t) return { ok: false, reason: 'unknown-task' };
    t.done = !t.done;
    write(state);
    return { ok: true, done: t.done, today: getToday({ date: today }) };
  }
  function removeCustomTask(id, opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    const ov = todayOverrides(state, today);
    const before = ov.custom.length;
    ov.custom = ov.custom.filter(function (x) { return x.id !== id; });
    if (ov.custom.length === before) return { ok: false, reason: 'unknown-task' };
    write(state);
    return { ok: true, today: getToday({ date: today }) };
  }
  // إعادة ضبط اليوم: إلغاء اليوم الخفيف والتأجيلات، والمهام
  // المخصصة تبقى (تُحذف واحدة واحدة إن أراد).
  function resetToday(opts) {
    const today = (opts && isDateKey(opts.date)) ? opts.date : todayKey();
    const state = read();
    const ov = todayOverrides(state, today);
    ov.shrink = false;
    ov.postponed = {};
    write(state);
    return { ok: true, today: getToday({ date: today }) };
  }

  // ---------- الإعدادات والنسخ الاحتياطي ----------
  function getSettings() {
    const state = read();
    return state.config;
  }
  function setSettings(partial) {
    const state = read();
    const merged = Object.assign({}, state.config || {}, partial || {});
    if (partial && partial.daysPerWeek && !partial.activeWeekdays) delete merged.activeWeekdays;
    if (partial && partial.startPage && !partial.startSurah) { delete merged.startSurah; delete merged.startAyah; }
    if (partial && partial.endPage && !partial.endSurah) { delete merged.endSurah; delete merged.endAyah; }
    if (partial && partial.dailyNewAyahs && !partial.dailyPages) merged.dailyPages = 0;
    merged.updatedAt = todayKey();
    if (!state.config) merged.createdAt = todayKey();
    const config = sanitizeConfig(merged);
    const startChanged = !state.config ||
      config.startSurah !== state.config.startSurah ||
      config.startAyah !== state.config.startAyah;
    state.config = config;
    if (startChanged && (!state.cursor || (partial && partial.resetCursor))) {
      state.cursor = { surah: config.startSurah, ayah: config.startAyah };
      state.planDone = false;
    }
    if (!state.cursor) state.cursor = { surah: config.startSurah, ayah: config.startAyah };
    seedFromTasmie(state, todayKey());
    write(state);
    return config;
  }
  function exportBlob() {
    const state = read();
    if (!state.config && !state.units.length) return null;
    return state;
  }
  function importBlob(raw) {
    // استبدال كامل كقية البيانات: غياب الكتلة في نسخة قديمة يمسح الخطة.
    const clean = sanitize(raw);
    write(clean);
    return lastWriteOk;
  }
  function clearAll() {
    pending = null;
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    lastWriteOk = true;
  }

  window.NoorPlan = {
    STORAGE_KEY: STORAGE_KEY,
    STATIONS: STATIONS,
    STATION_LABELS: STATION_LABELS,
    GRADE_AR: GRADE_AR,
    SURAH_NAMES: SURAH_NAMES,
    sanitize: sanitize,
    read: read,
    getToday: getToday,
    completeTask: completeTask,
    postpone: postpone,
    shrinkToday: shrinkToday,
    addCustomTask: addCustomTask,
    toggleCustomTask: toggleCustomTask,
    removeCustomTask: removeCustomTask,
    resetToday: resetToday,
    getSettings: getSettings,
    setSettings: setSettings,
    exportBlob: exportBlob,
    importBlob: importBlob,
    clearAll: clearAll,
    rangeLabel: rangeLabel,
    surahName: surahName,
    ayahCount: ayahCount,
    pageOf: pageOf,
    noteMistakes: noteMistakes,
    disputeMistake: disputeMistake,
    effectiveGrade: effectiveGrade,
    lastWriteOk: function () { return lastWriteOk; }
  };
})();
