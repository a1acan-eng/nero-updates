/* The hall of a shop: rooms with tables, drawn once and then used on the kasa to say which order belongs to which table.
   Shared by kasa.html (map of the open orders, editor in the settings) and backoffice.html (editor: Зал и экраны → Схема зала).
   One cloud document per branch ('hall'):
   {v:1, on: used on the kasa, set: time of the last change,
    rooms:[{id, n, t:[{id, n, s: seats, r: round, x, y, w, h}], d:[{id, n, x, y, w, h}]}]}      d = what is no table: bar, door, wall
   Places are cells of a room of 24 x 14. The newest document wins as a whole: one person draws a hall at a time. */
window.NHALL=(()=>{
 const W=24,H=14,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),lim=(v,a,b)=>Math.min(b,Math.max(a,v)),uid=()=>Math.random().toString(36).slice(2,8);
 const blank=()=>({v:1,on:0,set:0,rooms:[]});
 const box=(x,min)=>{const w=lim(Math.round(+x.w)||3,min,W),h=lim(Math.round(+x.h)||3,min,H);return{id:String(x.id||uid()),n:String(x.n??'').trim().slice(0,14),x:lim(Math.round(+x.x)||0,0,W-w),y:lim(Math.round(+x.y)||0,0,H-h),w,h}};
 function norm(p){const d=blank();if(!p||typeof p!=='object'||!Array.isArray(p.rooms))return d;d.on=p.on?1:0;d.set=+p.set||0;
  d.rooms=p.rooms.filter(r=>r&&typeof r==='object').map(r=>({id:String(r.id||uid()),n:String(r.n||'Зал').slice(0,24),t:(r.t||[]).map(t=>({...box(t,2),s:lim(Math.round(+t.s)||0,0,40),r:t.r?1:0})),d:(r.d||[]).map(t=>box(t,1))}));return d}
 /* ---------- Asking ---------- */
 const find=(d,id)=>{for(const r of d.rooms){const t=r.t.find(t=>t.id===id);if(t)return{t,r}}return null};
 const label=t=>/^\d/.test(t.n)?'Стол '+t.n:t.n||'Стол';
 /* «Стол 5», with the room when two rooms have a table of that number. */
 const name=(d,id)=>{const f=find(d,id);if(!f)return'';const same=d.rooms.some(r=>r!==f.r&&r.t.some(t=>t.n===f.t.n));return label(f.t)+(same?' · '+f.r.n:'')};
 const count=d=>d.rooms.reduce((a,r)=>a+r.t.length,0);
 const cross=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h,hit=(r,b,own)=>[...r.t,...r.d].some(x=>x.id!==own&&cross(x,b));
 /* The first free place, with one empty cell around it while there is room, then without. */
 function free(r,w,h){for(const g of [1,0])for(let y=g;y+h<=H-g;y++)for(let x=g;x+w<=W-g;x++){const b={x:x-g,y:y-g,w:w+2*g,h:h+2*g};if(!hit(r,b))return{x,y}}return null}
 const next=d=>String(Math.max(0,...d.rooms.flatMap(r=>r.t.map(t=>parseInt(t.n)||0)))+1);
 const room=(d,n)=>{const r={id:uid(),n:n||(d.rooms.length?'Зал '+(d.rooms.length+1):'Зал'),t:[],d:[]};d.rooms.push(r);return r};
 /* Something to start from: a counter, a door and eight tables. */
 function example(d){const r=room(d);r.d.push({id:uid(),n:'Бар',x:1,y:1,w:9,h:2},{id:uid(),n:'Вход',x:10,y:13,w:4,h:1});
  [[2,5],[7,5],[2,9],[7,9]].forEach(([x,y],i)=>r.t.push({id:uid(),n:String(i+1),s:2,r:1,x,y,w:3,h:3}));[[13,2],[19,2],[13,7],[19,7]].forEach(([x,y],i)=>r.t.push({id:uid(),n:String(i+5),s:4,r:0,x,y,w:4,h:3}));return r}

 /* ---------- Drawing ---------- */
 const css='.nh-m{position:relative;width:min(100%,max(300px,calc((100vh*var(--z,1) - var(--nh-x,300px))*24/14)));margin:0 auto;aspect-ratio:24/14;background:var(--bg);border:1px solid var(--line);border-radius:16px;overflow:hidden;container-type:inline-size}.nh-m.ed{background-image:radial-gradient(circle,var(--line) 1.2px,transparent 1.4px);background-size:calc(100%/24) calc(100%/14);background-position:calc(-50%/24) calc(-50%/14)}'
  +'.nh-m button{position:absolute;margin:0;padding:2px;font:inherit;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;overflow:hidden;line-height:1.12;text-align:center}'
  +'.nh-t{background:var(--card);border:2px solid var(--line);border-radius:14px}.nh-t.r{border-radius:50%}.nh-t b{font-size:clamp(14px,2.7cqw,30px);font-weight:750;letter-spacing:-.01em;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nh-t small{font-size:clamp(11px,1.3cqw,15px);color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}'
  +'.nh-t.busy{background:var(--sel,var(--acc2));border-color:var(--selb,var(--acc))}.nh-t.busy small{color:var(--ink)}.nh-t.cook{border-color:var(--selb,var(--acc));border-style:dashed}.nh-t.mine{outline:3px solid var(--ink);outline-offset:-1px}'
  +'@container(max-width:560px){.nh-m .nh-t small{display:none}}'
  +'.nh-d{background:none;border:1.5px dashed var(--line)!important;border-radius:10px;color:var(--mute)!important;font-size:clamp(11px,1.4cqw,16px)!important}.nh-m:not(.ed) .nh-d{cursor:default;border-style:solid!important;background:var(--card)!important;opacity:.75}'
  +'.nh-m.ed button{touch-action:none;cursor:grab}.nh-m button.on{outline:3px solid var(--acc);outline-offset:1px;z-index:2}.nh-m button.bad{outline-color:var(--bad,var(--out,#e5484d));opacity:.7}.nh-m button:focus-visible{outline:3px solid var(--ink);outline-offset:1px}'
  +'.nh-w{container-type:inline-size}.nh-g{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}@container(min-width:820px){.nh-g{grid-template-columns:minmax(0,1fr) 296px;align-items:start}.nh-g .nh-m{margin:0}.nh-g .nh-e{margin:0}}'
  +'.nh-r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.nh-r button,.nh-e button,.nh-l button{font:inherit;color:inherit;min-height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--card);cursor:pointer;white-space:nowrap}.nh-r button.on,.nh-e button.on{border-color:var(--acc);font-weight:650;box-shadow:inset 0 0 0 1px var(--acc)}.nh-r button:disabled,.nh-e button:disabled{opacity:.4;cursor:default}.nh-r .sp{flex:1}'
  +'.nh-e{display:flex;flex-wrap:wrap;gap:12px 18px;align-items:flex-end;margin-top:12px;padding:14px;border:1px solid var(--line);border-radius:16px;min-height:104px;background:var(--card)}.nh-e>div{display:grid;gap:6px}.nh-e>p{margin:0;color:var(--mute);line-height:1.45;align-self:center;flex:1 1 260px;text-wrap:pretty}.nh-e label,.nh-e .cp{font-size:13px;color:var(--mute)}.nh-e input{display:block;height:44px;width:132px;margin-top:6px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit;padding:0 12px}.nh-e .g{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.nh-e .st b{min-width:2.2em;text-align:center;font-size:18px;font-variant-numeric:tabular-nums}.nh-e .st button{width:44px;padding:0;font-size:22px}.nh-e .nx{color:var(--bad,var(--out,#e5484d))}'
  +'.nh-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}.nh-l .nh-t{min-height:74px;padding:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-width:2px;border-radius:14px;white-space:normal}.nh-l .nh-t b{font-size:20px}.nh-l .nh-t small{font-size:12px}.nh-l h4{grid-column:1/-1;margin:6px 0 0;font-size:14px;color:var(--mute);font-weight:600}';
 let styled=false;const style=()=>{if(styled)return;styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)};
 const at=x=>`left:${x.x/W*100}%;top:${x.y/H*100}%;width:${x.w/W*100}%;height:${x.h/H*100}%`,seats=n=>n?n+(n%10===1&&n%100!==11?' место':n%10>1&&n%10<5&&(n%100<12||n%100>14)?' места':' мест'):'';
 const inner=(t,s)=>`<b>${esc(t.n||'?')}</b>${s&&s.a?`<small>${esc(s.a)}</small>`:''}${s&&s.b?`<small>${esc(s.b)}</small>`:s&&s.a?'':t.s?`<small>${seats(t.s)}</small>`:''}`;
 const say=(t,s)=>esc(label(t)+(s&&s.say?', '+s.say:', свободен'));
 /* A room as a picture. state(id) → {k: classes 'busy' | 'cook' | 'mine', a, b: two short lines, say: the same in words}. */
 const map=(r,state,o={})=>{style();return`<div class="nh-m${o.edit?' ed':''}">${r.d.map(x=>`<${o.edit?'button':'button disabled'} class="nh-d${o.sel===x.id?' on':''}" data-nt="${esc(x.id)}" style="${at(x)}">${esc(x.n)}</button>`).join('')}${r.t.map(t=>{const s=state?state(t.id):null;return`<button class="nh-t${t.r?' r':''}${s&&s.k?' '+s.k:''}${o.sel===t.id?' on':''}" data-nt="${esc(t.id)}" style="${at(t)}" aria-label="${say(t,s)}">${inner(t,s)}</button>`}).join('')}</div>`};
 /* The same for a phone, where a picture of the room would have buttons too small for a finger. */
 const byName=(a,b)=>(parseInt(a.n)||1e6)-(parseInt(b.n)||1e6)||(a.n<b.n?-1:1);
 const list=(rooms,state)=>{style();return`<div class="nh-l">${rooms.map(r=>(rooms.length>1?`<h4>${esc(r.n)}</h4>`:'')+r.t.slice().sort(byName).map(t=>{const s=state?state(t.id):null;return`<button class="nh-t${s&&s.k?' '+s.k:''}" data-nt="${esc(t.id)}" aria-label="${say(t,s)}">${inner(t,s)}</button>`}).join('')).join('')}</div>`};

 /* ---------- Editor ----------
    mount(el, {doc: () => document, changed(): it was changed, toast, state: kept between two openings, note: a line under the switch}) */
 const SIZES=[['Маленький',2,2],['Средний',3,3],['Большой',4,3],['Длинный',6,3]];
 function mount(el,o){style();el.classList.add('nh-w');const st=Object.assign(o.state||{},{sel:null,many:null}),P=o.doc,U=st.undo=st.undo||[];
  const cur=()=>{const d=P();return d.rooms.find(r=>r.id===st.room)||d.rooms[0]||null},item=r=>r&&(r.t.find(x=>x.id===st.sel)||r.d.find(x=>x.id===st.sel))||null;
  const keep=()=>{U.push(JSON.stringify(P().rooms));if(U.length>30)U.shift()},touch=()=>{P().set=Date.now();o.changed&&o.changed()},say=t=>o.toast&&o.toast(t);
  const fits=(r,x,w,h)=>{for(const [dx,dy] of [[0,0],[-1,0],[0,-1],[-1,-1],[-2,0],[0,-2],[-3,0]]){const b={x:lim(x.x+dx,0,W-w),y:lim(x.y+dy,0,H-h),w,h};if(!hit(r,b,x.id))return b}return null};
  const step=(k,v)=>`<div class="g st"><button data-h="${k}:-1" aria-label="Меньше">−</button><b>${v}</b><button data-h="${k}:1" aria-label="Больше">+</button></div>`;
  const panel=r=>{const x=item(r),t=x&&r.t.includes(x),M=st.many;
   if(M)return`<div><span class="cp">Сколько столов</span>${step('cnt',M.n)}</div><div><label>Первый номер<input data-f="from" value="${esc(M.from)}" maxlength="4" inputmode="numeric"></label></div><div><span class="cp">Мест за столом</span>${step('mst',M.s)}</div><div><span class="cp">Размер</span><div class="g">${SIZES.map((z,i)=>`<button data-h="msz:${i}" class="${M.z===i?'on':''}">${z[0]}</button>`).join('')}</div></div><div class="g"><button data-h="many" class="on">Расставить</button><button data-h="mno">Отмена</button></div>`;
   if(!x)return`<div><label>Название зала<input data-f="room" value="${esc(r.n)}" maxlength="24"></label></div><p>Нажмите стол, чтобы изменить номер, места и размер. Тяните, чтобы переставить.</p><button data-h="rdel" class="nx">Удалить зал</button>`;
   if(!t)return`<div><label>Название<input data-f="n" value="${esc(x.n)}" maxlength="14"></label></div><div><span class="cp">Ширина</span>${step('w',x.w)}</div><div><span class="cp">Высота</span>${step('h',x.h)}</div><button data-h="del" class="nx">Удалить</button>`;
   return`<div><label>Номер или название<input data-f="n" value="${esc(x.n)}" maxlength="14"></label></div><div><span class="cp">Мест</span>${step('s',x.s)}</div><div><span class="cp">Размер</span><div class="g">${SIZES.map(z=>`<button data-h="size:${z[1]}:${z[2]}" class="${x.w===z[1]&&x.h===z[2]||x.w===z[2]&&x.h===z[1]?'on':''}">${z[0]}</button>`).join('')}</div></div><div><span class="cp">Форма</span><div class="g"><button data-h="r:0" class="${x.r?'':'on'}">Прямая</button><button data-h="r:1" class="${x.r?'on':''}">Круглая</button>${x.w!==x.h?'<button data-h="turn">Повернуть</button>':''}</div></div><div class="g"><button data-h="copy">Копия</button><button data-h="del" class="nx">Удалить</button></div>`};
  const draw=()=>{const d=P(),r=cur();if(!r){el.innerHTML=`<div class="nh-e"><p>Нарисуйте зал один раз. Потом на кассе заказ сажают за стол одним нажатием, и бариста видит, куда нести.</p><div class="g"><button data-h="ex" class="on">Готовый пример на 8 столов</button><button data-h="room">Пустой зал</button></div></div>`;return}
   st.room=r.id;const x=item(r);
   el.innerHTML=`<div class="nh-r">${d.rooms.map(k=>`<button data-h="go:${esc(k.id)}" class="${k===r?'on':''}">${esc(k.n)}</button>`).join('')}<button data-h="room" aria-label="Добавить зал">+ Зал</button><span class="sp"></span><button data-h="undo" ${U.length?'':'disabled'}>Вернуть как было</button></div>
   <div class="nh-r"><button data-h="t:0">+ Стол</button><button data-h="t:1">+ Круглый стол</button><button data-h="ask">+ Несколько столов</button><button data-h="d:Бар">+ Бар</button><button data-h="d:Вход">+ Вход</button><button data-h="d:Стена">+ Другое</button></div>
   <div class="nh-g">${map(r,null,{edit:true,sel:st.sel})}<div class="nh-e">${panel(r)}</div></div>`};
  const add=(r,x)=>{const p=free(r,x.w,x.h);if(!p){say('В зале нет места: подвиньте или удалите что-нибудь');return null}return{...x,id:uid(),...p}};
  const resize=(r,x,w,h)=>{const b=fits(r,x,lim(w,1,W),lim(h,1,H));if(!b)return say('Здесь не помещается: сначала отодвиньте соседний стол');keep();Object.assign(x,b);touch();draw()};
  const move=(r,x,nx,ny)=>{const b={...x,x:lim(nx,0,W-x.w),y:lim(ny,0,H-x.h)};if(b.x===x.x&&b.y===x.y||hit(r,b,x.id))return false;keep();x.x=b.x;x.y=b.y;touch();return true};
  const refocus=id=>{const b=[...el.querySelectorAll('[data-nt]')].find(b=>b.dataset.nt===id);if(b)b.focus({preventScroll:true})};
  el.onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;const d=P(),r=cur(),x=item(r),[k,a,c]=b.dataset.h.split(':');
   if(k==='ex'){keep();st.room=example(d).id;d.on=1;touch()}
   else if(k==='room'){keep();st.room=room(d).id;st.sel=null;d.on=1;touch()}
   else if(k==='go'){st.room=a;st.sel=st.many=null}
   else if(k==='undo'){const j=U.pop();if(j){d.rooms=JSON.parse(j);st.sel=st.many=null;touch()}}
   else if(k==='t'){const n=add(r,{n:next(d),s:+a?2:4,r:+a,w:3,h:3});if(n){keep();r.t.push(n);st.sel=n.id;st.many=null;touch()}}
   else if(k==='d'){const n=add(r,{n:a,w:a==='Бар'?6:a==='Вход'?4:1,h:a==='Бар'?2:a==='Вход'?1:5});if(n){keep();r.d.push(n);st.sel=n.id;st.many=null;touch()}}
   else if(k==='ask'){st.many={n:6,from:next(d),s:4,z:1};st.sel=null}
   else if(k==='mno')st.many=null;
   else if(k==='cnt')st.many.n=lim(st.many.n+ +a,1,40);else if(k==='mst')st.many.s=lim(st.many.s+ +a,0,40);else if(k==='msz')st.many.z=+a;
   else if(k==='many'){const M=st.many,z=SIZES[M.z],from=parseInt(M.from)||+next(d);let n=0;const was=JSON.stringify(d.rooms);for(;n<M.n;n++){const p=free(r,z[1],z[2]);if(!p)break;r.t.push({id:uid(),n:String(from+n),s:M.s,r:0,w:z[1],h:z[2],...p})}if(n){U.push(was);touch()}say(n<M.n?`Поместилось столов: ${n} из ${M.n}`:`Столов добавлено: ${n}`);st.many=null}
   else if(k==='rdel'){keep();d.rooms=d.rooms.filter(y=>y!==r);st.room=null;st.sel=null;touch();say('Зал удалён. «Вернуть как было» вернёт его')}
   else if(!x)return;
   else if(k==='del'){keep();r.t=r.t.filter(y=>y!==x);r.d=r.d.filter(y=>y!==x);st.sel=null;touch()}
   else if(k==='copy'){const n=add(r,{...x,n:next(d)});if(n){keep();r.t.push(n);st.sel=n.id;touch()}}
   else if(k==='s'){const v=lim(x.s+ +a,0,40);if(v!==x.s){keep();x.s=v;touch()}}
   else if(k==='r'){if(x.r!==+a){keep();x.r=+a;touch()}}
   else if(k==='size'){const turned=x.h>x.w;return resize(r,x,turned?+c:+a,turned?+a:+c)}
   else if(k==='turn')return resize(r,x,x.h,x.w);
   else if(k==='w')return resize(r,x,x.w+ +a,x.h);else if(k==='h')return resize(r,x,x.w,x.h+ +a);
   draw()};
  /* Names: written while typing, one step back for the whole word. */
  el.addEventListener('focusin',e=>{if(e.target.dataset&&e.target.dataset.f)st.was=JSON.stringify(P().rooms)});
  el.oninput=e=>{const f=e.target.dataset&&e.target.dataset.f;if(!f)return;const r=cur(),v=e.target.value;if(f==='from'){st.many.from=v.replace(/\D/g,'');return}if(st.was){U.push(st.was);st.was=null;const u=el.querySelector('[data-h=undo]');if(u)u.disabled=false}
   if(f==='room'){r.n=v.trim().slice(0,24)||'Зал';const b=el.querySelector('.nh-r .on');if(b)b.textContent=r.n}
   else{const x=item(r);if(!x)return;x.n=v.trim().slice(0,14);const b=el.querySelector('.nh-m .on');if(b)b.innerHTML=r.t.includes(x)?inner(x):esc(x.n)}touch()};
  el.onchange=e=>{const f=e.target.dataset&&e.target.dataset.f,r=cur(),x=item(r);if(f==='n'&&x&&r.t.includes(x)&&x.n&&r.t.some(y=>y!==x&&y.n===x.n))say(`«${x.n}» уже есть в этом зале: дайте другой номер`)};
  /* Finger or mouse: a press chooses, a pull moves by whole cells. Nothing is put on top of something else. */
  el.onpointerdown=e=>{const m=e.target.closest('.nh-m');if(!m)return;const r=cur(),b=e.target.closest('[data-nt]');st.many=null;
   if(!b){if(st.sel){st.sel=null;draw()}return}
   st.sel=b.dataset.nt;const x=item(r),R=m.getBoundingClientRect(),X=e.clientX,Y=e.clientY;let nx=x.x,ny=x.y,bad=false;m.querySelectorAll('.on').forEach(y=>y.classList.remove('on'));b.classList.add('on');
   try{b.setPointerCapture(e.pointerId)}catch(_){}
   b.onpointermove=v=>{const px=lim(x.x+Math.round((v.clientX-X)/(R.width/W)),0,W-x.w),py=lim(x.y+Math.round((v.clientY-Y)/(R.height/H)),0,H-x.h);if(px===nx&&py===ny)return;nx=px;ny=py;bad=hit(r,{...x,x:nx,y:ny},x.id);b.style.left=nx/W*100+'%';b.style.top=ny/H*100+'%';b.classList.toggle('bad',bad)};
   b.onpointerup=b.onpointercancel=v=>{b.onpointermove=b.onpointerup=b.onpointercancel=null;if(v.type==='pointerup'&&!bad)move(r,x,nx,ny);draw();refocus(x.id)}};
  el.onkeydown=e=>{const b=e.target.closest&&e.target.closest('[data-nt]');if(!b)return;const r=cur(),d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];st.sel=b.dataset.nt;const x=item(r);if(!x)return;
   if(d){e.preventDefault();move(r,x,x.x+d[0],x.y+d[1]);draw();refocus(x.id)}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();keep();r.t=r.t.filter(y=>y!==x);r.d=r.d.filter(y=>y!==x);st.sel=null;touch();draw()}else if(e.key==='Enter'){e.preventDefault();draw();const i=el.querySelector('.nh-e input');if(i)i.select()}};
  draw();return{draw}}

 /* ---------- The document in the cloud: a newer one is taken, never written over. ---------- */
 const cloud={doc:blank(),at:'',n:0,on:null,say:null,get dirty(){return this.doc.set>(this.seen||0)},
  /* 1 = ours is newer and has to be sent, 0 = the same, null = no connection. */
  async take(){const r=await NC.getDoc('hall',this.at||undefined);if(r===undefined)return null;if(!r||r.same||!r.data)return r&&r.same?(this.doc.set>(this.seen||0)?1:0):this.doc.set?1:0;
   const d=norm(r.data);this.at=r.updated_at;this.seen=d.set;if(d.set>this.doc.set){Object.assign(this.doc,d);if(this.on)this.on();return 0}return this.doc.set>d.set?1:0},
  push(ms=900){const n=++this.n,mine=()=>n===this.n,say=(t,bad)=>this.say&&this.say(t,bad);say('Сохраняем…');
   setTimeout(async()=>{if(!mine())return;const s=await this.take();if(!mine())return;const set=this.doc.set,at=s===null?null:s?await NC.putDoc('hall',this.doc):this.at;if(at&&s){this.at=at;this.seen=set}if(!mine())return;
    if(!at){say('Нет связи с облаком: изменения пока только здесь, не закрывайте страницу',true);setTimeout(()=>mine()&&this.push(0),15000);return}say('Сохранено')},ms)}};
 return{W,H,blank,norm,find,label,name,count,free,hit,example,map,list,mount,cloud,style}
})();
