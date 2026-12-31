// 따라 하기 순서. 움직임은 ../../guide.js가 맡는다.
{
  const $ = s => document.querySelector(s);
  guide([
    { at: () => $('#copy mark[data-go="1"]'), say: '‘효과를 보장’을 누르세요', why: '빨간 밑줄은 고칠 표현입니다.',
      see: () => $('#s1 .f'), got: '이유와 관련 조항', gotWhy: '왜 고쳐야 하는지와 의료법 조항이 나옵니다.' },
    { at: () => $('#s1 [data-dec="fix"]'), say: '‘이 문장으로 바꾸기’를 누르세요', why: '위 칸의 문장으로 바꿉니다. 문장은 직접 고칠 수 있습니다.',
      see: () => $('#copy .new'), got: '교정지에 새 문장', gotWhy: '원래 문장에는 줄을 긋고 새 문장을 넣었습니다.' },
    { at: () => $('#s3 [data-dec="cut"]'), say: '‘문장 빼기’를 누르세요', why: '환자 후기 문장을 뺍니다.',
      see: () => $('#copy .cut mark[data-go="3"]')?.parentElement, got: '문장에 줄 긋기', gotWhy: '이 문장은 최종 문구에서 빠집니다.' },
    { at: () => $('#c1'), say: '‘초안 복사’를 누르세요', why: '지금까지 정한 내용으로 고친 글입니다.',
      see: () => $('#out'), up: true, got: '고친 글 확인', gotWhy: '바꾼 문장과 뺀 문장이 반영됐습니다. 나머지 항목도 같은 방법으로 정합니다.' },
  ], { go: $('#go'), reset: () => medicalDemo.reset(), auto: medicalDemo.untouched(), bottom: () => $('#prog').offsetHeight });
}
