/* Delivery: orders by phone, from the call centre and from the order page, zones, couriers. OFF until the shop switches it on.
   Shared by kasa.html (the desk), backoffice.html (settings, call centre, report), wallet.html (the courier) and order.html (guests).

   Settings, one cloud document per branch ('dlvs'), the newest wins as a whole:
   {v:1, on, set: time of the last change, lead: minutes before the promised time an order goes into work, self: guests may collect it themselves,
    pt: [lat, lon] of the shop or null, ext: [couriers from outside], zones: [{id, n, fee, min: smallest order, free: free from this sum (0 = never), t: minutes, poly: [[lat, lon], …]}],
    site: {on, code, hi: a line for the guests, tel, n: name, ad: address, pays: [names]}}

   A delivery (kept by the MAIN kasa in S.dlv.L, its short form goes to the cloud document 'dlv' for the call centre, couriers and the order page):
   {id, no, src: 'phone' | 'call' | 'site', self, st, t0, due: promised time (0 = as soon as possible), nm, ph: '998901234567', ad: {s: street and house, e, f, k, c: hint, p: [lat, lon]},
    z: zone id, fee, cr: courier, L: order lines while there is no open order, sum, pay: how the guest wants to pay, paid, sale: receipt, t1: handed over, h: [[state, time, who]], note, bad: what could not be found in the menu, why}
   States: new (waits for a yes) → ok (accepted, for later) → cook → ready → way → done, or off (cancelled).

   Events: 'dlv_new' (call centre or order page → main kasa: a wish, prices are always the kasa's), 'dlv_st' (courier → main kasa: {id, st:'way'|'back', by, t}), 'dlv_end' (kasa → reports: a finished or cancelled one). */
window.NDLV=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),uid=()=>Math.random().toString(36).slice(2,9),lim=(v,a,b)=>Math.min(b,Math.max(a,v)),int=(v,a=0,b=1e9)=>lim(Math.round(+v)||0,a,b);
 const nf=n=>(Math.round(n)||0).toLocaleString('ru-RU').replace(/,/g,' '),so=n=>nf(n)+' сум',tm=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 const ST={new:'Новый',ok:'Ждёт времени',cook:'Готовится',ready:'Готов',way:'В пути',done:'Доставлен',off:'Отменён'},SRC={phone:'По телефону',call:'Колл-центр',site:'Сайт'},LIVE=['new','ok','cook','ready','way'];
 const stName=r=>r.t1&&r.st!=='off'?r.paid?r.self?'Выдан':'Доставлен':'Деньги у курьера':r.self&&r.st==='ready'?'Ждёт гостя':ST[r.st]||r.st;
 const WHY=['Гость отказался','Не дозвонились','Нет товара','Далеко, не возим','Некому везти','Ошибка в заказе'];

 /* ---------- Settings ---------- */
 const pt=p=>Array.isArray(p)&&isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180?[Math.round(p[0]*1e5)/1e5,Math.round(p[1]*1e5)/1e5]:null,txt=(v,n)=>String(v??'').trim().slice(0,n);
 const zoneN=z=>({id:String(z.id||uid()),n:txt(z.n,30)||'Зона',fee:int(z.fee),min:int(z.min),free:int(z.free),t:int(z.t,0,600),poly:(Array.isArray(z.poly)?z.poly:[]).map(pt).filter(Boolean).slice(0,200)});
 const blank=()=>({v:1,on:0,set:0,lead:40,self:1,pt:null,ext:[],zones:[],site:{on:0,code:'',hi:'',tel:'',n:'',ad:'',pays:['Наличные','Карта']}});
 function norm(p){const d=blank();if(!p||typeof p!=='object')return d;const s=p.site||{};return{v:1,on:p.on?1:0,set:+p.set||0,lead:p.lead==null?40:int(p.lead,0,300),self:p.self===undefined||p.self?1:0,pt:pt(p.pt),ext:(Array.isArray(p.ext)?p.ext:[]).map(x=>txt(x,40)).filter(Boolean).slice(0,20),zones:(Array.isArray(p.zones)?p.zones:[]).filter(z=>z&&typeof z==='object').map(zoneN),
  site:{on:s.on?1:0,code:txt(s.code,40),hi:txt(s.hi,200),tel:txt(s.tel,30),n:txt(s.n,60),ad:txt(s.ad,120),pays:Array.isArray(s.pays)?s.pays.map(x=>txt(x,30)).filter(Boolean).slice(0,6):d.site.pays}}}
 /* Is the point inside the drawn line? (even-odd rule) */
 const inside=(p,L)=>{let r=false;for(let i=0,j=L.length-1;i<L.length;j=i++){const [a,b]=L[i],[c,d]=L[j];if(b>p[1]!==d>p[1]&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)r=!r}return r};
 const zoneAt=(d,p)=>p?d.zones.find(z=>z.poly.length>2&&inside(p,z.poly))||null:null,zone=(d,id)=>d.zones.find(z=>z.id===id)||null,drawn=d=>d.zones.some(z=>z.poly.length>2);
 const fee=(z,sum)=>!z||z.free>0&&sum>=z.free?0:z.fee,feeTxt=z=>(z.fee?so(z.fee):'бесплатно')+(z.fee&&z.free?`, от ${so(z.free)} бесплатно`:'')+(z.min?` · заказ от ${so(z.min)}`:'')+(z.t?` · около ${z.t} мин`:'');

 /* ---------- Phones, addresses, times ---------- */
 const ph=v=>{if(window.NGST&&NGST.ph)return NGST.ph(v);let d=String(v||'').replace(/\D/g,'');if(d.length===10&&d[0]==='8')d=d.slice(1);if(d.length===9)d='998'+d;return/^998\d{9}$/.test(d)?d:''};
 const phT=p=>/^998\d{9}$/.test(p||'')?`+998 ${p.slice(3,5)} ${p.slice(5,8)}-${p.slice(8,10)}-${p.slice(10)}`:p||'';
 const adN=a=>{a=a||{};const r={s:txt(a.s,120),e:txt(a.e,10),f:txt(a.f,10),k:txt(a.k,10),c:txt(a.c,160)},p=pt(a.p);if(p)r.p=p;return r};
 const adT=a=>a?[a.s,a.e&&'подъезд '+a.e,a.f&&'этаж '+a.f,a.k&&'кв. '+a.k].filter(Boolean).join(', '):'';
 const near=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
 const dueT=(t,now=Date.now())=>!t?'как можно скорее':near(t,now)?'к '+tm(t):near(t,now+864e5)?'завтра к '+tm(t):new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})+' к '+tm(t);
 const wait=r=>(r.t1||Date.now())-r.t0,mins=ms=>{const m=Math.max(0,Math.round(ms/6e4));return m<60?m+' мин':Math.floor(m/60)+' ч'+(m%60?' '+m%60+' мин':'')};
 /* When the guest expects it: the promised time, or the time of the zone after the order. */
 const until=(r,d)=>r.due||r.t0+((zone(d,r.z)||{}).t||60)*6e4,late=(r,d,now=Date.now())=>r.st!=='off'&&(r.t1||now)>until(r,d)+6e4;
 /* The courier's own maps program, only with a point somebody put on the map: an address as text is never sent anywhere. */
 const nav=a=>a&&a.p?`https://yandex.uz/maps/?rtext=~${a.p[0]},${a.p[1]}&rtt=auto`:'';

 /* ---------- The menu without recipes and costs ----------
    From the menu the kasas have: {c: [groups], p: [{i: id on the kasa, n, c, f: photo, z: [[size, its name, price]], g: [{n, r: must be chosen, m: how many at most, o: [[name, price]], d: number of the usual one}]}]} */
 function menu(doc,branch){if(!doc||!Array.isArray(doc.prods))return{c:[],p:[]};const b=doc.bp&&doc.bp[branch]||{},off=new Set(b.off),add=new Map((b.add||[]).map(d=>[d.id,d])),day=window.NR?NR.bdayKey(Date.now(),(doc.rules&&doc.rules.cut)??5):'';
  const pr=(x,own,nx)=>{const L=own!==undefined?nx:x.nx,v=L&&window.NPRC?NPRC.at(L,day):null;return+(v??own??x.price)||0};
  const p=[...doc.prods.filter(d=>!off.has(d.id)).map(d=>{const a=add.get(d.id);if(a){add.delete(d.id);return{...a,photo:a.photo||d.photo}}return d}),...add.values()].map(d=>{const v=(b.p||{})[d.id],Z=[];
   (d.sizes||[]).forEach((z,i)=>{const k=NR.size(z,i),c=v&&v[1][i]?pr(z,v[1][i][0],v[1][i][1]):pr({...z,price:z.price??d.price});if(c>0&&!Z.some(x=>x[0]===k))Z.push([k,(NR.sz(k)||{}).l||z.code||'',c])});
   if(!(d.sizes||[]).length){const c=v?pr(d,v[0],v[2]):pr(d);if(c>0)Z.push(['x','',c])}
   return{i:'c'+d.id,n:d.n,c:d.c||'Меню',f:(d.own&&d.photo)||(window.NPHOTO&&NPHOTO.prod(d.n))||d.photo||'',z:Z,g:(d.groups||[]).filter(g=>(g.opts||[]).length).map(g=>({n:g.n,r:g.min>0?1:0,m:g.max||1,o:g.opts.map(o=>[o.n,+o.p||0]),d:Math.max(0,g.opts.findIndex(o=>o.def))}))}}).filter(p=>p.z.length);
  return{c:[...new Set(p.map(x=>x.c))],p}}
 /* What a guest chose → what goes into the cloud, by names: menus of two devices may be of different days. */
 const lineSum=(M,l)=>{const p=M.p.find(x=>x.i===l.p);if(!p)return(l.a||0)*l.q;const z=p.z.find(x=>x[0]===l.s)||p.z[0];return(z[2]+(l.o||[]).reduce((a,[g,o])=>{const G=p.g.find(x=>x.n===g),O=G&&G.o.find(x=>x[0]===o);return a+(O?O[1]:0)},0))*l.q};
 const sumOf=(M,L)=>L.reduce((a,l)=>a+lineSum(M,l),0),lineT=(M,l)=>{const p=M&&M.p.find(x=>x.i===l.p),z=p&&p.z.find(x=>x[0]===l.s);return[z&&z[1],...(l.o||[]).map(x=>x[1])].filter(Boolean).join(' · ')};

 /* ---------- Look ---------- */
 const css='.ndv{display:grid;gap:14px}.ndv button{font:inherit;color:inherit;cursor:pointer}.ndv-c{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}.ndv-c button{flex:none;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--card);white-space:nowrap}.ndv-c button.on{border-color:var(--acc);font-weight:650;box-shadow:inset 0 0 0 1px var(--acc)}'
  +'.ndv-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.ndv-p{display:flex;flex-direction:column;gap:4px;text-align:left;padding:0;border:1px solid var(--line);border-radius:14px;background:var(--card);overflow:hidden;min-height:64px}.ndv-p img{width:100%;aspect-ratio:4/3;object-fit:contain;background:#fff;display:block}.ndv-p span{padding:8px 12px 0;font-weight:600;line-height:1.25;overflow-wrap:anywhere}.ndv-p small{padding:0 12px 10px;color:var(--mute);margin-top:auto;font-size:14px}.ndv-p:disabled{opacity:.45;cursor:default}'
  +'.ndv-o{border:1px solid var(--acc);border-radius:16px;padding:16px;background:var(--card);display:grid;gap:14px}.ndv-o h4{margin:0;font-size:19px}.ndv-o h5{margin:0 0 6px;font-size:14px;font-weight:600;color:var(--mute)}.ndv-w{display:flex;flex-wrap:wrap;gap:8px}.ndv-w button{min-height:44px;padding:4px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg)}.ndv-w button.on{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc);font-weight:650}.ndv-w small{display:block;color:var(--mute);font-weight:400;font-size:13px}'
  +'.ndv-l{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px 12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)}.ndv-l small{display:block;color:var(--mute);font-size:13px}.ndv-l b.s{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.ndv-q{display:flex;align-items:center;gap:6px}.ndv-q button{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);font-size:20px;padding:0}.ndv-q b{min-width:1.6em;text-align:center}'
  +'.ndv .go{min-height:48px;border-radius:12px;border:0;background:var(--acc);color:#0b0b0c;font-weight:700;padding:0 18px}.ndv .go:disabled{opacity:.4}.ndv .no{min-height:48px;border-radius:12px;border:1px solid var(--line);background:none;padding:0 16px}.ndv input.ndv-s{height:46px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:16px;padding:0 12px;width:100%;box-sizing:border-box}'
  +'.ndv-map{height:var(--mh,360px);border-radius:14px;border:1px solid var(--line);overflow:hidden;background:var(--card);isolation:isolate}.ndv-map .leaflet-container{height:100%;font:inherit}.ndv-pin{width:18px;height:18px;border-radius:50%;background:#e5352b;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.5);box-sizing:border-box}.ndv-pin.shop{background:#111;border-radius:5px}.ndv-pin.v{background:#fff;border-color:#1c6fd6;width:14px;height:14px}.ndv-map p{margin:0;padding:18px;color:var(--mute)}.leaflet-container a{color:#1c6fd6}'
  +'.ndv-t{display:inline-block;padding:2px 9px;border-radius:99px;font-size:13px;font-weight:600;border:1px solid var(--line);white-space:nowrap}.ndv-t.new{background:var(--acc);color:#0b0b0c;border-color:var(--acc)}.ndv-t.bad{color:var(--bad);border-color:var(--bad)}'
  +'.ndv-f{display:grid;gap:6px;font-size:14px;color:var(--mute)}.ndv-f span{display:flex;align-items:center;gap:6px}.ndv-f input{height:44px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;font-size:16px;padding:0 12px;width:100%;box-sizing:border-box;min-width:0}.ndv-fs{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:end}.ndv-z{border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:12px}.ndv-z.on{border-color:var(--acc)}.ndv-h{font-size:18px;font-weight:650;margin:8px 0 0}.ndv-m{color:var(--mute);margin:0;line-height:1.45}';
 let styled=false;const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)};

 /* ---------- Choosing from the menu (call centre, order page) ----------
    pick(el, {menu: () => menu, L: the lines (changed in place), changed(), stop: Set of ids that are sold out, photos: show them, look: only looking, nothing is put into the cart}) */
 function pick(el,o){style();const st=o.state||{},M=()=>o.menu();let one=null;const stop=()=>o.stop?o.stop():new Set();
  const same=(a,b)=>a.p===b.p&&a.s===b.s&&(a.note||'')===(b.note||'')&&JSON.stringify(a.o)===JSON.stringify(b.o);
  const put=l=>{const x=o.L.find(y=>same(y,l));if(x)x.q+=l.q;else o.L.push(l);one=null;o.changed&&o.changed();draw()};
  const begin=p=>{one={p,s:(p.z.find(z=>z[1])||p.z[0])[0],g:p.g.map(g=>g.r?[g.d]:[]),q:1,note:''}};
  const line=()=>({p:one.p.i,n:one.p.n,s:one.s,o:one.p.g.flatMap((g,i)=>one.g[i].map(j=>[g.n,g.o[j][0]])),q:one.q,...(one.note.trim()?{note:one.note.trim().slice(0,120)}:{})});
  const draw=()=>{const m=M(),X=stop(),q=(st.q||'').trim().toLowerCase();if(!m.c.includes(st.c))st.c=m.c[0];const L=m.p.filter(p=>q?p.n.toLowerCase().includes(q):p.c===st.c),f=document.activeElement===el.querySelector('.ndv-s');
   el.innerHTML=`<div class="ndv"><input class="ndv-s" type="search" placeholder="Найти в меню" aria-label="Найти в меню" value="${esc(st.q||'')}">${q?'':`<div class="ndv-c">${m.c.map(c=>`<button data-nc="${esc(c)}" class="${c===st.c?'on':''}">${esc(c)}</button>`).join('')}</div>`}
    ${one?`<div class="ndv-o"><h4>${esc(one.p.n)}</h4>${one.p.z.length>1?`<div><h5>Размер</h5><div class="ndv-w">${one.p.z.map(z=>`<button data-nz="${esc(z[0])}" class="${z[0]===one.s?'on':''}">${esc(z[1]||'Обычный')}<small>${nf(z[2])}</small></button>`).join('')}</div></div>`:''}${one.p.g.map((g,i)=>`<div><h5>${esc(g.n)}${g.r?'':g.m>1?`, до ${g.m}`:', по желанию'}</h5><div class="ndv-w">${g.o.map((x,j)=>`<button data-ng="${i}:${j}" class="${one.g[i].includes(j)?'on':''}" aria-pressed="${one.g[i].includes(j)}">${esc(x[0])}${x[1]?`<small>+${nf(x[1])}</small>`:''}</button>`).join('')}</div></div>`).join('')}
     ${o.look?'<button class="no" data-nx="1">Назад</button></div>':`<input class="ndv-s" data-nn placeholder="Комментарий: без сахара, погорячее…" aria-label="Комментарий к товару" maxlength="120" value="${esc(one.note)}"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="ndv-q"><button data-nq="-1" aria-label="Меньше">−</button><b>${one.q}</b><button data-nq="1" aria-label="Больше">+</button></div><button class="go" data-no="1" style="flex:1">Добавить · ${so(lineSum(m,line()))}</button><button class="no" data-nx="1">Отмена</button></div></div>`}`
    :`<div class="ndv-g">${L.map(p=>{const s=X.has(p.i);return`<button class="ndv-p" data-np="${esc(p.i)}" ${s?'disabled':''}>${o.photos&&p.f?`<img src="${esc(p.f)}" alt="" loading="lazy">`:''}<span>${esc(p.n)}</span><small>${s?'нет в наличии':(p.z.length>1?'от ':'')+so(Math.min(...p.z.map(z=>z[2])))}</small></button>`}).join('')||'<p style="color:var(--mute)">Ничего не найдено</p>'}</div>`}</div>`;
   if(f){const i=el.querySelector('.ndv-s');i.focus();i.setSelectionRange(i.value.length,i.value.length)}};
  el.oninput=e=>{const i=e.target;if(i.dataset.nn!==undefined)one.note=i.value;else if(i.classList.contains('ndv-s')){st.q=i.value;one=null;draw()}};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.nc){st.c=d.nc;one=null}else if(d.np){const p=M().p.find(x=>x.i===d.np);if(p.z.length<2&&!p.g.length){if(o.look)return;begin(p);return put(line())}begin(p)}else if(d.nz)one.s=d.nz;else if(d.nq)one.q=lim(one.q+ +d.nq,1,99);else if(d.nx)one=null;else if(d.no)return put(line());
   else if(d.ng){const [i,j]=d.ng.split(':').map(Number),g=one.p.g[i],a=one.g[i],at=a.indexOf(j);if(at>=0){if(!g.r||a.length>1)a.splice(at,1)}else if(g.m<=1)one.g[i]=[j];else if(a.length<g.m)a.push(j)}else return;draw();if(d.np&&el.querySelector('.ndv-o'))el.querySelector('.ndv-o').scrollIntoView({block:'nearest'})};
  draw();return{draw}}
 /* The chosen lines with their numbers. */
 const cart=(M,L)=>{style();return L.map((l,i)=>`<div class="ndv-l"><div><b>${esc(l.n)}</b><small>${esc(lineT(M,l))}${l.note?` “${esc(l.note)}”`:''}</small></div><div class="ndv-q"><button data-lq="${i}:-1" aria-label="Меньше: ${esc(l.n)}">−</button><b>${l.q}</b><button data-lq="${i}:1" aria-label="Больше: ${esc(l.n)}">+</button></div><b class="s">${nf(lineSum(M,l))}</b></div>`).join('')};
 const cartQ=(L,v)=>{const [i,d]=v.split(':').map(Number);if(!L[i])return;L[i].q+=d;if(L[i].q<1)L.splice(i,1)};

 /* ---------- Map (Leaflet, pictures of OpenStreetMap). Loaded only when a map is opened; without internet everything else works. ---------- */
 let lf=null;const leaflet=()=>window.L&&window.L.map?Promise.resolve(window.L):lf||(lf=new Promise((ok,no)=>{const c=document.createElement('link');c.rel='stylesheet';c.href='vendor/leaflet.css';document.head.append(c);const s=document.createElement('script');s.src='vendor/leaflet.js';s.onload=()=>ok(window.L);s.onerror=()=>{lf=null;s.remove();no(Error('Карта не загрузилась'))};document.head.append(s)}));
 const CITY=[41.3111,69.2797],COL=['#1c6fd6','#d1453b','#2f8f4e','#a05ad1','#c77700','#0d8f97'];
 /* map(el, {doc, at: chosen point, pick(point), edit: id of the zone being drawn, poly(points), spots: [[lat, lon, weight, words]]}) → {set(o), off()} */
 async function map(el,o){style();el.classList.add('ndv-map');el.innerHTML='<p>Карта загружается…</p>';let G;try{G=await leaflet()}catch(e){el.innerHTML='<p>Карта не загрузилась: нет интернета. Зону можно выбрать вручную.</p>';if(o.fail)el.firstChild.textContent=o.fail;return null}if(!el.isConnected)return null;
  el.innerHTML='<div></div>';const d=o.doc,m=G.map(el.firstChild,{zoomControl:true,attributionControl:true}).setView(o.at||d.pt||CITY,o.at||d.pt?o.zoom||14:12),lay=G.layerGroup().addTo(m);
  G.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(m);m.attributionControl.setPrefix('');
  const dot=(p,c,t)=>G.marker(p,{icon:G.divIcon({className:'',html:`<div class="ndv-pin ${c}"></div>`,iconSize:[18,18],iconAnchor:[9,9]}),title:t||'',keyboard:false});
  const draw=()=>{lay.clearLayers();d.zones.forEach((z,i)=>{if(!z.poly.length)return;const on=o.edit===z.id,c=COL[i%COL.length];G.polygon(z.poly,{color:c,weight:on?3:2,fillOpacity:on?.2:.1,interactive:false}).addTo(lay);if(z.poly.length>2)G.marker(G.latLngBounds(z.poly).getCenter(),{interactive:false,icon:G.divIcon({className:'',html:`<div style="font:600 13px Inter,sans-serif;color:${c};text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;white-space:nowrap;transform:translate(-50%,-50%);width:max-content">${esc(z.n)}</div>`,iconSize:[0,0]})}).addTo(lay);
     if(on)z.poly.forEach((p,j)=>{const v=dot(p,'v');v.options.draggable=true;v.addTo(lay).on('dragend',()=>{const q=v.getLatLng();z.poly[j]=pt([q.lat,q.lng]);o.poly&&o.poly();draw()})})});
   if(d.pt)dot(d.pt,'shop','Кофейня').addTo(lay);if(o.at)dot(o.at,'','Адрес').addTo(lay);if(o.at&&o.r)G.circle(o.at,{radius:o.r,color:'#1c6fd6',weight:2,fillOpacity:.12,interactive:false}).addTo(lay);const top=Math.max(1,...(o.spots||[]).map(s=>s[2]));(o.spots||[]).forEach(s=>G.circleMarker([s[0],s[1]],{radius:7+17*Math.sqrt(s[2]/top),color:'#d1453b',weight:1,fillOpacity:.25+.45*s[2]/top}).bindTooltip(esc(s[3])).addTo(lay))};
  m.on('click',e=>{const p=pt([e.latlng.lat,e.latlng.lng]);if(o.edit){const z=zone(d,o.edit);if(z){z.poly.push(p);o.poly&&o.poly();draw()}}else if(o.pick){o.at=p;o.pick(p);draw()}});
  draw();const all=[...d.zones.flatMap(z=>z.poly),...(o.spots||[]).map(s=>[s[0],s[1]])];if(!o.at&&all.length>1)m.fitBounds(all,{padding:[20,20]});setTimeout(()=>el.isConnected&&m.invalidateSize(),60);
  return{set(x){Object.assign(o,x);draw()},see(p){m.setView(p,o.zoom||14)},off(){m.remove()}}}

 /* ---------- Settings page (Office and kasa) ----------
    mount(el, {doc: () => document, changed(), toast, state}) */
 function mount(el,o){style();const st=o.state||{},P=o.doc;let M=null;const touch=()=>{P().set=Date.now();o.changed&&o.changed()};
  const num=(k,l,v,u,ph)=>`<label class="ndv-f">${l}<span><input data-z="${k}" inputmode="numeric" value="${v||''}" placeholder="${ph||0}" aria-label="${l}"> ${u}</span></label>`;
  const draw=()=>{const d=P(),e=st.z&&zone(d,st.z);if(M){M.off();M=null}
   el.innerHTML=`<div class="ndv"><div class="ndv-fs"><label class="ndv-f">Начинать готовить к назначенному времени за<span><input data-s="lead" inputmode="numeric" value="${d.lead}"> мин</span></label><label class="ndv-f">Курьеры со стороны, через запятую<span><input data-s="ext" value="${esc(d.ext.join(', '))}" placeholder="например: такси"></span></label></div>
    <label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" data-s="self" ${d.self?'checked':''} style="width:20px;height:20px;flex:none"> <span>Гость может забрать заказ сам</span></label>
    <h3 class="ndv-h">Зоны доставки</h3><p class="ndv-m">У каждой зоны своя цена. Можно обойтись без карты: тогда зону выбирают по названию. Если обвести её на карте, она находится сама по точке адреса.</p>
    ${d.zones.map((z,i)=>e===z?`<div class="ndv-z on"><div class="ndv-fs"><label class="ndv-f">Название<span><input data-z="n" value="${esc(z.n)}" maxlength="30"></span></label>${num('fee','Цена доставки',z.fee,'сум','бесплатно')}${num('free','Бесплатно от',z.free,'сум','никогда')}${num('min','Заказ не меньше',z.min,'сум','любой')}${num('t','Везём около',z.t,'мин','—')}</div>
      <p class="ndv-m">${z.poly.length?`Граница: ${z.poly.length} точек. Нажимайте на карту, чтобы добавить, тяните белые точки, чтобы подвинуть.`:'Нажимайте на карту по кругу: так рисуется граница.'}</p><div class="ndv-w"><button data-a="undo" ${z.poly.length?'':'disabled'}>Убрать последнюю точку</button><button data-a="del">Удалить зону</button><button data-a="ok" class="on">Готово</button></div></div>`
     :`<div class="ndv-z" style="grid-template-columns:minmax(0,1fr) auto;align-items:center"><div><b style="color:${COL[i%COL.length]}">●</b> <b>${esc(z.n)}</b><div class="ndv-m">${feeTxt(z)}${z.poly.length>2?'':' · на карте не обведена'}</div></div><div class="ndv-w"><button data-a="ed" data-id="${esc(z.id)}">Изменить</button></div></div>`).join('')||'<p class="ndv-m">Зон пока нет: без них доставка бесплатная.</p>'}
    <div class="ndv-w"><button data-a="add">+ Зона</button><button data-a="pt" class="${st.pt?'on':''}">${st.pt?'Нажмите на карту, где кофейня':d.pt?'Передвинуть кофейню':'Отметить кофейню на карте'}</button></div><div data-map></div></div>`;
   const me=map(el.querySelector('[data-map]'),{doc:d,edit:e?e.id:'',poly:()=>{touch();const p=el.querySelector('.ndv-z.on .ndv-m');if(p)p.textContent=`Граница: ${e.poly.length} точек. Нажимайте на карту, чтобы добавить, тяните белые точки, чтобы подвинуть.`;const u=el.querySelector('[data-a=undo]');if(u)u.disabled=!e.poly.length},pick:p=>{if(!st.pt)return;d.pt=p;st.pt=0;touch();draw()}});me.then(x=>{if(el.contains(el.querySelector('[data-map]')))M=x})};
  el.onclick=x=>{const b=x.target.closest('[data-a]');if(!b)return;const d=P(),a=b.dataset.a,z=zone(d,st.z);if(a==='add'){const n=zoneN({n:'Зона '+(d.zones.length+1),fee:15000,t:45});d.zones.push(n);st.z=n.id;st.pt=0;touch()}else if(a==='ed'){st.z=b.dataset.id;st.pt=0}else if(a==='ok')st.z='';else if(a==='pt'){st.pt=st.pt?0:1;st.z=''}else if(a==='undo'){z.poly.pop();touch()}else if(a==='del'){d.zones=d.zones.filter(y=>y!==z);st.z='';touch();o.toast&&o.toast(`Зона «${z.n}» удалена`)}draw()};
  el.oninput=x=>{const i=x.target,d=P(),k=i.dataset.z,s=i.dataset.s;if(k){const z=zone(d,st.z);if(!z)return;if(k==='n')z.n=txt(i.value,30)||'Зона';else{const v=i.value.replace(/\D/g,'');if(v!==i.value)i.value=v;z[k]=int(v,0,k==='t'?600:1e9)}}else if(s==='lead')d.lead=int(i.value,0,300);else if(s==='ext')d.ext=i.value.split(',').map(y=>txt(y,40)).filter(Boolean).slice(0,20);else if(s==='self')d.self=i.checked?1:0;else return;touch()};
  draw();return{draw}}

 /* ---------- The settings in the cloud: a newer one is taken, never written over (as the hall). ---------- */
 const cloud={doc:blank(),at:'',n:0,on:null,say:null,b:undefined,get dirty(){return this.doc.set>(this.seen||0)},
  async take(){const r=await NC.getDoc('dlvs',this.at||undefined,this.b);if(r===undefined)return null;if(!r||r.same||!r.data)return r&&r.same?(this.doc.set>(this.seen||0)?1:0):this.doc.set?1:0;
   const d=norm(r.data);this.at=r.updated_at;this.seen=d.set;if(d.set>this.doc.set){Object.assign(this.doc,d);if(this.on)this.on();return 0}return this.doc.set>d.set?1:0},
  push(ms=900){const n=++this.n,mine=()=>n===this.n,say=(t,bad)=>this.say&&this.say(t,bad);say('Сохраняем…');
   setTimeout(async()=>{if(!mine())return;const s=await this.take();if(!mine())return;const set=this.doc.set,at=s===null?null:s?await NC.putDoc('dlvs',this.doc,this.b):this.at;if(at&&s){this.at=at;this.seen=set}if(!mine())return;
    if(!at){say('Нет связи с облаком: изменения пока только здесь, не закрывайте страницу',true);setTimeout(()=>mine()&&this.push(0),15000);return}say('Сохранено')},ms)}};

 /* ---------- What others may see of a delivery, and what stays for the reports ---------- */
 const card=(r,items,sum)=>({id:r.id,no:r.no,src:r.src,st:r.st,self:r.self?1:0,t0:r.t0,due:r.due||0,nm:r.nm,ph:r.ph,ad:r.ad,z:r.z||'',fee:r.fee||0,cr:r.cr||'',it:items,sum,pay:r.pay||'',paid:r.paid?1:0,t1:r.t1||0,...(r.note?{note:r.note}:{}),...(r.why?{why:r.why}:{}),...(r.ask?{ask:1}:{}),h:(r.h||[]).slice(-8)});
 const end=(r,d)=>({id:r.id,no:r.no,src:r.src,self:r.self?1:0,st:r.st,t0:r.t0,due:r.due||0,t1:r.t1||0,z:(zone(d,r.z)||{}).n||'',lt:late(r,d)?1:0,fee:r.fee||0,sum:r.sum||0,cr:r.cr||'',nm:r.nm||'',ph:r.ph||'',ad:r.ad||{},why:r.why||'',by:r.by||''});
 /* Guests of the finished deliveries: phone → {nm, ad: [newest first], n, sum, t}. */
 function guests(rows){const G=new Map();rows.slice().sort((a,b)=>b.t0-a.t0).forEach(r=>{if(!r.ph)return;const g=G.get(r.ph)||G.set(r.ph,{ph:r.ph,nm:'',ad:[],n:0,sum:0,t:r.t0}).get(r.ph);if(!g.nm)g.nm=r.nm||'';if(r.ad&&r.ad.s&&!g.ad.some(a=>adT(a)===adT(r.ad))&&g.ad.length<5)g.ad.push(r.ad);if(r.st!=='off'){g.n++;g.sum+=r.sum||0}});return G}

 /* ---------- Report ---------- */
 function report(rows){const ok=rows.filter(r=>r.st!=='off'),off=rows.filter(r=>r.st==='off'),del=ok.filter(r=>!r.self&&r.t1),by=f=>{const m=new Map();ok.forEach(r=>{const k=f(r)||'—',x=m.get(k)||m.set(k,{n:k,q:0,s:0,fee:0,ms:0,mq:0,lt:0}).get(k);x.q++;x.s+=r.sum;x.fee+=r.fee;if(r.t1&&!r.due&&!r.self){x.ms+=r.t1-r.t0;x.mq++}if(r.lt)x.lt++});return[...m.values()]};
  const asap=del.filter(r=>!r.due),H=Array.from({length:7},()=>Array(24).fill(0)),W=new Map();ok.forEach(r=>{const d=new Date(r.t0);H[(d.getDay()+6)%7][d.getHours()]++});off.forEach(r=>W.set(r.why||'без причины',(W.get(r.why||'без причины')||0)+1));
  /* Points close to each other become one spot: squares of about 300 m. */
  const S=new Map();ok.forEach(r=>{const p=r.ad&&r.ad.p;if(!p)return;const k=[Math.round(p[0]/.0027),Math.round(p[1]/.0036)].join(),x=S.get(k)||S.set(k,[0,0,0,0]).get(k);x[0]+=p[0];x[1]+=p[1];x[2]++;x[3]+=r.sum});
  return{n:ok.length,sum:ok.reduce((a,r)=>a+r.sum,0),fee:ok.reduce((a,r)=>a+r.fee,0),avg:asap.length?asap.reduce((a,r)=>a+r.t1-r.t0,0)/asap.length:0,late:ok.filter(r=>r.lt).length,off:off.length,why:[...W].sort((a,b)=>b[1]-a[1]),zone:by(r=>r.self?'Самовывоз':r.z||'Без зоны'),cr:by(r=>r.self?'':r.cr||'Не указан').filter(x=>x.n!=='—'),src:by(r=>SRC[r.src]||r.src),H,spots:[...S.values()].map(x=>[x[0]/x[2],x[1]/x[2],x[2],`Заказов: ${x[2]}, ${so(x[3])}`])}}
 return{ST,SRC,LIVE,WHY,CITY,stName,blank,norm,inside,zone,zoneAt,drawn,fee,feeTxt,ph,phT,adN,adT,dueT,until,late,wait,mins,nav,menu,lineSum,lineT,sumOf,pick,cart,cartQ,map,mount,cloud,card,end,guests,report,style,uid,esc,so,tm}
})();
