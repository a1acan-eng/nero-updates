/* Official Caffelito product and add-on photos (from the brand's photo pack and the shop's own old menu), on white, bundled with the app so they work
   offline. Lime, matcha and the syrup tastes are free photos (Unsplash License).
   Matched by name: products by exact name or a rule, add-ons (modifiers) by keyword. Shared by kasa.html and backoffice.html. */
window.NPHOTO=(()=>{
 const M='img/menu/',A='img/mods/';
 const PROD=[
  [/^чай ананас/,'season-tea-pear'],[/^какао ананас/,'season-cocoa-pear'],[/^матча клубника/,'season-matcha-straw'],[/^капучино малина/,'season-capp-peach'],[/^чай малина/,'season-tea-peach'],
  [/^эспрессо тоник/,'espresso-tonic'],[/^айс американо/,'ice-americano'],[/^айс капучино/,'ice-cappuccino'],[/^айс латте/,'ice-latte'],[/^айс раф/,'ice-raf'],
  [/^айс (дрип|батч)/,'ice-americano'],[/^айс матча/,'ice-matcha'],[/^бамбл/,'bumble'],[/^фрапетто/,'frappetto'],[/^милкшейк/,'milkshake'],[/^мохито/,'mojito'],
  [/^лимонад ягодн/,'lemonade-berry'],[/^лимонад облепих/,'lemonade-oblepiha'],[/^лимонад имбир/,'lemonade-ginger'],
  [/^американо/,'americano'],[/^батч брю/,'batch-brew'],[/^капучино$/,'cappuccino'],[/^латте$/,'latte'],[/^раф$/,'raf'],[/^эспрессо$/,'espresso'],[/^флэт уайт/,'flat-white'],[/^caffelito (кофе|coffee)/,'caffelito-coffee'],[/^какао$/,'cocoa'],
  [/^горячий шоколад/,'hot-chocolate'],[/^матча латте/,'matcha-latte'],[/^не чай облепих/,'nechai-oblepiha'],[/^не чай ягод/,'nechai-berry'],[/^не чай имбир/,'nechai-ginger'],
  [/^чай зел/,'tea-green'],[/^чай ч[её]рн/,'tea-black'],[/^чай жасмин/,'tea-jasmine'],[/^чай саган/,'tea-sagan'],[/^дрип.*\(1 шт/,'drip-single'],[/^дрип/,'drip'],[/^кофе в з[её]рнах крема/,'beans-crema'],[/^кофе в з[её]рнах бразил/,'beans-brazil'],[/^кофе в з[её]рнах колумб/,'beans-colombia'],[/^кофе в з[её]рнах эфиоп/,'beans-ethiopia'],[/^mini pops/,'mini-pops'],[/^мороженое.*(пломбир|ваниль)/,'icecream-plombir'],[/^мороженое.*клубни/,'icecream-strawberry'],[/^мороженое.*шоколад/,'icecream-chocolate'],[/^мороженое.*карамел/,'icecream-caramel'],[/^мороженое/,'ice-cream'],
  [/^вода с газом/,'water-soda'],[/^швеппс/,'schweppes'],[/^chocoberry/,'chocoberry'],[/^чиабатта курица/,'ciabatta-chef'],[/^чиабатта гурман/,'ciabatta-gurman'],[/^чиабатта пикант/,'ciabatta-picante'],
  [/^сэндвич мясной/,'sandwich-meat'],[/^сэндвич (с )?индейк/,'sandwich-turkey'],[/^сэндвич колбасн/,'sandwich-sausage'],[/^сэндвич (с )?тун/,'sandwich-tuna'],[/^сэндвич (ветчина|сырный)/,'sandwich-ham'],[/^chocolate balls/,'chocolate-balls'],[/^дубайский шоколад/,'dubai-chocolate'],[/^wafer 30/,'wafer-30'],[/^wafers 125/,'wafers-125'],[/^stroop/,'stroop'],[/^cookies.*(брауни|шокол|brownie)/,'cookies-brownie'],[/^cookies.*класс/,'cookies-classic'],[/^cookies/,'cookies'],
  [/^чизкейк/,'cheesecake'],[/^круассан классич/,'croissant'],[/^круассан с пастой фисташ/,'croissant-pistachio'],[/^круассан с пастой фундук/,'croissant-hazelnut'],[/^круассан с пастой ягод/,'croissant-berry']];
 const MOD=[
  [/сырн.*крем/,'cheese-cream'],[/взбит/,'whipped'],[/сливк/,'cream'],[/мёд|мед$/,'honey'],[/мят/,'mint'],[/лимон/,'lemon'],[/лайм/,'lime'],[/матч/,'matcha'],[/мороже/,'ice-cream-scoop'],[/пюре ягод|ягодн/,'berry'],[/пюре имбир|имбирн/,'puree-ginger'],[/пюре облепих|облепих/,'puree-oblepiha'],
  [/^эспрессо$|шот|доп.*эспрессо/,'espresso-shot'],[/шоколад|топпинг/,'chocolate'],[/карамел/,'caramel'],
  /* Syrups by their taste. The milks keep a bottle, so that «Кокос» (syrup) and «Кокосовое» (milk) are not mixed up. */
  [/ванил/,'vanilla'],[/банан$/,'banana'],[/клубни/,'strawberry'],[/кокос$/,'coconut'],[/орех|фундук/,'hazelnut'],[/миндал[ья]$/,'almond'],[/сахар/,'sugar'],
  [/кокосов/,'milk-coconut'],[/бананов/,'milk-banana'],[/миндальн/,'milk-almond'],[/безлакт|овсян|соев|растит/,'milk-alt'],[/коров|^молоко$|молоко 3|^молоко$/,'milk']];
 const norm=s=>String(s||'').trim().toLowerCase().replace(/ё/g,'ё');
 function prod(n){const s=norm(n);const r=PROD.find(([re])=>re.test(s));return r?M+r[1]+'.jpg':null}
 function mod(n){const s=norm(n);const r=MOD.find(([re])=>re.test(s));return r?A+r[1]+'.jpg':null}
 return {prod,mod}
})();
