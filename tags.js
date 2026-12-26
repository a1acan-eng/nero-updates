/* Nero: price tags and price lists on paper. The layout is in millimetres, the same code draws the preview on the page and the print.
   Rows come from the page: {id, n: name, s: size «300 мл», v: price, was: usual price while a temporary one runs, till: its last day, cat: category name, c: cost, comp: what it is made of}. */
window.NTAG=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=n=>Math.round(n).toLocaleString('ru-RU');
 /* w × h of one tag; on A4 as many as fit without margins of their own (70 × 37 and 105 × 74 match the usual sticker sheets). */
 const FMT={'58x40':[58,40],'70x37':[70,37],'90x50':[90,50],'105x74':[105,74]},PW=210,PH=297;
 const grid=f=>{const[w,h]=FMT[f]||FMT['58x40'];return{w,h,c:Math.floor(PW/w),r:Math.floor(PH/h)}},perSheet=f=>{const g=grid(f);return g.c*g.r};
 const CSS=`.nt{font-family:Inter,Arial,'Helvetica Neue',sans-serif;color:#000;background:#fff;line-height:1.15;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:tabular-nums}
.nt *{box-sizing:border-box;margin:0;padding:0;color:#000;letter-spacing:0}.nt i{font-style:normal}
.nt-pg{width:210mm;height:296mm;display:grid;align-content:center;justify-content:center;overflow:hidden;break-after:page}.nt-pg:last-child,.nt-t:last-child{break-after:auto}
.nt-t{position:relative;overflow:hidden;display:flex;flex-direction:column;background:#fff;padding:calc(3mm*var(--k)) calc(3.6mm*var(--k)) calc(2.6mm*var(--k))}.nt-cut .nt-t{outline:.2mm dashed #999;outline-offset:-.1mm}.nt-roll .nt-t{break-after:page}
.nt-h{display:flex;justify-content:space-between;gap:2mm;font-size:calc(2.5mm*var(--k));white-space:nowrap}.nt-h span:first-child{overflow:hidden;text-overflow:ellipsis}
.nt-n{flex:1 1 0;min-height:0;display:flex;align-items:center;overflow:hidden;font-weight:700;line-height:1.08}.nt-n>div{max-width:100%}.nt-n small{display:block;font-weight:400;font-size:calc(2.3mm*var(--k));line-height:1.2;margin-top:calc(.8mm*var(--k))}
.nt-p{display:flex;align-items:baseline;justify-content:space-between;gap:2mm;white-space:nowrap}.nt-p i{font-size:calc(3.4mm*var(--k));font-weight:600}.nt-p b{font-weight:800}.nt-p s{font-size:.5em;font-weight:500;text-decoration-thickness:.35mm}.nt-p small{font-size:.42em;font-weight:600}.nt-p>span{margin-left:auto}
.nt-z{display:flex;gap:2mm;border-top:.25mm solid #000;padding-top:calc(1.4mm*var(--k))}.nt-z>div{flex:1 1 0;white-space:nowrap}.nt-z i{display:block;font-size:calc(2.7mm*var(--k))}.nt-z b{font-weight:800}.nt-z s{display:block;font-size:.55em;font-weight:500}
.nt-doc{font-size:9.5pt}.nt-dh{display:flex;justify-content:space-between;align-items:baseline;gap:6mm;border-bottom:.5mm solid #000;padding-bottom:2mm;margin-bottom:4mm}.nt-dh b{font-size:17pt;font-weight:800}.nt-dh span{font-size:9pt}
.nt-l{width:100%;border-collapse:collapse;margin-bottom:5mm;page-break-inside:auto}.nt-l th{font-size:.84em;font-weight:600;text-align:right;padding:1mm 0 1mm 2.5mm;border-bottom:.25mm solid #000;white-space:nowrap;vertical-align:bottom;position:static;background:none}.nt-l th:first-child{text-align:left;padding-left:0;font-size:1.16em;font-weight:800;white-space:normal}
.nt-l td{padding:1.1mm 0 1.1mm 2.5mm;text-align:right;white-space:nowrap;border-bottom:.15mm solid #bbb;vertical-align:baseline}.nt-l td:first-child{text-align:left;padding-left:0;white-space:normal}.nt-l tr{break-inside:avoid}.nt-l small{display:block;font-size:.8em;line-height:1.2}.nt-l s{display:block;font-size:.8em;line-height:1}.nt-l em{font-style:normal;font-size:.84em}.nt-l td b{font-weight:700}
.nt-own .nt-l th:first-child{font-size:.84em;font-weight:600}.nt-own .nt-l s{display:inline}.nt-own .nt-cat td{font-size:11pt;font-weight:800;padding-top:3.5mm;border-bottom:.25mm solid #000}`;
 const vol=s=>parseFloat(String(s).replace(',','.'))||0;
 /* One tag for a dish with all its chosen sizes, or a tag for every size. */
 const group=(rows,one)=>{if(!one)return rows.map(r=>({...r}));const M=new Map();rows.forEach(r=>M.has(r.id)?M.get(r.id).push(r):M.set(r.id,[r]));return[...M.values()].map(L=>L.length===1?{...L[0]}:{...L[0],s:'',z:L.map(r=>({s:r.s,v:r.v,was:r.was}))})};
 const cur='сум';
 function tag(t,o,g){const k=Math.min(g.w/58,g.h/40),till=t.till?`цена до ${t.till}`:'';
  return `<div class="nt-t" style="width:${g.w}mm;height:${g.h}mm;--k:${k.toFixed(3)}" data-k="${k.toFixed(3)}"><div class="nt-h"><span>${esc(o.shop||'')}</span><span>${esc([till,t.z?cur:'',o.day||''].filter(Boolean).join(' · '))}</span></div>
   <div class="nt-n"><div>${esc(t.n)}${o.comp&&t.comp?`<small>${esc(t.comp)}</small>`:''}</div></div>
   ${t.z?`<div class="nt-z">${t.z.map(x=>`<div><i>${esc(x.s)}</i>${x.was?`<s>${num(x.was)}</s>`:''}<b>${num(x.v)}</b></div>`).join('')}</div>`:`<div class="nt-p"><i>${esc(t.s||'')}</i><span>${t.was?`<s>${num(t.was)}</s> `:''}<b>${num(t.v)}</b> <small>${cur}</small></span></div>`}</div>`}
 function tags(rows,o={}){const g=grid(o.fmt),L=group(rows,o.one),n=g.c*g.r;if(o.roll)return{html:`<div class="nt nt-roll">${L.map(t=>tag(t,o,g)).join('')}</div>`,page:`size:${g.w}mm ${g.h}mm;margin:0`,n:L.length,sheets:L.length};
  const P=[];for(let i=0;i<L.length;i+=n)P.push(L.slice(i,i+n));
  return{html:`<div class="nt ${o.cut?'nt-cut':''}">${P.map(p=>`<div class="nt-pg" style="grid-template-columns:repeat(${g.c},${g.w}mm);grid-auto-rows:${g.h}mm;${p.length<n?'align-content:start;padding-top:'+((296-g.r*g.h)/2).toFixed(2)+'mm':''}">${p.map(t=>tag(t,o,g)).join('')}</div>`).join('')}</div>`,page:'size:A4 portrait;margin:0',n:L.length,sheets:P.length}}
 /* The list: a menu for guests (a column for every volume) or a table with costs for the owner. */
 const byCat=rows=>{const M=new Map();rows.forEach(r=>M.has(r.cat)?M.get(r.cat).push(r):M.set(r.cat,[r]));return[...M]};
 const head=(o,t)=>`<div class="nt-dh"><b>${esc(o.shop||'')}</b><span>${esc(t)}${o.day?' · '+esc(o.day):''}</span></div>`;
 function list(rows,o={}){const C=byCat(rows),pr=r=>r?`${r.was?`<s>${num(r.was)}</s> `:''}<b>${num(r.v)}</b>`:'';
  if(o.own){const m=r=>r.c>0?[num(r.c),num(r.v-r.c),Math.round((1-r.c/r.v)*100)+'%']:['—','—','—'];
   return{html:`<div class="nt nt-doc nt-own">${head(o,'Цены и себестоимость, '+cur)}<table class="nt-l"><thead><tr><th>Блюдо</th><th>Размер</th><th>Цена</th><th>Себестоимость</th><th>Прибыль</th><th>Маржа</th></tr></thead><tbody>${C.map(([c,L])=>`<tr class="nt-cat"><td colspan="6">${esc(c)}</td></tr>${L.map(r=>`<tr><td>${esc(r.n)}</td><td>${esc(r.s||'')}</td><td>${pr(r)}</td>${m(r).map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table></div>`,page:'size:A4 portrait;margin:12mm 12mm 14mm',w:186,n:rows.length}}
  return{html:`<div class="nt nt-doc">${head(o,'Меню, цены в сумах')}<div class="nt-co" data-c="${o.cols===1?1:2}" style="column-count:${o.cols===1?1:2};column-gap:9mm">${C.map(([c,L])=>{const Z=[...new Set(L.filter(r=>r.s).map(r=>r.s))].sort((a,b)=>vol(a)-vol(b)||String(a).localeCompare(b,'ru')),G=new Map();L.forEach(r=>G.has(r.id)?G.get(r.id).push(r):G.set(r.id,[r]));
   return `<table class="nt-l"><thead><tr><th>${esc(c)}</th>${Z.map(z=>`<th>${esc(z)}</th>`).join('')||'<th></th>'}</tr></thead><tbody>${[...G.values()].map(R=>`<tr><td>${esc(R[0].n)}${o.comp&&R[0].comp?`<small>${esc(R[0].comp)}</small>`:''}</td>${R[0].s?Z.map(z=>`<td>${pr(R.find(r=>r.s===z))}</td>`).join(''):`<td colspan="${Math.max(1,Z.length)}">${Z.length?'<em>порция</em> ':''}${pr(R[0])}</td>`}</tr>`).join('')}</tbody></table>`}).join('')}</div></div>`,page:'size:A4 portrait;margin:12mm 12mm 14mm',w:186,n:rows.length}}
 /* The price and the name take all the room there is and never leave the tag: smaller step by step until they fit. The price first: the name gets what is left. */
 function fit(root){const down=(f,min,set,over)=>{set(f);for(let i=0;i<40&&f>min&&over();i++)set(f*=.94)};
  /* A category with many volumes gets smaller letters instead of running into the next column. */
  root.querySelectorAll('.nt-co').forEach(c=>{const n=+c.dataset.c,w=(c.clientWidth-(n-1)*34)/n;c.style.columnCount=1;c.style.width=w+'px';/* measured in one column: a table that runs over into the next one has no width of its own */[...c.children].forEach(t=>down(9.5,6,f=>t.style.fontSize=f+'pt',()=>t.offsetWidth>w+1));c.style.width='';c.style.columnCount=n});
  root.querySelectorAll('.nt-t').forEach(t=>{const k=+t.dataset.k||1,p=t.querySelector('.nt-p>span'),z=t.querySelector('.nt-z'),n=t.querySelector('.nt-n'),d=n.firstElementChild;
   if(p){const box=p.parentElement,i=box.firstElementChild,room=box.clientWidth-(i.textContent?i.offsetWidth+8:0);down(8.6*k,3,f=>p.style.fontSize=f+'mm',()=>p.offsetWidth>room)}
   if(z){const B=[...z.children];down(7*k,2.4,f=>B.forEach(b=>b.style.fontSize=f+'mm'),()=>B.some(b=>b.scrollWidth>b.clientWidth+1))}
   down((d.querySelector('small')?5.6:6.6)*k,2,f=>n.style.fontSize=f+'mm',()=>d.offsetHeight>n.clientHeight+1||d.scrollWidth>n.clientWidth+1)})}
 function style(id,text){let st=document.getElementById(id);if(!st){st=document.createElement('style');st.id=id;document.head.appendChild(st)}st.textContent=text}
 const look=()=>style('ntS',CSS);let run=0;
 /* Only the sheet goes to the printer, whatever stands on the page. The sheet stays in the page until the print window is closed. */
 function print(x){look();let el=document.getElementById('ntPrint');if(!el){el=document.createElement('div');el.id='ntPrint';document.body.appendChild(el)}
  el.innerHTML=x.html;el.style.cssText='display:block;position:absolute;left:-500mm;top:0;width:'+(x.w||210)+'mm;visibility:hidden';fit(el);el.style.cssText='';
  style('ntP',`#ntPrint{display:none}@page{${x.page}}@media print{:root{color-scheme:light!important}html,body{background:#fff!important;margin:0!important;padding:0!important;min-height:0!important}body>*:not(#ntPrint){display:none!important}#ntPrint{display:block!important}}`);
  const my=++run,end=()=>{removeEventListener('afterprint',end);setTimeout(()=>{if(my!==run)return;el.innerHTML='';style('ntP','#ntPrint{display:none}')},400)};addEventListener('afterprint',end);try{window.print();return true}catch(e){end();return false}}
 return{FMT,grid,perSheet,tags,list,fit,print,look,num}})();
