import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const fromRoot=f=>new URL('../'+f,import.meta.url);
const manifest=JSON.parse(readFileSync(fromRoot('manifest.webmanifest'),'utf8'));
const manifestUrl='https://uwe77xxx.github.io/Crazy-Aim-Duell/manifest.webmanifest';
const start=new URL(manifest.start_url,manifestUrl);
const scope=new URL(manifest.scope,manifestUrl);
const base=scope.href;
test('Manifest has an unambiguous project identity, launch URL and scope',()=>{
 const id=new URL(manifest.id,start.origin);
 assert.equal(id.href,base);
 assert.notEqual(id.href,start.origin+'/'); // Old ./ ID resolved to origin root and could be shared.
 assert.equal(start.href,base);
 assert(start.pathname.startsWith(scope.pathname));
 assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,undefined); // Do not request a native orientation lock at launch.
 assert(existsSync(fromRoot('index.html')));
});
test('Both manifest icons exist at their advertised dimensions',()=>{
 for(const icon of manifest.icons){
  const u=new URL(icon.src,manifestUrl);assert(u.href.startsWith(base));
  const png=readFileSync(fromRoot(icon.src));
  const [w,h]=icon.sizes.split('x').map(Number);
  assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
 }
});
test('Index displays a startup fallback and registers the worker independently',()=>{
 const html=readFileSync(fromRoot('index.html'),'utf8');
 assert(html.includes('id="startupStatus"'));assert(html.includes('id="startupReload"'));
 assert(html.includes('href="./manifest.webmanifest"'));
 assert(!html.includes('manifest.webmanifest?'));
 assert(html.indexOf("navigator.serviceWorker.register('./sw.js'")<html.indexOf("import('./app.js')"));
 assert(html.includes("import('./app.js').catch("));
});
function worker(){
 const handlers={},data=new Map(),deleted=[],requests=[];let fetcher=async()=>new Response('network');
 const cache={async addAll(reqs){for(const r of reqs){requests.push(r.url);data.set(r.url,new Response('cached:'+r.url))}},async match(k){const v=data.get(typeof k==='string'?k:k.url);return v?.clone()},async put(k,v){data.set(k,v.clone())}};
 const context={
  self:{location:{href:base+'sw.js'},addEventListener:(type,fn)=>handlers[type]=fn,async skipWaiting(){},clients:{async claim(){}}},
  caches:{async open(){return cache},async keys(){return ['crazy-aim-v0.2.0','crazy-aim-v0.2.1','crazy-aim-v0.2.2','crazy-aim-v0.3.0','crazy-aim-v0.3.1','crazy-aim-v0.4.0','crazy-throw-v0.7.0','number-rush']},async delete(k){deleted.push(k)}},
  fetch:(...args)=>fetcher(...args),URL,Request,Response,AbortController,setTimeout,clearTimeout
 };
 vm.runInNewContext(readFileSync(fromRoot('sw.js'),'utf8'),context);
 async function lifecycle(name){let result;handlers[name]({waitUntil(p){result=p}});await result}
 function request(url,mode='navigate',method='GET',headers=new Headers()){let promise;handlers.fetch({request:{url,mode,method,headers},respondWith(p){promise=p}});return promise}
 return {data,deleted,requests,lifecycle,request,setFetch(fn){fetcher=fn}};
}
test('Worker caches every required local module and both startup forms',async()=>{
 const w=worker();await w.lifecycle('install');
 for(const f of ['index.html','app.js','engine.js','hold.js','solo.js','solo-ui.js','tilt.js','net.js','avatars.js','style.css','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png','assets/solo-music.mp3',...Array.from({length:10},(_,i)=>'assets/arenas/level-'+String(i+1).padStart(2,'0')+'.webp')]){
  assert(w.requests.includes(base+f));assert(existsSync(fromRoot(f)));
 }
 assert(w.data.has(base));assert(w.data.has(base+'index.html'));
});
test('Offline installed launch and manifest query use cached files',async()=>{
 const w=worker();await w.lifecycle('install');w.setFetch(async()=>{throw Error('offline')});
 assert.equal(await (await w.request(base+'index.html')).text(),'cached:'+base+'index.html');
 assert.equal(await (await w.request(base)).text(),'cached:'+base+'index.html');
 assert.equal(await (await w.request(manifestUrl,'cors')).text(),'cached:'+base+'manifest.webmanifest');
 assert.equal(await (await w.request(manifestUrl+'?v=0.2.1','cors')).text(),'cached:'+base+'manifest.webmanifest');
 assert.equal(await (await w.request(base+'tilt.js','cors')).text(),'cached:'+base+'tilt.js');
 assert.equal(await (await w.request(base+'solo.js','cors')).text(),'cached:'+base+'solo.js');
 assert.equal(await (await w.request(base+'solo-ui.js','cors')).text(),'cached:'+base+'solo-ui.js');
});
test('Deployment errors fall back to installed version; successful loads refresh cache',async()=>{
 const w=worker();await w.lifecycle('install');
 w.setFetch(async()=>new Response('not found',{status:404}));
 assert.equal(await (await w.request(base+'app.js','cors')).text(),'cached:'+base+'app.js');
 w.setFetch(async()=>new Response('updated game'));
 assert.equal(await (await w.request(base+'index.html')).text(),'updated game');
 w.setFetch(async()=>{throw Error('offline')});
 assert.equal(await (await w.request(base)).text(),'updated game');
});
test('Worker touches only Crazy Aim requests and previous Crazy Aim caches',async()=>{
 const w=worker();await w.lifecycle('activate');
 assert.deepEqual(w.deleted,['crazy-aim-v0.2.0','crazy-aim-v0.2.1','crazy-aim-v0.2.2','crazy-aim-v0.3.0','crazy-aim-v0.3.1','crazy-aim-v0.4.0']);
 assert.equal(w.request('https://uwe77xxx.github.io/crazy-throw-duell/index.html'),undefined);
 assert.equal(w.request('https://example.com/index.html'),undefined);
 assert.equal(w.request(base+'app.js','cors','POST'),undefined);
});

test('Offline music byte range uses the complete cached track and handles invalid ranges',async()=>{
 const w=worker();await w.lifecycle('install');
 const url=base+'assets/solo-music.mp3',bytes=new Uint8Array([0,1,2,3,4,5,6,7,8,9]);
 w.data.set(url,new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}}));
 w.setFetch(async()=>{throw Error('offline')});
 const partial=await w.request(url,'cors','GET',new Headers({Range:'bytes=2-5'}));
 assert.equal(partial.status,206);assert.equal(partial.headers.get('Content-Range'),'bytes 2-5/10');
 assert.deepEqual([...new Uint8Array(await partial.arrayBuffer())],[2,3,4,5]);
 const tail=await w.request(url,'cors','GET',new Headers({Range:'bytes=-2'}));
 assert.deepEqual([...new Uint8Array(await tail.arrayBuffer())],[8,9]);
 const invalid=await w.request(url,'cors','GET',new Headers({Range:'bytes=20-'}));assert.equal(invalid.status,416);
});
