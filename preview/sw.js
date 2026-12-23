// Cache only the public app shell. Never cache API responses or chat data.
const CACHE='nexus-private-browser-v1';
const ASSETS=['/','/style.css','/app.js','/preview-store.js','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;
 if(!ASSETS.includes(u.pathname))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
