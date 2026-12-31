// 따라 하기: 누를 곳을 하나씩 알려 주고, 실제로 누르면 바뀐 결과를 보여 준다.
(function(){
var $=function(i){return document.getElementById(i)},stage=$('stage'),tip=$('tip'),n=-1,after=false,spot=null;
function pick(id,text){return Array.prototype.filter.call($(id).querySelectorAll('label'),function(l){return l.textContent===text})[0]}
var STEPS=[
{at:function(){return pick('regions','부산')},say:'‘부산’을 누르세요',why:'강의할 수 있는 지역을 추가합니다.',see:function(){return $('post4')},got:'보류에서 지원으로',gotWhy:'부산 공고가 지원할 공고로 바뀌었습니다.'},
{at:function(){return pick('fees','5만 원')},say:'‘5만 원’을 누르세요',why:'최저 강의료를 낮춥니다.',see:function(){return $('post2')},got:'건너뜀에서 지원으로',gotWhy:'시간당 7만 원인 공고가 지원할 공고로 바뀌었습니다.'},
{at:function(){return pick('tabs','문의 답하기')},say:'‘문의 답하기’를 누르세요',why:'교육 문의에 어떤 자료를 보내는지 봅니다.'},
{at:function(){return pick('items','업무 도구 직접 만들기')},say:'‘업무 도구 직접 만들기’를 누르세요',why:'문의에 교육을 하나 더합니다.',see:function(){return $('files').children[1]},got:'커리큘럼 1개 추가',gotWhy:'고른 교육의 PDF가 메일에 더 들어갑니다.'},
{at:function(){return pick('mails','개인')},say:'‘개인’을 누르세요',why:'받는 메일을 개인 메일로 바꿉니다.',see:function(){return $('res')},got:'자료를 보내지 않음',gotWhy:'회사와 기관 메일에만 자료를 보냅니다.'}];
function mark(e,c){if(spot)spot.classList.remove('on','done');spot=e;if(e)e.classList.add(c)}
function place(){
 if(tip.hidden||!spot)return;
 if(!spot.offsetParent){close();return}
 var s=stage.getBoundingClientRect(),r=spot.getBoundingClientRect(),w=tip.offsetWidth,x=Math.max(0,Math.min(r.left-s.left,s.width-w)),
  up=after&&r.top-s.top>tip.offsetHeight+16;
 tip.classList.toggle('up',up);tip.style.left=x+'px';
 tip.style.top=(up?r.top-s.top-tip.offsetHeight-16:r.bottom-s.top+16)+'px';
 tip.style.setProperty('--x',Math.max(20,Math.min(r.left-s.left-x+Math.min(r.width/2,60),w-20))+'px')}
function look(){
 var a=spot.getBoundingClientRect(),b=tip.getBoundingClientRect(),top=Math.min(a.top,b.top),end=Math.max(a.bottom,b.bottom);
 if(top>=12&&end<=innerHeight-12)return;
 scrollBy({top:(top+end-innerHeight)/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
function paint(quiet){
 var s=STEPS[n],last=n===STEPS.length-1;tip.hidden=false;mark(after?s.see():s.at(),after?'done':'on');
 $('tipnum').textContent=(n+1)+' / '+STEPS.length;$('tipdo').textContent=after?s.got:s.say;$('tipwhy').textContent=after?s.gotWhy:s.why;
 $('tipnext').hidden=!after;$('tipnext').textContent=last?'처음부터 다시':'다음';$('tipclose').textContent=last&&after?'닫기':'그만 보기';
 place();if(quiet)return;look();(after?$('tipnext'):spot.querySelector('input')).focus({preventScroll:true})}
function start(quiet){window.demoReset();n=0;after=false;paint(quiet===true)}
function close(){tip.hidden=true;mark(null);n=-1;$('go').textContent='따라 해 보기'}
stage.addEventListener('change',function(e){
 if(n<0)return;
 if(!after&&spot&&spot.contains(e.target)){if(STEPS[n].see)after=true;else n++;paint();return}
 // 안내와 다른 곳을 눌러도 막지 않는다. 결과를 다시 그렸으면 표시만 새로 한다
 var s=STEPS[n],t=after?s.see():s.at();if(!t||!t.offsetParent){close();return}mark(t,after?'done':'on');place()});
$('tipnext').addEventListener('click',function(){if(n===STEPS.length-1){start();return}n++;after=false;paint()});
$('tipclose').addEventListener('click',function(){close();$('go').focus({preventScroll:true})});
$('go').addEventListener('click',function(){start()});
addEventListener('resize',place);if(window.ResizeObserver)new ResizeObserver(place).observe(stage);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(place);
start(true);
})();
