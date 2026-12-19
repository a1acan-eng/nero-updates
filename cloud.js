/* Nero cloud: sends what the kasa records to Supabase, without ever making the kasa wait for the internet.
   Every new sale, refund, expense, journal entry and Z report first goes into a local outbox ('nero-outbox'),
   then is sent when there is a connection. Each event has its own id, so a resend is stored once.
   A full copy of the kasa's data also goes up every few minutes (device_snapshots) as a backup.
   The publishable key below is meant to ship in apps; what it can reach is decided by row level security. */
window.NC=(()=>{
 const URL='https://ongwkbfhqhqynkjwvqjz.supabase.co',KEY='sb_publishable_IWtNPK18M7OlOgLUdC0mzQ_8Z70MiSK';
 const WGAP=8000,OB='nero-outbox',PL='nero-place',DV='nero-device',MAX=20000;
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}};
 const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
 let device=localStorage.getItem(DV);if(!device){device=(window.NERO_DEVICE_KIND||'kasa')+'-'+Math.random().toString(36).slice(2,8);localStorage.setItem(DV,device)}
 const sb=window.supabase&&window.supabase.createClient?window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'nero-auth'}}):null;
 let place=get(PL,null),state='idle',lastErr='',lastOk=0,busy=false,snapAt=0,snapData=null,walData=null,walAt=0,walSig='';const subs=[];
 const emit=()=>subs.forEach(f=>{try{f()}catch(e){}});
 /* Kasa, office and Wallet windows on one computer share one sign-in ('nero-auth'). When one window renews it, the old
    one in the other windows stops working; so each window takes the renewed sign-in, and on an "expired" answer it
    picks up the newest one (or renews it) and tries again, instead of showing «Облако: ошибка». */
 const authRaw=()=>{try{const r=JSON.parse(localStorage.getItem('nero-auth')||'null');return r&&(r.access_token?r:r.currentSession)||null}catch(e){return null}};
 const expired=e=>/jwt|expired|invalid.*token|401|PGRST30/i.test(String(e&&(e.message||e.code||e.status)||e));
 let renewing=null;
 const renew=()=>renewing||(renewing=(async()=>{try{const t=authRaw();
   if(t&&t.access_token&&t.refresh_token&&t.expires_at*1000>Date.now()+30000){const {error}=await sb.auth.setSession({access_token:t.access_token,refresh_token:t.refresh_token});if(!error)return true}
   const {error}=await sb.auth.refreshSession();return !error}catch(e){return false}finally{setTimeout(()=>renewing=null,0)}})());
 /* Sign-in lost (session ended on the server or was removed): say so plainly instead of the table error an anonymous request gets. */
 const SIGNIN_MSG='Вход в облако закончился. Нажмите «Выйти» и войдите снова: продажи ждут в кассе и уйдут после входа.';
 const gone=()=>{state='signin';lastErr=SIGNIN_MSG};
 const live=async()=>{try{const {data:{session}}=await sb.auth.getSession();if(session)return true}catch(e){}if(place){gone();emit()}return false};
 if(sb)sb.auth.onAuthStateChange((ev,ses)=>{if(ev==='SIGNED_OUT'&&place){gone();emit()}});
 if(sb)addEventListener('storage',e=>{if(e.key!=='nero-auth'||!e.newValue)return;const t=authRaw();
  if(t&&t.access_token&&t.refresh_token)sb.auth.setSession({access_token:t.access_token,refresh_token:t.refresh_token}).then(()=>{if(state==='error')flush()}).catch(()=>{})});
 const outbox=()=>get(OB,[]);
 /* Queue an event. Never throws: the sale is already saved on the kasa, the cloud copy is extra. */
 function queue(kind,payload,ts,key){const o=outbox();const id=`${device}:${kind}:${key??ts}`;
  if(o.some(x=>x.client_id===id))return;o.push({client_id:id,kind,payload,happened_at:new Date(ts||Date.now()).toISOString()});
  if(o.length>MAX)o.splice(0,o.length-MAX);put(OB,o);emit();soon()}
 let t=null;const soon=()=>{clearTimeout(t);t=setTimeout(flush,1500)};
 async function flush(again){let retry=false;
  if(busy||!sb||!place)return;if(navigator.onLine===false){state='offline';emit();return}
  busy=true;try{
   const {data:{session}}=await sb.auth.getSession();if(!session){gone();return}
   for(let round=0;round<20;round++){const o=outbox();if(!o.length)break;const part=o.slice(0,100);
    const rows=part.map(e=>({...e,tenant_id:place.tenant_id,branch_id:place.branch_id,device}));
    const {error}=await sb.from('device_events').upsert(rows,{onConflict:'client_id',ignoreDuplicates:true});
    if(error)throw error;const sent=new Set(part.map(e=>e.client_id));put(OB,outbox().filter(e=>!sent.has(e.client_id)))}
   /* Small summary for Nero Wallet on phones: sent at most once a minute, only when it changed. */
   if(walData&&Date.now()-walAt>WGAP){const js=JSON.stringify({...walData,at:0});let h=0;for(let i=0;i<js.length;i++)h=(h*31+js.charCodeAt(i))|0;const sig=js.length+':'+h;
    if(sig!==walSig){const {error}=await sb.from('device_snapshots').upsert({tenant_id:place.tenant_id,branch_id:place.branch_id,device:'wallet-'+(place.branch_id||place.tenant_id),data:walData,updated_at:new Date().toISOString()});if(error)throw error;walSig=sig}
    walAt=Date.now();walData=null}
   /* Full backup of the kasa's data: every 30 minutes (the event log above already holds every sale). */
   if(snapData&&Date.now()-snapAt>1800000){const {error}=await sb.from('device_snapshots').upsert({tenant_id:place.tenant_id,branch_id:place.branch_id,device,data:snapData,updated_at:new Date().toISOString()});
    if(error)throw error;snapAt=Date.now();snapData=null}
   state='ok';lastOk=Date.now();lastErr=''}
  catch(e){if(!again&&expired(e)&&await renew())retry=true;else{state='error';lastErr=String(e&&e.message||e).slice(0,160)}}
  finally{busy=false;if(!retry)emit()}
  if(retry)return flush(true)}
 /* Full backup: kept in memory, sent at most every 3 minutes. */
 const snapshot=d=>{snapData=d};
 /* Wallet summary goes up a few seconds after each change (sale, expense, shift), at most once per WGAP. */
 let wt=null;const wallet=d=>{walData=d;if(wt)return;wt=setTimeout(()=>{wt=null;flush()},Math.max(1500,WGAP-(Date.now()-walAt)+200))};
 /* Wallet on a phone: newest summary from the shop's kasa. */
 async function walletGet(known){if(!sb||!place)return null;if(!await live())return null;
  /* Cheap check first: only the time of the newest summary; the full summary is fetched only when it changed. */
  if(known){const {data:h,error:e0}=await sb.from('device_snapshots').select('updated_at').like('device','wallet-%').order('updated_at',{ascending:false}).limit(1);if(e0){lastErr=e0.message;if(expired(e0))renew();return null}if(h&&h[0]&&h[0].updated_at===known)return{same:true}}
  const {data,error}=await sb.from('device_snapshots').select('data,updated_at').like('device','wallet-%').order('updated_at',{ascending:false}).limit(1);if(error){lastErr=error.message;if(expired(error))renew();return null}return data&&data[0]||null}
 /* Expenses written on phones (other devices), for the kasa to add to its shift. */
 async function remoteEvents(kind,since){if(!sb||!place)return [];if(!await live())return [];const {data,error}=await sb.from('device_events').select('client_id,payload,received_at').eq('kind',kind).neq('device',device).gt('received_at',since||'1970-01-01').order('received_at').limit(200);if(error){lastErr=error.message;if(expired(error))renew();return []}return data||[]}
 async function signIn(email,password){if(!sb)throw new Error('Модуль облака не загружен');
  const {error}=await sb.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;
  const {data,error:e2}=await sb.rpc('my_places');if(e2)throw e2;
  const p=(data||[]).find(x=>x.branch_id)||(data||[])[0];if(!p){await sb.auth.signOut();throw new Error('Этот аккаунт ещё не привязан к заведению')}
  place={tenant_id:p.tenant_id,tenant:p.tenant,branch_id:p.branch_id,branch:p.branch,email:email.trim()};put(PL,place);state='idle';emit();flush();return place}
 /* Latest menu published by the network office (RLS returns only our network's). */
 async function menu(){if(!sb||!place)return null;if(!await live())return null;const {data,error}=await sb.from('menu_docs').select('data,version,updated_at').order('updated_at',{ascending:false}).limit(1);
  if(error){lastErr=error.message;if(expired(error))renew();return null}return data&&data[0]||null}
 async function publishMenu(doc){if(!sb||!place)throw new Error('Сначала войдите в облако');const {data:nets,error}=await sb.rpc('my_networks');if(error)throw error;
  const n=(nets||[]).find(x=>x.hq_role==='hq_admin');if(!n)throw new Error('У этого аккаунта нет прав офиса сети');
  const {data:old}=await sb.from('menu_docs').select('version').eq('network_id',n.network_id).maybeSingle();
  const v=(old&&old.version||0)+1;const {error:e2}=await sb.from('menu_docs').upsert({network_id:n.network_id,data:doc,version:v,updated_at:new Date().toISOString()});if(e2)throw e2;return{version:v,network:n.name}}
 async function signOut(){if(sb)await sb.auth.signOut();place=null;localStorage.removeItem(PL);state='idle';emit()}
 setInterval(flush,20000);addEventListener('online',flush);addEventListener('offline',()=>{state='offline';emit()});
 setTimeout(flush,2000);
 /* Office pages (Telegram settings): plain table reads and RPCs with the shared sign-in. */
 const db=async(f)=>{if(!sb||!place)throw new Error('Сначала войдите в облако на кассе');if(!await live())throw new Error(SIGNIN_MSG);
  let r=await f(sb);if(r.error&&expired(r.error)&&await renew())r=await f(sb);if(r.error)throw r.error;return r.data};
 return{db,queue,flush,snapshot,wallet,walletGet,remoteEvents,signIn,signOut,menu,publishMenu,on:f=>subs.push(f),device,
  get ready(){return !!sb},get place(){return place},get state(){return state},get error(){return lastErr},get lastOk(){return lastOk},pending:()=>outbox().length}
})();
