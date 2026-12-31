// 예시 공고. AI가 공고에서 읽어 낸 값의 자리에 지어낸 값을 넣었다. 분류는 judge.js가 한다.
(function(){
var TODAY='2027-01-04';
var POSTS=[
{id:1,title:'중소기업 직원 대상 생성형 AI 특강',date:'2027-01-20',from:'14:00',to:'17:00',feeHour:15,region:'서울',deadline:'2027-01-12',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'},
{id:2,title:'고등학교 AI 진로 특강',date:'2027-01-27',from:'09:00',to:'12:00',feeTotal:21,region:'경기',deadline:'2027-01-15',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'},
{id:3,title:'평생학습관 스마트폰 활용 강사',date:'2027-02-03',from:'10:00',to:'12:00',feeHour:12,region:'부산',deadline:'2027-01-18',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'},
{id:4,title:'온라인 업무 자동화 과정 강사',date:'2027-02-10',from:'19:00',to:'21:00',region:'온라인',deadline:'2027-01-22',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'},
{id:5,title:'초등 방과후 수영 강사',date:'2027-02-01',from:'15:00',to:'17:00',feeHour:11,region:'서울',deadline:'2027-01-20',fit:'no',fitWhy:'가르치는 분야가 아님'},
{id:6,title:'구청 직원 챗봇 만들기 교육',date:'2027-01-22',from:'13:00',to:'17:00',feeHour:14,region:'서울',deadline:'2027-01-02',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'},
{id:7,title:'공공기관 직원 보고서 작성 AI 교육',date:'2027-02-04',from:'14:00',to:'16:00',feeHour:13,region:'경기',deadline:'2027-01-25',fit:'yes',fitWhy:'가르치는 분야와 조건이 맞음'}];
var $=function(i){return document.getElementById(i)},CLS={'지원':'g','보류':'h','건너뜀':'s'};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function day(s){return +s.slice(5,7)+'월 '+ +s.slice(8)+'일'}
function fee(p){return p.feeHour?'시간당 '+p.feeHour+'만 원':p.feeTotal?'총 '+p.feeTotal+'만 원':'강의료 안 적힘'}
function draw(){
 var set={minFee:$('fee').value,regions:$('region').value},busy=$('busy').value?[{date:$('busy').value,from:'13:00',to:'16:00',title:'다른 강의'}]:[],n={'지원':0,'보류':0,'건너뜀':0},ul=$('list');
 ul.textContent='';
 POSTS.forEach(function(p){var r=window.gigJudge(p,set,busy,TODAY),li=el('li'),d=el('div');n[r[0]]++;
  li.appendChild(el('p','st '+CLS[r[0]],r[0]));d.appendChild(el('b',null,p.title));
  d.appendChild(el('p','sub',day(p.date)+' '+p.from+'~'+p.to+', '+p.region+', '+fee(p)+', '+day(p.deadline)+' 마감'));
  d.appendChild(el('p',null,r[1]));li.appendChild(d);ul.appendChild(li)});
 $('sum').textContent='지원 '+n['지원']+'건, 보류 '+n['보류']+'건, 건너뜀 '+n['건너뜀']+'건';
}
['fee','region','busy'].forEach(function(i){$(i).addEventListener('input',draw)});draw();
})();
