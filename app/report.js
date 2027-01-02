/* Nero sales report («Отчёт о продажах»): what was sold, on any dates.
   The main kasa adds up every business day per dish and size and keeps one cloud document per month: 'ps2612-<data set>' (about 100 KB, day() and put()).
   Caffelito Офис and the owner page read those documents (load()) and draw the report (mount()): dishes, categories, add-ons, days, sellers,
   payments, any rows against any columns («Свой отчёт»), ABC / XYZ, what does not sell, Excel.
   «Чеки» (checks()) and «Журнал действий» (journal()) show single records: they read the events every kasa writes to the cloud (NC.events).
   A closed day stays as it was counted, with the cost price of that day.
   Document: {v, m:'2612', at, cut, kasa, items:[[id, name, size, size label, category]], opts:[name], cats:[name], menu:[[id, name, category]] on sale now,
    days:{'2026-12-25':{k: records, n: receipts, rev, disc, svc, rn: refunds, rr: refunded sum,
     p:[[item, sold, revenue, cost, sold with a known cost, returned]], o:[[option, amount, revenue]], s:[[seller, receipts, revenue, dishes]], m:[[payment, sum, receipts]],
     h:[[hour, receipts, revenue, dishes]], c:[[place in s, category, dishes, revenue]]}}}
   Revenue of a dish is after discounts; a service charge is kept apart (svc), so dishes + svc = revenue of the day. */
window.NREP=(()=>{
 const DAY=86400000;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=(n,d=0)=>(n<0&&Math.abs(n)>=.5/10**d?'−':'')+Math.abs(n).toLocaleString('ru-RU',{maximumFractionDigits:d,minimumFractionDigits:d}).replace(/,(?=\d{3})/g,' ');
 const so=n=>num(Math.round(n))+' сум';
 const pc=(v,d=0)=>num(v*100,d)+'%';
 /* Days are keys 'YYYY-MM-DD' of the business day: they compare as text and don't depend on this computer's time zone. */
 const key=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const noon=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12)};
 const plus=(k,n)=>{const d=noon(k);d.setDate(d.getDate()+n);return key(d)};
 const span=(a,b)=>Math.round((noon(b)-noon(a))/DAY)+1;
 const ym=k=>k.slice(2,4)+k.slice(5,7);
 const at=(m,k,z)=>m.get(k)||m.set(k,z()).get(k);

 /* ---------- Kasa: sums of one business day ----------
    ctx.item(line) → [id, name, size, size label, category], ctx.cost(line) → cost price of one portion or null, ctx.opts(line) → [[name, price]] of paid options. */
 function day(list,ctx){const D={k:list.length,n:0,rev:0,disc:0,svc:0,rn:0,rr:0},P=new Map(),O=new Map(),W=new Map(),M=new Map(),H=new Map(),C=new Map();
  list.forEach(s=>{const back=!!s.refund,sg=back?-1:1,by=s.by||'—',total=+s.total||0,svc=back?0:+s.svc||0,net=total-svc;
   const L=s.lines&&s.lines.length?s.lines:[{n:'Без списка позиций',p:0,q:0}],full=L.reduce((a,l)=>a+(+l.p||0)*(+l.q||0)-(+l.g||0),0);
   D.rev+=total;D.svc+=svc;if(back){D.rn++;D.rr-=total}else{D.n++;D.disc+=s.disc&&+s.disc.a||0}
   /* The paid sum is spread over the lines; the last one takes the rounding, so that the dishes always add up to the receipt. */
   let left=net,qs=0;L.forEach((l,i)=>{const q=+l.q||0,r=i===L.length-1?left:full?Math.round(net*(l.p*q-(+l.g||0))/full):0;left-=r;qs+=sg*q;
    const it=ctx.item(l),x=at(P,it[0]+'|'+it[2],()=>({it,q:0,r:0,c:0,qc:0,b:0})),g=at(C,by+'\n'+(it[4]||'Прочее'),()=>[0,0]);x.it=it;x.r+=r;g[0]+=sg*q;g[1]+=r;
    if(back)x.b+=q;else{x.q+=q;const c=ctx.cost(l);if(c!=null){x.c+=c*q;x.qc+=q}}
    if(full)ctx.opts(l).forEach(([n,p])=>{const o=at(O,n,()=>({q:0,r:0}));o.q+=sg*q;o.r+=p*q*Math.abs(net)/full*sg})});
   [at(W,by,()=>[0,0,0]),at(H,new Date(s.ts).getHours(),()=>[0,0,0])].forEach(w=>{w[0]+=back?0:1;w[1]+=total;w[2]+=qs});
   (s.parts&&s.parts.length?s.parts:[{m:s.m,a:total}]).forEach(p=>{const m=at(M,p.m||'—',()=>[0,0]);m[0]+=+p.a||0;m[1]+=back?0:1})});
  return{D,P,O,W,M,H,C}}
 const blank=m=>({v:1,m,items:[],opts:[],cats:[],menu:[],days:{}});
 /* Into the month's document: names are kept once, days carry numbers only. A renamed dish gets its new name everywhere. */
 function put(doc,k,{D,P,O,W,M,H,C}){const R=Math.round,ix=new Map(doc.items.map((x,i)=>[x[0]+'|'+x[2],i])),who=[...W.keys()];
  const item=(id,it)=>{let i=ix.get(id);if(i==null){i=doc.items.push(it)-1;ix.set(id,i)}else if(it[4]||!doc.items[i][4])doc.items[i]=it;return i};
  const name=(list,n)=>{const i=list.indexOf(n);return i<0?list.push(n)-1:i},flat=m=>[...m].map(([n,x])=>[n,...x]);
  doc.days[k]={...D,p:[...P].map(([id,x])=>[item(id,x.it),x.q,x.r,R(x.c),x.qc,x.b]),o:[...O].map(([n,x])=>[name(doc.opts,n),x.q,R(x.r)]),s:flat(W),m:flat(M),h:flat(H),
   c:[...C].map(([id,x])=>{const [n,g]=id.split('\n');return[who.indexOf(n),name(doc.cats,g),...x]})};return doc}
 /* Documents from a plain list of sales (kasa in this browser, without the cloud). */
 function fromSales(sales,cut,ctx,menu){const days=new Map(),docs=new Map();sales.forEach(s=>at(days,NR.bdayKey(s.ts,cut),()=>[]).push(s));
  [...days].forEach(([k,L])=>put(at(docs,ym(k),()=>({...blank(ym(k)),cut,menu:menu||[]})),k,day(L,ctx)));return[...docs.values()]}

 /* ---------- Office, owner: reading ----------
    Names and times of the documents are asked first (small); a document is fetched only when it changed. Finished months come from this browser's copy.
    all: of every branch of this account, each document with the id of its branch (br). */
 const CACHE=new Map();
 async function load(a,b,pre='ps',all){if(!window.NC||!NC.place)return local();
  const L=await NC.docs(all&&ym(a)===ym(b)?pre+ym(a)+'-':pre,null,all);if(L===undefined)throw new Error(NC.error||'Нет связи с облаком');
  const own=1+(NC.place.branch_id||NC.place.tenant_id).length,has=L.filter(r=>new RegExp('^'+pre+'\\d{4}-').test(r.device)),need=has.filter(r=>{const m=r.device.slice(2,6);return m>=ym(a)&&m<=ym(b)}),miss=[];
  for(const r of need){let c=CACHE.get(r.device);if(!c&&window.NST){c=await NST.kvGet('rep:'+r.device).catch(()=>null);if(c)CACHE.set(r.device,c)}if(!c||c.at!==r.updated_at)miss.push(r.device)}
  if(miss.length){const G=await NC.docs(pre,miss,all);if(!G)throw new Error(NC.error||'Нет связи с облаком');
   for(const r of G){const c={at:r.updated_at,d:r.data};CACHE.set(r.device,c);if(window.NST)NST.kvSet('rep:'+r.device,c).catch(()=>{})}}
  const docs=need.map(r=>({...CACHE.get(r.device)?.d,set:r.device.slice(7,-own),...(all?{br:r.device.slice(1-own)}:{})})).filter(d=>d.days);
  return{docs,any:has.length>0,at:has.reduce((m,r)=>Math.max(m,Date.parse(r.updated_at)||0),0),first:has.map(r=>r.device.slice(2,6)).sort()[0]||''}}
 /* No cloud: the kasa of this browser, added up here. */
 async function local(){let T=null,M=null;try{T=JSON.parse(localStorage.getItem('cfl-pos')||'null');M=JSON.parse(localStorage.getItem('nero-menu-cloud')||'null')}catch(e){}
  if(!T||!Array.isArray(T.sales))return{docs:[],any:false,at:0,first:''};if(window.NST)T=await NST.hydrate({...T},400,['sales']);
  const by=new Map((M&&M.data&&M.data.prods||[]).map(p=>['c'+p.id,p]));
  const docs=fromSales(T.sales,NR.norm(T.rules).cut,{item:l=>{const p=by.get(l.pid),add=/^cadd/.test(l.pid||''),s=NR.sz(l.size),z=s?l.size:'';return[add?'a:'+l.n:l.pid||'n:'+l.n,p?p.n:l.n,z,s?s.l:'',p?p.c||'':add?'Добавки':{dlv:'Доставка',bqk:'Банкеты'}[l.pid]||'']},cost:()=>null,opts:()=>[]},[...by].map(([id,p])=>[id,p.n,p.c||'']));
  return{docs,any:docs.length>0,at:T.at||Date.now(),first:docs.map(d=>d.m).sort()[0]||'',local:true}}
 /* A shop whose main kasa changed has a data set of each: for a day that stands in both, the one with more records counts. */
 function uniq(docs){const best=new Map();docs.forEach((d,i)=>Object.entries(d.days).forEach(([k,x])=>{const o=best.get(k);if(!o||x.k>o.k||x.k===o.k&&(d.at||0)>o.at)best.set(k,{i,k:x.k,at:d.at||0})}));
  return docs.map((d,i)=>({...d,days:Object.fromEntries(Object.entries(d.days).filter(([k])=>best.get(k).i===i))}))}

 /* ---------- Sums of a period ---------- */
 /* One dish may have several ids over time (the built-in menu, then the office menu): ids that are not on sale any more join the dish of the same name.
    An add-on sold on its own stays apart: «Эспрессо» is a dish and an add-on. */
 function book(docs){const last=docs.slice().sort((x,y)=>(x.at||0)-(y.at||0)||(x.m<y.m?-1:1)).at(-1),menu=last&&last.menu||[],id=new Map(menu.map(x=>[x[0],x])),nm=new Map(menu.map(x=>[String(x[1]).toLowerCase(),x]));
  return{menu,of:it=>/^a:/.test(it[0])?[it[0],it[1],it[4]||'Добавки']:id.get(it[0])||nm.get(String(it[1]).toLowerCase())||['n:'+String(it[1]).toLowerCase(),it[1],it[4]||'Прочее']}}
 const each=(docs,a,b,f)=>docs.forEach(d=>Object.entries(d.days).forEach(([k,x])=>{if(k>=a&&k<=b)f(d,k,x)}));
 function sum(docs,a,b,cost){const B=book(docs),R={n:0,rev:0,disc:0,svc:0,rn:0,rr:0,q:0,cost:0,cov:0,items:new Map(),opts:new Map(),who:new Map(),pays:new Map(),days:new Map(),menu:B.menu};
  each(docs,a,b,(d,k,x)=>{const T=at(R.days,k,()=>({k,n:0,rev:0,q:0,disc:0,rr:0,rn:0}));
   ['n','rev','disc','rn','rr'].forEach(f=>{R[f]+=x[f]||0;T[f]+=x[f]||0});R.svc+=x.svc||0;
   (x.p||[]).forEach(([i,q,r,c,qc,ret])=>{const it=d.items[i];if(!it)return;const [id,n,cat]=B.of(it),y=at(R.items,id+'|'+it[2],()=>({id,n,cat:cat||'Прочее',size:it[2],sl:it[3]||'',q:0,sold:0,rev:0,cost:0,kq:0,d:new Map()}));
    /* A day without a cost price (the recipe was not ready yet) takes today's planned one, where the page knows it. */
    const miss=q-qc,pl=miss>0&&cost?cost(it[0],it[2]):undefined;
    y.q+=q-(ret||0);y.sold+=q;y.rev+=r;y.cost+=c+(pl!=null?pl*miss:0);y.kq+=qc+(pl!=null?miss:0);y.d.set(k,(y.d.get(k)||0)+q-(ret||0));T.q+=q-(ret||0);R.q+=q-(ret||0)});
   (x.o||[]).forEach(([i,q,r])=>{const o=at(R.opts,d.opts[i],()=>({n:d.opts[i],q:0,rev:0}));o.q+=q;o.rev+=r});
   (x.s||[]).forEach(([n,c,r,q])=>{const w=at(R.who,n,()=>({n,c:0,rev:0,q:0}));w.c+=c;w.rev+=r;w.q+=q});
   (x.m||[]).forEach(([n,s,c])=>{const m=at(R.pays,n,()=>({n,rev:0,c:0}));m.rev+=s;m.c+=c})});
  R.items.forEach(y=>{fin(y);R.cost+=y.cost;R.cov+=y.sold?y.rev*Math.min(1,y.kq/y.sold):y.rev});return R}
 /* Cost and profit of a row are shown only when the cost of every sold portion is known. */
 const fin=y=>{y.full=y.sold>0&&y.kq>=y.sold-1e-6;y.pr=y.full?y.rev-y.cost:null;y.fc=y.full&&y.rev>0?y.cost/y.rev:null;return y};
 const join=(rows,f)=>{const m=new Map();rows.forEach(y=>{const k=f(y),z=at(m,k,()=>({...y,size:'',sl:'',q:0,sold:0,rev:0,cost:0,kq:0,d:new Map(),z:0}));z.z++;['q','sold','rev','cost','kq'].forEach(p=>z[p]+=y[p]);y.d.forEach((v,d)=>z.d.set(d,(z.d.get(d)||0)+v))});return[...m.values()].map(fin)};
 const total=(docs,a,b)=>{const r={n:0,rev:0,q:0,d:0};each(docs,a,b,(d,k,x)=>{r.d++;r.n+=x.n||0;r.rev+=x.rev||0;(x.p||[]).forEach(p=>r.q+=p[1]-(p[5]||0))});return r};
 /* Revenue per dish (or f(dish, item)) between two days, to see what grew. */
 const flow=(docs,a,b,f)=>{const B=book(docs),m=new Map();each(docs,a,b,(d,k,x)=>(x.p||[]).forEach(p=>{const it=d.items[p[0]];if(!it)return;const id=f(B.of(it),it);m.set(id,(m.get(id)||0)+p[2])}));return m};

 /* ---------- «Свой отчёт»: any rows against any columns ----------
    Cells are [revenue, amount, receipts]. A day of a document has no receipt list, so only what stands in it can be crossed. */
 const ROWS={cat:['Категории','rev q'],item:['Товары','rev q'],size:['Товары и размеры','rev q'],cup:['Стаканы','q rev'],opt:['Добавки','q rev'],hour:['Часы','rev q n avg'],who:['Продавцы','rev q n avg'],pay:['Способы оплаты','rev n']};
 const COLS={d:'по дням',w:'по неделям',m:'по месяцам',wd:'по дням недели',who:'по продавцам',no:'только итог'};
 const VALS={rev:'Выручка',q:'Количество',n:'Чеки',avg:'Средний чек'};
 /* Views the shops ask for most: [name, rows, columns, value, turned]. */
 const VIEWS=[['Стаканы по дням','cup','d','q',1],['Выручка по часам','hour','d','rev',0],['Добавки по дням','opt','d','q',0],['Оплаты по дням','pay','d','rev',1],['Кто что продал','cat','who','rev',0],['Товары по дням','item','d','q',0]];
 const WD=['вс','пн','вт','ср','чт','пт','сб'],WDL=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],MON=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
 const dm=k=>k.slice(8)+'.'+k.slice(5,7),dw=k=>WD[noon(k).getDay()]+', '+dm(k),monday=k=>plus(k,-((noon(k).getDay()+6)%7));
 function cube(docs,a,b,row,col,cut){const B=book(docs),rows=new Map(),cols=new Map(),all=[0,0,0],days=new Set();
  const place={d:k=>[k,dw(k)],w:k=>{const m=monday(k);return[m,'с '+dm(m)]},m:k=>[k.slice(0,7),MON[k.slice(5,7)-1]+' '+k.slice(0,4)],wd:k=>{const w=(noon(k).getDay()+6)%7;return[String(w),WDL[w]]},no:()=>['','Итого']}[col];
  each(docs,a,b,(d,k,x)=>{days.add(k);const C=(id,n)=>{const c=at(cols,id,()=>({id,n,ord:id,days:new Set(),c:new Map(),t:[0,0,0]}));c.days.add(k);return c},c0=place&&C(...place(k));
   const add=(id,n,ord,v,c=c0)=>{const r=at(rows,id,()=>({id,n,ord,c:new Map(),t:[0,0,0]})),z=at(r.c,c.id,()=>[0,0,0]);c.c.set(id,z);for(let i=0;i<3;i++){z[i]+=v[i];r.t[i]+=v[i];c.t[i]+=v[i];all[i]+=v[i]}};
   if(col==='who')(x.c||[]).forEach(([w,g,q,r])=>{const n=x.s[w]&&x.s[w][0]||'—';add(d.cats[g],d.cats[g],null,[r,q,0],C(n,n))});
   else if(row==='opt')(x.o||[]).forEach(([i,q,r])=>add(d.opts[i],d.opts[i],null,[r,q,0]));
   else if(row==='hour')(x.h||[]).forEach(([h,n,r,q])=>add(h,String(h).padStart(2,'0')+':00',(h-cut+24)%24,[r,q,n]));
   else if(row==='who')(x.s||[]).forEach(([n,c,r,q])=>add(n,n,null,[r,q,c]));
   else if(row==='pay')(x.m||[]).forEach(([n,s,c])=>add(n,n,null,[s,0,c]));
   else(x.p||[]).forEach(([i,q,r,,,ret])=>{const it=d.items[i];if(!it)return;const [id,n,g]=B.of(it),v=[r,q-(ret||0),0];
    if(row==='cat')add(g||'Прочее',g||'Прочее',null,v);else if(row==='item')add(id,n,null,v);else if(row==='size')add(id+'|'+it[2],n+(it[3]?' '+it[3]:''),null,v);else if(it[3])add(it[3],it[3],parseInt(it[3])||0,v)})});
  return{rows:[...rows.values()],cols:[...cols.values()].sort((x,y)=>x.ord<y.ord?-1:1),all,days:days.size}}

 /* ---------- ABC / XYZ ----------
    ABC: dishes in order of revenue (amount, profit); those that make the first 80% are A, up to 95% B, the rest C.
    XYZ: how evenly a dish sells: spread of its weekly sums (four full weeks or more), else of its daily sums, against the average. Only closed days count. */
 const LIM={A:.8,B:.95},EVEN={w:[.25,.5],d:[.5,1]};
 function abc(rows,f){const L=rows.filter(r=>f(r)>0).sort((x,y)=>f(y)-f(x)),t=L.reduce((a,r)=>a+f(r),0),o=new Map();let s=0;L.forEach(r=>{o.set(r,s<t*LIM.A?'A':s<t*LIM.B?'B':'C');s+=f(r)});return r=>o.get(r)||'C'}
 function steps(a,b,open){const n=span(a,b);if(b<a)return{by:'d',list:[]};if(n>=28){const w=[];for(let e=b;span(a,e)>=7;e=plus(e,-7))w.unshift(Array.from({length:7},(_,i)=>plus(e,i-6)));return{by:'w',list:w.filter(x=>x.some(k=>open.has(k)))}}
  const d=[];for(let k=a;k<=b;k=plus(k,1))if(open.has(k))d.push([k]);return{by:'d',list:d}}
 function vary(r,st){const v=st.list.map(p=>p.reduce((a,k)=>a+(r.d.get(k)||0),0)),n=v.length;if(n<4)return null;const m=v.reduce((a,x)=>a+x,0)/n;return m>0?Math.sqrt(v.reduce((a,x)=>a+(x-m)*(x-m),0)/n)/m:null}
 const evenOf=(cv,by)=>cv==null?'':cv<=EVEN[by][0]?'X':cv<=EVEN[by][1]?'Y':'Z';
 function advice(r){if(r.pr!=null&&r.pr<0)return'Продаётся в минус: проверьте цену и техкарту';
  if(r.fc!=null&&r.fc>.45&&r.Q!=='C')return'Берут часто, прибыль мала: поднять цену или удешевить состав';
  if(r.R==='A')return r.V==='Z'?'Важный, но продаётся рывками: следите за запасом':'Главный товар: всегда держать в наличии';
  if(r.Q==='C'&&(r.G==='A'||r.G==='B'))return'Выгодный, но берут редко: предлагать гостям';
  if(r.R==='C'&&r.Q==='C'&&r.V==='Z')return'Почти не берут: нужен ли он в меню?';
  if(r.R==='B')return'Можно продвигать: совет бариста, место на экране';return'Оставить как есть'}

 /* ---------- Screen: what all pages share ---------- */
 const PER=[['t','Сегодня'],['y','Вчера'],['7','7 дней'],['30','30 дней'],['m0','Этот месяц'],['m1','Прошлый месяц'],['own','Свои даты']];
 const TABS=[['items','Товары'],['cats','Категории'],['opts','Добавки'],['days','По дням'],['who','Продавцы'],['pays','Оплаты'],['own','Свой отчёт'],['abc','ABC / XYZ'],['none','Не продаётся']];
 const BAD='var(--bad,var(--out,#ff5a4f))';
 /* Narrow places: a phone, or a page with a menu beside it. */
 const SMALL='.nrp input[type=search]{max-width:none}.nrp-l{min-width:21px;height:22px;border-radius:7px;font-size:12px;margin-right:2px}.nrp-row label{width:100%;justify-content:space-between}.nrp-row label select{flex:0 1 72%}.nrp-k>:nth-last-child(5):first-child,.nrp-k>:nth-last-child(3):first-child{grid-column:1/-1}.nrp-long{display:none}.nrp .nw{display:none}.nrp-only{display:block}.nrp td,.nrp th{padding-left:8px!important;padding-right:8px!important}.nrp table{font-size:14px!important}.nrp-k{grid-template-columns:repeat(2,minmax(0,1fr))}.nrp-pl,.nrp-ax{margin-left:46px}.nrp-own th:first-child,.nrp-own td:first-child{max-width:140px}.nrp-det>td>table td{padding:6px 0!important}';
 const css=`.nrp{font-variant-numeric:tabular-nums;container:nrp/inline-size}.nrp button{font:inherit;cursor:pointer}
.nrp-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.nrp-ab{display:inline-flex;align-items:center;gap:8px;min-width:0}.nrp-ab>span{color:var(--mute)}.nrp-ab input{min-width:0;flex:0 1 auto}
.nrp-c{min-height:40px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--mute);font-weight:600;font-size:14px;white-space:nowrap}
.nrp-c:hover{color:var(--ink)}.nrp-c.on{border-color:var(--acc);color:var(--ink);background:color-mix(in srgb,var(--acc) 16%,var(--card))}
.nrp button:focus-visible,.nrp input:focus-visible,.nrp select:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.nrp input,.nrp select{height:40px;width:auto;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;font-size:14px;padding:0 10px}
.nrp input[type=search]{flex:1 1 200px;max-width:340px}
.nrp-row label{display:inline-flex;align-items:center;gap:8px;margin:0;font-size:14px;color:var(--mute)}
.nrp-src{font-size:13px;color:var(--mute);margin:0 0 12px}.nrp-src button{border:0;background:none;color:var(--acc);font-weight:600;min-height:32px;padding:0 6px}
.nrp-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(168px,1fr));gap:10px;margin:0 0 8px}.nrp-k+.nrp-note{margin:0 0 12px;max-width:none}
.nrp-k div{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}
.nrp-k small{display:block;color:var(--mute);font-size:13px}.nrp-k>*{container-type:inline-size}.nrp-k b{display:block;font-size:clamp(14px,10.3cqi,21px);letter-spacing:-.01em;margin-top:2px;white-space:nowrap}
.nrp-k span{display:block;font-size:12.5px;color:var(--mute);margin-top:2px}
.nrp-bar{display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--line);margin:4px 0 14px}.nrp-bar>.nrp-c{flex:none;min-height:34px;padding:0 12px}
.nrp-tabs{display:flex;gap:2px;overflow-x:auto;flex:1 1 auto;margin-bottom:-1px;scrollbar-width:none}
.nrp-tabs button{flex:none;border:0;border-bottom:2px solid transparent;background:none;color:var(--mute);font-weight:600;font-size:15px;padding:0 13px;min-height:44px;white-space:nowrap;border-radius:0}
.nrp-tabs button.on{color:var(--ink);border-color:var(--acc)}@container nrp (max-width:1000px){.nrp-tabs button{padding:0 9px;font-size:14.5px}}
.nrp-card{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow-x:auto}
.nrp table{width:100%;border-collapse:collapse;font-size:14.5px}
.nrp th{font-size:12.5px;font-weight:500;color:var(--mute);text-align:left;padding:4px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
.nrp th button{border:0;background:none;color:inherit;padding:0;min-height:36px;white-space:nowrap}.nrp th button:hover,.nrp th.on button{color:var(--ink)}
.nrp td{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}.nrp tbody tr:last-child td{border-bottom:0}
.nrp .nr{text-align:right;white-space:nowrap}.nrp tfoot td{border-top:1px solid var(--line);border-bottom:0;font-weight:700}
.nrp-s{display:block;font-size:12.5px;color:var(--mute);font-weight:400}.nrp-only{display:none}
.nrp-sh{display:grid;grid-template-columns:minmax(40px,90px) 46px;gap:8px;align-items:center;justify-content:end}.nrp-sh i{display:block;height:8px;border-radius:0 4px 4px 0;background:var(--acc);min-width:2px}
.nrp-note{font-size:13px;color:var(--mute);margin:10px 0 0;max-width:820px}
.nrp-empty{border:1px dashed var(--line);border-radius:14px;padding:26px;color:var(--mute);text-align:center}
.nrp-busy{opacity:.45}
.nrp-l{display:inline-grid;place-items:center;min-width:26px;height:26px;border-radius:8px;font-weight:700;font-size:13px;border:1px solid var(--line);margin-right:3px}
.nrp-l.A,.nrp-l.X{background:var(--acc);border-color:var(--acc);color:var(--on,#0b0b0c)}.nrp-l.B,.nrp-l.Y{border-color:var(--acc);color:var(--ink)}.nrp-l.C,.nrp-l.Z{color:var(--mute)}
.nrp-abc{display:flex;flex-wrap:wrap;gap:8px 28px;align-items:center;margin:0 0 14px}.nrp-abc .nrp-note{flex:1 1 300px;margin:0}
.nrp-mx{display:grid;grid-template-columns:auto repeat(3,minmax(84px,1fr));gap:6px;flex:1 1 440px;max-width:560px;align-items:center}
.nrp-mx span{font-size:12.5px;color:var(--mute);text-align:center}.nrp-mx button{min-height:54px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-weight:700;font-size:17px}
.nrp-mx button small{display:block;font-size:12px;font-weight:500;color:var(--mute)}.nrp-mx button.on{border-color:var(--acc);background:color-mix(in srgb,var(--acc) 16%,var(--card))}
.nrp-ch{padding:14px;margin-bottom:12px;overflow:visible}.nrp-ch h4{margin:0 0 12px;font-size:15px;font-weight:600}.nrp-ch h4 span{font-weight:400;font-size:13px;color:var(--mute);margin-left:8px;white-space:nowrap}
.nrp-pl{position:relative;height:180px;margin-left:58px;border-bottom:1px solid var(--line)}
.nrp-pl .g{position:absolute;left:0;right:0;border-top:1px solid var(--line)}.nrp-pl .g em{position:absolute;right:100%;top:-9px;padding-right:8px;font-style:normal;font-size:12px;color:var(--mute);white-space:nowrap}
.nrp-pl .av{position:absolute;left:0;right:0;border-top:1.5px dashed var(--mute);pointer-events:none}
.nrp-bs{position:absolute;inset:0;display:flex;align-items:flex-end;gap:2px}.nrp-bs button{flex:1;height:100%;min-height:0;display:flex;align-items:flex-end;justify-content:center;border:0;background:none;padding:0}
.nrp-bs i{display:block;width:100%;max-width:24px;background:var(--acc);border-radius:4px 4px 0 0;opacity:.85}.nrp-bs button:hover i,.nrp-bs button:focus-visible i{opacity:1}.nrp-bs i.f,.nrp-lg i.f{background:color-mix(in srgb,var(--acc) 20%,var(--card));box-shadow:inset 0 0 0 1.5px var(--acc)}
.nrp-lg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--mute);margin:-6px 0 14px}.nrp-lg i{display:inline-block;width:12px;height:12px;border-radius:3px;background:var(--acc);margin-right:6px;vertical-align:-1px}
.nrp-ln{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.nrp-ln path{fill:none;stroke:var(--acc);stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}.nrp-ls{gap:0}.nrp-ls button{position:relative}.nrp-ls i{position:absolute;left:50%;width:10px;height:10px;margin:0 0 -5px -5px;border-radius:50%;opacity:0;box-shadow:0 0 0 2px var(--card)}
.nrp-ax{display:flex;gap:2px;margin-left:58px;font-size:12px;color:var(--mute);height:20px;align-items:end}.nrp-ax span{flex:1;text-align:center;white-space:nowrap;overflow:visible;width:0;display:flex;justify-content:center}
.nrp-tip{position:absolute;z-index:4;pointer-events:none;background:var(--ink);color:var(--card);border-radius:10px;padding:7px 10px;font-size:12.5px;white-space:nowrap;transform:translate(-50%,-100%);display:none}.nrp-tip b{display:block;font-size:14px}
.nrp-own th:first-child,.nrp-own td:first-child{position:sticky;left:0;background:var(--card);z-index:1;border-right:1px solid var(--line);max-width:260px}.nrp-own td.nr{padding:9px 8px}.nrp-own.nat td:first-child{white-space:nowrap}.nrp-own .z{color:var(--mute);opacity:.6}
.nrp-tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;border:1px solid var(--line);color:var(--mute);white-space:nowrap}.nrp-tag.bad{border-color:${BAD};color:${BAD}}
.nrp-ck{cursor:pointer}.nrp-ck:hover td{background:color-mix(in srgb,var(--acc) 7%,var(--card))}.nrp-ck button:not(.nrp-c){border:0;background:none;color:inherit;padding:0;font-weight:700;text-align:left;min-height:0}.nrp-ck.on td{border-bottom-color:transparent}
.nrp-ck .t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.nrp-det>td{padding:0 10px 14px}.nrp-det table{max-width:640px;font-size:14px}.nrp-det td td{padding:6px 0}.nrp-det td td.nr{padding-left:12px}.nrp-neg{color:${BAD}}
@media(max-width:760px){${SMALL}}@container nrp (max-width:700px){${SMALL}}@container nrp (max-width:1030px){.nrp .nx{display:none}}
@container nrp (min-width:860px) and (max-width:1040px){.nrp-k>*{padding:10px}}
@container nrp (max-width:859px){.nrp .ny,.nrp-log .nw,.nrp-sh>:first-child{display:none}.nrp-log .nrp-only{display:block}.nrp-sh{grid-template-columns:46px}}
@container nrp (min-width:701px) and (max-width:859px){.nrp-k:has(>:nth-child(5)){grid-template-columns:repeat(6,1fr)}.nrp-k:has(>:nth-child(5))>*{grid-column:span 2}.nrp-k:has(>:nth-child(5))>:nth-child(n+4){grid-column:span 3}}`;
 /* Every page gets an element of its own, so nothing of the page before it stays behind. */
 let styled=false;const box=root=>{if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}const el=document.createElement('div');el.className='nrp';root.replaceChildren(el);return el};
 const why=e=>{const t=String(e&&e.message||e);return/fetch|network|internet/i.test(t)?'Нет связи с интернетом':t};
 /* A page that can sign in to the cloud offers it where nothing can be shown without it. */
 const signIn=opt=>opt.login&&window.NC&&(!NC.place||NC.state==='signin')?'<br><button class="nrp-c on" data-in="1" style="margin-top:12px">Войти в облако</button>':'';
 const dayEnd=opt=>(typeof opt.cut==='function'?opt.cut():opt.cut)??5,kasa=d=>String(d).replace(/^kasa-/,'Касса ');
 function range(st,today){const m=noon(today);switch(st.per){case't':return[today,today];case'y':return[plus(today,-1),plus(today,-1)];case'7':return[plus(today,-6),today];case'30':return[plus(today,-29),today];
  case'm1':return[key(new Date(m.getFullYear(),m.getMonth()-1,1,12)),key(new Date(m.getFullYear(),m.getMonth(),0,12))];
  case'own':{const a=st.a||today,b=st.b||today;return a<=b?[a,b]:[b,a]}default:return[today.slice(0,8)+'01',today]}}
 /* What to compare with. Today is not over yet, so both sides use closed days only. */
 function before(st,a,b,today){const e=b>=today?plus(today,-1):b;if(st.per==='t'||e<a)return null;
  if(st.per==='y')return{b:e,pa:plus(a,-7),pb:plus(e,-7),l:'к тому же дню неделю назад'};
  if(st.per==='m0'||st.per==='m1'){const d=noon(a),pa=key(new Date(d.getFullYear(),d.getMonth()-1,1,12)),end=key(new Date(d.getFullYear(),d.getMonth(),0,12)),x=plus(pa,span(a,e)-1);return{b:e,pa,pb:st.per==='m1'||x>end?end:x,l:st.per==='m1'?'к месяцу раньше':'к тем же дням прошлого месяца'}}
  const n=span(a,e);return{b:e,pa:plus(a,-n),pb:plus(a,-1),l:n===1?'к предыдущему дню':`к предыдущим ${n} дн.`}}
 const days=(a,b)=>a===b?dw(a):`${dm(a)} – ${dm(b)}`;
 const clock=t=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const period=(st,a,b,t)=>`<div class="nrp-row" role="group" aria-label="Период">${PER.map(([k,n])=>`<button class="nrp-c ${st.per===k?'on':''}" data-per="${k}" aria-pressed="${st.per===k}">${n}</button>`).join('')}${st.per==='own'?`<span class="nrp-ab"><input type="date" data-f="a" aria-label="С даты" value="${a}" max="${t}"><span>по</span><input type="date" data-f="b" aria-label="По дату" value="${b}" max="${t}"></span>`:''}</div>`;
 /* Clicks and changes of the period row. true = other dates, load again. */
 const setPer=(st,p,t)=>{if(p==='own'&&st.per!=='own')[st.a,st.b]=range(st,t);st.per=p};
 const setDate=(st,f,v,t)=>{if(!v)return false;const [a,b]=range(st,t);st.a=f==='a'?v:a;st.b=f==='b'?v:b;if(st.a>st.b)st.a=st.b=v;return true};
 /* Draws again without losing the place in the search field, the focused button or the sideways scroll (of the table only while it is the same one). */
 function paint(el,html,same){const f=document.activeElement,k=f&&el.contains(f)?Object.entries(f.dataset)[0]:null,pos=k&&k[1]==='q'?f.selectionStart:0,side=()=>[...el.querySelectorAll('.nrp-tabs,.nrp-card')],keep=el.same===same,x=side().map(e=>e.scrollLeft);el.same=same;el.innerHTML=html;
  side().forEach((e,i)=>{if(x[i]&&(keep||e.className==='nrp-tabs'))e.scrollLeft=x[i]});
  const on=el.querySelector('.nrp-tabs .on');if(on){const t=on.parentElement,p=on.getBoundingClientRect(),q=t.getBoundingClientRect();if(p.left<q.left||p.right>q.right)t.scrollLeft+=p.left-q.left-(p.left<q.left?20:Math.max(0,q.width-p.width-20))}
  if(k){const n=[...el.querySelectorAll(`[data-${k[0]}]`)].find(e=>e.dataset[k[0]]===k[1]);if(n){n.focus({preventScroll:true});if(k[1]==='q')n.setSelectionRange(pos,pos)}}}

 /* pcs: which columns are shares (0.19 = 19%). */
 const sheet=({head,rows,pcs=[]})=>{const R=rows.map(r=>r.map(v=>typeof v==='number'&&!isFinite(v)?null:v)),ws=XLSX.utils.aoa_to_sheet([head,...R]);ws['!cols']=head.map((h,i)=>({wch:Math.min(46,Math.max(String(h).length,...R.slice(0,300).map(r=>String(r[i]??'').length))+2)}));
  pcs.forEach((p,c)=>{if(p)R.forEach((r,i)=>{const x=ws[XLSX.utils.encode_cell({r:i+1,c})];if(x&&x.t==='n')x.z='0.0%'})});return ws};
 const fileOf=name=>'Nero '+name.replace(/[\\/:*?"<>|]+/g,' ').trim();
 /* Several tables into one workbook, a sheet for each: [[name of the sheet, {head, rows, pcs}]]. */
 function xlsAll(name,L){const wb=XLSX.utils.book_new();L.forEach(([n,t])=>XLSX.utils.book_append_sheet(wb,sheet(t),n.slice(0,31)));XLSX.writeFile(wb,fileOf(name)+'.xlsx')}
 function xls(name,{head,rows,pcs=[]}){const file=fileOf(name);if(window.XLSX)return xlsAll(name,[['Отчёт',{head,rows,pcs}]]);
  const q=(v,i)=>typeof v==='number'?pcs[i]?(v*100).toFixed(1).replace('.',',')+'%':String(v).replace('.',','):'"'+String(v??'').replace(/"/g,'""')+'"',u=URL.createObjectURL(new Blob(['\ufeff'+[head,...rows].map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');
  l.href=u;l.download=file+'.csv';document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}

 /* A table from its columns: h heading, v value (sorting, Excel), t html, o other value to sort by, r number, w not on narrow screens: 1 on phones, 2 below 1030 px, 3 below 860 px, e Excel only, d sorted by it at first
    ('up' / 'down'), s cell style.
    p a share (percent in Excel). All rows go to st.out for Excel, the first `max` of them on the screen.
    det: rows that open under a tap (st.open): id(row), html(row). */
 const W=c=>['','nw ','nx ','ny '][c.w||0];
 function table(st,all,rows,name,foot,cls='',max=1e9,det=null){const cols=all.filter(c=>!c.e),s=cols.find(c=>c.h===st.sort)||cols.find(c=>c.d)||cols[0],dir=cols.some(c=>c.h===st.sort)?st.dir:s.d==='up'?1:s.r||s.d==='down'?-1:1,by=s.o||s.v;
  const cmp=(x,y)=>{const p=by(x),q=by(y);if(p==null||p==='')return q==null||q===''?0:1;if(q==null||q==='')return-1;return(typeof p==='string'?p.localeCompare(String(q),'ru'):p-q)*dir};
  const list=rows.slice().sort(cmp);st.out={name,head:all.map(c=>c.h),pcs:all.map(c=>!!c.p),rows:list.map(r=>all.map(c=>{const v=c.v(r);return typeof v==='number'?Math.round(v*1000)/1000:v}))};
  return`<div class="nrp-card ${cls}"><table><thead><tr>${cols.map(c=>`<th class="${c.r?'nr ':''}${W(c)}${c===s?'on':''}"${c===s?` aria-sort="${dir<0?'descending':'ascending'}"`:''}><button data-sort="${esc(c.h)}">${esc(c.h)}${c===s?dir<0?' ↓':' ↑':''}</button></th>`).join('')}</tr></thead>
   <tbody>${list.slice(0,max).map(r=>{const id=det&&String(det.id(r)),on=!!det&&st.open===id;return`<tr${det?` class="nrp-ck ${on?'on':''}" data-ck="${esc(id)}"`:''}>${cols.map((c,i)=>`<td class="${c.r?'nr ':''}${W(c)}"${c.s?` style="${c.s(r)}"`:''}>${det&&!i?`<button aria-expanded="${on}">${c.t?c.t(r):esc(c.v(r))}</button>`:c.t?c.t(r):esc(c.v(r))}</td>`).join('')}</tr>${on?`<tr class="nrp-det"><td colspan="${cols.length}">${det.html(r)}</td></tr>`:''}`}).join('')||`<tr><td colspan="${cols.length}" style="text-align:center;color:var(--mute);padding:26px">Ничего не найдено</td></tr>`}</tbody>
   ${foot&&list.length?`<tfoot><tr>${cols.map(c=>`<td class="${c.r?'nr ':''}${W(c)}">${foot[c.h]??''}</td>`).join('')}</tr></tfoot>`:''}</table></div>`}
 const sortBy=(st,b)=>{const th=b.parentNode;if(st.sort===b.dataset.sort)st.dir=-st.dir;else{st.dir=th.classList.contains('on')?(b.textContent.includes('↓')?1:-1):th.classList.contains('nr')?-1:1;st.sort=b.dataset.sort}};
 const share=(v,t,max)=>`<span class="nrp-sh"><span><i style="width:${max>0?Math.max(0,v/max*100):0}%"></i></span><span>${pc(t?v/t:0,t&&v/t<.1?1:0)}</span></span>`;
 const sm=v=>num(Math.round(v)),dash=v=>v==null?'<span style="color:var(--mute)">—</span>':sm(v);
 const change=d=>d==null?'<span style="color:var(--mute)">—</span>':d===Infinity?'новый':Math.abs(d)<.005?'0%':`<span${d<0?' class="nrp-neg"':''}>${d>0?'▲ +':'▼ −'}${pc(Math.abs(d),Math.abs(d)<.1?1:0)}</span>`;

 /* A round number just above the highest bar, in three or four steps. */
 function scale(max){const p=Math.pow(10,Math.floor(Math.log10(max||1))),s=[.25,.5,1,2,2.5].map(x=>x*p).find(x=>max/x<=4)||p*2.5;return{top:Math.ceil(max/s)*s,s}}
 /* The same between two edges that are not zero: for a rate. */
 const scale2=(a,b)=>{const s=scale(Math.max(b-a,b*.004)).s,lo=Math.floor(a/s)*s;return{lo,top:Math.max(Math.ceil(b/s)*s,lo+s),s}};
 /* Columns over time. P: [{l: whole name (tooltip), s: name on the axis, v: height, t: the value in words, d: more words, c: 'f' = hollow, expected and not yet real}], o: {title, sub, top, step, fmt(v) → on the axis, line: a dashed line at this value, w: width in px, leg: [[class, name]]}.
    tips(el) shows the words over a column that is pointed at or focused. */
 function bars(P,o){const g=[],ev=Math.ceil(P.length/(o.w<560?5:10));for(let v=o.step;v<=o.top*1.0001;v+=o.step)g.push(v);
  return`<div class="nrp-card nrp-ch"><h4>${o.title}${o.sub?` <span>${o.sub}</span>`:''}</h4>${o.leg?`<div class="nrp-lg">${o.leg.map(([c,n])=>`<span><i class="${c}"></i>${n}</span>`).join('')}</div>`:''}<div class="nrp-pl">${g.map(v=>`<div class="g" style="bottom:${v/o.top*100}%"><em>${o.fmt(v)}</em></div>`).join('')}
    <div class="nrp-bs">${P.map((p,i)=>`<button data-b="${i}" data-t="${esc(p.t)}" data-l="${esc(`${p.l} · ${p.d}`)}" aria-label="${esc(`${p.l}: ${p.t}, ${p.d}`)}"><i class="${p.c||''}" style="height:${Math.max(p.v>0?1:0,Math.min(1,p.v/o.top)*100)}%"></i></button>`).join('')}</div>
    ${o.line>0&&o.line<=o.top?`<div class="av" style="bottom:${o.line/o.top*100}%"></div>`:''}<div class="nrp-tip"></div></div><div class="nrp-ax">${P.map((p,i)=>`<span>${i%ev===0?p.s:''}</span>`).join('')}</div></div>`}
 /* A line over time, for values that are never near zero: the axis runs from o.lo to o.top. The rest as in bars(). */
 function line(P,o){const g=[],ev=Math.ceil(P.length/(o.w<560?5:10)),y=v=>(v-o.lo)/(o.top-o.lo)*100;for(let v=o.lo+o.step;v<=o.top*1.0001;v+=o.step)g.push(v);
  return`<div class="nrp-card nrp-ch"><h4>${o.title}${o.sub?` <span>${o.sub}</span>`:''}</h4><div class="nrp-pl">${g.map(v=>`<div class="g" style="bottom:${y(v)}%"><em>${o.fmt(v)}</em></div>`).join('')}<svg class="nrp-ln" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${P.map((p,i)=>`${i?'L':'M'}${((i+.5)/P.length*100).toFixed(3)} ${(100-y(p.v)).toFixed(3)}`).join('')}"/></svg>
    <div class="nrp-bs nrp-ls">${P.map((p,i)=>`<button data-b="${i}" data-t="${esc(p.t)}" data-l="${esc(`${p.l} · ${p.d}`)}" aria-label="${esc(`${p.l}: ${p.t}, ${p.d}`)}"><i style="bottom:${y(p.v)}%"></i></button>`).join('')}</div><div class="nrp-tip"></div></div><div class="nrp-ax">${P.map((p,i)=>`<span>${i%ev===0?p.s:''}</span>`).join('')}</div></div>`}
 function tips(el){const tip=b=>{const T=b?b.closest('.nrp-pl').querySelector('.nrp-tip'):null;el.querySelectorAll('.nrp-tip').forEach(x=>{if(x!==T)x.style.display='none'});if(!T)return;T.textContent='';const s=document.createElement('b');s.textContent=b.dataset.t;T.append(s,b.dataset.l);T.style.display='block';
   const p=T.parentNode.getBoundingClientRect(),r=b.getBoundingClientRect(),i=b.firstElementChild.getBoundingClientRect(),w=T.offsetWidth/2;T.style.left=Math.min(p.width-w,Math.max(w-50,r.left-p.left+r.width/2))+'px';T.style.top=Math.max(8,i.top-p.top)-8+'px'};
  el.onpointerover=e=>tip(e.target.closest('[data-b]'));el.onpointerleave=()=>tip(null);el.addEventListener('focusin',e=>tip(e.target.closest('[data-b]')))}
 const short=n=>n>=1e6?num(n/1e6,n%1e6?1:0)+' млн':n>=1e3?num(n/1e3)+' тыс':num(n);

 /* ---------- The report ----------
    opt: state (kept by the page between redraws), tab, cut (business day's end when no document says it), cost(id, size) → planned cost price now, login() asks for the cloud sign-in,
    none: what to say when the kasa sent nothing, load(a, b) → documents from elsewhere, file: false = no Excel button. */
 function mount(root,opt={}){const el=box(root);
  const st=Object.assign(opt.state||{},{per:'m0',a:'',b:'',tab:'items',q:'',cat:'',kasa:'',bySize:false,sort:'',dir:-1,m:'rev',box:'',row:'cup',col:'d',val:'q',turn:true,...(opt.state||{})});
  if(opt.tab&&opt.tab!==st.tab)Object.assign(st,{tab:opt.tab,sort:'',box:'',q:''});
  let L=st.data||null,busy=false,err='',seq=0;
  const cut=()=>L&&L.docs.length&&L.docs.at(-1).cut!=null?L.docs.at(-1).cut:dayEnd(opt),today=()=>NR.bdayKey(Date.now(),cut());
  async function get(force){const t=today(),[a,b]=range(st,t),c=before(st,a,b,t),lo=c&&c.pa<a?c.pa:a;
   if(!force&&L&&L.lo<=lo&&L.hi>=b&&Date.now()-L.got<60000){draw();return}
   const my=++seq;busy=true;err='';draw();try{const r=await(opt.load||load)(lo,b);if(my!==seq)return;L=st.data={...r,lo,hi:b,got:Date.now()}}catch(e){if(my!==seq)return;err=why(e)}busy=false;draw()}
  const find=r=>(!st.q||(r.n+' '+(r.sl||'')).toLowerCase().includes(st.q.toLowerCase()))&&(!st.cat||r.cat===st.cat);
  /* E: {docs, a, b, t: today, c: what to compare with (only when enough days are there)} */
  const V={
   items(R,E){const all=[...R.items.values()],id=st.bySize?r=>r.id+'|'+r.size:r=>r.id,rows=(st.bySize?all:join(all,id)).filter(r=>r.q||r.rev),T=rows.reduce((a,r)=>a+r.rev,0),show=rows.filter(find),mx=Math.max(0,...show.map(r=>r.rev)),S=show.reduce((a,r)=>({q:a.q+r.q,rev:a.rev+r.rev,cost:a.cost+(r.full?r.cost:0),pr:a.pr+(r.pr||0),kr:a.kr+(r.full?r.rev:0),full:a.full&&r.full}),{q:0,rev:0,cost:0,pr:0,kr:0,full:true});
    if(E.c){const f=st.bySize?([i],it)=>i+'|'+it[2]:([i])=>i,X=flow(E.docs,E.a,E.c.b,f),Y=flow(E.docs,E.c.pa,E.c.pb,f);rows.forEach(r=>{const x=X.get(id(r))||0,y=Y.get(id(r))||0;r.ch=y>0?x/y-1:x>0?Infinity:null})}
    return table(st,[{h:'Товар',v:r=>r.n+(r.sl?' '+r.sl:''),t:r=>`<b>${esc(r.n)}</b>${r.sl?' '+esc(r.sl):''}<span class="nrp-s">${esc(r.cat)}</span>`},{h:'Категория',e:1,v:r=>r.cat},{h:'Кол-во',r:1,v:r=>r.q,t:r=>num(r.q)},{h:'Выручка',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},
     ...(E.c?[{h:'Изменение',r:1,w:1,p:1,o:r=>r.ch,v:r=>r.ch===Infinity?'новый':r.ch,t:r=>change(r.ch)}]:[]),{h:'Доля',r:1,w:1,p:1,v:r=>T?r.rev/T:0,t:r=>share(r.rev,T,mx)},{h:'Средняя цена',r:1,w:2,v:r=>r.q>0?r.rev/r.q:null,t:r=>dash(r.q>0?r.rev/r.q:null)},{h:'Себестоимость',r:1,w:1,v:r=>r.full?r.cost:null,t:r=>dash(r.full?r.cost:null)},{h:'Прибыль',r:1,w:1,v:r=>r.pr,t:r=>dash(r.pr)},{h:'Фудкост',r:1,w:1,p:1,v:r=>r.fc,t:r=>r.fc==null?dash(null):pc(r.fc)}],
     show,'Товары',{'Товар':`Итого: ${show.length}`,'Кол-во':num(S.q),'Выручка':sm(S.rev),'Себестоимость':S.kr?(S.full?'':'≈ ')+sm(S.cost):'—','Прибыль':S.kr?(S.full?'':'≈ ')+sm(S.pr):'—','Фудкост':S.kr?pc(S.cost/S.kr):'—'})
     +`<p class="nrp-note">Выручка после скидок и возвратов${R.svc?', без сервисного сбора ('+so(R.svc)+')':''}.${E.c?` Изменение выручки ${E.c.l}.`:''} Себестоимость берётся по техкарте в день продажи${opt.cost?', а если её тогда не было, по сегодняшней':''}. Прочерк: в техкарте есть товар без цены.</p>`},
   cats(R,E){const rows=join([...R.items.values()],y=>y.cat).filter(r=>r.q||r.rev),T=rows.reduce((a,r)=>a+r.rev,0),mx=Math.max(0,...rows.map(r=>r.rev));
    if(E.c){const f=([,,g])=>g||'Прочее',X=flow(E.docs,E.a,E.c.b,f),Y=flow(E.docs,E.c.pa,E.c.pb,f);rows.forEach(r=>{const x=X.get(r.cat)||0,y=Y.get(r.cat)||0;r.ch=y>0?x/y-1:x>0?Infinity:null})}
    return table(st,[{h:'Категория',v:r=>r.cat,t:r=>`<b>${esc(r.cat)}</b>`},{h:'Кол-во',r:1,v:r=>r.q,t:r=>num(r.q)},{h:'Выручка',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},...(E.c?[{h:'Изменение',r:1,w:1,p:1,o:r=>r.ch,v:r=>r.ch===Infinity?'новая':r.ch,t:r=>change(r.ch)}]:[]),{h:'Доля',r:1,p:1,v:r=>T?r.rev/T:0,t:r=>share(r.rev,T,mx)},{h:'Себестоимость',r:1,w:1,v:r=>r.full?r.cost:null,t:r=>dash(r.full?r.cost:null)},{h:'Прибыль',r:1,w:1,v:r=>r.pr,t:r=>dash(r.pr)},{h:'Фудкост',r:1,w:1,p:1,v:r=>r.fc,t:r=>r.fc==null?dash(null):pc(r.fc)}],
     rows,'Категории',{'Категория':'Итого','Кол-во':num(rows.reduce((a,r)=>a+r.q,0)),'Выручка':sm(T)})+`<p class="nrp-note">${E.c?`Изменение выручки ${E.c.l}. `:''}Прочерк: в категории есть товар, у которого себестоимость не известна.</p>`},
   opts(R){const rows=[...R.opts.values()].filter(r=>r.q||r.rev).filter(r=>!st.q||r.n.toLowerCase().includes(st.q.toLowerCase())),T=rows.reduce((a,r)=>a+r.rev,0),mx=Math.max(0,...rows.map(r=>r.rev));
    return rows.length||st.q?table(st,[{h:'Добавка',v:r=>r.n,t:r=>`<b>${esc(r.n)}</b>`},{h:'Кол-во',r:1,v:r=>r.q,t:r=>num(r.q)},{h:'Выручка',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},{h:'Доля',r:1,w:1,p:1,v:r=>T?r.rev/T:0,t:r=>share(r.rev,T,mx)}],rows,'Добавки',{'Добавка':'Итого','Кол-во':num(rows.reduce((a,r)=>a+r.q,0)),'Выручка':sm(T)})
     +'<p class="nrp-note">Платные добавки к напиткам: сиропы, другое молоко, порция эспрессо. Эти деньги уже входят в выручку самих напитков.</p>':'<div class="nrp-empty">Платных добавок за эти дни не продавали.</div>'},
   days(R,{t}){const rows=[...R.days.values()].sort((x,y)=>x.k<y.k?-1:1);
    return chart(rows,t)+table(st,[{h:'День',v:r=>r.k,d:1,t:r=>`<b>${dw(r.k)}</b>`},{h:'Чеков',r:1,v:r=>r.n,t:r=>num(r.n)},{h:'Выручка',r:1,v:r=>r.rev,t:r=>sm(r.rev)},{h:'Средний чек',r:1,v:r=>r.n?r.rev/r.n:null,t:r=>dash(r.n?r.rev/r.n:null)},{h:'Товаров в чеке',r:1,w:1,v:r=>r.n?r.q/r.n:null,t:r=>r.n?num(r.q/r.n,2):'—'},{h:'Скидки',r:1,w:1,v:r=>r.disc,t:r=>r.disc?sm(r.disc):'—'},{h:'Возвраты',r:1,w:1,v:r=>r.rr,t:r=>r.rr?sm(r.rr):'—'}],
     rows,'По дням',{'День':`Дней: ${rows.length}`,'Чеков':num(R.n),'Выручка':sm(R.rev),'Средний чек':R.n?sm(R.rev/R.n):'','Товаров в чеке':R.n?num(R.q/R.n,2):'','Скидки':sm(R.disc),'Возвраты':sm(R.rr)})},
   who(R){const rows=[...R.who.values()],T=rows.reduce((a,r)=>a+r.rev,0),mx=Math.max(0,...rows.map(r=>r.rev));
    return table(st,[{h:'Продавец',v:r=>r.n,t:r=>`<b>${esc(r.n)}</b>`},{h:'Чеков',r:1,v:r=>r.c,t:r=>num(r.c)},{h:'Выручка',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},{h:'Доля',r:1,w:1,p:1,v:r=>T?r.rev/T:0,t:r=>share(r.rev,T,mx)},{h:'Средний чек',r:1,v:r=>r.c?r.rev/r.c:null,t:r=>dash(r.c?r.rev/r.c:null)},{h:'Товаров в чеке',r:1,w:1,v:r=>r.c?r.q/r.c:null,t:r=>r.c?num(r.q/r.c,2):'—'}],rows,'Продавцы')
     +'<p class="nrp-note">Что именно продал каждый: «Свой отчёт» → «Кто что продал».</p>'},
   pays(R){const rows=[...R.pays.values()].filter(r=>r.rev||r.c),T=rows.reduce((a,r)=>a+r.rev,0),mx=Math.max(0,...rows.map(r=>r.rev));
    return table(st,[{h:'Способ оплаты',v:r=>r.n,t:r=>`<b>${esc(r.n)}</b>`},{h:'Чеков',r:1,v:r=>r.c,t:r=>num(r.c)},{h:'Сумма',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},{h:'Доля',r:1,w:1,p:1,v:r=>T?r.rev/T:0,t:r=>share(r.rev,T,mx)}],rows,'Оплаты',{'Способ оплаты':'Итого','Сумма':sm(T)})
     +'<p class="nrp-note">Сумма за вычетом возвратов. С ней удобно сверять выписку банка, Click и Payme; по дням: «Свой отчёт» → «Оплаты по дням».</p>'},
   own(R,E){const can=ROWS[st.row][1].split(' ');if(!can.includes(st.val))st.val=can[0];const C=cube(E.docs,E.a,E.b,st.row,st.col,cut()),v=st.val,wd=st.col==='wd'&&v!=='avg',one=st.col==='no';
    const val=(z,n=1)=>!z?0:v==='avg'?z[2]?z[0]/z[2]:0:z[v==='rev'?0:v==='q'?1:2]/n,per=c=>wd?c.days.size:1,ent=C.rows.slice().sort((x,y)=>x.ord!=null?x.ord-y.ord:y.t[0]-x.t[0]||y.t[1]-x.t[1]),MAX=60,f=x=>x?num(Math.round(x*10)/10,x%1&&v==='q'&&wd?1:0):'<span class="z">·</span>';
    const view=VIEWS.findIndex(x=>x[1]===st.row&&x[2]===st.col&&x[3]===v&&!!x[4]===!!st.turn),big=Math.max(0,...C.rows.flatMap(r=>C.cols.map(c=>val(r.c.get(c.id),per(c))))),tint=x=>x>0&&!one?`background:color-mix(in srgb,var(--acc) ${Math.round(x/big*30)}%,transparent)`:'',sumH=wd?'В среднем за день':'Итого',sumN=wd?C.days:1;
    const cols=st.turn?ent.slice(0,MAX):C.cols,rows=st.turn?C.cols:ent.filter(r=>!st.q||r.n.toLowerCase().includes(st.q.toLowerCase())),name=st.turn?COLS[st.col]:ROWS[st.row][0],first={d:'День',w:'Неделя',m:'Месяц',wd:'День недели',who:'Продавец',no:''}[st.col],nat=st.turn||ent.some(r=>r.ord!=null);
    const cell=(r,c)=>st.turn?val(c.c.get(r.id),per(r)):val(r.c.get(c.id),per(c)),tot=r=>val(r.t,st.turn?per(r):sumN),H=st.turn?first:ROWS[st.row][0];
    const pick=(k,l,o)=>`<label>${l}<select data-f="${k}" aria-label="${l}">${o.map(([x,n])=>`<option value="${x}" ${st[k]===x?'selected':''}>${n}</option>`).join('')}</select></label>`;
    const foot={[H]:wd&&st.turn?'В среднем за день':'Итого',[sumH]:f(val(C.all,sumN))};if(st.turn)cols.forEach(c=>foot[c.n]=f(val(c.t,sumN)));else if(!one)cols.forEach(c=>foot[c.n]=f(val(c.t,per(c))));
    return`<div class="nrp-row" role="group" aria-label="Готовые отчёты">${VIEWS.map((x,i)=>`<button class="nrp-c ${i===view?'on':''}" data-view="${i}" aria-pressed="${i===view}">${x[0]}</button>`).join('')}</div>
     <div class="nrp-row">${pick('row','Строки',Object.entries(ROWS).map(([k,x])=>[k,x[0]]))}${pick('col','Столбцы',Object.entries(COLS))}${pick('val','Показать',can.map(k=>[k,VALS[k]]))}${one?'':`<button class="nrp-c ${st.turn?'on':''}" data-turn="1" aria-pressed="${st.turn}">Поменять местами</button>`}${E.tools}</div>
     ${table(st,[{h:H,d:nat?'up':0,v:r=>r.n,o:r=>nat?r.ord:r.n,t:r=>`<b>${esc(r.n)}</b>`},...(one?[]:cols.map(c=>({h:c.n,r:1,v:r=>Math.round(cell(r,c)*10)/10,t:r=>f(cell(r,c)),s:r=>tint(cell(r,c))}))),{h:sumH,r:1,d:nat?0:1,v:r=>Math.round(tot(r)*10)/10,t:r=>`<b>${f(tot(r))}</b>`}],rows,`${ROWS[st.row][0]} ${COLS[st.col]}`,foot,'nrp-own'+(nat?' nat':''))}
     <p class="nrp-note">${VALS[v]}${v==='rev'||v==='avg'?', сум':''}${wd?', в среднем за один такой день недели':''}. Чем ярче клетка, тем больше число.${st.row==='cup'?' Стаканы считаются по размеру напитка.':''}${st.turn&&ent.length>MAX?` Показаны первые ${MAX} столбцов из ${ent.length}.`:''}${st.row==='pay'&&v==='n'?' Чек, оплаченный двумя способами, стоит в обоих.':''}</p>`},
   abc(R,{a,b,t,tools}){const e=b>=t?plus(t,-1):b,S=steps(a,e,R.days),rows=join([...R.items.values()],y=>y.id).filter(r=>r.q>0&&r.rev>0),fR=abc(rows,r=>r.rev),fQ=abc(rows,r=>r.q),fG=abc(rows,r=>r.pr||0),T=rows.reduce((x,r)=>x+r.rev,0);
    rows.forEach(r=>{r.R=fR(r);r.Q=fQ(r);r.G=r.pr==null?'':fG(r);r.cv=vary(r,S);r.V=evenOf(r.cv,S.by);r.tip=advice(r)});
    const val=r=>st.m==='q'?r.Q:st.m==='pr'?r.G:r.R,box=(x,y)=>rows.filter(r=>val(r)===x&&r.V===y),lt=x=>x?`<span class="nrp-l ${x}">${x}</span>`:'<span class="nrp-l">·</span>',xyzOk=S.list.length>=4;
    const show=rows.filter(r=>find(r)&&(!st.box||val(r)+r.V===st.box||val(r)===st.box));
    const about=`A: товары, которые дают первые 80% ${st.m==='q'?'количества':st.m==='pr'?'прибыли':'выручки'}, B: следующие 15%, C: последние 5%. Три буквы в списке: по выручке, по количеству, по прибыли.${xyzOk?`<br><br>X, Y, Z: насколько ровно товар продаётся ${S.by==='w'?'от недели к неделе':'день ото дня'}. X: колебания до ${EVEN[S.by][0]*100}%, Y: до ${EVEN[S.by][1]*100}%, Z: больше. Сегодняшний день не считается.<br><br>Нажмите на клетку, чтобы увидеть её товары.`:' Для XYZ нужно хотя бы 4 закрытых дня: выберите период длиннее.'}`;
    return`<div class="nrp-row" role="group" aria-label="Показатель">${[['rev','По выручке'],['q','По количеству'],['pr','По прибыли']].map(([k,n])=>`<button class="nrp-c ${st.m===k?'on':''}" data-m="${k}" aria-pressed="${st.m===k}">${n}</button>`).join('')}${xyzOk?'':['A','B','C'].map(x=>`<button class="nrp-c ${st.box===x?'on':''}" data-box="${x}" aria-pressed="${st.box===x}">${x}: ${rows.filter(r=>val(r)===x).length}</button>`).join('')}${tools}</div>
     <div class="nrp-abc">${xyzOk?`<div class="nrp-mx"><span></span>${[['X','ровно'],['Y','по-разному'],['Z','рывками']].map(([k,n])=>`<span>${k} · ${n}</span>`).join('')}${['A','B','C'].map(x=>`<span>${x}</span>${['X','Y','Z'].map(y=>{const c=box(x,y);return`<button class="${st.box===x+y?'on':''}" data-box="${x+y}" aria-pressed="${st.box===x+y}">${c.length}<small>${T?pc(c.reduce((s,r)=>s+r.rev,0)/T):'0%'} выручки</small></button>`}).join('')}`).join('')}</div>`:''}<p class="nrp-note">${about}</p></div>
     ${table(st,[{h:'Товар',v:r=>r.n,t:r=>`<b>${esc(r.n)}</b><span class="nrp-s">${esc(r.cat)}</span><span class="nrp-s nrp-only">${esc(r.tip)}</span>`},{h:'Выручка',r:1,d:1,v:r=>r.rev,t:r=>sm(r.rev)},{h:'Кол-во',r:1,w:1,v:r=>r.q,t:r=>num(r.q)},{h:'Прибыль',r:1,w:1,v:r=>r.pr,t:r=>dash(r.pr)},
      {h:'ABC',v:r=>r.R+r.Q+(r.G||'-'),t:r=>`<span style="white-space:nowrap">${lt(r.R)+lt(r.Q)+lt(r.G)}</span>`},{h:'XYZ',v:r=>r.V,t:r=>lt(r.V)},{h:'Колебания',r:1,w:3,p:1,v:r=>r.cv,t:r=>r.cv==null?dash(null):pc(r.cv)},{h:'Совет',w:1,v:r=>r.tip}],show,'ABC XYZ')}`},
   none(R,{docs,a,b}){const sold=new Map();R.items.forEach(y=>sold.set(y.id,(sold.get(y.id)||0)+y.q));const seen=new Map(),B=book(docs);each(docs,'','9',(d,k,x)=>(x.p||[]).forEach(p=>{if(p[1]>0&&d.items[p[0]]){const id=B.of(d.items[p[0]])[0];if(!(seen.get(id)>k))seen.set(id,k)}}));
    const rows=R.menu.map(([id,n,cat])=>({id,n,cat:cat||'Прочее',q:sold.get(id)||0,last:seen.get(id)||''})).filter(r=>r.q<=2).filter(find),zero=rows.filter(r=>r.q<=0).length;
    return(span(a,b)<7?'<p class="nrp-note" style="margin:0 0 12px">За короткий период сюда попадает почти всё меню. Лучше выбрать 30 дней.</p>':'')+table(st,[{h:'Товар',v:r=>r.n,t:r=>`<b>${esc(r.n)}</b><span class="nrp-s nrp-only">${esc(r.cat)}</span>`},{h:'Категория',w:1,v:r=>r.cat},{h:'Продано',r:1,d:'up',v:r=>r.q,t:r=>r.q>0?num(r.q):'ни разу'},{h:'Последняя продажа',r:1,v:r=>r.last,t:r=>r.last?dm(r.last)+'.'+r.last.slice(0,4):'—'}],rows,'Не продаётся')
     +`<p class="nrp-note">Товары, которые есть в меню кассы, но за эти дни не проданы ни разу (${zero}) или проданы 1–2 раза (${rows.length-zero}).</p>`}};
  /* Revenue per day; long periods are drawn by week. The table below carries every number. */
  function chart(rows,t){if(rows.length<2)return'';let P=rows.map(r=>({l:dw(r.k)+(r.k===t?', день ещё идёт':''),s:dm(r.k),rev:r.rev,n:r.n,open:r.k===t}));
   if(rows.length>62){const w=new Map();rows.forEach(r=>{const m=monday(r.k),x=at(w,m,()=>({l:'неделя с '+dm(m),s:dm(m),rev:0,n:0}));x.rev+=r.rev;x.n+=r.n});P=[...w.values()]}
   const max=Math.max(...P.map(p=>p.rev),1),{top,s}=scale(max),full=P.filter(p=>!p.open),avg=full.reduce((x,p)=>x+p.rev,0)/full.length;
   return bars(P.map(p=>({l:p.l,s:p.s,v:p.rev,t:so(p.rev),d:`чеков ${num(p.n)} · средний ${p.n?so(p.rev/p.n):'—'}`})),{title:'Выручка '+(rows.length>62?'по неделям':'по дням'),sub:'в среднем '+so(avg),top,step:s,fmt:short,line:avg,w:el.clientWidth})}
  function draw(){const t=today(),[a,b]=range(st,t);st.out=null;
   const sets=L?[...new Map(L.docs.slice().sort((x,y)=>(y.at||0)-(x.at||0)).map(d=>[d.set,d.kasa||d.set])).entries()].filter(x=>x[0]):[];if(st.kasa&&!sets.some(x=>x[0]===st.kasa))st.kasa='';
   const src=L&&L.any?`<p class="nrp-src">${days(a,b)} · ${L.local?L.local===true?'касса в этом браузере':L.local:`данные кассы на ${clock(L.at)}`}${busy?' · загружаем…':'<button data-re="1">Обновить</button>'}${err?` · <span class="nrp-neg">${esc(err)}</span>`:''}</p>`:'';
   const pick=sets.length>1?`<div class="nrp-row" role="group" aria-label="Касса">${[['','Все кассы'],...sets].map(([k,n])=>`<button class="nrp-c ${st.kasa===k?'on':''}" data-kasa="${esc(k)}">${esc(kasa(n))}</button>`).join('')}<span class="nrp-s">За один и тот же день берётся касса, где чеков больше.</span></div>`:'';
   let body='';
   if(!L)body=`<div class="nrp-empty">${err?esc(err)+(signIn(opt)||'<br><button class="nrp-c" data-re="1" style="margin-top:12px">Повторить</button>'):'Загружаем продажи…'}</div>`;
   else if(!L.any)body=`<div class="nrp-empty">${opt.none||'Касса ещё не присылает отчёт. Обновите Nero на главной кассе и войдите в «Облако».'}${signIn(opt)}</div>`;
   else{const docs=sets.length<2?L.docs:st.kasa?L.docs.filter(d=>d.set===st.kasa):uniq(L.docs),R=sum(docs,a,b,opt.cost),c=before(st,a,b,t);
    if(!R.n&&!R.rn)body=`<div class="nrp-empty">За эти дни продаж нет.${L.first&&ym(b)<L.first?` Первые данные: ${MON[+L.first.slice(2)-1]} 20${L.first.slice(0,2)}.`:''}</div>`;
    else{const X=c&&total(docs,a,c.b),Y=c&&total(docs,c.pa,c.pb),ok=X&&Y&&Y.n>0&&Y.d>=X.d*.8,dl=(x,y)=>{if(!ok||!(y>0))return'';const d=x/y-1;return`<span>${Math.abs(d)<.005?'столько же':`${d>0?'▲ +':'▼ −'}${pc(Math.abs(d),Math.abs(d)<.1?1:0)}`}</span>`},kn=R.rev>0?R.cov/Math.max(1,R.rev-R.svc):0,gp=R.rev-R.cost;
     const cats=[...new Set([...R.items.values()].map(r=>r.cat))].sort((x,y)=>x.localeCompare(y,'ru'));if(st.cat&&!cats.includes(st.cat)&&st.tab!=='none')st.cat='';
     const find=['items','abc','none','opts'].includes(st.tab)||st.tab==='own'&&!st.turn,tools=find?`<input type="search" data-f="q" placeholder="Поиск" aria-label="Поиск" value="${esc(st.q)}">${['opts','own'].includes(st.tab)?'':`<select data-f="cat" aria-label="Категория"><option value="">Все категории</option>${(st.tab==='none'?[...new Set(R.menu.map(m=>m[2]||'Прочее'))].sort((x,y)=>x.localeCompare(y,'ru')):cats).map(x=>`<option ${st.cat===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`}${st.tab==='items'?`<button class="nrp-c ${st.bySize?'on':''}" data-size="1" aria-pressed="${st.bySize}">По размерам</button>`:''}`:'',part=(V[st.tab]||V.items)(R,{docs,a,b,t,c:ok?c:null,tools});
     body=`<div class="nrp-k"><div><small>Выручка</small><b>${so(R.rev)}</b>${dl(X&&X.rev,Y&&Y.rev)}</div><div><small>Чеки</small><b>${num(R.n)}</b>${dl(X&&X.n,Y&&Y.n)}</div><div><small>Средний чек</small><b>${R.n?so(R.rev/R.n):'—'}</b>${dl(X&&X.n?X.rev/X.n:0,Y&&Y.n?Y.rev/Y.n:0)}</div><div><small>Товаров в чеке</small><b>${R.n?num(R.q/R.n,2):'—'}</b>${dl(X&&X.n?X.q/X.n:0,Y&&Y.n?Y.q/Y.n:0)}</div>
      <div><small>Валовая прибыль</small><b>${kn>.5?so(gp):'—'}</b><span>${kn>.995?`${pc(R.rev?gp/R.rev:0)} выручки`:kn>.01?`себестоимость известна для ${pc(kn)} продаж`:'себестоимость не известна'}</span></div></div>
     <p class="nrp-note">${[ok?`▲▼ ${c.l}`:'',`скидки ${so(R.disc)}`,R.rn?`возвраты ${num(R.rn)} на ${so(R.rr)}`:'возвратов нет'].filter(Boolean).join(' · ')}</p>
     <div class="nrp-bar"><div class="nrp-tabs" role="tablist">${TABS.map(([k,n])=>`<button role="tab" class="${st.tab===k?'on':''}" data-tab="${k}" aria-selected="${st.tab===k}">${n}</button>`).join('')}</div>${st.out&&opt.file!==false?'<button class="nrp-c" data-xls="1"><span class="nrp-long">Скачать </span>Excel</button>':''}</div>
     ${tools&&!['own','abc'].includes(st.tab)?`<div class="nrp-row">${tools}</div>`:''}${part}`}}
   paint(el,period(st,a,b,t)+src+pick+`<div class="${busy&&L?'nrp-busy':''}">${body}</div>`,[st.tab,st.row,st.col,st.turn].join())}
  tips(el);
  el.onclick=e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset;
   if(d.per){setPer(st,d.per,today());st.box='';return get()}if(d.re)return get(true);if(d.in)return opt.login();if(d.kasa!==undefined){st.kasa=d.kasa;return draw()}
   if(d.tab){Object.assign(st,{tab:d.tab,sort:'',box:''});if(opt.on)opt.on(d.tab);return draw()}
   if(d.sort!==undefined){sortBy(st,b);return draw()}if(d.view){const x=VIEWS[d.view];Object.assign(st,{row:x[1],col:x[2],val:x[3],turn:!!x[4],sort:'',q:''});return draw()}if(d.turn){st.turn=!st.turn;st.sort='';return draw()}
   if(d.size){st.bySize=!st.bySize;return draw()}if(d.m){st.m=d.m;st.box='';return draw()}if(d.box){st.box=st.box===d.box?'':d.box;return draw()}
   if(d.xls&&st.out){const [a,z]=range(st,today());xls(`${st.out.name} ${a}${a===z?'':' - '+z}`,st.out)}};
  el.oninput=e=>{if(e.target.dataset.f==='q'){st.q=e.target.value;draw()}};
  el.onchange=e=>{const f=e.target.dataset.f,v=e.target.value;if(f==='cat'){st.cat=v;draw()}if(f==='a'||f==='b'){if(setDate(st,f,v,today()))get()}
   /* What each person sold is counted per category only. */
   if(f==='row'||f==='col'||f==='val'){st[f]=v;st.sort='';if(f==='col'&&v==='who')st.row='cat';if(f==='row'&&v!=='cat'&&st.col==='who')st.col='d';draw()}};
  get();return{reload:()=>get(true),state:st}}

 /* ---------- Single records: receipts and the journal ----------
    From the events in the cloud (every kasa of the branch), else from the kasa of this browser. Newest first. */
 const starts=(k,cut)=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,cut).getTime()};
 /* The cloud's log keeps the names of its day. Somebody who has got another name on the kasa since then is shown under the new one. */
 let alias=null;
 async function names(){if(!alias||Date.now()-alias.at>300000){const r=await NC.getDoc('main').catch(()=>null);alias={at:Date.now(),m:new Map(Object.entries(r&&r.data&&r.data.names||{}))}}return alias.m}
 const renamed=(x,m)=>{for(const k of ['by','cashier','ok','doneBy'])if(m.has(x[k]))x[k]=m.get(x[k]);if(x.disc&&m.has(x.disc.ok))x.disc={...x.disc,ok:m.get(x.disc.ok)};return x};
 async function records(kinds,list,a,b,cut){const t0=starts(a,cut),t1=starts(plus(b,1),cut);
  if(window.NC&&NC.place){const L=await NC.events(kinds,t0,t1);if(!L)throw new Error(NC.error||'Нет связи с облаком');const m=await names();return Object.assign(L.map(r=>renamed({...r.payload,dev:r.device,rid:r.client_id},m)),{more:L.more})}
  let T=null;try{T=JSON.parse(localStorage.getItem('cfl-pos')||'null')}catch(e){}if(!T||!Array.isArray(T[list]))return null;if(window.NST)T=await NST.hydrate({...T},400,[list]);
  return T[list].filter(x=>x.ts>=t0&&x.ts<t1).map((x,i)=>({...x,dev:'',rid:list+i+':'+x.ts})).reverse()}
 /* Page of single records: period, loading, search, Excel. P: {kinds, list, none, body(rows, st) → html, click(dataset, st) → true when it changed something} */
 function pane(root,opt,def,P){const el=box(root),st=Object.assign(opt.state||{},{per:'t',a:'',b:'',q:'',kasa:'',sort:'',dir:-1,lim:200,...def,...(opt.state||{})});let busy=false,err='',seq=0;const cut=()=>dayEnd(opt),today=()=>NR.bdayKey(Date.now(),cut());
  async function get(force){const [a,b]=range(st,today()),D=st.data;if(!force&&D&&D.a===a&&D.b===b&&Date.now()-D.got<60000){draw();return}
   const my=++seq;busy=true;err='';if(D&&(D.a!==a||D.b!==b))st.data=null;draw();try{const L=await(opt.records?opt.records(starts(a,cut()),starts(plus(b,1),cut())):records(P.kinds,P.list,a,b,cut())),now=P.now?await P.now():null;if(my!==seq)return;st.data={a,b,L,now,got:Date.now()};st.lim=200}catch(e){if(my!==seq)return;err=why(e)}busy=false;draw()}
  function draw(){const t=today(),[a,b]=range(st,t),D=st.data;st.out=null;let body;
   if(!D)body=`<div class="nrp-empty">${err?esc(err)+(signIn(opt)||'<br><button class="nrp-c" data-re="1" style="margin-top:12px">Повторить</button>'):'Загружаем…'}</div>`;
   else if(!D.L)body=`<div class="nrp-empty">Нет данных кассы. Войдите в облако или откройте страницу на компьютере, где стоит касса.${signIn(opt)}</div>`;
   else{const devs=[...new Set(D.L.map(x=>x.dev).filter(Boolean))].sort();if(st.kasa&&!devs.includes(st.kasa))st.kasa='';
    body=(devs.length>1?`<div class="nrp-row" role="group" aria-label="Касса">${['',...devs].map(k=>`<button class="nrp-c ${st.kasa===k?'on':''}" data-kasa="${esc(k)}">${esc(k?kasa(k):'Все кассы')}</button>`).join('')}</div>`:'')+(D.L.length||D.now?P.body(st.kasa?D.L.filter(x=>x.dev===st.kasa):D.L,st):`<div class="nrp-empty">${P.none}</div>`)+(D.L.more?`<p class="nrp-note">Показаны последние ${num(D.L.length)} записей. Чтобы увидеть остальные, выберите период короче.</p>`:'')}
   paint(el,period(st,a,b,t)+`<p class="nrp-src">${days(a,b)}${D&&D.L?` · загружено ${clock(D.got)}`:''}${busy?' · загружаем…':'<button data-re="1">Обновить</button>'}${err&&D?` · <span class="nrp-neg">${esc(err)}</span>`:''}</p><div class="${busy&&D?'nrp-busy':''}">${body}</div>`,'')}
  el.onclick=e=>{const r=e.target.closest('[data-ck]');if(r&&!e.target.closest('.nrp-det')){st.open=st.open===r.dataset.ck?'':r.dataset.ck;return draw()}const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset;
   if(d.per){setPer(st,d.per,today());return get()}if(d.re)return get(true);if(d.in)return opt.login();if(d.kasa!==undefined){st.kasa=d.kasa;return draw()}if(d.more){st.lim+=300;return draw()}if(d.sort!==undefined){sortBy(st,b);return draw()}
   if(d.xls){const o=d.xls==='2'?st.out2:st.out,[a,z]=range(st,today());if(o)xls(`${o.name} ${a}${a===z?'':' - '+z}`,o);return}if(P.click&&P.click(d,st)){st.lim=200;draw()}};
  el.oninput=e=>{if(e.target.dataset.f==='q'){st.q=e.target.value;draw()}};
  el.onchange=e=>{const f=e.target.dataset.f,v=e.target.value;if(f==='a'||f==='b'){if(setDate(st,f,v,today()))get()}else if(f&&f!=='q'){st[f]=v;draw()}};
  get();return{reload:()=>get(true),state:st}}
 const paid=s=>s.parts&&s.parts.length?s.parts:[{m:s.m||'—',a:s.total}],hm=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),when=(st,t)=>st.data.a===st.data.b?hm(t):dm(key(t))+' '+hm(t);
 const pickList=(st,f,all,L)=>`<select data-f="${f}" aria-label="${all}"><option value="">${all}</option>${[...new Set(L)].sort((x,y)=>String(x).localeCompare(String(y),'ru')).map(x=>`<option value="${esc(x)}" ${st[f]===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`;

 /* «Чеки»: opt.risks(sale) → names of the risk marks. */
 function checks(el,opt={}){return pane(el,opt,{pay:'',who:'',risk:false,open:''},{kinds:['sale','refund'],list:'sales',none:'За эти дни чеков нет.',click:(d,st)=>d.risk?(st.risk=!st.risk,true):false,body(L,st){
  const back=new Map();L.forEach(s=>{if(s.refund){const k=s.dev+'|'+s.refundOf;back.set(k,(back.get(k)||0)-s.total)}});
  const marks=s=>NR.risks({...s,ref:0}).filter(k=>k!=='refund'),risky=L.filter(s=>s.refund||marks(s).length),q=st.q.trim().toLowerCase();
  const rows=L.filter(s=>(!st.pay||paid(s).some(p=>p.m===st.pay))&&(!st.who||s.by===st.who)&&(!st.risk||s.refund||marks(s).length)&&(!q||String(s.no)===q.replace(/^№/,'')||(s.lines||[]).some(l=>(l.n+' '+(l.desc||'')).toLowerCase().includes(q))||(String(s.name||'')+' '+(s.tb||'')).toLowerCase().includes(q)));
  const sale=rows.filter(s=>!s.refund),rf=rows.filter(s=>s.refund),rev=rows.reduce((a,s)=>a+s.total,0),dis=sale.reduce((a,s)=>a+(s.disc&&+s.disc.a||0),0),what=s=>(s.lines||[]).map(l=>`${l.q}× ${l.n}${l.desc?' ('+l.desc+')':''}`).join(', '),pay=s=>paid(s).map(p=>paid(s).length>1?`${p.m} ${num(p.a)}`:p.m).join(' + ');
  st.out={name:'Чеки',head:['Чек','Дата','Время','Продавец','Оплата','Состав','Скидка','Сумма','Возврат по чеку','Причина','Касса'],rows:rows.map(s=>[s.no,key(s.ts),hm(s.ts),s.by||'',pay(s),what(s),s.disc&&+s.disc.a||0,s.total,s.refund?s.refundOf:'',s.refund?[s.reason,s.comment].filter(Boolean).join(': '):'',s.dev])};
  /* One row per dish of a receipt: enough to build any table in Excel. */
  st.out2={name:'Строки чеков',head:['Чек','Дата','Время','Час','Продавец','Оплата','Товар','Состав','Кол-во','Цена','Сумма до скидки','Скидка чека, %','Возврат','Касса'],rows:rows.flatMap(s=>(s.lines||[]).map(l=>[s.no,key(s.ts),hm(s.ts),new Date(s.ts).getHours(),s.by||'',pay(s),l.n,l.desc||'',(s.refund?-1:1)*l.q,l.p,(s.refund?-1:1)*l.p*l.q,s.disc?+s.disc.pct||0:0,s.refund?'да':'',s.dev]))};
  const more=s=>`<tr class="nrp-det"><td colspan="5"><table>${(s.lines||[]).map(l=>`<tr><td>${l.q}× <b>${esc(l.n)}</b>${l.desc?`<span class="nrp-s">${esc(l.desc)}</span>`:''}</td><td class="nr">${so(l.p*l.q)}</td></tr>`).join('')}
   ${s.disc?`<tr><td>Скидка: ${esc(s.disc.n)}${s.disc.pct?` −${s.disc.pct}%`:''}${s.disc.ok&&s.disc.ok!==s.by?` · подтвердил ${esc(s.disc.ok)}`:''}</td><td class="nr">−${so(s.disc.a)}</td></tr>`:''}${s.svc?`<tr><td>Сервисный сбор</td><td class="nr">+${so(s.svc)}</td></tr>`:''}
   ${paid(s).map(p=>`<tr><td>${esc(p.m)}</td><td class="nr">${so(p.a)}</td></tr>`).join('')}${s.change?`<tr><td>Сдача</td><td class="nr">${so(s.change)}</td></tr>`:''}<tr><td><b>Итого</b></td><td class="nr"><b>${so(s.total)}</b></td></tr></table>
   <p class="nrp-note">${[s.refund?`Возврат по чеку №${s.refundOf}${s.reason?': '+s.reason:''}${s.comment?' («'+s.comment+'»)':''}`:'',s.shift!=null?'Смена №'+s.shift:'',s.type,s.tb||'',s.cc,s.name?'Имя: '+s.name:'',s.cashier&&s.cashier!==s.by?'За кассой: '+s.cashier:'',s.doneBy?'Оформил: '+s.doneBy:'',s.ok&&s.ok!==s.by?'Подтвердил: '+s.ok:'',kasa(s.dev)].filter(Boolean).map(esc).join(' · ')}</p></td></tr>`;
  return`<div class="nrp-k"><div><small>Выручка</small><b>${so(rev)}</b></div><div><small>Чеки</small><b>${num(sale.length)}</b></div><div><small>Средний чек</small><b>${sale.length?so(sale.reduce((a,s)=>a+s.total,0)/sale.length):'—'}</b></div><div><small>Возвраты</small><b>${rf.length?so(-rf.reduce((a,s)=>a+s.total,0)):'0'}</b>${rf.length?`<span>${num(rf.length)} шт.</span>`:''}</div><div><small>Скидки</small><b>${dis?so(dis):'0'}</b></div></div>
   <div class="nrp-row"><input type="search" data-f="q" placeholder="Номер чека, товар или имя" aria-label="Поиск" value="${esc(st.q)}">${pickList(st,'pay','Все оплаты',L.flatMap(s=>paid(s).map(p=>p.m)))}${pickList(st,'who','Все продавцы',L.map(s=>s.by||'—'))}<button class="nrp-c ${st.risk?'on':''}" data-risk="1" aria-pressed="${st.risk}">С риском: ${risky.length}</button><button class="nrp-c" data-xls="1">Excel: чеки</button><button class="nrp-c" data-xls="2">Excel: все строки</button></div>
   <div class="nrp-card"><table><thead><tr><th>Чек</th><th>Состав</th><th class="nw">Продавец</th><th class="nw">Оплата</th><th class="nr">Сумма</th></tr></thead><tbody>${rows.slice(0,st.lim).map(s=>{const on=st.open===s.rid,b=!s.refund&&back.get(s.dev+'|'+s.no);
    return`<tr class="nrp-ck ${on?'on':''}" data-ck="${esc(s.rid)}"><td><button aria-expanded="${on}">№${esc(s.no)}</button><span class="nrp-s" style="white-space:nowrap">${when(st,s.ts)}</span></td><td>${s.refund?'<span class="nrp-tag bad">возврат</span> ':''}${b?`<span class="nrp-tag bad">возвращено ${so(b)}</span> `:''}${marks(s).map(k=>`<span class="nrp-tag bad">${esc(NR.RISK[k]||k)}</span> `).join('')}<span class="t">${esc(what(s))}</span><span class="nrp-s nrp-only">${esc(s.by||'')} · ${esc(pay(s))}</span></td><td class="nw">${esc(s.by||'')}</td><td class="nw">${esc(pay(s))}</td><td class="nr ${s.total<0?'nrp-neg':''}"><b>${so(s.total)}</b></td></tr>${on?more(s):''}`}).join('')||'<tr><td colspan="5" style="text-align:center;color:var(--mute);padding:26px">Ничего не найдено</td></tr>'}</tbody></table></div>
   ${rows.length>st.lim?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-more="1">Показать ещё (${num(rows.length-st.lim)})</button></div>`:''}`}})}

 /* «Журнал действий»: everything the kasa writes down, by subject. */
 const SUBJ={del:['Удаления',['del_line','del_order']],money:['Деньги и чеки',['refund','join','disc','disc_off','cash_in','cash_out','drawer','reprint','exp_off','z_diff','shift_fix','open_diff']],people:['Смены и люди',['shift_open','shift_next','x','z','shift_cnt','shift_acc','clock_in','clock_out','plan','fine','pay','staff','rename','clock']],stock:['Склад и стоп-лист',['label','label_used','label_waste','stock','stock_waste','stock_diff','stock_off','stock_tr','supply','supply_got','stop_on','stop_off']]};
 function journal(el,opt={}){return pane(el,opt,{sub:'',red:false,who:''},{kinds:'log:%',list:'audit',none:'За эти дни записей нет.',click:(d,st)=>d.sub!==undefined?(st.sub=d.sub,true):d.red?(st.red=!st.red,true):false,body(L,st){
  const q=st.q.trim().toLowerCase(),text=a=>[a.order?'№'+a.order:'',a.item&&a.item!==a.by?a.item+(a.q>1?' × '+a.q:''):'',a.desc||'',a.items&&a.items.join?a.items.join(', '):'',a.n?a.n+(a.pct?' −'+a.pct+'%':''):'',/^del/.test(a.type)?(a.sent?'уже ушло на бар':'до бара'):'',a.reason?'«'+a.reason+(a.comment?': '+a.comment:'')+'»':a.comment||''].filter(Boolean).join(' · ');
  const of=st.sub?L.filter(a=>SUBJ[st.sub][1].includes(a.type)):L,rows=of.filter(a=>(!st.red||NR.EVR.includes(a.type))&&(!st.who||(a.by||'—')===st.who)&&(!q||(NR.EV[a.type]+' '+text(a)+' '+(a.by||'')).toLowerCase().includes(q))),del=L.filter(a=>/^del/.test(a.type)),bar=del.filter(a=>a.sent),pre=del.filter(a=>!a.sent),s=l=>l.reduce((x,a)=>x+(+a.sum||0),0);
  const body=table(st,[{h:'Когда',d:'down',o:a=>a.ts,v:a=>when(st,a.ts),t:a=>`<span style="white-space:nowrap">${when(st,a.ts)}</span>`},{h:'Что',v:a=>NR.EV[a.type]||a.type,t:a=>`<span class="nrp-tag ${NR.EVR.includes(a.type)?'bad':''}">${esc(NR.EV[a.type]||a.type)}</span><span class="nrp-only">${esc(text(a))}</span><span class="nrp-s nrp-only">${esc([a.by,a.ok&&a.ok!==a.by?'подтвердил '+a.ok:''].filter(Boolean).join(' · '))}</span>`},{h:'Подробности',w:1,v:text},{h:'Сумма',r:1,v:a=>a.sum||'',t:a=>a.sum?so(a.sum):''},{h:'Кто',w:1,v:a=>a.by||''},{h:'Подтвердил',w:1,v:a=>a.ok&&a.ok!==a.by?a.ok:''}],rows,'Журнал',null,'nrp-log',st.lim);
  /* Excel gets more columns than the screen. */
  st.out={name:'Журнал',head:['Дата','Время','Что','Подробности','Сумма','Кто','Подтвердил','Смена','Касса'],rows:rows.map(a=>[key(a.ts),hm(a.ts),NR.EV[a.type]||a.type,text(a),a.sum||'',a.by||'',a.ok&&a.ok!==a.by?a.ok:'',a.shift??'',a.dev])};
  return`<div class="nrp-row" role="group" aria-label="Тема">${[['','Всё',L.length],...Object.entries(SUBJ).map(([k,x])=>[k,x[0],L.filter(a=>x[1].includes(a.type)).length])].map(([k,n,c])=>`<button class="nrp-c ${st.sub===k?'on':''}" data-sub="${k}" aria-pressed="${st.sub===k}">${n}: ${c}</button>`).join('')}</div>
   ${st.sub==='del'?`<div class="nrp-k"><div><small>Удалено с бара</small><b>${so(s(bar))}</b><span>${num(bar.length)} раз: это уже готовили</span></div><div><small>Удалено до бара</small><b>${so(s(pre))}</b><span>${num(pre.length)} раз: заказ меняли</span></div></div>`:''}
   <div class="nrp-row"><input type="search" data-f="q" placeholder="Поиск" aria-label="Поиск" value="${esc(st.q)}">${pickList(st,'who','Все сотрудники',L.map(a=>a.by||'—'))}<button class="nrp-c ${st.red?'on':''}" data-red="1" aria-pressed="${st.red}">Только важное</button><button class="nrp-c" data-xls="1">Скачать Excel</button></div>${body}
   ${rows.length>st.lim?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-more="1">Показать ещё (${num(rows.length-st.lim)})</button></div>`:''}`}})}
 /* «Контроль сроков»: labels «Годен до» of the kasa («Маркировка»). What was used in time, used too late, thrown away and for how much.
    A record carries its label (lid, lts: when it was opened, exp, ln: name) since 0.4.51; older ones only name the good.
    opt: now() → {at, L:[[name, opened, good until, who]]}: what is open at this moment; records(t0, t1) → the kasa's own journal; file: false = no Excel. */
 const LBL={ok:'в срок',late:'после срока',exp:'выброшено: срок вышел',early:'выброшено раньше срока',over:'открыто, срок вышел',open:'открыто',old:'срок не записан'};
 const dt=t=>dm(key(t))+' '+hm(t),dur=ms=>{const m=Math.round(Math.abs(ms)/6e4);return m<60?m+' мин':m<2880?Math.round(m/60)+' ч':Math.round(m/1440)+' сут.'};
 function labels(el,opt={}){return pane(el,opt,{per:'7',v:'n',sub:'',who:''},{kinds:['log:label','log:label_used','log:label_waste'],list:'audit',now:opt.now,none:'За эти дни этикеток не печатали. Этикетки «Годен до» делают на кассе: «Ещё» → «Маркировка».',click:(d,st)=>d.v?(st.v=d.v,st.sort='',true):d.sub!==undefined?(st.sub=st.sub===d.sub?'':d.sub,st.v='l',true):false,body(L,st){
  const M=new Map(),now=Date.now();let z=0;L.filter(a=>/^label/.test(a.type)).sort((a,b)=>a.ts-b.ts).forEach(a=>{const k=a.lid?a.dev+'|'+a.lid:'x'+z++,o=M.get(k)||{n:a.ln||String(a.item||'').split(':')[0],t0:a.lts||0,exp:a.exp||0,who:'',old:!a.lid};if(a.type==='label'){o.t0=a.lts||a.ts;o.who=a.by||'';o.made=1}else{o.t1=a.ts;o.by=a.by||'';o.w=a.type==='label_waste';o.sum=+a.sum||0;const q=String(a.item||'').slice(o.n.length+2);o.q=q}M.set(k,o)});
  const R=[...M.values()];R.forEach(o=>o.k=o.t1?o.w?o.exp&&o.t1<o.exp?'early':o.exp?'exp':'early':o.exp&&o.t1>o.exp+6e5?'late':o.old?'old':'ok':o.old?'old':o.exp&&o.exp<now?'over':'open');
  const n=k=>R.filter(o=>o.k===k).length,end=n('ok')+n('late')+n('exp')+n('early'),bad=n('exp')+n('early'),sum=R.reduce((a,o)=>a+(o.w?o.sum:0),0),use=R.filter(o=>o.k==='ok'&&o.exp&&o.t0),part=o=>Math.max(0,(o.t1-o.t0)/(o.exp-o.t0)),avg=l=>l.length?l.reduce((a,o)=>a+part(o),0)/l.length:null;
  const T=st.data.now,open=T&&T.L.length?[...T.L].sort((a,b)=>(a[2]||9e15)-(b[2]||9e15)):[],openH=!T?'':open.length?`<div class="nrp-card" style="margin-bottom:14px"><table><thead><tr><th>Сейчас открыто: ${open.length}</th><th class="nw">Открыли</th><th>Годен до</th><th class="nr">Осталось</th></tr></thead><tbody>${open.slice(0,12).map(([a,t0,e,by])=>`<tr><td><b>${esc(a)}</b><span class="nrp-s">${esc(by||'')}</span></td><td class="nw">${dt(t0)}</td><td>${e?dt(e):'по упаковке'}</td><td class="nr ${e&&e<now?'nrp-neg':''}">${e?e<now?'срок вышел '+dur(now-e)+' назад':dur(e-now):''}</td></tr>`).join('')}</tbody></table></div>${T.at&&now-T.at>9e5?`<p class="nrp-note" style="margin-top:-6px">Так было на кассе в ${dt(T.at)}.</p>`:''}`:'<p class="nrp-note" style="margin:0 0 12px">Сейчас открытых этикеток нет.</p>';
  if(!R.length)return openH+`<div class="nrp-empty">За эти дни этикеток не печатали.</div>`;
  const by=f=>{const G=new Map();R.forEach(o=>{const k=f(o);if(!k)return;const g=G.get(k)||G.set(k,{n:k,L:[]}).get(k);g.L.push(o)});return[...G.values()].map(g=>{const c=k=>g.L.filter(o=>o.k===k).length;return{...g,made:g.L.filter(o=>o.made).length,ok:c('ok'),late:c('late'),w:c('exp')+c('early'),sum:g.L.reduce((a,o)=>a+(o.w?o.sum:0),0),avg:avg(g.L.filter(o=>o.k==='ok'&&o.exp&&o.t0))}})};
  const cols=h=>[{h,v:r=>r.n,t:r=>`<b>${esc(r.n)}</b>`},{h:'Открыли',r:1,w:1,d:'down',v:r=>r.made},{h:'В срок',r:1,v:r=>r.ok},{h:'Поздно',r:1,v:r=>r.late,t:r=>r.late?`<span class="nrp-neg">${r.late}</span>`:'0'},{h:'Выбросили',r:1,v:r=>r.w},{h:'На сумму',r:1,w:1,v:r=>r.sum||'',t:r=>r.sum?so(r.sum):''},{h:'Уходит за часть срока',r:1,w:2,p:1,v:r=>r.avg,t:r=>r.avg==null?dash(null):pc(r.avg)}];
  const rows=R.filter(o=>(!st.sub||(st.sub==='w'?o.w:o.k===st.sub))&&(!st.who||(o.by||o.who)===st.who)).sort((a,b)=>(b.t1||b.t0)-(a.t1||a.t0)),top=by(o=>o.n).filter(g=>g.w).sort((a,b)=>b.sum-a.sum||b.w-a.w)[0];
  const one=st.v==='l'?table(st,[{h:'Продукт',v:o=>o.n,t:o=>`<b>${esc(o.n)}</b>${o.q?`<span class="nrp-s">выбросили ${esc(o.q)}</span>`:''}`},{h:'Открыли',v:o=>o.t0||'',o:o=>o.t0||null,t:o=>o.t0?dt(o.t0)+(o.who?`<span class="nrp-s">${esc(o.who)}</span>`:''):'—'},{h:'Годен до',w:1,v:o=>o.exp?dt(o.exp):'',o:o=>o.exp||null},{h:'Закрыли',d:'down',o:o=>o.t1||9e15,v:o=>o.t1?dt(o.t1):'',t:o=>o.t1?dt(o.t1)+`<span class="nrp-s">${esc(o.by)}</span>`:'—'},{h:'Итог',v:o=>LBL[o.k],t:o=>`<span class="nrp-tag ${['late','exp','over'].includes(o.k)?'bad':''}">${LBL[o.k]}${o.k==='late'?' на '+dur(o.t1-o.exp):''}</span>`},{h:'Сумма',r:1,w:1,v:o=>o.w&&o.sum||'',t:o=>o.w&&o.sum?so(o.sum):''}],rows,'Этикетки',null,'',st.lim)
   :st.v==='p'?table(st,cols('Кто закрыл или открыл'),by(o=>o.by||o.who||'—'),'Сроки по сотрудникам'):table(st,cols('Продукт'),by(o=>o.n),'Сроки по продуктам');
  /* Times as text for Excel. */
  if(st.v==='l')st.out={name:'Этикетки',head:['Продукт','Открыли','Кто открыл','Годен до','Закрыли','Кто закрыл','Итог','Выбросили','Сумма'],rows:rows.map(o=>[o.n,o.t0?dt(o.t0):'',o.who,o.exp?dt(o.exp):'',o.t1?dt(o.t1):'',o.by||'',LBL[o.k],o.q||'',o.w&&o.sum||''])};
  return openH+`<div class="nrp-k"><div><small>Открыли</small><b>${num(R.filter(o=>o.made).length)}</b></div><div><small>Использовали в срок</small><b>${end?pc(n('ok')/end):'—'}</b><span>${num(n('ok'))} из ${num(end)}</span></div><div><small>После срока</small><b class="${n('late')?'nrp-neg':''}">${num(n('late'))}</b></div><div><small>Выбросили</small><b>${num(bad)}</b>${sum?`<span>${so(sum)}</span>`:''}</div><div><small>Обычно уходит</small><b>${use.length?'за '+pc(avg(use)):'—'}</b><span>${use.length?'срока':''}</span></div></div>
   ${n('late')?`<p class="nrp-note"><b class="nrp-neg">После срока использовали ${num(n('late'))}: это риск для гостя.</b> <button data-sub="late" style="color:var(--acc);font-weight:600;padding:4px 6px;min-height:0">Какие</button></p>`:''}${top?`<p class="nrp-note" style="margin-bottom:12px">${`Чаще всего выбрасывают: ${esc(top.n)}, ${num(top.w)} раз${top.w%10>1&&top.w%10<5&&(top.w<10||top.w>20)?'а':''}${top.sum?' на '+so(top.sum):''}. Попробуйте открывать меньше за раз.`}</p>`:''}
   <div class="nrp-row" role="group" aria-label="Как показать">${[['n','По продуктам'],['p','По сотрудникам'],['l','Все этикетки']].map(([k,t])=>`<button class="nrp-c ${st.v===k?'on':''}" data-v="${k}" aria-pressed="${st.v===k}">${t}</button>`).join('')}${st.v==='l'?`${[['late','После срока'],['w','Выброшенные']].map(([k,t])=>`<button class="nrp-c ${st.sub===k?'on':''}" data-sub="${k}" aria-pressed="${st.sub===k}">${t}</button>`).join('')}${pickList(st,'who','Все сотрудники',R.map(o=>o.by||o.who||'—'))}`:''}${opt.file===false?'':'<button class="nrp-c" data-xls="1">Скачать Excel</button>'}</div>${one}
   ${st.v==='l'&&rows.length>st.lim?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-more="1">Показать ещё (${num(rows.length-st.lim)})</button></div>`:''}`}})}
 /* What the other report pages (stock.js …) draw with. */
 const kit={esc,num,so,pc,sm,dash,change,share,key,noon,plus,span,ym,dm,dw,days,clock,hm,at,period,range,setPer,setDate,before,paint,table,sortBy,box,why,signIn,dayEnd,kasa,pickList,scale,scale2,short,bars,line,tips,MON,BAD,book,uniq};
 return{day,put,blank,ym,fromSales,load,uniq,sum,cube,mount,checks,journal,labels,abc,steps,vary,xls,xlsAll,kit}
})();
