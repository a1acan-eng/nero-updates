/* Nero supply: the Caffelito office warehouse and orders from shops.
   Shared by sklad.html (office), kasa.html and wallet.html (shop). Each page keeps its copy in localStorage 'nero-supply'.
   Between computers it goes through the cloud: the kasa sends orders ('supply_order' events), the office sends their status
   ('supply_st' events) and the goods list with stock (shared document 'supply'). */
window.NS=(()=>{
 const KEY='nero-supply';
 const CATS=['Стаканы и крышки','Кофе и чай','Молоко','Сиропы','Выпечка и еда','Расходники'];
 const I=(n,c,u,qty,price,pack,min)=>({n,c,u,qty,price,pack,min});
 const SEED=[
  I('Стакан 300 мл','Стаканы и крышки','шт',4000,450,50,1000),I('Стакан 400 мл','Стаканы и крышки','шт',6000,520,50,1500),I('Стакан 500 мл','Стаканы и крышки','шт',3000,600,50,800),
  I('Крышка 80 мм','Стаканы и крышки','шт',5000,250,100,1000),I('Крышка 90 мм','Стаканы и крышки','шт',6000,280,100,1500),I('Держатель на 2 стакана','Стаканы и крышки','шт',800,900,25,200),
  I('Кофе в зёрнах Caffelito blend','Кофе и чай','кг',140,210000,1,30),I('Кофе без кофеина','Кофе и чай','кг',12,240000,1,3),I('Матча','Кофе и чай','кг',4,690000,0.5,1),
  I('Чай листовой','Кофе и чай','кг',9,160000,0.5,2),I('Горячий шоколад','Кофе и чай','кг',18,120000,1,4),
  I('Молоко 3,2%','Молоко','л',600,14500,12,150),I('Молоко безлактозное','Молоко','л',96,21000,12,24),I('Молоко кокосовое','Молоко','л',60,38000,6,12),I('Молоко миндальное','Молоко','л',48,42000,6,12),I('Молоко банановое','Молоко','л',36,40000,6,12),
  I('Сироп ваниль','Сиропы','бут',60,85000,1,12),I('Сироп карамель','Сиропы','бут',60,85000,1,12),I('Сироп фундук','Сиропы','бут',40,85000,1,10),I('Сироп солёная карамель','Сиропы','бут',30,90000,1,8),I('Сироп банан','Сиропы','бут',20,85000,1,6),
  I('Круассан','Выпечка и еда','шт',300,11000,10,60),I('Сэндвич','Выпечка и еда','шт',120,15000,6,30),I('Чиабатта','Выпечка и еда','шт',120,16000,6,30),I('Чизкейк','Выпечка и еда','шт',40,21000,4,10),I('Печенье Cookies','Выпечка и еда','шт',400,6000,20,80),
  I('Сахар в стиках','Расходники','уп',90,38000,1,20),I('Трубочки','Расходники','уп',70,22000,1,15),I('Салфетки','Расходники','уп',120,15000,5,30),I('Деревянные палочки','Расходники','уп',60,12000,1,10),
  I('Пакет крафт','Расходники','шт',2000,700,50,400),I('Перчатки','Расходники','уп',40,35000,1,10),I('Средство для кофемашины','Расходники','шт',25,95000,1,5)];
 const BR=['Caffelito Chilonzor','Caffelito Минор 90/2','Caffelito Юнусабад'];
 const ST={new:'Новый',collect:'Собирается',sent:'Отправлен',got:'Получен',cancel:'Отменён'};
 const uid=()=>Math.random().toString(36).slice(2,9);
 const seed=()=>{const t=Date.now(),items=SEED.map(x=>({id:uid(),...x}));const by=n=>items.find(i=>i.n===n);
  const L=(n,q)=>{const i=by(n);return{id:i.id,n:i.n,u:i.u,q,ship:null,recv:null}};
  return{v:1,deadline:'14:00',branches:BR,items,no:3,orders:[
   {id:uid(),no:1,br:BR[1],by:'Бариста',from:'kasa',ts:t-26*3600000,status:'got',note:'',lines:[L('Стакан 400 мл',500),L('Молоко 3,2%',48)].map(l=>({...l,ship:l.q,recv:l.q})),hist:[]},
   {id:uid(),no:2,br:BR[2],by:'Старший бариста',from:'wallet',ts:t-50*60000,status:'new',note:'Молоко до 10 утра, пожалуйста',lines:[L('Молоко 3,2%',60),L('Круассан',40),L('Крышка 90 мм',300),L('Сироп карамель',4)],hist:[]}]}};
 let D=null,raw=null;
 const save=()=>{try{const j=JSON.stringify(D);localStorage.setItem(KEY,j);raw=j}catch(e){}};
 /* First run: create the sample once and keep it, so ids stay the same between pages. */
 /* Read again only when another window wrote: an open sheet keeps working on the same order object, so its changes are not lost. */
 const load=()=>{const r=localStorage.getItem(KEY);if(D&&r&&r===raw)return D;raw=r;let d=null;try{d=JSON.parse(r||'null')}catch(e){}if(d&&d.v===1)D=d;else if(!D||D.v!==1){D=seed();save()}
  D.sup=Array.isArray(D.sup)?D.sup:[];D.rc=Array.isArray(D.rc)?D.rc:[];D.rcNo=D.rcNo||1;return D};
 /* Supplier delivery in ONE step (Poster «Поставка»: no draft/post like iiko or COYOTE): stock goes up at once,
    the cost becomes the weighted average, and whatever is not paid now stays as debt to the supplier (COYOTE «Задолженность»). */
 function receive(sup,lines,paid,note,by){load();sup=String(sup||'').trim()||'Без поставщика';if(!D.sup.includes(sup))D.sup.push(sup);
  const L=lines.filter(l=>+l.q>0).map(l=>{const i=D.items.find(x=>x.id===l.id);if(!i)return null;const q=+l.q,p=Math.max(0,+l.p||0);
   const old=Math.max(0,i.qty);if(p)i.price=Math.round(old+q>0?(old*i.price+q*p)/(old+q):p);i.qty=Math.round((i.qty+q)*100)/100;return{id:i.id,n:i.n,u:i.u,q,p}}).filter(Boolean);
  if(!L.length)return null;const total=Math.round(L.reduce((a,l)=>a+l.q*l.p,0)),pd=Math.min(total,Math.max(0,Math.round(+paid||0)));
  const r={id:uid(),no:D.rcNo++,ts:Date.now(),sup,lines:L,total,pays:pd?[{ts:Date.now(),a:pd,by:by||'Офис'}]:[],note:note||'',by:by||'Офис'};D.rc.push(r);save();return r}
 const paidOf=r=>(r.pays||[]).reduce((a,p)=>a+p.a,0),debtOf=r=>Math.max(0,r.total-paidOf(r));
 function payRc(id,a,by){load();const r=D.rc.find(x=>x.id===id);if(!r)return 0;const x=Math.min(debtOf(r),Math.max(0,Math.round(+a||0)));if(x){r.pays.push({ts:Date.now(),a:x,by:by||'Офис'});save()}return x}
 const debts=()=>{load();const o={};D.rc.forEach(r=>{const x=o[r.sup]=o[r.sup]||{n:r.sup,debt:0,turn:0,cnt:0,last:0};x.debt+=debtOf(r);x.turn+=r.total;x.cnt++;x.last=Math.max(x.last,r.ts)});D.sup.forEach(n=>{o[n]=o[n]||{n,debt:0,turn:0,cnt:0,last:0}});return Object.values(o).sort((a,b)=>b.debt-a.debt||b.last-a.last)};
 load();
 /* The built-in example list, untouched: it is never sent to the kasas. */
 const isSeed=()=>{const f=a=>JSON.stringify(a.map(i=>[i.n,i.c,i.u,i.qty,i.price,i.pack,i.min]));return f(D.items)===f(SEED)};
 /* ---- Through the cloud ---- */
 const RANK={new:0,collect:1,sent:2,got:3,cancel:4},num=v=>v==null?null:+v||0;
 const pack=o=>({id:o.id,no:o.no,br:o.br,by:o.by,from:o.from,ts:o.ts,status:o.status,note:o.note||'',lines:o.lines.map(l=>({id:l.id,n:l.n,u:l.u,q:l.q,ship:l.ship,recv:l.recv})),hist:(o.hist||[]).slice(-8)});
 /* An order or a later status of one we have. A status never goes back. Returns 'new', 'upd' or ''. */
 function merge(p,add){load();if(!p||!p.id||!Array.isArray(p.lines)||RANK[p.status]==null)return'';let o=D.orders.find(x=>x.id===p.id);
  if(!o){if(!add)return'';D.orders.push(o={id:String(p.id),no:+p.no||D.no,br:String(p.br||''),by:String(p.by||''),from:p.from==='wallet'?'wallet':'kasa',ts:+p.ts||Date.now(),status:p.status,note:String(p.note||''),cl:p.status,hist:Array.isArray(p.hist)?p.hist:[],
    lines:p.lines.map(l=>{const i=D.items.find(x=>x.id===l.id)||D.items.find(x=>x.n===l.n);return{id:i?i.id:String(l.id),n:String(l.n||'?'),u:String(l.u||''),q:+l.q||0,ship:num(l.ship),recv:num(l.recv)}})});save();return'new'}
  if(RANK[p.status]<=RANK[o.status])return'';o.status=p.status;o.cl=p.status;if(Array.isArray(p.hist))o.hist=p.hist;
  p.lines.forEach(l=>{const m=o.lines.find(x=>x.id===l.id)||o.lines.find(x=>x.n===l.n);if(m){if(l.ship!=null)m.ship=num(l.ship);if(l.recv!=null)m.recv=num(l.recv)}});save();return'upd'}
 /* Goods and stock from the office replace the built-in list; lines of our own orders follow by name. */
 function takeStock(d){load();D.items=d.items;D.deadline=d.deadline||D.deadline;D.cloud=d.at||1;D.orders.forEach(o=>o.lines.forEach(l=>{const i=D.items.find(x=>x.n===l.n);if(i)l.id=i.id}));save()}
 /* Orders are never refused after the deadline: they simply go into the next day's picking. */
 const dayLabel=ts=>{const [h,m]=(D.deadline||'14:00').split(':').map(Number),d=new Date(ts),cut=new Date(d);cut.setHours(h,m||0,0,0);
  const pick=new Date(d);if(d>cut)pick.setDate(pick.getDate()+1);pick.setHours(0,0,0,0);const t0=new Date();t0.setHours(0,0,0,0);
  const diff=Math.round((pick-t0)/86400000);return diff===0?'сборка сегодня':diff===1?'сборка завтра':'сборка '+pick.toLocaleDateString('ru-RU',{day:'numeric',month:'short'})};
 const afterCut=()=>{const [h,m]=(D.deadline||'14:00').split(':').map(Number),n=new Date();return n.getHours()*60+n.getMinutes()>h*60+(m||0)};
 function send(br,by,from,lines,note){load();const o={id:uid(),no:D.no++,br,by,from,ts:Date.now(),status:'new',note:note||'',lines:lines.filter(l=>l.q>0).map(l=>{const i=D.items.find(x=>x.id===l.id);return{id:l.id,n:i.n,u:i.u,q:l.q,ship:null,recv:null}}),hist:[{ts:Date.now(),st:'new',by}]};D.orders.push(o);save();return o}
 const fmt=n=>(Math.round(n*100)/100).toLocaleString('ru-RU');
 /* ---- How much to order (iiko «Автозаказ») ----
    x = what the kasa knows about a good, in the good's own unit: {have, today: used today, w:[use per day, Mon … Sun]}. t: now, moved back by the hour the business day begins.
    Enough for the rest of today and n whole days, plus a reserve in percent, minus what is there and what is already ordered (a week back); rounded up to whole packs. */
 const wd=t=>(new Date(t).getDay()+6)%7,way=(i,br,t)=>D.orders.filter(o=>o.br===br&&RANK[o.status]<3&&t-o.ts<6048e5).reduce((a,o)=>a+o.lines.reduce((b,l)=>b+(l.id===i.id||l.n===i.n?+(l.ship??l.q)||0:0),0),0);
 function suggest(i,x,n,res,br,t){let q=Math.max(0,x.w[wd(t)]-x.today);for(let k=1;k<=n;k++)q+=x.w[(wd(t)+k)%7];q=q*(1+res/100)-x.have-way(i,br,t);const p=+i.pack||1;return q>1e-6?Math.round(Math.ceil(q/p-1e-6)*p*100)/100:0}
 /* Whole days after today the good still lasts, with what is on the way; -1 = not even today. */
 function lasts(i,x,br,t){let q=x.have+way(i,br,t)-Math.max(0,x.w[wd(t)]-x.today),k=0;if(q<-1e-6)return-1;for(;k<90;k++){q-=x.w[(wd(t)+k+1)%7];if(q<-1e-6)break}return k}
 const f1=n=>fmt(n>=10?Math.round(n):Math.round(n*10)/10),dn=n=>{const a=n%100,b=n%10;return n+' '+(a>10&&a<20||b>4||!b?'дней':b===1?'день':'дня')};
 /* The same in words: [text, true = runs out today]. */
 function hint(i,x,br,t){const a=x.w?x.w.reduce((s,v)=>s+v,0)/7:0,y=way(i,br,t),d=a>0?lasts(i,x,br,t):null;
  return[[`у нас ${f1(x.have)} ${i.u}`,y?`едет ${f1(y)}`:'',a>0?`уходит ${f1(a)} в день`:'',d===null||d>=60?'':d<0?'на сегодня не хватит':d===0?'хватит только на сегодня':'хватит на '+dn(d)].filter(Boolean).join(', '),d!==null&&d<1]}
 return{suggest,lasts,way,hint,get D(){return D},load,save,send,pack,merge,takeStock,isSeed,receive,payRc,paidOf,debtOf,debts,ST,CATS,BR,dayLabel,afterCut,uid,fmt,reset:()=>{D=seed();save()}};
})();
