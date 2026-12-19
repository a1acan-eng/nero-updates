/* Nero → Telegram: the owner links a group (or their own chat) to the Nero bot; the cloud then posts kasa events
   there by itself (supabase/migrations/0008_telegram.sql). This file is only the settings card.
   Linking: the page makes a code, the code arrives in the chat (via the "add to group" link or typed by hand),
   tg_link_check finds it among the bot's messages and binds that chat to this shop. */
window.NTG=(()=>{
 const EV=[['open','Открытие смены'],['z','Закрытие смены и Z-отчёт'],['del','Удаления с бара'],['refund','Возвраты'],['cash','Внесения, изъятия, ящик без продажи'],['disc','Ручные скидки'],['exp','Расходы из кассы'],['supply','Заявки на склад']];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const G={chats:null,bot:null,err:'',adding:null,busy:{},note:{},poll:null,until:0};
 let el=null;
 const cloud=()=>window.NC&&NC.ready&&NC.place;
 async function load(){if(!cloud())return draw();
  try{const [bot,chats]=await Promise.all([NC.db(sb=>sb.rpc('tg_bot_name')),NC.db(sb=>sb.from('tg_chats').select('id,name,code,chat_id,chat_title,events,linked_at').order('created_at'))]);
   G.bot=bot||null;G.chats=chats||[];G.err=''}catch(e){G.err=String(e&&e.message||e)}
  draw();if(G.chats&&G.chats.some(c=>!c.chat_id))watch(60000)}
 /* While a chat waits for its code, ask the cloud every 3 s (each call also starts the next read of the bot). */
 function watch(ms){G.until=Math.max(G.until,Date.now()+ms);if(G.poll)return;
  G.poll=setInterval(async()=>{const w=(G.chats||[]).filter(c=>!c.chat_id);if(!w.length||Date.now()>G.until||!el||!el.isConnected){clearInterval(G.poll);G.poll=null;draw();return}
   for(const c of w){try{const r=await NC.db(sb=>sb.rpc('tg_link_check',{p_id:c.id}));if(r&&r.error)G.note[c.id]=r.error;if(r&&r.manual)G.note[c.id]='Добавьте бота в группу и отправьте код Hüseyin: группа будет подключена вручную, страница увидит это сама.';if(r&&r.linked){c.chat_id=1;c.chat_title=r.title;G.note[c.id]='Подключено';draw()}}catch(e){G.note[c.id]=String(e.message||e)}}
  },3000);draw()}
 const link=(c,group)=>G.bot?`https://t.me/${encodeURIComponent(G.bot)}?${group?'startgroup':'start'}=${encodeURIComponent(c.code)}`:'';
 function chatCard(c){const on=new Set(c.events||[]);const waiting=!c.chat_id;
  return `<div class="chat"><div class="hd"><div><b>${esc(c.name)}</b> <span class="chip ${waiting?'':'ok'}">${waiting?'ждём код':'подключено'}</span>${c.chat_title?`<div class="lbl">Telegram: ${esc(c.chat_title)}</div>`:''}</div>
   <div style="display:flex;gap:8px">${waiting?'':`<button class="btn2" data-gt="${c.id}">Тест</button>`}<button class="btn2" data-gx="${c.id}">Отключить</button></div></div>
   ${waiting?`<ol class="steps"><li>${G.bot?`Нажмите <a href="${link(c,true)}" target="_blank" rel="noopener">«Добавить бота в группу»</a> и выберите группу (для личного чата: <a href="${link(c,false)}" target="_blank" rel="noopener">открыть бота</a>).`:'Бот Nero ещё не настроен в облаке.'}</li>
    <li>Или вручную: добавьте ${G.bot?'@'+esc(G.bot):'бота Nero'} в группу и отправьте туда код <span class="code">${esc(c.code)}</span></li>
    <li>Страница сама увидит код. ${G.poll?'Проверяем…':`<button class="btn2" data-gc="${c.id}">Проверить</button>`}</li></ol>`:''}
   ${G.note[c.id]?`<p class="lbl">${esc(G.note[c.id])}</p>`:''}
   <div class="evs">${EV.map(([k,n])=>`<button class="ev ${on.has(k)?'on':''}" data-ge="${c.id}" data-k="${k}" aria-pressed="${on.has(k)}">${n}</button>`).join('')}</div></div>`}
 function draw(){if(!el||!el.isConnected)return;
  if(!cloud()){el.innerHTML=`<h2 class="cd">Telegram</h2><p class="lbl">Чтобы касса присылала отчёты в Telegram, войдите в облако на кассе (кнопка «Облако»), затем откройте эту страницу снова.</p>`;return}
  const ad=G.adding;
  el.innerHTML=`<h2 class="cd">Telegram</h2><p class="lbl" style="margin:-4px 0 14px">Подключите группу смены и свой личный чат: облако Nero само присылает туда события кассы, даже если касса была без интернета (придут, когда она снова в сети). Каждый чат получает только выбранные события.</p>
   ${G.err?`<p class="note" style="color:var(--out)">${esc(G.err)}</p>`:''}
   <div class="tg"><div>${G.chats===null?'<p class="lbl">Загрузка…</p>':G.chats.map(chatCard).join('')}
    ${ad?`<div class="chat"><b>Новый чат</b><p class="lbl" style="margin:12px 0 6px">Название (для себя)</p><input class="inp" id="gname" value="${esc(ad.name)}" placeholder="напр. Смена C5">
     <div style="display:flex;gap:8px"><button class="btn" id="gadd">Получить код</button><button class="btn2" id="gcx" style="margin-top:14px">Отмена</button></div></div>`
    :G.chats?`<button class="btn" id="gnew">+ Подключить группу или чат</button>`:''}</div>
   <div><div class="lbl" style="margin-bottom:8px">Так выглядит сообщение</div><div class="msg">${esc('🔴 Caffelito Minor · смена закрыта · 19.12 23:05\n\nСМЕННЫЙ ОТЧЁТ №12\nНаличные: 1 620 000 сум\nТерминал: 2 140 000 сум\nВыручка: 4 380 000 сум (126 чеков)\n…\n\n⚠️ Caffelito Minor · удаление с бара · заказ №58\nКапучино 400 мл · 34 000 сум\nПричина: Гость передумал\nKarina · подтвердил Hüseyin · 19.12 14:20')}</div>
   <p class="note">Отключить можно в любой момент: бот перестанет писать в этот чат. Удалите бота из группы в Telegram, если он там больше не нужен.</p></div></div>`}
 async function act(e){const b=e.target.closest('button');if(!b||!el.contains(b))return;const d=b.dataset;
  try{
   if(b.id==='gnew'){G.adding={name:''};draw();el.querySelector('#gname')?.focus();return}
   if(b.id==='gcx'){G.adding=null;draw();return}
   if(b.id==='gadd'){const name=(el.querySelector('#gname').value||'').trim()||'Группа смены';b.disabled=true;
    const r=await NC.db(sb=>sb.from('tg_chats').insert({tenant_id:NC.place.tenant_id,branch_id:NC.place.branch_id||null,name}).select('id,name,code,chat_id,chat_title,events,linked_at').single());
    G.chats.push(r);G.adding=null;draw();watch(180000);return}
   if(d.gc){watch(180000);return}
   if(d.gt){b.disabled=true;const ok=await NC.db(sb=>sb.rpc('tg_test',{p_id:d.gt}));G.note[d.gt]=ok?'Тестовое сообщение отправлено':'Чат ещё не подключён';draw();return}
   if(d.gx){const c=G.chats.find(x=>x.id===d.gx);if(!c)return;if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Точно отключить?';return}
    await NC.db(sb=>sb.from('tg_chats').delete().eq('id',c.id));G.chats=G.chats.filter(x=>x!==c);draw();return}
   if(d.ge){const c=G.chats.find(x=>x.id===d.ge);if(!c)return;const s=new Set(c.events||[]);s.has(d.k)?s.delete(d.k):s.add(d.k);const evs=EV.map(x=>x[0]).filter(k=>s.has(k));
    c.events=evs;draw();await NC.db(sb=>sb.rpc('tg_set_events',{p_id:c.id,p_events:evs}));return}
  }catch(err){G.err=String(err&&err.message||err);draw()}}
 function mount(node){el=node;if(!node.dataset.ntg){node.dataset.ntg='1';node.addEventListener('click',act);node.addEventListener('input',e=>{if(e.target.id==='gname'&&G.adding)G.adding.name=e.target.value})}
  if(G.chats===null&&!G.loading){G.loading=true;load()}else draw()}
 return{mount,EV};
})();
