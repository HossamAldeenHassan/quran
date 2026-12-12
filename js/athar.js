(() => {
  'use strict';

  // «وقفة مع آية»: تدبّر موجّه بهوية نور الإسلام — قراءة ← فهم ← عمل ← تأمل.
  // البيانات مراجع فقط (data/athar-ayah.json): نص الآية من quran.json
  // والفهم من التفسير الميسّر المحلي وقت العرض، فلا نص قرآني مكرر
  // ولا تفسير مخترع. التأملات محلية في S.athar وتدخل النسخة الاحتياطية.
  let atharData = null;
  const ctx = { dateKey: null, step: 0 };
  const STEPS = ['القراءة', 'الفهم', 'العمل', 'التأمل'];
  const BASMALA_STRIP = /^ب\u0651?\u0650سْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/;

  async function loadAthar() {
    if (atharData) return atharData;
    const res = await fetch('./data/athar-ayah.json');
    if (!res.ok) throw new Error('تعذّر تحميل بيانات «وقفة مع آية» المحلية.');
    const data = await res.json();
    atharData = Array.isArray(data && data.items) ? data.items : [];
    return atharData;
  }

  // اليوم بتوقيت القاهرة كالأذكار، حتى لا تتبدل آية اليوم عند منتصف
  // الليل بتوقيت جهاز مختلف عن بقية ورد اليوم في التطبيق.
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

  // تناوب حتمي بالتاريخ: نفس اليوم يعطي نفس الآية على كل جهاز،
  // وأي يوم سابق قابل لإعادة الفتح بآيته نفسها.
  function entryForDate(dateKey) {
    if (!atharData || !atharData.length) return null;
    const n = atharData.length;
    const idx = ((dayNumber(dateKey) % n) + n) % n;
    return atharData[idx];
  }

  function shiftDateKey(dateKey, delta) {
    const d = new Date(dayNumber(dateKey) * 86400000 + delta * 86400000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  function reflections() {
    const S = window.NoorApp.S;
    if (!S.athar || typeof S.athar !== 'object') S.athar = { reflections: {} };
    if (!S.athar.reflections || typeof S.athar.reflections !== 'object') S.athar.reflections = {};
    return S.athar.reflections;
  }

  function recordFor(dateKey) {
    return reflections()[dateKey] || null;
  }

  function saveRecord(dateKey, entry, patch) {
    const all = reflections();
    const prev = all[dateKey] || {};
    all[dateKey] = {
      surah: entry.surah,
      ayah: entry.ayah,
      text: typeof patch.text === 'string' ? patch.text.slice(0, 2000) : (prev.text || ''),
      done: typeof patch.done === 'boolean' ? patch.done : Boolean(prev.done),
      updatedAt: new Date().toISOString()
    };
    if (!all[dateKey].text.trim() && !all[dateKey].done) delete all[dateKey];
    window.NoorApp.sv();
    return all[dateKey] || null;
  }

  function esc(s) {
    return window.NoorSearch.escapeHtml(String(s === undefined || s === null ? '' : s));
  }

  function refLabel(entry) {
    const N = window.NoorApp.N;
    return entry.surahName + ' · الآية ' + N(entry.ayah);
  }

  async function todayInfo() {
    await loadAthar();
    const key = todayKey();
    const entry = entryForDate(key);
    if (!entry) return null;
    const rec = recordFor(key);
    return {
      dateKey: key,
      entry: entry,
      ref: refLabel(entry),
      done: Boolean(rec && rec.done),
      hasReflection: Boolean(rec && rec.text && rec.text.trim())
    };
  }

  function stepsHtml() {
    return '<div class="athar-steps" role="group" aria-label="خطوات الوقفة">' +
      STEPS.map(function (label, i) {
        return '<button type="button" class="athar-step' + (i === ctx.step ? ' active' : '') + (i < ctx.step ? ' passed' : '') +
          '" aria-current="' + (i === ctx.step ? 'step' : 'false') + '" onclick="NoorAthar.goStep(' + i + ')">' +
          '<span class="athar-step-num">' + window.NoorApp.N(i + 1) + '</span>' + label + '</button>';
      }).join('<span class="athar-step-arrow" aria-hidden="true">←</span>') +
      '</div>';
  }

  function pastListHtml() {
    const today = todayKey();
    const all = reflections();
    let rows = '';
    for (let i = 1; i <= 14; i++) {
      const key = shiftDateKey(today, -i);
      const entry = entryForDate(key);
      if (!entry) continue;
      const rec = all[key];
      const marks = (rec && rec.done ? ' · أُنجزت الخطوة ✓' : '') + (rec && rec.text && rec.text.trim() ? ' · كتبت تأملًا' : '');
      rows += '<button type="button" class="athar-past-row' + (key === ctx.dateKey ? ' cur' : '') + '" onclick="NoorApp.go(\'athar\',\'' + key + '\')">' +
        '<span><b>' + esc(entry.theme) + '</b> <span class="mut">· ' + esc(refLabel(entry)) + '</span></span>' +
        '<span class="mut"><bdi dir="ltr">' + esc(key) + '</bdi>' + esc(marks) + '</span></button>';
    }
    // تأملات أقدم من نافذة ١٤ يومًا تبقى قابلة للتصفح، لا تُحذف.
    const older = Object.keys(all).filter(function (k) { return isDateKey(k) && k < shiftDateKey(today, -14); }).sort().reverse();
    older.forEach(function (key) {
      const entry = entryForDate(key);
      const rec = all[key];
      if (!entry || !rec) return;
      rows += '<button type="button" class="athar-past-row' + (key === ctx.dateKey ? ' cur' : '') + '" onclick="NoorApp.go(\'athar\',\'' + key + '\')">' +
        '<span><b>' + esc(entry.theme) + '</b> <span class="mut">· ' + esc(refLabel(entry)) + '</span></span>' +
        '<span class="mut"><bdi dir="ltr">' + esc(key) + '</bdi>' + (rec.text && rec.text.trim() ? ' · كتبت تأملًا' : '') + (rec.done ? ' · أُنجزت الخطوة ✓' : '') + '</span></button>';
    });
    return '<div class="card"><b>أيام سابقة وتأملاتك</b>' +
      '<p class="mut" style="margin:4px 0 8px">آية كل يوم ثابتة بتاريخه، وتأملاتك محفوظة على جهازك فقط وتدخل نسختك الاحتياطية.</p>' +
      '<div class="athar-past">' + rows + '</div></div>';
  }

  async function renderAthar(arg) {
    const app = document.getElementById('app');
    const gen = window.NoorApp.getRouteGen ? window.NoorApp.getRouteGen() : 0;
    const dateKey = isDateKey(arg) ? arg : todayKey();
    if (ctx.dateKey !== dateKey) { ctx.dateKey = dateKey; ctx.step = 0; }
    app.innerHTML = '<h1 class="page-title">وقفة مع آية</h1><div class="card mut">جاري التحميل…</div>';
    try {
      await loadAthar();
      const entry = entryForDate(dateKey);
      if (!entry) throw new Error('لا توجد بيانات لوقفة اليوم.');
      const q = await window.NoorQuran.loadQuran();
      if (window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;
      const surahObj = q.surahs[entry.surah - 1];
      const ayahObj = surahObj && surahObj.ayahs[entry.ayah - 1];
      let ayahText = ayahObj ? String(ayahObj.text || '') : '';
      if (entry.ayah === 1 && entry.surah !== 1 && entry.surah !== 9) ayahText = ayahText.replace(BASMALA_STRIP, '');

      let tafsirText = '';
      try {
        const t = await window.NoorQuran.loadTafsirForSurah('ar-tafsir-muyassar', entry.surah);
        tafsirText = (t && t.map && t.map[String(entry.ayah)]) || '';
      } catch (e) { tafsirText = ''; }
      if (window.NoorApp.getRouteGen && window.NoorApp.getRouteGen() !== gen) return;

      const isToday = dateKey === todayKey();
      const rec = recordFor(dateKey);
      const N = window.NoorApp.N;

      let stepBody = '';
      if (ctx.step === 0) {
        stepBody =
          '<p class="mut" style="margin-top:0">اقرأ الآية ببطء، مرة بصوتك ومرة بقلبك.</p>' +
          '<div class="quran-text athar-ayah" translate="no">﴿' + esc(window.NoorApp.formatQuranDisplay(ayahText)) + '﴾</div>' +
          '<div class="mut">' + esc(refLabel(entry)) + '</div>' +
          '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.go(\'quran\',\'' + entry.surah + '-' + entry.ayah + '\')">افتحها في المصحف</button></div>';
      } else if (ctx.step === 1) {
        stepBody = tafsirText
          ? '<p class="mut" style="margin-top:0">فهم الآية من مصدره الموثّق، لا من عندنا:</p>' +
            '<div class="athar-tafsir">' + window.NoorSearch.displayHtml(tafsirText) + '</div>' +
            '<div class="mut" style="margin-top:8px">المصدر: التفسير الميسّر – مجمع الملك فهد لطباعة المصحف الشريف (مدمج محليًا، يعمل دون إنترنت)</div>'
          : '<p class="mut" style="margin-top:0">تفسير هذه الآية غير متاح في بيانات التفسير الميسّر المحلية، فلا نعرض شرحًا من عندنا. يمكنك فتحها في المصحف وقراءة سياقها.</p>';
      } else if (ctx.step === 2) {
        stepBody =
          '<p class="mut" style="margin-top:0">خطوة عملية واحدة مقترحة لليوم، مستوحاة من معنى الآية — ليست حكمًا شرعيًا:</p>' +
          '<div class="athar-action">' + window.NoorSearch.displayHtml(entry.action) + '</div>' +
          '<label class="athar-done"><input type="checkbox" id="athar-done" ' + (rec && rec.done ? 'checked' : '') +
          ' onchange="NoorAthar.toggleDone(this.checked)"> أتممت خطوة اليوم</label>';
      } else {
        stepBody =
          '<p class="mut" style="margin-top:0">ما الذي لمسته الآية فيك اليوم؟ اكتبه لنفسك؛ لا يغادر جهازك.</p>' +
          '<textarea id="athar-reflection" class="athar-textarea" rows="6" maxlength="2000" ' +
          'placeholder="تأملي في آية اليوم…" aria-label="تأملي في آية اليوم">' + esc(rec && rec.text ? rec.text : '') + '</textarea>' +
          '<div class="actions-row">' +
            '<button class="btn" type="button" onclick="NoorAthar.saveReflection()">حفظ التأمل</button>' +
            (rec && rec.text ? '<button class="btn btn-outline" type="button" onclick="NoorAthar.clearReflection()">حذف التأمل</button>' : '') +
          '</div>';
      }

      const navHtml =
        '<div class="athar-nav">' +
          '<button class="btn btn-outline" type="button" ' + (ctx.step === 0 ? 'disabled ' : '') + 'onclick="NoorAthar.goStep(' + (ctx.step - 1) + ')">السابق</button>' +
          (ctx.step < STEPS.length - 1
            ? '<button class="btn" type="button" onclick="NoorAthar.goStep(' + (ctx.step + 1) + ')">التالي: ' + STEPS[ctx.step + 1] + '</button>'
            : '<button class="btn" type="button" onclick="NoorApp.go(\'home\')">إنهاء الوقفة</button>') +
        '</div>';

      app.innerHTML =
        '<h1 class="page-title">وقفة مع آية</h1>' +
        '<div class="card athar-head">' +
          '<div class="row"><b>' + (isToday ? 'آية اليوم' : 'آية يوم <bdi dir="ltr">' + esc(dateKey) + '</bdi>') + ' · ' + esc(entry.theme) + '</b>' +
          '<span class="mut">' + esc(refLabel(entry)) + '</span></div>' +
          (isToday ? '' : '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.go(\'athar\')">عودة لآية اليوم</button></div>') +
          stepsHtml() +
          stepBody +
          navHtml +
          '<p class="mut" style="margin:10px 0 0;font-size:0.82rem">خطوة ' + N(ctx.step + 1) + ' من ' + N(STEPS.length) + ' · تعمل الوقفة كاملة دون إنترنت بعد أول تحميل للبيانات المحلية.</p>' +
        '</div>' +
        pastListHtml();
    } catch (e) {
      app.innerHTML = '<h1 class="page-title">وقفة مع آية</h1><div class="card">⚠️ ' + esc(e.message) + '</div>';
    }
  }

  function currentEntry() {
    return ctx.dateKey ? entryForDate(ctx.dateKey) : null;
  }

  function goStep(i) {
    const next = Math.max(0, Math.min(STEPS.length - 1, Number(i) || 0));
    // لا نفقد تأملًا مكتوبًا غير محفوظ عند التنقل بين الخطوات.
    if (ctx.step === 3) persistTextarea(false);
    ctx.step = next;
    renderAthar(ctx.dateKey);
  }

  function persistTextarea(announce) {
    const entry = currentEntry();
    const el = document.getElementById('athar-reflection');
    if (!entry || !el) return false;
    saveRecord(ctx.dateKey, entry, { text: el.value });
    if (announce) window.NoorApp.toast(el.value.trim() ? 'حُفظ تأملك على جهازك ✓' : 'لا يوجد تأمل لحفظه');
    return true;
  }

  function saveReflection() {
    if (persistTextarea(true)) renderAthar(ctx.dateKey);
  }

  function clearReflection() {
    const entry = currentEntry();
    if (!entry) return;
    if (typeof window.confirm === 'function' && !window.confirm('حذف تأملك المكتوب لهذا اليوم نهائيًا من الجهاز؟')) return;
    saveRecord(ctx.dateKey, entry, { text: '' });
    window.NoorApp.toast('حُذف التأمل');
    renderAthar(ctx.dateKey);
  }

  function toggleDone(checked) {
    const entry = currentEntry();
    if (!entry) return;
    saveRecord(ctx.dateKey, entry, { done: Boolean(checked) });
    if (checked) {
      window.NoorApp.vibrate([40, 30, 60]);
      window.NoorApp.toast('تقبّل الله منك ✓');
    }
  }

  window.NoorAthar = {
    loadAthar: loadAthar,
    todayKey: todayKey,
    entryForDate: entryForDate,
    todayInfo: todayInfo,
    renderAthar: renderAthar,
    goStep: goStep,
    saveReflection: saveReflection,
    clearReflection: clearReflection,
    toggleDone: toggleDone
  };
})();
