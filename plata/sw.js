const V='plata-2',F=['./','index.html','app.css','app.js','core.js','store.js','config.js','manifest.webmanifest','icon-192.png','icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))))});
self.addEventListener('push',e=>e.waitUntil(self.registration.showNotification('Gasto nuevo detectado',{body:'Tócalo para revisarlo y aprobarlo.',icon:'icon-192.png',tag:'gasto',data:'./#aprobar'})));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(c=>{if(c[0]){c[0].postMessage('aprobar');return c[0].focus()}return self.clients.openWindow('./#aprobar')}))});
