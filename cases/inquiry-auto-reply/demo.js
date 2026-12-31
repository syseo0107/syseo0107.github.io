// 홈 문의 양식(uxdbea.com)의 고르는 규칙을 옮긴 데모. 메일은 보내지 않는다.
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
items();draw();
})();
