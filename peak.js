/* Nero peak hours («Часы пик»), from Poster's Статистика → Продажи: «По времени» (0–23 h) and «По дням недели»,
   both following the KPI card you tap (выручка / чеки / средний чек / товары).
   Nero adds: one weekday × hour heat map, «в среднем за день» next to «сумма за период», a category filter
   (e.g. only snacks) where receipts have lines, and a staffing hint for the busiest hours.
   Shared by kasa.html, wallet.html and sahip.html. Uses the host page's colours (--card, --card2, --line, --acc, --mute, --ink).
   NPEAK.mount(el, getSales, {catOf}) draws into el; getSales() returns [{ts,total,refund,lines:[{pid,q,p}]?,n?}],
   or sums per hour [{ts,total,k:receipts,n:items}] (kasa summary in the cloud). */
window.NPEAK=(()=>{
 const DAY=86400000,WD=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>Math.round(n).toLocaleString('ru-RU').replace(/,/g,' ');
 const M={rev:{l:'Выручка',u:' сум'},chk:{l:'Чеки',u:''},avg:{l:'Средний чек',u:' сум'},qty:{l:'Товары',u:' шт.'}};
 const PER=[['7','7 дней'],['30','30 дней'],['m0','Этот месяц'],['m1','Прошлый месяц']];
 const css=`.npk{--npk-gap:3px}.npk .npk-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}
.npk .npk-seg{display:flex;flex-wrap:wrap;gap:4px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:4px}
.npk .npk-seg button{min-height:36px;padding:0 12px;border-radius:10px;font:600 14px Inter,system-ui,sans-serif;color:var(--mute);background:none;border:0;cursor:pointer}
.npk .npk-seg button.on{background:var(--acc);color:#0b0b0c}
.npk select{height:44px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:500 14px Inter,system-ui,sans-serif;padding:0 10px}
.npk .npk-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:14px}
.npk .npk-kpi button{text-align:left;background:var(--card);border:1.5px solid var(--line);border-radius:16px;padding:10px 12px;cursor:pointer;color:var(--ink);font:inherit;min-height:64px}
.npk .npk-kpi button.on{border-color:var(--acc)}.npk .npk-kpi small{display:block;color:var(--mute);font-size:13px}
.npk .npk-kpi{container-type:inline-size}.npk .npk-kpi b{font-size:clamp(15px,4.9cqw,20px);white-space:nowrap;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.npk .npk-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;margin-bottom:12px}
.npk h4{margin:0 0 10px;font-size:16px;font-weight:700}
.npk .npk-hm{display:grid;gap:var(--npk-gap);align-items:center}
.npk .npk-hm .c{height:26px;border-radius:4px;border:0;padding:0;cursor:pointer;min-height:0}
.npk .npk-hm .c:focus-visible,.npk .npk-bars .b:focus-visible{outline:2px solid var(--ink);outline-offset:1px}
.npk .npk-hm .c.sel{outline:2px solid var(--ink);outline-offset:1px}
.npk .npk-hm .rl{font-size:12px;color:var(--mute);padding-right:4px}.npk .npk-hm .hl{font-size:11px;color:var(--mute);text-align:center;white-space:nowrap}
.npk .npk-read{min-height:22px;font-size:14px;margin-top:10px;font-variant-numeric:tabular-nums}
.npk .npk-leg{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--mute);margin-top:8px}.npk .npk-leg i{display:block;width:90px;height:8px;border-radius:4px;background:linear-gradient(90deg,var(--card2,var(--line)),var(--acc))}
.npk .npk-two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:12px}
.npk .npk-bars{display:flex;align-items:flex-end;gap:2px;height:120px;border-bottom:1px solid var(--line)}
.npk .npk-bars .b{flex:1;display:flex;align-items:flex-end;height:100%;cursor:pointer;background:none;border:0;padding:0;min-height:0}
.npk .npk-bars .b i{display:block;width:100%;background:var(--acc);border-radius:4px 4px 0 0;min-height:1px}
.npk .npk-bars .b.dim i{opacity:.45}
.npk .npk-ax{display:flex;gap:2px;font-size:11px;color:var(--mute)}.npk .npk-ax span{flex:1;text-align:center;white-space:nowrap;overflow:visible}
.npk .npk-tip{background:var(--card2,var(--line));border-radius:12px;padding:10px 12px;font-size:14px;margin-bottom:12px}
.npk .npk-tip b{color:var(--acc)}
.npk .npk-empty{color:var(--mute);font-size:14px;padding:20px 0;text-align:center}
@media(max-width:700px){.npk .npk-two{grid-template-columns:1fr}.npk .npk-hm .c{height:22px}.npk{--npk-gap:2px}}`;
 let styled=false;const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)};
 const day0=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
 function range(p){const now=Date.now(),d=new Date();
  if(p==='m0')return [new Date(d.getFullYear(),d.getMonth(),1).getTime(),now];
  if(p==='m1'){const a=new Date(d.getFullYear(),d.getMonth()-1,1).getTime(),b=new Date(d.getFullYear(),d.getMonth(),1).getTime();return [a,b]}
  return [day0(now)-(+p-1)*DAY,now]}
 /* Monday = 0 … Sunday = 6. */
 const wd=t=>(new Date(t).getDay()+6)%7;
 /* How many of each weekday the period holds (for «в среднем за день»). */
 function wdCount(a,b){const n=[0,0,0,0,0,0,0];for(let t=day0(a);t<b;t+=DAY){n[wd(t+3600000)]++}return n}
 /* Sum one receipt into a bucket. With a category picked, only that category's lines count. */
 function add(B,s,cat,catOf){if(s.k!=null){B.rev+=s.total;B.chk+=s.k;B.qty+=s.n;return}let rev=s.total||0,q=s.n||0,hit=true;
  if(cat){const ls=(s.lines||[]).filter(l=>catOf(l.pid)===cat);hit=ls.length>0;rev=ls.reduce((a,l)=>a+(l.p||0)*(l.q||0)*(s.refund?-1:1),0);q=ls.reduce((a,l)=>a+(l.q||0),0)}
  else if(s.lines&&!s.n)q=s.lines.reduce((a,l)=>a+(l.q||0),0);
  if(!hit)return;B.rev+=rev;if(!s.refund){B.chk++;B.qty+=q}else B.qty-=q}
 const blank=()=>({rev:0,chk:0,qty:0});
 const val=(B,m)=>m==='avg'?(B.chk?B.rev/B.chk:0):B[m];
 function mount(el,getSales,opt={}){style();el.classList.add('npk');
  /* opt.state keeps the choices when the host page redraws (Wallet refreshes every 15 s). */
  const st=Object.assign(opt.state||{},Object.assign({per:'30',m:'rev',avg:false,cat:'',sel:null,read:''},opt.state||{}));
  const catOf=opt.catOf||(()=>'');
  function draw(){const all=getSales()||[],[a,b]=range(st.per),ss=all.filter(s=>s.ts>=a&&s.ts<b);
   const cats=opt.catOf?[...new Set(ss.flatMap(s=>(s.lines||[]).map(l=>catOf(l.pid))).filter(Boolean))].sort():[];
   if(st.cat&&!cats.includes(st.cat))st.cat='';
   const tot=blank(),H=Array.from({length:24},blank),W=Array.from({length:7},blank),C=Array.from({length:7},()=>Array.from({length:24},blank));
   ss.forEach(s=>{const d=new Date(s.ts),h=d.getHours(),w=wd(s.ts);[tot,H[h],W[w],C[w][h]].forEach(B=>add(B,s,st.cat,catOf))});
   const nd=wdCount(a,b),days=Math.max(1,nd.reduce((x,y)=>x+y,0)),hasQty=ss.some(s=>s.lines||s.n);
   if(st.m==='qty'&&!hasQty)st.m='rev';
   /* «В среднем за день»: a cell is divided by how many such weekdays the period had; an hour bar by all days. Средний чек is a ratio already. */
   const per=(B,div)=>{const v=val(B,st.m);return st.avg&&st.m!=='avg'?v/Math.max(1,div):v};
   const used=H.map((B,h)=>B.chk||B.rev?h:-1).filter(h=>h>=0);
   let h0=used.length?Math.min(...used):8,h1=used.length?Math.max(...used):22;if(h1-h0<7){h1=Math.min(23,h0+7);h0=Math.max(0,h1-7)}
   const hrs=[];for(let h=h0;h<=h1;h++)hrs.push(h);
   const cell=(w,h)=>per(C[w][h],nd[w]),cv=WD.flatMap((_,w)=>hrs.map(h=>cell(w,h))),max=Math.max(1e-9,...cv);
   /* Средний чек differs little between hours: colour it from the lowest to the highest cell, not from zero. */
   const min=st.m==='avg'?Math.min(...cv.filter(v=>v>0),max):0,tt=v=>max>min?(v-min)/(max-min):1;
   const hv=h=>per(H[h],days),hmax=Math.max(1e-9,...hrs.map(hv)),wv=w=>per(W[w],nd[w]),wmax=Math.max(1e-9,...WD.map((_,w)=>wv(w)));
   const u=M[st.m].u,show=v=>fmt(v)+u;
   const lbl=st.m==='avg'?'':st.avg?' (в среднем за день)':' (за период)';
   /* Busiest stretch: the 3 hours in a row with most receipts. */
   let best=-1,bh=h0;for(let h=h0;h<=Math.max(h0,h1-2);h++){const s=(H[h]?.chk||0)+(H[h+1]?.chk||0)+(H[h+2]?.chk||0);if(s>best){best=s;bh=h}}
   const share=tot.chk?Math.round(best/tot.chk*100):0,perHour=best/3/Math.max(1,days);
   const tip=tot.chk?`Пик: <b>${bh}:00–${bh+2}:59</b>, здесь ${share}% всех чеков, в среднем ${perHour<10?perHour.toFixed(1).replace(".",","):fmt(perHour)} ${perHour<10?'чека':(n=>{const a=n%100,b=n%10;return a>10&&a<20||b>4||!b?'чеков':b===1?'чек':'чека'})(Math.round(perHour))} в час. ${perHour>=20?'В эти часы лучше ставить двух бариста.':perHour>=10?'Хорошее время, чтобы предлагать снеки к кофе.':''}`:'';
   const kp=[['rev',fmt(st.avg?tot.rev/days:tot.rev)+' сум'],['chk',fmt(st.avg?tot.chk/days:tot.chk)],['avg',fmt(tot.chk?tot.rev/tot.chk:0)+' сум'],...(hasQty?[['qty',fmt(st.avg?tot.qty/days:tot.qty)+' шт.']]:[])];
   const tick=h=>h%3===0?h:'';
   el.innerHTML=`<div class="npk-bar"><div class="npk-seg" role="group" aria-label="Период">${PER.map(([k,n])=>`<button class="${st.per===k?'on':''}" data-nper="${k}">${n}</button>`).join('')}</div>
    <div class="npk-seg" role="group" aria-label="Как считать"><button class="${st.avg?'':'on'}" data-navg="0">Сумма</button><button class="${st.avg?'on':''}" data-navg="1">В среднем за день</button></div>
    ${cats.length?`<select data-ncat aria-label="Категория"><option value="">Все категории</option>${cats.map(c=>`<option ${st.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select>`:''}</div>
   <div class="npk-kpi">${kp.map(([k,v])=>`<button class="${st.m===k?'on':''}" data-nm="${k}" aria-pressed="${st.m===k}"><small>${M[k].l}${k==='avg'?'':st.avg?' в день':''}</small><b>${v}</b></button>`).join('')}</div>
   ${ss.length?`${tip?`<div class="npk-tip">${tip}</div>`:''}
   <div class="npk-card"><h4>${M[st.m].l} по дням недели и часам${lbl}</h4>
    <div class="npk-hm" style="grid-template-columns:26px repeat(${hrs.length},minmax(0,1fr))">${WD.map((n,w)=>`<span class="rl">${n}</span>${hrs.map(h=>{const v=cell(w,h),t=tt(v),txt=`${n}, ${h}:00–${h}:59 · ${show(v)}`;
      return `<button class="c ${st.sel==='c'+w+'-'+h?'sel':''}" data-ncell="${w}-${h}" title="${txt}" aria-label="${txt}" style="background:${v>0?`color-mix(in srgb,var(--acc) ${Math.round(12+t*88)}%,var(--card2,var(--line)))`:'var(--card2,var(--line))'}"></button>`}).join('')}`).join('')}
     <span></span>${hrs.map(h=>`<span class="hl">${tick(h)}</span>`).join('')}</div>
    <div class="npk-leg">меньше <i></i> больше</div><div class="npk-read" id="npkR" aria-live="polite">${st.read||'Нажмите на клетку, чтобы увидеть цифру.'}</div></div>
   <div class="npk-two"><div class="npk-card"><h4>По времени</h4><div class="npk-bars">${hrs.map(h=>{const v=hv(h),txt=`${h}:00–${h}:59 · ${show(v)}`;return `<button class="b ${h>=bh&&h<=bh+2?'':'dim'}" data-nh="${h}" title="${txt}" aria-label="${txt}"><i style="height:${v>0?Math.max(2,v/hmax*100):0}%"></i></button>`}).join('')}</div>
     <div class="npk-ax">${hrs.map(h=>`<span>${tick(h)}</span>`).join('')}</div></div>
    <div class="npk-card"><h4>По дням недели</h4><div class="npk-bars">${WD.map((n,w)=>{const v=wv(w),txt=`${n} · ${show(v)}`;return `<button class="b" data-nw="${w}" title="${txt}" aria-label="${txt}"><i style="height:${v>0?Math.max(2,v/wmax*100):0}%"></i></button>`}).join('')}</div>
     <div class="npk-ax">${WD.map(n=>`<span>${n}</span>`).join('')}</div></div></div>`
   :`<div class="npk-empty">За этот период продаж нет.</div>`}`;
   el._txt={cell:(w,h)=>`${WD[w]}, ${h}:00–${h}:59 · ${M[st.m].l.toLowerCase()}${lbl}: ${show(cell(w,h))}${st.m==='chk'?'':` · чеков ${fmt(st.avg?C[w][h].chk/Math.max(1,nd[w]):C[w][h].chk)}`}`,
    hour:h=>`${h}:00–${h}:59 · ${M[st.m].l.toLowerCase()}${lbl}: ${show(hv(h))}`,wd:w=>`${WD[w]} · ${M[st.m].l.toLowerCase()}${lbl}: ${show(wv(w))}`}}
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset;
   if(d.nper){st.per=d.nper;st.read='';st.sel=null}else if(d.navg){st.avg=d.navg==='1';st.read='';st.sel=null}else if(d.nm){st.m=d.nm;st.read='';st.sel=null}
   else if(d.ncell){const [w,h]=d.ncell.split('-').map(Number);st.sel='c'+d.ncell;st.read=el._txt.cell(w,h)}
   else if(d.nh){st.read=el._txt.hour(+d.nh);st.sel=null}else if(d.nw){st.read=el._txt.wd(+d.nw);st.sel=null}else return;e.stopPropagation();draw()});
  el.addEventListener('change',e=>{if(e.target.matches('[data-ncat]')){e.stopPropagation();st.cat=e.target.value;st.read='';draw()}});
  draw();return {redraw:draw}}
 return {mount}
})();
