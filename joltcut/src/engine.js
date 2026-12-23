// ---------- video engine (WebGL2): sources, looks, transitions, effects ----------
const VS=`#version 300 es
in vec2 q;out vec2 vr;uniform mat3 M;void main(){vr=q;vec3 p=M*vec3(q*2.-1.,1.);gl_Position=vec4(p.xy,0.,p.z);}`;
const HEAD=`#version 300 es
precision highp float;in vec2 vr;vec2 v;out vec4 o;uniform sampler2D A,B;uniform mat2 OM;uniform vec2 R;uniform float p,t,k,bt;
#define PI 3.14159265
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
vec2 mr(vec2 u){u=mod(u,2.);return mix(u,2.-u,step(1.,u));}
vec2 io(vec2 u){return (u-.5)*OM+.5;}vec4 a(vec2 u){return texture(A,mr(io(u)));}vec4 b(vec2 u){return texture(B,mr(io(u)));}
vec4 a0(vec2 u){return (u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0,0,0,1):texture(A,io(u));}vec4 b0(vec2 u){return (u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec4(0,0,0,1):texture(B,io(u));}
vec2 rot(vec2 u,float r){float s=sin(r),c=cos(r);u=(u-.5)*vec2(R.x/R.y,1.);u=mat2(c,-s,s,c)*u;return u/vec2(R.x/R.y,1.)+.5;}
vec2 asp(vec2 u){return (u-.5)*vec2(R.x/R.y,1.);}float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}float eio(float x){return x*x*(3.-2.*x);}float ex(float x){return x<.5?16.*x*x*x*x*x:1.-pow(-2.*x+2.,5.)/2.;}
float fbm(vec2 x){return ns(x)*.5+ns(x*2.1+7.)*.27+ns(x*4.3+3.)*.15+ns(x*8.7)*.08;}
vec3 vo(vec2 u){vec2 i=floor(u),c=i;float d=9.,e=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 g=i+vec2(x,y);float l=length(u-g-vec2(h2(g),h2(g+7.3)));if(l<d){e=d;d=l;c=g;}else if(l<e)e=l;}return vec3(d,e-d,h2(c+1.7));}
float bx(vec2 q,vec2 s){vec2 d=abs(q)-s;return length(max(d,0.))+min(max(d.x,d.y),0.);}mat2 m2(float r){float s=sin(r),c=cos(r);return mat2(c,-s,s,c);}
float edg(vec2 u){vec2 e=1.5/R*max(1.,R.y/900.);return length(vec2(lum(a(u+vec2(e.x,0.)).rgb)-lum(a(u-vec2(e.x,0.)).rgb),lum(a(u+vec2(0.,e.y)).rgb)-lum(a(u-vec2(0.,e.y)).rgb)));}
vec4 blu(vec2 u,float r){vec4 c=vec4(0);for(int i=0;i<20;i++){float g=float(i)*2.4,q=sqrt((float(i)+.5)/20.)*r;c+=a(u+vec2(cos(g)*R.y/R.x,sin(g))*q);}return c/20.;}
vec3 hsv(float h,float s,float l){return l*mix(vec3(1),clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.),s);}
`;
// blurred move helpers: sum of samples along a path, switching picture half way
const SW='vec4 S(vec2 u){return p<.5?a(u):b(u);}float bump=sin(p*PI);';
const TRANS={
 cut:{n:['ללא','None'],g:0,f:'o=p<.5?a(v):b(v);'},
 fade:{n:['עמעום','Fade'],g:1,f:'o=mix(a(v),b(v),eio(p));'},
 black:{n:['דרך שחור','Dip to black'],g:1,f:'o=p<.5?a(v)*(1.-p*2.):b(v)*(p*2.-1.);o.a=1.;'},
 flash:{n:['פלאש','Flash'],g:1,pre:SW,f:'o=S(v)+pow(bump,9.)*1.1;'},
 whipL:{n:['וויפ שמאלה','Whip left'],g:2,pre:SW,f:'float e=ex(p),s=bump*bump*.16;vec4 c=vec4(0);for(int i=0;i<24;i++){vec2 u=v+vec2(e+(float(i)/23.-.5)*s,0.);c+=u.x<1.?a(u):b(u-vec2(1,0));}o=c/24.;'},
 whipR:{n:['וויפ ימינה','Whip right'],g:2,pre:SW,f:'float e=ex(p),s=bump*bump*.16;vec4 c=vec4(0);for(int i=0;i<24;i++){vec2 u=v-vec2(e+(float(i)/23.-.5)*s,0.);c+=u.x>0.?a(u):b(u+vec2(1,0));}o=c/24.;'},
 whipU:{n:['וויפ למעלה','Whip up'],g:2,pre:SW,f:'float e=ex(p),s=bump*bump*.16;vec4 c=vec4(0);for(int i=0;i<24;i++){vec2 u=v-vec2(0.,e+(float(i)/23.-.5)*s);c+=u.y>0.?a(u):b(u+vec2(0,1));}o=c/24.;'},
 zoomIn:{n:['זום פנימה','Zoom in'],g:2,pre:SW,f:'float e=ex(p),z=p<.5?1.-e*1.5:1.+(1.-e)*1.5;vec4 c=vec4(0);for(int i=0;i<24;i++){float q=z*(1.-bump*.22*float(i)/23.);c+=S((v-.5)*q+.5);}o=c/24.;'},
 zoomOut:{n:['זום החוצה','Zoom out'],g:2,pre:SW,f:'float e=ex(p),z=p<.5?1.+e*2.4:1.-(1.-e)*1.6;vec4 c=vec4(0);for(int i=0;i<24;i++){float q=z*(1.+bump*.22*float(i)/23.);c+=S((v-.5)*q+.5);}o=c/24.;'},
 spin:{n:['ספין','Spin'],g:2,pre:SW,f:'float e=ex(p),r=p<.5?e*3.1:(e-1.)*3.1;vec4 c=vec4(0);for(int i=0;i<24;i++)c+=S((rot(v,r+bump*.35*(float(i)/23.-.5))-.5)*(1.-bump*.35)+.5);o=c/24.;'},
 spinZoom:{n:['ספין זום','Spin zoom'],g:2,pre:SW,f:'float e=ex(p),r=p<.5?e*2.:(e-1.)*2.,z=p<.5?1.-e*1.5:1.+(1.-e)*1.6;vec4 c=vec4(0);for(int i=0;i<24;i++){float q=float(i)/23.;c+=S((rot(v,r+bump*.3*(q-.5))-.5)*z*(1.-bump*.25*q)+.5);}o=c/24.;'},
 shake:{n:['רעידה','Shake'],g:2,pre:SW,f:'float s=bump*.09,f=floor(p*14.);vec2 d=vec2(h1(f)-.5,h1(f+9.)-.5)*s*2.;vec4 c=vec4(0);for(int i=0;i<12;i++)c+=S((v-.5)*(1.-bump*.16)+.5+d*(1.+float(i)/11.));o=c/12.+pow(bump,8.)*.3;'},
 bounce:{n:['קפיצה','Bounce'],g:2,f:'float e=1.-pow(1.-p,3.)*abs(cos(p*PI*2.5));vec2 u=v-vec2(0.,1.-e);u.y+=0.;o=v.y<1.-e?a(v+vec2(0.,e*.3)):b(u);'},
 stretch:{n:['מתיחה','Stretch'],g:2,pre:SW,f:'float s=bump*bump;vec2 u=v;u.x=.5+(u.x-.5)*mix(1.,.06,s);vec4 c=vec4(0);for(int i=0;i<16;i++)c+=S(u+vec2((float(i)/15.-.5)*s*.12,0.));o=c/16.;'},
 swirl:{n:['מערבולת','Swirl'],g:3,pre:SW,f:'vec2 u=v-.5;float d=length(u*vec2(R.x/R.y,1.));o=S(rot(v,bump*7.*max(0.,1.-d*1.1)));'},
 warp:{n:['וורפ','Warp'],g:3,f:'vec2 u=v-.5;float d=length(u),e=eio(p);o=mix(a(v-u*e*(1.6-d*1.5)*.9),b(v+u*(1.-e)*(1.6-d*1.5)*.9),smoothstep(.3,.7,p));'},
 ripple:{n:['גלים','Ripple'],g:3,f:'vec2 u=(v-.5)*vec2(R.x/R.y,1.);float d=length(u),w=sin(d*34.-p*22.)*.05*sin(p*PI);vec2 q=u/(d+.001)*w;o=mix(a(v+q),b(v+q),eio(p));'},
 glitch:{n:['גליץ׳','Glitch'],g:3,pre:SW,f:'float f=floor(p*16.),l=floor(v.y*18.),g=step(.55,h2(vec2(l,f)))*bump;vec2 u=v+vec2((h2(vec2(l,f+3.))-.5)*.5*g,0.);float s=.04*bump;o=vec4(S(u+vec2(s,0)).r,S(u).g,S(u-vec2(s,0)).b,1.);o.rgb+=step(.96,h2(vec2(floor(v.x*30.),l+f)))*bump*.6;'},
 rgb:{n:['פיצול RGB','RGB split'],g:3,pre:SW,f:'float s=bump*.14;vec2 z=(v-.5)*(1.-bump*.2)+.5;o=vec4(S(z+vec2(s,s*.3)).r,S(z).g,S(z-vec2(s,s*.3)).b,1.);'},
 pixel:{n:['פיקסלים','Pixels'],g:3,pre:SW,f:'float n=mix(R.y,14.,pow(bump,.45));vec2 q=vec2(n*R.x/R.y,n);o=S((floor(v*q)+.5)/q);'},
 burn:{n:['שריפה','Burn'],g:3,f:'float n=ns(v*vec2(R.x/R.y,1.)*4.)*.6+ns(v*vec2(R.x/R.y,1.)*13.)*.3+ns(v*40.)*.1,e=p*1.3-.15,d=n-e;o=mix(b(v),a(v),smoothstep(0.,.02,d));o.rgb+=vec3(1.,.42,.08)*2.4*smoothstep(.13,.0,d)*step(0.,d)+vec3(1.,.8,.3)*smoothstep(.03,0.,abs(d));'},
 ink:{n:['דיו','Ink'],g:3,f:'vec2 u=(v-.5)*vec2(R.x/R.y,1.);float n=ns(u*5.+3.)*.35+ns(u*12.)*.14,d=length(u)+n;o=mix(b(v),a(v),smoothstep(-.02,.02,d-p*1.7));'},
 circle:{n:['עיגול','Circle'],g:4,f:'float d=length((v-.5)*vec2(R.x/R.y,1.)),r=ex(p)*length(vec2(R.x/R.y,1.))*.52;o=mix(b(v),a(v),smoothstep(-.004,.004,d-r));o.rgb+=smoothstep(.02,.0,abs(d-r))*sin(p*PI);'},
 slide:{n:['החלקה','Slide'],g:4,f:'float e=ex(p);o=v.x>1.-e?b(v-vec2(1.-e,0.)):a(v+vec2(e*.35,0.))*(1.-e*.5);o.a=1.;'},
 diag:{n:['אלכסון','Diagonal'],g:4,f:'float d=(v.x+1.-v.y)*.5,e=ex(p)*1.06-.03;o=mix(b(v),a(v),step(e,d));o.rgb=mix(o.rgb,vec3(1),step(abs(d-e),.012)*sin(p*PI));'},
 blinds:{n:['תריסים','Blinds'],g:4,f:'float s=fract(v.x*8.),e=clamp(ex(p)*1.6-floor(v.x*8.)*.075,0.,1.);o=s<e?b(v):a(v);'},
 cube:{n:['קובייה','Cube'],g:4,f:'float e=ex(p),x=v.x,s=1.-e;if(x<s){float q=x/s,y=(v.y-.5)/(1.-.28*e*(1.-q))+.5;o=a0(vec2(q,y))*(1.-e*.65);}else{float q=(x-s)/e,y=(v.y-.5)/(1.-.28*(1.-e)*q)+.5;o=b0(vec2(q,y))*(.35+e*.65);}o.a=1.;'},
 flip:{n:['היפוך','Flip'],g:4,pre:SW,f:'float c=abs(cos(ex(p)*PI));vec2 u=vec2((v.x-.5)/max(c,.001)+.5,(v.y-.5)*(1.+(1.-c)*.25*(p<.5?1.:-1.)*(v.x-.5))+.5);o=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?vec4(0,0,0,1):S(u)*(.45+.55*c);o.a=1.;'},
 tiles:{n:['אריחים','Tiles'],g:4,f:'vec2 n=vec2(6.,floor(6.*R.y/R.x+.5)),i=floor(v*n),f=fract(v*n)-.5;float e=clamp(p*2.-h2(i),0.,1.),c=abs(cos(e*PI));vec2 u=(i+vec2(f.x/max(c,.02),f.y)+.5)/n;o=abs(f.x)>c*.5?vec4(0,0,0,1):(e<.5?a(u):b(u));'},
};
const PULSE='float bp=bt;';
const FX={
 zoomBeat:{n:['זום בקצב','Beat zoom'],g:1,f:'o=a((v-.5)*(1.-.16*k*bt)+.5);'},
 shake:{n:['רעידה','Shake'],g:1,f:'float f=floor(t*24.),m=(.25+.75*bt)*k*.045;vec2 d=vec2(h1(f)-.5,h1(f+7.)-.5)*m*2.;vec4 c=vec4(0);for(int i=0;i<8;i++)c+=a((rot(v,(h1(f+3.)-.5)*m*1.4)-.5)*(1.-m*2.)+.5+d*(1.+float(i)*.06));o=c/8.;'},
 strobe:{n:['סטרוב','Strobe'],g:1,f:'o=a(v);o.rgb=mix(o.rgb,vec3(1),step(.5,fract(t*9.))*.55*k);'},
 flash:{n:['פלאש בקצב','Beat flash'],g:1,f:'o=a(v)+pow(bt,3.)*k*.9;'},
 blurBeat:{n:['טשטוש זום','Zoom blur'],g:1,f:'vec4 c=vec4(0);float s=.35*k*(.15+.85*bt);for(int i=0;i<24;i++)c+=a((v-.5)*(1.-s*float(i)/23.)+.5);o=c/24.;'},
 swing:{n:['נדנדה','Swing'],g:1,f:'o=a((rot(v,sin(t*PI*2.)*.12*k)-.5)*(1.-.16*k)+.5);'},
 rgb:{n:['פיצול RGB','RGB split'],g:2,f:'float s=k*(.006+.028*bt);vec2 d=vec2(cos(t*2.),sin(t*2.))*s;o=vec4(a(v+d).r,a(v).g,a(v-d).b,1.);'},
 glitch:{n:['גליץ׳','Glitch'],g:2,f:'float f=floor(t*12.),l=floor(v.y*(8.+16.*h1(f))),g=step(1.-.35*k,h2(vec2(l,f)));vec2 u=v+vec2((h2(vec2(l,f+2.))-.5)*.28*g*k,0.);float s=.014*k*(1.+2.*g);o=vec4(a(u+vec2(s,0)).r,a(u).g,a(u-vec2(s,0)).b,1.);o.rgb=mix(o.rgb,vec3(h2(vec2(f,l)),h1(f),1.),step(.985,h2(vec2(floor(v.x*12.),l*3.+f)))*k*.8);'},
 vhs:{n:['קלטת VHS','VHS tape'],g:2,f:'vec2 u=v;u.x+=(ns(vec2(v.y*60.,t*20.))-.5)*.012*k;float bar=smoothstep(.06,0.,abs(fract(v.y+t*.13)-.5));u.x+=bar*(h2(vec2(floor(v.y*200.),floor(t*30.)))-.5)*.08*k;vec3 c=vec3(a(u+vec2(.005*k,0)).r,a(u).g,a(u-vec2(.006*k,0)).b);c=mix(c,c*(.88+.12*sin(v.y*R.y*1.6)),k);c+=(h2(v*R+t)-.5)*.13*k;o=vec4(mix(c,c*vec3(1.08,.98,1.06)+.02,k),1.);'},
 crt:{n:['מסך ישן','Old screen'],g:2,f:'vec2 u=v*2.-1.;u*=1.+.09*k*dot(u.yx,u.yx);u=u*.5+.5;o=a0(u);float s=.8+.2*sin(u.y*600.);vec3 m=vec3(.9+.3*step(fract(v.x*R.x/3.),.33),.9+.3*step(.33,fract(v.x*R.x/3.))*step(fract(v.x*R.x/3.),.66),.9+.3*step(.66,fract(v.x*R.x/3.)));o.rgb*=mix(vec3(1),s*m,k);'},
 pixel:{n:['פיקסלים','Pixelate'],g:2,f:'float n=mix(220.,34.,k);vec2 q=vec2(n*R.x/R.y,n);o=a((floor(v*q)+.5)/q);'},
 film:{n:['סרט ישן','Old film'],g:3,f:'float f=floor(t*14.);vec2 u=v+vec2(0.,(h1(f)-.5)*.008*k);vec3 c=a(u).rgb;float l=lum(c);c=mix(c,l*vec3(1.12,.95,.72),.75*k);c+=(h2(v*R*.5+f)-.5)*.2*k;float s=step(.997,h1(floor(v.x*R.x*.4)+f*3.));c+=s*.35*k;c*=1.-.65*k*dot(v-.5,v-.5)*2.4;c*=1.-.1*k*h1(f+4.);o=vec4(c,1.);'},
 grain:{n:['גרעיניות','Grain'],g:3,f:'o=a(v);o.rgb+=(h2(floor(v*R*.6)+fract(t*7.)*91.)-.5)*.34*k;'},
 glow:{n:['זוהר חלומי','Dream glow'],g:3,f:'vec4 c=vec4(0);float w=0.;for(int i=0;i<40;i++){float r=sqrt(float(i)+.5)*.0085,an=float(i)*2.4;vec4 s=a(v+vec2(cos(an)*R.y/R.x,sin(an))*r);float q=smoothstep(.4,1.,lum(s.rgb))+.05;c+=s*q;w+=1.;}o=a(v);o.rgb=1.-(1.-o.rgb)*(1.-clamp(c.rgb/w*1.9*k,0.,1.));'},
 leak:{n:['דליפת אור','Light leak'],g:3,f:'o=a(v);float n=ns(vec2(v.x*1.4+t*.35,v.y*.9-t*.2)),m=ns(vec2(v.y*1.6-t*.4,v.x+t*.15));vec3 c=vec3(1.,.36,.12)*smoothstep(.42,1.,n)*2.+vec3(1.,.12,.5)*smoothstep(.5,1.,m)*1.7;o.rgb=1.-(1.-o.rgb)*(1.-clamp(c*k,0.,1.));'},
 rain:{n:['גשם','Rain'],g:3,f:'o=a(v);float s=0.;for(int i=0;i<3;i++){float z=1.+float(i)*.7;vec2 u=vec2((v.x+v.y*.08)*R.x/R.y*38.*z,v.y*2.2*z+t*(5.+float(i)));float c=floor(u.x);u.y+=h1(c+float(i)*31.)*9.;s+=step(.9,h2(vec2(c,floor(u.y))))*smoothstep(.5,0.,abs(fract(u.x)-.5)*3.)*fract(u.y)/z;}o.rgb=o.rgb*(1.-.22*k)+s*vec3(.7,.82,1.)*.55*k;'},
 snow:{n:['שלג','Snow'],g:3,f:'o=a(v);float s=0.;for(int i=0;i<5;i++){float z=5.+float(i)*4.;vec2 u=vec2(v.x*R.x/R.y,v.y)*z+vec2(sin(t+float(i))*.5,t*(1.8+float(i)*.35));vec2 c=floor(u);vec2 q=fract(u)-.5-(vec2(h2(c+float(i)),h2(c+9.))-.5)*.6;s+=step(.45,h2(c+4.))*smoothstep(.12,.03,length(q));}o.rgb+=s*.85*k;'},
 spark:{n:['נצנצים','Sparkles'],g:3,f:'o=a(v);vec3 s=vec3(0);for(int i=0;i<3;i++){float z=7.+float(i)*5.;vec2 u=vec2(v.x*R.x/R.y,v.y)*z+float(i)*3.7;vec2 c=floor(u),q=fract(u)-.5-(vec2(h2(c),h2(c+5.))-.5)*.5;float w=pow(max(0.,sin(t*3.+h2(c+2.)*6.28)),6.)*step(.6,h2(c+7.));s+=w*(.012/(abs(q.x)*abs(q.y)*22.+.012))*smoothstep(.45,0.,length(q))*vec3(1.,.9,.7);}o.rgb+=s*k;'},
 mirror:{n:['מראה','Mirror'],g:4,f:'o=a(vec2(.5-abs(v.x-.5)*1.,v.y));'},
 quad:{n:['רביעייה','Four up'],g:4,f:'vec2 u=fract(v*2.);o=a(u);if(mod(floor(v.x*2.)+floor(v.y*2.),2.)>.5)o.rgb=mix(o.rgb,o.brg,k*.8);'},
 tri:{n:['שלושה מסכים','Three up'],g:4,f:'float i=floor(v.y*3.);vec2 u=vec2(v.x,(fract(v.y*3.))/3.+.333);o=a(u);o.rgb*=i==1.?1.:1.-.55*k;'},
 kaleido:{n:['קליידוסקופ','Kaleidoscope'],g:4,f:'vec2 u=(v-.5)*vec2(R.x/R.y,1.);float an=atan(u.y,u.x)+t*.4*k,r=length(u),s=PI/3.;an=abs(mod(an,s)-s*.5);o=a(vec2(cos(an),sin(an))*r*vec2(R.y/R.x,1.)+.5);'},
 wave:{n:['גלים','Wave'],g:4,f:'o=a(v+vec2(sin(v.y*14.+t*5.)*.022,sin(v.x*11.+t*4.)*.014)*k);'},
 fish:{n:['עין דג','Fisheye'],g:4,f:'vec2 u=v-.5;float d=dot(u,u);o=a(.5+u*(1.-.55*k*(1.+.35*bt)+d*1.7*k));'},
 neon:{n:['קווי ניאון','Neon edges'],g:5,f:'vec2 e=1.6/R*max(1.,R.y/900.);float x=lum(a(v+vec2(e.x,0)).rgb)-lum(a(v-vec2(e.x,0)).rgb),y=lum(a(v+vec2(0,e.y)).rgb)-lum(a(v-vec2(0,e.y)).rgb),g=smoothstep(.04,.28,length(vec2(x,y)));vec3 c=hsv(fract(v.x*.6+v.y*.4+t*.25),.85,1.);o=vec4(mix(a(v).rgb,a(v).rgb*.14+c*g*(1.1+bt),k),1.);'},
 comic:{n:['קומיקס','Comic'],g:5,f:'vec3 c=a(v).rgb;vec2 e=1.3/R*max(1.,R.y/900.);float x=lum(a(v+vec2(e.x,0)).rgb)-lum(a(v-vec2(e.x,0)).rgb),y=lum(a(v+vec2(0,e.y)).rgb)-lum(a(v-vec2(0,e.y)).rgb);vec3 q=floor(c*5.+.5)/5.;q=mix(vec3(lum(q)),q,1.45);vec2 g=rot(v,.6)*R/max(4.,R.y/150.);float dt=length(fract(g)-.5);q*=mix(1.,smoothstep(.0,.12,dt-.42*(1.-lum(c))+.1),.45*step(lum(c),.6));o=vec4(mix(c,q*(1.-smoothstep(.12,.32,length(vec2(x,y)))),k),1.);'},
 duo:{n:['שני צבעים','Duotone'],g:5,f:'vec3 c=a(v).rgb;float l=smoothstep(.05,.95,lum(c));o=vec4(mix(c,mix(vec3(.13,.02,.42),vec3(1.,.44,.3),l)+pow(l,4.)*vec3(.2,.5,.5),k),1.);'},
 thermal:{n:['חום','Thermal'],g:5,f:'vec3 c=a(v).rgb;float l=lum(c);vec3 q=l<.33?mix(vec3(.02,0,.25),vec3(.6,0,.6),l*3.):l<.66?mix(vec3(.6,0,.6),vec3(1.,.45,0.),l*3.-1.):mix(vec3(1.,.45,0.),vec3(1.,1.,.8),l*3.-2.);o=vec4(mix(c,q,k),1.);'},
 invert:{n:['נגטיב','Negative'],g:5,f:'vec3 c=a(v).rgb;o=vec4(mix(c,1.-c,k),1.);'},
 hue:{n:['קשת','Hue cycle'],g:5,f:'vec3 c=a(v).rgb;float an=t*2.4*k,s=sin(an),q=cos(an);vec3 w=vec3(.57735);o=vec4(c*q+cross(w,c)*s+w*dot(w,c)*(1.-q),1.);'},
 bars:{n:['פסים קולנועיים','Cinema bars'],g:5,f:'o=a(v);o.rgb*=step(.125*k,min(v.y,1.-v.y));'},
 vig:{n:['הצללה','Vignette'],g:5,f:'o=a(v);o.rgb*=1.-smoothstep(.25,.95,length((v-.5)*1.35))*k*1.1;'},
};
// looks: [brightness, contrast, saturation, warmth, tint, fade, shadows rgb, highlights rgb]
const LOOKS={none:{n:['מקורי','Original'],v:[0,1,1,0,0,0,0,0,0,0,0,0]},
 pop:{n:['פופ','Pop'],v:[.02,1.12,1.35,.02,0,0,0,0,0,0,0,0]},cine:{n:['קולנוע','Cinema'],v:[-.01,1.12,1.05,0,0,.02,-.03,.02,.07,.07,.02,-.06]},
 gold:{n:['שעת זהב','Golden hour'],v:[.03,1.05,1.12,.12,.01,.03,.03,0,-.02,.07,.03,-.06]},ice:{n:['קרח','Ice'],v:[.02,1.1,.85,-.13,0,.02,-.03,0,.06,-.02,.02,.05]},
 night:{n:['לילה','Night'],v:[-.07,1.2,.9,-.08,0,0,-.03,0,.09,.02,0,.03]},retro:{n:['רטרו','Retro'],v:[.03,.9,.82,.08,.02,.09,.04,.01,.02,.05,.03,-.07]},
 pink:{n:['ורוד','Rose'],v:[.03,1.02,1.08,.03,.05,.04,.04,-.01,.04,.05,-.02,.02]},acid:{n:['חומצה','Acid'],v:[0,1.2,1.5,.02,-.07,0,-.04,.04,0,.05,.06,-.08]},
 matte:{n:['מט','Matte'],v:[.02,.86,.9,0,0,.12,0,0,.02,0,0,0]},noir:{n:['שחור לבן','Noir'],v:[-.01,1.3,0,0,0,0,0,0,0,0,0,0]},
 silver:{n:['כסף','Silver'],v:[.03,1.05,.32,-.03,0,.04,0,0,.02,0,0,.02]},forest:{n:['יער','Forest'],v:[-.01,1.06,1.05,.02,-.06,.03,-.03,.03,0,.02,.03,-.04]}};
const SRC_F=`float hrt(vec2 q){q.y=q.y*1.1+.25;q.y-=sqrt(abs(q.x))*.55;return length(q)*1.12;}float str5(vec2 q){float an=atan(q.x,q.y),s=PI*.4;an=abs(mod(an+s*.5,s)-s*.5);float r=length(q);return r*mix(1.,2.1,smoothstep(0.,s*.5,an));}uniform float al,L[12],K,D[7];uniform vec3 ck;uniform float ckt;uniform float rd;uniform vec2 sz;uniform sampler2D Mk;uniform float cut,mt,mv,mf;uniform vec4 mb;
void main(){v=OM*(vr-.5)+.5;vec4 c=texture(A,v);if(ckt>0.){float d=distance(c.rgb,ck);c.a*=smoothstep(ckt*.7,ckt*.7+.14,d);}
if(cut>0.){float m=texture(Mk,v).r;c.a*=smoothstep(.35,.7,m);}if(mt>0.){vec2 q=(v-.5-mb.xy)*sz/min(sz.x,sz.y)*2./mb.zw;float d=mt<1.5?length(q):mt<2.5?max(abs(q.x),abs(q.y)):mt<3.5?abs(q.y):mt<4.5?hrt(q):str5(q);float m=1.-smoothstep(1.-mf,1.+mf*.5+.01,d);c.a*=mv>.5?1.-m:m;}
if(D[5]>0.){vec2 e=1./vec2(textureSize(A,0));vec3 n=(texture(A,v+vec2(e.x,0)).rgb+texture(A,v-vec2(e.x,0)).rgb+texture(A,v+vec2(0,e.y)).rgb+texture(A,v-vec2(0,e.y)).rgb)*.25;c.rgb+=(c.rgb-n)*D[5]*2.2;}
vec3 s=c.rgb,q=s+L[0];q=(q-.5)*L[1]+.5;q=mix(vec3(lum(q)),q,L[2]);q+=vec3(L[3],L[4]*-1.,-L[3]);float l=clamp(lum(q),0.,1.);q+=vec3(L[6],L[7],L[8])*(1.-l)+vec3(L[9],L[10],L[11])*l;q=q*(1.-L[5])+L[5];s=mix(s,q,K);
s+=D[0]*.35;s=(s-.5)*(1.+D[1]*.8)+.5;s=mix(vec3(lum(s)),s,1.+D[2]);s+=vec3(D[3],0.,-D[3])*.16;s=s*(1.-D[4]*.22)+D[4]*.22;s*=1.-smoothstep(.3,1.,length((v-.5)*1.4))*D[6];
float m=1.;if(rd>0.){vec2 h=sz*.5,r=abs((v-.5)*sz)-h+rd;m=1.-smoothstep(-1.,1.,length(max(r,0.))-rd);}
o=vec4(clamp(s,0.,1.),c.a*al*m);o.rgb*=o.a;}`;
const BLUR_F=`uniform vec2 d;void main(){v=OM*(vr-.5)+.5;vec4 c=vec4(0);float w=0.;for(int i=-12;i<=12;i++){float g=exp(-float(i*i)/60.);c+=texture(A,clamp(v+d*float(i),0.001,.999))*g;w+=g;}o=c/w;o.rgb*=.62;o.a=1.;}`;
class Engine{
 constructor(cv){this.cv=cv;const gl=this.gl=cv.getContext('webgl2',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});if(!gl)throw new Error('webgl2');
  this.pr={};this.fb=[];this.w=this.h=0;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.disable(gl.DEPTH_TEST);this.tex=new Map()}
 prog(key,body){let p=this.pr[key];if(p)return p;const gl=this.gl,mk=(ty,s)=>{const o=gl.createShader(ty);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(key+': '+gl.getShaderInfoLog(o));return o};
  const q=gl.createProgram();gl.attachShader(q,mk(gl.VERTEX_SHADER,VS));gl.attachShader(q,mk(gl.FRAGMENT_SHADER,HEAD+body));gl.bindAttribLocation(q,0,'q');gl.linkProgram(q);if(!gl.getProgramParameter(q,gl.LINK_STATUS))throw new Error(key+': '+gl.getProgramInfoLog(q));
  p=this.pr[key]={q,u:{}};return p}
 use(key,body){const p=this.prog(key,body);this.gl.useProgram(p.q);this.cur=p;this.f('p',0);this.i('A',0);this.i('B',1);this.gl.uniform2f(this.loc('R'),this.w,this.h);this.ori(0);this.m(ID3);return p}
 // orientation: 0-3 quarter turns, +4 mirrored
 ori(n){const q=n%4,s=[0,1,0,-1][q],c=[1,0,-1,0][q],m=n>3?-1:1;this.gl.uniformMatrix2fv(this.loc('OM'),false,[c*m,s,-s*m,c]);if(q%2)this.gl.uniform2f(this.loc('R'),this.h,this.w)}
 loc(n){const p=this.cur;return n in p.u?p.u[n]:(p.u[n]=this.gl.getUniformLocation(p.q,n))}
 f(n,x){this.gl.uniform1f(this.loc(n),x)}i(n,x){this.gl.uniform1i(this.loc(n),x)}m(M){this.gl.uniformMatrix3fv(this.loc('M'),false,M)}
 mkTex(){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t}
 size(w,h){if(w===this.w&&h===this.h)return;this.w=w;this.h=h;this.cv.width=w;this.cv.height=h;const gl=this.gl;this.fb.forEach(o=>{gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f)});
  this.fb=[0,1,2,3,4,5,6,7].map(i=>{const t=this.mkTex(),s=i===4?4:1;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,Math.ceil(w/s),Math.ceil(h/s),0,gl.RGBA,gl.UNSIGNED_BYTE,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w:Math.ceil(w/s),h:Math.ceil(h/s)}})}
 to(i){const gl=this.gl;if(i==null){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h)}else{const o=this.fb[i];gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.viewport(0,0,o.w,o.h)}}
 bind(u,t){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t)}
 quad(){this.gl.drawArrays(this.gl.TRIANGLE_STRIP,0,4)}
 // key: cache id; ver changes when the picture changes (videos: every frame)
 upload(key,src,ver){const gl=this.gl;let e=this.tex.get(key);if(!e){e={t:this.mkTex(),ver:null};this.tex.set(key,e)}e.used=performance.now();
  if(e.ver!==ver||ver==null){try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,e.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);e.ver=ver;e.ok=true}catch(x){}}
  return e.ok?e.t:null}
 gc(){const n=performance.now();for(const[k,e]of this.tex)if(n-e.used>15000){this.gl.deleteTexture(e.t);this.tex.delete(k)}}
 clear(r=0,g=0,b=0,a=1){this.gl.clearColor(r,g,b,a);this.gl.clear(this.gl.COLOR_BUFFER_BIT)}
 blend(m){const gl=this.gl;if(!m){gl.disable(gl.BLEND);return}gl.enable(gl.BLEND);if(m==='add')gl.blendFunc(gl.ONE,gl.ONE);else if(m==='screen')gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR);else if(m==='mult')gl.blendFunc(gl.DST_COLOR,gl.ONE_MINUS_SRC_ALPHA);else gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
 // draw a picture with a transform. tr:{x,y (fraction of frame),s,r(deg),o}, iw/ih picture size
 sprite(tex,iw,ih,tr,o={}){const W=this.w,H=this.h,gl=this.gl,fit=o.px?1:o.fill?Math.max(W/iw,H/ih):Math.min(W/iw,H/ih),w=iw*fit*tr.s*(tr.sx??1),h=ih*fit*tr.s*(tr.sy??1),g=Math.PI/180,c=Math.cos(-tr.r*g),s=Math.sin(-tr.r*g),cx=Math.cos((tr.rx||0)*g),sx=Math.sin((tr.rx||0)*g),cy=Math.cos((tr.ry||0)*g),sy=Math.sin((tr.ry||0)*g),F=1.5*Math.max(W,H),TX=tr.x*W,TY=-tr.y*H;
  // the picture is a plane in space: spin, then tilt, then project
  const ax=(x,y)=>{const X=x*c-y*s,Y=x*s+y*c;return[X*cy+Y*sx*sy,Y*cx,-X*sy+Y*sx*cy]},P=ax(w/2*(o.fx?-1:1),0),Q=ax(0,h/2*(o.fy?-1:1)),wp=-P[2]/F,wq=-Q[2]/F;
  this.use('src',SRC_F);this.m([(P[0]+TX*wp)*2/W,(P[1]+TY*wp)*2/H,wp,(Q[0]+TX*wq)*2/W,(Q[1]+TY*wq)*2/H,wq,TX*2/W,TY*2/H,1]);
  this.f('al',Math.max(0,Math.min(1,tr.o)));gl.uniform1fv(this.loc('L'),lookV(o.look));this.f('K',o.lk??1);const d=o.adj||{};gl.uniform1fv(this.loc('D'),[d.bri||0,d.con||0,d.sat||0,d.tmp||0,d.fade||0,d.shp||0,d.vig||0]);
  this.f('ckt',o.ck?o.ckt??.35:0);const k=o.ck||[0,1,0];gl.uniform3f(this.loc('ck'),...k);this.f('rd',(o.rd||0)*Math.min(w,h)*.5);gl.uniform2f(this.loc('sz'),w,h);
  const mk=o.mask;this.f('cut',o.cutTex?1:0);this.i('Mk',2);if(o.cutTex)this.bind(2,o.cutTex);this.f('mt',mk?mk.t:0);if(mk){gl.uniform4f(this.loc('mb'),mk.x||0,-(mk.y||0),mk.w??.7,mk.h??.7);this.f('mf',mk.f??.05);this.f('mv',mk.inv?1:0)}
  this.bind(0,tex);this.blend(o.blend||'normal');this.quad();this.blend(null)}
 pass(key,body,src,dst,un={},src2){this.to(dst);this.use(key,body);this.bind(0,this.fb[src].t);if(src2!=null)this.bind(1,this.fb[src2].t);for(const n in un)this.f(n,un[n]);this.quad()}
 run(key,body,src,dst,un,src2,ori){this.to(dst);this.use(key,body);this.ori(ori||0);this.bind(0,this.fb[src].t);if(src2!=null)this.bind(1,this.fb[src2].t);for(const n in un)this.f(n,un[n]);this.quad()}
 // id: base~orientation~finish. A finish uses buffer 7 on the way
 trans(id,A,B,dst,p,t){const[k,or,fin]=String(id).split('~'),T=TRANS[k]||TRANS.fade,F=fin&&FINISH[fin];
  this.run('t_'+k,(T.pre||'').replace(/float bump=[^;]*;/,'')+'void main(){v=OM*(vr-.5)+.5;float bump=sin(p*PI);'+T.f+'o.a=1.;}',A,F?7:dst,{p,t},B,+or||0);
  if(F)this.run('fin_'+fin,'void main(){v=vr;float bump=sin(p*PI);'+F.f+'o.a=1.;}',7,dst,{p,t})}
 // id: base~mode~tone. Layer mode keeps the picture's own transparency
 fx(id,src,dst,o,layer){const[k,mode,tone]=String(id).split('~'),F=FX[k];if(!F){this.copy(src,dst);return}const m=FXMODE[mode]||FXMODE.on,q=m.f(o),T=tone&&FXTONE[tone];
  const end=layer?'float al=clamp(max(texture(A,vr).a,max(o.r,max(o.g,o.b))),0.,1.);o=vec4(min(o.rgb,vec3(al)),al);':'o.a=1.;';
  this.run((layer?'l_':'f_')+k,'void main(){v=OM*(vr-.5)+.5;'+F.f+end+'}',src,T?7:dst,{...o,k:q.k,bt:q.bt});
  if(T)this.run('tn_'+tone,'void main(){v=vr;vec4 c=texture(A,v);float l=lum(c.rgb);vec3 g;'+T.f+'o=vec4(mix(c.rgb,g,k),c.a);}',7,dst,{k:Math.min(1,q.k*1.15)})}
 // blend the layer in buffer src over buffer base
 mix(base,src,dst,mode){this.run('mix','uniform float md;vec3 sat(vec3 c,float s){float l=lum(c);return l+(c-l)*s;}void main(){v=vr;vec4 d=texture(A,v),s=texture(B,v);vec3 c=s.a>0.?s.rgb/s.a:vec3(0),x=d.rgb,r=c;'+BLENDS.map((b,i)=>`if(md>${i-.5}&&md<${i+.5}){${b[2]}}`).join('')+'o=vec4(mix(x,clamp(r,0.,1.),s.a),1.);}',base,dst,{md:Math.max(0,BLENDS.findIndex(b=>b[0]===mode))},src)}
 blur(src,tmp,dst,r){const g='uniform vec2 d;void main(){v=vr;vec4 c=vec4(0);float w=0.;for(int i=-10;i<=10;i++){float q=exp(-float(i*i)/36.);c+=texture(A,clamp(v+d*float(i),.001,.999))*q;w+=q;}o=c/w;}';const go=(s,d,x,y)=>{this.to(d);this.use('gblur',g);this.bind(0,this.fb[s].t);this.gl.uniform2f(this.loc('d'),x,y);this.quad()};go(src,tmp,r*.012*this.h/this.w,0);go(tmp,dst,0,r*.012)}
 bgBlur(tex,iw,ih,dst){const s=1.15;this.to(4);this.clear();const w=this.w,h=this.h;this.w=this.fb[4].w;this.h=this.fb[4].h;this.sprite(tex,iw,ih,{x:0,y:0,s,r:0,o:1},{fill:true});this.w=w;this.h=h;
  this.pass('blur',BLUR_F,4,3,{});this.gl.uniform2f(this.loc('d'),2/this.w*1.6,0);this.quad();this.pass('blur',BLUR_F,3,dst,{});this.gl.uniform2f(this.loc('d'),0,2/this.h*1.6);this.quad()}
 copy(src,dst){this.pass('copy','void main(){v=OM*(vr-.5)+.5;o=texture(A,v);}',src,dst)}
}
const ID3=[1,0,0,0,1,0,0,0,1];
