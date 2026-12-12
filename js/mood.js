(() => {
  'use strict';

  // «حاسس بإيه؟»: اختيار حالة يعرض آية من بيانات القرآن المحلية
  // ودعاءً من باب حصن المسلم المدمج في بيانات الأذكار نفسها، مع
  // تخريج الباب كما هو. لا ذكاء اصطناعي ولا نص مخترع: المطابقة
  // منتقاة يدويًا وموثقة المصدر، و«خطوة صغيرة» اقتراح عملي عام
  // من التطبيق لا حكم شرعي. كل شيء محلي دون إنترنت.
  const MOODS = [
    { id: 'worried', label: 'مهموم', cat: 34,
      ayahs: [[94, 5], [2, 286], [65, 3]],
      action: 'اكتب همّك في سطر واحد، ثم خطوة صغيرة واحدة تقدر عليها اليوم.' },
    { id: 'anxious', label: 'قلقان', cat: 35,
      ayahs: [[13, 28], [3, 173], [9, 40]],
      action: 'تنفس بهدوء دقيقة، واذكر الله، ثم انظر لأقرب صلاة واجعلها موعدك مع السكينة.' },
    { id: 'sad', label: 'حزين', cat: 53,
      ayahs: [[2, 156], [12, 86], [93, 3]],
      action: 'لا تكتم حزنك: ادعُ بما في قلبك، وكلم شخصًا تثق به اليوم.' },
    { id: 'stuck', label: 'أمر صعب عليّ', cat: 43,
      ayahs: [[94, 6], [2, 45], [65, 7]],
      action: 'قسّم الأمر الصعب إلى أصغر خطوة ممكنة وابدأ بها فقط.' },
    { id: 'angry', label: 'غضبان', cat: 82,
      ayahs: [[3, 134], [41, 34], [42, 37]],
      action: 'اسكت قليلًا وتوضأ إن استطعت، وأجّل أي رد حتى تهدأ.' },
    { id: 'happy', label: 'فرحان', cat: 123,
      ayahs: [[14, 7], [93, 11], [2, 152]],
      action: 'اشكر الله على نعمة بعينها، وشارك فرحتك بصدقة أو كلمة طيبة.' },
    { id: 'repent', label: 'محتاج أتوب', cat: 129,
      ayahs: [[39, 53], [11, 90], [66, 8]],
      action: 'استغفر الآن، واعزم على ترك الذنب، وردّ حقًا إن كان لأحد حق.' },
    { id: 'debt', label: 'ضيق ودَين', cat: 41,
      ayahs: [[65, 2], [2, 280], [29, 62]],
      action: 'رتّب ديونك في قائمة صغيرة، وابدأ بأصغرها أو بأقربها أجلًا.' }
  ];
  const QUICK = [[18, 'الكهف'], [36, 'يس'], [55, 'الرحمن'], [56, 'الواقعة'], [67, 'الملك']];
  let adhkarData = null;
  let pick = 0;

  function esc(s) { return window.NoorApp.escHtml(String(s == null ? '' : s)); }

  async function loadAdhkar() {
    if (adhkarData) return adhkarData;
    const res = await fetch('./data/adhkar.json');
    if (!res.ok) throw new Error('تعذّر تحميل بيانات الأذكار المحلية.');
    adhkarData = await res.json();
    return adhkarData;
  }

  function daySeed() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  }

  async function renderMood(arg) {
    const app = document.getElementById('app');
    const mood = MOODS.find(function (m) { return m.id === arg; }) || null;
    let html = '<h1 class="page-title">حاسس بإيه؟</h1>' +
      '<p class="mut mood-intro">اختر حالتك، وستجد آية ودعاءً مأثورًا بمصدره. كله على جهازك دون إنترنت.</p>' +
      '<div class="mood-grid" role="group" aria-label="اختر حالتك">' +
      MOODS.map(function (m) {
        return '<button type="button" class="mood-chip' + (mood && mood.id === m.id ? ' active' : '') +
          '" aria-pressed="' + (mood && mood.id === m.id) + '" onclick="NoorMood.open(\'' + m.id + '\')">' +
          esc(m.label) + '</button>';
      }).join('') + '</div>';
    if (!mood) {
      html += '<div class="card mood-quick"><b>سور سريعة</b><div class="mood-quick-row">' +
        QUICK.map(function (q) {
          return '<button type="button" class="btn btn-outline hm-sm-btn" onclick="NoorApp.go(\'quran\',\'' +
            q[0] + '-1\')">' + esc(q[1]) + '</button>';
        }).join('') + '</div></div>';
      app.innerHTML = html;
      return;
    }
    app.innerHTML = html + '<div class="card mut">جاري التحميل…</div>';
    try {
      const q = await window.NoorQuran.loadQuran();
      const adhkar = await loadAdhkar();
      const cat = adhkar.find(function (c) { return c.id === mood.cat; });
      const idx = ((daySeed() + pick) % mood.ayahs.length + mood.ayahs.length) % mood.ayahs.length;
      const ref = mood.ayahs[idx];
      const surah = q.surahs[ref[0] - 1];
      const ayah = surah.ayahs[ref[1] - 1];
      const dua = cat && cat.array && cat.array.length
        ? cat.array[((daySeed() + pick) % cat.array.length + cat.array.length) % cat.array.length] : null;
      const foot = cat && cat.footnotes && cat.footnotes.length
        ? '<details class="mood-source"><summary>مصدر الدعاء وتخريجه</summary><p class="mut">' +
          cat.footnotes.map(function (f) { return window.NoorSearch.displayHtml(f); }).join('<br>') + ' — من حصن المسلم، باب «' + esc(cat.category) + '».</p></details>'
        : '<p class="mut mood-source">الدعاء من حصن المسلم، باب «' + esc(cat ? cat.category : '') + '».</p>';
      app.innerHTML = html +
        '<div class="card mood-card">' +
          '<div class="quran-text mood-ayah" translate="no">﴿' +
            esc(window.NoorApp.formatQuranDisplay(ayah.text)) + '﴾</div>' +
          '<div class="row"><span class="mut">' + esc(surah.name) + ' – الآية ' + window.NoorApp.N(ref[1]) + '</span>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'quran\',\'' +
            ref[0] + '-' + ref[1] + '\')">اقرأ في سياقها</button></div>' +
        '</div>' +
        (dua ? '<div class="card mood-card"><b>دعاء مأثور</b>' +
          '<p class="mood-dua">' + window.NoorSearch.displayHtml(dua.text) + '</p>' + foot +
          '<div class="actions-row"><button class="btn btn-outline hm-sm-btn" type="button" ' +
          'onclick="NoorMood.copyDua()">انسخ الدعاء</button>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorApp.go(\'adhkar\',\'' +
          mood.cat + '\')">باب الدعاء كاملًا</button></div></div>' : '') +
        '<div class="card mood-card"><b>خطوة صغيرة</b><p class="mut">' + esc(mood.action) +
          '</p><small class="mut">اقتراح عملي من التطبيق، لا حكم شرعي.</small></div>' +
        '<button class="btn mood-again" type="button" onclick="NoorMood.again(\'' + mood.id +
          '\')">آية ودعاء آخران</button>';
      window.NoorMood._dua = dua ? dua.text : '';
    } catch (e) {
      app.innerHTML = html + '<div class="card">⚠️ ' + esc(e.message) + '</div>';
    }
  }

  window.NoorMood = {
    renderMood: renderMood,
    open: function (id) { pick = 0; window.NoorApp.go('mood', id); },
    again: function (id) { pick += 1; renderMood(id); },
    copyDua: function () {
      if (window.NoorMood._dua && window.NoorApp.copyText) window.NoorApp.copyText(window.NoorSearch.tidyPunct(window.NoorMood._dua));
    },
    _dua: ''
  };
})();
