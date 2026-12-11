(function () {
  'use strict';

  const STORAGE_KEY = 'noor_reminders_v1';

  const BANK = {
    salawat: [
      'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى نَبِيِّنَا مُحَمَّدٍ ﷺ',
      'صَلُّوا عَلَى مَنْ يُنَادِي يَوْمَ الْقِيَامَةِ أُمَّتِي أُمَّتِي ﷺ',
      'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
      'مَنْ صَلَّى عَلَيَّ صَلَاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا ﷺ',
      'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى سَيِّدِنَا مُحَمَّدٍ عَدَدَ مَا ذَكَرَهُ الذَّاكِرُونَ وَغَفَلَ عَنْ ذِكْرِهِ الْغَافِلُونَ',
      'أَكْثِرُوا مِنَ الصَّلَاةِ عَلَى النَّبِيِّ ﷺ فَإِنَّ صَلَاتَكُمْ مَعْرُوضَةٌ عَلَيْهِ'
    ],
    dhikr: [
      'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
      'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
      'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
      'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ',
      'الْحَمْدُ لِلَّهِ حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ'
    ],
    istighfar: [
      'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ',
      'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ',
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ',
      'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
      'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ'
    ],
    dua: [
      'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
      'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
      'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي',
      'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
      'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً'
    ]
  };

  const CATEGORY_LABELS = [
    ['salawat', 'الصلاة على النبي ﷺ'],
    ['dhikr', 'أذكار قصيرة وتسبيح'],
    ['istighfar', 'استغفار'],
    ['dua', 'أدعية مأثورة']
  ];

  const INTERVAL_LABELS = [
    ['1h', 'كل ساعة'],
    ['2h', 'كل ساعتين'],
    ['4h', 'كل 4 ساعات'],
    ['3daily', '3 مرات يوميًا (صباحًا / ظهرًا / مساءً)']
  ];

  const CATEGORY_TITLES = {
    salawat: 'الصلاة على النبي ﷺ',
    dhikr: 'تذكير بذكر الله',
    istighfar: 'الاستغفار',
    dua: 'دعاء مأثور'
  };

  let cfgMem = null;
  let webTimer = null;
  // Absolute next-due time (ms) for the web timer, persisted so that
  // re-rendering settings / re-calling scheduleAll() / reloading the
  // page can never postpone a reminder by a full interval (the old
  // code reset webLastFiredAt=now on every scheduleAll call).
  const WEB_DUE_KEY = 'noor_reminders_next_due_v1';
  let webNextDue = 0;
  try { webNextDue = Number(localStorage.getItem(WEB_DUE_KEY)) || 0; } catch (e) {}

  function saveWebDue() {
    try {
      if (webNextDue > 0) localStorage.setItem(WEB_DUE_KEY, String(webNextDue));
      else localStorage.removeItem(WEB_DUE_KEY);
    } catch (e) {}
  }

  function computeNextDue(cfg) {
    const slots = getNextSlots(1, Date.now());
    return slots.length ? slots[0].getTime() : Date.now() + getStepMs(cfg.interval);
  }

  function defaultConfig() {
    return {
      enabled: false,
      interval: '2h',
      categories: { salawat: true, dhikr: true, istighfar: true, dua: true },
      quietEnabled: true,
      quietStart: 23,
      quietEnd: 6
    };
  }

  function loadConfig() {
    if (cfgMem) return cfgMem;
    const def = defaultConfig();
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (raw && typeof raw === 'object') {
        def.enabled = !!raw.enabled;
        if (raw.interval && INTERVAL_LABELS.some(function (x) { return x[0] === raw.interval; })) {
          def.interval = raw.interval;
        }
        if (raw.categories && typeof raw.categories === 'object') {
          def.categories.salawat = raw.categories.salawat !== false;
          def.categories.dhikr = raw.categories.dhikr !== false;
          def.categories.istighfar = raw.categories.istighfar !== false;
          def.categories.dua = raw.categories.dua !== false;
        }
        if (raw.quietEnabled !== undefined) def.quietEnabled = !!raw.quietEnabled;
        if (typeof raw.quietStart === 'number') def.quietStart = (raw.quietStart + 24) % 24;
        if (typeof raw.quietEnd === 'number') def.quietEnd = (raw.quietEnd + 24) % 24;
      }
    } catch (e) {}
    cfgMem = def;
    return cfgMem;
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loadConfig()));
    } catch (e) {}
  }

  function isQuietHour(date, cfg) {
    if (!cfg || !cfg.quietEnabled) return false;
    const h = date.getHours();
    const s = Number(cfg.quietStart);
    const e = Number(cfg.quietEnd);
    if (s === e) return false;
    if (s < e) return h >= s && h < e;
    return h >= s || h < e;
  }

  function getSelectedMessages(cfg) {
    const out = [];
    for (let i = 0; i < CATEGORY_LABELS.length; i++) {
      const k = CATEGORY_LABELS[i][0];
      if (!cfg.categories[k]) continue;
      const list = BANK[k] || [];
      for (let j = 0; j < list.length; j++) {
        out.push({ cat: k, title: CATEGORY_TITLES[k] || 'تذكير', body: list[j] });
      }
    }
    if (!out.length) {
      out.push({ cat: 'salawat', title: CATEGORY_TITLES.salawat, body: BANK.salawat[0] });
    }
    return out;
  }

  function getStepMs(interval) {
    if (interval === '1h') return 3600000;
    if (interval === '4h') return 14400000;
    return 7200000; // 2h default
  }

  function getNextSlots(count, nowMs) {
    const cfg = loadConfig();
    const slots = [];
    const baseMs = nowMs || Date.now();

    if (cfg.interval === '3daily') {
      const hours = [7, 14, 20];
      const startDay = new Date(baseMs);
      startDay.setHours(0, 0, 0, 0);
      for (let d = 0; d < 20 && slots.length < count; d++) {
        for (let hi = 0; hi < hours.length && slots.length < count; hi++) {
          const dt = new Date(startDay.getTime() + d * 86400000);
          dt.setHours(hours[hi], 0, 0, 0);
          if (dt.getTime() > baseMs + 15000 && !isQuietHour(dt, cfg)) {
            slots.push(dt);
          }
        }
      }
      return slots;
    }

    const stepMs = getStepMs(cfg.interval);
    let cursor = baseMs + stepMs;
    let guard = 0;
    while (slots.length < count && guard < 1000) {
      guard++;
      const dt = new Date(cursor);
      if (!isQuietHour(dt, cfg)) {
        slots.push(dt);
      }
      cursor += stepMs;
    }
    return slots;
  }

  function getNativeNotif() {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.LocalNotifications) {
      return cap.Plugins.LocalNotifications;
    }
    return null;
  }

  async function fireWebNotification(title, body) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body: body,
          icon: './assets/icon-192.png',
          tag: 'noor-dhikr-reminder',
          vibrate: [120, 60, 120]
        });
        return;
      }
    } catch (e) {}
    try { new Notification(title, { body: body, icon: './assets/icon-192.png' }); } catch (e) {}
  }

  // recompute=true only when the schedule itself changed (interval or
  // quiet hours) or reminders were just enabled. Plain re-scheduling
  // (init, category toggle, settings re-render) preserves the due
  // time — that was the self-postpone bug.
  function startWebTimer(recompute) {
    if (webTimer) {
      clearInterval(webTimer);
      webTimer = null;
    }
    const cfg = loadConfig();
    if (!cfg.enabled || getNativeNotif()) return;
    const nowMs = Date.now();
    const step = cfg.interval === '3daily' ? 28800000 : getStepMs(cfg.interval);
    if (recompute || !webNextDue || webNextDue < nowMs - step) {
      // No due time, schedule changed, or the stored due is long past
      // (page closed for days): start from the next real slot instead
      // of firing immediately or postponing a full interval.
      webNextDue = computeNextDue(cfg);
      saveWebDue();
    }
    webTimer = setInterval(function () {
      const c = loadConfig();
      if (!c.enabled) return;
      const now = new Date();
      if (now.getTime() < webNextDue) return;
      if (isQuietHour(now, c)) {
        // Due fell inside quiet hours: move to the next allowed slot.
        webNextDue = computeNextDue(c);
        saveWebDue();
        return;
      }
      const msgs = getSelectedMessages(c);
      const pick = msgs[Math.floor(Math.random() * msgs.length)];
      fireWebNotification(pick.title, pick.body);
      webNextDue = computeNextDue(c);
      saveWebDue();
    }, 30000);
  }

  async function scheduleAll(recompute) {
    const cfg = loadConfig();
    startWebTimer(recompute === true);
    const ln = getNativeNotif();
    if (!ln) return;
    try {
      const cancelList = [];
      // النطاق القديم (200-255) حتى لا تتكرر تذكيرات النسخة السابقة بعد التحديث
      for (let id = 200; id < 256; id++) cancelList.push({ id: id });
      // النطاق الجديد: بحد أقصى 336 موعدًا (كل ساعة × 14 يومًا)
      for (let id = 2000; id < 2336; id++) cancelList.push({ id: id });
      await ln.cancel({ notifications: cancelList });
      if (!cfg.enabled) return;

      if (ln.createChannel) {
        try {
          await ln.createChannel({
            id: 'noor-reminders',
            name: 'التذكير بالذكر والصلاة على النبي ﷺ',
            importance: 3,
            visibility: 1,
            vibration: true
          });
        } catch (e) {}
      }

      // عدد مواعيد يغطي نحو 14 يومًا بحسب الفاصل المختار
      const slotCount = cfg.interval === '1h' ? 336
        : cfg.interval === '4h' ? 84
        : cfg.interval === '3daily' ? 42
        : 168;
      const slots = getNextSlots(slotCount, Date.now());
      const msgs = getSelectedMessages(cfg);
      const notifications = [];
      const offsetSeed = Math.floor(Date.now() / 60000) % msgs.length;
      for (let i = 0; i < slots.length; i++) {
        const msg = msgs[(i + offsetSeed) % msgs.length];
        notifications.push({
          id: 2000 + i,
          title: msg.title,
          body: msg.body,
          channelId: 'noor-reminders',
          schedule: { at: slots[i], allowWhileIdle: true }
        });
      }
      if (notifications.length) {
        await ln.schedule({ notifications: notifications });
      }
    } catch (e) {}
  }

  async function requestPerm() {
    const ln = getNativeNotif();
    if (ln) {
      try {
        const perm = await ln.requestPermissions();
        return perm && perm.display === 'granted';
      } catch (e) {
        return false;
      }
    }
    if (typeof Notification === 'undefined') return false;
    try {
      if (Notification.permission === 'granted') return true;
      const perm = await Notification.requestPermission();
      return perm === 'granted';
    } catch (e) {
      return false;
    }
  }

  async function toggleEnabled() {
    const cfg = loadConfig();
    if (cfg.enabled) {
      cfg.enabled = false;
      saveConfig();
      await scheduleAll();
      window.NoorApp.toast('تم إيقاف التذكير الذكي بالأذكار');
      refreshUi();
      return;
    }
    const granted = await requestPerm();
    if (!granted && (getNativeNotif() || typeof Notification !== 'undefined')) {
      window.NoorApp.toast('يرجى السماح بالإشعارات لتفعيل التذكير');
      return;
    }
    cfg.enabled = true;
    saveConfig();
    await scheduleAll(true);
    window.NoorApp.toast('تم تفعيل التذكير بالذكر والصلاة على النبي ﷺ');
    refreshUi();
  }

  function setIntervalMode(val) {
    const cfg = loadConfig();
    cfg.interval = val;
    saveConfig();
    scheduleAll(true);
    refreshUi();
  }

  function toggleCategory(catKey) {
    const cfg = loadConfig();
    const nextVal = !cfg.categories[catKey];
    let activeCount = 0;
    for (let i = 0; i < CATEGORY_LABELS.length; i++) {
      const k = CATEGORY_LABELS[i][0];
      if (k === catKey ? nextVal : cfg.categories[k]) activeCount++;
    }
    if (activeCount === 0) {
      window.NoorApp.toast('يجب إبقاء نوع ذكر واحد على الأقل مفعّلًا');
      refreshUi();
      return;
    }
    cfg.categories[catKey] = nextVal;
    saveConfig();
    scheduleAll();
    refreshUi();
  }

  function toggleQuietHours() {
    const cfg = loadConfig();
    cfg.quietEnabled = !cfg.quietEnabled;
    saveConfig();
    scheduleAll(true);
    refreshUi();
  }

  function setQuietHour(which, hourVal) {
    const cfg = loadConfig();
    const h = (Number(hourVal) + 24) % 24;
    if (which === 'start') cfg.quietStart = h;
    else cfg.quietEnd = h;
    saveConfig();
    scheduleAll(true);
    refreshUi();
  }

  async function testNow() {
    const cfg = loadConfig();
    const msgs = getSelectedMessages(cfg);
    const pick = msgs[Math.floor(Math.random() * msgs.length)];
    const ln = getNativeNotif();
    if (ln) {
      try {
        const perm = await ln.requestPermissions();
        if (perm && perm.display !== 'granted') {
          window.NoorApp.toast('لم يُمنح إذن الإشعارات');
          return;
        }
        if (ln.createChannel) {
          try {
            await ln.createChannel({
              id: 'noor-reminders',
              name: 'التذكير بالذكر والصلاة على النبي ﷺ',
              importance: 3,
              visibility: 1,
              vibration: true
            });
          } catch (e) {}
        }
        await ln.schedule({
          notifications: [{
            id: 299,
            title: pick.title,
            body: pick.body,
            channelId: 'noor-reminders',
            schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true }
          }]
        });
        window.NoorApp.toast('سيصل إشعار تجريبي خلال 3 ثوانٍ ✓');
        return;
      } catch (e) {}
    }

    if (typeof Notification === 'undefined') {
      window.NoorApp.toast('معاينة: ' + pick.body);
      return;
    }
    const ok = await requestPerm();
    if (!ok) {
      window.NoorApp.toast('معاينة: ' + pick.body);
      return;
    }
    window.NoorApp.toast('سيصل إشعار تجريبي خلال 3 ثوانٍ ✓');
    setTimeout(function () {
      fireWebNotification(pick.title, pick.body);
    }, 3000);
  }

  function formatHour12Ar(h) {
    const N = window.NoorApp.N;
    const p = h >= 12 ? 'م' : 'ص';
    const h12 = h % 12 || 12;
    return N(String(h12).padStart(2, '0')) + ':00\u00A0' + p;
  }

  function refreshUi() {
    const card = document.getElementById('reminders-settings-card');
    if (card) card.outerHTML = renderSettingsCard();
    const banner = document.getElementById('reminders-quick-banner');
    if (banner) banner.outerHTML = renderQuickBanner();
  }

  function renderHourOptions(selectedHour) {
    let out = '';
    for (let h = 0; h < 24; h++) {
      out += '<option value="' + h + '" ' + (h === selectedHour ? 'selected' : '') + '>' + formatHour12Ar(h) + '</option>';
    }
    return out;
  }

  function renderSettingsCard() {
    const cfg = loadConfig();
    const ic = window.NoorApp.icon;
    const N = window.NoorApp.N;
    let nextLabel = 'غير مفعّل حاليًا';
    if (cfg.enabled) {
      const slots = getNextSlots(1, Date.now());
      if (slots.length) {
        const d = slots[0];
        const hh = d.getHours();
        const mm = d.getMinutes();
        const p = hh >= 12 ? 'م' : 'ص';
        const h12 = hh % 12 || 12;
        nextLabel = 'التذكير القادم: ' + N(String(h12).padStart(2, '0')) + ':' + N(String(mm).padStart(2, '0')) + '\u00A0' + p;
      }
    }

    const intOpts = INTERVAL_LABELS.map(function (kv) {
      return '<option value="' + kv[0] + '" ' + (cfg.interval === kv[0] ? 'selected' : '') + '>' + kv[1] + '</option>';
    }).join('');

    const catChecks = CATEGORY_LABELS.map(function (kv) {
      const checked = cfg.categories[kv[0]] ? 'checked' : '';
      return (
        '<label style="display:inline-flex;align-items:center;gap:6px;min-height:44px;cursor:pointer;margin-inline-end:12px">' +
          '<input type="checkbox" ' + checked + ' onchange="NoorReminders.toggleCategory(\'' + kv[0] + '\')" style="width:18px;height:18px">' +
          '<span>' + window.NoorSearch.wrapSalla(kv[1]) + '</span>' +
        '</label>'
      );
    }).join('');

    return (
      '<div id="reminders-settings-card" class="card">' +
        '<div class="row" style="margin-bottom:8px">' +
          '<b style="flex:1 1 220px;min-width:0">' + ic('bell', 18) + ' التذكير بالذكر والصلاة على النبي <span class="salla">ﷺ</span></b>' +
          '<button class="btn ' + (cfg.enabled ? 'btn-gold' : 'btn-outline') + '" type="button" onclick="NoorReminders.toggleEnabled()">' +
            (cfg.enabled ? 'مفعّل ✓ (إيقاف)' : 'تفعيل التذكير') +
          '</button>' +
        '</div>' +
        '<div class="mut" style="margin-bottom:10px">' + nextLabel + ' · يعمل محليًا 100% دون إنترنت.</div>' +
        '<div class="row" style="margin-bottom:10px">' +
          '<span>تكرار التذكير</span>' +
          '<select aria-label="تكرار التذكير" onchange="NoorReminders.setIntervalMode(this.value)">' + intOpts + '</select>' +
        '</div>' +
        '<div style="margin-bottom:10px">' +
          '<div class="mut" style="margin-bottom:4px">أنواع الأذكار:</div>' +
          '<div style="display:flex;flex-wrap:wrap">' + catChecks + '</div>' +
        '</div>' +
        '<div class="row" style="margin-bottom:10px">' +
          '<label style="display:inline-flex;align-items:center;gap:6px;min-height:44px;cursor:pointer">' +
            '<input type="checkbox" ' + (cfg.quietEnabled ? 'checked' : '') + ' onchange="NoorReminders.toggleQuietHours()" style="width:18px;height:18px">' +
            '<span>ساعات الهدوء (عدم الإزعاج ليلًا)</span>' +
          '</label>' +
          '<div class="actions-row" style="margin-top:0">' +
            '<select aria-label="بداية ساعات الهدوء" ' + (cfg.quietEnabled ? '' : 'disabled') + ' onchange="NoorReminders.setQuietHour(\'start\',this.value)">' + renderHourOptions(cfg.quietStart) + '</select>' +
            '<span>إلى</span>' +
            '<select aria-label="نهاية ساعات الهدوء" ' + (cfg.quietEnabled ? '' : 'disabled') + ' onchange="NoorReminders.setQuietHour(\'end\',this.value)">' + renderHourOptions(cfg.quietEnd) + '</select>' +
          '</div>' +
        '</div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline" type="button" onclick="NoorReminders.testNow()">' + ic('sparkles', 16) + ' جرّب إشعار الآن</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderQuickBanner() {
    const cfg = loadConfig();
    const ic = window.NoorApp.icon;
    return (
      '<div id="reminders-quick-banner" class="card row reminder-banner" style="border-inline-start:4px solid var(--gold)">' +
        '<div class="reminder-banner-text">' +
          '<b>' + ic('bell', 18) + ' التذكير الذكي بالذكر والصلاة على النبي <span class="salla">ﷺ</span></b>' +
          '<div class="mut">' + (cfg.enabled ? 'مفعّل — يرسل تنبيهات لطيفة دون إنترنت' : 'متوقف حاليًا — فعّله لتلقي تذكيرات دورية بالذكر') + '</div>' +
        '</div>' +
        '<button class="btn btn-outline reminder-banner-btn" type="button" onclick="NoorApp.go(\'settings\')">ضبط التذكير</button>' +
      '</div>'
    );
  }

  function init() {
    loadConfig();
    scheduleAll();
  }

  window.NoorReminders = {
    BANK: BANK,
    CATEGORY_LABELS: CATEGORY_LABELS,
    loadConfig: loadConfig,
    isQuietHour: isQuietHour,
    getNextSlots: getNextSlots,
    init: init,
    scheduleAll: scheduleAll,
    toggleEnabled: toggleEnabled,
    setIntervalMode: setIntervalMode,
    toggleCategory: toggleCategory,
    toggleQuietHours: toggleQuietHours,
    setQuietHour: setQuietHour,
    testNow: testNow,
    renderSettingsCard: renderSettingsCard,
    renderQuickBanner: renderQuickBanner
  };
})();
