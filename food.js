/* What is in the food: allergens, composition, energy value. Shared by the office (page «Состав и аллергены», price list, labels) and the kasa (options window, «Что можно гостю»).

   Only goods carry facts: an ingredient, or a thing sold as it was bought. x.fd = {al: [codes], ok: 1 = a person has read the package, e: [kcal, protein, fat, carbs] per 100 g, 100 ml or
   piece, cm: composition from the package, mk: maker}. A dish has nothing of its own: it is the sum of its goods, so a changed recipe can never leave an old list of allergens behind.

   The name of a good only suggests (guess). A suggestion is no fact: until somebody has confirmed it, the good counts as «не проверено», and the kasa says so instead of promising anything.
   The list of allergens is the one of ТР ТС 022/2011, 4.4, п. 14. */
window.NFOOD=(()=>{
 /* code: [name, without what (genitive), what a package may call it] */
 const AL={milk:['Молоко','молока','молоко и лактоза'],glut:['Глютен','глютена','пшеница, рожь, ячмень, овёс'],nut:['Орехи','орехов','миндаль, фундук, фисташка, кешью…'],pea:['Арахис','арахиса',''],soy:['Соя','сои','соевый лецитин тоже'],egg:['Яйца','яиц',''],
  ses:['Кунжут','кунжута',''],fish:['Рыба','рыбы',''],crus:['Ракообразные','ракообразных','креветки, крабы'],moll:['Моллюски','моллюсков','кальмар, мидии'],mus:['Горчица','горчицы',''],cel:['Сельдерей','сельдерея',''],lup:['Люпин','люпина',''],sul:['Сульфиты','сульфитов','больше 10 мг на кг'],asp:['Аспартам','аспартама','подсластитель']};
 const CODES=Object.keys(AL),nm=c=>AL[c]?AL[c][0].toLowerCase():c,names=L=>L.map(nm).join(', ');
 /* Cups, lids and the like are written off with a drink but are no food. «Чай чёрный, пакет» is. */
 const PACK=/^(?!.*(чай|кофе|дрип)).*(стакан|крышк|трубочк|соломинк|баллон|салфет|капхолдер|манжет|размешив|фильтр|пакет|перчат|коробк|контейнер|пл[её]нк|вилк|ложк)/i,pack=n=>PACK.test(String(n||''));
 /* What goes with the drink in the shop's own cup, and stays on the shelf when the guest brings one. */
 const CUP=/стакан|крышк|капхолдер|манжет/i;
 const G=[['milk',/сливк|сыр|йогурт|мороженое|пломбир|сгущ|творог|сметан|рикотт|маскарпоне|моцарелл|молоч|creami|крем-чиз|чизкейк|(^|[^а-я])молоко(?!.*(кокос|миндал|овсян|соев|банан|рисов|фундуч|раститель))|^(?!.*сироп).*(шоколад|choco)/i],['glut',/овсян|мук[аи]|печень|cookie|wafe|вафл|чиабат|круассан|с[эе]ндвич|хлеб|булоч|булк|бриош|торт|кекс|маффин|брауни|чизкейк|тарт|пирож|пирог|бисквит|крекер|лаваш|тост|ролл|самса|синнабон|пончик|донат/i],
  ['nut',/миндал|фундук|лесной орех|фисташ|кешью|пекан|макадами|грецк|(^|[^а-я])орех(?!.*мускат)/i],['pea',/арахис/i],['soy',/соев|(^|[^а-я])соя/i],['egg',/яйц|яичн|майонез|меренг|безе|омлет|торт|кекс|маффин|бисквит|брауни|чизкейк|синнабон/i],['ses',/кунжут|тахин/i],['fish',/рыб|лосос|с[её]мг|тунец|тунц|форел/i],['crus',/креветк|краб/i],['moll',/кальмар|мидии/i],['mus',/горчиц/i],['cel',/сельдер/i]];
 const guess=n=>G.filter(([,r])=>r.test(String(n||''))).map(x=>x[0]);
 /* One thing by nature, nothing mixed in: it needs nobody to read a package. */
 const PURE=/^(л[её]д|вода|сахар|соль|м[её]д|лимон|лайм|мята|апельсин|банан|имбирь|корица|кофе|дрип|чай (ч[её]рн|зел[её]н|жасмин|матча|саган|улун|пуэр)|молоко \d|молоко безлакт|сливки \d)/i,pure=n=>PURE.test(String(n||'').trim());
 const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)&&n>=0?Math.round(n*100)/100:null};
 const energy=e=>{if(!Array.isArray(e))return null;const v=e.slice(0,4).map(num);while(v.length<4)v.push(null);return v[0]==null?null:v.map(x=>x??0)};
 /* The facts of a good: {al, st: 2 = confirmed, 1 = clear from its nature, 0 = only a guess, e, cm, mk}. */
 function of(x){const f=x&&x.fd||{},ok=!!f.ok,p=!ok&&!f.al&&pure(x&&x.n);return{al:(f.al||guess(x&&x.n)).filter(c=>AL[c]),st:ok?2:p?1:0,e:energy(f.e)||(/^(л[её]д|вода)/i.test(x&&x.n||'')?[0,0,0,0]:null),cm:String(f.cm||''),mk:String(f.mk||'')}}
 /* A portion. L: [{n, q: in g, ml or pieces, pc: 1 = counted in pieces, f: what of() gave, own: the guest adds it}] (no packaging).
    → {al: [[code, [names]]], open: [names nobody has confirmed], e: [4] or null, miss: [names without an energy value], L} */
 function sum(L){const al=new Map(),open=[],miss=[],e=[0,0,0,0];L.forEach(x=>{const f=x.f;if(x.own)return;f.al.forEach(c=>al.has(c)?al.get(c).push(x.n):al.set(c,[x.n]));if(!f.st)open.push(x.n);if(f.e)f.e.forEach((v,i)=>e[i]+=v*x.q/(x.pc?1:100));else if(x.q>0)miss.push(x.n)});
  return{al:CODES.filter(c=>al.has(c)).map(c=>[c,al.get(c)]),open,e:L.length&&!miss.length?e.map((v,i)=>i?Math.round(v*10)/10:Math.round(v)):null,miss,L}}
 const kbju=e=>e?`${e[0]} ккал, белки ${String(e[1]).replace('.',',')} г, жиры ${String(e[2]).replace('.',',')} г, углеводы ${String(e[3]).replace('.',',')} г`:'';
 /* What a guest who must not have `no` can drink ('lact' = no lactose: lactose-free milk is fine, for an allergy to milk it is not). base: goods of the size; groups: [{n, req, def: number of the usual option, opts: [{n, L: its goods}]}].
    → {k: 'ok' | 'with' | 'ask' | 'no', with: [[group, [options that fit]]], ask: [goods nobody has confirmed], why: [goods that contain it]} */
 function fits(base,groups,no){const bad=x=>x.f.al.some(c=>no.has(c))||no.has('lact')&&x.f.al.includes('milk')&&!/безлакт/i.test(x.n),food=base.filter(x=>!x.own),why=food.filter(bad).map(x=>x.n);if(why.length)return{k:'no',why};
  const W=[],ask=food.filter(x=>!x.f.st).map(x=>x.n);
  for(const g of groups){if(!g.req)continue;const fine=g.opts.filter(o=>!o.L.some(bad)),d=g.opts[g.def];if(!fine.length)return{k:'no',why:(d?d.L:g.opts.flatMap(o=>o.L)).filter(bad).map(x=>x.n)};
   if(d&&fine.includes(d)){d.L.forEach(x=>!x.f.st&&ask.push(x.n));continue}
   const sure=fine.filter(o=>o.L.every(x=>x.f.st));if(!sure.length)fine.forEach(o=>o.L.forEach(x=>!x.f.st&&ask.push(x.n)));W.push([g.n,(sure.length?sure:fine).map(o=>o.n)])}
  const A=[...new Set(ask)];return{k:A.length?'ask':W.length?'with':'ok',with:W,ask:A,why:[]}}
 return{AL,CODES,nm,names,pack,CUP,guess,pure,of,sum,fits,kbju,energy}
})();
