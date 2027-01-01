/* Nero franchise: one centre writes the menu, shops of other owners sell by it. Used by the Office (page «Франшиза» of the centre, the locked menu
   of a shop) and by the kasa (own dishes of a shop beside the menu of the centre, what changed in a new menu).
   The menu of the centre is the document every kasa takes (menu_docs); only the centre can write it, the database refuses anybody else.
   A shop keeps its own dishes in a document of its business, 'own' {v, at, prods, soon?, bp?, stk, semi, ings, fd?}: the same shape as the menu.
   A dish of the shop never replaces one of the centre: with the same id or the same name it is left out. */
window.NFRN=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),low=s=>String(s||'').replace(/\s+/g,' ').trim().toLowerCase();
 /* The ids of what the menu document carries only by name: the same name always gives the same id, on every computer. */
 const hid=(k,s)=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return'n'+k+(4294967296*(2097151&b)+(a>>>0)).toString(36)};
 const BIG={kg:1000,l:1000};

 /* ---------- Menu of the centre + own dishes of the shop (kasa) ---------- */
 function join(doc,own){const all=[...(doc.prods||[]),...(doc.soon||[])],ids=new Set(all.map(d=>String(d.id))),nm=new Set(all.map(d=>low(d.n))),ok=d=>d&&d.n&&!ids.has(String(d.id))&&!nm.has(low(d.n)),A=((own&&own.prods)||[]).filter(ok),B=((own&&own.soon)||[]).filter(ok);
  if(!A.length&&!B.length)return doc;const has=Array.isArray(doc.stk)&&doc.stk.length,stk=has?doc.stk.slice():[],at=new Map(stk.map((x,i)=>[x[0],i]));
  /* Amounts point at goods by their number in stk: a good both know is one and the same shelf. */
  const M=has?(own.stk||[]).map(x=>{if(!at.has(x[0])){at.set(x[0],stk.length);stk.push(x)}return at.get(x[0])}):[],u=L=>(L||[]).filter(x=>M[x[0]]!=null).map(([i,q])=>[M[i],q]),o=L=>(L||[]).map(i=>M[i]).filter(i=>i!=null);
  const mv=x=>{const y={...x};if(!has){delete y.u;delete y.us;delete y.o;return y}if(x.u)y.u=u(x.u);if(x.us)y.us=x.us.map(u);if(x.o)y.o=o(x.o);return y},dish=d=>({...mv(d),sizes:(d.sizes||[]).map(mv),groups:(d.groups||[]).map(g=>({...g,opts:(g.opts||[]).map(mv)}))});
  const seen=new Set((doc.ings||[]).map(x=>x.n)),sm=new Set((doc.semi||[]).map(x=>x[0]));
  return{...doc,...(has?{stk}:{}),prods:[...doc.prods,...A.map(dish)],...(B.length||doc.soon?{soon:[...(doc.soon||[]),...B.map(dish)]}:{}),...(doc.nx||own.nx?{nx:1}:{}),
   ...(has&&(own.semi||[]).length?{semi:[...(doc.semi||[]),...own.semi.filter(x=>!sm.has(x[0])).map(x=>[x[0],x[1],u(x[2])])]}:{}),
   ...(doc.ings&&(own.ings||[]).length?{ings:[...doc.ings,...own.ings.filter(x=>!seen.has(x.n))]}:{}),
   ...(has&&(doc.fd||[]).length&&(own.fd||[]).length?{fd:[...doc.fd,...own.fd.filter(x=>M[x[0]]>=doc.stk.length).map(x=>[M[x[0]],...x.slice(1)])]}:{})}}

 /* ---------- What a new menu changed, in words ---------- P before and after: [name, {size: price}] */
 function news(A,B,szn){const a=new Map(A),b=new Map(B),r=p=>v=>(+v||0).toLocaleString('ru-RU').replace(/[  ]/g,' '),so=r(),add=[],off=[],price=[];
  b.forEach((p,n)=>{const q=a.get(n);if(!q)return add.push(n);Object.keys(p).forEach(k=>{const t=n+(szn(k)?' '+szn(k):'');if(q[k]==null)price.push(`${t}: теперь есть, ${so(p[k])}`);else if(q[k]!==p[k])price.push(`${t}: ${so(q[k])} → ${so(p[k])}`)});Object.keys(q).forEach(k=>{if(p[k]==null)price.push(`${n}${szn(k)?' '+szn(k):''}: больше нет`)})});
  a.forEach((_,n)=>{if(!b.has(n))off.push(n)});return{add,off,price,n:add.length+off.length+price.length,
   say:[add.length?(add.length<3?'новое: '+add.join(', '):'новых: '+add.length):'',price.length?(price.length<2?price[0]:'новых цен: '+price.length):'',off.length?(off.length<3?'убрано: '+off.join(', '):'убрано: '+off.length):''].filter(Boolean).join(' · ')}}

 /* ---------- The menu document → the data of the Office, for a shop: to look at, to put on the stop-list, to build own dishes from ----------
    br: id of the branch entry that holds the usual prices; day: today, for planned prices. Everything made here is marked net: only the centre changes it. */
 function data(doc,br,day){const cats=new Map(),cat=(kind,n)=>{if(!n)return'';const id=hid('c',kind+'|'+n);if(!cats.has(id))cats.set(id,{id,n,kind,net:true});return id},price=x=>{const v=x.nx&&window.NPRC?NPRC.at(x.nx,day):null;return v==null?+x.price||0:v};
  const stk=doc.stk||[],P=[...(doc.prods||[]),...(doc.soon||[])],isP=new Set(P.filter(d=>stk.some(s=>s[0]===d.id)).map(d=>d.id)),fd=new Map((doc.fd||[]).map(x=>[x[0],{al:String(x[1]||'').split(' ').filter(Boolean),ok:x[2]?1:0,e:x[3]||null,cm:x[4]||''}]));
  const G=stk.map((s,i)=>({id:s[0],u:s[2],p:isP.has(s[0]),i})),ing=stk.map((s,i)=>isP.has(s[0])?null:{id:s[0],n:s[1],u:s[2],cat:cat('ingredient',s[3]),price:+s[4]||0,net:true,...(s[5]!=null?{tol:s[5]}:{}),...(fd.has(i)?{fd:fd.get(i)}:{})}).filter(Boolean);
  const lines=(L,own)=>(L||[]).filter(([i])=>G[i]).map(([i,q])=>({k:G[i].p?'product':'ingredient',id:G[i].id,q:Math.round(q/(BIG[G[i].u]||1)*1e5)/1e5,...((own||[]).includes(i)?{own:1}:{})}));
  const mods=new Map(),mod=(g,o)=>{const id=hid('m',g+'|'+o.n);if(!mods.has(id)||!mods.get(id).ing&&!mods.get(id).tk.length){const L=lines((o.us||[]).find(x=>x.length)||o.u),one=L.length===1&&L[0].k==='ingredient';
    mods.set(id,{id,n:o.n,cat:cat('modifier',g),u:one?G.find(x=>x.id===L[0].id).u:'pcs',price:+o.p||0,wo:L.length>1?'techcard':'product',ing:one?L[0].id:'',tk:L.length>1?L:[],net:true,...(o.mxik?{mxik:o.mxik}:{})})}return mods.get(id)};
  const prods=P.map(d=>{const S=(d.sizes||[]).map((z,k)=>({id:hid('z',[d.id,z.code,z.vol,z.un||''].join('|')),code:z.code,vol:z.vol,u:z.un||'ml',sort:k})),self=isP.has(d.id)&&!S.length;
   return{id:d.id,n:d.n,cat:cat('dish',d.c),price:S.length?+d.price||d.sizes.map(price).find(v=>v>0)||0:price(d),u:'pcs',wo:self?'product':'techcard',cost:self?+(stk.find(s=>s[0]===d.id)||[])[4]||0:0,sizes:S,del:false,net:true,photo:d.photo||'',...(d.own?{own:1}:{}),mxik:d.mxik||'',...(d.bon?{bon:d.bon}:{}),...(d.cup!=null?{cup:d.cup}:{}),...(self&&fd.has(stk.findIndex(s=>s[0]===d.id))?{fd:fd.get(stk.findIndex(s=>s[0]===d.id))}:{}),
    prices:(S.length?S.map((z,k)=>[z.id,price(d.sizes[k])]):[['',price(d)]]).map(([size,p])=>({br,size,ch:'pos',price:p||null,prep:'Бар'})),
    tks:self?[]:(S.length?S.map((z,k)=>[z.id,d.sizes[k]]):[['',d]]).filter(([,z])=>(z.u||[]).length).map(([size,z],k)=>({id:hid('t',d.id+'|'+size),n:'',size,from:'2026-01-01',to:'',lines:lines(z.u,z.o)})),
    groups:(d.groups||[]).map(g=>({cat:cat('modifier',g.n),min:+g.min||0,max:+g.max||1,items:(g.opts||[]).map(o=>{const m=mod(g.n,o),f=m.wo==='techcard',c={};if(!f&&m.ing)(S.length?S.map((z,k)=>[z.id,o.us?o.us[k]:o.u]):[['',o.us?o.us[0]:o.u]]).forEach(([z,L])=>{const l=lines(L)[0];c[z]=l?l.q:0});return{mod:m.id,def:o.def?1:0,fromTk:f,cons:c}})}))}});
  const semis=(doc.semi||[]).map(([n,u,L])=>({id:hid('s',n),n,u,tk:lines(L),net:true})),byN=new Map([...ing,...semis,...prods].map(x=>[x.n,x]));
  const ZR={'Морозильная камера':'freezer','Холодильная камера':'fridge','Витрина':'show'};let storage=null;
  if(doc.storage&&Array.isArray(doc.storage.rows)){storage={ver:doc.storage.ver,notes:doc.storage.notes,rows:doc.storage.rows.map(({items,zone,...r})=>{(items||[]).forEach(n=>{const x=byN.get(n);if(x)x.st=r.id});return{...r,zone:ZR[zone]||'fridge'}})}}
  const pcs={};P.forEach(d=>{if(d.bon&&d.bon.on)pcs[d.bon.pct]=(pcs[d.bon.pct]||0)+1});const pct=+(Object.entries(pcs).sort((a,b)=>b[1]-a[1])[0]||[5])[0],B=doc.bonus;
  const per=(doc.per||[]).map(r=>({id:r.id,n:r.n,d:r.d||[],a:r.a||'',b:r.b||'',f:r.f||'',t:r.t||'',cats:(r.c||[]).map(n=>cat('dish',n)),ids:r.p||[],k:r.k,v:r.v,r:r.r}));
  return{cats:[...cats.values()],ing,semis,mods:[...mods.values()],prods,per,storage,rules:doc.rules||null,settings:{modStock:doc.modStock!==false,shopsSetPrices:false,...(doc.rules?{rulesOn:true}:{}),...(doc.paycat?{paycat:{on:true,c:doc.paycat}}:{}),...(B?{bonus:{pct,syrup:B.syrup||{on:false,pct:0},...(B.cup?{cup:B.cup}:{}),...(B.mot?{mot:B.mot}:{})}}:{})}}}

 /* The data of a shop's Office after a new menu came: everything of the centre is made anew, everything of the shop itself stays. */
 function sync(D,X){const mine=L=>(L||[]).filter(x=>x.net===false),P=mine(D.prods),I=mine(D.ing),M=mine(D.mods),S=mine(D.semis),ids=new Set(X.cats.map(c=>c.id)),
   used=new Set([...P.flatMap(p=>[p.cat,...(p.groups||[]).map(g=>g.cat)]),...I.map(x=>x.cat),...M.map(x=>x.cat)]);
  /* A group the centre has given up stays while a dish of the shop is still in it. */
  const C=(D.cats||[]).filter(c=>!ids.has(c.id)&&(!c.net||used.has(c.id))).map(c=>({id:c.id,n:c.n,kind:c.kind}));
  const N={...D,cats:[...X.cats,...C],ing:[...X.ing,...I],mods:[...X.mods,...M],semis:[...X.semis,...S],prods:[...X.prods,...P],per:X.per,pch:[],sets:[],settings:X.settings,...(X.rules?{rules:X.rules}:{}),mode:'shop'};
  if(X.storage)N.storage=X.storage;else delete N.storage;const gone=(k,id)=>k==='p'?!N.prods.some(p=>p.id===id):!N.mods.some(m=>m.id===id);N.stop=(D.stop||[]).filter(s=>!gone(s.k,s.id));return N}

 /* ---------- Page «Франшиза» of the centre ---------- opt: state, login, toast(text), send() → publishes the menu */
 const CSS=`.nfr-f{border:1px solid var(--line);border-radius:16px;padding:16px;margin:0 0 14px;background:var(--card)}.nfr-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px 14px;margin:12px 0}.nfr-g label{display:block;font-size:13px;color:var(--mute)}.nfr-g input{display:block;width:100%;max-width:none;box-sizing:border-box;min-height:44px;margin-top:4px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;padding:0 12px}
.nfr-s{border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:0 0 10px;background:var(--card);display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) 150px;gap:6px 18px;align-items:center}.nfr-s b{overflow-wrap:anywhere}.nfr-s .u{overflow-wrap:anywhere}.nfr-s .own{grid-column:1/-1}@media(max-width:700px){.nfr-s{grid-template-columns:minmax(0,1fr)}}`;
 const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'только что':m<60?m+' мин назад':m<1440?Math.round(m/60)+' ч назад':Math.round(m/1440)+' дн. назад'},pl=(n,a,b,c)=>{const x=n%100,y=n%10;return n+' '+(x>10&&x<20||y>4||!y?c:y===1?a:b)};
 /* What to say about one shop: [text, look of the tag, needs a look]. */
 function state(x,ver){if(!x.mine&&!x.owner&&x.waiting)return['ждёт вход владельца','w',1];if(!x.seen)return['касса ещё не подключена','w',1];if(x.menu===0||x.menu==null)return['меню ещё не получено','w',1];
  if(ver&&x.menu<ver)return[`старое меню: ${x.menu} из ${ver}`,'bad',1];return['меню последнее','ok',0]}
 function page(root,opt={}){if(!document.getElementById('nfr-css')){const s=document.createElement('style');s.id='nfr-css';s.textContent=CSS;document.head.append(s)}
  const st=Object.assign(opt.state||{},{form:'',q:'',...(opt.state||{})});let busy=false,err='',wait=false,F={};const why=e=>{const t=String(e&&e.message||e);return/hq_shops|hq_add_shop|hq_set_owner|schema cache|PGRST202/.test(t)?'База Nero ещё не обновлена для франшизы.':/fetch|network/i.test(t)?'Нет связи с облаком.':t};
  async function get(){busy=true;draw();try{const [L,m]=await Promise.all([NC.db(sb=>sb.rpc('hq_shops')),NC.db(sb=>sb.from('menu_docs').select('version,updated_at').order('updated_at',{ascending:false}).limit(1))]);st.L=L||[];st.m=m&&m[0]||null;err=''}catch(e){err=why(e)}busy=false;draw()}
  const inp=(k,n,ph,t)=>`<label>${n}<input data-fr="${k}" value="${esc(F[k]||'')}" placeholder="${esc(ph)}" maxlength="120" ${t?`type="${t}" autocomplete="off"`:''}></label>`,bad=()=>err?`<p class="note warn">${esc(err)}</p>`:'';
  const form=()=>{const x=st.form!=='new'&&(st.L||[]).find(x=>x.tenant_id===st.form);return`<div class="nfr-f"><b style="font-size:17px">${x?`Почта владельца: ${esc(x.branch||x.tenant)}`:'Новая точка франшизы'}</b><div class="nfr-g">${x?'':inp('n','Название','Caffelito Самарканд')+inp('c','Город','Самарканд')}${inp('e','Почта владельца','owner@mail.uz','email')}</div>${bad()}
   <div class="bar" style="margin:0"><button class="btn" data-a="${x?'mail':'add'}" ${wait?'disabled':''}>${wait?'Сохраняем…':x?'Сохранить':'Добавить точку'}</button><button class="btn2" data-a="cx">Отмена</button></div>
   ${x?'':'<p class="note" style="margin-top:12px">Если у владельца уже есть точка в сети, новая появится рядом с ней, под той же почтой. Если входа в Nero у него ещё нет, его создаёт владелец Nero; точка дождётся и откроется сама.</p>'}</div>`};
  const row=x=>{const [t,c]=state(x,st.m&&st.m.version),O=x.own||[];return`<div class="nfr-s" data-shop="${esc(x.branch_id||x.tenant_id)}"><div><b>${esc(x.branch||x.tenant)}</b>${x.mine?' <span class="tag">ваша</span>':''}<div class="u">${esc([x.city,x.owner||x.waiting].filter(Boolean).join(' · '))}</div></div><div><span class="tag ${c}">${esc(t)}</span><div class="u">${x.seen?'касса на связи '+ago(Date.parse(x.seen))+(x.ver?' · Nero '+esc(x.ver):''):''}</div></div><div>${!x.owner&&!x.mine?`<button class="btn2" data-a="ed" data-id="${esc(x.tenant_id)}">Изменить почту</button>`:''}</div>
   ${O.length?`<div class="own u">Свои блюда точки (${O.length}): ${esc(O.slice(0,8).map(p=>p.n+(+p.p?` ${(+p.p).toLocaleString('ru-RU')}`:'')).join(', '))}${O.length>8?` и ещё ${O.length-8}`:''}</div>`:''}</div>`};
  function draw(){if(!root.isConnected)return;const L=st.L||[],v=st.m&&st.m.version,q=low(st.q),R=L.filter(x=>!q||[x.branch,x.tenant,x.city,x.owner,x.waiting].some(s=>low(s).includes(q))),S=L.map(x=>state(x,v)),fresh=S.filter(s=>s[1]==='ok').length,a=document.activeElement,foc=a&&root.contains(a)&&a.dataset.fr,pos=foc&&a.type!=='email'?a.selectionStart:null;
   root.innerHTML=!window.NC||!NC.place?'<div class="soon">Список точек сети лежит в облаке.<p style="margin:12px 0 0"><button class="btn" data-a="in">Войти в облако</button></p></div>'
    :`${st.form?form():''}<div class="bar">${st.L?`<span class="pill">Точек в сети: <b>${L.length}</b></span><span class="pill ${fresh<L.length?'warn':''}">С последним меню: <b>${fresh} из ${L.length}</b></span>`:''}${L.length>8?`<input type="search" data-fr="q" value="${esc(st.q)}" placeholder="Название, город, почта" aria-label="Найти точку">`:''}<span style="flex:1"></span>${st.form||!st.L?'':'<button class="btn" data-a="new">Добавить точку</button>'}<button class="btn2" data-a="again">Обновить</button></div>
     ${st.form?'':bad()}${st.L?(R.length?R.slice().sort((x,y)=>state(y,v)[2]-state(x,v)[2]).map(row).join(''):'<p class="empty">Ничего не найдено</p>'):busy?'<p class="note">Загрузка…</p>':''}
     ${st.L?`<p class="note" style="margin-top:12px">${st.m?`Сейчас в сети меню версии ${st.m.version}, отправлено ${new Date(st.m.updated_at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}. `:''}Касса берёт новое меню сама за пять минут, касса без интернета возьмёт его, когда связь вернётся. О себе касса сообщает раз в 10 минут.<br>Продажи, зарплаты и расходы чужих точек центр не видит.</p>`:''}`;
   if(foc){const e=root.querySelector(`[data-fr="${foc}"]`);if(e){e.focus();if(pos!=null)e.setSelectionRange(pos,pos)}}}
  const run=async f=>{wait=true;err='';draw();try{const t=await f();wait=false;st.form='';F={};opt.toast&&opt.toast(t);get()}catch(e){wait=false;err=why(e);draw()}};
  root.oninput=e=>{const k=e.target.dataset.fr;if(k==='q'){st.q=e.target.value;draw()}else if(k)F[k]=e.target.value};
  root.onclick=e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a;if(a==='in')return opt.login(()=>get());if(a==='again')return get();if(a==='cx'){st.form='';F={};err='';return draw()}
   if(a==='new'||a==='ed'){st.form=a==='new'?'new':b.dataset.id;F={};err='';if(a==='ed')F.e=((st.L||[]).find(x=>x.tenant_id===st.form)||{}).waiting||'';draw();root.querySelector('[data-fr]:not([type=search])')?.focus();root.scrollIntoView({block:'start'});return}
   if(a==='add')return run(async()=>{const r=await NC.db(sb=>sb.rpc('hq_add_shop',{p_name:F.n||'',p_city:F.c||'',p_email:F.e||''}));return r&&r.state==='linked'?'Точка добавлена, владелец уже может войти':'Точка добавлена и ждёт вход владельца'});
   if(a==='mail'){const id=st.form;return run(async()=>await NC.db(sb=>sb.rpc('hq_set_owner',{p_tenant:id,p_email:F.e||''}))==='linked'?'Готово, владелец уже может войти':'Почта сохранена')}};
  if(st.L)draw();if(window.NC&&NC.place)get();else draw()}
 return{join,news,data,sync,page,state,hid}
})();
