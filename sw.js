const prefix='naqla-'+self.registration.scope+'-';
const version=prefix+'v2.1';
const assets=['./','index.html','style.css','app.js','training.js','courses.js','data.js','app.webmanifest','icon.png','icon-512.png','vendor/chess.js','vendor/stockfish.js','vendor/stockfish.wasm',...['w','b'].flatMap(color=>[...'KQRBNP'].map(p=>'pieces/'+color+p+'.svg'))];
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method==='GET')event.respondWith(caches.open(version).then(async cache=>(await cache.match(event.request))||fetch(event.request)))});
