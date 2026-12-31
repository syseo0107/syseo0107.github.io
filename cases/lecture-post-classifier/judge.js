// 분류 규칙: 읽기는 AI, 날짜와 금액 비교는 코드. 페이지와 자동 실행이 함께 쓴다.
(function(root){
const isDay=s=>/^\d{4}-\d\d-\d\d$/.test(s||''),isT=s=>/^\d\d:\d\d$/.test(s||'');
function hours(g){if(!isT(g.from)||!isT(g.to))return 0;const m=t=>+t.slice(0,2)*60+ +t.slice(3);return Math.max(0,(m(g.to)-m(g.from))/60)}
function hourly(g){if(g.feeHour>0)return g.feeHour;const h=hours(g);return g.feeTotal>0&&h?g.feeTotal/h:0}
function clash(g,busy){return isDay(g.date)?busy.filter(b=>b.date===g.date).sort((a,b)=>!a.from-!b.from).find(b=>!(b.gig&&b.gig===g.id)&&(!isT(g.from)||!isT(b.from)||!isT(b.to)||(g.from<b.to&&(isT(g.to)?g.to:'23:59')>b.from))):null}
function judge(g,set,busy,today){
 const c=clash(g,busy),min=parseFloat(set.minFee)||0,h=hourly(g),rs=(set.regions||'').split(',').map(x=>x.trim()).filter(Boolean),hold=[],t=c&&(c.title||'제목 없음');
 if(isDay(g.deadline)&&g.deadline<today)return['건너뜀','지원 마감이 지남'];
 if(!isDay(g.deadline)&&isDay(g.date)&&g.date<today)return['건너뜀','강의 날짜가 지남'];
 if(g.fit==='no')return['건너뜀',g.fitWhy||'가르치는 분야가 아님'];
 if(c&&isT(g.from)&&isT(c.from))return['건너뜀',`이미 있는 일정(${t})과 시간이 겹침`];
 if(c)hold.push(`같은 날 다른 일정(${t})이 있어 시간을 확인해야 함`);
 if(min&&h&&h<min)return['건너뜀',`시간당 약 ${Math.round(h*10)/10}만 원으로 최저 강의료보다 낮음`];
 if(min&&!h)hold.push('강의료나 강의 시간을 확인해야 함');
 if(rs.length&&!g.region)hold.push('지역을 확인해야 함');
 else if(rs.length&&!rs.some(r=>g.region.includes(r)))hold.push(`적어 둔 지역이 아님(${g.region})`);
 if(g.fit!=='yes')hold.push(g.fitWhy||'분야가 맞는지 확인해야 함');
 return hold.length?['보류',hold.join(', ')]:['지원',g.fitWhy||'기준에 맞음']}
root.gigJudge=judge;if(typeof module=='object')module.exports=judge;
})(typeof window=='object'?window:globalThis);
