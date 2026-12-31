// ---------- edit mode: a drawn scene, someone standing behind, titles, camera hits, glow and rain ----------
const SCN=/*SCENES*/,SIMG={},ED={b0:0,back:null,bl:null,bh:{y:0,vy:0,a:0,va:0},busy:0,own:null,run:false,solo:false,len:0};
const EDT={sunset:{fig:'#ffe3c4',far:'#ffd2a8',rim:'#ffc35a',bg:'#fff2e2',sun:[.815,.343]},rain:{fig:'#d9d2ff',far:'#c4c0f2',rim:'#b9a8ff',bg:'#ffffff',lamp:[.844,.225]},own:{fig:'#ffffff',far:'#efeaf6',rim:'#fff1d6',bg:'#ffffff'}};
const editOn=()=>segs.edit!=='off'&&!editing&&!!L8,INTRO=4,hasTitle=()=>!!($('et1').value.trim()||$('et2').value.trim());
for(const k in SCN)loadImg(SCN[k]).then(i=>{SIMG[k]=i;figSoon()}).catch(()=>{});
const sceneImg=()=>segs.edit==='own'?ED.own:SIMG[segs.edit];
// the picture standing behind is any other picture the person added
async function setBack(id,save=true){const ch=chars.find(c=>c.id===id&&c!==cur)||null,my=++ED.busy;if(save)try{localStorage.setItem('hb.back',ch?ch.id:'')}catch(e){}ED.back=ch;armsFor(ch);const old=ED.bl;ED.bl=null;glFree(old);renderBack();if(!ch)return;
 try{const l=await build(ch);if(my!==ED.busy)return;glUpload(l);ED.bl=l}catch(e){console.warn(e);ED.back=null;renderBack()}}
function renderBack(){const L0=chars.filter(c=>c!==cur);$('back').innerHTML=`<button data-b="" aria-pressed="${!ED.back}"><span>${t('hNone')}</span></button>`+L0.map(c=>`<button data-b="${c.id}" aria-pressed="${c===ED.back}" style="background-image:url('${c.thumb||c.src}')"><span></span></button>`).join('')+`<button data-b="+"><span>+ ${t('add')}</span></button>`;[...$('back').querySelectorAll('span')].slice(1,-1).forEach((s,i)=>s.textContent=L0[i].name?.[L]||L0[i].name?.en||L0[i].name||'')}
const replay=()=>{if(!playing)togglePlay();ED.b0=Math.ceil(sim.beats);ED.run=hasTitle()};
// snap up on the beat, sink softly: the classic edit bop
const edEnv=(f,a=.13,d=.52)=>{f=frac(f);const q=f<a?sstep(0,a,f):Math.exp(-(f-a)/d);return q};
// The edit move, tuned to measurements of hand-made edits: over a bar the figure glides to one side and drifts back in time for the next bar, never jumping.
// Every beat the head dips about a tenth of its height; the chest goes most of the way with it and the waist hardly at all, so the head never slides on a frozen body.
const SWK=[[0,0,0],[.3,.06,.45],[.65,.36,1],[1,.71,.85],[1.4,.95,.35],[1.75,1,0],[2.3,.93,-.12],[2.8,.84,-.3],[3.3,.52,-.85],[3.7,.15,-.75],[4,0,0]];
function sweep(b,lag=0){const u=(((b-lag)%4)+4)%4;let i=0;while(i<SWK.length-2&&u>=SWK[i+1][0])i++;const[x0,y0,m0]=SWK[i],[x1,y1,m1]=SWK[i+1],h=x1-x0,q=(u-x0)/h;return(2*q**3-3*q*q+1)*y0+(q**3-2*q*q+q)*h*m0+(-2*q**3+3*q*q)*y1+(q**3-q*q)*h*m1}
// down onto the beat, a softer way back up, a hint of lift before the next one
const beatNod=(b,lag=0)=>{const q=frac(b-lag+.5)-.5;return q<0?Math.exp(-((q/.2)**2)):Math.exp(-((q/.27)**2))-.12*Math.exp(-(((q-.46)/.12)**2))},mixv=(a,b,s)=>a+(b-a)*s;
function edPose(sm,b,dir){const p=pose(sm,false),R=L8.headR,k=reduce?.4:1,front=dir>0,lag=front?0:.08,am=front?1:.7,s=sweep(b,lag+.06),sb=sweep(b,lag),sw0=sweep(b,lag-.08),s2=sweep(b,lag+.14),nk=Math.min(1.5,S.nod/55),n=beatNod(b,lag)*nk,nh=beatNod(b,lag+.04)*nk,ti=(.4+S.tilt/50)*k;
 return{...p,v:Math.max(0,beatNod(b,lag)),rx:dir*mixv(.05,-.07,sw0)*k*am,ry:.07*n*k,rr:dir*mixv(.7,-.9,sw0)*k*am,ba:dir*(mixv(1.4,-1.8,sb)*am)*k,sr:dir*(mixv(-2.6,3,s2)+1.1*n)*k*am,bx:0,by:.05*n*R*k,hx:dir*mixv(.03,-.05,s)*R*k*am,hy:.05*nh*R*k,hr:dir*(mixv(1.2,-3.4,s)*am-.7*nh)*ti,hs:1,allY:0,allR:0,turn:dir*mixv(.32,-.36,s)*k,pitch:.5*nh*k,blink:reduce?0:Math.max(0,1-Math.abs(((b%8)+8)%8-3.6)/.26),upR:0,upS:1,upSx:1,shrug:0}}
function edFigure(W,H,l,ch,sm,b,dir,cam,place){const k8=L8,kc=cur;L8=l;cur=ch;try{
  const p=edPose(sm,b,dir),e=l.r.head.ellipse,q=edPose(sm,b-.09,dir),hs={y:q.hy,a:q.hr},m=Math.min(W,H),[fx,fy,fr]=place;let s=fr*m/e.ry;const px=fx*W,py=fy*H,need=(H*1.14-py)/Math.max(1,l.bbox.y1-e.cy);{const hy=Math.max(0,...l.limbs.filter(q=>q.kind==='arm').map(q=>Math.max(q.P[1][1],q.P[q.P.length-1][1])));if(hy>e.cy)s=Math.max(s*.68,Math.min(s,(H*.88-py)/(hy-e.cy)))}
  s=Math.min(Math.max(s,need),s*1.9);
  const[z,ro,ox,oy]=cam,base=[s,0,0,s,px-e.cx*s+p.rx*L8.headR*s,py-e.cy*s+p.ry*L8.headR*s];let V=mul(mul(Tm(W/2+ox,H/2+oy),RS(0,0,ro,z,z)),mul(Tm(-W/2,-H/2),mul(base,RS(e.cx,l.bbox.y1,p.rr))));
  if(glOK){renderGL(W,H,V,boneMatrices(p,{...sm,beats:b,hs,ed:1},false));return[glc,p]}
  let y;[fgC,y]=fit2(fgC,W,H);y.setTransform(...V);l.sheets.forEach(s2=>y.drawImage(s2.canvas,0,0,l.w,l.h));return[fgC,p]}finally{L8=k8;cur=kc}}
let eA=null,eB=null,eS=null,eM=null,eT=null;
const tint=(x,W,H,src,c)=>{x.globalCompositeOperation='multiply';x.fillStyle=c;x.fillRect(0,0,W,H);x.globalCompositeOperation='destination-in';x.drawImage(src,0,0,W,H);x.globalCompositeOperation='source-over'};
// a soft coloured copy of a shape: shrink it, colour it, let the browser smooth it back up (works in every browser)
function soft(src,W,H,c,div){const w=Math.max(4,Math.round(W/div)),h=Math.max(4,Math.round(H/div));let a,b2;[eS,a]=fit2(eS,w*2,h*2);a.drawImage(src,0,0,w*2,h*2);[eM,b2]=fit2(eM,w,h);b2.drawImage(eS,0,0,w,h);if(c){b2.globalCompositeOperation='source-in';b2.fillStyle=c;b2.fillRect(0,0,w,h);b2.globalCompositeOperation='source-over'}return eM}
const big=(x,s,W,H,dx=0,dy=0)=>{x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(s,dx,dy,W,H)};
function edRim(W,H,src,c,m,flip){let y;[eT,y]=fit2(eT,W,H);y.drawImage(src,0,0,W,H);y.globalCompositeOperation='source-in';y.fillStyle=c;y.fillRect(0,0,W,H);y.globalCompositeOperation='destination-out';y.drawImage(src,(flip?1:-1)*m*.007,m*.005,W,H);y.globalCompositeOperation='source-over';return eT}
function edTitle(x,W,H,b){x.setTransform(1,0,0,1,0,0);x.fillStyle='#000';x.fillRect(0,0,W,H);if(b<0)return;const m=Math.min(W,H),rain=segs.edit==='rain',cs=rain?['#ffe1ff','#c96bff']:['#fff0cd','#ff8a3c'],ff=rain?'Bangers,Karantina,Rubik,sans-serif':'"New Rocker",Karantina,Rubik,sans-serif';
 [[$('et1').value.trim(),.36,.135,0,1.1],[$('et2').value.trim(),.54,.085,1.5,1.3]].forEach(([s,fy,k,at,d])=>{if(!s||b<at)return;const q=b-at,n=Math.max(1,Math.ceil([...s].length*Math.min(1,q/d)));let fs=m*k;const he=/[\u0590-\u08ff]/.test(s);if(he)fs*=1.35;x.save();x.direction=he?'rtl':'ltr';x.textAlign='center';x.textBaseline='middle';x.font=`700 ${fs}px ${ff}`;const w=x.measureText(s).width;if(w>W*.88){fs*=W*.88/w;x.font=`700 ${fs}px ${ff}`}
  const y=H/2+(fy-.46)*m,g=x.createLinearGradient(0,y-fs*.5,0,y+fs*.5);g.addColorStop(0,cs[0]);g.addColorStop(1,cs[1]);x.translate(W/2,y);const z=1+.12*Math.exp(-q/.12);x.scale(z,z);x.translate(-W/2,-y);x.textAlign=he?'right':'left';const x0=he?W/2+x.measureText(s).width/2:W/2-x.measureText(s).width/2,str=[...s].slice(0,n).join('');x.shadowColor=cs[1];x.shadowBlur=fs*(.3+.6*Math.exp(-q/.2));x.fillStyle=g;x.fillText(str,x0,y);x.shadowBlur=0;x.globalAlpha=.8*Math.exp(-q/.2);x.fillStyle='#fff';x.fillText(str,x0,y);x.restore()})}
function edRain(x,W,H,b,near){const m=Math.min(W,H),z=loopB>=4?loopB:16;x.save();x.lineCap='round';x.strokeStyle='#e6e4ff';dots.forEach((d,i)=>{if(near&&i%3)return;const n=(near?5:3)+d.k,y=frac(d.y+b*n*2/z*4)*1.25-.15,l=m*(near?.085:.05)*(.6+d.s);x.globalAlpha=(near?.3:.2)+.25*d.s;x.lineWidth=m*(near?.0028:.0016)*(.7+d.s);x.beginPath();x.moveTo(d.x*1.1*W-y*W*.06,y*H);x.lineTo(d.x*1.1*W-y*W*.06-l*.1,y*H+l);x.stroke()});x.restore()}
function edSolo(x,W,H,sm,k){const two=!!ED.bl,i=two?Math.floor(k/8):0,back=i>0,l=back?ED.bl:L8,ch=back?ED.back:cur,q=k-i*8,bb=l.bbox,s=Math.min(W*.96/(bb.x1-bb.x0),H*.88/(bb.y1-bb.y0));x.setTransform(1,0,0,1,0,0);x.fillStyle='#00ff00';x.fillRect(0,0,W,H);const k8=L8,kc=cur;L8=l;cur=ch;try{const p=edPose(sm,q,1),o=edPose(sm,q-.09,1),V=mul([s,0,0,s,W/2-(bb.x0+bb.x1)/2*s,H-bb.y1*s],RS((bb.x0+bb.x1)/2,bb.y1,p.allR));if(glOK){renderGL(W,H,V,boneMatrices(p,{...sm,beats:q,hs:{y:o.hy,a:o.hr},ed:1},false));x.drawImage(glc,0,0,W,H)}}finally{L8=k8;cur=kc}}
function drawEdit(x,W,H,sm,o){let k=o.loop?sm.beats:sm.beats-ED.b0;const intro=!o.loop&&ED.run?INTRO:0;
 if(!o.loop){if(intro&&k<INTRO)return edTitle(x,W,H,k);k-=intro;if(!ED.run&&k<0)k=sm.beats;if(ED.solo){const n=ED.len,s=8*(ED.bl?2:1);if(k>=n+s){x.setTransform(1,0,0,1,0,0);const q=(k-n-s)/.7;x.fillStyle='#000';x.fillRect(0,0,W,H);x.globalAlpha=Math.max(0,1-q);x.fillStyle='#fff';x.fillRect(0,0,W,H);x.globalAlpha=1;return}if(k>=n)return edSolo(x,W,H,sm,k-n)}}
 const st=segs.edit,Q=EDT[st],m=Math.min(W,H),fxk=S.fx/45,pk=.35+S.punch/30,b=Math.max(0,k),n=Math.floor(b),f=b-n,bar=Math.floor(n/4),down=n%4===0,live=!o.loop&&!reduce,first=reduce?0:(live?Math.exp(-(b%8)/.45):0),e=edEnv(b,.08,.42),amt=reduce?.3:1;
 // the street stands still; only a quick zoom opens each section
 const z=1.02+(live&&b<8?.3:.07)*first*pk*amt,ro=0,ox=0,oy=m*(live&&b<8?.07:.012)*first*pk*amt;
 const cam=d=>[1+(z-1)*d,ro*(.5+.5*d),ox*d,(oy+(z-1)*m*.06)*d];
 x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.fillStyle='#15121c';x.fillRect(0,0,W,H);
 const im=sceneImg(),c6=cam(.62);let to=(u,v)=>[u*W,v*H];
 if(im){const iw=im.width||im.naturalWidth,ih=im.height||im.naturalHeight,s=Math.max(W/iw,H/ih)*1.03;x.save();x.translate(W/2+c6[2],H/2+c6[3]);x.rotate(c6[1]*PI/180);x.scale(c6[0]*s,c6[0]*s);x.imageSmoothingQuality='high';x.drawImage(im,-iw/2,-ih/2);x.restore();to=(u,v)=>[W/2+c6[2]+(u-.5)*iw*s*c6[0],H/2+c6[3]+(v-.5)*ih*s*c6[0]]}
 const lamp=Q.sun||Q.lamp;if(lamp){const[a,c]=to(...lamp);x.globalCompositeOperation='lighter';glow(x,a,c,m*(Q.sun?.5:.22)*(1+.12*e),Q.sun?'#ff9a2e':'#ffb347',(Q.sun?.34:.3)*(.7+.5*e*fxk));if(Q.sun)glow(x,a,c,m*.16*(1+.2*e),'#fff3c4',.6);x.globalCompositeOperation='source-over'}
 if(st==='rain'){const bolt=n%8===0?Math.exp(-f/.34):0;if(bolt>.02&&amt===1){x.globalAlpha=.32*bolt*Math.min(1.4,fxk);x.fillStyle='#dcd6ff';x.fillRect(0,0,W,H);x.globalAlpha=1}edRain(x,W,H,b,false)}
 const tall=H>W*1.2,y0=tall?.44:.45,two=!!ED.bl;let bx,two2=1;
 if(two){const[src,p]=edFigure(W,H,ED.bl,ED.back,sm,b-.03,-1,cam(.84),[tall?.33:.35,y0-(tall?.075:.13),tall?.165:.155]);[eA,bx]=fit2(eA,W,H);bx.drawImage(src,0,0,W,H);tint(bx,W,H,src,Q.far);
  const au=$('aura').checked,u=live?b:8,vis=au?sstep(.02,.75,u):1,gl=au?sstep(.9,1.5,u):0,c=$('auraC').value;
  if(au&&gl<1){bx.globalCompositeOperation='source-atop';bx.globalAlpha=.6*(1-gl);bx.fillStyle='#07050c';bx.fillRect(0,0,W,H);bx.globalAlpha=1;bx.globalCompositeOperation='source-over'}
  x.globalAlpha=.4*vis;big(x,soft(eA,W,H,'#0a0612',26),W,H,0,m*.02);x.globalAlpha=1;
  if(gl>0){x.globalCompositeOperation='lighter';x.globalAlpha=Math.min(1,gl*(.55+.4*e));big(x,soft(eA,W,H,c,40),W,H);x.globalAlpha=gl;for(const[a,d]of[[1,0],[-1,0],[0,1],[0,-1]])big(x,soft(eA,W,H,c,12),W,H,a*m*.008,d*m*.008);x.globalAlpha=gl*.8;x.globalCompositeOperation='source-over';x.globalAlpha=1}
  two2=vis}
 const[src]=edFigure(W,H,L8,cur,sm,b,1,cam(1),[two?(tall?.62:.63):.5,y0,tall?.165:.165]);let fxx;[eB,fxx]=fit2(eB,W,H);fxx.drawImage(src,0,0,W,H);tint(fxx,W,H,src,Q.fig);
 if(two){const s=soft(eB,W,H,'#08040e',22);bx.globalCompositeOperation='source-atop';bx.globalAlpha=.6;big(bx,s,W,H,-m*.03,m*.012);bx.globalAlpha=1;bx.globalCompositeOperation='source-over';x.globalAlpha=two2;x.drawImage(eA,0,0)}
 else{x.globalAlpha=.4;big(x,soft(eB,W,H,'#0a0612',26),W,H,0,m*.02)}
 x.globalAlpha=1;x.drawImage(eB,0,0);
 x.globalCompositeOperation='lighter';x.globalAlpha=(.2+.12*e)*Math.min(1.3,fxk);x.drawImage(edRim(W,H,eB,Q.rim,m,false),0,0);x.globalAlpha=1;
 if(Q.sun){const g=x.createLinearGradient(W,0,W*.35,H*.9);g.addColorStop(0,'#ffb84d');g.addColorStop(.25,'#ffb84d22');g.addColorStop(.5,'#ffb84d00');x.globalAlpha=(.13+.13*e)*Math.min(1.4,fxk);x.fillStyle=g;x.fillRect(0,0,W,H);x.globalAlpha=1;dots.slice(0,40).forEach(d=>{const y=1-frac(d.y+b*d.k/16);x.globalAlpha=.55*d.s;x.fillStyle='#ffe2a6';x.beginPath();x.arc(frac(d.x+.02*Math.sin(PI*(b/8+d.s*2)))*W,y*H,m*.0028*(.5+d.s),0,7);x.fill()});x.globalAlpha=1}
 x.globalCompositeOperation='source-over';if(st==='rain')edRain(x,W,H,b,true);
 const v=x.createRadialGradient(W/2,H*.45,m*.35,W/2,H*.47,Math.hypot(W,H)*.6);v.addColorStop(0,'#00000000');v.addColorStop(1,'#000000a6');x.fillStyle=v;x.fillRect(0,0,W,H);
 {let y;[eT,y]=fit2(eT,W,H);y.drawImage(x.canvas,0,0,W,H);x.globalCompositeOperation='screen';x.globalAlpha=.14+.08*e;big(x,soft(eT,W,H,null,24),W,H);x.globalCompositeOperation='source-over';x.globalAlpha=1}
 if($('cap').value.trim())caption(x,W,H,{v:e},b)}
// controls
$('edit').addEventListener('click',e=>{const v=e.target.closest('button')?.dataset.v;if(!v)return;if(v==='own'&&!ED.own)$('bgFile').click();editSync();if(v!=='off'){if(!ED.asp){ED.asp=1;setSeg('aspect','square');setSeg('fmt','video');setSeg('len','16')}replay()}});
function editSync(){$('editMore').hidden=segs.edit==='off';$('ownRow').hidden=segs.edit!=='own';if(segs.edit!=='off')armsFor(cur);handsNote();if($('back').childElementCount<1)renderBack();if(document.fonts)for(const f of['New Rocker','Bangers','Karantina'])document.fonts.load(`700 40px "${f}"`,'אבABc').catch(()=>{})}
$('back').addEventListener('click',e=>{const b=e.target.closest('[data-b]')?.dataset.b;if(b==null)return;if(b==='+'){ED.adding=true;$('file').click();return}setBack(b);replay()});
function handsNote(){$('handsNote').hidden=!cur?.custom||cur.rig.arms!==0||(cur.rig.limbs||[]).some(l=>l.kind==='arm'&&(l.on||l.found))}
['hands','blink'].forEach(id=>$(id).addEventListener('input',saveSettings));
$('handsPick').onclick=()=>{if(!cur?.custom)return;for(const id of LIMB_IDS.arm)if(lvl(id)<1||!(cur.rig.limbs||[]).some(l=>l.id===id))setLevel(id,2,{silent:true});startEdit();$('stage').scrollIntoView({block:'nearest'})};
$('ownPick').onclick=()=>$('bgFile').click();
$('bgFile').addEventListener('change',async()=>{const f=$('bgFile').files[0];$('bgFile').value='';if(!f)return;try{const u=await new Promise((r,j)=>{const q=new FileReader();q.onload=()=>r(q.result);q.onerror=j;q.readAsDataURL(f)}),i=await loadImg(u),k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),c=canvasOf(Math.round(i.naturalWidth*k),Math.round(i.naturalHeight*k));c.getContext('2d').drawImage(i,0,0,c.width,c.height);ED.own=c;setSeg('edit','own');editSync();if(idb)idb.transaction('chars','readwrite').objectStore('chars').put({id:'_editbg',src:c.toDataURL('image/jpeg',.88)});replay();figSoon()}catch(e){toast(t('badImg'))}});
['et1','et2'].forEach(id=>$(id).addEventListener('input',()=>{saveSettings()}));['aura','auraC','green'].forEach(id=>$(id).addEventListener('input',saveSettings));$('replay').onclick=replay;
