"""Builds Joltcut into site/: app.html (the whole editor in one file), index.html (the landing page) and the install files."""
import base64, json, pathlib, shutil
here = pathlib.Path(__file__).parent
src, site = here / "src", here / "site"
site.mkdir(exist_ok=True)
r = lambda p: (here / p).read_text()
demo = ["data:image/jpeg;base64," + base64.b64encode(p.read_bytes()).decode() for p in sorted((here / "demo").glob("*.jpg"))]
head = '<!doctype html>\n<html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover%s">\n'
pwa = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#141415"><meta name="apple-mobile-web-app-capable" content="yes">'
       '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Joltcut"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">\n')
js = "\n".join(r("src/" + f) for f in ("engine.js", "core.js", "app.js", "ui.js"))
mux = r("vendor/mp4-muxer.js").replace("</script", "<\\/script")
page = r("src/app.html").replace("/*MUX*/", mux).replace("/*DEMO*/", json.dumps(demo)).replace("/*JS*/", js)
(site / "studio.html").write_text(head % ",maximum-scale=1" + pwa + page)
# app.html is a small start page: it loads the full editor and shows it in place
(site / "app.html").write_text(head % ",maximum-scale=1" + pwa + '<title>Joltcut</title><style>body{margin:0;background:#141415;color:#a3a29d;font:16px system-ui;display:grid;place-items:center;height:100vh}</style><body>Joltcut'
  '<script>fetch("studio.html").then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{document.open();document.write(t);document.close()}).catch(()=>{document.body.textContent="Joltcut needs a connection the first time it opens."})</script>\n')
(site / "joltcut-offline.html").write_text(head % ",maximum-scale=1" + page)
if (src / "index.html").exists():
    (site / "landing.html").write_text(head % "" + pwa + r("src/index.html"))
    # index.html only loads landing.html, so the host needs just a few tiny files
    (site / "index.html").write_text((site / "app.html").read_text().replace('"studio.html"', '"landing.html"').replace("Joltcut needs a connection the first time it opens.", "Joltcut could not load. Check your connection and refresh."))
(site / "manifest.webmanifest").write_text(json.dumps({"name": "Joltcut", "short_name": "Joltcut", "id": "joltcut", "lang": "he", "dir": "rtl", "start_url": "app.html", "scope": "./", "display": "standalone",
  "background_color": "#141415", "theme_color": "#141415", "categories": ["photo", "video"], "description": "Video editor with transitions, effects and beat sync",
  "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False))
(site / "sw.js").write_text("""const CACHE='joltcut-v2',FILES=['./app.html','./studio.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x.startsWith('joltcut')).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!(u.origin===location.origin||/fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname))||/(offline\\.html|\\.mp4)$/.test(u.pathname))return;
 e.respondWith(fetch(r).then(s=>{if(s.ok||s.type==='opaque'){const c=s.clone();caches.open(CACHE).then(x=>x.put(r,c))}return s}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./app.html'):Response.error()))))});
""")
# hosts may cache the big pages for a long time, so the start pages ask for them by content version
import hashlib
for start, big in (("app.html", "studio.html"), ("index.html", "landing.html")):
    v = hashlib.md5((site / big).read_bytes()).hexdigest()[:8]
    (site / start).write_text((site / start).read_text().replace(f'fetch("{big}")', f'fetch("{big}?v={v}")'))
    (site / "sw.js").write_text((site / "sw.js").read_text().replace(f"'./{big}'", f"'./{big}?v={v}'"))
print({p.name: p.stat().st_size // 1024 for p in site.iterdir()})
