(() => {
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

  function getTz() {
    const { S } = window.NoorApp;
    if (S.useGps && S.gps) {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    }
    return 'Africa/Cairo';
  }

  function getParts(date, tz) {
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
    const p = Object.fromEntries(fmt.formatToParts(date).map(x => [x.type, x.value]));
    const hh = Number(p.hour) % 24;
    const mm = Number(p.minute);
    const ss = Number(p.second);
    return {
      year: Number(p.year),
      month: Number(p.month),
      day: Number(p.day),
      dateStr: `${p.year}-${p.month}-${p.day}`,
      hhmm: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      sec: hh * 3600 + mm * 60 + ss
    };
  }

  function getCoords() {
    const { S } = window.NoorApp;
    if (S.useGps && S.gps && typeof S.gps.lat === 'number' && typeof S.gps.lng === 'number') {
      return { name: 'موقعك الحالي (GPS)', lat: S.gps.lat, lng: S.gps.lng };
    }
    const found = CITIES.find(c => c[0] === S.city) || CITIES[0];
    return { name: found[0], lat: found[1], lng: found[2] };
  }

  function getParams() {
    const { S } = window.NoorApp;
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

  function calculateToday() {
    if (typeof window.adhan === 'undefined') return [];
    const tz = getTz();
    const nowParts = getParts(new Date(), tz);
    const loc = getCoords();
    const coords = new window.adhan.Coordinates(loc.lat, loc.lng);
    const params = getParams();
    const dateForDay = new Date(nowParts.year, nowParts.month - 1, nowParts.day, 12, 0, 0);
    const pt = new window.adhan.PrayerTimes(coords, dateForDay, params);

    const list = [
      ['الفجر', pt.fajr],
      ['الشروق', pt.sunrise],
      ['الظهر', pt.dhuhr],
      ['العصر', pt.asr],
      ['المغرب', pt.maghrib],
      ['العشاء', pt.isha]
    ].map(([name, dt]) => {
      const p = getParts(dt, tz);
      return { name, time: p.hhmm, sec: p.sec, date: dt };
    });

    times = list;
    calcDate = nowParts.dateStr;
    return times;
  }

  function getNextPrayerInfo() {
    if (!times.length) calculateToday();
    if (!times.length) return null;
    const tz = getTz();
    const now = getParts(new Date(), tz);
    if (now.dateStr !== calcDate) calculateToday();

    let next = times.find(p => p.name !== 'الشروق' && p.sec > now.sec);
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
    const pad = x => String(x).padStart(2, '0');
    return {
      name: next.name,
      time: next.time,
      countdown: `${pad(h)}:${pad(m)}:${pad(s)}`,
      nowParts: now
    };
  }

  async function notify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: 'assets/icon-192.png',
          tag: title + body,
          vibrate: [200, 100, 200]
        });
        return;
      }
    } catch {}
    try { new Notification(title, { body, icon: 'assets/icon-192.png' }); } catch {}
  }

  function playAdhan() {
    const { S, toast } = window.NoorApp;
    stopAdhan();
    const file = S.n?.sound === 'adhan2' ? 'audio/adhan2.mp3' : 'audio/adhan1.mp3';
    adhanAudio = new Audio(file);
    adhanAudio.volume = S.n?.vol ?? 1;
    adhanAudio.play().catch(() => toast('تعذّر تشغيل الأذان تلقائيًا — اضغط اختبار أو اسمح بالصوت.'));
  }

  function stopAdhan() {
    if (adhanAudio) {
      adhanAudio.pause();
      adhanAudio.currentTime = 0;
      adhanAudio = null;
    }
  }

  function checkNotifications(nowParts) {
    const { S, sv } = window.NoorApp;
    if (!S.n?.on || !times.length) return;
    if (S.nf.d !== nowParts.dateStr) {
      S.nf = { d: nowParts.dateStr, k: [] };
      sv();
    }
    const loc = getCoords();
    for (const p of times) {
      const triggers = [['n', p.sec]];
      if (S.n.pre) triggers.push(['p', p.sec - S.n.pre * 60]);
      for (const [kind, at] of triggers) {
        const id = `${kind}:${p.name}`;
        if (nowParts.sec >= at && nowParts.sec < at + 90 && !S.nf.k.includes(id)) {
          S.nf.k.push(id);
          sv();
          if (kind === 'n') {
            notify(`حان الآن موعد ${p.name}`, `${p.name} (${p.time}) – ${loc.name}`);
            if (S.n.adhan && p.name !== 'الشروق') playAdhan();
          } else {
            notify(`بقي ${S.n.pre} دقيقة على ${p.name}`, `${p.name} الساعة ${p.time}`);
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
    const { N } = window.NoorApp;
    if (cdEl) cdEl.textContent = N(info.countdown);
    if (nmEl) nmEl.textContent = info.name;
    if (homeEl) homeEl.textContent = `الصلاة القادمة: ${info.name} بعد ${N(info.countdown)}`;
    checkNotifications(info.nowParts);
  }

  function init() {
    const { S } = window.NoorApp;
    if (!CITIES.some(c => c[0] === S.city)) S.city = 'القاهرة';
    S.n ??= { on: false, adhan: true, pre: 0, vol: 1, sound: 'adhan1' };
    S.nf ??= { d: '', k: [] };
    S.m ??= 5;
    calculateToday();
    if (!timerStarted) {
      timerStarted = true;
      setInterval(tick, 1000);
    }
    tick();
  }

  function selectCity(city) {
    const { S, sv } = window.NoorApp;
    S.city = city;
    S.useGps = false;
    sv();
    calculateToday();
    renderPrayer();
  }

  function useMyGps() {
    const { S, sv, toast } = window.NoorApp;
    if (!navigator.geolocation) return toast('المتصفح لا يدعم تحديد الموقع');
    navigator.geolocation.getCurrentPosition(
      pos => {
        S.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        S.useGps = true;
        sv();
        calculateToday();
        toast('تم ضبط المواقيت حسب موقعك الحالي (GPS)');
        renderPrayer();
      },
      () => toast('تعذّر الحصول على إذن الموقع'),
      { timeout: 10000 }
    );
  }

  async function toggleNotifications() {
    const { S, sv, toast } = window.NoorApp;
    if (S.n.on) {
      S.n.on = false;
      sv();
      return renderPrayer();
    }
    if (!('Notification' in window)) return toast('المتصفح لا يدعم الإشعارات');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return toast('لم يُمنح إذن الإشعارات');
    S.n.on = true;
    sv();
    toast('تم تفعيل تنبيهات الصلاة');
    renderPrayer();
  }

  function testAlert() {
    notify('اختبار تنبيه الصلاة', 'هكذا يظهر إشعار مواقيت الصلاة في نور الإسلام');
    if (window.NoorApp.S.n.adhan) playAdhan();
  }

  function renderPrayer() {
    const app = document.getElementById('app');
    const { S, N } = window.NoorApp;
    calculateToday();
    const info = getNextPrayerInfo();
    const loc = getCoords();
    const methodLabel = METHODS.find(m => m[0] === Number(S.m || 5))?.[1] || METHODS[0][1];

    app.innerHTML = `
      <h2>مواقيت الصلاة (دون إنترنت)</h2>
      <div class="card hero">
        <div class="mut">${loc.name} · ${getTz()}</div>
        <div style="margin-top:4px">الصلاة القادمة: <b id="prayer-next-name" class="accent-text">${info?.name || '—'}</b></div>
        <div id="prayer-countdown" style="font-size:2.1rem;font-weight:700;color:#f4d97a;margin-top:4px">${N(info?.countdown || '00:00:00')}</div>
      </div>

      <div class="card">
        <div class="row">
          <select aria-label="اختر المحافظة" onchange="NoorPrayer.selectCity(this.value)">
            ${CITIES.map(c => `<option value="${c[0]}" ${!S.useGps && c[0] === S.city ? 'selected' : ''}>${c[0]}</option>`).join('')}
          </select>
          <button class="btn btn-outline" type="button" onclick="NoorPrayer.useMyGps()">📍 استخدام موقعي (GPS)</button>
        </div>
        <div class="row" style="margin-top:8px">
          <select aria-label="طريقة الحساب" onchange="NoorApp.S.m=+this.value;NoorApp.sv();NoorPrayer.calculateToday();NoorPrayer.renderPrayer()">
            ${METHODS.map(([id, label]) => `<option value="${id}" ${Number(S.m || 5) === id ? 'selected' : ''}>${label}</option>`).join('')}
          </select>
          <select aria-label="مذهب العصر" onchange="NoorApp.S.madhab=this.value;NoorApp.sv();NoorPrayer.calculateToday();NoorPrayer.renderPrayer()">
            <option value="shafi" ${S.madhab !== 'hanafi' ? 'selected' : ''}>العصر: الجمهور (الشافعي/المالكي/الحنبلي)</option>
            <option value="hanafi" ${S.madhab === 'hanafi' ? 'selected' : ''}>العصر: الحنفي</option>
          </select>
        </div>
      </div>

      ${times.map(p => `
        <div class="card row prayer-row ${info?.name === p.name ? 'next-up' : ''}">
          <b>${p.name}</b>
          <span>${N(p.time)}</span>
        </div>`).join('')}

      <div class="mut">الطريقة: ${methodLabel} · حساب فلكي محلي ١٠٠٪ عبر مكتبة Adhan.js (يراعي التوقيت الصيفي والشتوي تلقائيًا).</div>

      <div class="card">
        <b>🔔 التنبيهات والأذان</b>
        <div class="actions-row">
          <button class="btn ${S.n.on ? 'btn-gold' : ''}" type="button" onclick="NoorPrayer.toggleNotifications()">${S.n.on ? 'إيقاف التنبيهات' : 'تفعيل التنبيهات'}</button>
          <button class="btn btn-outline" type="button" onclick="NoorApp.S.n.adhan=!NoorApp.S.n.adhan;NoorApp.sv();NoorPrayer.renderPrayer()">صوت الأذان: ${S.n.adhan ? 'مفعّل' : 'موقوف'}</button>
          <button class="btn btn-outline" type="button" onclick="NoorPrayer.testAlert()">اختبار</button>
          <button class="btn btn-outline" type="button" onclick="NoorPrayer.stopAdhan()">إيقاف الصوت</button>
        </div>
        <div class="row" style="margin-top:8px">
          <select aria-label="صوت الأذان" onchange="NoorApp.S.n.sound=this.value;NoorApp.sv()">
            <option value="adhan1" ${S.n.sound === 'adhan1' ? 'selected' : ''}>أذان الحرم المكي</option>
            <option value="adhan2" ${S.n.sound === 'adhan2' ? 'selected' : ''}>أذان الشيخ محمد رفعت</option>
          </select>
          <select aria-label="التنبيه المسبق" onchange="NoorApp.S.n.pre=+this.value;NoorApp.sv()">
            ${[0, 10, 15, 30].map(m => `<option value="${m}" ${Number(S.n.pre) === m ? 'selected' : ''}>${m ? 'تنبيه قبل الصلاة بـ ' + N(m) + ' دقيقة' : 'عند دخول الوقت فقط'}</option>`).join('')}
          </select>
        </div>
        <p class="mut" style="margin-bottom:0">تبدأ مراقبة المواقيت فور فتح التطبيق. يعمل الصوت والتنبيه ما دام المتصفح أو التطبيق المثبّت مفتوحًا في الخلفية.</p>
      </div>
    `;
  }

  /* ---- Qibla (Offline via adhan.Qibla) ---- */
  function renderQibla() {
    const app = document.getElementById('app');
    const loc = getCoords();
    app.innerHTML = `
      <h2>اتجاه القبلة الشريفة</h2>
      <div class="card" style="text-align:center">
        <div class="actions-row" style="justify-content:center;margin-top:0">
          <button class="btn" type="button" onclick="NoorPrayer.detectQibla()">📍 تحديد موقعي وتشغيل البوصلة</button>
          <button class="btn btn-outline" type="button" onclick="NoorPrayer.calibrateQibla()">🔄 معايرة</button>
        </div>
        <div class="compass" aria-label="بوصلة القبلة">
          <span class="compass-label n">ش</span>
          <span class="compass-label s">ج</span>
          <span class="compass-label e">ق</span>
          <span class="compass-label w">غ</span>
          <div id="qibla-needle" class="needle"></div>
        </div>
        <div id="qibla-info" class="mut"></div>
      </div>
    `;
    setQiblaCoords(loc.lat, loc.lng, `(بحسب ${loc.name})`);
  }

  function setQiblaCoords(lat, lng, note) {
    if (typeof window.adhan === 'undefined') return;
    const coords = new window.adhan.Coordinates(lat, lng);
    qiblaBearing = window.adhan.Qibla(coords);
    const infoEl = document.getElementById('qibla-info');
    const needle = document.getElementById('qibla-needle');
    const { N } = window.NoorApp;
    if (infoEl) infoEl.innerHTML = `اتجاه القبلة: <b>${N(Math.round(qiblaBearing))}°</b> من الشمال الحقيقي ${note}`;
    if (needle) needle.style.transform = `rotate(${qiblaBearing}deg)`;
  }

  function detectQibla() {
    const loc = getCoords();
    const fallback = () => {
      setQiblaCoords(loc.lat, loc.lng, `(بحسب ${loc.name} لعدم توفر إذن الموقع)`);
      startCompassSensor();
    };
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(
      pos => {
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
    } catch {}

    if (orientationHandler) {
      window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
      window.removeEventListener('deviceorientation', orientationHandler, true);
    }

    orientationHandler = e => {
      const heading = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null);
      const needle = document.getElementById('qibla-needle');
      if (heading != null && needle && qiblaBearing != null) {
        got = true;
        needle.style.transform = `rotate(${qiblaBearing - heading}deg)`;
      }
    };
    window.addEventListener('deviceorientationabsolute', orientationHandler, true);
    window.addEventListener('deviceorientation', orientationHandler, true);

    setTimeout(() => {
      const infoEl = document.getElementById('qibla-info');
      if (!got && infoEl && !infoEl.dataset.warned) {
        infoEl.dataset.warned = '1';
        infoEl.innerHTML += '<br>⚠️ لا يتوفر مستشعر بوصلة حي في هذا الجهاز؛ وجّه أعلى الشاشة نحو الشمال الحقيقي ثم اتبع السهم.';
      }
    }, 2200);
  }

  function calibrateQibla() {
    window.NoorApp.toast('حرّك الجهاز على شكل رقم 8 في الهواء وابتعد عن المعادن');
    startCompassSensor();
  }

  window.NoorPrayer = {
    CITIES,
    METHODS,
    init,
    calculateToday,
    getNextPrayerInfo,
    selectCity,
    useMyGps,
    toggleNotifications,
    testAlert,
    playAdhan,
    stopAdhan,
    renderPrayer,
    renderQibla,
    detectQibla,
    calibrateQibla
  };
})();
