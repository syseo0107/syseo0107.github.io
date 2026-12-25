// node eval/run.js : 규칙 점검만 평가합니다. AI 점검은 포함하지 않습니다.
const E = require('../engine.js'), c = require('./cases.json');
for (const set of ['dev', 'normal', 'holdout']) {
  let bad = 0, caught = 0, exact = 0, clean = 0, quiet = 0; const miss = [];
  for (const [mode, text, want] of c[set]) {
    const got = E.checkSentence(text, mode).map(h => h.law);
    if (want.length) { bad++; if (got.length) caught++; if (got.some(g => want.includes(g))) exact++; else miss.push(`놓침 또는 다른 조항 | ${text} | ${got}`); }
    else { clean++; if (!got.length) quiet++; else miss.push(`잘못 잡음 | ${text} | ${got}`); }
  }
  console.log(`${set}: 문제 문장 ${caught}/${bad} 발견, 조항 일치 ${exact}/${bad}, 정상 문장 통과 ${quiet}/${clean}`);
  miss.forEach(m => console.log('  ' + m));
}
