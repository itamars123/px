const CACHE='joltcut-v3',FILES=['./app.html','./studio.html?v=23d72f79','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE&&x.startsWith('joltcut')).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!(u.origin===location.origin||/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))||/(offline\.html|\.mp4)$/.test(u.pathname))return;
 e.respondWith(fetch(r).then(s=>{if(s.ok||s.type==='opaque'){const c=s.clone();caches.open(CACHE).then(x=>x.put(r,c))}return s}).catch(()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('./app.html'):Response.error()))))});
