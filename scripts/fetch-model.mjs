// ينزّل موديل التسميع (v3 lite) والمرجع مرة واحدة، ويتحقق من الـ sha256
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BASE = 'https://tilawa.dev/v3';
const FILES = [
  { url: BASE + '/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx',
    out: 'www/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx',
    sha: '532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a' },
  { url: BASE + '/models/tilawa-v3-lite-c16-l256-int8/1/manifest.json',
    out: 'www/models/tilawa-v3-lite-c16-l256-int8/1/manifest.json', sha: null },
  { url: BASE + '/reference/ref-v3.json',
    out: 'www/reference/ref-v3.json',
    sha: '9e9cdfa8e6cf394306b0980d9a0db33040aa187fbb1ad2c797271eaf555ed077' }
];

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('فشل التنزيل ' + url + ' → ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

for (const f of FILES) {
  const out = path.resolve(f.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (fs.existsSync(out) && fs.statSync(out).size > 0) {
    console.log('موجود بالفعل: ' + f.out);
    continue;
  }
  console.log('بننزّل ' + f.url);
  const buf = await get(f.url);
  if (f.sha) {
    const h = crypto.createHash('sha256').update(buf).digest('hex');
    if (h !== f.sha) throw new Error('sha256 مش مطابق لـ ' + f.out);
  }
  fs.writeFileSync(out, buf);
  console.log('تم: ' + f.out + ' (' + Math.round(buf.length / 1048576) + 'MB)');
}
console.log('كل ملفات الموديل جاهزة.');
