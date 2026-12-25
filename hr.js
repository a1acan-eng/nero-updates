/* Nero HR (iiko «Начисления и удержания», «Типы явок», «Чемпион продаж»).
   Shared by kasa.html (edits), wallet.html and sahip.html (read). Stored in S.hr:
   {v:2, acc:[{n,s}], ded:[{n,s}], att:[{k,n,c}], ops:[{id,k:'acc'|'ded',t,n,d,s,note,by,ts,del}], mon}
   ops also holds money given to people (k:'pay') and what was owed before Nero (k:'bal'), mon the closed months: see plan.js.
   Attendance: the coefficient is written on the work record itself (w.att, w.k) so pay.js needs no dictionary. */
window.NHR=(()=>{
 const DEF={
  acc:[{n:'Бонус за наставничество 1',s:120000},{n:'Бонус за наставничество 2',s:260000},{n:'Бонус за наставничество 3',s:380000},{n:'Премия',s:0},{n:'Доплата',s:0},{n:'Компенсация',s:0}],
  ded:[{n:'Опоздание больше 5 мин',s:50000},{n:'Опоздание больше 15 мин',s:250000},{n:'Опоздание больше 30 мин',s:700000},{n:'Пропуск смены',s:1000000},{n:'Ранний уход',s:0},{n:'Предупреждение',s:0},{n:'Небрежность',s:0},{n:'Нарушение',s:0},{n:'Строгий выговор',s:0},{n:'Недостача по инвентаризации',s:0},{n:'Удаление напечатанных позиций',s:0}],
  att:[{k:'work',n:'Явка',c:1},{k:'night',n:'Ночная смена',c:1.2},{k:'holiday',n:'Праздник',c:2},{k:'sick',n:'Больничный',c:0.8},{k:'vac',n:'Отпуск',c:1},{k:'noshow',n:'Неявка',c:0}]};
 const clone=o=>JSON.parse(JSON.stringify(o));
 /* v2: the deduction is for being late by MORE than 5 / 15 / 30 min (the old names said «до»), and a missed shift has its own line.
    Renamed once in the list; operations already written keep their text. */
 function norm(h){h=h&&typeof h==='object'?h:{};['acc','ded','att'].forEach(k=>{if(!Array.isArray(h[k])||!h[k].length)h[k]=clone(DEF[k])});
  h.ops=Array.isArray(h.ops)?h.ops:[];
  if((h.v||1)<2){let at=-1;h.ded.forEach((x,i)=>{if(/^Опоздание до (5|15|30) мин$/.test(x.n)){x.n=x.n.replace(' до ',' больше ');at=i}});
   if(at>=0&&!h.ded.some(x=>x.n==='Пропуск смены'))h.ded.splice(at+1,0,{n:'Пропуск смены',s:1000000});h.v=2}
  if(!h.mon||typeof h.mon!=='object')h.mon={};return h}
 const live=(h,t0,t1)=>((h&&h.ops)||[]).filter(o=>!o.del&&o.d>=t0&&o.d<t1);
 /* Totals per person for a period: {name:{acc,ded}}; money given out is not a deduction. */
 function totals(h,t0,t1){const r={};live(h,t0,t1).forEach(o=>{if(o.k!=='acc'&&o.k!=='ded')return;const x=r[o.n]=r[o.n]||{acc:0,ded:0};x[o.k]+=+o.s||0});return r}
 const attOf=(h,k)=>(norm(h).att.find(a=>a.k===k))||null;
 const so=n=>Math.round(n).toLocaleString('ru-RU').replace(/,/g,' ')+' сум';
 /* ---- Чемпион продаж: ranking of today's sales in the current interval. ---- */
 const CDEF={tip:'Сегодня предлагаем круассаны и сэндвичи!',metric:'upq',items:[],
  w:{orders:0,rev:0,qty:0,upq:0.5,uprev:0,uppct:0.5,avg:0},
  iv:[{n:'Утро',a:'07:00',b:'13:00'},{n:'День',a:'13:00',b:'18:00'},{n:'Вечер',a:'18:00',b:'23:59'}]};
 const METRICS={orders:'Количество заказов',rev:'Выручка',qty:'Количество товаров',upq:'Продано товаров акции',uprev:'Выручка по товарам акции',uppct:'% заказов с товарами акции',avg:'Средний чек',rating:'Рейтинг (по весам)'};
 function cnorm(c){c=c&&typeof c==='object'?c:{};const d=clone(CDEF);return {...d,...c,w:{...d.w,...(c.w||{})},iv:Array.isArray(c.iv)&&c.iv.length?c.iv:d.iv,items:Array.isArray(c.items)?c.items:[]}}
 const mins=s=>{const [h,m]=String(s||'0:0').split(':').map(Number);return (h||0)*60+(m||0)};
 function curIv(c,now){const d=new Date(now||Date.now()),m=d.getHours()*60+d.getMinutes();return c.iv.find(i=>m>=mins(i.a)&&m<mins(i.b))||null}
 function board(c,sales,now){c=cnorm(c);now=now||Date.now();const iv=curIv(c,now);const d=new Date(now);d.setHours(0,0,0,0);
  const t0=iv?d.getTime()+mins(iv.a)*60000:d.getTime(),t1=iv?d.getTime()+mins(iv.b)*60000:d.getTime()+86400000;
  const up=new Set(c.items),R={};
  sales.filter(s=>s.ts>=t0&&s.ts<t1).forEach(s=>{const x=R[s.by]=R[s.by]||{n:s.by,orders:0,rev:0,qty:0,upq:0,uprev:0,upo:0},sg=s.refund?-1:1;
   const L=s.lines||[];let hit=false;x.orders+=sg;x.rev+=s.total||0;
   L.forEach(l=>{x.qty+=sg*(l.q||0);if(up.has(l.pid)){hit=true;x.upq+=sg*(l.q||0);x.uprev+=sg*(l.q||0)*(l.p||0)}});if(hit)x.upo+=sg});
  const rows=Object.values(R).map(x=>({...x,uppct:x.orders>0?Math.round(x.upo/x.orders*100):0,avg:x.orders>0?Math.round(x.rev/x.orders):0}));
  if(c.metric==='rating'){const keys=Object.keys(c.w).filter(k=>+c.w[k]>0);const mx={};keys.forEach(k=>mx[k]=Math.max(1,...rows.map(r=>r[k])));
   rows.forEach(r=>r.rating=Math.round(keys.reduce((a,k)=>a+(+c.w[k])*(r[k]/mx[k]),0)*100))}
  rows.sort((a,b)=>b[c.metric]-a[c.metric]);return {iv,rows,metric:c.metric}}
 const fmtM=(m,v)=>['rev','uprev','avg'].includes(m)?so(v):m==='uppct'?v+'%':m==='rating'?v+' б.':String(v);
 return {DEF,norm,totals,live,attOf,CDEF,METRICS,cnorm,curIv,board,fmtM,so}
})();
