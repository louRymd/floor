// L'appli s'ouvre même sans réseau : la dernière version est gardée, la nouvelle est prise dès qu'il y a du réseau.
const C='floor-v19',F=['./','index.html','app.js?v=19','equipe.js?v=19','style.css?v=19','manifest.json','icone-180.png','icone-192.png','img/p-octave.webp','img/p-apolline.webp','img/p-tristan.webp','img/p-xavier.webp','img/p-carla.webp','img/v-octave.webp','img/v-apolline.webp','img/v-tristan.webp','img/v-xavier.webp','img/v-carla.webp','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const L=F.map(f=>new URL(f,self.registration.scope).href),u=e.request.url.split('#')[0];if(e.request.method!=='GET'||!L.includes(u))return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request)))});

// Le rappel de Tristan : le Mac fait sonner, le texte est ici (aucune donnée ne circule)
self.addEventListener('push',e=>{const m=new Date().getHours()<12;e.waitUntil(self.registration.showNotification('Tristan',{body:m?'Je commence à 10h. Il te reste des postes à régler !':'Demain, je travaille sur quoi ? Un choix par poste, une minute.',icon:'img/v-xavier.webp',badge:'icone-192.png',tag:'xavier'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=new URL('./#regler',self.registration.scope).href;e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(async L=>{const f=L.find(c=>c.url.startsWith(self.registration.scope));if(!f)return clients.openWindow(u);await f.focus();f.postMessage('regler')}))});
