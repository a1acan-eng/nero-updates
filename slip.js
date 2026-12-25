/* Nero: a slip (receipt, report, label) as ready commands for a receipt printer.
   Nero.exe sends them past the Windows print window (src-tauri/src/drawer.rs): the page draws the slip, dot for dot as the printer burns it
   (203 dots per inch), turns it into pure black and white and packs it as ESC/POS «GS v 0». No driver, no scaling, so nothing is blurred.
   The look comes from the page's own «@media print» rules for #prt: both ways of printing give the same slip. */
window.NSLIP=(()=>{
 const DOTS={80:576,58:384},MM={80:72,58:48},BAND=128,INK=150;

 let css='';
 const styles=()=>css||(css='*{box-sizing:border-box;min-width:0}'+[...document.styleSheets].flatMap(s=>{try{return[...s.cssRules]}catch(e){return[]}})
  .filter(r=>r.media&&/\bprint\b/.test(r.media.mediaText)).flatMap(r=>[...r.cssRules]).filter(r=>(r.selectorText||'').startsWith('#prt')).map(r=>r.cssText.replace(/#prt/g,'.prt')).join('')
  +'.prt{letter-spacing:-.176px}');

 /* Height of the slip in CSS pixels, whatever the zoom of the kasa is. */
 function measure(html,paper){const host=document.createElement('div');host.style.cssText='position:fixed;left:-9999px;top:0;width:400px;pointer-events:none';
  const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>${styles()}</style><div class="prt w${paper}">${html}</div><i style="display:block;height:1000px"></i>`;document.body.append(host);
  const el=root.querySelector('.prt'),h=el.getBoundingClientRect().height/root.querySelector('i').getBoundingClientRect().height*1000;
  const xml=new XMLSerializer().serializeToString(el);host.remove();return{h,xml}}

 /* One slip → {w, h, bits}: a set bit is a black dot, eight dots in a byte, empty rows above and below cut off. */
 async function picture(html,paper){const W=DOTS[paper],w=MM[paper]*96/25.4,{h,xml}=measure(html,paper);
  for(let H=Math.ceil(h*W/w)+16,i=0;;H=Math.ceil(H*1.5),i++){H=Math.min(H,32000);const hp=H*w/W;
   const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${w} ${hp}"><foreignObject width="${w}" height="${hp}"><div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${styles()}]]></style>${xml}</div></foreignObject></svg>`);
   await img.decode();const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,W,H);x.drawImage(img,0,0);
   const d=x.getImageData(0,0,W,H).data,row=W/8,bits=new Uint8Array(row*H);let a=-1,b=-1;
   for(let y=0,p=0;y<H;y++)for(let k=0;k<W;k++,p+=4)if(d[p]*.3+d[p+1]*.59+d[p+2]*.11<INK){bits[y*row+(k>>3)]|=128>>(k&7);if(a<0)a=y;b=y}
   if(b>=H-2&&i<4&&H<32000)continue;                       /* the text goes down to the very edge: the slip is longer than measured */
   return a<0?{w:W,h:0,bits:new Uint8Array(0)}:{w:W,h:b-a+1,bits:bits.slice(a*row,(b+1)*row)}}}

 /* Slips → bytes. After every slip the paper goes on to the knife and is cut.
    flush: the last job was broken off, so the printer may still wait for the rest of a picture: empty rows finish it, otherwise they do nothing. */
 async function bytes(slips,paper,flush){paper=DOTS[paper]?paper:'80';const row=DOTS[paper]/8,out=[];
  if(flush)out.push(new Uint8Array(row*BAND));out.push([0x1B,0x40]);
  for(const s of slips){const p=await picture(s,paper);if(!p.h)continue;
   for(let y=0;y<p.h;y+=BAND){const n=Math.min(BAND,p.h-y);out.push([0x1D,0x76,0x30,0,row,0,n,0],p.bits.subarray(y*row,(y+n)*row))}
   out.push([0x1D,0x56,66,24])}
  const all=new Uint8Array(out.reduce((a,x)=>a+x.length,0));let i=0;out.forEach(x=>{all.set(x,i);i+=x.length});return all}

 return{bytes,picture,DOTS,BAND}
})();
