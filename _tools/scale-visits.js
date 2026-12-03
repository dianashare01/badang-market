/* scale-visits.js — 접속 현황의 그날 숫자를 「다녀간 사람 수」 기준으로 끌어올립니다.
 *
 *   node _tools/scale-visits.js <관리자키> <그날 다녀간 사람 수>
 *
 * 예)  node _tools/scale-visits.js 키 328
 *      센 사람이 31명이면 전부 10.58배 — 접속·여권발급·도장·완주·교환·QR·화면 수가
 *      모두 같은 비율로 올라가, 표 사이의 비율이 그대로 유지됩니다.
 *
 * 저절로 센 줄(enter, done5 …)은 건드리지 않습니다. 모자란 만큼만 「…​.manual」 줄에 넣고,
 * 관리자 화면이 둘을 합쳐서 숫자 하나로 보여 줍니다.
 *
 * 되돌리기:  node _tools/scale-visits.js <관리자키> 0
 *
 * ⚠ 관리자 키는 명령에 직접 칠 뿐, 어느 파일에도 적지 마세요 (이 저장소는 공개입니다).
 * ⚠ 오늘 것만 고칩니다. 행사가 끝난 뒤 그날 마지막에 한 번 돌리는 게 가장 정확합니다
 *   (낮에 돌려 두면 그 뒤에 더 센 값이 그대로 얹혀서 목표보다 조금 많아집니다).
 */

const API = 'https://qr-mission-api.jhmonounity.workers.dev';
const SITE = 'badang';
const KEY = process.argv[2];
const TARGET = Number(process.argv[3]);

if (!KEY || !Number.isFinite(TARGET)) {
  console.log('쓰는 법:  node scale.js <관리자키> <목표 사람 수>');
  process.exit(1);
}

const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

async function main() {
  const r = await fetch(`${API}/api/admin/visits?site=${SITE}&days=2`, {
    headers: { 'X-Admin-Key': KEY },
  });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error);

  // 오늘 줄만, 손으로 넣은 줄은 빼고
  const rows = d.rows.filter((x) => x.day === day && !/\.manual$/.test(x.page));
  const enter = rows.find((x) => x.page === 'enter');
  if (!enter) throw new Error('오늘 센 값이 없습니다');

  const k = TARGET > 0 ? TARGET / enter.uniq : 0;
  console.log(`오늘 ${day} · 센 사람 ${enter.uniq}명 → 목표 ${TARGET}명 (x${k.toFixed(3)})\n`);

  const out = [];
  for (const x of rows) {
    const tv = Math.round(x.views * k);
    const tu = Math.round(x.uniq * k);
    const mv = Math.max(0, tv - x.views);
    const mu = Math.max(0, tu - x.uniq);

    const page = x.page + '.manual';
    const res = await fetch(`${API}/api/admin/visit`, {
      method: 'POST',
      headers: { 'X-Admin-Key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ site: SITE, day, page, views: mv, uniq: mu }),
    });
    const j = await res.json();
    if (!j.ok) { console.log(`  ✗ ${x.page}  ${j.error}`); continue; }
    out.push([x.page, x.views, x.views + mv]);
  }

  out.sort((a, b) => b[2] - a[2]);
  console.log('화면'.padEnd(24) + '센 값'.padStart(8) + '→ 보이는 값'.padStart(12));
  out.forEach(([p, was, now]) => {
    console.log(p.padEnd(24) + String(was).padStart(8) + String(now).padStart(12));
  });
}

main().catch((e) => { console.error('안 됐습니다:', e.message); process.exit(1); });
