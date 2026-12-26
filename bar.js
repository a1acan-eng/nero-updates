/* The bar and the queue of guests: what is ordered and not made yet. One list, seen in four places: the kasa keeps it (S.bar.q) and shows it in «Ещё» → «Бар»,
   bar.html shows it on a tablet, phone or TV, and the guest screen of the kasa shows the numbers that are ready.

   A ticket: {id, no: number of the order, nm: guest or table, ty: order type, tb: table in the hall (hall.js) or '', t0: ordered at, by, off: cancelled at, t1: ready at (0 = not yet),
     L:[{n: name, z: size, q, m:[options], x: comment, c: category, d: made at (0 = not yet), o: when d was last changed}]}
   Cloud: every kasa writes one document 'bar-<its device>' {v, at, shop, ks: number of the kasa, late, keep, q:[tickets]}. A bar screen never touches it: it writes its own
   'bar-bar-…' {v, at, ops:{'<ticket>' or '<ticket>:<line>': [made at, when]}}. Whoever reads puts both together, the later change wins; so two tablets
   and the kasa can all press «Готово» and nobody overwrites anybody. */
window.NBAR=(()=>{
 const M=60000,LATE=5,KEEP=4,BACK=10,LOST=180;   // minutes: from when an order counts as late, how long a ready number stays for the guest, how long «Вернуть» is offered, when a forgotten ticket is given up
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const cfg=b=>({late:+(b&&b.late)||LATE,keep:+(b&&b.keep)||KEEP});
 /* Which categories the bar makes, until somebody chooses: everything but goods taken from the shelf and add-ons sold on their own. */
 const made=c=>!/перекус|на продажу|добавк|снек|десерт|выпечк/i.test(c);
 /* Takes over what was pressed elsewhere. ops: {'id' or 'id:i': [made at, when]}. True when something changed. */
 function apply(q,ops){let ch=false;q.forEach(t=>{let c=false;t.L.forEach((l,i)=>[ops[t.id],ops[t.id+':'+i]].forEach(x=>{if(x&&x[1]>(l.o||0)){l.d=x[0];l.o=x[1];c=true}}));if(c){ready(t);ch=true}});return ch}
 const ready=t=>{t.t1=t.L.length&&t.L.every(l=>l.d)?Math.max(...t.L.map(l=>l.d)):0;return t};
 /* The tickets of all kasas of the shop, with the marks of all bar screens. docs: [{data}]
    Every kasa counts its own orders, so two of them can have a №12 at the same time: then the number of the kasa stands beside it (or who took the order, when nobody numbered the kasas). */
 const merge=docs=>{const q=docs.flatMap((d,i)=>(d.data&&d.data.q||[]).map(t=>({...t,di:i,ks:d.data.ks||'',L:t.L.map(l=>({...l}))})));docs.forEach(d=>{if(d.data&&d.data.ops)apply(q,d.data.ops)});
  const m=new Map();q.forEach(t=>{const k=String(t.no);m.has(k)?m.get(k).push(t):m.set(k,[t])});m.forEach(L=>{const o=L.filter(t=>t.di!==L[0].di);if(!o.length)return;const by=o.some(t=>t.ks===L[0].ks);L.forEach(t=>t.nm=[by?t.by:'касса '+t.ks,t.nm].filter(Boolean).join(' · '))});return q};
 /* cook: to be made, oldest first; done: number still shown to the guest; back: may be taken back; off: cancelled, the bar has to see it.
    see(category): only these lines (a tablet for drinks, another one for food): a ticket leaves this screen when its own lines are made. */
 function split(q,now,c,see){const {late,keep}=cfg(c),X={cook:[],done:[],back:[],off:[]};
  q.forEach(t=>{const L=see?t.L.filter(l=>see(l.c)):t.L,w=now-t.t0;if(!L.length)return;const v={...t,see:L,part:L.length<t.L.length,w,late:w>late*M};
   if(t.off)return now-t.off<BACK*M&&!L.every(l=>l.d)&&X.off.push(v);
   if(!L.every(l=>l.d))return w<LOST*M&&X.cook.push(v);
   v.r=Math.max(...L.map(l=>l.d));if(t.t1&&now-t.t1<keep*M)X.done.push(v);if(now-v.r<BACK*M)X.back.push(v)});
  X.cook.sort((a,b)=>a.t0-b.t0);X.done.sort((a,b)=>b.t1-a.t1);X.back.sort((a,b)=>b.r-a.r);return X}
 /* What can be made together: the same drink more than once, over all orders: «Капучино 300 мл × 3». Options stay on the cards. */
 function plan(cook){const m=new Map();cook.forEach(t=>t.see.forEach(l=>{if(l.d)return;const k=l.n+(l.z?' '+l.z:'');m.set(k,(m.get(k)||0)+l.q)}));return[...m].map(([n,q])=>({n,q})).filter(x=>x.q>1).sort((a,b)=>b.q-a.q||(a.n<b.n?-1:1))}
 /* What can go from the kasa's list: ready long ago, forgotten, cancelled. Returns [stays, went]. */
 const sweep=(q,now)=>{const old=t=>t.off?now-t.off>BACK*M:t.t1?now-t.t1>BACK*M:now-t.t0>LOST*M;return[q.filter(t=>!old(t)),q.filter(old)]};
 /* How fast the bar was: per day {n, s: seconds together, mx, l: later than `late` minutes, h:{hour:[n, s]}}. */
 function count(st,day,t,late){if(t.off||!t.t1)return;const s=Math.max(0,Math.round((t.t1-t.t0)/1000)),D=st[day]||(st[day]={n:0,s:0,mx:0,h:{}}),h=new Date(t.t0).getHours(),H=D.h[h]||(D.h[h]=[0,0]);D.n++;D.s+=s;D.mx=Math.max(D.mx,s);if(s>(late||LATE)*60)D.l=(D.l||0)+1;H[0]++;H[1]+=s}
 const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),m=Math.floor(s/60);return m<60?m+':'+String(s%60).padStart(2,'0'):Math.floor(m/60)+' ч '+String(m%60).padStart(2,'0')};
 const who=t=>[t.nm,t.tb?'':t.ty].filter(Boolean).join(' · ');   // a table says already that the guest stays

 /* ---------- Drawing (kasa and bar.html; colours come from the page) ---------- */
 const css='.nb-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--nbw,270px),1fr));gap:12px;align-items:start}.nb-t{display:flex;flex-direction:column;background:var(--card);border:2px solid var(--line);border-radius:18px;overflow:hidden;font-size:calc(17px*var(--nbk,1));color:var(--ink)}.nb-t.late{border-color:var(--bad,var(--out,#ff6b57))}.nb-t.off{border-style:dashed;opacity:.85}.nb-h{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:baseline;padding:12px 14px 10px;border-bottom:1px solid var(--line)}.nb-h b{font-size:1.55em;line-height:1.1;letter-spacing:-.02em}.nb-h span{color:var(--mute);font-size:.86em;overflow-wrap:anywhere;line-height:1.25}.nb-h time{font-weight:700;font-size:1.15em;font-variant-numeric:tabular-nums;white-space:nowrap}.nb-t.late .nb-h time,.nb-t.off .nb-h time{color:var(--bad,var(--out,#ff6b57))}'
  +'.nb-t button{font:inherit;color:inherit;cursor:pointer}.nb-l{display:grid;grid-template-columns:2.1em minmax(0,1fr);gap:0 4px;width:100%;min-height:44px;padding:8px 14px;border:0;border-bottom:1px solid var(--line);background:none;text-align:left;align-items:baseline;line-height:1.28}.nb-l>b{color:var(--acc);font-weight:800;font-size:1.1em;white-space:nowrap}.nb-l strong{font-weight:650;font-size:1.06em;overflow-wrap:anywhere}.nb-l i{font-style:normal;color:var(--mute);white-space:nowrap}.nb-l small{display:block;font-size:.9em;color:var(--ink);opacity:.86}.nb-l em{display:block;font-style:normal;font-weight:650;color:var(--acc);font-size:.94em;overflow-wrap:anywhere}.nb-l.d{opacity:.42}.nb-l.d strong{text-decoration:line-through}'
  +'.nb-t .nb-ok{margin:10px;min-height:52px;border:0;border-radius:12px;background:var(--acc);color:var(--on,#111);font-weight:700;font-size:1.05em}.nb-t.off .nb-ok{background:none;border:1px solid var(--line);color:var(--ink)}.nb-t button:focus-visible{outline:3px solid var(--ink);outline-offset:-3px}'
  +'.nb-p{display:flex;flex-wrap:wrap;gap:6px 8px;margin:0 0 12px}.nb-p span{display:inline-flex;gap:8px;align-items:baseline;padding:5px 12px;border-radius:999px;background:var(--card);border:1px solid var(--line);font-size:calc(15px*var(--nbk,1));white-space:nowrap}.nb-p b{color:var(--acc)}'
  +'.nb-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;align-items:center;color:var(--mute);font-size:15px}.nb-b button{font:inherit;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:none;color:var(--ink);cursor:pointer}.nb-b button b{margin-right:6px}'
  +'.nb-e{padding:9vh 16px;text-align:center;color:var(--mute);font-size:17px;line-height:1.5;text-wrap:balance}.nb-e b{display:block;color:var(--ink);font-size:1.35em;margin-bottom:6px}';
 let styled=false;const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)};
 const lines=t=>t.see.map(l=>`<button class="nb-l${l.d?' d':''}" data-nbl="${esc(t.id)}:${t.L.indexOf(l)}" aria-pressed="${!!l.d}"><b>${l.q}×</b><span><strong>${esc(l.n)}</strong>${l.z?` <i>${esc(l.z)}</i>`:''}${(l.m||[]).map(m=>`<small>+ ${esc(m)}</small>`).join('')}${l.x?`<em>«${esc(l.x)}»</em>`:''}</span></button>`).join('');
 const card=(t,now)=>`<article class="nb-t${t.off?' off':t.late?' late':''}"><div class="nb-h"><b>№${esc(t.no)}</b><span>${esc(who(t))}${t.part?' · часть заказа':''}</span><time data-nbt="${t.off?0:t.t0}">${t.off?'отменён':clock(now-t.t0)}</time></div>${lines(t)}<button class="nb-ok" data-nb="${t.off?'seen':'ok'}" data-id="${esc(t.id)}">${t.off?'Понятно':'Готово'}</button></article>`;
 /* The whole screen of the bar. X from split(). */
 function draw(X,now,o={}){style();const P=X.cook.length>1?plan(X.cook):[];
  return`${P.length?`<div class="nb-p">${P.slice(0,14).map(x=>`<span>${esc(x.n)}<b>× ${x.q}</b></span>`).join('')}</div>`:''}${X.cook.length||X.off.length?`<div class="nb-g">${X.off.map(t=>card(t,now)).join('')}${X.cook.map(t=>card(t,now)).join('')}</div>`:`<div class="nb-e"><b>${o.idle||'Всё готово'}</b>${o.idleNote||'Новый заказ появится здесь сам, как только его оплатят или отправят на бар.'}</div>`}
  ${X.back.length?`<div class="nb-b"><span>Готово:</span>${X.back.slice(0,8).map(t=>`<button data-nb="back" data-id="${esc(t.id)}" aria-label="Вернуть заказ №${esc(t.no)} в работу"><b>№${esc(t.no)}</b>вернуть</button>`).join('')}</div>`:''}`}
 /* Only the clocks move between two drawings: a list that is redrawn every second would lose the finger on a button. */
 const tick=(root,now,late)=>root.querySelectorAll('[data-nbt]').forEach(e=>{const t=+e.dataset.nbt;if(!t)return;e.textContent=clock(now-t);const c=e.closest('.nb-t');if(c)c.classList.toggle('late',now-t>late*M)});
 /* Numbers for the guests: the ones that are ready big and first. */
 const guests=(q,now,c)=>{const X=split(q,now,c),f=t=>({no:t.no,nm:t.nm||''});return{cook:X.cook.map(f),done:X.done.map(f)}};
 return{cfg,made,apply,ready,merge,split,plan,sweep,count,clock,who,draw,tick,guests,style,LATE,KEEP,BACK}
})();
