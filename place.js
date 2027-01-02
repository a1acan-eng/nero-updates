/* Nero place: where the coffee shop stands. The hours bot lets a phone start a shift only near this point, and only the owner sets it (sahip.html, «Место кофейни»).
   A change is an event 'geo_op' {id, ts, by, lat, lon, r}; the main kasa keeps the newest (S.geo) and gives it to the bot with its beat (link.js), the bot tells the owner.
   The summary of the kasa answers with geo {lat, lon, r, at, by, on: bot connected, ok: the bot has it}. Until then the change waits in this browser. */
window.NPLC=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),RAD=[100,150,300],r6=n=>Math.round(n*1e6)/1e6;
 /* A written record → {lat, lon, r} or null. */
 const norm=o=>{if(!o||o.lat==null||o.lon==null)return null;const a=+o.lat,b=+o.lon;return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180&&(a||b)?{lat:r6(a),lon:r6(b),r:Math.min(1000,Math.max(100,Math.round(+o.r)||150))}:null};
 /* Coordinates or a link out of Google, Yandex or 2GIS. Some write the longitude first: in Uzbekistan the two cannot be mixed up. */
 function parse(s){s=String(s||'');try{s=decodeURIComponent(s)}catch(e){}const m=s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)||s.match(/(-?\d{1,3}\.\d{3,})\s*[,;\s\/]\s*(-?\d{1,3}\.\d{3,})/);if(!m)return null;let a=+m[1],b=+m[2];if(a>=55&&a<=74&&b>=37&&b<=46)[a,b]=[b,a];return norm({lat:a,lon:b})}
 const QK='nero-geo-out',here=()=>window.NC&&NC.place?[NC.place.tenant_id,NC.place.branch_id].join():'';
 const queue={get(g){let q=null;try{q=JSON.parse(localStorage.getItem(QK)||'null')}catch(e){}if(!q||q.at!==here())return null;if(g&&(g.at||0)>=q.ts||Date.now()-q.ts>14*864e5){localStorage.removeItem(QK);return null}return q},
  add(o){o={id:'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),ts:Date.now(),...o};try{localStorage.setItem(QK,JSON.stringify({...o,at:here()}))}catch(e){}if(window.NC){NC.queue('geo_op',o,o.ts,o.id);NC.flush()}return o}};
 const CSS=`.npc{display:grid;gap:14px;max-width:760px}.npc .mp{--mh:min(52vh,440px)}.npc .ro{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.npc button{min-height:46px;padding:0 16px;border-radius:12px;border:1px solid var(--line);background:none;color:var(--ink);font:inherit;font-weight:600;cursor:pointer}.npc button.go{background:var(--acc);border-color:var(--acc);color:var(--on,#0b0b0c);font-weight:700}.npc button[aria-pressed=true]{border-color:var(--acc);color:var(--acc)}.npc button:disabled{opacity:.45;cursor:default}
.npc label{display:block;font-size:14px;color:var(--mute)}.npc input{display:block;width:100%;box-sizing:border-box;min-height:46px;margin-top:4px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:16px;padding:0 12px}.npc p{margin:0;font-size:14px;color:var(--mute)}.npc .er{color:var(--out,#ff7a6b)}`;
 /* opt: data() → geo of the summary, edit, send({lat, lon, r}) */
 function mount(el,opt){if(!document.getElementById('npc-css')){const s=document.createElement('style');s.id='npc-css';s.textContent=CSS;document.head.append(s)}
  let M=null,err='',mine=null;const now=()=>queue.get(opt.data())||opt.data()||null,start=()=>norm(now())||{lat:null,lon:null,r:150};let F=start();
  const at=()=>F.lat==null?null:[F.lat,F.lon],dirty=()=>{const s=norm(now());return F.lat!=null&&(!s||s.lat!==F.lat||s.lon!==F.lon||s.r!==F.r)};
  const state=()=>{const g=opt.data(),q=queue.get(g);if(dirty())return'Не сохранено.';if(q)return'Сохранено, отправляется на кассу.';if(!norm(g))return'Место ещё не указано: с телефона смену начать нельзя.';if(!g.on)return'Бот смен на кассе ещё не подключён. Место начнёт действовать после подключения.';return g.ok?'Сохранено, бот знает это место.':'Касса получила место, передаёт боту.'};
  const set=(p,see)=>{F.lat=r6(p[0]);F.lon=r6(p[1]);err='';if(M){M.set({at:at(),r:F.r});if(see)M.see(at())}paint()};
  const paint=()=>{const q=s=>el.querySelector(s);if(!q('.npc'))return;q('.st').textContent=state();q('.er').textContent=err;q('.er').hidden=!err;const s=q('[data-save]');if(s)s.disabled=!dirty();el.querySelectorAll('[data-r]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.r===F.r))};
  el.innerHTML=`<div class="npc"><div class="mp"></div>${opt.edit?`<p>Нажмите на карте туда, где стоит кофейня. Или откройте эту страницу с телефона прямо в кофейне и нажмите кнопку.</p><div class="ro"><button data-me>Я сейчас в кофейне</button></div>
   <label>Координаты или ссылка из карт<input data-co placeholder="41.311100, 69.279700" autocomplete="off"></label>
   <div><p style="margin-bottom:6px">Насколько близко должен быть сотрудник</p><div class="ro" role="group" aria-label="Расстояние">${[...new Set([...RAD,F.r])].sort((a,b)=>a-b).map(r=>`<button data-r="${r}">${r} м</button>`).join('')}</div></div>`:''}<p class="er" role="alert" hidden></p><div class="ro">${opt.edit?'<button class="go" data-save>Сохранить</button>':''}<p class="st" role="status"></p></div></div>`;
  paint();NDLV.map(el.querySelector('.mp'),{doc:NDLV.blank(),at:at(),r:F.r,zoom:16,fail:'Карта не загрузилась: нет интернета.',...(opt.edit?{pick:p=>{F.lat=r6(p[0]);F.lon=r6(p[1]);err='';paint()}}:{})}).then(m=>{M=m;if(m)m.set({at:at(),r:F.r})});
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.r){F.r=+b.dataset.r;if(M)M.set({r:F.r});paint()}
   if('save'in b.dataset&&dirty()){opt.send({...F});paint()}
   if('me'in b.dataset){if(!navigator.geolocation){err='Этот браузер не знает, где вы. Поставьте точку на карте.';return paint()}b.disabled=true;const end=t=>{b.disabled=false;err=t||'';paint()};
    navigator.geolocation.getCurrentPosition(g=>{const c=g.coords;set([c.latitude,c.longitude],1);end(c.accuracy>100?`Телефон знает место только примерно (±${Math.round(c.accuracy)} м). Поправьте точку на карте.`:'')},()=>end('Телефон не дал место. Разрешите геолокацию или поставьте точку на карте.'),{enableHighAccuracy:true,timeout:20000,maximumAge:0})}};
  el.oninput=e=>{if(!('co'in e.target.dataset))return;const p=parse(e.target.value);if(p)set([p.lat,p.lon],1);else{err=e.target.value.trim().length>8?'Здесь не видно координат. Короткая ссылка не подходит: откройте её и скопируйте координаты места.':'';paint()}};
  /* News from the kasa: an untouched form follows it. */
  return{refresh(){const s=norm(now()),k=JSON.stringify(s);if(s&&k!==mine&&(mine===null?F.lat==null:JSON.stringify(norm(F))===mine)){F=s;if(M)M.set({at:at(),r:F.r})}mine=k;paint()}}}
 return{norm,parse,queue,mount}
})();
