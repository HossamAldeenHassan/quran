/* إصلاح تحميل AudioWorklet على Android WebView (تطبيق Capacitor):
   حزمة Tilawa تسجّل معالج الميكروفون من Blob URL، وWebView يرفض
   تحميل وحدة worklet من blob: فيفشل التسميع قبل أن يبدأ.
   هنا نعترض addModule على أي AudioContext جديد: أي رابط blob:
   يُستبدل بملف حقيقي من نفس الأصل (lib/tilawa/tilawa-tap.worklet.js)
   يسجّل المعالج نفسه "tilawa-tap". لو فشل الملف نرجع للرابط الأصلي.
   يُحمَّل قبل أي كود تسميع في tarteel-test.html وhifz-test.html.

   وحارس ميكروفون (NoorMicGuard): داخل SDK، لو نجح getUserMedia ثم
   فشل addModule، مسار الخطأ لا يوقف الـtracks ولا يغلق الـcontext
   (يحرّر prepared فقط، وهو غير موجود في مسارنا) فيبقى الميكروفون
   مفتوحًا. لذلك نتتبّع كل stream/context يُفتح في الصفحة، وعند فشل
   بدء الاستماع أو مغادرة الصفحة توقف الصفحات كل شيء صراحة.
   الإيقاف الطبيعي يظل مسؤولية SDK (mic.stop: tracks + context +
   انتظار آخر استدلال + إنهاء الجلسة) والحارس idempotent فوقه. */
(function () {
  'use strict';
  var WORKLET_URL = './lib/tilawa/tilawa-tap.worklet.js';
  var liveStreams = [];
  var liveContexts = [];

  function trackStream(stream) {
    if (stream && liveStreams.indexOf(stream) === -1) liveStreams.push(stream);
    return stream;
  }
  function trackContext(ctx) {
    if (ctx && liveContexts.indexOf(ctx) === -1) liveContexts.push(ctx);
    return ctx;
  }

  /* إيقاف قسري لكل ميكروفون/context مفتوح في الصفحة. يُستدعى عند
     فشل بدء الاستماع وعند pagehide فقط — لا أثناء جلسة سليمة،
     حتى لا يمسّ تسجيل الجلسة الاختياري (ميكروفون ثانٍ مستقل). */
  window.NoorMicGuard = {
    stopAll: function () {
      liveStreams.splice(0).forEach(function (stream) {
        try {
          stream.getTracks().forEach(function (t) {
            try { t.stop(); } catch (e) {}
          });
        } catch (e) {}
      });
      liveContexts.splice(0).forEach(function (ctx) {
        try {
          if (ctx.state !== 'closed') {
            var p = ctx.close();
            if (p && p.catch) p.catch(function () {});
          }
        } catch (e) {}
      });
    }
  };

  /* تتبّع streams الميكروفون دون تغيير سلوك getUserMedia: نفس
     الـpromise ونفس الخطأ، فقط نسجّل النجاح للحارس. */
  try {
    var md = navigator.mediaDevices;
    if (md && typeof md.getUserMedia === 'function' && !md.__noorMicGuard) {
      var origGUM = md.getUserMedia.bind(md);
      md.getUserMedia = function (constraints) {
        return origGUM(constraints).then(trackStream);
      };
      md.__noorMicGuard = true;
    }
  } catch (e) { /* بيئة بلا mediaDevices: رسالة الخطأ تتكفل */ }

  function patchContext(ctx) {
    try {
      trackContext(ctx);
      if (!ctx || !ctx.audioWorklet || ctx.__noorWorkletPatched) return ctx;
      var origAdd = ctx.audioWorklet.addModule.bind(ctx.audioWorklet);
      ctx.audioWorklet.addModule = function (url, options) {
        if (typeof url === 'string' && url.indexOf('blob:') === 0) {
          return origAdd(WORKLET_URL, options).catch(function () {
            return origAdd(url, options);
          });
        }
        return origAdd(url, options);
      };
      ctx.__noorWorkletPatched = true;
    } catch (e) { /* بيئة بلا worklet: اترك السلوك الأصلي */ }
    return ctx;
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Orig = window[name];
    if (typeof Orig !== 'function' || Orig.__noorPatched) return;
    function PatchedAudioContext() {
      // Reflect.construct keeps the real prototype chain (instanceof
      // AudioContext / BaseAudioContext keep working for the SDK).
      var ctx = (typeof Reflect !== 'undefined' && Reflect.construct)
        ? Reflect.construct(Orig, Array.prototype.slice.call(arguments), Orig)
        : new (Function.prototype.bind.apply(Orig, [null].concat([].slice.call(arguments))))();
      return patchContext(ctx);
    }
    PatchedAudioContext.prototype = Orig.prototype;
    try { Object.setPrototypeOf(PatchedAudioContext, Orig); } catch (e) {}
    PatchedAudioContext.__noorPatched = true;
    try { window[name] = PatchedAudioContext; } catch (e) {}
  });
  /* رسالة عربية واضحة تفرّق رفض الإذن عن فشل التحميل/التشغيل.
     SDK يغلّف أخطاء الميكروفون في MicrophoneError مع reason:
     denied | insecure-context | unavailable، والرسالة الأصلية
     محفوظة — نفحص reason أولًا ثم الاسم/الرسالة احتياطيًا. */
  window.NoorMicError = function (e) {
    var name = (e && e.name) || '';
    var reason = (e && e.reason) || '';
    var msg = String((e && e.message) || e || '');
    if (reason === 'denied' || name === 'NotAllowedError' ||
        /permission|denied|not allowed/i.test(msg)) {
      return 'إذن الميكروفون مرفوض — اسمح للتطبيق باستخدام الميكروفون من إعدادات الهاتف ثم حاول مرة أخرى.';
    }
    if (reason === 'insecure-context' || /secure context/i.test(msg)) {
      return 'الميكروفون يحتاج اتصالًا آمنًا (HTTPS) — افتح التطبيق أو الموقع الرسمي وحاول مرة أخرى.';
    }
    if (name === 'NotFoundError' || /no.*(microphone|device)|not found/i.test(msg)) {
      return 'لم يتم العثور على ميكروفون على هذا الجهاز.';
    }
    if (/worklet|addModule/i.test(msg)) {
      return 'تعذّر تجهيز معالج الصوت على هذا الجهاز — أغلق التطبيق وافتحه ثم حاول مرة أخرى، وإن تكرر حدّث التطبيق.';
    }
    return 'تعذّر تشغيل الميكروفون — تأكد من إذن الميكروفون وحاول مرة أخرى.';
  };
})();
