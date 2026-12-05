/* 제주 바당 마켓 — 접속 현황 (관리자)
 *
 * 숫자는 전시 공용 서버(qr-mission)에서 읽어 옵니다. 이 저장소에는 아무것도 저장하지 않습니다.
 * 관리자 키는 이 탭에만 잠깐 남습니다(sessionStorage). 주소에는 절대 넣지 않습니다.
 *
 * 세는 이름(page)은 assets/app.js 의 hit() 이 보냅니다.
 *   enter            어느 경로로든 여권을 열었음
 *   qr:…             어느 QR 로 들어왔는지 (qr:stamp.window, qr:finish, qr:home …)
 *   v:…              어느 화면을 봤는지 (v:pass, v:quiz …)
 *   pass.new         여권을 새로 만든 때
 *   stamp:…          도장이 실제로 찍힌 때 (다시 찍기는 안 셉니다)
 *   done5            도장 5개를 채운 때
 *   finished         완주 QR 로 완주 확인을 받은 때
 *   redeemed         사은품 교환을 마친 때
 */

(function () {
  'use strict';

  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? 'http://127.0.0.1:8787' : 'https://qr-mission-api.jhmonounity.workers.dev';
  var SITE = 'badang';

  var $ = function (s, r) { return (r || document).querySelector(s); };

  var key = '';
  var DATA = null;

  /* 화면에 보여 줄 이름. 없는 것은 받은 이름을 그대로 씁니다. */
  var SPOT = {
    window: '바당 창', gopang: '지도 고팡', kitchen: '해녀 부엌',
    baret: '바릇잡이', photo: '숨비 포토 (보너스)', jwapan: '바당 좌판 (보너스)'
  };

  var QR = {
    'qr:home': '여권 발급 (입구)',
    'qr:finish': '완주 확인',
    'qr:redeem': '사은품 교환 완료',
    'qr:quiz': '바당말 퀴즈',
    'qr:tide': '물때 (차롱 카트)',
    'qr:kitchen': '해녀 부엌 회차',
    'qr:fish': '어종 도감'
  };

  var FLOW = [
    ['pass.new', '닉네임까지 참여 (여권 만듦)'],
    ['stamp:window', '도장 — 바당 창'],
    ['stamp:gopang', '도장 — 지도 고팡'],
    ['stamp:kitchen', '도장 — 해녀 부엌'],
    ['stamp:baret', '도장 — 바릇잡이'],
    ['stamp:photo', '보너스 — 숨비 포토'],
    ['stamp:jwapan', '보너스 — 바당 좌판'],
    ['done5', '도장 5개 채움'],
    ['finished', '완주 확인 (완주 QR)'],
    ['redeemed', '사은품 교환 완료']
  ];

  var VIEW = {
    'v:start': '시작 화면', 'v:nick': '이름 적기', 'v:pass': '여권', 'v:stamped': '도장 받음',
    'v:bonus': '보너스 안내', 'v:finishinfo': '사은품 교환권', 'v:finishagain': '완주 안내 다시',
    'v:desk': '이벤트 데스크 위치', 'v:tide': '물때', 'v:kitchen': '해녀 부엌',
    'v:fishlist': '어종 목록', 'v:fish': '어종 하나', 'v:quiz': '바당말 퀴즈'
  };

  function qrName(p) {
    if (QR[p]) return QR[p];
    var m = /^qr:stamp\.(.+)$/.exec(p);
    if (m) return (SPOT[m[1]] || m[1]) + ' 도장 QR';
    return p.replace(/^qr:/, '');
  }

  /* ── 서버 부르기 ─────────────────────────── */

  function api(path) {
    return fetch(API + path, { headers: { 'X-Admin-Key': key } }).then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok || !d.ok) throw new Error((d && d.error) || '불러오지 못했습니다');
        return d;
      });
    });
  }

  /* ── 셈하기 ─────────────────────────────── */

  function nf(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  function kstDay(back) {
    return new Date(Date.now() + 9 * 3600e3 - (back || 0) * 86400e3).toISOString().slice(0, 10);
  }

  /* 「enter」 와 「enter.manual」 을 같이 셉니다. 화면에는 합친 숫자 하나만 나옵니다.
     enter        — 여권이 저절로 센 수
     enter.manual — 운영자가 손으로 넣은 수 (세기 시작하기 전에 다녀간 분)
     저장은 딴 줄로 해 둡니다. 손으로 넣은 값을 0 으로 다시 넣으면 센 값만 남습니다. */
  function isSame(a, b) { return a === b || a === b + '.manual'; }

  /* 기간 안에서 한 화면의 합 */
  function sum(page, from) {
    var n = { views: 0, uniq: 0 };
    DATA.rows.forEach(function (r) {
      if (!isSame(r.page, page)) return;
      if (from && r.day < from) return;
      n.views += r.views; n.uniq += r.uniq;
    });
    return n;
  }

  /* 처음부터 지금까지의 합 (byPage 는 기간에 관계없이 전체입니다) */
  function all(page) {
    var n = { views: 0, uniq: 0 };
    DATA.byPage.forEach(function (r) {
      if (!isSame(r.page, page)) return;
      n.views += r.views; n.uniq += r.uniq;
    });
    return n;
  }

  /* ── 큰 숫자 ───────────────────────────── */

  /* 손으로 넣은 수는 센 수에 그냥 합쳐서 한 숫자로 보여 줍니다.
     「QR 찍은 사람」은 화면을 연 휴대폰 수입니다 — 들어와서 구경만 한 분도 들어갑니다. */
  function note(n) { return 'QR 찍은 사람 ' + nf(n.uniq) + '명'; }

  function drawStats() {
    var today = sum('enter', DATA.today);
    var week = sum('enter', kstDay(6));
    var ever = all('enter');
    var list = [
      { k: '오늘 접속', v: nf(today.views), s: note(today) },
      { k: '최근 7일', v: nf(week.views), s: note(week) },
      { k: '전체 접속', v: nf(ever.views), s: note(ever) },
      { k: '닉네임까지 참여', v: nf(all('pass.new').views), s: '여권을 만든 사람' },
      { k: '완주 (5/5)', v: nf(all('done5').views), s: '도장을 다 모은 수', hi: true },
      { k: '사은품 교환', v: nf(all('redeemed').views), s: '교환을 마친 수', hi: true }
    ];

    var box = $('#stats');
    box.innerHTML = '';
    list.forEach(function (it) {
      var d = document.createElement('div');
      d.className = 'stat' + (it.hi ? ' hi' : '');
      d.innerHTML = '<div class="k"></div><div class="v"></div><div class="s"></div>';
      d.children[0].textContent = it.k;
      d.children[1].textContent = it.v;
      d.children[2].textContent = it.s;
      box.appendChild(d);
    });

    $('#since').textContent = DATA.since
      ? (DATA.since + ' 부터 세고 있습니다')
      : '아직 기록이 없습니다. 여권을 한 번 열어 보세요.';
  }

  /* ── 날짜별 막대 ───────────────────────── */

  function drawBars() {
    var by = {};
    DATA.rows.forEach(function (r) {
      var d = by[r.day] || (by[r.day] = { enter: 0, uniq: 0, pass: 0, done: 0 });
      if (isSame(r.page, 'enter')) { d.enter += r.views; d.uniq += r.uniq; }
      if (isSame(r.page, 'pass.new')) d.pass += r.views;
      if (isSame(r.page, 'done5')) d.done += r.views;
    });

    var list = [];
    for (var i = DATA.days - 1; i >= 0; i--) {
      var day = kstDay(i);
      list.push({ day: day, d: by[day] || { enter: 0, uniq: 0, pass: 0, done: 0 } });
    }

    var max = list.reduce(function (m, x) { return Math.max(m, x.d.enter); }, 1);
    var box = $('#bars');
    box.innerHTML = '';
    list.forEach(function (x) {
      var b = document.createElement('div');
      b.className = 'b' + (x.day === DATA.today ? ' on' : '');
      b.style.height = Math.max(2, Math.round(x.d.enter / max * 100)) + '%';
      b.dataset.t = x.day.slice(5).replace('-', '/')
        + ' · 접속 ' + x.d.enter + ' (QR 찍은 사람 ' + x.d.uniq + ')'
        + ' · 닉네임까지 ' + x.d.pass + ' · 완주 ' + x.d.done;
      box.appendChild(b);
    });

    $('#ax-from').textContent = list.length ? list[0].day : '';
    $('#ax-to').textContent = list.length ? list[list.length - 1].day : '';
  }

  /* ── 표 ────────────────────────────────── */

  /* 표는 「이름 · 수」 두 칸입니다.
     사람 수 칸은 두지 않았습니다 — 한 휴대폰의 「오늘 처음」 표시는 그날 맨 처음 들어온
     한 줄에만 붙어서, 나머지 줄은 늘 0 으로 보이고 「아무도 안 왔다」로 오해하기 쉽습니다.
     사람 수는 위쪽 「QR 찍은 사람」 에 들어 있습니다. */
  function table(el, head, rows, empty) {
    var h = '<tr><th>' + head[0] + '</th><th class="n">' + head[1] + '</th></tr>';
    if (!rows.length) {
      h += '<tr><td colspan="2" class="nothing">' + empty + '</td></tr>';
    } else {
      rows.forEach(function (r) {
        var td = document.createElement('td');
        td.textContent = r[0];                       // 이름은 글자로만 넣습니다
        h += '<tr>' + td.outerHTML + '<td class="n">' + nf(r[1]) + '</td></tr>';
      });
    }
    el.innerHTML = h;
  }

  /* 「…​.manual」 줄을 제 짝에 합쳐, 앞이 prefix 로 시작하는 것만 골라 줍니다.
     표에는 합친 숫자 하나만 나옵니다. */
  function merged(prefix) {
    var by = {};
    DATA.byPage.forEach(function (r) {
      var base = r.page.replace(/\.manual$/, '');
      if (base.indexOf(prefix) !== 0) return;
      by[base] = (by[base] || 0) + r.views;
    });
    return Object.keys(by)
      .map(function (p) { return { page: p, views: by[p] }; })
      .sort(function (a, b) { return b.views - a.views; });
  }

  function drawQr() {
    var rows = merged('qr:').map(function (r) { return [qrName(r.page), r.views]; });
    table($('#t-qr'), ['QR', '찍힌 수'], rows, '아직 찍힌 QR 이 없습니다.');
  }

  function drawFlow() {
    var rows = FLOW.map(function (f) { return [f[1], all(f[0]).views]; });
    table($('#t-flow'), ['단계', '수'], rows, '아직 기록이 없습니다.');
  }

  function drawView() {
    var rows = merged('v:').map(function (r) {
      return [VIEW[r.page] || r.page.replace(/^v:/, ''), r.views];
    });
    table($('#t-view'), ['화면', '본 수'], rows, '아직 기록이 없습니다.');
  }

  /* ── 읽어 오기 ─────────────────────────── */

  function days() { return Number($('#days').value) || 30; }

  function loadAll() {
    return api('/api/admin/visits?site=' + SITE + '&days=' + days()).then(function (d) {
      DATA = d;
      $('#updated').textContent = new Date().toLocaleString('ko-KR') + ' 기준';
      drawStats();
      drawBars();
      drawQr();
      drawFlow();
      drawView();
    });
  }

  function tryKey(v) {
    key = String(v || '').trim();
    if (!key) return;
    $('#err').classList.add('hidden');
    $('#go').disabled = true;
    loadAll()
      .then(function () {
        try { sessionStorage.setItem('badang:admin', key); } catch (e) { /* 매번 칩니다 */ }
        $('#login').classList.add('hidden');
        $('#panel').classList.remove('hidden');
      })
      .catch(function (e) {
        $('#err').textContent = (e.message === '권한이 없습니다')
          ? '키가 맞지 않습니다.' : e.message;
        $('#err').classList.remove('hidden');
      })
      .then(function () { $('#go').disabled = false; });
  }

  /* ── 누르기 ────────────────────────────── */

  $('#go').addEventListener('click', function () { tryKey($('#key').value); });
  $('#key').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#go').click(); });
  $('#reload').addEventListener('click', function () { loadAll(); });
  $('#days').addEventListener('change', function () { loadAll(); });

  /* 엑셀은 주소에 키가 들어가면 안 되므로, 받아서 파일로 떨어뜨립니다. */
  $('#csv').addEventListener('click', function () {
    var b = this;
    b.disabled = true;
    fetch(API + '/api/admin/visits?site=' + SITE + '&days=' + days() + '&format=csv',
      { headers: { 'X-Admin-Key': key } })
      .then(function (r) { if (!r.ok) throw new Error('받지 못했습니다'); return r.blob(); })
      .then(function (blob) {
        var u = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = u;
        a.download = '바당마켓-접속현황-' + kstDay() + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
      })
      .catch(function (e) { alert(e.message); })
      .then(function () { b.disabled = false; });
  });

  /* 같은 탭에서 새로고침했으면 다시 치지 않아도 됩니다 */
  try {
    var saved = sessionStorage.getItem('badang:admin');
    if (saved) { $('#key').value = saved; tryKey(saved); }
  } catch (e) { /* 저장을 못 쓰는 창 */ }
})();
