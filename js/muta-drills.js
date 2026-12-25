(() => {
  'use strict';

  // تدريبات المتشابهات + اختبارات الاسترجاع المتنوعة والإخفاء التدريجي
  // والامتحان الهادئ (بداية عشوائية، تلميح أول حرف مسجل كاستعانة،
  // ومقارنة بآخر مرة في نفس المقطع من سجل الجلسات الحالي).
  // كلها محلية دون إنترنت ودون ميكروفون: النص من data/quran.json كما
  // تمرّره الصفحة (نفس عرض التطبيق)، والمتشابهات من
  // data/mutashabihat.json، والأولوية لمواضع أخطاء المستخدم ومواضعه
  // المستحقة في الخطة. الخطأ يُغذّي NoorPlan فورًا (مستحق قريبًا)،
  // والجلسة تُسجَّل في NoorTasmieStore عند الإنهاء. لا حسابات ولا تتبع.

  const TOTAL_Q = 10;
  const POINTS = 10;       // نقاط السؤال قبل خصم التلميحات
  const HINT_COST = 3;     // خصم تلميح الاختيار من متعدد
  const BLANK_HINT_COST = 2; // خصم كشف كلمة في الفراغ/الإخفاء

  let mutaPromise = null;
  function loadMuta() {
    if (!mutaPromise) {
      mutaPromise = fetch('./data/mutashabihat.json')
        .then(r => (r.ok ? r.json() : {}))
        .catch(() => ({}));
    }
    return mutaPromise;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function arN(v) { return String(v); }
  function shuffle(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // تطبيع للمقارنة فقط (إيجاد كلمة الفرق) — العرض دائمًا بالنص الأصلي.
  function normWord(w) {
    return String(w || '')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي').replace(/ة/g, 'ه');
  }

  // فرق كلمات بمحاذاة LCS على الصور المطبّعة؛ تُرجع فهارس الكلمات
  // المختلفة في كل طرف (للتظليل بعد المحاولة ولأسئلة كلمة الفرق).
  function diffWords(aWords, bWords) {
    const a = aWords.map(normWord), b = bWords.map(normWord);
    const n = a.length, m = b.length;
    const dp = [];
    for (let i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const diffA = [], diffB = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { diffA.push(i); i++; }
      else { diffB.push(j); j++; }
    }
    while (i < n) { diffA.push(i); i++; }
    while (j < m) { diffB.push(j); j++; }
    return { diffA: diffA, diffB: diffB };
  }

  function parseRef(ref) {
    const mm = String(ref || '').trim().match(/^(\d+):(\d+)(?:-(\d+))?$/);
    if (!mm) return null;
    return { surah: Number(mm[1]), from: Number(mm[2]), to: mm[3] ? Number(mm[3]) : Number(mm[2]) };
  }

  // سياق الصفحة: ayahs = كل الآيات [{surah,surahName,ayah,page,text,words}]
  function makeCtx(ctx) {
    const ayahs = (ctx && ctx.ayahs) || [];
    const byKey = {};
    const surahNames = {};
    const pageStarts = {};
    ayahs.forEach((a, i) => {
      byKey[a.surah + ':' + a.ayah] = a;
      surahNames[a.surah] = a.surahName;
      const prev = ayahs[i - 1];
      if (a.page && (!prev || prev.page !== a.page)) {
        pageStarts[a.surah + ':' + a.ayah] = true;
      }
    });
    return {
      ayahs: ayahs,
      byKey: byKey,
      surahNames: surahNames,
      pageStarts: pageStarts,
      scopeAyahs: (ctx && typeof ctx.scopeAyahs === 'function')
        ? ctx.scopeAyahs : function () { return ayahs; },
      onDone: (ctx && ctx.onDone) || function () {}
    };
  }

  // أوزان الضعف/الاستحقاق لكل آية: أخطاء متكررة فعّالة (بلا المعترَض
  // عليه) + وحدات خطة مستحقة/متأخرة + مدى جلسات سابقة (محفوظ).
  function weaknessWeights(C) {
    const w = {};
    function add(surah, ayah, v) {
      const k = surah + ':' + ayah;
      if (C.byKey[k]) w[k] = (w[k] || 0) + v;
    }
    try {
      const store = window.NoorTasmieStore;
      if (store) {
        const stats = store.read();
        Object.keys(stats.recurring || {}).forEach(k => {
          const r = stats.recurring[k];
          const eff = store.effectiveCount ? store.effectiveCount(r)
            : Math.max(0, (r.count || 0) - (r.disputedCount || 0));
          if (eff > 0) add(r.surah, r.ayah, 2 + eff * 2 - (r.suspectedCount ? 1 : 0));
        });
        (stats.sessions || []).slice(0, 30).forEach(s => {
          if (s.kind === 'muta-drill' || s.kind === 'retrieval') return;
          for (let a = s.fromAyah; a <= Math.min(s.toAyah, s.fromAyah + 40); a++) {
            add(s.surah, a, 1);
          }
        });
      }
    } catch (e) {}
    try {
      const plan = window.NoorPlan;
      if (plan && plan.read) {
        const today = new Date().toISOString().slice(0, 10);
        (plan.read().units || []).forEach(u => {
          const due = u.dueAt && u.dueAt <= today;
          const v = (due ? 3 : 1) + Math.min(4, u.mistakeCount || 0);
          for (let a = u.fromAyah; a <= u.toAyah; a++) add(u.surah, a, v);
        });
      }
    } catch (e) {}
    return w;
  }

  function weightedPick(items, weightOf, count) {
    const pool = items.slice();
    const out = [];
    while (pool.length && out.length < count) {
      let total = 0;
      const ws = pool.map(it => {
        const v = Math.max(0.05, weightOf(it) || 0);
        total += v;
        return v;
      });
      let r = Math.random() * total;
      let idx = 0;
      while (idx < pool.length - 1 && r > ws[idx]) { r -= ws[idx]; idx++; }
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  function feedPlan(items, source) {
    try {
      if (window.NoorPlan && window.NoorPlan.noteMistakes && items.length) {
        window.NoorPlan.noteMistakes(items, { source: source });
      }
    } catch (e) {}
    try {
      if (window.NoorErrorClosure && items.length) {
        window.NoorErrorClosure.noteMistakes(items);
      }
    } catch (e) {}
  }
  function record(kind, entry) {
    try {
      if (window.NoorTasmieStore) {
        entry.kind = kind;
        entry.id = kind + '-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
        window.NoorTasmieStore.recordSession(entry);
      }
    } catch (e) {}
  }

  // خيارات بلا تكرار نصي (المتشابهات قد تتطابق نهاياتها حرفيًا):
  // الصحيح يبقى، والمكرر يُحذف، وإن نقصت عن ٢ يُستبدل السؤال.
  function uniqOptions(options) {
    const seen = {};
    const out = [];
    options.slice().sort((x, y) => (y.correct ? 1 : 0) - (x.correct ? 1 : 0))
      .forEach(o => {
        if (!o || seen[o.text]) return;
        seen[o.text] = true;
        out.push(o);
      });
    return shuffle(out);
  }

  function sideOf(C, ref) {
    const p = parseRef(ref);
    if (!p) return null;
    const words = [];
    let page = null;
    for (let a = p.from; a <= p.to; a++) {
      const obj = C.byKey[p.surah + ':' + a];
      if (!obj) return null;
      if (page === null) page = obj.page || null;
      obj.words.forEach(w => words.push(w));
    }
    if (!words.length) return null;
    return {
      ref: p.surah + ':' + p.from + (p.to > p.from ? '-' + p.to : ''),
      surah: p.surah, from: p.from, to: p.to,
      surahName: C.surahNames[p.surah] || ('سورة ' + p.surah),
      page: page, words: words
    };
  }
  function sideLabel(side) {
    return side.surahName + ' · ' +
      (side.to > side.from ? 'الآيات ' + arN(side.from) + '–' + arN(side.to)
        : 'الآية ' + arN(side.from)) +
      (side.page ? ' · صفحة ' + arN(side.page) : '');
  }
  function sideHtml(side, diffIdx, blankIdx) {
    const diff = {};
    (diffIdx || []).forEach(i => { diff[i] = true; });
    return '<div class="q-ayah" translate="no">' + side.words.map((w, i) => {
      if (blankIdx && blankIdx.indexOf(i) !== -1) {
        return '<span class="q-word blank">…………</span>';
      }
      return diff[i] ? '<span class="diff-hl">' + esc(w) + '</span>' : esc(w);
    }).join(' ') + '</div>';
  }

  /* ================= تدريبات المتشابهات ================= */
  function mountMuta(container, rawCtx) {
    const C = makeCtx(rawCtx);
    const S = {
      groups: [], i: 0, answered: 0, startedAt: Date.now(),
      textRight: 0, textTotal: 0, surahRight: 0, surahTotal: 0,
      wrongItems: [], source: 'mine'
    };
    container.innerHTML = '<div class="card">جاري تجهيز المتشابهات…</div>';

    loadMuta().then(mutaRaw => {
      const mutaByAyah = {};
      Object.keys(mutaRaw || {}).forEach(k => {
        const p = parseRef(k);
        const refs = Array.isArray(mutaRaw[k]) ? mutaRaw[k] : [];
        if (!p || !refs.length) return;
        for (let a = p.from; a <= p.to; a++) {
          const ak = p.surah + ':' + a;
          if (!mutaByAyah[ak]) mutaByAyah[ak] = [];
          refs.forEach(r => { if (mutaByAyah[ak].indexOf(r) === -1) mutaByAyah[ak].push(r); });
        }
      });

      function groupsFrom(candidateKeys, weights) {
        const seen = {};
        const groups = [];
        candidateKeys.forEach(key => {
          (mutaByAyah[key] || []).forEach(ref => {
            const a = sideOf(C, key);
            const b = sideOf(C, ref);
            if (!a || !b || a.ref === b.ref) return;
            const pairKey = [a.ref, b.ref].sort().join('|');
            if (seen[pairKey]) return;
            seen[pairKey] = true;
            const d = diffWords(a.words, b.words);
            groups.push({
              a: a, b: b, diffA: d.diffA, diffB: d.diffB,
              weight: (weights[key] || 0) + (weights[b.surah + ':' + b.from] || 0)
            });
          });
        });
        return groups;
      }

      function myGroups() {
        const weights = weaknessWeights(C);
        const keys = Object.keys(weights).filter(k => weights[k] > 1 && mutaByAyah[k]);
        return groupsFrom(keys, weights);
      }
      function rangeGroups(surah, from, to) {
        const keys = [];
        for (let a = from; a <= to; a++) {
          if (mutaByAyah[surah + ':' + a]) keys.push(surah + ':' + a);
        }
        return groupsFrom(keys, weaknessWeights(C));
      }

      function startScreen(note) {
        const mine = myGroups();
        const surahOpts = Object.keys(C.surahNames).map(n =>
          '<option value="' + n + '">' + esc(C.surahNames[n]) + '</option>').join('');
        container.innerHTML =
          '<div class="card">' +
            '<h2 style="margin:0 0 6px;font-size:1.15rem">تدريبات المتشابهات</h2>' +
            '<p class="mut" style="margin:0 0 8px">مواضع تتشابه صياغتها وتتلخبط في الحفظ. ' +
            'الأسئلة: أكمل الموضعين، كلمة الفرق، أي سورة/صفحة، اختر إكمال نظيره. ' +
            'نتيجة النص ونتيجة السورة/الصفحة منفصلتان، والخطأ يُجدوَل للمراجعة قريبًا.</p>' +
            (note ? '<div class="rev-row" style="margin:8px 0">' + esc(note) + '</div>' : '') +
            (mine.length
              ? '<p style="margin:8px 0">من أخطائك ومواضعك المستحقة: <b>' + arN(mine.length) + '</b> مجموعة متشابهات جاهزة.</p>' +
                '<div class="actions-row"><button class="btn btn-gold" type="button" id="muta-start-mine">ابدأ من مواضعي</button></div>'
              : '<div class="rev-row" style="margin:8px 0">لا مواضع أخطاء أو استحقاق لها متشابهات بعد — سمّع أولًا، أو تدرّب من مدى تختاره:</div>') +
            '<div class="sec-head" style="margin-top:14px">أو من مدى أختاره</div>' +
            '<div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px">' +
              '<select id="muta-surah" aria-label="السورة">' + surahOpts + '</select>' +
              '<input id="muta-from" type="number" min="1" value="1" aria-label="من آية" style="min-height:46px;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);padding:6px 10px;font-family:inherit">' +
              '<input id="muta-to" type="number" min="1" value="10" aria-label="إلى آية" style="min-height:46px;border:1px solid var(--border);border-radius:12px;background:var(--surface);color:var(--text);padding:6px 10px;font-family:inherit">' +
            '</div>' +
            '<div class="actions-row"><button class="btn btn-outline" type="button" id="muta-start-range">ابدأ من هذا المدى</button></div>' +
          '</div>';
        const mineBtn = container.querySelector('#muta-start-mine');
        if (mineBtn) mineBtn.addEventListener('click', () => begin(mine, 'mine'));
        container.querySelector('#muta-start-range').addEventListener('click', () => {
          const surah = Number(container.querySelector('#muta-surah').value) || 1;
          let from = Math.max(1, Number(container.querySelector('#muta-from').value) || 1);
          let to = Math.max(from, Number(container.querySelector('#muta-to').value) || from);
          const maxA = C.ayahs.filter(a => a.surah === surah).length || to;
          from = Math.min(from, maxA); to = Math.min(to, maxA);
          const groups = rangeGroups(surah, from, to);
          if (!groups.length) {
            startScreen('لا متشابهات مسجلة في هذا المدى — جرّب مدى أوسع أو سورة أخرى.');
            return;
          }
          begin(groups, 'range');
        });
      }

      function begin(groups, source) {
        S.source = source;
        S.groups = weightedPick(groups, g => 1 + g.weight, Math.min(TOTAL_Q, groups.length));
        S.i = 0; S.answered = 0; S.startedAt = Date.now();
        S.textRight = 0; S.textTotal = 0; S.surahRight = 0; S.surahTotal = 0;
        S.wrongItems = [];
        renderQ();
      }

      const TYPES = ['complete-both', 'diff-word', 'which-surah', 'complete-counterpart'];
      const TYPE_AR = {
        'complete-both': 'أكمل الموضعين',
        'diff-word': 'كلمة الفرق',
        'which-surah': 'أي سورة/صفحة؟',
        'complete-counterpart': 'اختر إكمال نظيره'
      };

      function buildQuestion(g, type) {
        const hasDiff = g.diffA.length && g.diffB.length &&
          g.a.words[g.diffA[0]] !== g.b.words[g.diffB[0]];
        if (!hasDiff && (type === 'complete-both' || type === 'diff-word')) type = 'which-surah';
        if (type === 'complete-counterpart') {
          const cutA0 = Math.max(2, Math.floor(g.a.words.length / 2));
          const cutB0 = Math.max(2, Math.floor(g.b.words.length / 2));
          if (g.a.words.slice(cutA0).join(' ') === g.b.words.slice(cutB0).join(' ')) {
            type = hasDiff ? 'diff-word' : 'which-surah';
          }
        }
        if (type === 'complete-both') {
          const ia = g.diffA[0], ib = g.diffB[0];
          return {
            type: type, scoreKind: 'text',
            prompt: '<p class="mut" style="margin:0 0 6px">الكلمة الناقصة في الموضع الأول (' + esc(sideLabel(g.a)) + '):</p>' +
              sideHtml(g.a, null, [ia]) +
              '<p class="mut" style="margin:10px 0 6px">ونظيره (' + esc(sideLabel(g.b)) + '):</p>' +
              sideHtml(g.b, null, [ib]),
            options: uniqOptions([
              { text: g.a.words[ia], correct: true },
              { text: g.b.words[ib], correct: false },
              { text: pick(g.a.words.filter((w, i) => i !== ia)) || g.b.words[ib], correct: false }
            ])
          };
        }
        if (type === 'diff-word') {
          const ia = g.diffA[0], ib = g.diffB[0];
          return {
            type: type, scoreKind: 'text',
            prompt: '<p class="mut" style="margin:0 0 6px">' + esc(sideLabel(g.a)) + ':</p>' +
              sideHtml(g.a, null, [ia]) +
              '<p class="mut" style="margin:10px 0 6px">ونظيره كاملًا (' + esc(sideLabel(g.b)) + '):</p>' +
              sideHtml(g.b, g.diffB, null) +
              '<p style="margin:10px 0 0"><b>ما كلمة الفرق في الموضع الأول؟</b></p>',
            options: uniqOptions([
              { text: g.a.words[ia], correct: true },
              { text: g.b.words[ib], correct: false },
              { text: pick(g.b.words.filter((w, i) => i !== ib)) || g.a.words[ia], correct: false }
            ])
          };
        }
        if (type === 'which-surah') {
          const askPage = g.a.page && g.b.page && g.a.page !== g.b.page && Math.random() < 0.5;
          if (askPage) {
            const opts = [g.a.page, g.b.page];
            while (opts.length < 3) {
              const p = Math.max(1, Math.min(604, g.a.page + pick([-7, -3, 3, 7, 12])));
              if (opts.indexOf(p) === -1) opts.push(p);
            }
            return {
              type: type, scoreKind: 'surah',
              prompt: sideHtml(g.a, null, null) +
                '<p style="margin:10px 0 0"><b>في أي صفحة هذا الموضع؟</b> (نظيره في صفحة ' + arN(g.b.page) + ')</p>',
              options: uniqOptions(opts.map(p => ({ text: 'صفحة ' + arN(p), correct: p === g.a.page })))
            };
          }
          const names = g.a.surahName === g.b.surahName ? [g.a.surahName] : [g.a.surahName, g.b.surahName];
          let guard = 0;
          while (names.length < 3 && guard++ < 50) {
            const n = C.surahNames[1 + Math.floor(Math.random() * 114)];
            if (n && names.indexOf(n) === -1) names.push(n);
          }
          return {
            type: type, scoreKind: 'surah',
            prompt: sideHtml(g.a, null, null) +
              '<p style="margin:10px 0 0"><b>من أي سورة هذا الموضع؟</b></p>',
            options: uniqOptions(names.map(n => ({ text: n, correct: n === g.a.surahName })))
          };
        }
        // complete-counterpart: بداية الموضع الأول، واختر إكماله لا إكمال نظيره
        const cutA = Math.max(2, Math.floor(g.a.words.length / 2));
        const cutB = Math.max(2, Math.floor(g.b.words.length / 2));
        const endA = g.a.words.slice(cutA).join(' ');
        const endB = g.b.words.slice(cutB).join(' ');
        const other = pick(C.ayahs.filter(x => x.words.length >= 5));
        const endOther = other ? other.words.slice(Math.floor(other.words.length / 2)).join(' ') : endB;
        return {
          type: type, scoreKind: 'text',
          prompt: '<p class="mut" style="margin:0 0 6px">' + esc(sideLabel(g.a)) + ' — أكمل:</p>' +
            '<div class="q-ayah" translate="no">' + esc(g.a.words.slice(0, cutA).join(' ')) +
            ' <span class="q-word blank">…………</span></div>',
          options: uniqOptions([
            { text: endA, correct: true },
            { text: endB, correct: false },
            { text: endOther, correct: false }
          ])
        };
      }

      function renderQ() {
        const g = S.groups[S.i];
        if (!g) return finish();
        const type = TYPES[S.i % TYPES.length];
        const q = buildQuestion(g, type);
        S.current = q;
        container.innerHTML =
          '<div class="card">' +
            '<div class="q-head"><span>سؤال ' + arN(S.i + 1) + ' من ' + arN(S.groups.length) +
            ' · ' + TYPE_AR[q.type] + '</span>' +
            '<span>نص ' + arN(S.textRight) + '/' + arN(S.textTotal) +
            ' · سورة/صفحة ' + arN(S.surahRight) + '/' + arN(S.surahTotal) + '</span></div>' +
            '<div style="margin-top:12px">' + q.prompt + '</div>' +
            '<div id="muta-opts">' + q.options.map((o, k) =>
              '<button class="opt" type="button" data-k="' + k + '">' + esc(o.text) + '</button>').join('') +
            '</div><div id="muta-feedback"></div>' +
          '</div>';
        container.querySelectorAll('#muta-opts .opt').forEach(btn => {
          btn.addEventListener('click', () => answer(Number(btn.dataset.k)));
        });
      }

      function answer(k) {
        const g = S.groups[S.i];
        const q = S.current;
        if (!g || !q || q.answered) return;
        q.answered = true;
        const ok = Boolean(q.options[k] && q.options[k].correct);
        S.answered++;
        if (q.scoreKind === 'text') { S.textTotal++; if (ok) S.textRight++; }
        else { S.surahTotal++; if (ok) S.surahRight++; }
        container.querySelectorAll('#muta-opts .opt').forEach(btn => {
          btn.disabled = true;
          if (q.options[Number(btn.dataset.k)].correct) btn.classList.add('correct');
          else if (Number(btn.dataset.k) === k) btn.classList.add('wrong');
        });
        if (!ok) {
          // الخطأ يجدول المجموعة كلها قريبًا (الموضعان معًا).
          const items = [
            { surah: g.a.surah, ayah: g.a.from, word: (g.diffA[0] || 0) + 1, surahName: g.a.surahName, wordText: g.a.words[g.diffA[0]] || '', label: 'متشابهات: ' + TYPE_AR[q.type] },
            { surah: g.b.surah, ayah: g.b.from, word: (g.diffB[0] || 0) + 1, surahName: g.b.surahName, wordText: g.b.words[g.diffB[0]] || '', label: 'متشابهات: نظير موضع أخطأت فيه' }
          ];
          S.wrongItems = S.wrongItems.concat(items);
          feedPlan(items, 'muta-drill');
        }
        const fb = container.querySelector('#muta-feedback');
        fb.innerHTML =
          '<div class="rev-row" style="margin-top:12px"><b>' + (ok ? '✓ صح' : '✗ غلط — قارن الموضعين:') + '</b>' +
          '<div class="muta-cols">' +
            '<div class="muta-col"><div class="mut" style="font-size:0.82rem;margin-bottom:6px">' + esc(sideLabel(g.a)) + '</div>' +
              sideHtml(g.a, g.diffA, null) + '</div>' +
            '<div class="muta-col"><div class="mut" style="font-size:0.82rem;margin-bottom:6px">' + esc(sideLabel(g.b)) + '</div>' +
              sideHtml(g.b, g.diffB, null) + '</div>' +
          '</div>' +
          '<div class="mut" style="margin-top:8px;font-size:0.84rem">كلمات الفرق مظللة بالأصفر.' +
          (ok ? '' : ' جُدوِل الموضعان للمراجعة قريبًا في خطة اليوم.') + '</div></div>' +
          '<div class="actions-row"><button class="btn btn-gold" type="button" id="muta-next">' +
          (S.i + 1 < S.groups.length ? 'السؤال التالي' : 'النتيجة') + '</button></div>';
        fb.querySelector('#muta-next').addEventListener('click', () => { S.i++; renderQ(); });
      }

      function finish() {
        const textPct = S.textTotal ? Math.round((S.textRight / S.textTotal) * 100) : 0;
        const surahPct = S.surahTotal ? Math.round((S.surahRight / S.surahTotal) * 100) : 0;
        const total = S.textTotal + S.surahTotal;
        const right = S.textRight + S.surahRight;
        const pct = total ? Math.round((right / total) * 100) : 0;
        if (S.answered >= 3 && S.groups.length) {
          const first = S.groups[0].a;
          record('muta-drill', {
            surah: first.surah, surahName: first.surahName,
            surahs: Array.from(new Set(S.groups.flatMap(g => [g.a.surah, g.b.surah]))),
            rangeLabel: 'متشابهات · نص ' + textPct + '% · سورة/صفحة ' + surahPct + '%',
            fromAyah: first.from, toAyah: first.to,
            score: pct, correct: right, total: total,
            errors: S.wrongItems.length, mistakeItems: S.wrongItems
          });
        }
        container.innerHTML =
          '<div class="card summary-card">' +
            '<h2 style="margin:0 0 6px;font-size:1.15rem">نتيجة تدريبات المتشابهات</h2>' +
            '<div class="summary-kpis">' +
              '<div class="summary-kpi"><strong>' + arN(pct) + '%</strong><span>الإجمالي</span></div>' +
              '<div class="summary-kpi"><strong>' + arN(textPct) + '%</strong><span>النص (' + arN(S.textRight) + '/' + arN(S.textTotal) + ')</span></div>' +
              '<div class="summary-kpi"><strong>' + arN(surahPct) + '%</strong><span>سورة/صفحة (' + arN(S.surahRight) + '/' + arN(S.surahTotal) + ')</span></div>' +
            '</div>' +
            (S.answered < 3 ? '<p class="mut">جلسة قصيرة — لم تُحسب في السجل (الحد الأدنى ٣ أسئلة).</p>' : '') +
            '<div class="actions-row"><button class="btn btn-gold" type="button" id="muta-again">تدريب آخر</button></div>' +
          '</div>';
        container.querySelector('#muta-again').addEventListener('click', () => startScreen());
        C.onDone();
      }

      startScreen();
    });
  }

  /* ================= اختبارات الاسترجاع + الإخفاء التدريجي ================= */
  const RET_TYPES = [
    { id: 'calm-exam', label: 'امتحان هادئ' },
    { id: 'error-closure', label: 'إغلاق الأخطاء' },
    { id: 'link-drills', label: 'تدريبات الربط' },
    { id: 'mixed', label: 'متنوع (الكل)' },
    { id: 'random-complete', label: 'أكمل عشوائيًا' },
    { id: 'prev-ayah', label: 'آية سابقة' },
    { id: 'ending', label: 'خاتمة آية' },
    { id: 'page-start', label: 'بداية صفحة' },
    { id: 'fill', label: 'ملء فراغ' },
    { id: 'which-surah', label: 'أي سورة؟' },
    { id: 'gradual', label: 'إخفاء تدريجي' }
  ];

  function firstLetter(word) {
    const s = String(word || '');
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 0x0621 && c <= 0x064A) {
        let j = i + 1;
        while (j < s.length) {
          const d = s.charCodeAt(j);
          if ((d >= 0x064B && d <= 0x065F) || d === 0x0670) j++;
          else break;
        }
        return s.slice(i, j) + '…';
      }
    }
    return '…';
  }

  /* ---- امتحان هادئ: دوال نقية قابلة للاختبار ---- */
  // نسبة هادئة: آيات بلا تعثر من المقطع، والاستعانة بتلميح أول
  // حرف تنقص ١٠ نقاط وتُسجَّل — لا تمرّ صامتة ولا تُسقط الامتحان.
  function calmExamScore(total, stumbles, hintUsed) {
    const t = Math.max(1, Number(total) || 1);
    const s = Math.min(t, Math.max(0, Number(stumbles) || 0));
    const base = Math.round(((t - s) / t) * 100);
    return Math.max(0, base - (hintUsed ? 10 : 0));
  }
  // آخر امتحان هادئ في نفس المقطع بالضبط (سورة + من + إلى) من
  // سجل الجلسات الحالي — المقارنة بغير نفس المقطع غير عادلة فلا تتم.
  function previousCalmExam(sessions, surah, fromAyah, toAyah) {
    if (!Array.isArray(sessions)) return null;
    const sorted = sessions.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i];
      if (!s || s.kind !== 'retrieval') continue;
      if (String(s.rangeLabel || '').indexOf('امتحان هادئ') !== 0) continue;
      if (s.surah === surah && s.fromAyah === fromAyah && s.toAyah === toAyah) return s;
    }
    return null;
  }
  // مقطع متصل داخل سورة واحدة وداخل المدى المختار، حتى ٥ آيات.
  function calmExamPassage(byKey, scopeKeys, start, count) {
    const items = [];
    if (!start) return items;
    for (let a = start.ayah; items.length < (count || 5); a++) {
      const k = start.surah + ':' + a;
      if (scopeKeys && !scopeKeys[k]) break;
      const obj = byKey[k];
      if (!obj) break;
      items.push(obj);
    }
    return items;
  }

  function mountRetrieval(container, rawCtx) {
    const C = makeCtx(rawCtx);
    const S = {
      qs: [], i: 0, points: 0, answered: 0, hints: 0,
      wrongItems: [], mode: 'mixed', fillPct: 25
    };

    function startScreen(note) {
      container.innerHTML =
        '<div class="card">' +
          '<h2 style="margin:0 0 6px;font-size:1.15rem">اختبارات استرجاع متنوعة</h2>' +
          '<p class="mut" style="margin:0 0 8px">على مدى الاختبار المختار في الأعلى، وبأولوية لمواضع ضعفك والمستحق عليك. ' +
          'النتيجة نسبة مئوية لا رسوب بخطأ واحد، والتلميح يخصم من نقاط السؤال ويُسجَّل. ' +
          '«امتحان هادئ»: بداية عشوائية من مداك، سمّع مقطعًا كاملًا من حفظك ثم اكشف وعلّم تعثرك، ' +
          'وتلميح أول حرف يُسجَّل كاستعانة، والنتيجة تُقارن بآخر مرة في نفس المقطع.</p>' +
          (note ? '<div class="rev-row" style="margin:8px 0">' + esc(note) + '</div>' : '') +
          '<div class="sec-head" style="margin-top:10px">نوع الاختبار</div>' +
          '<div class="seg" id="ret-types" style="grid-auto-flow:row;grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">' +
            RET_TYPES.map(t =>
              '<button type="button" data-type="' + t.id + '"' +
              (S.mode === t.id ? ' class="active"' : '') + '>' + t.label + '</button>').join('') +
          '</div>' +
          '<div id="ret-fill-row" style="' + (S.mode === 'fill' || S.mode === 'mixed' ? '' : 'display:none') + '">' +
            '<div class="sec-head" style="margin-top:10px">نسبة الفراغ (لملء الفراغ)</div>' +
            '<div class="seg" id="ret-fill">' +
              [10, 25, 50].map(p =>
                '<button type="button" data-pct="' + p + '"' +
                (S.fillPct === p ? ' class="active"' : '') + '>' + arN(p) + '%</button>').join('') +
            '</div></div>' +
          '<div class="actions-row"><button class="btn btn-gold" type="button" id="ret-start">' +
          (S.mode === 'calm-exam' ? 'ابدأ الامتحان الهادئ'
            : S.mode === 'error-closure' ? 'ابدأ إغلاق الأخطاء'
            : S.mode === 'link-drills' ? 'ابدأ تدريبات الربط (حتى ٥ اليوم)'
            : 'ابدأ (' + arN(TOTAL_Q) + ' أسئلة)') +
          '</button></div>' +
        '</div>';
      container.querySelectorAll('#ret-types button').forEach(btn => {
        btn.addEventListener('click', () => {
          S.mode = btn.dataset.type;
          container.querySelectorAll('#ret-types button').forEach(x =>
            x.classList.toggle('active', x === btn));
          container.querySelector('#ret-fill-row').style.display =
            (S.mode === 'fill' || S.mode === 'mixed') ? '' : 'none';
          container.querySelector('#ret-start').textContent =
            S.mode === 'calm-exam' ? 'ابدأ الامتحان الهادئ'
              : S.mode === 'error-closure' ? 'ابدأ إغلاق الأخطاء'
              : S.mode === 'link-drills' ? 'ابدأ تدريبات الربط (حتى ٥ اليوم)'
              : 'ابدأ (' + arN(TOTAL_Q) + ' أسئلة)';
        });
      });
      container.querySelectorAll('#ret-fill button').forEach(btn => {
        btn.addEventListener('click', () => {
          S.fillPct = Number(btn.dataset.pct);
          container.querySelectorAll('#ret-fill button').forEach(x =>
            x.classList.toggle('active', x === btn));
        });
      });
      container.querySelector('#ret-start').addEventListener('click', begin);
    }

    function feasible(a, type) {
      if (!a) return false;
      if (type === 'prev-ayah') return Boolean(C.byKey[a.surah + ':' + (a.ayah - 1)]);
      if (type === 'page-start') return Boolean(C.pageStarts[a.surah + ':' + a.ayah]);
      if (type === 'ending' || type === 'random-complete') return a.words.length >= 5;
      if (type === 'fill') return a.words.length >= 4;
      return a.words.length >= 2;
    }

    function begin() {
      if (S.mode === 'calm-exam') return beginCalmExam();
      if (S.mode === 'error-closure') return beginErrorClosure();
      if (S.mode === 'link-drills') return beginLinkDrills();
      if (S.mode === 'gradual') return beginGradual();
      const weights = weaknessWeights(C);
      const scope = C.scopeAyahs();
      const types = S.mode === 'mixed'
        ? ['random-complete', 'prev-ayah', 'ending', 'page-start', 'fill', 'which-surah']
        : [S.mode];
      S.qs = [];
      const used = {};
      let guard = 0;
      while (S.qs.length < TOTAL_Q && guard++ < 60) {
        const type = types[S.qs.length % types.length];
        const pool = scope.filter(a =>
          feasible(a, type) && !used[type + ':' + a.surah + ':' + a.ayah]);
        const fallback = C.ayahs.filter(a =>
          feasible(a, type) && !used[type + ':' + a.surah + ':' + a.ayah]);
        const chosen = weightedPick(pool.length ? pool : fallback,
          a => 1 + (weights[a.surah + ':' + a.ayah] || 0), 1)[0];
        if (!chosen) continue;
        used[type + ':' + chosen.surah + ':' + chosen.ayah] = true;
        S.qs.push(buildQ(chosen, type));
      }
      if (!S.qs.length) {
        startScreen('لا آيات مناسبة لهذا النوع في المدى المختار — وسّع المدى أو غيّر النوع.');
        return;
      }
      S.i = 0; S.points = 0; S.answered = 0; S.hints = 0; S.wrongItems = [];
      renderQ();
    }

    function distractEndings(a, take) {
      const out = [];
      let guard = 0;
      while (out.length < 2 && guard++ < 80) {
        const other = pick(C.ayahs);
        if (!other || other.words.length < 5) continue;
        const txt = take(other);
        if (txt && out.indexOf(txt) === -1) out.push(txt);
      }
      while (out.length < 2) out.push('…');
      return out;
    }

    function buildQ(a, type) {
      const base = { a: a, type: type, hintUsed: false, answered: false };
      if (type === 'random-complete' || type === 'ending') {
        const cut = type === 'ending'
          ? Math.max(2, a.words.length - 4)
          : Math.max(2, Math.floor(a.words.length / 2));
        const correct = a.words.slice(cut).join(' ');
        const wrong = distractEndings(a, o =>
          o.words.slice(Math.max(2, o.words.length - (a.words.length - cut))).join(' '));
        base.prompt = '<p class="mut" style="margin:0 0 6px">' + esc(a.surahName) + ' · الآية ' + arN(a.ayah) +
          (type === 'ending' ? ' — ما خاتمتها؟' : ' — أكمل:') + '</p>' +
          '<div class="q-ayah" translate="no">' + esc(a.words.slice(0, cut).join(' ')) +
          ' <span class="q-word blank">…………</span></div>';
        base.options = uniqOptions([{ text: correct, correct: true }]
          .concat(wrong.map(t => ({ text: t, correct: false }))));
        base.hint = 'أول كلمة من الإكمال: «' + a.words[cut] + '»';
        return base;
      }
      if (type === 'prev-ayah') {
        const prev = C.byKey[a.surah + ':' + (a.ayah - 1)];
        const correct = prev.words.slice(0, 6).join(' ') + (prev.words.length > 6 ? ' …' : '');
        const next = C.byKey[a.surah + ':' + (a.ayah + 1)];
        const wrong = [];
        if (next) wrong.push(next.words.slice(0, 6).join(' ') + ' …');
        wrong.push.apply(wrong, distractEndings(a, o => o.words.slice(0, 6).join(' ') + ' …'));
        base.prompt = '<p class="mut" style="margin:0 0 6px">' + esc(a.surahName) + ' · الآية ' + arN(a.ayah) + ':</p>' +
          '<div class="q-ayah" translate="no">' + esc(a.words.join(' ')) + '</div>' +
          '<p style="margin:10px 0 0"><b>ما الآية التي قبلها؟</b></p>';
        base.options = uniqOptions([{ text: correct, correct: true }]
          .concat(wrong.slice(0, 2).map(t => ({ text: t, correct: false }))));
        base.hint = 'أول كلمة فيها: «' + prev.words[0] + '»';
        base.target = prev;
        return base;
      }
      if (type === 'page-start') {
        const correct = a.words.slice(0, 6).join(' ') + (a.words.length > 6 ? ' …' : '');
        const starts = C.ayahs.filter(x => feasible(x, 'page-start') && x.page !== a.page);
        const wrong = shuffle(starts).slice(0, 2).map(x =>
          x.words.slice(0, 6).join(' ') + ' …');
        base.prompt = '<p style="margin:0 0 6px"><b>ما أول آية في الصفحة ' + arN(a.page) + '؟</b></p>';
        base.options = uniqOptions([{ text: correct, correct: true }]
          .concat(wrong.map(t => ({ text: t, correct: false }))));
        base.hint = 'من سورة ' + a.surahName;
        return base;
      }
      if (type === 'which-surah') {
        const names = [a.surahName];
        let guard = 0;
        while (names.length < 3 && guard++ < 50) {
          const n = C.surahNames[1 + Math.floor(Math.random() * 114)];
          if (n && names.indexOf(n) === -1) names.push(n);
        }
        base.prompt = '<div class="q-ayah" translate="no">' + esc(a.words.join(' ')) + '</div>' +
          '<p style="margin:10px 0 0"><b>من أي سورة هذه الآية؟</b></p>';
        base.options = uniqOptions(names.map(n => ({ text: n, correct: n === a.surahName })));
        base.hint = 'رقمها في سورتها: ' + arN(a.ayah) + (a.page ? ' · صفحة ' + arN(a.page) : '');
        return base;
      }
      // fill: فراغات بنسبة مختارة، كشف تدريجي وتقييم ذاتي
      const n = a.words.length;
      const blankCount = Math.max(1, Math.round(n * S.fillPct / 100));
      const idxs = shuffle(a.words.map((w, i) => i)).slice(0, blankCount)
        .sort((x, y) => x - y);
      base.blanks = idxs;
      base.revealedBlanks = 0;
      base.hintBlanks = 0; // كلمات كُشفت بتلميح مدفوع فقط
      base.selfGrade = true;
      base.prompt = '<p class="mut" style="margin:0 0 6px">' + esc(a.surahName) + ' · الآية ' + arN(a.ayah) +
        ' — املأ الفراغات (' + arN(S.fillPct) + '%) من حفظك، ثم اكشف وقيّم نفسك:</p>';
      return base;
    }

    function fillHtml(q) {
      return '<div class="q-ayah" translate="no">' + q.a.words.map((w, i) => {
        const bi = q.blanks.indexOf(i);
        if (bi === -1) return esc(w);
        if (bi < q.revealedBlanks || q.answered) {
          return '<span class="diff-hl">' + esc(w) + '</span>';
        }
        return '<span class="q-word blank">…………</span>';
      }).join(' ') + '</div>';
    }

    function renderQ() {
      const q = S.qs[S.i];
      if (!q) return finish();
      const label = (RET_TYPES.filter(t => t.id === q.type)[0] || {}).label || q.type;
      container.innerHTML =
        '<div class="card">' +
          '<div class="q-head"><span>سؤال ' + arN(S.i + 1) + ' من ' + arN(S.qs.length) +
          ' · ' + label + '</span><span>النقاط ' + arN(S.points) + '/' + arN(S.answered * POINTS) +
          (S.hints ? ' · تلميحات ' + arN(S.hints) : '') + '</span></div>' +
          '<div style="margin-top:12px">' + q.prompt +
          (q.selfGrade ? '<div id="ret-fill-stage">' + fillHtml(q) + '</div>' : '') +
          '</div>' +
          (q.selfGrade
            ? '<div class="actions-row">' +
              '<button class="btn btn-outline" type="button" id="ret-hint">تلميح: اكشف كلمة (−' + arN(BLANK_HINT_COST) + ')</button>' +
              '<button class="btn btn-outline" type="button" id="ret-reveal">اكشف الكل</button></div>' +
              '<div class="actions-row" id="ret-grade" hidden>' +
              '<button class="btn btn-gold" type="button" data-ok="1">قلتها صح</button>' +
              '<button class="btn btn-outline" type="button" data-ok="0">غلطت</button></div>'
            : '<div id="ret-opts">' + q.options.map((o, k) =>
              '<button class="opt" type="button" data-k="' + k + '">' + esc(o.text) + '</button>').join('') +
              '</div><div class="actions-row">' +
              '<button class="btn btn-outline" type="button" id="ret-hint">تلميح (−' + arN(HINT_COST) + ' نقاط)</button></div>' +
              '<div id="ret-hint-box"></div>') +
          '<div id="ret-feedback"></div>' +
        '</div>';
      if (q.selfGrade) {
        container.querySelector('#ret-hint').addEventListener('click', () => {
          if (q.answered || q.revealedBlanks >= q.blanks.length) return;
          q.revealedBlanks++;
          q.hintBlanks++;
          S.hints++;
          container.querySelector('#ret-fill-stage').innerHTML = fillHtml(q);
          if (q.revealedBlanks >= q.blanks.length) showGrade(q);
        });
        container.querySelector('#ret-reveal').addEventListener('click', () => showGrade(q));
        container.querySelectorAll('#ret-grade button').forEach(btn => {
          btn.addEventListener('click', () => answerSelf(q, btn.dataset.ok === '1'));
        });
      } else {
        container.querySelectorAll('#ret-opts .opt').forEach(btn => {
          btn.addEventListener('click', () => answerMcq(q, Number(btn.dataset.k)));
        });
        container.querySelector('#ret-hint').addEventListener('click', ev => {
          if (q.answered || q.hintUsed) return;
          q.hintUsed = true;
          S.hints++;
          ev.currentTarget.disabled = true;
          container.querySelector('#ret-hint-box').innerHTML =
            '<div class="rev-row" style="margin-top:8px">تلميح: ' + esc(q.hint || '') + '</div>';
        });
      }
    }
    function showGrade(q) {
      q.revealedBlanks = q.blanks.length;
      container.querySelector('#ret-fill-stage').innerHTML = fillHtml(q);
      container.querySelector('#ret-grade').hidden = false;
    }

    function settle(q, ok, points) {
      q.answered = true;
      S.answered++;
      S.points += Math.max(0, points);
      const target = q.target || q.a;
      if (!ok) {
        const item = {
          surah: target.surah, ayah: target.ayah, word: 0,
          surahName: target.surahName, wordText: target.words[0] || '',
          label: 'استرجاع: ' + ((RET_TYPES.filter(t => t.id === q.type)[0] || {}).label || q.type)
        };
        S.wrongItems.push(item);
        feedPlan([item], 'retrieval');
      }
      const fb = container.querySelector('#ret-feedback');
      fb.innerHTML =
        '<div class="rev-row" style="margin-top:12px"><b>' + (ok ? '✓ صح' : '✗ غلط') + '</b>' +
        ' <span class="mut">+' + arN(Math.max(0, points)) + ' نقاط</span>' +
        '<div class="mut" style="font-size:0.84rem;margin:6px 0">' +
        esc(target.surahName) + ' · الآية ' + arN(target.ayah) +
        (target.page ? ' · صفحة ' + arN(target.page) : '') + '</div>' +
        '<div class="q-ayah" translate="no">' + esc(target.words.join(' ')) + '</div>' +
        (ok ? '' : '<div class="mut" style="margin-top:6px;font-size:0.84rem">جُدوِل هذا الموضع للمراجعة قريبًا.</div>') +
        '</div>' +
        '<div class="actions-row"><button class="btn btn-gold" type="button" id="ret-next">' +
        (S.i + 1 < S.qs.length ? 'السؤال التالي' : 'النتيجة') + '</button></div>';
      fb.querySelector('#ret-next').addEventListener('click', () => { S.i++; renderQ(); });
    }
    function answerMcq(q, k) {
      if (q.answered) return;
      const ok = Boolean(q.options[k] && q.options[k].correct);
      container.querySelectorAll('#ret-opts .opt').forEach(btn => {
        btn.disabled = true;
        if (q.options[Number(btn.dataset.k)].correct) btn.classList.add('correct');
        else if (Number(btn.dataset.k) === k) btn.classList.add('wrong');
      });
      settle(q, ok, ok ? POINTS - (q.hintUsed ? HINT_COST : 0) : 0);
    }
    function answerSelf(q, ok) {
      if (q.answered) return;
      // الخصم عن التلميحات المدفوعة فقط؛ «اكشف الكل» للتحقق قبل
      // التقييم الذاتي لا يخصم بذاته.
      settle(q, ok, ok ? Math.max(2, POINTS - BLANK_HINT_COST * q.hintBlanks) : 0);
    }

    /* ---- إخفاء تدريجي: كامل ← أول كلمة ← أول حرف ← مخفي ---- */
    const HIDE_LEVELS = [
      { id: 'full', label: 'كامل' },
      { id: 'first-word', label: 'أول كلمة' },
      { id: 'first-letter', label: 'أول حرف' },
      { id: 'hidden', label: 'مخفي' }
    ];
    function beginGradual() {
      const weights = weaknessWeights(C);
      const scope = C.scopeAyahs().filter(a => a.words.length >= 3);
      const pool = scope.length ? scope : C.ayahs.filter(a => a.words.length >= 3);
      const chosen = weightedPick(pool,
        a => 1 + (weights[a.surah + ':' + a.ayah] || 0), Math.min(5, pool.length));
      if (!chosen.length) {
        startScreen('لا آيات مناسبة للإخفاء التدريجي في المدى المختار.');
        return;
      }
      S.gradual = {
        level: 'first-word',
        items: chosen.map(a => ({ a: a, revealedWords: 0, hints: 0, graded: null, shown: false }))
      };
      S.points = 0; S.answered = 0; S.hints = 0; S.wrongItems = [];
      renderGradual();
    }
    function gradualAyahHtml(item) {
      const a = item.a;
      const level = S.gradual.level;
      if (item.shown || level === 'full') return esc(a.words.join(' '));
      return a.words.map((w, i) => {
        if (i < item.revealedWords) return '<span class="diff-hl">' + esc(w) + '</span>';
        if (level === 'first-word') return i === 0 ? esc(w) : '<span class="q-word blank">……</span>';
        if (level === 'first-letter') return esc(firstLetter(w));
        return '<span class="q-word blank">……</span>';
      }).join(' ');
    }
    function renderGradual() {
      const G = S.gradual;
      const done = G.items.filter(x => x.graded !== null).length;
      container.innerHTML =
        '<div class="card">' +
          '<h2 style="margin:0 0 6px;font-size:1.15rem">إخفاء تدريجي</h2>' +
          '<p class="mut" style="margin:0 0 8px">سمّع كل آية من حفظك ثم اكشفها وقيّم نفسك. ' +
          'التلميح يكشف كلمة تالية ويخصم ' + arN(BLANK_HINT_COST) + ' من نقاط الآية ويُسجَّل.</p>' +
          '<div class="seg" id="hide-levels">' + HIDE_LEVELS.map(l =>
            '<button type="button" data-level="' + l.id + '"' +
            (G.level === l.id ? ' class="active"' : '') + '>' + l.label + '</button>').join('') +
          '</div>' +
          '<div class="q-head"><span>قيّمت ' + arN(done) + ' من ' + arN(G.items.length) + '</span>' +
          '<span>النقاط ' + arN(S.points) + '/' + arN(S.answered * POINTS) + '</span></div>' +
          G.items.map((item, idx) =>
            '<div class="hide-ayah">' +
              '<div class="mut" style="font-size:0.84rem;margin-bottom:6px">' +
              esc(item.a.surahName) + ' · الآية ' + arN(item.a.ayah) +
              (item.a.page ? ' · صفحة ' + arN(item.a.page) : '') +
              (item.graded === true ? ' · <b style="color:var(--primary)">✓ صح</b>' : '') +
              (item.graded === false ? ' · <b style="color:#b3261e">✗ غلط</b>' : '') +
              '</div>' +
              '<div class="q-ayah" translate="no">' + gradualAyahHtml(item) + '</div>' +
              (item.graded === null
                ? '<div class="actions-row">' +
                  '<button class="btn btn-outline" type="button" data-act="hint" data-i="' + idx + '">تلميح: كلمة (−' + arN(BLANK_HINT_COST) + ')</button>' +
                  '<button class="btn btn-outline" type="button" data-act="reveal" data-i="' + idx + '">اكشف الآية</button>' +
                  '<button class="btn btn-gold" type="button" data-act="ok" data-i="' + idx + '">قلتها صح</button>' +
                  '<button class="btn btn-outline" type="button" data-act="bad" data-i="' + idx + '">غلطت</button>' +
                  '</div>'
                : '') +
            '</div>').join('') +
          (done === G.items.length
            ? '<div class="actions-row"><button class="btn btn-gold" type="button" id="hide-finish">النتيجة</button></div>'
            : '') +
        '</div>';
      container.querySelectorAll('#hide-levels button').forEach(btn => {
        btn.addEventListener('click', () => { G.level = btn.dataset.level; renderGradual(); });
      });
      container.querySelectorAll('[data-act]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = G.items[Number(btn.dataset.i)];
          if (!item || item.graded !== null) return;
          const act = btn.dataset.act;
          if (act === 'hint') {
            if (item.revealedWords < item.a.words.length) {
              item.revealedWords++;
              item.hints++;
              S.hints++;
            }
          } else if (act === 'reveal') {
            item.shown = true;
          } else {
            item.graded = act === 'ok';
            item.shown = true;
            S.answered++;
            if (item.graded) {
              S.points += Math.max(2, POINTS - BLANK_HINT_COST * item.hints);
            } else {
              const it = {
                surah: item.a.surah, ayah: item.a.ayah, word: 0,
                surahName: item.a.surahName, wordText: item.a.words[0] || '',
                label: 'إخفاء تدريجي'
              };
              S.wrongItems.push(it);
              feedPlan([it], 'retrieval');
            }
          }
          renderGradual();
        });
      });
      const fin = container.querySelector('#hide-finish');
      if (fin) fin.addEventListener('click', () => finish(true));
    }

    /* ---- امتحان هادئ: بداية عشوائية من المحفوظ/المدى ---- */
    function beginCalmExam() {
      const weights = weaknessWeights(C);
      const scope = C.scopeAyahs().filter(a => a.words.length >= 3);
      const poolAll = scope.length ? scope : C.ayahs.filter(a => a.words.length >= 3);
      const scopeKeys = {};
      poolAll.forEach(a => { scopeKeys[a.surah + ':' + a.ayah] = true; });
      // بداية تسمح بمقطع ٣ آيات على الأقل داخل المدى إن أمكن.
      let pool = poolAll.filter(a =>
        calmExamPassage(C.byKey, scopeKeys, a, 3).length >= 3);
      if (!pool.length) pool = poolAll;
      const start = weightedPick(pool,
        a => 1 + (weights[a.surah + ':' + a.ayah] || 0), 1)[0];
      const items = calmExamPassage(C.byKey, scopeKeys, start, 5);
      if (!items.length) {
        startScreen('لا آيات مناسبة للامتحان الهادئ في المدى المختار — وسّع المدى.');
        return;
      }
      S.exam = { items: items, hintUsed: false, revealed: false, stumbles: {}, done: false };
      S.points = 0; S.answered = 0; S.hints = 0; S.wrongItems = [];
      renderCalmExam();
    }
    function examLabel(items) {
      const first = items[0], last = items[items.length - 1];
      return esc(first.surahName) + ' · الآيات ' + arN(first.ayah) + '–' + arN(last.ayah) +
        (first.page ? ' · صفحة ' + arN(first.page) : '');
    }
    function renderCalmExam() {
      const E = S.exam;
      const first = E.items[0];
      const prompt = esc(first.words.slice(0, 3).join(' ')) + ' …';
      const hintHtml = E.hintUsed && !E.revealed
        ? '<div class="rev-row" style="margin-top:10px"><div class="mut" ' +
          'style="font-size:0.84rem;margin-bottom:6px">تلميح أول حرف من كل كلمة ' +
          '(سُجّل كاستعانة):</div>' +
          E.items.map(a =>
            '<div class="q-ayah" translate="no"><span class="mut" style="font-size:0.8rem">' +
            arN(a.ayah) + ' </span>' + esc(a.words.map(firstLetter).join(' ')) + '</div>').join('') +
          '</div>'
        : '';
      const revealHtml = E.revealed
        ? '<p class="mut" style="margin:12px 0 4px">علّم كل آية تعثرت فيها بصدق — ' +
          'التعثر يُجدول للمراجعة القريبة، وبلا تعثر لا تُعلّم شيئًا:</p>' +
          E.items.map((a, idx) => {
            const marked = Boolean(E.stumbles[idx]);
            return '<div class="hide-ayah">' +
              '<div class="mut" style="font-size:0.84rem;margin-bottom:6px">' +
              esc(a.surahName) + ' · الآية ' + arN(a.ayah) + '</div>' +
              '<div class="q-ayah" translate="no">' + esc(a.words.join(' ')) + '</div>' +
              '<div class="actions-row"><button class="btn ' +
              (marked ? '' : 'btn-outline ') + '" type="button" data-stumble="' + idx +
              '" aria-pressed="' + marked + '">' +
              (marked ? '✓ تعثرت هنا' : 'تعثرت هنا') + '</button></div></div>';
          }).join('') +
          '<div class="actions-row"><button class="btn btn-gold" type="button" ' +
          'id="exam-finish">إنهاء الامتحان</button></div>'
        : '<div class="actions-row">' +
          '<button class="btn btn-outline" type="button" id="exam-hint"' +
          (E.hintUsed ? ' disabled' : '') + '>تلميح: أول حرف من كل كلمة (يُسجَّل كاستعانة)</button>' +
          '<button class="btn btn-gold" type="button" id="exam-reveal">سمّعت — اكشف المقطع وعلّم تعثرك</button>' +
          '</div>';
      container.innerHTML =
        '<div class="card">' +
          '<h2 style="margin:0 0 6px;font-size:1.15rem">امتحان هادئ</h2>' +
          '<p class="mut" style="margin:0 0 8px">بداية عشوائية من مداك، بأولوية لمواضع ضعفك. ' +
          'سمّع المقطع كله بصوتك من حفظك انطلاقًا من أول كلمات الآية الأولى، بلا ميكروفون وبلا مؤقّت. ' +
          'الاستعانة بتلميح أول حرف تنقص ١٠ من النسبة وتُسجَّل.</p>' +
          '<div class="q-head"><span>' + examLabel(E.items) + '</span>' +
          '<span>' + arN(E.items.length) + ' آيات</span></div>' +
          '<div class="q-ayah" translate="no" style="margin-top:10px">' + prompt + '</div>' +
          hintHtml + revealHtml +
        '</div>';
      const hintBtn = container.querySelector('#exam-hint');
      if (hintBtn) hintBtn.addEventListener('click', () => {
        if (E.done || E.hintUsed || E.revealed) return;
        E.hintUsed = true;
        S.hints = 1;
        renderCalmExam();
      });
      const revealBtn = container.querySelector('#exam-reveal');
      if (revealBtn) revealBtn.addEventListener('click', () => {
        if (E.done) return;
        E.revealed = true;
        renderCalmExam();
      });
      container.querySelectorAll('[data-stumble]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (E.done) return;
          const idx = Number(btn.dataset.stumble);
          if (E.stumbles[idx]) delete E.stumbles[idx];
          else E.stumbles[idx] = true;
          renderCalmExam();
        });
      });
      const fin = container.querySelector('#exam-finish');
      if (fin) fin.addEventListener('click', finishCalmExam);
    }
    function finishCalmExam() {
      const E = S.exam;
      if (!E || E.done || !E.revealed) return;
      E.done = true;
      const items = E.items;
      const first = items[0], last = items[items.length - 1];
      const stumbleItems = items.filter((a, idx) => E.stumbles[idx]).map(a => ({
        surah: a.surah, ayah: a.ayah, word: 0,
        surahName: a.surahName, wordText: a.words[0] || '',
        label: 'امتحان هادئ'
      }));
      const stumbles = stumbleItems.length;
      const hints = E.hintUsed ? 1 : 0;
      const score = calmExamScore(items.length, stumbles, E.hintUsed);
      // المقارنة قبل التسجيل حتى لا نقارن الجلسة بنفسها.
      let prev = null;
      try {
        if (window.NoorTasmieStore) {
          prev = previousCalmExam(window.NoorTasmieStore.read().sessions,
            first.surah, first.ayah, last.ayah);
        }
      } catch (e) {}
      if (stumbleItems.length) feedPlan(stumbleItems, 'retrieval');
      record('retrieval', {
        surah: first.surah, surahName: first.surahName,
        surahs: [first.surah],
        rangeLabel: 'امتحان هادئ · ' + first.surahName + ' ' +
          first.ayah + '–' + last.ayah + ' · تلميحات ' + hints,
        fromAyah: first.ayah, toAyah: last.ayah,
        score: score, correct: items.length - stumbles, total: items.length,
        errors: stumbles, hints: hints,
        mistakeItems: stumbleItems
      });
      let compareHtml;
      if (!prev) {
        compareHtml = 'أول امتحان هادئ مسجل في هذا المقطع — المرة القادمة فيه سنقارن تعثرك واستعانتك بهذه المرة.';
      } else {
        const prevErrors = Number(prev.errors) || 0;
        const prevHints = Number(prev.hints) || 0;
        const diff = prevErrors - stumbles;
        const verdict = diff > 0
          ? 'تعثرات أقل من المرة اللي فاتت في نفس المقطع (' + arN(prevErrors) + ' ← ' + arN(stumbles) + ') — تقدّم حقيقي.'
          : diff < 0
            ? 'تعثرات أكثر من المرة اللي فاتت في نفس المقطع (' + arN(prevErrors) + ' ← ' + arN(stumbles) + ') — جُدوِلت للمراجعة القريبة بهدوء.'
            : 'نفس عدد التعثرات كالمرة اللي فاتت في نفس المقطع (' + arN(stumbles) + ').';
        compareHtml = verdict + ' الاستعانة: المرة اللي فاتت ' +
          (prevHints ? 'استعنت بتلميح أول حرف' : 'بلا استعانة') + '، والنهارده ' +
          (hints ? 'استعنت به' : 'بلا استعانة') + '.';
      }
      container.innerHTML =
        '<div class="card summary-card">' +
          '<h2 style="margin:0 0 6px;font-size:1.15rem">نتيجة الامتحان الهادئ</h2>' +
          '<p class="mut" style="margin:0 0 8px">' + examLabel(items) + '</p>' +
          '<div class="summary-kpis">' +
            '<div class="summary-kpi"><strong>' + arN(score) + '%</strong><span>النسبة الهادئة</span></div>' +
            '<div class="summary-kpi"><strong>' + arN(stumbles) + '</strong><span>آيات تعثرت فيها</span></div>' +
            '<div class="summary-kpi"><strong>' + (hints ? 'نعم' : 'لا') + '</strong><span>استعانة بأول حرف</span></div>' +
          '</div>' +
          '<p class="mut">' + esc(compareHtml) + '</p>' +
          (stumbles
            ? '<p class="mut">مواضع التعثر دخلت سجل أخطائك وجُدوِلت للمراجعة القريبة.</p>'
            : '<p class="mut">مقطع ثابت بلا تعثر — أحسنت.</p>') +
          '<div class="actions-row">' +
          '<button class="btn btn-gold" type="button" id="exam-again">امتحان هادئ آخر</button>' +
          '<button class="btn btn-outline" type="button" id="exam-back">كل الاختبارات</button></div>' +
        '</div>';
      container.querySelector('#exam-again').addEventListener('click', beginCalmExam);
      container.querySelector('#exam-back').addEventListener('click', () => startScreen());
      C.onDone();
    }


    /* ---- إغلاق الأخطاء: إثباتان مؤجلان، لا إغلاق فوري ---- */
    function beginErrorClosure() {
      const EC = window.NoorErrorClosure;
      if (!EC) { startScreen('إغلاق الأخطاء غير متاح في هذه النسخة.'); return; }
      try {
        if (window.NoorTasmieStore) EC.seedFromRecurring(window.NoorTasmieStore.read().recurring);
      } catch (e) {}
      S.closure = { items: EC.dueItems(null, 10), i: 0, revealed: false, msg: '' };
      renderErrorClosure();
    }
    function renderErrorClosure() {
      const EC = window.NoorErrorClosure;
      const st = S.closure;
      if (!st.items.length) {
        const open = EC.openItems();
        container.innerHTML = '<div class="card"><h2 style="margin:0 0 6px;font-size:1.15rem">إغلاق الأخطاء</h2>' +
          '<p class="mut">لا أخطاء مستحقة اليوم. الغلطة لا تُغلق بإجابة صح فورية؛ ' +
          'ترجع سؤالًا مؤجلًا وتحتاج إثباتين صحيحين في يومين مختلفين.</p>' +
          (open.length ? '<p class="mut">أقرب استحقاق: ' + esc(open[0].surahName || '') +
            ' · الآية ' + arN(open[0].ayah) + ' · يوم ' + esc(open[0].dueDay) + '.</p>'
            : '<p class="mut">لا أخطاء مفتوحة مسجلة — أحسنت.</p>') +
          '<div class="actions-row"><button class="btn btn-outline" type="button" id="ec-back">كل الاختبارات</button></div></div>';
        container.querySelector('#ec-back').addEventListener('click', () => startScreen());
        return;
      }
      if (st.i >= st.items.length) {
        container.innerHTML = '<div class="card summary-card"><h2 style="margin:0 0 6px;font-size:1.15rem">انتهت جولة إغلاق الأخطاء</h2>' +
          '<p class="mut">' + esc(st.msg || 'ما أثبتّه اليوم سيعود في موعده المؤجل التالي حتى يُغلق.') + '</p>' +
          '<div class="actions-row"><button class="btn btn-gold" type="button" id="ec-back">كل الاختبارات</button></div></div>';
        container.querySelector('#ec-back').addEventListener('click', () => startScreen());
        C.onDone();
        return;
      }
      const it = st.items[st.i];
      const a = C.byKey[it.surah + ':' + it.ayah];
      const prompt = a ? esc(a.words.slice(0, 3).join(' ')) + ' …' : esc(it.wordText || '');
      container.innerHTML = '<div class="card"><h2 style="margin:0 0 6px;font-size:1.15rem">إغلاق الأخطاء</h2>' +
        '<p class="mut" style="margin:0 0 8px">غلطة سابقة ترجع الآن سؤالًا مؤجلًا. سمّع الآية من حفظك ثم اكشف وقيّم بصدق. ' +
        'الإغلاق يحتاج إثباتين صحيحين مؤجلين (' + arN(it.proofs || 0) + '/2 حتى الآن).</p>' +
        '<div class="q-head"><span>' + esc(it.surahName || (a && a.surahName) || '') + ' · الآية ' + arN(it.ayah) + '</span>' +
        '<span>' + arN(st.i + 1) + ' / ' + arN(st.items.length) + '</span></div>' +
        '<div class="q-ayah" translate="no" style="margin-top:10px">' + prompt + '</div>' +
        (st.msg ? '<p class="mut">' + esc(st.msg) + '</p>' : '') +
        (st.revealed && a
          ? '<div class="hide-ayah"><div class="q-ayah" translate="no">' + esc(a.words.join(' ')) + '</div></div>' +
            '<div class="actions-row"><button class="btn btn-gold" type="button" id="ec-ok">سمّعتها صح</button>' +
            '<button class="btn btn-outline" type="button" id="ec-wrong">تعثرت فيها</button></div>'
          : '<div class="actions-row"><button class="btn btn-gold" type="button" id="ec-reveal">سمّعت — اكشف الآية</button></div>') +
        '</div>';
      const rev = container.querySelector('#ec-reveal');
      if (rev) rev.addEventListener('click', () => { st.revealed = true; renderErrorClosure(); });
      const ok = container.querySelector('#ec-ok');
      if (ok) ok.addEventListener('click', () => {
        const r = EC.grade(it.surah, it.ayah, true);
        st.msg = r.closed ? 'أُغلقت هذه الغلطة بعد إثباتين مؤجلين ✓'
          : r.counted ? 'إثبات أول مسجل — تعود بعد ٣ أيام للإثبات الثاني.'
          : 'إجابة اليوم لا تُحسب إغلاقًا؛ تعود في موعدها المؤجل.';
        st.i++; st.revealed = false; renderErrorClosure();
      });
      const wrong = container.querySelector('#ec-wrong');
      if (wrong) wrong.addEventListener('click', () => {
        EC.grade(it.surah, it.ayah, false);
        feedPlan([{ surah: it.surah, ayah: it.ayah, surahName: it.surahName, wordText: it.wordText }], 'error-closure');
        st.msg = 'أُعيد جدولتها لترجع غدًا بهدوء.';
        st.i++; st.revealed = false; renderErrorClosure();
      });
    }

    /* ---- تدريبات الربط: آخر آية ← أول التالية، سقف ٥ يوميًا ---- */
    function beginLinkDrills() {
      const EC = window.NoorErrorClosure;
      if (!EC) { startScreen('تدريبات الربط غير متاحة في هذه النسخة.'); return; }
      const done = EC.linkDoneToday();
      const left = Math.max(0, EC.LINK_DAILY_CAP - done);
      const stumbleKeys = EC.openItems().map(it => it.surah + ':' + it.ayah);
      S.link = { items: EC.buildLinkDrills(C.ayahs, stumbleKeys, left), i: 0, revealed: false, done: done };
      renderLinkDrills();
    }
    function renderLinkDrills() {
      const EC = window.NoorErrorClosure;
      const st = S.link;
      if (!st.items.length || st.i >= st.items.length) {
        container.innerHTML = '<div class="card summary-card"><h2 style="margin:0 0 6px;font-size:1.15rem">تدريبات الربط</h2>' +
          '<p class="mut">سقف اليوم المعلن: ' + arN(EC.LINK_DAILY_CAP) + ' تدريبات ربط فقط، وقد أتممت ' +
          arN(EC.linkDoneToday()) + ' اليوم. غدًا فواصل جديدة من أماكن تعثرك.</p>' +
          '<div class="actions-row"><button class="btn btn-gold" type="button" id="ld-back">كل الاختبارات</button></div></div>';
        container.querySelector('#ld-back').addEventListener('click', () => startScreen());
        return;
      }
      const seam = st.items[st.i];
      container.innerHTML = '<div class="card"><h2 style="margin:0 0 6px;font-size:1.15rem">تدريب ربط</h2>' +
        '<p class="mut" style="margin:0 0 8px">آخر آية في ' + (seam.kind === 'surah' ? 'السورة' : 'الصفحة') +
        ' ثم أول التالية — الفواصل التي يتعثر عندها الحفظ. سقف اليوم ' + arN(EC.LINK_DAILY_CAP) + '.</p>' +
        '<div class="q-head"><span>' + esc(seam.from.surahName) + ' · الآية ' + arN(seam.from.ayah) +
        ' ← ' + esc(seam.to.surahName) + ' · الآية ' + arN(seam.to.ayah) + '</span>' +
        '<span>' + arN(st.i + 1) + ' / ' + arN(st.items.length) + '</span></div>' +
        '<div class="hide-ayah"><div class="mut" style="font-size:0.84rem;margin-bottom:6px">آخر آية:</div>' +
        '<div class="q-ayah" translate="no">' + esc(seam.from.words.join(' ')) + '</div></div>' +
        (st.revealed
          ? '<div class="hide-ayah"><div class="mut" style="font-size:0.84rem;margin-bottom:6px">أول التالية:</div>' +
            '<div class="q-ayah" translate="no">' + esc(seam.to.words.join(' ')) + '</div></div>' +
            '<div class="actions-row"><button class="btn btn-gold" type="button" id="ld-ok">ربطتها صح</button>' +
            '<button class="btn btn-outline" type="button" id="ld-wrong">تعثرت عند الفاصل</button></div>'
          : '<p class="mut">سمّع أول الآية التالية من حفظك، ثم اكشفها.</p>' +
            '<div class="actions-row"><button class="btn btn-gold" type="button" id="ld-reveal">اكشف أول التالية</button></div>') +
        '</div>';
      const rev = container.querySelector('#ld-reveal');
      if (rev) rev.addEventListener('click', () => { st.revealed = true; renderLinkDrills(); });
      const next = wrong => {
        EC.noteLinkDone();
        if (wrong) feedPlan([{ surah: seam.to.surah, ayah: seam.to.ayah,
          surahName: seam.to.surahName, wordText: seam.to.words[0] || '' }], 'link-drill');
        st.i++; st.revealed = false; renderLinkDrills();
      };
      const ok = container.querySelector('#ld-ok');
      if (ok) ok.addEventListener('click', () => next(false));
      const wr = container.querySelector('#ld-wrong');
      if (wr) wr.addEventListener('click', () => next(true));
    }

    function finish(gradual) {
      const totalQ = gradual ? S.gradual.items.length : S.qs.length;
      const maxPoints = S.answered * POINTS;
      const pct = maxPoints ? Math.round((S.points / maxPoints) * 100) : 0;
      if (S.answered >= 3) {
        const items = gradual ? S.gradual.items.map(x => x.a) : S.qs.map(q => q.target || q.a);
        const first = items[0];
        record('retrieval', {
          surah: first.surah, surahName: first.surahName,
          surahs: Array.from(new Set(items.map(a => a.surah))),
          rangeLabel: (gradual ? 'إخفاء تدريجي' : 'استرجاع متنوع') +
            ' · تلميحات ' + S.hints,
          fromAyah: first.ayah, toAyah: first.ayah,
          score: pct, correct: S.points, total: maxPoints,
          errors: S.wrongItems.length, hints: S.hints,
          mistakeItems: S.wrongItems
        });
      }
      container.innerHTML =
        '<div class="card summary-card">' +
          '<h2 style="margin:0 0 6px;font-size:1.15rem">نتيجة ' +
          (gradual ? 'الإخفاء التدريجي' : 'اختبار الاسترجاع') + '</h2>' +
          '<div class="summary-kpis">' +
            '<div class="summary-kpi"><strong>' + arN(pct) + '%</strong><span>النسبة</span></div>' +
            '<div class="summary-kpi"><strong>' + arN(S.points) + '/' + arN(maxPoints) + '</strong><span>النقاط</span></div>' +
            '<div class="summary-kpi"><strong>' + arN(S.hints) + '</strong><span>تلميحات مستخدمة</span></div>' +
          '</div>' +
          '<p class="mut">أجبت عن ' + arN(S.answered) + ' من ' + arN(totalQ) +
          ' — النسبة من نقاط ما أجبت عنه، وخطأ واحد لا يُسقط الاختبار.' +
          (S.answered < 3 ? ' جلسة قصيرة لم تُحسب في السجل.' : '') + '</p>' +
          '<div class="actions-row"><button class="btn btn-gold" type="button" id="ret-again">اختبار آخر</button></div>' +
        '</div>';
      container.querySelector('#ret-again').addEventListener('click', () => startScreen());
      C.onDone();
    }

    startScreen();
  }

  window.NoorMutaDrills = { mount: mountMuta, diffWords: diffWords };
  window.NoorRetrievalTests = {
    mount: mountRetrieval,
    calmExamScore: calmExamScore,
    previousCalmExam: previousCalmExam,
    calmExamPassage: calmExamPassage,
    firstLetter: firstLetter
  };
})();
