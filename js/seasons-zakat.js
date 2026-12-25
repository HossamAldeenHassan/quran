(() => {
  'use strict';

  /* عدّاد «باقي على رمضان» قبل الموسم + وضع المواسم
     (رمضان/العشر الأواخر/عيد الفطر) + الزكاة والحول
     والصدقة. طبقة مؤقتة: تظهر البطاقة الموسمية في موسمها وتختفي
     بعده، بلا تبويبات دائمة. كل البيانات محلية في S.seasons
     وS.zakat داخل حالة التطبيق الرئيسية، فتدخل النسخة الاحتياطية
     (data: S) بعد التنقيح، وتُمسح مع إعادة الضبط (حذف مفتاح
     «noor»). لا حسابات ولا تتبع ولا شبكة: أسعار المعادن يدخلها
     المستخدم بنفسه وبتاريخها، والحساب تقدير بمعيار موضّح وليس
     فتوى. التاريخ الهجري بتقويم أم القرى (نفس منطق prayer.js)
     وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية. */

  const PHASES = ['ramadan', 'last10', 'eid'];
  const PHASE_LABEL = {
    ramadan: 'شهر رمضان المبارك',
    last10: 'العشر الأواخر من رمضان',
    eid: 'عيد الفطر المبارك'
  };
  const CRITERIA = ['gold85', 'gold8748', 'silver595'];
  const KARATS = [18, 21, 22, 24];
  const MAX_LOG_DAYS = 800;
  const MAX_SADAQA = 500;
  const LUNAR_YEAR_DAYS = 354; // تقريب معلن لذكرى الحول
  let pendingGroupImport = null; // معاينة استيراد QR قبل أي دمج
  let groupScanStream = null;
  let groupScanTimer = null;

  // ——— أدوات عامة ———
  function todayKey() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
    } catch (e) {
      const d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
  }

  function isDateKey(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const p = String(s).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }

  function dayNumber(dateKey) {
    const p = String(dateKey).split('-').map(Number);
    return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }

  function shiftDateKey(dateKey, delta) {
    const d = new Date((dayNumber(dateKey) + delta) * 86400000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  function cleanLabel(v, max) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/[<>'"`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max || 80);
  }

  // أرقام عربية مشرقية وفواصل آلاف مقبولة في الإدخال اليدوي.
  function parseNum(v) {
    const s = String(v === undefined || v === null ? '' : v)
      .replace(/[٠-٩]/g, function (c) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)); })
      .replace(/[٬,\s]/g, '')
      .replace('٫', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function clampNum(v, min, max) {
    const n = parseNum(v);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function N(n) { return window.NoorApp && window.NoorApp.N ? window.NoorApp.N(n) : String(n); }
  function icon(name, size) { return window.NoorApp ? window.NoorApp.icon(name, size) : ''; }

  function fmtNum(n, digits) {
    const v = Number(n) || 0;
    try {
      return v.toLocaleString('ar-EG-u-nu-latn', {
        minimumFractionDigits: 0,
        maximumFractionDigits: typeof digits === 'number' ? digits : 2
      });
    } catch (e) {
      return String(Math.round(v * 100) / 100);
    }
  }

  // مبلغ معزول اتجاهيًا ووحدته ملتصقة به لا تنفصل في سطر وحدها.
  function money(n) {
    return '<bdi dir="ltr">' + fmtNum(n, 2) + '</bdi>&nbsp;جنيه';
  }
  function grams(n) {
    return '<bdi dir="ltr">' + fmtNum(n, 3) + '</bdi>&nbsp;غ';
  }

  // ——— التنقيح (بيانات غير موثوقة: نسخة مستعادة/تخزين قديم) ———
  function sanitizeSeasons(raw) {
    const out = { mode: 'auto', previewPhase: 'ramadan', targetDate: '', currentPage: 0, log: {},
      fastLog: {}, qadaOwedBase: 0, qadaDone: 0,
      reminders: { suhoor: false, taraweeh: false, suhoorMins: 30 },
      group: { code: '', title: '', myJuz: 0, doneJuz: [], handedOverJuz: [], lastMark: null, reminder: true, lastWirdDay: '', lastActiveDay: '' } };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    if (raw.mode === 'auto' || raw.mode === 'preview' || raw.mode === 'off') out.mode = raw.mode;
    if (PHASES.indexOf(raw.previewPhase) !== -1) out.previewPhase = raw.previewPhase;
    if (isDateKey(raw.targetDate)) out.targetDate = raw.targetDate;
    const cp = Math.round(parseNum(raw.currentPage));
    out.currentPage = cp >= 1 && cp <= 605 ? cp : 0; // 0 = تلقائي من الختمة/المصحف
    if (raw.log && typeof raw.log === 'object' && !Array.isArray(raw.log)) {
      Object.keys(raw.log).sort().reverse().slice(0, MAX_LOG_DAYS).forEach(function (k) {
        if (!isDateKey(k)) return;
        const d = raw.log[k];
        if (!d || typeof d !== 'object' || Array.isArray(d)) return;
        const rec = {
          taraweeh: d.taraweeh === true,
          qiyam: d.qiyam === true,
          dua: d.dua === true,
          sadaqa: d.sadaqa === true,
          rakah: Math.round(clampNum(d.rakah, 0, 200))
        };
        if (rec.taraweeh || rec.qiyam || rec.dua || rec.sadaqa || rec.rakah > 0) out.log[k] = rec;
      });
    }
    if (raw.fastLog && typeof raw.fastLog === 'object' && !Array.isArray(raw.fastLog)) {
      Object.keys(raw.fastLog).sort().reverse().slice(0, MAX_LOG_DAYS).forEach(function (k) {
        if (isDateKey(k) && (raw.fastLog[k] === 'fasted' || raw.fastLog[k] === 'missed')) out.fastLog[k] = raw.fastLog[k];
      });
    }
    out.qadaOwedBase = Math.round(clampNum(raw.qadaOwedBase, 0, 3660));
    out.qadaDone = Math.round(clampNum(raw.qadaDone, 0, 3660));
    if (raw.reminders && typeof raw.reminders === 'object' && !Array.isArray(raw.reminders)) {
      out.reminders.suhoor = raw.reminders.suhoor === true;
      out.reminders.taraweeh = raw.reminders.taraweeh === true;
      const mins = Math.round(parseNum(raw.reminders.suhoorMins));
      out.reminders.suhoorMins = [15, 30, 45, 60].indexOf(mins) !== -1 ? mins : 30;
    }
    if (raw.group && typeof raw.group === 'object' && !Array.isArray(raw.group)) {
      out.group.code = String(raw.group.code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
      out.group.title = cleanLabel(raw.group.title, 60);
      const mj = Math.round(parseNum(raw.group.myJuz));
      out.group.myJuz = mj >= 1 && mj <= 30 ? mj : 0;
      if (Array.isArray(raw.group.doneJuz)) {
        const seen = {};
        raw.group.doneJuz.forEach(function (j) {
          const n = Math.round(parseNum(j));
          if (n >= 1 && n <= 30 && !seen[n]) { seen[n] = true; out.group.doneJuz.push(n); }
        });
        out.group.doneJuz.sort(function (a, b) { return a - b; });
      }
      if (Array.isArray(raw.group.handedOverJuz)) {
        const seen2 = {};
        raw.group.handedOverJuz.forEach(function (j) {
          const n = Math.round(parseNum(j));
          if (n >= 1 && n <= 30 && !seen2[n]) { seen2[n] = true; out.group.handedOverJuz.push(n); }
        });
        out.group.handedOverJuz.sort(function (a, b) { return a - b; });
      }
      const lm = raw.group.lastMark;
      if (lm && typeof lm === 'object' && !Array.isArray(lm)) {
        const lj = Math.round(parseNum(lm.juz));
        const at = Math.round(parseNum(lm.at));
        if (lj >= 1 && lj <= 30 && at > 0) {
          out.group.lastMark = { juz: lj, at: at, wasDone: lm.wasDone === true };
        }
      }
      out.group.reminder = raw.group.reminder !== false;
      if (isDateKey(raw.group.lastWirdDay)) out.group.lastWirdDay = raw.group.lastWirdDay;
      if (isDateKey(raw.group.lastActiveDay)) out.group.lastActiveDay = raw.group.lastActiveDay;
    }
    return out;
  }

  function sanitizeZakat(raw) {
    const out = {
      criterion: 'gold85', cash: 0, goldGrams: 0, goldKarat: 21, goldPrice: 0,
      goldPriceDate: '', silverGrams: 0, silverPrice: 0, tradeGoods: 0,
      debtsDue: 0, hawlStart: '', hawlReminder: true, sadaqa: []
    };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    if (CRITERIA.indexOf(raw.criterion) !== -1) out.criterion = raw.criterion;
    out.cash = clampNum(raw.cash, 0, 1e12);
    out.goldGrams = clampNum(raw.goldGrams, 0, 1e6);
    out.goldKarat = KARATS.indexOf(Math.round(parseNum(raw.goldKarat))) !== -1
      ? Math.round(parseNum(raw.goldKarat)) : 21;
    out.goldPrice = clampNum(raw.goldPrice, 0, 1e9);
    if (isDateKey(raw.goldPriceDate)) out.goldPriceDate = raw.goldPriceDate;
    out.silverGrams = clampNum(raw.silverGrams, 0, 1e6);
    out.silverPrice = clampNum(raw.silverPrice, 0, 1e9);
    out.tradeGoods = clampNum(raw.tradeGoods, 0, 1e12);
    out.debtsDue = clampNum(raw.debtsDue, 0, 1e12);
    if (isDateKey(raw.hawlStart)) out.hawlStart = raw.hawlStart;
    out.hawlReminder = raw.hawlReminder !== false;
    if (Array.isArray(raw.sadaqa)) {
      const seen = {};
      raw.sadaqa.slice(0, MAX_SADAQA * 2).forEach(function (x) {
        if (out.sadaqa.length >= MAX_SADAQA) return;
        if (!x || typeof x !== 'object' || Array.isArray(x)) return;
        const amount = clampNum(x.amount, 0, 1e12);
        if (!(amount > 0) || !isDateKey(x.date)) return;
        let id = String(x.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
        if (!id || seen[id]) id = 'sd-' + out.sadaqa.length + '-' + x.date;
        seen[id] = true;
        out.sadaqa.push({
          id: id, date: x.date, amount: amount,
          kind: x.kind === 'zakat' ? 'zakat' : 'sadaqa',
          note: cleanLabel(x.note, 80)
        });
      });
      out.sadaqa.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    }
    return out;
  }

  function seasonsStore() {
    const S = window.NoorApp.S;
    S.seasons = sanitizeSeasons(S.seasons);
    return S.seasons;
  }
  function zakatStore() {
    const S = window.NoorApp.S;
    S.zakat = sanitizeZakat(S.zakat);
    return S.zakat;
  }
  function save() { window.NoorApp.sv(); }

  // ——— الموسم: الكشف الهجري ———
  function hijriParts() {
    try {
      if (window.NoorPrayer && window.NoorPrayer.getHijriNumericParts) {
        return window.NoorPrayer.getHijriNumericParts(new Date());
      }
      if (window.NoorPrayer && window.NoorPrayer.getHijriOccasionInfo) {
        const o = window.NoorPrayer.getHijriOccasionInfo(new Date());
        return o ? { day: o.day, month: o.month, year: o.year, monthName: o.monthName } : null;
      }
    } catch (e) {}
    return null;
  }

  function hijriPartsAt(date) {
    try {
      if (window.NoorPrayer && window.NoorPrayer.getHijriNumericParts) {
        return window.NoorPrayer.getHijriNumericParts(date);
      }
    } catch (e) {}
    return null;
  }

  /* عدّاد رمضان: نمشي يومًا بيوم في تقويم أم القرى نفسه
     (Intl islamic-umalqura عبر prayer.js، بمنطقة مدينة المواقيت)
     حتى أول 1 رمضان، فلا نفترض طول رجب/شعبان 29 أو 30 ولا
     نثبّت تاريخًا ميلاديًا لسنة بعينها. «باقي 49 يومًا» تعني أن
     أول رمضان بعد 49 يومًا من اليوم (لا يُحسب اليوم نفسه).
     إن غاب تقويم أم القرى عن الجهاز فلا عدّاد أصلًا، بدل رقم
     من تقويم بديل صامت. والبداية الفعلية للصيام بإعلان رؤية
     الهلال في بلد المستخدم، وقد تختلف يومًا عن هذا الحساب. */
  function computeRamadanCountdown(partsAtOffset) {
    if (typeof partsAtOffset !== 'function') return null;
    const first = partsAtOffset(0);
    if (!first) return null;
    if (first.month === 9) {
      return { state: 'in', days: 0, hijriYear: first.year, hijriDay: first.day };
    }
    for (let offset = 1; offset <= 400; offset++) {
      const p = partsAtOffset(offset);
      if (!p) return null;
      if (p.month === 9 && p.day === 1) {
        return { state: 'before', days: offset, hijriYear: p.year };
      }
    }
    return null;
  }

  let countdownCache = { key: '', value: null };
  function ramadanCountdown() {
    const today = todayKey();
    const p = hijriParts();
    if (!p) return null;
    const key = today + '|' + p.year + '-' + p.month + '-' + p.day;
    if (countdownCache.key === key) return countdownCache.value;
    const now = Date.now();
    const found = computeRamadanCountdown(function (offset) {
      return offset === 0 ? p : hijriPartsAt(new Date(now + offset * 86400000));
    });
    const value = found && found.state === 'before'
      ? Object.assign({}, found, { dateKey: shiftDateKey(today, found.days) })
      : found;
    countdownCache = { key: key, value: value };
    return value;
  }

  function ramadanDaysWord(days) {
    if (days === 1) return 'يوم واحد';
    if (days === 2) return 'يومان';
    if (days >= 3 && days <= 10) return 'أيام';
    return 'يومًا';
  }

  function gregorianLabel(dateKey) {
    if (!isDateKey(dateKey)) return '';
    try {
      const p = dateKey.split('-').map(Number);
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        timeZone: 'UTC'
      }).format(new Date(Date.UTC(p[0], p[1] - 1, p[2], 12)));
    } catch (e) {
      return dateKey;
    }
  }

  // بطاقة هادئة واحدة: الرقم أولًا، ثم التاريخ المتوقع ومصدره
  // وحذر الرؤية، بلا سلسلة ولا ضغط.
  function countdownHtml(cd, withButton) {
    if (!cd || cd.state !== 'before') return '';
    const label = 'باقي على رمضان ' + cd.days + ' ' + ramadanDaysWord(cd.days);
    return '<div class="card sz-countdown-card" aria-label="' + esc(label) + '">' +
      '<div class="row"><b>' + icon('moon', 18) + ' باقي على رمضان</b>' +
      '<span class="badge">1 رمضان <bdi dir="ltr">' + N(cd.hijriYear) + '</bdi> هـ</span></div>' +
      '<div class="sz-pace"><span class="sz-pace-num"><bdi dir="ltr">' + N(cd.days) + '</bdi></span>' +
      '<span class="sz-pace-unit">' + ramadanDaysWord(cd.days) + '</span>' +
      '<span class="mut sz-pace-sub">أول يوم متوقع: <bdi dir="ltr">' + esc(gregorianLabel(cd.dateKey)) + '</bdi> ' +
      'بتقويم أم القرى. البداية الفعلية تُعلن بعد رؤية الهلال في بلدك، وقد تختلف يومًا واحدًا — ' +
      'فالعدّاد للاستعداد بهدوء، لا لإثبات دخول الشهر.</span></div>' +
      (withButton
        ? '<div class="actions-row"><button class="btn btn-outline hm-sm-btn" type="button" ' +
          'onclick="NoorApp.go(\'season\')">وضع رمضان والاستعداد</button></div>'
        : '') +
      '</div>';
  }

  function autoPhase() {
    const p = hijriParts();
    if (!p) return '';
    if (p.month === 9 && p.day >= 21) return 'last10';
    if (p.month === 9) return 'ramadan';
    if (p.month === 10 && p.day === 1) return 'eid';
    return '';
  }

  // المرحلة الفعلية: إيقاف يدوي يخفي دائمًا، معاينة يدوية للتجربة،
  // وتلقائي يتبع الهجري ويهدأ/يختفي بعد يوم العيد.
  function currentPhase() {
    const s = seasonsStore();
    if (s.mode === 'off') return '';
    if (s.mode === 'preview') return s.previewPhase;
    return autoPhase();
  }

  function estimatedEidKey(phase) {
    const today = todayKey();
    const p = hijriParts();
    if (seasonsStore().mode === 'auto' && p && p.month === 9) {
      // الشهر 29 أو 30 يومًا: تقدير على 30، ± يوم، والرؤية للدار.
      return shiftDateKey(today, 30 - p.day + 1);
    }
    if (phase === 'last10') return shiftDateKey(today, 10);
    if (phase === 'eid') return today;
    return shiftDateKey(today, 30);
  }

  function effectiveCurrentPage() {
    const s = seasonsStore();
    if (s.currentPage >= 1) return s.currentPage;
    try {
      if (window.NoorQuran && window.NoorQuran.getKhatmahSummary) {
        const ks = window.NoorQuran.getKhatmahSummary();
        if (ks && ks.active) return Math.min(605, Math.max(1, ks.currentPage));
      }
    } catch (e) {}
    const mp = Math.round(Number(window.NoorApp.S.mp)) || 1;
    return Math.min(604, Math.max(1, mp));
  }

  // وتيرة الختمة: صفحات متبقية ÷ أيام متبقية شاملة اليوم والهدف.
  function khatmahPace(phase) {
    const s = seasonsStore();
    const today = todayKey();
    const target = s.targetDate && s.targetDate >= today ? s.targetDate : estimatedEidKey(phase);
    const currentPage = effectiveCurrentPage();
    const remainingPages = Math.max(0, 604 - (currentPage - 1));
    const days = Math.max(1, dayNumber(target) - dayNumber(today) + 1);
    const perDay = remainingPages > 0 ? Math.ceil(remainingPages / days) : 0;
    const exact = remainingPages > 0 ? remainingPages / days : 0;
    return {
      currentPage: currentPage, remainingPages: remainingPages,
      target: target, targetIsEstimate: !(s.targetDate && s.targetDate >= today),
      days: days, perDay: perDay, exact: exact, done: remainingPages === 0
    };
  }

  function logCounts() {
    const log = seasonsStore().log;
    let taraweeh = 0, qiyam = 0;
    Object.keys(log).forEach(function (k) {
      if (log[k].taraweeh) taraweeh++;
      if (log[k].qiyam) qiyam++;
    });
    return { taraweeh: taraweeh, qiyam: qiyam, days: Object.keys(log).length };
  }

  // ——— واجهة الموسم ———
  function todayChecklistHtml(compact) {
    const today = todayKey();
    const rec = seasonsStore().log[today] || { taraweeh: false, qiyam: false, rakah: 0 };
    const box = function (field, label) {
      return '<label class="sz-check"><input type="checkbox" ' + (rec[field] ? 'checked ' : '') +
        'onchange="NoorSeasonsZakat.toggleLog(\'' + field + '\',this.checked)"> <span>' + label + '</span></label>';
    };
    return '<div class="sz-checks" role="group" aria-label="سجل الليلة">' +
      box('taraweeh', 'التراويح') + box('qiyam', 'القيام') +
      (compact ? '' :
        '<label class="sz-rakah">ركعات (اختياري) <input id="sz-rakah" type="number" inputmode="numeric" min="0" max="200" step="1" value="' +
        (rec.rakah || '') + '" onchange="NoorSeasonsZakat.setRakah(this.value)"></label>') +
      '</div>';
  }

  function paceLineHtml(pace) {
    if (pace.done) return '<p class="sz-pace-done">أتممت صفحات المصحف الـ<bdi dir="ltr">604</bdi> في هذه الختمة — تقبّل الله.</p>';
    return '<div class="sz-pace"><span class="sz-pace-num"><bdi dir="ltr">' + N(pace.perDay) + '</bdi></span>' +
      '<span class="sz-pace-unit">صفحة في اليوم</span>' +
      '<span class="mut sz-pace-sub">لإنهاء <bdi dir="ltr">' + N(pace.remainingPages) + '</bdi> صفحة متبقية ' +
      '(من صفحة <bdi dir="ltr">' + N(pace.currentPage) + '</bdi>) خلال <bdi dir="ltr">' + N(pace.days) + '</bdi> يومًا ' +
      'حتى <bdi dir="ltr">' + esc(pace.target) + '</bdi>' +
      (pace.targetIsEstimate ? ' (هدف العيد التقديري، ± يوم)' : ' (هدفك المختار)') +
      ' — حساب: المتبقي ÷ الأيام شاملة اليوم، مقربًا لأعلى (الدقيق <bdi dir="ltr">' + fmtNum(pace.exact, 1) + '</bdi>).</span></div>';
  }


  // ——— تجهيزات رمضان 1.9.21: إمساك/إفطار، صيام وقضاء، أدعية
  // موثقة، عشر أواخر، ختمة جماعية محلية بكود (لا حساب/سيرفر/مزامنة) ———
  function fastingInfo() {
    try {
      if (window.NoorPrayer && window.NoorPrayer.fastingInfo) return window.NoorPrayer.fastingInfo();
    } catch (e) {}
    return null;
  }
  function durationLabel(ms) {
    const totalMin = Math.max(0, Math.ceil(ms / 60000));
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    if (h > 0) return N(h) + ' ساعة و' + N(m) + ' دقيقة';
    return N(m) + ' دقيقة';
  }
  function fastingLineHtml() {
    const f = fastingInfo();
    if (!f) return '';
    return '<p class="sz-fast-line">' + icon('clock', 16) + ' ' +
      (f.state === 'fasting'
        ? 'الإفطار (المغرب) <bdi dir="ltr">' + esc(f.maghrib) + '</bdi> — باقي ' + durationLabel(f.remainingMs)
        : 'الإمساك (الفجر) <bdi dir="ltr">' + esc(f.fajr) + '</bdi> — باقي ' + durationLabel(f.remainingMs)) +
      '</p>';
  }
  function fastingCardHtml() {
    const s = seasonsStore();
    const f = fastingInfo();
    const r = s.reminders;
    return '<div class="card sz-fast-card"><b>' + icon('clock', 18) + ' الإمساك والإفطار</b>' +
      (f
        ? '<div class="sz-fast-grid">' +
          '<div><span class="mut">الإمساك · الفجر</span><b><bdi dir="ltr">' + esc(f.fajr) + '</bdi></b></div>' +
          '<div><span class="mut">الإفطار · المغرب</span><b><bdi dir="ltr">' + esc(f.maghrib) + '</bdi></b></div>' +
          '<div><span class="mut">التراويح بعد العشاء</span><b><bdi dir="ltr">' + esc(f.isha) + '</bdi></b></div></div>' +
          '<p class="mut" style="margin:8px 0 0">' +
          (f.state === 'fasting' ? 'باقي على الإفطار ' : 'باقي على الإمساك ') + durationLabel(f.remainingMs) +
          ' — من مواقيت مدينتك الحالية في التطبيق؛ راجع إمساكية بلدك عند الاختلاف.</p>'
        : '<p class="mut">افتح صفحة الصلاة مرة لتحديد مدينتك ومواقيتك، ثم ارجع هنا.</p>') +
      '<div class="sz-checks" role="group" aria-label="تنبيهات رمضان الاختيارية">' +
        '<label class="sz-check"><input type="checkbox" ' + (r.suhoor ? 'checked ' : '') +
          'onchange="NoorSeasonsZakat.setRamadanReminder(\'suhoor\',this.checked)"> <span>تنبيه السحور</span></label>' +
        '<label class="sz-check"><input type="checkbox" ' + (r.taraweeh ? 'checked ' : '') +
          'onchange="NoorSeasonsZakat.setRamadanReminder(\'taraweeh\',this.checked)"> <span>تنبيه التراويح</span></label>' +
        '<label class="sz-rakah">السحور قبل الفجر بـ<select aria-label="دقائق تنبيه السحور" onchange="NoorSeasonsZakat.setSuhoorMins(this.value)">' +
          [15, 30, 45, 60].map(function (m) {
            return '<option value="' + m + '"' + (r.suhoorMins === m ? ' selected' : '') + '>' + N(m) + ' دقيقة</option>';
          }).join('') + '</select></label></div>' +
      '<p class="mut" style="margin:8px 0 0">التنبيهات اختيارية ومحلية على جهازك، وتعمل مع إشعارات الصلاة المفعّلة في التطبيق (الأندرويد يجدولها مقدمًا؛ الويب لا يجدول في الخلفية).</p></div>';
  }
  function setRamadanReminder(field, checked) {
    if (field !== 'suhoor' && field !== 'taraweeh') return;
    seasonsStore().reminders[field] = checked === true;
    save();
    try { if (window.NoorPrayer && window.NoorPrayer.scheduleNativeNotifications) window.NoorPrayer.scheduleNativeNotifications(); } catch (e) {}
    if (window.NoorApp.toast) window.NoorApp.toast(checked ? 'فُعّل التنبيه — تأكد أن إشعارات الصلاة مفعّلة' : 'أُوقف التنبيه');
    if (location.hash === '#season') renderSeason();
  }
  function setSuhoorMins(v) {
    const mins = Math.round(parseNum(v));
    seasonsStore().reminders.suhoorMins = [15, 30, 45, 60].indexOf(mins) !== -1 ? mins : 30;
    save();
    try { if (window.NoorPrayer && window.NoorPrayer.scheduleNativeNotifications) window.NoorPrayer.scheduleNativeNotifications(); } catch (e) {}
    if (location.hash === '#season') renderSeason();
  }
  function qadaRemaining() {
    const s = seasonsStore();
    const missed = Object.keys(s.fastLog).filter(function (k) { return s.fastLog[k] === 'missed'; }).length;
    return Math.max(0, s.qadaOwedBase + missed - s.qadaDone);
  }
  function fastTrackerHtml() {
    const s = seasonsStore();
    const today = todayKey();
    const st = s.fastLog[today] || '';
    const btn = function (value, label) {
      return '<button class="btn ' + (st === value ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + (st === value) +
        '" onclick="NoorSeasonsZakat.setFastToday(\'' + value + '\')">' + label + '</button>';
    };
    return '<div class="card"><b>' + icon('moon', 18) + ' صيام اليوم والقضاء</b>' +
      '<p class="mut" style="margin:4px 0 8px">سجل هادئ على جهازك فقط — بلا سلسلة أيام وبلا رسائل ضغط. علّم حالتك إن أحببت.</p>' +
      '<div class="sz-mode-row">' + btn('fasted', 'صمت اليوم ✓') + btn('missed', 'أفطرت بعذر') +
        '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.setFastToday(\'\')">مسح اليوم</button></div>' +
      '<div class="sz-form">' +
        '<label>أيام قضاء قديمة عليّ (قبل هذا السجل)<input id="sz-qada-base" type="number" inputmode="numeric" min="0" max="3660" step="1" value="' +
          (s.qadaOwedBase || '') + '" placeholder="0" onchange="NoorSeasonsZakat.saveQadaInputs()"></label>' +
        '<label>أيام قضيتها فعلًا<input id="sz-qada-done" type="number" inputmode="numeric" min="0" max="3660" step="1" value="' +
          (s.qadaDone || '') + '" placeholder="0" onchange="NoorSeasonsZakat.saveQadaInputs()"></label></div>' +
      '<p class="mut" style="margin:8px 0 0">المتبقي عليك بحسب سجلّك: <b><bdi dir="ltr">' + N(qadaRemaining()) + '</bdi> يوم</b> ' +
      '(القديم + أيام «أفطرت بعذر» المسجلة − ما قضيته). ترتيب القضاء ووقته يرجعان لحالتك؛ اسأل أهل العلم عند الشك.</p></div>';
  }
  function setFastToday(value) {
    const s = seasonsStore();
    const today = todayKey();
    if (value === 'fasted' || value === 'missed') s.fastLog[today] = value;
    else delete s.fastLog[today];
    save();
    if (location.hash === '#season') renderSeason();
    else if (window.NoorApp.toast) window.NoorApp.toast(value === 'fasted' ? 'تقبّل الله صيامك ✓' : 'سُجّل بهدوء');
  }
  function saveQadaInputs() {
    const s = seasonsStore();
    const base = document.getElementById('sz-qada-base');
    const done = document.getElementById('sz-qada-done');
    s.qadaOwedBase = Math.round(clampNum(base ? base.value : 0, 0, 3660));
    s.qadaDone = Math.round(clampNum(done ? done.value : 0, 0, 3660));
    save(); renderSeason();
  }
  function duasHtml() {
    return '<div class="card"><b>' + icon('heart', 18) + ' أدعية موثقة المصدر</b>' +
      '<div class="sz-dua"><span class="mut">عند الإفطار</span>' +
      '<p>«ذَهَبَ الظَّمَأُ، وَابْتَلَّتِ الْعُرُوقُ، وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ»</p>' +
      '<small class="mut">عن عبد الله بن عمر رضي الله عنهما — سنن أبي داود (2357)؛ إسناده حسن عند جمع من المحدثين (الدارقطني وابن حجر والألباني).</small></div>' +
      '<div class="sz-dua"><span class="mut">في ليلة القدر</span>' +
      '<p>«اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي»</p>' +
      '<small class="mut">علّمه النبي ﷺ عائشة رضي الله عنها — جامع الترمذي (3513) وقال: حسن صحيح؛ وسنن ابن ماجه (3850).</small></div>' +
      '<p class="mut" style="margin-bottom:0">اكتفينا بما وثّقنا مصدره ودرجته هنا، ولم نضف أدعية منتشرة بلا تحقق.</p></div>';
  }
  function last10Html(phase) {
    if (phase !== 'last10') return '';
    const p = hijriParts();
    const odd = p && p.month === 9 && p.day % 2 === 1;
    const rec = seasonsStore().log[todayKey()] || {};
    const box = function (field, label) {
      return '<label class="sz-check"><input type="checkbox" ' + (rec[field] ? 'checked ' : '') +
        'onchange="NoorSeasonsZakat.toggleLog(\'' + field + '\',this.checked)"> <span>' + label + '</span></label>';
    };
    return '<div class="card sz-last10-card"><b>' + icon('sparkles', 18) + ' ورد العشر الأواخر الليلة</b>' +
      '<p class="mut" style="margin:4px 0 8px">' +
      (odd ? 'الليلة وترية بحسب تقويم أم القرى — تُتحرّى فيها ليلة القدر، وقد تختلف الليلة ± يوم عن الرؤية في بلدك.'
           : 'الليالي الوترية تُتحرّى فيها ليلة القدر؛ والتقويم قد يختلف ± يوم عن الرؤية في بلدك، فاجتهد في العشر كلها بهدوء.') +
      '</p><div class="sz-checks" role="group" aria-label="ورد الليلة">' +
      box('dua', 'دعاء ليلة القدر') + box('qiyam', 'قيام') + box('sadaqa', 'صدقة الليلة') + '</div>' +
      '<div class="actions-row"><button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'zakat\')">تسجيل صدقة بمبلغ</button></div></div>';
  }
  // ——— ختمة جماعية بـQR محلي بالكامل (1.9.22) ———
  // الحمولة نص صغير داخل QR نفسه: لا سيرفر ولا قاعدة بيانات ولا API.
  // الدمج اتحادي فقط (لا يحذف تقدمًا) ولا يحدث إلا بعد معاينة وتأكيد.
  function groupPayloadObject(g) {
    return { v: 1, c: g.code || '', t: g.title || '', m: g.myJuz || 0,
      d: (g.doneJuz || []).slice().sort(function (a, b) { return a - b; }) };
  }
  function b64UrlEncode(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64UrlDecode(text) {
    const b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    const bytes = Uint8Array.from(bin, function (ch) { return ch.charCodeAt(0); });
    return new TextDecoder().decode(bytes);
  }
  function groupChecksum(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function encodeGroupPayload(g) {
    const body = b64UrlEncode(JSON.stringify(groupPayloadObject(g || seasonsStore().group)));
    return 'NOORQR1:' + body + '.' + groupChecksum(body);
  }
  function sanitizeJuzList(list) {
    const seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (j) {
      const n = Math.round(parseNum(j));
      if (n >= 1 && n <= 30 && !seen[n]) { seen[n] = true; out.push(n); }
    });
    return out.sort(function (a, b) { return a - b; });
  }
  function decodeGroupPayload(raw) {
    const text = String(raw || '').trim();
    const plain = text.toUpperCase().match(/NOOR-[A-Z0-9]{4,18}/);
    if (!text.startsWith('NOORQR1:')) {
      if (plain) return { code: plain[0], title: '', myJuz: 0, doneJuz: [], plainCode: true };
      return null;
    }
    const rest = text.slice('NOORQR1:'.length).trim();
    const dot = rest.lastIndexOf('.');
    if (dot < 1) return null;
    const body = rest.slice(0, dot), sum = rest.slice(dot + 1);
    if (groupChecksum(body) !== sum) return null;
    let obj;
    try { obj = JSON.parse(b64UrlDecode(body)); } catch (e) { return null; }
    if (!obj || obj.v !== 1) return null;
    const code = String(obj.c || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
    if (!code) return null;
    const mj = Math.round(parseNum(obj.m));
    return { code: code, title: cleanLabel(obj.t, 60),
      myJuz: mj >= 1 && mj <= 30 ? mj : 0, doneJuz: sanitizeJuzList(obj.d), plainCode: false };
  }
  function drawGroupQr(canvas, payload, withCaption) {
    if (!canvas || typeof window.qrcode !== 'function') return false;
    const qr = window.qrcode(0, 'M');
    qr.addData(payload); qr.make();
    const count = qr.getModuleCount();
    const quiet = 4, scale = Math.max(4, Math.floor(720 / (count + quiet * 2)));
    const size = (count + quiet * 2) * scale;
    canvas.width = size;
    canvas.height = withCaption ? size + 150 : size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#111111';
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    }
    if (withCaption) {
      const g = seasonsStore().group;
      ctx.fillStyle = '#17352b'; ctx.textAlign = 'center';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('ختمة جماعية — نور الإسلام', size / 2, size + 58);
      ctx.font = 'bold 40px monospace'; ctx.direction = 'ltr';
      ctx.fillText(g.code || '', size / 2, size + 116);
    }
    return true;
  }
  function mountGroupQr() {
    const canvas = document.getElementById('sz-group-qr');
    const g = seasonsStore().group;
    if (canvas && g.code) drawGroupQr(canvas, encodeGroupPayload(g), false);
  }
  function groupImportPreviewHtml() {
    const inc = pendingGroupImport;
    if (!inc) return '';
    const cur = seasonsStore().group;
    const merged = sanitizeJuzList((cur.doneJuz || []).concat(inc.doneJuz || []));
    const added = merged.filter(function (j) { return cur.doneJuz.indexOf(j) === -1; });
    const diffCode = cur.code && cur.code !== inc.code;
    return '<div class="sz-import-preview" role="region" aria-label="معاينة استيراد الختمة">' +
      '<b>معاينة قبل الدمج — لم يُحفظ شيء بعد</b>' +
      '<p class="mut" style="margin:6px 0">الكود الوارد: <bdi dir="ltr">' + esc(inc.code) + '</bdi>' +
      (inc.title ? ' — ' + esc(inc.title) : '') +
      (inc.myJuz ? ' · الجزء المختار عند المُرسل: ' + N(inc.myJuz) : '') +
      ' · أجزاء منتهية واردة: ' + N(inc.doneJuz.length) + ' / 30' +
      (inc.doneJuz.length ? ' (' + inc.doneJuz.map(function (j) { return N(j); }).join('، ') + ')' : '') + '.</p>' +
      (diffCode ? '<p class="sz-import-warn">تنبيه: هذا كود ختمة مختلف عن كودك الحالي (' + esc(cur.code) +
        '). التأكيد سيستبدل الكود والاسم، لكنه لن يحذف أي جزء علّمته منتهيًا.</p>' : '') +
      '<p class="mut" style="margin:6px 0">بعد الدمج: ' + N(merged.length) + ' / 30 جزءًا منتهيًا' +
      (added.length ? '، وسيُضاف جديدًا: ' + added.map(function (j) { return N(j); }).join('، ') : '، ولا أجزاء جديدة') +
      '. جزؤك المختار الحالي لا يتغير إلا إذا لم يكن لديك جزء مختار.</p>' +
      '<div class="actions-row">' +
      '<button class="btn" type="button" onclick="NoorSeasonsZakat.confirmGroupImport()">تأكيد الدمج محليًا</button>' +
      '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.cancelGroupImport()">إلغاء</button></div></div>';
  }

  // لمسات ختمة جماعية محلية (1.9.23): تسليم عند حد حزب/جزء،
  // تراجع قصير، عدادات منفصلة، تذكير يهدأ بعد الورد ويخف بعد الغياب.
  const GROUP_UNDO_MS = 10 * 60 * 1000;
  function groupCounters(g, ownPage) {
    const done = sanitizeJuzList(g.doneJuz || []);
    const handed = sanitizeJuzList(g.handedOverJuz || []);
    return {
      groupDone: done.length, groupTotal: 30,
      myShareDone: handed.length + (g.myJuz && done.indexOf(g.myJuz) !== -1 && handed.indexOf(g.myJuz) === -1 ? 1 : 0),
      myJuz: g.myJuz || 0,
      ownPage: Math.min(604, Math.max(0, Math.round(parseNum(ownPage)))),
      ownTotal: 604
    };
  }
  function groupReminderState(g, today, wirdDoneToday) {
    if (!g || g.reminder === false || !g.code) return 'off';
    if (wirdDoneToday || g.lastWirdDay === today) return 'quiet';
    if (g.lastActiveDay && dayNumber(today) - dayNumber(g.lastActiveDay) >= 3) return 'soft';
    return 'normal';
  }
  function nextGroupJuz(g) {
    const done = sanitizeJuzList(g.doneJuz || []);
    for (let j = 1; j <= 30; j++) if (done.indexOf(j) === -1) return j;
    return 0;
  }

  function groupCountersHtml(g) {
    if (!g.code) return '';
    const pace = khatmahPace(currentPhase() || 'ramadan');
    const c = groupCounters(g, pace ? pace.currentPage : 0);
    const wirdDone = g.lastWirdDay === todayKey();
    const state = groupReminderState(g, todayKey(), wirdDone);
    const canUndo = g.lastMark && (Date.now() - g.lastMark.at) <= GROUP_UNDO_MS;
    const myDone = g.myJuz && g.doneJuz.indexOf(g.myJuz) !== -1;
    return '<div class="sz-group-counters" role="group" aria-label="عدادات الختمة المنفصلة">' +
      '<div><span class="mut">تقدم المجموعة</span><b><bdi dir="ltr">' + N(c.groupDone) + ' / 30</bdi> جزءًا</b></div>' +
      '<div><span class="mut">حصتي</span><b>' + (c.myJuz ? 'الجزء ' + N(c.myJuz) + (myDone ? ' ✓' : '') : 'لم أختر بعد') +
      ' · سلّمت ' + N(c.myShareDone) + '</b></div>' +
      '<div><span class="mut">قراءتي الخاصة</span><b>صفحة <bdi dir="ltr">' + N(c.ownPage) + ' / 604</bdi></b></div></div>' +
      '<div class="actions-row">' +
      (myDone ? '<button class="btn" type="button" onclick="NoorSeasonsZakat.handOverGroupShare()">سلّم حصتي عند حد الجزء/الحزب وخذ التالي</button>' : '') +
      (canUndo ? '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.undoGroupMark()">تراجع عن آخر تعليم (١٠ دقائق)</button>' : '') +
      '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.markGroupWirdDone()">' +
      (wirdDone ? 'ورد اليوم مسجل ✓' : 'علّم ورد اليوم') + '</button></div>' +
      '<label class="sz-check"><input type="checkbox" ' + (g.reminder !== false ? 'checked ' : '') +
      'onchange="NoorSeasonsZakat.setGroupReminder(this.checked)"> <span>تذكير هادئ بالختمة الجماعية</span></label>' +
      '<p class="mut" style="margin:6px 0 0">' +
      (state === 'quiet' ? 'التذكير هادئ الآن لأن ورد اليوم تم — لا إزعاج بعد الورد.'
        : state === 'soft' ? 'غبت أيامًا، فخفّفنا التذكير: ورد صغير اليوم يكفي، بلا ضغط ولا تعويض متراكم.'
        : state === 'normal' ? 'تذكير واحد هادئ بورد حصتك، ويصمت بعد تعليم ورد اليوم.'
        : 'التذكير موقوف.') + '</p>';
  }
  function groupHtml() {
    const g = seasonsStore().group;
    const doneCount = g.doneJuz.length;
    const juzOptions = ['<option value="0">اختر جزأك</option>'];
    for (let j = 1; j <= 30; j++) {
      juzOptions.push('<option value="' + j + '"' + (g.myJuz === j ? ' selected' : '') + '>الجزء ' + N(j) + '</option>');
    }
    return '<div class="card"><b>' + icon('moon', 18) + ' ختمة جماعية بـQR — محلية بلا حساب</b>' +
      '<p class="mut" style="margin:4px 0 8px">أنشئ كودًا وشارك صورة QR مع أهلك أو أصحابك، وكل واحد يختار جزأه على جهازه ويعلّم ما أتمّه. ' +
      '<b>محلي فقط: لا سيرفر ولا قاعدة بيانات ولا API.</b> التحديث يصل عندما يشارك كل شخص QR جديدًا بعد إتمام جزئه، ' +
      'وتظهر معاينة قبل أي دمج حتى لا يُكتب فوق تقدمك من غير تأكيدك.</p>' +
      (g.code
        ? '<div class="sz-group-code" aria-label="كود الختمة الجماعية"><bdi dir="ltr">' + esc(g.code) + '</bdi></div>' +
          (g.title ? '<p class="mut" style="margin:6px 0 0">' + esc(g.title) + '</p>' : '') +
          '<figure class="sz-qr-figure"><canvas id="sz-group-qr" width="360" height="360" role="img" ' +
          'aria-label="رمز QR للختمة الجماعية وكودها وحالة الأجزاء"></canvas>' +
          '<figcaption class="mut">هذا QR يحمل الكود وحالة الأجزاء الحالية على جهازك فقط.</figcaption></figure>'
        : '<p class="mut">لا كود بعد — أنشئ واحدًا أو امسح QR وصلك أو الصق كوده.</p>') +
      '<div class="sz-form">' +
        '<label>اسم الختمة (اختياري)<input id="sz-group-title" type="text" maxlength="60" value="' + esc(g.title) + '" placeholder="ختمة العائلة"></label>' +
        '<label>الكود<input id="sz-group-code" type="text" maxlength="24" value="' + esc(g.code) + '" placeholder="NOOR-XXXXXX" dir="ltr"></label>' +
        '<label>جزئي<select id="sz-group-juz" aria-label="جزئي في الختمة الجماعية">' + juzOptions.join('') + '</select></label>' +
      '</div>' +
      '<div class="actions-row">' +
        '<button class="btn" type="button" onclick="NoorSeasonsZakat.createGroupCode()">إنشاء كود جديد</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.saveGroup()">حفظ الكود وجزئي</button>' +
        (g.code ? '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.shareGroupQr()">مشاركة صورة QR</button>' +
                  '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.shareGroupCode()">مشاركة الكود نصًا</button>' : '') +
      '</div>' +
      (g.myJuz
        ? '<div class="sz-checks"><label class="sz-check"><input type="checkbox" ' +
          (g.doneJuz.indexOf(g.myJuz) !== -1 ? 'checked ' : '') +
          'onchange="NoorSeasonsZakat.toggleMyJuzDone(this.checked)"> <span>أتممت الجزء ' + N(g.myJuz) + '</span></label></div>'
        : '') +
      '<p class="mut" style="margin:8px 0 0">أجزاء علّمتها منتهية على هذا الجهاز: <bdi dir="ltr">' + N(doneCount) + ' / 30</bdi>' +
      (doneCount ? ' (' + g.doneJuz.map(function (j) { return N(j); }).join('، ') + ')' : '') + '.</p>' +
      groupCountersHtml(g) +
      '<div class="sz-import-box"><b>استيراد QR أو كود وصلك</b>' +
      '<p class="mut" style="margin:4px 0 8px">امسح بالكاميرا، أو اختر صورة QR، أو الصق النص. القراءة والدمج على جهازك فقط.</p>' +
      '<div class="actions-row">' +
      '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.startGroupScan()">مسح بالكاميرا</button>' +
      '<label class="btn btn-outline sz-file-btn">اختيار صورة QR<input id="sz-group-qr-file" type="file" accept="image/*" hidden ' +
      'onchange="NoorSeasonsZakat.importGroupQrFile(this)"></label></div>' +
      '<div id="sz-group-scan" class="sz-scan" hidden><video id="sz-group-video" playsinline muted></video>' +
      '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.stopGroupScan()">إيقاف الكاميرا</button></div>' +
      '<label class="sz-paste-label">أو الصق كود QR هنا<textarea id="sz-group-paste" rows="3" dir="ltr" ' +
      'placeholder="NOORQR1:... أو NOOR-XXXXXX"></textarea></label>' +
      '<div class="actions-row"><button class="btn btn-outline" type="button" ' +
      'onclick="NoorSeasonsZakat.previewGroupPaste()">معاينة الاستيراد</button></div>' +
      groupImportPreviewHtml() + '</div></div>';
  }
  function createGroupCode() {
    const s = seasonsStore();
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let suffix = '';
    try {
      const buf = new Uint32Array(6);
      if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(buf);
      else buf.forEach(function (_, i) { buf[i] = Math.floor(Math.random() * 4294967296); });
      for (let i = 0; i < 6; i++) suffix += chars[buf[i] % chars.length];
    } catch (e) {
      for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    s.group.code = 'NOOR-' + suffix;
    const titleEl = document.getElementById('sz-group-title');
    if (titleEl) s.group.title = cleanLabel(titleEl.value, 60);
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('أُنشئ كود ختمتك الجماعية ✓');
  }
  function saveGroup() {
    const s = seasonsStore();
    const codeEl = document.getElementById('sz-group-code');
    const titleEl = document.getElementById('sz-group-title');
    const juzEl = document.getElementById('sz-group-juz');
    s.group.code = String(codeEl ? codeEl.value : '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
    s.group.title = cleanLabel(titleEl ? titleEl.value : '', 60);
    const mj = Math.round(parseNum(juzEl ? juzEl.value : 0));
    s.group.myJuz = mj >= 1 && mj <= 30 ? mj : 0;
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('حُفظت ختمتك الجماعية على جهازك ✓');
  }
  function shareGroupCode() {
    const g = seasonsStore().group;
    if (!g.code) return;
    const text = 'ختمة جماعية في تطبيق نور الإسلام' + (g.title ? ' — ' + g.title : '') +
      '\nالكود: ' + g.code + '\nنص QR للاستيراد داخل «وضع رمضان»:\n' + encodeGroupPayload(g) +
      '\nمحلي فقط: لا سيرفر ولا قاعدة بيانات؛ التحديث يصل بمشاركة QR جديد.';
    if (navigator.share) { navigator.share({ title: 'ختمة جماعية', text: text }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (window.NoorApp.toast) window.NoorApp.toast('نُسخ الكود ونص QR ✓');
      }).catch(function () {});
    }
  }
  async function shareGroupQr() {
    const g = seasonsStore().group;
    if (!g.code) return;
    const canvas = document.createElement('canvas');
    if (!drawGroupQr(canvas, encodeGroupPayload(g), true)) {
      if (window.NoorApp.toast) window.NoorApp.toast('تعذّر توليد QR على هذا الجهاز');
      return;
    }
    const fileName = 'noor-group-khatmah-qr.png';
    const dataUrl = canvas.toDataURL('image/png');
    try {
      const cap = window.Capacitor;
      const FS = cap && cap.Plugins && cap.Plugins.Filesystem;
      const Share = cap && cap.Plugins && cap.Plugins.Share;
      if (FS && Share) {
        const res = await FS.writeFile({ path: fileName, data: dataUrl.split(',')[1], directory: 'CACHE', recursive: false });
        await Share.share({ title: 'ختمة جماعية — نور الإسلام', dialogTitle: 'شارك صورة QR', url: res.uri });
        return;
      }
    } catch (e) { /* نكمل لبديل الويب */ }
    canvas.toBlob(async function (blob) {
      if (!blob) return;
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        try { await navigator.share({ files: [file], title: 'ختمة جماعية — نور الإسلام' }); return; } catch (e) {}
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      if (window.NoorApp.toast) window.NoorApp.toast('حُفظت صورة QR ✓');
    });
  }
  function previewGroupImport(raw) {
    const decoded = decodeGroupPayload(raw);
    if (!decoded) {
      pendingGroupImport = null;
      if (window.NoorApp.toast) window.NoorApp.toast('هذا ليس QR ختمة نور صالحًا');
      renderSeason();
      return false;
    }
    pendingGroupImport = decoded;
    renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('راجع المعاينة ثم أكّد الدمج');
    return true;
  }
  function previewGroupPaste() {
    const el = document.getElementById('sz-group-paste');
    previewGroupImport(el ? el.value : '');
  }
  function confirmGroupImport() {
    const inc = pendingGroupImport;
    if (!inc) return;
    const s = seasonsStore();
    s.group.doneJuz = sanitizeJuzList((s.group.doneJuz || []).concat(inc.doneJuz || []));
    s.group.code = inc.code;
    if (inc.title) s.group.title = inc.title;
    if (!s.group.myJuz && inc.myJuz) s.group.myJuz = inc.myJuz;
    pendingGroupImport = null;
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('دُمجت الختمة محليًا ✓ تقدمك السابق محفوظ');
  }
  function cancelGroupImport() {
    pendingGroupImport = null;
    renderSeason();
  }
  function decodeQrFromCanvas(canvas) {
    if (typeof window.jsQR !== 'function' || !canvas.width || !canvas.height) return null;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
    return hit && hit.data ? hit.data : null;
  }
  function importGroupQrFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      const max = 1600;
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const raw = decodeQrFromCanvas(canvas);
      if (raw) previewGroupImport(raw);
      else if (window.NoorApp.toast) window.NoorApp.toast('لم أجد QR واضحًا في الصورة — جرّب صورة أقرب');
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      if (window.NoorApp.toast) window.NoorApp.toast('تعذّرت قراءة الصورة');
    };
    img.src = url;
  }
  async function startGroupScan() {
    const box = document.getElementById('sz-group-scan');
    const video = document.getElementById('sz-group-video');
    if (!box || !video || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (window.NoorApp.toast) window.NoorApp.toast('الكاميرا غير متاحة هنا — اختر صورة QR أو الصق الكود');
      return;
    }
    try {
      groupScanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      video.srcObject = groupScanStream;
      box.hidden = false;
      await video.play();
      const canvas = document.createElement('canvas');
      groupScanTimer = setInterval(function () {
        if (!video.videoWidth) return;
        const scale = Math.min(1, 960 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        const raw = decodeQrFromCanvas(canvas);
        if (raw && decodeGroupPayload(raw)) {
          stopGroupScan();
          previewGroupImport(raw);
        }
      }, 350);
    } catch (e) {
      stopGroupScan();
      if (window.NoorApp.toast) window.NoorApp.toast('لم تُفتح الكاميرا — اسمح بها أو اختر صورة QR');
    }
  }
  function stopGroupScan() {
    if (groupScanTimer) { clearInterval(groupScanTimer); groupScanTimer = null; }
    if (groupScanStream) {
      groupScanStream.getTracks().forEach(function (t) { t.stop(); });
      groupScanStream = null;
    }
    const box = document.getElementById('sz-group-scan');
    if (box) box.hidden = true;
  }
  function toggleMyJuzDone(checked) {
    const s = seasonsStore();
    const j = s.group.myJuz;
    if (!j) return;
    const i = s.group.doneJuz.indexOf(j);
    s.group.lastMark = { juz: j, at: Date.now(), wasDone: i !== -1 };
    s.group.lastActiveDay = todayKey();
    if (checked && i === -1) s.group.doneJuz.push(j);
    if (!checked && i !== -1) s.group.doneJuz.splice(i, 1);
    s.group.doneJuz.sort(function (a, b) { return a - b; });
    save(); renderSeason();
  }

  function handOverGroupShare() {
    const s = seasonsStore();
    const g = s.group;
    if (!g.myJuz || g.doneJuz.indexOf(g.myJuz) === -1) return;
    if (g.handedOverJuz.indexOf(g.myJuz) === -1) g.handedOverJuz.push(g.myJuz);
    g.handedOverJuz.sort(function (a, b) { return a - b; });
    g.lastActiveDay = todayKey();
    g.myJuz = nextGroupJuz(g);
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast(g.myJuz
      ? 'سُلّمت حصتك عند حد الجزء/الحزب — جزؤك التالي ' + N(g.myJuz) + '. شارك QR جديدًا ليصل التحديث'
      : 'اكتملت الأجزاء الثلاثون — تقبّل الله. شارك QR الأخير');
  }
  function undoGroupMark() {
    const s = seasonsStore();
    const lm = s.group.lastMark;
    if (!lm || (Date.now() - lm.at) > GROUP_UNDO_MS) return;
    const i = s.group.doneJuz.indexOf(lm.juz);
    if (lm.wasDone && i === -1) s.group.doneJuz.push(lm.juz);
    if (!lm.wasDone && i !== -1) s.group.doneJuz.splice(i, 1);
    s.group.doneJuz.sort(function (a, b) { return a - b; });
    s.group.lastMark = null;
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('تراجعنا عن آخر تعليم ✓');
  }
  function markGroupWirdDone() {
    const s = seasonsStore();
    s.group.lastWirdDay = todayKey();
    s.group.lastActiveDay = todayKey();
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('سُجّل ورد اليوم — التذكير هادئ الآن ✓');
  }
  function setGroupReminder(checked) {
    seasonsStore().group.reminder = checked === true;
    save(); renderSeason();
  }
  function setKhatmahDays(days) {
    const d = Math.round(parseNum(days));
    if ([10, 15, 20, 30].indexOf(d) === -1) return;
    seasonsStore().targetDate = shiftDateKey(todayKey(), d - 1);
    save(); renderSeason();
    if (window.NoorApp.toast) window.NoorApp.toast('خطة ختمة في ' + N(d) + ' يومًا من اليوم');
  }
  function todayRowData() {
    const phase = currentPhase();
    if (phase !== 'ramadan' && phase !== 'last10') return null;
    const pace = khatmahPace(phase);
    const f = fastingInfo();
    const st = seasonsStore().fastLog[todayKey()] || '';
    const parts = [];
    if (f) parts.push(f.state === 'fasting' ? 'الإفطار ' + f.maghrib : 'الإمساك ' + f.fajr);
    if (!pace.done) parts.push('ورد الختمة ' + N(pace.perDay) + ' صفحة');
    parts.push(st === 'fasted' ? 'صيام اليوم مسجل ✓' : st === 'missed' ? 'أفطرت بعذر — مسجل بهدوء' : 'علّم صيام اليوم إن أحببت');
    return { label: phase === 'last10' ? 'رمضان — العشر الأواخر' : 'رمضان اليوم', sub: parts.join(' · '), route: 'season', btn: 'وضع رمضان' };
  }

  // بطاقة الرئيسية الموسمية: مؤقتة، تختفي بعد العيد أو بالإيقاف.
  function homeCardHtml() {
    const phase = currentPhase();
    if (!phase) {
      // قبل الموسم: عدّاد هادئ في آخر 60 يومًا فقط (رجب وشعبان
      // تقريبًا)، ثم تتولى بطاقة الموسم نفسها من 1 رمضان. الإيقاف
      // اليدوي يخفيه كما يخفي بطاقة الموسم.
      if (seasonsStore().mode === 'off') return '';
      const cd = ramadanCountdown();
      return cd && cd.state === 'before' && cd.days <= 60 ? countdownHtml(cd, true) : '';
    }
    const s = seasonsStore();
    const p = hijriParts();
    const hijriBadge = s.mode === 'preview'
      ? 'معاينة يدوية'
      : (p ? '<bdi dir="ltr">' + N(p.day) + '</bdi> ' + esc(p.monthName) + ' <bdi dir="ltr">' + N(p.year) + '</bdi> هـ' : '');
    let body = '';
    if (phase === 'eid') {
      body = '<p class="mut" style="margin:4px 0 8px">تقبّل الله طاعاتكم. يهدأ وضع رمضان الآن ويختفي من الرئيسية بعد اليوم؛ سجلّك محفوظ على جهازك.</p>' +
        '<div class="actions-row" style="margin-top:0">' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'season\')">مراجعة سجل رمضان</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'zakat\')">الزكاة والصدقة</button></div>';
    } else {
      body = fastingLineHtml() + paceLineHtml(khatmahPace(phase)) +
        (phase === 'last10'
          ? '<p class="sz-last10">العشر الأواخر: ركّز على القيام والدعاء ووردك — الليالي الوترية تُتحرّى فيها ليلة القدر، والتقويم قد يختلف ± يوم عن الرؤية.</p>'
          : '') +
        todayChecklistHtml(true) +
        '<div class="actions-row"><button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'season\')">افتح وضع رمضان</button>' +
        '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'khatmah\')">ختمتي</button></div>';
    }
    return '<div class="card sz-home-card' + (phase === 'last10' ? ' sz-last10-card' : '') + '">' +
      '<div class="row"><b>' + icon('moon', 18) + ' ' + PHASE_LABEL[phase] + '</b>' +
      (hijriBadge ? '<span class="badge">' + hijriBadge + '</span>' : '') + '</div>' + body + '</div>';
  }

  function renderSeason() {
    stopGroupScan();
    const app = document.getElementById('app');
    const s = seasonsStore();
    const phase = currentPhase();
    const counts = logCounts();
    const recentKeys = Object.keys(s.log).sort().reverse().slice(0, 10);
    const recentHtml = recentKeys.length
      ? recentKeys.map(function (k) {
          const r = s.log[k];
          const parts = [];
          if (r.taraweeh) parts.push('تراويح');
          if (r.qiyam) parts.push('قيام');
          if (r.dua) parts.push('دعاء');
          if (r.sadaqa) parts.push('صدقة');
          if (r.rakah) parts.push(N(r.rakah) + ' ركعة');
          return '<div class="row sz-log-row"><span><bdi dir="ltr">' + esc(k) + '</bdi></span>' +
            '<span class="mut">' + esc(parts.join(' · ')) + '</span></div>';
        }).join('')
      : '<p class="mut">لا سجل بعد — علّم تراويح الليلة أو قيامها وسيظهر هنا.</p>';

    if (!phase) {
      const cd = ramadanCountdown();
      app.innerHTML =
        '<h1 class="page-title">' + icon('moon', 22) + ' وضع رمضان والمواسم</h1>' +
        countdownHtml(cd, false) +
        '<div class="card"><b>الوضع هادئ الآن</b>' +
        '<p class="mut">يظهر عدّاد «باقي على رمضان» في الرئيسية قبل الشهر بـ60 يومًا، ويظهر وضع رمضان تلقائيًا في رمضان والعشر الأواخر ويوم عيد الفطر (بتقويم أم القرى، وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية)، ثم يختفي من الرئيسية. ' +
        (s.mode === 'off' ? 'وهو موقوف يدويًا من الإعدادات حاليًا.' : 'لسنا في الموسم بحسب التقويم الآن.') +
        ' يمكنك معاينته يدويًا من الإعدادات للتجربة.</p>' +
        '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.go(\'settings\')">إعدادات المواسم</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'zakat\')">الزكاة والصدقة</button></div></div>' +
        fastingCardHtml() + fastTrackerHtml() + duasHtml() + groupHtml() +
        '<div class="card"><b>سجلّك المحفوظ</b>' +
        '<p class="mut">تراويح: <bdi dir="ltr">' + N(counts.taraweeh) + '</bdi> ليلة · قيام: <bdi dir="ltr">' + N(counts.qiyam) + '</bdi> ليلة</p>' +
        recentHtml + '</div>';
      mountGroupQr();
      return;
    }

    const pace = khatmahPace(phase);
    app.innerHTML =
      '<h1 class="page-title">' + icon('moon', 22) + ' ' + PHASE_LABEL[phase] + '</h1>' +
      (s.mode === 'preview'
        ? '<p class="mut sz-note">معاينة يدوية للتجربة — ليست إعلانًا لبدء الشهر. أعد الوضع إلى «تلقائي» من الإعدادات متى شئت.</p>'
        : '<p class="mut sz-note">محسوب بتقويم أم القرى حسب مدينة مواقيتك، وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية؛ للصيام والعيد اعتمد إعلان الدار.</p>') +
      (phase === 'eid'
        ? '<div class="card"><b>تقبّل الله طاعاتكم</b>' +
          '<p class="mut">انتهى موسم رمضان في التطبيق: تهدأ البطاقة الموسمية وتختفي من الرئيسية بعد اليوم، ويبقى سجلّك هنا وعلى جهازك وفي نسختك الاحتياطية.</p>' +
          '<div class="actions-row"><button class="btn" type="button" onclick="NoorApp.go(\'zakat\')">الزكاة وسجل الصدقة</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'khatmah\')">متابعة الختمة</button></div></div>'
        : '<div class="card sz-season-card' + (phase === 'last10' ? ' sz-last10-card' : '') + '">' +
          '<b>وتيرة ختمتك حتى ' + (pace.targetIsEstimate ? 'العيد (تقديريًا)' : 'هدفك') + '</b>' +
          paceLineHtml(pace) +
          '<div class="sz-form">' +
            '<label>صفحتك الحالية (1–604، فارغ = من ختمتك/مصحفك)' +
              '<input id="sz-page" type="number" inputmode="numeric" min="1" max="604" step="1" value="' +
              (s.currentPage >= 1 ? s.currentPage : '') + '" placeholder="' + pace.currentPage + '"></label>' +
            '<label>تاريخ الهدف' +
              '<input id="sz-target" type="date" value="' + esc(pace.target) + '"></label>' +
          '</div>' +
          '<div class="actions-row">' +
            '<button class="btn" type="button" onclick="NoorSeasonsZakat.savePaceInputs()">احسب الوتيرة</button>' +
            '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.resetPaceInputs()">هدف العيد وموضعي التلقائي</button>' +
            '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'mushaf\',\'' + Math.min(604, pace.currentPage) + '\')">اقرأ من صفحتي</button>' +
          '</div>' +
          '<div class="sz-chip-row" role="group" aria-label="خطة ختمة سريعة"><span class="mut">خطة في:</span>' +
            [10, 15, 20, 30].map(function (d) {
              return '<button class="btn btn-outline sz-mini" type="button" onclick="NoorSeasonsZakat.setKhatmahDays(' + d + ')">' + N(d) + ' يومًا</button>';
            }).join('') + '</div>' +
          (phase === 'last10'
            ? '<p class="sz-last10">العشر الأواخر: اجعل القيام والدعاء أولوية، وخفّف الوتيرة إن احتجت — الهدف الاستمرار لا الإنهاك. الليالي الوترية بحسب التقويم قد تختلف ± يوم عن الرؤية.</p>'
            : '<p class="mut" style="margin-bottom:0">قسّم صفحات اليوم على ما يناسبك (بعد الفجر وبعد التراويح مثلًا)؛ إن تأخرت يومًا أعد الحساب هنا فتتوزع البقية بهدوء.</p>') +
          '</div>') +
      (phase === 'eid' ? '' : fastingCardHtml() + fastTrackerHtml() + last10Html(phase) + duasHtml() + groupHtml()) +
      '<div class="card"><b>ليلة اليوم — تراويح وقيام</b>' +
        '<p class="mut" style="margin:4px 0 8px">سجلّك الخاص على جهازك، بلا منافسة ولا مشاركة. علّم ما أتممته فقط.</p>' +
        todayChecklistHtml(false) +
        '<p class="mut" style="margin:8px 0 0">مجموع سجلّك: تراويح <bdi dir="ltr">' + N(counts.taraweeh) +
        '</bdi> ليلة · قيام <bdi dir="ltr">' + N(counts.qiyam) + '</bdi> ليلة</p>' +
      '</div>' +
      '<div class="card"><b>آخر لياليك المسجلة</b>' + recentHtml + '</div>';
    mountGroupQr();
  }

  function toggleLog(field, checked) {
    if (['taraweeh', 'qiyam', 'dua', 'sadaqa'].indexOf(field) === -1) return;
    const s = seasonsStore();
    const today = todayKey();
    const rec = s.log[today] || { taraweeh: false, qiyam: false, dua: false, sadaqa: false, rakah: 0 };
    rec[field] = checked === true;
    if (rec.taraweeh || rec.qiyam || rec.dua || rec.sadaqa || rec.rakah > 0) s.log[today] = rec;
    else delete s.log[today];
    save();
    if (location.hash === '#season') renderSeason();
    else if (window.NoorApp.toast) window.NoorApp.toast(checked ? 'سُجّلت ليلتك ✓ تقبّل الله' : 'أُلغي التسجيل');
  }

  function setRakah(v) {
    const s = seasonsStore();
    const today = todayKey();
    const rec = s.log[today] || { taraweeh: false, qiyam: false, rakah: 0 };
    rec.rakah = Math.round(clampNum(v, 0, 200));
    if (rec.taraweeh || rec.qiyam || rec.rakah > 0) s.log[today] = rec;
    else delete s.log[today];
    save();
    renderSeason();
  }

  function savePaceInputs() {
    const s = seasonsStore();
    const pageEl = document.getElementById('sz-page');
    const targetEl = document.getElementById('sz-target');
    const page = pageEl && pageEl.value !== '' ? Math.round(parseNum(pageEl.value)) : 0;
    s.currentPage = page >= 1 && page <= 604 ? page : 0;
    const target = targetEl && isDateKey(targetEl.value) ? targetEl.value : '';
    if (target && target < todayKey()) {
      s.targetDate = '';
      save();
      if (window.NoorApp.toast) window.NoorApp.toast('تاريخ الهدف في الماضي — عُدنا لهدف العيد التقديري');
    } else {
      s.targetDate = target;
      save();
    }
    renderSeason();
  }

  function resetPaceInputs() {
    const s = seasonsStore();
    s.currentPage = 0;
    s.targetDate = '';
    save();
    renderSeason();
  }

  function setSeasonMode(mode) {
    const s = seasonsStore();
    if (mode !== 'auto' && mode !== 'preview' && mode !== 'off') return;
    s.mode = mode;
    save();
    if (window.NoorApp.renderSettings) window.NoorApp.renderSettings();
    if (window.NoorApp.toast) {
      window.NoorApp.toast(mode === 'auto' ? 'وضع رمضان: تلقائي بحسب الهجري'
        : mode === 'preview' ? 'وضع رمضان: معاينة يدوية' : 'أُوقف وضع رمضان من الرئيسية');
    }
  }

  function setPreviewPhase(phase) {
    const s = seasonsStore();
    if (PHASES.indexOf(phase) === -1) return;
    s.previewPhase = phase;
    s.mode = 'preview';
    save();
    if (window.NoorApp.renderSettings) window.NoorApp.renderSettings();
  }

  function settingsCardHtml() {
    const s = seasonsStore();
    const phase = currentPhase();
    const modeBtn = function (mode, label) {
      const active = s.mode === mode;
      return '<button class="btn ' + (active ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + active +
        '" onclick="NoorSeasonsZakat.setSeasonMode(\'' + mode + '\')">' + label + '</button>';
    };
    const cd = ramadanCountdown();
    const cdText = cd && cd.state === 'before'
      ? ' باقي على رمضان <bdi dir="ltr">' + N(cd.days) + '</bdi> ' + ramadanDaysWord(cd.days) +
        ' (متوقع <bdi dir="ltr">' + esc(gregorianLabel(cd.dateKey)) + '</bdi>)، ويظهر عدّاده في الرئيسية قبل الشهر بـ60 يومًا.'
      : '';
    return '<div class="card"><b>' + icon('moon', 18) + ' وضع رمضان والمواسم والزكاة</b>' +
      '<p class="mut">طبقة مؤقتة تظهر في رمضان والعشر الأواخر ويوم عيد الفطر ثم تختفي، بلا تبويب دائم. ' +
      'الحالة الآن: <b>' + (phase ? PHASE_LABEL[phase] : 'هادئ (خارج الموسم أو موقوف)') + '</b>.' + cdText + ' ' +
      'الكشف بتقويم أم القرى وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية.</p>' +
      '<div class="sz-mode-row" role="group" aria-label="وضع رمضان">' +
        modeBtn('auto', 'تلقائي') + modeBtn('preview', 'معاينة يدوية') + modeBtn('off', 'إيقاف') +
      '</div>' +
      '<div class="sz-form" style="margin-top:10px"><label>مرحلة المعاينة (للتجربة فقط)' +
        '<select aria-label="مرحلة معاينة وضع رمضان" onchange="NoorSeasonsZakat.setPreviewPhase(this.value)">' +
        PHASES.map(function (ph) {
          return '<option value="' + ph + '"' + (s.previewPhase === ph ? ' selected' : '') + '>' + PHASE_LABEL[ph] + '</option>';
        }).join('') + '</select></label></div>' +
      '<div class="actions-row">' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'season\')">فتح وضع رمضان</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'zakat\')">الزكاة والحول والصدقة</button>' +
      '</div>' +
      '<p class="mut" style="margin-bottom:0">سجل التراويح/القيام وحسابات الزكاة وسجل الصدقة محلية على جهازك، تدخل نسختك الاحتياطية، وتمسحها إعادة ضبط التطبيق.</p></div>';
  }

  // ——— الزكاة: الحساب ———
  /* الفخ الحسابي المقصود تفاديه: النصاب 85غ ذهب خالص (عيار 24)
     أو ما يعادلها، لا 85غ من أي عيار. ذهب عيار 21 يُحوَّل للخالص
     بضرب الوزن × 21÷24، وسعر غرام الخالص = سعر غرام العيار
     المدخل × 24÷العيار. مثال: 85غ عيار 21 = 74.375غ خالص فقط،
     فهي وحدها دون نصاب 85غ خالص. */
  function computeZakat(z) {
    const pureGoldGrams = z.goldGrams * z.goldKarat / 24;
    const goldValue = z.goldGrams * z.goldPrice;
    const pureGramPrice = z.goldPrice > 0 ? z.goldPrice * 24 / z.goldKarat : 0;
    const silverValue = z.silverGrams * z.silverPrice;
    let nisab = null;
    let nisabBasis = '';
    if (z.criterion === 'silver595') {
      nisabBasis = '595غ فضة';
      if (z.silverPrice > 0) nisab = 595 * z.silverPrice;
    } else {
      const gramsBasis = z.criterion === 'gold8748' ? 87.48 : 85;
      nisabBasis = fmtNum(gramsBasis, 2) + 'غ ذهب خالص (عيار 24)';
      if (pureGramPrice > 0) nisab = gramsBasis * pureGramPrice;
    }
    const assets = z.cash + goldValue + silverValue + z.tradeGoods;
    const netRaw = assets - z.debtsDue;
    const zakatable = Math.max(0, netRaw);
    const reached = nisab !== null && zakatable >= nisab;
    return {
      pureGoldGrams: pureGoldGrams, goldValue: goldValue,
      pureGramPrice: pureGramPrice, silverValue: silverValue,
      nisab: nisab, nisabBasis: nisabBasis, assets: assets,
      netRaw: netRaw, zakatable: zakatable, reached: reached,
      due: reached ? zakatable * 0.025 : 0,
      // قيمة المعيار المصري المنقول (85غ عيار 21) للمقارنة فقط:
      egyptianReportedValue: pureGramPrice > 0 ? 85 * 21 / 24 * pureGramPrice : null
    };
  }

  function hawlInfo(z) {
    if (!z.hawlStart) return null;
    const today = todayKey();
    const dueDate = shiftDateKey(z.hawlStart, LUNAR_YEAR_DAYS);
    const daysLeft = dayNumber(dueDate) - dayNumber(today);
    return { start: z.hawlStart, dueDate: dueDate, daysLeft: daysLeft, due: daysLeft <= 0 };
  }

  // تنبيه هادئ في الرئيسية قرب ذكرى الحول فقط (إن فعّله المستخدم).
  function hawlHomeHtml() {
    const z = zakatStore();
    if (!z.hawlReminder) return '';
    const h = hawlInfo(z);
    if (!h || h.daysLeft > 30) return '';
    return '<div class="card sz-hawl-card"><div class="row">' +
      '<b>' + icon('clock', 18) + ' ذكرى حول زكاتك</b>' +
      '<span class="badge">' + (h.due ? 'حان الموعد التقريبي' : 'بعد <bdi dir="ltr">' + N(h.daysLeft) + '</bdi> يومًا') + '</span></div>' +
      '<p class="mut" style="margin:4px 0 8px">بدأ حولك <bdi dir="ltr">' + esc(h.start) + '</bdi> وذكراه التقريبية <bdi dir="ltr">' +
      esc(h.dueDate) + '</bdi> (سنة قمرية ≈ <bdi dir="ltr">354</bdi> يومًا). راجع حسابك بأسعار يوم الإخراج.</p>' +
      '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'zakat\')">مراجعة الزكاة</button></div>';
  }

  function numField(id, label, value, hint) {
    return '<label>' + label +
      '<input id="' + id + '" type="number" inputmode="decimal" min="0" step="any" value="' +
      (value > 0 ? value : '') + '" placeholder="0" onchange="NoorSeasonsZakat.saveZakatInputs()">' +
      (hint ? '<small class="mut">' + hint + '</small>' : '') + '</label>';
  }

  function renderZakat() {
    const app = document.getElementById('app');
    const z = zakatStore();
    const c = computeZakat(z);
    const h = hawlInfo(z);
    const sadaqaTotal = z.sadaqa.filter(function (x) { return x.kind === 'sadaqa'; })
      .reduce(function (a, x) { return a + x.amount; }, 0);
    const zakatPaidTotal = z.sadaqa.filter(function (x) { return x.kind === 'zakat'; })
      .reduce(function (a, x) { return a + x.amount; }, 0);

    const resultHtml = c.nisab === null
      ? '<p class="sz-result-note">أدخل سعر غرام ' + (z.criterion === 'silver595' ? 'الفضة' : 'الذهب بعياره') +
        ' ليُحسب النصاب بالجنيه؛ بلا سعر لا نحكم ببلوغ النصاب.</p>'
      : c.reached
        ? '<div class="sz-due"><span class="mut">زكاتك التقديرية (2.5% من الوعاء)</span>' +
          '<b class="sz-due-num">' + money(c.due) + '</b>' +
          '<span class="mut">وعاؤك ' + money(c.zakatable) + ' بلغ النصاب ' + money(c.nisab) + ' أو تجاوزه.</span></div>'
        : '<div class="sz-due"><span class="mut">بحسب مدخلاتك ومعيارك المختار</span>' +
          '<b class="sz-due-num">لم يبلغ الوعاء النصاب</b>' +
          '<span class="mut">وعاؤك ' + money(c.zakatable) + ' والنصاب ' + money(c.nisab) +
          ' — ينقصك ' + money(c.nisab - c.zakatable) + ' لبلوغه. هذا تقدير حسابي لا فتوى.</span></div>';

    const breakdown =
      '<div class="sz-break">' +
      '<div class="row sz-break-row"><span>نقد وحسابات ومحافظ</span><b>' + money(z.cash) + '</b></div>' +
      '<div class="row sz-break-row"><span>ذهب: <bdi dir="ltr">' + fmtNum(z.goldGrams, 3) + '</bdi>&nbsp;غ عيار <bdi dir="ltr">' + N(z.goldKarat) + '</bdi>' +
        ' = <bdi dir="ltr">' + fmtNum(c.pureGoldGrams, 3) + '</bdi>&nbsp;غ خالص (الوزن × العيار ÷ 24)' +
        (z.goldPrice > 0 ? '، بسعر <bdi dir="ltr">' + fmtNum(z.goldPrice, 2) + '</bdi>&nbsp;جنيه/غ لعيارك' +
          ' (الخالص ≈ <bdi dir="ltr">' + fmtNum(c.pureGramPrice, 2) + '</bdi>&nbsp;جنيه/غ)' : '') +
        '</span><b>' + money(c.goldValue) + '</b></div>' +
      '<div class="row sz-break-row"><span>فضة: ' + grams(z.silverGrams) + '</span><b>' + money(c.silverValue) + '</b></div>' +
      '<div class="row sz-break-row"><span>عروض تجارة بسعر السوق اليوم</span><b>' + money(z.tradeGoods) + '</b></div>' +
      '<div class="row sz-break-row"><span>مجموع الأموال الزكوية قبل الديون</span><b>' + money(c.assets) + '</b></div>' +
      '<div class="row sz-break-row"><span>ديون مستحقة عليك تُخصم</span><b>− ' + money(z.debtsDue) + '</b></div>' +
      '<div class="row sz-break-row sz-break-total"><span>الوعاء (الصافي، لا ينزل عن صفر)</span><b>' + money(c.zakatable) + '</b></div>' +
      '<div class="row sz-break-row"><span>النصاب بمعيارك: ' + esc(c.nisabBasis) + '</span><b>' +
        (c.nisab === null ? 'يحتاج سعرًا' : money(c.nisab)) + '</b></div>' +
      '</div>';

    const sadaqaRows = z.sadaqa.length
      ? z.sadaqa.slice(0, 30).map(function (x) {
          return '<div class="row sz-log-row"><span><b>' + (x.kind === 'zakat' ? 'زكاة' : 'صدقة') + '</b> · ' +
            money(x.amount) + ' · <bdi dir="ltr">' + esc(x.date) + '</bdi>' +
            (x.note ? ' · ' + esc(x.note) : '') + '</span>' +
            '<button class="btn btn-outline sz-mini" type="button" aria-label="حذف قيد ' + fmtNum(x.amount, 2) + ' جنيه' +
            '" onclick="NoorSeasonsZakat.deleteSadaqa(\'' + x.id + '\')">حذف</button></div>';
        }).join('') +
        (z.sadaqa.length > 30 ? '<p class="mut">وغيرها ' + N(z.sadaqa.length - 30) + ' قيدًا أقدم محفوظة في سجلّك ونسختك الاحتياطية.</p>' : '')
      : '<p class="mut">لا قيود بعد — سجّل صدقتك أو زكاتك المدفوعة هنا، محليًا فقط.</p>';

    app.innerHTML =
      '<h1 class="page-title">' + icon('heart', 22) + ' الزكاة والحول والصدقة</h1>' +
      '<p class="mut sz-note">حاسبة وسجل فقط — لا دفع ولا تحويل داخل التطبيق. النتيجة تقدير بمعيار موضّح وليست فتوى؛ ' +
      'للحالات المركّبة (حليّ الاستعمال، الأسهم، الديون المؤجلة…) اسأل دار الإفتاء المصرية أو عالمًا تثق به.</p>' +
      '<div class="card sz-zakat-card"><b>معيار النصاب (اختر وراجع التفصيل)</b>' +
        '<div class="sz-form" style="margin-top:8px"><label>أساس النصاب' +
          '<select id="zk-criterion" aria-label="أساس نصاب الزكاة" onchange="NoorSeasonsZakat.saveZakatInputs()">' +
            '<option value="gold85"' + (z.criterion === 'gold85' ? ' selected' : '') + '>85غ ذهب خالص عيار 24 (الافتراضي هنا)</option>' +
            '<option value="gold8748"' + (z.criterion === 'gold8748' ? ' selected' : '') + '>87.48غ ذهب خالص (تقدير منقول عند بعض الهيئات الحنفية)</option>' +
            '<option value="silver595"' + (z.criterion === 'silver595' ? ' selected' : '') + '>595غ فضة</option>' +
          '</select></label></div>' +
        '<p class="mut" style="margin:8px 0 0"><b>تنبيه العيار:</b> النصاب بالذهب الخالص، فـ<bdi dir="ltr">85</bdi>&nbsp;غ عيار <bdi dir="ltr">21</bdi> ' +
        'تساوي <bdi dir="ltr">74.375</bdi>&nbsp;غ خالص فقط (85 × 21 ÷ 24) ولا تُعامل هنا كنصاب <bdi dir="ltr">85</bdi>&nbsp;غ خالص. ' +
        'يُنقل عن دار الإفتاء المصرية في بعض المصادر معيار «85غ ذهب عيار 21 بسعر يوم الإخراج»' +
        (c.egyptianReportedValue !== null
          ? ' وقيمته بأسعارك المدخلة ≈ ' + money(c.egyptianReportedValue) + ' للمقارنة فقط'
          : '') +
        ' — لم نعتمده تلقائيًا لاختلافه حسابيًا عن الخالص ولحاجته للتحقق من الدار مباشرة؛ إن كنت تتبعه فاسأل الدار قبل الإخراج.</p>' +
      '</div>' +
      '<div class="card"><b>أموالك (بالجنيه، وبأسعار اليوم الذي تُخرج فيه)</b>' +
        '<div class="sz-form">' +
          numField('zk-cash', 'نقد وحسابات ومحافظ (جنيه)', z.cash) +
          numField('zk-gold-grams', 'وزن الذهب (غرام)', z.goldGrams, 'ذهب الادخار/التجارة؛ حكم حليّ الاستعمال مختلف فيه — لا يُحسم هنا صمتًا') +
          '<label>عيار الذهب<select id="zk-gold-karat" aria-label="عيار الذهب" onchange="NoorSeasonsZakat.saveZakatInputs()">' +
            KARATS.map(function (k) {
              return '<option value="' + k + '"' + (z.goldKarat === k ? ' selected' : '') + '>عيار ' + k + '</option>';
            }).join('') + '</select></label>' +
          numField('zk-gold-price', 'سعر غرام الذهب بعياره المدخل (جنيه/غ)', z.goldPrice, 'يدوي من السوق، لا يجلب التطبيق أسعارًا من الإنترنت') +
          '<label>تاريخ سعر الذهب<input id="zk-gold-price-date" type="date" value="' + esc(z.goldPriceDate) +
            '" onchange="NoorSeasonsZakat.saveZakatInputs()"></label>' +
          numField('zk-silver-grams', 'وزن الفضة (غرام، اختياري)', z.silverGrams) +
          numField('zk-silver-price', 'سعر غرام الفضة (جنيه/غ)', z.silverPrice) +
          numField('zk-trade', 'عروض تجارة بسعر سوق اليوم (جنيه)', z.tradeGoods, 'بضاعة للبيع بسعر السوق لا الشراء؛ الأصول الثابتة لا تدخل') +
          numField('zk-debts', 'ديون مستحقة عليك تُخصم (جنيه)', z.debtsDue, 'المستحق حلوله؛ المؤجل/المتنازع اسأل عنه أهل العلم') +
        '</div>' +
        resultHtml + breakdown +
        '<p class="mut" style="margin-bottom:0">النسبة <bdi dir="ltr">2.5%</bdi> من الوعاء إن بلغ النصاب وحال عليه الحول. ' +
        'راجع كل سطر قبل الإخراج، وحدّث سعر المعدن وتاريخه يوم الإخراج.</p>' +
      '</div>' +
      '<div class="card"><b>الحول</b>' +
        (h
          ? '<p class="mut" style="margin:4px 0 8px">بدأ حولك <bdi dir="ltr">' + esc(h.start) + '</bdi>، وذكراه التقريبية ' +
            '<bdi dir="ltr">' + esc(h.dueDate) + '</bdi> — سنة قمرية ≈ <bdi dir="ltr">354</bdi> يومًا (تقريب معلن؛ ' +
            'الذكرى الهجرية الدقيقة بنفس اليوم والشهر قد تختلف يومًا أو يومين). ' +
            (h.due ? '<b>حان الموعد التقريبي — راجع حسابك الآن.</b>'
              : 'بقي <bdi dir="ltr">' + N(h.daysLeft) + '</bdi> يومًا تقريبًا.') + '</p>'
          : '<p class="mut" style="margin:4px 0 8px">سجّل تاريخ بلوغ مالك النصاب ليتابع التطبيق ذكرى الحول تقريبيًا (سنة قمرية ≈ <bdi dir="ltr">354</bdi> يومًا).</p>') +
        '<div class="sz-form">' +
          '<label>تاريخ بدء الحول<input id="zk-hawl-start" type="date" value="' + esc(z.hawlStart) +
            '" onchange="NoorSeasonsZakat.saveZakatInputs()"></label>' +
          '<label class="sz-check"><input id="zk-hawl-reminder" type="checkbox" ' + (z.hawlReminder ? 'checked ' : '') +
            'onchange="NoorSeasonsZakat.saveZakatInputs()"> <span>تنبيه هادئ في الرئيسية قبل الذكرى بـ30 يومًا</span></label>' +
        '</div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.startHawlToday()">ابدأ حولًا من اليوم</button>' +
          (h ? '<button class="btn btn-outline" type="button" onclick="NoorSeasonsZakat.clearHawl()">مسح تاريخ الحول</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="card"><b>سجل الصدقة والزكاة المدفوعة</b>' +
        '<p class="mut" style="margin:4px 0 8px">مجموع صدقاتك المسجلة: <b>' + money(sadaqaTotal) + '</b> · ' +
        'زكاة مدفوعة مسجلة: <b>' + money(zakatPaidTotal) + '</b>. محلي على جهازك ويدخل نسختك الاحتياطية.</p>' +
        '<div class="sz-form">' +
          '<label>المبلغ (جنيه)<input id="sd-amount" type="number" inputmode="decimal" min="0" step="any" placeholder="0"></label>' +
          '<label>النوع<select id="sd-kind" aria-label="نوع القيد">' +
            '<option value="sadaqa">صدقة</option><option value="zakat">زكاة مدفوعة</option></select></label>' +
          '<label>التاريخ<input id="sd-date" type="date" value="' + todayKey() + '"></label>' +
          '<label>ملحوظة (اختيارية)<input id="sd-note" type="text" maxlength="80" placeholder="مثال: صدقة شهرية"></label>' +
        '</div>' +
        '<div class="actions-row"><button class="btn" type="button" onclick="NoorSeasonsZakat.addSadaqa()">تسجيل القيد</button></div>' +
        '<div style="margin-top:8px">' + sadaqaRows + '</div>' +
      '</div>';
  }

  function readNumInput(id) {
    const el = document.getElementById(id);
    return el ? clampNum(el.value, 0, 1e12) : 0;
  }

  function saveZakatInputs() {
    const z = zakatStore();
    const crit = document.getElementById('zk-criterion');
    if (crit && CRITERIA.indexOf(crit.value) !== -1) z.criterion = crit.value;
    z.cash = readNumInput('zk-cash');
    z.goldGrams = Math.min(1e6, readNumInput('zk-gold-grams'));
    const karat = document.getElementById('zk-gold-karat');
    if (karat && KARATS.indexOf(Math.round(parseNum(karat.value))) !== -1) {
      z.goldKarat = Math.round(parseNum(karat.value));
    }
    z.goldPrice = Math.min(1e9, readNumInput('zk-gold-price'));
    const priceDate = document.getElementById('zk-gold-price-date');
    z.goldPriceDate = priceDate && isDateKey(priceDate.value) ? priceDate.value : '';
    z.silverGrams = Math.min(1e6, readNumInput('zk-silver-grams'));
    z.silverPrice = Math.min(1e9, readNumInput('zk-silver-price'));
    z.tradeGoods = readNumInput('zk-trade');
    z.debtsDue = readNumInput('zk-debts');
    const hawl = document.getElementById('zk-hawl-start');
    z.hawlStart = hawl && isDateKey(hawl.value) ? hawl.value : '';
    const reminder = document.getElementById('zk-hawl-reminder');
    z.hawlReminder = reminder ? reminder.checked === true : z.hawlReminder;
    save();
    renderZakat();
  }

  function startHawlToday() {
    const z = zakatStore();
    z.hawlStart = todayKey();
    save();
    if (window.NoorApp.toast) window.NoorApp.toast('بدأ حولك من اليوم — ذكراه التقريبية بعد 354 يومًا');
    renderZakat();
  }

  function clearHawl() {
    const z = zakatStore();
    z.hawlStart = '';
    save();
    renderZakat();
  }

  function addSadaqa() {
    const z = zakatStore();
    const amount = readNumInput('sd-amount');
    const kindEl = document.getElementById('sd-kind');
    const dateEl = document.getElementById('sd-date');
    const noteEl = document.getElementById('sd-note');
    if (!(amount > 0)) {
      if (window.NoorApp.toast) window.NoorApp.toast('اكتب مبلغًا أكبر من صفر أولًا');
      return;
    }
    z.sadaqa.unshift({
      id: 'sd' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
      date: dateEl && isDateKey(dateEl.value) ? dateEl.value : todayKey(),
      amount: amount,
      kind: kindEl && kindEl.value === 'zakat' ? 'zakat' : 'sadaqa',
      note: cleanLabel(noteEl ? noteEl.value : '', 80)
    });
    z.sadaqa = sanitizeZakat(z).sadaqa;
    save();
    if (window.NoorApp.toast) window.NoorApp.toast('سُجّل القيد ✓ تقبّل الله');
    renderZakat();
  }

  function deleteSadaqa(id) {
    const z = zakatStore();
    const entry = z.sadaqa.filter(function (x) { return x.id === id; })[0];
    if (!entry) return;
    if (typeof window.confirm === 'function' &&
        !window.confirm('حذف قيد ' + (entry.kind === 'zakat' ? 'الزكاة' : 'الصدقة') + ' بمبلغ ' + fmtNum(entry.amount, 2) + ' جنيه بتاريخ ' + entry.date + '؟')) return;
    z.sadaqa = z.sadaqa.filter(function (x) { return x.id !== id; });
    save();
    renderZakat();
  }

  window.NoorSeasonsZakat = {
    sanitizeSeasons: sanitizeSeasons,
    sanitizeZakat: sanitizeZakat,
    computeZakat: computeZakat,
    currentPhase: currentPhase,
    ramadanCountdown: ramadanCountdown,
    _computeRamadanCountdown: computeRamadanCountdown,
    _countdownHtml: countdownHtml,
    homeCardHtml: homeCardHtml,
    hawlHomeHtml: hawlHomeHtml,
    settingsCardHtml: settingsCardHtml,
    renderSeason: renderSeason,
    renderZakat: renderZakat,
    toggleLog: toggleLog,
    setRakah: setRakah,
    savePaceInputs: savePaceInputs,
    todayRowData: todayRowData,
    setRamadanReminder: setRamadanReminder,
    setSuhoorMins: setSuhoorMins,
    setFastToday: setFastToday,
    saveQadaInputs: saveQadaInputs,
    createGroupCode: createGroupCode,
    saveGroup: saveGroup,
    shareGroupCode: shareGroupCode,
    shareGroupQr: shareGroupQr,
    previewGroupPaste: previewGroupPaste,
    confirmGroupImport: confirmGroupImport,
    cancelGroupImport: cancelGroupImport,
    importGroupQrFile: importGroupQrFile,
    startGroupScan: startGroupScan,
    stopGroupScan: stopGroupScan,
    _encodeGroupPayload: encodeGroupPayload,
    _decodeGroupPayload: decodeGroupPayload,
    toggleMyJuzDone: toggleMyJuzDone,
    handOverGroupShare: handOverGroupShare,
    undoGroupMark: undoGroupMark,
    markGroupWirdDone: markGroupWirdDone,
    setGroupReminder: setGroupReminder,
    _groupCounters: groupCounters,
    _groupReminderState: groupReminderState,
    _nextGroupJuz: nextGroupJuz,
    setKhatmahDays: setKhatmahDays,
    resetPaceInputs: resetPaceInputs,
    setSeasonMode: setSeasonMode,
    setPreviewPhase: setPreviewPhase,
    saveZakatInputs: saveZakatInputs,
    startHawlToday: startHawlToday,
    clearHawl: clearHawl,
    addSadaqa: addSadaqa,
    deleteSadaqa: deleteSadaqa
  };
})();
