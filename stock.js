/* Nero stock book («Движение товаров»): what came in, was sold, thrown away, missing or found at a count, for any dates, in amounts and in money.
   The kasa adds every movement to a small day book (S.mv: add()) and writes a document for everything that is not a sale: delivery, count, write-off,
   transfer between shops, goods back from a guest. The day book goes into one file per month, 'st2612-<data set>', here and in the cloud (take()).
   Caffelito Офис, the owner page and the kasa read those files (load()) and draw them (mount()).
   File: {v, m:'2612', at, cut, kasa, tol: tolerance %, g:{key:[name, unit, 1000 for кг / л or 1, group, own tolerance %]}, bal:{key: balance when the month began},
    pr:{key:[[day, price of 1 г / мл / шт], …]}, days:{'2026-12-25':{key:[in, sold, thrown away, count difference, back, other shops, balance at the end or null]}}, ev:[document, …]}
   Amounts are in г / мл / шт. Balance null = nobody has counted this good yet.
   Document: {i: id, n: number, t: time, y: kind, by: who, x:{t, by} when cancelled, L: lines}
    'in'   sup: supplier, pay: 1 = paid from the drawer, exp: time of that expense, L:[[key, amount, sum, price before, 1 = nobody knew the balance before]]
    'cnt'  L:[[key, by the book (null = first count), counted, used since the last count, allowed difference]]
    'out'  why, what: dish or label, L:[[key, amount]]
    'mv'   to: the other shop, L:[[key, amount: minus = gone, plus = come, 1 = nobody knew the balance before]], tr: id of the transfer when it went through the cloud (shops.js), fx: 1 = correction after the other shop counted
    'cut'  «Разбор»: one good became others. note, L:[[key, amount: minus = taken apart, plus = came out of it, 1 = nobody knew the balance before, its cost, price before]]. Its amounts stand in the column of the other shops.
    'back' no: receipt, L:[[key, amount]] */
window.NSTK=(()=>{
 const {esc,num,so,pc,sm,dash,change,share,plus,ym,dm,dw,days,clock,hm,at,period,range,setPer,setDate,paint,table,sortBy,box,why,signIn,dayEnd,kasa,pickList}=NREP.kit;
 const COL={in:0,sold:1,out:2,dif:3,back:4,mv:5},END=6,r2=n=>Math.round(n*100)/100,net=r=>r[0]-r[1]-r[2]+r[3]+r[4]+r[5],today0=cut=>NR.bdayKey(Date.now(),cut);

 /* ---------- Kasa: the day book ----------
    {d:{day:{key: row}}, ev:[documents], u:{key: used since the last count}, f:{key: day of the first count}, pr:{key:[price now, office price it was taken from]}, n: next number} */
 const norm=B=>{B=B&&typeof B==='object'?B:{};['d','u','f','pr'].forEach(k=>B[k]=B[k]&&typeof B[k]==='object'?B[k]:{});B.ev=Array.isArray(B.ev)?B.ev:[];B.n=B.n||1;return B};
 /* One movement. bal: the balance after it, null while the good was never counted. */
 function add(B,day,k,col,q,bal){const D=B.d[day]||(B.d[day]={}),r=D[k]||(D[k]=[0,0,0,0,0,0,null]);r[COL[col]]=r2(r[COL[col]]+q);r[END]=bal==null?null:r2(bal);if(col==='sold'||col==='out')B.u[k]=r2((B.u[k]||0)+q)}
 /* Price of 1 г / мл / шт. A delivery with a sum gives the average of what was left and what came; a price changed in the office replaces it. */
 const price=(B,k)=>B.pr[k]&&B.pr[k][0]||0;
 const office=(B,k,p)=>{const o=B.pr[k];if(p>0&&(!o||o[1]!==p))B.pr[k]=[p,p]};
 function buy(B,k,left,q,sum){const o=price(B,k),l=o?Math.max(0,left||0):0;if(!(q>0&&sum>0))return o;B.pr[k]=[Math.round((l*o+sum)/(l+q)*1e4)/1e4,B.pr[k]?B.pr[k][1]:0];return o}
 /* A count may be off by a share of what was used since the count before (tolerance), at least by 20 г / мл: scales and drops. */
 const allow=(used,tol,f)=>r2(Math.max((used||0)*(tol??3)/100,f>1?20:0));
 /* What a good that was taken apart cost, shared by what came out of it: by its usual prices when all are known, else by amount when all are weighed the same way, else equally.
    outs: [[key, amount, unit]] → the sums, together exactly `cost`. */
 function split(B,cost,outs){const p=outs.map(([k,q])=>price(B,k)*q),w=p.every(x=>x>0)?p:outs.every(x=>x[2]===outs[0][2])?outs.map(x=>x[1]):outs.map(()=>1),T=w.reduce((a,x)=>a+x,0),r=w.map(x=>Math.round(cost*x/T));if(r.length)r[r.indexOf(Math.max(...r))]+=Math.round(cost)-r.reduce((a,x)=>a+x,0);return r}
 const blank=m=>({v:1,m,g:{},bal:{},pr:{},days:{},ev:[]});
 /* Months the book has something for. */
 const months=(B,cut)=>[...new Set([...Object.keys(B.d).map(ym),...B.ev.map(e=>ym(NR.bdayKey(e.t,cut)))])].sort();
 /* The day book into the month's file. Days are replaced whole: the book keeps a day until it is over and written.
    c: {goods:{key:[name, unit, f, group, tolerance]}, stock:{key: balance now, only counted goods}, cut, tol} */
 function take(d,B,c){const now=today0(c.cut),fresh=!d.at;
  if(fresh)Object.entries(c.stock).forEach(([k,v])=>{if(B.f[k]&&ym(B.f[k])>=d.m)return;d.bal[k]=r2(Object.entries(B.d).reduce((a,[day,D])=>ym(day)>=d.m&&D[k]?a-net(D[k]):a,v))});
  /* A document of last month was cancelled: this month began with another balance. */
  else(B.fx||[]).forEach(([m,k,q])=>{if(m!==d.m)return;if(q===null)delete d.bal[k];else if(d.bal[k]!=null)d.bal[k]=r2(d.bal[k]+q)});B.fx=(B.fx||[]).filter(x=>x[0]!==d.m);
  Object.entries(B.d).forEach(([k,D])=>{if(ym(k)===d.m)d.days[k]=D});
  const ix=new Map(d.ev.map((e,i)=>[e.i,i]));B.ev.forEach(e=>{if(ym(NR.bdayKey(e.t,c.cut))!==d.m)return;const i=ix.get(e.i);if(i==null)d.ev.push(e);else d.ev[i]=e});
  Object.assign(d.g,c.goods);d.tol=c.tol;const day0=Object.keys(d.days).sort()[0]||now;
  Object.entries(B.pr).forEach(([k,[p]])=>{const L=d.pr[k]||(d.pr[k]=[]),l=L.at(-1);if(!l)return void L.push([d.m===ym(now)?fresh?day0:now:day0,p]);if(l[1]===p||d.m!==ym(now))return;if(l[0]===now)l[1]=p;else L.push([now,p])});return d}
 /* What is safely in the files leaves the quick memory after three days. Until then a document can still be cancelled. */
 function trim(B,cut){const y=plus(today0(cut),-3);Object.keys(B.d).forEach(k=>{if(k<y)delete B.d[k]});B.ev=B.ev.filter(e=>NR.bdayKey(e.t,cut)>=y)}
 /* Cancels a document: its amounts leave the day they were written in, and the balances after it move along up to the next count of the same good.
    That count said what was really there, so after it only the difference it had found changes. allow(good, used): tolerance for the corrected count.
    → {good: what to add to the stock now, null = unknown again}, or a text why it can't be done. */
 function undo(B,e,by,cut,allow){const day=NR.bdayKey(e.t,cut),after=B.ev.filter(z=>!z.x&&z.n>e.n).sort((x,y)=>x.n-y.n),has=(z,k)=>z.L.some(l=>l[0]===k),out={};
  const first=l=>e.y==='cnt'?l[1]==null:e.y==='in'?l[4]:(e.y==='mv'||e.y==='cut')&&l[2];
  if(e.L.some(l=>first(l)&&after.some(z=>has(z,l[0]))))return'Сначала отмените более поздние документы по этим товарам: этот был для них первым';
  e.L.forEach(l=>{const k=l[0],z=after.find(x=>x.y==='cnt'&&has(x,k)),zd=z?NR.bdayKey(z.t,cut):'',w=z&&z.L.find(x=>x[0]===k),row=B.d[day]&&B.d[day][k];
   const q=e.y==='cnt'?l[1]==null?0:l[2]-l[1]:l[1],col=e.y==='cnt'?'dif':e.y==='cut'?'mv':e.y,d=e.y==='out'?q:-q;if(row)row[COL[col]]=r2(row[COL[col]]-q);
   /* Used since the last count: a cancelled write-off was not used, a cancelled count no longer divides the time. */
   const u=e.y==='out'?-q:e.y==='cnt'?l[3]||0:0;if(u){if(w)w[3]=r2(Math.max(0,(w[3]||0)+u));else B.u[k]=r2(Math.max(0,(B.u[k]||0)+u))}
   /* Months that began between the document and the next count began with a wrong balance. */
   const fix=v=>months(B,cut).concat(ym(today0(cut))).filter((m,i,a)=>a.indexOf(m)===i&&m>ym(day)&&(!z||m<=ym(zd))).forEach(m=>(B.fx=B.fx||[]).push([m,k,v]));
   if(first(l)){Object.keys(B.d).forEach(x=>{if(x>=day&&B.d[x][k])B.d[x][k][END]=null});delete B.f[k];out[k]=null;fix(null)}
   else{Object.keys(B.d).forEach(x=>{const r=B.d[x][k];if(x>=day&&(!z||x<zd)&&r&&r[END]!=null)r[END]=r2(r[END]+d)});
    if(!z)out[k]=r2((out[k]||0)+d);else if(w[1]!=null){w[1]=r2(w[1]+d);const r=B.d[zd]&&B.d[zd][k];if(r)r[COL.dif]=r2(r[COL.dif]-d)}
    if(!w||w[1]!=null)fix(d)}
   if(w&&w[1]!=null)w[4]=allow(k,w[3]||0);
   const pd=(x,v)=>x.y==='in'&&v[2]>0||x.y==='cut'&&v[3]>0,was=e.y==='cut'?l[4]:l[3];if(pd(e,l)&&!after.some(x=>x.L.some(v=>v[0]===k&&pd(x,v)))){if(was>0&&B.pr[k])B.pr[k][0]=was;else delete B.pr[k]}});
  e.x={t:Date.now(),by};return out}

 /* ---------- Office, owner, kasa: reading ---------- */
 const load=async(a,b)=>window.NC&&NC.place?NREP.load(a,b,'st'):local(a,b);
 /* No cloud: the files of the kasa in this browser. */
 async function local(a,b){let T=null;try{T=JSON.parse(localStorage.getItem('cfl-pos')||'null')}catch(e){}if(!T||!window.NST)return{docs:[],any:false,at:0,first:''};return{...await files(T.sid,a,b),local:true}}
 async function files(sid,a,b){const M=[];for(let [y,m]=a.split('-').map(Number);y*100+m<=+b.slice(0,4)*100+ +b.slice(5,7);m++>11&&(m=1,y++))M.push(String(y*100+m).slice(2));
  const docs=(await Promise.all(M.map(m=>NST.kvGet('st:'+sid+':'+m)))).filter(Boolean);return{docs,any:docs.length>0,at:docs.reduce((m,d)=>Math.max(m,d.at||0),0),first:''}}

 /* ---------- Sums of a period ---------- */
 const GOOD=k=>[/^c\d/.test(k)?'Стакан '+k.slice(1):k==='lid'?'Крышка':String(k).replace(/^g:/,''),'шт',1,'',null];
 const priceAt=(d,k,day)=>{const L=d&&d.pr&&d.pr[k];if(!L||!L.length)return null;let p=L[0][1];for(const [t,v] of L){if(t>day)break;p=v}return p};
 /* Money lost on the shelves, for the money book: day → [written off, missing at counts, found at counts]. */
 function loss(d){const R=new Map();Object.entries(d&&d.days||{}).forEach(([k,D])=>{const o=[0,0,0];Object.entries(D).forEach(([g,r])=>{const p=priceAt(d,g,k)||0;o[0]+=r[2]*p;o[r[3]<0?1:2]+=Math.abs(r[3])*p});if(o.some(v=>v))R.set(k,o.map(Math.round))});return R}
 /* rows: per good {k, g, o: at the start, c: at the end, q:[6 amounts], s:[6 sums], os, cs: money at the start and the end, first: no count before these days}, ev: documents of the period. */
 function sum(all,a,b,cut){const docs=all.slice().sort((x,y)=>x.m<y.m?-1:1),G=new Map(),g=new Map(),mk=()=>({cur:null,o:undefined,q:[0,0,0,0,0,0],s:[0,0,0,0,0,0],od:null});
  docs.forEach(d=>Object.entries(d.g||{}).forEach(([k,x])=>g.set(k,x)));let last=null;
  /* Sums of the deliveries are known exactly: what was paid, not amount × price. */
  const paid=new Map();docs.forEach(d=>(d.ev||[]).forEach(e=>{if(e.y!=='in'||e.x)return;const day=NR.bdayKey(e.t,cut);e.L.forEach(([k,q,s])=>{if(!(s>0))return;const x=at(paid,day+'|'+k,()=>[0,0]);x[0]+=q;x[1]+=s})}));
  docs.forEach(d=>{if(d.m>ym(b))return;last=d;Object.entries(d.bal||{}).forEach(([k,v])=>{at(G,k,mk).cur=v});
   Object.keys(d.days).sort().forEach(day=>{if(day>b)return;Object.entries(d.days[day]).forEach(([k,r])=>{const x=at(G,k,mk);
    if(day>=a){if(x.o===undefined){x.o=x.cur;x.od=[d,day]}const p=priceAt(d,k,day);for(let i=0;i<6;i++)if(r[i]){x.q[i]+=r[i];let q=r[i],s=0;if(!i){const y=paid.get(day+'|'+k);if(y){q-=y[0];s=y[1]}}x.s[i]+=s+q*(p||0)}}
    x.cur=r[END]!=null?r[END]:x.cur!=null?x.cur+net(r):null})})});
  const rows=[...G].map(([k,x])=>{const c=x.cur,o0=x.o===undefined?x.cur:x.o,first=o0==null&&c!=null,o=first?r2(c-net(x.q)):o0,pe=priceAt(last,k,b),ps=x.od?priceAt(x.od[0],k,plus(x.od[1],-1)):pe;
   return{k,g:g.get(k)||GOOD(k),o,c,first,q:x.q.map(r2),s:x.s,p:pe,os:o!=null&&ps!=null?Math.max(0,o)*ps:null,cs:c!=null&&pe!=null?Math.max(0,c)*pe:null}});
  const ev=docs.flatMap(d=>(d.ev||[]).map(e=>{const day=NR.bdayKey(e.t,cut),L=e.L.map(l=>{const p=priceAt(d,l[0],day),x={k:l[0],g:g.get(l[0])||GOOD(l[0]),p};
     if(e.y==='cnt'){x.was=l[1];x.q=l[1]==null?null:r2(l[2]-l[1]);x.now=l[2];x.used=l[3]||0;x.bad=x.q!=null&&Math.abs(x.q)>(l[4]??0)+1e-6;x.s=x.q==null||p==null?null:x.q*p}else{x.q=l[1];x.s=e.y==='in'&&l[2]>0?l[2]:e.y==='cut'&&l[3]?l[3]:p==null?null:l[1]*p;x.old=l[3]||0;x.sum=l[2]||0}return x});
    return{...e,L,day,s:L.every(x=>x.s==null)?null:L.reduce((z,x)=>z+(x.s||0),0)}})).sort((x,y)=>y.t-x.t);
  return{rows,ev:ev.filter(e=>e.day>=a&&e.day<=b),all:ev.filter(e=>e.day<=b),docs}}

 /* ---------- Screen ---------- */
 const TABS=[['turn','Оборот'],['docs','Документы'],['cnt','Пересчёты'],['out','Списания'],['buy','Закупочные цены']];
 const KIND={in:'Приход',cnt:'Пересчёт',out:'Списание',mv:'Другая точка',cut:'Разбор',back:'Возврат гостя'};
 const qn=(g,q)=>{const f=g[2]||1,n=q/f,x=Math.abs(n);return(n<0?'−':'')+x.toLocaleString('ru-RU',{maximumFractionDigits:f===1?1:x<1?3:x<10?2:1})};
 const qu=(g,q)=>qn(g,q)+' '+g[1],sg=(g,q)=>(q>0?'+':'')+qu(g,q),z=(g,q)=>q?qn(g,q):'<span style="color:var(--mute)">·</span>',mz=v=>v?sm(v):'<span style="color:var(--mute)">·</span>';
 const mon=v=>v==null?'<span style="color:var(--mute)">—</span>':`<span${v<0?' class="nrp-neg"':''}>${v>0?'+':''}${sm(v)}</span>`;
 const what=e=>e.y==='in'?e.sup||'Без поставщика':e.y==='out'?[e.why,e.what].filter(Boolean).join(' · '):e.y==='mv'?e.fx?'поправка: приёмка в '+e.to:(e.L[0]&&e.L[0].q<0?'в ':'из ')+(e.to||'другую точку'):e.y==='cut'?e.note||'':e.y==='back'?'чек №'+e.no:'';

 /* opt: state, tab, cut, load(a, b), login, file: false = no Excel, off(id) → cancel a document (kasa), can(document) → may be cancelled here,
    card(key) → price of one unit in the office card, take([[key, price]…]) → put purchase prices into the cards, on(tab): another part was opened. */
 function mount(root,opt={}){const el=box(root),st=Object.assign(opt.state||{},{per:'m0',a:'',b:'',tab:'turn',q:'',cat:'',kasa:'',sh:'q',typ:'',by:'g',sort:'',dir:-1,open:'',sure:'',lim:150,...(opt.state||{})});
  if(opt.tab&&opt.tab!==st.tab)Object.assign(st,{tab:opt.tab,sort:'',open:'',q:'',typ:''});
  let L=st.data||null,busy=false,err='',seq=0;const cut=()=>L&&L.docs.length&&L.docs.at(-1).cut!=null?L.docs.at(-1).cut:dayEnd(opt),today=()=>today0(cut());
  /* Two months before the period are read too: the purchase price before. */
  async function get(force){const [a,b]=range(st,today()),lo=plus(a,-62);if(!force&&L&&L.lo<=lo&&L.hi>=b&&Date.now()-L.got<60000)return draw();
   const my=++seq;busy=true;err='';draw();try{const r=await(opt.load||load)(lo,b);if(my!==seq)return;L=st.data={...r,lo,hi:b,got:Date.now()}}catch(e){if(my!==seq)return;err=why(e)}busy=false;draw()}
  const hit=t=>!st.q||t.toLowerCase().includes(st.q.trim().toLowerCase()),grp=g=>!st.cat||(g[3]||'Другое')===st.cat;
  const name=r=>`${esc(r.g[0])}<span class="nrp-s">${esc(r.g[3]||'')}</span>`;
  const card=(t,v,s,c='')=>`<div><small>${t}</small><b${c?` class="${c}"`:''}>${v}</b>${s?`<span>${s}</span>`:''}</div>`;
  const chips=(f,cur,list)=>`<div class="nrp-row" role="group">${list.map(([k,n])=>`<button class="nrp-c ${cur===k?'on':''}" data-set="${f}" data-v="${k}" aria-pressed="${cur===k}">${n}</button>`).join('')}</div>`;
  /* Everything that happened to one good, newest day first. */
  function moves(R,E,k,g){const D=new Map();R.docs.forEach(d=>Object.entries(d.days).forEach(([day,x])=>{if(day>=E.a&&day<=E.b&&x[k])D.set(day,x[k])}));const list=[...D].sort((x,y)=>x[0]<y[0]?1:-1);
   return`<table>${list.slice(0,62).map(([day,r])=>{const ev=R.ev.filter(e=>e.day===day&&e.L.some(l=>l.k===k)),row=[];
     ev.forEach(e=>e.L.filter(l=>l.k===k).forEach(l=>row.push([`${KIND[e.y]}${e.y==='cnt'?l.was==null?': первый подсчёт':`: было по учёту ${qu(g,l.was)}, посчитали ${qu(g,l.now)}`:` · ${esc(what(e))}`}<span class="nrp-s">${hm(e.t)} · ${esc(e.by||'')}${e.x?' · отменено: '+esc(e.x.by):''}</span>`,e.y==='cnt'?l.was==null?qu(g,l.now):l.q?sg(g,l.q):'сходится':sg(g,e.y==='out'?-l.q:l.q),e.x])));
     if(r[1])row.push(['Продажи',sg(g,-r[1])]);
     return row.map(([t,q,x],i)=>`<tr><td style="white-space:nowrap;width:1%;padding-right:14px!important">${i?'':dm(day)}</td><td>${x?'<s>'+t+'</s>':t}</td><td class="nr">${x?'<s>'+q+'</s>':q}</td><td class="nr">${i||r[END]==null?'':'<b>'+qu(g,r[END])+'</b>'}</td></tr>`).join('')}).join('')||'<tr><td>За эти дни движения не было.</td></tr>'}</table>${list.length?'<p class="nrp-note">Жирным: остаток в конце дня.</p>':''}`}
  const lines=e=>`<table>${e.L.map(l=>`<tr><td><b>${esc(l.g[0])}</b>${e.y==='cnt'?`<span class="nrp-s">${l.was==null?'первый подсчёт':`по учёту ${qu(l.g,l.was)}${l.used?', ушло с прошлого пересчёта '+qu(l.g,l.used):''}`}</span>`:e.y==='in'&&l.sum>0?`<span class="nrp-s">${so(l.sum/l.q*l.g[2])} за ${l.g[1]}</span>`:''}</td><td class="nr">${e.y==='cnt'?qu(l.g,l.now):sg(l.g,e.y==='out'?-l.q:l.q)}</td><td class="nr">${e.y==='cnt'&&l.q!=null?l.q?`<span class="${l.bad?'nrp-neg':''}">${sg(l.g,l.q)}</span>`:'сходится':''}</td><td class="nr">${e.y==='cnt'&&!l.q?'':l.s==null?'—':sm(l.s)}</td></tr>`).join('')}</table>
   <p class="nrp-note">${[e.note?'«'+esc(e.note)+'»':'',e.y==='in'&&e.pay?'оплачено из кассы':'',e.x?`отменил ${esc(e.x.by)}, ${clock(e.x.t)}`:''].filter(Boolean).join(' · ')}</p>${opt.off&&!e.x&&opt.can&&opt.can(e)?`<button class="nrp-c" data-off="${esc(e.i)}">${st.sure===e.i?'Точно отменить? Товар вернётся как был':'Отменить документ'}</button>`:''}`;
  const V={
   turn(R,E){const rows=R.rows.filter(r=>r.c!=null||r.q.some(Boolean)),T=i=>rows.reduce((x,r)=>x+r.s[i],0),end=rows.reduce((x,r)=>x+(r.cs||0),0),neg=rows.filter(r=>r.c<0),dn=R.ev.filter(e=>e.y==='cnt').flatMap(e=>e.L),miss=dn.reduce((x,l)=>x+Math.min(0,l.s||0),0),more=dn.reduce((x,l)=>x+Math.max(0,l.s||0),0);
    const show=rows.filter(r=>hit(r.g[0])&&grp(r.g)),m=st.sh==='s',c=(h,i,w,x)=>({h,r:1,w,v:r=>m?Math.round(r.s[i])*(x||1):r2(r.q[i]/r.g[2])*(x||1),t:r=>{const v=(m?r.s[i]:r.q[i])*(x||1);return(i>2&&i!==4&&v>0?'+':'')+(m?mz(v):z(r.g,v))}}),any=i=>rows.some(r=>r.q[i]),F={};
    [['Пришло',0,1],['Продано',1,1],['Списано',2,1],['Пересчёт',3,1],['Возврат',4,1],[R.ev.some(e=>e.y==='cut')?'Точки и разбор':'Другие точки',5,1]].forEach(([h,i])=>{if(m)F[h]=sm(show.reduce((x,r)=>x+r.s[i],0))});
    return`<div class="nrp-k">${card('Товара на складе',so(end),(n=>`${num(n)} ${n%100>10&&n%100<20||n%10>4||!(n%10)?'товаров':n%10===1?'товар':'товара'} посчитано`)(rows.filter(r=>r.c!=null).length))}${card('Куплено',so(T(0)))}${card('Ушло в продажи',so(T(1)),'по закупочной цене')}${card('Списано',so(T(2)),T(1)>0?pc(T(2)/T(1),1)+' от проданного':'')}${card('Недостача',miss?so(-miss):'0',more?'излишки '+so(more):'',miss?'nrp-neg':'')}</div>
     ${neg.length?`<p class="nrp-note nrp-neg">Остаток меньше нуля: ${neg.slice(0,6).map(r=>esc(r.g[0])).join(', ')}${neg.length>6?` и ещё ${neg.length-6}`:''}. Приход не записали или давно не считали.</p>`:''}
     <div class="nrp-row">${E.tools}<button class="nrp-c ${m?'':'on'}" data-set="sh" data-v="q" aria-pressed="${!m}">Количество</button><button class="nrp-c ${m?'on':''}" data-set="sh" data-v="s" aria-pressed="${m}">Сумма</button></div>
     ${table(st,[{h:'Товар',v:r=>r.g[0],t:name},{h:'Группа',e:1,v:r=>r.g[3]||''},{h:'Ед.',e:1,v:r=>m?'сум':r.g[1]},
       {h:'Было',r:1,w:1,v:r=>m?r.os&&Math.round(r.os):r.o==null?null:r2(r.o/r.g[2]),t:r=>m?dash(r.os):r.o==null?dash(null):qn(r.g,r.o)+(r.first?'*':'')},c('Пришло',0,1),c('Продано',1),c('Списано',2,1),c('Пересчёт',3,1),...(any(4)?[c('Возврат',4,2)]:[]),...(any(5)?[c(R.ev.some(e=>e.y==='cut')?'Точки и разбор':'Другие точки',5,2)]:[]),
       {h:'Осталось',r:1,v:r=>m?r.cs&&Math.round(r.cs):r.c==null?null:r2(r.c/r.g[2]),t:r=>r.c==null?'<span style="color:var(--mute)">не считали</span>':`<b class="${r.c<0?'nrp-neg':''}">${m?dash(r.cs):qu(r.g,r.c)}</b>`},...(m?[]:[{h:'На сумму',r:1,w:1,d:1,v:r=>r.cs==null?null:Math.round(r.cs),t:r=>dash(r.cs)}])],
       show,'Движение товаров',m?{'Товар':`Итого: ${show.length}`,...F,'Осталось':sm(show.reduce((x,r)=>x+(r.cs||0),0))}:{'Товар':`Товаров: ${show.length}`,'На сумму':sm(show.reduce((x,r)=>x+(r.cs||0),0))},'',1e9,
       {id:r=>r.k,html:r=>`<p class="nrp-note nrp-only" style="margin:0 0 8px">${[['было',r.o],['пришло',r.q[0]],['списано',r.q[2]],['пересчёт',r.q[3]]].filter(x=>x[1]).map(([n,q])=>`${n} ${qu(r.g,q)}`).join(' · ')}</p>`+moves(R,E,r.k,r.g)})}
     <p class="nrp-note">Продажи списываются сами по техкартам. «Пересчёт»: на сколько посчитанное отличалось от учёта. Нажмите на товар, чтобы увидеть всё, что с ним было.${show.some(r=>r.first)&&!m?' * товар впервые посчитали в эти дни, начальный остаток восстановлен по продажам.':''}${rows.some(r=>r.p==null&&r.c!=null)?' Прочерк в сумме: у товара нет закупочной цены.':''}</p>`},
   docs(R,E){const cnt=k=>R.ev.filter(e=>e.y===k).length,kinds=Object.keys(KIND).filter(cnt),rows=R.ev.filter(e=>(!st.typ||e.y===st.typ)&&(hit(what(e)+' '+(e.by||'')+' №'+e.n)||e.L.some(l=>hit(l.g[0])))&&(!st.cat||e.L.some(l=>grp(l.g)))),list=e=>e.L.slice(0,4).map(l=>`${esc(l.g[0])} ${e.y==='cnt'?l.q?sg(l.g,l.q):qu(l.g,l.now):qu(l.g,Math.abs(l.q))}`).join(', ')+(e.L.length>4?` и ещё ${e.L.length-4}`:'');
    return chips('typ',st.typ,[['','Все: '+R.ev.length],...kinds.map(k=>[k,KIND[k]+': '+cnt(k)])])+`<div class="nrp-row">${E.tools}</div>`
     +table(st,[{h:'Когда',d:'down',o:e=>e.t,v:e=>clock(e.t),t:e=>`<span style="white-space:nowrap">${E.a===E.b?hm(e.t):clock(e.t)}</span>`},{h:'Документ',v:e=>KIND[e.y]+' №'+e.n,t:e=>`<span class="nrp-tag ${e.y==='out'||e.y==='cnt'&&e.L.some(l=>l.bad)?'bad':''}">${KIND[e.y]}</span>${e.x?' <span class="nrp-tag">отменён</span>':''}<span class="nrp-s">${esc(what(e))}</span><span class="nrp-s nrp-only">${list(e)} · ${esc(e.by||'')}</span>`},{h:'Товары',w:1,v:e=>e.L.map(l=>`${l.g[0]} ${e.y==='cnt'?qu(l.g,l.now):qu(l.g,l.q)}`).join(', '),t:list},{h:'Сумма',r:1,v:e=>e.s==null?null:Math.round(e.s),t:e=>e.x?'—':e.y==='cnt'?mon(e.L.some(l=>l.q)?e.s:0):e.s==null?'—':sm(e.s)},{h:'Кто',w:1,v:e=>e.by||''}],rows,'Документы склада',null,'',st.lim,{id:e=>e.i,html:lines})
     +(rows.length>st.lim?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-more="1">Показать ещё (${num(rows.length-st.lim)})</button></div>`:'')+'<p class="nrp-note">Документы пишет касса: «Ещё» → «Склад». Продажи сюда не входят, они видны в «Обороте». Записанный документ не меняют: ошибочный отменяют, и видно, кто отменил.</p>'},
   cnt(R,E){const ev=R.ev.filter(e=>e.y==='cnt'),m=new Map();ev.forEach(e=>e.L.forEach(l=>{if(l.q==null)return;const x=at(m,l.k,()=>({k:l.k,g:l.g,n:0,miss:0,more:0,s:0,sm:0,used:0,bad:0,np:false}));x.n++;x.used+=l.used;if(l.q<0)x.miss+=l.q;else x.more+=l.q;if(l.s==null)x.np=true;else{x.s+=l.s;if(l.s<0)x.sm+=l.s}if(l.bad)x.bad++}));
    const rows=[...m.values()],show=rows.filter(r=>hit(r.g[0])&&grp(r.g)),miss=rows.reduce((a,r)=>a+r.sm,0),tot=rows.reduce((a,r)=>a+r.s,0),bad=rows.filter(r=>r.bad);
    if(!ev.length)return'<div class="nrp-empty">За эти дни склад не пересчитывали. На кассе: «Ещё» → «Склад» → «Пересчёт».</div>';
    return`<div class="nrp-k">${card('Недостача',miss?so(-miss):'0','',miss?'nrp-neg':'')}${card('Излишки',so(tot-miss))}${card('Итого',tot?(tot>0?'+':'−')+so(Math.abs(tot)):'0')}${card('Больше нормы',num(bad.length),bad.length?bad.slice(0,2).map(r=>esc(r.g[0])).join(', '):'всё в допуске')}${card('Пересчётов',num(ev.length),ev.length?'последний '+clock(ev[0].t):'')}</div><div class="nrp-row">${E.tools}</div>
     ${table(st,[{h:'Товар',v:r=>r.g[0],t:r=>`${esc(r.g[0])}${r.bad?' <span class="nrp-tag bad">больше нормы</span>':''}<span class="nrp-s">${esc(r.g[3]||'')}</span>`},{h:'Считали',r:1,w:1,v:r=>r.n,t:r=>num(r.n)+' р.'},{h:'Недостача',r:1,w:1,v:r=>r2(r.miss/r.g[2]),t:r=>z(r.g,r.miss)},{h:'Излишек',r:1,w:1,v:r=>r2(r.more/r.g[2]),t:r=>z(r.g,r.more)},{h:'Разница',r:1,v:r=>r2((r.miss+r.more)/r.g[2]),t:r=>r.miss+r.more?`<b class="${r.miss+r.more<0?'nrp-neg':''}">${sg(r.g,r2(r.miss+r.more))}</b>`:'0'},{h:'От расхода',r:1,w:1,p:1,v:r=>r.used>0?(r.miss+r.more)/r.used:null,t:r=>r.used>0?pc((r.miss+r.more)/r.used,1):dash(null)},{h:'На сумму',r:1,d:'up',v:r=>r.np?null:Math.round(r.s),t:r=>r.np?dash(null):mon(r.s)}],show,'Пересчёты',{'Товар':`Товаров: ${show.length}`,'На сумму':mon(show.reduce((a,r)=>a+r.s,0))},'',1e9,
      {id:r=>r.k,html:r=>`<table>${ev.flatMap(e=>e.L.filter(l=>l.k===r.k&&l.q!=null).map(l=>`<tr><td>${clock(e.t)}<span class="nrp-s">${esc(e.by||'')}</span></td><td class="nr">по учёту ${qu(r.g,l.was)}</td><td class="nr">посчитали ${qu(r.g,l.now)}</td><td class="nr"><span class="${l.bad?'nrp-neg':''}">${l.q?sg(r.g,l.q):'сходится'}</span></td></tr>`)).join('')}</table>`})}
     <p class="nrp-note">Норма: сколько может разойтись без вопросов. Обычно ${num(R.docs.at(-1)?.tol??3,(R.docs.at(-1)?.tol??3)%1?1:0)}% от того, что ушло с прошлого пересчёта; у товара может быть своя (Офис → «Ингредиенты»).</p>`},
   out(R,E){const ev=R.ev.filter(e=>e.y==='out'&&!e.x),m=new Map(),by=st.by,sold=R.rows.reduce((a,r)=>a+r.s[1],0),T=ev.reduce((a,e)=>a+(e.s||0),0);
    if(!ev.length)return'<div class="nrp-empty">За эти дни ничего не списывали. На кассе: «Ещё» → «Склад» → «Изменить» → «Списать…», просроченное: «Маркировка».</div>';
    ev.forEach(e=>e.L.forEach(l=>{const id=by==='g'?l.k:by==='w'?e.why||'—':e.by||'—',x=at(m,id,()=>({id,n:by==='g'?l.g[0]:id,g:l.g,c:new Set(),q:0,s:0,np:false,ev:[]}));x.c.add(e.i);x.q+=l.q;if(l.s==null)x.np=true;else x.s+=l.s;x.ev.push([e,l])}));
    const rows=[...m.values()].filter(r=>hit(r.n)&&(by!=='g'||grp(r.g))),mx=Math.max(0,...rows.map(r=>r.s));
    return`<div class="nrp-k">${card('Списано',so(T))}${card('От проданного',sold>0?pc(T/sold,1):'—','по закупочной цене')}${card('Раз',num(ev.length))}</div>${chips('by',by,[['g','По товарам'],['w','По причинам'],['p','Кто списал']])}<div class="nrp-row">${E.tools}</div>
     ${table(st,[{h:{g:'Товар',w:'Причина',p:'Сотрудник'}[by],v:r=>r.n,t:r=>by==='g'?name(r):esc(r.n)},{h:'Раз',r:1,w:1,v:r=>r.c.size,t:r=>num(r.c.size)},...(by==='g'?[{h:'Количество',r:1,v:r=>r2(r.q/r.g[2]),t:r=>qu(r.g,r.q)},{h:'Ед.',e:1,v:r=>r.g[1]}]:[]),{h:'На сумму',r:1,d:1,v:r=>r.np&&!r.s?null:Math.round(r.s),t:r=>r.np&&!r.s?dash(null):sm(r.s)},{h:'Доля',r:1,w:1,p:1,v:r=>T?r.s/T:0,t:r=>share(r.s,T,mx)}],rows,'Списания',null,'',1e9,
      {id:r=>r.id,html:r=>`<table>${r.ev.slice(0,60).map(([e,l])=>`<tr><td style="white-space:nowrap">${clock(e.t)}</td><td>${by==='g'?'':`<b>${esc(l.g[0])}</b>`}<span class="nrp-s">${esc([what(e),by==='p'?'':e.by].filter(Boolean).join(' · '))}</span></td><td class="nr">${qu(l.g,l.q)}</td><td class="nr">${l.s==null?'—':sm(l.s)}</td></tr>`).join('')}</table>`})}`},
   buy(R,E){const m=new Map();R.all.filter(e=>e.y==='in'&&!e.x).forEach(e=>e.L.forEach(l=>{if(!(l.sum>0&&l.q>0))return;at(m,l.k,()=>({k:l.k,g:l.g,b:[]})).b.push({t:e.t,day:e.day,sup:e.sup||'',q:l.q,s:l.sum,p:l.sum/l.q*l.g[2]})}));
    const rows=[...m.values()].map(r=>{const IN=r.b.filter(x=>x.day>=E.a),last=r.b[0],prev=r.b[1]||null,base=r.b.find(x=>x.day<E.a)||r.b.at(-1),low=r.b.reduce((x,y)=>y.p<x.p?y:x);
     return{...r,IN,last,prev,low,ch:prev?last.p/prev.p-1:null,q:IN.reduce((a,x)=>a+x.q,0),s:IN.reduce((a,x)=>a+x.s,0),ef:IN.reduce((a,x)=>a+(x.p-base.p)*x.q/r.g[2],0),card:opt.card?opt.card(r.k):null}}).filter(r=>r.IN.length);
    if(!rows.length)return'<div class="nrp-empty">За эти дни нет прихода с суммами. На кассе: «Ещё» → «Склад» → «Приход», впишите количество и сумму по накладной.</div>';
    const show=rows.filter(r=>(hit(r.g[0])||r.b.some(x=>hit(x.sup)))&&grp(r.g)),ef=rows.reduce((a,r)=>a+r.ef,0),up=rows.filter(r=>r.ch>.005),u=r=>`<span class="nrp-s" style="display:inline"> / ${r.g[1]}</span>`,off=r=>r.card!=null&&Math.abs(r.last.p-r.card)>r.last.p*.005,tk=r=>`<button class="nrp-c" style="min-height:32px;padding:0 10px;font-size:13px;margin-top:4px" data-take="${esc(r.k)}">Взять ${sm(r.last.p)}</button>`;
    return`<div class="nrp-k">${card('Куплено',so(rows.reduce((a,r)=>a+r.s,0)))}${card('Подорожало',num(up.length),up.slice(0,2).map(r=>esc(r.g[0])).join(', '))}${card('Подешевело',num(rows.filter(r=>r.ch<-.005).length))}${card(ef<0?'Сэкономили на ценах':'Переплатили из-за цен',so(Math.abs(ef)),'против цены до этих дней',ef>0?'nrp-neg':'')}</div><div class="nrp-row">${E.tools}${opt.take&&rows.some(off)?`<button class="nrp-c" data-takeall="1">Взять все новые цены: ${rows.filter(off).length}</button>`:''}</div>
     ${table(st,[{h:'Товар',v:r=>r.g[0],t:name},{h:'Последняя цена',r:1,v:r=>Math.round(r.last.p),t:r=>`<b>${sm(r.last.p)}</b>${u(r)}<span class="nrp-s">${dm(r.last.day)}${r.last.sup?' · '+esc(r.last.sup):''}</span>`},{h:'Было',r:1,w:1,v:r=>r.prev?Math.round(r.prev.p):null,t:r=>dash(r.prev&&r.prev.p)},{h:'Изменение',r:1,p:1,o:r=>r.ch,v:r=>r.ch,t:r=>r.ch==null?dash(null):Math.abs(r.ch)<.005?'та же':`<span class="${r.ch>0?'nrp-neg':''}">${r.ch>0?'▲ +':'▼ −'}${pc(Math.abs(r.ch),Math.abs(r.ch)<.1?1:0)}</span>`},{h:'Самая низкая',r:1,w:2,v:r=>Math.round(r.low.p),t:r=>`${sm(r.low.p)}<span class="nrp-s">${esc(r.low.sup)||dm(r.low.day)}</span>`},{h:'Купили',r:1,w:1,v:r=>r2(r.q/r.g[2]),t:r=>qu(r.g,r.q)},{h:'На сумму',r:1,w:1,d:1,v:r=>Math.round(r.s),t:r=>sm(r.s)},{h:'Из-за цены',r:1,w:1,v:r=>Math.round(r.ef),t:r=>Math.abs(r.ef)<1?z(r.g,0):`<span class="${r.ef>0?'nrp-neg':''}">${r.ef>0?'+':'−'}${sm(Math.abs(r.ef))}</span>`},
      ...(opt.card?[{h:'В карточке',r:1,w:1,v:r=>r.card==null?null:Math.round(r.card),t:r=>r.card==null?dash(null):off(r)?`${sm(r.card)}<br>${tk(r)}`:sm(r.card)}]:[])],show,'Закупочные цены',{'Товар':`Товаров: ${show.length}`,'На сумму':sm(show.reduce((a,r)=>a+r.s,0)),'Из-за цены':ef?`${ef>0?'+':'−'}${sm(Math.abs(show.reduce((a,r)=>a+r.ef,0)))}`:''},'',1e9,
      {id:r=>r.k,html:r=>`${r.card!=null?`<p class="nrp-note nrp-only" style="margin:0 0 8px">В карточке: ${sm(r.card)} / ${r.g[1]}${off(r)?' '+tk(r):''}</p>`:''}<table>${r.b.slice(0,40).map(x=>`<tr><td style="white-space:nowrap">${dm(x.day)}</td><td>${esc(x.sup||'Без поставщика')}</td><td class="nr">${qu(r.g,x.q)}</td><td class="nr">${sm(x.s)}</td><td class="nr"><b>${sm(x.p)}</b> / ${r.g[1]}</td></tr>`).join('')}</table>`})}
     <p class="nrp-note">«Из-за цены»: насколько дороже или дешевле вышли покупки, чем по цене до этих дней.${opt.card?' «Взять»: цена попадёт в карточку товара, и себестоимость всех блюд пересчитается. Потом нажмите «Отправить в кассы».':''}</p>`}};
  function draw(){const t=today(),[a,b]=range(st,t);st.out=null;let body='',src='',pick='';
   if(!L)body=`<div class="nrp-empty">${err?esc(err)+(signIn(opt)||'<br><button class="nrp-c" data-re="1" style="margin-top:12px">Повторить</button>'):'Загружаем склад…'}</div>`;
   else if(!L.any)body=`<div class="nrp-empty">${opt.none||'Касса ещё не присылает движение товаров. Обновите Nero на главной кассе и войдите в «Облако».'}${signIn(opt)}</div>`;
   else{const sets=[...new Map(L.docs.slice().sort((x,y)=>(y.at||0)-(x.at||0)).map(d=>[d.set||'',d.kasa||d.set||''])).entries()];if(!sets.some(x=>x[0]===st.kasa))st.kasa=sets.length?sets[0][0]:'';
    pick=sets.length>1?`<div class="nrp-row" role="group" aria-label="Касса">${sets.map(([k,n])=>`<button class="nrp-c ${st.kasa===k?'on':''}" data-kasa="${esc(k)}">${esc(kasa(n))}</button>`).join('')}<span class="nrp-s">Склад у каждой кассы свой, считает главная.</span></div>`:'';
    const docs=L.docs.filter(d=>(d.set||'')===st.kasa),R=sum(docs,a,b,cut()),gs=[...new Set(R.rows.map(r=>r.g[3]||'Другое'))].sort((x,y)=>x.localeCompare(y,'ru'));if(st.cat&&!gs.includes(st.cat))st.cat='';
    src=`<p class="nrp-src">${days(a,b)} · ${L.local?'склад этой кассы':`данные кассы на ${clock(L.at)}`}${busy?' · загружаем…':'<button data-re="1">Обновить</button>'}${err?` · <span class="nrp-neg">${esc(err)}</span>`:''}</p>`;
    const tools=`<input type="search" data-f="q" placeholder="${st.tab==='docs'?'Товар, поставщик, сотрудник':'Поиск'}" aria-label="Поиск" value="${esc(st.q)}">${st.tab==='out'&&st.by!=='g'?'':`<select data-f="cat" aria-label="Группа"><option value="">Все группы</option>${gs.map(x=>`<option ${st.cat===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`}`;
    const part=!R.rows.length&&!R.ev.length?'<div class="nrp-empty">За эти дни движения товаров нет.</div>':(V[st.tab]||V.turn)(R,{a,b,t,tools});
    body=`<div class="nrp-bar"><div class="nrp-tabs" role="tablist">${TABS.map(([k,n])=>`<button role="tab" class="${st.tab===k?'on':''}" data-tab="${k}" aria-selected="${st.tab===k}">${n}</button>`).join('')}</div>${st.out&&opt.file!==false?'<button class="nrp-c" data-xls="1"><span class="nrp-long">Скачать </span>Excel</button>':''}</div>${part}`}
   paint(el,period(st,a,b,t)+src+pick+`<div class="${busy&&L?'nrp-busy':''}">${body}</div>`,[st.tab,st.sh,st.by].join())}
  el.onclick=e=>{const r=e.target.closest('[data-ck]');if(r&&!e.target.closest('.nrp-det,[data-take]')){st.open=st.open===r.dataset.ck?'':r.dataset.ck;st.sure='';return draw()}
   const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset,flat=()=>{if(!L)return new Map();const [a,z]=range(st,today()),m=new Map();sum(L.docs.filter(x=>(x.set||'')===st.kasa),a,z,cut()).all.filter(x=>x.y==='in'&&!x.x).forEach(x=>x.L.forEach(l=>{if(l.sum>0&&l.q>0&&!m.has(l.k))m.set(l.k,l.sum/l.q*l.g[2])}));return m};
   if(d.per){setPer(st,d.per,today());st.open='';return get()}if(d.re)return get(true);if(d.in)return opt.login();if(d.kasa!==undefined){st.kasa=d.kasa;return draw()}
   if(d.tab){Object.assign(st,{tab:d.tab,sort:'',open:'',lim:150});if(opt.on)opt.on(d.tab);return draw()}if(d.sort!==undefined){sortBy(st,b);return draw()}if(d.set){st[d.set]=d.v;Object.assign(st,{open:'',sort:'',lim:150});return draw()}if(d.more){st.lim+=300;return draw()}
   if(d.take){const p=flat().get(d.take);if(p)opt.take([[d.take,p]]);return draw()}
   if(d.takeall){opt.take([...flat()].filter(([k,p])=>{const c=opt.card(k);return c!=null&&Math.abs(p-c)>p*.005}));return draw()}
   if(d.off){if(st.sure!==d.off){st.sure=d.off;return draw()}st.sure='';opt.off(d.off,()=>get(true));return}
   if(d.xls&&st.out){const [a,z]=range(st,today());NREP.xls(`${st.out.name} ${a}${a===z?'':' - '+z}`,st.out)}};
  el.oninput=e=>{if(e.target.dataset.f==='q'){st.q=e.target.value;draw()}};
  el.onchange=e=>{const f=e.target.dataset.f,v=e.target.value;if(f==='cat'){st.cat=v;draw()}if(f==='a'||f==='b'){if(setDate(st,f,v,today()))get()}};
  get();return{reload:()=>get(true),state:st}}

 /* ---------- Use per day, for order suggestions ----------
    From the month files, a … b: {n: days the shop worked, w:{key:[Mon … Sun]}}. A week day seen only once is no pattern: it takes the average of all days. A good counts from the day it was first used. */
 function daily(docs,a,b){const W={},use={};docs.forEach(d=>Object.entries(d.days||{}).forEach(([k,D])=>{if(k<a||k>b)return;Object.entries(D).forEach(([g,r])=>{if(r[1]>0)W[k]=(NREP.kit.noon(k).getDay()+6)%7;const q=r[1]+r[2];if(q>0){const U=use[g]=use[g]||{};U[k]=(U[k]||0)+q}})}));
  const all=Object.keys(W).sort(),w={};Object.entries(use).forEach(([g,U])=>{const f=Object.keys(U).sort()[0],L=all.filter(k=>k>=f),c=Array(7).fill(0),s=Array(7).fill(0);let t=0;L.forEach(k=>{const q=U[k]||0;c[W[k]]++;s[W[k]]+=q;t+=q});if(L.length)w[g]=s.map((x,i)=>r2(c[i]>1?x/c[i]:t/L.length))});return{n:all.length,w}}
 return{daily,qu,COL,END,norm,add,price,office,buy,split,allow,blank,months,take,trim,undo,load,files,sum,mount,priceAt,loss,KIND,net}
})();
