// Retire the earlier demo worker; do not cache authentication or private data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('shuttle-up-admin'))await caches.delete(k);await self.registration.unregister();})()));
