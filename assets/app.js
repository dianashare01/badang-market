/* 제주 바당 마켓 — 모바일 바당 여권 (DV-02, DV-03)
 *
 * 서버가 없습니다. 기록은 그 휴대폰 안에만 남습니다.
 * 화면은 2026-11-30 받은 화면 설계(P00~P20, M06·M12~M15, F02~F08, Q·QC·QF)를 따릅니다.
 * 규칙(도장 4+보너스 1, 같은 QR, 완주, 교환)은 개발 전달서 9쪽 표를 따릅니다.
 *
 * 주소마다 폴더가 하나씩 있고, 그 index.html 이 <body data-route="…"> 로
 * 「이 주소는 무엇인지」를 알려 줍니다. 서버 설정 없이도 주소가 깔끔합니다.
 */

(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app');
  if (!app) return;

  var B = document.body.dataset;
  var ROUTE = B.route || 'home';
  var BASE = B.base || './';
  var A = BASE + 'assets/';

  var KEY = 'badang:v1';
  var CFG = null;
  var S = load();

  /* ── 저장 ─────────────────────────────── */

  function fresh() {
    return { v: 1, nickname: '', stamps: {}, bonus: null, finishedAt: null, redeemedAt: null };
  }
  function load() {
    try { var r = JSON.parse(localStorage.getItem(KEY)); if (r && r.stamps) return r; }
    catch (e) { /* 저장을 못 쓰는 창일 수 있습니다 */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
  }

  function hasPass() { return !!S.nickname; }
  function got(k) { return !!S.stamps[k]; }
  function mains() { return CFG.stamps.filter(function (s) { return !s.bonus; })
    .sort(function (a, b) { return a.order - b.order; }); }
  function count() {
    var n = 0;
    mains().forEach(function (st) { if (got(st.key)) n++; });
    if (S.bonus) n++;
    return n;
  }
  function total() { return 5; }
  function isDone() { return count() >= total(); }

  function nextStamp() {
    var list = mains();
    for (var i = 0; i < list.length; i++) if (!got(list[i].key)) return list[i];
    if (!S.bonus) return { key: 'bonus', at: '보너스 도장', name: '보너스' };
    return null;
  }

  /* ── 다녀간 수 세기 ───────────────────────
   *
   * 누가 왔는지는 전혀 보내지 않습니다. 보내는 것은 세 가지뿐입니다.
   *   · 어느 행사인지 (badang)
   *   · 어느 화면인지 (v:pass, qr:stamp.window …)
   *   · 「이 휴대폰이 오늘 처음인지」 예/아니오
   * 그 예/아니오를 가리는 날짜는 이 휴대폰 안에만 남습니다. IP·쿠키는 안 씁니다.
   *
   * 숫자는 관리자 화면(/admin/)에서 봅니다. 서버는 전시 공용 서버를 같이 씁니다.
   * 통신이 안 되거나 서버가 멈춰도 여권은 그대로 돕니다 — 숫자만 안 세어집니다.
   */

  var HIT_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? 'http://127.0.0.1:8787'
    : 'https://qr-mission-api.jhmonounity.workers.dev';
  var HIT_SITE = 'badang';
  var HIT_OK = /^[A-Za-z0-9._:-]{1,32}$/;
  var hitSent = {};
  var hitFirst = (function () {
    try {
      var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      if (localStorage.getItem('badang:day') === today) return false;
      localStorage.setItem('badang:day', today);
      return true;
    } catch (e) { return false; }   // 저장을 못 쓰는 창이면 「처음 아님」으로 둡니다
  }());

  /* once 를 켜면 이 페이지에서 한 번만 셉니다 (화면 왕복으로 숫자가 부풀지 않게).
     도장·완주·교환 같은 「한 번뿐인 일」은 once 를 끄고 그때마다 셉니다. */
  function hit(page, once) {
    if (!HIT_OK.test(page)) return;
    if (once !== false) {
      if (hitSent[page]) return;
      hitSent[page] = true;
    }
    var payload = JSON.stringify({ site: HIT_SITE, page: page, first: hitFirst });
    hitFirst = false;
    try {
      fetch(HIT_API + '/api/hit', { method: 'POST', body: payload, keepalive: true })
        .catch(function () { /* 숫자를 못 세도 여권은 그대로 */ });
    } catch (e) { /* 숫자를 못 세도 여권은 그대로 */ }
  }

  /* ── 글자 ─────────────────────────────── */

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function hhmm(ts) {
    var d = new Date(ts);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function nextRound(rounds) {
    var now = new Date(), m = now.getHours() * 60 + now.getMinutes();
    for (var i = 0; i < rounds.length; i++) {
      var p = rounds[i].time.split(':');
      if (+p[0] * 60 + +p[1] >= m) return i;
    }
    return rounds.length - 1;
  }

  var toastEl = null, toastT = 0;
  function toast(msg) {
    if (!msg) return;
    if (!toastEl) { toastEl = document.createElement('p'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 3000);
  }
  function say(k, vars) {
    var s = (CFG.toast && CFG.toast[k]) || '';
    Object.keys(vars || {}).forEach(function (x) { s = s.split('{' + x + '}').join(vars[x]); });
    return s;
  }

  /* 페이지에는 해시만 둡니다 (전달서 9쪽) */
  function hash8(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < s.length; i++) {
      h1 ^= s.charCodeAt(i); h1 = (h1 * 0x01000193) >>> 0;
      h2 = ((h2 + s.charCodeAt(i) * (i + 7)) * 0x85ebca6b) >>> 0;
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
  }
  function codeOk(key, code) {
    var want = CFG.codes && CFG.codes[key];
    return !!want && hash8(String(code || '')) === want;
  }

  /* ── 조각 ─────────────────────────────── */

  function bar(title, back, right) {
    return '<div class="bar">'
      + (back ? '<button type="button" class="back" data-go="' + back + '" aria-label="뒤로">‹</button>' : '')
      + '<span class="ttl">' + esc(title) + '</span>'
      + '<span class="right">' + esc(right == null ? CFG.ui.brand : right) + '</span>'
      + tapzone()
      + '</div>';
  }

  /* 운영요원용 — 오른쪽 위를 세 번 누르면 확인코드 창이 열립니다.
     손님 눈에는 아무것도 없습니다. */
  function tapzone() {
    return '<button type="button" class="tapzone" data-act="tap" aria-hidden="true" tabindex="-1"></button>';
  }

  /* 아래 탭 — 시안의 선 아이콘 (여권 · 어종 · 퀴즈) */
  var ICON = {
    pass: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    fish: '<svg viewBox="0 0 24 24"><path d="M3 12c3-4 7-5 11-5 3 0 5 2 7 5-2 3-4 5-7 5-4 0-8-1-11-5z"/><path d="M3 12l-1-3M3 12l-1 3"/><circle cx="16" cy="11" r="1" fill="currentColor" stroke="none"/></svg>',
    quiz: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9.5 9a2.5 2.5 0 113 2.4V13"/><circle cx="12" cy="16.5" r=".9" fill="currentColor" stroke="none"/></svg>'
  };

  function tabs(on) {
    var t = CFG.tabs;
    var one = function (k, nm) {
      return '<button type="button" data-tab="' + k + '" class="' + (on === k ? 'on' : '') + '">'
        + '<span class="ico" aria-hidden="true">' + ICON[k] + '</span><span class="nm">' + esc(nm) + '</span></button>';
    };
    return '<div class="tabs">' + one('pass', t.pass) + one('fish', t.fish) + one('quiz', t.quiz) + '</div>';
  }

  /* 여권 카드 — 빈 칸은 붉은 선화, 받은 칸은 컬러 삽화 */
  function passCard(pop) {
    var cells = '';
    mains().forEach(function (st) {
      var on = got(st.key);
      cells += '<div class="cell ' + (on ? 'on' : 'off') + (pop === st.key ? ' pop' : '') + '">'
        + '<img src="' + A + 'stamp/' + st.key + (on ? '-on' : '-off') + '.webp" alt="' + esc(st.name) + '"></div>';
    });
    var bk = S.bonus;
    cells += '<div class="cell ' + (bk ? 'on' : 'off') + (pop && pop === bk ? ' pop' : '') + '">'
      + '<img src="' + A + 'stamp/' + (bk ? bk + '-on' : 'bonus-off') + '.webp" alt="보너스"></div>';

    return '<div class="pass">'
      + '<div class="pass-top"><b class="serif">' + esc(CFG.ui.passTitle) + '</b>'
      + '<span>' + count() + ' / ' + total() + '</span></div>'
      + '<div class="cells">' + cells + '</div></div>';
  }

  var V = {};

  /* P00 시작 */
  V.start = function () {
    return '<div class="hero"><img src="' + A + 'hero.webp" alt=""></div>'
      + '<div class="start-mid"><h1 class="serif">' + esc(CFG.ui.passTitle) + '</h1>'
      + '<p>제주 바다를 따라 도장을 모아 보세요.</p></div>'
      + '<div class="start-rule"><b>기본 도장 4개 &nbsp;+&nbsp; 보너스 1개</b>'
      + '<span>' + esc(CFG.notice) + '</span></div>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn" data-act="new">바당 여권 시작</button>';
  };

  /* P01 닉네임 */
  V.nick = function () {
    return bar('닉네임 입력', 'start')
      + '<p class="kicker">여권 발급</p>'
      + '<h1 class="h1 serif">닉네임 입력</h1>'
      + '<p class="lead">여권에 표시할 이름이에요.</p>'
      + '<p class="label">닉네임</p>'
      + '<div class="field"><input id="nick" type="text" maxlength="8" autocomplete="off"'
      + ' placeholder="닉네임을 입력해 주세요" value="' + esc(S.nickname) + '"></div>'
      + '<p class="help">행사에서 사용할 이름을 입력해 주세요.</p>'
      + '<p class="err" id="err"></p>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn flat" data-act="save-nick">여권 만들기</button>';
  };

  /* P03 내 여권 */
  V.pass = function (pop) {
    var done = isDone();
    var st = nextStamp();
    var when = '';
    if (st && st.key === 'kitchen' && CFG.kitchen.rounds.length) {
      when = '<i>다음 회차 ' + esc(CFG.kitchen.rounds[nextRound(CFG.kitchen.rounds)].time) + ' · 번호표는 30분 전</i>';
    }
    var c = CFG.chips;
    return '<div class="brandmark"><b class="serif">바당마켓</b>' + tapzone() + '</div>'
      + passCard(pop)
      + (done ? '' :
        (st && st.key === 'bonus'
          ? ''
          : '<div class="nextbox"><small>' + esc(CFG.ui.nextLabel) + '</small>'
            + '<b>' + esc(st ? st.at + '부터 둘러보세요' : '') + '</b>' + when + '</div>')
        + '<div class="chips">'
        + '<button type="button" data-go="bonus">' + esc(c.bonus) + ' →</button>'
        + '<button type="button" data-go="finishinfo">' + esc(c.finish) + ' →</button>'
        + '<button type="button" data-go="tide">' + esc(c.tide) + ' →</button>'
        + '</div>')
      + '<div class="grow"></div>'
      + (done
        ? '<button type="button" class="btn orange" data-go="finishinfo">' + esc(CFG.ui.redeemBtn) + '</button>'
        : (st && st.key === 'bonus'
          ? '<button type="button" class="btn orange" data-go="bonus">' + esc(CFG.ui.bonusBtn) + '</button>'
          : '<button type="button" class="btn" data-act="scan">' + esc(CFG.ui.scanBtn) + '</button>'))
      + tabs('pass');
  };

  /* 도장 적립 직후 */
  V.stamped = function (st) {
    return '<div class="brandmark"><b class="serif">바당마켓</b>' + tapzone() + '</div>'
      + passCard(st.key)
      + '<div class="nextbox"><small>도장을 받았어요</small><b>' + esc(st.name) + '</b></div>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn" data-go="pass">여정 이어 가기</button>'
      + tabs('pass');
  };

  /* P11 보너스 장소 선택 */
  V.bonus = function () {
    var b = CFG.bonus, rows = '';
    b.items.forEach(function (it) {
      var mine = S.bonus === it.key;
      rows += '<div class="pickcard">'
        + '<span class="ph"><img src="' + A + 'stamp/' + it.key + '-on.webp" alt=""></span>'
        + '<span class="tx"><span class="no"><em>›</em>' + esc(it.no) + ' / ' + esc(it.kind) + '</span>'
        + '<b>' + esc(it.name) + (mine ? ' ✓' : '') + '</b>'
        + '<p>' + esc(it.lines.join('\n')).split('\n').join('<br>') + '</p></span></div>';
    });
    return bar('보너스 장소 선택', 'pass')
      + '<p class="kicker">' + esc(b.pick) + '</p>'
      + '<h1 class="h1 serif">' + esc(b.title) + '</h1>'
      + '<p class="lead">' + esc(b.lead) + '</p>'
      + rows
      + '<div class="grow"></div>'
      + '<button type="button" class="btn ghost" data-go="pass">' + esc(CFG.ui.backPass) + '</button>';
  };

  /* 완주 및 교환 — 세 단계입니다 (설계 P16 · P19 · P20)
   *
   *   도장 5개      → P16 완주 설문 시작. 아직 교환권은 없습니다
   *   완주 QR       → P19 교환권 (사용 전). 불턱 스태프가 설문을 확인한 뒤 찍게 합니다
   *   「완주 확인」  → P20 교환권 회색 + 시각. 굿즈 데스크에서 사은품을 건넨 뒤 눌러 줍니다
   *                  (예전에는 교환 완료 QR 을 찍었습니다. 그 길도 그대로 남아 있습니다)
   *
   * 교환권을 손님 혼자 띄울 수 없게 하는 것이 이 단계의 목적입니다.
   * 그래서 P16 의 「사은품 교환하기」는 아직 완주 확인 전이면 안내만 띄우고 넘어가지 않습니다.
   */
  V.finishinfo = function () {
    if (!isDone()) {
      return bar('완주 및 교환', 'pass')
        + '<p class="kicker">완주까지</p>'
        + '<h1 class="h1 serif">도장이 ' + (total() - count()) + '개 남았어요</h1>'
        + '<p class="lead">도장 5개를 모으면 불턱에서 설문을 하고, 로비 굿즈 데스크에서 사은품으로 바꿔 드려요.</p>'
        + '<div class="grow"></div>'
        + '<button type="button" class="btn ghost" data-go="pass">' + esc(CFG.ui.backPass) + '</button>';
    }

    /* P16 — 완주 QR 을 아직 안 찍은 상태 (2026-12-02 시안) */
    if (!S.finishedAt) return V.finishsurvey('pass');

    /* P19 · P20 — 완주 QR 을 찍은 뒤 (2026-12-02 시안) */
    var used = !!S.redeemedAt;
    return bar(used ? '사은품 교환 완료' : '사은품 교환권 사용 전', 'pass')
      + '<p class="kicker">' + (used ? '5 / 5' : '폭삭 속았수다') + '</p>'
      + '<h1 class="h1 serif">' + (used ? '교환을 마쳤어요' : '사은품 교환권') + '</h1>'
      + '<p class="lead">' + (used ? '제주 바당 마켓을 끝까지 둘러봐 주셔서 고맙습니다.'
        : '로비 굿즈 데스크에서 이 화면을 보여 주세요.') + '</p>'
      + '<div class="ticket' + (used ? ' used' : '') + '">'
      + '<span class="seal" aria-hidden="true">바당</span>'
      + '<span class="tag">바당 여권 &nbsp;/&nbsp; ' + (used ? '교환 완료' : '사용 전') + '</span>'
      + '<b>사은품 교환권 1장</b>'
      + '<p>' + (used
        ? hhmm(S.redeemedAt) + '에 교환을 마쳤어요.'
        : '사은품은 한 사람당 한 개예요.<br>지급 뒤에는 다시 사용할 수 없어요.') + '</p></div>'
      + '<div class="infocard"><b>교환 방법</b>'
      + '<p>직원이 확인하고 사은품을 건네면 여권에 교환 완료가 표시됩니다.</p></div>'
      + '<button type="button" class="linkrow" data-go="desk">이벤트 데스크 위치<em>→</em></button>'
      + '<div class="grow"></div>'
      // 아직 안 받았으면 이 단추가 교환 완료로 적습니다. 이미 받았으면 예전처럼 설문 화면으로 갑니다.
      + '<button type="button" class="btn ghost" data-act="'
      + (used ? 'again-finish' : 'mark-redeem') + '">완주 확인</button>';
  };

  /* P16 완주 설문 시작 (2026-12-02 시안)
     완주 확인을 받기 전에는 이 화면이 「완주 및 교환」 자리에 나오고,
     확인을 받은 뒤에는 교환권 화면의 「완주 확인」으로 다시 들어옵니다. */
  V.finishsurvey = function (back) {
    return bar('완주 설문 시작', back)
      + '<p class="kicker">기본 4 / 4 &nbsp;+&nbsp; 보너스 1 / 1</p>'
      + '<h1 class="h1 serif">도장을 다 모았어요</h1>'
      + '<p class="lead">설문에 답하고 불턱 데스크에서 완주 확인을 받아 주세요.</p>'
      + '<div class="steps">'
      + '<div class="step"><b>1. 설문 응답 5문항</b>'
      + '<p>약 60초가 걸립니다. 제출한 뒤 여권으로 돌아와 주세요.</p></div>'
      + '<div class="step"><b>2. 불턱 데스크 확인</b>'
      + '<p>담당자가 설문 응답을 확인한 뒤 사은품 교환권을 안내해요.</p></div>'
      + '</div>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn" data-act="survey">완주 설문 열기</button>'
      + '<button type="button" class="btn ghost" data-act="redeem">' + esc(CFG.ui.redeemBtn) + '</button>';
  };

  /* M06 이벤트 데스크 위치 — 행사 동선 지도 (2026-12-02 시안) */
  V.desk = function () {
    var m = CFG.desk;
    return bar(m.title, 'finishinfo')
      + '<p class="kicker">' + esc(m.floor) + '</p>'
      + '<h1 class="h1 serif">' + esc(m.head) + '</h1>'
      + '<div class="mapcard"><img src="' + A + 'map.svg" alt="' + esc(m.alt) + '"></div>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn" data-go="pass">' + esc(m.back) + '</button>';
  };

  /* 차롱 카드 */
  V.tide = function () {
    var r = CFG.tide, at = nextRound(r.rounds), rows = '';
    r.rounds.forEach(function (x, i) {
      rows += '<div class="row' + (i === at ? ' on' : '') + '"><span class="t">' + esc(x.time) + '</span>'
        + '<span class="d"><small>' + esc(x.tide) + '</small><b>' + esc(x.fish) + '</b></span>'
        + (i === at ? '<span class="pill">다음</span>' : '') + '</div>';
    });
    /* 17시에는 바당 좌판 간조 타임세일이 함께 있습니다 (리플릿) */
    var ex = r.extra
      ? '<div class="row"><span class="t">' + esc(r.extra.time) + '</span>'
        + '<span class="d"><small>' + esc(r.extra.label) + '</small><b>' + esc(r.extra.text) + '</b></span></div>'
      : '';
    return bar('차롱 카드', 'pass')
      + '<p class="kicker">물때</p><h1 class="h1 serif">차롱 카트</h1>'
      + '<p class="lead">' + esc(r.lead) + '</p>'
      + '<div class="rows">' + rows + ex + '</div>'
      + '<div class="grow"></div>'
      + '<button type="button" class="btn ghost" data-go="pass">' + esc(CFG.ui.backPass) + '</button>';
  };

  /* 해녀 부엌 회차 — 회차마다 만드는 것이 다릅니다 (리플릿 「물때·회차표」) */
  V.kitchen = function () {
    var k = CFG.kitchen, at = nextRound(k.rounds), rows = '';
    k.rounds.forEach(function (x, i) {
      rows += '<div class="row' + (i === at ? ' on' : '') + '"><span class="t">' + esc(x.time) + '</span>'
        + '<span class="d"><small>' + esc((x.no ? x.no + ' ' : '') + '회차') + '</small>'
        + '<b>' + esc(x.make || (x.seats + '명')) + '</b></span>'
        + (i === at ? '<span class="pill">다음</span>' : '') + '</div>';
    });
    return bar('해녀 부엌 회차', 'pass')
      + '<p class="kicker">' + esc(k.lead) + '</p><h1 class="h1 serif">해녀 부엌</h1>'
      + '<p class="lead">' + esc(k.note) + '</p>'
      + '<div class="rows">' + rows + '</div>'
      + (k.openDay ? '<p class="note" style="text-align:left;margin-top:14px">' + esc(k.openDay) + '</p>' : '')
      + '<div class="grow"></div>'
      + '<button type="button" class="btn ghost" data-go="pass">' + esc(CFG.ui.backPass) + '</button>';
  };

  /* M12 어종 목록 */
  V.fishlist = function () {
    var g = '';
    CFG.fish.forEach(function (f) {
      g += '<button type="button" data-fish="' + esc(f.id) + '">'
        + '<img src="' + A + 'fish/' + esc(f.id) + '-thumb.webp" alt="">'
        + '<b>' + esc(f.name) + '</b><small>' + esc(f.from || '') + '</small></button>';
    });
    return bar(CFG.ui.passTitle, 'pass')
      + '<div class="fishhead"><span class="tx">'
      + '<p class="kicker">제주 바다</p><h1 class="h1 serif">어종 카드 ' + CFG.fish.length + '종</h1>'
      + '<p class="lead">바당 창에서 만난 수산물을 다시 살펴보세요.</p></span>'
      + '<span class="ph"><img src="' + A + 'stamp/jwapan-on.webp" alt=""></span></div>'
      + '<div class="fishgrid">' + g + '</div>'
      + '<div class="grow"></div>' + tabs('fish');
  };

  /* M13 · F02~F08 어종 카드 */
  V.fish = function (id) {
    var i = 0;
    CFG.fish.forEach(function (f, n) { if (f.id === id) i = n; });
    var f = CFG.fish[i];
    if (!f) return V.fishlist();
    return bar(CFG.ui.fishCard, 'fishlist', CFG.ui.fishCard + ' ' + (i + 1) + ' / ' + CFG.fish.length)
      + '<h1 class="h1 serif" style="margin-top:16px">' + esc(f.name) + '</h1>'
      /* 카드는 디자이너가 만든 그림 한 장을 그대로 씁니다 (1440×2080 원본).
         이름·설명 글씨도 그림 안에 들어 있어, 글을 고치려면 그림을 새로 받아야 합니다.
         config 의 lines 는 목록과 읽어 주기(alt)에 씁니다. */
      + '<div class="card"><img src="' + A + 'fish/' + esc(f.id) + '.webp"'
      + ' alt="' + esc(f.name + '. ' + f.lines.join(' ')) + '"></div>'
      + '<button type="button" class="btn ghost" data-fish="' + esc(CFG.fish[(i + 1) % CFG.fish.length].id) + '">'
      + esc(CFG.ui.fishNext) + '</button>'
      + '<div class="grow"></div>' + tabs('fish');
  };

  /* M14 · Q · QC · QF 퀴즈 */
  var qAt = 0, qHit = 0, qMode = 'ask';   // ask | right | hint | done

  V.quiz = function () {
    var Q = CFG.quiz, items = Q.items;

    if (qMode === 'done') {
      return bar(Q.title, 'pass')
        + '<p class="kicker">' + esc(Q.label) + '</p>'
        + '<h1 class="h1 serif">퀴즈를 마쳤어요</h1>'
        + '<p class="lead">' + items.length + '문제 중 ' + qHit + '문제를 맞히셨어요.</p>'
        + '<div class="grow"></div>'
        + '<button type="button" class="btn ghost" data-act="quiz-again">다시 풀기</button>'
        + '<button type="button" class="btn" data-go="pass">' + esc(CFG.ui.backPass) + '</button>'
        + tabs('quiz');
    }

    var it = items[qAt];
    var no = ('0' + (qAt + 1)).slice(-2) + ' / ' + ('0' + items.length).slice(-2);
    var last = qAt === items.length - 1;

    if (qMode === 'right') {
      return bar((Q.rightBar || '퀴즈 정답') + ' ' + (qAt + 1), 'quiz-back')
        + '<p class="kicker">' + esc(Q.label) + ' &nbsp;/&nbsp; ' + no + '</p>'
        + '<h1 class="h1 serif">' + esc(Q.rightTitle) + '</h1>'
        + '<div class="box right"><span class="tag"><em>✓</em>' + esc(Q.rightLabel) + '</span>'
        + '<b>' + esc(it.word) + '</b><p>' + esc(it.why) + '</p></div>'
        + '<div class="grow"></div>'
        + '<button type="button" class="btn" data-act="quiz-next">' + esc(last ? Q.btnLast : Q.btnNext) + '</button>';
    }

    if (qMode === 'hint') {
      return bar(Q.retryTitle + ' ' + (qAt + 1), 'quiz-back')
        + '<p class="kicker">' + esc(Q.label) + ' &nbsp;/&nbsp; ' + no + '</p>'
        + '<h1 class="h1 serif">' + esc(it.q) + '</h1>'
        + '<div class="box hint"><span class="tag"><em>›</em>' + esc(Q.hintLabel) + '</span>'
        + '<b>' + esc(Q.hintTitle) + '</b><p>' + esc(it.hint) + '</p></div>'
        + '<div class="grow"></div>'
        + '<button type="button" class="btn" data-act="quiz-retry">' + esc(Q.btnRetry) + '</button>';
    }

    var opts = '';
    it.options.forEach(function (o, i) { opts += '<button type="button" data-opt="' + i + '">' + esc(o) + '</button>'; });
    return bar(CFG.ui.passTitle, 'pass')
      + '<p class="kicker">' + esc(Q.label) + ' &nbsp;/&nbsp; ' + no + '</p>'
      + '<h1 class="h1 serif">' + esc(it.q) + '</h1>'
      + '<div class="opts">' + opts + '</div>'
      + '<div class="grow"></div>' + tabs('quiz');
  };

  /* ── 그리기 ───────────────────────────── */

  var view = 'pass', arg = null;

  function render() {
    var html;
    if (view === 'start') html = V.start();
    else if (view === 'nick') html = V.nick();
    else if (view === 'stamped') html = V.stamped(arg);
    else if (view === 'bonus') html = V.bonus();
    else if (view === 'finishinfo') html = V.finishinfo();
    else if (view === 'desk') html = V.desk();
    else if (view === 'finishagain') html = V.finishsurvey('finishinfo');
    else if (view === 'tide') html = V.tide();
    else if (view === 'kitchen') html = V.kitchen();
    else if (view === 'fishlist') html = V.fishlist();
    else if (view === 'fish') html = V.fish(arg);
    else if (view === 'quiz') html = V.quiz();
    else if (!hasPass()) html = V.start();
    else html = V.pass(arg);

    app.innerHTML = html;
    arg = null;

    var nick = $('#nick');
    if (nick) setTimeout(function () { nick.focus(); }, 60);
  }

  function go(v, a) {
    view = v; arg = a || null; render(); window.scrollTo(0, 0);
    hit('v:' + v);
  }

  /* ── 누르기 ───────────────────────────── */

  app.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset;

    if (d.tab) { go(d.tab === 'pass' ? 'pass' : d.tab === 'fish' ? 'fishlist' : 'quiz'); return; }
    if (d.fish) { go('fish', d.fish); return; }
    if (d.go === 'quiz-back') { qMode = 'ask'; go('quiz'); return; }
    if (d.go) { go(d.go); return; }

    if (d.act === 'tap') { onTap(); return; }
    if (d.act === 'new') { go('nick'); return; }

    /* P16 의 「사은품 교환하기」 — 불턱에서 완주 확인을 받기 전에는 교환권을 열지 않습니다.
       손님이 혼자 교환권을 띄워 사은품을 받아 가는 일을 막는 자리입니다. */
    if (d.act === 'redeem') {
      if (S.finishedAt) { go('finishinfo'); return; }
      toast('불턱 데스크에서 완주 확인을 받으면 교환권이 열려요');
      return;
    }
    /* P19 의 「완주 확인」 — 누르면 그 자리에서 교환 완료로 적습니다.
       예전에는 굿즈 데스크에서 「교환 완료 QR(Q-08)」을 찍어야 했는데, 현장에서 그 단계를 없앴습니다.
       인쇄해 둔 교환 완료 QR 로 들어오는 길은 그대로 두었으니 둘 다 쓸 수 있습니다. */
    if (d.act === 'mark-redeem') {
      if (!isDone()) { toast(say('notFinished')); return; }
      if (!S.redeemedAt) {
        S.redeemedAt = Date.now();
        if (!save()) toast('이 창에서는 기록이 저장되지 않아요. 일반 창으로 열어 주세요');
        hit('redeemed', false);                 // 사은품을 실제로 건넨 때
      }
      go('finishinfo');
      return;
    }
    /* P20 의 「완주 확인」 — 이미 받은 뒤에는 설문·완주 안내 화면을 다시 봅니다 (설문을 다시 열 수 있게) */
    if (d.act === 'again-finish') { go('finishagain'); return; }
    if (d.act === 'scan') { location.href = BASE + 'scan/'; return; }

    if (d.act === 'save-nick') {
      var el = $('#nick'), err = $('#err');
      var v = (el.value || '').replace(/\s/g, '');
      if (v.length < 2 || v.length > 8) { err.textContent = '2~8자로 적어 주세요'; el.focus(); return; }
      if (!/^[가-힣a-zA-Z0-9]+$/.test(v)) { err.textContent = '한글, 영문, 숫자만 쓸 수 있어요'; el.focus(); return; }
      if (bad(v)) { err.textContent = '쓸 수 없는 말이 들어 있어요'; el.focus(); return; }
      S.nickname = v;
      if (!save()) toast('이 창에서는 기록이 저장되지 않아요. 일반 창으로 열어 주세요');
      hit('pass.new', false);                   // 여권 한 부가 새로 만들어진 때
      if (pending) { var p = pending; pending = null; award(p.key); return; }
      go('pass');
      return;
    }

    if (d.act === 'survey') {
      if (!CFG.survey.url) { toast('설문 주소가 아직 준비되지 않았어요'); return; }
      window.open(CFG.survey.url, '_blank', 'noopener'); return;
    }

    if (d.act === 'quiz-again') { qAt = 0; qHit = 0; qMode = 'ask'; render(); return; }
    if (d.act === 'quiz-retry') { qMode = 'ask'; render(); return; }
    if (d.act === 'quiz-next') {
      if (qAt >= CFG.quiz.items.length - 1) { qMode = 'done'; } else { qAt++; qMode = 'ask'; }
      render(); return;
    }
    if (d.opt !== undefined && qMode === 'ask') {
      if (+d.opt === CFG.quiz.items[qAt].answer) { qHit++; qMode = 'right'; } else { qMode = 'hint'; }
      render(); return;
    }
  });

  var BAD = ['시발', '씨발', '개새', '병신', '좆', '섹스', 'fuck', 'shit', 'sex'];
  function bad(v) { var s = v.toLowerCase(); return BAD.some(function (w) { return s.indexOf(w) >= 0; }); }

  /* ── 운영요원 확인 ────────────────────── */
  /* 오른쪽 위를 정해진 횟수만큼 빠르게 누르면 창이 열립니다.
     코드는 흩뜨린 값으로만 맞춰 봅니다 — 숫자는 어느 파일에도 없습니다. */

  var taps = 0, tapT = 0, box = null, armed = false;

  function onTap() {
    clearTimeout(tapT);
    taps++;
    tapT = setTimeout(function () { taps = 0; }, 1200);
    if (taps < (CFG.admin.taps || 3)) return;
    taps = 0;
    openAdmin();
  }

  function closeAdmin() {
    if (box) { box.remove(); box = null; }
    armed = false;
  }

  function openAdmin() {
    if (box) return;
    var A2 = CFG.admin;
    box = document.createElement('div');
    box.className = 'sheet';
    box.innerHTML = '<div class="sheet-box">'
      + '<b>' + esc(A2.title) + '</b>'
      + '<p class="label" style="margin-top:14px">' + esc(A2.label) + '</p>'
      + '<div class="field"><input id="acode" type="tel" inputmode="numeric" maxlength="8"'
      + ' autocomplete="off" placeholder="' + esc(A2.ph) + '"></div>'
      + '<p class="err" id="aerr"></p>'
      + '<button type="button" class="btn" id="aok">확인</button>'
      + '<button type="button" class="btn ghost" id="ax">' + esc(A2.close) + '</button>'
      + '</div>';
    document.body.appendChild(box);

    var input = $('#acode', box);
    setTimeout(function () { input.focus(); }, 60);

    $('#ax', box).addEventListener('click', closeAdmin);
    box.addEventListener('click', function (e) { if (e.target === box) closeAdmin(); });

    $('#aok', box).addEventListener('click', function () {
      var err = $('#aerr', box);
      if (hash8((input.value || '').trim()) !== A2.codeKey) {
        err.textContent = A2.bad; input.value = ''; input.focus(); return;
      }
      // 코드가 맞으면 지우기 단추로 바뀝니다. 실수로 지우지 않게 두 번 누르게 합니다.
      box.querySelector('.sheet-box').innerHTML = '<b>' + esc(A2.title) + '</b>'
        + '<p class="help" style="margin-top:12px">닉네임과 받은 도장이 모두 사라집니다.</p>'
        + '<button type="button" class="btn orange" id="adel">' + esc(A2.reset) + '</button>'
        + '<button type="button" class="btn ghost" id="ax2">' + esc(A2.close) + '</button>';
      $('#ax2', box).addEventListener('click', closeAdmin);
      $('#adel', box).addEventListener('click', function () {
        var b = this;
        if (!armed) { armed = true; b.textContent = A2.resetAgain; return; }
        try { localStorage.removeItem(KEY); } catch (e) { /* 저장소를 못 쓰는 창 */ }
        S = fresh();
        closeAdmin();
        toast(A2.done);
        go('start');
      });
    });

    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#aok', box).click(); });
  }

  /* ── 도장 ─────────────────────────────── */

  var pending = null;

  function award(key) {
    var st = CFG.stamps.filter(function (x) { return x.key === key; })[0];
    if (!st) { toast(say('badCode')); go('pass'); return; }
    if (st.bonus) {
      if (S.bonus && S.bonus !== key) { toast(say('bonusDone')); go('pass'); return; }
      if (S.bonus === key) { toast(say('already')); go('pass'); return; }
      S.bonus = key;
    } else if (got(key)) { toast(say('already')); go('pass'); return; }
    S.stamps[key] = Date.now();
    save();
    hit('stamp:' + key, false);                 // 도장 하나가 실제로 찍힌 때
    if (isDone()) hit('done5', false);          // 5개를 채운 때
    go('stamped', st);
  }

  /* ── 시작 ─────────────────────────────── */

  /* 이 주소로 들어왔다는 것부터 셉니다. 설정을 못 불러와도 이 숫자는 남습니다.
     enter 는 「어느 경로로든 한 번 들어옴」, qr:… 은 「어느 QR 을 찍었는지」입니다. */
  hit('enter');
  hit('qr:' + (ROUTE === 'stamp' ? 'stamp.' + (B.key || '?') : ROUTE));

  fetch(BASE + 'config/content.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      CFG = d;

      if (ROUTE === 'fish')    { go('fish', B.id); return; }
      if (ROUTE === 'quiz')    { go('quiz'); return; }
      if (ROUTE === 'tide')    { go('tide'); return; }
      if (ROUTE === 'kitchen') { go('kitchen'); return; }

      if (ROUTE === 'stamp' || ROUTE === 'finish' || ROUTE === 'redeem') {
        var key = ROUTE === 'stamp' ? B.key : ROUTE;
        if (!codeOk(key, B.code || '')) { toast(say('badCode')); go(hasPass() ? 'pass' : 'start'); return; }

        if (!hasPass()) {
          if (ROUTE === 'stamp') { pending = { key: key }; go('nick'); return; }
          toast(say('left', { n: total() })); go('start'); return;
        }
        if (ROUTE === 'stamp') { award(key); return; }
        if (ROUTE === 'finish') {
          if (!isDone()) { toast(say('left', { n: total() - count() })); go('pass'); return; }
          if (!S.finishedAt) { S.finishedAt = Date.now(); save(); hit('finished', false); }
          go('finishinfo'); return;
        }
        if (ROUTE === 'redeem') {
          if (!isDone()) { toast(say('notFinished')); go('pass'); return; }
          if (S.redeemedAt) { toast(say('redeemed')); go('finishinfo'); return; }
          S.redeemedAt = Date.now(); save(); hit('redeemed', false); go('finishinfo'); return;
        }
        return;
      }

      go(hasPass() ? 'pass' : 'start');
    })
    .catch(function () {
      app.innerHTML = '<div class="brandmark"><b class="serif">바당마켓</b></div>'
        + '<h1 class="h1 serif">잠시 뒤 다시 열어 주세요</h1>'
        + '<p class="lead">내용을 불러오지 못했어요. 스태프에게 알려 주세요.</p>';
    });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(BASE + 'sw.js').catch(function () {});
  }
})();
