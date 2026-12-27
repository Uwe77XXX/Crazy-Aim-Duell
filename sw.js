const CACHE='crazy-aim-v0.4.1';
const BASE=new URL('./',self.location.href);
const START=new URL('index.html',BASE).href;
const FILES=['index.html','style.css','app.js','engine.js','hold.js','solo.js','solo-ui.js','tilt.js','net.js','avatars.js','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png','assets/solo-music.mp3',...Array.from({length:10},(_,i)=>'assets/arenas/level-'+String(i+1).padStart(2,'0')+'.webp')];
const CORE=new Set(FILES.map(f=>new URL(f,BASE).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Always pre-cache a complete fresh version; installation fails cleanly if a file is missing.
 await cache.addAll([...CORE].map(url=>new Request(url,{cache:'reload'})));
 await cache.put(BASE.href,(await cache.match(START)).clone());
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('crazy-aim-')&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 // Other games at the same GitHub origin must never be affected.
 if(request.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname))return;
 const canonical=url.origin+url.pathname;
 const navigation=request.mode==='navigate';
 const known=CORE.has(canonical)||canonical===BASE.href;
 if(!known&&!navigation)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const key=navigation?START:canonical===BASE.href?START:canonical;
  // Media elements may ask for byte ranges. Serve them from the complete cached MP3,
  // so offline playback and looping also work on browsers requiring a 206 response.
  const range=request.headers?.get?.('range');
  if(canonical.endsWith('/assets/solo-music.mp3')&&range){
   const full=await cache.match(key),match=/^bytes=(\d*)-(\d*)$/.exec(range);
   if(full&&match&&(match[1]||match[2])){
    const bytes=await full.arrayBuffer(),size=bytes.byteLength;
    const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
    const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
    if(start>=size||start<0||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
    return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+size,'Accept-Ranges':'bytes'}});
   }
  }
  let response;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3500);
  try{
   response=await fetch(request,{cache:'no-cache',signal:controller.signal});
   if(response.ok){
    try{await cache.put(key,response.clone())}catch{}
    return response;
   }
  }catch{}finally{clearTimeout(timer)}
  // Handle offline, timeout, and non-200 responses during deployment.
  const cached=await cache.match(key);
  if(cached)return cached;
  if(response)return response;
  if(navigation)return new Response('<!doctype html><meta charset="utf-8"><title>Crazy Aim Duell</title><h1>Crazy Aim Duell</h1><p>Das Spiel ist noch nicht verfügbar. Öffne es einmal mit Internetverbindung und lade neu.</p><button onclick="location.reload()">Neu laden</button>',{headers:{'Content-Type':'text/html; charset=utf-8'},status:503});
  return Response.error();
 })());
});
