/* Nero shift plan and payroll: «График смен», «Зарплата за месяц».
   Who works when (the plan), who really came (sign-ins on the kasa), what a day costs in wages against its revenue, and what every person has earned,
   has got and still gets. Shared by kasa.html (plans, pays), backoffice.html (plans, pays), sahip.html (pays) and wallet.html (own shifts, own money).
   Plan, one cloud document per branch ('plan'): {v:1, tpl:[{id, n, a:'08:00', b:'20:00', k: attendance type}], need:{shift id:[people Mon..Sun]},
    goal: wages as % of the revenue, fine:{on, since}, set: time these were changed, c:{'2612':{'Карина':{'25':[cell, time of the change]}}}}.
   A cell is 'HH:MM-HH:MM' (with '*night' an attendance type), 'sick', 'vac' or '' (taken away). The newest change of a cell wins, so several kasas and
   the office can plan at the same time (merge()).
   Money given to staff is an operation next to the bonuses and deductions of hr.js: {k:'pay', t:'Аванс' | 'Зарплата', src:'cash' | 'safe' | 'card' | 'z' (shift report) | 'old' (before Nero wrote it down)};
   {k:'bal'} is what was owed before Nero. Closed months stay in hr.mon: {'2612':{'Карина':[sums in the order of ROW]}}. */
window.NPLAN=(()=>{
 const DAY=86400000,MIN=60000,KEEP=4;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=(n,d=0)=>(n<0?'−':'')+Math.abs(n).toLocaleString('ru-RU',{maximumFractionDigits:d}).replace(/,(?=\d{3})/g,' ');
 const so=n=>num(Math.round(n))+' сум',pc=(v,d=v<.1?1:0)=>num(v*100,d)+'%',p2=n=>String(n).padStart(2,'0');
 /* Days are keys 'YYYY-MM-DD', months 'YYYY-MM' (in the plan 'YYMM'). */
 const key=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())};
 const noon=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d||1,12)};
 const plus=(k,n)=>{const d=noon(k);d.setDate(d.getDate()+n);return key(d)},wd=k=>(noon(k).getDay()+6)%7,monday=k=>plus(k,-wd(k));
 const ym=k=>k.slice(2,4)+k.slice(5,7),mon=(m,n)=>{const [y,x]=m.split('-').map(Number),d=new Date(y,x-1+n,1,12);return d.getFullYear()+'-'+p2(d.getMonth()+1)},len=m=>{const [y,x]=m.split('-').map(Number);return new Date(y,x,0).getDate()};
 const span=(a,b)=>{const L=[];for(let k=a;k<=b;k=plus(k,1))L.push(k);return L};
 const at=(k,s)=>{const [y,m,d]=k.split('-').map(Number),[h,n]=s.split(':').map(Number);return new Date(y,m-1,d,h,n).getTime()};
 const hm=t=>{const d=new Date(t);return p2(d.getHours())+':'+p2(d.getMinutes())},mins=n=>n<60?n+' мин':Math.floor(n/60)+' ч'+(n%60?' '+n%60+' мин':'');
 /* A few minutes are nobody's fault: red marks begin after TOL. */
 const TOL=5;
 const WD=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],WDL=['понедельник','вторник','среда','четверг','пятница','суббота','воскресенье'],MG=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],MN=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
 const dm=k=>k.slice(8)+'.'+k.slice(5,7),dl=k=>+k.slice(8)+' '+MG[k.slice(5,7)-1],mName=m=>MN[m.slice(5,7)-1]+' '+m.slice(0,4);
 const many=(n,a,b,c)=>{const x=n%100,y=n%10;return n+' '+(x>10&&x<20||y>4||!y?c:y===1?a:b)};

 /* ---------- The plan ---------- */
 const blank=()=>({v:1,tpl:[{id:'d',n:'День',a:'08:00',b:'20:00',k:''},{id:'n',n:'Ночь',a:'20:00',b:'08:00',k:''}],need:{},goal:0,fine:{on:false,since:''},set:0,c:{}});
 const isT=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s||'');
 function norm(p){const d=blank();if(!p||typeof p!=='object')return d;const L=Array.isArray(p.tpl)?p.tpl.filter(t=>t&&t.id&&isT(t.a)&&isT(t.b)):[];if(L.length)d.tpl=L.map(t=>({id:String(t.id),n:String(t.n||'Смена'),a:t.a,b:t.b,k:t.k||''}));
  if(p.need&&typeof p.need==='object')d.need=p.need;d.goal=Math.min(100,Math.max(0,+p.goal||0));if(p.fine)d.fine={on:!!p.fine.on,since:p.fine.since||''};d.set=+p.set||0;if(p.c&&typeof p.c==='object')d.c=p.c;return d}
 const val=(p,n,k)=>{const c=p.c[ym(k)],r=c&&c[n],x=r&&r[k.slice(8)];return x?x[0]:''};
 function put(p,n,k,v,ts=Date.now()){const m=p.c[ym(k)]=p.c[ym(k)]||{},r=m[n]=m[n]||{},o=r[k.slice(8)];if((o?o[0]:'')===v)return false;r[k.slice(8)]=[v,Math.max(ts,o?o[1]+1:0)];return true}
 const touch=p=>{p.set=Math.max(Date.now(),(p.set||0)+1)};
 const prune=(p,now=Date.now())=>{const a=ym(mon(key(now).slice(0,7),-KEEP));Object.keys(p.c).forEach(m=>{if(m<a)delete p.c[m]});return p};
 /* Takes from b what is newer there. got = what was taken, left = what is newer in a: then b has to be sent again. */
 function merge(a,b){let got=0,left=0;b=prune(norm(JSON.parse(JSON.stringify(b||{}))));prune(a);
  if(b.set>(a.set||0)){['tpl','need','goal','fine','set'].forEach(k=>a[k]=b[k]);got++}else if((a.set||0)>b.set)left++;
  const each=(x,f)=>Object.entries(x.c).forEach(([m,P])=>Object.entries(P).forEach(([n,R])=>Object.entries(R).forEach(([d,c])=>f(m,n,d,c)))),of=(x,m,n,d)=>x.c[m]&&x.c[m][n]&&x.c[m][n][d];
  each(b,(m,n,d,c)=>{const o=of(a,m,n,d);if(o&&o[1]>=c[1])return;const M=a.c[m]=a.c[m]||{};(M[n]=M[n]||{})[d]=c;got++});
  each(a,(m,n,d,c)=>{const o=of(b,m,n,d);if(!o||c[1]>o[1])left++});return{got,left}}
 /* A person got another name (kasa: «Сотрудники и PIN»). names: Map or object, old → new. The other computers may still send the old one. */
 function rename(p,names,hr){const M=names instanceof Map?names:new Map(Object.entries(names||{}));let n=0;
  Object.values(p.c).forEach(P=>M.forEach((b,a)=>{const R=P[a];if(!R||a===b)return;const T=P[b]=P[b]||{};Object.entries(R).forEach(([d,c])=>{if(!T[d]||c[1]>T[d][1])T[d]=c});delete P[a];n++}));
  if(hr&&hr.mon)Object.values(hr.mon).forEach(P=>M.forEach((b,a)=>{if(!P[a]||a===b)return;P[b]=P[b]?P[b].map((v,i)=>v+(P[a][i]||0)):P[a];delete P[a];n++}));return n}

 const parse=v=>{if(!v)return null;if(v==='sick'||v==='vac')return{x:v};const m=/^(\d\d:\d\d)-(\d\d:\d\d)(?:\*(\w+))?$/.exec(v);return m?{a:m[1],b:m[2],k:m[3]||''}:null};
 const cell=t=>t.a+'-'+t.b+(t.k?'*'+t.k:''),hoursOf=v=>{const s=shift('2026-01-01',v);return s?s.h:0};
 /* The shift of a day in time: it may end on the next day. */
 function shift(k,v){const p=parse(v);if(!p||p.x)return null;const a=at(k,p.a);let b=at(k,p.b);if(b<=a)b=at(plus(k,1),p.b);return{a,b,k:p.k,h:(b-a)/3600000}}
 const tplOf=(p,v)=>{const x=parse(v);if(!x||x.x)return-1;const i=p.tpl.findIndex(t=>t.a===x.a&&t.b===x.b&&t.k===x.k);return i<0?p.tpl.findIndex(t=>t.a===x.a&&t.b===x.b):i};
 const AWAY={sick:'Больничный',vac:'Отпуск'},short=s=>s.replace(/^0/,'').replace(':00','');
 /* '8–20', '8:30–17' */
 const hours=v=>{const x=parse(v);return!x?'':x.x?AWAY[x.x]:short(x.a)+'–'+short(x.b)};
 const label=(p,v)=>{const x=parse(v);if(!x)return'';if(x.x)return AWAY[x.x];const i=tplOf(p,v);return i<0?'Своё время':p.tpl[i].n};

 /* ---------- Who came ----------
    A Z report signs everybody out, and people sign in again after it: records with less than an hour between them are one stay.
    Paid days without work (sick, vacation, no-show) are records too, but nobody was there. */
 const there=w=>+w.k!==0&&!AWAY[w.att]&&w.att!=='noshow';
 function stays(W,now){const R=[];W.filter(there).map(w=>({a:w.in,b:w.out||now,open:!w.out,auto:!!w.auto&&!w.ok})).sort((x,y)=>x.a-y.a).forEach(s=>{const p=R.at(-1);if(p&&s.a-p.b<=60*MIN)Object.assign(p,{b:Math.max(p.b,s.b),open:s.open,auto:s.auto});else R.push(s)});return R}
 /* Plan and fact of one person, day by day. st: '' free, 'plan' ahead, 'wait' should be there, 'on' at work, 'done', 'miss' never came, 'x' worked without a plan.
    late, early: whole minutes; an end that nobody signed (auto) says nothing about leaving early. since: before this day the sign-ins are not known here. */
 function track(p,n,W,a,b,now,cut=0,since=''){const S=stays(W.filter(w=>w.n===n),now),R={},used=new Set(),a0=plus(a,-1);
  span(a0,b).forEach(k=>{const v=val(p,n,k),s=shift(k,v),x=parse(v),r=R[k]={v,x:x&&x.x||'',s,hits:[],extra:[],late:0,early:0,st:''};if(!s||k<since)return;
   r.hits=S.filter(z=>z.a<s.b&&z.b>s.a);r.hits.forEach(z=>used.add(z));const f=r.hits[0],l=r.hits.at(-1);
   if(f){r.late=Math.max(0,Math.floor((f.a-s.a)/MIN));r.st=l.open?'on':'done';if(!l.open&&!l.auto)r.early=Math.max(0,Math.floor((s.b-l.b)/MIN))}
   else{r.st=now<s.a?'plan':now<s.b?'wait':'miss';if(r.st==='wait')r.late=Math.floor((now-s.a)/MIN)}});
  S.forEach(z=>{const r=R[NR.bdayKey(z.a,cut)];if(used.has(z)||!r)return;r.extra.push(z);if(!r.st)r.st='x'});delete R[a0];return R}
 /* The planned shift a sign-in belongs to: attendance type (night ×1.2) and how late it is. */
 function signIn(p,n,t){let best=null;[-1,0,1].forEach(i=>{const k=plus(key(t),i),s=shift(k,val(p,n,k));if(s&&t<s.b&&t>s.a-4*3600000&&(!best||Math.abs(t-s.a)<Math.abs(t-best.a)))best={...s,day:k}});return best&&{...best,late:Math.max(0,Math.floor((t-best.a)/MIN))}}

 /* ---------- Deductions by the plan ----------
    The rules are the kasa's own list of deductions: «Опоздание больше N мин», «Ранний уход больше N мин», «Пропуск смены». iiko counts MORE than N minutes.
    Without a number in the name: more than 5 minutes late, more than 15 minutes early. at: the day its amount was set; earlier days are not charged by it. */
 function rules(hr){const R={late:[],early:[],miss:null};((hr&&hr.ded)||[]).forEach(x=>{const n=String(x.n).toLowerCase(),r={m:+(n.match(/(\d+)\s*мин/)||[])[1]||(/^ранний/.test(n)?15:5),s:+x.s||0,n:x.n,at:x.at||''};
   if(/^опоздани/.test(n))R.late.push(r);else if(/^ранний уход/.test(n))R.early.push(r);else if(/^(пропуск смены|прогул)/.test(n)&&!R.miss)R.miss=r});['late','early'].forEach(k=>R[k].sort((a,b)=>b.m-a.m));return R}
 /* What should stand in the list now: {a: first day looked at, list}. A missed shift counts only if somebody else worked at that time: a closed shop is nobody's fault. */
 function fines(D){const p=D.plan,F=p.fine;if(!F.on||!F.since)return null;const today=key(D.now),a=[plus(today,-40),F.since,D.shut?plus(D.shut,1):''].sort()[2]/* never in a closed month (close.js) */,Q=rules(D.hr),list=[];if(a>today)return{a,list};
  D.staff.forEach(u=>Object.entries(track(p,u.n,D.work,a,today,D.now,D.cut)).forEach(([k,r])=>{if(!r.s)return;const add=(id,x,note)=>{if(x&&x.s>0)list.push({n:u.n,au:k+':'+id,t:x.n,s:x.s,d:noon(k).getTime(),note,old:k<x.at})};
   if(r.st==='miss'){if(D.work.some(w=>w.n!==u.n&&there(w)&&w.in<r.s.b&&(w.out||D.now)>r.s.a))add('miss',Q.miss,`смена ${hours(r.v)}, прихода нет`);return}
   if(!r.hits.length)return;add('late',Q.late.find(x=>r.late>x.m),`смена с ${hm(r.s.a)}, приход в ${hm(r.hits[0].a)}: +${mins(r.late)}`);
   add('early',r.early&&Q.early.find(x=>r.early>x.m),`смена до ${hm(r.s.b)}, уход в ${hm(r.hits.at(-1).b)}: −${mins(r.early)}`)}));return{a,list}}
 /* Writes them into the list. What a manager deleted stays deleted; what has lost its reason (plan or time corrected) is taken back; an amount once written stays
    when the rule gets another one. Returns what changed: [['+' | '−', operation]]. */
 function sync(hr,F,now=Date.now()){const ch=[],L=hr.ops.filter(o=>o.au&&o.au.slice(0,10)>=F.a);
  F.list.forEach(({old,...x})=>{const o=L.find(o=>o.n===x.n&&o.au===x.au);if(!o){if(old)return;const y={id:now.toString(36)+Math.random().toString(36).slice(2,7),k:'ded',...x,by:'Nero',ts:now};hr.ops.push(y);return void ch.push(['+',y])}
   if(o.del===true)return;const diff=o.del||o.t!==x.t;delete o.del;Object.assign(o,x,o.t===x.t?{s:o.s}:{});if(diff)ch.push(['+',o])});
  L.forEach(o=>{if(!o.del&&!F.list.some(x=>x.n===o.n&&x.au===o.au)){o.del='auto';ch.push(['−',o])}});return ch}

 /* ---------- Money ----------
    D: {plan, staff, work, hr, pay, days: Map(day → {rev, bon:{name: sum}}), cut, since, now}. from() makes it from the kasa's own data or from its summary in the cloud
    (v:2, it holds this month and the last one). */
 let memo={};
 function from(S,plan){const cut=NR.norm(S.rules).cut,L=S.days?null:S.sales||[],sig=L&&[L.length,(L[0]||{}).ts,(L.at(-1)||{}).ts,cut].join(),kept=L&&memo.L===L&&memo.sig===sig&&Math.abs(Date.now()-memo.t)<10000,days=kept?memo.days:new Map(),add=(t,rev,bon)=>{const k=NR.bdayKey(t,cut),x=days.get(k)||days.set(k,{rev:0,bon:{}}).get(k);x.rev+=rev||0;Object.entries(bon||{}).forEach(([n,v])=>x.bon[n]=(x.bon[n]||0)+v)};
  if(S.days)S.days.forEach(d=>add(d.d,d.rev,d.bon));
  /* Two months of sales are added up again after ten seconds at the earliest: every press in the plan draws it anew. */
  else if(!kept){L.forEach(s=>add(s.ts,s.total,s.bonus?{...s.team,[s.by]:((s.team||{})[s.by]||0)+s.bonus}:s.team));memo={L,sig,days,t:Date.now()}}
  return{plan:plan||norm(S.plan),staff:(S.staff||[]).map(u=>({...u,role:NPAY.roleKey(u.rk||u.role)})),work:S.work||[],hr:{att:[],...(S.hr||{}),ops:(S.hr&&S.hr.ops)||[]},pay:NPAY.norm(S.pay),days,cut,since:S.v===2?mon(NR.bdayKey(Date.now(),cut).slice(0,7),-1)+'-01':'',now:Date.now(),shut:S.prd&&S.prd.d||''}}
 const who=(D,n)=>D.staff.find(u=>u.n===n)||{n,role:'barista',gone:1};
 /* The day and the month that are running: at 01:30 on the 1st it is still the old month. */
 const dayOf=D=>NR.bdayKey(D.now,D.cut),curM=D=>dayOf(D).slice(0,7);
 /* Wages of every day: hours (a night shift is split where the business day ends), pay per shift, a day's part of a monthly salary, bonus, extra pay minus deductions. */
 function byDay(D,a,b){const R=new Map(span(a,b).map(k=>[k,{k,h:0,pay:0,bon:0,op:0,sum:0,rev:(D.days.get(k)||{}).rev||0}])),seen=new Set(),fix=new Set(),today=dayOf(D);
  D.work.forEach(w=>{const u=who(D,w.n),bs=NPAY.base(D.pay,u),rate=bs.h*(w.k!=null?+w.k:1),pos=NPAY.posOf(D.pay,u.role),k0=NR.bdayKey(w.in,D.cut);let t=w.in,left=NPAY.hrs(w,D.now);
   if(+w.k!==0){const d=w.n+key(w.in);if(!seen.has(d)){seen.add(d);const r=R.get(k0);if(r)r.pay+=bs.sh}}if(pos.mo)fix.add(w.n+'|'+k0.slice(0,7));
   for(let i=0;left>1e-6&&i<40;i++){const e=Math.max(t+MIN,NR.bday(t,D.cut)+DAY),h=Math.min(left,(e-t)/3600000),r=R.get(NR.bdayKey(t,D.cut));if(r){r.h+=h;r.pay+=h*rate}left-=h;t+=h*3600000}});
  fix.forEach(x=>{const i=x.lastIndexOf('|'),m=x.slice(i+1),s=NPAY.monthFix(D.pay,who(D,x.slice(0,i)))/len(m);R.forEach(r=>{if(r.k.slice(0,7)===m&&r.k<=today)r.pay+=s})});
  D.hr.ops.forEach(o=>{if(o.del||o.k!=='acc'&&o.k!=='ded')return;const r=R.get(key(o.d));if(r)r.op+=o.k==='acc'?+o.s:-o.s});
  R.forEach(r=>{Object.values((D.days.get(r.k)||{}).bon||{}).forEach(v=>r.bon+=v);r.sum=r.pay+r.bon+r.op});return R}
 const coef=(D,k)=>{const a=k&&(D.hr.att||[]).find(x=>x.k===k);return a?+a.c:1};
 /* What the plan of a day costs. */
 function planDay(D,k){let h=0,sum=0,n=0;D.staff.forEach(u=>{const s=shift(k,val(D.plan,u.n,k)),pos=NPAY.posOf(D.pay,u.role),bs=NPAY.base(D.pay,u);if(s){n++;h+=s.h;sum+=s.h*bs.h*coef(D,s.k)+bs.sh}sum+=pos.mo/len(k.slice(0,7))});return{h,sum,n}}
 /* Expected revenue: the sales forecast (forecast.js) where the page has it, else the last four same weekdays that are over. */
 function expect(D,k){const today=dayOf(D),L=[],f=window.NFOR?NFOR.expect(D.days,today,k):null;if(f!=null)return f;for(let d=plus(k,-7),i=0;i<16&&L.length<4;i++,d=plus(d,-7)){const x=d<today&&D.days.get(d);if(x&&x.rev>0)L.push(x.rev)}return L.length?L.reduce((a,v)=>a+v,0)/L.length:0}

 const ROW=['open','h','days','pay','fix','bon','acc','ded','adv','paid','end'];
 /* The payroll of a month ('2026-12'), one row per person: owed before + earned − given = to pay.
    keep: the closed months of the kasa; a month whose sales are not in its memory any more is shown as it was closed, and so is one that the Office has closed. */
 function month(D,m){const K=ym(m+'-01'),cur=curM(D),old=(D.hr.mon||{})[K];
  if(old&&(m<mon(cur,-1)||m<=(D.shut||'').slice(0,7)))return{m,shut:true,rows:Object.entries(old).map(([n,v])=>{const r={n,u:who(D,n)};ROW.forEach((f,i)=>r[f]=+v[i]||0);r.sum=r.pay+r.fix+r.bon+r.acc-r.ded;return r})};
  const t0=at(m+'-01',p2(D.cut)+':00'),t1=at(mon(m,1)+'-01',p2(D.cut)+':00'),prev=(D.hr.mon||{})[ym(mon(m,-1)+'-01')]||{},N=new Map(),row=n=>N.get(n)||N.set(n,{n,u:who(D,n),W:[],open:0,h:0,days:0,pay:0,fix:0,bon:0,acc:0,ded:0,adv:0,paid:0}).get(n);
  D.staff.forEach(u=>row(u.n));Object.entries(prev).forEach(([n,v])=>{if(Math.round(v.at(-1)))row(n).open=+v.at(-1)});D.work.forEach(w=>{if(w.in>=t0&&w.in<t1)row(w.n).W.push(w)});
  D.days.forEach((x,k)=>{if(k.slice(0,7)===m)Object.entries(x.bon).forEach(([n,v])=>row(n).bon+=v)});
  D.hr.ops.forEach(o=>{if(o.del||key(o.d).slice(0,7)!==m)return;const r=row(o.n),s=+o.s||0;if(o.k==='acc')r.acc+=s;else if(o.k==='ded')r.ded+=s;else if(o.k==='bal')r.open+=s;else if(o.k==='pay')r[o.t==='Аванс'?'adv':'paid']+=s});
  const rows=[...N.values()].map(r=>{const w=NPAY.wage(D.pay,r.u,r.W,D.now);Object.assign(r,{h:w.h,days:w.days,pay:w.total,fix:r.W.length?NPAY.monthFix(D.pay,r.u):0,bon:Math.round(r.bon)});r.sum=r.pay+r.fix+r.bon+r.acc-r.ded;r.end=Math.round(r.open+r.sum-r.adv-r.paid);return r})
   .filter(r=>!r.u.gone||r.W.length||ROW.some(f=>r[f]));return{m,rows,part:m<mon(cur,-1)}}
 /* The month that has just ended becomes the opening balance of this one. Called by the main kasa now and then: late corrections of last month still count. */
 function close(D){const m=mon(curM(D),-1),M=D.hr.mon=D.hr.mon||{},K=ym(m+'-01'),v={};if(M[K]&&m<=(D.shut||'').slice(0,7))return false;month(D,m).rows.forEach(r=>{const a=ROW.map(f=>Math.round((+r[f]||0)*100)/100);if(a.some(Boolean))v[r.n]=a});
  let ch=JSON.stringify(M[K]||{})!==JSON.stringify(v);if(ch){if(Object.keys(v).length)M[K]=v;else delete M[K]}
  /* Two years are kept. */
  const k0=ym(mon(m,-24)+'-01'),t0=at(mon(m,-24)+'-01','00:00');Object.keys(M).forEach(k=>{if(k<k0)delete M[k]});if(D.hr.ops.some(o=>o.d<t0)){D.hr.ops=D.hr.ops.filter(o=>o.d>=t0);ch=true}return ch}
 /* One person, day by day (iiko «Персональный отчет»). */
 function person(D,n,m){const today=dayOf(D),a=m+'-01',e=m+'-'+p2(len(m)),b=e<today?e:today;if(a>b)return[];const T=track(D.plan,n,D.work,a,b,D.now,D.cut,D.since),u=who(D,n),seen=new Set();
  return span(a,b).map(k=>{const W=D.work.filter(w=>w.n===n&&NR.bdayKey(w.in,D.cut)===k),h=W.reduce((x,w)=>x+NPAY.hrs(w,D.now),0),bon=Math.round(((D.days.get(k)||{}).bon||{})[n]||0),ops=D.hr.ops.filter(o=>!o.del&&o.n===n&&key(o.d)===k);
   let pay=0;W.forEach(w=>{pay+=NPAY.hrs(w,D.now)*NPAY.rateOf(D.pay,u)*(w.k!=null?+w.k:1);const d=key(w.in);if(+w.k!==0&&!seen.has(d)){seen.add(d);pay+=NPAY.base(D.pay,u).sh}});return{k,t:T[k],W,h,pay,bon,ops}}).filter(r=>r.t.v||r.W.length||r.bon||r.ops.length)}
 /* Coming shifts of a person, with who is there at the same time. */
 function ahead(p,staff,n,now,days=21){const R=[],k0=key(now);span(plus(k0,-1),plus(k0,days)).forEach(k=>{const v=val(p,n,k),s=shift(k,v),x=parse(v);if(x&&x.x&&k>=k0)R.push({k,v,x:x.x});if(!s||s.b<=now)return;
   R.push({k,v,s,mates:staff.filter(u=>u.n!==n&&[-1,0,1].some(i=>{const j=plus(k,i),z=shift(j,val(p,u.n,j));return z&&Math.min(z.b,s.b)-Math.max(z.a,s.a)>=3600000})).map(u=>u.n)})});return R}
 /* For the phones: this month and the next one, cells without their times. */
 const lean=(p,now=Date.now())=>{const m=key(now).slice(0,7),c={};[0,1].forEach(i=>{const K=ym(mon(m,i)+'-01'),M=p.c[K];if(!M)return;c[K]={};Object.entries(M).forEach(([n,R])=>{const r={};Object.entries(R).forEach(([d,x])=>{if(x[0])r[d]=[x[0],0]});if(Object.keys(r).length)c[K][n]=r})});return{v:1,tpl:p.tpl,goal:p.goal,need:p.need,fine:p.fine,set:p.set,c}};

 /* ---------- Screens ---------- */
 const BAD='var(--bad,var(--out,#ff5a4f))',HUE=['#e3a008','#4b7fe0','#2fa36b','#a262d6','#d9568b','#3aa6b9'];
 const SMALL='.npl .nw,.npl .nx{display:none}.npl .npl-only{display:block}.npl-k{grid-template-columns:repeat(2,minmax(0,1fr))}.npl-k b{font-size:clamp(15.5px,5cqw,18px)}.npl-g .nm{width:104px;min-width:104px;padding:4px 6px}.npl-g.w table{min-width:880px}.npl-g.m table{min-width:1240px}.npl-top h3{width:100%}.npl-top .npl-sp{flex:0 0 100%;height:0;margin-top:-8px}.npl-per{min-width:max-content;flex:1 1 auto;white-space:nowrap;font-size:17px}.npl-td{order:1}.npl-g .ft .nm{white-space:normal;line-height:1.15}.npl-need input{width:40px}';
 const css=`.npl{font-variant-numeric:tabular-nums;container:npl/inline-size}.npl button{font:inherit;cursor:pointer}.npl button:disabled{opacity:.4;cursor:default}
.npl button:focus-visible,.npl input:focus-visible,.npl select:focus-visible{outline:3px solid var(--acc);outline-offset:1px}
.npl h3{margin:0;font-size:24px;letter-spacing:-.02em}.npl h4{margin:0 0 8px;font-size:16px;font-weight:700}
.npl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}.npl-sp{flex:1 1 0}.npl-per{font-size:18px;min-width:210px;text-align:center}
.npl-c{min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font-weight:600;font-size:15px;white-space:nowrap}
.npl-c.on{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 22%,var(--card))}.npl-c.t{border-left:7px solid var(--tc)}.npl-c.t.on{border-color:var(--tc);background:color-mix(in srgb,var(--tc) 30%,var(--card));box-shadow:inset 0 0 0 1.5px var(--tc)}
.npl-c small{font-weight:500;color:var(--mute);margin-left:5px}.npl-c.i{min-width:48px;padding:0;font-size:20px}.npl-c.pri{background:var(--acc);border-color:var(--acc);color:var(--on,#0b0b0c)}
.npl-seg{display:flex;border:1.5px solid var(--line);border-radius:12px;overflow:hidden}.npl-seg button{min-height:41px;padding:0 14px;border:0;background:var(--card);color:var(--mute);font-weight:600;font-size:15px}.npl-seg button.on{background:color-mix(in srgb,var(--acc) 22%,var(--card));color:var(--ink)}
.npl input,.npl select{height:44px;width:auto;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:16px;padding:0 10px}.npl input[type=checkbox]{width:22px;height:22px;accent-color:var(--acc)}
.npl label{display:inline-flex;align-items:center;gap:8px;font-size:15px;color:var(--ink);margin:0}
.npl-note{font-size:14px;color:var(--mute);margin:0 0 10px;max-width:900px}.npl-note b{color:var(--ink)}.npl .bad{color:${BAD};font-weight:700;font-style:normal}.npl .ok{color:var(--ink);font-weight:700}
.npl-box{scroll-margin:84px;border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;margin:0 0 10px}.npl-box .npl-row:last-child{margin-bottom:0}
.npl-g{border:1px solid var(--line);border-radius:14px;overflow-x:auto;margin:0 0 10px}.npl-g table{border-collapse:separate;border-spacing:0;width:100%;table-layout:fixed}
.npl-g th,.npl-g td{border:0;border-bottom:1px solid var(--line);border-right:1px solid var(--line);padding:3px;text-align:center;font-size:13.5px;font-weight:500;height:auto;color:var(--ink);white-space:nowrap;vertical-align:middle}
.npl-g tr>:last-child{border-right:0}.npl .npl-g tbody tr:last-child td{border-bottom:1px solid var(--line)}.npl .npl-g tbody:last-child tr:last-child td{border-bottom:0}.npl-g .nm{position:sticky;left:0;z-index:2;width:148px;background:var(--card);text-align:left;padding:4px 10px;overflow:hidden;text-overflow:ellipsis}.npl-g .tt{width:92px}
.npl-g thead th{color:var(--mute);line-height:1.25;padding:5px 2px}.npl-g thead b{display:block;color:var(--ink);font-size:15px}.npl-g .we b,.npl-g .we{color:${BAD}}.npl-g th.now{background:color-mix(in srgb,var(--acc) 26%,var(--card));color:var(--ink)}.npl-g td.now{background:color-mix(in srgb,var(--acc) 9%,var(--card))}
.npl-g .nm button{border:0;background:none;color:inherit;font-weight:700;font-size:15px;padding:0;min-height:44px;width:100%;text-align:left;overflow:hidden;text-overflow:ellipsis}.npl-g .nm>b{font-size:15px}.npl-g .nm small{display:block;color:var(--mute);font-size:12px;font-weight:500}
.npl-x{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;width:100%;min-height:48px;border:1.5px solid transparent;border-radius:9px;background:none;color:var(--ink);line-height:1.2;padding:2px}.npl-x b{font-size:15px;font-weight:700}.npl-x small{font-size:12px;color:var(--mute)}
.npl-x.s{background:color-mix(in srgb,var(--tc) 26%,var(--card));border-color:color-mix(in srgb,var(--tc) 70%,var(--card))}.npl-x.s small{color:var(--ink)}.npl-x.away{background:color-mix(in srgb,var(--mute) 16%,var(--card));border:1.5px dashed var(--mute)}.npl-x.miss{border-color:${BAD}}.npl-x.pick{outline:3px solid var(--acc);outline-offset:-1px}
.npl-g.m th,.npl-g.m td{padding:1px;font-size:12.5px}.npl-g.m .nm{width:118px;padding:2px 8px}.npl-g.m .tt{width:52px}.npl-g.m .npl-x{min-height:38px;border-radius:7px;padding:0}.npl-g.m .npl-x b{font-size:14px}.npl-g.m thead b{font-size:13.5px}
.npl-g .ft td{color:var(--mute);height:27px;font-size:13px}.npl-g .ft .nm{font-size:13px}.npl-g .ft b{color:var(--ink);font-weight:700}.npl-g .ft b.bad{color:${BAD}}.npl-g .ft1 td{border-top:1.5px solid var(--line);white-space:normal;line-height:1.3}
.npl-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 12px}.npl-k div{border:1px solid var(--line);border-radius:14px;padding:10px 14px;background:var(--card)}.npl-k small{display:block;color:var(--mute);font-size:13px}.npl-k b{display:block;font-size:21px;letter-spacing:-.01em}.npl-k span{display:block;font-size:12.5px;color:var(--mute)}
.npl-t{border:1px solid var(--line);border-radius:14px;overflow-x:auto;margin:0 0 12px;background:var(--card)}.npl-t table{width:100%;border-collapse:collapse;font-size:15px}.npl-t th{font-size:12.5px;font-weight:500;color:var(--mute);text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);line-height:1.2;vertical-align:bottom}
.npl-t td{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:middle;text-align:left}.npl-t tbody tr:last-child td{border-bottom:0}.npl-t .rt{text-align:right;white-space:nowrap}.npl-t tfoot td{border-top:1.5px solid var(--line);font-weight:700;border-bottom:0}.npl-t small{display:block;font-size:12.5px;color:var(--mute);font-weight:400}
.npl-t .nlk{border:0;background:none;color:var(--ink);font-weight:700;font-size:15.5px;text-align:left;padding:0;min-height:40px;text-decoration:underline;text-decoration-color:var(--mute);text-underline-offset:4px}.npl .npl-only,.npl .x2{display:none}.npl .x1{font-size:12.5px}
.npl-need{display:flex;gap:5px;flex-wrap:wrap}.npl-need label{flex-direction:column;gap:2px;font-size:12px;color:var(--mute)}.npl-need input{width:46px;text-align:center;padding:0}
@container npl (max-width:1150px){.npl .x1{display:none}.npl .x2{display:inline}.npl-t td,.npl-t th{padding-left:7px;padding-right:7px}}@container npl (max-width:1016px){.npl .nx{display:none}.npl-g.w table{min-width:880px}}@container npl (max-width:940px){.npl-g.m table{min-width:1040px}.npl-k b{font-size:17px}}@container npl (max-width:700px){${SMALL}}`;
 let styled=false;const box=root=>{if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}const el=document.createElement('div');el.className='npl';root.replaceChildren(el);return el};
 /* Draws again without losing the sideways scroll or the field somebody is in. */
 function paint(el,html){const f=document.activeElement,id=f&&el.contains(f)&&f.dataset.f,x=[...el.querySelectorAll('.npl-g,.npl-t')].map(e=>e.scrollLeft);el.innerHTML=html;[...el.querySelectorAll('.npl-g,.npl-t')].forEach((e,i)=>{if(x[i])e.scrollLeft=x[i]});
  if(id){const n=el.querySelector(`[data-f="${id}"]`);if(n){n.focus({preventScroll:true});if(n.type==='text'||n.type==='search'){const v=n.value.length;try{n.setSelectionRange(v,v)}catch(e){}}}}}
 /* New data came: draw again, but not under the fingers of somebody who is typing or choosing. */
 const typing=el=>{const f=document.activeElement;return!!f&&el.contains(f)&&/^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName)};
 /* A sheet of paper in the browser's print window (office, owner). */
 function paper(title,html){const f=document.createElement('iframe');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';document.body.append(f);const d=f.contentDocument;d.open();
  d.write(`<!DOCTYPE html><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4 landscape;margin:10mm}body{font:12px/1.3 system-ui,sans-serif;color:#000;margin:0}h1{font-size:18px;margin:0 0 8px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #888;padding:4px 3px;text-align:center;vertical-align:middle}th:first-child,td:first-child{text-align:left;white-space:nowrap}small{display:block;color:#444}.we{background:#eee}</style><h1>${esc(title)}</h1>${html}`);d.close();
  setTimeout(()=>{f.contentWindow.focus();f.contentWindow.print();setTimeout(()=>f.remove(),60000)},200)}

 /* ---------- «График смен» ----------
    opt: data() → D (its plan is changed in place), edit = may plan, money = may see wages, plain = only the plan, not who came when, view 'w' | 'm', state (kept by the page), title,
    changed(list of [name, day, was, is], or null when the settings changed), lock(day), print(text) or nothing: paper, xls(name, table), toast(text). */
 function sched(root,opt){const el=box(root),st=Object.assign(opt.state||{},{view:opt.view||'w',day:'',brush:'',own:['09:00','18:00'],pick:null,fill:null,set:false,fact:false,...(opt.state||{})});
  const get=()=>opt.plain?{...opt.data(),work:[],since:'9999'}:opt.data();let D=get();const say=t=>opt.toast&&opt.toast(t),today=()=>dayOf(D);
  const range=()=>{const d=st.day||today(),a=st.view==='w'?monday(d):d.slice(0,8)+'01';return[a,st.view==='w'?plus(a,6):d.slice(0,8)+p2(len(d.slice(0,7)))]};
  /* Staff of the shop, managers last; then those who are not in the list any more but stand in these days. */
  const people=(a,b)=>{const L=[...D.staff].sort((x,y)=>(x.role==='manager')-(y.role==='manager')).map(u=>u.n),more=new Set();span(a,b).forEach(k=>Object.entries(D.plan.c[ym(k)]||{}).forEach(([n,R])=>{if((R[k.slice(8)]||[''])[0])more.add(n)}));D.work.forEach(w=>{const k=NR.bdayKey(w.in,D.cut);if(k>=a&&k<=b)more.add(w.n)});return L.concat([...more].filter(n=>!L.includes(n)))};
  const hue=v=>{const i=tplOf(D.plan,v);return`--tc:${HUE[i<0?5:i%HUE.length]}`};
  const codes=()=>{const L=D.plan.tpl.map(t=>t.n.trim()),c=L.map(n=>n[0].toUpperCase());return L.map((n,i)=>c.indexOf(c[i])!==c.lastIndexOf(c[i])?n[0].toUpperCase()+(n[1]||'').toLowerCase():c[i])};
  const factH=(n,k)=>D.work.reduce((a,w)=>a+(w.n===n&&NR.bdayKey(w.in,D.cut)===k?NPAY.hrs(w,D.now):0),0);
  const came=z=>`${hm(z.a)}–${z.open?'':z.auto?'?':hm(z.b)}`,off=r=>(r.late>TOL?` <i class="bad">+${r.late}</i>`:'')+(r.early>TOL?` <i class="bad">−${r.early}</i>`:'');
  const cellW=(n,k,r)=>{let a='',b='',c='';if(r.s){c='s';a=hours(r.v);b=r.st==='miss'?'<i class="bad">неявка</i>':r.st==='wait'&&r.late>TOL?`<i class="bad">нет уже ${mins(r.late)}</i>`:r.hits.length?(r.st==='on'?'с '+hm(r.hits[0].a):came({...r.hits[0],b:r.hits.at(-1).b,auto:r.hits.at(-1).auto}))+off(r):esc(label(D.plan,r.v));if(r.st==='miss')c+=' miss'}
   else if(r.x){c='away';a=AWAY[r.x]}else if(r.extra.length){a='';b='вне плана<br>'+came(r.extra[0])}
   return`<button class="npl-x ${c}${st.pick&&st.pick[0]===n&&st.pick[1]===k?' pick':''}" style="${hue(r.v)}" data-n="${esc(n)}" data-k="${k}" aria-label="${esc(n)}, ${dl(k)}: ${esc(label(D.plan,r.v)||'нет смены')}">${a?`<b>${a}</b>`:''}${b?`<small>${b}</small>`:''}</button>`};
  const cellM=(n,k,r,C)=>{const i=tplOf(D.plan,r.v),x=parse(r.v),h=st.fact?factH(n,k):0;let t=st.fact&&(!r.x||h)?(h?`<span class="x1">${num(h,1)}</span><span class="x2">${num(h)}</span>`:r.st==='miss'?'✕':''):!x?r.extra.length?'·':'':x.x?(x.x==='sick'?'Б':'О'):r.st==='miss'?'✕':i<0?short(x.a):C[i],red=r.st==='miss'||r.late>TOL||r.early>TOL;
   return`<button class="npl-x ${r.s&&(!st.fact||h||r.st==='miss')?'s':r.x?'away':''}${r.st==='miss'?' miss':''}${st.pick&&st.pick[0]===n&&st.pick[1]===k?' pick':''}" style="${hue(r.v)}" data-n="${esc(n)}" data-k="${k}" aria-label="${esc(n)}, ${dl(k)}: ${esc(label(D.plan,r.v)||'нет смены')}"><b class="${red?'bad':''}">${t}</b></button>`};
  /* People per shift against what is needed. */
  const crew=(k,C)=>{const c=D.plan.tpl.map(()=>0);let own=0;people(k,k).forEach(n=>{const v=val(D.plan,n,k),i=tplOf(D.plan,v);if(i>=0)c[i]++;else if(shift(k,v))own++});return{n:c.reduce((a,x)=>a+x,own),own,L:D.plan.tpl.map((t,i)=>({c:C[i],n:c[i],need:+((D.plan.need||{})[t.id]||[])[wd(k)]||0}))}};
  function money(a,b){const F=byDay(D,a,b),t=today();return span(a,b).map(k=>{const f=F.get(k),est=k>=t,p=est?planDay(D,k):null;return{k,est,h:est?p.h:f.h,sum:est?p.sum:f.sum,rev:est?expect(D,k):f.rev}})}
  const pct=(s,r)=>{if(!(r>0)||!s)return'—';const g=D.plan.goal,v=s/r;return`<b class="${g&&v*100>g+.5?'bad':''}">${pc(v)}</b>`};
  const sumUp=(M,what)=>{const s=M.reduce((x,d)=>x+d.sum,0),r=M.reduce((x,d)=>x+d.rev,0),g=D.plan.goal;if(!(r>0))return'';const d=s-r*g/100;return`<p class="npl-note">${what}: зарплата <b>${so(s)}</b> при выручке <b>${so(r)}</b>, это <b>${pc(s/r,g&&Math.abs(s/r*100-g)<1?1:0)}</b>.${g?` Норма ${num(g,1)}%: ${d>0?`<span class="bad">больше на ${so(d)}</span>`:`в пределах, запас ${so(-d)}`}.`:opt.edit?' Норму в процентах можно задать в «Настройках графика».':''}${M.some(x=>x.est)?' Со знаком ≈ расчёт: часы по плану и средняя выручка таких же дней недели.':''}</p>`};
  function week(a,b){const K=span(a,b),t=today(),C=codes(),L=people(a,b),M=opt.money?money(a,b):null,T=new Map(L.map(n=>[n,track(D.plan,n,D.work,a,b,D.now,D.cut,D.since)])),cls=k=>k===t?'now':'';
   const head=`<tr><th class="nm"></th>${K.map(k=>`<th class="${cls(k)} ${wd(k)>4?'we':''}">${WD[wd(k)]}<b>${dm(k)}</b></th>`).join('')}<th class="tt">Часы<b>за неделю</b></th></tr>`;
   const rows=L.map(n=>{const R=T.get(n),u=who(D,n),pl=K.reduce((x,k)=>x+(R[k].s?R[k].s.h:0),0),f=K.reduce((x,k)=>x+factH(n,k),0);return`<tr><td class="nm">${opt.edit&&!u.gone?`<button data-fill="${esc(n)}" title="Заполнить сразу много дней">${esc(n)}</button>`:`<b>${esc(n)}</b>`}</td>${K.map(k=>`<td class="${cls(k)}">${cellW(n,k,R[k])}</td>`).join('')}<td class="tt"><b>${num(pl,1)}</b>${f>=.05?`<br><small style="color:var(--mute)">факт ${num(f,1)}</small>`:''}</td></tr>`}).join('');
   const cr=K.map(k=>crew(k,C)),need=cr.some(x=>x.L.some(y=>y.need)),e=M&&(x=>x.est?'≈ ':'');
   const foot=`<tr class="ft ft1"><td class="nm">Людей в смене</td>${cr.map((x,i)=>`<td class="${cls(K[i])}">${need?x.L.filter(y=>y.need||y.n).map(y=>`<span class="${y.n<y.need?'bad':'ok'}">${y.c} ${y.n}${y.need?'/'+y.need:''}</span>`).join(' · ')+(x.own?` · <span class="ok">+${x.own}</span>`:''):`<b>${x.n||'—'}</b>`}</td>`).join('')}<td class="tt"></td></tr>
    ${M?`<tr class="ft"><td class="nm">Часы</td>${M.map(x=>`<td class="${cls(x.k)}">${x.h?num(x.h,1):'—'}</td>`).join('')}<td class="tt"><b>${num(M.reduce((s,x)=>s+x.h,0),0)}</b></td></tr>
    <tr class="ft"><td class="nm">Зарплата</td>${M.map(x=>`<td class="${cls(x.k)}">${x.sum?e(x)+num(Math.round(x.sum/1000)*1000):'—'}</td>`).join('')}<td class="tt"><b>${num(Math.round(M.reduce((s,x)=>s+x.sum,0)/1000)*1000)}</b></td></tr>
    <tr class="ft"><td class="nm">Выручка</td>${M.map(x=>`<td class="${cls(x.k)}">${x.rev?e(x)+num(Math.round(x.rev/1000)*1000):'—'}</td>`).join('')}<td class="tt"><b>${num(Math.round(M.reduce((s,x)=>s+x.rev,0)/1000)*1000)}</b></td></tr>
    <tr class="ft"><td class="nm">Доля зарплаты</td>${M.map(x=>`<td class="${cls(x.k)}">${pct(x.sum,x.rev)}</td>`).join('')}<td class="tt">${pct(M.reduce((s,x)=>s+x.sum,0),M.reduce((s,x)=>s+x.rev,0))}</td></tr>`:''}`;
   return`<div class="npl-g w"><table><thead>${head}</thead><tbody>${rows}</tbody><tbody>${foot}</tbody></table></div>${M?sumUp(M,'Неделя'):''}`}
  function monthV(a,b){const K=span(a,b),t=today(),C=codes(),L=people(a,b),M=opt.money?money(a,b):null,cls=k=>(k===t?'now ':'')+(wd(k)>4?'we':'');
   const head=`<tr><th class="nm"></th>${K.map(k=>`<th class="${cls(k)}">${WD[wd(k)]}<b>${+k.slice(8)}</b></th>`).join('')}<th class="tt">Часы</th></tr>`;
   const rows=L.map(n=>{const R=track(D.plan,n,D.work,a,b,D.now,D.cut,D.since),u=who(D,n),h=K.reduce((x,k)=>x+(st.fact?factH(n,k):R[k].s?R[k].s.h:0),0);return`<tr><td class="nm">${opt.edit&&!u.gone&&!st.fact?`<button data-fill="${esc(n)}" title="Заполнить сразу много дней">${esc(n)}</button>`:`<b>${esc(n)}</b>`}</td>${K.map(k=>`<td class="${k===t?'now':''}">${cellM(n,k,R[k],C)}</td>`).join('')}<td class="tt"><b>${num(h,0)}</b></td></tr>`}).join('');
   const cr=K.map(k=>crew(k,C));
   const foot=`<tr class="ft ft1"><td class="nm">Людей в день</td>${cr.map(x=>`<td><b class="${x.L.some(y=>y.n<y.need)?'bad':''}">${x.n||''}</b></td>`).join('')}<td class="tt"></td></tr>${M?`<tr class="ft"><td class="nm">Зарплата, %</td>${M.map(x=>`<td>${x.rev>0&&x.sum?pct(x.sum,x.rev).replace('%',''):''}</td>`).join('')}<td class="tt">${pct(M.reduce((s,x)=>s+x.sum,0),M.reduce((s,x)=>s+x.rev,0))}</td></tr>`:''}`;
   const lost=cr.filter(x=>x.L.some(y=>y.n<y.need)).length;
   return`<div class="npl-g m"><table><thead>${head}</thead><tbody>${rows}</tbody><tbody>${foot}</tbody></table></div>
    <p class="npl-note">${st.fact?'Отработанные часы по дням':D.plan.tpl.map((x,i)=>`<b>${C[i]}</b> ${esc(x.n)} ${hours(cell(x))}`).join(' · ')+' · <b>Б</b> больничный · <b>О</b> отпуск'}${opt.plain?'':' · <span class="bad">красное</span>: опоздание, ранний уход или неявка'}${lost?` · дней, где людей меньше, чем нужно: <b class="bad">${lost}</b>`:''}.</p>${M?sumUp(M,'Месяц'):''}`}

  /* Time of a shift: 24 hours in half-hour steps. The browser's own time field is small under a finger and shows AM/PM on some computers. */
  const time=(f,v,l)=>{const L=[];for(let m=0;m<1440;m+=30)L.push(p2(Math.floor(m/60))+':'+p2(m%60));if(!L.includes(v)){L.push(v);L.sort()}return`<select data-f="${f}" aria-label="${l}">${L.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select>`};
  /* What stands above the table: the shifts to put in, the chosen day, or filling many days for one person. */
  function tools(a){if(!opt.edit||st.fact)return st.pick?info():opt.plain?'':'<p class="npl-note">Нажмите на день, чтобы увидеть приход и уход.</p>';if(st.fill)return filler();
   const c=(id,t,s,style='')=>`<button class="npl-c ${style?'t ':''}${st.brush===id?'on':''}" style="${style}" data-b="${id}" aria-pressed="${st.brush===id}">${t}${s?`<small>${s}</small>`:''}</button>`;
   return`<div class="npl-row">${D.plan.tpl.map((t,i)=>c(t.id,esc(t.n),hours(cell(t)),`--tc:${HUE[i%HUE.length]}`)).join('')}${c('own','Своё время')}${c('sick','Больничный')}${c('vac','Отпуск')}${c('x','Убрать')}${st.view==='w'?'<span class="npl-sp"></span><button class="npl-c" data-copy="1">Как на прошлой неделе</button>':''}</div>
   ${st.brush==='own'?`<div class="npl-row"><label>с ${time('o0',st.own[0],'Начало')}</label><label>до ${time('o1',st.own[1],'Конец')}</label><span class="npl-note" style="margin:0">Теперь нажимайте на дни.</span></div>`:''}
   ${st.pick?info():`<p class="npl-note">${st.brush?st.brush==='own'?'':'Нажимайте на дни в таблице. Второе нажатие убирает смену.':'Выберите смену сверху и нажимайте на дни. Нажмите на имя, чтобы заполнить сразу много дней.'}</p>`}`}
  function info(){const [n,k]=st.pick,r=track(D.plan,n,D.work,k,k,D.now,D.cut,D.since)[k],W=D.work.filter(w=>w.n===n&&NR.bdayKey(w.in,D.cut)===k),h=factH(n,k),x=[],F=D.hr.ops.filter(o=>!o.del&&o.n===n&&o.au&&o.au.slice(0,10)===k);
   x.push(r.s?`по плану ${hours(r.v)} (${esc(label(D.plan,r.v))})`:r.x?AWAY[r.x].toLowerCase():'смены нет');
   if(r.hits.length)x.push(`приход ${hm(r.hits[0].a)}${r.late?` <span class="${r.late>TOL?'bad':''}">опоздание ${mins(r.late)}</span>`:''}`,r.hits.at(-1).open?'сейчас на смене':r.hits.at(-1).auto?'<span class="bad">уход не отмечен</span>':`уход ${hm(r.hits.at(-1).b)}${r.early>TOL?` <span class="bad">раньше на ${mins(r.early)}</span>`:''}`);else if(r.st==='miss')x.push('<span class="bad">прихода нет</span>');else if(r.st==='wait')x.push('прихода ещё нет');
   if(r.extra.length)x.push('вне плана: '+r.extra.map(came).join(', '));if(h)x.push(`отработано ${num(h,1)} ч`);if(W.some(w=>AWAY[w.att]))x.push('день оплачен');F.forEach(o=>x.push(`удержание ${so(o.s)}`));
   return`<div class="npl-box"><div class="npl-row"><span style="flex:1 1 300px"><b>${esc(n)}, ${WDL[wd(k)]} ${dl(k)}</b><br>${x.join(' · ')}.</span>${opt.fix&&opt.edit&&k<=today()?`<button class="npl-c" data-fix="1">Записать явку</button>`:''}<button class="npl-c i" data-close="1" aria-label="Закрыть">✕</button></div>${opt.edit&&!st.fact?`<div class="npl-note" style="margin:0">Чтобы изменить этот день, нажмите смену выше.</div>`:''}</div>`}
  const CYC=[['2 через 2',t=>[t,t,'','']],['1 через 1',t=>[t,'']],['1 через 3',t=>[t,'','','']],['3 через 3',t=>[t,t,t,'','','']],['5 через 2',t=>[t,t,t,t,t,'','']],['6 через 1',t=>[t,t,t,t,t,t,'']],['каждый день',t=>[t]]],MIX='день, ночь, 2 выходных';
  function filler(){const F=st.fill,T=D.plan.tpl;return`<div class="npl-box"><h4>${esc(F.n)}: заполнить много дней</h4>
   <div class="npl-row">${F.c===MIX?'':T.map((t,i)=>`<button class="npl-c t ${F.t===t.id?'on':''}" style="--tc:${HUE[i%HUE.length]}" data-ft="${esc(t.id)}">${esc(t.n)}<small>${hours(cell(t))}</small></button>`).join('')}</div>
   <div class="npl-row">${CYC.map(([n])=>n).concat(T.length>1?[MIX]:[]).map(n=>`<button class="npl-c ${F.c===n?'on':''}" data-fc="${n}">${n}</button>`).join('')}</div>
   <div class="npl-row"><label>первый рабочий день <input type="date" data-f="fa" value="${F.a}"></label><label>по <input type="date" data-f="fb" value="${F.b}"></label><span class="npl-sp"></span><button class="npl-c" data-close="1">Отмена</button><button class="npl-c pri" data-do="1">Заполнить</button></div>
   <p class="npl-note" style="margin:0">Смены, которые уже стоят в эти дни, заменятся. Больничный и отпуск останутся.</p></div>`}

  function settings(){const P=D.plan,Q=rules(D.hr),att=(D.hr.att||[]).filter(a=>!AWAY[a.k]&&a.k!=='noshow');
   return`<div class="npl-box"><h4>Смены</h4>${P.tpl.map((t,i)=>`<div class="npl-row" style="align-items:flex-end"><input type="text" data-f="tn${i}" value="${esc(t.n)}" aria-label="Название смены" style="width:130px"><label>с ${time('ta'+i,t.a,'Начало')}</label><label>до ${time('tb'+i,t.b,'Конец')}</label>
     ${att.length>1?`<select data-f="tk${i}" aria-label="Тип явки">${att.map(a=>`<option value="${a.k==='work'?'':a.k}" ${(t.k||'')===(a.k==='work'?'':a.k)?'selected':''}>${a.k==='work'?'обычная оплата':esc(a.n)+' ×'+num(+a.c,2)}</option>`).join('')}</select>`:''}
     <span class="npl-need" role="group" aria-label="Сколько человек нужно">${WD.map((w,j)=>`<label>${w}<input type="text" inputmode="numeric" maxlength="2" data-f="nd${i}.${j}" value="${((P.need||{})[t.id]||[])[j]||''}" placeholder="0"></label>`).join('')}</span>${P.tpl.length>1?`<button class="npl-c" data-td="${i}">Убрать</button>`:''}</div>`).join('')}
    <div class="npl-row"><button class="npl-c" data-ta="1">+ Смена</button><span class="npl-note" style="margin:0;flex:1 1 320px">Цифры под днями: сколько человек нужно в этой смене. Где людей меньше, график покажет красным. Новое время получат и смены, уже поставленные с завтрашнего дня.</span></div></div>
    <div class="npl-box"><h4>Удержания за опоздания</h4><div class="npl-row"><label><input type="checkbox" data-f="fine" ${P.fine.on?'checked':''}> <b>Записывать самой кассе по графику</b></label></div>
    <p class="npl-note" style="margin:0">${Q.late.concat(Q.miss?[Q.miss]:[]).some(x=>x.s)?`Правила: ${Q.late.slice().reverse().filter(x=>x.s).map(x=>`больше ${x.m} мин: <b>${so(x.s)}</b>`).join(', ')}${Q.miss&&Q.miss.s?`, неявка: <b>${so(Q.miss.s)}</b>`:''}${Q.early.some(x=>x.s)?`, ранний уход: <b>${so(Math.max(...Q.early.map(x=>x.s)))}</b>`:''}. `:'Суммы не заданы. '}Суммы меняются на кассе: «Начисления и удержания» → «Типы».
     ${P.fine.on?` Считается со дня: <b>${dl(P.fine.since)}</b>.`:' Включите, и касса начнёт считать с завтрашнего дня.'} Неявка пишется, только если в это время на кассе работал кто-то другой. Ошибочное удержание управляющий удаляет в «Начислениях и удержаниях», и оно больше не вернётся.</p></div>
    ${opt.money?`<div class="npl-box"><h4>Норма зарплаты</h4><div class="npl-row" style="margin:0"><label>не больше <input type="text" inputmode="decimal" data-f="goal" value="${P.goal||''}" placeholder="20" style="width:80px"> % от выручки</label></div></div>`:''}`}

  let seen='';
  function draw(){D=get();const [a,b]=range(),t=today(),y=el.scrollTop;
   paint(el,`<div class="npl-row npl-top">${st.set?`<button class="npl-c" data-ok="1">← К графику</button><h3>Настройки графика</h3>`:opt.title?`<h3>${esc(opt.title)}</h3><span class="npl-sp"></span>`:''}${st.set?'':`<button class="npl-c i" data-go="-1" aria-label="Раньше">←</button><b class="npl-per">${st.view==='w'?(a.slice(5,7)===b.slice(5,7)?+a.slice(8)+' – '+dl(b):dl(a)+' – '+dl(b)):mName(a)}</b><button class="npl-c i" data-go="1" aria-label="Позже">→</button>${t<a||t>b?'<button class="npl-c npl-td" data-go="0">Сегодня</button>':''}
    <span class="npl-sp"></span><div class="npl-seg" role="group" aria-label="Вид">${[['w','Неделя'],['m','Месяц'],...(opt.plain?[]:[['f','Табель']])].map(([v,n])=>{const on=v==='w'?st.view==='w':st.view==='m'&&st.fact===(v==='f');return`<button class="${on?'on':''}" data-v="${v}" aria-pressed="${on}">${n}</button>`}).join('')}</div>
    <button class="npl-c" data-print="1">Печать</button>${opt.xls?'<button class="npl-c" data-xls="1">Excel</button>':''}${opt.edit?'<button class="npl-c" data-set="1">Настройки</button>':''}`}</div>
    ${st.set?settings():tools(a)+(st.view==='w'?week(a,b):monthV(a,b))}`);el.scrollTop=y;
   /* On a phone the table is wider than the screen: a period opens at today. */
   const g=el.querySelector('.npl-g'),n=g&&g.querySelector('th.now'),w=st.view+a;if(g&&w!==seen){seen=w;g.scrollLeft=n&&g.scrollWidth>g.clientWidth+4?Math.max(0,n.offsetLeft-g.querySelector('.nm').offsetWidth-n.offsetWidth):0}}
  /* quiet: a field was left by pressing something else; drawing again would take the button away from under the finger. */
  const changed=(L,quiet)=>{if(L===null||L.length)opt.changed&&opt.changed(L);if(!quiet)draw()};
  /* opt.lock(day) → text when the day belongs to a closed month: the plan of it stays. */
  const set1=(n,k,v)=>{const no=opt.lock&&opt.lock(k);if(no){say(no);return[]}const was=val(D.plan,n,k);return put(D.plan,n,k,v)?[[n,k,was,v]]:[]};
  const brush=()=>st.brush==='x'?'':AWAY[st.brush]?st.brush:st.brush==='own'?(isT(st.own[0])&&isT(st.own[1])&&st.own[0]!==st.own[1]?st.own.join('-'):null):cell(D.plan.tpl.find(t=>t.id===st.brush)||D.plan.tpl[0]);
  function text(a,b){const L=[`ГРАФИК СМЕН · ${dm(a)} – ${dm(b)}`,''];span(a,b).forEach(k=>{const R=people(k,k).map(n=>({n,v:val(D.plan,n,k)})).filter(x=>x.v);if(!R.length)return;L.push(`${WD[wd(k)]} ${dm(k)}`);R.sort((x,y)=>x.v<y.v?-1:1).forEach(x=>L.push(`  ${hours(x.v)}  ${x.n}`))});if(L.length===2)L.push('Смен нет');return L.join('\n')}
  function sheet(a,b){const K=span(a,b),L=people(a,b),C=codes();if(st.view==='w')return`<table><tr><th></th>${K.map(k=>`<th class="${wd(k)>4?'we':''}">${WD[wd(k)]} ${dm(k)}</th>`).join('')}</tr>${L.map(n=>`<tr><td><b>${esc(n)}</b></td>${K.map(k=>`<td class="${wd(k)>4?'we':''}">${hours(val(D.plan,n,k))}</td>`).join('')}</tr>`).join('')}</table>`;
   return`<table><tr><th></th>${K.map(k=>`<th class="${wd(k)>4?'we':''}">${WD[wd(k)]}<br>${+k.slice(8)}</th>`).join('')}<th>Часы</th></tr>${L.map(n=>{let h=0;return`<tr><td><b>${esc(n)}</b></td>${K.map(k=>{const v=val(D.plan,n,k),x=parse(v),i=tplOf(D.plan,v),f=st.fact?factH(n,k):hoursOf(v);h+=f;return`<td class="${wd(k)>4?'we':''}">${st.fact?f?num(f,1):'':!x?'':x.x?(x.x==='sick'?'Б':'О'):i<0?hours(v):C[i]}</td>`}).join('')}<td><b>${num(h,0)}</b></td></tr>`}).join('')}</table>${st.fact?'':`<p>${D.plan.tpl.map((x,i)=>`${C[i]}: ${esc(x.n)} ${hours(cell(x))}`).join(' · ')}</p>`}`}
  function table(a,b){const K=span(a,b);return{head:['Сотрудник',...K.map(k=>WD[wd(k)]+' '+dm(k)),'Часы'],rows:people(a,b).map(n=>{let h=0;const c=K.map(k=>{const v=val(D.plan,n,k),f=st.fact?factH(n,k):hoursOf(v);h+=f;return st.fact?Math.round(f*100)/100||'':hours(v)});return[n,...c,Math.round(h*100)/100]})}}
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,[a,z]=range();
   if(d.go){const n=+d.go;st.day=!n?'':st.view==='w'?plus(a,7*n):mon(a.slice(0,7),n)+'-01';st.pick=null;return draw()}
   if(d.v){const t=today();if(st.view==='w'&&d.v!=='w'&&!(st.day))st.day='';st.day=d.v==='w'&&st.day&&t>=a&&t<=z?'':st.day;st.view=d.v==='w'?'w':'m';st.fact=d.v==='f';st.pick=st.fill=null;if(st.fact)st.brush='';return draw()}
   if(d.set){st.set=true;st.pick=st.fill=null;st.brush='';return draw()}if(d.ok){st.set=false;return draw()}
   if(d.close){st.pick=st.fill=null;return draw()}
   if(d.print){const name=st.view==='w'?`График смен ${dm(a)} – ${dm(z)}`:(st.fact?'Табель · ':'График смен · ')+mName(a);return opt.print?opt.print(text(st.view==='w'?a:st.day||a,z)):paper(name,sheet(a,z))}
   if(d.xls)return opt.xls((st.fact?'Табель ':'График смен ')+(st.view==='w'?dm(a)+' – '+dm(z):mName(a)),table(a,z));
   if(d.fix)return opt.fix(st.pick[0],st.pick[1],val(D.plan,...st.pick));
   if(!opt.edit){if(d.k){st.pick=[d.n,d.k];draw()}return}
   if(d.b){if(st.pick&&d.b!=='own'){const o=st.brush;st.brush=d.b;const v=brush();st.brush=o;const L=set1(...st.pick,v);return changed(L)}st.pick=null;st.brush=st.brush===d.b?'':d.b;return draw()}
   if(d.k){if(!st.brush){st.pick=st.pick&&st.pick[0]===d.n&&st.pick[1]===d.k?null:[d.n,d.k];return draw()}const v=brush();if(v===null)return say('Проверьте время смены');return changed(set1(d.n,d.k,v&&val(D.plan,d.n,d.k)===v?'':v))}
   if(d.copy){const L=[];people(a,z).filter(n=>!who(D,n).gone).forEach(n=>span(a,z).forEach(k=>{const v=val(D.plan,n,plus(k,-7));if(v&&!AWAY[v]&&!val(D.plan,n,k))L.push(...set1(n,k,v))}));say(L.length?'Поставлено смен: '+L.length:'Нечего копировать: на прошлой неделе смен нет или эта уже заполнена');return changed(L)}
   if(d.fill){const t=plus(today(),1),m=t.slice(0,7),e=m+'-'+p2(len(m)),n=mon(m,1);st.brush='';st.pick=null;st.fill={n:d.fill,t:D.plan.tpl[0].id,c:'2 через 2',a:t,b:span(t,e).length<8?n+'-'+p2(len(n)):e};return draw()}
   if(d.ft){st.fill.t=d.ft;return draw()}if(d.fc){st.fill.c=d.fc;return draw()}
   if(d.do){const F=st.fill,T=D.plan.tpl,t=cell(T.find(x=>x.id===F.t)||T[0]),c=F.c===MIX?[cell(T[0]),cell(T[1]),'','']:CYC.find(x=>x[0]===F.c)[1](t);if(!F.a||!F.b||F.b<F.a)return say('Проверьте даты');if(span(F.a,F.b).length>100)return say('Не больше 100 дней за один раз');
    const L=[];span(F.a,F.b).forEach((k,i)=>{if(!AWAY[val(D.plan,F.n,k)])L.push(...set1(F.n,k,c[i%c.length]))});st.fill=null;st.day=F.a;say(`${F.n}: график заполнен по ${dl(F.b)}`);return changed(L)}
   if(d.ta){D.plan.tpl.push({id:'t'+Date.now().toString(36),n:'Смена '+(D.plan.tpl.length+1),a:'10:00',b:'18:00',k:''});touch(D.plan);return changed(null)}
   if(d.td){D.plan.tpl.splice(+d.td,1);touch(D.plan);return changed(null)}};
  el.onchange=e=>{const t=e.target,f=t.dataset.f||'',P=D.plan;if(f==='o0'||f==='o1'){st.own[+f[1]]=t.value;return}if(f==='fa'||f==='fb'){st.fill[f[1]]=t.value;return}
   if(!st.set||!opt.edit)return;const m=/^(tn|ta|tb|tk|nd)(\d+)(?:\.(\d))?$/.exec(f);
   if(m){const x=P.tpl[+m[2]],old=cell(x);if(m[1]==='tn')x.n=t.value.trim()||x.n;else if(m[1]==='tk')x.k=t.value;else if(m[1]==='nd'){const N=P.need=P.need||{};(N[x.id]=N[x.id]||[0,0,0,0,0,0,0])[+m[3]]=Math.min(99,Math.max(0,+t.value.replace(/\D/g,'')||0))}
     else{const v=t.value;if(!isT(v)||v===x[m[1]==='ta'?'b':'a']){t.value=x[m[1][1]];return say('Проверьте время смены')}x[m[1][1]]=v}
    /* The same shift on the days still ahead moves too. */
    const now=cell(x),L=[];if(now!==old)Object.entries(P.c).forEach(([K,M])=>Object.keys(M).forEach(n=>Object.keys(M[n]).forEach(d=>{const k='20'+K.slice(0,2)+'-'+K.slice(2)+'-'+d;if(k>today()&&val(P,n,k)===old)L.push(...set1(n,k,now))})));
    touch(P);if(L.length)say('Поставленных смен изменено: '+L.length);return changed(null,true)}
   if(f==='fine'){P.fine={on:t.checked,since:t.checked?plus(today(),1):P.fine.since};touch(P);return changed(null)}
   if(f==='goal'){P.goal=Math.min(100,Math.max(0,+String(t.value).replace(',','.')||0));t.value=P.goal||'';touch(P);return changed(null,true)}};
  draw();return{draw,refresh:()=>{if(el.isConnected&&!typing(el))draw()},state:st}}

 /* ---------- «Зарплата» ----------
    opt: data() → D, state, title, src: [[id, name]] where the money comes from, kinds: what may be written ('adv', 'pay', 'acc', 'ded', 'bal'),
    give(operation or a list of them, done) writes it and calls done() (no function: view only), print(text) or nothing: paper, xls(name, table), toast(text). */
 const SRC={cash:'из кассы',safe:'из сейфа',card:'на карту',z:'из кассы при закрытии смены',old:'до учёта в Nero'};
 const KIND={adv:['Аванс','Выдать аванс'],pay:['Зарплата','Выдать зарплату'],acc:['Начисление','Записать начисление'],ded:['Удержание','Записать удержание'],bal:['Остаток с прошлого','Записать остаток']};
 const opText=o=>o.k==='pay'?`${o.t}: выдано ${SRC[o.src]||''}`.trim():o.k==='bal'?'Остаток с прошлого':o.t;
 const signed=o=>(o.k==='acc'?'+':o.k==='ded'||o.k==='pay'?'−':+o.s<0?'−':'+')+num(Math.abs(o.s));
 function wages(root,opt){const el=box(root),st=Object.assign(opt.state||{},{m:'',who:'',form:null,...(opt.state||{})});let D=opt.data();
  const cur=()=>curM(D),say=t=>opt.toast&&opt.toast(t),kinds=opt.kinds||['adv','pay'],src=opt.src||[['cash','Из кассы'],['safe','Из сейфа'],['card','На карту']];
  const total=(R,f)=>R.reduce((a,r)=>a+(r[f]||0),0),v0=v=>v?num(Math.round(v)):'<span style="color:var(--mute)">—</span>',
   /* Wages and revenue of the days gone by: a monthly salary counts day by day. */
   share=m=>{let w=0,r=0;const b=m+'-'+p2(len(m)),t=dayOf(D);byDay(D,m+'-01',b<t?b:t).forEach(x=>{w+=x.sum;r+=x.rev});return[w,r]};
  const role=u=>u.gone?'не в списке':NPAY.ROLES[u.role]||'';
  /* How many months back: the kasa keeps them all, its summary only the last one and those that were closed. */
  const back=()=>{if(!D.since)return 12;const K=Object.keys(D.hr.mon||{}).sort()[0];let n=1;if(K)while(n<24&&ym(mon(cur(),-n)+'-01')>K)n++;return n};
  /* What is still open from the days before today: today's hours and a monthly salary stay to be paid. */
  const past=m=>{const t=dayOf(D);return month(D,m).rows.map(r=>{const x=person(D,r.n,m).find(x=>x.k===t),d=x?Math.round(x.pay/1000)*1000+x.bon+x.ops.reduce((a,o)=>a+(o.k==='acc'?+o.s:-o.s),0):0;return{n:r.n,s:Math.round(r.end-r.fix-d)}}).filter(x=>x.s>0)};
  const make=(n,x)=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),n,d:noon(NR.bdayKey(Date.now(),D.cut)).getTime(),ts:Date.now(),...x});
  function list(m){const X=month(D,m),R=X.rows.slice().sort((a,b)=>b.end-a.end||(a.n<b.n?-1:1)),s=total(R,'sum'),g=D.plan.goal,give=opt.give&&m===cur(),[w,r]=share(m);
   const owe=R.reduce((a,x)=>a+Math.max(0,x.end),0),minus=R.filter(x=>x.end<0),old=give&&!D.hr.ops.some(o=>!o.del&&(o.k==='bal'||o.k==='pay'&&o.src!=='z'))?past(m):[];
   return`${old.length?`<div class="npl-box"><div class="npl-row"><span style="flex:1 1 320px"><b>Раньше Nero не записывал, кому сколько выдано.</b> Если за прошлые дни всё уже выдано, нажмите кнопку: счёт начнётся с сегодняшнего дня.</span><button class="npl-c" data-old="1">За прошлые дни всё выдано</button></div></div>`:''}<div class="npl-k"><div><small>Заработано за месяц</small><b>${so(s)}</b><span>${many(R.filter(x=>x.sum).length,'человек','человека','человек')}</span></div><div><small>Уже выдано</small><b>${so(total(R,'adv')+total(R,'paid'))}</b>${total(R,'adv')?`<span>из них авансы ${so(total(R,'adv'))}</span>`:''}</div><div><small>Осталось выдать</small><b>${so(owe)}</b>${minus.length?`<span>переплата: ${minus.map(x=>esc(x.n)).join(', ')}</span>`:''}</div>${r>0&&!X.shut?`<div><small>Доля в выручке</small><b class="${g&&w/r*100>g+.5?'bad':''}">${pc(w/r)}</b><span>${g?`норма ${num(g,1)}%`:'выручка '+so(r)}</span></div>`:''}</div>
    <div class="npl-t"><table><thead><tr><th>Сотрудник</th><th class="rt nx">Остаток<br>с прошлого</th><th class="rt nw">Часы</th><th class="rt nw">Оплата</th><th class="rt nw">Бонус</th><th class="rt nx">Начис-<br>лено</th><th class="rt nx">Удер-<br>жано</th><th class="rt nw">Всего</th><th class="rt nw">Выдано</th><th class="rt">К выдаче</th>${give?'<th></th>':''}</tr></thead>
    <tbody>${R.map(x=>`<tr><td><button class="nlk" data-who="${esc(x.n)}">${esc(x.n)}</button><small class="nw">${role(x.u)}</small><small class="npl-only">заработано ${num(Math.round(x.sum))}${x.adv+x.paid?`, выдано ${num(x.adv+x.paid)}`:''}</small></td><td class="rt nx">${v0(x.open)}</td><td class="rt nw">${x.h?num(x.h,1):v0(0)}</td><td class="rt nw">${v0(x.pay+x.fix)}</td><td class="rt nw">${v0(x.bon)}</td><td class="rt nx">${v0(x.acc)}</td><td class="rt nx">${x.ded?`<span class="bad">−${num(x.ded)}</span>`:v0(0)}</td><td class="rt nw"><b>${v0(x.sum)}</b></td><td class="rt nw">${v0(x.adv+x.paid)}${x.adv&&x.paid?`<small>аванс ${num(x.adv)}</small>`:x.adv?'<small>аванс</small>':''}</td><td class="rt"><b class="${x.end<0?'bad':''}">${v0(x.end)}</b></td>${give?`<td class="rt"><button class="npl-c" data-give="${esc(x.n)}">Выдать</button></td>`:''}</tr>`).join('')||`<tr><td colspan="11" style="text-align:center;color:var(--mute);padding:24px">За этот месяц ничего нет</td></tr>`}</tbody>
    ${R.length>1?`<tfoot><tr><td>Итого</td><td class="rt nx">${v0(total(R,'open'))}</td><td class="rt nw">${num(total(R,'h'),0)}</td><td class="rt nw">${v0(total(R,'pay')+total(R,'fix'))}</td><td class="rt nw">${v0(total(R,'bon'))}</td><td class="rt nx">${v0(total(R,'acc'))}</td><td class="rt nx">${total(R,'ded')?'−'+num(total(R,'ded')):v0(0)}</td><td class="rt nw">${v0(s)}</td><td class="rt nw">${v0(total(R,'adv')+total(R,'paid'))}</td><td class="rt">${v0(total(R,'end'))}</td>${give?'<td></td>':''}</tr></tfoot>`:''}</table></div>
    <p class="npl-note">К выдаче = остаток с прошлого месяца + заработано (часы, бонус, начисления, без удержаний) − выдано. Нажмите на имя, чтобы увидеть месяц по дням.${X.shut?' Месяц закрыт: цифры такие, какими были при закрытии.':X.part?' Продажи этого месяца уже в архиве, бонус может быть неполным.':''}</p>`}
  function one(m,n){const r=month(D,m).rows.find(x=>x.n===n)||{n,u:who(D,n),open:0,h:0,pay:0,fix:0,bon:0,acc:0,ded:0,sum:0,adv:0,paid:0,end:0},P=person(D,n,m),late=P.filter(x=>x.t.late>TOL&&x.t.hits.length).length,miss=P.filter(x=>x.t.st==='miss').length;
   const li=(t,v,c='')=>`<div><small>${t}</small><b class="${c}">${v}</b></div>`;
   return`<div class="npl-k">${r.open?li('Остаток с прошлого',so(r.open),r.open<0?'bad':''):''}${li('Заработано',so(r.sum))}${li('Выдано',so(r.adv+r.paid))}${li('К выдаче',so(r.end),r.end<0?'bad':'')}</div>
    <p class="npl-note">${role(r.u)}: ${esc(NPAY.describe(D.pay,r.u))}. Отработано ${num(r.h,1)} ч: <b>${so(r.pay)}</b>${r.fix?` + оклад <b>${so(r.fix)}</b>`:''}, бонус <b>${so(r.bon)}</b>${r.acc?`, начислено <b>${so(r.acc)}</b>`:''}${r.ded?`, удержано <b class="bad">${so(r.ded)}</b>`:''}.${late||miss?` Опозданий: <b>${late}</b>, неявок: <b>${miss}</b>.`:''}</p>
    <div class="npl-t"><table><thead><tr><th>День</th><th class="nw">График</th><th>Приход и уход</th><th class="rt nw">Часы</th><th class="rt">Оплата</th><th class="rt nw">Бонус</th><th class="nw">Начислено, удержано, выдано</th></tr></thead><tbody>
    ${P.slice().reverse().map(x=>{const t=x.t,ops=x.ops.map(o=>`<div>${signed(o)} ${esc(opText(o))}${o.note?`<small>${esc(o.note)}</small>`:''}</div>`).join('');return`<tr><td style="white-space:nowrap"><b>${WD[wd(x.k)]}, ${dm(x.k)}</b></td><td class="nw">${hours(t.v)||'<span style="color:var(--mute)">—</span>'}</td><td>${x.W.map(w=>`${hm(w.in)}–${w.out?w.auto&&!w.ok?'?':hm(w.out):'сейчас'}${+w.k!==1&&w.k!=null?` <span style="color:var(--mute)">×${num(+w.k,2)}</span>`:''}`).join('<br>')||(t.st==='miss'?'<span class="bad">неявка</span>':'<span style="color:var(--mute)">—</span>')}${t.late>TOL&&t.hits.length?` <span class="bad">+${t.late} мин</span>`:''}${t.early>TOL?` <span class="bad">−${t.early} мин</span>`:''}<div class="npl-only">${ops}</div></td><td class="rt nw">${x.h?num(x.h,1):v0(0)}</td><td class="rt">${v0(x.pay)}</td><td class="rt nw">${v0(x.bon)}</td><td class="nw">${ops||'<span style="color:var(--mute)">—</span>'}</td></tr>`}).join('')||`<tr><td colspan="7" style="text-align:center;color:var(--mute);padding:24px">${month(D,m).shut?'Месяц закрыт, по дням он больше не хранится':'За этот месяц ничего нет'}</td></tr>`}</tbody></table></div>`}
  const warn=owe=>{const F=st.form;return F.k==='bal'?'Сколько осталось с месяцев до Nero. Прибавится к «К выдаче».':(F.k==='adv'||F.k==='pay')&&F.s>owe?`<span class="bad">Это больше, чем заработано, на ${so(F.s-owe)}.</span> Разница перейдёт на следующий месяц.`:''};
  function form(m){const F=st.form,r=month(D,m).rows.find(x=>x.n===F.n)||{end:0},owe=Math.max(0,r.end),L=F.k==='acc'?D.hr.acc:F.k==='ded'?D.hr.ded:null,money=F.k==='adv'||F.k==='pay';
   const S0=[300000,500000,1000000,2000000].filter(v=>!owe||v<owe),q=money?(F.k==='adv'?[...S0,owe]:[owe,...S0]).filter(Boolean):[];
   return`<div class="npl-box"><h4>${esc(F.n)}: к выдаче сейчас ${so(r.end)}</h4>
    <div class="npl-row">${kinds.map(k=>`<button class="npl-c ${F.k===k?'on':''}" data-kind="${k}">${KIND[k][0]}</button>`).join('')}</div>
    ${L&&L.length?`<div class="npl-row">${L.map((x,i)=>`<button class="npl-c ${F.t===x.n?'on':''}" data-type="${i}">${esc(x.n)}${+x.s?`<small>${num(+x.s)}</small>`:''}</button>`).join('')}</div>`:''}
    <div class="npl-row"><label>Сумма <input type="text" inputmode="numeric" data-f="s" value="${F.s?num(F.s):''}" placeholder="0" style="width:170px;font-size:20px;font-weight:700"></label>${q.map(v=>`<button class="npl-c ${F.s===v?'on':''}" data-sum="${v}">${v===owe?'всё: ':''}${num(v)}</button>`).join('')}</div>
    ${money?`<div class="npl-row">${src.map(([k,t])=>`<button class="npl-c ${F.src===k?'on':''}" data-src="${k}">${t}</button>`).join('')}</div>`:''}
    ${F.k==='bal'?`<div class="npl-row">${[['1','Мы должны сотруднику'],['-1','Сотрудник должен нам']].map(([k,t])=>`<button class="npl-c ${String(F.sg)===k?'on':''}" data-sg="${k}">${t}</button>`).join('')}</div>`:''}
    <div class="npl-row"><input type="text" data-f="note" value="${esc(F.note)}" placeholder="Комментарий" aria-label="Комментарий" style="flex:1 1 240px"><button class="npl-c" data-no="1">Отмена</button><button class="npl-c pri" data-yes="1">${KIND[F.k][1]}${F.s?': '+num(F.s):''}</button></div>
    <p class="npl-note" data-warn="${owe}" style="margin:0">${warn(owe)}</p></div>`}
  const start=n=>{st.form={n,k:kinds[0],t:'',s:0,src:src[0][0],note:'',sg:1}};
  function draw(){D=opt.data();const m=st.m||cur(),can=opt.give&&m===cur();
   paint(el,`<div class="npl-row npl-top">${st.who?`<button class="npl-c" data-back="1">← Все</button><h3>${esc(st.who)}</h3>`:opt.title?`<h3>${esc(opt.title)}</h3>`:''}${st.who||opt.title?'<span class="npl-sp"></span>':''}<button class="npl-c i" data-go="-1" ${m<=mon(cur(),-back())?'disabled':''} aria-label="Раньше">←</button><b class="npl-per">${mName(m)}</b><button class="npl-c i" data-go="1" ${m>=cur()?'disabled':''} aria-label="Позже">→</button><span class="npl-sp"></span>${st.who&&can?`<button class="npl-c pri" data-give="${esc(st.who)}">Выдать</button>`:''}<button class="npl-c" data-print="1">Печать</button>${opt.xls?'<button class="npl-c" data-xls="1">Excel</button>':''}${opt.more&&!st.who?opt.more:''}</div>
    ${st.form&&can?form(m):''}${st.who?one(m,st.who):list(m)}`)}
  function text(m){const X=month(D,m).rows;if(st.who){const r=X.find(x=>x.n===st.who);if(!r)return'';return[`ЗАРПЛАТА · ${mName(m).toUpperCase()}`,r.n,'',...(r.open?[`Остаток с прошлого: ${so(r.open)}`]:[]),`Часы: ${num(r.h,1)}`,`Оплата: ${so(r.pay+r.fix)}`,`Бонус: ${so(r.bon)}`,...(r.acc?[`Начислено: ${so(r.acc)}`]:[]),...(r.ded?[`Удержано: −${so(r.ded)}`]:[]),...(r.adv?[`Аванс: −${so(r.adv)}`]:[]),...(r.paid?[`Выплачено: −${so(r.paid)}`]:[]),'',`К ВЫДАЧЕ: ${so(r.end)}`,'','Подпись: ____________________'].join('\n')}
   return[`ЗАРПЛАТА · ${mName(m).toUpperCase()}`,'',...X.filter(r=>r.sum||r.end||r.adv||r.paid).flatMap(r=>[r.n,`  ${num(r.h,1)} ч · ${num(r.sum)}${r.adv+r.paid?` · выдано ${num(r.adv+r.paid)}`:''}`,`  к выдаче: ${so(r.end)}`]),'',`ВСЕГО К ВЫДАЧЕ: ${so(X.reduce((a,r)=>a+Math.max(0,r.end),0))}`].join('\n')}
  function table(m){if(st.who)return{head:['День','График','Приход','Уход','Часы','Оплата','Бонус','Начислено','Удержано','Выдано','Заметка'],rows:person(D,st.who,m).map(x=>{const s=k=>x.ops.reduce((a,o)=>a+(o.k===k?+o.s:0),0);return[dm(x.k),hours(x.t.v),x.W[0]?hm(x.W[0].in):'',x.W.length&&x.W.at(-1).out?hm(x.W.at(-1).out):'',Math.round(x.h*100)/100,Math.round(x.pay),x.bon,s('acc'),s('ded'),s('pay'),[x.t.st==='miss'?'неявка':'',x.t.late>TOL&&x.t.hits.length?`опоздание ${x.t.late} мин`:'',x.t.early>TOL?`ушёл раньше на ${x.t.early} мин`:'',...x.ops.map(o=>opText(o)+(o.note?' ('+o.note+')':''))].filter(Boolean).join('; ')]})};
   return{head:['Сотрудник','Должность','Остаток с прошлого','Часы','Смены','Оплата','Оклад','Бонус','Начислено','Удержано','Всего','Аванс','Выплачено','К выдаче'],rows:month(D,m).rows.map(r=>[r.n,role(r.u),r.open,Math.round(r.h*100)/100,r.days,r.pay,r.fix,r.bon,r.acc,r.ded,r.sum,r.adv,r.paid,r.end])}}
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,m=st.m||cur(),F=st.form;
   if(d.go){st.m=mon(m,+d.go);if(st.m===cur())st.m='';st.form=null;return draw()}if(d.who){st.who=d.who;st.form=null;return draw()}if(d.back){st.who='';st.form=null;return draw()}
   if(d.give){start(d.give);draw();const s=el.querySelector('[data-f="s"]');if(s)s.focus({preventScroll:true});return void(el.scrollIntoView&&el.querySelector('.npl-box').scrollIntoView({block:'nearest'}))}
   if(d.old)return opt.give(past(m).map(x=>make(x.n,{k:'pay',t:'Зарплата',s:x.s,note:'',src:'old'})),draw);
   if(d.print)return opt.print?opt.print(text(m)):paper('Зарплата · '+mName(m)+(st.who?' · '+st.who:''),(t=>`<table><tr>${t.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr>${t.rows.map(r=>`<tr>${r.map(v=>`<td>${typeof v==='number'?num(v,1):esc(v)}</td>`).join('')}</tr>`).join('')}</table>`)(table(m)));
   if(d.xls)return opt.xls('Зарплата '+mName(m)+(st.who?' '+st.who:''),table(m));
   if(!F)return;if(d.no){st.form=null;return draw()}if(d.kind){F.k=d.kind;F.t='';return draw()}if(d.src){F.src=d.src;return draw()}if(d.sum){F.s=+d.sum;return draw()}if(d.sg){F.sg=+d.sg;return draw()}
   if(d.type){const x=(F.k==='acc'?D.hr.acc:D.hr.ded)[+d.type];F.t=x.n;if(+x.s)F.s=+x.s;return draw()}
   if(d.yes){if(!F.s)return say('Введите сумму');if((F.k==='acc'||F.k==='ded')&&!F.t)return say('Выберите, за что');
    opt.give(make(F.n,{k:F.k==='adv'?'pay':F.k,t:F.k==='adv'?'Аванс':F.k==='pay'?'Зарплата':F.k==='bal'?'Остаток с прошлого':F.t,s:F.k==='bal'?F.s*F.sg:F.s,note:F.note.trim(),...(F.k==='adv'||F.k==='pay'?{src:F.src}:{})}),()=>{st.form=null;draw()})}};
  el.oninput=e=>{const t=e.target,f=t.dataset.f,F=st.form;if(!F)return;if(f==='note')F.note=t.value;if(f==='s'){F.s=+t.value.replace(/\D/g,'')||0;t.value=F.s?num(F.s):'';const y=el.querySelector('[data-yes]'),w=el.querySelector('[data-warn]');if(y)y.textContent=KIND[F.k][1]+(F.s?': '+num(F.s):'');if(w)w.innerHTML=warn(+w.dataset.warn);el.querySelectorAll('[data-sum]').forEach(b=>b.classList.toggle('on',+b.dataset.sum===F.s))}};
  draw();return{draw,refresh:()=>{if(el.isConnected&&!typing(el))draw()},state:st}}

 /* ---------- Operations written away from the kasa (office, owner's phone) ----------
    They go to the main kasa through the cloud (event 'hr_op') and come back with its summary; until then they wait here and count already. */
 const QK='nero-hr-out';
 const queue={all(){try{return JSON.parse(localStorage.getItem(QK)||'[]')||[]}catch(e){return[]}},keep(L){try{localStorage.setItem(QK,JSON.stringify(L))}catch(e){}},
  add(o){this.keep(this.all().concat(o));NC.queue('hr_op',o,o.ts,o.id);NC.flush()},
  /* What the kasa has already taken leaves the list; a week later it leaves in any case. */
  join(hr){const have=new Set((hr.ops||[]).map(o=>o.id)),L=this.all().filter(o=>!have.has(o.id)&&Date.now()-o.ts<7*DAY);this.keep(L);return{...hr,ops:(hr.ops||[]).concat(L)}}};
 /* The kasa takes such an operation once. */
 function take(hr,o){if(!o||!o.id||!o.n||!['pay','acc','ded','bal'].includes(o.k)||!(Math.abs(+o.s)>0)||hr.ops.some(x=>x.id===o.id))return false;
  hr.ops.push({id:String(o.id),k:o.k,t:String(o.t||'').slice(0,80),n:String(o.n),d:+o.d||Date.now(),s:Math.round(+o.s),note:String(o.note||'').slice(0,200),by:String(o.by||'Офис').slice(0,40),ts:+o.ts||Date.now(),...(o.k==='pay'?{src:['card','old'].includes(o.src)?o.src:'safe'}:{})});return true}
 /* ---------- The plan away from a kasa (office, owner) ----------
    One document in the cloud which the kasas change too: what is newer there is taken before sending, and a few seconds later the page looks whether its own
    changes are still in it. say(text, bad): what to show about it. */
 const cloud={plan:blank(),at:'',dirty:false,n:0,on:null,say:null,
  /* null = no connection, else how much of ours is not there yet. */
  async take(){const r=await NC.getDoc('plan',this.at||undefined);if(r===undefined)return null;if(r&&r.same)return 0;if(!r||!r.data)return this.plan.set||Object.keys(this.plan.c).length?1:0;
   const d=norm(r.data),m=await NC.getDoc('main'),N=m&&m.data&&m.data.names;if(N){rename(d,N);rename(this.plan,N)}const x=merge(this.plan,d);this.at=r.updated_at;if(x.got&&this.on)this.on();return x.left},
  push(ms=900){const n=++this.n,mine=()=>n===this.n,say=(t,bad)=>this.say&&this.say(t,bad);this.dirty=true;say('Сохраняем…');
   setTimeout(async()=>{if(!mine())return;const at=await this.take()===null?null:await NC.putDoc('plan',this.plan);if(at)this.at=at;if(!mine())return;
    if(!at){say('Нет связи с облаком: изменения пока только здесь, не закрывайте страницу',true);setTimeout(()=>mine()&&this.push(0),8000);return}
    this.dirty=false;say('Сохранено, кассы получат в течение нескольких минут');setTimeout(async()=>{if(mine()&&await this.take()>0&&mine())this.push(0)},4000)},ms)}};
 return{blank,norm,val,put,touch,merge,prune,rename,lean,parse,shift,cellOf:cell,hours,label,tplOf,track,signIn,rules,fines,sync,from,byDay,planDay,expect,cur:curM,month,close,person,ahead,sched,wages,queue,take,cloud,opText,signed,SRC,AWAY,key,plus,monday,wd,dl,dm,WD,mins}
})();
