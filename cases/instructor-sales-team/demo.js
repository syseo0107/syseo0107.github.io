// 두 데모: 강의 찾기(분류는 judge.js), 문의 답하기(홈 문의 양식의 규칙). 공고는 지어낸 예시이고 메일은 보내지 않는다.
(function(){
// [교육, 견적서를 만드는 교육인가]
var DATA={
'기업, 기관':[['처음 쓰는 생성형 AI',1],['반복 업무 줄이기',1],['업무 도구 직접 만들기'],['사내 문서로 답하는 챗봇 만들기']],
'학교':[['AI 활용 진로·취업 특강'],['AI 영상·아이디어 만들기 특강']],
'부트캠프':[['FDE 양성교육 전체 과정'],['FDE 1단계 고객 문제 정의와 기획'],['FDE 2단계 AI 업무 도구 개발과 배포'],['FDE 3단계 회사 문서 챗봇 개발']]};
var MAILS=['회사','공공기관','개인'];
var $=function(i){return document.getElementById(i)},org='기업, 기관',mail='회사',on=[0];
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function opt(type,name,text,checked,fn){var l=el('label',type==='checkbox'?'opt':''),i=el('input');i.type=type;i.name=name;i.checked=checked;i.addEventListener('change',function(){fn(i.checked)});l.appendChild(i);l.appendChild(el('span',null,text));return l}
function items(){var b=$('items');b.textContent='';DATA[org].forEach(function(x,k){b.appendChild(opt('checkbox','item',x[0],on.indexOf(k)>-1,function(c){
 // 전체 과정과 단계별 과정은 함께 고를 수 없다
 on=on.filter(function(v){return v!==k&&!(c&&org==='부트캠프'&&(k===0||v===0))});if(c)on.push(k);on.sort();
 Array.prototype.forEach.call(b.querySelectorAll('input'),function(e,j){e.checked=on.indexOf(j)>-1});draw()}))})}
function file(kind,name,c){var l=el('li',c);l.appendChild(el('i',null,kind));l.appendChild(el('span',null,name));$('files').appendChild(l)}
function draw(){
 var quote=on.some(function(k){return DATA[org][k][1]}),res,why='';$('files').textContent='';
 if(mail==='개인'){res='없음';why='일반 문의로 안내'}
 else if(!on.length){res='교육을 골라 주세요'}
 else{
  var q=quote&&mail==='회사';
  on.forEach(function(k){file('PDF',DATA[org][k][0]+' 커리큘럼')});
  if(q)file('엑셀','견적서','q');
  res='커리큘럼 '+on.length+'개'+(q?', 견적서 1개':'');
  why=q?'견적서는 금액이 정해진 2시간 특강만':quote?'공공기관은 견적서 대신 협의':'견적은 상담 뒤 협의'}
 $('res').textContent=res;$('why').textContent=why}
Object.keys(DATA).forEach(function(o){$('orgs').appendChild(opt('radio','org',o,o===org,function(){org=o;on=[0];items();draw()}))});
MAILS.forEach(function(m){$('mails').appendChild(opt('radio','mail',m,m===mail,function(){mail=m;draw()}))});

// 강의 찾기: AI가 공고에서 읽어 낸 값의 자리에 지어낸 값을 넣었다
var TODAY='2027-01-04',OK='조건이 모두 맞음',POSTS=[
{id:1,title:'중소기업 직원 생성형 AI 특강',date:'2027-01-20',from:'14:00',to:'17:00',feeHour:15,region:'서울',deadline:'2027-01-12',fit:'yes',fitWhy:OK},
{id:2,title:'고등학교 AI 진로 특강',date:'2027-01-27',from:'09:00',to:'12:00',feeTotal:21,region:'경기',deadline:'2027-01-15',fit:'yes',fitWhy:OK},
{id:3,title:'공공기관 보고서 작성 AI 교육',date:'2027-02-04',from:'14:00',to:'16:00',feeHour:13,region:'경기',deadline:'2027-01-25',fit:'yes',fitWhy:OK},
{id:4,title:'평생학습관 스마트폰 활용',date:'2027-02-03',from:'10:00',to:'12:00',feeHour:12,region:'부산',deadline:'2027-01-18',fit:'yes',fitWhy:OK},
{id:5,title:'온라인 업무 자동화 과정',date:'2027-02-10',from:'19:00',to:'21:00',region:'온라인',deadline:'2027-01-22',fit:'yes',fitWhy:OK}];
var minFee=10,area=['서울','경기','온라인'],KIND=['지원','보류','건너뜀'];
function day(s){return +s.slice(5,7)+'월 '+ +s.slice(8)+'일'}
function fee(p){return p.feeHour?'시간당\u00a0'+p.feeHour+'만\u00a0원':p.feeTotal?'총 '+p.feeTotal+'만\u00a0원':'강의료\u00a0없음'}
function find(){
 var set={minFee:minFee,regions:area.length?area.join(','):'없음'},busy=$('busy').value?[{date:$('busy').value,from:'13:00',to:'16:00',title:'다른 강의'}]:[];
 var rows=POSTS.map(function(p){return{p:p,r:window.gigJudge(p,set,busy,TODAY)}});$('list').textContent='';
 KIND.forEach(function(k,n){rows.forEach(function(x){if(x.r[0]!==k)return;var l=el('li','ghs'[n]),d=el('div');l.id='post'+x.p.id;
  l.appendChild(el('i',null,k));d.appendChild(el('b',null,x.p.title));
  d.appendChild(el('small',null,day(x.p.date)+' '+x.p.from+', '+x.p.region+', '+fee(x.p)));
  d.appendChild(el('span',null,x.r[1]));l.appendChild(d);$('list').appendChild(l)})});
 $('sum').textContent=KIND.map(function(k){return k+' '+rows.filter(function(x){return x.r[0]===k}).length}).join(', ')}
['서울','경기','부산','온라인'].forEach(function(a){$('regions').appendChild(opt('checkbox','area',a,area.indexOf(a)>-1,function(c){area=area.filter(function(v){return v!==a});if(c)area.push(a);find()}))});
[5,10,15].forEach(function(f){$('fees').appendChild(opt('radio','fee',f+'만 원',f===10,function(){minFee=f;find()}))});
$('busy').addEventListener('input',find);
var NOTE=['공고는 지어낸 예시입니다. AI가 읽은 값은 미리 적어 두었고, 분류는 실제 코드가 합니다.','실제 메일은 보내지 않습니다.'];
function show(n){$('p-find').hidden=n!==0;$('p-reply').hidden=n!==1;$('note').textContent=NOTE[n]}
['강의 찾기','문의 답하기'].forEach(function(x,n){$('tabs').appendChild(opt('radio','tab',x,n===0,function(){show(n)}))});
show(0);find();
// 따라 하기(guide.js)가 처음 상태로 되돌릴 때 쓴다
function tick(id,ok){Array.prototype.forEach.call($(id).querySelectorAll('label'),function(l){l.firstChild.checked=ok(l.textContent)})}
window.demoReset=function(){minFee=10;area=['서울','경기','온라인'];$('busy').value='2027-01-20';org='기업, 기관';on=[0];mail='회사';
 tick('fees',function(x){return x==='10만 원'});tick('regions',function(x){return area.indexOf(x)>-1});tick('orgs',function(x){return x===org});tick('mails',function(x){return x===mail});tick('tabs',function(x){return x==='강의 찾기'});
 show(0);find();items();draw()};
items();draw();
})();
