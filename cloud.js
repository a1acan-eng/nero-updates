/* Nero cloud: sends what the kasa records to Supabase, without ever making the kasa wait for the internet.
   Every new sale, refund, expense, journal entry and Z report first goes into a local outbox ('nero-outbox'),
   then is sent when there is a connection. Each event has its own id, so a resend is stored once.
   A copy of the kasa's working data also goes up every half hour (device_snapshots) as a backup.
   The publishable key below is meant to ship in apps; what it can reach is decided by row level security. */
window.NC=(()=>{
 const URL='https://ongwkbfhqhqynkjwvqjz.supabase.co',KEY='sb_publishable_IWtNPK18M7OlOgLUdC0mzQ_8Z70MiSK';
 const DAY=86400000,WGAP=8000,OB='nero-outbox',PL='nero-place',DV='nero-device',VW='nero-view',PS='nero-places',WAS='nero-place-was',NT='nero-net';
 const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??d}catch(e){return d}};
 const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
 /* Every kind of page (kasa, wallet, office, owner) has its own device id, also when they are opened in one browser: the kasa takes expenses
    only from 'wallet-…' devices, so a phone that opened another page first must not send them under that page's name. */
 const KIND=(window.NERO_DEVICE_KIND||'kasa')+'-',devId=()=>{const own=k=>{const v=localStorage.getItem(k);return v&&v.startsWith(KIND)?v:''};let v=own(DV)||own(DV+'-'+KIND);
  if(!v){v=KIND+Math.random().toString(36).slice(2,8);try{localStorage.setItem(localStorage.getItem(DV)?DV+'-'+KIND:DV,v)}catch(e){}}return v};
 const device=devId();
 const sb=window.supabase&&window.supabase.createClient?window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'nero-auth'},...(window.NCLK?{global:{fetch:NCLK.fetch}}:{})}):null;
 /* A device works in one branch: place. The kasa, Office and Wallet windows of one computer share it. A page that was sent to look at another branch
    (goTo: Office, owner, Wallet) keeps that in 'nero-view', so the kasa of this computer never moves along. */
 const isK=KIND==='kasa-',view=()=>{const h=get(PL,null),v=isK||!h?null:get(VW,null);return v&&v.tenant_id?{...v,email:h.email}:h};
 let place=view(),state='idle',lastErr='',lastOk=0,busy=false,snapAt=0,snapData=null,walData=null,walAt=0,walSig='';const subs=[];
 /* The kasa doubts the computer's clock (clock.js): any answer of the database tells the time, even a refusal. */
 if(window.NCLK&&sb)NCLK.from(()=>place?NCLK.fetch(URL+'/rest/v1/menu_docs?select=version&limit=1',{headers:{apikey:KEY},cache:'no-store'}):Promise.reject(Error('no cloud')));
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
 /* A slow cloud is not a lost sign-in: while one is still kept here (a refused one is removed by the library), only this request fails. */
 const SLOW_MSG='Облако сейчас отвечает слишком долго',late=()=>{if(!authRaw())return false;lastErr=SLOW_MSG;return true};
 const live=async()=>{try{const {data:{session}}=await sb.auth.getSession();if(session)return true}catch(e){}if(place&&!late()){gone();emit()}return false};
 /* The library reads the sign-in from 'nero-auth' before every request, so a renewed one of another window is used by itself. Never save it again here
    (setSession): that wakes the other windows, which save theirs, and with a slow cloud this went on without end (170 000 requests in one hour). */
 if(sb)sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&place){gone();emit()}});
 if(sb)addEventListener('storage',e=>{if(e.key==='nero-auth'&&e.newValue&&state==='error')soon()});
 /* The outbox is parsed again only when it changed (another window may write it too). */
 let obRaw=null,obArr=[];
 /* Another window moved this browser to another branch: a page that stayed open would go on writing into the old one. */
 if(!isK)addEventListener('storage',e=>{if(e.key!==VW&&e.key!==PL||!place)return;const v=view();if(v&&v.branch_id!==place.branch_id)location.reload()});
 const outbox=()=>{const r=localStorage.getItem(OB)||'[]';if(r!==obRaw){try{obArr=JSON.parse(r)||[]}catch(e){obArr=[]}obRaw=r}return obArr};
 /* Queue events: [kind, payload, time, key, other branch it is for]. An event keeps the branch it was made in, also when it is sent later, after the device
    has moved to another one. Returns false when the browser has no room for them: then the caller keeps them and
    offers them again later (nothing is dropped). Never throws: the sale is already saved on the kasa, the cloud copy is extra. */
 function queueAll(list){if(!list.length)return true;const o=outbox().slice(),have=new Set(o.map(x=>x.client_id));
  list.forEach(([kind,payload,ts,key,to])=>{const id=`${device}:${kind}:${key??ts}`;if(have.has(id))return;have.add(id);
   o.push({client_id:id,kind,payload,happened_at:new Date(ts||Date.now()).toISOString(),device,...(place?{tenant_id:place.tenant_id,branch_id:to||place.branch_id||null}:{})})});
  if(!put(OB,o)){state='error';lastErr='Память браузера заполнена';emit();return false}emit();soon();return true}
 const queue=(kind,payload,ts,key,to)=>queueAll([[kind,payload,ts,key,to]]);
 let t=null;const soon=()=>{clearTimeout(t);t=setTimeout(flush,1500)};
 /* The kasa gives a function here that resolves when its data is safely on the disk. Nothing goes to the cloud before that: otherwise, after a
    power cut, the kasa could have forgotten a sale the cloud already has, and give its number to the next one. */
 let safe=null;const onDisk=()=>safe?Promise.race([Promise.resolve().then(safe).catch(()=>{}),new Promise(r=>setTimeout(r,4000))]):null;
 async function flush(again){let retry=false;
  if(busy||!sb||!place)return;if(navigator.onLine===false){state='offline';emit();return}
  busy=true;try{
   const {data:{session}}=await sb.auth.getSession();if(!session){if(late())state='error';else gone();return}
   for(let round=0;round<20;round++){await onDisk();const o=outbox();if(!o.length)break;const part=o.slice(0,100);
    const rows=part.map(({tenant_id:t,branch_id:b,...e})=>({device,...e,tenant_id:place.tenant_id,branch_id:t===place.tenant_id&&b?b:place.branch_id}));
    const {error}=await sb.from('device_events').upsert(rows,{onConflict:'client_id',ignoreDuplicates:true});
    /* The branch of an old event is gone from the business: nothing may stand in the way of the sales behind it. */
    if(error&&String(error.code)==='23503'&&part.some(e=>e.branch_id&&e.branch_id!==place.branch_id)){const bad=new Set(part.map(e=>e.client_id));put(OB,outbox().map(e=>bad.has(e.client_id)?{...e,branch_id:null}:e));continue}
    if(error)throw error;const sent=new Set(part.map(e=>e.client_id));put(OB,outbox().filter(e=>!sent.has(e.client_id)))}
   /* Small summary for Nero Wallet on phones: made only when it is about to go, sent only when it changed. */
   if(walData&&Date.now()-walAt>WGAP){if(typeof walData==='function')walData=walData();const js=JSON.stringify({...walData,at:0});let h=0;for(let i=0;i<js.length;i++)h=(h*31+js.charCodeAt(i))|0;const sig=js.length+':'+h;
    if(sig!==walSig){const {error}=await sb.from('device_snapshots').upsert({tenant_id:place.tenant_id,branch_id:place.branch_id,device:doc('wallet'),data:walData,updated_at:new Date().toISOString()});if(error)throw error;walSig=sig}
    walAt=Date.now();walData=null}
   /* Backup of the kasa's working data: every 30 minutes (the event log above already holds every sale). */
   if(snapData&&Date.now()-snapAt>1800000){if(typeof snapData==='function')snapData=snapData();const {error}=await sb.from('device_snapshots').upsert({tenant_id:place.tenant_id,branch_id:place.branch_id,device,data:snapData,updated_at:new Date().toISOString()});
    if(error)throw error;snapAt=Date.now();snapData=null}
   state='ok';lastOk=Date.now();lastErr=''}
  catch(e){if(!again&&expired(e)&&await renew())retry=true;else{state='error';lastErr=String(e&&e.message||e).slice(0,160)}}
  finally{busy=false;if(!retry)emit()}
  if(retry)return flush(true)}
 /* Backup and Wallet summary: pass the data or a function that makes it (called only when it is really sent). */
 const snapshot=d=>{snapData=d};
 /* Wallet summary goes up a few seconds after each change (sale, expense, shift), at most once per WGAP. */
 /* The page's time was put right (clock.js): what was "just sent" by a clock that ran ahead would hold everything back for days. */
 if(window.NCLK)NCLK.on(()=>{walAt=snapAt=0});
 let wt=null;const wallet=d=>{walData=d;if(wt)return;wt=setTimeout(()=>{wt=null;flush()},Math.max(1500,WGAP-(Date.now()-walAt)+200))};
 /* Shared documents of one branch in device_snapshots: 'wallet' (kasa → phones, owner), 'main' (which kasa is the main one), 'ostop' (stop-list set in the office → kasas), 'ps2612-…' (sales report of a month, kasa → office, owner),
    and of the whole business: 'supply' (office warehouse → kasas), 'sklad' (suppliers, between offices), 'bo' and 'bofoto' (copy of the office's menu, recipes and photos), 'own' (own dishes of a franchise shop), 'oh2612' (what was changed in the office in a month), 'fx' (currency rates), 'cert' (certificates of goods). getDoc: undefined = no connection, null = not there yet, {same:true} = nothing new since `known`. b: the document of another branch. */
 const doc=(n,b)=>n+'-'+(/^(supply|sklad|bo|bofoto|own|fx|cert|gst|gset|oh\d{4})$/.test(n)?place.tenant_id:b||place.branch_id||place.tenant_id);
 async function getDoc(n,known,b){if(!sb||!place||!await live())return undefined;const q=f=>sb.from('device_snapshots').select(f).eq('tenant_id',place.tenant_id).eq('device',doc(n,b)).limit(1);
  const bad=e=>{lastErr=e.message;if(expired(e))renew();return undefined};
  /* Cheap check first: only the time; the whole document is fetched only when it changed. */
  if(known){const {data:h,error}=await q('updated_at');if(error)return bad(error);if(h&&h[0]&&Date.parse(h[0].updated_at)===Date.parse(known))return{same:true}}
  const {data,error}=await q('data,updated_at');if(error)return bad(error);return data&&data[0]||null}
 async function putDoc(n,data,b){if(!sb||!place||!await live())return null;const at=new Date().toISOString();
  const {error}=await sb.from('device_snapshots').upsert({tenant_id:place.tenant_id,branch_id:b||place.branch_id,device:doc(n,b),data,updated_at:at});if(error){lastErr=error.message;if(expired(error))renew();return null}return at}
 /* The same document of every branch: a Map branch id → {…, at}. f: only these parts of it ('days:data->days,shift:data->shift'). undefined = no connection. */
 async function each(n,f){const L=await places();if(!L.length||!await live())return undefined;const {data,error}=await sb.from('device_snapshots').select('device,updated_at,'+(f||'data')).in('tenant_id',[...new Set(L.map(x=>x.t))]).in('device',L.map(x=>n+'-'+x.id));
  if(error){lastErr=error.message;if(expired(error))renew();return undefined}return new Map((data||[]).map(r=>[r.device.slice(n.length+1),{...r,at:Date.parse(r.updated_at)||0}]))}
 /* Several documents of the branch whose names start with `prefix` (monthly sales reports: 'ps2612-<data set>'): only names and times, or with
    `names` the documents themselves. all: of every branch of this account. undefined = no connection. */
 async function docs(prefix,names,all){if(!sb||!place||!await live())return undefined;const own=all?'':'-'+(place.branch_id||place.tenant_id);
  let q=sb.from('device_snapshots').select(names?'device,data,updated_at':'device,updated_at').in('tenant_id',all?[...new Set((await places()).map(x=>x.t))]:[place.tenant_id]);q=names?q.in('device',names):q.like('device',prefix+'%'+own);
  const {data,error}=await q.order('device').limit(500);if(error){lastErr=error.message;if(expired(error))renew();return undefined}return data||[]}
 /* Single records of the branch between two times, newest first (Office: «Чеки», «Журнал действий»). kinds: a list, or a pattern such as 'log:%'.
    Read 1000 at a time, 40 000 at most (then .more = true). undefined = no connection. all: of every branch of the business (with branch_id). */
 async function events(kinds,t0,t1,all){if(!sb||!place||!await live())return undefined;const out=new Map(),N=1000,iso=t=>new Date(t).toISOString();let i=0,n=N;
  for(;i<40&&n===N;i++){let q=sb.from('device_events').select('client_id,device,payload,happened_at'+(all?',kind,branch_id':'')).eq('tenant_id',place.tenant_id).gte('happened_at',iso(t0)).lt('happened_at',iso(t1));
   q=Array.isArray(kinds)?q.in('kind',kinds):q.like('kind',kinds);if(place.branch_id&&!all)q=q.eq('branch_id',place.branch_id);
   const {data,error}=await q.order('happened_at',{ascending:false}).order('client_id').range(i*N,i*N+N-1);if(error){lastErr=error.message;if(expired(error))renew();return undefined}
   n=data.length;data.forEach(r=>out.set(r.client_id,r))}
  return Object.assign([...out.values()],{more:n===N})}
 /* Office «Состояние касс»: every kasa of the business. st: what a kasa says about itself (document 'kst-<device>', since 0.4.51); bk: only the time of its backup, which older versions send too;
    menu: version of the menu sent last. undefined = no connection. */
 async function fleet(){if(!sb||!place||!await live())return undefined;const q=(f,l)=>sb.from('device_snapshots').select(f).eq('tenant_id',place.tenant_id).like('device',l).order('updated_at',{ascending:false}).limit(200);
  const [a,b,m]=await Promise.all([q('device,branch_id,data,updated_at','kst-%'),q('device,branch_id,updated_at','kasa-%'),sb.from('menu_docs').select('version,updated_at').order('updated_at',{ascending:false}).limit(1)]),e=a.error||b.error;
  if(e){lastErr=e.message;if(expired(e))renew();return undefined}return{st:a.data||[],bk:b.data||[],menu:m.data&&m.data[0]||null}}
 /* Wallet on a phone, owner page, office: newest summary of this shop's main kasa. */
 const walletGet=async known=>await getDoc('wallet',known)||null;
 /* Events other devices wrote for this branch (expenses and orders from phones, accepted shifts). from: 'wallet-' = only from phones. kind: one, or a list (then each row says its kind). */
 async function remoteEvents(kind,since,from){if(!sb||!place)return [];if(!await live())return [];const m=Array.isArray(kind);
  let q=sb.from('device_events').select('client_id,payload,received_at'+(m?',kind':'')).eq('tenant_id',place.tenant_id);q=(m?q.in('kind',kind):q.eq('kind',kind)).neq('device',device).gt('received_at',since||'1970-01-01');
  /* The table is indexed by the time an event happened: look only at two months, not at every sale since the first day. */
  if(since)q=q.gt('happened_at',new Date(Date.parse(since)-60*DAY).toISOString());
  if(place.branch_id)q=q.eq('branch_id',place.branch_id);if(from)q=q.like('device',from+'%');
  const {data,error}=await q.order('received_at').limit(200);if(error){lastErr=error.message;if(expired(error))renew();return []}return data||[]}
 /* Time of the newest event other devices wrote ('' = none in the last three days, undefined = no connection). The kasa asks this every 15 s
    and reads the lists only when the answer changes: one small request instead of four. */
 async function lastEvent(kinds){if(!sb||!place||!await live())return undefined;
  let q=sb.from('device_events').select('received_at').eq('tenant_id',place.tenant_id).in('kind',kinds).neq('device',device).gt('happened_at',new Date(Date.now()-3*DAY).toISOString());
  if(place.branch_id)q=q.eq('branch_id',place.branch_id);
  const {data,error}=await q.order('received_at',{ascending:false}).limit(1);if(error){lastErr=error.message;if(expired(error))renew();return undefined}return data&&data[0]?data[0].received_at:''}
 /* Server time of the newest event of a kind: a kasa that starts taking events begins after it, so old expenses never land in today's shift. */
 async function newest(kind){if(!sb||!place||!await live())return undefined;const {data,error}=await sb.from('device_events').select('received_at').eq('tenant_id',place.tenant_id).eq('kind',kind).order('received_at',{ascending:false}).limit(1);
  if(error)return undefined;return data&&data[0]?data[0].received_at:'1970-01-01'}
 async function signIn(email,password){if(!sb)throw new Error('Модуль облака не загружен');
  const {error}=await sb.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;
  const {data,error:e2}=await sb.rpc('my_places');if(e2)throw e2;
  const L=(data||[]).filter(x=>x.branch_id);let p=L[0]||(data||[])[0];if(!p){await sb.auth.signOut({scope:'local'});throw new Error('Этот аккаунт ещё не привязан к заведению')}
  keepList(data);if(L.length>1){const id=await choose({title:isK?'Какая это точка?':'Какую точку открыть?',sub:isK?'У аккаунта несколько точек. Продажи этой кассы попадут в ту, которую вы выберете.':'У аккаунта несколько точек.',was:localStorage.getItem(WAS)||''});
   if(!id){await sb.auth.signOut({scope:'local'});throw new Error('Войдите ещё раз и выберите точку')}p=L.find(x=>x.branch_id===id)}
  place={...where(p),email:email.trim()};localStorage.removeItem(VW);put(PL,place);if(place.branch_id)localStorage.setItem(WAS,place.branch_id);state='idle';emit();flush();return place}
 /* ---------- Branches ----------
    The branches this account may work in: [{id, n: name, t: business id, tn: its name, r: role}]. Kept in the browser; asked again after ten minutes. */
 let plc=get(PS,null);const where=p=>({tenant_id:p.tenant_id,tenant:p.tenant,branch_id:p.branch_id,branch:p.branch});
 const keepList=d=>{plc={at:Date.now(),L:(d||[]).filter(x=>x.branch_id).map(x=>({id:x.branch_id,n:x.branch,t:x.tenant_id,tn:x.tenant,r:x.role}))};put(PS,plc);
  /* Renamed in the Office: this device shows the new name too. */
  const me=place&&plc.L.find(x=>x.id===place.branch_id);if(me&&(me.n!==place.branch||me.tn!==place.tenant)){place={...place,branch:me.n,tenant:me.tn};const v=!isK&&get(VW,null);put(v&&v.tenant_id?VW:PL,place);emit()}};
 async function places(force){if(!sb||!place)return[];if(!force&&plc&&plc.L.some(x=>x.id===place.branch_id)&&Math.abs(Date.now()-plc.at)<600000)return plc.L;if(!await live())return plc?plc.L:[];
  const {data,error}=await sb.rpc('my_places');if(error){lastErr=error.message;if(expired(error))renew();return plc?plc.L:[]}keepList(data);return plc.L}
 /* Lists one browser keeps for one branch (written here, not yet seen on its kasa): set aside when another branch is opened, back when it is opened again. */
 const MINE=['nero-own-exp','nero-mon-q','nero-hr-out','nero-wallet-snap'];
 async function goTo(id){const x=(await places()).find(x=>x.id===id);if(!x||isK)return false;if(place.branch_id===id)return true;const a='@'+place.branch_id,b='@'+id,ls=localStorage,set=(k,v)=>v==null?ls.removeItem(k):ls.setItem(k,v);
  MINE.forEach(k=>{const v=ls.getItem(k),w=ls.getItem(k+b);set(k+a,v);set(k,w);set(k+b,null)});
  const h=get(PL,null),n={tenant_id:x.t,tenant:x.tn,branch_id:x.id,branch:x.n};place={...n,email:place.email};if(h&&h.branch_id===id)ls.removeItem(VW);else put(VW,n);return true}
 /* Which branch? A window of its own that looks the same on every page. → id or ''. was: the branch this device worked in before. */
 function choose({title,sub,was,now,of}){return new Promise(done=>{const e=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),d=document.createElement('dialog'),L=of||plc.L,many=new Set(L.map(x=>x.t)).size>1;let sure='';
  d.style.cssText='width:min(480px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:22px;border:1px solid var(--line,#27282b);border-radius:20px;background:var(--card,#161719);color:var(--ink,#f4f4f1);font:16px/1.45 Inter,system-ui,sans-serif';
  const row='display:block;width:100%;box-sizing:border-box;min-height:56px;margin:8px 0 0;padding:10px 16px;border-radius:14px;border:1.5px solid var(--line,#27282b);background:none;color:inherit;font:inherit;font-weight:600;text-align:left;cursor:pointer',small='display:block;font-size:13px;font-weight:400;color:var(--mute,#9b9c97)';
  const draw=()=>{const x=L.find(x=>x.id===sure),o=L.find(x=>x.id===was);d.innerHTML=x?`<b style="font-size:20px">Перенести эту кассу в «${e(x.n)}»?</b><p style="margin:8px 0 14px">Раньше она работала в «${e(o.n)}». Её продажи этого месяца остались в памяти кассы и попадут в отчёты обеих точек. Если вы просто входите снова, вернитесь и выберите «${e(o.n)}».</p><button data-p="" style="${row}">Назад</button><button data-ok="${e(x.id)}" style="${row}">Да, перенести</button>`
    :`<b style="font-size:20px">${e(title)}</b><p style="margin:6px 0 10px;color:var(--mute,#9b9c97);font-size:14px">${e(sub||'')}</p>${L.map(x=>`<button data-p="${e(x.id)}" style="${row}${x.id===(now||was)?';border-color:var(--acc,#d4ff3a)':''}">${e(x.n)}${many||x.id===now||x.id===was?`<span style="${small}">${[many?e(x.tn):'',x.id===now?'открыта сейчас':x.id===was?(isK?'эта касса работала здесь':'была открыта в прошлый раз'):''].filter(Boolean).join(' · ')}</span>`:''}</button>`).join('')}<button data-x style="${row};border-color:transparent;text-align:center;font-weight:400">Отмена</button>`};
  const end=v=>{d.close();d.remove();done(v)};draw();document.body.append(d);d.addEventListener('cancel',x=>{x.preventDefault();end('')});
  d.addEventListener('click',x=>{const b=x.target.closest('button');if(!b)return;x.stopPropagation();if(b.dataset.x!==undefined)return end('');if(b.dataset.ok)return end(b.dataset.ok);const p=b.dataset.p;
   if(!p){sure='';return draw()}if(isK&&was&&p!==was&&L.some(z=>z.id===was)){sure=p;return draw()}end(p)});d.showModal()})}
 /* The same window as a switch, for pages that look at a branch. → true when another one was chosen (the page then loads itself again).
    same: only branches of the business that is open now (the Office keeps one menu, and that belongs to one business). */
 async function pick(same){await places(true);const L=(plc?plc.L:[]).filter(x=>!same||x.t===place.tenant_id);if(L.length<2)return false;const id=await choose({title:'Какую точку открыть?',sub:'Всё на этой странице будет о выбранной точке.',now:place.branch_id,of:L});return!!id&&id!==place.branch_id&&await goTo(id)}
 /* Latest menu published by the network office (RLS returns only our network's). known = {version, at} of the menu this kasa already has: then only
    the version is asked for. The menu with photos is 0.6 MB; taking it whole every 5 minutes used up the free plan's 5 GB a month. */
 async function menu(known){if(!sb||!place)return null;if(!await live())return null;const q=f=>sb.from('menu_docs').select(f).order('updated_at',{ascending:false}).limit(1),bad=e=>{lastErr=e.message;if(expired(e))renew();return null};
  if(known){const {data,error}=await q('version,updated_at');if(error)return bad(error);const h=data&&data[0];if(h&&h.version===known.version&&h.updated_at===known.at)return{same:true}}
  const {data,error}=await q('data,version,updated_at');if(error)return bad(error);return data&&data[0]||null}
 /* Is this account the centre of its network (writes the menu) or a shop in it? hq: true, false, or undefined = not known yet, or a business without a network.
    Only the pages ask this; what an account may write is decided by the database. */
 let nt=get(NT,null);const mineNt=()=>nt&&place&&nt.e===place.email&&nt.t===place.tenant_id;
 async function net(force){if(!sb||!place)return undefined;if(!force&&mineNt()&&Math.abs(Date.now()-nt.at)<600000)return nt.hq;if(!await live())return mineNt()?nt.hq:undefined;const e=place.email,t=place.tenant_id;
  const {data,error}=await sb.rpc('my_networks');if(error){lastErr=error.message;if(expired(error))renew();return mineNt()?nt.hq:undefined}if(!place||place.email!==e||place.tenant_id!==t)return undefined;
  const L=data||[],a=L.find(x=>x.hq_role==='hq_admin'),was=mineNt()?nt.hq:undefined;nt={at:Date.now(),e,t,hq:a?true:L.length?false:undefined,n:(a||L[0]||{}).name||''};put(NT,nt);if(was!==nt.hq)emit();return nt.hq}
 async function publishMenu(doc){if(!sb||!place)throw new Error('Сначала войдите в облако');const {data:nets,error}=await sb.rpc('my_networks');if(error)throw error;
  const n=(nets||[]).find(x=>x.hq_role==='hq_admin');if(!n)throw new Error('У этого аккаунта нет прав офиса сети');
  const {data:old}=await sb.from('menu_docs').select('version').eq('network_id',n.network_id).maybeSingle();
  const v=(old&&old.version||0)+1;const {error:e2}=await sb.from('menu_docs').upsert({network_id:n.network_id,data:doc,version:v,updated_at:new Date().toISOString()});if(e2)throw e2;return{version:v,network:n.name}}
 /* Only this computer or phone signs out. The default ('global') would end the sign-in on every device: «Выйти» on a phone cut the kasa off the cloud. */
 async function signOut(){if(sb)await sb.auth.signOut({scope:'local'});if(place&&place.branch_id)localStorage.setItem(WAS,place.branch_id);place=null;plc=null;nt=null;[PL,VW,PS,NT].forEach(k=>localStorage.removeItem(k));state='idle';emit()}
 setInterval(flush,20000);addEventListener('online',flush);addEventListener('offline',()=>{state='offline';emit()});
 setTimeout(flush,2000);
 /* Office pages (Telegram settings): plain table reads and RPCs with the shared sign-in. */
 const db=async(f)=>{if(!sb||!place)throw new Error('Сначала войдите в облако на кассе');if(!await live())throw new Error(SIGNIN_MSG);
  let r=await f(sb);if(r.error&&expired(r.error)&&await renew())r=await f(sb);if(r.error)throw r.error;return r.data};
 /* The order page has no sign-in: it may only call the three functions of migration 0012. undefined = no connection. */
 const guest=async(f,args)=>{try{const r=await (window.NCLK?NCLK.fetch:fetch)(URL+'/rest/v1/rpc/'+f,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(args)});return r.ok?await r.json():undefined}catch(e){return undefined}};
 return{guest,db,net,get hq(){return mineNt()?nt.hq:undefined},get netName(){return mineNt()?nt.n:''},places,pick,goTo,each,get list(){return plc?plc.L:[]},get many(){return!!(plc&&plc.L.length>1)},get away(){return!isK&&!!get(VW,null)},get role(){const x=plc&&place&&plc.L.find(x=>x.id===place.branch_id);return x?x.r:''},queue,queueAll,safe:f=>safe=f,waiting:()=>outbox().map(e=>e.client_id),getDoc,putDoc,docs,fleet,events,newest,lastEvent,flush,snapshot,wallet,walletGet,remoteEvents,signIn,signOut,menu,publishMenu,on:f=>subs.push(f),device,
  get ready(){return !!sb},get place(){return place},get state(){return state},get error(){return lastErr},get lastOk(){return lastOk},pending:()=>outbox().length}
})();
