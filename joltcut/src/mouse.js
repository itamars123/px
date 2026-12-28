// ---------- mouse: free playhead, drag and drop, right-click menu, handles ----------
const FREE=matchMedia('(hover:hover) and (pointer:fine)').matches,PAD=24;
const headX=()=>PAD+time*pps,timeAt=x=>cl((x-sc().getBoundingClientRect().left+sc().scrollLeft-PAD)/pps,0,P.total||0);
function putHead(){const T=$('track');let h=$('ph');if(!h||!T.contains(h)){h=el('i');h.id='ph';T.append(h)}h.style.left=headX()+'px'}
function follow(){putHead();const S=sc(),W=S.clientWidth,x=headX()-S.scrollLeft;if(playing?x>W-50||x<0:x<8)S.scrollLeft=headX()-60;else if(x>W-8)S.scrollLeft=headX()-W+60}
function mark(t){let m=$('ins');if(t==null){m?.remove();return}if(!m||!m.isConnected){m=el('i');m.id='ins';$('track').append(m)}m.style.left=PAD+t*pps+'px'}
// where a clip dragged to time c lands between the others
function slotOf(c,o){let i=0,t=0;const q=P.clips.filter(x=>x!==o);for(const x of q){if(c>t+x.L/2)i++;t+=x.L}return{i,t:i<q.length?q[i].t0:q.length?q[i-1].t0+q[i-1].L:0}}
const grip=(b,x)=>{const r=b.getBoundingClientRect();return r.width<34?'m':x<r.left+8?'l':x>r.right-8?'r':'m'};

// copy and paste
let clipB=null;const LIST={clip:'clips',ov:'ov',fx:'fx',au:'au'};
function copySel(){const f=find(sel);if(f)clipB={k:f.k,o:JSON.stringify(f.o)};return!!f}
function pasteSel(){if(!clipB)return;const o=JSON.parse(clipB.o);if(o.m&&!media.has(o.m))return;o.id=uid();edit(()=>{if(clipB.k==='clip'){const i=P.clips.findIndex(c=>time<c.t0+c.L-.01);P.clips.splice(i<0?P.clips.length:i+1,0,o)}else{o.start=time;P[LIST[clipB.k]].push(o)}sel=o.id})}

// right-click menu
function closeMenu(){$('menu')?.remove()}
function openMenu(x,y,items){closeMenu();const m=el('div');m.id='menu';m.setAttribute('role','menu');items.forEach(q=>{if(!q){if(m.lastChild&&m.lastChild.tagName!=='HR')m.append(el('hr'));return}const[i,l,fn,key,off]=q,b=el('button',i==='del'?'bad':'',ic(i)+`<span>${esc(l)}</span>`+(key?`<kbd>${key}</kbd>`:''));b.setAttribute('role','menuitem');b.disabled=!!off;b.onclick=()=>{closeMenu();fn()};m.append(b)});
 document.body.append(m);const r=m.getBoundingClientRect();m.style.left=cl(x,6,Math.max(6,innerWidth-r.width-6))+'px';m.style.top=cl(y,6,Math.max(6,innerHeight-r.height-6))+'px';m.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
 m.onkeydown=e=>{const L=[...m.querySelectorAll('button:not(:disabled)')],i=L.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();L[(i+(e.key==='ArrowDown'?1:-1)+L.length)%L.length].focus()}else if(e.key==='Escape'){e.stopPropagation();closeMenu()}else if(e.key===' '||e.key==='Enter')e.stopPropagation()}}
const MOD=/Mac|iP/.test(navigator.platform)?'⌘':'Ctrl+';
function itemMenu(x,y){if(playing)play(false);const f=find(sel),more=toolList.filter(t=>!['split','dup','del'].includes(t.i)).map(t=>[t.i,t.l,t.fn]);
 const paste=['dup',_('הדבק','Paste'),pasteSel,MOD+'V',!clipB];
 openMenu(x,y,f?[['split',_('פיצול','Split'),split,'S'],['dup',_('העתק','Copy'),copySel,MOD+'C'],paste,['dup',_('שכפל','Duplicate'),dup,MOD+'D'],['del',_('מחק','Delete'),removeSel,'Del'],null,...more]:[paste,['split',_('פיצול','Split'),split,'S',!P.clips.length],null,...more,null,['key2',_('עכבר ומקלדת','Mouse and keyboard'),()=>openSheet('keys')]])}
function cutMenu(x,y,id){const c=P.clips.find(q=>q.id===id);if(!c)return;select(id);openMenu(x,y,[['blend',_('מעבר','Transition'),()=>openSheet('trans')],['del',_('בלי מעבר כאן','No transition here'),()=>edit(()=>c.tn={k:'cut',d:.5}),'',c.tn.k==='cut']])}

// dragging from the side panel
const DRAGS=['fx','trans','look','music','sfx','stick','shapes','texts'];
function dropItem(b,k,x,y){const at=document.elementFromPoint(x,y),onTL=at?.closest('.tlw'),onS=at?.closest('#stage');if(!onTL&&!onS)return;const t=onTL?timeAt(x):time,key=b._k,clip=P.clips.find(c=>t>=c.t0&&t<c.t0+c.L)||P.clips.at(-1);
 if(k==='trans'){const L=P.clips.slice(0,-1);if(!L.length)return toast(_('צריך לפחות שני קטעים כדי לשים מעבר ביניהם.','You need at least two clips to put a transition between them.'));const c=L.reduce((a,q)=>Math.abs(q.t0+q.L-t)<Math.abs(a.t0+a.L-t)?q:a);edit(()=>{c.tn={k:key,d:c.tn.d};sel=c.id});const d=Math.min(c.tn.d,c.L*.9);playSpan(c.t0+c.L-d/2-.35,c.t0+c.L+d/2+.35,c.t0+c.L)}
 else if(k==='fx'){const s=clip?clip.t0:Math.min(t,Math.max(0,P.total-1)),n={id:uid(),k:key,start:s,len:clip?clip.L:2,i:.7};edit(()=>{P.fx.push(n);sel=n.id});playSpan(n.start,Math.min(n.start+n.len,n.start+2.5))}
 else if(k==='look'){const h=onTL?find(at.closest('.blk')?.dataset.id):null,o=h&&h.o.look!=null?h.o:onS&&find(sel)?.o.look!=null?find(sel).o:clip;if(o)edit(()=>{o.look=key;sel=o.id})}
 else if(k==='music')addTune(key);else if(k==='sfx'){setTime(t);addTune(key,true)}
 else{setTime(t);const was=sel;b.click();const o=find(sel)?.o;if(onS&&sel!==was&&o?.tr){const r=$('frame').getBoundingClientRect();trSet(o,{x:cl((x-r.left)/r.width-.5,-.5,.5),y:cl((y-r.top)/r.height-.5,-.5,.5)});after();setTime(o.start+Math.min(.5,o.len/2))}}}
function initDrag(){let d=null,mute=false;
 $('body').addEventListener('pointerdown',e=>{mute=false;if(e.pointerType!=='mouse'||e.button||!P||!DRAGS.includes(sheetK))return;const b=e.target.closest('.cell,.emo button')||e.target.closest('.cw')?.querySelector('.cell');if(b)d={b,k:sheetK,x:e.clientX,y:e.clientY}});
 const clean=()=>{d?.g?.remove();d=null;mark(null);document.body.classList.remove('dragging');document.querySelectorAll('.hit').forEach(q=>q.classList.remove('hit'))};
 addEventListener('pointermove',e=>{if(!d)return;if(!d.g){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;const c=d.b.querySelector('canvas');d.g=el('div');d.g.id='ghost';if(c){const q=canvasOf(c.width,c.height);q.getContext('2d').drawImage(c,0,0);d.g.append(q)}d.g.append(el('span','',esc(d.b.textContent)));document.body.append(d.g);document.body.classList.add('dragging')}
  d.g.style.transform=`translate(${e.clientX+12}px,${e.clientY+12}px)`;document.querySelectorAll('.hit').forEach(q=>q.classList.remove('hit'));const at=document.elementFromPoint(e.clientX,e.clientY);if(at?.closest('.tlw')){const t=timeAt(e.clientX);if(d.k==='trans'){const L=P.clips.slice(0,-1).map(c=>c.t0+c.L);mark(L.length?L.reduce((a,q)=>Math.abs(q-t)<Math.abs(a-t)?q:a):null)}else if(d.k==='fx'||d.k==='look'){const c=P.clips.find(c=>t>=c.t0&&t<c.t0+c.L);if(c)$('track').querySelector(`[data-id="${c.id}"]`)?.classList.add('hit')}else mark(d.k==='music'?0:t)}else{mark(null);at?.closest('#stage')?.classList.add('hit')}});
 addEventListener('pointerup',e=>{if(!d)return;const q=d;clean();if(q.g){mute=true;setTimeout(()=>mute=false,60);dropItem(q.b,q.k,e.clientX,e.clientY)}});addEventListener('pointercancel',clean);
 addEventListener('click',e=>{if(mute&&e.isTrusted){mute=false;e.stopPropagation();e.preventDefault()}},true)}

// files dropped from the computer land where they are dropped
function dropFiles(e){const f=[...e.dataTransfer.files];mark(null);if(!f.length)return;if(!P){openP(blank()).then(()=>importFiles(f));return}if(FREE&&e.target.closest?.('.tlw')){const t=timeAt(e.clientX);setTime(t);insAt=slotOf(t).i}importFiles(f)}

function initMouse(){const S=sc(),T=$('track'),F=$('stage');addEventListener('contextmenu',e=>{if(!P||!lastMouse)return;const tl=e.target.closest('.tlw'),st=e.target.closest('#stage');if(!tl&&!st){closeMenu();return}e.preventDefault();
  if(tl){const j=e.target.closest('[data-tn]');if(j)return cutMenu(e.clientX,e.clientY,j.dataset.tn);const b=e.target.closest('.blk');if(b){if(b.dataset.id!==sel)select(b.dataset.id)}else{select(null);if(FREE)setTime(timeAt(e.clientX))}}
  else{const h=hitAt(e.clientX,e.clientY)||activeAt(time).A;if((h?.id||null)!==sel)select(h?.id||null)}itemMenu(e.clientX,e.clientY)});
 let lastMouse=FREE;addEventListener('pointerdown',e=>{lastMouse=e.pointerType!=='touch';if(!e.target.closest('#menu'))closeMenu()},true);addEventListener('blur',closeMenu);addEventListener('resize',closeMenu);
 // lists that run sideways scroll with the wheel
 addEventListener('wheel',e=>{closeMenu();const b=e.target.closest?.('.tabs,#tools,.ideas');if(!b||e.ctrlKey||b.scrollWidth<=b.clientWidth+1||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;e.preventDefault();b.scrollLeft+=e.deltaY*(getComputedStyle(b).direction==='rtl'?-1:1)},{passive:false});
 addEventListener('mouseover',e=>{const b=e.target.closest?.('button[aria-label]');if(b)b.title=b.getAttribute('aria-label')+({undo:` (${MOD}Z)`,redo:` (${MOD}Shift+Z)`,play:' (Space)'}[b.id]||'')});
 addEventListener('keydown',e=>{if(!P||exporting||/TEXTAREA|SELECT/.test(e.target.tagName)||(e.target.tagName==='INPUT'&&e.target.type!=='range'))return;const c=e.ctrlKey||e.metaKey,k=e.code;if(c&&k==='KeyC')copySel();else if(c&&k==='KeyX'){if(copySel())removeSel()}else if(c&&k==='KeyV')pasteSel();else if(k==='Home'){e.preventDefault();setTime(0)}else if(k==='End'){e.preventDefault();setTime(P.total||0)}});
 addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(P&&!clipB&&f.length&&!/TEXTAREA|INPUT/.test(e.target.tagName))importFiles(f)});
 initDrag();if(!FREE)return;document.body.classList.add('free');
 // the ruler moves the playhead, the empty part slides the timeline
 let g=null;S.addEventListener('pointerdown',e=>{const mid=e.button===1;if(e.button>1||(!mid&&e.target.closest('.blk,button')))return;if(e.pointerType==='touch')return;e.preventDefault();const scrub=!mid&&(e.target.closest('.ruler,#ph')||e.clientY<T.getBoundingClientRect().top+26);g={x:e.clientX,s:S.scrollLeft,y:e.clientY,sy:S.scrollTop,scrub,mid,id:e.pointerId};S.setPointerCapture(e.pointerId);if(scrub)setTime(timeAt(e.clientX))});
 S.addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id){if(!e.buttons){const b=e.target.closest('.blk');if(b)b.style.cursor=grip(b,e.clientX)==='m'?'grab':'ew-resize'}return}if(g.scrub)return setTime(timeAt(e.clientX));if(!g.mv&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;g.mv=true;S.style.cursor='grabbing';S.scrollLeft=g.s-(e.clientX-g.x);S.scrollTop=g.sy-(e.clientY-g.y)});
 const end=e=>{if(!g||e.pointerId!==g.id)return;const q=g;g=null;S.style.cursor='';if(!q.scrub&&!q.mv&&!q.mid&&e.type==='pointerup'){select(null);setTime(timeAt(e.clientX))}};S.addEventListener('pointerup',end);S.addEventListener('pointercancel',end);
 addEventListener('dragover',e=>{if(P&&e.target.closest?.('.tlw'))mark(slotOf(timeAt(e.clientX)).t);else mark(null)});addEventListener('dragleave',e=>{if(!e.relatedTarget)mark(null)});
 // corners resize, the round handle turns
 for(const c of['a','b','c'])$('sbox').append(Object.assign(el('i','cn c'+c),{id:'cn-'+c}));$('sbox').append(Object.assign(el('i'),{id:'turn'}));
 F.addEventListener('mousemove',e=>{if(e.buttons||!P)return;F.style.cursor=hitAt(e.clientX,e.clientY)||find(sel)?.o.tr?'move':e.target.closest('#frame')?'pointer':''});
 // the timeline can be made taller or shorter
 const z=el('i');z.id='szr';S.parentElement.append(z);const H=v=>{$('ed').style.setProperty('--tlh',Math.round(cl(v,150,innerHeight*.62))+'px')};try{const v=+localStorage.getItem('jc.tlh');if(v)H(v)}catch(e){}
 z.onpointerdown=e=>{e.preventDefault();e.stopPropagation();z.setPointerCapture(e.pointerId);const h=S.clientHeight,y=e.clientY;z.onpointermove=v=>H(h+y-v.clientY);z.onpointerup=z.onpointercancel=()=>{z.onpointermove=null;try{localStorage.setItem('jc.tlh',S.clientHeight)}catch(e){}}};z.ondblclick=()=>{$('ed').style.removeProperty('--tlh');try{localStorage.removeItem('jc.tlh')}catch(e){}};
 const q=el('button','','?');q.id='keysB';q.setAttribute('aria-label',_('עכבר ומקלדת','Mouse and keyboard'));q.onclick=()=>sheetK==='keys'?closeSheet():openSheet('keys');$('toStart').before(q)}
function keysSheet(A){const g=el('div','keys');for(const[a,b]of[[_('גרירה','Drag'),_('להזיז קטע. מהקצה שלו: לקצר או להאריך','Move a clip. From its edge: trim it')],[_('קליק ימני','Right-click'),_('כל האפשרויות','All the options')],[_('לחיצה כפולה','Double-click'),_('פותח את ההגדרות','Opens its settings')],[_('גרירה מהחלון','Drag from the panel'),_('לשים אפקט, מעבר או שיר על ציר הזמן','Put an effect, transition or song on the timeline')],[_('קבצים מהמחשב','Files from the computer'),_('גוררים ישר לציר הזמן','Drop them right on the timeline')],[_('סרגל הזמן','Time ruler'),_('ללחוץ או לגרור כדי לזוז בזמן','Click or drag to move in time')],[MOD+_('גלגלת','Wheel'),_('זום בציר הזמן','Zoom the timeline')],['Space',_('נגן','Play')],['S',_('פיצול','Split')],[MOD+'C / V',_('העתק','Copy')+' / '+_('הדבק','Paste')],[MOD+'D',_('שכפל','Duplicate')],['Del',_('מחק','Delete')],[MOD+'Z',_('בטל','Undo')],['K',_('נקודת מפתח','Keyframe')]])g.append(el('b','',esc(a)),el('span','',esc(b)));A(g)}
