"""Builds the Headbop studio.

  index.html  - single-file page (used for the claude.ai artifact and for opening locally)
  site/       - the public website: index.html + installable-app files (manifest, service worker, icons)

There are no built-in characters: people add their own pictures. Run from this folder:
  python3 build.py
"""
import base64, json, pathlib, shutil, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
import webmeta
from lang import build as lang

here = pathlib.Path(__file__).parent
chars = here / "characters"
tpl = (here / "template.html").read_text().replace("/*LANG*/", lang.headbop())
scenes = {k: "data:image/webp;base64," + base64.b64encode((here / "scenes" / f"{k}.webp").read_bytes()).decode() for k in ("sunset", "rain")}
tpl = tpl.replace("/*RIG*/", (here / "rig.js").read_text())
tpl = tpl.replace("/*EDIT*/", (here / "edit.js").read_text().replace("/*SCENES*/", json.dumps(scenes)))
page = tpl
head = ('<!doctype html>\n<html lang="he"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n')
(here / "index.html").write_text(head + page)

# the public website, installable as an app
site = here / "site"
site.mkdir(exist_ok=True)
pwa = ('<link rel="manifest" href="manifest.webmanifest">'
       '<meta name="theme-color" content="#1a1a1b">'
       '<meta name="apple-mobile-web-app-capable" content="yes">'
       '<meta name="apple-mobile-web-app-title" content="AI Headbop">'
       '<link rel="icon" href="icon-192.png?v=3"><link rel="apple-touch-icon" href="icon-192.png?v=3">\n')
(site / "app.html").write_text(head + pwa + webmeta.head("headbop") + tpl.replace("<title>AI Headbop</title>", "<title>" + webmeta.APPS["headbop"]["title"] + "</title>", 1))
webmeta.write("headbop", site)
# small start page: loads the full studio (app.html) and shows it in place
(site / "index.html").write_text(head + pwa + webmeta.head("headbop", False) + webmeta.splash("headbop", "app.html", "#121213", "#f2f1ee"))
# the on-device AI models (face finder and person cut-out) are shared with Joltcut
for k in ("selfie", "face"):
    if (here.parent / "joltcut" / "vendor" / k).exists():
        shutil.copytree(here.parent / "joltcut" / "vendor" / k, site / "ml" / k, dirs_exist_ok=True)
# hosts may cache app.html for a long time, so the start page asks for it by content version
import hashlib
v = hashlib.md5((site / "app.html").read_bytes()).hexdigest()[:8]
(site / "index.html").write_text((site / "index.html").read_text().replace('fetch("app.html")', f'fetch("app.html?v={v}")'))
(site / "manifest.webmanifest").write_text(json.dumps({
    "name": "AI Headbop", "short_name": "AI Headbop", "lang": "he", "dir": "rtl",
    "start_url": "./", "scope": "./", "display": "standalone",
    "background_color": "#121213", "theme_color": "#1a1a1b",
    "description": "Make any picture bop its head to the beat and download it as a GIF or video.",
    "icons": [{"src": "icon-192.png?v=3", "sizes": "192x192", "type": "image/png"},
              {"src": "icon-512.png?v=3", "sizes": "512x512", "type": "image/png"},
              {"src": "icon-512.png?v=3", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
}, ensure_ascii=False, indent=1))
(site / "sw.js").write_text("""// Keeps the studio working offline once it has been opened.
const CACHE='headbop-v5',FILES=['./','./index.html','./app.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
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
