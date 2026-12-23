"""Builds Wishpop into site/: index.html (small first page), full.html (the whole site and app), artifact.html, privacy and install files."""
import hashlib, json, pathlib, sys
here = pathlib.Path(__file__).parent
sys.path.insert(0, str(here.parent))
import webmeta
from lang import build as lang
src, site = here / "src", here / "site"
site.mkdir(exist_ok=True)
r = lambda p: p.read_text()
jolt = here.parent / "joltcut" / "src"
js = "{\n" + lang.JS + "\n".join([r(jolt / "engine.js"), r(jolt / "catalog.js").split("/*WISHPOP-STOP*/")[0], r(src / "paint.js"), r(src / "words.js"), r(src / "app.js")]) + "\n}"
page = r(src / "page.html").replace("/*JS*/", js)
head = '<!doctype html>\n<html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
pwa = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#141a4a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
       '<meta name="apple-mobile-web-app-title" content="Wishpop"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">\n')
(site / "full.html").write_text(head + pwa + webmeta.head("wishpop") + page.replace("<title>Wishpop</title>", "<title>" + webmeta.APPS["wishpop"]["title"] + "</title>", 1))
(site / "artifact.html").write_text(head + page)
v = hashlib.md5((site / "full.html").read_bytes()).hexdigest()[:8]
(site / "index.html").write_text(head + pwa + webmeta.head("wishpop", False) + webmeta.splash("wishpop", f"full.html?v={v}", "#141a4a", "#fff"))
webmeta.write("wishpop", site)
(site / "manifest.webmanifest").write_text(json.dumps({"name": "Wishpop", "short_name": "Wishpop", "id": "wishpop", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#141a4a", "theme_color": "#141a4a",
  "categories": ["photo", "entertainment"], "description": "Type a few words, get four pictures",
  "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}))
(site / "sw.js").write_text(r(here.parent / "saycut" / "site" / "sw.js").replace("saycut-v3", "wishpop-v1").replace("saycut", "wishpop").split("FILES=")[0] + f"FILES=['./','./full.html?v={v}','./manifest.webmanifest','./icon-192.png','./icon-512.png'];\n" + r(here.parent / "saycut" / "site" / "sw.js").replace("saycut", "wishpop").split("\n", 1)[1])
print(v, (site / "full.html").stat().st_size // 1024, "KB")
