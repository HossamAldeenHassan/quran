(() => {
  'use strict';

  // «يومي» — تتبع الصلوات وأهداف العبادة اليومية وإحصائياتها.
  // كل البيانات محلية في S.worship وتدخل النسخة الاحتياطية بعد
  // التنقيح (sanitize)، وتُمسح مع إعادة الضبط. لا حسابات ولا تتبع.
  // السلسلة رحيمة: يوم فائت واحد لا يصفّرها (لا يُحتسب ولا يكسرها)،
  // ويومان متتاليان بلا أي نشاط يكسراها. تعديل أيام سابقة مسموح
  // (إصلاح/قضاء) حتى اليوم الحالي فقط، لا المستقبل.
  // دفتر قضاء الصلوات (S.worship.qada): عدّادات فائتة لكل صلاة
  // تُنقّص عند القضاء، مستقلة عن علامات الأيام حتى لا تُحسب
  // الصلاة مرتين. العذر (days[date].x): يوم/فترة «عذر» عامة بلا
  // أي تفصيل مطلوب (سفر/مرض/حيض… لا يُسأل عن السبب)، توقف
  // السلسلة ولا تكسرها، وتخرج من مقامات النسب والأهداف.

  const PRAYERS = [
    ['fajr', 'الفجر'],
    ['dhuhr', 'الظهر'],
    ['asr', 'العصر'],
    ['maghrib', 'المغرب'],
    ['isha', 'العشاء']
  ];
  const STATES = [
    ['ontime', 'في وقتها'],
    ['late', 'متأخرة'],
    ['qada', 'قضاء'],
    ['missed', 'فاتتني']
  ];
  const STATE_LABEL = { ontime: 'في وقتها', late: 'متأخرة', qada: 'قضاء', missed: 'فاتتني' };
  const PRAYED = { ontime: true, late: true, qada: true };
  const PRESETS = [
    ['adhkar-am', 'أذكار الصباح'],
    ['adhkar-pm', 'أذكار المساء'],
    ['wird', 'ورد قرآن (صفحات)'],
    ['athar-step', 'خطوة «وقفة مع آية»'],
    ['duha', 'صلاة الضحى'],
    ['witr', 'الوتر قبل النوم']
  ];
  // السنن الرواتب المؤكدة (12 ركعة): قبل الفجر 2، قبل الظهر 4
  // وبعده 2، بعد المغرب 2، بعد العشاء 2. متابعة اختيارية هادئة:
  // لا تدخل سلسلة الصلوات ولا نسب الفرائض، وتدخل النسخة الاحتياطية.
  const RAWATIB = [
    ['fajr-before', 'قبل الفجر', 2],
    ['dhuhr-before', 'قبل الظهر', 4],
    ['dhuhr-after', 'بعد الظهر', 2],
    ['maghrib-after', 'بعد المغرب', 2],
    ['isha-after', 'بعد العشاء', 2]
  ];
  const RAWATIB_TOTAL_RAKAH = 12;
  const MAX_GOALS = 30;
  const MAX_DAYS = 800;
  const MAX_QADA = 100000;

  // اليوم بتوقيت القاهرة كالأذكار و«وقفة مع آية» حتى لا يتبدل
  // «يومك» عند منتصف ليل جهاز بتوقيت مختلف عن بقية ورد اليوم.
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

  function cleanLabel(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/[<>'"`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
  }

  function defaultGoals() {
    return PRESETS.slice(0, 4).map(function (p) { return { id: p[0], label: p[1] }; });
  }

  // منقّح صارم لبيانات غير موثوقة (نسخة مستعادة/تخزين قديم):
  // أهداف بمعرّفات وأسماء نظيفة، أيام بتواريخ حقيقية وحالات معروفة
  // فقط، وسقف للعدد. يوم بلا أي علامة يُسقط. غياب البيانات كلها
  // يعني أهدافًا افتراضية وأيامًا فارغة (سلوك النسخة القديمة).
  function emptyQada() {
    const q = {};
    PRAYERS.forEach(function (pr) { q[pr[0]] = 0; });
    return q;
  }

  function sanitize(raw) {
    const out = { goals: defaultGoals(), days: {}, qada: emptyQada() };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    if (Array.isArray(raw.goals)) {
      const goals = [];
      const seen = {};
      raw.goals.slice(0, MAX_GOALS * 2).forEach(function (g) {
        if (goals.length >= MAX_GOALS) return;
        if (!g || typeof g !== 'object' || Array.isArray(g)) return;
        const id = String(g.id || '');
        if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(id) || seen[id]) return;
        const label = cleanLabel(g.label);
        if (!label) return;
        seen[id] = true;
        goals.push({ id: id, label: label });
      });
      out.goals = goals;
    }
    if (raw.days && typeof raw.days === 'object' && !Array.isArray(raw.days)) {
      Object.keys(raw.days).sort().reverse().slice(0, MAX_DAYS).forEach(function (k) {
        if (!isDateKey(k)) return;
        const d = raw.days[k];
        if (!d || typeof d !== 'object' || Array.isArray(d)) return;
        const p = {};
        if (d.p && typeof d.p === 'object' && !Array.isArray(d.p)) {
          PRAYERS.forEach(function (pr) {
            const st = d.p[pr[0]];
            if (st === 'ontime' || st === 'late' || st === 'qada' || st === 'missed') p[pr[0]] = st;
          });
        }
        const g = {};
        if (d.g && typeof d.g === 'object' && !Array.isArray(d.g)) {
          Object.keys(d.g).slice(0, 60).forEach(function (id) {
            if (/^[a-z0-9][a-z0-9-]{0,39}$/.test(id) && d.g[id] === true) g[id] = true;
          });
        }
        const r = {};
        if (d.r && typeof d.r === 'object' && !Array.isArray(d.r)) {
          RAWATIB.forEach(function (rw) {
            if (d.r[rw[0]] === true) r[rw[0]] = true;
          });
        }
        // يوم العذر يبقى محفوظًا ولو بلا علامات: هو نفسه المعلومة،
        // ولا يُحفظ معه أي سبب أو تفصيل.
        const rec = { p: p, g: g };
        if (Object.keys(r).length) rec.r = r;
        if (d.x === true) rec.x = true;
        if (Object.keys(p).length || Object.keys(g).length || Object.keys(r).length || rec.x) out.days[k] = rec;
      });
    }
    if (raw.qada && typeof raw.qada === 'object' && !Array.isArray(raw.qada)) {
      PRAYERS.forEach(function (pr) {
        const n = Math.round(Number(raw.qada[pr[0]]));
        out.qada[pr[0]] = Number.isFinite(n) ? Math.min(MAX_QADA, Math.max(0, n)) : 0;
      });
    }
    return out;
  }

  function store() {
    const S = window.NoorApp.S;
    if (!S.worship || typeof S.worship !== 'object' || Array.isArray(S.worship) ||
        !Array.isArray(S.worship.goals) || !S.worship.days || typeof S.worship.days !== 'object' ||
        !S.worship.qada || typeof S.worship.qada !== 'object' || Array.isArray(S.worship.qada)) {
      S.worship = sanitize(S.worship);
    }
    return S.worship;
  }

  function dayRecord(dateKey) {
    return store().days[dateKey] || { p: {}, g: {}, r: {} };
  }

  function saveDay(dateKey, rec) {
    const w = store();
    if (Object.keys(rec.p).length || Object.keys(rec.g).length ||
        (rec.r && Object.keys(rec.r).length) || rec.x === true) w.days[dateKey] = rec;
    else delete w.days[dateKey];
    window.NoorApp.sv();
  }

  function isExcused(dateKey) {
    const rec = store().days[dateKey];
    return !!(rec && rec.x === true);
  }

  function qadaTotal() {
    const q = store().qada;
    return PRAYERS.reduce(function (sum, pr) { return sum + (q[pr[0]] || 0); }, 0);
  }

  function esc(s) {
    return window.NoorSearch.escapeHtml(String(s === undefined || s === null ? '' : s));
  }

  function N(n) { return window.NoorApp.N(n); }

  // ——— حسابات ———
  function dayPrayedCount(rec) {
    return PRAYERS.filter(function (pr) { return PRAYED[rec.p[pr[0]]]; }).length;
  }

  function dayRawatib(rec) {
    let items = 0, rakah = 0;
    RAWATIB.forEach(function (rw) {
      if (rec.r && rec.r[rw[0]] === true) { items++; rakah += rw[2]; }
    });
    return { items: items, rakah: rakah };
  }

  function dayGoalsDone(rec, goals) {
    return goals.filter(function (g) { return rec.g[g.id] === true; }).length;
  }

  function isActiveDay(dateKey) {
    const rec = store().days[dateKey];
    if (!rec) return false;
    return dayPrayedCount(rec) > 0 || Object.keys(rec.g).length > 0 ||
      (rec.r && Object.keys(rec.r).length > 0);
  }

  // سلسلة رحيمة: نمشي للخلف من اليوم (أو أمس إن كان اليوم بلا نشاط
  // بعد)، ويوم خالٍ واحد يُتخطى دون أن يُحتسب، ويومان خاليان
  // متتاليان ينهيان السلسلة. أيام العذر توقف السلسلة ولا تكسرها:
  // تُتخطى كلها مهما طالت الفترة، ولا تُحتسب فيها ولا فجوة.
  // أفضل سلسلة بنفس القاعدة على كل السجل.
  function forgivingStreakFrom(endKey) {
    let cursor = endKey;
    if (!isActiveDay(cursor) && !isExcused(cursor)) cursor = shiftDateKey(cursor, -1);
    let streak = 0;
    let gaps = 0;
    const allKeys = Object.keys(store().days);
    const earliest = allKeys.length ? allKeys.sort()[0] : null;
    for (let i = 0; i < MAX_DAYS + 2; i++) {
      if (isExcused(cursor)) {
        if (!earliest || cursor <= earliest) break;
      } else if (isActiveDay(cursor)) { streak++; gaps = 0; }
      else {
        gaps++;
        if (gaps >= 2) break;
        // لا سجل أصلًا قبل أول يوم: لا نمدّ السلسلة في الفراغ.
        if (!earliest || cursor <= earliest) break;
      }
      cursor = shiftDateKey(cursor, -1);
    }
    return streak;
  }

  function bestStreak() {
    const keys = Object.keys(store().days).sort();
    if (!keys.length) return 0;
    let best = 0;
    keys.forEach(function (k) {
      if (isActiveDay(k)) best = Math.max(best, forgivingStreakFrom(k));
    });
    return best;
  }

  function rangeStats(daysBack) {
    const w = store();
    const today = todayKey();
    let prayed = 0, ontime = 0, missed = 0, goalsDone = 0, activeDays = 0, excusedDays = 0, rawatibItems = 0, rawatibRakah = 0;
    const perPrayer = {};
    PRAYERS.forEach(function (pr) { perPrayer[pr[0]] = { prayed: 0, ontime: 0, missed: 0 }; });
    for (let i = 0; i < daysBack; i++) {
      const key = shiftDateKey(today, -i);
      const rec = w.days[key] || { p: {}, g: {} };
      // يوم العذر خارج المقامات كلها: لا يُحسب فواتًا ولا هدفًا.
      if (rec.x === true) { excusedDays++; continue; }
      if (isActiveDay(key)) activeDays++;
      PRAYERS.forEach(function (pr) {
        const st = rec.p[pr[0]];
        if (PRAYED[st]) { prayed++; perPrayer[pr[0]].prayed++; }
        if (st === 'ontime') { ontime++; perPrayer[pr[0]].ontime++; }
        if (st === 'missed') { missed++; perPrayer[pr[0]].missed++; }
      });
      goalsDone += dayGoalsDone(rec, w.goals);
      const rw = dayRawatib(rec);
      rawatibItems += rw.items;
      rawatibRakah += rw.rakah;
    }
    const countedDays = Math.max(0, daysBack - excusedDays);
    const prayerSlots = countedDays * PRAYERS.length;
    const goalSlots = countedDays * w.goals.length;
    return {
      days: daysBack,
      countedDays: countedDays,
      excusedDays: excusedDays,
      prayed: prayed,
      ontime: ontime,
      missed: missed,
      prayerPct: prayerSlots ? Math.round((prayed / prayerSlots) * 100) : 0,
      goalsDone: goalsDone,
      rawatibItems: rawatibItems,
      rawatibRakah: rawatibRakah,
      goalPct: goalSlots ? Math.round((goalsDone / goalSlots) * 100) : 0,
      activeDays: activeDays,
      perPrayer: perPrayer
    };
  }

  // ——— واجهة ———
  const ctx = { dateKey: null };

  function prayerRowsHtml(dateKey) {
    const rec = dayRecord(dateKey);
    const circles = PRAYERS.map(function (pr) {
      const cur = rec.p[pr[0]] || '';
      const mark = cur === 'ontime' ? '✓' : PRAYED[cur] ? '✓' : cur === 'missed' ? '×' : '';
      return '<button type="button" class="prayer-circle st-' + (cur || 'empty') +
        '" aria-pressed="' + !!cur + '" aria-label="' + pr[1] + (cur ? ': ' + STATE_LABEL[cur] : ': لم تُعلّم') +
        '. اضغط للتبديل" onclick="NoorWorship.cyclePrayer(\'' + dateKey + '\',\'' + pr[0] + '\')">' +
        '<span class="prayer-circle-ring" aria-hidden="true">' + mark + '</span>' +
        '<b>' + pr[1] + '</b><small>' + (cur ? STATE_LABEL[cur] : 'اضغط') + '</small></button>';
    }).join('');
    return '<div class="prayer-circles" role="group" aria-label="حالات صلوات اليوم">' + circles + '</div>' +
      '<p class="mut calm-hint">اضغط الدائرة للتبديل: في وقتها ← متأخرة ← قضاء ← فاتتني ← إلغاء.</p>';
  }

  function rawatibHtml(dateKey) {
    const rec = dayRecord(dateKey);
    const done = dayRawatib(rec);
    const chips = RAWATIB.map(function (rw) {
      const isDone = !!(rec.r && rec.r[rw[0]] === true);
      return '<button type="button" class="rawatib-chip' + (isDone ? ' done' : '') +
        '" aria-pressed="' + isDone + '" aria-label="راتبة ' + rw[1] + ' ' + N(rw[2]) +
        ' ركعات' + (isDone ? ': صلّيتها' : '') + '" onclick="NoorWorship.toggleRawatib(\'' +
        dateKey + '\',\'' + rw[0] + '\')">' + (isDone ? '✓ ' : '') + rw[1] +
        ' · ' + N(rw[2]) + '</button>';
    }).join('');
    return '<div class="card calm-card"><div class="row"><b>السنن الرواتب</b>' +
      '<span class="mut"><bdi dir="ltr">' + N(done.rakah) + ' / ' + N(RAWATIB_TOTAL_RAKAH) +
      '</bdi> ركعة</span></div>' +
      '<div class="rawatib-chips" role="group" aria-label="السنن الرواتب المؤكدة">' + chips + '</div>' +
      '<p class="mut calm-hint">قبل الفجر ركعتان، وقبل الظهر أربع وبعده ركعتان، وبعد المغرب ركعتان، وبعد العشاء ركعتان. اضغط ما صلّيته.</p></div>';
  }

  function goalsHtml(dateKey) {
    const w = store();
    const rec = dayRecord(dateKey);
    if (!w.goals.length) return '<p class="mut">لا أهداف بعد. أضف واحدًا بسيطًا.</p>';
    return '<div class="goal-chips">' + w.goals.map(function (g) {
      const done = rec.g[g.id] === true;
      return '<span class="goal-chip' + (done ? ' done' : '') + '">' +
        '<button type="button" aria-pressed="' + done + '" onclick="NoorWorship.toggleGoal(\'' +
        dateKey + '\',\'' + g.id + '\',' + (!done) + ')">' + (done ? '✓ ' : '') + esc(g.label) + '</button>' +
        '<button type="button" class="goal-chip-x" aria-label="حذف هدف ' + esc(g.label) +
        '" onclick="NoorWorship.removeGoal(\'' + g.id + '\')">×</button></span>';
    }).join('') + '</div>';
  }

  function weekDotsHtml() {
    const today = todayKey();
    let cells = '';
    for (let i = 6; i >= 0; i--) {
      const key = shiftDateKey(today, -i);
      const rec = dayRecord(key);
      const prayed = dayPrayedCount(rec);
      const excused = rec.x === true;
      const cls = excused ? ' excused' : prayed === 5 ? ' full' : prayed > 0 ? ' part' : isActiveDay(key) ? ' part' : '';
      const dayName = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][
        new Date(dayNumber(key) * 86400000).getUTCDay()];
      cells += '<button type="button" class="worship-dot' + cls + (key === ctx.dateKey ? ' cur' : '') +
        '" aria-label="' + dayName + ' ' + key + (excused ? ': يوم عذر، السلسلة موقوفة لا مكسورة' : ': صلّيت ' + prayed + ' من 5') + '" ' +
        'onclick="NoorApp.go(\'worship\',\'' + key + '\')">' +
        '<span>' + dayName.slice(0, 4) + '</span><b>' + (excused ? 'عذر' : '<bdi dir="ltr">' + N(prayed) + '/5</bdi>') + '</b></button>';
    }
    return '<div class="worship-week" role="group" aria-label="أسبوعك: الصلوات المؤداة كل يوم">' + cells + '</div>';
  }

  // بطاقة العذر: تسمية عامة واحدة بلا سبب ولا تفصيل، ليوم واحد
  // أو فترة أخيرة. محلية فقط وتدخل النسخة الاحتياطية كعلامة يوم.
  function excuseCardHtml(dateKey, excused) {
    return '<details class="card worship-excuse-card calm-disclosure"><summary>عذر — إيقاف السلسلة دون كسرها</summary>' +
      '<p class="mut calm-hint">بلا سبب ولا تفاصيل. <details class="inline-more"><summary>اعرف المزيد</summary>' +
      'تتوقف السلسلة ولا تنكسر، وتخرج أهداف أيام العذر من النسب، ولا يُحفظ إلا علامة «عذر» على جهازك.</details></p>' +
      '<div class="actions-row">' +
        '<button class="btn ' + (excused ? 'btn-gold' : 'btn-outline') + '" type="button" aria-pressed="' + excused +
          '" onclick="NoorWorship.toggleExcuse(\'' + dateKey + '\')">' +
          (excused ? 'هذا اليوم عذر — إلغاء العذر' : 'علّم هذا اليوم عذرًا') + '</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorWorship.markExcusePeriod(3)">عذر آخر 3 أيام</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorWorship.markExcusePeriod(7)">عذر آخر 7 أيام</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorWorship.clearExcusePeriod(7)">إلغاء عذر آخر 7 أيام</button>' +
      '</div></details>';
  }

  // دفتر قضاء الصلوات: عدّاد فائتات لكل صلاة يُزاد عند الفوات
  // ويُنقّص عند القضاء. مستقل عن علامات الأيام أعلاه حتى لا
  // تُحسب الصلاة الواحدة مرتين؛ التطبيق لا يفتي في أحكام القضاء.
  function qadaCardHtml() {
    const q = store().qada;
    const total = qadaTotal();
    const rows = PRAYERS.map(function (pr) {
      const n = q[pr[0]] || 0;
      return '<div class="worship-qada-row"><b>' + pr[1] + '</b>' +
        '<span class="worship-qada-count" aria-label="فائتات ' + pr[1] + ' المتبقية"><bdi dir="ltr">' + N(n) + '</bdi></span>' +
        '<span class="actions-row worship-qada-actions">' +
          '<button class="btn btn-outline worship-mini" type="button" aria-label="إضافة صلاة ' + pr[1] + ' فائتة" ' +
            'onclick="NoorWorship.adjustQada(\'' + pr[0] + '\',1)">+ فائتة</button>' +
          '<button class="btn btn-outline worship-mini" type="button" aria-label="إضافة 5 صلوات ' + pr[1] + ' فائتة" ' +
            'onclick="NoorWorship.adjustQada(\'' + pr[0] + '\',5)">+5</button>' +
          '<button class="btn worship-mini" type="button" ' + (n === 0 ? 'disabled ' : '') +
            'aria-label="قضيت صلاة ' + pr[1] + '" onclick="NoorWorship.adjustQada(\'' + pr[0] + '\',-1)">قضيتها −1</button>' +
        '</span></div>';
    }).join('');
    return '<details class="card worship-qada-card calm-disclosure"><summary>دفتر قضاء الصلوات' + (total ? ' · متبقٍّ ' + N(total) : '') + '</summary>' +
      '<p class="mut calm-hint">عدّاد خاص على جهازك. <details class="inline-more"><summary>اعرف المزيد</summary>' +
      'مستقل عن علامات «يومي» حتى لا يتكرر الحساب، ولا يغني عن سؤال أهل العلم في أحكام القضاء.</details></p>' +
      rows +
      '<div class="row worship-qada-total"><span>المتبقي كله</span><b>' +
      (total === 0 ? 'لا فائتات مسجلة — تقبّل الله' : '<bdi dir="ltr">' + N(total) + '</bdi> صلاة') +
      '</b></div></details>';
  }

  function renderWorship(arg) {
    const app = document.getElementById('app');
    const today = todayKey();
    if (arg === 'stats') { renderStats(); return; }
    const dateKey = isDateKey(arg) && arg <= today ? arg : today;
    ctx.dateKey = dateKey;
    const w = store();
    const rec = dayRecord(dateKey);
    const prayed = dayPrayedCount(rec);
    const goalsDone = dayGoalsDone(rec, w.goals);
    const streak = forgivingStreakFrom(today);
    const isToday = dateKey === today;
    const yesterday = shiftDateKey(today, -1);
    const excused = rec.x === true;
    const repairHint = isToday && !excused && !isActiveDay(yesterday) && !isExcused(yesterday) && Object.keys(w.days).length
      ? '<div class="card worship-repair">أمس مرّ بلا علامات — لا بأس، السلسلة لا تنكسر بيوم واحد. ' +
        'إن صلّيت قضاءً أو أنجزت شيئًا يمكنك <button type="button" class="btn btn-outline worship-mini" ' +
        'onclick="NoorApp.go(\'worship\',\'' + yesterday + '\')">إصلاح يوم أمس</button> بتسجيله الآن.</div>'
      : '';
    const unusedPresets = PRESETS.filter(function (p) {
      return !w.goals.some(function (g) { return g.id === p[0]; });
    });

    app.innerHTML =
      '<h1 class="page-title">يومي</h1><p class="page-lead">صلواتك وأهدافك، بلمحة واحدة.</p>' +
      '<div class="card">' +
        '<div class="row"><b>' + (isToday ? 'اليوم' : 'يوم <bdi dir="ltr">' + esc(dateKey) + '</bdi>') +
        (excused ? ' <span class="badge">عذر</span>' : '') + '</b>' +
        '<span class="mut">' + (excused
          ? 'يوم عذر: السلسلة موقوفة لا مكسورة، والأهداف لا تُحتسب'
          : 'صلّيت <bdi dir="ltr">' + N(prayed) + ' / 5</bdi> · أهداف <bdi dir="ltr">' +
            N(goalsDone) + ' / ' + N(w.goals.length) + '</bdi>') +
        (streak > 0 ? ' · سلسلة رحيمة: ' + N(streak) + ' يوم' : '') + '</span></div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'worship\',\'' + shiftDateKey(dateKey, -1) + '\')">اليوم السابق</button>' +
          (isToday ? '' : '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'worship\',\'' + shiftDateKey(dateKey, 1) + '\')">اليوم التالي</button>' +
            '<button class="btn" type="button" onclick="NoorApp.go(\'worship\')">عودة لليوم</button>') +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'worship\',\'stats\')">إحصائيات العبادة</button>' +
        '</div>' +
        weekDotsHtml() +
        '' +
      '</div>' +
      repairHint +
      '<div class="card calm-card"><b>صلوات ' + (isToday ? 'اليوم' : 'ذلك اليوم') + '</b>' +
        prayerRowsHtml(dateKey) +
      '</div>' +
      rawatibHtml(dateKey) +
      '<div class="card calm-card"><b>أهداف اليوم</b>' +
        (excused ? '<p class="mut" style="margin:4px 0 0">موقوفة بالعذر اليوم، دون ضغط.</p>' : '') +
        '<div style="margin-top:8px">' + goalsHtml(dateKey) + '</div>' +
        '<div class="worship-add">' +
          '<input id="worship-new-goal" type="text" maxlength="60" placeholder="هدف يومي جديد… مثال: صدقة ولو بسيطة" aria-label="هدف يومي جديد">' +
          '<button class="btn" type="button" onclick="NoorWorship.addGoalFromInput()">إضافة</button>' +
        '</div>' +
        (unusedPresets.length
          ? '<p class="mut" style="margin:10px 0 4px">مقترحات:</p><div class="worship-presets">' +
            unusedPresets.map(function (p) {
              return '<button type="button" class="btn btn-outline worship-mini" onclick="NoorWorship.addPreset(\'' + p[0] + '\')">+ ' + p[1] + '</button>';
            }).join('') + '</div>'
          : '') +
      '</div>' +
      excuseCardHtml(dateKey, excused) +
      qadaCardHtml();
  }

  function renderStats() {
    const app = document.getElementById('app');
    ctx.dateKey = todayKey();
    const week = rangeStats(7);
    const month = rangeStats(30);
    const streak = forgivingStreakFrom(todayKey());
    const best = bestStreak();
    let tasmieLine = '';
    try {
      if (window.NoorTasmieStore) {
        const s = window.NoorTasmieStore.getSummary();
        tasmieLine = s.totalSessions > 0
          ? 'جلسات تسميع: ' + N(s.totalSessions) + (s.currentStreak > 0 ? ' · سلسلة تسميع ' + N(s.currentStreak) + ' يوم' : '')
          : 'لا جلسات تسميع بعد.';
      }
    } catch (e) {}
    const perPrayerRows = PRAYERS.map(function (pr) {
      const m = month.perPrayer[pr[0]];
      return '<div class="row worship-stat-row"><span>' + pr[1] + '</span>' +
        '<span class="mut">أُدّيت <bdi dir="ltr">' + N(m.prayed) + ' / 30</bdi> · في وقتها ' + N(m.ontime) +
        (m.missed ? ' · فاتت ' + N(m.missed) : '') + '</span></div>';
    }).join('');

    app.innerHTML =
      '<h1 class="page-title">إحصائيات العبادة</h1><p class="page-lead">الاستمرار أهم من الكمال.</p>' +
      '<div class="card">' +
        '<div class="row"><b>آخر 7 أيام</b><span class="mut">أيام نشطة ' + N(week.activeDays) + ' من 7</span></div>' +
        '<div class="row worship-stat-row"><span>الصلوات المؤداة</span><b><bdi dir="ltr">' + N(week.prayed) + ' / 35</bdi> (' + N(week.prayerPct) + '%)</b></div>' +
        '<div class="progress-bar" role="progressbar" aria-label="نسبة صلوات الأسبوع" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + week.prayerPct + '"><div class="progress-fill" style="width:' + week.prayerPct + '%"></div></div>' +
        '<div class="row worship-stat-row"><span>في وقتها</span><span>' + N(week.ontime) + '</span></div>' +
        '<div class="row worship-stat-row"><span>أهداف منجزة</span><span><bdi dir="ltr">' + N(week.goalsDone) + '</bdi> (' + N(week.goalPct) + '%)</span></div>' +
        '<div class="row worship-stat-row"><span>سنن رواتب</span><span><bdi dir="ltr">' + N(week.rawatibRakah) + ' / ' + N(RAWATIB_TOTAL_RAKAH * week.countedDays) + '</bdi> ركعة</span></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row"><b>آخر 30 يومًا</b><span class="mut">أيام نشطة ' + N(month.activeDays) + ' من 30</span></div>' +
        '<div class="row worship-stat-row"><span>الصلوات المؤداة</span><b><bdi dir="ltr">' + N(month.prayed) + ' / 150</bdi> (' + N(month.prayerPct) + '%)</b></div>' +
        '<div class="progress-bar" role="progressbar" aria-label="نسبة صلوات الشهر" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + month.prayerPct + '"><div class="progress-fill" style="width:' + month.prayerPct + '%"></div></div>' +
        '<div class="row worship-stat-row"><span>في وقتها</span><span>' + N(month.ontime) + '</span></div>' +
        '<div class="row worship-stat-row"><span>أهداف منجزة</span><span><bdi dir="ltr">' + N(month.goalsDone) + '</bdi> (' + N(month.goalPct) + '%)</span></div>' +
        '<div class="row worship-stat-row"><span>سنن رواتب</span><span><bdi dir="ltr">' + N(month.rawatibRakah) + ' / ' + N(RAWATIB_TOTAL_RAKAH * month.countedDays) + '</bdi> ركعة</span></div>' +
        '<div style="margin-top:10px"><b>كل صلاة في الشهر</b>' + perPrayerRows + '</div>' +
      '</div>' +
      '<div class="card">' +
        '<b>السلسلة الرحيمة والعذر والقضاء</b>' +
        '<p class="mut" style="margin:4px 0">الحالية: <b>' + N(streak) + ' يوم</b> · الأفضل: <b>' + N(best) + ' يوم</b>. ' +
        'يوم فائت واحد لا يكسرها ولا يُحتسب فيها؛ يومان متتاليان بلا أي نشاط ينهيانها. ' +
        'أيام العذر توقفها ولا تكسرها وتخرج من نسب الأسبوع والشهر' +
        (month.excusedDays ? ' (في آخر 30 يومًا: ' + N(month.excusedDays) + ' يوم عذر، حُسبت النسب على ' + N(month.countedDays) + ' يومًا)' : '') +
        '. المقصود الاستمرار لا الكمال.</p>' +
        '<div class="row worship-stat-row"><span>فائتات في دفتر القضاء</span><b>' +
        (qadaTotal() === 0 ? 'لا شيء متبقٍّ' : N(qadaTotal()) + ' صلاة') + '</b></div>' +
        weekDotsHtml() +
      '</div>' +
      '<div class="card">' +
        '<b>التسميع والحفظ</b>' +
        '<p class="mut" style="margin:4px 0 8px">' + esc(tasmieLine) + '</p>' +
        '<div class="actions-row"><a class="btn btn-outline" href="./tarteel-test.html">افتح التسميع الذكي</a>' +
        '<button class="btn" type="button" onclick="NoorApp.go(\'worship\')">عودة ليومي</button></div>' +
      '</div>' +
      '<p class="mut" style="font-size:0.82rem">النسب تشمل اليوم الحالي ولو لم يكتمل بعد، فترتفع كلما علّمت صلوات اليوم، ونسبة الأهداف محسوبة على قائمتك الحالية. كل هذا محلي على جهازك ويدخل نسختك الاحتياطية.</p>';
  }

  // بطاقة لوحة اليوم في الرئيسية: صلوات اليوم وأهدافه بلمحة.
  function todayBoardHtml() {
    const w = store();
    const today = todayKey();
    const rec = dayRecord(today);
    const prayed = dayPrayedCount(rec);
    const goalsDone = dayGoalsDone(rec, w.goals);
    const excusedToday = rec.x === true;
    const dots = PRAYERS.map(function (pr) {
      const st = rec.p[pr[0]] || '';
      const cls = st === 'ontime' ? ' ontime' : PRAYED[st] ? ' prayed' : st === 'missed' ? ' missed' : '';
      return '<span class="worship-board-dot' + cls + '" title="' + pr[1] + (st ? ': ' + STATE_LABEL[st] : '') + '">' + pr[1] + '</span>';
    }).join('');
    return '<div class="card hm-worship-card">' +
      '<div class="row" style="margin-bottom:6px">' +
        '<b style="font-size:0.94rem">' + window.NoorApp.icon('target', 17) + ' يومي</b>' +
        '<span class="mut" style="font-size:0.84rem">' + (excusedToday
          ? 'اليوم عذر — السلسلة موقوفة لا مكسورة'
          : 'صلوات <bdi dir="ltr">' + N(prayed) + ' / 5</bdi> · أهداف <bdi dir="ltr">' +
            N(goalsDone) + ' / ' + N(w.goals.length) + '</bdi>') +
        (dayRawatib(rec).rakah > 0 ? ' · رواتب <bdi dir="ltr">' + N(dayRawatib(rec).rakah) + ' / ' + N(RAWATIB_TOTAL_RAKAH) + '</bdi>' : '') +
        (qadaTotal() > 0 ? ' · قضاء متبقٍّ ' + N(qadaTotal()) : '') + '</span>' +
      '</div>' +
      '<div class="worship-board">' + dots + '</div>' +
      '<div class="row" style="margin-top:8px">' +
        '<span class="mut" style="font-size:0.82rem">' + (excusedToday
          ? 'خذ وقتك — أهداف اليوم موقوفة بالعذر'
          : prayed === 5 && goalsDone === w.goals.length && w.goals.length
            ? 'أتممت صلوات اليوم وأهدافه ✓ تقبّل الله'
            : 'علّم صلواتك وأهدافك، وسلسلتك رحيمة بيوم فائت') + '</span>' +
        '<span class="actions-row" style="margin-top:0">' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorApp.go(\'worship\')">افتح يومي</button>' +
        '</span>' +
      '</div></div>';
  }

  // ——— أفعال ———
  function cyclePrayer(dateKey, prayerId) {
    const cur = dayRecord(dateKey).p[prayerId] || '';
    const order = ['', 'ontime', 'late', 'qada', 'missed'];
    const next = order[(order.indexOf(cur) + 1) % order.length];
    if (!next) {
      // إعادة الضغط على الحالة الحالية في setPrayer تلغيها.
      setPrayer(dateKey, prayerId, cur);
    } else {
      setPrayer(dateKey, prayerId, next);
    }
  }

  function setPrayer(dateKey, prayerId, state) {
    if (!isDateKey(dateKey) || dateKey > todayKey()) return;
    if (!PRAYERS.some(function (p) { return p[0] === prayerId; })) return;
    if (!STATE_LABEL[state]) return;
    const rec = dayRecord(dateKey);
    const next = { p: Object.assign({}, rec.p), g: Object.assign({}, rec.g), r: Object.assign({}, rec.r) };
    if (rec.x === true) next.x = true;
    if (next.p[prayerId] === state) delete next.p[prayerId];
    else next.p[prayerId] = state;
    saveDay(dateKey, next);
    if (PRAYED[state] && next.p[prayerId] === state) window.NoorApp.vibrate(30);
    renderWorship(dateKey);
  }

  function toggleGoal(dateKey, goalId, checked) {
    if (!isDateKey(dateKey) || dateKey > todayKey()) return;
    const rec = dayRecord(dateKey);
    const next = { p: Object.assign({}, rec.p), g: Object.assign({}, rec.g), r: Object.assign({}, rec.r) };
    if (rec.x === true) next.x = true;
    if (checked) next.g[goalId] = true;
    else delete next.g[goalId];
    saveDay(dateKey, next);
    renderWorship(dateKey);
  }

  function toggleRawatib(dateKey, rawatibId) {
    if (!isDateKey(dateKey) || dateKey > todayKey()) return;
    if (!RAWATIB.some(function (rw) { return rw[0] === rawatibId; })) return;
    const rec = dayRecord(dateKey);
    const next = { p: Object.assign({}, rec.p), g: Object.assign({}, rec.g), r: Object.assign({}, rec.r) };
    if (rec.x === true) next.x = true;
    if (next.r[rawatibId] === true) delete next.r[rawatibId];
    else { next.r[rawatibId] = true; window.NoorApp.vibrate(20); }
    saveDay(dateKey, next);
    renderWorship(dateKey);
  }

  function addGoal(id, label) {
    const w = store();
    const clean = cleanLabel(label);
    if (!clean) { window.NoorApp.toast('اكتب اسم الهدف أولًا'); return false; }
    if (w.goals.length >= MAX_GOALS) { window.NoorApp.toast('وصلت للحد الأقصى من الأهداف اليومية'); return false; }
    if (w.goals.some(function (g) { return g.id === id || g.label === clean; })) {
      window.NoorApp.toast('هذا الهدف موجود بالفعل');
      return false;
    }
    w.goals.push({ id: id, label: clean });
    window.NoorApp.sv();
    return true;
  }

  function addGoalFromInput() {
    const el = document.getElementById('worship-new-goal');
    const label = el ? el.value : '';
    const id = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    if (addGoal(id, label)) {
      window.NoorApp.toast('أُضيف الهدف اليومي ✓');
      renderWorship(ctx.dateKey || todayKey());
    }
  }

  function addPreset(presetId) {
    const preset = PRESETS.filter(function (p) { return p[0] === presetId; })[0];
    if (preset && addGoal(preset[0], preset[1])) renderWorship(ctx.dateKey || todayKey());
  }

  function removeGoal(goalId) {
    const w = store();
    const goal = w.goals.filter(function (g) { return g.id === goalId; })[0];
    if (!goal) return;
    if (typeof window.confirm === 'function' &&
        !window.confirm('حذف هدف «' + goal.label + '» من قائمتك اليومية؟ سجل الأيام السابقة يبقى كما هو.')) return;
    w.goals = w.goals.filter(function (g) { return g.id !== goalId; });
    window.NoorApp.sv();
    renderWorship(ctx.dateKey || todayKey());
  }

  function adjustQada(prayerId, delta) {
    if (!PRAYERS.some(function (p) { return p[0] === prayerId; })) return;
    const d = Math.round(Number(delta));
    if (!Number.isFinite(d) || d === 0 || Math.abs(d) > 1000) return;
    const w = store();
    w.qada[prayerId] = Math.min(MAX_QADA, Math.max(0, (w.qada[prayerId] || 0) + d));
    window.NoorApp.sv();
    if (d < 0) window.NoorApp.vibrate(30);
    renderWorship(ctx.dateKey || todayKey());
  }

  function toggleExcuse(dateKey) {
    if (!isDateKey(dateKey) || dateKey > todayKey()) return;
    const rec = dayRecord(dateKey);
    const next = { p: Object.assign({}, rec.p), g: Object.assign({}, rec.g), r: Object.assign({}, rec.r) };
    if (rec.x !== true) next.x = true;
    saveDay(dateKey, next);
    window.NoorApp.toast(next.x
      ? 'عُلّم اليوم عذرًا — سلسلتك موقوفة لا مكسورة، ولا تفصيل محفوظ'
      : 'أُلغي عذر هذا اليوم');
    renderWorship(dateKey);
  }

  // فترة أخيرة تنتهي اليوم (شاملة): تعليم أو إلغاء جماعي،
  // بحد أقصى 60 يومًا حتى لا يمسح ضغط واحد سجلًا طويلًا.
  function setExcusePeriod(days, on) {
    const n = Math.min(60, Math.max(1, Math.round(Number(days)) || 0));
    const today = todayKey();
    for (let i = 0; i < n; i++) {
      const key = shiftDateKey(today, -i);
      const rec = dayRecord(key);
      const next = { p: Object.assign({}, rec.p), g: Object.assign({}, rec.g), r: Object.assign({}, rec.r) };
      if (on) next.x = true;
      saveDay(key, next);
    }
    window.NoorApp.toast(on
      ? 'عُلّمت آخر ' + N(n) + ' أيام عذرًا — السلسلة موقوفة لا مكسورة'
      : 'أُلغي عذر آخر ' + N(n) + ' أيام');
    renderWorship(ctx.dateKey || today);
  }

  // ملخص «مطلوب النهارده» الموحد: أرقام اليوم فقط، بلا سلسلة
  // ولا عدّاد صفر موتّر — الواجهة تقرر الصياغة الهادئة.
  function todaySummary() {
    const w = store();
    const today = todayKey();
    const rec = dayRecord(today);
    return {
      dateKey: today,
      prayed: dayPrayedCount(rec),
      prayersTotal: PRAYERS.length,
      goalsDone: dayGoalsDone(rec, w.goals),
      goalsTotal: w.goals.length,
      rawatibRakah: dayRawatib(rec).rakah,
      rawatibTotal: RAWATIB_TOTAL_RAKAH,
      qadaTotal: qadaTotal(),
      excused: rec.x === true
    };
  }

  window.NoorWorship = {
    sanitize: sanitize,
    todayKey: todayKey,
    renderWorship: renderWorship,
    todayBoardHtml: todayBoardHtml,
    todaySummary: todaySummary,
    setPrayer: setPrayer,
    cyclePrayer: cyclePrayer,
    toggleGoal: toggleGoal,
    toggleRawatib: toggleRawatib,
    addGoalFromInput: addGoalFromInput,
    addPreset: addPreset,
    removeGoal: removeGoal,
    adjustQada: adjustQada,
    toggleExcuse: toggleExcuse,
    markExcusePeriod: function (days) { setExcusePeriod(days, true); },
    clearExcusePeriod: function (days) { setExcusePeriod(days, false); },
    qadaTotal: qadaTotal,
    isExcused: isExcused,
    rangeStats: rangeStats,
    forgivingStreak: function () { return forgivingStreakFrom(todayKey()); }
  };
})();
