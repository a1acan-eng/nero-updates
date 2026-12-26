/* The computer's clock. After a power cut an empty battery sends it back to 2020, a hand that sets it takes the wrong year. Then receipts land in the
   wrong month, and whatever throws old records away believes that years have gone by. So a page does not trust the computer blindly:
   - every answer of the cloud carries the right time (cloud.js sends its requests through NCLK.fetch): a computer that is wrong is put right for this page,
   - the kasa works without the internet too, and a wrong date even cuts it off (certificates are "not valid yet"). It remembers the last moment at which
     it was running ('nero-clk'); a computer that is behind it, or weeks ahead, cannot be right: the kasa goes on from that moment and asks for the time.
   While the computer is right nothing here changes anything: Date is the browser's own. When it is wrong, Date of this page tells the right time.
   A computer in a wrong time zone whose clock was set by hand to the shop's time is left alone: everything here goes by the time on the wall.
   localStorage 'nero-clk-off' = '1' switches all of it off. */
window.NCLK=(()=>{
 const RD=window.Date,KEY='nero-clk',MIN=60000,DAY=86400000,NEAR=2*MIN,BACK=10*MIN,AHEAD=20*DAY,LONG=45*DAY,OLD=60*DAY,KASA=(window.NERO_DEVICE_KIND||'kasa')==='kasa',WIN=/Windows NT/.test(navigator.userAgent);
 let o=0,s=0,g=0,l=0,src=null,busy=false,box=null,r0=RD.now(),p0=performance.now(),b0=p0;const subs=[];
 /* o: right time minus the computer's, s: last moment known, g: nobody has said yet what time it is, l: the last moment before the doubt */
 const raw=()=>RD.now(),now=()=>raw()+o,off=(()=>{try{return localStorage.getItem('nero-clk-off')==='1'}catch(e){return true}})();
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&Number.isFinite(v.o)&&Number.isFinite(v.s)){o=v.o;s=v.s;g=v.g?1:0;l=v.l||v.s}}catch(e){}};
 const keep=()=>{if(KASA)try{localStorage.setItem(KEY,JSON.stringify({o,s,...(g?{g,l}:{})}))}catch(e){}};
 /* The page's own Date, worn only while the computer is wrong. What it makes are ordinary dates. */
 function D(...a){const d=a.length?new RD(...a):new RD(now());return new.target?d:d.toString()}
 D.prototype=RD.prototype;D.now=now;D.parse=RD.parse;D.UTC=RD.UTC;
 /* The listeners hear why ('ok': the doubt was groundless) and what the page showed before (was). When it is known that the time of the whole stretch behind it was wrong, also by how much (d)
    and since when (from, give or take a minute): so the kasa can move what was begun in that stretch, first of all the hours of the people at work.
    A doubt (ask) goes on with the time there was, so the stretch goes on too. */
 const put=(v,ask,why,d=0,was=now())=>{const p=performance.now(),from=was-(p-b0);o=Math.abs(v)<NEAR?0:Math.round(v);g=ask?1:0;s=now();if(!ask)b0=p;window.Date=o?D:RD;keep();if(why)subs.forEach(f=>{try{f(why,was,d,from)}catch(e){console.warn('clock',e)}})};
 /* By how much the computer's clock has jumped since the last look, on its own or by a hand. (Only Windows counts the hours of sleep as well: elsewhere a jump ahead may be a nap.) */
 const jump=()=>{const r=raw(),p=performance.now(),j=r-r0-(p-p0);r0=r;p0=p;return j};
 /* A whole number of hours, and this computer does not live in Tashkent's zone: its zone is wrong, not its clock. */
 const zone=x=>new RD().getTimezoneOffset()!==-300&&Math.abs(x)>50*MIN&&Math.abs(x)<27*60*MIN&&Math.abs(x-Math.round(x/36e5)*36e5)<3*MIN;
 /* Can it be this time? Not before the last moment known, not weeks after it: a shop closed for longer is asked once. */
 const fits=t=>!s||t>=s-BACK&&t<=s+AHEAD;
 function check(){if(off||!KASA)return;const j=jump(),r=r0;
  if(o&&Math.abs(j-o)<NEAR||o&&!fits(r+o)&&fits(r)){put(0,0,'pc');return shut()}           // somebody has put the computer right
  if(!g&&Math.abs(o)>DAY&&Math.abs(j)>NEAR&&(j<0||WIN))return put(o-j);                      // it is known to be wrong by days: what is done to it short of putting it right changes nothing here
  if(!fits(r+o)){
   if(!g&&j<-OLD)return put(o-j,0,'run');                                                 // it fell back by months while the kasa was running: an empty battery, time simply goes on
   if(!g&&j<-NEAR&&j>-DAY)return o?put(o-j):put(0,0,'pc',j,r-j);                             // set back by minutes or hours a moment ago: a hand did it on purpose
   if(!g)l=s;return put(s+MIN-r,1,'lost')}                                                 // anything between: was it wrong before or is it now? the cloud knows, or the people do
  if(Math.abs(j)>NEAR)b0=p0;s=r+o;keep()}
 /* d: the time in the cloud's answer (whole seconds), a and b: the computer's when the request left and when the answer came. */
 function heard(d,a,b){if(off||!d||b-a>15000||b<a)return;const x=d+500-(a+b)/2,n=Math.abs(x)<(o?NEAR/2:NEAR)||zone(x)?0:x;if(g||Math.abs(n-o)>NEAR||!n&&o){const j=jump();put(n,0,n?'net':g?'ok':'pc',Math.abs(j)>NEAR?0:n-o)}shut()}
 const get=(u,x)=>{const a=raw();return fetch(u,x).then(r=>{try{const d=/\/rest\/v1\//.test(u&&u.url||u)&&r.headers.get('date');if(d)heard(RD.parse(d),a,raw())}catch(e){}return r})};

 /* ---- The question of the kasa. It waits for the cloud first: with the internet nobody ever sees it. */
 const p2=n=>String(n).padStart(2,'0'),dm=t=>{const d=new RD(t);return`${p2(d.getDate())}.${p2(d.getMonth()+1)}.${d.getFullYear()}`},hm=t=>{const d=new RD(t);return`${p2(d.getHours())}:${p2(d.getMinutes())}`};
 const shut=()=>{if(box&&!g){box.remove();box=null}};
 function ask(){if(box||!g||!document.body)return;const pc=raw(),back=pc<l,y=new RD(pc);
  /* What is probably right stands in the fields: the computer's date after a pause of some weeks; its day in the right year when only the year was mistyped (around New Year); else the last moment known. */
  const yr=new RD(l).getFullYear(),miss=Math.abs(y.getFullYear()-yr)<2;y.setFullYear(yr);if(y.getTime()<l-BACK)y.setFullYear(yr+1);const t=!back&&pc<l+LONG?pc:miss&&fits(y.getTime())?y.getTime():now(),d=new RD(t);let sure=0;box=document.createElement('div');box.id='nclk';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
  box.innerHTML=`<style>#nclk{position:fixed;inset:0;z-index:970;background:rgba(0,0,0,.82);display:grid;place-items:center;padding:16px;overflow:auto}#nclk>div{background:var(--card,#fff);color:var(--ink,#111);border-radius:20px;padding:24px;width:min(470px,100%);box-sizing:border-box;font-size:16px;line-height:1.5}#nclk h3{margin:0 0 8px;font-size:22px;line-height:1.25}#nclk p{margin:0 0 14px}
#nclk label{display:block;font-size:14px;color:var(--mute,#777)}#nclk .f{display:grid;grid-template-columns:3fr 2fr;gap:10px;margin:0 0 14px}#nclk input{display:block;width:100%;box-sizing:border-box;min-width:0;margin-top:4px;min-height:52px;padding:0 12px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:var(--ink,#111);font:600 18px Inter,system-ui,sans-serif}#nclk .btn,#nclk .btn2{display:block;width:100%;margin-top:10px;min-height:52px}#nclk .e{color:#ff6b6b}#nclk .n{font-size:14px;color:var(--mute,#777);margin:14px 0 0}@media(max-width:420px){#nclk .f{grid-template-columns:1fr}}</style>
<div><h3>Какое сегодня число?</h3><p>На компьютере стоит <b>${dm(raw())}, ${hm(raw())}</b>, а последний раз касса работала <b>${dm(l)} в ${hm(l)}</b>. ${back?'Так бывает после отключения света.':'Проверьте, верная ли дата.'}</p>
<div class="f"><label>Дата<input type="date" id="nclkD" value="${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}"></label><label>Время<input type="time" id="nclkT" value="${hm(t)}"></label></div><p class="e" id="nclkE" hidden></p>
<button class="btn" id="nclkB">Продолжить</button>${t!==pc?'<button class="btn2" id="nclkP">На компьютере верно</button>':''}<p class="n">Если дата на компьютере неверная, поправьте её и в Windows: без этого у кассы нет интернета.</p></div>`;
  document.body.append(box);const q=x=>box.querySelector(x),say=x=>{q('#nclkE').hidden=!x;q('#nclkE').textContent=x||''};box.oninput=()=>{sure=0;say('')};
  /* A second press is asked for when the answer itself looks wrong. */
  const take=(v,k)=>{if(sure!==k&&(v<l-BACK||v>l+LONG)){sure=k;return say(`${dm(v)}: это ${v<l?'раньше, чем касса работала последний раз':`через ${Math.round((v-l)/DAY)} дн. после последней работы кассы`}. Если всё верно, нажмите ещё раз.`)}put(v-raw(),0,'hand',v-now());shut()};
  if(t!==pc)q('#nclkP').onclick=()=>take(raw(),2);
  q('#nclkB').onclick=()=>{const v=new RD(q('#nclkD').value+'T'+(q('#nclkT').value||'x')).getTime();if(!Number.isFinite(v))return say('Выберите дату и время.');take(v,1)}}
 async function doubt(){if(!g||busy||!KASA)return;busy=true;try{if(src)await Promise.race([src().catch(()=>{}),new Promise(k=>setTimeout(k,5000))]);if(g)ask()}finally{busy=false}}

 if(!off&&KASA){read();r0=raw();if(s)check();else{s=r0;keep()}window.Date=o?D:RD;
  const tick=()=>{check();doubt()};setInterval(tick,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});addEventListener('load',()=>setTimeout(doubt,300))}
 return{get o(){return o},get asks(){return!!g},now,raw,fetch:get,from:f=>{src=f},on:f=>subs.push(f),check}})();
