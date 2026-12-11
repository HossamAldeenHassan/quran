(() => {
  'use strict';

  // «محاسبة النفس» — دفتر خلوة خاص بهوية نور الإسلام.
  //
  // التشفير (WebCrypto، محلي بالكامل، لا يغادر الجهاز شيء):
  // - كلمة المرور لا تُحفظ أبدًا، لا صريحة ولا في النسخة الاحتياطية.
  // - PBKDF2-SHA256 بـ 600,000 تكرار وملح عشوائي 16 بايت يشتق
  //   512 بت: النصف الأول مفتاح AES-GCM-256، والنصف الثاني
  //   «متحقِّق» (verifier) محفوظ للتمييز بين كلمة خاطئة وبيانات
  //   تالفة. تخمين كلمة المرور يكلّف المهاجم نفس اشتقاق PBKDF2
  //   سواء جرّب على المتحقق أو على النص المشفر، فلا يضعفه.
  // - كل القيود تُشفَّر دفعة واحدة AES-GCM بـ IV عشوائي جديد عند
  //   كل حفظ، وتُحفظ في localStorage ككتلة مشفرة فقط
  //   (noor_khalwa_v1). النسخة الاحتياطية تحمل الكتلة المشفرة
  //   نفسها فقط، والاستيراد يعيدها مقفلة.
  // - نسيان كلمة المرور = فقدان القيود نهائيًا؛ لا استرجاع ولا
  //   باب خلفي، ويُحذَّر من ذلك صراحة عند الإعداد.
  // - قفل تلقائي: عند إخفاء الصفحة، وعند مغادرة صفحة المحاسبة،
  //   وبعد 5 دقائق بلا تفاعل. المفتاح والقيود في الذاكرة فقط.
  // - إن غاب WebCrypto (سياق غير آمن، كفتح الموقع عبر http عادي)
  //   تُعطَّل الميزة برسالة صريحة بدل حفظ نص صريح متنكرًا كحماية.
  //
  // البصمة مؤجلة عمدًا: Capacitor الأساسي لا يوفرها، وإضافتها
  // تتطلب مكوّنًا أصليًا (native plugin) يخزّن ما يعادل كلمة
  // المرور في Keystore الجهاز مع إعدادات أندرويد إضافية؛ بلا
  // اختبار على جهاز حقيقي هذه هشاشة لا نضيفها لميزة خصوصية.
  // كلمة المرور القوية هي الحماية الحالية، والبصمة خطوة لاحقة
  // بعد اختبار جهازي موثّق.

  const LS_KEY = 'noor_khalwa_v1';
  const ITERATIONS = 600000;
  const MAX_ENTRIES = 500;
  const MAX_TEXT = 4000;
  const AUTO_LOCK_MS = 5 * 60 * 1000;
  const MOODS = ['', 'مطمئن', 'ممتن', 'متعب', 'قلق', 'حزين', 'غاضب', 'متحمس'];

  // الجلسة المفتوحة في الذاكرة فقط؛ القفل يمسحها كلها.
  let session = null; // { key, salt, iter, entries }
  let failCount = 0;
  let lockTimer = null;
  let editingId = null; // null = قائمة، 'new' = قيد جديد، غير ذلك معرّف قيد
  let searchQuery = '';
  let cryptoBusy = false; // يمنع إرسالًا مزدوجًا أثناء الاشتقاق البطيء عمدًا
  let unlockCooldownUntil = 0;

  function cryptoReady() {
    return typeof window !== 'undefined' && window.isSecureContext &&
      window.crypto && window.crypto.subtle && window.crypto.getRandomValues;
  }

  function esc(s) {
    return window.NoorSearch.escapeHtml(String(s === undefined || s === null ? '' : s));
  }

  function todayKey() {
    if (window.NoorWorship && window.NoorWorship.todayKey) return window.NoorWorship.todayKey();
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function isDateKey(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    const p = String(s).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }

  // ——— ترميز base64 ———
  function bytesToB64(bytes) {
    let bin = '';
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function isB64(s, minLen, maxLen) {
    return typeof s === 'string' && s.length >= minLen && s.length <= maxLen &&
      s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s);
  }

  // منقّح الكتلة المشفرة (من التخزين أو من نسخة مستعادة): شكل
  // صارم وأحجام محدودة، وأي خلل يعني رفض الكتلة كلها لا قبول جزء.
  function sanitizeBlob(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (raw.v !== 1) return null;
    const iter = Math.round(Number(raw.iter));
    if (!(iter >= 100000 && iter <= 2000000)) return null;
    if (!isB64(raw.salt, 24, 24)) return null;      // 16 بايت
    if (!isB64(raw.verifier, 44, 44)) return null;  // 32 بايت
    if (!isB64(raw.iv, 16, 16)) return null;        // 12 بايت
    if (!isB64(raw.ct, 24, 6000000)) return null;
    return { v: 1, iter: iter, salt: raw.salt, verifier: raw.verifier, iv: raw.iv, ct: raw.ct };
  }

  function readBlob() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return { blob: null, corrupt: false };
      const blob = sanitizeBlob(JSON.parse(raw));
      return { blob: blob, corrupt: !blob };
    } catch (e) {
      return { blob: null, corrupt: true };
    }
  }

  function writeBlob(blob) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(blob));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ——— اشتقاق وتشفير ———
  async function deriveKeyAndVerifier(passcode, saltBytes, iter) {
    const base = await window.crypto.subtle.importKey(
      'raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await window.crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iter }, base, 512));
    const key = await window.crypto.subtle.importKey(
      'raw', bits.subarray(0, 32), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return { key: key, verifier: bytesToB64(bits.subarray(32, 64)) };
  }

  function verifierMatches(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function encryptEntries(key, entries) {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(entries));
    const ct = new Uint8Array(await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain));
    return { iv: bytesToB64(iv), ct: bytesToB64(ct) };
  }

  async function decryptEntries(key, blob) {
    const plain = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(blob.iv) }, key, b64ToBytes(blob.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  // القيود بعد فك التشفير مدخل غير موثوق أيضًا (كتلة مستوردة
  // بكلمة مرورها): تُنقّح أشكالها وتُسقَف قبل أي عرض، وتُعرض
  // دائمًا مهرّبة HTML فلا حقن من نص قيد.
  function sanitizeEntries(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    raw.slice(0, MAX_ENTRIES).forEach(function (e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return;
      const text = String(e.text === undefined || e.text === null ? '' : e.text)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
        .slice(0, MAX_TEXT);
      if (!text.trim()) return;
      out.push({
        id: String(e.id || '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40) ||
          ('e' + Math.random().toString(36).slice(2, 10)),
        date: isDateKey(e.date) ? e.date : todayKey(),
        text: text,
        mood: MOODS.indexOf(e.mood) > 0 ? e.mood : '',
        tag: String(e.tag || '').replace(/[<>'"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30),
        updatedAt: /^\d{4}-\d{2}-\d{2}T/.test(String(e.updatedAt || '')) ? String(e.updatedAt).slice(0, 30) : ''
      });
    });
    out.sort(function (a, b) {
      return a.date === b.date ? (a.updatedAt < b.updatedAt ? 1 : -1) : (a.date < b.date ? 1 : -1);
    });
    return out;
  }

  async function persist() {
    if (!session) return false;
    const enc = await encryptEntries(session.key, session.entries);
    const blob = {
      v: 1, iter: session.iter, salt: session.salt,
      verifier: session.verifier, iv: enc.iv, ct: enc.ct
    };
    if (!writeBlob(blob)) {
      window.NoorApp.toast('تعذّر حفظ المحاسبة على الجهاز (مساحة ممتلئة غالبًا) — قيودك في الذاكرة فقط حتى تقفل، فحرّر مساحة واحفظ مجددًا', 8000);
      return false;
    }
    return true;
  }

  // ——— القفل ———
  function armAutoLock() {
    clearTimeout(lockTimer);
    if (!session) return;
    lockTimer = setTimeout(function () { lock(); }, AUTO_LOCK_MS);
  }

  function lock() {
    if (!session) return;
    session = null;
    editingId = null;
    searchQuery = '';
    clearTimeout(lockTimer);
    if (location.hash === '#khalwa') renderKhalwa();
  }

  function bindAutoLockOnce() {
    if (bindAutoLockOnce.done) return;
    bindAutoLockOnce.done = true;
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') lock();
    });
    window.addEventListener('hashchange', function () {
      if (location.hash !== '#khalwa') lock();
    });
    ['pointerdown', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, function () { if (session) armAutoLock(); }, { passive: true });
    });
  }

  // ——— الواجهة ———
  function passField(id, label, autocomplete) {
    return '<label class="khalwa-field"><span>' + label + '</span>' +
      '<input id="' + id + '" type="password" autocomplete="' + autocomplete + '" dir="auto"></label>';
  }

  function renderKhalwa() {
    bindAutoLockOnce();
    const app = document.getElementById('app');
    if (!cryptoReady()) {
      app.innerHTML =  '<h1 class="page-title">محاسبة النفس</h1><p class="page-lead">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك.</p>' +
        '<div class="card"><b>التشفير غير متاح في هذا السياق</b>' +
        '<p class="mut">دفتر المحاسبة يُحفظ مشفرًا فقط، وتشفير المتصفح (WebCrypto) يعمل في السياقات الآمنة: تطبيق أندرويد أو موقع https أو localhost. ' +
        'لن نحفظ قيودك نصًا صريحًا متنكرًا في صورة حماية. افتح التطبيق من رابطه الآمن لتفعيل المحاسبة.</p></div>';
      return;
    }
    const state = readBlob();
    if (state.corrupt) {
      app.innerHTML =  '<h1 class="page-title">محاسبة النفس</h1><p class="page-lead">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك.</p>' +
        '<div class="card"><b>بيانات المحاسبة المحفوظة تالفة أو غير مفهومة</b>' +
        '<p class="mut">لا يمكن فتحها ولا استرجاعها من هذه النسخة. إن كانت لديك نسخة احتياطية فيها محاسبتك المشفرة فاستوردها من الإعدادات، ' +
        'أو احذف البيانات التالفة وابدأ دفترًا جديدًا.</p>' +
        '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorKhalwa.deleteCorrupt()">حذف البيانات التالفة والبدء من جديد</button>' +
        '<button class="btn" type="button" onclick="NoorApp.go(\'settings\')">الإعدادات والاستيراد</button></div></div>';
      return;
    }
    if (!state.blob) { renderSetup(app); return; }
    if (!session) { renderUnlock(app); return; }
    renderJournal(app);
  }

  function renderSetup(app) {
    app.innerHTML =
       '<h1 class="page-title">محاسبة النفس</h1><p class="page-lead">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك.</p>' +
      '<div class="card khalwa-hero">' +
        '<b>أنشئ كلمة مرورك</b>' +
        '<p class="mut">قيودك مشفرة على جهازك فقط. <details class="inline-more"><summary>اعرف المزيد</summary>' +
        'تدخل النسخة الاحتياطية مشفرة، ولا تغادر الجهاز إلا بها.</details></p>' +
        '<p class="mut"><b>تنبيه:</b> نسيان كلمة المرور يعني فقدان القيود نهائيًا، بلا استرجاع.</p>' +
        passField('khalwa-new-pass', 'كلمة المرور (8 أحرف على الأقل، والأطول أقوى)', 'new-password') +
        passField('khalwa-new-pass2', 'أعد كتابتها للتأكيد', 'new-password') +
        '<label class="khalwa-ack"><input type="checkbox" id="khalwa-ack"> فهمت أن نسيان كلمة المرور يعني فقدان قيود المحاسبة نهائيًا</label>' +
        '<div class="actions-row"><button class="btn" id="khalwa-setup-btn" type="button" onclick="NoorKhalwa.setup()">إنشاء دفتري المشفر</button></div>' +
        '<p class="mut" style="font-size:0.82rem;margin-bottom:0">كلمة المرور هي المفتاح الوحيد حاليًا.</p>' +
      '</div>';
  }

  function renderUnlock(app) {
    app.innerHTML =
       '<h1 class="page-title">محاسبة النفس</h1><p class="page-lead">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك.</p>' +
      '<div class="card khalwa-hero">' +
        '<b>دفترك مقفل</b>' +
        '<p class="mut">أدخل كلمة المرور. يُقفل تلقائيًا عند المغادرة أو بعد 5 دقائق خمول.</p>' +
        passField('khalwa-pass', 'كلمة المرور', 'current-password') +
        '<div class="actions-row"><button class="btn" id="khalwa-unlock-btn" type="button" onclick="NoorKhalwa.unlock()">فتح الدفتر</button></div>' +
        '<p class="mut" style="font-size:0.82rem;margin-bottom:0">نسيتها؟ لا استرجاع للقيود.</p>' +
      '</div>';
    const input = document.getElementById('khalwa-pass');
    if (input) {
      input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') unlock(); });
    }
  }

  function entryCardHtml(e) {
    const meta = [e.mood, e.tag ? '#' + e.tag : ''].filter(Boolean).join(' · ');
    return '<div class="card khalwa-entry">' +
      '<div class="row"><b><bdi dir="ltr">' + esc(e.date) + '</bdi></b>' +
      (meta ? '<span class="mut">' + esc(meta) + '</span>' : '') + '</div>' +
      '<p class="khalwa-text">' + esc(e.text) + '</p>' +
      '<div class="actions-row">' +
        '<button class="btn btn-outline worship-mini" type="button" onclick="NoorKhalwa.editEntry(\'' + e.id + '\')">تعديل</button>' +
        '<button class="btn btn-outline worship-mini" type="button" onclick="NoorKhalwa.deleteEntry(\'' + e.id + '\')">حذف</button>' +
      '</div></div>';
  }

  function editorHtml(entry) {
    const moodChips = MOODS.slice(1).map(function (m) {
      const active = entry.mood === m;
      return '<button type="button" class="mood-chip' + (active ? ' active' : '') +
        '" aria-pressed="' + active + '" data-mood="' + esc(m) +
        '" onclick="NoorKhalwa.pickMood(this)">' + esc(m) + '</button>';
    }).join('');
    return '<div class="card calm-card khalwa-editor">' +
      '<b>' + (editingId === 'new' ? 'محاسبة اليوم' : 'تعديل القيد') + '</b>' +
      '<p class="mut calm-hint">ما أحسنت؟ ما قصّرت؟ ما خطوتك غدًا؟</p>' +
      '<textarea id="khalwa-text" class="athar-textarea khalwa-textarea" rows="5" maxlength="' + MAX_TEXT + '" ' +
      'placeholder="اكتب بحرية…" aria-label="نص قيد المحاسبة">' + esc(entry.text) + '</textarea>' +
      '<div class="khalwa-optional"><span class="mut">حالتي (اختياري)</span>' +
        '<div class="mood-chips" role="group" aria-label="حالتي اليوم">' + moodChips + '</div>' +
        '<input id="khalwa-mood" type="hidden" value="' + esc(entry.mood) + '">' +
        '<label class="khalwa-field khalwa-tag-field"><span>وسم (اختياري)</span>' +
        '<input id="khalwa-tag" type="text" maxlength="30" value="' + esc(entry.tag) +
        '" placeholder="مثال: صلاة، أهل، عمل"></label>' +
        '<details class="inline-more khalwa-date-more"><summary>تغيير التاريخ</summary>' +
        '<label class="khalwa-field"><span>التاريخ</span>' +
        '<input id="khalwa-date" type="date" max="' + todayKey() + '" value="' + esc(entry.date) + '"></label></details>' +
      '</div>' +
      '<div class="actions-row">' +
        '<button class="btn" type="button" onclick="NoorKhalwa.saveEntry()">حفظ مشفرًا</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorKhalwa.cancelEdit()">إلغاء</button>' +
      '</div></div>';
  }

  function renderJournal(app) {
    const q = searchQuery.trim();
    const visible = session.entries.filter(function (e) {
      return !q || e.text.indexOf(q) !== -1 || e.tag.indexOf(q) !== -1 || e.mood.indexOf(q) !== -1;
    });
    let body = '';
    if (editingId) {
      const entry = editingId === 'new'
        ? { date: todayKey(), text: '', mood: '', tag: '' }
        : session.entries.filter(function (e) { return e.id === editingId; })[0];
      body = entry ? editorHtml(entry) : '';
      if (!entry) editingId = null;
    }
    if (!editingId) {
      body =
        '<div class="card"><div class="row"><b>قيودي (' + window.NoorApp.N(session.entries.length) + ')</b>' +
        '<span class="actions-row" style="margin-top:0">' +
          '<button class="btn hm-sm-btn" type="button" onclick="NoorKhalwa.newEntry()">قيد جديد</button>' +
          '<button class="btn btn-outline hm-sm-btn" type="button" onclick="NoorKhalwa.lockNow()">اقفل الآن</button>' +
        '</span></div>' +
        '<input id="khalwa-search" type="search" placeholder="ابحث في قيودك أو وسومك…" aria-label="بحث في قيود المحاسبة" ' +
        'value="' + esc(searchQuery) + '" oninput="NoorKhalwa.setSearch(this.value)">' +
        '<p class="mut calm-hint">يُقفل تلقائيًا عند المغادرة أو الخمول.</p></div>' +
        (visible.length
          ? visible.map(entryCardHtml).join('')
          : '<div class="card mut">' + (q ? 'لا قيود مطابقة لبحثك.' : 'لا قيود بعد — ابدأ أول محاسبة اليوم.') + '</div>') +
        '<details class="card calm-disclosure"><summary>إعدادات الدفتر</summary>' +
          '<p class="mut calm-hint">تغيير كلمة المرور يعيد تشفير قيودك.</p>' +
          passField('khalwa-cur-pass', 'كلمة المرور الحالية', 'current-password') +
          passField('khalwa-chg-pass', 'كلمة المرور الجديدة (8 أحرف على الأقل)', 'new-password') +
          passField('khalwa-chg-pass2', 'أعد كتابة الجديدة', 'new-password') +
          '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorKhalwa.changePasscode()">تغيير كلمة المرور</button></div>' +
          '<hr class="khalwa-hr">' +
          '<p class="mut calm-hint">حذف نهائي من هذا الجهاز فقط.</p>' +
          passField('khalwa-del-pass', 'أدخل كلمة المرور لتأكيد الحذف', 'current-password') +
          '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorKhalwa.deleteJournal()">حذف دفتر المحاسبة نهائيًا</button></div>' +
        '</details>';
    }
    app.innerHTML =  '<h1 class="page-title">محاسبة النفس</h1><p class="page-lead">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك.</p>' + body;
  }

  function settingsCardHtml() {
    const state = readBlob();
    const status = !cryptoReady() ? 'التشفير غير متاح في هذا السياق الآمن'
      : state.corrupt ? 'بيانات محفوظة تالفة — افتح الصفحة للتعامل معها'
      : !state.blob ? 'غير مفعّلة بعد'
      : session ? 'مفتوحة الآن (تُقفل تلقائيًا)' : 'مفعّلة ومقفلة';
    return '<div class="card">' +
      '<b>' + window.NoorApp.icon('lock', 18) + ' محاسبة النفس (دفتر مشفر)</b>' +
      '<p class="mut">مساحة خاصة مشفرة تكتب فيها محاسبتك لنفسك كل يوم، لا يراها غيرك. الحالة: ' + status + '.</p>' +
      '<div class="actions-row"><button class="btn btn-outline" type="button" onclick="NoorApp.go(\'khalwa\')">فتح محاسبة النفس</button>' +
      '<button class="btn btn-outline" type="button" onclick="NoorApp.go(\'worship\')">يومي: الصلوات والأهداف</button></div></div>';
  }

  // ——— أفعال ———
  function fieldValue(id) {
    const el = document.getElementById(id);
    return el ? el.value : '';
  }

  function busy(btnId, on) {
    const btn = document.getElementById(btnId);
    if (btn) btn.disabled = on;
  }

  async function setup() {
    if (cryptoBusy) return;
    const pass = fieldValue('khalwa-new-pass');
    const pass2 = fieldValue('khalwa-new-pass2');
    const ack = document.getElementById('khalwa-ack');
    if (pass.length < 8) { window.NoorApp.toast('كلمة المرور 8 أحرف على الأقل — والأطول أقوى بكثير'); return; }
    if (pass !== pass2) { window.NoorApp.toast('كلمتا المرور غير متطابقتين'); return; }
    if (!ack || !ack.checked) { window.NoorApp.toast('أكّد أولًا أنك فهمت أن النسيان يعني فقدان القيود نهائيًا'); return; }
    cryptoBusy = true;
    busy('khalwa-setup-btn', true);
    try {
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const derived = await deriveKeyAndVerifier(pass, salt, ITERATIONS);
      session = {
        key: derived.key, verifier: derived.verifier,
        salt: bytesToB64(salt), iter: ITERATIONS, entries: []
      };
      if (!(await persist())) { session = null; renderKhalwa(); return; }
      failCount = 0;
      armAutoLock();
      window.NoorApp.toast('أُنشئ دفتر محاسبتك المشفر ✓ احفظ كلمة المرور في ذاكرتك');
      renderKhalwa();
    } catch (e) {
      session = null;
      window.NoorApp.toast('تعذّر إنشاء الدفتر في هذا المتصفح');
      renderKhalwa();
    } finally {
      cryptoBusy = false;
    }
  }

  async function unlock() {
    if (cryptoBusy) return;
    if (Date.now() < unlockCooldownUntil) {
      window.NoorApp.toast('انتظر قليلًا قبل المحاولة مجددًا');
      return;
    }
    const state = readBlob();
    if (!state.blob) { renderKhalwa(); return; }
    const pass = fieldValue('khalwa-pass');
    if (!pass) { window.NoorApp.toast('أدخل كلمة المرور'); return; }
    cryptoBusy = true;
    busy('khalwa-unlock-btn', true);
    try {
      const derived = await deriveKeyAndVerifier(pass, b64ToBytes(state.blob.salt), state.blob.iter);
      if (!verifierMatches(derived.verifier, state.blob.verifier)) {
        failCount++;
        // تأخير متصاعد داخل الجلسة فقط؛ الحماية الحقيقية هي
        // كلفة PBKDF2 وقوة كلمة المرور، لا هذا التأخير.
        const delaySec = failCount <= 2 ? 0 : Math.min(30, Math.pow(2, failCount - 2));
        unlockCooldownUntil = Date.now() + delaySec * 1000;
        window.NoorApp.toast('كلمة المرور غير صحيحة' + (delaySec ? ' — انتظر ' + delaySec + ' ثانية قبل المحاولة مجددًا' : ''), 4000);
        if (delaySec) {
          setTimeout(function () { busy('khalwa-unlock-btn', false); }, delaySec * 1000);
        } else {
          busy('khalwa-unlock-btn', false);
        }
        return;
      }
      const entries = sanitizeEntries(await decryptEntries(derived.key, state.blob));
      session = {
        key: derived.key, verifier: state.blob.verifier,
        salt: state.blob.salt, iter: state.blob.iter, entries: entries
      };
      failCount = 0;
      armAutoLock();
      renderKhalwa();
    } catch (e) {
      // المتحقق طابق لكن فك التشفير فشل: الكتلة تالفة أو مُبدّلة.
      session = null;
      window.NoorApp.toast('تعذّر فك تشفير القيود — البيانات المحفوظة تالفة أو مُبدّلة', 6000);
      busy('khalwa-unlock-btn', false);
    } finally {
      cryptoBusy = false;
    }
  }

  function newEntry() {
    if (session && session.entries.length >= MAX_ENTRIES) {
      window.NoorApp.toast('وصلت للحد الأقصى من القيود (' + MAX_ENTRIES + ') — احذف قيودًا قديمة أولًا');
      return;
    }
    editingId = 'new';
    renderKhalwa();
  }

  function editEntry(id) {
    editingId = id;
    renderKhalwa();
  }

  function cancelEdit() {
    editingId = null;
    renderKhalwa();
  }

  async function saveEntry() {
    if (!session) { renderKhalwa(); return; }
    const text = fieldValue('khalwa-text').slice(0, MAX_TEXT);
    if (!text.trim()) { window.NoorApp.toast('اكتب قيدك أولًا'); return; }
    const dateVal = fieldValue('khalwa-date');
    const entry = {
      id: editingId === 'new'
        ? 'e' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36)
        : editingId,
      date: isDateKey(dateVal) && dateVal <= todayKey() ? dateVal : todayKey(),
      text: text,
      mood: MOODS.indexOf(fieldValue('khalwa-mood')) > 0 ? fieldValue('khalwa-mood') : '',
      tag: fieldValue('khalwa-tag').replace(/[<>'"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30),
      updatedAt: new Date().toISOString()
    };
    if (editingId === 'new') session.entries.unshift(entry);
    else {
      const idx = session.entries.findIndex(function (e) { return e.id === editingId; });
      if (idx === -1) session.entries.unshift(entry);
      else session.entries[idx] = entry;
    }
    session.entries = sanitizeEntries(session.entries);
    editingId = null;
    if (await persist()) window.NoorApp.toast('حُفظ قيدك مشفرًا ✓');
    armAutoLock();
    renderKhalwa();
  }

  async function deleteEntry(id) {
    if (!session) return;
    if (typeof window.confirm === 'function' &&
        !window.confirm('حذف هذا القيد نهائيًا من دفترك المشفر؟')) return;
    session.entries = session.entries.filter(function (e) { return e.id !== id; });
    if (await persist()) window.NoorApp.toast('حُذف القيد');
    renderKhalwa();
  }

  function pickMood(btn) {
    const input = document.getElementById('khalwa-mood');
    const wasActive = btn.classList.contains('active');
    document.querySelectorAll('.mood-chip').forEach(function (chip) {
      chip.classList.remove('active');
      chip.setAttribute('aria-pressed', 'false');
    });
    if (input) input.value = wasActive ? '' : btn.getAttribute('data-mood');
    if (!wasActive) {
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
    }
  }

  function setSearch(value) {
    searchQuery = String(value || '').slice(0, 100);
    renderKhalwa();
    const el = document.getElementById('khalwa-search');
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }

  async function verifyCurrent(pass) {
    const derived = await deriveKeyAndVerifier(pass, b64ToBytes(session.salt), session.iter);
    return verifierMatches(derived.verifier, session.verifier);
  }

  async function changePasscode() {
    if (!session || cryptoBusy) { if (!session) renderKhalwa(); return; }
    const cur = fieldValue('khalwa-cur-pass');
    const next = fieldValue('khalwa-chg-pass');
    const next2 = fieldValue('khalwa-chg-pass2');
    if (next.length < 8) { window.NoorApp.toast('كلمة المرور الجديدة 8 أحرف على الأقل'); return; }
    if (next !== next2) { window.NoorApp.toast('كلمتا المرور الجديدتان غير متطابقتين'); return; }
    cryptoBusy = true;
    try {
      if (!(await verifyCurrent(cur))) { window.NoorApp.toast('كلمة المرور الحالية غير صحيحة'); return; }
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const derived = await deriveKeyAndVerifier(next, salt, ITERATIONS);
      const prev = session;
      session = {
        key: derived.key, verifier: derived.verifier,
        salt: bytesToB64(salt), iter: ITERATIONS, entries: prev.entries
      };
      if (!(await persist())) { session = prev; renderKhalwa(); return; }
      armAutoLock();
      window.NoorApp.toast('غُيّرت كلمة المرور وأُعيد تشفير قيودك ✓');
      renderKhalwa();
    } catch (e) {
      window.NoorApp.toast('تعذّر تغيير كلمة المرور في هذا المتصفح');
    } finally {
      cryptoBusy = false;
    }
  }

  async function deleteJournal() {
    if (!session || cryptoBusy) { if (!session) renderKhalwa(); return; }
    cryptoBusy = true;
    const pass = fieldValue('khalwa-del-pass');
    try {
      if (!(await verifyCurrent(pass))) { cryptoBusy = false; window.NoorApp.toast('أدخل كلمة المرور الصحيحة لتأكيد الحذف'); return; }
    } catch (e) {
      cryptoBusy = false;
      window.NoorApp.toast('تعذّر التحقق في هذا المتصفح');
      return;
    }
    cryptoBusy = false;
    if (typeof window.confirm === 'function' &&
        !window.confirm('حذف دفتر المحاسبة وكل قيوده نهائيًا من هذا الجهاز؟ لا يمكن التراجع.')) return;
    clearAll();
    window.NoorApp.toast('حُذف دفتر المحاسبة من هذا الجهاز');
    renderKhalwa();
  }

  function deleteCorrupt() {
    if (typeof window.confirm === 'function' &&
        !window.confirm('حذف بيانات المحاسبة التالفة نهائيًا والبدء بدفتر جديد؟')) return;
    clearAll();
    renderKhalwa();
  }

  function lockNow() {
    lock();
    window.NoorApp.toast('قُفل دفتر المحاسبة');
  }

  // ——— نسخة احتياطية وإعادة ضبط ———
  function exportBlob() {
    return readBlob().blob; // مشفرة فقط، أو null إن لا دفتر
  }

  // استيراد = استبدال كامل كسائر البيانات: كتلة صالحة تُكتب
  // مقفلة، وغيابها (نسخة قديمة) يمسح الدفتر الحالي صراحة.
  function importBlob(raw) {
    lock();
    const blob = sanitizeBlob(raw);
    try {
      if (blob) {
        localStorage.setItem(LS_KEY, JSON.stringify(blob));
      } else {
        localStorage.removeItem(LS_KEY);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearAll() {
    session = null;
    editingId = null;
    searchQuery = '';
    clearTimeout(lockTimer);
    try { localStorage.removeItem(LS_KEY); } catch (e) {}
  }

  window.NoorKhalwa = {
    renderKhalwa: renderKhalwa,
    settingsCardHtml: settingsCardHtml,
    setup: setup,
    unlock: unlock,
    newEntry: newEntry,
    editEntry: editEntry,
    cancelEdit: cancelEdit,
    saveEntry: saveEntry,
    deleteEntry: deleteEntry,
    setSearch: setSearch,
    pickMood: pickMood,
    changePasscode: changePasscode,
    deleteJournal: deleteJournal,
    deleteCorrupt: deleteCorrupt,
    lockNow: lockNow,
    lock: lock,
    exportBlob: exportBlob,
    importBlob: importBlob,
    sanitizeBlob: sanitizeBlob,
    clearAll: clearAll,
    isUnlocked: function () { return Boolean(session); }
  };
})();
