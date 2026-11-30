/*
 * admin-code.js — 운영요원 확인코드를 흩뜨린 값으로 바꿔 준다.
 *
 *   node _tools/admin-code.js 123456
 *
 * 나온 값을 config/content.json 의 admin.codeKey 에 넣으세요.
 *
 * ⚠ 코드 숫자 자체는 어느 파일에도 적지 마세요.
 *   이 저장소는 GitHub 에 공개돼 있어서 config 도 누구나 열어 볼 수 있습니다.
 *   흩뜨린 값만 두면 화면에서 맞춰 보는 데는 문제가 없습니다.
 */

const code = (process.argv[2] || '').trim();

if (!/^\d{4,8}$/.test(code)) {
  console.log('\n숫자 4~8자리를 넣어 주세요.   예)  node _tools/admin-code.js 123456\n');
  process.exit(1);
}

/* assets/app.js 의 hash8 과 똑같아야 합니다 */
function hash8(s) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i); h1 = (h1 * 0x01000193) >>> 0;
    h2 = ((h2 + s.charCodeAt(i) * (i + 7)) * 0x85ebca6b) >>> 0;
  }
  return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
}

console.log('\nconfig/content.json 의 admin.codeKey 에 이 값을 넣으세요\n');
console.log('   "codeKey": "' + hash8(code) + '"\n');
console.log('코드 숫자는 운영요원에게 말로만 알려 주세요.\n');
