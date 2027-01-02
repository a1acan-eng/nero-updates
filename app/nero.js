/* Runs before Nero (nero.html, made from bot-kopya/nero/index.html) and gives it what Telegram gives it there: who is signed in, the server, the edges of the screen, the place.
   Sign-in: a key from the server lies in this phone (app.js, login), for a day's work it gets a ticket (#t=…), the same one the bot gives to its web page. */
window.NeroPhone=(()=>{
 const N=window.NAPP,api=/^\/api\//,put=t=>{if(t&&!location.hash.includes(t))history.replaceState(null,'','#t='+t)};let up=false,box=null,busy=false;put(N.ticket(0));
 const px=e=>{const d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';document.body.append(d);const s=getComputedStyle(d),r=parseFloat(s[e])||0;d.remove();return r};
 /* The page asks Telegram for these; without them it would load Telegram's script from the internet. */
 /* Fingerprint or face instead of the PIN: in Telegram that is its BiometricManager, here the phone's own (NeroLock, from app 1.2.0). An older app does not offer it. */
 const can=!!window.Capacitor?.PluginHeaders?.some(h=>h.name==='NeroLock'),bio={isBiometricAvailable:false,isAccessGranted:true,biometricType:'',init(f){if(!can)return f();N.call('NeroLock','can').then(r=>{bio.isBiometricAvailable=!!r.ok},()=>{}).then(f)},requestAccess(o,f){f(true)},updateBiometricToken(t,f){t?bio.authenticate({reason:'Быстрый вход в Nero'},ok=>ok&&f(true)):f(true)},authenticate(o,f){N.call('NeroLock','ask',{reason:o.reason}).then(r=>f(!!r.ok),()=>f(false))}};
 const L=[];window.Telegram={WebApp:{BiometricManager:bio,initData:'',platform:N.os,version:'',ready(){},expand(){},onEvent:(n,f)=>{if(/iewport|nset/i.test(n))L.push(f)},offEvent(){},get safeAreaInset(){return{top:Math.max(px('paddingTop'),8),bottom:px('paddingBottom')}},contentSafeAreaInset:{top:0,bottom:0},get viewportStableHeight(){return innerHeight}}};
 addEventListener('resize',()=>L.forEach(f=>f()));

 const show=(t,b)=>{if(!box){box=document.createElement('div');box.setAttribute('role','alert');box.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:30px;background:#0b0b0c;color:#f4f4f1;font:500 17px/1.45 Inter,system-ui,sans-serif;text-align:center'}
  box.textContent=t;const x=document.createElement('button');x.textContent=b;x.style.cssText='min-height:52px;padding:0 28px;border:0;border-radius:16px;background:#d4ff3a;color:#0b0b0c;font:700 16px Inter,system-ui,sans-serif';x.onclick=()=>location.replace('index.html');box.append(x);document.documentElement.append(box)};
 const hide=()=>{box?.remove();box=null};
 /* A new ticket before the old one ends. The key is no longer good (signed out, no access any more): back to the code. */
 async function renew(left){if(busy||N.ticket(left))return;busy=true;try{const r=await N.login({key:N.get(N.KEY)});if(r&&r.ok)put(r.token);else if(r&&r.gone)location.replace('index.html')}finally{busy=false}}
 setInterval(()=>renew(36e5),6e4);document.addEventListener('visibilitychange',()=>{if(!document.hidden)renew(36e5)});
 const old=window.fetch.bind(window);
 window.fetch=async(u,o)=>{if(typeof u!=='string'||!api.test(u))return old(u,o);const first=u==='/api/state'&&!up;
  try{const r=await old(N.BOT+u,o);if(u==='/api/state'){if(r.ok){up=true;hide()}else if(r.status===401||r.status===403){N.set(N.KEY+'-t','');location.replace('index.html')}else if(first)show('Сервер Nero сейчас не отвечает.','Попробовать ещё раз')}return r}
  catch(e){if(first)show('Нет интернета. Nero откроется, как только появится связь.','Попробовать ещё раз');throw e}};
 addEventListener('online',()=>{if(!up&&box)location.replace('index.html')});
 /* An Android whose own web part (WebView) was never updated: Nero works, some colours are missing. Said once a week, with the way to update it. */
 addEventListener('load',()=>{const K='nero-app-webview';if(N.os!=='android'||CSS.supports('color','color-mix(in srgb,red 50%,blue)')||Date.now()-(+N.get(K)||0)<6048e5)return;
  setTimeout(()=>{N.bar('Обновите «Android System WebView» в Google Play: Nero будет выглядеть как надо.','Обновить',()=>window.open('https://play.google.com/store/apps/details?id=com.google.android.webview','_blank'));N.set(K,String(Date.now()))},4000)});
 const WHY={DENIED:'denied',OFF:'off'};
 return{os:N.os,base:N.BOT,info:'',out:()=>N.out(),owner:()=>location.replace('index.html#owner'),settings:()=>N.call('NeroPlace','settings').catch(()=>{}),
  place:async()=>{try{const x=await N.call('NeroPlace','get');return{lat:x.lat,lon:x.lon,acc:x.acc,mock:!!x.mock}}catch(e){throw{code:WHY[e&&e.code]||'nowhere'}}}};
})();
