// ---------- cut-out arms: the forearm and hand become a layer of their own, and what was behind them is painted in ----------
const segX=(a,b,c,d)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
function armGeom(lb){const[a,b,n]=lb.P,w=lb.l.wrist||[b[0]+(n[0]-b[0])*.72,b[1]+(n[1]-b[1])*.72],hl=Math.max(lb.wB*.35,Math.hypot(n[0]-w[0],n[1]-w[1])/.6),tip=beyond(b,n,hl*1.35);return{e:b,w,n,tip,hl,L:Math.hypot(tip[0]-b[0],tip[1]-b[1])}}
// which arms can be cut: three points, not lying across the other forearm
function cuttable(limbs){const A=limbs.filter(l=>l.kind==='arm'&&l.inline&&l.P.length>2&&l.l.cut!==false&&l.l.on!==false||l.kind==='arm'&&l.inline&&l.l.found&&l.P.length>2);
 return A.filter(l=>{const g=armGeom(l);if(Math.hypot(g.w[0]-g.e[0],g.w[1]-g.e[1])<l.wB*.45)return false;return!A.some(o=>o!==l&&(segX(l.P[1],l.P[2],o.P[1],o.P[2])||Math.min(seg(o.P[1],o.P[2],...l.P[2]).d,seg(l.P[1],l.P[2],...o.P[2]).d)<l.wB*.35))})}
// arms folded over each other are cut as one piece
function crossed(limbs){const A=limbs.filter(l=>l.kind==='arm'&&l.inline&&l.P.length>2&&l.l.cut!==false&&(l.l.found||l.l.on!==false));if(A.length<2)return null;const[l,o]=A;
 return segX(l.P[1],l.P[2],o.P[1],o.P[2])||Math.min(seg(o.P[1],o.P[2],...l.P[2]).d,seg(l.P[1],l.P[2],...o.P[2]).d)<l.wB*.6?[l,o]:null}
// grows the arm and the body towards each other; they meet on the ink lines. Each side remembers its colour across a line, so a finger stays with its hand
function armMasks(base,W,H,k,list){
 const w=W/k,h=H/k,q=Math.min(1,460/Math.max(w,h)),gw=Math.max(8,Math.round(w*q)),gh=Math.max(8,Math.round(h*q)),n=gw*gh,s=W/gw,C=new Float32Array(n*3),al=new Float32Array(n),ink=new Float32Array(n);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let r=0,g=0,b=0,a=0,m=0,lo=1;const x1=Math.min(W,Math.ceil((x+1)*s)),y1=Math.min(H,Math.ceil((y+1)*H/gh));for(let yy=Math.floor(y*H/gh);yy<y1;yy++)for(let xx=Math.floor(x*s);xx<x1;xx++){const i=(yy*W+xx)*4,A=base[i+3]/255;r+=base[i]*A;g+=base[i+1]*A;b+=base[i+2]*A;a+=A;m++;if(A>.5){const l=(base[i]*.3+base[i+1]*.59+base[i+2]*.11)/255;if(l<lo)lo=l}}
  const i=y*gw+x;al[i]=a/m;if(a){C[i*3]=r/a/255;C[i*3+1]=g/a/255;C[i*3+2]=b/a/255}ink[i]=lo}
 const lum=i=>C[i*3]*.3+C[i*3+1]*.59+C[i*3+2]*.11,R=5,loc=new Float32Array(n);
 for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let t=0,c=0;for(let b=-R;b<=R;b+=2)for(let a=-R;a<=R;a+=2){const X=x+a,Y=y+b;if(X<0||Y<0||X>=gw||Y>=gh)continue;const j=Y*gw+X;if(al[j]>.5){t+=lum(j);c++}}loc[y*gw+x]=c?t/c:0}
 for(let i=0;i<n;i++)ink[i]=Math.max(0,Math.min(1,(loc[i]-ink[i])/(.12+loc[i]*.6)));
 return list.map(it=>{const pair=Array.isArray(it)?it:null,lb=pair?pair[0]:it,g=armGeom(lb),gs=pair?pair.map(armGeom):[g],lab=new Int8Array(n),ref=new Int32Array(n),Nr=new Uint8Array(n),D=new Float32Array(n).fill(1e9),bk=[],push=(i,d,l,rf=i)=>{if(d>=D[i])return;D[i]=d;lab[i]=l;ref[i]=ink[i]>.3?rf:i;(bk[d|0]=bk[d|0]||[]).push(i)};
  const rE=lb.wB*.62,rH=Math.max(lb.wB*(pair?1.25:.95),g.hl*1.3),core=lb.wB*.13;
  for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){const i=y*gw+x;if(al[i]<.12)continue;const X=(x+.5)/q,Y=(y+.5)/q;let arm=false,near=false;for(const g of gs){const z=seg(g.e,g.tip,X,Y),z2=seg(g.e,g.n,X,Y),c=Math.max(0,Math.min(1,z.t));if(z2.t>.06&&z2.d<core)arm=true;if(!(z.d>rE+(rH-rE)*sstep(.45,.8,c)||z.t<-.04))near=true}
   // folded arms: the outer side of each upper arm stays with the body
   if(pair&&!arm)for(const l of pair){const s=seg(l.P[0],l.P[1],X,Y),o=(X-(l.P[0][0]+(l.P[1][0]-l.P[0][0])*Math.max(0,Math.min(1,s.t))))*(l.side==='R'?1:-1);if(s.t<.82&&o>lb.wB*.27)near=false}
   if(near)Nr[i]=1;if(arm)push(i,0,1);else if(!near)push(i,0,2)}
  for(let d=0;d<bk.length;d++){const B=bk[d];if(!B)continue;for(let m=0;m<B.length;m++){const i=B[m];if((D[i]|0)!==d)continue;const x=i%gw;for(const j of[x?i-1:-1,x<gw-1?i+1:-1,i-gw,i+gw]){if(j<0||j>=n||al[j]<.12)continue;const r=ref[i],cd=ink[j]>.3?0:Math.abs(C[r*3]-C[j*3])+Math.abs(C[r*3+1]-C[j*3+1])+Math.abs(C[r*3+2]-C[j*3+2]);push(j,D[i]+1+16*ink[j]+24*cd,lab[i],r)}}}
  // a small patch of one colour (a hand, with ink lines between its fingers) is never split: it goes where most of it is
  {let cap=0;for(let i=0;i<n;i++)cap+=Nr[i];const seen=new Uint8Array(n);for(let s0=0;s0<n;s0++){if(seen[s0]||!Nr[s0]||ink[s0]>.3||al[s0]<.5||lab[s0]!==1)continue;const Q=[s0],sr=s0;seen[s0]=1;let a1=0,big=false;
    for(let m=0;m<Q.length;m++){const i=Q[m],x=i%gw,y=i/gw|0;if(lab[i]===1)a1++;if(Q.length>cap*.22){big=true}
     for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=gw||Y>=gh)continue;const j=Y*gw+X;if(seen[j]||ink[j]>.3||al[j]<.5)continue;if(Math.abs(C[j*3]-C[i*3])+Math.abs(C[j*3+1]-C[i*3+1])+Math.abs(C[j*3+2]-C[i*3+2])>.14||Math.abs(C[j*3]-C[sr*3])+Math.abs(C[j*3+1]-C[sr*3+1])+Math.abs(C[j*3+2]-C[sr*3+2])>.34)continue;seen[j]=1;Q.push(j)}}
    if(big||Q.length<10||a1===Q.length)continue;const l=a1>Q.length*.4?1:2;for(const i of Q)for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const j=i+b*gw+a;if(j>=0&&j<n&&(j===i||(a*a+b*b<6&&ink[j]>.3)))lab[j]=l}}}
  // full-size mask: smooth the small one, sharpen its edge, and let it melt into the sleeve at the elbow
  let M=new Float32Array(n);for(let i=0;i<n;i++)M[i]=lab[i]===1?1:0;for(let it=0;it<2;it++){const E=new Float32Array(n);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let t=0,c=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=gw||Y>=gh)continue;const j=Y*gw+X;if(al[j]<.12&&lab[j]!==1){continue}t+=M[j];c++}E[y*gw+x]=c?t/c:0}M=E}
  const O=new Float32Array(W*H),hole=new Float32Array(W*H);let on=0;const LL=Math.hypot(g.n[0]-g.e[0],g.n[1]-g.e[1]);
  for(let y=0;y<H;y++){const fy=Math.max(0,Math.min(gh-1.001,(y+.5)*gh/H-.5)),y0=fy|0,ty=fy-y0;for(let x=0;x<W;x++){const i=y*W+x;if(base[i*4+3]<3)continue;const fx=Math.max(0,Math.min(gw-1.001,(x+.5)*gw/W-.5)),x0=fx|0,tx=fx-x0,j=y0*gw+x0,v=(M[j]*(1-tx)+M[j+1]*tx)*(1-ty)+(M[j+gw]*(1-tx)+M[j+gw+1]*tx)*ty;if(v<.1)continue;const X=x/k,Y=y/k,t=((X-g.e[0])*(g.n[0]-g.e[0])+(Y-g.e[1])*(g.n[1]-g.e[1]))/LL/lb.wB,m=sstep(.32,.62,v);if(pair){const dE=Math.min(...gs.map(z=>Math.hypot(X-z.e[0],Y-z.e[1])))/lb.wB;O[i]=m*sstep(.3,.62,dE);hole[i]=sstep(.1,.4,v)*sstep(.62,.8,dE)}else{O[i]=m*sstep(-.08,.14,t);hole[i]=sstep(.1,.4,v)*sstep(.2,.34,t)};on++}}
  return{O,hole,on,g}})}
// Paints a hole with pieces of the same picture (and of its mirror image): patches that fit the edge are found coarse to fine and copied at full size.
function paintBehind(data,W,H,hole){
 let x0=W,y0=H,x1=-1,y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(hole[y*W+x]>.02){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<0)return;
 const R=3,LV=[];let f=Math.max(1,Math.max(W,H)/300);
 for(const m of[1,2,4]){const F=f*m,w=Math.max(16,Math.round(W/F)),h=Math.max(16,Math.round(H/F)),I=new Float32Array(w*h*4),hm=new Uint8Array(w*h),cnt=new Float32Array(w*h);
  for(let y=0;y<H;y+=1){const gy=Math.min(h-1,y*h/H|0);for(let x=0;x<W;x++){const i=y*W+x,j=gy*w+Math.min(w-1,x*w/W|0);if(hole[i]>.02){hm[j]=1;continue}const A=data[i*4+3]/255;I[j*4]+=data[i*4]/255*A;I[j*4+1]+=data[i*4+1]/255*A;I[j*4+2]+=data[i*4+2]/255*A;I[j*4+3]+=A*1.2;cnt[j]++}}
  for(let j=0;j<w*h;j++)if(cnt[j]&&!hm[j])for(let c=0;c<4;c++)I[j*4+c]/=cnt[j];else for(let c=0;c<4;c++)I[j*4+c]=0;LV.push({w,h,I,hm})}
 let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;let prev=null;
 for(let l=LV.length-1;l>=0;l--){const{w,h,I,hm}=LV[l],n=w*h,ok=new Uint8Array(n),T=[],S=[];
  // a centre is a good source when its whole patch is known and is not just empty air
  const sat=new Int32Array((w+1)*(h+1));for(let y=0;y<h;y++)for(let x=0;x<w;x++)sat[(y+1)*(w+1)+x+1]=hm[y*w+x]+sat[y*(w+1)+x+1]+sat[(y+1)*(w+1)+x]-sat[y*(w+1)+x];
  const cntH=(x,y)=>{const a=Math.max(0,x-R),b=Math.max(0,y-R),c=Math.min(w,x+R+1),d=Math.min(h,y+R+1);return sat[d*(w+1)+c]-sat[b*(w+1)+c]-sat[d*(w+1)+a]+sat[b*(w+1)+a]};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=cntH(x,y);if(k)T.push(i);else if(x>=R&&y>=R&&x<w-R&&y<h-R){ok[i]=1;S.push(i)}}
  if(!S.length)return;
  // first guess: outside in, from the nearest known colours, or from the coarser size
  const N=new Int32Array(n).fill(-1),FL=new Uint8Array(n),E=new Float32Array(n).fill(1e9);
  if(prev){const P=prev;for(const i of T){const x=i%w,y=i/w|0,px=Math.min(P.w-1,x*P.w/w|0),py=Math.min(P.h-1,y*P.h/h|0),pj=py*P.w+px;if(P.N[pj]>=0){const sx=P.N[pj]%P.w,sy=P.N[pj]/P.w|0,X=Math.max(R,Math.min(w-R-1,Math.round((sx+.5)*w/P.w))),Y=Math.max(R,Math.min(h-R-1,Math.round((sy+.5)*h/P.h)));if(ok[Y*w+X]){N[i]=Y*w+X;FL[i]=P.FL[pj]}}if(hm[i])for(let c=0;c<4;c++)I[i*4+c]=P.I[pj*4+c]}}
  else{const K=new Uint8Array(n);for(let i=0;i<n;i++)K[i]=hm[i]?0:1;let fr=T.filter(i=>hm[i]);while(fr.length){const nx=[],set=[];for(const i of fr){const x=i%w,y=i/w|0;let q=0,s=[0,0,0,0];for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(K[j]){q++;for(let c=0;c<4;c++)s[c]+=I[j*4+c]}}if(q)set.push([i,s.map(v=>v/q)]);else nx.push(i)}if(!set.length)break;for(const[i,s]of set){K[i]=1;for(let c=0;c<4;c++)I[i*4+c]=s[c]}fr=nx}}
  const dist=(i,s,fl,best)=>{const x=i%w,y=i/w|0;let d=0;for(let b=-R;b<=R;b++){const Y=y+b;if(Y<0||Y>=h)continue;for(let a=-R;a<=R;a++){const X=x+a;if(X<0||X>=w)continue;const j=(Y*w+X)*4,q=(s+b*w+(fl?-a:a))*4,e0=I[j]-I[q],e1=I[j+1]-I[q+1],e2=I[j+2]-I[q+2],e3=I[j+3]-I[q+3];d+=(e0*e0+e1*e1+e2*e2+e3*e3)*(hm[j>>2]?.45:1)}if(d>best)return d}return d};
  const D2=Math.max(w,h),its=l===2?6:l===1?4:3;
  for(let it=0;it<its;it++){for(const i of T)E[i]=N[i]>=0?dist(i,N[i],FL[i],1e9):1e9;
   for(let ps=0;ps<(l===0?2:3);ps++){const rev=ps&1;for(let q=0;q<T.length;q++){const i=T[rev?T.length-1-q:q],x=i%w,y=i/w|0,st=rev?1:-1;const tr=(s,fl)=>{if(s<0||s>=n||!ok[s])return;const d=dist(i,s,fl,E[i]);if(d<E[i]){E[i]=d;N[i]=s;FL[i]=fl}};
     if(x+st>=0&&x+st<w&&N[i+st]>=0)tr(N[i+st]+(FL[i+st]?st:-st),FL[i+st]);if(y+st>=0&&y+st<h&&N[i+st*w]>=0)tr(N[i+st*w]-st*w,FL[i+st*w]);
     if(N[i]<0)for(let z=0;z<6;z++)tr(S[rnd()*S.length|0],rnd()<.4?1:0);
     for(let r=D2/2;r>1;r/=2.2){const c=N[i]<0?i:N[i],X=Math.round(c%w+(rnd()*2-1)*r),Y=Math.round((c/w|0)+(rnd()*2-1)*r);if(X>=R&&Y>=R&&X<w-R&&Y<h-R)tr(Y*w+X,rnd()<.3?1-FL[i]:FL[i])}tr(S[rnd()*S.length|0],rnd()<.5?1:0)}}
   // every patch votes for the pixels it covers
   const V=new Float32Array(n*5);for(const i of T){if(N[i]<0)continue;const x=i%w,y=i/w|0,wt=1/(.02+E[i]);for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(!hm[j])continue;const q=(N[i]+b*w+(FL[i]?-a:a))*4,g=wt/(1+a*a+b*b);for(let c=0;c<4;c++)V[j*5+c]+=I[q+c]*g;V[j*5+4]+=g}}
   for(const i of T)if(hm[i]&&V[i*5+4])for(let c=0;c<4;c++)I[i*4+c]=V[i*5+c]/V[i*5+4]}
  prev={w,h,I,N,FL,E}}
 // air or body? spread the outline smoothly into the hole, so no loose bits are painted beside the figure
 const air=new Float32Array(prev.w*prev.h),L0=LV[0],hq=[];for(let j=0;j<air.length;j++){if(L0.hm[j]){hq.push(j);air[j]=.5}else air[j]=Math.min(1,L0.I[j*4+3]/1.2)}
 for(let it=0;it<260;it++)for(let q=0;q<hq.length;q++){const j=hq[it&1?hq.length-1-q:q],x=j%prev.w,y=j/prev.w|0;let s=0,c=0;if(x){s+=air[j-1];c++}if(x<prev.w-1){s+=air[j+1];c++}if(y){s+=air[j-prev.w];c++}if(y<prev.h-1){s+=air[j+prev.w];c++}air[j]+=(s/c-air[j])*1.5}
 // full size: each pixel takes the real pixels that the patches around it point at
 const{w,h,N,FL,E}=prev,sx=W/w,sy=H/h;for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x,m=hole[i];if(m<=.02)continue;const gx=x/sx-.5,gy=y/sy-.5;let r=0,g=0,b=0,al=0,z=0;
  for(let b2=0;b2<=1;b2++)for(let a2=0;a2<=1;a2++){const cx=Math.max(0,Math.min(w-1,Math.floor(gx)+a2)),cy=Math.max(0,Math.min(h-1,Math.floor(gy)+b2)),j=cy*w+cx,s=N[j];if(s<0)continue;const dx=x-(cx+.5)*sx,dy=y-(cy+.5)*sy,q=Math.max(.001,(1-Math.abs(gx-cx))*(1-Math.abs(gy-cy)))**1.6/(.05+E[j]),X=Math.max(0,Math.min(W-1,Math.round((s%w+.5)*sx+(FL[j]?-dx:dx)))),Y=Math.max(0,Math.min(H-1,Math.round(((s/w|0)+.5)*sy+dy))),u=(Y*W+X)*4,A=data[u+3]/255;if(hole[u>>2]>.02)continue;r+=data[u]*A*q;g+=data[u+1]*A*q;b+=data[u+2]*A*q;al+=A*q;z+=q}
  const ax=Math.max(0,Math.min(w-1.001,gx)),ay=Math.max(0,Math.min(h-1.001,gy)),a0=(ay|0)*w+(ax|0),tx=ax-(ax|0),ty=ay-(ay|0),body=sstep(.4,.56,(air[a0]*(1-tx)+air[a0+1]*tx)*(1-ty)+(air[a0+w]*(1-tx)+air[a0+w+1]*tx)*ty),k=Math.min(1,m*2);if(!z){data[i*4+3]*=1-k;continue}const o=al/z;if(al>0){data[i*4]=data[i*4]*(1-k)+r/al*k;data[i*4+1]=data[i*4+1]*(1-k)+g/al*k;data[i*4+2]=data[i*4+2]*(1-k)+b/al*k}data[i*4+3]=data[i*4+3]*(1-k)+255*sstep(.3,.7,o)*body*k}}
// moves the eye points onto the real eyes and measures them: an eye is the patch near the guess that is not skin. null when it is not clear.
function refineEyes(c,E){const[a,b]=E,dd=Math.hypot(a.x-b.x,a.y-b.y);if(dd<12)return null;const q=90/dd,mx=(a.x+b.x)/2,my=(a.y+b.y)/2,W=280,H=240,o=canvasOf(W,H),x=o.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.setTransform(q,0,0,q,W/2-mx*q,H*.42-my*q);x.drawImage(c,0,0);
 const d=x.getImageData(0,0,W,H).data,ang=Math.atan2(b.y-a.y,b.x-a.x),ux=Math.cos(ang),uy=Math.sin(ang),P=(u,v)=>[W/2+ux*u-uy*v,H*.42+uy*u+ux*v],px=(u,v)=>{const[X,Y]=P(u,v),i=((Math.max(0,Math.min(H-1,Y))|0)*W+(Math.max(0,Math.min(W-1,X))|0))*4;return d[i+3]<128?null:[d[i],d[i+1],d[i+2]]};
 const med=l=>l.sort((m,n)=>m-n)[l.length>>1],skin=(u0)=>{const L=[[],[],[]];for(let u=-24;u<=24;u+=3)for(let v=26;v<=44;v+=3){const s=px(u0+u,v);if(s)s.forEach((z,i)=>L[i].push(z))}return L[0].length>40?L.map(med):null};
 const out=[];for(const s of[-1,1]){const S=skin(s*40);if(!S)return null;let cu=s*45,cv=0,su=0,sv=0,z=0;const non=(u,v)=>{const g=px(u,v);if(!g)return 0;return sstep(38,95,Math.abs(g[0]-S[0])+Math.abs(g[1]-S[1])+Math.abs(g[2]-S[2]))};
  let sg=15;for(let it=0;it<12;it++){let mu=0,mv=0,uu=0,vv=0;z=0;for(let v=-34;v<=30;v+=2)for(let u=-34;u<=34;u+=2){const w=non(cu+u,cv+v)*Math.exp(-(u*u+v*v*1.5)/(2*sg*sg));if(!w)continue;z+=w;mu+=w*u;mv+=w*v;uu+=w*u*u;vv+=w*v*v}if(z<4)return null;mu/=z;mv/=z;su=Math.sqrt(uu/z-mu*mu);sv=Math.sqrt(vv/z-mv*mv);cu+=mu*.9;cv+=mv*.9;if(Math.abs(cu-s*45)>26||Math.abs(cv)>30)return null}
  // true half sizes: how far the patch goes along both axes before skin comes back
  const run=(du,dv,lim)=>{let gap=0,r=3;for(;r<lim;r++){let n=0;for(let k=-3;k<=3;k++)n+=non(cu+du*r+dv*k*1.2,cv+dv*r+du*k*1.2);if(n<1.1){if(++gap>2)break}else gap=0}return r-gap};
  const l=run(-1,0,34),r=run(1,0,34),up=run(0,-1,30),dn=run(0,1,30);cu+=(r-l)/2*.8;const hw=Math.min(32,(l+r)/2+1),hh=Math.min(28,(Math.min(up,dn*1.6)+Math.min(dn,up*1.6))/2+1);cv+=(Math.min(dn,up*1.6)-Math.min(up,dn*1.6))/2;let I=0,In=0,B=0,Bn=0;for(let u=-.8;u<=.8;u+=.1)for(let v=-.8;v<=.8;v+=.1)if(u*u+v*v<.7){I+=non(cu+u*hw,cv+v*hh);In++}for(let u=-.6;u<=.6;u+=.1)for(let v=3;v<=9;v+=2){B+=non(cu+u*hw,cv+hh+v);Bn++}if(I/In<.5||B/Bn>.4)return null;
  out.push({cu,cv,hw,hh})}
 const[m,n]=out,ra=Math.max(m.hw/n.hw,n.hw/m.hw,m.hh/n.hh/1.15,n.hh/m.hh/1.15);if(ra>1.5||Math.max(m.hw/n.hw,n.hw/m.hw)>1.35||Math.abs(m.cv-n.cv)>12||m.hw<6||n.hw<6)return null;
 return out.map(e=>{const[X,Y]=P(e.cu,e.cv);return{x:(X-W/2)/q+mx,y:(Y-H*.42)/q+my,rx:e.hw/q,ry:e.hh/q}})}
// cleans the pale line a cut-out leaves: edge pixels that are lighter than the figure just inside them take the inner colour
function defringe(d,W,H,r){const N=W*H,L=new Uint8Array(N);let cur=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(d[i*4+3]<8)continue;if((x&&d[i*4-1]<128)||(x<W-1&&d[i*4+7]<128)||(y&&d[(i-W)*4+3]<128)||(y<H-1&&d[(i+W)*4+3]<128)||d[i*4+3]<200){L[i]=1;cur.push(i)}}
 if(cur.length>N*.2)return;const rings=[cur];for(let s=2;s<=r;s++){const nx=[];for(const i of cur){const x=i%W;for(const j of[x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<N&&!L[j]&&d[j*4+3]>=200){L[j]=s;nx.push(j)}}rings.push(cur=nx)}
 for(let s=r;s>=1;s--)for(const i of rings[s-1]){const x=i%W,y=i/W|0;let R=0,G=0,B=0,n=0;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=W||Y>=H)continue;const j=Y*W+X;if(d[j*4+3]<8||(L[j]&&L[j]<=s))continue;R+=d[j*4];G+=d[j*4+1];B+=d[j*4+2];n++}
  if(!n)continue;R/=n;G/=n;B/=n;const a=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11,b2=R*.3+G*.59+B*.11,k=sstep(4,26,a-b2)*(d[i*4+3]<250?1:.9);if(k>0){d[i*4]+=(R-d[i*4])*k;d[i*4+1]+=(G-d[i*4+1])*k;d[i*4+2]+=(B-d[i*4+2])*k}}
 for(const i of rings[0])if(d[i*4+3]<235)d[i*4+3]*=.72}
// removes crumbs: bits of a layer that touch nothing big
function noCrumbs(d,W,H,min){const q=3,w=Math.ceil(W/q),h=Math.ceil(H/q),G=new Uint8Array(w*h),S=new Uint8Array(w*h);let all=0;for(let y=0;y<H;y+=1)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>40)G[(y/q|0)*w+(x/q|0)]=1;for(const v of G)all+=v;
 for(let s=0;s<G.length;s++){if(!G[s]||S[s])continue;const Q=[s];S[s]=1;for(let m=0;m<Q.length;m++){const i=Q[m],x=i%w;for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<G.length&&G[j]&&!S[j]){S[j]=1;Q.push(j)}}
  if(Q.length<all*min)for(const i of Q){const x0=(i%w)*q,y0=(i/w|0)*q;for(let y=y0;y<Math.min(H,y0+q);y++)for(let x=x0;x<Math.min(W,x0+q);x++)d[(y*W+x)*4+3]=0}}}
