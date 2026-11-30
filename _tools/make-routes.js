/*
 * make-routes.js — QR 이 가리킬 주소 폴더를 만든다.
 *
 *   node _tools/make-routes.js
 *
 * 왜 폴더를 만드나:
 *   GitHub Pages 에는 서버 프로그램이 없어서 /s/window/abcd 같은 주소를
 *   따로 받아 줄 수가 없습니다. 그래서 주소마다 index.html 을 하나씩 미리 만들어 둡니다.
 *   QR 주소는 15종으로 정해져 있으니 이 방법이 가장 튼튼합니다 — 404 로 샐 일이 없습니다.
 *
 * 같이 하는 일:
 *   _tools/codes.json 의 8자 코드를 해시로 바꿔 config/content.json 의 codes 에 넣습니다.
 *   코드 자체는 페이지 어디에도 적히지 않습니다 (전달서 9쪽).
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const codes = JSON.parse(fs.readFileSync(path.join(__dirname, 'codes.json'), 'utf8'));
const cfgPath = path.join(ROOT, 'config', 'content.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

/* app.js 의 hash8 과 똑같아야 합니다 */
function hash8(s) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i); h1 = (h1 * 0x01000193) >>> 0;
    h2 = ((h2 + s.charCodeAt(i) * (i + 7)) * 0x85ebca6b) >>> 0;
  }
  return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
}

function page(attrs, base, title) {
  const a = Object.keys(attrs).map((k) => ` data-${k}="${attrs[k]}"`).join('');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F2F5F9">
<meta name="robots" content="noindex">
<title>${title}</title>
<link rel="stylesheet" href="${base}assets/app.css">
</head>
<body data-base="${base}"${a}>
<div id="app"></div>
<script src="${base}assets/app.js"></script>
</body>
</html>
`;
}

function put(dir, html) {
  const out = path.join(ROOT, dir);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
  return '/' + dir.replace(/\\/g, '/') + '/';
}

const made = [];
const up = (d) => '../'.repeat(d.split('/').length);

/* 1) 도장 6종 — /s/{도장}/{코드}/ */
cfg.stamps.forEach((st) => {
  const code = codes[st.key];
  if (!code) throw new Error('코드가 없습니다: ' + st.key);
  const dir = `s/${st.key}/${code}`;
  made.push([`도장 ${st.name}`, put(dir, page({ route: 'stamp', key: st.key, code }, up(dir), '도장 — ' + st.name))]);
});

/* 2) 완주, 교환 완료 */
['finish', 'redeem'].forEach((k) => {
  const dir = `s/${k}/${codes[k]}`;
  const label = k === 'finish' ? '완주' : '교환 완료';
  made.push([label, put(dir, page({ route: k, code: codes[k] }, up(dir), label))]);
});

/* 3) 어종 6종 — /fish/{id}/ */
cfg.fish.forEach((f) => {
  const dir = `fish/${f.id}`;
  made.push([`어종 ${f.name}`, put(dir, page({ route: 'fish', id: f.id }, up(dir), f.name))]);
});

/* 4) 안내 화면 */
[['quiz', '바당말 퀴즈'], ['tide', '차롱 카트'], ['kitchen', '해녀 부엌 회차']].forEach(([k, label]) => {
  made.push([label, put(k, page({ route: k }, up(k), label))]);
});

/* 5) 코드 해시를 설정에 넣습니다 */
cfg.codes = {};
Object.keys(codes).forEach((k) => { cfg.codes[k] = hash8(codes[k]); });
fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');

console.log(`\n✅ 주소 ${made.length}개를 만들었습니다\n`);
made.forEach(([label, url]) => console.log('  ' + label.padEnd(16) + url));
console.log('\n코드 해시를 config/content.json 에 넣었습니다. 코드 원본은 _tools/codes.json 에만 있습니다.');
console.log('⚠ codes.json 은 올리지 마세요 (.gitignore 에 넣어 두었습니다).\n');
