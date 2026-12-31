/* Nero cash: what a guest can really hand over for a bill, worked out from the notes that exist (sums, Uzbekistan).
   A barista typed 2 000 000 instead of 200 000 for a bill of 180 000, and the receipt promised 1 820 000 of change (2026-12-30).
   Nobody pays like that: the change is always smaller than the largest note, or that note would have stayed in the guest's pocket.
     real(r,a)  = can the bill r be paid with a?       quick(r) = the sums guests usually give (buttons)
     guess(r,a) = what was probably meant by an impossible a   slip(r,a) = a possible sum that also looks like one zero too many
   Used by the payment window of kasa.html. */
window.NCASH=(()=>{
 const NOTES=[200000,100000,50000,20000,10000,5000,2000,1000],TOP=NOTES[0],MIN=NOTES.at(-1);
 /* Coins cover what the notes do not: a discount can leave 17 100, and the guest gives 17 100, 17 500 or 20 100. */
 const byNotes=(r,a)=>a%MIN===0||a%MIN===r%MIN||a-r<MIN;
 const real=(r,a)=>a===r||a>r&&a-r<TOP&&byNotes(r,a);
 /* The bill itself, one note that covers it, and the bill rounded up by the notes that matter for its size: 885 000 → 900 000 and 1 000 000, not 890 000. */
 const quick=r=>!(r>0)?[r]:[...new Set([r,...NOTES.filter(n=>n>=r&&n>=5000),...NOTES.filter(n=>n>=10000&&n!==20000&&n*10>=r).map(n=>Math.ceil(r/n)*n)])].filter(v=>real(r,v)).sort((a,b)=>a-b);
 /* One key too many is the usual mistake: first the zeros at the end (the key «000» adds three), then any other digit. */
 function guess(r,a){for(let x=a;x%10===0&&(x/=10)>=r;)if(real(r,x))return x;
  const s=String(a),c=[...s].map((_,i)=>+(s.slice(0,i)+s.slice(i+1))).filter(x=>real(r,x));if(c.length)return Math.min(...c);
  return quick(r).find(v=>v>r)||r}
 const slip=(r,a)=>real(r,a)&&a%10===0&&a/10>=r&&real(r,a/10)?a/10:0;
 return {NOTES,real,quick,guess,slip}
})();
