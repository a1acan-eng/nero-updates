/* Nero pay: salary by position, like Poster's position form (Доступ → Должности → Расчёт зарплаты).
   One form per position, every part can be combined:
     h   = за час        (hours × rate; a person can have their own hourly rate, e.g. 20 000 or 26 000)
     sh  = за смену      (once per calendar day the person clocked in)
     mo  = за месяц      (fixed monthly part)
     all = % от личных продаж, все категории
     cats= % от личных продаж по категории (e.g. «Выпечка» 3%)
   The office's product bonus (5% on snacks, coffee beans, drip) stays as it is and is added on top.
   Shared by kasa.html (edits it), wallet.html and sahip.html (read it). Stored in S.pay:
   {v:2, pos:{barista:{...},senior:{...},manager:{...}}, mode/daily/hourly kept for older Wallet pages}. */
window.NPAY=(()=>{
 const ROLES={barista:'Бариста',senior:'Старший бариста',manager:'Управляющий'};
 const blankPos=()=>({h:0,sh:0,mo:0,all:0,cats:{}});
 /* Old rule (one rule for the branch: per day / per hour / off) becomes the same numbers for every position. */
 function norm(pay){pay=pay||{mode:'daily',daily:300000,hourly:40000};
  if(!pay.pos||typeof pay.pos!=='object'){const p={};Object.keys(ROLES).forEach(k=>{p[k]=blankPos();if(pay.mode==='daily')p[k].sh=+pay.daily||0;if(pay.mode==='hourly')p[k].h=+pay.hourly||0});pay.pos=p}
  Object.keys(ROLES).forEach(k=>{const x=pay.pos[k]=Object.assign(blankPos(),pay.pos[k]||{});x.cats=x.cats&&typeof x.cats==='object'?x.cats:{}});
  pay.v=2;legacy(pay);return pay}
 /* Keep the old fields in step (from the barista form) so a Wallet page that is not updated yet still shows something sensible. */
 function legacy(pay){const b=pay.pos.barista;pay.mode=b.h?'hourly':b.sh?'daily':'off';pay.hourly=b.h||pay.hourly||0;pay.daily=b.sh||pay.daily||0}
 const posOf=(pay,role)=>(pay&&pay.pos&&pay.pos[role])||(norm(pay).pos[role])||blankPos();
 /* role: key (barista…) or a Russian label (older Wallet summaries only had the label). */
 const roleKey=r=>ROLES[r]?r:Object.keys(ROLES).find(k=>ROLES[k]===r)||'barista';
 const rateOf=(pay,person)=>{const p=posOf(pay,roleKey(person&&(person.rk||person.role)));return person&&+person.rate>0?+person.rate:p.h};
 /* Hours of one work record. Somebody who forgot to sign out must not be paid day and night: a record longer than CAP hours
    (shop rule «смена висит», 16 by default) counts as CAP until a manager sets the real time on the kasa (w.ok). */
 let CAP=16;const setCap=h=>{CAP=+h>0?+h:16},raw=(w,now)=>Math.max(0,((w.out||now||Date.now())-w.in)/3600000);
 const hrs=(w,now)=>w.ok?raw(w,now):Math.min(raw(w,now),CAP),long=(w,now)=>!w.ok&&raw(w,now)>CAP;
 const dayKey=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
 /* Pay for work records of ONE person: hourly part + one shift payment per worked day. Monthly part is separate (monthFix). */
 function wage(pay,person,works,now){const p=posOf(pay,roleKey(person&&(person.rk||person.role))),rate=rateOf(pay,person);
  const h=works.reduce((a,w)=>a+hrs(w,now),0),days=new Set(works.filter(w=>w.k!==0).map(w=>dayKey(w.in))).size;
  /* Attendance coefficient (iiko «Типы явок»): w.k on the work record, e.g. night 1.2, holiday 2, no-show 0. */
  const hp=Math.round(works.reduce((a,w)=>a+hrs(w,now)*(w.k!=null?+w.k:1),0)*rate/1000)*1000,sp=days*p.sh;return {h,days,rate,hourPay:hp,shiftPay:sp,total:hp+sp}}
 const monthFix=(pay,person)=>posOf(pay,roleKey(person&&(person.rk||person.role))).mo||0;
 /* % of personal sales for this position and this product category (category % wins over «все категории»). */
 function salesPct(pay,role,cat){const p=posOf(pay,roleKey(role));return p.cats[cat]!=null?+p.cats[cat]:+p.all||0}
 const any=p=>p.h||p.sh||p.mo||p.all||Object.values(p.cats).some(Boolean);
 const so=n=>Math.round(n).toLocaleString('ru-RU').replace(/,/g,' ')+' сум';
 /* One line for people: «26 000 сум/ч + 300 000 сум за смену + 2% с продаж». */
 function describe(pay,person){const p=posOf(pay,roleKey(person&&(person.rk||person.role))),r=rateOf(pay,person),a=[];
  if(r)a.push(so(r)+' в час');if(p.sh)a.push(so(p.sh)+' за смену');if(p.mo)a.push(so(p.mo)+' в месяц');
  if(p.all)a.push(p.all+'% с личных продаж');Object.entries(p.cats).forEach(([c,v])=>{if(v)a.push(v+'% с продаж «'+c+'»')});
  return a.join(' + ')||'оплата не задана (часы всё равно считаются)'}
 return {ROLES,hrs,long,setCap,norm,legacy,posOf,roleKey,rateOf,wage,monthFix,salesPct,describe,any,blankPos}
})();
