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
 /* A weak Android (little memory or an old WebView, such as the shop tablet): no blur and no endless decoration, they cost a repaint of every frame. Spinners stay. */
 const old111=!CSS.supports('color','color-mix(in srgb,red 50%,blue)'),each=f=>{f(document.documentElement);new MutationObserver(()=>f(document.documentElement)).observe(document,{childList:true})}; /* the page puts a new <html> in place of this one while it starts */
 if(N.os==='android'&&(old111||(navigator.deviceMemory||8)<=4))each(root=>{root.classList.add('nlow');const s=document.createElement('style');
  s.textContent='html.nlow *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}html.nlow *::before{animation:none!important}'+['norbdrift','norbbreath','norbspin','ntabpulse','ntabsoft','n2PulseG','tvPulseG','n2GlowG','nlive'].map(n=>`html.nlow [style*="${n}"]`).join()+'{animation:none!important}';root.append(s)});
 if(old111)window.NMIX=mixer();
 /* color-mix() for a WebView before 111: the colours are worked out here. Names (--t1) come from the same rule, then from the page's theme, then from the class rules. Not known: the stronger of the two. */
 function mixer(){const M='color-mix(',cx=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),seen=new Map(),texts=new Map(),T=new MutationObserver(()=>paint());let root,rs,defs=null;
  const rgba=c=>{cx.fillStyle='#010203';cx.fillStyle=c;const f=cx.fillStyle;if(f==='#010203')return null;if(f[0]==='#')return[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)).concat(1);return f.match(/[\d.]+/g).map(Number)};
  const own=(css,n)=>{const r=new RegExp('(?:^|[;{\\s])'+n+'\\s*:\\s*([^;}]+)').exec(css);return r&&r[1].trim()};
  const cls=n=>{if(!defs){defs={};for(const t of texts.values())for(const r of t.matchAll(/([^{}]+)\{([^{}]*)\}/g)){const q=r[1].trim(),a=/^:root(\[[^\]]+\])/.exec(q);if(/^:root[^\s]*$/.test(q)||a&&!root.matches(a[1]))continue;for(const d of r[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g))defs[d[1]]=d[2].trim()}}return defs[n]};
  const val=(c,css,k=0)=>{const r=/^var\((--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(c);if(!r||k>5)return c.includes(M)?sub(c,css):c;const v=own(css,r[1])||rs.getPropertyValue(r[1]).trim()||cls(r[1])||r[2];return v?val(v,css,k+1):c};
  const mix=(x,css)=>{const a=[];let d=0,f=0;for(let i=0;i<x.length;i++){if(x[i]==='(')d++;else if(x[i]===')')d--;else if(x[i]===','&&!d){a.push(x.slice(f,i));f=i+1}}a.push(x.slice(f));
   const c=a.slice(1).map(y=>{const r=/\s([\d.]+)%\s*$/.exec(y);return{c:y.replace(/\s[\d.]+%\s*$/,'').trim(),p:r?+r[1]/100:null}});if(c.length<2)return'transparent';const p=c[0].p??(c[1].p==null?.5:1-c[1].p),A=rgba(val(c[0].c,css)),B=rgba(val(c[1].c,css));
   if(!A||!B)return p>=.5?c[0].c:c[1].c;const al=A[3]*p+B[3]*(1-p),o=i=>al?Math.round((A[i]*A[3]*p+B[i]*B[3]*(1-p))/al):0;return`rgba(${o(0)},${o(1)},${o(2)},${+al.toFixed(3)})`};
  function sub(css,around){let i;while((i=css.lastIndexOf(M))>=0){let d=1,j=i+M.length;for(;j<css.length&&d;j++)d+=css[j]==='('?1:css[j]===')'?-1:0;css=css.slice(0,i)+mix(css.slice(i+M.length,j-1),around)+css.slice(j)}return css}
  /* A rule's own name may be given anew for some of its elements (.nico{--c:grey} .nico[data-i="lock"]{--c:red}): those get their own copy of the colours. */
  const sheet=t=>{const all=[...t.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(r=>[r[1].trim(),r[2]]);return t.replace(/([^{}]+)\{([^{}]*)\}/g,(m,q,b)=>{if(!b.includes(M))return m;const s=q.trim(),ds=b.split(';').filter(d=>d.includes(M)),more=s[0]!=='.'?[]:all.filter(([x,y])=>x!==s&&x.startsWith(s+'[')&&!x.includes(',')&&/--[\w-]+\s*:/.test(y));return q+'{'+sub(b,b)+'}'+more.map(([x,y])=>x+'{'+sub(ds.join(';'),y+';'+b)+'}').join('')})};
  const paint=()=>{defs=null;seen.clear();for(const[s,t]of texts)if(t.includes(M))s.textContent=sheet(t)};
  each(r=>{root=r;rs=getComputedStyle(r);T.disconnect();T.observe(r,{attributes:true,attributeFilter:['data-theme','data-brand']})});
  const f=css=>{let o=seen.get(css);if(!o){o=sub(css,css);if(rs.getPropertyValue('--t1'))seen.set(css,o)}return o};
  f.sheet=(el,t)=>{texts.set(el,t);el.textContent=t;defs=null;if(t.includes(M))paint()};return f}
 const WHY={DENIED:'denied',OFF:'off'};
 return{os:N.os,base:N.BOT,info:'',out:()=>N.out(),owner:()=>location.replace('index.html#owner'),settings:()=>N.call('NeroPlace','settings').catch(()=>{}),
  place:async()=>{try{const x=await N.call('NeroPlace','get');return{lat:x.lat,lon:x.lon,acc:x.acc,mock:!!x.mock}}catch(e){throw{code:WHY[e&&e.code]||'nowhere'}}}};
})();
