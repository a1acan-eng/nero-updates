/* What a person sees of this kasa in Nero on the phone («Касса»: own sales and bonus, expenses, orders, deliveries, control), and what they write there.
   The kasa does the counting, the bot of the shop only keeps the cards and hands each person their own (link.js carries them, bot-kopya/kasa_live.py keeps them).
   Nothing here knows a PIN. Every entry from a phone is checked again on the kasa before it is booked. */
window.NPHN=(()=>{
 const D=864e5,BOSS=['senior','manager'],R=Math.round;
 /* Own bonus of the month: the same counting as Nero Wallet had (own sales, my part of the shift's goods and cups). */
 function bonus(W,n,m0,d0){let m=0,d=0;const by={},last=[];const add=(s,name,q,b)=>{if(!b&&!q)return;const o=by[name]=by[name]||[name,0,0];o[1]+=q;o[2]+=b;last.push([s.ts,name,R(q*100)/100,R(b),s.agg?1:0])};
  W.sales.forEach(s=>{const mine=s.by===n||!s.team,tb=s.team&&s.team[n]||0;if(s.ts<m0||s.by!==n&&!(s.team&&s.team[n]!=null))return;const gb=s.g&&s.g[n]||0,cb=tb-gb,sum=(mine?s.bonus||0:0)+tb;m+=sum;if(s.ts>=d0)d+=sum;
   if(mine)(s.bItems||[]).forEach(x=>add(s,x.n,x.q,x.b));if(cb)add(s,'Стаканы (команда)',s.refund?-(s.cups||0):s.cups||0,cb);
   if(gb){const all=Object.values(s.g).reduce((a,v)=>a+v,0);if((s.gi||[]).length)s.gi.forEach(x=>add(s,x.n,x.q,x.b*gb/all));else add(s,'Возврат товаров',1,gb)}});
  return{m:R(m),d:R(d),by:Object.values(by).map(x=>[x[0],R(x[1]*100)/100,R(x[2])]).sort((a,b)=>b[2]-a[2]).slice(0,40),last:last.sort((a,b)=>b[0]-a[0]).slice(0,15)}}
 const acc=(rules,rk)=>NR.can(rules,NPAY.roleKey(rk),'shiftFix');
 /* Sums per hour of the day: today, yesterday, and an average day of the last 7 and 30 days that had sales. */
 function hours(W,cut,d0){const z=()=>Array.from({length:24},()=>[0,0]),T=z(),Y=z(),P={7:z(),30:z()},days={7:new Set(),30:new Set()};
  (W.hrs||[]).forEach(([t,sum,n])=>{const b=NR.bday(t,cut),h=new Date(t).getHours(),put=A=>{A[h][0]+=sum;A[h][1]+=n};if(b===d0)return put(T);const k=R((d0-b)/D);if(k===1)put(Y);[7,30].forEach(x=>{if(k>=1&&k<=x){put(P[x]);days[x].add(b)}})});
  const avg=x=>P[x].map(([a,b])=>days[x].size?[R(a/days[x].size),R(b/days[x].size*10)/10]:[0,0]);return{t:T,y:Y,w:avg(7),m:avg(30),n:[days[7].size,days[30].size]}}
 /* W = the kasa's summary (walletSum), people = the staff with their number in the bot, dlv = the delivery list or null. */
 function cards(W,people,dlv,now=Date.now()){const cut=NR.norm(W.rules).cut,d0=NR.bday(now,cut),m0=(()=>{const d=new Date(now);return new Date(d.getFullYear(),d.getMonth(),1).getTime()})(),rules=NR.norm(W.rules),o={};
  let rows=[];try{const PD=NPLAN.from({...W,staff:W.staff});rows=NPLAN.month(PD,NPLAN.cur(PD)).rows}catch(e){}
  const med=W.med&&window.NMED?NMED.norm(W.med):null;
  people.forEach(u=>{if(!u.bot)return;const n=u.n,w=W.work.find(w=>w.n===n&&!w.out),B=bonus(W,n,m0,d0),row=rows.find(r=>r.n===n),h=(W.hand||[]).find(h=>h.go.includes(n)),boss=BOSS.includes(u.role);if(row)B.m=R(row.bon);
   o['p:'+u.bot]={n,on:w?w.in:0,boss:boss?1:0,acc:boss&&acc(rules,u.role)?1:0,bon:B,
    exp:(W.expenses||[]).filter(e=>e.by===n&&e.ts>=m0).slice(-30).reverse().map(e=>[e.ots||e.ts,e.cat,e.note||'',e.amount]),
    med:med?med.types.filter(t=>t.on).map(t=>({t:t.n,...NMED.state(med,n,t)})).filter(x=>x.x&&x.x[1]).sort((a,b)=>a.d-b.d).map(x=>[x.t,NMED.full(x.x[1]),NMED.left(x),x.k==='late'?1:0]):[],hand:h||null}});
  const sup=W.supply;o.b={shift:W.shift?W.shift.id:0,cats:rules.exps.filter(x=>x.kasa).map(x=>[x.n,x.note?1:0]),
   dlv:dlv?dlv.filter(r=>!r.self&&['cook','ready','way'].includes(r.st)).map(r=>({id:r.id,no:r.no,st:r.st,cr:r.cr||'',t1:r.t1||0,due:NDLV.dueT(r.due),ad:NDLV.adT(r.ad)||'точка на карте',c:r.ad&&r.ad.c||'',nav:NDLV.nav(r.ad),nm:r.nm||'',note:r.note||'',ph:r.ph||'',it:r.it||[],paid:r.paid?1:0,pay:r.pay||'',sum:r.sum||0})):null,
   sup:sup&&Array.isArray(sup.items)?supply(W,sup,now):null};
  o.k={hrs:hours(W,cut,d0),hang:W.hang&&W.shift?[W.shift.id,W.shift.at||'']:null,
   shifts:(W.shifts||[]).slice(-15).reverse().map(x=>({id:x.id,d:x.bday||'',by:x.by||'',net:x.net||0,acc:x.acc?x.acc.by:'',fix:(x.fix||[]).length,dif:x.counted==null?null:x.counted-(x.should+(x.fix||[]).reduce((a,f)=>a+f.a,0))})),
   susp:(W.susp||[]).filter(a=>a.ts>=now-31*D).slice(-40).reverse().map(a=>[a.ts,NR.SUSP[a.type]||a.type,NR.describeSusp(a)]),
   med:med?NMED.alerts(med,people.map(u=>u.n)).map(x=>[x.n,x.t,NMED.full(x.x[1]),NMED.left(x),x.k==='late'?1:0]):[]};
  return o}
 /* The goods of the central warehouse. s = what to order so that it lasts 1, 2, 3, 5, 7 days, with and without a reserve of 20 %. */
 function supply(W,sup,now){const t=now-(+NR.norm(W.rules).cut||5)*36e5,br=W.branch,inf=i=>{const x=sup.use&&sup.use[i.id];return x?{have:x[0],today:x[1],w:x.slice(2)}:null};
  return{v:2,dl:sup.deadline||'',cloud:sup.cloud?1:0,cats:NS.CATS,items:sup.items.map(i=>{const x=inf(i),h=x&&NS.hint(i,x,br,t);return{id:i.id,n:i.n,c:i.c,u:i.u,p:+i.pack||1,q:+i.qty||0,...(h?{h:[h[0],h[1]?1:0]}:{}),...(x?{s:[20,0].map(r=>[1,2,3,5,7].map(n=>NS.suggest(i,x,n,r,br,t))),low:NS.lasts(i,x,br,t)<1?1:0}:{})}}),
   ord:(sup.orders||[]).slice().sort((a,b)=>b.ts-a.ts).slice(0,6).map(o=>({id:o.id,no:o.no,ts:o.ts,by:o.by,n:o.lines.length,st:NS.ST[o.status]||o.status,come:o.status==='sent'?1:0}))}}
 /* Nero's «Заказ» writes «Молоко 3,2% (упак, 12 л)» × 2, the warehouse counts 24 л of «Молоко 3,2%». nkey: the same good by its words without their endings (a brand or a size in brackets counts too),
    size: how much is in one. A good that is not surely the same goes on by its own name: nothing is lost, nothing wrong is sent. nkey and size also stand in bot-kopya/nero/kasa.js. */
 const SZ=/(\d+(?:[.,]\d+)?)\s*(кг|г|л|мл|шт|бут|уп|бан|кор)(?![а-я])/g,nkey=n=>[...new Set(String(n).toLowerCase().replace(/ё/g,'е').replace(/\([^()]*\)/g,g=>g.replace(SZ,' ').replace(/(\d+\s*)?(упак|пачка)/g,' ')).match(/\d+(?:[.,]\d+)?%?|[a-zа-я]+/g)||[])].filter(w=>!/^(мл|для|на|по)$/.test(w)).map(w=>/^\d/.test(w)?w.replace('.',','):w.replace(/(?:(?:ов|ев|ьн|н)?(?:ый|ий|ая|ое|ые|ой)|ов|[аеиоуыья])$/,'')).sort().join(' ');
 const size=n=>{const g=(String(n).toLowerCase().match(/\(([^()]*)\)/g)||[]).join(' '),p=g.search(/упак|пачк/),L=[...(p<0?g:g.slice(p)).matchAll(SZ)],m=p<0?L.at(-1):L[0];return m?{v:+m[1].replace(',','.'),u:m[2],p:p>=0}:null};
 const inOne=(n,u)=>{const s=size(n),U=String(u||'').toLowerCase().replace(/\.$/,''),T={кг:['г',1000],г:['кг',.001],л:['мл',1000],мл:['л',.001]};if(s&&s.u===U)return s.v;if(s&&T[s.u]&&T[s.u][0]===U)return s.v*T[s.u][1];if(/^(уп|упак|пач|бут|бан|кор)/.test(U))return 1;return U==='шт'&&(!s||!s.p)?1:0};
 const same=(n,items)=>{const ex=items.filter(i=>n===i.n||n.startsWith(i.n+' ('));if(ex.length)return ex[0];const k=nkey(n),L=items.filter(i=>nkey(i.n)===k);return L.length===1?L[0]:null};
 const goods=(lines,items)=>{const o={};(lines||[]).forEach(l=>{const n=String(l.n||''),q=+l.q||0,i=same(n,items),x=i&&inOne(n,i.u),k=x?i.id:'n:'+n;if(!n||!(q>0))return;const r=o[k]=o[k]||{id:k,n:x?i.n:n,u:x?i.u:/упак|пачк/i.test(n)?'упак':'шт',q:0};r.q=Math.round((r.q+q*(x||1))*1000)/1000});return Object.values(o)};
 /* An entry from a phone → what the kasa books, or why not. u = the person here, W = {work, shift, hand, rules}. */
 function check(o,u,W){const on=W.work.some(w=>w.n===u.n&&!w.out),p=o.p||{},by=u.n,ts=Math.min(Date.now(),+o.ts||Date.now());
  if(o.k==='exp'){if(!on)return'Сначала начните смену на кассе';const c=NR.norm(W.rules).exps.find(x=>x.kasa&&x.n===p.cat);if(!c)return'Такой статьи на кассе нет';if(!(+p.amount>0))return'Нет суммы';if(c.note&&!String(p.note||'').trim())return'Для этой статьи нужна заметка';return{kind:'expense',p:{ts,by,shift:((W.hand||[]).find(h=>h.go.includes(by))||W.shift||{}).id??null,cat:c.n,note:p.note||'',amount:R(+p.amount),from:'wallet'}}}
  /* Goods for the shop: who may order, the bot has already checked (on shift, or the owner). */
  if(o.k==='sup')return{kind:'supply',p:{id:'np-'+o.id,ts,by,note:p.note||'',lines:goods(p.lines,NS.load().items)}};
  if(o.k==='dlv')return on?{kind:'dlv_st',p:{id:p.id,st:p.st,by,t:ts}}:'Сначала начните смену на кассе';
  if(o.k==='acc')return BOSS.includes(u.role)&&acc(NR.norm(W.rules),u.role)?{kind:'shift_ack',p:{id:p.id,acc:true,by,ts}}:'Смену принимает управляющий';
  if(o.k==='hand')return{kind:'hand_rep',p:{id:p.id,cut:p.cut,by,ts,left:p.left||{},lt:Object.fromEntries(Object.entries(p.lt||{}).map(([k,v])=>[k,v*1000])),cash:String(p.cash),pay:String(p.pay||''),exp:p.exp||[]}};
  return'Касса не знает такую запись: обновите Nero Касса'}
 return{cards,check,goods}
})();
