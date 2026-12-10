(function () {
  'use strict';

  const CITIES = [
    ['القاهرة', 30.0444, 31.2357],
    ['الجيزة', 30.0131, 31.2089],
    ['الإسكندرية', 31.2001, 29.9187],
    ['أسيوط', 27.1809, 31.1837],
    ['الأقصر', 25.6872, 32.6396],
    ['أسوان', 24.0889, 32.8998],
    ['سوهاج', 26.5591, 31.6957],
    ['قنا', 26.1551, 32.7160],
    ['المنيا', 28.1099, 30.7503],
    ['بني سويف', 29.0661, 31.0994],
    ['الفيوم', 29.3084, 30.8428],
    ['المنصورة', 31.0409, 31.3785],
    ['طنطا', 30.7865, 31.0004],
    ['الزقازيق', 30.5877, 31.5020],
    ['الإسماعيلية', 30.5965, 32.2715],
    ['بورسعيد', 31.2653, 32.3019],
    ['السويس', 29.9668, 32.5498],
    ['دمنهور', 31.0341, 30.4682],
    ['كفر الشيخ', 31.1107, 30.9388],
    ['دمياط', 31.4165, 31.8133],
    ['شبين الكوم', 30.5503, 31.0094],
    ['بنها', 30.4660, 31.1849],
    ['الغردقة', 27.2579, 33.8116],
    ['مرسى مطروح', 31.3543, 27.2373],
    ['العريش', 31.1316, 33.7984],
    ['شرم الشيخ', 27.9158, 34.3300],
    ['الخارجة', 25.4390, 30.5586]
  ];

  const METHODS = [
    [5, 'الهيئة المصرية العامة للمساحة'],
    [4, 'أم القرى (مكة المكرمة)'],
    [3, 'رابطة العالم الإسلامي'],
    [2, 'الجمعية الإسلامية بأمريكا الشمالية (ISNA)'],
    [1, 'جامعة العلوم الإسلامية بكراتشي']
  ];

  let times = [];
  let calcDate = '';
  let timerStarted = false;
  let adhanAudio = null;
  let qiblaBearing = null;
  let orientationHandler = null;

  function formatTime12(hh, mm) {
    const period = hh >= 12 ? 'م' : 'ص';
    const h12 = hh % 12 || 12;
    return String(h12).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ' ' + period;
  }

  function getTz() {
    const S = window.NoorApp.S;
    try {
      if (S.useGps && S.gps) {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
      }
    } catch (e) {}
    return 'Africa/Cairo';
  }

  function getParts(date, tz) {
    try {
      const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      const partsList = fmt.formatToParts(date);
      const p = {};
      for (let i = 0; i < partsList.length; i++) {
        p[partsList[i].type] = partsList[i].value;
      }
      const hh = Number(p.hour) % 24;
      const mm = Number(p.minute);
      const ss = Number(p.second);
      return {
        year: Number(p.year),
        month: Number(p.month),
        day: Number(p.day),
        dateStr: p.year + '-' + p.month + '-' + p.day,
        hhmm: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
        time12: formatTime12(hh, mm),
        sec: hh * 3600 + mm * 60 + ss
      };
    } catch (e) {
      const hh = date.getHours();
      const mm = date.getMinutes();
      const ss = date.getSeconds();
      const yr = date.getFullYear();
      const mo = String(date.getMonth() + 1).padStart(2, '0');
      const dy = String(date.getDate()).padStart(2, '0');
      return {
        year: yr,
        month: date.getMonth() + 1,
        day: date.getDate(),
        dateStr: yr + '-' + mo + '-' + dy,
        hhmm: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
        time12: formatTime12(hh, mm),
        sec: hh * 3600 + mm * 60 + ss
      };
    }
  }

  function getCoords() {
    const S = window.NoorApp.S;
    if (S.useGps && S.gps && typeof S.gps.lat === 'number' && typeof S.gps.lng === 'number') {
      return { name: 'موقعك الحالي (GPS)', lat: S.gps.lat, lng: S.gps.lng };
    }
    const found = CITIES.find(function (c) { return c[0] === S.city; }) || CITIES[0];
    return { name: found[0], lat: found[1], lng: found[2] };
  }

  function getParams() {
    const S = window.NoorApp.S;
    const lib = window.adhan;
    const methodId = Number(S.m || 5);
    let params;
    switch (methodId) {
      case 4: params = lib.CalculationMethod.UmmAlQura(); break;
      case 3: params = lib.CalculationMethod.MuslimWorldLeague(); break;
      case 2: params = lib.CalculationMethod.NorthAmerica(); break;
      case 1: params = lib.CalculationMethod.Karachi(); break;
      case 5:
      default: params = lib.CalculationMethod.Egyptian(); break;
    }
    params.madhab = S.madhab === 'hanafi' ? lib.Madhab.Hanafi : lib.Madhab.Shafi;
    return params;
  }

  function calculateForOffset(dayOffset) {
    if (typeof window.adhan === 'undefined') return [];
    const tz = getTz();
    const targetInstant = new Date(Date.now() + (dayOffset || 0) * 86400000);
    const parts = getParts(targetInstant, tz);
    const loc = getCoords();
    const coords = new window.adhan.Coordinates(loc.lat, loc.lng);
    const params = getParams();
    const dateForDay = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
    const pt = new window.adhan.PrayerTimes(coords, dateForDay, params);

    const pairs = [
      ['الفجر', pt.fajr],
      ['الشروق', pt.sunrise],
      ['الظهر', pt.dhuhr],
      ['العصر', pt.asr],
      ['المغرب', pt.maghrib],
      ['العشاء', pt.isha]
    ];
    return pairs.map(function (pair) {
      const p = getParts(pair[1], tz);
      return { name: pair[0], time: p.time12, time24: p.hhmm, sec: p.sec, date: pair[1] };
    });
  }

  function calculateToday() {
    if (typeof window.adhan === 'undefined') return [];
    const tz = getTz();
    const nowParts = getParts(new Date(), tz);
    times = calculateForOffset(0);
    calcDate = nowParts.dateStr;
    return times;
  }

  function getNextPrayerInfo() {
    if (!times.length) calculateToday();
    if (!times.length) return null;
    const tz = getTz();
    const now = getParts(new Date(), tz);
    if (now.dateStr !== calcDate) calculateToday();

    let next = times.find(function (p) { return p.name !== 'الشروق' && p.sec > now.sec; });
    let remSec;
    if (next) {
      remSec = next.sec - now.sec;
    } else {
      next = times[0];
      remSec = next.sec + 86400 - now.sec;
    }
    const h = Math.floor(remSec / 3600);
    const m = Math.floor((remSec % 3600) / 60);
    const s = remSec % 60;
    const pad = function (x) { return String(x).padStart(2, '0'); };
    return {
      name: next.name,
      time: next.time,
      countdown: pad(h) + ':' + pad(m) + ':' + pad(s),
      nowParts: now
    };
  }

  function getNativeNotif() {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.LocalNotifications) {
      return cap.Plugins.LocalNotifications;
    }
    return null;
  }

  async function scheduleNativeNotifications() {
    const ln = getNativeNotif();
    if (!ln) return;
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    try {
      const cancelList = [];
      for (let id = 100; id < 140; id++) cancelList.push({ id: id });
      await ln.cancel({ notifications: cancelList });
      if (!S.n || !S.n.on) return;

      const soundFile = S.n.adhan ? (S.n.sound === 'adhan2' ? 'adhan2.mp3' : 'adhan1.mp3') : undefined;
      if (ln.createChannel) {
        try {
          await ln.createChannel({
            id: 'noor-prayer',
            name: 'مواقيت الصلاة والأذان',
            importance: 5,
            visibility: 1,
            vibration: true,
            sound: soundFile
          });
        } catch (e) {}
      }

      const loc = getCoords();
      const items = [];
      let nextId = 100;
      const nowMs = Date.now();

      for (let dayOff = 0; dayOff <= 1; dayOff++) {
        const dayTimes = calculateForOffset(dayOff);
        for (let i = 0; i < dayTimes.length; i++) {
          const p = dayTimes[i];
          if (p.name === 'الشروق') continue;
          const tMs = p.date.getTime();
          if (tMs > nowMs + 5000) {
            items.push({
              id: nextId++,
              title: 'حان الآن موعد ' + p.name,
              body: p.name + ' (' + N(p.time) + ') – ' + loc.name,
              channelId: 'noor-prayer',
              sound: soundFile,
              schedule: { at: p.date, allowWhileIdle: true }
            });
          }
          if (S.n.pre) {
            const preMs = tMs - Number(S.n.pre) * 60000;
            if (preMs > nowMs + 5000) {
              items.push({
                id: nextId++,
                title: 'بقي ' + N(S.n.pre) + ' دقيقة على ' + p.name,
                body: p.name + ' الساعة ' + N(p.time) + ' – ' + loc.name,
                channelId: 'noor-prayer',
                schedule: { at: new Date(preMs), allowWhileIdle: true }
              });
            }
          }
        }
      }
      if (items.length) {
        await ln.schedule({ notifications: items });
      }
    } catch (e) {}
  }

  async function notify(title, body) {
    const ln = getNativeNotif();
    if (ln) {
      try {
        await ln.schedule({
          notifications: [{
            id: 99,
            title: title,
            body: body,
            channelId: 'noor-prayer',
            schedule: { at: new Date(Date.now() + 800) }
          }]
        });
        return;
      } catch (e) {}
    }
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body: body,
          icon: './assets/icon-192.png',
          tag: title + body,
          vibrate: [200, 100, 200]
        });
        return;
      }
    } catch (e) {}
    try { new Notification(title, { body: body, icon: './assets/icon-192.png' }); } catch (e) {}
  }

  function playAdhan() {
    const S = window.NoorApp.S;
    stopAdhan();
    const file = S.n && S.n.sound === 'adhan2' ? './audio/adhan2.mp3' : './audio/adhan1.mp3';
    try {
      adhanAudio = new Audio(file);
      adhanAudio.volume = S.n && S.n.vol !== undefined ? S.n.vol : 1;
      adhanAudio.play().catch(function () {
        window.NoorApp.toast('تعذّر تشغيل الأذان تلقائيًا — اضغط اختبار أو اسمح بالصوت.');
      });
    } catch (e) {}
  }

  function stopAdhan() {
    if (adhanAudio) {
      try {
        adhanAudio.pause();
        adhanAudio.currentTime = 0;
      } catch (e) {}
      adhanAudio = null;
    }
  }

  function checkNotifications(nowParts) {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    if (!S.n || !S.n.on || !times.length) return;
    if (S.nf.d !== nowParts.dateStr) {
      S.nf = { d: nowParts.dateStr, k: [] };
      window.NoorApp.sv();
    }
    const loc = getCoords();
    for (let i = 0; i < times.length; i++) {
      const p = times[i];
      const triggers = [['n', p.sec]];
      if (S.n.pre) triggers.push(['p', p.sec - S.n.pre * 60]);
      for (let j = 0; j < triggers.length; j++) {
        const kind = triggers[j][0];
        const at = triggers[j][1];
        const id = kind + ':' + p.name;
        if (nowParts.sec >= at && nowParts.sec < at + 90 && S.nf.k.indexOf(id) === -1) {
          S.nf.k.push(id);
          window.NoorApp.sv();
          if (kind === 'n') {
            notify('حان الآن موعد ' + p.name, p.name + ' (' + N(p.time) + ') – ' + loc.name);
            if (S.n.adhan && p.name !== 'الشروق') playAdhan();
          } else {
            notify('بقي ' + N(S.n.pre) + ' دقيقة على ' + p.name, p.name + ' الساعة ' + N(p.time));
          }
        }
      }
    }
  }

  function tick() {
    const info = getNextPrayerInfo();
    if (!info) return;
    const cdEl = document.getElementById('prayer-countdown');
    const nmEl = document.getElementById('prayer-next-name');
    const homeEl = document.getElementById('home-next-prayer');
    const N = window.NoorApp.N;
    if (cdEl) cdEl.textContent = N(info.countdown);
    if (nmEl) nmEl.textContent = info.name + ' (' + N(info.time) + ')';
    if (homeEl) homeEl.textContent = 'الصلاة القادمة: ' + info.name + ' (' + N(info.time) + ') · بعد ' + N(info.countdown);
    checkNotifications(info.nowParts);
  }

  function init() {
    const S = window.NoorApp.S;
    if (!CITIES.some(function (c) { return c[0] === S.city; })) S.city = 'القاهرة';
    if (!S.n) S.n = { on: false, adhan: true, pre: 0, vol: 1, sound: 'adhan1' };
    if (!S.nf) S.nf = { d: '', k: [] };
    if (!S.m) S.m = 5;
    calculateToday();
    if (!timerStarted) {
      timerStarted = true;
      setInterval(tick, 1000);
    }
    tick();
    scheduleNativeNotifications();
  }

  function selectCity(city) {
    const S = window.NoorApp.S;
    S.city = city;
    S.useGps = false;
    window.NoorApp.sv();
    calculateToday();
    scheduleNativeNotifications();
    renderPrayer();
  }

  function useMyGps() {
    const S = window.NoorApp.S;
    if (!navigator.geolocation) return window.NoorApp.toast('المتصفح لا يدعم تحديد الموقع');
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        S.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        S.useGps = true;
        window.NoorApp.sv();
        calculateToday();
        scheduleNativeNotifications();
        window.NoorApp.toast('تم ضبط المواقيت حسب موقعك الحالي (GPS)');
        renderPrayer();
      },
      function () { window.NoorApp.toast('تعذّر الحصول على إذن الموقع'); },
      { timeout: 10000 }
    );
  }

  async function toggleNotifications() {
    const S = window.NoorApp.S;
    if (S.n.on) {
      S.n.on = false;
      window.NoorApp.sv();
      await scheduleNativeNotifications();
      return renderPrayer();
    }
    const ln = getNativeNotif();
    if (ln) {
      try {
        const perm = await ln.requestPermissions();
        if (perm && perm.display !== 'granted') {
          return window.NoorApp.toast('لم يُمنح إذن الإشعارات');
        }
        S.n.on = true;
        window.NoorApp.sv();
        await scheduleNativeNotifications();
        window.NoorApp.toast('تم تفعيل تنبيهات الصلاة والأذان');
        return renderPrayer();
      } catch (e) {
        return window.NoorApp.toast('تعذّر تفعيل الإشعارات');
      }
    }
    if (typeof Notification === 'undefined') return window.NoorApp.toast('المتصفح لا يدعم الإشعارات');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return window.NoorApp.toast('لم يُمنح إذن الإشعارات');
      S.n.on = true;
      window.NoorApp.sv();
      window.NoorApp.toast('تم تفعيل تنبيهات الصلاة');
      renderPrayer();
    } catch (e) {
      window.NoorApp.toast('تعذّر تفعيل الإشعارات في هذا المتصفح');
    }
  }

  function testAlert() {
    notify('اختبار تنبيه الصلاة', 'هكذا يظهر إشعار مواقيت الصلاة في نور الإسلام');
    if (window.NoorApp.S.n && window.NoorApp.S.n.adhan) playAdhan();
  }

  function renderPrayer() {
    const app = document.getElementById('app');
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    calculateToday();
    const info = getNextPrayerInfo();
    const loc = getCoords();
    const methodFound = METHODS.find(function (m) { return m[0] === Number(S.m || 5); });
    const methodLabel = methodFound ? methodFound[1] : METHODS[0][1];

    app.innerHTML =
      '<h2>مواقيت الصلاة (دون إنترنت)</h2>' +
      '<div class="card hero">' +
        '<div class="mut">' + loc.name + ' · ' + getTz() + '</div>' +
        '<div style="margin-top:4px">الصلاة القادمة: <b id="prayer-next-name" class="accent-text">' + (info ? info.name + ' (' + N(info.time) + ')' : '—') + '</b></div>' +
        '<div id="prayer-countdown" style="font-size:2.1rem;font-weight:700;color:#f4d97a;margin-top:4px">' + N(info ? info.countdown : '00:00:00') + '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row">' +
          '<select aria-label="اختر المحافظة" onchange="NoorPrayer.selectCity(this.value)">' +
            CITIES.map(function (c) {
              return '<option value="' + c[0] + '" ' + (!S.useGps && c[0] === S.city ? 'selected' : '') + '>' + c[0] + '</option>';
            }).join('') +
          '</select>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.useMyGps()">' + window.NoorApp.icon('mapPin', 18) + ' استخدام موقعي (GPS)</button>' +
        '</div>' +
        '<div class="row" style="margin-top:8px">' +
          '<select aria-label="طريقة الحساب" onchange="NoorApp.S.m=+this.value;NoorApp.sv();NoorPrayer.calculateToday();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">' +
            METHODS.map(function (m) {
              return '<option value="' + m[0] + '" ' + (Number(S.m || 5) === m[0] ? 'selected' : '') + '>' + m[1] + '</option>';
            }).join('') +
          '</select>' +
          '<select aria-label="مذهب العصر" onchange="NoorApp.S.madhab=this.value;NoorApp.sv();NoorPrayer.calculateToday();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">' +
            '<option value="shafi" ' + (S.madhab !== 'hanafi' ? 'selected' : '') + '>العصر: الجمهور (الشافعي/المالكي/الحنبلي)</option>' +
            '<option value="hanafi" ' + (S.madhab === 'hanafi' ? 'selected' : '') + '>العصر: الحنفي</option>' +
          '</select>' +
        '</div>' +
      '</div>' +
      times.map(function (p) {
        return '<div class="card row prayer-row ' + (info && info.name === p.name ? 'next-up' : '') + '"><b>' + p.name + '</b><span>' + N(p.time) + '</span></div>';
      }).join('') +
      '<div class="mut">الطريقة: ' + methodLabel + ' · حساب فلكي محلي ١٠٠٪ عبر مكتبة Adhan.js (يراعي التوقيت الصيفي والشتوي تلقائيًا).</div>' +
      '<div class="card">' +
        '<b>' + window.NoorApp.icon('bell', 18) + ' التنبيهات والأذان</b>' +
        '<div class="actions-row">' +
          '<button class="btn ' + (S.n.on ? 'btn-gold' : '') + '" type="button" onclick="NoorPrayer.toggleNotifications()">' + (S.n.on ? 'إيقاف التنبيهات' : 'تفعيل التنبيهات') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.S.n.adhan=!NoorApp.S.n.adhan;NoorApp.sv();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">صوت الأذان: ' + (S.n.adhan ? 'مفعّل' : 'موقوف') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.testAlert()">اختبار</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.stopAdhan()">إيقاف الصوت</button>' +
        '</div>' +
        '<div class="row" style="margin-top:8px">' +
          '<select aria-label="صوت الأذان" onchange="NoorApp.S.n.sound=this.value;NoorApp.sv();NoorPrayer.scheduleNativeNotifications()">' +
            '<option value="adhan1" ' + (S.n.sound === 'adhan1' ? 'selected' : '') + '>أذان الحرم المكي</option>' +
            '<option value="adhan2" ' + (S.n.sound === 'adhan2' ? 'selected' : '') + '>أذان الشيخ محمد رفعت</option>' +
          '</select>' +
          '<select aria-label="التنبيه المسبق" onchange="NoorApp.S.n.pre=+this.value;NoorApp.sv();NoorPrayer.scheduleNativeNotifications()">' +
            [0, 10, 15, 30].map(function (m) {
              return '<option value="' + m + '" ' + (Number(S.n.pre) === m ? 'selected' : '') + '>' + (m ? 'تنبيه قبل الصلاة بـ ' + N(m) + ' دقيقة' : 'عند دخول الوقت فقط') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<p class="mut" style="margin-bottom:0">تبدأ مراقبة المواقيت فور فتح التطبيق. في تطبيق أندرويد (APK) تُجدوَل تنبيهات الأذان محليًا في الخلفية تلقائيًا.</p>' +
      '</div>';
  }

  let alignedVibrated = false;

  function renderQibla() {
    const app = document.getElementById('app');
    const loc = getCoords();
    const ic = window.NoorApp.icon;
    alignedVibrated = false;
    app.innerHTML =
      '<h2>اتجاه القبلة الشريفة</h2>' +
      '<div class="card" style="text-align:center">' +
        '<div class="actions-row" style="justify-content:center;margin-top:0">' +
          '<button class="btn" type="button" onclick="NoorPrayer.detectQibla()">' + ic('mapPin', 18) + ' تحديد موقعي وتشغيل البوصلة</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.calibrateQibla()">' + ic('refresh', 18) + ' معايرة</button>' +
        '</div>' +
        '<div id="qibla-compass" class="compass" aria-label="بوصلة القبلة">' +
          '<span class="compass-label n">ش</span>' +
          '<span class="compass-label s">ج</span>' +
          '<span class="compass-label e">ق</span>' +
          '<span class="compass-label w">غ</span>' +
          '<div id="qibla-needle" class="needle">' +
            '<span class="kaaba-pin" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><line x1="4" y1="9" x2="20" y2="9"/></svg>' +
            '</span>' +
          '</div>' +
        '</div>' +
        '<div id="qibla-status" class="badge" style="display:none;margin:6px auto"></div>' +
        '<div id="qibla-info" class="mut"></div>' +
        '<div id="qibla-sensor-note" class="mut" style="font-size:.82rem;margin-top:6px"></div>' +
      '</div>';
    setQiblaCoords(loc.lat, loc.lng, '(بحسب ' + loc.name + ')');
  }

  function setQiblaCoords(lat, lng, note) {
    if (typeof window.adhan === 'undefined') return;
    const coords = new window.adhan.Coordinates(lat, lng);
    qiblaBearing = window.adhan.Qibla(coords);
    const infoEl = document.getElementById('qibla-info');
    const needle = document.getElementById('qibla-needle');
    const N = window.NoorApp.N;
    if (infoEl) infoEl.innerHTML = 'اتجاه القبلة: <b>' + N(Math.round(qiblaBearing)) + '°</b> من الشمال الحقيقي ' + note;
    if (needle) needle.style.transform = 'rotate(' + qiblaBearing + 'deg)';
  }

  function detectQibla() {
    const loc = getCoords();
    const fallback = function () {
      setQiblaCoords(loc.lat, loc.lng, '(بحسب ' + loc.name + ' لعدم توفر إذن الموقع)');
      startCompassSensor();
    };
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        setQiblaCoords(pos.coords.latitude, pos.coords.longitude, '(من موقعك الفعلي)');
        startCompassSensor();
      },
      fallback,
      { timeout: 10000 }
    );
  }

  async function startCompassSensor() {
    let got = false;
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') throw new Error('denied');
      }
    } catch (e) {}

    if (orientationHandler) {
      window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
      window.removeEventListener('deviceorientation', orientationHandler, true);
    }

    const hasAbs = 'ondeviceorientationabsolute' in window;
    const headingSamples = [];
    const loc = getCoords();
    const isEgypt = loc.lat >= 22 && loc.lat <= 32 && loc.lng >= 24 && loc.lng <= 37;
    const declination = isEgypt ? 4 : 0;
    const noteEl = document.getElementById('qibla-sensor-note');
    if (noteEl) {
      noteEl.textContent = hasAbs
        ? (isEgypt ? 'البوصلة مصحّحة للانحراف المغناطيسي (~٤° شرقًا في مصر) والاتجاه نحو الشمال الحقيقي.' : '')
        : 'البوصلة تستخدم المستشعر النسبي — قد تكون الدقة أقل';
    }

    orientationHandler = function (e) {
      const hasWebkit = e.webkitCompassHeading !== undefined && e.webkitCompassHeading !== null;
      const baseHeading = hasWebkit
        ? e.webkitCompassHeading
        : (e.alpha !== null && e.alpha !== undefined ? 360 - e.alpha : null);
      const needle = document.getElementById('qibla-needle');
      const compass = document.getElementById('qibla-compass');
      const statusEl = document.getElementById('qibla-status');
      const nEl = document.getElementById('qibla-sensor-note');
      if (baseHeading !== null && needle && qiblaBearing !== null) {
        got = true;
        if (nEl) {
          if (!hasAbs && !hasWebkit) {
            nEl.textContent = 'البوصلة تستخدم المستشعر النسبي — قد تكون الدقة أقل';
          } else {
            nEl.textContent = isEgypt ? 'البوصلة مصحّحة للانحراف المغناطيسي (~٤° شرقًا في مصر) والاتجاه نحو الشمال الحقيقي.' : '';
          }
        }
        const screenAngle = (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number')
          ? window.screen.orientation.angle
          : (typeof window.orientation === 'number' ? window.orientation : 0);
        const rawHeading = ((baseHeading - screenAngle + declination) % 360 + 360) % 360;
        headingSamples.push(rawHeading);
        if (headingSamples.length > 5) headingSamples.shift();
        let sumSin = 0;
        let sumCos = 0;
        for (let i = 0; i < headingSamples.length; i++) {
          const rad = headingSamples[i] * Math.PI / 180;
          sumSin += Math.sin(rad);
          sumCos += Math.cos(rad);
        }
        const heading = ((Math.atan2(sumSin, sumCos) * 180 / Math.PI) + 360) % 360;
        const delta = qiblaBearing - heading;
        needle.style.transform = 'rotate(' + delta + 'deg)';
        const diff = Math.abs((((delta % 360) + 540) % 360) - 180);
        const aligned = diff <= 8;
        if (compass) compass.classList.toggle('aligned', aligned);
        if (statusEl) {
          if (aligned) {
            statusEl.style.display = 'inline-flex';
            statusEl.innerHTML = window.NoorApp.icon('check', 16) + ' أنت متجه نحو القبلة تمامًا';
            if (!alignedVibrated) {
              alignedVibrated = true;
              if (navigator.vibrate) navigator.vibrate(60);
            }
          } else {
            statusEl.style.display = 'none';
            alignedVibrated = false;
          }
        }
      }
    };
    window.addEventListener(hasAbs ? 'deviceorientationabsolute' : 'deviceorientation', orientationHandler, true);

    setTimeout(function () {
      const infoEl = document.getElementById('qibla-info');
      if (!got && infoEl && !infoEl.dataset.warned) {
        infoEl.dataset.warned = '1';
        infoEl.innerHTML += '<br>' + window.NoorApp.icon('alert', 16) + ' لا يتوفر مستشعر بوصلة حي في هذا الجهاز؛ وجّه أعلى الشاشة نحو الشمال الحقيقي ثم اتبع السهم.';
      }
    }, 2200);
  }

  function calibrateQibla() {
    window.NoorApp.toast('حرّك الجهاز على شكل رقم 8 في الهواء وابتعد عن المعادن');
    startCompassSensor();
  }

  window.NoorPrayer = {
    CITIES: CITIES,
    METHODS: METHODS,
    formatTime12: formatTime12,
    init: init,
    calculateToday: calculateToday,
    getNextPrayerInfo: getNextPrayerInfo,
    scheduleNativeNotifications: scheduleNativeNotifications,
    selectCity: selectCity,
    useMyGps: useMyGps,
    toggleNotifications: toggleNotifications,
    testAlert: testAlert,
    playAdhan: playAdhan,
    stopAdhan: stopAdhan,
    renderPrayer: renderPrayer,
    renderQibla: renderQibla,
    detectQibla: detectQibla,
    calibrateQibla: calibrateQibla
  };
})();
