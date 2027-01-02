/* Nero health records of the staff: «Медкнижки». Which examinations a person must have, when they were done and until when they are valid.
   Shared by kasa.html (manager keeps them, everybody is told about their own), backoffice.html, wallet.html (own ones) and sahip.html (what runs out).
   Only dates are kept here, never results. One cloud document per branch ('med'):
   {v:1, warn: days before the end when it is said, types:[{id, n, m: valid for months, on}], set: time types or warn changed,
    c:{'Карина':{'med':[done 'YYYY-MM-DD', valid until, note, time of the change]}}}. The newest change of a cell wins, so kasa and office can write at the same time. */
window.NMED=(()=>{
 const DAY=864e5,p2=n=>String(n).padStart(2,'0'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const key=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())},noon=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d||1,12)},dm=k=>k.slice(8)+'.'+k.slice(5,7);
 /* The periods are only a start: every shop puts in what its clinic and inspection ask for. */
 const TYPES=()=>[{id:'med',n:'Медосмотр',m:6,on:1},{id:'flu',n:'Флюорография',m:12,on:1},{id:'lab',n:'Анализы',m:6,on:1},{id:'san',n:'Санминимум',m:12,on:1}];
 const blank=()=>({v:1,warn:30,types:TYPES(),set:0,c:{}}),isD=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
 function norm(p){const d=blank();if(!p||typeof p!=='object')return d;if(Array.isArray(p.types)){const L=p.types.filter(t=>t&&t.id&&t.n);if(L.length)d.types=L.map(t=>({id:String(t.id),n:String(t.n).slice(0,40),m:Math.min(120,Math.max(0,Math.round(+t.m)||0)),on:t.on?1:0}))}
  d.warn=Math.min(120,Math.max(1,Math.round(+p.warn)||30));d.set=+p.set||0;if(p.c&&typeof p.c==='object')Object.entries(p.c).forEach(([n,R])=>{if(R&&typeof R==='object')Object.entries(R).forEach(([t,x])=>{if(Array.isArray(x))(d.c[n]=d.c[n]||{})[t]=[isD(x[0])?x[0]:'',isD(x[1])?x[1]:'',String(x[2]||'').slice(0,80),+x[3]||0]})});return d}
 /* Takes from b what is newer there; left = what is newer in a, so b has to be sent again. */
 function merge(a,b){let got=0,left=0;b=norm(JSON.parse(JSON.stringify(b||{})));if(b.set>(a.set||0)){a.types=b.types;a.warn=b.warn;a.set=b.set;got++}else if((a.set||0)>b.set)left++;
  Object.entries(b.c).forEach(([n,R])=>Object.entries(R).forEach(([t,x])=>{const o=a.c[n]&&a.c[n][t];if(o&&o[3]>=x[3])return;(a.c[n]=a.c[n]||{})[t]=x;got++}));
  Object.entries(a.c).forEach(([n,R])=>Object.entries(R).forEach(([t,x])=>{const o=b.c[n]&&b.c[n][t];if(!o||x[3]>o[3])left++}));return{got,left}}
 function rename(p,names){const M=names instanceof Map?names:new Map(Object.entries(names||{}));let n=0;M.forEach((b,a)=>{const R=p.c[a];if(!R||a===b)return;const T=p.c[b]=p.c[b]||{};Object.entries(R).forEach(([t,x])=>{if(!T[t]||x[3]>T[t][3])T[t]=x});delete p.c[a];n++});return n}
 const put=(p,n,t,done,until,note)=>{const o=p.c[n]&&p.c[n][t];(p.c[n]=p.c[n]||{})[t]=[done||'',until||'',String(note||'').trim().slice(0,80),Math.max(Date.now(),o?o[3]+1:0)]};
 const touch=p=>{p.set=Math.max(Date.now(),(p.set||0)+1)};
 /* n months later, never past the end of that month: 31.08 + 6 = 28.02. */
 const months=(k,n)=>{const d=noon(k),y=d.getFullYear(),m=d.getMonth()+n;return key(new Date(y,m,Math.min(d.getDate(),new Date(y,m+1,0).getDate()),12))};
 const today=()=>key(Date.now()),daysTo=(k,t=today())=>Math.round((noon(k)-noon(t))/DAY);
 /* ok, soon (within warn days), late, none (never written down). */
 function state(p,n,t){const x=p.c[n]&&p.c[n][t.id||t];if(!x||!x[1])return{k:'none',x:x||null};const d=daysTo(x[1]);return{k:d<0?'late':d<=p.warn?'soon':'ok',d,x}}
 const many=(n,a,b,c)=>{const x=n%100,y=n%10;return n+' '+(x>10&&x<20||y>4||!y?c:y===1?a:b)};
 const left=s=>s.k==='none'?'не записано':s.k==='late'?'просрочено на '+many(-s.d,'день','дня','дней'):s.d===0?'последний день':s.d<=60?'осталось '+many(s.d,'день','дня','дней'):'ещё '+Math.round(s.d/30.4)+' мес.';
 const full=k=>dm(k)+'.'+k.slice(2,4);
 /* What has to be done: late first, then what runs out. People who have nothing written down at all are not named here. */
 const alerts=(p,names)=>names.flatMap(n=>p.types.filter(t=>t.on).map(t=>({n,t:t.n,...state(p,n,t)}))).filter(x=>x.k==='late'||x.k==='soon').sort((a,b)=>a.d-b.d);
 const say=x=>`${x.t}: ${x.k==='late'?'закончилось '+full(x.x[1]):'до '+full(x.x[1])+', '+left(x)}`;
 const used=p=>Object.values(p.c).some(R=>Object.values(R).some(x=>x[1]));

 /* ---------- Screen ----------
    The page also needs report.js (its look and Excel). opt: doc() → the document, people() → [{n, r: position}], edit, changed(what) after every change, state, xls: false = no Excel. */
 let styled=false;const css='.nmd td.c{padding:5px 6px!important;text-align:left}.nmd th+th{padding-left:17px!important}.nmd .b{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;width:100%;min-height:48px;padding:5px 10px;border-radius:10px;border:1px solid var(--line);background:none;color:var(--ink);text-align:left;font-weight:600;font-size:14px;line-height:1.3;white-space:nowrap}.nmd .b small{display:block;font-weight:400;font-size:12.5px;color:var(--mute)}.nmd .b.soon{border-color:var(--acc)}.nmd .b.soon small{color:var(--ink)}.nmd .b.late{border-color:var(--bad,var(--out,#ff6b57));color:var(--bad,var(--out,#ff6b57))}.nmd .b.late small{color:inherit}.nmd .b.none{color:var(--mute);border-style:dashed;font-weight:500}.nmd .b:disabled{opacity:1;cursor:default}.nmd th small{display:block;font-weight:400}.nmd-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px 12px;padding:14px;margin:0 0 14px}.nmd-f label{display:block;font-size:13px;color:var(--mute);margin:0}.nmd-f label>*{display:block;width:100%!important;margin-top:5px;box-sizing:border-box}.nmd-f .w{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nmd-f .w b{flex:1 1 100%}.nmd-t{display:grid;grid-template-columns:minmax(0,1fr) 92px 96px 44px;gap:8px;align-items:center;grid-column:1/-1}.nmd-t input{width:100%!important;box-sizing:border-box}.nmd-t .nrp-c{padding:0 8px}@media(max-width:520px){.nmd-f .w .nrp-note{flex:1 1 100%!important}.nmd-f .w>.nrp-note~.nrp-c{flex:1}.nmd-t{grid-template-columns:minmax(0,1fr) minmax(0,1fr) 44px;padding-bottom:10px;border-bottom:1px solid var(--line)}.nmd-t>:first-child{grid-column:1/-1}}.nrp .nmd-ok{background:var(--acc);border-color:var(--acc);color:var(--on,#0b0b0c);font-weight:700}.nmd-r{margin-left:auto;display:flex;flex-wrap:wrap;gap:8px}';
 function mount(root,opt){if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}
  const {box,paint}=NREP.kit,el=box(root),st=Object.assign(opt.state||{},{only:false,form:null,types:null,...(opt.state||{})}),P=()=>opt.doc(),on=()=>P().types.filter(t=>t.on);
  const rows=()=>{const p=P(),T=on();return opt.people().map(u=>({...u,S:T.map(t=>state(p,u.n,t))})).filter(u=>!st.only||u.S.some(s=>s.k!=='ok'))};
  function form(){const f=st.form,p=P(),t=p.types.find(x=>x.id===f.t)||{m:0};
   return`<div class="nrp-card nmd-f"><div class="w"><b>${esc(f.n)}</b></div><label>Что<select data-f="t">${p.types.filter(x=>x.on||x.id===f.t).map(x=>`<option value="${esc(x.id)}" ${x.id===f.t?'selected':''}>${esc(x.n)}</option>`).join('')}</select></label><label>Пройдено<input type="date" data-f="a" value="${f.a}" max="${today()}"></label><label>Действует до<input type="date" data-f="b" value="${f.b}"></label><label>Заметка, если нужно<input data-f="s" value="${esc(f.s)}" maxlength="80" placeholder="номер, где лежит"></label>
    <div class="w"><span class="nrp-note" style="margin:0;flex:1 1 220px">${t.m?`Срок по умолчанию ${t.m} мес. со дня, когда пройдено.`:'Срока по умолчанию нет: впишите дату окончания.'} Результаты сюда не пишут.</span>${f.old?'<button class="nrp-c" data-a="rm">Убрать</button>':''}<button class="nrp-c" data-a="no">Отмена</button><button class="nrp-c nmd-ok" data-a="ok">Сохранить</button></div>${f.err?`<div class="w nrp-neg">${esc(f.err)}</div>`:''}</div>`}
  function kinds(){const L=st.types;return`<div class="nrp-card nmd-f"><div class="w"><b>Что проверяют и на сколько месяцев</b></div>${L.map((t,i)=>`<div class="nmd-t"><input data-k="${i}:n" value="${esc(t.n)}" maxlength="40" aria-label="Название"><input data-k="${i}:m" value="${t.m||''}" inputmode="numeric" placeholder="без срока" aria-label="Месяцев: ${esc(t.n)}"><button class="nrp-c ${t.on?'on':''}" data-a="on" data-i="${i}" aria-pressed="${!!t.on}">${t.on?'нужно':'скрыто'}</button><button class="nrp-c" data-a="del" data-i="${i}" aria-label="Убрать ${esc(t.n)}">×</button></div>`).join('')}
    <div class="w"><button class="nrp-c" data-a="add">+ Ещё проверка</button><label style="display:flex;gap:8px;align-items:center">Предупреждать за, дней<input data-k="w" value="${st.warn}" inputmode="numeric" style="width:64px!important;margin:0"></label></div>
    <div class="w"><span class="nrp-note" style="margin:0;flex:1 1 220px">Сроки здесь для примера: поставьте те, что требуют у вас.</span><button class="nrp-c" data-a="tno">Отмена</button><button class="nrp-c nmd-ok" data-a="tok">Сохранить</button></div></div>`}
  function draw(){const p=P(),T=on(),R=rows(),all=opt.people(),bad=all.reduce((a,u)=>a+(T.some(t=>['late','soon'].includes(state(p,u.n,t).k))?1:0),0),late=all.reduce((a,u)=>a+T.filter(t=>state(p,u.n,t).k==='late').length,0);
   st.out={head:['Сотрудник','Должность','Что','Пройдено','Действует до','Осталось дней','Заметка'],pcs:[],rows:all.flatMap(u=>T.map(t=>{const s=state(p,u.n,t),x=s.x||[];return[u.n,u.r||'',t.n,x[0]?full(x[0]):'',x[1]?full(x[1]):'',s.d??null,x[2]||'']}))};
   paint(el,`<div class="nrp-row"><button class="nrp-c ${st.only?'':'on'}" data-a="all" aria-pressed="${!st.only}">Все</button><button class="nrp-c ${st.only?'on':''}" data-a="only" aria-pressed="${st.only}">Нужно сделать${bad?' · '+bad:''}</button><span class="nmd-r">${opt.edit?'<button class="nrp-c" data-a="types">Виды и сроки</button>':''}${opt.xls!==false?'<button class="nrp-c" data-a="xls"><span class="nrp-long">Скачать </span>Excel</button>':''}</span></div>
    ${late?`<p class="nrp-note nrp-neg" style="margin:0 0 12px">Просрочено: ${late}. До новой справки к работе с едой лучше не ставить.</p>`:''}${st.types?kinds():''}${st.form?form():''}
    ${R.length&&T.length?`<div class="nrp-card nrp-own nmd"><table><thead><tr><th>Сотрудник</th>${T.map(t=>`<th style="width:${Math.round(78/T.length)}%">${esc(t.n)}<small>${t.m?t.m+' мес.':'без срока'}</small></th>`).join('')}</tr></thead><tbody>${R.map(u=>`<tr><td><b>${esc(u.n)}</b>${u.r?`<span class="nrp-s">${esc(u.r)}</span>`:''}</td>${T.map((t,i)=>{const s=u.S[i];return`<td class="c"><button class="b ${s.k}" data-c="${esc(u.n)}" data-t="${esc(t.id)}" ${opt.edit?'':'disabled'} aria-label="${esc(u.n+', '+t.n+': '+left(s))}">${s.k==='none'?(opt.edit?'записать':'нет'):'до '+full(s.x[1])}${s.k==='none'?'':`<small>${left(s)}</small>`}</button></td>`}).join('')}</tr>`).join('')}</tbody></table></div>`
     :`<div class="nrp-empty">${!T.length?'Ни одной проверки не включено: «Виды и сроки».':st.only?'Всё в порядке: ничего не заканчивается.':'Сотрудников пока нет.'}</div>`}
    <p class="nrp-note">За ${p.warn} дн. до конца срока ${opt.edit?'сотрудник увидит напоминание при входе на кассе и в Nero Wallet, управляющий тоже':'касса напомнит сотруднику и управляющему'}. Здесь только даты, без результатов.</p>`,'med')}
  const change=w=>{opt.changed(w);draw()};
  el.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||!el.contains(b))return;const a=b.dataset.a,p=P();
   if(b.dataset.c){const x=(p.c[b.dataset.c]||{})[b.dataset.t]||[];st.types=null;st.form={n:b.dataset.c,t:b.dataset.t,a:x[0]||'',b:x[1]||'',s:x[2]||'',old:!!x[1],own:!!x[1],err:''};draw();el.querySelector('.nmd-f').scrollIntoView({block:'nearest'});return}
   if(a==='all'||a==='only'){st.only=a==='only';return draw()}if(a==='no'){st.form=null;return draw()}
   if(a==='xls')return NREP.xls('Медкнижки '+today(),st.out);
   if(a==='rm'){const f=st.form;put(p,f.n,f.t,'','','');st.form=null;return change(`${f.n}: ${(p.types.find(t=>t.id===f.t)||{}).n||''} убрано`)}
   if(a==='ok'){const f=st.form;if(!f.b){f.err=f.a?'Впишите, до какого дня действует':'Впишите дату, когда пройдено';return draw()}if(f.a&&f.b<f.a){f.err='Срок заканчивается раньше, чем пройдено';return draw()}put(p,f.n,f.t,f.a,f.b,f.s);st.form=null;return change(`${f.n}: ${(p.types.find(t=>t.id===f.t)||{}).n||''} до ${full(f.b)}`)}
   if(a==='types'){st.form=null;st.types=st.types?null:p.types.map(t=>({...t}));st.warn=p.warn;return draw()}if(a==='tno'){st.types=null;return draw()}
   if(a==='on'){const t=st.types[b.dataset.i];t.on=t.on?0:1;return draw()}if(a==='del'){st.types.splice(+b.dataset.i,1);return draw()}
   if(a==='add'){st.types.push({id:'t'+Date.now().toString(36),n:'',m:6,on:1});draw();const i=el.querySelectorAll('[data-k$=":n"]');return i[i.length-1].focus()}
   if(a==='tok'){const L=st.types.filter(t=>t.n.trim()).map(t=>({...t,n:t.n.trim()}));if(!L.length)return;p.types=L;p.warn=Math.min(120,Math.max(1,+st.warn||30));touch(p);st.types=null;return change('виды проверок')}};
  el.oninput=e=>{const x=e.target,f=x.dataset.f,k=x.dataset.k;if(k==='w'){st.warn=x.value.replace(/\D/g,'');return}if(k){const [i,q]=k.split(':');st.types[i][q]=q==='m'?+x.value.replace(/\D/g,'')||0:x.value;return}if(f==='s')st.form.s=x.value};
  /* The end follows from the day it was done, until somebody writes another end. */
  el.onchange=e=>{const x=e.target,f=x.dataset.f;if(!f||f==='s')return;const F=st.form;F[f]=x.value;if(f==='b')F.own=!!x.value;if(f==='t'){const o=(P().c[F.n]||{})[F.t]||[];Object.assign(F,{a:o[0]||'',b:o[1]||'',s:o[2]||'',old:!!o[1],own:!!o[1]})}
   if(f==='a'){const t=P().types.find(t=>t.id===F.t);if(t&&t.m&&isD(F.a)&&(!F.own||F.old)){F.b=months(F.a,t.m);F.own=false}}F.err='';draw()};
  draw();return{draw}}

 /* ---------- The document in the cloud: what is newer there is taken before sending. ---------- */
 const cloud={doc:blank(),at:'',n:0,on:null,say:null,names:null,
  async take(){const r=await NC.getDoc('med',this.at||undefined);if(r===undefined)return null;if(r&&r.same)return 0;if(!r||!r.data)return this.doc.set||Object.keys(this.doc.c).length?1:0;
   const d=norm(r.data),N=this.names?this.names():((await NC.getDoc('main')||{}).data||{}).names;if(N){rename(d,N);rename(this.doc,N)}const x=merge(this.doc,d);this.at=r.updated_at;if(x.got&&this.on)this.on();return x.left},
  push(ms=900){const n=++this.n,mine=()=>n===this.n,say=(t,bad)=>this.say&&this.say(t,bad);say('Сохраняем…');
   setTimeout(async()=>{if(!mine())return;const at=await this.take()===null?null:await NC.putDoc('med',this.doc);if(at)this.at=at;if(!mine())return;if(!at){say('Нет связи с облаком: изменения пока только здесь, не закрывайте страницу',true);setTimeout(()=>mine()&&this.push(0),15000);return}
    say('Сохранено, касса получит в течение получаса');setTimeout(async()=>{if(mine()&&await this.take()>0&&mine())this.push(0)},4000)},ms)}};
 return{blank,norm,merge,rename,put,touch,months,state,left,alerts,say,used,full,mount,cloud,daysTo}
})();
