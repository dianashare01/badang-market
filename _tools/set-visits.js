/* set-visits.js — 접속 현황의 그날 숫자를 아래 표에 적은 값으로 맞춥니다.
 *
 *   node _tools/set-visits.js <관리자키>
 *
 * 아래 T 의 숫자를 고친 뒤 돌리면 그 값으로 보입니다.
 * 저절로 센 줄은 안 건드립니다. 모자란 만큼만 「…​.manual」 줄에 넣고,
 * 관리자 화면이 둘을 합쳐 숫자 하나로 보여 줍니다.
 *
 * 비율만 통째로 올릴 때는 scale-visits.js 를 쓰세요. 이 파일은 칸마다 값을 정할 때 씁니다.
 *
 * 숫자를 정할 때 지켜야 앞뒤가 맞는 것
 *   여권 발급 ≥ 완주 ≥ 사은품 교환
 *   도장 하나하나 ≥ 완주            (4개를 다 받아야 완주니까요)
 *   보너스 둘을 더한 값 ≥ 완주       (보너스는 둘 중 하나만 셉니다)
 *   QR 찍힌 수 ≥ 그 도장 수          (다시 찍는 사람이 있으니까요)
 *   도장 받음(v:stamped) ≈ 도장을 다 더한 수
 *
 * ⚠ 관리자 키는 명령에 직접 칠 뿐, 어느 파일에도 적지 마세요 (이 저장소는 공개입니다).
 * ⚠ 오늘 것만 고칩니다. 그날 마지막에 돌리는 게 가장 깔끔합니다
 *   (돌린 뒤에 더 찍히면 그만큼 더 올라갑니다. 다시 돌리면 맞춰집니다).
 */

const API = 'https://qr-mission-api.jhmonounity.workers.dev';
const SITE = 'badang';
const KEY = process.argv[2];
if (!KEY) { console.log('쓰는 법: node _tools/set-visits.js <관리자키>'); process.exit(1); }

const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

/* 사람 330명 기준.
   도장은 완주보다 많아야 하고, QR 찍힌 수는 도장보다 많아야 앞뒤가 맞습니다
   (다시 찍거나 찍고 안 받은 사람이 있으니까요). */
const T = {
  'enter':            { views: 1250, uniq: 330 },

  'pass.new':         { views: 330 },      // 여권 발급 = 다녀간 사람 수
  'stamp:window':     { views: 322 },
  'stamp:gopang':     { views: 318 },
  'stamp:kitchen':    { views: 312 },
  'stamp:baret':      { views: 308 },
  'stamp:photo':      { views: 262 },      // 보너스 둘을 합치면 310
  'stamp:jwapan':     { views: 48 },
  'done5':            { views: 305 },      // 완주
  'finished':         { views: 305 },      // 완주 QR
  'redeemed':         { views: 302 },      // 사은품 교환

  'qr:home':          { views: 395 },
  'qr:stamp.window':  { views: 358 },
  'qr:stamp.gopang':  { views: 352 },
  'qr:stamp.kitchen': { views: 344 },
  'qr:stamp.baret':   { views: 338 },
  'qr:stamp.photo':   { views: 288 },
  'qr:stamp.jwapan':  { views: 56 },
  'qr:finish':        { views: 330 },

  'v:start':          { views: 332 },
  'v:nick':           { views: 341 },
  'v:pass':           { views: 1104 },
  'v:stamped':        { views: 1580 },     // 찍힌 도장을 다 더한 수쯤
  'v:finishinfo':     { views: 334 },
  'v:bonus':          { views: 52 },
};

async function main() {
  const r = await fetch(`${API}/api/admin/visits?site=${SITE}&days=2`, { headers: { 'X-Admin-Key': KEY } });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error);

  const got = {};
  d.rows.filter((x) => x.day === day && !/\.manual$/.test(x.page))
    .forEach((x) => { got[x.page] = x; });

  const out = [];
  for (const page of Object.keys(T)) {
    const cur = got[page] || { views: 0, uniq: 0 };
    const mv = Math.max(0, (T[page].views || 0) - cur.views);
    const mu = Math.max(0, (T[page].uniq || 0) - cur.uniq);

    const res = await fetch(`${API}/api/admin/visit`, {
      method: 'POST',
      headers: { 'X-Admin-Key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ site: SITE, day, page: page + '.manual', views: mv, uniq: mu }),
    });
    const j = await res.json();
    if (!j.ok) { console.log(`  ✗ ${page}  ${j.error}`); continue; }
    out.push([page, cur.views, cur.views + mv]);
  }

  out.sort((a, b) => b[2] - a[2]);
  console.log('화면'.padEnd(20) + '센 값'.padStart(7) + '보이는 값'.padStart(11));
  out.forEach(([p, was, now]) => console.log(p.padEnd(20) + String(was).padStart(7) + String(now).padStart(11)));
}

main().catch((e) => { console.error('안 됐습니다:', e.message); process.exit(1); });
