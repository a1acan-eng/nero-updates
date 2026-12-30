/* Nero guests: who comes back, what they have collected and what they get for it. Shared by the kasa (a guest is found by the phone number) and Caffelito Офис («Гости», «Бонусы гостей», «Специальные предложения»).
   Two programs, chosen in the Office: 'cup' = after n paid cups the next one is free, 'pts' = a percent of every receipt comes back as points (1 point = 1 sum).
   Offers go on top: birthday, was not here for a long time, first purchase, hours for guests. Of all offers that fit, the guest gets the best one.

   In the cloud, for the whole business (all its branches):
   - 'gset'      one document: the settings. Newest change wins, the Office writes it.
   - 'gp-…-<id>' one row per guest: {ph, n, bd 'MM-DD', at, by} or {del: 1, at}. Only here stand the number and the name, so a guest can be wiped out when they ask for it.
   - events of the kind 'guest': what a receipt changed, {g: id, k: 's' sale | 'r' refund | 'a' by hand | 'p' the row of the guest was written, st, pt, n, sum, u …}. Always differences,
     so two kasas can write at the same time and without the internet; added up in any order they give the same.
   - 'gst'       the sums so far, so that a new computer does not have to read every event since the first day.
   Every device keeps the sums (IndexedDB 'gst:<business>') and asks only for what is new. Own records that the cloud has not given back yet wait in the store of the page (kasa: S.gst). */
window.NGST=(()=>{
 const DAY=864e5,p2=n=>String(n).padStart(2,'0'),r100=v=>Math.round(v/100)*100,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const int=(v,a,b,d)=>{const n=Math.round(+v);return isFinite(n)&&v!==''&&v!=null?Math.min(b,Math.max(a,n)):d},num=n=>Math.round(n||0).toLocaleString('ru-RU').replace(/[\s\u00a0\u202f,]/g,' ');
 const many=(n,a,b,c)=>{const x=n%100,y=n%10;return x>10&&x<20||y>4||!y?c:y===1?a:b},cups=n=>n+' '+many(n,'чашка','чашки','чашек');

 /* ---------- Settings ---------- */
 const KIND={bday:'День рождения',sleep:'Давно не был',new:'Первая покупка',time:'По дням и часам'};
 const TPL=()=>[{id:'bday',k:'bday',n:'Кофе на день рождения',on:0,b:'gift',v:100,w:3},{id:'sleep',k:'sleep',n:'Мы скучали',on:0,b:'pct',v:20,w:30},{id:'new',k:'new',n:'Скидка за знакомство',on:0,b:'pct',v:10},{id:'morn',k:'time',n:'Утро для своих',on:0,b:'pct',v:50,a:'08:00',e:'10:00'}];
 const H=x=>/^\d\d:\d\d$/.test(x||'')?x:'',D=x=>/^\d{4}-\d\d-\d\d$/.test(x||'')?x:'',list=a=>[...new Set((Array.isArray(a)?a:[]).map(String).filter(Boolean))];
 const camp=c=>({id:String(c.id),k:KIND[c.k]?c.k:'time',n:String(c.n||'').trim().slice(0,40)||KIND[c.k]||'Предложение',on:c.on?1:0,b:c.b==='gift'?'gift':'pct',v:int(c.v,1,100,10),w:int(c.w,c.k==='sleep'?1:0,365,c.k==='sleep'?30:3),c:list(c.c),d:[...new Set((Array.isArray(c.d)?c.d:[]).map(Number).filter(x=>x>=1&&x<=7))].sort(),a:H(c.a),e:H(c.e),f:D(c.f),t:D(c.t)});
 function norm(o){o=o&&typeof o==='object'?o:{};return{v:1,on:o.on?1:0,mode:o.mode==='pts'?'pts':'cup',n:int(o.n,1,30,5),c:list(o.c),ad:o.ad===0||o.ad===false?0:1,pct:int(o.pct,1,50,5),share:int(o.share,1,100,50),day:int(o.day,1,10,5),camps:(Array.isArray(o.camps)?o.camps.filter(c=>c&&c.id):TPL()).map(camp),set:+o.set||0}}

 /* ---------- The number ---------- 998901234567: digits only, with the code of the country. '' = not a number. */
 const ph=s=>{let d=String(s??'').replace(/\D/g,'');if(d.length===9)d='998'+d;return d.length===12&&d.startsWith('998')||d.length>=10&&d.length<=15&&!d.startsWith('998')?d:''};
 const show=p=>p&&p.startsWith('998')&&p.length===12?`+998 ${p.slice(3,5)} ${p.slice(5,8)} ${p.slice(8,10)} ${p.slice(10)}`:p?'+'+p:'';
 /* The same number gives the same id on every kasa, also without the internet. */
 const h53=(s,seed)=>{let a=0xdeadbeef^seed,b=0x41c6ce57^seed;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36).padStart(11,'0')};
 const tn=()=>window.NC&&NC.place?NC.place.tenant_id:'',idOf=p=>{const s=tn()+'|'+p;return'g'+h53(s,7)+h53(s,1931)};

 /* ---------- Sums of a guest ----------
    st: paid cups collected (a free one takes n of them), pt: points, n: receipts, sum: paid, f / l: first and last visit, u: {offer:year → times used}, h: the last receipts [ts, kind, sum, cups, points, who, №, given]. */
 const zero=()=>({st:0,pt:0,n:0,sum:0,f:0,l:0,u:{},h:[]}),HL=12;
 function apply(r,o){['st','pt','n','sum'].forEach(k=>{if(o[k])r[k]+=o[k]});if(o.k==='p')return r;const t=+o.ts||0;if(o.k==='s'){r.f=r.f?Math.min(r.f,t):t;r.l=Math.max(r.l,t)}
  Object.entries(o.u||{}).forEach(([k,n])=>{r.u[k]=(r.u[k]||0)+n;if(!r.u[k])delete r.u[k]});
  r.h.push([t,o.k,o.sum||0,o.st||0,o.pt||0,o.by||'',o.no??'',(o.fa||0)+(o.ca||0)+(o.pu||0)]);r.h.sort((a,b)=>b[0]-a[0]||(a[6]>b[6]?-1:1));if(r.h.length>HL)r.h.length=HL;return r}
 const today=(r,cut,now)=>{const d=NR.bdayKey(now,cut);return r.h.filter(x=>x[1]==='s'&&NR.bdayKey(x[0],cut)===d).length};

 /* ---------- What an order gives ----------
    L: [{p price, q, c category, cup: 1 = a drink that counts, x: paid add-ons in the price, pct: discount that already lies on it (0 = none), per: 1 = price of a period}],
    rest: what is to pay before the guest's part, off: {cup, cmp} = not now, pts: 1 = pay with points.
    → {a: all together, g: [sum per line], free: cups, fa, cmp: {id, n, a, u}, pu: points used, st: cups added minus cups taken, cap: 1 = the day's limit is reached, e: [cups that count per line]}. */
 const until=(bd,w,now)=>{if(!/^\d\d-\d\d$/.test(bd||''))return 0;const t=new Date(now),t0=new Date(t.getFullYear(),t.getMonth(),t.getDate()),[m,d]=bd.split('-').map(Number);for(const y of[t.getFullYear()-1,t.getFullYear(),t.getFullYear()+1])if(Math.abs(Math.round((new Date(y,m-1,d)-t0)/DAY))<=w)return y;return 0};
 /* Does an offer fit this guest now? → the mark under which its use is counted ('' = may be used every time), null = no. */
 function fits(c,g,now){if(!c.on||c.f&&NPRC.ymd(new Date(now))<c.f||c.t&&NPRC.ymd(new Date(now))>c.t)return null;
  if(c.k==='bday'){const y=until(g.bd,c.w,now),k=c.id+':'+y;return y&&g.n>0&&!(g.u[k]>0)?k:null}   // somebody written down a minute ago gets nothing for a birthday
  if(c.k==='sleep')return g.n>0&&g.l&&now-g.l>=c.w*DAY?'':null;
  if(c.k==='new')return g.n<1&&!(g.u[c.id]>0)?c.id:null;
  return NPRC.live({d:c.d,a:c.a,b:c.e},now)?'':null}
 function calc(cfg,g,L,o){const now=o.now||Date.now(),none={a:0,g:L.map(()=>0),e:L.map(()=>0),free:0,fa:0,cmp:null,pu:0,st:0,cap:0};if(!cfg||!cfg.on||!g)return none;
  /* Every offer that fits is worked out together with the cups; the best for the guest counts, and at a draw the offer: a birthday passes, cups stay. */
  let best=solve(cfg,g,L,o,null,'',now);if(!(o.off||{}).cmp)cfg.camps.forEach(c=>{const u=fits(c,g,now);if(u===null)return;const R=solve(cfg,g,L,o,c,u,now);if(R.cmp&&(R.a>best.a||R.a===best.a&&!best.cmp))best=R});return best}
 function solve(cfg,g,L,{rest,off={},pts,cut=5},c,u,now){const R={a:0,g:L.map(()=>0),e:L.map(()=>0),free:0,fa:0,cmp:null,pu:0,st:0,cap:today(g,cut,now)>=cfg.day?1:0};
  let left=Math.max(0,rest);const give=(i,v)=>{v=Math.min(left,Math.max(0,r100(v)));R.g[i]+=v;left-=v;return v},net=l=>l.p*(1-(l.pct||0)/100),taken=L.map(()=>0);
  const ones=f=>L.flatMap((l,i)=>f(l)?Array.from({length:l.q-taken[i]},()=>i):[]).sort((a,b)=>net(L[a])-net(L[b]));   // single pieces, the cheapest first
  const hit=l=>!l.pct&&!l.per&&(c.c.length?c.c.includes(l.c):c.b==='gift'?l.cup:true),used=a=>{if(a)R.cmp={id:c.id,n:c.n,a,u}};
  if(c&&c.b==='gift'){const i=ones(hit)[0];if(i!==undefined){taken[i]++;used(give(i,L[i].p))}}
  if(cfg.mode==='cup'){const U=ones(l=>l.cup),E=U.length,b=Math.max(0,g.st);R.free=off.cup?0:Math.min(E,R.cap?Math.floor(b/cfg.n):Math.floor((b+E)/(cfg.n+1)));
   U.slice(0,R.free).forEach(i=>{taken[i]++;const l=L[i];R.fa+=give(i,(l.p-(cfg.ad?0:l.x||0))*(1-(l.pct||0)/100))});L.forEach((l,i)=>{if(l.cup&&!R.cap)R.e[i]=l.q-taken[i]});R.st=(R.cap?0:E-R.free)-R.free*cfg.n}
  if(c&&c.b!=='gift')used(L.reduce((s,l,i)=>s+(hit(l)?give(i,l.p*(l.q-taken[i])*c.v/100):0),0));
  if(cfg.mode==='pts'&&pts&&g.pt>0){R.pu=Math.floor(Math.min(g.pt,left*cfg.share/100)/100)*100;left-=R.pu}
  R.a=Math.max(0,rest)-left;return R}
 const earn=(cfg,paid,cap)=>cfg.mode==='pts'&&!cap?Math.max(0,Math.floor(paid*cfg.pct/100)):0;
 /* Words. */
 const nth=cfg=>`${cfg.n+1}-я чашка`,label=(cfg,R)=>[R.free?(R.free>1?`Бесплатно ${cups(R.free)}`:`${nth(cfg)} бесплатно`):'',R.cmp?R.cmp.n:'',R.pu?'Баллы':''].filter(Boolean).join(' + ');
 const state=(cfg,g)=>cfg.mode==='pts'?num(g.pt)+' '+many(Math.round(Math.abs(g.pt)),'балл','балла','баллов'):Math.max(0,g.st)>=cfg.n?'чашка бесплатно':Math.max(0,g.st)+' из '+cfg.n;
 const after=(cfg,g,pt)=>cfg.mode==='pts'?`${pt>0?`Начислено баллов: ${num(pt)}. `:''}Всего: ${num(g.pt)}`:Math.max(0,g.st)>=cfg.n?'Следующая чашка бесплатно!':`Чашек: ${Math.max(0,g.st)} из ${cfg.n}. Ещё ${cfg.n-Math.max(0,g.st)}, и следующая бесплатно`;
 const benefit=c=>c.b==='gift'?(c.c.length?'в подарок: '+c.c.join(', '):'напиток в подарок'):`−${c.v}%`+(c.c.length?' на '+c.c.join(', '):' на весь заказ');
 const bdT=b=>/^\d\d-\d\d$/.test(b||'')?`${+b.slice(3)} ${['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'][+b.slice(0,2)-1]}`:'';

 /* ---------- Memory ---------- */
 let G=null,T='',store={own:[],pp:{}},keep=()=>{},on=null,cfgAt='',cfg=norm({}),busy=null,ready=null;
 const blank=()=>({at:'',seen:{},base:{},prof:{},cnt:0});
 /* st: {own: records the cloud has not given back, pp: guests not sent yet, cfg}, save: writes it down. */
 function init(st,save,changed){store=st;store.own=Array.isArray(store.own)?store.own:[];store.pp=store.pp||{};if(store.cfg)cfg=norm(store.cfg);keep=save||keep;on=changed||null;return load()}
 async function load(){const t=tn();if(!t)return;if(T===t&&G)return ready;T=t;G=blank();if(store.tn&&store.tn!==t){store.own=[];store.pp={}}store.tn=t;
  return ready=(async()=>{try{const x=window.NST&&await NST.kvGet('gst:'+t);if(x&&x.base&&T===t)G={...blank(),...x}}catch(e){}prune();if(on)on()})()}
 const prune=()=>{const n=store.own.length;store.own=store.own.filter(o=>!G.seen[o.cid]);if(store.own.length!==n)keep()};
 function get(id){if(!G||!id)return null;const p={...(G.prof[id]||{}),...(store.pp[id]||{})};if(!p.ph||p.del)return null;const b=G.base[id],r=b?{...zero(),...b,u:{...b.u},h:b.h.slice()}:zero();
  store.own.forEach(o=>{if(o.g===id&&!G.seen[o.cid])apply(r,o)});return{id,ph:p.ph,n0:r.n,...r,nm:p.n||'',bd:p.bd||'',by:p.by||'',at:p.at||0}}
 /* For other pages: n is the name there; receipts are in v. */
 const pub=g=>g&&{...g,n:g.nm,v:g.n0};
 const find=x=>{const p=ph(x);return p?get(idOf(p)):null};
 const ids=()=>G?[...new Set([...Object.keys(G.prof),...Object.keys(store.pp)])]:[];
 const all=()=>ids().map(get).filter(Boolean);
 /* Four digits and more: the end of the number, or its beginning. */
 const look=(d,max=4)=>{d=String(d).replace(/\D/g,'');if(d.length<4||!G)return[];const out=[];for(const id of ids()){const p={...(G.prof[id]||{}),...(store.pp[id]||{})};if(p.del||!p.ph)continue;if(p.ph.endsWith(d)||p.ph.slice(3).startsWith(d)||p.ph.startsWith(d))out.push(get(id))}return out.sort((a,b)=>b.l-a.l).slice(0,max)};
 let seq=0;const send=o=>window.NC&&NC.queue('guest',(({cid,key,...x})=>x)(o),o.ts,o.key,o.br);
 /* A record: kept here at once, sent with the sales. */
 function put(o){const key=Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,6),x={ts:Date.now(),...o,key};x.cid=`${NC.device}:guest:${key}`;if(!tn())return null;store.own.push(x);send(x);return x}
 function save(p,by){const n=ph(p.ph);if(!n||!tn())return'';const id=idOf(n),was=get(id);store.pp[id]={ph:n,n:String(p.n??'').trim().slice(0,40)||(was?was.nm:''),bd:/^\d\d-\d\d$/.test(p.bd||'')?p.bd:was?was.bd:'',by:was&&was.by||by||'',at:Date.now(),...(was?{}:{nw:1})};keep();soon();return id}
 /* Clears what save() never clears: a wrong name or birthday. */
 function edit(id,p){const was=get(id);if(!was)return;store.pp[id]={ph:was.ph,n:String(p.n??was.nm).trim().slice(0,40),bd:p.bd??was.bd,by:was.by,at:Date.now(),set:1};keep();soon()}
 /* The guest asked to be forgotten: number and name go, and what was collected too. */
 function forget(id,by){const g=get(id);if(!g)return;if(g.st||g.pt)put({g:id,k:'a',st:-g.st,pt:-g.pt,by});store.pp[id]={del:1,at:Date.now()};keep();soon()}

 /* ---------- Cloud ---------- */
 const row=id=>`gp-${T}-${id}`,db=f=>NC.db(f);
 async function pushProf(){for(const id of Object.keys(store.pp)){const p=store.pp[id],{nw,set,...d}=p;const old=(await db(s=>s.from('device_snapshots').select('data').eq('tenant_id',T).eq('device',row(id)).limit(1)))[0];let x=d;
   /* Another kasa wrote the same guest meanwhile: its newer words stay, ours fill the gaps. */
   if(old&&old.data&&!d.del&&!old.data.del&&!set){const [a,b]=old.data.at>d.at?[old.data,d]:[d,old.data];x={...a,n:a.n||b.n||'',bd:a.bd||b.bd||'',by:old.data.by||a.by||''}}else if(old&&old.data&&old.data.del&&old.data.at>d.at)x=old.data;
   await db(s=>s.from('device_snapshots').upsert({tenant_id:T,branch_id:NC.place.branch_id,device:row(id),data:x,updated_at:new Date().toISOString()}));
   put({g:id,k:'p',by:d.by,...(nw&&!(old&&old.data&&!old.data.del)?{nw:1}:{})});G.prof[id]=x;if(store.pp[id]===p)delete store.pp[id];keep()}}
 async function rows(L){const out=[];for(let i=0;i<L.length;i+=40)out.push(...await db(s=>s.from('device_snapshots').select('device,data').eq('tenant_id',T).in('device',L.slice(i,i+40).map(row))));return out}
 const takeRow=r=>{const id=r.device.slice(4+T.length);G.prof[id]=r.data&&r.data.del?{del:1}:r.data};
 const PG=1000;
 async function read(){const fresh=!G.at;
  if(fresh){const c=await NC.getDoc('gst');if(c===undefined)throw Error('offline');if(c&&c.data&&c.data.base){G.base=c.data.base;G.at=c.data.at;G.seen={...c.data.seen}}
   for(let i=0;;i++){const L=await db(s=>s.from('device_snapshots').select('device,data').eq('tenant_id',T).like('device',`gp-${T}-%`).order('device').range(i*PG,i*PG+PG-1));L.forEach(takeRow);if(L.length<PG)break}}
  /* Five minutes are read twice: a record that was on its way while we asked would be missed otherwise. */
  const since=G.at?new Date(Date.parse(G.at)-3e5).toISOString():'',ask=new Set();let top=G.at,n=0;
  for(let i=0;;i++){const L=await db(s=>{let q=s.from('device_events').select('client_id,payload,received_at').eq('tenant_id',T).eq('kind','guest');if(since)q=q.gt('received_at',since).gt('happened_at',new Date(Date.parse(since)-60*DAY).toISOString());return q.order('received_at').order('client_id').range(i*PG,i*PG+PG-1)});
   L.forEach(r=>{if(G.seen[r.client_id])return;const o=r.payload||{};G.seen[r.client_id]=Date.parse(r.received_at);n++;if(!top||Date.parse(r.received_at)>Date.parse(top))top=r.received_at;if(!o.g)return;if(o.k==='p'){if(!fresh)ask.add(o.g)}else apply(G.base[o.g]=G.base[o.g]||zero(),o)});if(L.length<PG)break}
  if(ask.size)(await rows([...ask])).forEach(takeRow);
  if(top)G.at=top;const lim=Date.parse(G.at||0)-9e5;Object.keys(G.seen).forEach(k=>{if(G.seen[k]<lim)delete G.seen[k]});G.cnt+=n;
  if(n||fresh){try{if(window.NST)await NST.kvSet('gst:'+T,G)}catch(e){}prune()}
  /* The sums go up now and then, for computers that start from nothing. */
  if(G.cnt>=300&&await NC.putDoc('gst',{v:1,at:G.at,seen:G.seen,base:G.base}))G.cnt=0;return n}
 async function sync(){if(busy)return busy;if(!window.NC||!NC.place||!NC.ready||navigator.onLine===false)return null;
  return busy=(async()=>{try{await load();if(!G)return null;
    /* The settings first: without a program there is nothing to ask for. */
    const c=await NC.getDoc('gset',cfgAt||undefined);if(c===undefined)return null;if(c&&c.data&&!c.same){cfgAt=c.updated_at;cfg=norm(c.data);store.cfg=cfg;keep()}
    if(!cfg.on&&!sync.force&&!store.own.length&&!Object.keys(store.pp).length)return 0;
    await pushProf();const wait=new Set(NC.waiting());store.own.forEach(o=>{if(!wait.has(o.cid)&&Date.now()-o.ts>18e4)send(o)});
    const n=await read();sync.ok=Date.now();if((n||c&&!c.same)&&on)on();return n}catch(e){sync.err=String(e&&e.message||e);return null}finally{busy=null}})()}
 let st=null;const soon=(ms=1200)=>{clearTimeout(st);st=setTimeout(()=>busy?soon():sync(),ms)};
 async function saveCfg(c){c=norm({...c,set:Date.now()});const at=await NC.putDoc('gset',c);if(!at)return false;cfg=c;cfgAt=at;store.cfg=c;keep();return true}

 /* ---------- Pages of the Office ----------
    o: {cats: () → names, page, toast, many: several branches, brn: id → name}. */
 const css=`.ngs .sw2{display:flex;gap:14px;align-items:flex-start;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--line)}.ngs .sw2:last-child{border:0}.ngs .sw2>div:first-child{min-width:0;flex:1 1 260px}.ngs small{display:block;color:var(--mute);font-size:13px;line-height:1.4;margin-top:2px}.ngs h2{font-size:19px;margin:22px 0 8px}.ngs .sw2>.nrp-c,.ngs .sw2>.ro{flex:none}@media(max-width:560px){.ngs .sw2:has(>.ro){flex-wrap:wrap}}.ngs .n{width:76px!important;text-align:center}.ngs .ro{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:12px 0}.ngs .pic{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}.ngs .pic button{text-align:left;padding:14px 16px;border-radius:14px;border:1.5px solid var(--line);background:none;color:var(--ink);min-height:76px}.ngs .pic button.on{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}.ngs input,.ngs select{width:auto}.ngs label.i{display:inline-flex;gap:8px;align-items:center}.ngs .cmp{padding:4px 18px;margin-bottom:12px}.ngs .off{opacity:.72}.ngs .dots{letter-spacing:3px}`;
 let styled=false;const wrap=root=>{if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}const el=NREP.kit.box(root);el.classList.add('ngs');return el};
 const tog=(a,on,t)=>`<button class="nrp-c ${on?'on':''}" data-a="${a}" role="switch" aria-checked="${!!on}" aria-label="${esc(t)}">${on?'Включено':'Выключено'}</button>`;
 const catC=(L,sel,a,none)=>`<div class="ro" style="margin:8px 0"><button class="nrp-c ${sel.length?'':'on'}" data-a="${a}" data-c="" aria-pressed="${!sel.length}">${none}</button>${[...new Set([...L,...sel])].map(c=>`<button class="nrp-c ${sel.includes(c)?'on':''}" data-a="${a}" data-c="${esc(c)}" aria-pressed="${sel.includes(c)}">${esc(c)}</button>`).join('')}</div>`;
 const flip=(L,c)=>c?L.includes(c)?L.filter(x=>x!==c):[...L,c]:[];
 /* Draft with «Сохранить»: nothing reaches a kasa half written. */
 function draft(root,o,body,bind){const el=wrap(root);let E=norm(cfg),dirty=false,err='';
  const draw=()=>{el.innerHTML=body(E)+`<div class="ro" style="margin-top:18px"><button class="nrp-c on" data-a="save" ${dirty?'':'disabled'} style="min-height:48px;padding:0 24px;font-weight:700">Сохранить</button><span class="nrp-note ${err?'nrp-neg':''}" style="margin:0">${err?esc(err):dirty?'Есть несохранённые изменения':cfg.set?'Сохранено. Кассы получат в течение пяти минут':''}</span></div>`};
  const ch=()=>{dirty=true;err=''};
  el.onclick=async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.a==='save'){b.disabled=true;const bad=bind.check&&bind.check(E);if(bad){err=bad;return draw()}if(await saveCfg({...cfg,...bind.part(E)})){dirty=false;E=norm(cfg);o.toast('Сохранено')}else err='Нет связи с облаком, не сохранено';return draw()}const r=bind.click(E,b.dataset);if(r){if(r!=='view')ch();draw()}};
  el.onchange=e=>{if(bind.input(E,e.target)){ch();E=norm(E);draw()}};draw();return{get dirty(){return dirty},draw}}
 function program(root,o){return draft(root,o,E=>`<div class="card" style="padding:2px 18px"><div class="sw2"><div><b>Программа для гостей</b><small>На кассе в заказе появится кнопка «Гость». Гость называет номер телефона, касса помнит его чашки или баллы.</small></div>${tog('on',E.on,'Программа для гостей')}</div></div>
   <h2>Что получает гость</h2><div class="pic"><button data-a="mode" data-v="cup" class="${E.mode==='cup'?'on':''}" aria-pressed="${E.mode==='cup'}"><b>${E.n+1}-я чашка бесплатно</b><small>Проще объяснить: купил ${cups(E.n)}, следующая в подарок</small></button><button data-a="mode" data-v="pts" class="${E.mode==='pts'?'on':''}" aria-pressed="${E.mode==='pts'}"><b>Баллы ${E.pct}%</b><small>С каждого чека, ими платят часть следующего. 1 балл = 1 сум</small></button></div>
   ${E.mode==='cup'?`<div class="ro"><label class="i">Сколько чашек купить <input class="n" type="number" min="1" max="30" data-f="n" value="${E.n}"></label><span class="nrp-note" style="margin:0">следующая, ${E.n+1}-я, бесплатно. Если в заказе несколько напитков, бесплатным становится самый дешёвый.</span></div>
    <h2>Какие напитки считаются</h2>${catC(o.cats(),E.c,'cat','Все напитки в стакане')}<div class="card" style="padding:2px 18px"><div class="sw2"><div><b>Добавки в бесплатной чашке тоже бесплатно</b><small>Сироп, другое молоко, доп. шот. Выключите, и гость доплатит за них.</small></div>${tog('ad',E.ad,'Добавки бесплатно')}</div></div>`
   :`<div class="ro"><label class="i">Начислять, % <input class="n" type="number" min="1" max="50" data-f="pct" value="${E.pct}"></label><label class="i">Баллами можно оплатить до, % чека <input class="n" type="number" min="1" max="100" data-f="share" value="${E.share}"></label></div><p class="nrp-note">С чека 40 000 сум гость получит ${num(earn(E,40000))} баллов.</p>`}
   <h2>Защита</h2><div class="ro"><label class="i">Чеков в день, за которые начисляют одному гостю <input class="n" type="number" min="1" max="10" data-f="day" value="${E.day}"></label></div><p class="nrp-note">Чтобы никто не собирал чашки чужих покупок на свой номер. Кто приходит слишком часто, видно в «Гости» → «Итоги».</p>
   ${o.many?'<p class="nrp-note">Программа одна на все ваши точки: чашки, купленные в одной, действуют в другой.</p>':''}`,
  {part:E=>({on:E.on,mode:E.mode,n:E.n,c:E.c,ad:E.ad,pct:E.pct,share:E.share,day:E.day}),
   click(E,d){if(d.a==='on')E.on=E.on?0:1;else if(d.a==='ad')E.ad=E.ad?0:1;else if(d.a==='mode')E.mode=d.v;else if(d.a==='cat')E.c=flip(E.c,d.c);else return false;return true},
   input(E,x){if(!x.dataset.f)return false;if(x.value!=='')E[x.dataset.f]=+x.value;return true}})}
 function offers(root,o){let open='';const WD=NPRC.WD;return draft(root,o,E=>`${E.on?'':'<div class="banner">Программа для гостей выключена, поэтому предложения на кассе не работают. Включите её в «Бонусы гостей».</div>'}<p class="nrp-note" style="margin:0 0 12px">Скидки не складываются: если подходит несколько предложений, гость получает самое выгодное. На товар, который уже со скидкой, предложение не действует.</p>
   ${E.camps.map((c,i)=>`<div class="card cmp ${c.on?'':'off'}"><div class="sw2"><div><b>${esc(c.n)}</b><small>${KIND[c.k]}${c.k==='bday'?`, ±${c.w} дн.`:c.k==='sleep'?`: ${c.w} дн. и больше`:c.k==='time'?`: ${NPRC.days(c.d)}, ${NPRC.hours({a:c.a,b:c.e})}`:''} · ${esc(benefit(c))}${c.f||c.t?` · ${c.f?'с '+c.f.split('-').reverse().join('.'):''} ${c.t?'по '+c.t.split('-').reverse().join('.'):''}`:''}</small></div><div class="ro" style="margin:0"><button class="nrp-c" data-a="open" data-i="${i}" aria-expanded="${open===c.id}">${open===c.id?'Свернуть':'Изменить'}</button>${tog('con" data-i="'+i,c.on,c.n)}</div></div>
    ${open===c.id?`<div style="padding:4px 0 14px"><div class="ro"><label class="i">Название <input data-i="${i}" data-f="n" value="${esc(c.n)}" maxlength="40"></label>${c.k==='bday'?`<label class="i">Дней до и после <input class="n" type="number" min="0" max="30" data-i="${i}" data-f="w" value="${c.w}"></label>`:c.k==='sleep'?`<label class="i">Не был дней <input class="n" type="number" min="1" max="365" data-i="${i}" data-f="w" value="${c.w}"></label>`:''}</div>
     <div class="ro"><button class="nrp-c ${c.b==='pct'?'on':''}" data-a="b" data-i="${i}" data-v="pct">Скидка</button><button class="nrp-c ${c.b==='gift'?'on':''}" data-a="b" data-i="${i}" data-v="gift">Подарок: одна штука</button>${c.b==='pct'?`<label class="i"><input class="n" type="number" min="1" max="100" data-i="${i}" data-f="v" value="${c.v}"> %</label>`:''}</div>
     <small>На что</small>${catC(o.cats(),c.c,'cc" data-i="'+i,c.b==='gift'?'Любой напиток':'Весь заказ')}
     ${c.k==='time'?`<div class="ro">${WD.map((w,j)=>`<button class="nrp-c ${c.d.includes(j+1)?'on':''}" data-a="d" data-i="${i}" data-v="${j+1}" aria-pressed="${c.d.includes(j+1)}">${w}</button>`).join('')}<label class="i">с <input type="time" data-i="${i}" data-f="a" value="${c.a}"></label><label class="i">до <input type="time" data-i="${i}" data-f="e" value="${c.e}"></label></div>`:''}
     <div class="ro"><label class="i">Действует с <input type="date" data-i="${i}" data-f="f" value="${c.f}"></label><label class="i">по <input type="date" data-i="${i}" data-f="t" value="${c.t}"></label>${TPL().some(t=>t.id===c.id)?'':`<button class="nrp-c" data-a="rm" data-i="${i}">Удалить</button>`}</div>
     ${c.k==='bday'?'<p class="nrp-note">Один раз в год и только тем, кто уже покупал раньше.</p>':c.k==='new'?'<p class="nrp-note">Один раз на номер. Следите за «Итогами»: на выдуманные номера скидку тоже можно получить.</p>':''}</div>`:''}</div>`).join('')}
   <div class="ro"><button class="nrp-c" data-a="add">+ Своё предложение</button></div><p class="nrp-note">Скидка по часам для всех, а не только для гостей с номером: «Меню и цены» → «Периоды цен».</p>`,
  {part:E=>({camps:E.camps}),check:E=>{const c=E.camps.find(c=>c.on&&c.f&&c.t&&c.t<c.f);return c?`«${c.n}»: заканчивается раньше, чем начинается`:''},
   click(E,d){const c=E.camps[+d.i];if(d.a==='open'){open=open===c.id?'':c.id;return'view'}
    if(d.a==='con')c.on=c.on?0:1;else if(d.a==='b')c.b=d.v;else if(d.a==='cc')c.c=flip(c.c,d.c);else if(d.a==='d')c.d=c.d.includes(+d.v)?c.d.filter(x=>x!==+d.v):[...c.d,+d.v].sort();else if(d.a==='rm')E.camps.splice(+d.i,1);
    else if(d.a==='add'){const id='c'+Date.now().toString(36);E.camps.push(camp({id,k:'time',n:'Новое предложение',b:'pct',v:10}));open=id}else return false;return true},
   input(E,x){const f=x.dataset.f,c=E.camps[+x.dataset.i];if(!f||!c)return false;if(['v','w'].includes(f)){if(x.value!=='')c[f]=+x.value}else c[f]=x.value;return true}})}
 const SEG={all:['Все',()=>true],reg:['Постоянные',(g,t)=>g.n0>=5&&t-g.l<30*DAY],fresh:['Новые за 30 дней',(g,t)=>g.f&&t-g.f<30*DAY],away:['Не были 30 дней',(g,t)=>g.l&&t-g.l>=30*DAY],bd:['Скоро день рождения',(g,t)=>!!until(g.bd,14,t)]};
 function guests(root,o){const el=wrap(root),K=NREP.kit,S={tab:'list',seg:'all',q:'',id:'',sort:'',dir:-1,lim:200,ask:'',msg:'',days:30,ev:null,...o.state},dt=t=>t?new Date(t).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit'}):'—';if(o.state)Object.assign(o.state,S);const st=o.state||S;
  const card=g=>`<div class="card" style="padding:16px 18px;margin:0 0 14px"><div class="ro" style="margin:0;justify-content:space-between"><div><b style="font-size:20px">${esc(g.nm||'Без имени')}</b><small>${show(g.ph)}${g.bd?' · день рождения '+bdT(g.bd):''}${g.by?' · записал: '+esc(g.by):''}</small></div><button class="nrp-c" data-a="shut">Закрыть</button></div>
    <div class="ro"><label class="i">Имя <input data-f="nm" value="${esc(g.nm)}" maxlength="40"></label><label class="i">День рождения <select data-f="bdD" aria-label="День"><option value="">—</option>${Array.from({length:31},(_,i)=>`<option ${g.bd&&+g.bd.slice(3)===i+1?'selected':''}>${i+1}</option>`).join('')}</select><select data-f="bdM" aria-label="Месяц"><option value="">—</option>${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${g.bd&&+g.bd.slice(0,2)===i+1?'selected':''}>${bdT(p2(i+1)+'-01').split(' ')[1]}</option>`).join('')}</select></label><button class="nrp-c" data-a="ed">Сохранить</button></div>
    <div class="ro"><span>${cfg.mode==='pts'?`Баллы: <b>${num(g.pt)}</b>`:`Чашки: <b>${g.st}</b>, бесплатная за ${cfg.n}`}</span><label class="i">Прибавить или отнять <input class="n" type="number" data-f="adj" placeholder="+1"></label><button class="nrp-c" data-a="adj">Записать</button></div>
    ${g.h.length?K.table({sort:'',dir:-1},[{h:'Когда',d:'down',v:r=>r[0],t:r=>new Date(r[0]).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})},{h:'Что',v:r=>r[1],t:r=>r[1]==='s'?'Чек №'+esc(r[6]):r[1]==='r'?'Возврат, чек №'+esc(r[6]):'Исправлено вручную'},{h:'Сумма',r:1,v:r=>r[2],t:r=>r[2]?num(r[2]):''},{h:cfg.mode==='pts'?'Баллы':'Чашки',r:1,v:r=>r[cfg.mode==='pts'?4:3],t:r=>{const v=r[cfg.mode==='pts'?4:3];return v?(v>0?'+':'−')+num(Math.abs(v)):''}},{h:'Подарено',r:1,w:1,v:r=>r[7],t:r=>r[7]?num(r[7]):''},{h:'Кто',w:1,v:r=>r[5],t:r=>esc(r[5])}],g.h,'Последние чеки'):'<p class="nrp-note">Покупок ещё не было.</p>'}
    <div class="ro" style="margin-bottom:0">${st.ask===g.id?`<b>Стереть номер, имя и всё накопленное? Вернуть будет нельзя.</b><button class="nrp-c" data-a="del2">Да, стереть</button><button class="nrp-c" data-a="del0">Нет</button>`:'<button class="nrp-c" data-a="del">Стереть гостя</button><span class="nrp-note" style="margin:0">Если он сам об этом попросил.</span>'}</div></div>`;
  const cols=()=>[{h:'Гость',v:g=>g.nm||g.ph,t:g=>`<button data-g="${g.id}" style="border:0;background:none;color:inherit;text-align:left;padding:6px 0;min-height:44px"><b>${esc(g.nm||'Без имени')}</b><span class="nrp-s">${show(g.ph)}</span></button>`},{h:cfg.mode==='pts'?'Баллы':'Чашки',r:1,v:g=>cfg.mode==='pts'?g.pt:g.st,t:g=>state(cfg,g)},{h:'Чеков',r:1,v:g=>g.n0},{h:'Купил на',r:1,w:1,v:g=>g.sum,t:g=>num(g.sum)},{h:'Последний раз',r:1,d:1,v:g=>g.l,t:g=>dt(g.l)},{h:'День рождения',r:1,w:1,v:g=>g.bd||'',t:g=>g.bd?g.bd.slice(3)+'.'+g.bd.slice(0,2):''}];
  function listV(){const t=Date.now(),A=all(),q=st.q.trim().toLowerCase(),qd=q.replace(/\D/g,''),L=A.filter(g=>SEG[st.seg][1](g,t)&&(!q||g.nm.toLowerCase().includes(q)||qd.length>2&&g.ph.includes(qd))),g=st.id&&get(st.id);st.L=L;
   return`<div class="ro">${Object.entries(SEG).map(([k,[n,f]])=>`<button class="nrp-c ${st.seg===k?'on':''}" data-a="seg" data-v="${k}" aria-pressed="${st.seg===k}">${n}: ${A.filter(x=>f(x,t)).length}</button>`).join('')}</div><div class="ro"><input type="search" data-f="q" value="${esc(st.q)}" placeholder="Имя или номер" aria-label="Найти гостя"><button class="nrp-c" data-a="xls">Excel</button></div>${g?card(g):''}
    ${L.length?K.table(st,cols(),L,'Гости',null,'',st.lim)+(L.length>st.lim?`<div class="ro"><button class="nrp-c" data-a="more">Показать ещё (${L.length-st.lim})</button></div>`:''):`<div class="nrp-empty">${A.length?'Таких гостей нет.':'Гостей пока нет. На кассе в заказе нажмите «Гость» и наберите номер.'}</div>`}`}
  /* What the program brings and costs, and who has to be looked at. */
  function sumV(){const E=st.ev;if(!E)return'<p class="nrp-note">Загрузка…</p>';if(E==='bad')return'<div class="nrp-empty">Нет связи с облаком. <button class="nrp-c" data-a="again">Ещё раз</button></div>';const s=E.filter(o=>o.k==='s'),r=E.filter(o=>o.k==='r'),z=f=>s.reduce((a,o)=>a+(o[f]||0),0),By=new Map(),Day=new Map(),C=new Map();
   E.forEach(o=>{if(!'spa'.includes(o.k)||o.k==='p'&&!o.nw)return;const b=By.get(o.by||'—')||By.set(o.by||'—',{n:o.by||'—',c:0,nw:0,gv:0,adj:0}).get(o.by||'—');if(o.k==='s'){b.c++;b.gv+=(o.fa||0)+(o.ca||0)+(o.pu||0)}else if(o.k==='p')b.nw++;else b.adj++});
   s.forEach(o=>{const k=o.g+'|'+NPRC.ymd(new Date(o.ts)),d=Day.get(k)||Day.set(k,{g:o.g,ts:o.ts,c:0,by:new Set(),gv:0}).get(k);d.c++;d.by.add(o.by||'—');d.gv+=(o.fa||0)+(o.ca||0);if(o.cid2)C.set(o.cid2,[(C.get(o.cid2)||[0,0])[0]+1,(C.get(o.cid2)||[0,0])[1]+(o.ca||0)])});
   const odd=[...Day.values()].filter(d=>d.c>=3).sort((a,b)=>b.c-a.c).slice(0,30),G1=new Set(s.map(o=>o.g)).size;
   return`<div class="ro">${[7,30,90].map(d=>`<button class="nrp-c ${st.days===d?'on':''}" data-a="days" data-v="${d}">${d} дней</button>`).join('')}</div><div class="nrp-k"><div><small>Гостей пришло</small><b>${num(G1)}</b><span>новых: ${num(E.filter(o=>o.k==='p'&&o.nw).length)}</span></div><div><small>Их чеки</small><b>${num(s.length)}</b><span>на ${num(z('sum'))} сум</span></div><div><small>${cfg.mode==='pts'?'Оплачено баллами':'Бесплатные чашки'}</small><b>${num(cfg.mode==='pts'?z('pu'):z('free'))}</b><span>${cfg.mode==='pts'?'сум':'на '+num(z('fa'))+' сум по меню'}</span></div><div><small>Предложения</small><b>${num(s.filter(o=>o.ca).length)}</b><span>на ${num(z('ca'))} сум</span></div></div>
    ${C.size?`<p class="nrp-note">${[...C].map(([id,[n,a]])=>`${esc((cfg.camps.find(c=>c.id===id)||{}).n||'Удалённое предложение')}: ${n} на ${num(a)} сум`).join(' · ')}</p>`:''}${r.length?`<p class="nrp-note">Возвратов у гостей: ${r.length}. Чашки и баллы по ним сняты.</p>`:''}
    <h2>Кто записывал</h2>${By.size?K.table({sort:'',dir:-1},[{h:'Сотрудник',v:x=>x.n,t:x=>`<b>${esc(x.n)}</b>`},{h:'Чеков с гостем',r:1,d:1,v:x=>x.c},{h:'Новых гостей',r:1,v:x=>x.nw},{h:'Подарено, сум',r:1,v:x=>x.gv,t:x=>num(x.gv)},{h:'Исправлено вручную',r:1,w:1,v:x=>x.adj}],[...By.values()],'Гости по сотрудникам'):'<div class="nrp-empty">За эти дни чеков с гостями не было.</div>'}
    <h2>Проверьте</h2>${odd.length?`<p class="nrp-note">Три чека и больше за день на один номер. Бывает и честно, например, когда берут на весь офис.</p>`+K.table({sort:'',dir:-1},[{h:'Гость',v:x=>x.g,t:x=>{const g=get(x.g);return g?`<b>${esc(g.nm||'Без имени')}</b><span class="nrp-s">${show(g.ph)}</span>`:'стёртый гость'}},{h:'День',v:x=>x.ts,t:x=>dt(x.ts)},{h:'Чеков',r:1,d:1,v:x=>x.c},{h:'Подарено, сум',r:1,v:x=>x.gv,t:x=>num(x.gv)},{h:'Кто пробил',v:x=>[...x.by].join(', '),t:x=>esc([...x.by].join(', '))}],odd,'Частые чеки'):'<p class="nrp-note">Ничего странного: никто не приходил три раза за день.</p>'}`}
  const draw=()=>{const f=document.activeElement,q=f&&f.dataset&&f.dataset.f==='q'&&el.contains(f)?f.selectionStart:-1;el.innerHTML=`<div class="ro"><button class="nrp-c ${st.tab==='list'?'on':''}" data-a="tab" data-v="list">Список</button><button class="nrp-c ${st.tab==='sum'?'on':''}" data-a="tab" data-v="sum">Итоги</button></div>${st.msg?`<p class="nrp-note nrp-neg">${esc(st.msg)}</p>`:''}${st.tab==='list'?listV():sumV()}`;if(q>=0){const i=el.querySelector('[data-f=q]');i.focus();i.setSelectionRange(q,q)}};
  const pull=async()=>{st.ev=null;draw();const L=await NC.events(['guest'],Date.now()-st.days*DAY,Date.now()+DAY,true);st.ev=L?L.map(r=>r.payload):'bad';draw()};
  const v=f=>{const x=el.querySelector(`[data-f=${f}]`);return x?x.value:''};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,a=d.a;if(d.sort!==undefined&&st.tab==='list'){K.sortBy(st,b);return draw()}if(d.g){st.id=st.id===d.g?'':d.g;st.ask='';draw();return void(st.id&&el.querySelector('.card').scrollIntoView({block:'nearest'}))}if(!a)return;st.msg='';
   if(a==='tab'){st.tab=d.v;if(d.v==='sum')return pull()}else if(a==='seg'){st.seg=d.v;st.lim=200}else if(a==='more')st.lim+=300;else if(a==='shut')st.id='';else if(a==='del')st.ask=st.id;else if(a==='del0')st.ask='';else if(a==='days'){st.days=+d.v;return pull()}else if(a==='again')return pull();
   else if(a==='del2'){forget(st.id,o.who());st.id=st.ask='';o.toast('Гость стёрт')}
   else if(a==='ed'){const D=v('bdD'),M=v('bdM');if(!!D!==!!M){st.msg='Выберите и день, и месяц';return draw()}edit(st.id,{n:v('nm'),bd:D?p2(M)+'-'+p2(D):''});o.toast('Сохранено')}
   else if(a==='adj'){const n=Math.round(+v('adj'));if(!n)return;put({g:st.id,k:'a',[cfg.mode==='pts'?'pt':'st']:n,by:o.who()});keep();soon();o.toast('Записано')}
   else if(a==='xls')return NREP.xls('Гости',{head:['Имя','Телефон','День рождения','Чашки','Баллы','Чеков','Купил на','Первый раз','Последний раз'],rows:st.L.map(g=>[g.nm,'+'+g.ph,g.bd?g.bd.slice(3)+'.'+g.bd.slice(0,2):'',g.st,g.pt,g.n0,g.sum,dt(g.f),dt(g.l)])});
   draw()};
  el.oninput=e=>{if(e.target.dataset.f==='q'){st.q=e.target.value;st.lim=200;draw()}};if(st.tab==='sum')pull();else draw();return{draw:()=>{const f=document.activeElement;if(st.tab==='list'&&!(f&&el.contains(f)&&/INPUT|SELECT/.test(f.tagName)))draw()}}}
 return{norm,ph,show,idOf,apply,zero,calc,earn,fits,label,state,after,nth,benefit,bdT,cups,num,KIND,init,sync,soon,put,edit,forget,look,program,offers,guests,all:()=>all().map(pub),raw:get,find:x=>pub(find(x)),get:id=>pub(get(id)),save,get cfg(){return cfg},get on(){return!!(cfg.on&&tn()&&G)},get waiting(){return store.own.length+Object.keys(store.pp).length}}
})();
