/* Nero prices: which price is in force on a day and at an hour. Shared by Caffelito Офис (planned changes, price periods) and the kasa.
   - Planned change (iiko «Приказ об изменении прейскуранта»): a dish, a size or an option gets a new price from a business day, for good or until a
     date. It travels with the menu as nx = [[from, to | '', price], …]; the kasa switches by itself, also without the internet.
   - Price period (iiko «Ценовые категории и периоды»): on chosen days and hours a category or single dishes cost less, more, or a fixed price.
     It travels as per = [{id, n, d: [1 Mon … 7 Sun], a: '08:00', b: '11:00', f, t: first and last day, c: [category names], p: [dish ids], k: 'pct' | 'sum' | 'fix', v, r: rounding, w: [branch ids] when it is not for all}]. */
window.NPRC=(()=>{
 const p2=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
 /* The change that began last wins; of two from the same day, the later one in the list. */
 const at=(nx,day)=>{let b=null;(nx||[]).forEach(x=>{if(x[0]<=day&&(!x[1]||x[1]>=day)&&(!b||x[0]>=b[0]))b=x});return b?+b[2]||0:null};
 const hm=s=>{const [h,m]=String(s||'').split(':').map(Number);return(h||0)*60+(m||0)};
 /* Does a period run at this moment? A night one (22:00–02:00) belongs to the day it began. */
 function live(r,t){if(r.off)return false;const d=new Date(t),m=d.getHours()*60+d.getMinutes(),a=hm(r.a),b=r.b?hm(r.b):1440,night=a>=b;
  if(night&&m<b)d.setDate(d.getDate()-1);else if(m<a||!night&&m>=b)return false;
  const k=ymd(d),w=(d.getDay()+6)%7+1;return(!(r.d||[]).length||r.d.includes(w))&&(!r.f||r.f<=k)&&(!r.t||r.t>=k)}
 const hit=(r,id,c)=>(r.p||[]).includes(id)||(r.c||[]).includes(c);
 const price=(r,v)=>{const s=+r.r||1,n=r.k==='fix'?+r.v:r.k==='sum'?v+ +r.v:v*(1+ +r.v/100);return r.k==='fix'?n:Math.max(0,Math.round(n/s)*s)};
 /* The lowest price of all periods running now, with the period it comes from; null = the usual price. */
 const now=(R,id,c,v)=>{let b=null;R.forEach(r=>{if(!hit(r,id,c))return;const n=price(r,v);if(n>0&&n!==v&&(!b||n<b[1]))b=[r,n]});return b};
 /* Changes when the kasa has to work out its prices again. */
 const sig=(doc,t,cut)=>(doc.nx?NR.bdayKey(t,cut):'')+'|'+(doc.per||[]).filter(r=>live(r,t)).map(r=>r.id).join();
 const WD=['пн','вт','ср','чт','пт','сб','вс'];
 const days=d=>{const L=[...new Set(d||[])].sort();if(!L.length||L.length===7)return'каждый день';const out=[];for(let i=0;i<L.length;){let j=i;while(L[j+1]===L[j]+1)j++;out.push(j-i>1?WD[L[i]-1]+'–'+WD[L[j]-1]:L.slice(i,j+1).map(x=>WD[x-1]).join(', '));i=j+1}return out.join(', ')};
 const hours=r=>{const b=r.b||'24:00';return(!r.a||r.a==='00:00')&&(b==='24:00'||b==='00:00')?'весь день':(r.a||'00:00')+'–'+b};
 const num=n=>Math.round(Math.abs(n)).toLocaleString('ru-RU').replace(/,/g,' '),eff=r=>r.k==='fix'?num(r.v)+' сум':(r.v<0?'−':'+')+(r.k==='sum'?num(r.v)+' сум':String(Math.abs(r.v)).replace('.',',')+'%');
 return{at,live,hit,price,now,sig,days,hours,eff,ymd,WD}
})();
