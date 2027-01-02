/* The kasa and the Telegram bot that keeps hours and wages («Ещё» → «Бот смен»). A start of work made on the kasa goes to the bot with its own time;
   without the internet it waits here. Every 5 seconds the kasa says that it runs: only while it is silent may a phone start a shift in this shop.
   'nero-up' keeps when this kasa was running, so that afterwards it can tell the bot whether a start from a phone was needed.
   Nothing is sent before an address and a code are set. */
window.NLNK=(()=>{
 const CF='nero-bot',Q='nero-bot-q',UP='nero-up',GAP=30000,KEEP=14*86400000;
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
 let ppl=[],ok=0,err='',busy=null,was=[];
 const conf=()=>get(CF,{}),set=c=>{put(CF,{url:String(c.url||'').replace(/\/+$/,''),code:c.code||''});ppl=[];ok=0;err='';pc()};
 /* Nero.exe: starts with Windows, and a silent part of it says «the computer is on» while the kasa is closed (src-tauri/src/watch.rs). An older exe does not know the command. */
 const pc=()=>{const f=window.__TAURI__?.core?.invoke,c=conf();if(f&&localStorage.getItem(CF))f('pc_watch',{url:c.url&&c.code?c.url:'',code:c.code||''}).catch(()=>{})};
 const on=()=>{const c=conf();return !!(c.url&&c.code)};
 function alive(){const n=Date.now(),L=get(UP,[]).filter(x=>x[1]>n-KEEP&&x[0]<=n+GAP),l=L.at(-1);if(l&&n-l[1]<GAP&&n>=l[0])l[1]=Math.max(l[1],n);else L.push([n,n]);put(UP,L.slice(-500))}
 const ran=t=>get(UP,[]).some(([a,b])=>t>=a&&t<=b);
 function start(u,ts){if(!on()||!u.bot)return;put(Q,[...get(Q,[]),{id:`${window.NC?NC.device:'kasa'}:${ts}:${u.bot}`,k:'start',uid:u.bot,ts}]);tick()}
 async function go(){const c=conf();if(!c.url||!c.code)return;const ev=get(Q,[]).slice(0,50),told=was,ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),15000);
  try{const r=await fetch(c.url+'/api/kasa',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({code:c.code,every:HB,dev:window.NC?NC.device:'kasa',ev,was:told,...(G.get()?{geo:G.get()}:{})}),signal:ctl.signal}),a=await r.json().catch(()=>({}));
   if(!r.ok||!a.ok){err=r.status===403?'Бот не принял код точки':`Бот ответил ошибкой (${r.status})`;return}
   const done=new Set(a.done||[]);put(Q,get(Q,[]).filter(x=>!done.has(x.id)));ppl=a.people||[];if('grp'in a)put(CF+'-grp',a.grp?1:0);if(a.geo){const g=G.get();gOk=a.geo.at;if(!g||a.geo.at>g.at)G.set(a.geo)}was=(a.ask||[]).map(x=>({id:x.id,up:ran(x.ts)?1:0}));ok=Date.now();err='';if(was.length)again=true}
  catch(e){err='Нет связи с ботом: время начала смены ждёт на кассе'}finally{clearTimeout(t)}}
 /* The place of the shop (place.js): the newest of the two sides wins. */
 let G={get:()=>null,set(){}},gOk=-1;const geo=g=>{G=g},tells=()=>on()&&!!get(CF+'-grp',0),geoOk=()=>{const g=G.get();return !!g&&g.at===gOk};
 let again=false;const tick=()=>busy?(again=true,busy):busy=(async()=>{for(let i=0;i<4;i++){again=false;await go();if(!again)break}})().finally(()=>busy=null);
  /* Short «I run»: the phone offers the start about 20 seconds after the last one. */
 let hbB=0;const HB=5;const hb=async()=>{const c=conf();if(!c.url||!c.code||hbB||!ok)return;hbB=1;const x=new AbortController(),t=setTimeout(()=>x.abort(),HB*1000);try{await fetch(c.url+'/api/kasa',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({code:c.code,hb:1,every:HB}),signal:x.signal})}catch(e){}finally{clearTimeout(t);hbB=0}};
 setInterval(tick,60000);setInterval(()=>{alive();hb()},HB*1000);alive();setTimeout(()=>{tick();pc()},1500);addEventListener('online',tick);
 return{conf,set,on,start,tick,geo,geoOk,tells,ran,people:()=>ppl,state:()=>({ok,err,q:get(Q,[]).length})}
})();
