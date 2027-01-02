/* Nero store: the kasa's long-term memory on this computer (IndexedDB, hundreds of MB).
   localStorage ('cfl-pos') holds only about 5 MB: with 340 sales a day it was full after 23 days and nothing could be saved any more.
   Now the newest records stay in 'cfl-pos' (fast, written on every tap) and older ones move here in blocks. Nothing is ever deleted.
   A copy of 'cfl-pos' itself is kept here too ('kv' / 'state'): if localStorage is lost (power cut, damaged profile), the kasa comes back from it.
   Records are addressed by [data set id (S.sid), kind, place in the full list], so a repeated write changes nothing. */
window.NST=(()=>{
 const DB='nero-store',KINDS=['sales','audit','expenses','cashops','reports'],BLOCK=200;
 let dbp=null;
 const open=()=>dbp||(dbp=new Promise((ok,no)=>{let r;try{r=indexedDB.open(DB,1)}catch(e){return no(e)}
  const t=setTimeout(()=>no(new Error('IndexedDB не отвечает')),8000);
  r.onupgradeneeded=()=>{r.result.createObjectStore('blocks');r.result.createObjectStore('kv')};
  r.onsuccess=()=>{clearTimeout(t);const d=r.result;d.onversionchange=()=>{d.close();dbp=null};d.onclose=()=>{dbp=null};ok(d)};
  r.onerror=()=>{clearTimeout(t);no(r.error)}}).catch(e=>{dbp=null;throw e}));
 /* A write counts as done only when the transaction is on the disk (durability: strict). */
 const run=(st,mode,f)=>open().then(d=>new Promise((ok,no)=>{const t=mode==='readwrite'?d.transaction(st,mode,{durability:'strict'}):d.transaction(st,mode);
  const box={};t.oncomplete=()=>ok(box.v);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||new Error('Запись прервана'));f(t.objectStore(st),box)}));
 const span=(sid,k,a,b,openEnd)=>IDBKeyRange.bound([sid,k,a],[sid,k,b],false,!!openEnd);
 const newest=a=>a.reduce((m,x)=>Math.max(m,+(x&&x.ts)||0),0);
 /* Put items at places start, start+1, … Anything already stored from `start` on is an unfinished older write and is replaced. */
 const put=(sid,k,start,items)=>run('blocks','readwrite',s=>{s.delete(span(sid,k,start,Infinity));
  for(let i=0;i<items.length;i+=BLOCK){const part=items.slice(i,i+BLOCK);s.put({t1:newest(part),items:part},[sid,k,start+i])}});
 /* Newest records before place `end`, back to time `since` (and at least to place `from`). Stops at a gap. → {base, items} */
 const tail=(sid,k,end,since,from)=>{const parts=[];let base=end;if(!(end>0))return Promise.resolve({base:0,items:[]});            // nothing archived yet
  return run('blocks','readonly',(s,box)=>{s.openCursor(span(sid,k,0,end,true),'prev').onsuccess=e=>{const c=e.target.result;if(!c)return;
   const st=c.key[2],v=c.value;if(st+v.items.length<base)return;                       // a gap: older blocks can't be placed
   if(v.t1&&v.t1<since&&base<=(from??base))return;
   parts.unshift(v.items.slice(0,base-st));base=st;c.continue()}}).then(()=>({base,items:[].concat(...parts)}))};
 /* Replace one record (a refund marks the old sale). */
 const set=(sid,k,i,item)=>run('blocks','readwrite',s=>{s.openCursor(span(sid,k,0,i),'prev').onsuccess=e=>{const c=e.target.result;if(!c)return;
  const v=c.value,j=i-c.key[2];if(j<v.items.length){v.items[j]=item;c.update(v)}}});
 /* Goes through every archived record of a kind; f may change the record and returns true when it did. */
 const each=(sid,k,f)=>run('blocks','readwrite',s=>{s.openCursor(span(sid,k,0,Infinity)).onsuccess=e=>{const c=e.target.result;if(!c)return;
  if(c.value.items.filter(f).length)c.update(c.value);c.continue()}});
 const kvSet=(k,v)=>run('kv','readwrite',s=>{s.put(v,k)});
 const kvGet=k=>run('kv','readonly',(s,box)=>{s.get(k).onsuccess=e=>{box.v=e.target.result}});
 /* For pages that only read 'cfl-pos' on the kasa's computer (Wallet, Владелец): add the archived records of the last `days` days. */
 async function hydrate(T,days,kinds){if(!T||!T.arc)return T;const since=Date.now()-(days||62)*86400000;
  for(const k of kinds||KINDS){const end=T.arc[k]||0;if(!end)continue;try{const r=await tail(T.sid,k,end,since);T[k]=r.items.concat(T[k]||[])}catch(e){}}return T}
 return{KINDS,put,tail,set,each,kvSet,kvGet,hydrate}
})();
