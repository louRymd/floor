// L'appli s'ouvre même sans réseau : la dernière version est gardée, la nouvelle est prise dès qu'il y a du réseau.
const C='floor-v14',F=['./','index.html','app.js?v=14','equipe.js?v=14','style.css?v=14','manifest.json','icone-180.png','icone-192.png','img/p-octave.webp','img/p-apolline.webp','img/p-tristan.webp','img/p-xavier.webp','img/p-carla.webp','img/v-octave.webp','img/v-apolline.webp','img/v-tristan.webp','img/v-xavier.webp','img/v-carla.webp','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const L=F.map(f=>new URL(f,self.registration.scope).href),u=e.request.url.split('#')[0];if(e.request.method!=='GET'||!L.includes(u))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request)))});
