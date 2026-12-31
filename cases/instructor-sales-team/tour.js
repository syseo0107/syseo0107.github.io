// 따라 하기 순서. 움직임은 ../guide.js가 맡는다.
(function(){
var $=function(i){return document.getElementById(i)};
function pick(id,text){return Array.prototype.filter.call($(id).querySelectorAll('label'),function(l){return l.textContent===text})[0]}
var STEPS=[
{at:function(){return pick('regions','부산')},say:'‘부산’을 누르세요',why:'강의할 수 있는 지역을 추가합니다.',see:function(){return $('post4')},up:true,got:'보류에서 지원으로',gotWhy:'부산 공고가 지원할 공고로 바뀌었습니다.'},
{at:function(){return pick('fees','5만 원')},say:'‘5만 원’을 누르세요',why:'최저 강의료를 낮춥니다.',see:function(){return $('post2')},got:'건너뜀에서 지원으로',gotWhy:'시간당 7만 원인 공고가 지원할 공고로 바뀌었습니다.'},
{at:function(){return pick('tabs','문의 답하기')},say:'‘문의 답하기’를 누르세요',why:'교육 문의에 어떤 자료를 보내는지 봅니다.'},
{at:function(){return pick('items','업무 도구 직접 만들기')},say:'‘업무 도구 직접 만들기’를 누르세요',why:'문의에 교육을 하나 더합니다.',see:function(){return $('files').children[1]},up:true,got:'커리큘럼 1개 추가',gotWhy:'고른 교육의 PDF가 메일에 더 들어갑니다.'},
{at:function(){return pick('mails','개인')},say:'‘개인’을 누르세요',why:'받는 메일을 개인 메일로 바꿉니다.',see:function(){return $('res')},got:'자료를 보내지 않음',gotWhy:'회사와 기관 메일에만 자료를 보냅니다.'}];
window.guide(STEPS,{go:$('go'),reset:window.demoReset,auto:true});
})();
