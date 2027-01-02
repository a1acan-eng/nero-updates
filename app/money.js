/* Nero money book («Деньги»): profit and loss for any dates, cash flow, and the cash book of the drawer, the safe, the bank and money given out on account.
   The main kasa makes one file per month from its own records: 'mn2612-<data set>', here (IndexedDB) and in the cloud (build()). Nothing is typed twice:
   sales, expenses, cash put in and taken out, wages, counts at the end of a shift are all there already. What happens outside the kasa (safe → bank, the owner
   took money, the real balance of an account) is written in the Office or on the owner page and goes to the main kasa as event 'mon_op'.
   Caffelito Офис, the owner page and the kasa read the files (load()) and draw them (mount()).
   Accounts: k drawer, s safe, b bank (cards and QR), p on account with a person, o the owner's own pocket, '' outside.
   File: {v, m:'2612', at, cut, kasa, open: balances when the month began, close: at its end (or now), {k|s|b: [sum, 1 = known], p: {name: sum}},
    ops:[[time, kind, from, to, sum, item, note, by, shift, who, flag, id]],
    days:{'2026-12-25':{k: records, n: receipts, rev, disc, svc, rr: refunds, cost, cov: revenue with a known cost, fee, pay: wages by hours, bon: bonuses, op: extra pay minus deductions,
     wo: written off, ms: missing at counts, mo: found at counts}}}
   Kinds: sale (item = payment), fee, exp (item = category; flag 1 = goods for sale), pay (flag 2 = written as an expense), sup supplier, own the owner, mv between accounts, oth other,
    dif money that did not agree with the books, bal the real balance of an account. */
window.NMON=(()=>{
 const {esc,num,so,pc,sm,dash,change,key,noon,plus,span,ym,dm,dw,days,clock,hm,at,period,range,setPer,setDate,before,paint,table,sortBy,box,why,signIn,dayEnd,MON}=NREP.kit;
 const ACC={k:'Касса',s:'Сейф',b:'Банк и карты',p:'Под отчётом',o:'Владелец'},PAYOUT=/^(зарплат|аванс)/i;
 const T=0,Y=1,FROM=2,TO=3,SUM=4,ITEM=5,NOTE=6,BY=7,SH=8,WHO=9,FLAG=10,ID=11;
 const first=m=>'20'+m.slice(0,2)+'-'+m.slice(2)+'-01',next=m=>{const d=noon(first(m));return ym(key(new Date(d.getFullYear(),d.getMonth()+1,1,12)))},prevM=m=>ym(plus(first(m),-1));
 const start=(k,cut)=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,cut).getTime()};

 /* ---------- Balances ----------
    An account nobody has given a balance for counts from 0 and is not «known»; the first real balance (bal) makes it known. */
 const zero=()=>({k:[0,0],s:[0,0],b:[0,0],p:{}}),copy=B=>({k:[...B.k],s:[...B.s],b:[...B.b],p:{...B.p}});
 /* Applies one record. Returns the difference a real balance has shown, null for the first one. */
 function apply(B,r){const s=r[SUM];if(r[Y]==='bal'){const a=B[r[TO]];if(!a)return 0;const d=a[1]?s-a[0]:null;a[0]=s;a[1]=1;return d}
  const go=(c,v)=>{if(c==='p'){const n=r[WHO]||'—';B.p[n]=(B.p[n]||0)+v;if(!B.p[n])delete B.p[n]}else if(B[c]&&c!=='p')B[c][0]+=v};if(r[FROM])go(r[FROM],-s);if(r[TO])go(r[TO],s);return 0}
 const onAcc=B=>Object.values(B.p).reduce((a,v)=>a+v,0);

 /* ---------- Kasa: the file of one month ----------
    D: {m, cut, now, rules, prev: file of the month before, old: this month's file as it was, sales, expenses, cashops, shifts, shift: the open one, hr: payroll records, mon: records from outside,
     ps: file of the sales report, wages: Map(day → {pay, bon, op}), loss: Map(day → [written off, missing, found])} */
 function build(D){const a=first(D.m),t0=start(a,D.cut),t1=start(first(next(D.m)),D.cut),inM=t=>t>=t0&&t<t1,R=[],raw=new Map(),K=t=>NR.bdayKey(t,D.cut),fees=new Map();
  const seen=t=>raw.set(K(t),(raw.get(K(t))||0)+1),put=(t,y,from,to,sum,item='',note='',by='',sh=null,who='',f=0,id='',ord=5)=>{sum=Math.round(+sum||0);if(sum||y==='bal')R.push(Object.assign([Math.round(t),y,from,to,sum,item,String(note||'').slice(0,160),by||'',sh,who,f,id],{ord}))};
  const SH0=D.shifts.map(s=>({id:s.id,by:s.by,t0:s.t0,t1:s.t1,c0:+s.cash0||0,should:+s.should||0,cn:s.counted==null?null:+s.counted,leave:+s.leave||0,fix:s.fix||[]}));if(D.shift)SH0.push({id:D.shift.id,by:D.shift.by,t0:D.shift.t0,t1:null,c0:+D.shift.cash||0,fix:[]});SH0.sort((x,y)=>x.t0-y.t0);
  const by=new Map(SH0.map(s=>[s.id,s])),zto=(D.rules.cash.find(c=>c.d==='z')||{to:'s'}).to||'s';
  /* A record of a shift stands between its opening and its closing: wages and expenses typed into the shift report are written a moment after it. */
  const fit=(t,id)=>{const s=by.get(id);return !s?t:s.t1&&t>=s.t1?s.t1-1:s.t0&&t<=s.t0?s.t0+1:t};
  /* Sales: one record per day, shift and payment. */
  const G=new Map();D.sales.forEach(s=>{if(!inM(s.ts))return;const k=K(s.ts);(s.parts&&s.parts.length?s.parts:[{m:s.m||'—',a:s.total}]).forEach(p=>{const g=at(G,k+'|'+s.shift+'|'+p.m,()=>({t:0,k,sh:s.shift??null,m:p.m,a:0,f:0}));g.t=Math.max(g.t,s.ts);g.a+=+p.a||0;g.f+=NR.fee(D.rules,{parts:[p]})})});
  G.forEach(g=>{const t=fit(g.t,g.sh);put(t,'sale','',NR.typeOf(D.rules,g.m)==='cash'?'k':'b',g.a,g.m,'','',g.sh,'',0,'',3);if(Math.round(g.f)){put(t,'fee','b','',g.f,g.m,'','',g.sh,'',0,'',4);fees.set(g.k,(fees.get(g.k)||0)+Math.round(g.f))}});
  const off=new Set(D.expenses.filter(e=>e.rev&&e.id).map(e=>e.id));
  D.expenses.forEach(e=>{if(!inM(e.ts))return;seen(e.ts);if(off.has(e.id))return;const c=e.acc||(e.own?'o':'k'),pay=PAYOUT.test(e.cat||''),t=c==='k'?fit(e.ts,e.shift):e.ts;
   put(t,pay?'pay':'exp',c,'',e.amount,pay?'Зарплата':e.cat||'Другое',e.note,e.by,e.shift??null,c==='p'?e.who||'':'',pay?2:NR.goods(D.rules,e)?1:0,e.id||'');
   /* A wrong expense of a closed shift is taken back later: no money comes with it, the shift had just counted more than its books said. */
   if(e.rev&&c==='k'&&e.shift==null)put(t,'dif','k','',-e.amount,'Отменён ошибочный расход',e.note,e.by)});
  const op=new Map(D.hr.map(o=>[o.id,o]));
  D.cashops.forEach(c=>{if(!inM(c.ts))return;seen(c.ts);const out=c.type==='out',t=fit(c.ts,c.shift);
   if(c.k==='pay'){const o=op.get(c.op);return put(t,'pay','k','',out?c.a:-c.a,o?o.t:'Зарплата',out?o?o.note:c.note:'вернул выплату',c.by,c.shift,o?o.n:'',0,'')}
   const acc=c.acc??'s',y=acc==='o'?'own':acc==='sup'?'sup':acc===''?'oth':'mv',x=acc==='sup'?'':acc;put(t,y,out?'k':x,out?x:'k',c.a,c.tn||(out?'Изъятие':'Внесение'),c.note,c.by,c.shift,c.who||'')});
  D.hr.forEach(o=>{if(o.k!=='pay')return;const c={safe:'s',card:'b',z:'k'}[o.src];if(!c)return;let t=o.ts||o.d;if(c!=='k'&&K(t)!==key(o.d))t=o.d;if(!inM(t))return;seen(t);if(o.del)return;
   const s=c==='k'?SH0.find(s=>s.t1&&Math.abs(s.t1-t)<60000):null;put(s?s.t1-1:t,'pay',c,'',o.s,o.t,o.note,o.by,s?s.id:null,o.n,0,'')});
  D.mon.forEach(o=>{if(!inM(o.t))return;seen(o.t);if(!o.del)put(o.t,o.y,o.from||'',o.to||'',o.s,o.item||'',o.n,o.by,null,'',0,o.id)});
  /* Shifts: what was in the drawer at the start, what the count has shown, what was handed over. */
  SH0.forEach((s,i)=>{const L=SH0[i-1];
   if(inM(s.t0)){seen(s.t0);if(!L)put(s.t0,'bal','','k',s.c0,'Начало учёта','смена №'+s.id,s.by,s.id,'',0,'',0);
    else if(L.leave>0)put(s.t0,'dif','','k',s.c0-L.leave,'Между сменами',`смена №${L.id} оставила ${sm(L.leave)}, новая начала с ${sm(s.c0)}`,s.by,s.id,'',0,'',0);
    else put(s.t0,'mv',zto==='o'?'o':zto,'k',s.c0,'Размен на начало смены','',s.by,s.id,'',0,'',0)}
   if(s.t1&&inM(s.t1)){seen(s.t1);const d=s.cn==null?0:s.cn-s.should;put(s.t1,'dif','','k',d,'Расхождение смены',`должно ${sm(s.should)}, посчитано ${sm(s.cn||0)}`,s.by,s.id,'',0,'',8);
    const z=(s.cn==null?s.should:s.cn)-s.leave,y=zto==='o'?'own':'mv';if(z<0)put(s.t1,y,zto,'k',-z,'Добавили на размен','в кассе было меньше, чем оставили',s.by,s.id,'',0,'',9);else put(s.t1,y,'k',zto,z,'Сдано после смены','',s.by,s.id,'',0,'',9)}
   s.fix.forEach(f=>{if(!inM(f.ts))return;seen(f.ts);put(f.ts,'dif','',zto==='o'?'s':zto,f.a,'Исправление смены',f.why,f.by,s.id)})});
  R.sort((x,y)=>x[T]-y[T]||x.ord-y.ord);
  /* The first file: the drawer holds what the shift before this month left in it, or what a shift that ran into the month had made of its start money by then. */
  const begin=()=>{const o=zero(),s=SH0.filter(s=>s.t0<t0).at(-1);if(!s)return o;if(s.t1&&s.t1<t0){o.k=[s.leave,1];return o}
   const sum=(L,f)=>L.reduce((a,x)=>x.shift===s.id&&x.ts<t0?a+f(x):a,0);
   o.k=[Math.round(s.c0+sum(D.sales,x=>(x.parts&&x.parts.length?x.parts:[{m:x.m,a:x.total}]).reduce((a,p)=>NR.typeOf(D.rules,p.m)==='cash'?a+(+p.a||0):a,0))+sum(D.cashops,c=>c.type==='in'?c.a:-c.a)-sum(D.expenses,e=>e.amount)),1];return o};
  const d={v:1,m:D.m,cut:D.cut,open:D.prev?copy(D.prev.close):begin(),ops:R.map(r=>[...r]),days:{}},P=D.ps&&D.ps.days||{},today=K(D.now);
  for(let k=a;k<first(next(D.m))&&k<=today;k=plus(k,1)){const x=P[k],w=D.wages.get(k),l=D.loss.get(k),n=(raw.get(k)||0)+(x?x.k:0);if(!n&&!w&&!l)continue;const r=Math.round,o=d.days[k]={k:n,n:x?x.n:0,rev:x?r(x.rev):0};
   const add=(f,v)=>{v=r(v||0);if(v)o[f]=v};if(x){add('disc',x.disc);add('svc',x.svc);add('rr',x.rr);add('cost',(x.p||[]).reduce((s,p)=>s+p[3],0));add('cov',(x.p||[]).reduce((s,p)=>s+(p[1]?p[2]*Math.min(1,p[4]/p[1]):0),0)+(x.svc||0))}
   add('fee',fees.get(k));if(w){add('pay',w.pay);add('bon',w.bon);add('op',w.op)}if(l){add('wo',l[0]);add('ms',l[1]);add('mo',l[2])}}
  /* A computer without its whole archive never spoils a day that was already written from more records. */
  if(D.old&&D.old.days&&D.old.cut!==D.cut){                                                          // another hour of the day's end: other days, so all or nothing
   const n=o=>Object.values(o.days).reduce((s,x)=>s+(x.k||0),0);if(n(d)<n(D.old)*.9-20)return D.old}
  else if(D.old&&D.old.days){const keep=new Set(Object.keys(D.old.days).filter(k=>(D.old.days[k].k||0)>(d.days[k]?d.days[k].k:0)));
   if(keep.size){keep.forEach(k=>d.days[k]=D.old.days[k]);d.ops=d.ops.filter(r=>!keep.has(K(r[T]))).concat(D.old.ops.filter(r=>keep.has(K(r[T])))).sort((x,y)=>x[T]-y[T])}}
  const B=copy(d.open);d.ops.forEach(r=>apply(B,r));d.close=B;return d}

 /* ---------- Office, owner, kasa: reading ---------- */
 const load=async(a,b)=>window.NC&&NC.place?NREP.load(a,b,'mn'):local(a,b);
 async function local(a,b){let S=null;try{S=JSON.parse(localStorage.getItem('cfl-pos')||'null')}catch(e){}if(!S||!window.NST)return{docs:[],any:false,at:0,first:''};return{...await files(S.sid,a,b),local:true}}
 async function files(sid,a,b){const M=[];for(let m=ym(a);m<=ym(b);m=next(m))M.push(m);const docs=(await Promise.all(M.map(m=>NST.kvGet('mn:'+sid+':'+m)))).filter(Boolean);return{docs,any:docs.length>0,at:docs.reduce((x,d)=>Math.max(x,d.at||0),0),first:''}}
 /* Records written on this page that the kasa has not taken in yet. */
 const QK='nero-mon-q',queue={all(){try{return JSON.parse(localStorage.getItem(QK)||'[]')||[]}catch(e){return[]}},keep(L){try{localStorage.setItem(QK,JSON.stringify(L))}catch(e){}},
  add(o){this.keep(this.all().concat(o));NC.queue('mon_op',o,o.at,o.id+(o.del?'-x':''));NC.flush()},
  /* What stands in the files is no longer waiting; what the kasa could not use disappears after three days. */
  left(docs){const have=new Set(docs.flatMap(d=>d.ops.map(r=>r[ID])).filter(Boolean)),L=this.all().filter(o=>Date.now()-o.at<3*864e5&&(o.del?have.has(o.id)||this.all().some(x=>x.id===o.id&&!x.del):!have.has(o.id)));this.keep(L);return L}};

 /* Everything between two days, with the balances before and after. One data set per day counts (a shop whose main kasa changed has two). The balances at the start are
    those of the kasa whose records count first: the other one had not begun yet. */
 function walk(all,a,b,cut,wait=[]){const t0=d=>Object.keys(d.days).filter(k=>d.days[k].k).sort()[0]||'~',by=(x,y)=>x<y?-1:x>y?1:0,docs=NREP.uniq(all).sort((x,y)=>by(x.m,y.m)||by(t0(x),t0(y))||(y.at||0)-(x.at||0)),K=t=>NR.bdayKey(t,cut),R=[],gone=new Set(wait.filter(o=>o.del).map(o=>o.id));
  docs.forEach(d=>d.ops.forEach(r=>{const k=K(r[T]);if(d.days[k]&&!gone.has(r[ID]))R.push([k,r])}));
  wait.forEach(o=>{if(!o.del&&!gone.has(o.id))R.push([K(o.t),Object.assign([o.t,o.y,o.from||'',o.to||'',o.s,o.item||'',o.n||'',o.by||'',null,'',0,o.id],{wait:true})])});R.sort((x,y)=>x[1][T]-y[1][T]);
  const f=docs[0],B=f?copy(f.open):zero(),L=[],off={};let open=null;
  /* The first real balance of an account also says what was there before it. */
  R.forEach(([k,r])=>{if(k>b)return;if(k>=a&&!open)open=copy(B);const c=r[TO],was=r[Y]==='bal'&&B[c]&&!B[c][1]?B[c][0]:null,dif=apply(B,r);if(was!=null){const o=r[SUM]-was;off[c]=o;L.forEach(x=>{x.B[c][0]+=o;x.B[c][1]=1});if(open){open[c][0]+=o;open[c][1]=1}}
   if(k>=a)L.push({k,t:r[T],y:r[Y],from:r[FROM],to:r[TO],s:r[SUM],item:r[ITEM],note:r[NOTE],by:r[BY],sh:r[SH],who:r[WHO],f:r[FLAG],id:r[ID],wait:!!r.wait,dif:r[Y]==='bal'?dif:0,B:copy(B)})});
  return{open:open||copy(B),close:copy(B),L,docs}}

 /* ---------- Profit and loss ----------
    Goods bought from the drawer are not an expense: they stand in the cost of what was sold. Only while most cost prices are unknown they count here. */
 function profit(docs,a,b,cut){const r={n:0,rev:0,disc:0,rr:0,svc:0,cost:0,cov:0,fee:0,pay:0,bon:0,op:0,wo:0,ms:0,mo:0,dif:0,paid:0,buy:0,cats:new Map(),d:0,sold:0},G=new Map(),U=NREP.uniq(docs);
  U.forEach(d=>{Object.entries(d.days).forEach(([k,x])=>{if(k<a||k>b)return;r.d++;if(x.n)r.sold++;for(const f in x)if(f in r&&typeof r[f]==='number')r[f]+=x[f]});
   d.ops.forEach(o=>{const k=NR.bdayKey(o[T],cut);if(k<a||k>b||!d.days[k])return;const y=o[Y],s=o[SUM];if(y==='exp')at(o[FLAG]===1?G:r.cats,o[ITEM],()=>[0])[0]+=s;else if(y==='pay'&&o[FLAG]===2)r.paid+=s;else if(y==='sup')at(G,'Оплата поставщикам',()=>[0])[0]+=o[FROM]?s:-s;else if(y==='dif')r.dif+=o[TO]?s:-s})});
  r.cv=r.rev>0?Math.max(0,Math.min(1,r.cov/r.rev)):1;G.forEach((v,k)=>{r.buy+=v[0];if(r.cv<.5)at(r.cats,k,()=>[0])[0]+=v[0]});if(r.cv<.5)r.buy=0;
  /* Wages paid as an expense are the same money as the wages earned by the hours: the larger of the two counts. */
  return total(r)}
 function total(r){r.sal=Math.max(r.paid,r.pay+r.op);r.ex=[...r.cats.values()].reduce((s,v)=>s+v[0],0);r.stk=r.mo-r.ms;r.gross=r.rev-r.cost;r.net=r.gross-r.wo+r.stk-r.sal-r.bon-r.ex-r.fee+r.dif;return r}
 /* One line for the journal. */
 const text=o=>{const a=c=>ACC[c]||'';return o.y==='bal'?`остаток по факту: ${a(o.to)}`:o.y==='exp'?`${o.item} (${a(o.from)})`:`${o.item}${o.from||o.to?': '+[a(o.from)||'извне',a(o.to)||'наружу'].join(' → '):''}`};
 /* Columns of a period. */
 const PARTS={'':'Итог',m:'По месяцам',w:'По неделям',d:'По дням'};
 function split(by,a,b){const R=[];if(!by)return R;for(let k=a;k<=b;){let e=by==='d'?k:by==='w'?plus(k,6-(noon(k).getDay()+6)%7):plus(first(next(ym(k))),-1);if(e>b)e=b;R.push({a:k,b:e,n:by==='d'?dw(k):by==='m'?MON[k.slice(5,7)-1]+' '+k.slice(0,4):k===e?dm(k):`${dm(k)}–${dm(e)}`});k=plus(e,1)}return R}

 /* ---------- Cash flow ----------
    Rows: what money came from and went to; cells: accounts, or the parts of the period. */
 const GRP={in:'Поступления',out:'Выплаты',dif:'Расхождения и сверки',mv:'Между своими счетами'};
 function flow(L){const R=new Map(),add=(g,n,acc,k,v)=>{if(!v)return;const r=at(R,g+'|'+n,()=>({g,n,acc:{},day:new Map(),t:0}));r.acc[acc]=(r.acc[acc]||0)+v;r.day.set(k,(r.day.get(k)||0)+v);r.t+=v};
  L.forEach(o=>{const {k,s,from:f,to:t}=o;switch(o.y){
   case'sale':return add('in','Продажи: '+o.item,t,k,s);case'fee':return add('out','Комиссия: '+o.item,f,k,-s);
   case'dif':return add('dif',o.item,t||f,k,t?s:-s);case'bal':return void(o.dif&&add('dif','Сверка остатка',t,k,o.dif));
   case'pay':if(f==='o')add('in','Владелец заплатил сам','o',k,s);return add('out',o.item==='Аванс'?'Авансы':'Зарплата',f,k,-s);
   case'exp':if(f==='o')add('in','Владелец заплатил сам','o',k,s);return add('out',o.f===1?'Закупка товара':o.item,f,k,-s);
   case'own':return f&&f!=='o'?add('out','Забрал владелец',f,k,-s):add('in','Деньги владельца',t,k,s);
   case'sup':if(f==='o')add('in','Владелец заплатил сам','o',k,s);return f?add('out','Поставщикам',f,k,-s):add('in','Возврат от поставщика',t,k,s);
   case'oth':return f?add('out',o.item||'Другая выплата',f,k,-s):add('in',o.item||'Другое поступление',t,k,s);
   default:if(f==='o')return add('in','Деньги владельца',t,k,s);add('mv',o.item||'Перевод',f,k,-s);add('mv',o.item||'Перевод',t,k,s)}});
  return[...R.values()]}

 /* ---------- Screen ---------- */
 const TABS=[['pl','Прибыль'],['cf','Движение денег'],['book','Кассовая книга']];
 const NAME={sale:'Продажи',fee:'Комиссия',exp:'Расход',pay:'Выплата',sup:'Поставщику',own:'Владелец',mv:'Перевод',oth:'Прочее',dif:'Расхождение',bal:'Сверка'};
 /* What can be written outside the kasa: [name, from, to, needs a note]. The drawer is not here: its money is moved on the kasa itself, in an open shift. */
 const FORM={mv:['Перевод между счетами',1,1,0],exp:['Расход',1,0,0],sup:['Оплата поставщику',1,0,1],inn:['Владелец внёс',0,1,0],own:['Владелец забрал',1,0,0],in:['Другое поступление',0,1,1],out:['Другая выплата',1,0,1],bal:['Сверить остаток',0,1,0]};
 const uid=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 const val=(v,red,z='<span class="z">·</span>')=>v?red&&v<0?`<span class="nrp-neg">${sm(v)}</span>`:sm(v):z;
 let styled=false;const css='.nmn tr.b td{font-weight:700}.nmn tr.g td{border-right:0!important;font-size:12.5px;color:var(--mute);padding-top:14px;padding-bottom:4px}.nmn tr.s td:first-child{padding-left:22px}.nmn .z{color:var(--mute);opacity:.6}.nmn td small{display:block;font-size:12.5px;color:var(--mute);font-weight:400}.nmn-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px 12px;padding:14px;margin:0 0 14px}.nmn-f label{display:block;font-size:13px;color:var(--mute);margin:0}.nmn-f label>*{display:block;width:100%!important;margin-top:5px;box-sizing:border-box}.nmn-f label>span{display:flex;gap:6px}.nmn-f label>span input{flex:1 1 90px;min-width:0;width:auto}.nmn-f label>span select{flex:0 0 74px;width:74px}.nmn-f .l{grid-column:span 2}@container nrp (max-width:420px){.nmn-f .l{grid-column:auto}}.nmn-f .w{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nmn-f .w b{flex:1 1 100%}.nmn-a{margin-left:auto;display:flex;flex-wrap:wrap;gap:8px}.nrp .nmn-p{border-color:var(--acc);font-weight:700}.nrp .nmn-ok{background:var(--acc);border-color:var(--acc);color:#0b0b0c;font-weight:700}';

 /* opt: state, tab, cut, load(a, b), login, file: false = no Excel, on(tab), none: text when the kasa sends nothing,
    add(record) → write or cancel ({id, del:1}) a record outside the kasa, cats(): names of expense categories for it, wait() → records that are still on their way, by: name for new records, shut(): last day of a closed month (close.js). */
 function mount(root,opt={}){if(!styled){styled=true;const s=document.createElement('style');s.textContent=css;document.head.appendChild(s)}
  const el=box(root),st=Object.assign(opt.state||{},{per:'m0',a:'',b:'',tab:'pl',by:'',cols:'acc',acc:'k',q:'',sort:'',dir:-1,open:'',sure:'',form:null,lim:200,...(opt.state||{})});
  if(opt.tab&&opt.tab!==st.tab)Object.assign(st,{tab:opt.tab,sort:'',open:'',q:'',lim:200});
  let L=st.data||null,busy=false,err='',seq=0;if(window.NFX&&window.NC&&NC.place)NFX.ready().then(x=>x&&el.isConnected&&!st.form&&draw());const cut=()=>L&&L.docs.length&&L.docs.at(-1).cut!=null?L.docs.at(-1).cut:dayEnd(opt),today=()=>NR.bdayKey(Date.now(),cut()),shut=()=>opt.shut&&opt.shut()||'',day1=()=>[first(prevM(ym(today()))),shut()?plus(shut(),1):''].sort()[1];
  async function get(force){const [a,b]=range(st,today()),p=before(st,a,b,today()),lo=p&&p.pa<a?p.pa:a;if(!force&&L&&L.lo<=lo&&L.hi>=b&&Date.now()-L.got<60000)return draw();
   const my=++seq;busy=true;err='';draw();try{const r=await(opt.load||load)(lo,b);if(my!==seq)return;L=st.data={...r,lo,hi:b,got:Date.now()}}catch(e){if(my!==seq)return;err=why(e)}busy=false;draw()}
  const card=(t,v,s,c='')=>`<div><small>${t}</small><b${c?` class="${c}"`:''}>${v}</b>${s?`<span>${s}</span>`:''}</div>`;
  const chips=(f,cur,list,x='')=>`<div class="nrp-row" role="group">${list.map(([k,n])=>`<button class="nrp-c ${cur===k?'on':''}" data-set="${f}" data-v="${k}" aria-pressed="${cur===k}">${n}</button>`).join('')}${x}</div>`,
   acts=()=>opt.add&&!st.form?'<span class="nmn-a"><button class="nrp-c nmn-p" data-new="mv">+ Добавить запись</button><button class="nrp-c" data-new="bal">Сверить остаток</button></span>':'';
  const inP=(docs,a,b)=>docs.filter(d=>d.m>=ym(a)&&d.m<=ym(b));
  /* rows: [label, values…, {b: bold, g: heading, s: indented, note}] → table and Excel. */
  function grid(name,head,rows,pcs=[]){st.out={name,head,pcs,rows:rows.map(r=>[String(r[0]),...(r.at(-1).g?[]:r.slice(1,-1)).map(v=>typeof v==='number'?pcs.length&&Math.abs(v)<10&&v%1?Math.round(v*1000)/1000:Math.round(v):v??null)])};
   return`<div class="nrp-card nrp-own nmn"><table><thead><tr>${head.map((h,i)=>`<th${i?' class="nr"':''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>{const o=r.at(-1),v=r.slice(1,-1);return o.g?`<tr class="g"><td colspan="${head.length}">${esc(r[0])}</td></tr>`:`<tr class="${o.b?'b ':''}${o.s?'s':''}"><td>${esc(r[0])}${o.note?`<small>${o.note}</small>`:''}</td>${v.map((x,i)=>`<td class="nr">${o.t&&o.t[i]!=null?o.t[i]:pcs[i+1]?x==null?'':pc(x,1):x==null?'<span class="z">—</span>':val(x,!o.cost)}</td>`).join('')}</tr>`}).join('')}</tbody></table></div>`}
  const V={
   pl(D,E){const {a,b}=E,P=before(st,a,b,E.t),r=profit(inP(D,a,b),a,b,cut()),C=split(st.by,a,b),max={d:62,w:40,m:36}[st.by]||0;
    if(!r.d)return'<div class="nrp-empty">За эти дни записей нет.</div>';
    /* In another currency: every column by the middle rate of its own days (rates.js). */
    const cs=window.NFX?NFX.usable():[],fc=cs.includes(st.cur)?st.cur:'',$=(x,p,q)=>(x&&(x.$=fc?1/NFX.avg(fc,p,q):1),x),S=v=>fc?NFX.fmt(v*r.$,fc):so(v),S1=v=>fc?S(v):sm(v);$(r,a,b);
    const Q=C.length?C.slice(-max).map(c=>$(profit(inP(D,c.a,c.b),c.a,c.b,cut()),c.a,c.b)):null,p0=!Q&&P?$(profit(inP(D,P.pa,P.pb),P.pa,P.pb,cut()),P.pa,P.pb):null,p1=p0&&(P.b===b?r:$(profit(inP(D,a,P.b),a,P.b,cut()),a,P.b)),old=p0&&p0.sold&&p0.sold>=p1.sold*.8?p0:null;
    const cats=[...r.cats].filter(x=>x[1][0]).sort((x,y)=>y[1][0]-x[1][0]).map(x=>x[0]),cv=x=>n=>(x.cats.get(n)||[0])[0];
    const row=(n,g,o={})=>{const f=x=>g(x)*x.$,v=f(r);if(Q)return[n,v,...Q.map(f),o];const w=old&&f(old),z=old&&f(p1),turn=w&&z&&w<0!==z<0,d=!old?null:turn?z>w?1:-1:w?z/w-1:z?Infinity:null,t=turn?`<span${z<w&&!o.cost?' class="nrp-neg"':''}>${z>w?'▲ +':'▼ −'}${sm(Math.abs(z-w))}</span>`:o.cost?change(d).replace('nrp-neg',''):change(d);return[n,v,r.rev?v/(r.rev*r.$):null,...(old?[w,turn?null:d]:[]),{...o,t:[null,null,null,old?t:undefined]}]},neg=f=>x=>-f(x)||0;
    const rows=[row('Выручка',x=>x.rev,{b:1,note:[`чеков: ${num(r.n)}`,r.disc?'скидки '+S1(r.disc)+' уже вычтены':'',r.rr?'возвраты '+S1(r.rr)+' тоже':''].filter(Boolean).join(', ')}),row('Себестоимость проданного',neg(x=>x.cost),{cost:1,note:r.cv<.995?`известна для ${pc(r.cv)} выручки`:''}),row('Валовая прибыль',x=>x.gross,{b:1}),
     ...(r.wo?[row('Списано со склада',neg(x=>x.wo),{cost:1})]:[]),...(r.ms||r.mo?[row(r.stk<0?'Недостача на складе':'Излишки на складе',x=>x.stk,{cost:1,note:r.ms&&r.mo?`не хватило ${S1(r.ms)}, лишнего ${S1(r.mo)}`:''})]:[]),row('Зарплата',neg(x=>x.sal),{cost:1}),...(r.bon?[row('Бонусы за продажи',neg(x=>x.bon),{cost:1})]:[]),
     ...cats.map(n=>row(n,neg(x=>cv(x)(n)),{cost:1})),...(r.fee?[row('Комиссия банков',neg(x=>x.fee),{cost:1})]:[]),...(r.dif?[row(r.dif<0?'Недостача в кассе':'Лишние деньги в кассе',x=>x.dif,{cost:1})]:[]),row('Чистая прибыль',x=>x.net,{b:1})];
    const head=['Статья',fc?'Сумма, '+NFX.sign(fc):'Сумма',...(Q?C.slice(-max).map(c=>c.n):['От выручки',...(old?['Раньше','Изменение']:[])])];
    return`<div class="nrp-k">${card('Чистая прибыль',S(r.net),r.rev?pc(r.net/r.rev,1)+' выручки':'',r.net<0?'nrp-neg':'')}${card('Выручка',S(r.rev),`чеков: ${num(r.n)}`)}${card('Валовая прибыль',S(r.gross),r.rev?'товар: '+pc(r.cost/r.rev)+' выручки':'')}${card('Зарплата и бонусы',S(r.sal+r.bon),r.rev?pc((r.sal+r.bon)/r.rev,1)+' выручки':'')}${card('Расходы',S(r.ex+r.fee),r.ex&&cats.length?esc(cats[0])+' больше всего':'')}</div>
     ${r.cv<.95?`<p class="nrp-note nrp-neg">${r.cv<.01?'Себестоимость не посчитана: прибыль показана больше настоящей.':`Себестоимость известна для ${pc(r.cv)} выручки: настоящая прибыль меньше.`} В Офисе проверьте цены ингредиентов.</p>`:''}
     ${chips('by',st.by,Object.entries(PARTS).filter(([k])=>k!=='m'||ym(a)!==ym(b)),cs.length?`<span class="nmn-a" role="group" aria-label="Валюта">${['',...cs].map(c=>`<button class="nrp-c ${fc===c?'on':''}" data-set="cur" data-v="${c}" aria-pressed="${fc===c}">${NFX.sign(c)}</button>`).join('')}</span>`:'')}${grid('Прибыль и убытки'+(fc?' '+fc:''),head,rows,Q?[]:[0,0,1,0,1])}
     <p class="nrp-note">${fc?`Пересчитано по среднему курсу за эти дни: 1 ${NFX.sign(fc)} = ${NFX.rt(NFX.avg(fc,a,b))} сум. `:''}${old?`«Раньше» и «Изменение»: ${P.l}${P.b<b?', сегодняшний день не сравнивается':''}. `:''}${r.buy?`Закупка товара на ${S(r.buy)} здесь не вычтена второй раз: она уже в себестоимости проданного. `:''}Зарплата: заработанная за эти дни, а не выданная; часть месячного оклада за каждый день. Аренду и другое, что платят не из кассы, записывают ${opt.add?'в «Кассовой книге» кнопкой «Добавить запись»':'в Офисе или на странице владельца'}.</p>`},
   cf(D,E){const {a,b}=E,W=walk(D,a,b,cut(),E.wait),F=flow(W.L),byA=st.cols==='acc'||!st.cols,C=byA?[]:split(st.cols,a,b).slice(-62),used=['k','s','b','p','o'].filter(c=>c!=='o'?c!=='p'||onAcc(W.open)||onAcc(W.close)||F.some(r=>r.acc.p):F.some(r=>r.acc.o)),bal=(B,c)=>c==='p'?onAcc(B):c==='o'?0:B[c][0],known=(B,c)=>c==='p'||c==='o'||B[c][1];
    const sumD=(r,c)=>{let s=0;r.day.forEach((v,k)=>{if(k>=c.a&&k<=c.b)s+=v});return s},cells=r=>byA?used.map(c=>r.acc[c]||0):C.map(c=>sumD(r,c)),all=used.filter(c=>c!=='o'),allK=all.every(c=>known(W.open,c)),part=(g,n)=>{const L=F.filter(r=>r.g===g).sort((x,y)=>Math.abs(y.t)-Math.abs(x.t));const cost=g==='dif'?0:1;return L.length?[[GRP[g],{g:1}],...L.map(r=>[r.n,...cells(r),r.t,{s:1,cost}]),...(n?[[n,...cells({acc:L.reduce((o,r)=>(Object.entries(r.acc).forEach(([c,v])=>o[c]=(o[c]||0)+v),o),{}),day:L.reduce((m,r)=>(r.day.forEach((v,k)=>m.set(k,(m.get(k)||0)+v)),m),new Map())}),L.reduce((s,r)=>s+r.t,0),{b:1,cost}]]:[])]:[]};
    /* Balances at the edges of every part of the period. */
    const edge=C.map(c=>{const x=W.L.filter(o=>o.k<c.a).at(-1),y=W.L.filter(o=>o.k<=c.b).at(-1),t=B=>all.reduce((s,i)=>s+bal(B,i),0);return[t(x?x.B:W.open),t(y?y.B:W.open)]});
    const line=(n,B,i)=>[n,...(byA?used.map(c=>c==='o'?null:known(B,c)?bal(B,c):null):edge.map(e=>allK?e[i]:null)),allK||all.every(c=>known(B,c))?all.reduce((s,c)=>s+bal(B,c),0):null,{b:1}],mv=byA?part('mv'):[];
    const diff=byA?used.map(c=>F.reduce((s,r)=>s+(r.acc[c]||0),0)):C.map(c=>F.filter(r=>r.g!=='mv').reduce((s,r)=>s+sumD(r,c),0)),T0=F.filter(r=>r.g!=='mv').reduce((s,r)=>s+r.t,0);
    if(!W.docs.length||!W.L.length)return money(W)+`<div class="nrp-row">${acts()}</div><div class="nrp-empty">За эти дни деньги не двигались.</div>`;
    return money(W)+chips('cols',byA?'acc':st.cols,[['acc','По счетам'],...Object.entries(PARTS).filter(([k])=>k&&(k!=='m'||ym(a)!==ym(b)))],acts())+grid('Движение денег',['Статья',...(byA?used.map(c=>c==='o'?'Владелец сам':ACC[c]):C.map(c=>c.n)),'Всего'],[line('Остаток на начало',W.open,0),...part('in','Всего поступило'),...part('out','Всего выплачено'),...part('dif'),...mv,['Изменение за период',...diff,T0,{b:1}],line('Остаток на конец',W.close,1)])
     +`<p class="nrp-note">Здесь деньги считаются в тот день, когда они пришли или ушли, поэтому итог не равен прибыли. ${used.includes('o')?'«Владелец сам»: заплачено не из денег заведения, на остатки не влияет. ':''}${all.some(c=>!known(W.close,c))?'Прочерк: остаток счёта ещё никто не указал'+(opt.add?', нажмите «Сверить остаток»':'')+'.':''}</p>`},
   book(D,E){const {a,b}=E,W=walk(D,a,b,cut(),E.wait),c=st.acc,all=c==='all',mine=o=>all||o.from===c||o.to===c,eff=o=>all?(o.from&&o.from!=='o'?-o.s:0)+(o.to&&o.to!=='o'?o.s:0):o.y==='bal'?0:(o.to===c?o.s:0)-(o.from===c?o.s:0),bal=B=>all?['k','s','b'].reduce((s,x)=>s+B[x][0],0)+onAcc(B):c==='p'?onAcc(B):B[c][0],kn=B=>all?['k','s','b'].every(x=>B[x][1]):c==='p'||B[c][1];
    const hit=o=>!st.q||[o.item,o.note,o.by,o.who,NAME[o.y],o.sh?'№'+o.sh:'',String(Math.abs(o.s))].join(' ').toLowerCase().includes(st.q.trim().toLowerCase()),X=W.L.filter(mine),rows=X.filter(hit),plusS=X.reduce((s,o)=>s+(o.y==='bal'?Math.max(0,o.dif||0):Math.max(0,eff(o))),0),minus=X.reduce((s,o)=>s+(o.y==='bal'?Math.min(0,o.dif||0):Math.min(0,eff(o))),0);
    const ttl=o=>o.y==='sale'?'Продажи: '+o.item:o.y==='fee'?'Комиссия: '+o.item:o.y==='pay'?`${o.item}${o.who?': '+o.who:''}`:o.y==='bal'?o.item||'Остаток по факту':o.item||NAME[o.y],sub=o=>[o.sh?'смена №'+o.sh:'',o.y!=='pay'&&o.who?o.who:'',o.note,all||o.y==='mv'?`${ACC[o.from]||'извне'} → ${ACC[o.to]||'наружу'}`:''].filter(Boolean).join(' · ');
    const people=Object.entries(W.close.p);
    return money(W)+chips('acc',c,[['k',ACC.k],['s',ACC.s],['b',ACC.b],...(people.length||W.L.some(o=>o.from==='p'||o.to==='p')?[['p',ACC.p]]:[]),['all','Все счета']],acts())
     +(c==='p'&&people.length?`<p class="nrp-note" style="margin:0 0 12px">Сейчас на руках: ${people.map(([n,v])=>`${esc(n)} ${so(v)}`).join(', ')}.</p>`:'')
     +`<div class="nrp-k">${card('На начало',kn(W.open)?so(bal(W.open)):'—')}${card('Пришло',so(plusS))}${card('Ушло',so(-minus))}${card('На конец',kn(W.close)?so(bal(W.close)):'—',kn(W.close)?'':'остаток не указан',kn(W.close)&&bal(W.close)<0?'nrp-neg':'')}</div>`
     +`<div class="nrp-row"><input type="search" data-f="q" placeholder="Поиск: статья, сумма, имя" aria-label="Поиск" value="${esc(st.q)}"></div>`
     +table(st,[{h:'Когда',d:'down',o:o=>W.L.indexOf(o),v:o=>clock(o.t),t:o=>`<span style="white-space:nowrap">${a===b?hm(o.t):dm(o.k)+' '+hm(o.t)}</span>`},{h:'Что',v:ttl,t:o=>`<b>${esc(ttl(o))}</b>${o.wait?' <span class="nrp-tag">отправляется на кассу</span>':''}${o.y==='dif'?' <span class="nrp-tag bad">расхождение</span>':''}<span class="nrp-s">${esc(sub(o))}</span>`},{h:'Заметка',e:1,v:sub},
       {h:'Приход',r:1,v:o=>o.y==='bal'?o.dif>0?o.dif:null:eff(o)>0?eff(o):null,t:o=>{const v=o.y==='bal'?o.dif:eff(o);return v>0?sm(v):all&&!v&&o.y==='mv'?`<span class="z">${sm(o.s)}</span>`:''}},{h:'Расход',r:1,v:o=>o.y==='bal'?o.dif<0?-o.dif:null:eff(o)<0?-eff(o):null,t:o=>{const v=o.y==='bal'?o.dif:eff(o);return v<0?sm(-v):''}},
       {h:'Остаток',r:1,v:o=>kn(o.B)?Math.round(bal(o.B)):null,t:o=>kn(o.B)?`<span${bal(o.B)<0?' class="nrp-neg"':''}>${sm(bal(o.B))}</span>`:'<span class="z">—</span>'},{h:'Кто',w:1,v:o=>o.by||''}],rows,'Кассовая книга '+(all?'все счета':ACC[c]),null,'nmn',st.lim,
       {id:o=>o.id||o.t+o.y+o.item+o.s,html:o=>`<table><tr><td>${new Date(o.t).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</td><td class="nr">${ACC[o.from]||'извне'} → ${ACC[o.to]||'наружу'}</td><td class="nr"><b>${so(o.s)}</b></td></tr>${o.note?`<tr><td colspan="3">${esc(o.note)}</td></tr>`:''}${o.by||o.sh?`<tr><td colspan="3">${[o.by?'записал '+esc(o.by):'',o.sh?'смена №'+o.sh:''].filter(Boolean).join(', ')}</td></tr>`:''}</table>${opt.add&&/^m/.test(o.id)&&!o.wait&&o.k<=shut()?'<p class="nrp-note">Месяц закрыт: исправление запишите сегодняшним днём.</p>':''}${opt.add&&/^m/.test(o.id)&&!o.wait&&o.k>shut()?`<button class="nrp-c" data-off="${esc(o.id)}">${st.sure===o.id?'Точно отменить запись?':'Отменить запись'}</button>`:''}`})
     +(rows.length>st.lim?`<div class="nrp-row" style="margin-top:12px"><button class="nrp-c" data-more="1">Показать ещё (${num(rows.length-st.lim)})</button></div>`:'')
     +`<p class="nrp-note">Продажи, расходы, внесения, изъятия и зарплату касса записывает сама. ${c==='s'?'В сейф попадает то, что сдали после смены.':c==='b'?'На счёт в банке касса кладёт оплаты картой и QR за вычетом комиссии; настоящее зачисление бывает на день-два позже.':''}</p>`}};
  /* Balances now, with the button for a record outside the kasa. */
  function money(W){const B=W.close,now=range(st,today())[1]>=today(),c=(k,n)=>card(n,B[k][1]?so(B[k][0]):'—',B[k][1]?now?'сейчас':'на конец':'остаток не указан',B[k][1]&&B[k][0]<0?'nrp-neg':''),p=onAcc(B);
   return(st.tab==='cf'?`<div class="nrp-k">${c('k',ACC.k)}${c('s',ACC.s)}${c('b',ACC.b)}${p?card(ACC.p,so(p),Object.keys(B.p).map(esc).join(', ')):''}</div>`:'')+(opt.add&&st.form?form(W):'')}
  function form(W){const f=st.form,F=FORM[f.y],own=['exp','sup'].includes(f.y),A=[['s',ACC.s],['b',ACC.b],...(own?[['o','Свои деньги владельца']]:[])],sel=(n,k,L,w)=>`<label${w?' class="l"':''}>${n}<select data-ff="${k}">${L.map(([v,t])=>`<option value="${esc(v)}" ${f[k]===v?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`,cs=opt.cats?opt.cats():[],cur=f.y!=='bal'&&window.NFX?NFX.usable():[],a=f.to||'s',kn=W.close[a]&&W.close[a][1];
   return`<div class="nrp-card nmn-f"><div class="w"><b>${f.y==='bal'?'Сколько денег на самом деле?':'Запись не из кассы'}</b></div>${sel('Что произошло','y',Object.entries(FORM).map(([k,x])=>[k,x[0]]),1)}${f.y==='exp'?sel('Статья','item',cs.map(n=>[n,n])):''}${F[1]?sel('Откуда','from',A):''}${F[2]?sel(f.y==='bal'?'Счёт':'Куда','to',A.slice(0,2)):''}<label>Сумма${cur.length?'':', сум'}<span><input data-ff="s" inputmode="numeric" value="${esc(f.s)}" placeholder="0">${cur.length?`<select data-ff="cur" aria-label="Валюта"><option value="">сум</option>${cur.map(c=>`<option value="${c}" ${f.cur===c?'selected':''}>${NFX.sign(c)}</option>`).join('')}</select>`:''}</span></label><label>Дата<input type="date" data-ff="d" value="${f.d}" min="${day1()}" max="${key(Date.now())}"></label><label class="l">${F[3]?'Кому и за что':'Заметка, если нужно'}<input data-ff="n" value="${esc(f.n)}" maxlength="120"></label>
    <div class="w">${f.y==='bal'?`<span class="nrp-note" style="margin:0;flex:1 1 260px">${kn?`По записям сейчас ${so(W.close[a][0])}. Разница запишется отдельной строкой.`:'С этого остатка начнётся учёт счёта.'}</span>`:f.y==='exp'?'<span class="nrp-note" style="margin:0;flex:1 1 260px">Расход из кассы записывают на самой кассе: «Ещё» → «Записать расход».</span>':'<span style="flex:1"></span>'}<button class="nrp-c" data-fx="1">Отмена</button><button class="nrp-c nmn-ok" data-fok="1">Сохранить</button></div>${f.err?`<div class="w nrp-neg">${esc(f.err)}</div>`:''}</div>`}
  function saveForm(){const f=st.form,F=FORM[f.y];let s=+String(f.s).replace(/\D/g,''),inC='';if(!s&&f.y!=='bal'||f.y==='bal'&&f.s===''){f.err='Впишите сумму';return draw()}if(F[3]&&!f.n.trim()){f.err='Напишите, кому и за что: через месяц это не вспомнить';return draw()}
   const from=F[1]?f.from:'',to=F[2]?f.to:'';if(f.d&&f.d<=shut()){f.err=`Период закрыт по ${shut().split('-').reverse().join('.')}: выберите дату позже`;return draw()}if(!f.d||f.d<first(prevM(ym(today())))||f.d>key(Date.now())){f.err='Дата может быть только в этом или прошлом месяце';return draw()}if(f.y==='mv'&&from===to){f.err='Выберите два разных счёта';return draw()}
   if(f.cur&&f.y!=='bal'){const r=window.NFX?NFX.rate(f.cur,f.d):0;if(!r){f.err='Для этой валюты нет курса';return draw()}inC=`${NFX.fmt(s,f.cur)} по ${NFX.rt(r)}`;s=Math.round(s*r)}
   /* Today: the real time. An earlier day: noon, so it stands inside that day. A balance is what was there at the end of the day. */
   const same=f.d===key(Date.now()),t=same?Date.now():noon(f.d).getTime()+(f.y==='bal'?10:0)*36e5+Date.now()%1000;
   const y={inn:'own',in:'oth',out:'oth'}[f.y]||f.y,o={id:uid(),at:Date.now(),t,y,from:f.y==='inn'?'o':from,to:f.y==='own'?'o':to,s,item:f.y==='exp'?f.item:f.y==='mv'?'Перевод':f.y==='sup'?'Поставщику':f.y==='in'||f.y==='out'?FORM[f.y][0]:f.y==='bal'?'Остаток по факту':FORM[f.y][0],n:[f.n.trim(),inC].filter(Boolean).join(', '),by:opt.by||''};
   st.form=null;opt.add(o);draw()}
  function draw(){const t=today(),[a,b]=range(st,t);st.out=null;let body;
   if(!L)body=`<div class="nrp-empty">${err?esc(err)+(signIn(opt)||'<br><button class="nrp-c" data-re="1" style="margin-top:12px">Повторить</button>'):'Загружаем…'}</div>`;
   else if(!L.any)body=`<div class="nrp-empty">${esc(opt.none||'Касса ещё не присылает записи о деньгах. Обновите Nero на главной кассе.')}${signIn(opt)}</div>`;
   else body=V[st.tab](L.docs,{a,b,t,wait:opt.wait?opt.wait(L.docs):[]});
   paint(el,period(st,a,b,t)+`<p class="nrp-src">${days(a,b)}${L&&L.any?` · данные кассы на ${clock(L.at)}`:''}${busy?' · загружаем…':'<button data-re="1">Обновить</button>'}${err&&L?` · <span class="nrp-neg">${esc(err)}</span>`:''}</p>
    <div class="nrp-bar"><div class="nrp-tabs" role="tablist">${TABS.map(([k,n])=>`<button role="tab" class="${st.tab===k?'on':''}" data-tab="${k}" aria-selected="${st.tab===k}">${n}</button>`).join('')}</div>${st.out&&opt.file!==false?'<button class="nrp-c" data-xls="1"><span class="nrp-long">Скачать </span>Excel</button>':''}</div>
    <div class="${busy&&L?'nrp-busy':''}">${body}</div>`,st.tab+st.by+st.cols+st.acc)}
  el.onclick=e=>{const r=e.target.closest('[data-ck]'),b=e.target.closest('button');if(r&&!e.target.closest('.nrp-det')){st.open=st.open===r.dataset.ck?'':r.dataset.ck;st.sure='';return draw()}if(!b||!el.contains(b))return;const d=b.dataset;
   if(d.per){setPer(st,d.per,today());st.lim=200;return get()}if(d.re)return get(true);if(d.in)return opt.login&&opt.login();if(d.tab){Object.assign(st,{tab:d.tab,sort:'',open:'',lim:200});if(opt.on)opt.on(d.tab);return draw()}
   if(d.set){st[d.set]=d.v;st.open='';st.lim=200;return draw()}if(d.sort!==undefined){sortBy(st,b);return draw()}if(d.more){st.lim+=300;return draw()}if(d.xls){const [x,y]=range(st,today());return st.out&&NREP.xls(`${st.out.name} ${x}${x===y?'':' - '+y}`,st.out)}
   if(d.new){st.form={y:d.new,from:'s',to:d.new==='mv'?'b':'s',item:(opt.cats&&opt.cats()[0])||'Другое',s:'',d:key(Date.now()),n:'',err:''};draw();const i=el.querySelector('[data-ff="s"]');return i&&i.focus()}if(d.fx){st.form=null;return draw()}if(d.fok)return saveForm();
   if(d.off){if(st.sure!==d.off){st.sure=d.off;return draw()}st.sure='';st.open='';opt.add({id:d.off,del:1,at:Date.now(),by:opt.by||''});return draw()}};
  el.oninput=e=>{const x=e.target,f=x.dataset.ff;if(x.dataset.f==='q'){st.q=x.value;return draw()}if(f&&x.tagName==='INPUT'){if(f==='s'){const v=x.value.replace(/\D/g,'');if(v!==x.value)x.value=v}st.form[f]=x.value}};
  el.onchange=e=>{const x=e.target,f=x.dataset.f;if(x.dataset.ff){st.form[x.dataset.ff]=x.value;if(x.tagName==='SELECT'){if(x.dataset.ff==='y'&&!['exp','sup'].includes(x.value)&&st.form.from==='o')st.form.from='s';draw()}return}if(f==='a'||f==='b'){if(setDate(st,f,x.value,today()))get()}};
  get();return{reload:()=>get(true),draw,state:st}}
 return{ACC,FORM,text,build,apply,zero,copy,load,files,walk,profit,total,flow,split,mount,queue,first,next,prevM,start,PAYOUT}
})();
