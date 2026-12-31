// 홈 문의 양식(uxdbea.com)의 고르는 규칙을 옮긴 데모. 메일은 보내지 않는다.
(function(){
var DATA={
'기업, 공공기관':[['처음 쓰는 생성형 AI',1],['반복 업무 줄이기',1],['업무 도구 직접 만들기'],['사내 문서로 답하는 챗봇 만들기']],
'학교':[['AI 활용 진로·취업 특강'],['AI 영상·아이디어 만들기 특강']],
'부트캠프':[['FDE 양성교육 전체 과정'],['FDE 1단계 고객 문제 정의와 기획'],['FDE 2단계 AI 업무 도구 개발과 배포'],['FDE 3단계 회사 문서 챗봇 개발']]};
var FREE=/(^|\.)(gmail|googlemail|naver|hanmail|daum|kakao|nate|hotmail|outlook|live|msn|yahoo|icloud|me|mac|proton|protonmail|aol|gmx|qq|163|126|korea|dreamwiz|empas|paran|lycos|freechal|chol|hanmir|tistory|zoho|yandex|mail)\.(com|net|co\.kr|co\.jp|me|ru|org)$/;
var PUBLIC=/(^|\.)(korea\.kr|(go|or|re|mil)\.kr)$/;
var $=function(i){return document.getElementById(i)},org='기업, 공공기관',on=[0];
function opt(type,name,text,checked,fn){var l=document.createElement('label'),i=document.createElement('input'),s=document.createElement('span');l.className='opt';i.type=type;i.name=name;i.checked=checked;i.addEventListener('change',function(){fn(i.checked)});s.textContent=text;l.appendChild(i);l.appendChild(s);return l}
function items(){var b=$('items');b.textContent='';DATA[org].forEach(function(x,k){b.appendChild(opt('checkbox','item',x[0],on.indexOf(k)>-1,function(c){
 var whole=org==='부트캠프';on=on.filter(function(v){return v!==k&&!(c&&whole&&(k===0||v===0))});if(c)on.push(k);on.sort();
 Array.prototype.forEach.call(b.querySelectorAll('input'),function(e,j){e.checked=on.indexOf(j)>-1});draw()}))})}
function draw(){
 var m=$('mail').value.trim().toLowerCase(),d=m.split('@')[1]||'',names=on.map(function(k){return DATA[org][k][0]}),q=on.some(function(k){return DATA[org][k][1]}),s,w;
 if(!on.length){s='교육을 하나 이상 골라 주세요.';w=''}
 else if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){s='메일 주소를 확인해 주세요.';w=''}
 else if(FREE.test(d)){s='자료를 보내지 않습니다.';w='개인 메일이라 일반 문의로 안내합니다.'}
 else if(q&&!PUBLIC.test(d)){s='커리큘럼 '+names.length+'개와 견적서를 보냅니다.';w='보내는 교육: '+names.join(', ')}
 else{s='커리큘럼 '+names.length+'개를 보냅니다.';w='보내는 교육: '+names.join(', ')+'. '+(q?'공공기관 메일이라 견적서는 보내지 않습니다.':'견적은 상담한 뒤 정합니다.')}
 $('sum').textContent=s;$('why').textContent=w}
Object.keys(DATA).forEach(function(o){$('orgs').appendChild(opt('radio','org',o,o===org,function(c){if(c){org=o;on=[0];items();draw()}}))});
$('mail').addEventListener('input',draw);items();draw();
})();
