/* Nero rules: the shop settings that kasa, Wallet, Sahip and Caffelito Офис all read the same way.
   Picked from three systems (2026-12-15):
   - Business day cutoff (Poster «Время окончания смены» 05:00; COYOTE writes a shift into the business day it opened in).
   - Payment methods with commission % and type cash / card / qr / other (Poster «Методы оплаты»; iiko has no QR types).
   - Expense categories with «на кассе» and «комментарий обязателен» (Poster «Отображать на кассе» + iiko «Расход: комментарий обязателен»).
   - Who may do what without asking a PIN (Poster «Запрашивать пароль администратора» list, as the lowest position that may do it alone).
   - Shift left open too long is flagged, not closed (COYOTE «Висят сейчас»; Poster never closes shifts, iiko needs a manager to accept).
   - Risky receipts (Poster «Чеки с риском») and suspicious actions (COYOTE «Подозрительные действия»).
   Office rules travel with the menu document (menu_docs.data.rules); then the kasa only shows them.
   Without office rules the kasa keeps its own copy in S.rules. Defaults keep the kasa behaving exactly as before. */
window.NR=(()=>{
 const RANK={barista:0,senior:1,manager:2};
 const LEVEL={all:'все',senior:'старший и выше',manager:'только управляющий'};
 /* Actions in the order Poster lists them. `def` = lowest position that does it without anyone's PIN. */
 const ACT=[
  ['delUnsent','Удалить позицию или заказ до бара','all'],
  ['delSent','Удалить позицию, уже отправленную на бар','senior'],
  ['disc','Дать скидку вручную','senior'],
  ['reprint','Повторно напечатать чек','all'],
  ['hist','Смотреть архив чеков','all'],
  ['xrep','X-отчёт','all'],
  ['drawer','Открыть ящик без продажи','all'],
  ['exp','Расход из кассы','all'],
  ['cashOut','Изъятие денег из кассы','senior'],
  ['refund','Возврат','manager'],
  ['shiftFix','Принять смену и исправить кассу','manager'],
  ['staff','Сотрудники, PIN, права и правила','manager'],
  ['cloud','Облако: вход, выход, отправка','manager'],
  ['report','Отчёт о продажах и часы пик','senior'],
  ['money','Деньги: прибыль, движение, кассовая книга','manager'],
  ['log','Журнал и кассовые смены','senior'],
  ['susp','Подозрительные действия','senior'],
  ['bonusAll','Зарплата и бонус всех сотрудников','senior'],
  ['plan','Составлять график смен','manager'],
  ['stkFix','Отменить чужой документ склада','senior']];
 const PAYDEF=[['Наличные','cash'],['Humo','card'],['Uzcard','card'],['Visa / MC','card'],['Yagona QR','qr'],['Click','qr'],['Payme','qr'],['Uzum','qr',0]];
 /* [name, on the kasa, note needed, purchase of goods] */
 const EXPDEF=[['Молоко',1,0,1],['Уборка',1,0],['Вода',1,0],['Доставка / такси',1,0],['Ремонт',1,0],['Другое',1,1],['Аренда',0,0],['Электричество / вода',0,0],['Зарплата',0,0]];
 /* Money spent on goods for sale is not an expense of the month: the goods stand in the cost price of what was sold. */
 const BUY=/^(молок|закуп)/i,goods=(r,e)=>{const x=r&&r.exps&&r.exps.find(y=>y.n===e.cat);return !!(e.goods||(x?x.st:BUY.test(e.cat||'')))};
 /* Money put into the drawer and taken out of it: [id, in | out | z, name, where it comes from or goes to, note needed, ask who].
    Accounts (money.js): s safe, b bank, p on account with a person, o the owner, sup a supplier, '' somewhere else. z = what is handed over when a shift is closed. */
 const CASHDEF=[['bank','out','Инкассация в банк','b'],['safe','out','В сейф, управляющему','s'],['acc','out','Под отчёт','p',1,1],['sup','out','Поставщику','sup',1],['own','out','Забрал владелец','o'],['oth','out','Другое','',1],
  ['chg','in','Размен из сейфа','s'],['back','in','Вернули подотчёт','p',0,1],['ownin','in','Деньги владельца','o'],['othin','in','Другое','',1],['z','z','Сдача после смены','s']],CTO={s:'сейф',b:'банк',p:'под отчёт',o:'владелец',sup:'поставщик','':'другое'};
 const TYPE={cash:'Наличный',card:'Карта (терминал)',qr:'QR / онлайн',other:'Другой'};
 function def(){return{v:2,cut:5,hang:16,tol:3,blind:false,
  pays:PAYDEF.map(([n,t,on])=>({n,t,fee:0,on:on!==0})),
  exps:EXPDEF.map(([n,k,c,g])=>({n,kasa:!!k,note:!!c,st:!!g})),
  cash:CASHDEF.map(([id,d,n,to,c,w])=>({id,d,n,to,note:!!c,who:!!w,max:0,on:true})),
  pin:Object.fromEntries(ACT.map(a=>[a[0],a[2]]))}}
 /* Accept anything (old copy, office copy, junk) and return a complete, safe rule set. */
 function norm(r){const d=def();if(!r||typeof r!=='object')return d;
  const o={v:2,cut:Number.isFinite(+r.cut)?Math.min(12,Math.max(0,Math.round(+r.cut))):d.cut,hang:+r.hang>0?Math.min(72,+r.hang):d.hang,tol:r.tol!=null&&r.tol!==''&&+r.tol>=0?Math.min(50,+r.tol):d.tol,blind:!!r.blind,from:r.from||''};
  o.pays=Array.isArray(r.pays)&&r.pays.length?r.pays.filter(p=>p&&String(p.n||'').trim()).map(p=>({n:String(p.n).trim().slice(0,40),t:TYPE[p.t]?p.t:'other',fee:Math.min(30,Math.max(0,+p.fee||0)),on:p.on!==false})):d.pays;
  if(!o.pays.some(p=>p.t==='cash'&&p.on)){const c=o.pays.find(p=>p.n==='Наличные');if(c){c.on=true;c.t='cash'}else o.pays.unshift({n:'Наличные',t:'cash',fee:0,on:true})}
  o.exps=Array.isArray(r.exps)&&r.exps.length?r.exps.filter(e=>e&&String(e.n||'').trim()).map(e=>({n:String(e.n).trim().slice(0,40),kasa:e.kasa!==false,note:!!e.note,st:e.st==null?BUY.test(e.n):!!e.st})):d.exps;
  if(!o.exps.some(e=>e.kasa))o.exps.push({n:'Другое',kasa:true,note:true});
  o.cash=Array.isArray(r.cash)&&r.cash.length?r.cash.filter(c=>c&&['in','out','z'].includes(c.d)&&String(c.n||'').trim()).map((c,i)=>({id:String(c.id||'c'+i),d:c.d,n:String(c.n).trim().slice(0,40),to:CTO[c.to]!=null?c.to:'',note:!!c.note,who:c.to==='p',max:Math.max(0,+c.max||0),on:c.on!==false})):d.cash;
  ['in','out'].forEach(k=>{if(!o.cash.some(c=>c.d===k&&c.on))o.cash.push({id:'x'+k,d:k,n:'Другое',to:'',note:true,who:false,max:0,on:true})});if(!o.cash.some(c=>c.d==='z'))o.cash.push({...d.cash.at(-1)});
  o.pin={};ACT.forEach(([k,,dv])=>{let v=r.pin&&r.pin[k];
   if(!(r.v>1)&&v==='manager'&&(k==='susp'||k==='bonusAll'))v=dv;                      // until 0.4.46 locked for the seniors too; now a barista does not even see them
   o.pin[k]=LEVEL[v]?v:dv});o.pin.staff='manager';
  return o}
 /* Can this position do the action alone? */
 const can=(r,role,act)=>{const need=(r&&r.pin&&r.pin[act])||'all';return need==='all'||(RANK[role]??0)>=(RANK[need]??2)};
 /* Business day: a sale at 02:00 belongs to yesterday when the cutoff is 05:00. Returns the start (ms) of its business day. */
 const bday=(ts,cut)=>{const d=new Date(ts-(+cut||0)*3600000);d.setHours(0,0,0,0);return d.getTime()+(+cut||0)*3600000};
 /* Calendar date label of a business day start. */
 const bdayKey=(ts,cut)=>{const d=new Date(bday(ts,cut)-(+cut||0)*3600000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 /* Start of the business month that holds ts (1st of the month at the cutoff hour). */
 const bmonth=(ts,cut,back)=>{const d=new Date(bday(ts,cut)-(+cut||0)*3600000);return new Date(d.getFullYear(),d.getMonth()-(back||0),1,+cut||0).getTime()};
 const names=(r,f)=>r.pays.filter(p=>p.on&&(!f||f(p))).map(p=>p.n);
 const typeOf=(r,m)=>{const p=r.pays.find(x=>x.n===m);return p?p.t:m==='Наличные'?'cash':'other'};
 /* Commission of one sale or of a list of sales (refunds give the commission back). */
 const fee=(r,s)=>Array.isArray(s)?s.reduce((a,x)=>a+fee(r,x),0):(s.parts||[{m:s.m,a:s.total}]).reduce((a,p)=>{const x=r.pays.find(y=>y.n===p.m);return a+(x?(+p.a||0)*x.fee/100:0)},0);
 const feeBy=(r,ss)=>{const o={};ss.forEach(s=>(s.parts||[{m:s.m,a:s.total}]).forEach(p=>{const x=r.pays.find(y=>y.n===p.m);if(x&&x.fee)o[p.m]=(o[p.m]||0)+(+p.a||0)*x.fee/100}));return o};
 /* Risk marks on a receipt. */
 const RISK={cut:'Убрали с бара перед оплатой',disc:'Ручная скидка',reprint:'Чек печатали повторно',refund:'Был возврат',late:'Продажа в смене, которая висит'};
 const risks=s=>{const r=[...(s.risk||[])];if((s.prints||0)>1&&!r.includes('reprint'))r.push('reprint');if(s.ref&&!r.includes('refund'))r.push('refund');return r};
 /* Journal: names of all actions a kasa writes down, and those a manager should look at first. */
 const EV={label:'Этикетка',label_used:'Этикетка: использовано',label_waste:'Списано по сроку',stock_waste:'Списано со склада',stock_diff:'Недостача на складе',stock_off:'Отменён документ склада',stock_tr:'Перемещение не сошлось',shift_cnt:'Подсчёт смены',del_line:'Удалена позиция',del_order:'Удалён заказ',join:'Заказы объединены',disc:'Скидка',disc_off:'Скидка снята',refund:'Возврат',dlv_off:'Отменён заказ на время',prepay:'Предоплата',prepay_back:'Возврат предоплаты',cash_in:'Внесение',cash_out:'Изъятие',drawer:'Открыт ящик',stop_on:'В стоп-лист',stop_off:'Из стоп-листа',x:'X-отчёт',shift_open:'Смена открыта',shift_next:'Касса принята по передаче',hand:'Смена передана',z:'Смена закрыта (Z)',supply:'Заказ на склад',supply_got:'Приёмка товара',clock_in:'Начал работу',clock_out:'Закончил работу',clock:'Дата и время кассы',staff:'Изменены сотрудники',rename:'Сотрудник под новым именем',reprint:'Повторная печать чека',z_diff:'Расхождение в кассе',shift_fix:'Исправлена касса смены',shift_acc:'Смена принята',stock:'Склад',exp_off:'Расход отменён',open_diff:'Деньги между сменами не сошлись',plan:'График смен',price:'Новые цены',fine:'Удержание по графику',pay:'Выдана зарплата',money:'Деньги не из кассы',period:'Закрытие месяца'};
 const EVR=['label_waste','stock_waste','stock_diff','stock_off','stock_tr','del_line','del_order','refund','dlv_off','prepay_back','cash_out','drawer','disc','reprint','z_diff','shift_fix','open_diff','exp_off'];
 /* Suspicious actions from the journal (shown to the owner and the manager in Wallet / Офис). */
 const SUSP={del_line:'Удалена позиция',del_order:'Удалён заказ',refund:'Возврат',disc:'Ручная скидка',drawer:'Ящик без продажи',cash_out:'Изъятие',reprint:'Повторная печать чека',shift_fix:'Исправлена касса смены',z_diff:'Расхождение в кассе',open_diff:'Деньги между сменами не сошлись',stock_waste:'Списано со склада',stock_diff:'Недостача на складе'};
 /* Opening the drawer to count it at the end of a shift (cnt) is part of the job. */
 const suspicious=a=>!!SUSP[a.type]&&!(a.type.startsWith('del_')&&!a.sent)&&!a.cnt;
 const so=n=>(n<0?'−':'')+Math.round(Math.abs(n)).toLocaleString('ru-RU').replace(/,/g,' ')+' сум';
 const describeSusp=a=>[SUSP[a.type]||a.type,a.order?'№'+a.order:'',[a.item||'',a.items&&a.items.join?a.items.join(', '):'',a.sum?so(a.sum):''].filter(Boolean).join(', '),a.reason?'«'+a.reason+(a.comment?': '+a.comment:'')+'»':'',a.by?'· '+a.by:'',a.ok&&a.ok!==a.by?'· подтвердил '+a.ok:''].filter(Boolean).join(' ');
 /* A size of an office dish on the kasa and in its receipts. 100 … 500 ml have short names since the first kasa; any other is called by its number («v600» = 600 мл,
    «v250g» = 250 г), one without a volume by its letters («kXL»). Kasas before 0.4.53 know only the five: there everything above 400 ml is «500 мл». */
 const SZK={100:'xs',200:'d',300:'s',400:'m',500:'l'},SZV={xs:100,d:200,s:300,m:400,l:500},CUPS=[100,200,300,400,500,600,700];
 const size=(z,i)=>{const u=typeof z.u==='string'&&z.u||z.un||'ml',v=Math.round((+z.vol||0)*(u==='l'||u==='kg'?1000:1)),w={ml:'',l:'',g:'g',kg:'g'}[u]??'p';
  return v>0?!w&&SZK[v]||'v'+v+w:z.code?'k'+z.code:['s','m','l'][i]||'l'};
 /* What a size is called (l; n and u: the number and its unit), and the cup it takes (ml: the smallest it fits into, 0 = none of these). */
 const sz=k=>{const m=/^v(\d+)([gp]?)$/.exec(k||''),v=m?+m[1]:SZV[k];if(!v)return /^k./.test(k||'')?{l:k.slice(1),n:k.slice(1),u:'',ml:0}:null;const u=!m||!m[2]?'мл':m[2]==='g'?'г':'шт';return{l:v+' '+u,n:v,u,ml:u==='мл'&&CUPS.find(c=>c>=v)||0}};
 /* A new size that a kasa before 0.4.53 cannot tell from «500 мл». */
 const szNew=(z,i)=>!SZV[size(z,i)];
 /* Shift that should have been closed: open longer than `hang` hours. */
 const hanging=(r,sh,now)=>!!(sh&&sh.t0&&((now||Date.now())-sh.t0)>r.hang*3600000);

 /* ---------- When a bonus is paid (iiko «Мотивация»: conditions of a program) ----------
    Two programs: 'snack' = percent for goods, 'cup' = team bonus for cups. The Office sends the conditions with the menu (bonus.mot); a kasa without an Office keeps its own (S.mot).
    from, to: dates; d: week days 1 Mon … 7 Sun; a, b: hours, also over midnight; pays: payment methods; ot: order types; cc: concepts; roles: whose sales count (goods only);
    thr: sales of the shift from which it begins; info: only shown in Nero Wallet, not paid. Empty = no limit. The page needs price.js for days and hours. */
 const MOTL=['pays','ot','cc','roles'],ROLEN={barista:'бариста',senior:'старший бариста',manager:'управляющий'};
 function mot(o){o=o&&typeof o==='object'?o:{};const D=x=>/^\d{4}-\d\d-\d\d$/.test(x||'')?x:'',H=x=>/^\d\d:\d\d$/.test(x||'')?x:'',c={from:D(o.from),to:D(o.to),d:[...new Set((Array.isArray(o.d)?o.d:[]).map(Number).filter(x=>x>=1&&x<=7))].sort(),a:H(o.a),b:H(o.b),thr:Math.max(0,Math.round(+o.thr)||0),info:!!o.info};
  MOTL.forEach(k=>c[k]=(Array.isArray(o[k])?o[k]:[]).map(String).filter(Boolean));if(c.d.length===7)c.d=[];return c}
 /* x = {ts, pays: names, or null while nobody has paid yet, ot, cc, role, net: sales of the shift with this one}. */
 const motOn=(c,x)=>NPRC.live({d:c.d,a:c.a,b:c.b,f:c.from,t:c.to},x.ts)&&!(c.pays.length&&x.pays&&!x.pays.some(p=>c.pays.includes(p)))&&!(c.ot.length&&!c.ot.includes(x.ot))&&!(c.cc.length&&!c.cc.includes(x.cc))&&!(c.roles.length&&x.role&&!c.roles.includes(x.role))&&!(c.thr>0&&(x.net||0)<c.thr);
 function motText(c){const d=k=>k.slice(8)+'.'+k.slice(5,7)+'.'+k.slice(2,4),h=NPRC.hours(c),L=[];if(c.from||c.to)L.push([c.from?'с '+d(c.from):'',c.to?'по '+d(c.to):''].filter(Boolean).join(' '));if(c.d.length)L.push(NPRC.days(c.d));if(h!=='весь день')L.push(h);
  if(c.pays.length)L.push('оплата '+c.pays.join(', '));if(c.ot.length)L.push('заказ «'+c.ot.join('», «')+'»');if(c.cc.length)L.push(c.cc.join(', '));if(c.roles.length)L.push('получает '+c.roles.map(r=>ROLEN[r]||r).join(', '));if(c.thr)L.push('когда смена продала на '+c.thr.toLocaleString('ru-RU')+' сум');
  const t=L.length?L.join(' · '):'всегда, с каждой продажи';return t[0].toUpperCase()+t.slice(1)+(c.info?' · только показывается, не платится':'')}
 /* ---------- Who gets how much of a shared bonus (user 2026-12-30) ----------
    Category of a barista: 0 = стажёр (never a bonus), 1, 2, 3; '' = not written yet. The bonus of a receipt is shared by those who are on shift at that moment: one category = equal parts,
    different categories = by the shares w (as usual 4 : 5 : 6, so 3 with 1 is 60/40). Until everybody on the shift has a category, the parts are equal. */
 const CATN={0:'Стажёр',1:'1 категория',2:'2 категория',3:'3 категория'},CATW={1:4,2:5,3:6},catOf=v=>v===0||v==='0'?0:[1,2,3].includes(+v)?+v:'';
 function share(o){o=o&&typeof o==='object'?o:{};const w={};[1,2,3].forEach(k=>{const v=(o.w||{})[k];w[k]=v!=null&&v!==''&&+v>=0?Math.min(1000,+v):CATW[k]});return{on:o.on!==false,w}}
 /* L = [{n, c}] → {name: sum}, whole sums that add up exactly; nobody to pay → null. */
 function split(total,L,cfg){L=L.filter(x=>catOf(x.c)!==0);if(!total||!L.length)return null;let W=L.map(x=>catOf(x.c)===''?null:cfg.w[catOf(x.c)]);if(W.includes(null)||!W.some(x=>x>0))W=L.map(()=>1);
  const all=W.reduce((a,x)=>a+x,0),R=W.map(x=>total*x/all),V=R.map(Math.floor);let rest=total-V.reduce((a,x)=>a+x,0);
  R.map((x,i)=>[x-V[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).forEach(([,i])=>{if(rest>0){V[i]++;rest--}});const m={};L.forEach((x,i)=>{if(V[i])m[x.n]=V[i]});return m}
 /* «1 и 3 категория: 46% / 54%» */
 const shareText=c=>[[1,2],[2,3],[1,3]].map(([a,b])=>{const s=c.w[a]+c.w[b],p=s?Math.round(c.w[a]/s*100):50;return`${a} и ${b} категория: ${p}% / ${100-p}%`});
 return{CATN,catOf,share,split,shareText,mot,motOn,motText,ROLEN,ACT,LEVEL,RANK,TYPE,CTO,goods,RISK,EV,EVR,SUSP,size,sz,szNew,def,norm,can,bday,bdayKey,bmonth,names,typeOf,fee,feeBy,risks,suspicious,describeSusp,hanging}
})();
