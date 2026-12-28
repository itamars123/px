"""Builds Joltcut into site/: app.html (the whole editor in one file), index.html (the landing page) and the install files."""
import base64, hashlib, json, pathlib, re, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import webmeta
from lang import build as lang
here = pathlib.Path(__file__).parent
src, site = here / "src", here / "site"
site.mkdir(exist_ok=True)
r = lambda p: (here / p).read_text()
demo = ["data:image/jpeg;base64," + base64.b64encode(p.read_bytes()).decode() for p in sorted((here / "demo").glob("*.jpg"))]
head = '<!doctype html>\n<html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover%s">\n'
pwa = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#141415"><meta name="apple-mobile-web-app-capable" content="yes">'
       '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Joltcut"><link rel="icon" href="icon-192.png?v=3"><link rel="apple-touch-icon" href="icon-192.png?v=3">\n')
sys.path.insert(0, str(src / "pack"))
import pack
js = lang.script() + pack.fill("\n".join(r("src/" + f) for f in ("engine.js", "catalog.js", "core.js", "ml.js", "ai.js", "app.js", "mouse.js", "ui.js")))
mux = "/*\n" + r("vendor/mp4-muxer-LICENSE.txt").strip() + "\n*/\n" + r("vendor/mp4-muxer.js").replace("</script", "<\\/script")
page = r("src/app.html").replace("/*MUX*/", mux).replace("/*DEMO*/", json.dumps(demo)).replace("/*JS*/", js)
(site / "studio.html").write_text(head % ",maximum-scale=1" + pwa + page)
# app.html is a small start page: it loads the full editor and shows it in place
(site / "app.html").write_text(head % ",maximum-scale=1" + pwa + '<title>Joltcut</title><style>body{margin:0;background:#141415;color:#a3a29d;font:16px system-ui;display:grid;place-items:center;height:100vh}</style><body>Joltcut'
  '<script>fetch("studio.html").then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{document.open();document.write(t);document.close()}).catch(()=>{document.body.textContent="Joltcut needs a connection the first time it opens."})</script>\n')
(site / "joltcut-offline.html").write_text(head % ",maximum-scale=1" + page)
say = here.parent / "saycut" / "site"
say.mkdir(parents=True, exist_ok=True)
# short clips shown while a video exports: each app shows the others
for f, d in (("promo-say.mp4", site), ("promo-bop.mp4", site), ("promo-bop.mp4", say), ("promo-jolt.mp4", say)):
    if (here / "promo" / f).exists():
        shutil.copy(here / "promo" / f, d / f)
if (src / "index.html").exists():
    land = r("src/index.html")
    land = land.replace("/*LANG*/", lang.script(set(re.findall(r'data-en="([^"]*)"', land) + re.findall(r"T\('[^']*','([^']*)'\)", land))))
    for f in ("demo.mp4", "wall.mp4", "promo-bop.mp4"):  # new clips get new addresses, because hosts cache them for a long time
        land = land.replace(f'"{f}"', f'"{f}?v={hashlib.md5((site / f).read_bytes()).hexdigest()[:8]}"')
    (site / "landing.html").write_text(head % "" + pwa + webmeta.head("joltcut") + land)
    # index.html says what the app is and loads landing.html, so the host needs just a few tiny files
    (site / "index.html").write_text(head % "" + pwa + webmeta.head("joltcut", False) + webmeta.splash("joltcut", "landing.html", "#141415", "#d5d4cf"))
webmeta.write("joltcut", site)
(site / "manifest.webmanifest").write_text(json.dumps({"name": "Joltcut", "short_name": "Joltcut", "id": "joltcut", "lang": "he", "dir": "rtl", "start_url": "app.html", "scope": "./", "display": "standalone",
  "background_color": "#141415", "theme_color": "#141415", "categories": ["photo", "video"], "description": "Video editor with transitions, effects and beat sync",
  "icons": [{"src": "icon-192.png?v=3", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png?v=3", "sizes": "512x512", "type": "image/png"}, {"src": "icon-512.png?v=3", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False))
(site / "sw.js").write_text("""const CACHE='joltcut-v3',FILES=['./app.html','./studio.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x.startsWith('joltcut')).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!(u.origin===location.origin||/fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname))||/(offline\\.html|\\.mp4)$/.test(u.pathname))return;
 e.respondWith(fetch(r).then(s=>{if(s.ok||s.type==='opaque'){const c=s.clone();caches.open(CACHE).then(x=>x.put(r,c))}return s}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./app.html'):Response.error()))))});
""")
# hosts may cache the big pages for a long time, so the start pages ask for them by content version
for start, big in (("app.html", "studio.html"), ("index.html", "landing.html")):
    v = hashlib.md5((site / big).read_bytes()).hexdigest()[:8]
    (site / start).write_text((site / start).read_text().replace(f'fetch("{big}")', f'fetch("{big}?v={v}")'))
    (site / "sw.js").write_text((site / "sw.js").read_text().replace(f"'./{big}'", f"'./{big}?v={v}'"))
# add-ons served next to the editor: AI Headbop, and the on-device AI models
hb = here.parent / "headbop-studio" / "site"
bop = (hb / "app.html").read_text().replace('<link rel="manifest" href="manifest.webmanifest">', "")
(site / "bop-full.html").write_text(bop)
(site / "bop.html").write_text('<!doctype html><meta charset="utf-8"><script>fetch("bop-full.html?v=%s").then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{document.open();document.write(t);document.close()})</script>\n' % hashlib.md5(bop.encode()).hexdigest()[:8])
for k in ("selfie", "face"):
    if (here / "vendor" / k).exists():
        shutil.copytree(here / "vendor" / k, site / "ml" / k, dirs_exist_ok=True)
# Saycut: the talk-first editor, same engine
say = here.parent / "saycut" / "site"
say.mkdir(parents=True, exist_ok=True)
spage = __import__("re").sub(r"/\*BOT-(\w+)\*/", lambda m: "data:image/webp;base64," + base64.b64encode((here / "art" / f"bot-{m[1]}.webp").read_bytes()).decode(), r("src/say.html")).replace("/*MUX*/", mux).replace("/*DEMO*/", json.dumps(demo)).replace("/*JS*/", js)
spwa = pwa.replace("Joltcut", "Saycut").replace("#141415", "#ffe000").replace("black-translucent", "default")
(say / "studio.html").write_text(head % ",maximum-scale=1" + spwa + webmeta.head("saycut") + spage)
(say / "artifact.html").write_text(spage)
sv = hashlib.md5((say / "studio.html").read_bytes()).hexdigest()[:8]
(say / "index.html").write_text(head % ",maximum-scale=1" + spwa + webmeta.head("saycut", False) + webmeta.splash("saycut", f"studio.html?v={sv}", "#ffe000", "#1a1700"))
webmeta.write("saycut", say)
(say / "manifest.webmanifest").write_text((site / "manifest.webmanifest").read_text().replace("Joltcut", "Saycut").replace("joltcut", "saycut").replace("#141415", "#ffe000").replace("app.html", "./").replace("Video editor with transitions, effects and beat sync", "Edit videos by saying what you want"))
(say / "sw.js").write_text(__import__("re").sub(r"studio\.html\?v=\w+", f"studio.html?v={sv}", (site / "sw.js").read_text()).replace("joltcut", "saycut").replace("./app.html", "./"))
for f in ("bop.html", "bop-full.html"):
    shutil.copy(site / f, say / f)
if (site / "ml").exists():
    shutil.copytree(site / "ml", say / "ml", dirs_exist_ok=True)
print({p.name: p.stat().st_size // 1024 for p in site.iterdir()})
