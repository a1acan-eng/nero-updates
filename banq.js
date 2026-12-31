/* Banquets and table reservations. OFF until the shop switches them on (kasa: Настройки → «Банкеты и резервы»).
   Kept by the main kasa in S.bq = {on, L: [records], ops: [prepayments by shift]}; the Office reads the cloud document 'bq' of every branch: {v:1, at, L: [short records]}.
   A record: {id, no, k: 'bq' banquet | 'res' reservation, t: begins, d: minutes, tb: [table ids], tn: their names, g: guests, nm, ph, ev: occasion, note,
    L: what was ordered before, by names as in deliv.js, pre: [{t, m: payment method, a, by}], st: 'new' | 'in' (guests are here) | 'done' | 'off', sum, why, h: [[state, time, who]]}
   A prepayment is NOT a sale: it is counted as money held for the guest, and becomes part of the payment when the bill is paid. So the turnover stands on the day of the banquet. */
window.NBQ=(()=>{
 const K={bq:'Банкет',res:'Резерв'},ST={new:'Ждём',in:'Гости здесь',done:'Завершён',off:'Отменён'},WHY=['Гость отменил','Не пришли','Перенесли','Ошибка'],D=864e5;
 const tm=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),key=t=>{const d=new Date(t);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`},live=r=>r.st==='new'||r.st==='in';
 const paid=r=>(r.pre||[]).reduce((a,p)=>a+p.a,0),end=r=>r.t+r.d*6e4;
 /* Another reservation of one of these tables at the same time. */
 const clash=(L,r)=>L.filter(x=>x.id!==r.id&&live(x)&&x.t<end(r)&&r.t<end(x)&&(x.tb||[]).some(t=>(r.tb||[]).includes(t)));
 /* What stands on a table soon: the next one within `ahead` hours, or the one that has begun and whose guests are not here yet. */
 const soon=(L,tb,now,ahead=3)=>L.filter(r=>r.st==='new'&&(r.tb||[]).includes(tb)&&r.t<now+ahead*36e5&&end(r)>now).sort((a,b)=>a.t-b.t)[0]||null;
 const dayN=(k,now=Date.now())=>k===key(now)?'Сегодня':k===key(now+D)?'Завтра':new Date(k+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
 const guests=n=>n+(n%10===1&&n%100!==11?' гость':n%10>1&&n%10<5&&(n%100<12||n%100>14)?' гостя':' гостей'),dur=m=>(Math.floor(m/60)?Math.floor(m/60)+' ч':'')+(m%60?(m>59?' ':'')+m%60+' мин':'');
 const card=r=>({id:r.id,no:r.no,k:r.k,t:r.t,d:r.d,tn:r.tn||'',g:r.g||0,nm:r.nm||'',ph:r.ph||'',ev:r.ev||'',note:r.note||'',st:r.st,why:r.why||'',n:(r.L||[]).reduce((a,l)=>a+l.q,0),sum:r.sum||0,pre:paid(r)+(r.used||0),order:r.sale||''});
 /* The journal in the Office. rows: [{…card, br: branch}] */
 function mount(el,o){const Q=NREP.kit,st=o.state,box=Q.box(el),many=new Set(o.rows.map(r=>r.br)).size>1;st.f=st.f||'next';
  const F={next:['Впереди',r=>live(r)],past:['Прошли',r=>r.st==='done'],off:['Отменены',r=>r.st==='off'],all:['Все',()=>true]};
  const draw=()=>{const R=o.rows.filter(F[st.f][1]),B=R.filter(r=>r.k==='bq'),x=(l,v,s)=>`<div><small>${l}</small><b>${v}</b><span>${s||''}</span></div>`,sum=(L,f)=>L.reduce((a,r)=>a+f(r),0);
   box.innerHTML=`<div class="nrp-row">${Object.entries(F).map(([k,[n,f]])=>`<button class="nrp-c ${st.f===k?'on':''}" data-bf="${k}">${n}: ${o.rows.filter(f).length}</button>`).join('')}<button class="nrp-c" data-xls="1">Скачать Excel</button></div>
    <div class="nrp-k">${x('Банкетов',B.length)}${x('Резервов',R.length-B.length)}${x('Гостей',sum(R,r=>r.g))}${x('На сумму',Q.sm(sum(R,r=>r.sum)),'сум')}${x('Предоплата',Q.sm(sum(R,r=>r.pre)),'сум')}</div>
    ${Q.table(st,[{h:'Дата',d:st.f==='next'?'up':'down',o:r=>r.t,v:r=>key(r.t).split('-').reverse().join('.'),t:r=>`<b style="white-space:nowrap">${key(r.t).split('-').reverse().slice(0,2).join('.')} ${tm(r.t)}</b><span class="nrp-s">${dur(r.d)}</span>`},{h:'Время',e:1,v:r=>tm(r.t)},{h:'Длительность, мин',e:1,v:r=>r.d},...(many?[{h:'Точка',w:2,v:r=>r.br}]:[]),
     {h:'Гость',v:r=>r.nm,t:r=>`<b>${Q.esc(r.nm||'без имени')}</b><span class="nrp-s">${Q.esc([window.NDLV?NDLV.phT(r.ph):r.ph,r.note].filter(Boolean).join(' · '))}</span>`},{h:'Телефон',e:1,v:r=>r.ph},{h:'Тип',w:1,v:r=>K[r.k],t:r=>`${K[r.k]}${r.ev?`<span class="nrp-s">${Q.esc(r.ev)}</span>`:''}`},{h:'Столы',w:1,v:r=>r.tn},{h:'Гостей',r:1,v:r=>r.g},
     {h:'Сумма',r:1,v:r=>r.sum,t:r=>r.sum?Q.sm(r.sum):''},{h:'Предоплата',r:1,w:1,v:r=>r.pre,t:r=>r.pre?Q.sm(r.pre):''},{h:'Статус',v:r=>ST[r.st],t:r=>`${ST[r.st]}${r.why?`<span class="nrp-s">${Q.esc(r.why)}</span>`:''}`},{h:'Заказ',e:1,v:r=>r.order},{h:'Повод',e:1,v:r=>r.ev},{h:'Комментарий',e:1,v:r=>r.note}],R,'Банкеты и резервы')}`};
  draw();box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.bf){st.f=b.dataset.bf;st.sort='';draw()}else if(b.dataset.sort){Q.sortBy(st,b);draw()}else if(b.dataset.xls)NREP.xls(st.out.name,st.out)})}
 return{K,ST,WHY,live,paid,end,clash,soon,dayN,guests,dur,key,tm,card,mount}
})();
