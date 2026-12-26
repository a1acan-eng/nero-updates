/* Nero currency rates («Курсы валют»): what a dollar, euro, rouble or tenge costs in sums, day by day.
   Needed where something is agreed in another currency (a good bought in dollars, rent, equipment, a loan) and to see the profit in dollars. Guests pay in sums, so the kasas do without it.
   One cloud document for the whole business ('fx'); a copy stays in this browser (localStorage 'nero-fx'), so sums are worked out without internet too:
   {v:1, on: ['USD'] currencies in use, set: when this list was changed, h: {USD: {'2026-12-26': [12186.46, source, time of the change]}}}.
   Sources: cb Central Bank, net market rate, me typed by hand. A rate of 0 = deleted. The newest change of a cell wins, so two computers can write at the same time. */
window.NFX=(()=>{
 const CUR=[['USD','Доллар США','$'],['EUR','Евро','€'],['RUB','Российский рубль','₽'],['KZT','Казахстанский тенге','₸']],KEY='nero-fx',DAYS=400;
 const known=c=>CUR.some(x=>x[0]===c),sign=c=>(CUR.find(x=>x[0]===c)||[])[2]||'сум',name=c=>(CUR.find(x=>x[0]===c)||[])[1]||'Сум',isD=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
 const p2=n=>String(n).padStart(2,'0'),key=t=>{const d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())},noon=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12)},plus=(k,n)=>{const d=noon(k);d.setDate(d.getDate()+n);return key(d)},today=()=>key(Date.now());
 const blank=()=>({v:1,on:['USD'],set:0,h:{}});
 function norm(p){const d=blank();if(!p||typeof p!=='object')return d;if(Array.isArray(p.on))d.on=CUR.map(x=>x[0]).filter(c=>p.on.includes(c));d.set=+p.set||0;
  Object.entries(p.h&&typeof p.h==='object'?p.h:{}).forEach(([c,H])=>{if(!known(c)||!H||typeof H!=='object')return;const o=d.h[c]={};Object.entries(H).forEach(([k,x])=>{if(isD(k)&&Array.isArray(x)&&+x[0]>=0&&+x[0]<1e7)o[k]=[+x[0],['cb','net','me'].includes(x[1])?x[1]:'me',+x[2]||0]})});return trim(d)}
 /* Every day of the last 400, before that the last day of each month. */
 function trim(d){const lim=plus(today(),-DAYS);Object.values(d.h).forEach(H=>{const old=Object.keys(H).filter(k=>k<lim).sort();old.forEach((k,i)=>{if(old[i+1]&&old[i+1].slice(0,7)===k.slice(0,7))delete H[k]})});return d}
 let doc=blank();try{doc=norm(JSON.parse(localStorage.getItem(KEY)||'null'))}catch(e){}
 const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(doc))}catch(e){}};
 addEventListener('storage',e=>{if(e.key===KEY&&e.newValue)try{merge(norm(JSON.parse(e.newValue)));if(cloud.on)cloud.on()}catch(x){}});
 function merge(b){let got=0,left=0;if(b.set>doc.set){doc.on=b.on;doc.set=b.set;got++}else if(doc.set>b.set)left++;
  Object.entries(b.h).forEach(([c,H])=>Object.entries(H).forEach(([k,x])=>{const o=doc.h[c]&&doc.h[c][k];if(o&&o[2]>=x[2])return;(doc.h[c]=doc.h[c]||{})[k]=x;got++}));
  Object.entries(doc.h).forEach(([c,H])=>Object.entries(H).forEach(([k,x])=>{const o=b.h[c]&&b.h[c][k];if(!o||x[2]>o[2])left++}));return{got,left}}

 /* ---------- Reading ---------- */
 /* The day whose rate counts on day k: the last one written until then, or the first one ever for a day before it. '' = no rate at all. */
 function dayOf(c,k){const H=doc.h[c];if(!H)return'';let a='',z='';for(const d in H)if(H[d][0]>0){if(d<=k){if(d>a)a=d}else if(!z||d<z)z=d}return a||z}
 const rate=(c,k=today())=>{if(!c||c==='UZS')return 1;const d=dayOf(c,k);return d?doc.h[c][d][0]:0};
 const last=c=>{const d=dayOf(c,today());return d?{d,r:doc.h[c][d][0],src:doc.h[c][d][1],t:doc.h[c][d][2]}:null};
 /* The middle rate of a period: every day with the rate that counted on it. */
 function avg(c,a,b){const e=[b,today()].sort()[0];if(e<=a)return rate(c,a);let s=0,n=0;for(let k=a;k<=e&&n<800;k=plus(k,1)){s+=rate(c,k);n++}return n?s/n:0}
 const list=()=>doc.on.slice(),usable=()=>doc.on.filter(c=>rate(c)>0);
 const n0=(v,d=0)=>(v<0&&Math.abs(v)>=.5/10**d?'−':'')+Math.abs(v).toLocaleString('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:d}),rt=v=>n0(v,2),fmt=(v,c)=>n0(v,c&&Math.abs(v)<100&&v%1?2:0)+' '+sign(c);
 const put=(c,k,r,src='me')=>{const H=doc.h[c]=doc.h[c]||{},o=H[k];H[k]=[r,src,Math.max(Date.now(),o?o[2]+1:0)];keep()};
 const use=(c,on)=>{doc.on=CUR.map(x=>x[0]).filter(x=>x===c?on:doc.on.includes(x));doc.set=Math.max(Date.now(),doc.set+1);keep()};

 /* ---------- Asking for the rate ----------
    The Central Bank publishes it for sites and programs (cbu.uz, «Веб-мастерам»). If its site does not answer this browser, a free daily set of market rates stands in: it differs a little and is marked. Nothing about the shop is sent. */
 async function json(u){const a=new AbortController(),t=setTimeout(()=>a.abort(),8000);try{const r=await fetch(u,{signal:a.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(t)}}
 async function pull(){
  try{const L=await json('https://cbu.uz/ru/arkhiv-kursov-valyut/json/'),R={};let d='';L.forEach(x=>{if(known(x.Ccy)&&+x.Rate>0){R[x.Ccy]=+x.Rate/(+x.Nominal||1);d=String(x.Date).split('.').reverse().join('-')}});if(isD(d)&&R.USD)return{src:'cb',d,R}}catch(e){}
  try{const j=await json('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json'),u=j.usd,R={USD:+u.uzs};if(R.USD>0&&isD(j.date)){['EUR','RUB','KZT'].forEach(c=>{if(+u[c.toLowerCase()]>0)R[c]=R.USD/u[c.toLowerCase()]});return{src:'net',d:j.date,R}}}catch(e){}
  return null}
 /* Asks and writes down. What was typed by hand for that day stays; an official rate replaces a market one. → {src, d} or null. */
 let busy=null;const ask=()=>busy||(busy=(async()=>{try{const r=await pull();if(!r)return null;const k=r.d>today()?today():r.d;CUR.forEach(([c])=>{const o=doc.h[c]&&doc.h[c][k],v=r.R[c];if(!v||o&&o[0]>0&&(o[1]==='me'||o[1]==='cb'&&r.src==='net'))return;const x=Math.round(v*1e4)/1e4;if(!o||o[0]!==x||o[1]!==r.src)put(c,k,x,r.src)});trim(doc);keep();try{localStorage.setItem(KEY+'-ask',String(Date.now()))}catch(e){}return{src:r.src,d:k}}finally{busy=null}})());
 /* Pages that need today's rate call this: it asks at most once in three hours, and only when a currency is in use. true = something new. */
 async function auto(){if(!doc.on.length)return false;const L=doc.on.map(last);if(L.every(x=>x&&x.d===today()&&x.src!=='net'))return false;let t=0;try{t=+localStorage.getItem(KEY+'-ask')||0}catch(e){}if(Math.abs(Date.now()-t)<3*36e5)return false;return!!await ask()}

 const cloud={at:'',n:0,on:null,say:null,
  async take(){if(!window.NC||!NC.place)return null;const r=await NC.getDoc('fx',this.at||undefined);if(r===undefined)return null;if(r&&r.same)return 0;if(!r||!r.data)return doc.set||Object.keys(doc.h).length?1:0;const x=merge(norm(r.data));this.at=r.updated_at;if(x.got){keep();if(this.on)this.on()}return x.left},
  push(ms=900){if(!window.NC||!NC.place)return;const n=++this.n,mine=()=>n===this.n,say=(t,bad)=>this.say&&this.say(t,bad);
   setTimeout(async()=>{if(!mine())return;const at=await this.take()===null?null:await NC.putDoc('fx',doc);if(at)this.at=at;if(!mine())return;if(!at){say('Нет связи с облаком: курс пока только на этом компьютере',true);return void setTimeout(()=>mine()&&this.push(0),20000)}say('Сохранено');setTimeout(async()=>{if(mine()&&await this.take()>0&&mine())this.push(0)},4000)},ms)}};

 /* Other pages: the rates of the cloud, asked for once in ten minutes. true = something changed. */
 let r0=0;const ready=async()=>{if(Date.now()-r0<6e5)return false;r0=Date.now();const a=JSON.stringify(doc.h);const n=await cloud.take();if(n===null)r0=0;return JSON.stringify(doc.h)!==a};

 /* ---------- Page ----------
    opt: state, changed() after a new rate (the page counts its prices again), uses(currency) → [[text, name of the button, what it does]] where it is used. */
 let styled=false;const css='.nfx .nrp-k button{all:unset;box-sizing:border-box;display:block;width:100%;cursor:pointer;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.nfx .nrp-k button.on{border-color:var(--acc)}.nfx .nrp-k button:focus-visible{outline:2px solid var(--acc);outline-offset:2px}.nfx-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 12px;padding:14px;margin:0 0 14px}.nfx-f label{display:block;font-size:13px;color:var(--mute);margin:0}.nfx-f label>*{display:block;width:100%!important;margin-top:5px;box-sizing:border-box}.nfx-f .w{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nfx-f .w b{flex:1 1 100%}.nrp .nfx-ok{background:var(--acc);border-color:var(--acc);color:#0b0b0c;font-weight:700}.nrp .nfx-ok:hover{color:#0b0b0c}';
 function mount(root,opt={}){if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}
  const {esc,pc,box,paint,line,scale2,tips,dm}=NREP.kit,el=box(root),st=Object.assign(opt.state||{},{c:'',form:null,all:false,msg:'',bad:false,...(opt.state||{})});el.classList.add('nfx');let wait=false;
  const SRC={cb:'ЦБ',net:'рыночный курс',me:'вписан вручную'},when=k=>k===today()?'сегодня':k===plus(today(),-1)?'вчера':'на '+dm(k)+(k.slice(0,4)===today().slice(0,4)?'':'.'+k.slice(0,4));
  const chg=d=>Math.abs(d)<.0005?'не изменился':(d>0?'▲ +':'▼ −')+pc(Math.abs(d),1);
  function draw(){const on=list(),c=on.includes(st.c)?st.c:st.c=on[0]||'',H=c&&doc.h[c]||{},D=Object.keys(H).filter(k=>H[k][0]>0).sort(),t=today();
   const chips=`<div class="nrp-row" role="group" aria-label="Какие валюты нужны">${CUR.map(([k,n,s])=>`<button class="nrp-c ${on.includes(k)?'on':''}" data-cur="${k}" aria-pressed="${on.includes(k)}">${s} ${n}</button>`).join('')}</div>`;
   const cards=on.length?`<div class="nrp-k">${on.map(k=>{const x=last(k),m=x&&rate(k,plus(x.d,-30)),old=x&&Object.keys(doc.h[k]).some(d=>doc.h[k][d][0]>0&&d<=plus(x.d,-20));return`<button data-pick="${k}" class="${k===c?'on':''}" aria-pressed="${k===c}"><small>1 ${sign(k)}, сум</small><b>${x?rt(x.r):'—'}</b><span>${x?`${SRC[x.src]}, ${when(x.d)}`:'курса ещё нет'}</span>${old&&m?`<span>за месяц ${chg(x.r/m-1)}</span>`:''}</button>`}).join('')}</div>`:'<div class="nrp-empty">Нажмите валюту, в которой у вас есть цены, аренда или долги.</div>';
   const take=on.length?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c nfx-ok" data-take="1" ${wait?'disabled':''}>${wait?'Спрашиваем…':'Взять курс ЦБ'}</button><button class="nrp-c" data-new="1">Вписать самому</button><span class="nrp-note${st.bad?' nrp-neg':''}" style="margin:0;flex:1 1 240px" role="status">${st.msg}</span></div>`:'';
   const f=st.form,form=f?`<div class="nrp-card nfx-f"><div class="w"><b>Курс вручную</b></div><label>Валюта<select data-ff="c">${on.map(k=>`<option value="${k}" ${f.c===k?'selected':''}>${sign(k)} ${name(k)}</option>`).join('')}</select></label><label>Дата<input type="date" data-ff="d" value="${f.d}" max="${t}"></label><label>За 1 ${sign(f.c)}, сум<input data-ff="r" inputmode="decimal" value="${esc(f.r)}" placeholder="12 186,46"></label><div class="w"><span class="nrp-neg" style="flex:1 1 200px">${esc(f.err||'')}</span><button class="nrp-c" data-fx="1">Отмена</button><button class="nrp-c nfx-ok" data-fok="1">Сохранить</button></div></div>`:'';
   let chart='',tab='';if(c&&D.length){
    if(D.length>2){const a=[D[0],plus(t,-89)].sort()[1],P=[];for(let k=a;k<=t;k=plus(k,1)){const v=rate(c,k),d=dayOf(c,k);P.push({l:dm(k)+'.'+k.slice(0,4),s:dm(k),v,t:rt(v)+' сум',d:d===k?SRC[H[k][1]]:'курс за '+dm(d)})}const V=P.map(p=>p.v),s=scale2(Math.min(...V),Math.max(...V));chart=line(P,{title:`${name(c)}: сум за 1 ${sign(c)}`,sub:P.length>85?'последние 90 дней':'',lo:s.lo,top:s.top,step:s.s,fmt:v=>n0(v,s.s<1?2:0),w:el.clientWidth})}
    const L=D.slice().reverse(),M=st.all?L:L.slice(0,10);tab=`<div class="nrp-card"><table><thead><tr><th>Дата</th><th class="nr">Сум за 1 ${sign(c)}</th><th class="nr">Изменение</th><th>Откуда</th><th></th></tr></thead><tbody>${M.map(k=>{const i=L.indexOf(k),p=L[i+1]&&H[L[i+1]][0];return`<tr><td>${dm(k)}.${k.slice(0,4)}</td><td class="nr"><b>${rt(H[k][0])}</b></td><td class="nr">${p?chg(H[k][0]/p-1):''}</td><td>${SRC[H[k][1]]}</td><td class="nr">${H[k][1]==='me'?`<button class="nrp-c" data-del="${k}">${st.sure===k?'Точно удалить?':'Удалить'}</button>`:''}</td></tr>`}).join('')}</tbody></table></div>${L.length>10?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-all="1">${st.all?'Свернуть':`Вся история (${L.length})`}</button></div>`:''}`}
   const U=c&&opt.uses?opt.uses(c):[],uses=c?`<div class="nrp-card" style="padding:12px 14px;margin:14px 0"><b>Где считается по этому курсу</b>${U.length?U.map(([x,b],i)=>`<div style="display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:space-between;margin-top:8px"><span style="flex:1 1 220px">${esc(x)}</span>${b?`<button class="nrp-c" data-use="${i}">${esc(b)}</button>`:''}</div>`).join(''):'<p class="nrp-note" style="margin-top:6px">Пока нигде.</p>'}</div>`:'';
   paint(el,chips+cards+take+form+chart+tab+uses,c);tips(el)}
  const say=(m,bad)=>{st.msg=m;st.bad=!!bad;draw()};
  async function take(){wait=true;draw();const r=await ask();wait=false;if(!r)return say(`Не удалось узнать курс: нет интернета или сайт ЦБ не отвечает. Посмотрите на <a class="lnk" href="https://cbu.uz/ru/arkhiv-kursov-valyut/" target="_blank" rel="noopener">cbu.uz</a> и впишите сами.`,true);
   cloud.push(0);if(opt.changed)opt.changed();say(r.src==='cb'?`Официальный курс ЦБ ${when(r.d)} записан.`:`Сайт ЦБ не ответил этому компьютеру, поэтому взяли рыночный курс: он немного отличается. Точный есть на <a class="lnk" href="https://cbu.uz/ru/arkhiv-kursov-valyut/" target="_blank" rel="noopener">cbu.uz</a>, его можно вписать самому.`)}
  el.onclick=e=>{const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset;
   if(d.cur){const on=!list().includes(d.cur);use(d.cur,on);if(on)st.c=d.cur;cloud.push();draw();if(on&&!rate(d.cur))take();return}
   if(d.pick){st.c=d.pick;return draw()}if(d.take)return take();if(d.all){st.all=!st.all;return draw()}if(d.use){const u=opt.uses(st.c)[+d.use];if(u&&u[2])u[2]();return el.isConnected&&draw()}
   if(d.new){st.form={c:st.c,d:today(),r:'',err:''};draw();const i=el.querySelector('[data-ff="r"]');return i&&i.focus()}if(d.fx){st.form=null;return draw()}
   if(d.fok){const f=st.form,r=+String(f.r).replace(/[\s\u00a0]/g,'').replace(',','.');if(!(r>0)||r>=1e7){f.err='Впишите курс числом';return draw()}if(!isD(f.d)||f.d>today()){f.err='Проверьте дату';return draw()}const o=rate(f.c,f.d);if(o&&!f.ok&&(r>o*1.5||r<o/1.5)){f.err=`Это сильно отличается от курса ${rt(o)}. Если всё верно, нажмите «Сохранить» ещё раз.`;f.ok=1;return draw()}
    put(f.c,f.d,Math.round(r*1e4)/1e4);st.c=f.c;st.form=null;cloud.push();if(opt.changed)opt.changed();return say('Записано.')}
   if(d.del){if(st.sure!==d.del){st.sure=d.del;return draw()}st.sure='';put(st.c,d.del,0);cloud.push();if(opt.changed)opt.changed();return draw()}};
  el.oninput=e=>{const f=e.target.dataset.ff;if(f&&st.form){st.form[f]=e.target.value;st.form.ok=0;if(f==='c')draw()}};
  cloud.on=()=>el.isConnected&&!st.form&&draw();draw();
  (async()=>{const n=await cloud.take();if(n>0)cloud.push(0);if(await auto()){cloud.push(0);if(opt.changed)opt.changed();if(el.isConnected&&!st.form)draw()}})();return{draw}}
 return{ready,CUR,sign,name,list,usable,rate,last,avg,dayOf,fmt,rt,put,use,ask,auto,cloud,mount,norm,get doc(){return doc},set doc(d){doc=norm(d);keep()}}
})();
