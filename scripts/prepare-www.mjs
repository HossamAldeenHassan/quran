// يجهّز مجلد www للتطبيق مع الحفاظ على الملفات الثقيلة (موديل التسميع + المرجع)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const WWW = path.join(ROOT, 'www');
const KEEP = ['models', 'reference'];
const TMP = path.join(ROOT, '.heavy-keep');

// ١) نحفظ الملفات الثقيلة لو موجودة
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
for (const d of KEEP) {
  const src = path.join(WWW, d);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(TMP, d), { recursive: true });
    console.log('حفظنا www/' + d);
  }
}

// ٢) نعيد بناء www
fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(path.join(WWW, 'data', 'align'), { recursive: true });

for (const f of ['index.html', 'tarteel-test.html', 'hifz-test.html', 'styles.css', 'manifest.json', 'sw.js']) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(WWW, f));
}

const dataDir = path.join(ROOT, 'data');
if (fs.existsSync(dataDir)) {
  for (const f of fs.readdirSync(dataDir)) {
    if (f.endsWith('.json')) fs.copyFileSync(path.join(dataDir, f), path.join(WWW, 'data', f));
  }
}

const alignDir = path.join(ROOT, 'data', 'align');
if (fs.existsSync(alignDir)) {
  for (const f of fs.readdirSync(alignDir)) {
    if (f.endsWith('.json')) fs.copyFileSync(path.join(alignDir, f), path.join(WWW, 'data', 'align', f));
  }
}

for (const d of ['js', 'fonts', 'lib', 'assets', 'audio']) {
  const src = path.join(ROOT, d);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(WWW, d), { recursive: true });
}

// ٣) نرجّع الملفات الثقيلة
for (const d of KEEP) {
  const saved = path.join(TMP, d);
  if (fs.existsSync(saved)) {
    fs.cpSync(saved, path.join(WWW, d), { recursive: true });
    console.log('رجّعنا www/' + d);
  }
}
fs.rmSync(TMP, { recursive: true, force: true });

const modelPath = path.join(WWW, 'models', 'tilawa-v3-lite-c16-l256-int8', '1', 'model.onnx');
const refPath = path.join(WWW, 'reference', 'ref-v3.json');
if (!fs.existsSync(modelPath)) {
  console.log('');
  console.log('تنبيه: مفيش موديل في www/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx');
  console.log('شغّل: npm run fetch:model');
}
if (!fs.existsSync(refPath)) {
  console.log('');
  console.log('تنبيه: مفيش مرجع في www/reference/ref-v3.json — شغّل: npm run fetch:model');
}

console.log('Prepared www directory');
