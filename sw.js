/* NasabKu service worker. Naikkan VERSION setiap kali file aplikasi diubah. */
const VERSION="nasabku-v1.6.0";
const FILES=["./","index.html","style.css","app.js","genealogy.js","config.js","supabase.js","cytoscape.min.js","dagre.min.js","manifest.webmanifest","icon-192.png","icon-512.png","maskable-512.png","apple-touch-icon.png","favicon-32.png"];
/* gambar tambahan: bila belum diunggah, aplikasi tetap bisa diperbarui */
const EXTRA=["login-atas.webp","login-bawah.webp"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(async c=>{await c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})));await Promise.all(EXTRA.map(f=>c.add(new Request(f,{cache:"reload"})).catch(()=>{})))}))});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==VERSION&&k.startsWith("nasabku-"))await caches.delete(k);await self.clients.claim()})())});
self.addEventListener("message",e=>{if(e.data==="skip")self.skipWaiting()});
self.addEventListener("fetch",e=>{const q=e.request;if(q.method!=="GET")return;const u=new URL(q.url);if(u.origin!==location.origin)return; /* data keluarga tidak pernah disimpan di sini */
  const cfg=u.pathname.endsWith("/config.js");
  if(q.mode==="navigate"||cfg){const key=cfg?"config.js":"index.html";
    e.respondWith((async()=>{const c=await caches.open(VERSION);if(!cfg){const h=await c.match(key);if(h)return h}try{const r=await fetch(q);if(r.ok)c.put(key,r.clone());return r}catch(x){return(await c.match(key))||Response.error()}})());return}
  e.respondWith((async()=>(await(await caches.open(VERSION)).match(q,{ignoreSearch:true}))||fetch(q))())});
