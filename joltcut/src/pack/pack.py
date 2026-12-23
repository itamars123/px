"""Reads the effect pack (trans.txt, fx.txt, more.txt) and puts it into the editor code. Also gives lang/build.py the pack's names."""
import json, pathlib
here = pathlib.Path(__file__).parent
def rows(f, n):
    for l in (here / f).read_text().split("\n"):
        if l and l[0] != "#":
            p = l.split("|", n - 1)
            assert len(p) == n, (f, l[:60])
            yield p
def more():
    for l in (here / "more.txt").read_text().split("\n"):
        if l and l[0] != "#":
            k, rest = l.split("|", 1)
            yield k, rest.split("|", {"L": 7, "A": 7, "O": 7, "P": 8, "S": 8}[k])
# one shape (an SDF) makes a falling effect, a transition that opens through it, and for most a storm that covers the cut
W = {"fall": ("נופלים", "Falling", "تتساقط", "Падают", "Cayendo", "Qui tombent"), "rise": ("עולים", "Rising", "تصعد", "Взлетают", "Subiendo", "Qui montent"), "side": ("עוברים", "Passing by", "تعبر", "Пролетают", "Pasando", "Qui passent"),
     "pop": ("קופצים בקצב", "Popping to the beat", "تقفز على الإيقاع", "Прыгают в бит", "Saltando al ritmo", "Au rythme"), "orbit": ("מקיפים", "Orbiting", "تدور", "Кружатся", "Orbitando", "En orbite"),
     "iris": ("פתיחה בצורה", "Opening shape", "فتحة بالشكل", "Открытие формой", "Apertura con forma", "Ouverture en forme"), "storm": ("סופה", "Storm", "عاصفة", "Буря", "Tormenta", "Tempête")}
MV = {"fall": "vec2(v.x*R.x/R.y+sin(t+float(i)+v.y*3.)*.03,v.y+t*(.13+.03*float(i)))*z", "rise": "vec2(v.x*R.x/R.y+sin(t+float(i)*2.+v.y*4.)*.04,v.y-t*(.12+.03*float(i)))*z",
      "side": "vec2(v.x*R.x/R.y-t*(.12+.035*float(i)),v.y+sin(t*1.3+v.x*4.+float(i))*.03)*z", "pop": "vec2(v.x*R.x/R.y,v.y)*z", "orbit": "asp(v)*m2(t*(.16+.05*float(i)))*z"}
SDF = "float d=9.,r=length(q),an=atan(q.y,q.x);"
def shapes():
    for i, *n, mo, st, c, col, f in rows("shapes.txt", 12):
        size = "/(.45+.75*bt*step(.4,h2(c+floor(t*2.)))+.0001)" if mo == "pop" else ""
        fx = "o=a(v);for(int i=0;i<3;i++){float z=3.9+float(i)*2.1;vec2 u=%s+float(i)*3.7,c=floor(u),q=(fract(u)-.5)*m2((h2(c)-.5)*.9+sin(t*1.4+h2(c)*9.)*.3)*1.4%s;if(h2(c+4.)>.64){%s%so.rgb=mix(o.rgb,%s*(.72+.4*h2(c+7.)),smoothstep(.035,-.005,d)*k);}}" % (MV[mo], size, SDF, f, col)
        iris = "vec2 q=asp(v)/(.001+pow(p,2.3)*9.)+vec2(%s)*smoothstep(.1,.75,p);%s%so=(d<0.||p>.97)?b(v):a(v)*(1.-.3*bump);o.rgb+=%s*smoothstep(.02,0.,abs(d))*bump*.8;" % (c, SDF, f, col)
        storm = "o=S(v);o.rgb=mix(o.rgb,%s*.5,smoothstep(.7,.98,bump));for(int i=0;i<6;i++){vec2 u=vec2(v.x*R.x/R.y+p*.4*(mod(float(i),2.)*2.-1.),v.y+p*(1.1+.12*float(i)))*(2.7+float(i)*.5)+float(i)*3.1,c=floor(u),q=(fract(u)-.5)*m2((h2(c)-.5)*2.+p*3.*(h2(c+2.)-.5))*.86;if(h2(c+5.)<bump*bump*1.25){%s%sif(d<0.)o=vec4(%s*(.62+.45*h2(c+7.)),1.);}}" % (col, SDF, f, col)
        yield i, n, mo, st == "1", fx, iris, storm
EDGE = {"none": "", "line": "o.rgb+=%s*smoothstep(.016,0.,abs(d))*bump*.9;", "glow": "o.rgb+=%s*exp(-abs(d)*34.)*smoothstep(0.,.12,bump)*1.1;", "shade": "if(d>0.)o.rgb*=1.-smoothstep(.07,0.,d)*.6*smoothstep(0.,.1,bump);", "ink": "o.rgb*=1.-smoothstep(.028,.008,abs(d))*smoothstep(0.,.1,bump);",
        "trail": "o.rgb+=%s*(smoothstep(.012,0.,abs(d))+smoothstep(.0,-.0001,d)*smoothstep(-.28,0.,d)*.7)*smoothstep(0.,.1,bump);", "fire": "o.rgb+=(vec3(1.,.42,.06)*2.2*smoothstep(.09,0.,d)*step(0.,d)+vec3(1.,.85,.4)*smoothstep(.02,0.,abs(d)))*smoothstep(0.,.08,bump);", "warp": ""}
def fields():
    for i, g, dr, *n, ed, col, f in rows("fields.txt", 12):
        e = EDGE[ed]
        yield i, g, dr, n, "float m=0.;{%s}float d=m-(p*1.24-.12);%s%s" % (f, "vec2 w=asp(v)*smoothstep(.12,0.,abs(d))*bump*.25;o=d<0.?b(v-w):a(v-w);" if ed == "warp" else "o=d<0.?b(v):a(v);", e % col if "%s" in e else e)
J = lambda x: json.dumps(x, ensure_ascii=False)
def fill(js):
    T = "".join(f"{J(p[0])}:{{n:{J(p[3:5])},g:{p[1]},d:{p[2]},{'pre:SW,' if 'S(' in p[9] else ''}f:{J(p[9])}}},\n" for p in rows("trans.txt", 10))
    F = "".join(f"{J(p[0])}:{{n:{J(p[2:4])},g:{p[1]},f:{J(p[8])}}},\n" for p in rows("fx.txt", 9))
    for i, n, mo, st, fx, iris, storm in shapes():
        two = lambda w: J([n[0] + " · " + W[w][0], n[1] + " · " + W[w][1]])
        F += f"{J('fall_' + i)}:{{n:{two(mo)},g:11,f:{J(fx)}}},\n"
        T += f"{J('iris_' + i)}:{{n:{two('iris')},g:10,d:1,f:{J(iris)}}},\n"
        if st: T += f"{J('storm_' + i)}:{{n:{two('storm')},g:10,d:1,pre:SW,f:{J(storm)}}},\n"
    for i, g, dr, n, f in fields(): T += f"{J('m_' + i)}:{{n:{J(n[:2])},g:{g},d:{dr},f:{J(f)}}},\n"
    m = {k: [p for q, p in more() if q == k] for k in "LAOPS"}
    fn = lambda k: "".join(f"{J(p[0])}:{{n:{J(p[1:3])},f:{p[7]}}},\n" for p in m[k])
    out = {"PACK": "for(const[k,x]of Object.entries({%s}))if(!TRANS[k])TRANS[k]=x;\nfor(const[k,x]of Object.entries({%s}))FX[FX[k]?'p_'+k:k]=x;" % (T, F),
     "LOOKS": "Object.assign(LOOKS,{%s});" % "".join(f"{J(p[0])}:{{n:{J(p[1:3])},v:[{p[7]}]}}," for p in m["L"]),
     "ANIMS": "Object.assign(ANIM,{%s});Object.assign(LOOPA,{%s});" % (fn("A"), fn("O")),
     "SFX": "const PSFX={%s};for(const k in PSFX)SFX[k]=PSFX[k].n;" % "".join(f"{J(p[0])}:{{n:{J(p[1:3])},d:{p[7]},f:({{osc,noise,kick,snare,clap,hat}})=>{{{p[8]}}}}},\n" for p in m["S"]),
     "TPLS": "Object.assign(TPL,{%s});" % "".join(f"{J(p[0])}:{{n:{J(p[1:3])},d:{J(p[7].split(';')[:2])},{p[8]}}},\n" for p in m["P"])}
    for k, v in out.items():
        assert js.count(f"/*{k}*/") == 1, k
        js = js.replace(f"/*{k}*/", v)
    return js
def names():
    """English name -> [ar, ru, es, fr]"""
    o = {"Light & energy": ["ضوء وطاقة", "Свет и энергия", "Luz y energía", "Lumière et énergie"], "Art & print": ["رسم وطباعة", "Рисунок и печать", "Arte e impresión", "Art et impression"],
         "3D & screens": ["ثلاثي الأبعاد وشاشات", "3D и экраны", "3D y pantallas", "3D et écrans"], "Nature": ["طبيعة", "Природа", "Naturaleza", "Nature"], "Light": ["ضوء", "Свет", "Luz", "Lumière"], "3D": ["ثلاثي", "3D", "3D", "3D"]}
    for p in rows("trans.txt", 10): o.setdefault(p[4], p[5:9])
    for p in rows("fx.txt", 9): o.setdefault(p[3], p[4:8])
    for i, n, *_ in shapes(): o.setdefault(n[1], n[2:])
    for w in W.values(): o.setdefault(w[1], list(w[2:]))
    for i, g, dr, n, f in fields(): o.setdefault(n[1], n[2:])
    o.setdefault("Shapes & objects", ["أشكال وأشياء", "Фигуры и предметы", "Formas y objetos", "Formes et objets"])
    for k, p in more():
        o.setdefault(p[2], p[3:7])
        if k == "P":
            d = p[7].split(";"); assert len(d) == 6, p[0]; o.setdefault(d[1], d[2:])
    return o
