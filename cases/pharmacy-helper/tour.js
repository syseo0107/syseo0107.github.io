// 따라 하기 순서. 움직임은 ../guide.js가 맡는다.
{
  const $ = s => document.querySelector(s);
  guide([
    { at: () => $('#out-reconcile .rc .ck'), say: '첫 항목의 ‘확인함’을 누르세요', why: '도매상과 정리가 끝난 항목에 표시합니다.',
      see: () => $('#rc-letter'), up: true, got: '문의 글에서 빠짐', gotWhy: '아직 정리하지 않은 항목만 글에 남습니다.' },
    { at: () => [...document.querySelectorAll('[data-w]')].find(b => b.textContent.includes('다온팜')), say: '‘다온팜’을 누르세요', why: '문의 글은 도매상마다 따로 있습니다.',
      see: () => $('#rc-letter'), up: true, got: '다온팜에 보낼 글', gotWhy: '아래 ‘문의 글 복사’로 메신저나 메일에 붙여 넣습니다.' },
    { at: () => $('#nav a[href="#highcost"]'), say: '‘고가약 관리’를 누르세요', why: '곧 오실 환자에게 필요한 약을 계산합니다.' },
    { at: () => $('#out-highcost .ck'), say: '첫 환자의 체크를 끄세요', why: '이 환자의 약을 발주에서 뺍니다.',
      see: () => $('#out-highcost table'), got: '발주 수량 다시 계산', gotWhy: '남은 환자에게 필요한 수량만 발주합니다.' },
  ], { go: $('#guide'), reset: () => pharmacyDemo.reset(), auto: pharmacyDemo.fresh() });
}
