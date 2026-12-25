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
  ['log','Журнал и кассовые смены','senior'],
  ['susp','Подозрительные действия','senior'],
  ['bonusAll','Зарплата и бонус всех сотрудников','senior'],
  ['plan','Составлять график смен','manager']];
 const PAYDEF=[['Наличные','cash'],['Humo','card'],['Uzcard','card'],['Visa / MC','card'],['Yagona QR','qr'],['Click','qr'],['Payme','qr'],['Uzum','qr',0]];
 const EXPDEF=[['Молоко',1,0],['Уборка',1,0],['Вода',1,0],['Доставка / такси',1,0],['Ремонт',1,0],['Другое',1,1],['Аренда',0,0],['Электричество / вода',0,0],['Зарплата',0,0]];
 const TYPE={cash:'Наличный',card:'Карта (терминал)',qr:'QR / онлайн',other:'Другой'};
 function def(){return{v:2,cut:5,hang:16,
  pays:PAYDEF.map(([n,t,on])=>({n,t,fee:0,on:on!==0})),
  exps:EXPDEF.map(([n,k,c])=>({n,kasa:!!k,note:!!c})),
  pin:Object.fromEntries(ACT.map(a=>[a[0],a[2]]))}}
 /* Accept anything (old copy, office copy, junk) and return a complete, safe rule set. */
 function norm(r){const d=def();if(!r||typeof r!=='object')return d;
  const o={v:2,cut:Number.isFinite(+r.cut)?Math.min(12,Math.max(0,Math.round(+r.cut))):d.cut,hang:+r.hang>0?Math.min(72,+r.hang):d.hang,from:r.from||''};
  o.pays=Array.isArray(r.pays)&&r.pays.length?r.pays.filter(p=>p&&String(p.n||'').trim()).map(p=>({n:String(p.n).trim().slice(0,40),t:TYPE[p.t]?p.t:'other',fee:Math.min(30,Math.max(0,+p.fee||0)),on:p.on!==false})):d.pays;
  if(!o.pays.some(p=>p.t==='cash'&&p.on)){const c=o.pays.find(p=>p.n==='Наличные');if(c){c.on=true;c.t='cash'}else o.pays.unshift({n:'Наличные',t:'cash',fee:0,on:true})}
  o.exps=Array.isArray(r.exps)&&r.exps.length?r.exps.filter(e=>e&&String(e.n||'').trim()).map(e=>({n:String(e.n).trim().slice(0,40),kasa:e.kasa!==false,note:!!e.note})):d.exps;
  if(!o.exps.some(e=>e.kasa))o.exps.push({n:'Другое',kasa:true,note:true});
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
 const EV={label:'Этикетка',label_used:'Этикетка: использовано',label_waste:'Списано по сроку',stock_waste:'Списано со склада',shift_cnt:'Подсчёт смены',del_line:'Удалена позиция',del_order:'Удалён заказ',disc:'Скидка',disc_off:'Скидка снята',refund:'Возврат',cash_in:'Внесение',cash_out:'Изъятие',drawer:'Открыт ящик',stop_on:'В стоп-лист',stop_off:'Из стоп-листа',x:'X-отчёт',shift_open:'Смена открыта',z:'Смена закрыта (Z)',supply:'Заказ на склад',supply_got:'Приёмка товара',clock_in:'Начал работу',clock_out:'Закончил работу',staff:'Изменены сотрудники',rename:'Сотрудник под новым именем',reprint:'Повторная печать чека',z_diff:'Расхождение в кассе',shift_fix:'Исправлена касса смены',shift_acc:'Смена принята',stock:'Склад',exp_off:'Расход отменён',open_diff:'Деньги между сменами не сошлись',plan:'График смен',fine:'Удержание по графику',pay:'Выдана зарплата'};
 const EVR=['label_waste','stock_waste','del_line','del_order','refund','cash_out','drawer','disc','reprint','z_diff','shift_fix','open_diff','exp_off'];
 /* Suspicious actions from the journal (shown to the owner and the manager in Wallet / Офис). */
 const SUSP={del_line:'Удалена позиция',del_order:'Удалён заказ',refund:'Возврат',disc:'Ручная скидка',drawer:'Ящик без продажи',cash_out:'Изъятие',reprint:'Повторная печать чека',shift_fix:'Исправлена касса смены',z_diff:'Расхождение в кассе',open_diff:'Деньги между сменами не сошлись',stock_waste:'Списано со склада'};
 /* Opening the drawer to count it at the end of a shift (cnt) is part of the job. */
 const suspicious=a=>!!SUSP[a.type]&&!(a.type.startsWith('del_')&&!a.sent)&&!a.cnt;
 const so=n=>(n<0?'−':'')+Math.round(Math.abs(n)).toLocaleString('ru-RU').replace(/,/g,' ')+' сум';
 const describeSusp=a=>[SUSP[a.type]||a.type,a.order?'№'+a.order:'',a.item||'',a.items&&a.items.join?a.items.join(', '):'',a.sum?so(a.sum):'',a.reason?'«'+a.reason+(a.comment?': '+a.comment:'')+'»':'',a.by?'· '+a.by:'',a.ok&&a.ok!==a.by?'· подтвердил '+a.ok:''].filter(Boolean).join(' ');
 /* A size of an office dish on the kasa, by volume: 100 / 200 / 300 / 400 / 500 ml; without a volume by its place in the list. */
 const size=(z,i)=>z.vol&&z.vol<=100?'xs':z.vol&&z.vol<=200?'d':z.vol&&z.vol<=300?'s':z.vol&&z.vol<=400?'m':z.vol?'l':['s','m','l'][i]||'l';
 /* Shift that should have been closed: open longer than `hang` hours. */
 const hanging=(r,sh,now)=>!!(sh&&sh.t0&&((now||Date.now())-sh.t0)>r.hang*3600000);
 return{ACT,LEVEL,RANK,TYPE,RISK,EV,EVR,SUSP,size,def,norm,can,bday,bdayKey,bmonth,names,typeOf,fee,feeBy,risks,suspicious,describeSusp,hanging}
})();
