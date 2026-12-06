// Extract maths-online test content to JSON by executing the page's inline
// Copied from the legacy maths-online pages (saab/moe/moe/tests): runs each
// page's inline data <SCRIPT>s in a node vm with the render functions stubbed.
// <SCRIPT> data blocks in a sandbox with stubbed rendering functions.
// usage: node scripts/legacy/moe-extract.js <tests-root> <rel.html>... > out.json
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2];
const files = process.argv.slice(3);

// Adobe Symbol font (Latin-1 code point -> Unicode)
const SYM = {a:'α',b:'β',g:'γ',d:'δ',e:'ε',z:'ζ',h:'η',q:'θ',i:'ι',k:'κ',l:'λ',m:'μ',n:'ν',x:'ξ',p:'π',r:'ρ',s:'σ',t:'τ',u:'υ',f:'φ',j:'ϕ',c:'χ',y:'ψ',w:'ω',
  D:'Δ',F:'Φ',G:'Γ',L:'Λ',P:'Π',Q:'Θ',S:'Σ',W:'Ω',Y:'Ψ',
  '£':'≤','³':'≥','¹':'≠','¥':'∞','¼':'…','®':'→','Þ':'⇒','Û':'⇔','Ü':'⇐',
  'Ç':'∩','È':'∪','Î':'∈','Ï':'∉','Ì':'⊂','Í':'⊆','É':'⊃','Ê':'⊇','Ë':'⊄','Æ':'∅','Å':'⊕',
  'Ö':'√','×':'·','´':'×','¸':'÷','±':'±','¶':'∂','ò':'∫','å':'∑','Õ':'∏','º':'≡','»':'≈','¢':'′','°':'°','Ø':'¬','Ù':'∧','Ú':'∨','"':'∀','$':'∃',"'":'∋','«':'↔','¬':'←','­':'↑','¯':'↓','½':'|','¾':'—','á':'⟨','ñ':'⟩','æ':'(','ö':')','é':'⌈','ù':'⌉','ë':'⌊','û':'⌋','À':'ℵ','Â':'ℜ','Á':'ℑ','Ã':'℘','ê':'|','ú':'|'};
function decEnt(s){return s.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n));}
function fixSymbol(html){
  return html.replace(/<font\s+face\s*=\s*"?symbol"?[^>]*>([\s\S]*?)<\/font>/gi,(_,t)=>
    decEnt(t).split('').map(c=>SYM[c]??c).join(''));
}
function toText(html){
  if(html==null) return null;
  let s=fixSymbol(String(html));
  s=s.replace(/<IMG[^>]*SRC="([^"]+)"[^>]*>/gi,' [img:$1] ');
  s=s.replace(/<SUP>\s*([^<]*?)\s*<\/SUP>/gi,'^$1').replace(/<SUB>\s*([^<]*?)\s*<\/SUB>/gi,'_$1');
  s=s.replace(/<BR\s*\/?>/gi,' ').replace(/<[^>]+>/g,'');
  s=s.replace(/&times;?/g,'×').replace(/&middot;?/g,'·').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&uuml;/g,'ü').replace(/&ouml;/g,'ö').replace(/&auml;/g,'ä').replace(/&szlig;/g,'ß');
  s=decEnt(s);
  return s.replace(/\s+/g,' ').trim();
}
function imgs(html){return [...String(html).matchAll(/SRC="([^"]+)"/gi)].map(m=>m[1]).filter(x=>!/defs\/papier\.gif/.test(x));}

function extract(rel){
  const file=path.join(root,rel), dir=path.dirname(file);
  const src=fs.readFileSync(file,'latin1');
  const title=(src.match(/<TITLE>([\s\S]*?)<\/TITLE>/i)||[])[1];
  const qs=[]; let cur=null;
  const begin=(kind)=>(q)=>{cur={kind,question_html:q,options:[]};};
  const ans=(a,rf)=>{cur.options.push({html:a,correct:rf==='RICHTIG'});};
  const end=()=>{if(cur) qs.push(cur); cur=null;};
  const noop=()=>{};
  const ctx={
    document:{write:noop,writeln:noop,location:{href:''},ausw:{}},
    navigator:{appName:'Netscape',appVersion:'5.0'},
    window:{}, Math, String, Array, parseInt, parseFloat, isNaN,
    frage_beginn_1:begin('single'),frage_beginn_2:begin('single'),antwort_1:ans,antwort_2:ans,frage_ende:end,
    frage_beginn_mf_1:begin('multi'),frage_beginn_mf_2:begin('multi'),antwort_mf_1:ans,antwort_mf_2:ans,frage_ende_mf_1:end,frage_ende_mf_2:end,
    definiere_layers:noop,zuruecksetzen:noop,jsSeiteladen:noop,open_info_punkte:noop,open_info_punkte_mf:noop,open_info_punkte_puzzle:noop,punkteberechnen:noop,auswerten:noop,
    punktegesamt:0,punktegesamt_mf:0,
  };
  ctx.window=ctx; vm.createContext(ctx);
  const errors=[]; let pool=null;
  const re=/<SCRIPT([^>]*)>([\s\S]*?)<\/SCRIPT>/gi; let m;
  while((m=re.exec(src))){
    const attrs=m[1]; const srcAttr=(attrs.match(/SRC="([^"]+)"/i)||[])[1];
    let code;
    if(srcAttr){ if(/defs\//.test(srcAttr)||/definitionen_/.test(srcAttr)) continue;
      const p=path.join(dir,srcAttr); if(!fs.existsSync(p)){errors.push('missing '+srcAttr);continue;}
      code=fs.readFileSync(p,'latin1');
      // a data file defines TXT: snapshot the pool before the page randomises/mutates it
      try{vm.runInContext(code,ctx); if(ctx.TXT) pool=JSON.parse(JSON.stringify(ctx.TXT));}catch(e){errors.push(srcAttr+': '+e.message);} continue;
    }
    // a string literal inside the block may itself contain '</SCRIPT>': grow the
    // block to the next </SCRIPT> until it compiles
    let body=m[2], endIdx=re.lastIndex, tries=0, compiled=null;
    for(;;){ const c=body; // Annex-B: '<!--' is a line comment
      try{compiled=new vm.Script(c);break;}catch(e){
        const nx=src.indexOf('</SCRIPT>',endIdx); if(nx<0||++tries>6){errors.push(e.message.slice(0,120));break;}
        body=body+'</SCRIPT>'+src.slice(endIdx,nx); endIdx=nx+9; } }
    re.lastIndex=endIdx;
    if(compiled) try{compiled.runInContext(ctx);}catch(e){errors.push(e.message.slice(0,120));}
  }
  const out={file:rel,title,errors};
  if(qs.length){
    out.format=qs.some(q=>q.kind==='multi')?'mc-multi':'mc-single';
    out.items=qs.map(q=>({kind:q.kind,question:toText(q.question_html),question_html:fixSymbol(q.question_html),question_images:imgs(q.question_html),
      options:q.options.map(o=>({text:toText(o.html),html:fixSymbol(o.html),correct:o.correct,images:imgs(o.html)})) }));
  } else if(ctx.texte_fixeFelder){
    const fixed=ctx.texte_fixeFelder.map(toText), mov=ctx.texte_beweglicheFelder.map(toText);
    out.n=ctx.n;
    if(ctx.reihenf){ // category ("association") test: n items, 2 category labels, rf[i] = category index
      out.format='categorize'; out.categories=mov;
      out.categories_html=ctx.texte_beweglicheFelder.map(fixSymbol); out.items=fixed.map((t,i)=>({text:t,html:fixSymbol(ctx.texte_fixeFelder[i]),images:imgs(ctx.texte_fixeFelder[i]),category:ctx.rf[i]}));
    } else {
      out.format='match-pairs';
      const rf=ctx.rf||fixed.map((_,i)=>i+1); // rf[k]: movable k belongs to fixed slot rf[k]
      out.items=fixed.map((t,i)=>{const k=rf.indexOf(i+1); return {left:t,left_html:fixSymbol(ctx.texte_fixeFelder[i]),right:mov[k],right_html:fixSymbol(ctx.texte_beweglicheFelder[k])};});
    }
    if(pool){ out.random_pool = Array.isArray(pool[0]) ? pool.map(p=>p.map(fixSymbol)) : pool.map(fixSymbol);
      out.note='page draws n random entries from random_pool on each load; items above are one random draw'; }
  } else out.format='other';
  return out;
}
console.log(JSON.stringify(files.map(extract),null,1));
