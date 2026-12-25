// ---------- media ----------
let ac=null;const audioCtx=()=>ac||(ac=new(window.AudioContext||window.webkitAudioContext)());
const decode=async blob=>{try{const A=new OfflineAudioContext(2,44100,44100);return await A.decodeAudioData(await blob.arrayBuffer())}catch(e){return null}};
function peaks(buf){const n=Math.min(4000,Math.ceil(buf.duration*40)),d=buf.getChannelData(0),s=d.length/n,p=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=Math.floor(i*s);j<(i+1)*s;j+=16)m=Math.max(m,Math.abs(d[j]||0));p[i]=m}return p}
const evt=(o,ok,ms=12000)=>new Promise((r,j)=>{const t=setTimeout(()=>j(new Error('timeout')),ms);o.addEventListener(ok,()=>{clearTimeout(t);r()},{once:true});o.addEventListener('error',()=>{clearTimeout(t);j(new Error('media'))},{once:true})});
function newVideo(url){const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;return v}
async function loadMedia(r){ // r: stored record {id,kind,name,blob,tune,sfx}
 if(media.has(r.id))return media.get(r.id);const m={...r};
 if(r.tune||r.sfx){m.buf=await synth(r.tune?'tune':'sfx',r.tune||r.sfx);m.dur=m.buf.duration;m.pk=peaks(m.buf);if(r.tune){m.bpm=TUNES[String(r.tune).split('~')[0]].bpm;m.off=0}}
 else if(r.kind==='bop'){const i=await createImageBitmap(r.blob);m.img=canvasOf(i.width,i.height);m.img.getContext('2d').drawImage(i,0,0);m.w=r.fw;m.h=r.fh;m.dur=0;m.cell=canvasOf(r.fw,r.fh);const c=canvasOf(r.fw,r.fh);c.getContext('2d').drawImage(m.img,0,0,r.fw,r.fh,0,0,r.fw,r.fh);m.strip=thumbOf(c,r.fw,r.fh)}
 else if(r.kind==='audio'){m.buf=await decode(r.blob);if(!m.buf)throw new Error('audio');m.dur=m.buf.duration;m.pk=peaks(m.buf);if(m.dur>3)Object.assign(m,detectBeat(m.buf))}
 else{m.url=URL.createObjectURL(r.blob);
  if(r.kind==='image'){const i=new Image();i.src=m.url;await i.decode();const k=Math.min(1,2560/Math.max(i.naturalWidth,i.naturalHeight));m.w=Math.round(i.naturalWidth*k);m.h=Math.round(i.naturalHeight*k);m.img=canvasOf(m.w,m.h);m.img.getContext('2d').drawImage(i,0,0,m.w,m.h);m.strip=thumbOf(m.img,m.w,m.h)}
  else{const v=newVideo(m.url);await evt(v,'loadeddata');m.dur=v.duration;if(!isFinite(m.dur)){v.currentTime=1e7;await evt(v,'seeked').catch(()=>{});m.dur=v.duration;if(!isFinite(m.dur))m.dur=v.currentTime||5}m.w=v.videoWidth;m.h=v.videoHeight;if(!m.w)throw new Error('video');
   const n=cl(Math.ceil(m.dur),2,12),th=TH,tw=Math.round(th*m.w/m.h),c=canvasOf(tw*n,th),x=c.getContext('2d');for(let i=0;i<n;i++){v.currentTime=Math.min(m.dur-.05,m.dur*(i+.3)/n);await evt(v,'seeked',4000).catch(()=>{});x.drawImage(v,tw*i,0,tw,th)}m.strip={url:c.toDataURL('image/jpeg',.6),n,tw};v.removeAttribute('src');v.load();
   if(r.blob.size<4e8)decode(r.blob).then(b=>{m.buf=b;if(b){m.pk=peaks(b);drawTL()}})}}
 media.set(r.id,m);return m}
const thumbOf=(src,w,h)=>{const c=canvasOf(TH*w/h,TH);c.getContext('2d').drawImage(src,0,0,c.width,TH);return{url:c.toDataURL('image/jpeg',.7),n:1,tw:c.width}};
async function importFiles(files,to='clip'){
 const list=[...files];if(!list.length)return;busy(_('טוען קבצים','Loading files'));const made=[];
 for(const[i,f]of list.entries()){busy(_('טוען קבצים','Loading files')+` ${i+1}/${list.length}`,(i+.5)/list.length);
  const ext=(f.name||'').split('.').pop().toLowerCase(),kind=/^image/.test(f.type)||/^(png|jpe?g|webp|gif|avif)$/.test(ext)?'image':/^audio/.test(f.type)||/^(mp3|m4a|wav|ogg|aac|flac)$/.test(ext)?'audio':'video';
  try{const r={id:uid(),kind,name:(f.name||kind).slice(0,60),blob:f};const m=await loadMedia(r);await put('m',r);made.push(m)}catch(e){console.warn(e);toast(_('לא הצלחתי לפתוח את ','Could not open ')+(f.name||''))}}
 busy(null);if(!made.length)return;
 edit(()=>{for(const m of made){if(m.kind==='audio')P.au.push({id:uid(),m:m.id,start:P.au.length?Math.min(time,P.total||0):0,in:0,len:Math.min(m.dur,Math.max(P.dur||0,1e9)),vol:.9,fi:0,fo:.5});
   else if(to==='ov'){const c=mkClip(m),o={...c,type:'media',start:time,len:m.kind==='video'?m.dur:3,tr:{...newTr(),s:.5},blend:'normal',rd:0};P.ov.push(o);sel=o.id}
   else if(typeof to==='object'){const c=to.replace;c.m=m.id;c.in=0;if(m.kind==='video')c.src=Math.min(m.dur,(c.len||2.5)*mean(c)||m.dur);else c.len=c.L||2.5}
   else{const c=mkClip(m),i=insertIndex();P.clips.splice(i,0,c);layout();if(P.clips.length===1)autoAr(m);insAt=i+1;sel=null}}});insAt=null;fitTL();
 for(const a of P.au)trimAu(a);after()}
let insAt=null;const insertIndex=()=>{if(insAt!=null)return insAt;const f=find(sel);if(f?.k==='clip')return P.clips.indexOf(f.o)+1;return P.clips.length};
const autoAr=m=>{const r=m.w/m.h;P.ar=r>1.3?'16:9':r>.9?'1:1':'9:16'};
const trimAu=a=>{const m=media.get(a.m);if(P.dur>0&&a.len>P.dur-a.start&&a.start<P.dur)a.len=Math.max(.2,Math.min(m.dur-a.in,P.dur-a.start))};
const pick=(accept,multi,cb)=>{const i=el('input');i.type='file';i.accept=accept;i.multiple=multi;i.style.display='none';document.body.append(i);i.onchange=()=>{cb(i.files);i.remove()};i.click()};

// ---------- text ----------
const FONTS=['Rubik','Heebo','Karantina','Secular One','Suez One','Varela Round','Amatic SC','Frank Ruhl Libre','Rubik Glitch','Rubik Bubbles','Rubik Wet Paint','Bungee'];
const TSTY={plain:{f:'#ffffff',sh:1},outline:{f:'#ffffff',st:'#000000',sw:.16},yellow:{f:'#ffe135',st:'#000000',sw:.18},box:{f:'#000000',bg:'#ffffff'},boxRed:{f:'#ffffff',bg:'#ff3b30'},neon:{f:'#ffffff',gl:'#ff2fd0',st:'#ff2fd0',sw:.05},neonB:{f:'#eaffff',gl:'#00c8ff',st:'#00c8ff',sw:.05},fire:{f:'#fff2a0',f2:'#ff3d00',st:'#3a0800',sw:.12},mint:{f:'#c9ffe5',f2:'#00c48c',st:'#00382a',sw:.12},chrome:{f:'#ffffff',f2:'#8a93a6',st:'#1b1f2a',sw:.1},hollow:{f:'transparent',st:'#ffffff',sw:.05},offset:{f:'#ffffff',of:'#ff3b30',st:'#000000',sw:.06}};
// generated styles: shape of the lettering x colour palette
const PAL={white:['לבן','White','#ffffff','#111111','#ff4d2e'],sun:['שמש','Sun','#ffe135','#1a1200','#ff7a00'],red:['אדום','Red','#ff3b30','#2a0000','#ffd0c8'],pink:['ורוד','Pink','#ff5fb0','#33001c','#ffe0f2'],sky:['שמיים','Sky','#4fc3ff','#00203a','#e6f7ff'],lime:['ליים','Lime','#b6ff3c','#132400','#f3ffd6'],violet:['סגול','Violet','#a884ff','#170038','#f0e8ff'],orange:['כתום','Orange','#ff8a1f','#2d1100','#ffe7c7'],mint:['מנטה','Mint','#4dffc3','#00281c','#e0fff4'],ice:['קרח','Ice','#d8f4ff','#0b2b45','#7ecbff'],gold:['זהב','Gold','#ffd76a','#3a2300','#fff6d8'],black:['שחור','Black','#111111','#ffffff','#ffe135'],blood:['דם','Blood','#c40018','#ffffff','#ffb3b3'],toxic:['רעיל','Toxic','#7dff00','#0a1f00','#f6ff00']};
const LET={line:{n:['מתאר','Outline'],f:p=>({f:p[2],st:p[3],sw:.17})},glow:{n:['ניאון','Neon'],f:p=>({f:p[4],gl:p[2],st:p[2],sw:.05})},box:{n:['קופסה','Box'],f:p=>({f:p[3],bg:p[2]})},grad:{n:['מעבר צבע','Gradient'],f:p=>({f:p[4],f2:p[2],st:p[3],sw:.12})},pop:{n:['צל קשיח','Hard shadow'],f:p=>({f:p[2],of:p[3],od:.09})},deep:{n:['תלת־ממד','3D block'],f:p=>({f:p[2],dp:p[3],st:p[3],sw:.06})},hollow:{n:['חלול','Hollow'],f:p=>({f:'transparent',st:p[2],sw:.055})},twin:{n:['מתאר כפול','Double line'],f:p=>({f:p[2],st:p[3],sw:.14,st2:p[4],sw2:.3})},manga:{n:['מנגה','Manga'],f:p=>({f:p[2],st:p[3],sw:.12,st2:'#ffffff',sw2:.26,sk:-.2})}};
const styOf=id=>{if(TSTY[id])return TSTY[id];const[a,b]=String(id).split('~');return LET[a]?.f(PAL[b]||PAL.white)||TSTY.plain};
CAT.text=[];{const ks=['pop','slam','up','spin','fade','door','squash','drop','flick'];for(const a of ks)for(const b in PAL)for(const l in LET)CAT.text.push({id:`${l}~${b}`,ai:a,n:[0,1].map(i=>`${LET[l].n[i]} · ${PAL[b][i]} · ${ANIM[a].n[i]}`),f:l})}
const TMODE={all:['הכול','All'],type:['הקלדה','Typing'],words:['מילה מילה','Word by word'],solo:['מילה אחת','One word'],karaoke:['הדגשה','Highlight']};
let fontVer=0;const loadFont=f=>document.fonts?document.fonts.load(`700 40px "${f}"`,'אבגABCéЖяسلم').then(()=>{fontVer++;dirty=true}).catch(()=>{}):0;
const tCache=new Map();
function textPic(o,lt,W,H){
 const words=o.text.split(/(\s+)/),real=words.filter(w=>w.trim()),n=real.length,span=Math.min(o.len*.8,Math.max(.3,n*.32)),u=cl(lt/span,0,1);let shown=o.text,hi=-1;
 if(o.tm==='type')shown=[...o.text].slice(0,Math.ceil(u*[...o.text].length)).join('');else if(o.tm==='words'){let k=Math.min(n,Math.floor(u*n)+1),s='';for(const w of words){if(w.trim()&&k--<=0)break;s+=w}shown=s}
 else if(o.tm==='solo')shown=real[Math.min(n-1,Math.floor(cl(lt/o.len,0,.999)*n))]||'';else if(o.tm==='karaoke')hi=Math.floor(cl(lt/o.len,0,.999)*n);
 const key=[o.id,shown,hi,W,H,o.font,o.size,o.sty,o.color,o.al2,o.sp,fontVer].join('|');let e=tCache.get(key);if(e)return e;
 const st={...styOf(o.sty)};if(o.color){if(st.bg)st.bg=o.color;else{st.f=o.color;delete st.f2}}
 const fs=Math.min(W,H)*.1*(o.size||1),pad=fs*.7,m=canvasOf(4,4).getContext('2d'),font=`${o.font==='Amatic SC'||o.font==='Karantina'?700:900} ${fs}px "${o.font||'Rubik'}",system-ui,sans-serif`;m.font=font;try{m.letterSpacing=(o.sp||0)*fs*.2+'px'}catch(e){}
 const wrap=s=>{const r=[];for(const ln of s.split('\n')){let l='';for(const w of ln.split(' ')){const q=l?l+' '+w:w;if(l&&m.measureText(q).width>W*.88){r.push(l);l=w}else l=q}r.push(l)}return r};
 const full=wrap(o.tm==='solo'?shown:o.text);let left=[...shown].length,lines=o.tm==='solo'?full:full.map(l=>{const a=[...l],k=a.slice(0,Math.max(0,left)).join('');left-=a.length+1;return k});
 const lh=fs*1.16,w=Math.max(1,...full.map(l=>m.measureText(l).width))+pad*2,h=lh*full.length+pad*2,c=canvasOf(w,h),x=c.getContext('2d');x.font=font;try{x.letterSpacing=(o.sp||0)*fs*.2+'px'}catch(e){}x.textBaseline='middle';x.lineJoin='round';const rtl=/[\u0590-\u06ff]/.test(o.text);x.direction=rtl?'rtl':'ltr';x.textAlign='center';let wi=0;
 lines.forEach((l,i)=>{const cy=pad+lh*(i+.5),lw=m.measureText(l).width,fw=m.measureText(full[i]).width,al=o.al2||'c';let cx=w/2;if(al==='l')cx=pad+lw/2;if(al==='r')cx=w-pad-lw/2;if(o.tm==='type'&&al==='c')cx=rtl?w/2+(fw-lw)/2:w/2-(fw-lw)/2;if(!l)return;
  if(st.bg){x.fillStyle=st.bg;x.beginPath();x.roundRect(cx-lw/2-fs*.24,cy-lh*.5,lw+fs*.48,lh*1.0,fs*.16);x.fill()}
  if(st.sk){x.save();x.translate(cx,cy);x.transform(1,0,st.sk,1,0,0);x.translate(-cx,-cy)}
  if(st.of){x.fillStyle=st.of;x.fillText(l,cx+fs*(st.od||.07),cy+fs*(st.od||.07))}
  if(st.dp){x.fillStyle=st.dp;for(let q=12;q>0;q--)x.fillText(l,cx+q*fs*.011,cy+q*fs*.013)}
  if(st.st2){x.strokeStyle=st.st2;x.lineWidth=fs*st.sw2;x.strokeText(l,cx,cy)}
  if(st.gl){x.shadowColor=st.gl;x.shadowBlur=fs*.55;x.strokeStyle=st.gl;x.lineWidth=fs*.05;x.strokeText(l,cx,cy);x.strokeText(l,cx,cy)}
  if(st.sh){x.shadowColor='#000000aa';x.shadowBlur=fs*.14;x.shadowOffsetY=fs*.04}
  if(st.sw){x.strokeStyle=st.st;x.lineWidth=fs*st.sw;x.strokeText(l,cx,cy)}
  let g=st.f;if(st.f2){g=x.createLinearGradient(0,cy-lh*.4,0,cy+lh*.4);g.addColorStop(.15,st.f);g.addColorStop(.85,st.f2)}x.fillStyle=g;if(g!=='transparent')x.fillText(l,cx,cy);x.shadowColor='transparent';x.shadowBlur=0;x.shadowOffsetY=0;if(st.sk)x.restore();
  if(hi>=0){const ws=l.split(' ');let pos=0;const sp=m.measureText(' ').width;for(const q of ws){const qw=m.measureText(q).width;if(q&&wi===hi){const X=rtl?cx+lw/2-pos-qw/2:cx-lw/2+pos+qw/2;x.fillStyle=st.bg?'#ffe135':(o.sty==='yellow'?'#ff4d2e':'#ffe135');x.fillText(q,X,cy)}if(q)wi++;pos+=qw+sp}}});
 e={c,w:c.width,h:c.height,key};if(tCache.size>240)tCache.clear();tCache.set(key,e);return e}

// ---------- shapes ----------
const SHAPES={rect:['מלבן','Rectangle'],round:['מעוגל','Rounded'],circle:['עיגול','Circle'],ring:['טבעת','Ring'],tri:['משולש','Triangle'],star:['כוכב','Star'],heart:['לב','Heart'],arrow:['חץ','Arrow'],line:['קו','Line'],burst:['פיצוץ','Burst'],bubble:['בועת דיבור','Speech bubble'],bolt:['ברק','Bolt'],hexa:['משושה','Hexagon'],cross:['איקס','Cross'],frame:['מסגרת','Frame'],speedl:['קווי מהירות','Speed lines']};
function shapePic(o,W,H){const s=Math.round(Math.min(W,H)*.5),key=['sh',o.shape,o.color,o.c2,o.sw,s].join('|');let e=tCache.get(key);if(e)return e;const p=s*.08,S=s-p*2,c=canvasOf(s,s),x=c.getContext('2d'),m=s/2,k=o.shape,P=a=>{a.forEach((q,i)=>x[i?'lineTo':'moveTo'](p+q[0]*S,p+q[1]*S));x.closePath()},pol=(n,r2,r1=1,of=-Math.PI/2)=>{for(let i=0;i<n*2;i++){const r=(i%2?r2:r1)*S/2,a=of+i*Math.PI/n;x[i?'lineTo':'moveTo'](m+Math.cos(a)*r,m+Math.sin(a)*r)}x.closePath()};x.beginPath();x.lineJoin='round';
 if(k==='rect')x.rect(p,p+S*.2,S,S*.6);else if(k==='round')x.roundRect(p,p+S*.2,S,S*.6,S*.16);else if(k==='circle'||k==='ring')x.arc(m,m,S*(k==='ring'?.42:.5),0,7);else if(k==='tri')P([[.5,.04],[1,.96],[0,.96]]);else if(k==='star')pol(5,.42);else if(k==='burst')pol(14,.66);else if(k==='hexa')pol(3,1);else if(k==='heart'){x.moveTo(m,p+S*.92);x.bezierCurveTo(p-S*.18,p+S*.5,p+S*.12,p-S*.06,m,p+S*.26);x.bezierCurveTo(p+S*.88,p-S*.06,p+S*1.18,p+S*.5,m,p+S*.92)}else if(k==='arrow')P([[0,.36],[.55,.36],[.55,.12],[1,.5],[.55,.88],[.55,.64],[0,.64]]);else if(k==='line')x.rect(p,m-S*.025,S,S*.05);else if(k==='bubble'){x.roundRect(p,p+S*.08,S,S*.62,S*.18);x.moveTo(p+S*.2,p+S*.66);x.lineTo(p+S*.16,p+S*.98);x.lineTo(p+S*.46,p+S*.68)}else if(k==='bolt')P([[.62,0],[.14,.56],[.46,.56],[.34,1],[.86,.4],[.54,.4]]);else if(k==='cross')P([[.18,0],[.5,.32],[.82,0],[1,.18],[.68,.5],[1,.82],[.82,1],[.5,.68],[.18,1],[0,.82],[.32,.5],[0,.18]]);else if(k==='frame')x.rect(p,p,S,S);else if(k==='speedl')for(let i=0;i<46;i++){const a=i*.1366+Math.sin(i*7)*.05,r=S*(.2+.1*Math.abs(Math.sin(i*3.1)));x.moveTo(m+Math.cos(a)*r,m+Math.sin(a)*r);x.lineTo(m+Math.cos(a-.018)*S,m+Math.sin(a-.018)*S);x.lineTo(m+Math.cos(a+.018)*S,m+Math.sin(a+.018)*S)}
 const col=o.color||'#ff4d2e';if(k==='ring'||k==='frame'){x.strokeStyle=col;x.lineWidth=S*.12;x.stroke()}else{let g=col;if(o.c2){g=x.createLinearGradient(p,p,p+S,p+S);g.addColorStop(0,col);g.addColorStop(1,o.c2)}x.fillStyle=g;x.fill()}if(o.sw){x.strokeStyle=o.sc||'#000000';x.lineWidth=S*o.sw*.12;x.stroke()}
 e={c,w:s,h:s,key};tCache.set(key,e);return e}
// ---------- compose one frame ----------
const els=new Map();
function vEl(o){let e=els.get(o.id);const m=media.get(o.m);if(e&&e.m!==o.m){dropEl(o.id);e=null}if(!e){e={v:newVideo(m.url),m:o.m,ver:0};e.v.addEventListener('seeked',()=>{e.ver++;dirty=true});e.v.addEventListener('loadeddata',()=>{e.ver++;dirty=true});els.set(o.id,e)}e.used=performance.now();return e}
function dropEl(id){const e=els.get(id);if(e){e.v.pause();e.v.removeAttribute('src');e.v.load();els.delete(id)}}
function activeAt(t){ // which main clips and layers are visible, including both sides of a transition
 const C=P.clips,r={A:null,B:null,p:0,k:null,list:[]};if(C.length){let i=C.findIndex(c=>t<c.t0+c.L);if(i<0)i=t<=P.dur+1e-3?C.length-1:-1;
  if(i>=0){const c=C[i],nx=C[i+1],pv=C[i-1],td=(a,b)=>a.tn.k==='cut'?0:Math.min(a.tn.d,a.L*.9,b.L*.9);
   const dn=nx?td(c,nx):0,dp=pv?td(pv,c):0;if(dn&&t>c.t0+c.L-dn/2){r.A=c;r.B=nx;r.k=c.tn.k;r.p=(t-(c.t0+c.L-dn/2))/dn}else if(dp&&t<c.t0+dp/2){r.A=pv;r.B=c;r.k=pv.tn.k;r.p=(t-c.t0+dp/2)/dp}else r.A=c}}
 r.ov=P.ov.filter(o=>t>=o.start&&t<o.start+o.len);r.fx=P.fx.filter(o=>t>=o.start&&t<o.start+o.len);r.list=[r.A,r.B,...r.ov.filter(o=>o.type==='media')].filter(Boolean).filter(isV);return r}
function srcOf(E,o,t){const m=media.get(o.m);if(!m)return null;if(m.kind==='bop'){const b=beatInfo(),x=b?(t-b.off)*b.bpm/60:t*2,q=((x/m.beats%1)+1)%1,i=Math.floor(q*m.n)%m.n;if(m.at!==i){m.at=i;const g=m.cell.getContext('2d');g.clearRect(0,0,m.fw,m.fh);g.drawImage(m.img,(i%m.cols)*m.fw,Math.floor(i/m.cols)*m.fh,m.fw,m.fh,0,0,m.fw,m.fh)}return{t:E.upload('b'+m.id,m.cell,i),w:m.w,h:m.h}}if(m.kind==='image')return{t:E.upload('i'+m.id,m.img,1),w:m.w,h:m.h};const e=els.get(o.id);if(!e||e.v.readyState<2)return{t:E.tex.get('v'+o.id)?.t,w:m.w,h:m.h};return{t:E.upload('v'+o.id,e.v,playing||exporting?null:e.ver+':'+e.v.currentTime),w:m.w,h:m.h}}
const optOf=(E,o)=>({fill:o.fill,look:o.look,lk:o.lk,adj:o.adj,fx:o.fx,fy:o.fy,rd:o.rd,ck:o.ck,ckt:o.ckt,mask:o.mask,cutTex:o.cut?maskTex(E,o):null});
// a layer that needs more than a plain draw goes through its own buffer: motion blur, mask, blur, its own effects
const heavy=(o,an)=>o.mb||o.fxs?.length||an.bl>.004||(o.blend&&o.blend!=='normal');
function layerTo(E,s,o,t,start,len,b,opt){E.to(5);E.clear(0,0,0,0);const n=o.mb?10:1;for(let j=0;j<n;j++){const an=animated(o,t-(n>1?(j/n-.5)*.045*(o.mbk||1):0),start,len,b);an.o/=n;E.to(5);E.sprite(s.t,s.w,s.h,an,{...opt,blend:n>1?'add':'normal'})}
 let c=5;const an=animated(o,t,start,len,b);if(an.bl>.004)E.blur(5,6,5,an.bl*3);for(const f of o.fxs||[]){const d=c===5?6:5;E.fx(f.k,c,d,{t:t-start,p:cl((t-start)/len,0,1),k:f.i,bt:b},true);c=d}return c}
function drawClip(E,c,t,dst,b){const s=srcOf(E,c,t);if(P.bg==='blur'&&s?.t&&!c.fill)E.bgBlur(s.t,s.w,s.h,dst);E.to(dst);if(P.bg!=='blur'||c.fill||!s?.t){const h=P.bg==='blur'?'#000000':P.bg;E.clear(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255,1)}
 if(!s?.t)return;const an=animated(c,t,c.t0,c.L,b),opt=optOf(E,c);if(heavy(c,an)){const l=layerTo(E,s,c,t,c.t0,c.L,b,opt);E.mix(dst,l,3,c.blend||'normal');E.copy(3,dst)}else E.sprite(s.t,s.w,s.h,an,opt)}
function compose(E,t,W,H){E.size(W,H);const a=activeAt(t),b=beatAt(t);let cur=0;
 if(!a.A){E.to(0);E.clear()}else if(a.B){drawClip(E,a.A,t,0,b);drawClip(E,a.B,t,1,b);E.trans(a.k,0,1,2,cl(a.p,0,1),t);cur=2}else drawClip(E,a.A,t,0,b);
 const lay=o=>{const an=animated(o,t,o.start,o.len,b);let s,opt;if(o.type==='text'||o.type==='shape'){const q=o.type==='text'?textPic(o,t-o.start,W,H):shapePic(o,W,H);if(q.w<=1)return;s={t:E.upload('x'+q.key,q.c,1),w:q.w,h:q.h};opt={px:1,mask:o.mask}}else{s=srcOf(E,o,t);opt=optOf(E,o)}if(!s?.t)return;
  if(heavy(o,an)){const l=layerTo(E,s,o,t,o.start,o.len,b,opt),d=cur===0?1:0;E.mix(cur,l,d,o.blend||'normal');cur=d}else{E.to(cur);E.sprite(s.t,s.w,s.h,an,opt)}};
 a.ov.filter(o=>o.type!=='text'&&!o.top).forEach(lay);
 for(const f of a.fx){const d=cur===0?1:0;E.fx(f.k,cur,d,{t:t-f.start,p:(t-f.start)/f.len,k:f.i,bt:b});cur=d}
 a.ov.filter(o=>o.top&&o.type!=='text').forEach(lay);a.ov.filter(o=>o.type==='text').forEach(lay);E.copy(cur,null);return a}

// ---------- playback ----------
let E=null,dirty=true,exporting=false,t0=0,a0=0,aGraph=null,view=[720,1280];
function audioGraph(ctx,dest,from,when,scale=1){const nodes=[];
 const add=(o,m,start,len,isClip)=>{if(!m?.buf||!(o.vol>0)||start+len<=from)return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=m.buf;const lt=Math.max(0,from-start),T=when+Math.max(0,start-from);
  if(isClip){const sp=mean(o);if(o.curve){for(let q=lt;q<len;q+=.04)s.playbackRate.setValueAtTime(Math.max(.05,sp*curV(o.curve,q/len)),T+q-lt)}else s.playbackRate.value=sp;s.start(T,itemTime(o,start+lt));g.gain.value=o.vol}
  else{s.start(T,o.in+lt);const v=q=>o.vol*Math.min(1,o.fi?q/o.fi:1,o.fo?(len-q)/o.fo:1);g.gain.setValueAtTime(Math.max(0,v(lt)),T);for(const q of[o.fi,len-o.fo,len])if(q>lt)g.gain.linearRampToValueAtTime(Math.max(0,v(q)),T+q-lt)}
  s.stop(T+len-lt);s.connect(g);g.connect(dest);nodes.push(s,g)};
 P.clips.forEach(c=>isV(c)&&add(c,media.get(c.m),c.t0,c.L,true));P.ov.forEach(o=>o.type==='media'&&isV(o)&&add(o,media.get(o.m),o.start,o.len,true));P.au.forEach(o=>add(o,media.get(o.m),o.start,o.len));return nodes}
function stopAudio(){aGraph?.forEach(n=>{try{n.stop?.()}catch(e){}n.disconnect()});aGraph=null}
async function play(on=!playing){if(on===playing)return;if(on){if(!P.total)return;if(time>=P.total-.05)time=0;const A=audioCtx();if(A.state!=='running')await A.resume().catch(()=>{});playing=true;startClock()}else{playing=false;stopAudio();els.forEach(e=>e.v.pause())}icons();dirty=true}
function startClock(dest){stopAudio();const A=audioCtx();t0=time;a0=A.currentTime+.06;aGraph=audioGraph(A,dest||A.destination,time,a0)}
function syncVideos(t){const a=activeAt(t),need=new Set(a.list.map(c=>c.id));
 for(const c of a.list){const e=vEl(c),v=e.v,w=itemTime(c,t);if(playing){const st=c.t0??c.start,ln=c.t0!=null?c.L:c.len,rate=cl(mean(c)*curV(c.curve,(t-st)/ln),.0625,16);if(Math.abs(v.playbackRate-rate)>.02)v.playbackRate=rate;if(Math.abs(v.currentTime-w)>.16*Math.max(1,rate)&&!v.seeking)v.currentTime=w+.02*rate;if(v.paused&&w<media.get(c.m).dur-.08)v.play().catch(()=>{})}
  else{if(!v.paused)v.pause();if(Math.abs(v.currentTime-w)>.012&&!v.seeking)v.currentTime=w;else if(Math.abs(v.currentTime-w)>.012)dirty=true}}
 const nx=P.clips.find(c=>c.t0>t&&c.t0<t+1.6&&isV(c));if(nx&&!need.has(nx.id)){const e=vEl(nx),w=itemTime(nx,nx.t0-(nx.t0?.25:0));if(!e.v.seeking&&Math.abs(e.v.currentTime-w)>.3)e.v.currentTime=w;need.add(nx.id)}
 els.forEach((e,id)=>{if(!need.has(id)){if(!e.v.paused)e.v.pause();if(els.size>5&&performance.now()-e.used>2500)dropEl(id)}})}
function setTime(t,scroll=true){time=cl(t,0,P.total||0);dirty=true;if(playing)startClock();if(scroll)syncScroll();clock()}
let lastGc=0;
function tick(){requestAnimationFrame(tick);if(!P||exporting)return;
 if(playing){time=t0+Math.max(0,ac.currentTime-a0);if(time>=P.total){play(false);time=0}syncScroll();clock();dirty=true}
 if(dirty){dirty=false;syncVideos(Math.min(time,Math.max(0,P.total-.001)));mlTick();compose(E,Math.min(time,Math.max(0,P.total-.001)),...view);selBox();if(performance.now()-lastGc>5000){lastGc=performance.now();E.gc()}}}
const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}.${Math.floor(t*10%10)}`,clock=()=>{$('clock').textContent=fmt(time)+' / '+fmt(P.total||0)};

// ---------- edits, undo, saving ----------
let hist=[],fut=[];const snap=()=>JSON.stringify({ar:P.ar,bg:P.bg,clips:P.clips,ov:P.ov,fx:P.fx,au:P.au}),remember=()=>{hist.push(snap());if(hist.length>80)hist.shift();fut=[]};
function edit(fn){remember();fn();after()}
function after(){layout();time=cl(time,0,P.total||0);setView();dirty=true;drawTL();tools();icons();clock();saveSoon();if(playing)startClock();if(sheetK)refreshSheet()}
const jump=(from,to)=>{if(!from.length)return;to.push(snap());Object.assign(P,JSON.parse(from.pop()));if(!find(sel))sel=null;after()},undo=()=>jump(hist,fut),redo=()=>jump(fut,hist);
let saveT;function saveSoon(){clearTimeout(saveT);saveT=setTimeout(save,700)}
async function save(){if(!P)return;const c=canvasOf(180,180*view[1]/view[0]),x=c.getContext('2d');try{x.drawImage($('cv'),0,0,c.width,c.height)}catch(e){}P.thumb=P.clips.length?c.toDataURL('image/jpeg',.7):null;P.upd=Date.now();await put('p',JSON.parse(JSON.stringify(P)))}
function setView(){const[a,b]=AR[P.ar],s=Math.min(960,Math.round(Math.max($('stage').clientWidth,$('stage').clientHeight,360)*Math.min(2,devicePixelRatio||1))),k=s/Math.max(a,b);view=[Math.round(a*k/2)*2,Math.round(b*k/2)*2];const r=$('stage').getBoundingClientRect(),q=Math.min((r.width-16)/a,(r.height-12)/b);$('frame').style.width=a*q+'px';$('frame').style.height=b*q+'px'}

// ---------- quick actions ----------
function split(){const f=find(sel),t=time;const cut=(o,start,len)=>{const lt=t-start;if(lt<.08||lt>len-.08)return null;const b=JSON.parse(JSON.stringify(o));b.id=uid();return[lt,b]};
 let tgt=f;if(!tgt||(f.k==='clip'&&!(t>f.o.t0&&t<f.o.t0+f.o.L))){const c=P.clips.find(c=>t>c.t0&&t<c.t0+c.L);if(!c)return;tgt={k:'clip',o:c,a:P.clips}}
 const o=tgt.o,start=tgt.k==='clip'?o.t0:o.start,len=tgt.k==='clip'?o.L:o.len,r=cut(o,start,len);if(!r)return toast(_('הזיזו את הסמן לאמצע הקטע כדי לפצל','Move the playhead inside the clip to split it'));const[lt,b]=r;
 edit(()=>{if(o.m&&isV(o)){const s=o.src*curF(o.curve,lt/len);b.in=o.in+s;b.src=o.src-s;o.src=s;if(o.curve){const cv=o.curve;o.curve=b.curve=null;o.speed=s/lt;b.speed=b.src/(len-lt)}}
  if(tgt.k==='clip'){if(!isV(o)){o.len=lt;b.len=len-lt}o.tn={k:'cut',d:.5};o.ao=null;b.ai=null}else{o.len=lt;b.len=len-lt;b.start=t;if(tgt.k==='au')b.in=o.in+lt;o.fo=0;b.fi=0}
  if(o.kf?.length){b.kf=o.kf.filter(k=>k.t>=lt).map(k=>({...k,t:k.t-lt}));o.kf=o.kf.filter(k=>k.t<lt);if(!b.kf.length)b.kf=[]}
  tgt.a.splice(tgt.a.indexOf(o)+1,0,b);sel=b.id})}
function removeSel(){const f=find(sel);if(!f)return;edit(()=>{f.a.splice(f.a.indexOf(f.o),1);dropEl(f.o.id);sel=null});closeSheet()}
function dup(){const f=find(sel);if(!f)return;edit(()=>{const b=JSON.parse(JSON.stringify(f.o));b.id=uid();if(b.start!=null&&f.k!=='clip')b.start+=b.len;f.a.splice(f.a.indexOf(f.o)+1,0,b);sel=b.id})}
const kfOf=(t,v)=>{const k={t,e:'smooth'};for(const p of KP)k[p]=v[p]??KD[p]??0;return k};
function addKey(){const f=find(sel);if(!f?.o.tr)return;const o=f.o,lt=cl(time-(o.t0??o.start),0,o.L&&f.k==='clip'?o.L:o.len);edit(()=>{const i=o.kf.findIndex(k=>Math.abs(k.t-lt)<.06);if(i>=0){o.kf.splice(i,1);toast(_('נקודת המפתח נמחקה','Keyframe removed'))}else{const v=kfAt(o,lt);o.kf.push(kfOf(lt,v));o.kf.sort((a,b)=>a.t-b.t);toast(_('נוספה נקודת מפתח. זוזו בזמן ושנו מיקום או גודל.','Keyframe added. Move in time, then change position or size.'))}})}
// change a transform value: with keyframes, write to the keyframe at the playhead
function trSet(o,ch){if(o.kf?.length){const start=o.t0??o.start,lt=cl(time-start,0,(o.t0!=null?o.L:o.len));let k=o.kf.find(k=>Math.abs(k.t-lt)<.06);if(!k){const v=kfAt(o,lt);k=kfOf(lt,v);o.kf.push(k);o.kf.sort((a,b)=>a.t-b.t);drawTL()}Object.assign(k,ch)}else Object.assign(o.tr,ch);dirty=true}
const trGet=o=>kfAt(o,cl(time-(o.t0??o.start),0,(o.t0!=null?o.L:o.len)));
async function freeze(){const f=find(sel);if(f?.k!=='clip')return;const o=f.o,lt=cl(time-o.t0,0,o.L),m=media.get(o.m);const c=canvasOf(m.w,m.h);if(isV(o)){const e=vEl(o);c.getContext('2d').drawImage(e.v,0,0,m.w,m.h)}else c.getContext('2d').drawImage(m.img,0,0);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.94)),r={id:uid(),kind:'image',name:'freeze',blob},M=await loadMedia(r);await put('m',r);
 if(lt>.1&&lt<o.L-.1){sel=o.id;split()}edit(()=>{const n={...mkClip(M),len:1.5,look:o.look,lk:o.lk,adj:{...o.adj},tr:{...trGet(o)},fill:o.fill};P.clips.splice(P.clips.indexOf(o)+1,0,n);sel=n.id})}
async function addTune(k,sfx,quiet){busy(_('מכין צליל','Preparing sound'));const r={id:uid(),kind:'audio',name:nm(CAT[sfx?'sfx':'tune'].find(x=>x.id===k)?.n||(sfx?SFX[k]:TUNES[k].n)),[sfx?'sfx':'tune']:k};const m=await loadMedia(r);await put('m',r);busy(null);edit(()=>{if(!sfx)P.au=P.au.filter(a=>!media.get(a.m)?.tune);const a={id:uid(),m:m.id,start:sfx?(quiet?.at??time):0,in:0,len:m.dur,vol:sfx?1:.85,fi:0,fo:sfx?0:.6};P.au.push(a);if(!sfx)trimAu(a);if(!quiet)sel=a.id});return P.au.at(-1)}
// ---------- templates: cut to the beat, add moves, looks and effects ----------
const TPL={velocity:{n:['ולוסיטי','Velocity'],d:['האצות, זום ורעידות על הביט','Speed ramps, zooms and shakes on the beat'],tune:'drift',ev:2,tn:['zoomIn','spinZoom','whipL','shake','zoomOut'],curve:'montage',look:'pop',fx:[['zoomBeat',.8],['shake',.45]],al:'pulse'},
 glitch:{n:['גליץ׳','Glitch'],d:['דיגיטלי, חד ומהיר','Digital, sharp and fast'],tune:'trap',ev:2,tn:['glitch','rgb','pixel','glitch'],curve:null,look:'ice',fx:[['rgb',.7],['glitch',.3]],al:null},
 party:{n:['מסיבה','Party'],d:['חיתוך בכל פעימה ופלאשים','A cut on every beat, with flashes'],tune:'house',ev:1,tn:['whipL','whipR','whipU','spin'],curve:null,look:'pop',fx:[['flash',.35],['zoomBeat',.9]],al:null},
 cinema:{n:['קולנועי','Cinematic'],d:['איטי, רחב, עם פסים שחורים','Slow and wide, with cinema bars'],tune:'epic',ev:4,tn:['fade','warp','black'],curve:null,look:'cine',fx:[['bars',.75],['grain',.35]],al:'zoomSlow'},
 retro:{n:['קלטת','Tape'],d:['וידאו ביתי משנות התשעים','A nineties home video'],tune:'chill',ev:4,tn:['burn','flash','fade'],curve:null,look:'retro',fx:[['vhs',.75],['leak',.45]],al:'zoomOut'},
 dream:{n:['חלום','Dream'],d:['רך, זוהר ונוצץ','Soft, glowing and sparkling'],tune:'chill',ev:4,tn:['ink','ripple','fade'],curve:null,look:'pink',fx:[['glow',.7],['spark',.7]],al:'zoomSlow'},
 comic:{n:['קומיקס','Comic'],d:['ציור, נקודות וקפיצות','Ink, dots and bounces'],tune:'trap',ev:2,tn:['tiles','diag','bounce','flip'],curve:null,look:'pop',fx:[['comic',1],['zoomBeat',.6]],al:null},
 manga:{n:['מנגה','Manga'],d:['דיו שחור, פאנלים ופריימים של מכה','Black ink, panels and impact frames'],tune:'phonk',ev:2,tn:['panels','slash','impact','speed','ink2'],curve:'montage',look:'anime',fx:[['speed~beat',.8],['shake',.4],['impact~beat',.7]],al:'pulse'},
 anime:{n:['אנימה','Anime'],d:['צבעים חיים, ברקים וניצוצות','Vivid colors, lightning and embers'],tune:'drift',ev:2,tn:['bolt','zoomIn~0~glow','slash~1~flash','light','spinZoom~0~rgb'],curve:'hero',look:'anime',fx:[['embers',.8],['zoomBeat',.9],['glow',.18]],al:'zoomSlow'},
 luxe:{n:['יוקרה','Luxe'],d:['זהב, תלת־ממד ותנועה רכה','Gold, 3D and soft moves'],tune:'synth',ev:4,tn:['light','peel','prism','drop'],curve:null,look:'amber',fx:[['bokeh',.7],['vig',.5]],al:'orbit3'},
 cyber:{n:['סייבר','Cyber'],d:['הולוגרמות, קוד וגליצ׳ים','Holograms, code and glitches'],tune:'synth',ev:2,tn:['hex','glitch~0~ice','strips','tv'],curve:null,look:'cyber',fx:[['radRgb',.8],['code',.45],['slices~beat',.7]],al:null},
 neon:{n:['ניאון','Neon'],d:['קווים זוהרים בחושך','Glowing lines in the dark'],tune:'drift',ev:2,tn:['circle','swirl','rgb','cube'],curve:'pulse',look:'night',fx:[['neon',.85],['shake',.25]],al:'pulse'}};
/*TPLS*/
async function applyTpl(k,quiet){const T=TPL[k];if(!P.clips.length)return toast(_('קודם הוסיפו כמה תמונות או סרטונים','Add a few photos or videos first'));let own=beatInfo();if(!own||media.get(own.a.m).tune){busy(_('מרכיב עריכה','Building the edit'));const r={id:uid(),kind:'audio',name:nm(TUNES[T.tune].n),tune:T.tune};await loadMedia(r);await put('m',r);busy(null);own={r}}
 edit(()=>{if(own.r){P.au=P.au.filter(a=>!media.get(a.m)?.tune);P.au.unshift({id:uid(),m:own.r.id,start:0,in:0,len:media.get(own.r.id).dur,vol:.85,fi:0,fo:.6})}const b=beatInfo(),step=T.ev*60/b.bpm;let grid=((b.off%step)+step)%step;if(grid<step*.4)grid+=step;
  // a few pictures would be over in a blink: show them again, moving videos on to their next part
  const own0=[...P.clips];for(let k=1;P.clips.length*step<8&&P.clips.length<16;k++)own0.forEach(c=>{const d=JSON.parse(JSON.stringify(c));d.id=uid();if(isV(c)){const m=media.get(c.m);if(m.dur>step*2)d.in=(c.in+k*step*1.5)%(m.dur-step)}P.clips.push(d)});
  let t=0;P.clips.forEach((c,i)=>{const len=(i?t+step:grid)-t;t+=len;c.curve=isV(c)?T.curve:null;c.look=T.look;c.lk=1;c.al=T.al;c.ai=c.ao=null;c.kf=[];if(isV(c)){c.speed=1;const m=media.get(c.m),want=len*mean(c),av=m.dur-c.in;if(av<want){c.in=Math.max(0,m.dur-want)}c.src=Math.min(want,m.dur-c.in);c.speed*=c.src/want}else c.len=len;c.tn=i<P.clips.length-1?{k:T.tn[i%T.tn.length],d:Math.min(.5,len*.5)}:{k:'cut',d:.5}});
  layout();P.fx=T.fx.map(([f,i])=>({id:uid(),k:f,start:0,len:P.dur,i}));P.au.forEach(trimAu);sel=null;time=0});fitTL();if(quiet)return;toast(_('העריכה מוכנה. אפשר לשנות כל דבר.','Your edit is ready. Change anything you like.'));play(true)}
function cutToBeat(ev,quiet){const b=beatInfo();if(!b)return toast(_('הוסיפו מוזיקה קודם','Add music first'));edit(()=>{const st=ev*60/b.bpm;let t=0,g=((b.off%st)+st)%st;if(g<st*.4)g+=st;P.clips.forEach((c,i)=>{const len=(i?t+st:g)-t;t+=len;if(isV(c)){const m=media.get(c.m),w=len*mean(c);if(m.dur-c.in<w)c.in=Math.max(0,m.dur-w);c.src=Math.min(w,m.dur-c.in);c.speed*=c.src/w}else c.len=len;c.tn.d=Math.min(c.tn.d,len*.6)});layout();P.au.forEach(trimAu)});fitTL()}

// ---------- export ----------
async function renderAudio(){const n=P.total;if(![...P.clips,...P.ov,...P.au].some(o=>o.m&&media.get(o.m)?.buf&&o.vol>0))return null;const A=new OfflineAudioContext(2,Math.ceil(n*48000),48000),c=A.createDynamicsCompressor();c.threshold.value=-3;c.ratio.value=12;c.connect(A.destination);audioGraph(A,c,0,0);return A.startRendering()}
let cancelX=false;const SAFARI=/^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
async function seekTo(o,t){const e=vEl(o),v=e.v,w=itemTime(o,t);if(v.readyState<2)await evt(v,'loadeddata',8000).catch(()=>{});if(Math.abs(v.currentTime-w)<.004)return;const p=evt(v,'seeked',4000).catch(()=>{});v.currentTime=w;await p;if(SAFARI&&v.requestVideoFrameCallback)await Promise.race([new Promise(r=>v.requestVideoFrameCallback(r)),wait(70)])}
async function doExport({res,fps,q}){
 play(false);const[a,b]=AR[P.ar],k=res/Math.min(a,b),W=Math.round(a*k/2)*2,H=Math.round(b*k/2)*2,total=P.total,n=Math.max(1,Math.round(total*fps)),br=Math.round(W*H*fps*[.07,.12,.2][q]);cancelX=false;
 const cfgs=[['avc1.640034','avc'],['avc1.640028','avc'],['avc1.4d0028','avc'],['avc1.42001f','avc'],['vp09.00.51.08','vp9'],['vp09.00.40.08','vp9']];let vc=null,acf=null;
 if(window.VideoEncoder)for(const[c,m]of cfgs){const cfg={codec:c,width:W,height:H,bitrate:br,framerate:fps};try{if((await VideoEncoder.isConfigSupported(cfg)).supported){vc={cfg,m};break}}catch(e){}}
 const pcm=await renderAudio();if(pcm&&window.AudioEncoder)for(const[c,m]of[['mp4a.40.2','aac'],['opus','opus']]){const cfg={codec:c,sampleRate:48000,numberOfChannels:2,bitrate:192000};try{if((await AudioEncoder.isConfigSupported(cfg)).supported){acf={cfg,m};break}}catch(e){}}
 if(!vc||(pcm&&!acf))return recordExport(W,H,fps,br,pcm);
 exporting=true;const keep=time;try{const mux=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:vc.m,width:W,height:H,frameRate:fps},...(pcm?{audio:{codec:acf.m,numberOfChannels:2,sampleRate:48000}}:{}),fastStart:'in-memory'});let err=null;
  const ve=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>err=e});ve.configure({...vc.cfg,latencyMode:'quality'});
  for(let i=0;i<n;i++){if(err)throw err;if(cancelX){ve.close();return null}const t=Math.min(i/fps,total-.001);await Promise.all(activeAt(t).list.map(c=>seekTo(c,t)));await mlFrame(t);compose(E,t,W,H);const f=new VideoFrame(E.cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});ve.encode(f,{keyFrame:i%(fps*2)===0});f.close();while(ve.encodeQueueSize>6)await wait(4);if(i%3===0){busyP(i/n*.96);await wait(0)}if(i%90===0)E.gc()}
  await ve.flush();ve.close();
  if(pcm){const ae=new AudioEncoder({output:(c,m)=>mux.addAudioChunk(c,m),error:e=>err=e});ae.configure(acf.cfg);const N=pcm.length,l=pcm.getChannelData(0),r=pcm.getChannelData(1);for(let i=0;i<N;i+=4800){const m=Math.min(4800,N-i),d=new Float32Array(m*2);d.set(l.subarray(i,i+m),0);d.set(r.subarray(i,i+m),m);const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:2,timestamp:Math.round(i/48000*1e6),data:d});ae.encode(ad);ad.close()}await ae.flush();ae.close()}
  if(err)throw err;mux.finalize();busyP(1);return new Blob([mux.target.buffer],{type:'video/mp4'})}finally{exporting=false;time=keep;dirty=true;setView()}}
async function recordExport(W,H,fps,br){ // browsers without a frame-by-frame encoder: record in real time
 const types=['video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'],mime=window.MediaRecorder&&types.find(m=>MediaRecorder.isTypeSupported(m));if(!mime||!E.cv.captureStream)throw new Error(_('הדפדפן הזה לא תומך בייצוא וידאו. נסו כרום או ספארי מעודכן.','This browser cannot export video. Try an up to date Chrome or Safari.'));
 const A=audioCtx();await A.resume();const dest=A.createMediaStreamDestination(),st=E.cv.captureStream(fps);dest.stream.getAudioTracks().forEach(t=>st.addTrack(t));exporting=true;const keep=time;time=0;const ch=[],mr=new MediaRecorder(st,{mimeType:mime,videoBitsPerSecond:br});mr.ondataavailable=e=>e.data.size&&ch.push(e.data);
 try{syncVideos(0);await wait(500);compose(E,0,W,H);mr.start(300);playing=true;startClock(dest);await new Promise(res=>{const f=()=>{time=t0+Math.max(0,A.currentTime-a0);if(time>=P.total||cancelX)return res();syncVideos(time);compose(E,time,W,H);busyP(time/P.total);requestAnimationFrame(f)};f()});playing=false;stopAudio();els.forEach(e=>e.v.pause());const d=new Promise(r=>mr.onstop=r);mr.stop();await d;return cancelX?null:new Blob(ch,{type:mime.split(';')[0]})}finally{playing=false;exporting=false;time=keep;dirty=true;setView()}}
