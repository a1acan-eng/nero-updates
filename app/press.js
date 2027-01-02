/* Nero: a press that comes right after typing. Leaving the field counts as its change, many windows are then drawn anew while the mouse button (or the finger)
   is still down, and the browser drops the click because the button it began on is gone: «Сохранить» had to be pressed twice.
   Here the same button, known by its data, gets the press when it stands in the same place again. The kasa has its own rule for every press (SLIP in kasa.html) and sets nPress. */
{let d=null,t0=-1e9;const sig=b=>b.id+'|'+b.className+'|'+JSON.stringify(b.dataset),T=(n,f)=>addEventListener(n,f,true);
 T('mousedown',e=>{const b=!window.nPress&&!e.button&&e.target.closest&&e.target.closest('button'),a=document.activeElement;d=b&&a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)?{b,k:sig(b)}:null});
 T('mouseup',e=>{const p=d;d=null;if(!p||p.b.isConnected)return;const el=document.elementFromPoint(e.clientX,e.clientY),b=el&&el.closest('button');if(b&&!b.disabled&&sig(b)===p.k){t0=e.timeStamp;b.click()}});
 /* A browser that sends its own click all the same: one press stays one press. */
 T('click',e=>{if(e.isTrusted&&e.timeStamp-t0<60){e.stopImmediatePropagation();e.preventDefault()}})}
