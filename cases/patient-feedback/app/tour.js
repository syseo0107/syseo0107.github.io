// 따라 하기 순서. 움직임은 ../../guide.js가 맡는다.
{
  const $ = s => document.querySelector(s);
  guide([
    { at: () => $('#list .first .main'), say: '‘확인함’을 누르세요', why: '읽은 의견에 표시합니다.',
      see: () => $('#list .first'), got: '다음 의견이 맨 위로', gotWhy: '급한 의견부터 하나씩 확인합니다.' },
    { at: () => $('#tab-c'), say: '‘읽어 보기’를 누르세요', why: '급한지 자동으로 판단하기 어려운 의견입니다.',
      see: () => $('#list .first'), got: '사람이 읽고 판단', gotWhy: '확실하지 않은 의견은 따로 모아 보여 줍니다.' },
    { at: () => $('nav a[href="#report-view"]'), say: '‘주간 정리’를 누르세요', why: '한 주의 의견을 모아 봅니다.' },
    { at: () => $('#bars [data-type="로그인·인증"]'), say: '‘로그인·인증’ 막대를 누르세요', why: '이번 주에 가장 많이 들어온 유형입니다.',
      see: () => $('#list li'), got: '그 유형의 의견만', gotWhy: '막대를 누르면 해당 의견을 바로 읽을 수 있습니다.' },
  ], { go: $('#guide'), reset: () => feedbackDemo.reset(), auto: feedbackDemo.fresh(),
    top: () => $('nav').offsetHeight, bottom: () => ($('#bar').hidden ? 0 : $('#bar').offsetHeight) });
}
