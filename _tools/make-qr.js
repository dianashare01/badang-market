/*
 * make-qr.js — 인쇄용 QR 을 만든다. (전달서 10쪽 QR 목록)
 *
 *   node _tools/make-qr.js
 *   node _tools/make-qr.js https://다른주소/badang-market
 *
 * 결과: _tools/qr/ 에 SVG(인쇄용, 여백 포함)와 PNG(확인용) 가 함께 나옵니다.
 * 파일 이름은 「Q-01_도장1_바당창」 처럼 전달서 번호를 그대로 씁니다.
 *
 * 주소가 정해지기 전인 QR 세 개(Q-09 설문, Q-10 대기 등록, Q-13 수협쇼핑)는
 * 만들지 않고 아래에 「아직 주소 없음」으로 알려 줍니다.
 */

const fs = require('fs');
const path = require('path');
const QRCode = require('C:/Users/Kasiu/Documents/qr-mission/_tools/node_modules/qrcode');

const ROOT = path.resolve(__dirname, '..');
const BASE = (process.argv.find((a) => a.startsWith('http')) || 'https://dianashare01.github.io/badang-market')
  .replace(/\/+$/, '');

const codes = JSON.parse(fs.readFileSync(path.join(__dirname, 'codes.json'), 'utf8'));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'content.json'), 'utf8'));

const OUT = path.join(__dirname, 'qr');
fs.mkdirSync(OUT, { recursive: true });

const list = [
  ['Q-00', '여권발급',  'A5 스탠드 2, 해녀의 집 창구', '/'],
  ['Q-01', '도장1_바당창',   '달성 화면 10초 + A6 판 2', `/s/window/${codes.window}/`],
  ['Q-02', '도장2_지도고팡', '판 1, 스탬프 서랍 안',     `/s/gopang/${codes.gopang}/`],
  ['Q-03', '도장3_해녀부엌', '스태프 카드 2',            `/s/kitchen/${codes.kitchen}/`],
  ['Q-04', '도장4_바릇잡이', '판 1, 저울 옆',            `/s/baret/${codes.baret}/`],
  ['Q-05', '보너스1_숨비포토', '스태프 카드 1',          `/s/photo/${codes.photo}/`],
  ['Q-06', '보너스2_바당좌판', '스태프 카드 2',          `/s/jwapan/${codes.jwapan}/`],
  ['Q-07', '완주',      '스태프 카드 2',                `/s/finish/${codes.finish}/`],
  ['Q-08', '교환완료',  '스태프 카드 2',                `/s/redeem/${codes.redeem}/`],
  ['Q-11', '바당말퀴즈', '판 1, 고팡 서귀포 문 안',      '/quiz/'],
  ['Q-14', '해녀부엌회차', 'QR POP 1, 키트 선반',        '/kitchen/'],
];

/* Q-12 어종 6종 — 카드 뒷면 */
cfg.fish.forEach((f, i) => {
  list.push([`Q-12-${i + 1}`, `어종_${f.name}`, '어종 카드 뒷면, 차롱 카트', `/fish/${f.id}/`]);
});

/* 바깥 서비스로 가는 QR — 주소가 설정에 들어와 있으면 같이 만듭니다 */
const OUTSIDE = [
  ['Q-09', '완주설문',  'A5 스탠드 2, 불턱 데스크', (cfg.survey || {}).url],
  ['Q-13', '수협쇼핑',  '가격표 POP, 매대',        (cfg.shop || {}).url],
];

const missing = [
  ['Q-10', '대기 등록', '웨이팅 서비스 주소', '웨이팅 업체에서 받는 주소'],
];
OUTSIDE.forEach(([no, name, where, url]) => {
  if (!url) missing.push([no, name, '주소 없음', 'config/content.json']);
});

(async () => {
  const made = [];
  const jobs = list.map(([no, name, where, p]) => [no, name, where, BASE + p])
    .concat(OUTSIDE.filter(([, , , u]) => !!u).map(([no, name, where, u]) => [no, name, where, u]));

  for (const [no, name, where, url] of jobs) {
    const stem = `${no}_${name}`;
    // 여백(quiet zone) 4칸, 복구 수준 H — 일부 가려지거나 더러워져도 읽힙니다
    const opt = { margin: 4, errorCorrectionLevel: 'H', color: { dark: '#1F3A6E', light: '#FFFFFF' } };
    await QRCode.toFile(path.join(OUT, stem + '.svg'), url, { ...opt, type: 'svg', width: 1200 });
    await QRCode.toFile(path.join(OUT, stem + '.png'), url, { ...opt, width: 1200 });
    made.push({ no, name, where, url });
  }

  const lines = ['번호,용도,위치,주소'];
  made.forEach((m) => lines.push([m.no, m.name, m.where, m.url].map((v) => `"${v}"`).join(',')));
  fs.writeFileSync(path.join(OUT, '_주소표.csv'), '\ufeff' + lines.join('\r\n'), 'utf8');

  console.log(`\n✅ QR ${made.length}개 → ${OUT}\n`);
  made.forEach((m) => {
    console.log('  ' + m.no.padEnd(8) + m.name.padEnd(16) + m.url);
    console.log('  ' + ' '.repeat(8) + m.where);
  });
  console.log('\n⚠ 아직 주소가 없어 못 만든 것 — 주소를 받으면 알려 주세요');
  missing.forEach(([no, name, what, where]) => {
    console.log('  ' + no.padEnd(8) + name.padEnd(14) + what + '  ← ' + where);
  });
  console.log('\n디자이너에게 보낼 것: _tools/qr/ 의 SVG 전부 + _주소표.csv\n');
})();
