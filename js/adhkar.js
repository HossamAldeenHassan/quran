(() => {
  'use strict';

  let adhkarData = null;
  let namesData = null;

  async function loadAdhkar() {
    if (adhkarData) return adhkarData;
    const res = await fetch('data/adhkar.json');
    if (!res.ok) throw new Error('تعذّر تحميل بيانات الأذكار المحلية.');
    adhkarData = await res.json();
    return adhkarData;
  }

  async function loadNames() {
    if (namesData) return namesData;
    const res = await fetch('data/names.json');
    if (!res.ok) throw new Error('تعذّر تحميل أسماء الله الحسنى المحلية.');
    namesData = await res.json();
    return namesData;
  }

  function getDailyDhikr(dayIdx) {
    if (!adhkarData) return null;
    const all = [];
    for (const c of adhkarData) {
      for (const x of c.array) all.push({ category: c.category, text: x.text, id: c.id });
    }
    return all.length ? all[Math.abs(dayIdx) % all.length] : null;
  }

  function todayKey() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  }

  function getCountsMap() {
    const { S, sv } = window.NoorApp;
    const today = todayKey();
    if (!S.dcnt || S.dcnt.d !== today) {
      S.dcnt = { d: today, v: {} };
      sv();
    }
    return S.dcnt.v;
  }

  /* ---- Adhkar & Duas ---- */
  const DUAS_RX = /دعاء|الدعاء|أدعية|الاستغفار|التوبة|الكرب|الهم|المريض|الميت|القنوت|الاستخارة|الحاجة|الرزق|الدين|السفر|الركوب|الطعام|المطر|الريح|الرعد/;

  async function renderAdhkar(selectedCatId) {
    return renderDhikrView('الأذكار اليومية', 'adhkar', selectedCatId);
  }

  async function renderDuas(selectedCatId) {
    return renderDhikrView('الأدعية المأثورة', 'duas', selectedCatId);
  }

  async function renderDhikrView(title, mode, selectedCatId) {
    const app = document.getElementById('app');
    app.innerHTML = `<h2>${title}</h2><div class="card mut">جاري التحميل…</div>`;
    try {
      const data = await loadAdhkar();
      const list = mode === 'adhkar' ? data : data.filter(c => DUAS_RX.test(c.category));
      const defaultCatId = Number(selectedCatId) || list[0]?.id || 1;

      app.innerHTML = `
        <h2>${title}</h2>
        <div class="card">
          <div class="row">
            <select id="dhikr-cat" aria-label="اختر باب الأذكار" style="flex:1;min-width:220px" onchange="NoorAdhkar.renderCategory(+this.value)">
              ${list.map(c => `<option value="${c.id}" ${c.id === defaultCatId ? 'selected' : ''}>${window.NoorSearch.escapeHtml(c.category)}</option>`).join('')}
            </select>
            <input id="dhikr-q" type="search" placeholder="ابحث في الأذكار (بدون تشكيل)…" style="flex:1;min-width:190px" oninput="NoorAdhkar.searchInline(this.value)">
          </div>
        </div>
        <div id="dhikr-out"></div>
      `;
      renderCategory(defaultCatId);
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function renderCategory(catId) {
    const out = document.getElementById('dhikr-out');
    if (!out || !adhkarData) return;
    const cat = adhkarData.find(c => c.id === catId) || adhkarData[0];
    if (!cat) return;
    const counts = getCountsMap();
    const { N } = window.NoorApp;
    const { escapeHtml } = window.NoorSearch;

    const itemsHtml = cat.array.map(item => {
      const k = `${cat.id}_${item.id}`;
      const cur = counts[k] || 0;
      const done = cur >= item.count;
      return `
        <article class="card">
          <div style="font-size:1.15rem;line-height:2">${escapeHtml(item.text)}</div>
          <div class="mut" style="margin-top:6px">التكرار المطلوب: ${N(item.count)} · المصدر: حصن المسلم (الشيخ سعيد بن علي بن وهف القحطاني)</div>
          <div class="actions-row">
            <button class="btn ${done ? 'btn-gold' : ''}" type="button" id="dc-${k}" onclick="NoorAdhkar.incDhikr('${k}',${item.count})">
              ${done ? '✓ ' : ''}${N(cur)} / ${N(item.count)}
            </button>
            <button class="btn btn-outline" type="button" onclick="NoorAdhkar.resetDhikr('${k}',${item.count})">إعادة</button>
            <button class="btn btn-outline" type="button" onclick="NoorAdhkar.copyDhikr(${cat.id},${item.id})">نسخ</button>
            <button class="btn btn-outline" type="button" onclick="NoorAdhkar.shareDhikr(${cat.id},${item.id})">مشاركة</button>
          </div>
        </article>`;
    }).join('');

    const fnHtml = Array.isArray(cat.footnotes) && cat.footnotes.length
      ? `<details class="card"><summary style="cursor:pointer;font-weight:700">تخريج أحاديث الباب من حصن المسلم (${N(cat.footnotes.length)})</summary><ul style="margin:8px 0 0;padding-right:18px">${cat.footnotes.map(f => `<li class="mut" style="margin:4px 0">${escapeHtml(f)}</li>`).join('')}</ul></details>`
      : '';

    out.innerHTML = itemsHtml + fnHtml;
  }

  function searchInline(query) {
    const q = query.trim();
    if (!q) {
      const sel = document.getElementById('dhikr-cat');
      return renderCategory(Number(sel?.value) || 1);
    }
    const out = document.getElementById('dhikr-out');
    const qNorm = window.NoorSearch.normalizeArabic(q);
    const hits = [];
    for (const cat of adhkarData || []) {
      for (const item of cat.array) {
        if (window.NoorSearch.normalizeArabic(item.text).includes(qNorm) || window.NoorSearch.normalizeArabic(cat.category).includes(qNorm)) {
          hits.push({ cat, item });
          if (hits.length >= 30) break;
        }
      }
      if (hits.length >= 30) break;
    }
    const { N } = window.NoorApp;
    const { escapeHtml, highlightArabic } = window.NoorSearch;
    out.innerHTML = hits.length
      ? hits.map(({ cat, item }) => `
          <div class="card">
            <div style="font-size:1.1rem;line-height:1.95">${highlightArabic(item.text, q)}</div>
            <div class="mut" style="margin-top:6px">${escapeHtml(cat.category)} · التكرار: ${N(item.count)}</div>
          </div>`).join('')
      : '<div class="card mut">لا توجد أذكار مطابقة.</div>';
  }

  function incDhikr(key, max) {
    const counts = getCountsMap();
    const next = Math.min((counts[key] || 0) + 1, max);
    counts[key] = next;
    window.NoorApp.sv();
    const btn = document.getElementById(`dc-${key}`);
    const { N } = window.NoorApp;
    if (btn) {
      const done = next >= max;
      btn.classList.toggle('btn-gold', done);
      btn.textContent = `${done ? '✓ ' : ''}${N(next)} / ${N(max)}`;
    }
    if (next === max) navigator.vibrate?.(80);
  }

  function resetDhikr(key, max) {
    const counts = getCountsMap();
    counts[key] = 0;
    window.NoorApp.sv();
    const btn = document.getElementById(`dc-${key}`);
    if (btn) {
      btn.classList.remove('btn-gold');
      btn.textContent = `${window.NoorApp.N(0)} / ${window.NoorApp.N(max)}`;
    }
  }

  function findDhikr(catId, itemId) {
    const cat = adhkarData?.find(c => c.id === catId);
    return cat?.array.find(x => x.id === itemId);
  }

  function copyDhikr(catId, itemId) {
    const item = findDhikr(catId, itemId);
    if (item) window.NoorApp.copyText(item.text);
  }

  function shareDhikr(catId, itemId) {
    const item = findDhikr(catId, itemId);
    if (item) window.NoorApp.shareText(item.text, 'ذكر من حصن المسلم');
  }

  /* ---- Tasbeeh ---- */
  const TASBEEH_PHRASES = [
    'سبحان الله',
    'الحمد لله',
    'لا إله إلا الله',
    'الله أكبر',
    'أستغفر الله العظيم',
    'لا حول ولا قوة إلا بالله',
    'سبحان الله وبحمده',
    'اللهم صلّ وسلم على نبينا محمد'
  ];

  function renderTasbeeh() {
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    S.cur ??= TASBEEH_PHRASES[0];
    S.tsb ??= {};
    S.tsbTarget ??= 33;
    const count = S.tsb[S.cur] || 0;
    const total = Object.values(S.tsb).reduce((a, b) => a + b, 0);

    app.innerHTML = `
      <h2>المسبحة الإلكترونية</h2>
      <div class="card" style="text-align:center">
        <div class="row" style="justify-content:center">
          <select aria-label="اختر الذكر" onchange="NoorApp.S.cur=this.value;NoorApp.sv();NoorAdhkar.renderTasbeeh()">
            ${TASBEEH_PHRASES.map(p => `<option ${p === S.cur ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
          <select aria-label="الهدف" onchange="NoorApp.S.tsbTarget=+this.value;NoorApp.sv();NoorAdhkar.renderTasbeeh()">
            ${[33, 99, 100, 0].map(t => `<option value="${t}" ${t === S.tsbTarget ? 'selected' : ''}>${t ? 'الهدف: ' + N(t) : 'عدد مفتوح'}</option>`).join('')}
          </select>
        </div>
        <div style="font-size:1.4rem;font-weight:700;color:var(--accent);margin-top:12px">${S.cur}</div>
        <button class="tasbeeh-btn" id="tasbeeh-tap" type="button" onclick="NoorAdhkar.tapTasbeeh()">
          <span id="tasbeeh-val">${N(count)}</span>
          ${S.tsbTarget ? `<small style="font-size:0.9rem;font-weight:400">/ ${N(S.tsbTarget)}</small>` : ''}
        </button>
        <div class="actions-row" style="justify-content:center">
          <button class="btn btn-outline" type="button" onclick="NoorApp.S.tsb[NoorApp.S.cur]=0;NoorApp.sv();NoorAdhkar.renderTasbeeh()">تصفير الذكر</button>
        </div>
        <p class="mut" id="tasbeeh-total">إجمالي التسبيحات: ${N(total)}</p>
      </div>
    `;
  }

  function tapTasbeeh() {
    const { S, sv, N, toast } = window.NoorApp;
    S.tsb[S.cur] = (S.tsb[S.cur] || 0) + 1;
    sv();
    const valEl = document.getElementById('tasbeeh-val');
    const totEl = document.getElementById('tasbeeh-total');
    if (valEl) valEl.textContent = N(S.tsb[S.cur]);
    if (totEl) totEl.textContent = `إجمالي التسبيحات: ${N(Object.values(S.tsb).reduce((a, b) => a + b, 0))}`;
    navigator.vibrate?.(20);
    if (S.tsbTarget && S.tsb[S.cur] === S.tsbTarget) {
      navigator.vibrate?.(90);
      toast(`أتممت ${N(S.tsbTarget)} من «${S.cur}»`);
    }
  }

  /* ---- 99 Names of Allah (Arabic Verified) ---- */
  async function renderNames() {
    const app = document.getElementById('app');
    app.innerHTML = '<h2>أسماء الله الحسنى</h2><div class="card mut">جاري التحميل…</div>';
    try {
      const list = await loadNames();
      app.innerHTML = `
        <h2>أسماء الله الحسنى</h2>
        <div class="card row">
          <input id="names-q" type="search" placeholder="ابحث عن اسم أو معنى…" style="flex:1" oninput="NoorAdhkar.filterNames(this.value)">
        </div>
        <div id="names-out"></div>
        <div class="mut" style="margin-top:8px">المصدر: شرح أسماء الله الحسنى للشيخ سعيد بن علي بن وهف القحطاني (بيانات محلية دون إنترنت).</div>
      `;
      filterNames('');
    } catch (e) {
      app.innerHTML = `<div class="card">⚠️ ${window.NoorSearch.escapeHtml(e.message)}</div>`;
    }
  }

  function filterNames(query) {
    const out = document.getElementById('names-out');
    if (!out || !namesData) return;
    const qNorm = window.NoorSearch.normalizeArabic(query);
    const { N } = window.NoorApp;
    const { escapeHtml } = window.NoorSearch;

    const filtered = namesData.filter(n =>
      !qNorm
      || window.NoorSearch.normalizeArabic(n.name).includes(qNorm)
      || window.NoorSearch.normalizeArabic(n.meaning).includes(qNorm)
    );

    out.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">` +
      filtered.map(n => `
        <details class="card" style="margin:0">
          <summary style="cursor:pointer;list-style:none">
            <div class="row">
              <strong style="font-size:1.35rem;color:var(--accent)">${escapeHtml(n.name_arabic || n.name)}</strong>
              <span class="badge">${N(n.id)}</span>
            </div>
            <div style="margin-top:6px;font-size:0.95rem">${escapeHtml(n.meaning)}</div>
          </summary>
          ${n.explanation ? `<div class="mut" style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px;white-space:pre-line">${escapeHtml(n.explanation)}</div>` : ''}
        </details>`).join('') + '</div>';
  }

  /* ---- Seerah ---- */
  async function renderSeerah() {
    const app = document.getElementById('app');
    let iqra = 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ';
    let khuluq = 'وَإِنَّكَ لَعَلَىٰ خُلُقٍ عَظِيمٍ';
    try {
      const q = await window.NoorQuran.loadQuran();
      iqra = q.surahs[95]?.ayahs[0]?.text || iqra;
      khuluq = q.surahs[67]?.ayahs[3]?.text || khuluq;
    } catch {}

    const events = [
      ['حوالي ٥٧٠م (عام الفيل)', 'مولد النبي محمد ﷺ في مكة المكرمة، وقد تُوفي أبوه عبد الله قبل ولادته.'],
      ['النشأة المباركة', 'كفله جدّه عبد المطلب ثم عمّه أبو طالب، وعُرف بين قومه بالصادق الأمين.'],
      ['حوالي ٥٩٥م', 'زواجه ﷺ من أم المؤمنين خديجة بنت خويلد رضي الله عنها.'],
      ['حوالي ٦١٠م', `بداية الوحي في غار حراء بنزول أول سورة العلق: <span class="quran-text" translate="no" style="font-size:1.1rem">﴿${iqra}﴾</span>.`],
      ['الدعوة والهجرة إلى الحبشة', 'بدأت الدعوة سرًّا ثم جهرًا، وصبر المسلمون على الأذى، وهاجر بعضهم إلى الحبشة.'],
      ['العام العاشر للبعثة', 'عام الحزن بوفاة خديجة رضي الله عنها وعمه أبي طالب، ثم رحلة الطائف، ثم معجزة الإسراء والمعراج.'],
      ['١ هـ / ٦٢٢م', 'الهجرة النبوية إلى المدينة المنورة، وبناء المسجد النبوي، والمؤاخاة بين المهاجرين والأنصار، وكتابة وثيقة المدينة.'],
      ['٢ هـ', 'غزوة بدر الكبرى وتحويل القبلة إلى الكعبة المشرفة وفرض صيام رمضان.'],
      ['٣ هـ – ٥ هـ', 'غزوة أحد (٣ هـ) ثم غزوة الأحزاب/الخندق (٥ هـ).'],
      ['٦ هـ – ٨ هـ', 'صلح الحديبية (٦ هـ) ثم فتح مكة الأعظم (٨ هـ) ودخول الناس في دين الله أفواجًا.'],
      ['٩ هـ – ١٠ هـ', 'غزوة تبوك وعام الوفود (٩ هـ)، ثم حجة الوداع (١٠ هـ) وخطبة الوداع الخالدة.'],
      ['١١ هـ', 'وفاته ﷺ في المدينة المنورة في شهر ربيع الأول عن عمر ٦٣ عامًا.'],
      ['أخلاقه ﷺ', `سُئلت أم المؤمنين عائشة رضي الله عنها عن خُلُق النبي ﷺ فقالت: «كان خُلُقه القرآن» (رواه مسلم ٧٤٦). وقال تعالى: <span class="quran-text" translate="no" style="font-size:1.1rem">﴿${khuluq}﴾</span>.`]
    ];

    app.innerHTML = `
      <h2>السيرة النبوية العطرة</h2>
      ${events.map(([t, d]) => `<div class="card"><b style="color:var(--accent)">${t}</b><div style="margin-top:4px">${d}</div></div>`).join('')}
      <div class="mut">ملخص موجز وموثق؛ للتوسع راجع «الرحيق المختوم» و«السيرة النبوية» لابن هشام.</div>
    `;
  }

  /* ---- Quiz ---- */
  const QUIZ_BANK = [
    ['سهل', 'القرآن', 'كم عدد سور القرآن الكريم؟', '١١٤', '١١٠', '١١٢', '١٢٠', 'المصدر: المصحف الشريف، عدد سوره ١١٤ سورة.'],
    ['سهل', 'القرآن', 'ما أطول سورة في القرآن الكريم؟', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'سورة البقرة (٢٨٦ آية). المصدر: المصحف الشريف.'],
    ['سهل', 'العبادات', 'كم عدد الصلوات المفروضة في اليوم والليلة؟', 'خمس', 'ثلاث', 'أربع', 'ست', 'المصدر: حديث طلحة بن عبيد الله في الأعرابي «خمس صلوات في اليوم والليلة» — البخاري ٤٦، مسلم ١١.'],
    ['سهل', 'العبادات', 'كم عدد أركان الإسلام؟', 'خمسة', 'أربعة', 'ستة', 'سبعة', 'المصدر: حديث ابن عمر «بُني الإسلام على خمس» — البخاري ٨، مسلم ١٦.'],
    ['سهل', 'السيرة', 'في أي مدينة وُلد النبي ﷺ؟', 'مكة المكرمة', 'المدينة المنورة', 'الطائف', 'القدس', 'المصدر: السيرة النبوية لابن هشام.'],
    ['متوسط', 'الأنبياء', 'أي نبي التَقَمَه الحوت؟', 'يونس عليه السلام', 'موسى عليه السلام', 'إبراهيم عليه السلام', 'أيوب عليه السلام', 'المصدر: سورة الصافات، الآيات ١٣٩–١٤٢.'],
    ['متوسط', 'الصحابة', 'من الصحابي الملقّب بالصدّيق؟', 'أبو بكر رضي الله عنه', 'عمر بن الخطاب', 'عثمان بن عفان', 'علي بن أبي طالب', 'المصدر: السيرة النبوية لابن هشام وكتب الطبقات.'],
    ['متوسط', 'القرآن', 'ما السورة التي لا تبدأ بالبسملة؟', 'التوبة', 'الأنفال', 'يونس', 'هود', 'سورة التوبة (رقم ٩) بلا بسملة في أولها في المصحف العثماني.'],
    ['متوسط', 'العبادات', 'كم عدد ركعات صلاة الفجر المفروضة؟', 'ركعتان', 'ثلاث', 'أربع', 'واحدة', 'المصدر: حديث عائشة رضي الله عنها «فُرضت الصلاة ركعتين ركعتين...» — البخاري ٣٥٠، مسلم ٦٨٥.'],
    ['صعب', 'السيرة', 'في أي سنة هجرية كانت حجة الوداع؟', 'العاشرة', 'الثامنة', 'التاسعة', 'الحادية عشرة', 'المصدر: السيرة النبوية لابن هشام وصحيح مسلم.'],
    ['صعب', 'القرآن', 'ما أول ما نزل من القرآن الكريم؟', 'أول سورة العلق', 'أول سورة المدثر', 'سورة الفاتحة', 'أول سورة المزمل', 'المصدر: حديث عائشة في بدء الوحي — البخاري ٣، مسلم ١٦٠.'],
    ['صعب', 'الأنبياء', 'كم نبيًّا ذُكر بالاسم في القرآن الكريم؟', '٢٥', '٢٠', '٣٠', '١٢٤', 'ذكر القرآن الكريم ٢٥ نبيًّا ورسولًا بأسمائهم عند جمهور العلماء.'],
    ['صعب', 'الأحاديث', 'بأي كتاب يبدأ صحيح البخاري؟', 'كتاب بدء الوحي', 'كتاب الإيمان', 'كتاب العلم', 'كتاب الطهارة', 'المصدر: صحيح البخاري، أوله «كتاب بدء الوحي».']
  ];

  let quizState = null;
  const shuffle = arr => arr.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

  function renderQuiz() {
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    app.innerHTML = `
      <h2>اختبر معلوماتك الإسلامية</h2>
      <div class="card">
        <p style="margin-top:0">أعلى نتيجة محفوظة: <b>${N(S.best || 0)}</b></p>
        <div class="row">
          <select id="quiz-level" aria-label="مستوى الأسئلة">
            <option value="">كل المستويات</option>
            <option value="سهل">سهل</option>
            <option value="متوسط">متوسط</option>
            <option value="صعب">صعب</option>
          </select>
          <button class="btn" type="button" onclick="NoorAdhkar.startQuiz()">ابدأ الاختبار</button>
        </div>
      </div>
      <div id="quiz-out"></div>
    `;
  }

  function startQuiz() {
    const lv = document.getElementById('quiz-level')?.value || '';
    quizState = {
      q: shuffle(QUIZ_BANK.filter(x => !lv || x[0] === lv)),
      i: 0,
      p: 0
    };
    nextQuestion();
  }

  function nextQuestion() {
    const out = document.getElementById('quiz-out');
    if (!out || !quizState) return;
    const { S, sv, N } = window.NoorApp;
    if (quizState.i >= quizState.q.length) {
      S.best = Math.max(S.best || 0, quizState.p);
      sv();
      out.innerHTML = `
        <div class="card hero">
          <h3 style="margin-top:0;color:#f4d97a">انتهى الاختبار! نتيجتك: ${N(quizState.p)} نقطة</h3>
          <div>أعلى نتيجة: ${N(S.best)}</div>
          <button class="btn btn-gold" type="button" style="margin-top:12px" onclick="NoorAdhkar.startQuiz()">إعادة الاختبار</button>
        </div>`;
      return;
    }
    const x = quizState.q[quizState.i];
    const opts = shuffle(x.slice(3, 7));
    out.innerHTML = `
      <div class="card">
        <div class="mut">${x[1]} · ${x[0]} · سؤال ${N(quizState.i + 1)}/${N(quizState.q.length)} · النقاط: ${N(quizState.p)}</div>
        <div style="font-size:1.2rem;font-weight:700;margin:10px 0">${x[2]}</div>
        <div style="display:grid;gap:8px">
          ${opts.map(opt => `<button class="btn btn-outline" style="width:100%;justify-content:flex-start" data-correct="${opt === x[3] ? 1 : 0}" onclick="NoorAdhkar.answerQuiz(this)">${opt}</button>`).join('')}
        </div>
        <div id="quiz-ex" style="margin-top:10px"></div>
      </div>`;
  }

  function answerQuiz(btn) {
    const x = quizState.q[quizState.i];
    document.querySelectorAll('#quiz-out [data-correct]').forEach(el => {
      el.disabled = true;
      if (el.dataset.correct === '1') {
        el.style.background = '#1d6b47';
        el.style.color = '#ffffff';
      } else if (el === btn) {
        el.style.background = '#a22929';
        el.style.color = '#ffffff';
      }
    });
    const ok = btn.dataset.correct === '1';
    if (ok) quizState.p += { سهل: 1, متوسط: 2, صعب: 3 }[x[0]];
    document.getElementById('quiz-ex').innerHTML = `
      <p style="font-weight:700">${ok ? '✅ إجابة صحيحة' : '❌ الإجابة الصحيحة: ' + x[3]}</p>
      <p class="mut">${x[7]}</p>
      <button class="btn" type="button" onclick="NoorAdhkar.advanceQuiz()">السؤال التالي ←</button>
    `;
  }

  function advanceQuiz() {
    quizState.i++;
    nextQuestion();
  }

  window.NoorAdhkar = {
    loadAdhkar,
    loadNames,
    getDailyDhikr,
    renderAdhkar,
    renderDuas,
    renderCategory,
    searchInline,
    incDhikr,
    resetDhikr,
    copyDhikr,
    shareDhikr,
    renderTasbeeh,
    tapTasbeeh,
    renderNames,
    filterNames,
    renderSeerah,
    renderQuiz,
    startQuiz,
    answerQuiz,
    advanceQuiz
  };
})();
