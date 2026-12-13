/* NoorShareCard — بطاقة صورة للمشاركة (حديث/ذكر، وبطاقة الآية في
   quran.js بنفس الهوية). رسم Canvas محلي بالكامل دون إنترنت،
   وحفظ/مشاركة حقيقيان داخل APK عبر Filesystem+Share لأن تحميل
   Blob لا ينتج ملفًا في WebView. النص كما هو من مصدره داخل
   التطبيق مع نسبته أسفل البطاقة. */
(() => {
  'use strict';

  const PALETTES = {
    emerald: { bg1: '#166950', bg2: '#072a1f', fg: '#ffffff', gold: '#e5c158', muted: '#d8e7df' },
    parchment: { bg1: '#f8f0da', bg2: '#ead9b3', fg: '#1f1810', gold: '#946b14', muted: '#5c4832' },
    night: { bg1: '#162620', bg2: '#080f0c', fg: '#f2ebd9', gold: '#d4af37', muted: '#b6c5bd' }
  };

  function wrapLines(measure, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
      const test = current ? current + ' ' + w : w;
      if (measure(test) > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawCornerStar(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // card: {kindLabel, text, attribution, fileName}
  async function draw(card, theme) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas || !card) return;
    try { await document.fonts.ready; } catch (e) {}
    document.querySelectorAll('[data-card-theme]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cardTheme === theme);
      btn.setAttribute('aria-pressed', String(btn.dataset.cardTheme === theme));
    });
    const ctx = canvas.getContext('2d');
    const W = 1080, H = 1080;
    const p = PALETTES[theme] || PALETTES.emerald;
    const grad = ctx.createRadialGradient(W / 2, H * 0.42, 60, W / 2, H / 2, W * 0.72);
    grad.addColorStop(0, p.bg1);
    grad.addColorStop(1, p.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 2;
    ctx.strokeRect(54, 54, W - 108, H - 108);
    drawCornerStar(ctx, 84, 84, 16, p.gold);
    drawCornerStar(ctx, W - 84, 84, 16, p.gold);
    drawCornerStar(ctx, 84, H - 84, 16, p.gold);
    drawCornerStar(ctx, W - 84, H - 84, 16, p.gold);

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.gold;
    ctx.font = 'bold 30px Cairo, sans-serif';
    ctx.fillText('۞  ' + card.kindLabel + '  ۞', W / 2, 118);
    ctx.strokeStyle = p.gold;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(220, 158);
    ctx.lineTo(W - 220, 158);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const text = String(card.text || '');
    const len = text.length;
    const ratio = len > 700 ? 1.55 : len > 350 ? 1.7 : 1.9;
    const maxW = W - 170;
    let fontSize = len > 900 ? 27 : len > 550 ? 32 : len > 300 ? 38 : len > 150 ? 44 : 52;
    const setFont = () => {
      ctx.font = fontSize + "px 'QuranMarks', UthmanicHafs, Scheherazade, Cairo, serif";
    };
    setFont();
    let lines = wrapLines(t => ctx.measureText(t).width, text, maxW);
    while (lines.length * fontSize * ratio > 600 && fontSize > 16) {
      fontSize -= 2;
      setFont();
      lines = wrapLines(t => ctx.measureText(t).width, text, maxW);
    }
    const lineH = fontSize * ratio;
    const startY = 500 - (lines.length * lineH) / 2 + lineH / 2;
    ctx.fillStyle = p.fg;
    lines.forEach((line, idx) => ctx.fillText(line, W / 2, startY + idx * lineH));

    ctx.strokeStyle = p.gold;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(260, H - 215);
    ctx.lineTo(W - 260, H - 215);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.gold;
    ctx.font = 'bold 30px Cairo, sans-serif';
    // النسبة قد تطول: صغّر حتى تسع سطرًا واحدًا.
    let attrSize = 30;
    while (ctx.measureText(card.attribution || '').width > W - 170 && attrSize > 18) {
      attrSize -= 2;
      ctx.font = 'bold ' + attrSize + 'px Cairo, sans-serif';
    }
    ctx.fillText(card.attribution || '', W / 2, H - 155);
    ctx.fillStyle = p.muted;
    ctx.font = '24px Cairo, sans-serif';
    ctx.fillText('نور الإسلام – Noor Al Islam', W / 2, H - 96);
  }

  let current = null;
  let lastTrigger = null;

  function esc(s) {
    return window.NoorSearch ? window.NoorSearch.escapeHtml(String(s || '')) : String(s || '');
  }

  function open(card, triggerEl) {
    const root = document.getElementById('modal-root');
    if (!root || !card) return;
    current = card;
    if (root.classList.contains('hidden')) lastTrigger = triggerEl || document.activeElement;
    root.classList.remove('hidden');
    root.onclick = e => { if (e.target && e.target.id === 'modal-root') close(); };
    root.innerHTML =
      '<div class="modal-box" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="share-card-title">' +
        '<div class="row"><b id="share-card-title">بطاقة مشاركة ' + esc(card.kindLabel) + '</b>' +
        '<button class="btn btn-outline" type="button" onclick="NoorShareCard.close()">إغلاق ✕</button></div>' +
        '<div class="actions-row">' +
          '<button class="btn btn-outline active" data-card-theme="emerald" type="button" aria-pressed="true" onclick="NoorShareCard.drawTheme(\'emerald\')">أخضر وذهبي</button>' +
          '<button class="btn btn-outline" data-card-theme="parchment" type="button" aria-pressed="false" onclick="NoorShareCard.drawTheme(\'parchment\')">ورقي كريمي</button>' +
          '<button class="btn btn-outline" data-card-theme="night" type="button" aria-pressed="false" onclick="NoorShareCard.drawTheme(\'night\')">ليلي داكن</button>' +
        '</div>' +
        '<canvas id="share-canvas" width="1080" height="1080"></canvas>' +
        '<div class="row">' +
          '<button class="btn" type="button" onclick="NoorShareCard.save()">حفظ الصورة (PNG)</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorShareCard.share()">مشاركة</button>' +
        '</div>' +
      '</div>';
    draw(card, 'emerald');
    const box = root.querySelector('.modal-box');
    if (box) box.focus();
  }

  function close() {
    const root = document.getElementById('modal-root');
    if (root) {
      root.onclick = null;
      root.classList.add('hidden');
      root.innerHTML = '';
    }
    current = null;
    if (lastTrigger && document.contains(lastTrigger)) {
      try { lastTrigger.focus(); } catch (e) {}
    }
    lastTrigger = null;
  }

  function isNative() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform &&
      window.Capacitor.isNativePlatform());
  }

  // حفظ/مشاركة PNG: داخل APK عبر Filesystem+Share (تحميل Blob لا
  // ينتج ملفًا في WebView)، وعلى الويب مشاركة ملف أو تحميل عادي.
  async function saveOrShare(wantShare) {
    const canvas = document.getElementById('share-canvas');
    if (!canvas || !current) return;
    const fileName = current.fileName || 'noor-card.png';
    const dataUrl = canvas.toDataURL('image/png');
    if (isNative()) {
      const cap = window.Capacitor;
      const FS = cap.Plugins && cap.Plugins.Filesystem;
      const Share = cap.Plugins && cap.Plugins.Share;
      if (FS) {
        try {
          const res = await FS.writeFile({
            path: fileName,
            data: dataUrl.split(',')[1],
            directory: 'CACHE',
            recursive: false
          });
          if (Share && res && res.uri) {
            await Share.share({
              title: current.kindLabel,
              dialogTitle: wantShare ? 'شارك البطاقة' : 'احفظ الصورة خارج التطبيق',
              url: res.uri
            });
            window.NoorApp.toast('البطاقة جاهزة — احفظها أو شاركها من القائمة');
            return;
          }
        } catch (e) {
          window.NoorApp.toast('تعذّر حفظ البطاقة على الجهاز');
          return;
        }
      }
    }
    canvas.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], fileName, { type: 'image/png' });
      if (wantShare && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: current.kindLabel });
          return;
        } catch (e) {}
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      window.NoorApp.toast('تم حفظ البطاقة');
    });
  }

  const api = {
    open,
    close,
    drawTheme: theme => { if (current) draw(current, theme); },
    save: () => saveOrShare(false),
    share: () => saveOrShare(true),
    // لبطاقة الآية في quran.js: نفس الحفظ الأصلي داخل APK.
    saveCanvasNative: async (canvas, fileName, title) => {
      const keep = current;
      current = { fileName, kindLabel: title || 'بطاقة' };
      try { await saveOrShare(true); } finally { current = keep; }
    },
    _wrapLines: wrapLines
  };

  if (typeof window !== 'undefined') window.NoorShareCard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
