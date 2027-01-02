/* Nero on a phone: runs before everything else on each page of the app (start page, Nero, owner page).
   It gives the pages what a browser has and an app has not: saving a file, the back button, new pages without a new installation.
   NAPP.native is false when the same files are opened in an ordinary browser (tests): then nothing here talks to the phone. */
window.NAPP=(()=>{
 const C=window.Capacitor,native=!!(C&&C.isNativePlatform&&C.isNativePlatform()),os=native?C.getPlatform():'web',ROLE='nero-app-role',KEY='nero-app-key',TRY='nero-app-tried';
 const WEB='https://a1acan-eng.github.io/nero-updates/app/',page=(location.pathname.split('/').pop()||'index.html').replace(/^$/,'index.html');
 const call=(p,m,o)=>native?C.nativePromise(p,m,o||{}):Promise.reject(new Error('no phone'));
 const get=k=>{try{return localStorage.getItem(k)||''}catch(e){return''}},set=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
 const role=()=>get(ROLE);
 /* Role = what opens at the start: 'nero' (signed in with a code from Telegram) or 'owner' (the owner page, mail and password of the shop).
    The owner page opens only on a phone where somebody has typed that password; Nero only with its key. */
 if(page==='sahip.html'&&role()!=='owner'||page==='nero.html'&&!get(KEY))location.replace('index.html');

 const ready=f=>document.readyState==='loading'?addEventListener('DOMContentLoaded',f):f();
 const bar=(text,btn,go)=>{document.querySelector('.na-bar')?.remove();const d=document.createElement('div'),s=document.createElement('span'),x=document.createElement('button');d.className='na-bar';d.setAttribute('role','status');s.textContent=text;d.append(s);
  if(btn){const b=document.createElement('button');b.textContent=btn;b.onclick=()=>{d.remove();go()};d.append(b)}x.className='x';x.textContent='✕';x.setAttribute('aria-label','Закрыть');x.onclick=()=>d.remove();d.append(x);document.body.append(d);if(!btn)setTimeout(()=>d.remove(),5000)};

 /* ---------- Files ----------
    The pages save a table by pressing a link to a file made in memory. An app has no downloads: the file is written down and the phone asks where it should go (Files, Telegram, mail). */
 const b64=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=()=>no(r.error);r.readAsDataURL(b)});
 async function save(blob,name){const path=String(name||'nero').replace(/[\\/:*?"<>|]+/g,'-');
  const {uri}=await call('Filesystem','writeFile',{path,data:await b64(blob),directory:'CACHE',recursive:true});
  try{await call('Share','share',{title:path,files:[uri]})}catch(e){if(!/cancel/i.test(String(e&&e.message||e)))throw e}}
 const fileOf=a=>a.hasAttribute('download')&&/^(blob|data):/.test(a.href);
 /* The page lets go of the file right after the press, so it is read at once. */
 const take=a=>{const n=a.download;fetch(a.href).then(r=>r.blob()).then(b=>save(b,n)).catch(()=>bar('Не удалось сохранить файл'))};
 if(native){const old=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){return fileOf(this)?take(this):old.call(this)};
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[download]');if(a&&fileOf(a)){e.preventDefault();take(a)}})}

 /* ---------- Back button (Android) ----------
    Closes what is open, then goes one page back, then leaves the app. */
 const back=()=>{const q=s=>document.querySelector(s),d=[...document.querySelectorAll('dialog[open]')].pop();
  if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true}
  const r=q('#repv:not([hidden]) [data-rp=""]');if(r){r.click();return true}
  if(window.NKASA&&page==='nero.html')return NKASA.back();
  const s=q('#na-back');if(s&&!s.hidden){s.click();return true}return false};
 if(native&&os==='android')C.addListener('App','backButton',()=>{if(!back())call('App','minimizeApp').catch(()=>{})});

 /* ---------- New pages ----------
    A phone keeps its pages inside, so it opens without the internet. When newer ones are on the web, they are taken in the background, every file is compared
    with its checksum, and they are shown at the next start, or at once with «Обновить». They stay only after they have really opened; otherwise the phone goes back to what it had by itself. */
 const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const own=()=>fetch('app-files.json',{cache:'no-store'}).then(r=>r.json());
 const NEXT='nero-app-next',DIR='ionic_built_snapshots/';
 /* Asked at the start, when the app comes back to the front, and every two minutes while it is open: a weak connection or a web that still gives the older file is made good by the next turn. What was taken already is not taken again. */
 const got=new Map(),net=async(u,ms)=>{const a=new AbortController(),t=setTimeout(()=>a.abort(),ms);try{const r=await fetch(u,{cache:'no-store',signal:a.signal});return r.ok?await r.blob():null}finally{clearTimeout(t)}};
 const next=()=>{try{return JSON.parse(get(NEXT)).v}catch(e){return''}},tried=v=>{const[x,n]=get(TRY).split(' ');return x===v?+(n||3):0};
 const tell=()=>{if(page!=='index.html'&&!told){told=true;bar('Новая версия Nero готова','Обновить',()=>location.replace('index.html'))}};
 let upd='',told=false;
 async function update(){if(!native||upd==='busy')return;upd='busy';try{
   const [mine,r,info]=await Promise.all([own(),net(WEB+'app-files.json?'+Date.now(),2e4),call('App','getInfo')]);if(!r)return;const web=JSON.parse(await r.text());
   if(!web||!/^[0-9a-f]{12}$/.test(web.v)||web.v===mine.v||!(web.at>mine.at)||tried(web.v)>2)return;
   if(next()===web.v)return tell();
   if(web.min>+info.build){if(get('nero-app-old')!==web.v)bar('Вышла новая версия Nero для телефона',...(os==='android'?['Скачать',()=>{set('nero-app-old',web.v);window.open('https://github.com/a1acan-eng/nero-updates/releases/download/phone/Nero.apk','_blank')}]:[]));return}
   const d=DIR+web.v;let last='';
   for(const [f,h] of Object.entries(web.files)){if(!/^[\w.-]+(\/[\w.-]+)*$/.test(f)||f.includes('..'))return;
    const b=got.get(h)||await net(mine.files[f]===h?f:WEB+f+'?'+h,12e4);if(!b||!got.has(h)&&await hex(await b.arrayBuffer())!==h)return;if(mine.files[f]!==h)got.set(h,b);
    last=(await call('Filesystem','writeFile',{path:d+'/'+f,data:await b64(b),directory:'LIBRARY_NO_CLOUD',recursive:true})).uri}
   await call('Filesystem','writeFile',{path:d+'/app-files.json',data:await b64(new Blob([JSON.stringify(web)])),directory:'LIBRARY_NO_CLOUD',recursive:true});
   if(last){set(NEXT,JSON.stringify({v:web.v}));got.clear();told=false;tell()}
  }catch(e){/* no internet: next time */}finally{upd=''}}
 /* At a start: are newer pages waiting? They are tried three times. → true when the phone is about to open them. */
 async function swap(){const n=native&&get(NEXT);if(!n)return false;set(NEXT,'');try{const {v}=JSON.parse(n);if((await own()).v===v||tried(v)>2)return false;set(TRY,v+' '+(tried(v)+1));
   const {uri}=await call('Filesystem','getUri',{path:DIR+v,directory:'LIBRARY_NO_CLOUD'});await call('WebView','setServerBasePath',{path:decodeURIComponent(uri.replace(/^file:\/\//,''))});return true}catch(e){return false}}
 /* The page stands: keep these pages for the next starts, and throw away the older ones. */
 async function keep(){if(!native)return;try{const {path}=await call('WebView','getServerBasePath');if(!path.includes('ionic_built_snapshots'))return;await call('WebView','persistServerBasePath');
   const now=path.replace(/\/$/,'').split('/').pop(),nx=get(NEXT),{files}=await call('Filesystem','readdir',{path:DIR,directory:'LIBRARY_NO_CLOUD'});
   for(const f of files)if(f.name!==now&&!nx.includes(f.name))await call('Filesystem','rmdir',{path:DIR+f.name,directory:'LIBRARY_NO_CLOUD',recursive:true})}catch(e){}}

 /* Light or dark signs in the phone's top bar, like the page. */
 const look=()=>{const light=document.documentElement.dataset.theme==='light';call('SystemBars','setStyle',{style:light?'LIGHT':'DARK'}).catch(()=>{})};
 /* A lasting number of this phone: the owner allows a phone once. It lies in a file of the app, because a browser store can be emptied by the phone. */
 let dev='';const device=async()=>{if(dev)return dev;const F={path:'nero-phone.txt',directory:'LIBRARY_NO_CLOUD',encoding:'utf8'};dev=get('nero_device_id');
  if(native){try{dev=String((await call('Filesystem','readFile',F)).data).trim()}catch(e){}if(!/^[\w-]{8,60}$/.test(dev))dev='';if(!dev){dev='app-'+crypto.randomUUID();await call('Filesystem','writeFile',{...F,data:dev,recursive:true})}}
  else if(!dev)dev='web-'+crypto.randomUUID();set('nero_device_id',dev);return dev};
 /* Nero's server. undefined = no connection. */
 const BOT='https://bot-kopya-production.up.railway.app';
 async function login(o){const a=new AbortController(),t=setTimeout(()=>a.abort(),15000);try{const r=await fetch(BOT+'/api/app/login',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...o,device:await device()}),signal:a.signal}),j=await r.json().catch(()=>null);
   if(!j||typeof j!=='object'||r.status>=500)return undefined;if(j.ok&&j.token){set(KEY,j.key);set(KEY+'-t',JSON.stringify({t:j.token,x:Date.now()+(j.ttl||0)*1000}))}if(j.gone)set(KEY,'');return j}catch(e){return undefined}finally{clearTimeout(t)}}
 /* Today's ticket: the kept one while it has more than `left` ms to live. */
 const ticket=(left=36e5)=>{try{const x=JSON.parse(get(KEY+'-t')||'null');return x&&x.x-Date.now()>left?x.t:''}catch(e){return''}};
 async function out(){const k=get(KEY);if(!confirm('Выйти из Nero на этом телефоне? Чтобы войти снова, нужен новый код из Telegram.'))return;if(k)await login({key:k,out:1});set(KEY,'');set(KEY+'-t','');set(ROLE,'');location.replace('index.html')}
 ready(()=>{look();new MutationObserver(look).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  /* The owner page shows an example to who is not signed in; in the app the start page asks for the sign-in. */
  if(page==='sahip.html'&&window.NC&&!NC.place)return location.replace('index.html#owner');
  if(page==='sahip.html')document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a.home[href="index.html"]');if(a){e.preventDefault();location.replace('index.html#menu')}});
  /* A slow tablet needs longer until the page stands: looked at again for a minute. */
  const stands=n=>{const a=document.getElementById(page==='nero.html'?'dc-root':'app')||document.body;if(a.textContent.trim().length>5&&(page!=='nero.html'||window.NKASA&&NKASA.up()))keep();else if(n)setTimeout(()=>stands(n-1),2000)};
  if(page!=='index.html')setTimeout(()=>stands(30),page==='nero.html'?6000:3000);
  /* Back after more than a minute, nothing begun on the page, newer pages ready: they come by themselves, without a press. */
  let away=0;setTimeout(update,6000);setInterval(()=>{if(!document.hidden)update()},12e4);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){away=Date.now();return}if(away&&Date.now()-away>6e4&&next()&&page==='nero.html'&&window.NKASA&&NKASA.idle&&NKASA.idle())return location.replace('index.html');setTimeout(update,3000)})});
 return{native,os,call,role,setRole:r=>set(ROLE,r),get,set,KEY,BOT,device,login,ticket,save,bar,back,update,swap,out,own};
})();
