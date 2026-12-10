// يجهّز مجلد www للتطبيق مع الحفاظ على www/models (موديل التسميع الصوتي)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const WWW = path.join(ROOT, 'www');
const KEEP = path.join(WWW, 'models');
const TMP = path.join(ROOT, '.models-keep');

// ١) نحفظ الموديل لو موجود
if (fs.existsSync(KEEP)) {
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.cpSync(KEEP, TMP, { recursive: true });
  console.log('حفظنا www/models');
}

// ٢) نعيد بناء www
fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(path.join(WWW, 'data', 'align'), { recursive: true });

for (const f of ['index.html', 'tarteel-test.html', 'hifz-test.html', 'styles.css', 'manifest.json', 'sw.js']) {
  fs.copyFileSync(path.join(ROOT, f), path.join(WWW, f));
}

for (const f of fs.readdirSync(path.join(ROOT, 'data'))) {
  if (f.endsWith('.json')) fs.copyFileSync(path.join(ROOT, 'data', f), path.join(WWW, 'data', f));
}

const align = path.join(ROOT, 'data', 'align', 'Alafasy_128kbps.json');
if (fs.existsSync(align)) fs.copyFileSync(align, path.join(WWW, 'data', 'align', 'Alafasy_128kbps.json'));

for (const d of ['js', 'fonts', 'lib', 'assets', 'audio']) {
  const src = path.join(ROOT, d);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(WWW, d), { recursive: true });
}

// ٣) نرجّع الموديل
if (fs.existsSync(TMP)) {
  fs.cpSync(TMP, KEEP, { recursive: true });
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('رجّعنا www/models');
}

const modelPath = path.join(WWW, 'models', 'tilawa-v3-lite-c16-l256-int8', '1', 'model.onnx');
if (!fs.existsSync(modelPath)) {
  console.log('');
  console.log('تنبيه: مفيش موديل في www/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx');
  console.log('التسميع الصوتي مش هيشتغل من غير الملف ده.');
}

console.log('Prepared www directory');
