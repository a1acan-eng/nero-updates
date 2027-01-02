/* Start of a shift from the phone (only in the app, only in Wallet). The bot's server decides: while the shop's computer runs, it says so and there is no button;
   otherwise the phone tells where it is and the server compares that with the place the owner has set. The address of the server comes with the kasa's summary (geo.url).
   Nothing here can start a shift by itself: a refused or made-up place is refused on the server too. */
(()=>{
 if(!/wallet\.html$/.test(location.pathname))return;
 const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const snap=()=>{try{return JSON.parse(localStorage.getItem('nero-wallet-snap')||'null')?.data||null}catch(e){return null}},who=()=>{try{return sessionStorage.getItem('nw-user')||''}catch(e){return''}};
 const https=u=>/^https:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(u||'')?u.replace(/\/$/,''):'';
 let st=null,busy='',note='',for_='',asked=0,asking=false,gone=0;
 /* A lasting number of this phone: the owner allows a phone once. It lies in a file of the app, a browser store can be emptied by the phone. */
 let dev='';const device=async()=>{if(dev)return dev;const F={path:'nero-phone.txt',directory:'LIBRARY_NO_CLOUD',encoding:'utf8'};
  try{dev=String((await NAPP.call('Filesystem','readFile',F)).data).trim()}catch(e){}
  if(!/^[\w-]{8,60}$/.test(dev)){dev='app-'+crypto.randomUUID();await NAPP.call('Filesystem','writeFile',{...F,data:dev,recursive:true})}return dev};
 const ctx=()=>{const d=snap(),n=who(),me=d&&(d.staff||[]).find(x=>x.n===n),url=https(d&&d.geo&&d.geo.url);return me&&url&&window.NC&&NC.place?{url,name:n,pin:me.pin,branch_id:NC.place.branch_id,work:(d.work||[]).find(w=>w.n===n&&!w.out)}:null};
 async function ask(what,geo){const c=ctx();if(!c)return null;const token=await NC.db(async sb=>({data:(await sb.auth.getSession()).data.session?.access_token})).catch(()=>'');if(!token)return{ok:false,can:false,why:'Вход в облако закончился. Нажмите «Сменить вход» и войдите снова.'};
  const a=new AbortController(),t=setTimeout(()=>a.abort(),15000);try{const r=await fetch(`${c.url}/api/app/${what}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,branch_id:c.branch_id,name:c.name,pin:c.pin,device:await device(),...(geo?{geo}:{})}),signal:a.signal});
   const j=await r.json().catch(()=>null);return j&&typeof j==='object'?j:{ok:false,can:false,why:'Сервер смен не отвечает. Попробуйте ещё раз.'}}catch(e){return undefined}finally{clearTimeout(t)}}
 const time=s=>(String(s||'').match(/(?:^|T|\s)(\d{1,2}:\d{2})/)||[])[1]||'';
 function draw(){const h=$('#app>header'),c=ctx();let b=$('#nst');if(!h||!c||c.work||!st||for_!==c.name){b?.remove();return}
  const on=st.on,html=on?`<div class="lbl">Смена</div><div class="cd big" style="font-size:26px">Ты на смене${time(on)?' с '+time(on):''}</div><div class="note">Начало записано с телефона. Касса увидит его, когда включится.</div>`
   :`<div class="lbl">Смена</div>${st.can||busy?`<div class="cd big" style="font-size:26px">Смена не начата</div><div class="note">Телефон один раз проверит, что ты в кофейне.</div>`:''}${note||!st.can&&st.why?`<div class="note" role="status" style="margin-top:6px;color:var(--ink)">${esc(note||st.why)}</div>`:''}${st.can||busy?`<button class="go" id="nstGo" ${busy?'disabled':''}>${esc(busy||'Начать смену')}</button>`:''}${gone?`<button class="chip" id="nstSet" style="margin-top:10px;min-height:44px">Открыть настройки телефона</button>`:''}`;
  if(!on&&!st.can&&!busy&&!note&&!st.why)return b?.remove();
  if(!b){b=document.createElement('section');b.id='nst';b.className='bal';b.style.marginBottom='12px'}if(b.dataset.h!==html){b.dataset.h=html;b.innerHTML=html}if(h.nextElementSibling!==b)h.after(b)}
 async function look(force){const c=ctx();if(!c||c.work||document.hidden||asking||busy||!force&&Date.now()-asked<4500)return draw();if(for_!==c.name){st=null;note='';gone=0;for_=c.name}asking=true;asked=Date.now();const r=await ask('state');asking=false;if(busy)return;
  /* No connection: no button. A start that the server has not seen would not count. */
  st=r===undefined?{ok:false,can:false,why:''}:r;if(st&&st.on)note='';draw()}
 const WHY={DENIED:'Без доступа к месту смену с телефона не начать. Разрешите доступ в настройках телефона.',OFF:'На телефоне выключена геолокация. Включите её и нажмите ещё раз.',NOWHERE:'Телефон пока не нашёл место. Подойдите к окну и нажмите ещё раз.'};
 async function go(){note='';gone=0;busy='Проверяем место…';draw();let g;
  try{const x=await NAPP.call('NeroPlace','get');g={lat:x.lat,lon:x.lon,acc:x.acc,mock:!!x.mock,age:Math.max(0,Math.round((Date.now()-x.ts)/1000))}}
  catch(e){const k=e&&e.code||'';note=WHY[k]||WHY.NOWHERE;gone=k==='DENIED'?1:0;busy='';return draw()}
  busy='Отправляем…';draw();const r=await ask('start',g);busy='';
  if(r===undefined)note='Нет интернета: смена не начата. Проверьте связь и нажмите ещё раз.';
  else if(r&&r.ok){st={ok:true,can:false,on:r.on||r.at};note=''}else if(r){note=r.why||'Смена не начата.';if(!r.geo)st=r}
  asked=Date.now();draw()}
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='nstGo'&&!busy)go();if(b.id==='nstSet')NAPP.call('NeroPlace','settings').catch(()=>{})});
 addEventListener('DOMContentLoaded',()=>{if(!NAPP.native)return;const a=$('#app');new MutationObserver(()=>{if(!$('#nst')||$('#app>header')?.nextElementSibling!==$('#nst'))draw();if(who()!==for_)look(true)}).observe(a,{childList:true});
  setInterval(look,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)look(true)});look(true)});
})();
