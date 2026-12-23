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
J = lambda x: json.dumps(x, ensure_ascii=False)
def fill(js):
    T = "".join(f"{J(p[0])}:{{n:{J(p[3:5])},g:{p[1]},d:{p[2]},{'pre:SW,' if 'S(' in p[9] else ''}f:{J(p[9])}}},\n" for p in rows("trans.txt", 10))
    F = "".join(f"{J(p[0])}:{{n:{J(p[2:4])},g:{p[1]},f:{J(p[8])}}},\n" for p in rows("fx.txt", 9))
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
    for k, p in more():
        o.setdefault(p[2], p[3:7])
        if k == "P":
            d = p[7].split(";"); assert len(d) == 6, p[0]; o.setdefault(d[1], d[2:])
    return o
