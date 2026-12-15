/* Nero supply: the Caffelito office warehouse and orders from shops.
   Shared by sklad.html (office), kasa.html and wallet.html (shop). Kept in localStorage 'nero-supply' in the prototype;
   in the working app this is a server table, so the office sees a shop's order the moment it is sent. */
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
 let D=null;
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}};
 /* First run: create the sample once and keep it, so ids stay the same between pages. */
 const load=()=>{let d=null;try{d=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}if(d&&d.v===1)D=d;else if(!D||D.v!==1){D=seed();save()}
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
 /* Orders are never refused after the deadline: they simply go into the next day's picking. */
 const dayLabel=ts=>{const [h,m]=(D.deadline||'14:00').split(':').map(Number),d=new Date(ts),cut=new Date(d);cut.setHours(h,m||0,0,0);
  const pick=new Date(d);if(d>cut)pick.setDate(pick.getDate()+1);pick.setHours(0,0,0,0);const t0=new Date();t0.setHours(0,0,0,0);
  const diff=Math.round((pick-t0)/86400000);return diff===0?'сборка сегодня':diff===1?'сборка завтра':'сборка '+pick.toLocaleDateString('ru-RU',{day:'numeric',month:'short'})};
 const afterCut=()=>{const [h,m]=(D.deadline||'14:00').split(':').map(Number),n=new Date();return n.getHours()*60+n.getMinutes()>h*60+(m||0)};
 function send(br,by,from,lines,note){load();const o={id:uid(),no:D.no++,br,by,from,ts:Date.now(),status:'new',note:note||'',lines:lines.filter(l=>l.q>0).map(l=>{const i=D.items.find(x=>x.id===l.id);return{id:l.id,n:i.n,u:i.u,q:l.q,ship:null,recv:null}}),hist:[{ts:Date.now(),st:'new',by}]};D.orders.push(o);save();return o}
 const fmt=n=>(Math.round(n*100)/100).toLocaleString('ru-RU');
 return{get D(){return D},load,save,send,receive,payRc,paidOf,debtOf,debts,ST,CATS,BR,dayLabel,afterCut,uid,fmt,reset:()=>{D=seed();save()}};
})();
