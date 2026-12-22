"""Builds the Headbop studio.

  index.html  - single-file page (used for the claude.ai artifact and for opening locally)
  site/       - the public website: index.html + installable-app files (manifest, service worker, icons)

The built-in characters are original drawings (characters/*.svg, rendered to PNG). Run from this folder:
  python3 build.py
"""
import base64, json, pathlib, shutil

here = pathlib.Path(__file__).parent
chars = here / "characters"
S = 1.5  # the PNGs are rendered at 1.5x the SVG's 600 x 1000 drawing coordinates


def data_url(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


def sc(v):
    """scale drawing coordinates to PNG pixels"""
    if isinstance(v, (int, float)):
        return round(v * S, 1)
    return [sc(x) for x in v]


def limb(id_, kind, side, pts, w, sign):
    return {"id": id_, "kind": kind, "side": side, "pts": sc(pts), "w": sc(w), "sign": sign, "on": True}


# Bolt: a DJ robot with headphones and an antenna
bolt = {
    "id": "o1", "name": {"he": "בולט התלת-ממדי", "en": "Bolt 3D"}, "three": True,
    "src": data_url(chars / "bolt.png", "image/png"), "backdrop": "club", "motion": {"float": 0},
    "rig": {
        "bg": {"mode": "remove", "tol": 20, "clean": 0, "holes": False},
        "head": {"poly": sc([[130, 20], [470, 20], [470, 350], [130, 350]]), "feather": 2},
        "headBox": sc([150, 40, 450, 360]),
        "hair": {"poly": sc([[130, 20], [470, 20], [470, 150], [130, 150]]), "feather": 6, "pivot": sc([300, 150])},
        "hole": {"poly": sc([[130, 20], [470, 20], [470, 350], [130, 350]]), "feather": 2},
        "neck": sc([300, 366]), "facing": "front", "headBehind": False,
        "hip": {"y": sc(598), "f": sc(12), "x": sc(300)},
        "limbs": [
            limb("armL", "arm", "L", [[207, 418], [166, 522], [156, 642]], [50, 48], 1),
            limb("armR", "arm", "R", [[393, 418], [434, 522], [444, 642]], [50, 48], -1),
            limb("legL", "leg", "L", [[255, 604], [252, 745], [246, 896]], [58, 54], 1),
            limb("legR", "leg", "R", [[345, 604], [348, 745], [354, 896]], [58, 54], -1),
        ],
    },
}
# Mika: a cartoon kid in a hoodie with big curly hair
mika = {
    "id": "o2", "name": {"he": "מיקה", "en": "Mika"},
    "src": data_url(chars / "mika.png", "image/png"), "backdrop": "stage", "motion": {"float": 0},
    "rig": {
        "bg": {"mode": "remove", "tol": 20, "clean": 0, "holes": False},
        "head": {"poly": sc([[120, 60], [480, 60], [480, 342], [120, 342]]), "feather": 2},
        "headBox": sc([176, 84, 424, 360]),
        "hair": {"poly": sc([[120, 60], [480, 60], [480, 212], [120, 212]]), "feather": 8, "pivot": sc([300, 205])},
        "hole": {"poly": sc([[120, 60], [480, 60], [480, 342], [120, 342]]), "feather": 2},
        "neck": sc([300, 352]), "facing": "front", "headBehind": False,
        "hip": {"y": sc(600), "f": sc(12), "x": sc(300)},
        "limbs": [
            limb("armL", "arm", "L", [[212, 420], [172, 522], [158, 652]], [52, 50], 1),
            limb("armR", "arm", "R", [[388, 420], [428, 522], [442, 652]], [52, 50], -1),
            limb("legL", "leg", "L", [[258, 606], [252, 745], [246, 896]], [64, 58], 1),
            limb("legR", "leg", "R", [[342, 606], [348, 745], [354, 896]], [64, 58], -1),
        ],
    },
}

# The rest of the cast is built from shapes in the page (see CAST in template.html), so it needs no pictures.
# They share Bolt's joints. Bolt and Mika keep a flat drawing for browsers without 3D.
def cast(id_, kind, he, en, backdrop):
    return {"id": id_, "name": {"he": he, "en": en}, "three": kind, "backdrop": backdrop,
            "motion": {"float": 0}, "rig": bolt["rig"]}


bolt["three"], bolt["name"] = "bolt", {"he": "בולט", "en": "Bolt"}
mika["three"] = "mika"
bolt["backdrop"], mika["backdrop"] = "club", "sunset"
builtins = [bolt, cast("o3", "kiki", "קיקי", "Kiki", "disco"), cast("o4", "zog", "זוג", "Zog", "space"),
            cast("o5", "bones", "בונז", "Bones", "tunnel"), mika, cast("o6", "rexy", "רקסי", "Rexy", "sunset"),
            cast("o7", "bao", "באו", "Bao", "city"), cast("o8", "pom", "פום", "Pom", "disco")]
builtin = json.dumps(builtins, ensure_ascii=False).replace("<", "\\u003c")
tpl = (here / "template.html").read_text().replace("__BUILTIN__", builtin)
CDN = "https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js"
page = tpl.replace("__THREE_SRC__", CDN)
head = ('<!doctype html>\n<html lang="he"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n')
(here / "index.html").write_text(head + page)

# the public website, installable as an app
site = here / "site"
site.mkdir(exist_ok=True)
pwa = ('<link rel="manifest" href="manifest.webmanifest">'
       '<meta name="theme-color" content="#110f1a">'
       '<meta name="apple-mobile-web-app-capable" content="yes">'
       '<meta name="apple-mobile-web-app-title" content="AI Headbop">'
       '<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">\n')
(site / "app.html").write_text(head + pwa + tpl.replace("__THREE_SRC__", "three.min.js"))
# small start page: loads the full studio (app.html) and shows it in place
(site / "index.html").write_text(head + pwa + '<title>AI Headbop</title><style>body{margin:0;background:#07060c;color:#c9c3e6;font:16px system-ui;display:grid;place-items:center;height:100vh}</style>'
  '<body>AI Headbop…<script>fetch("app.html").then(r=>r.text()).then(t=>{document.open();document.write(t);document.close()})'
  '.catch(()=>{document.body.textContent="AI Headbop needs a connection the first time it opens."})</script>\n')
vend = here / "vendor" / "three.min.js"
if vend.exists():
    shutil.copy(vend, site / "three.min.js")
# hosts may cache app.html for a long time, so the start page asks for it by content version
import hashlib
v = hashlib.md5((site / "app.html").read_bytes()).hexdigest()[:8]
(site / "index.html").write_text((site / "index.html").read_text().replace('fetch("app.html")', f'fetch("app.html?v={v}")'))
(site / "manifest.webmanifest").write_text(json.dumps({
    "name": "AI Headbop", "short_name": "AI Headbop", "lang": "he", "dir": "rtl",
    "start_url": "./", "scope": "./", "display": "standalone",
    "background_color": "#07060c", "theme_color": "#110f1a",
    "description": "Make any character bop its head to the beat and download it as a GIF or video.",
    "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}, ensure_ascii=False, indent=1))
(site / "sw.js").write_text("""// Keeps the studio working offline once it has been opened.
const CACHE='headbop-v4',FILES=['./','./index.html','./app.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./three.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
 e.respondWith(fetch(r).then(res=>{if(res.ok&&new URL(r.url).origin===location.origin){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||caches.match('./index.html'))))});
""")
for n in ("icon-192.png", "icon-512.png"):
    if (chars / n).exists():
        shutil.copy(chars / n, site / n)
(site / "sw.js").write_text((site / "sw.js").read_text().replace("'./app.html'", f"'./app.html?v={v}'"))
(site / "vercel.json").write_text(json.dumps({"headers": [{"source": "/sw.js", "headers": [{"key": "Cache-Control", "value": "no-cache"}]}]}, indent=1))
print("wrote index.html and site/ ", len(page) // 1024, "KB")
