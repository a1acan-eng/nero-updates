/* Nero change history: who changed what in the Office, with the value before and after (iiko «История изменений» of a document).
   Caffelito Офис compares its data before and after every save, so no page has to report anything and none can forget it.
   Record: {i: id, t: first touch, u: last touch, b: who, k: kind, x: id of the thing, n: its name, y: 'new' | 'del' | 'back' | '', c: [[what, before, after], …], m: more changes than are listed}
   One document per month for the whole business, 'oh2612': every office computer adds its own records. Without the internet they wait in this browser,
   and they stay here for 15 minutes more, so a record that another computer wrote over in the same second is sent once again. */
window.NHIS=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const KIND={prod:'Блюдо',ing:'Ингредиент',mod:'Модификатор',semi:'Полуфабрикат',set:'Набор модификаторов',cat:'Группа',keep:'Срок хранения',stop:'Стоп-лист',pch:'Плановая цена',per:'Период цен',rule:'Правила касс',sett:'Настройки',br:'Точка',prd:'Закрытие месяца'};
 const UN={kg:['г',1000],l:['мл',1000],g:['г',1],ml:['мл',1],pcs:['шт',1],portion:['порц.',1],pack:['уп',1]},U1={kg:'кг',l:'л',g:'г',ml:'мл',pcs:'шт',portion:'порция',pack:'упаковка'};
 const nf=v=>(+v||0).toLocaleString('ru-RU',{maximumFractionDigits:3}).replace(/[  ]/g,' '),so=v=>nf(Math.round(+v||0))+' сум',qt=(v,u)=>{const [n,f]=UN[u]||['',1];return nf((+v||0)*f)+(n?' '+n:'')};
 const dm=d=>d?String(d).slice(0,10).split('-').reverse().join('.'):'',yes=v=>v?'да':'нет',cut=s=>{s=String(s??'').trim();return s.length>140?s.slice(0,139)+'…':s};
 const WO={techcard:'по техкарте',product:'по продукту',semi:'полуфабрикат'},ZN={freezer:'морозильная камера',fridge:'холодильная камера',show:'витрина'},BASE={open:'после вскрытия',prep:'после приготовления',delivery:'от поставки'};
 const day=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},ym=t=>day(t).slice(2,4)+day(t).slice(5,7);

 /* ---------- What a thing looks like in words: Map(what → value). Two of these are compared, so the order is the order on the page. ---------- */
 const LISTS=[['prod','prods'],['ing','ing'],['mod','mods'],['semi','semis'],['set','sets'],['cat','cats'],['pch','pch'],['per','per'],['br','branches']],rowsK=D=>(D.storage&&D.storage.rows)||[];
 function names(A,B){const M={},T=k=>k==='ingredient'?'ing':k==='product'?'prod':k;[A,B].forEach(D=>{LISTS.forEach(([k,f])=>(D[f]||[]).forEach(x=>{M[k+x.id]=x}));rowsK(D).forEach(x=>{M['keep'+x.id]=x})});
  const o=(k,id)=>M[T(k)+id]||{};return{o,n:(k,id)=>o(k,id).n||'удалённая запись',/* The branch a price or a stop belongs to; nothing for the common list. */
   at:id=>((A.branches||[]).length>1||(B.branches||[]).length>1)&&!o('br',id).all?o('br',id).n||'':''}}
 const vol=(p,id)=>{const z=(p.sizes||[]).find(s=>s.id===id);return!z?'':z.vol?`${nf(z.vol)} ${U1[z.u]||z.u||'мл'}`:z.code||''};
 const FLAT={
  prod(p,N){const m=new Map(),S=p.sizes||[],P=p.prices||[],K=p.tks||[];m.set('Название',p.n);m.set('Группа',p.cat?N.n('cat',p.cat):'');m.set('Списание со склада',WO[p.wo]||p.wo);
   S.forEach(z=>m.set('Размер '+vol(p,z.id),'есть'));
   if(P.length)P.forEach(x=>m.set(['Цена',vol(p,x.size),x.ch&&x.ch!=='pos'?'предзаказ':'',N.at(x.br)].filter(Boolean).join(' '),+x.price?so(x.price):''));else m.set('Цена',+p.price?so(p.price):'');
   m.set('Готовит',[...new Set(P.map(x=>x.prep).filter(Boolean))].join(', '));if(+p.cost||p.wo==='product')m.set('Закупочная цена',+p.cost?so(p.cost):'');
   K.forEach(t=>{const h='Техкарта'+(t.size?' '+vol(p,t.size):'')+(K.filter(x=>x.size===t.size).length>1?' с '+dm(t.from):'');if(K.filter(x=>x.size===t.size).length<2)m.set(h+', действует с',dm(t.from));if(t.to)m.set(h+', действует по',dm(t.to));
    (t.lines||[]).forEach(l=>{const w=`${h}: ${N.n(l.k,l.id)}`;m.set(w,(m.has(w)?m.get(w)+' + ':'')+qt(l.q,l.k==='product'?'pcs':N.o(l.k,l.id).u))})});
   (p.groups||[]).forEach(g=>{const G=N.n('cat',g.cat);m.set(`«${G}»: сколько можно выбрать`,`от ${+g.min||0} до ${+g.max||0}`);if(g.set)m.set(`«${G}»: набор`,N.n('set',g.set));items(m,g,N,G,p)});
   if(p.bon)m.set('Бонус продавцу',p.bon.on?nf(p.bon.pct)+'%':'нет');if(p.cup!=null)m.set('Бонус команде за стакан',so(p.cup));common(m,p,N);
   m.set('Фото',p.photo?'есть'+String(p.photo).slice(-12):'');if(p.video)m.set('Видео',p.video);return m},
  ing(x,N){const m=new Map();m.set('Название',x.n);m.set('Группа',x.cat?N.n('cat',x.cat):'');m.set('Единица',U1[x.u]||x.u);m.set('Закупочная цена',+x.price?`${so(x.price)} за ${U1[x.u]||x.u}`:'');if(x.fc)m.set('Цена в валюте',`${String(x.fp).replace('.',',')} ${x.fc}`);common(m,x,N);return m},
  mod(x,N){const m=new Map();m.set('Название',x.n);m.set('Группа',x.cat?N.n('cat',x.cat):'');m.set('Цена',+x.price?so(x.price):'бесплатно');m.set('Списание со склада',WO[x.wo]||x.wo);if(x.ing)m.set('Что списывается',N.n('ing',x.ing));lines(m,x.tk,N);common(m,x,N);return m},
  semi(x,N){const m=new Map();m.set('Название',x.n);m.set('Единица',U1[x.u]||x.u);lines(m,x.tk,N);common(m,x,N);return m},
  set(x,N){const m=new Map();m.set('Название',x.n);m.set('Группа',x.cat?N.n('cat',x.cat):'');m.set('Сколько можно выбрать',`от ${+x.min||0} до ${+x.max||0}`);items(m,x,N,'');return m},
  cat(x){const m=new Map();m.set('Название',x.n);m.set('Раздел',{dish:'категории блюд',modifier:'группы модификаторов',ingredient:'группы ингредиентов'}[x.kind]||x.kind);return m},
  keep(x){const m=new Map();m.set('Название',x.n);m.set('Где хранить',ZN[x.zone]||x.zone);m.set('До вскрытия',x.t1);m.set('После вскрытия',x.t2);m.set('Этикетка действует',x.h?nf(x.h)+' ч '+(BASE[x.base]||''):'');m.set('Температура',x.temp);m.set('Условия',x.cond);m.set('Маркировка',x.mark);return m},
  pch(x,N){const m=new Map();m.set('Название',x.n);if(x.br)m.set('Точка',N.n('br',x.br));m.set('Начало',dm(x.from));m.set('По',dm(x.to));(x.items||[]).forEach(([k,id,z,v])=>{const o=N.o(k==='m'?'mod':'prod',id),s=k==='m'?'':vol(o,z);m.set(`Цена: ${o.n||'удалённая запись'}${s?' '+s:''}`,so(v))});return m},
  per(x,N){const m=new Map();m.set('Название',x.n);m.set('Включён',yes(!x.off));m.set('Дни',NPRC.days(x.d));m.set('Часы',NPRC.hours(x));m.set('С',dm(x.f));m.set('По',dm(x.t));m.set('Цена',NPRC.eff(x));m.set('Категории',(x.cats||[]).map(c=>N.n('cat',c)).join(', '));m.set('Блюда',(x.ids||[]).map(c=>N.n('prod',c)).join(', '));if((x.br||[]).length)m.set('Точки',x.br.map(c=>N.n('br',c)).join(', '));return m},
  br(x){const m=new Map();m.set('Название',x.n);return m}};
 function lines(m,L,N){(L||[]).forEach(l=>m.set('Состав: '+N.n(l.k,l.id),qt(l.q,l.k==='product'?'pcs':N.o(l.k,l.id).u)))}
 function items(m,g,N,G,p){const pre=G?`«${G}»: `:'';(g.items||[]).forEach(i=>{const o=N.o('mod',i.mod),V=Object.entries(i.cons||{}).filter(([z])=>!p||!z||(p.sizes||[]).some(s=>s.id===z)).map(([,v])=>+v||0),one=new Set(V).size<2;
  m.set(pre+(o.n||'удалённая запись'),(i.fromTk?'по техкарте':V.length?one?qt(V[0],o.u):V.map(v=>nf(v*(UN[o.u]||[0,1])[1])).join(' / ')+' '+((UN[o.u]||[''])[0]):'')+(+i.def?`, сразу выбрано${+i.def>1?' ×'+i.def:''}`:''))})}
 function common(m,x,N){if(x.st)m.set('Срок хранения',N.n('keep',x.st));if(x.tol!=null&&x.tol!=='')m.set('Норма разницы при пересчёте',nf(x.tol)+'%');if(x.keep)m.set('Хранение',x.keep);if(x.note)m.set('Заметка',x.note);if(x.mxik)m.set('Код ИКПУ',x.mxik);if(x.net===false)m.set('Чья позиция','своя, не сетевая');
  if(x.fd){const f=x.fd;m.set('Аллергены',f.al&&f.al.length?window.NFOOD?NFOOD.names(f.al):f.al.join(', '):'нет');m.set('Аллергены сверены с упаковкой',yes(f.ok));if(f.cm)m.set('Состав с упаковки',f.cm);if(f.mk)m.set('Производитель',f.mk);if(f.e)m.set('Пищевая ценность',f.e.map(v=>v==null?'—':nf(v)).join(' / '))}}
 function rules(r){const m=new Map(),R=window.NR?NR.norm(r):r||{},T=(R.pays?NR.TYPE:{}),C=NR.CTO;m.set('День начинается в',String(R.cut).padStart(2,'0')+':00');m.set('Смена «висит» после',nf(R.hang)+' ч');m.set('Норма разницы при пересчёте',nf(R.tol)+'%');m.set('Считать вслепую',yes(R.blind));
  (R.pays||[]).forEach(p=>m.set(`Оплата «${p.n}»`,[T[p.t]||p.t,+p.fee?`комиссия ${nf(p.fee)}%`:'',p.on?'на кассе':'выключена'].filter(Boolean).join(', ')));
  (R.exps||[]).forEach(e=>m.set(`Расход «${e.n}»`,[e.kasa?'на кассе':'только в офисе',e.st?'товар':'',e.note?'нужна заметка':''].filter(Boolean).join(', ')));
  (R.cash||[]).forEach(c=>m.set(`${{in:'Внесение',out:'Изъятие',z:'После смены'}[c.d]} «${c.n}»`,['счёт: '+(C[c.to]||c.to),+c.max?'лимит '+so(c.max):'',c.note?'нужен комментарий':'',c.on?'':'выключено'].filter(Boolean).join(', ')));
  NR.ACT.forEach(([k,n])=>m.set(`Без PIN старшего: ${n}`,NR.LEVEL[(R.pin||{})[k]]||''));return m}
 /* Settings of the menu and the bonus; an unknown one is shown by its path, so nothing new stays hidden. */
 const SETT={rulesOn:'Правила задаёт офис',modStock:'Модификаторы списываются со склада',shopsSetPrices:'Точки меняют цены сами','bonus.pct':'Бонус за продажи, %','bonus.syrup.on':'Бонус за платные добавки','bonus.syrup.pct':'Бонус за платные добавки, %','bonus.cup.on':'Командный бонус за стаканы','bonus.cup.roles':'Командный бонус: кто получает','bonus.share.on':'Бонус делится по категориям','bonus.share.w.1':'Доля 1 категории','bonus.share.w.2':'Доля 2 категории','bonus.share.w.3':'Доля 3 категории','paycat.on':'Ставки категорий задаёт центр'};['Стажёр','1 категория','2 категория','3 категория'].forEach((n,k)=>{SETT[`paycat.c.${k}.u`]=`Оплата, ${n}: за что`;SETT[`paycat.c.${k}.r`]=`Оплата, ${n}: сумма`});
 function sett(o){const m=new Map(),go=(x,p)=>{if(x&&typeof x==='object'&&!Array.isArray(x))return Object.keys(x).forEach(k=>go(x[k],p?p+'.'+k:k));if(x==null||x==='')return;const z=p.match(/^bonus\.cup\.sz\.(\d+)$/),t=p.match(/^bonus\.mot\.(\w+)$/);
   m.set(z?`Командный бонус: стакан ${z[1]} мл`:SETT[p]||p,/^paycat.*\.u$/.test(p)?x==='d'?'за день':'в час':typeof x==='boolean'?yes(x):z?so(x):Array.isArray(x)?x.map(v=>({barista:'бариста',senior:'старший бариста',manager:'управляющий'}[v]||(typeof v==='object'?JSON.stringify(v):v))).join(', '):typeof x==='number'?nf(x):String(x))};
  /* What is not written yet counts as its usual value (bonSet, cupSet in the Office): only looking at the page of the bonus is no change. */
  const B0=(o&&o.bonus)||{},B={pct:5,...B0,syrup:{on:true,pct:5,...B0.syrup},cup:{on:false,sz:{200:200,300:300,400:700,500:800},roles:['barista','senior'],...B0.cup},share:window.NR&&NR.share?NR.share(B0.share):undefined},s={rulesOn:false,...o,bonus:{...B,mot:undefined}};go(s,'');if(B&&B.mot&&window.NR&&NR.mot)Object.entries(B.mot).forEach(([k,v])=>m.set(`Когда начислять: ${k==='cup'?'стаканы':'товары и добавки'}`,NR.motText(NR.mot(v))));return m}

 /* ---------- Two versions of the Office data → what changed ---------- */
 const J=JSON.stringify,MAX=16;
 function rowsOf(a,b){const L=[];[...new Set([...b.keys(),...a.keys()])].forEach(k=>{const x=cut(a.get(k)),y=cut(b.get(k));if(x===y)return;L.push(k==='Фото'?[k,x?'было':'',y?x?'другое':'добавлено':'']:[k,x,y])});return L}
 function diff(A,B){const out=[],N=names(A,B),put=(k,x,n,y,c)=>{if(!c.length&&!y)return;out.push({k,x:String(x),n:cut(n),y,c:c.slice(0,MAX),...(c.length>MAX?{m:c.length-MAX}:{})})};
  LISTS.concat([['keep','']]).forEach(([k,f])=>{const la=f?A[f]||[]:rowsK(A),lb=f?B[f]||[]:rowsK(B),a=new Map(la.map(x=>[x.id,x])),b=new Map(lb.map(x=>[x.id,x])),e=new Map();
   b.forEach((x,id)=>{const o=a.get(id),on=!x.del,was=o&&!o.del;if(o===x||o&&J(o)===J(x))return;if(!on&&!was)return;
    if(on&&!was)return put(k,id,x.n,o?'back':'new',o?rowsOf(FLAT[k](o,N),FLAT[k](x,N)):rowsOf(e,FLAT[k](x,N)).filter(r=>r[2]&&r[0]!=='Название'&&r[0]!=='Фото'));
    if(!on)return put(k,id,x.n,'del',[]);
    if(k==='pch'&&x.done&&!o.done)return put(k,id,x.n,'',[['Состояние','запланирована','вступила в силу']]);
    put(k,id,x.n,'',rowsOf(FLAT[k](o,N),FLAT[k](x,N)))});
   a.forEach((o,id)=>{if(!b.has(id)&&!o.del)put(k,id,o.n,'del',[])})});
  const sk=s=>[s.br,s.k,s.id].join('|'),sa=new Map((A.stop||[]).map(s=>[sk(s),s])),sb=new Map((B.stop||[]).map(s=>[sk(s),s])),nm=s=>N.n(s.k==='m'?'mod':'prod',s.id),sn=s=>['Продажа',N.at(s.br)].filter(Boolean).join(' · ');
  sb.forEach((s,k)=>{if(!sa.has(k))put('stop',s.id,nm(s),'',[[sn(s),'есть','на стопе']])});sa.forEach((s,k)=>{if(!sb.has(k))put('stop',s.id,nm(s),'',[[sn(s),'на стопе','есть']])});
  if(J(A.rules)!==J(B.rules))put('rule','rules','Правила касс','',rowsOf(rules(A.rules),rules(B.rules)));
  if(J(A.settings)!==J(B.settings))put('sett','sett','Настройки меню и бонуса','',rowsOf(sett(A.settings),sett(B.settings)));
  if(J(A.prd)!==J(B.prd))[...new Set([...Object.keys(A.prd||{}),...Object.keys(B.prd||{})])].forEach(id=>{const x=(A.prd||{})[id],y=(B.prd||{})[id];if((x&&x.d||'')!==(y&&y.d||''))put('prd',id,(y||x).n||'Период','',[['Закрыто по',dm(x&&x.d),dm(y&&y.d)]])});
  return out}
 /* A small copy to compare with next time: pictures are only a sign of themselves. */
 const snap=D=>JSON.parse(J(D,(k,v)=>k==='photo'&&typeof v==='string'&&v.length>200?'#'+v.length+v.slice(-24):v));

 /* ---------- Records: this browser first, then the month's document in the cloud ---------- */
 const KEY='nero-bo-hist',WHO='nero-bo-who',GAP=900000,CAP=3000,HERE=500,C={};let base=null,P=[],busy=false,fT=0,ears=[];
 /* Two windows of the office share the waiting records, so they are read again before every change. */
 const pend=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');P=Array.isArray(a)?a:[]}catch(e){}return P},keep=R=>{P=R.slice(-HERE);try{localStorage.setItem(KEY,J(P))}catch(e){}};
 const who=v=>{if(v!==undefined)try{localStorage.setItem(WHO,String(v).trim().slice(0,28))}catch(e){}let n='';try{n=localStorage.getItem(WHO)||''}catch(e){}return n},hash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return(h>>>0).toString(36)};
 /* Typing the same field again within 15 minutes is one change: the first value stays «before». */
 function add(L,by){const now=Date.now(),R=pend(),me=who()||'Офис';L.forEach(x=>{const last=by?null:[...R].reverse().find(r=>r.k===x.k&&r.x===x.x);
   if(last&&last.b===me&&now-last.u<GAP&&!x.y&&last.y!=='del'){x.c.forEach(c=>{const o=last.c.find(r=>r[0]===c[0]);if(o)o[2]=c[2];else last.c.push(last.y==='new'?[c[0],'',c[2]]:c)});last.c=last.c.filter(r=>r[1]!==r[2]);last.u=now;last.n=x.n;if(last.y==='none'&&last.c.length)last.y='';else if(!last.c.length&&!last.y)last.y='none';return}
   R.push({i:now.toString(36)+Math.random().toString(36).slice(2,7),t:now,u:now,b:by||me,...x})});
  keep(R);ears.forEach(f=>f());clearTimeout(fT);fT=setTimeout(flush,12000)}
 /* What this browser and the cloud know about a month. undefined = no connection and nothing kept. */
 async function month(m){const key='oh:'+m;if(!C[m]&&window.NST)try{C[m]=await NST.kvGet(key)}catch(e){}const c=C[m];
  if(window.NC&&NC.place){const r=await NC.getDoc('oh'+m,c&&c.at||undefined);if(r===undefined)return c?{...c,off:1}:undefined;if(r===null)return C[m]={at:'',L:[]};if(!r.same){C[m]={at:r.updated_at,L:r.data&&Array.isArray(r.data.L)?r.data.L:[]};if(window.NST)NST.kvSet(key,C[m]).catch(()=>{})}return C[m]}
  return{...(c||{at:'',L:[]}),off:1}}
 /* The later version of a record wins; what Nero itself repaired has the same number on every computer and keeps its first time. */
 const join=(A,B)=>{const M=new Map(A.map(r=>[r.i,r]));B.forEach(r=>{const o=M.get(r.i);if(!o||(r.i.startsWith('up')?r.t<o.t:(r.u||r.t)>=(o.u||o.t)))M.set(r.i,r)});return[...M.values()].filter(r=>r.y!=='none').sort((a,b)=>a.t-b.t)};
 async function flush(){clearTimeout(fT);if(busy||!window.NC||!NC.place||!pend().length)return;busy=true;try{const there=new Set();for(const m of [...new Set(P.map(r=>ym(r.t)))]){let c=await month(m);if(!c||c.off)return;
   const need=()=>{const H=new Map(c.L.map(r=>[r.i,r.u||r.t]));return pend().filter(r=>ym(r.t)===m&&(r.y==='none'?H.has(r.i):!H.has(r.i)||!r.i.startsWith('up')&&H.get(r.i)<r.u))},mine=need();
   if(mine.length){const L=join(c.L,mine).slice(-CAP),at=await NC.putDoc('oh'+m,{v:1,L});if(!at)return;c=C[m]={at,L};if(window.NST)await NST.kvSet('oh:'+m,c).catch(()=>{})}
   const left=new Set(need().map(r=>r.i));pend().forEach(r=>{if(ym(r.t)===m&&!left.has(r.i))there.add(r.i+r.u)})}
   /* Sent ones stay a while: the same field typed again joins them. */
   const now=Date.now(),R=pend(),K=R.filter(r=>!there.has(r.i+r.u)||now-r.u<GAP);if(K.length<R.length)keep(K)}catch(e){console.warn('hist',e)}finally{busy=false}}
 async function load(m){const c=await month(m),mine=pend().filter(r=>ym(r.t)===m);if(!c&&!mine.length)return undefined;return Object.assign(join(c?c.L:[],mine),{off:!c||!!c.off})}

 /* ---------- The Office tells: start(get) once, touch() after every save, rebase() when the data came from another window ---------- */
 let get=null,tT=0;
 function tick(){clearTimeout(tT);if(!get||!base)return;const D=get();if(!D){base=null;return}const now=snap(D),L=diff(base,now);base=now;if(L.length)add(L)}
 /* raw = the data as it was read. What a new version of Nero repaired in the menu while starting is written once, not at every start until the next save. */
 function start(f,raw){get=f;const D=f();if(D){base=snap(D);if(raw)try{const L=diff(snap(raw),base).map(x=>({...x,i:'up'+hash(J(x))})),s=L.map(x=>x.i).join();if(L.length&&localStorage.getItem(KEY+'-up')!==s){localStorage.setItem(KEY+'-up',s);add(L,'Обновление Nero')}}catch(e){console.warn('hist',e)}}
  addEventListener('pagehide',tick);addEventListener('visibilitychange',()=>{if(document.hidden){tick();flush()}});setTimeout(flush,6000);setInterval(flush,60000)}
 const touch=()=>{if(!get)return;if(!base){const D=get();if(D)base=snap(D);return}clearTimeout(tT);tT=setTimeout(tick,1500)},rebase=()=>{const D=get&&get();clearTimeout(tT);base=D?snap(D):null};

 /* ---------- Pages ---------- */
 const YT={new:'создано',del:'удалено',back:'возвращено'},hm=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),dt=t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
 const MON=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'],mName=m=>MON[+m.slice(2)-1]+' 20'+m.slice(0,2),prev=m=>{const y=+m.slice(0,2),n=+m.slice(2);return n>1?String(y).padStart(2,'0')+String(n-1).padStart(2,'0'):String(y-1).padStart(2,'0')+'12'};
 const val=(a,b)=>a&&b?`<s>${esc(a)}</s> <span class="nx-a">→</span> <b>${esc(b)}</b>`:b?`<b>${esc(b)}</b>`:`<s>${esc(a)}</s> <span class="nx-a">→</span> нет`;
 const chg=r=>`${r.y?`<div><span class="tag ${r.y==='del'?'w':'ok'}">${YT[r.y]}</span></div>`:''}${r.c.map(([k,a,b])=>`<div class="nx-c"><span>${esc(k)}</span><span>${val(a,b)}</span></div>`).join('')}${r.m?`<div class="u">и ещё ${r.m}</div>`:''}`;
 const PRICE=r=>['pch','per'].includes(r.k)||r.c.some(c=>/^(Цена|Закупочная цена)/.test(c[0])),RECIPE=r=>r.c.some(c=>/^(Техкарта|Состав:|«)|^Списание|^Что списывается/.test(c[0]));
 const WHAT=[['','Всё'],['price','Цены'],['recipe','Рецепты и расход'],['menu','Карточки меню'],['rules','Правила, бонус, закрытие'],['stop','Стоп-лист']],isW=(r,w)=>!w||(w==='price'?PRICE(r):w==='recipe'?RECIPE(r):w==='stop'?r.k==='stop':w==='rules'?['rule','sett','prd','br'].includes(r.k):!['stop','rule','sett','prd','br'].includes(r.k));
 const CSS='.nx-c{display:grid;grid-template-columns:minmax(120px,38%) 1fr;gap:2px 12px;padding:2px 0;font-size:14px}.nx-c>span:first-child{color:var(--mute)}.nx-c s{color:var(--mute);text-decoration-thickness:1px}.nx-a{color:var(--mute)}.nx-t td{vertical-align:top}.nx-t .nx-d td{padding-top:16px;font-weight:700}@media(max-width:620px){.nx-t thead{display:none}.nx-t tr{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;padding:10px 12px;border-bottom:1px solid var(--line)}.nx-t td{border:0;padding:0}.nx-t td:nth-child(3),.nx-t td:nth-child(4),.nx-t td[colspan]{grid-column:1/-1}.nx-t .nx-d{border:0;padding-bottom:0}.nx-c{grid-template-columns:minmax(0,1fr)}.nx-c>span:first-child{font-size:12.5px}}';
 const look=()=>{if(document.getElementById('nxCss'))return;const s=document.createElement('style');s.id='nxCss';s.textContent=CSS;document.head.append(s)};
 /* The whole history of the office, month by month. o: {state, people(): names for the hint, login: html of the sign-in line} */
 function mount(el,o){look();const S=Object.assign(o.state,{m:o.state.m||ym(Date.now()),w:o.state.w||'',b:o.state.b||'',q:o.state.q||''});let L=null,n=0;const M=[];for(let m=ym(Date.now()),i=0;i<13;i++,m=prev(m))M.push(m);
  const list=()=>(L||[]).filter(r=>isW(r,S.w)&&(!S.b||r.b===S.b)&&(!S.q||(r.n+' '+r.c.map(c=>c.join(' ')).join(' ')).toLowerCase().includes(S.q.trim().toLowerCase()))).reverse();
  const table=()=>{const R=list(),t=R.slice(0,200);let d='';return L===null?'<p class="empty">Загрузка…</p>':!R.length?`<p class="empty">${L.length?'По этому фильтру ничего нет':'В этом месяце изменений нет. История пишется с этой версии Nero, сама.'}</p>`
    :`<div class="card scroll"><table class="nx-t"><thead><tr><th>Время</th><th>Кто</th><th>Что</th><th>Изменения</th></tr></thead><tbody>${t.map(r=>{const k=day(r.t),h=k!==d?`<tr class="nx-d"><td colspan="4">${dt(r.t)}</td></tr>`:'';d=k;return h+`<tr><td>${hm(r.u||r.t)}</td><td>${esc(r.b)}</td><td><b>${esc(r.n)}</b><div class="u">${KIND[r.k]||''}</div></td><td>${chg(r)}</td></tr>`}).join('')}</tbody></table></div>${R.length>t.length?`<p class="note">Показаны последние ${t.length} из ${R.length}: сузьте фильтр или скачайте Excel.</p>`:''}`};
  const draw=()=>{const by=[...new Set((L||[]).map(r=>r.b))].sort();el.innerHTML=`<div class="bar"><select data-nx="m" aria-label="Месяц">${M.map(m=>`<option value="${m}" ${m===S.m?'selected':''}>${mName(m)}</option>`).join('')}</select><select data-nx="w" aria-label="Что показать">${WHAT.map(([k,t])=>`<option value="${k}" ${k===S.w?'selected':''}>${t}</option>`).join('')}</select>${by.length>1?`<select data-nx="b" aria-label="Кто"><option value="">Все люди</option>${by.map(b=>`<option ${b===S.b?'selected':''}>${esc(b)}</option>`).join('')}</select>`:''}<input type="search" data-nx="q" placeholder="Поиск: латте, цена, молоко" value="${esc(S.q)}" aria-label="Поиск"><span style="flex:1"></span><button class="btn2" data-nxx ${L&&L.length?'':'disabled'}>Excel</button></div>
    ${L&&L.off?`<div class="banner">Нет связи с облаком: видно только то, что меняли на этом компьютере.</div>`:''}<div data-nxl>${table()}</div>
    <div class="box" style="margin-top:14px"><label for="nxw">Кто работает за этим компьютером</label><input id="nxw" list="nxp" maxlength="40" placeholder="Имя, чтобы в истории было видно, кто менял" value="${esc(who())}" style="max-width:420px"><datalist id="nxp">${(o.people?o.people():[]).map(p=>`<option value="${esc(p)}">`).join('')}</datalist></div>`};
  const go=async()=>{const k=++n;L=null;draw();tick();const r=await load(S.m);if(k!==n||!el.isConnected)return;L=r||Object.assign([],{off:1});if(S.b&&!L.some(x=>x.b===S.b))S.b='';draw()};
  el.oninput=e=>{const t=e.target,k=t.dataset.nx;if(k==='q'){S.q=t.value;el.querySelector('[data-nxl]').innerHTML=table()}};
  el.onchange=e=>{const t=e.target,k=t.dataset.nx;if(t.id==='nxw'){who(t.value);return}if(k==='m'){S.m=t.value;go()}else if(k==='w'||k==='b'){S[k]=t.value;draw()}};
  el.onclick=e=>{if(!e.target.closest('[data-nxx]'))return;const R=list();NREP.xls('История изменений '+mName(S.m),{head:['Дата','Время','Кто','Вид','Что','Поле','Было','Стало'],pcs:[],rows:R.flatMap(r=>(r.c.length?r.c:[['','','']]).map(([k,a,b])=>[day(r.t),hm(r.t),r.b,KIND[r.k]||'',r.n,r.y?[YT[r.y],k].filter(Boolean).join(': '):k,a,b]))})};
  ears=[()=>{if(el.isConnected&&S.m===ym(Date.now())&&L&&!['INPUT','SELECT'].includes((document.activeElement||{}).tagName))load(S.m).then(r=>{if(r&&el.isConnected){L=r;draw()}})}];go();return{reload:go}}
 /* History of one thing: k = kinds (a dish is also in the stop-list), id. Goes back a month at a time. */
 function one(el,ks,id){look();tick();let L=[],m=ym(Date.now()),off=false,busy1=true,k=0;const back=async()=>{busy1=true;draw();for(let i=0;i<3;i++,k++,m=prev(m)){const r=await load(m);if(r===undefined){off=true;break}if(r.off)off=true;L=[...L,...r.filter(x=>ks.includes(x.k)&&x.x===String(id)).reverse()]}busy1=false;if(el.isConnected)draw()};
  const draw=()=>{el.innerHTML=`${L.length?`<table class="nx-t"><tbody>${L.map(r=>`<tr><td style="white-space:nowrap">${dt(r.t)}<div class="u">${hm(r.u||r.t)}</div></td><td>${esc(r.b)}</td><td>${chg(r)}</td></tr>`).join('')}</tbody></table>`:busy1?'':`<p class="empty">За ${k} мес. изменений нет</p>`}${off?'<p class="note">Нет связи с облаком: видно только то, что меняли на этом компьютере.</p>':''}${busy1?'<p class="empty">Загрузка…</p>':k<12?'<button class="btn2" data-nxm>Раньше</button>':''}`;const b=el.querySelector('[data-nxm]');if(b)b.onclick=back};back()}
 return{KIND,diff,snap,start,touch,rebase,tick,flush,load,who,mount,one,add,_p:pend}
})();
