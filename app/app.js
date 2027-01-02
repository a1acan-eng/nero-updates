/* Nero on a phone: runs before everything else on each page of the app (start page, Wallet, owner page).
   It gives the pages what a browser has and an app has not: saving a file, the back button, new pages without a new installation.
   NAPP.native is false when the same files are opened in an ordinary browser (tests): then nothing here talks to the phone. */
window.NAPP=(()=>{
 const C=window.Capacitor,native=!!(C&&C.isNativePlatform&&C.isNativePlatform()),os=native?C.getPlatform():'web',ROLE='nero-app-role',TRY='nero-app-tried';
 const WEB='https://a1acan-eng.github.io/nero-updates/app/',page=(location.pathname.split('/').pop()||'index.html').replace(/^$/,'index.html');
 const call=(p,m,o)=>native?C.nativePromise(p,m,o||{}):Promise.reject(new Error('no phone'));
 const get=k=>{try{return localStorage.getItem(k)||''}catch(e){return''}},set=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}};
 const role=()=>get(ROLE);
 /* A phone is either a worker's or an owner's. The shop has one sign-in for both, so the owner page opens only on a phone where somebody has chosen it
    while typing the password; a worker's phone goes back to the start page. */
 if(page==='sahip.html'&&role()!=='owner'||page==='wallet.html'&&!role())location.replace('index.html');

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
    Closes what is open, then goes to the first tab, then leaves the app. */
 const back=()=>{const q=s=>document.querySelector(s),d=[...document.querySelectorAll('dialog[open]')].pop();
  if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return true}
  const r=q('#repv:not([hidden]) [data-rp=""]');if(r){r.click();return true}
  const t=q('#app>nav button');if(t&&!t.classList.contains('on')){t.click();return true}
  const s=q('#na-back');if(s&&!s.hidden){s.click();return true}return false};
 if(native&&os==='android')C.addListener('App','backButton',()=>{if(!back())call('App','minimizeApp').catch(()=>{})});

 /* ---------- New pages ----------
    A phone keeps its pages inside, so it opens without the internet. When newer ones are on the web, they are taken in the background, every file is compared
    with its checksum, and they are shown at the next start. They stay only after they have really opened; otherwise the phone goes back to what it had by itself. */
 const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const own=()=>fetch('app-files.json',{cache:'no-store'}).then(r=>r.json());
 const NEXT='nero-app-next',DIR='ionic_built_snapshots/';
 let upd='';
 async function update(){if(!native||upd==='busy')return;upd='busy';try{
   const [mine,r,info]=await Promise.all([own(),fetch(WEB+'app-files.json?'+Date.now(),{cache:'no-store'}),call('App','getInfo')]);if(!r.ok)return;const web=await r.json();
   if(!web||!/^[0-9a-f]{12}$/.test(web.v)||web.v===mine.v||!(web.at>mine.at)||get(TRY)===web.v)return;
   if(web.min>+info.build){if(get('nero-app-old')!==web.v)bar('Вышла новая версия Nero для телефона',...(os==='android'?['Скачать',()=>{set('nero-app-old',web.v);window.open('https://github.com/a1acan-eng/nero-updates/releases/download/phone/Nero.apk','_blank')}]:[]));return}
   const d=DIR+web.v;let last='';
   for(const [f,h] of Object.entries(web.files)){if(!/^[\w.-]+(\/[\w.-]+)*$/.test(f)||f.includes('..'))return;
    const x=await fetch(mine.files[f]===h?f:WEB+f+'?'+h,{cache:'no-store'});if(!x.ok)return;const b=await x.blob();if(await hex(await b.arrayBuffer())!==h)return;
    last=(await call('Filesystem','writeFile',{path:d+'/'+f,data:await b64(b),directory:'LIBRARY_NO_CLOUD',recursive:true})).uri}
   await call('Filesystem','writeFile',{path:d+'/app-files.json',data:await b64(new Blob([JSON.stringify(web)])),directory:'LIBRARY_NO_CLOUD',recursive:true});
   if(last)set(NEXT,JSON.stringify({v:web.v}))
  }catch(e){/* no internet: next time */}finally{upd=''}}
 /* At a start: are newer pages waiting? They are tried once. → true when the phone is about to open them. */
 async function swap(){const n=native&&get(NEXT);if(!n)return false;set(NEXT,'');try{const {v}=JSON.parse(n);if((await own()).v===v||get(TRY)===v)return false;set(TRY,v);
   const {uri}=await call('Filesystem','getUri',{path:DIR+v,directory:'LIBRARY_NO_CLOUD'});await call('WebView','setServerBasePath',{path:decodeURIComponent(uri.replace(/^file:\/\//,''))});return true}catch(e){return false}}
 /* The page stands: keep these pages for the next starts, and throw away the older ones. */
 async function keep(){if(!native)return;try{const {path}=await call('WebView','getServerBasePath');if(!path.includes('ionic_built_snapshots'))return;await call('WebView','persistServerBasePath');
   const now=path.replace(/\/$/,'').split('/').pop(),nx=get(NEXT),{files}=await call('Filesystem','readdir',{path:DIR,directory:'LIBRARY_NO_CLOUD'});
   for(const f of files)if(f.name!==now&&!nx.includes(f.name))await call('Filesystem','rmdir',{path:DIR+f.name,directory:'LIBRARY_NO_CLOUD',recursive:true})}catch(e){}}

 /* Light or dark signs in the phone's top bar, like the page. */
 const look=()=>{const light=document.documentElement.dataset.theme==='light';call('SystemBars','setStyle',{style:light?'LIGHT':'DARK'}).catch(()=>{})};
 /* The pages in front of the PIN and the owner page: a way to another sign-in. */
 const again=()=>{const keys=document.querySelector('.pin .keys'),form=document.querySelector('.pin #lgo');if(!(keys||form)||document.getElementById('na-sw'))return;const b=document.createElement('button');b.id='na-sw';b.textContent='Сменить вход';b.onclick=()=>out();document.querySelector('.pin>div').append(b)};
 async function out(){if(window.NC&&NC.place){if(NC.pending())try{await NC.flush()}catch(e){}
   if(!confirm(NC.pending()?'Не всё ещё отправлено на кассу. Если выйти сейчас, записи останутся на этом телефоне. Выйти?':'Выйти на этом телефоне? Чтобы войти снова, нужны почта и пароль заведения.'))return;await NC.signOut()}
  try{sessionStorage.removeItem('nw-user')}catch(e){}set(ROLE,'');location.replace('index.html')}
 ready(()=>{look();new MutationObserver(look).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const app=document.getElementById('app');if(app&&page==='wallet.html'){again();new MutationObserver(again).observe(app,{childList:true})}
  /* The owner page shows an example to who is not signed in; in the app the start page asks for the sign-in. */
  if(page==='sahip.html'&&window.NC&&!NC.place)return location.replace('index.html');
  if(page!=='index.html')setTimeout(()=>{if(app&&app.textContent.trim().length>5)keep()},3000);
  setTimeout(update,6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(update,3000)})});
 return{native,os,call,role,setRole:r=>set(ROLE,r),save,bar,back,update,swap,out,own};
})();
