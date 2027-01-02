/* The kasa and the Telegram bot that keeps hours and wages («Ещё» → «Бот смен»). A start of work made on the kasa goes to the bot with its own time;
   without the internet it waits here. Every 5 seconds the kasa says that it runs: only while it is silent may a phone start a shift in this shop.
   'nero-up' keeps when this kasa was running, so that afterwards it can tell the bot whether a start from a phone was needed.
   Nothing is sent before an address and a code are set. */
window.NLNK=(()=>{
 const CF='nero-bot',Q='nero-bot-q',UP='nero-up',GAP=30000,KEEP=14*86400000;
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 let ppl=[],ok=0,err='',busy=null,was=[];
 const conf=()=>get(CF,{}),set=c=>{put(CF,{url:String(c.url||'').replace(/\/+$/,''),code:c.code||''});ppl=[];ok=0;err='';had={};pc()};
 /* Nero.exe: starts with Windows, and a silent part of it says «the computer is on» while the kasa is closed (src-tauri/src/watch.rs). An older exe does not know the command. */
 const pc=()=>{const f=window.__TAURI__?.core?.invoke,c=conf();if(f&&localStorage.getItem(CF))f('pc_watch',{url:c.url&&c.code?c.url:'',code:c.code||''}).catch(()=>{})};
 const on=()=>{const c=conf();return !!(c.url&&c.code)};
 function alive(){const n=Date.now(),L=get(UP,[]).filter(x=>x[1]>n-KEEP&&x[0]<=n+GAP),l=L.at(-1);if(l&&n-l[1]<GAP&&n>=l[0])l[1]=Math.max(l[1],n);else L.push([n,n]);put(UP,L.slice(-500))}
 const ran=t=>get(UP,[]).some(([a,b])=>t>=a&&t<=b);
 function start(u,ts){if(!on()||!u.bot)return;ends();put(Q,[...get(Q,[]),{id:`${window.NC?NC.device:'kasa'}:${ts}:${u.bot}`,k:'start',uid:u.bot,ts}]);tick()}
 /* open: unpaid orders and people at work here. The last person cannot close in the bot while an order waits.
 A day of work that ended on the kasa goes to the bot once, in order with the starts. A day ended in the bot ends here too. */
 let E={ended:()=>[],end(){},open:()=>({})};const work=e=>{E=e},ends=()=>{const L=on()?E.ended():[];if(L.length)put(Q,[...get(Q,[]),...L.map(x=>({id:`${window.NC?NC.device:'kasa'}:${x.ts}:${x.uid}:end`,k:'end',...x}))]);return L.length};
 async function go(){const c=conf();if(!c.url||!c.code)return;ends();const live=cardsOut();const ev=get(Q,[]).slice(0,50),told=was,ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),15000);
  try{const r=await fetch(c.url+'/api/kasa',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({code:c.code,every:HB,open:E.open(),dev:window.NC?NC.device:'kasa',ev,was:told,...(G.get()?{geo:G.get()}:{}),...await app(c.code),...live}),signal:ctl.signal}),a=await r.json().catch(()=>({}));
   if(!r.ok||!a.ok){err=r.status===403?'Бот не принял код точки':`Бот ответил ошибкой (${r.status})`;return}
   const done=new Set(a.done||[]);put(Q,get(Q,[]).filter(x=>!done.has(x.id)));ppl=a.people||[];if(Array.isArray(a.off))E.end(a.off);if('grp'in a)put(CF+'-grp',a.grp?1:0);if(a.geo){const g=G.get();gOk=a.geo.at;if(!g||a.geo.at>g.at)G.set(a.geo)}if(live.cards)await cardsIn(live,a);was=(a.ask||[]).map(x=>({id:x.id,up:ran(x.ts)?1:0}));ok=Date.now();err='';if(was.length)again=true}
  catch(e){err='Нет связи с ботом: время начала смены ждёт на кассе'}finally{clearTimeout(t)}}
 /* Who may start from the phone app: name, person of the bot, and the PIN only as a print of it. */
 let W=()=>[];const who=f=>{W=f};
 const app=async code=>{try{const p=window.NC&&NC.place;if(!p||!p.branch_id)return{};const o=[];for(const u of W())o.push({u:u.bot,n:u.n,h:[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code+':'+u.pin)))].map(b=>b.toString(16).padStart(2,'0')).join('')});return{app:{branch:p.branch_id,who:o}}}catch(e){return{}}};
 /* The place of the shop (place.js): the newest of the two sides wins. */
 let G={get:()=>null,set(){}},gOk=-1;const geo=g=>{G=g},tells=()=>on()&&!!get(CF+'-grp',0),geoOk=()=>{const g=G.get();return !!g&&g.at===gOk};
 /* «Касса» in Nero on the phone (phone.js): only what changed since the bot last had it, and back what was written there. Only the main kasa does this. */
 let P={cards:()=>null,take:async()=>null},had={},opd=[];const phone=p=>{P=p};
 function cardsOut(){let L=null;try{L=P.cards()}catch(e){console.warn('phone',e)}if(!L)return{};const out={};for(const k in L){const s=JSON.stringify(L[k]);if(had[k]!==s)out[k]=L[k]}for(const k in had)if(!(k in L))out[k]=null;return{cards:out,opd:opd.slice(0,100)}}
 async function cardsIn(live,a){if(!Array.isArray(a.cards))return;for(const k in live.cards)if(live.cards[k]===null)delete had[k];else had[k]=JSON.stringify(live.cards[k]);
  const there=new Set(a.cards);for(const k in had)if(!there.has(k))delete had[k];a.cards.forEach(k=>{if(!(k in had))had[k]=''});const sent=new Set(live.opd.map(x=>x[0]));opd=opd.filter(x=>!sent.has(x[0]));
  for(const o of a.ops||[]){if(sent.has(o.id)||opd.some(x=>x[0]===o.id))continue;const r=await P.take(o).catch(e=>{console.warn('phone',e);return null});if(r)opd.push([o.id,r]),again=true}}
 let again=false;const tick=()=>busy?(again=true,busy):busy=(async()=>{for(let i=0;i<4;i++){again=false;await go();if(!again)break}})().finally(()=>busy=null);
  /* Short «I run»: the phone offers the start about 20 seconds after the last one. */
 let hbB=0;const HB=5;let hbE=null;const hb=async()=>{const c=conf();if(!c.url||!c.code||hbB||!ok)return;hbB=1;const x=new AbortController(),t=setTimeout(()=>x.abort(),HB*1000);try{const r=await fetch(c.url+'/api/kasa',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({code:c.code,hb:1,every:HB,open:E.open()}),signal:x.signal}),a=await r.json();if(a.op)tick();if(a.end!=null&&a.end!==hbE){if(hbE!==null)tick();hbE=a.end}}catch(e){}finally{clearTimeout(t);hbB=0}};
 setInterval(tick,60000);setInterval(()=>{alive();hb()},HB*1000);alive();setTimeout(()=>{tick();pc()},1500);addEventListener('online',tick);
 return{conf,set,on,start,tick,phone,who,work,geo,geoOk,tells,ran,people:()=>ppl,state:()=>({ok,err,q:get(Q,[]).length})}
})();
