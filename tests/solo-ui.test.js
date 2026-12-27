import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloController} from '../solo-ui.js';

// Lightweight DOM seam for controller integration. This is not a layout/browser test.
test('Solo controller: menu, countdown, hit, record, pause, failure, re-entry and cleanup',()=>{
 const ids=new Map(),frames=new Map(),records=new Map();let frameId=0,time=0,fieldWidth=1000,fieldHeight=600;
 class El extends EventTarget{
  constructor(tag='div'){super();this.tagName=tag;this.id='';this.parent=null;this.children=[];this.style={};this.hidden=false;this.disabled=false;this.classList={toggle(){},add(){},remove(){}};this.attrs={};this._html='';this.textContent='';this.pointer=null}
  set innerHTML(s){
   for(const c of [...this.children])c.remove();this._html=s;
   for(const m of s.matchAll(/<([a-zA-Z0-9]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const e=new El(m[1]);e.id=m[2];this.append(e)}
   if(this.tagName==='g'&&s.startsWith('<svg'))this.append(new El('svg'));
  }
  get innerHTML(){return this._html}
  get firstElementChild(){return this.children[0]||null}
  append(...els){for(const e of els){e.parent=this;this.children.push(e);if(e.id)ids.set(e.id,e)}}
  remove(){for(const c of [...this.children])c.remove();if(this.id&&ids.get(this.id)===this)ids.delete(this.id);if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]}
  hasPointerCapture(id){return this.pointer===id}
  setPointerCapture(id){this.pointer=id}
  releasePointerCapture(id){if(this.pointer===id)this.pointer=null}
  getBoundingClientRect(){return this.id==='field'?{left:0,top:0,width:fieldWidth,height:fieldHeight}:{left:0,top:0,width:100,height:100}}
 }
 const doc=new EventTarget();doc.getElementById=id=>ids.get(id)||null;doc.createElement=t=>new El(t);doc.createElementNS=(_,t)=>new El(t);doc.visibilityState='visible';
 const original={document:globalThis.document,window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,random:Math.random,Audio:globalThis.Audio};
 Object.assign(globalThis,{document:doc,window:new EventTarget(),requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id)});
 const audioInstances=[];
 globalThis.Audio=class {constructor(src){this.src=src;this.playCount=0;this.pauseCount=0;this.currentTime=0;audioInstances.push(this)}play(){this.playCount++;return Promise.resolve()}pause(){this.pauseCount++}};
 Math.random=()=>.5;
 const app=new El('main'),$=id=>ids.get(id);
 let wakes=0,releases=0,home=0,controller;
 const advance=ms=>{time+=ms;const tasks=[...frames];frames.clear();for(const [,fn] of tasks)fn(time)};
 const click=id=>$(id).onclick();
 const hold=(type,id='soloReload')=>{const e=new Event(type);Object.assign(e,{pointerType:'touch',pointerId:9,button:0});$(id).dispatchEvent(e)};

 try{
  controller=createSoloController({app,onHome:()=>{home++;controller.stop();app.innerHTML=''},beep(){},buzz(){},wake(){wakes++},releaseWake(){releases++},read:(k,f)=>records.get(k)??f,store:(k,v)=>records.set(k,v)});
  controller.show();assert(app.innerHTML.includes('Zieljagd'));click('soloStart');assert.equal(wakes,1);assert.equal(audioInstances.length,1);assert.equal(audioInstances[0].playCount,1);assert.equal(audioInstances[0].loop,true);assert.match(audioInstances[0].src,/solo-music\.mp3$/);
  advance(16);advance(3001);assert.equal($('soloCountdown').hidden,true);
  assert.equal($('soloThrow').disabled,false);assert.equal($('soloTargets').children.length,2);
  assert.equal($('field').getAttribute('viewBox'),'0 0 1000 600');
  assert.equal($('soloTargets').children[0].children.at(-1).textContent,'10');assert.equal($('soloTargets').children[0].children.length,2);assert.equal($('soloTargets').children[0].children[0].tagName,'g');
  assert.equal($('soloTargets').children[1].children.at(-1).textContent,'20');
  assert.equal($('meFig'),undefined);assert.equal($('movePad'),undefined);
  let throwEvent=new Event('pointerdown');Object.assign(throwEvent,{pointerType:'touch',button:0});$('soloThrow').dispatchEvent(throwEvent);
  advance(350);assert.equal($('soloScore').textContent,'10 / 100');assert.equal(records.get('cad-solo-record').best,10);
  // Falling 20-point target moves through the centered crosshair.
  const falling=$('soloTargets').children[0];assert.equal(falling.children.at(-1).textContent,'20');
  const y=Number(falling.getAttribute('transform').match(/translate\([^ ]+ ([^)]+)\)/)[1]);
  advance(Math.round(((300-y)/95-.34)*1000));
  $('soloThrow').dispatchEvent(throwEvent);advance(350);
  assert.equal(falling.children.at(-1).textContent,'10');assert.equal($('soloScore').textContent,'10 / 100');assert($('soloEffects').children.some(e=>e.children.at(-1).textContent==='Treffer'));
  $('soloThrow').dispatchEvent(throwEvent);advance(350);
  assert.equal($('soloScore').textContent,'30 / 100');assert.equal(records.get('cad-solo-record').best,30);
  // The actual field viewport drives its viewBox. Figure circles are not stretched.
  fieldWidth=1600;window.dispatchEvent(new Event('resize'));
  assert.equal($('field').getAttribute('viewBox'),'0 0 1600 600');
  assert.match($('soloCrosshair').getAttribute('transform'),/translate\(800 300\)/);
  fieldWidth=1000;window.dispatchEvent(new Event('resize'));
  assert.equal($('field').getAttribute('viewBox'),'0 0 1000 600');
  // Force the red target branch after the initial positive targets and aim with the same joystick.
  Math.random=()=>.05;
  const redTarget=()=>$('soloTargets').children.find(e=>e.getAttribute('aria-label')?.startsWith('Minuspunkte-Ziel'));
  for(let i=0;i<100&&!redTarget();i++)advance(100);
  const red=redTarget();assert(red);assert.equal(red.children.at(-1).textContent,'−20');
  const xy=e=>e.getAttribute('transform').match(/translate\(([^ ]+) ([^)]+)\)/).slice(1).map(Number);
  const [rx,ry]=xy(red);
  const steer=(type,x,y)=>{const event=new Event(type);Object.assign(event,{pointerType:'touch',button:0,pointerId:2,clientX:x,clientY:y});$('soloPad').dispatchEvent(event)};
  steer('pointerdown',50,50);
  for(let i=0;i<30;i++){
   const [x,y]=xy($('soloCrosshair')),dx=rx-x,dy=ry-y,dist=Math.hypot(dx,dy);
   if(dist<8)break;const mag=Math.min(1,dist/48);steer('pointermove',50+dx/dist*50*mag,50+dy/dist*50*mag);advance(100);
  }
  steer('pointerup',50,50);
  $('soloThrow').dispatchEvent(throwEvent);advance(350);
  assert.equal($('soloScore').textContent,'10 / 100');assert.equal($('soloTotal').textContent,'10');
  assert($('soloEffects').children.some(e=>e.children.at(-1).textContent==='−20'));
  assert.equal($('soloHitStatus').textContent,'75 % genau · 1 Fehler');
  // Same red figure remains visible; each subsequent hit costs another 20.
  assert(redTarget());$('soloThrow').dispatchEvent(throwEvent);advance(350);
  assert.equal($('soloScore').textContent,'−10 / 100');
  assert.equal($('soloHitStatus').textContent,'60 % genau · 2 Fehler');
  Math.random=()=>.5;


  const old=$('soloCrosshair').getAttribute('transform');
  let down=new Event('pointerdown');Object.assign(down,{pointerType:'touch',button:0,pointerId:1,clientX:90,clientY:50});$('soloPad').dispatchEvent(down);
  advance(100);assert.notEqual($('soloCrosshair').getAttribute('transform'),old);
  let up=new Event('pointerup');Object.assign(up,{pointerId:1});$('soloPad').dispatchEvent(up);
  const stopped=$('soloCrosshair').getAttribute('transform');advance(100);assert.equal($('soloCrosshair').getAttribute('transform'),stopped);
  click('soloPause');assert(audioInstances[0].pauseCount>0);const frozen=$('soloClock').textContent;advance(10000);assert.equal($('soloClock').textContent,frozen);
  click('soloResume');advance(16);advance(61000);assert(app.innerHTML.includes('Zeit abgelaufen'));assert(app.innerHTML.includes('Rote Ziele: −40 Punkte'));assert.equal(frames.size,0);
  click('soloAgain');advance(16);advance(3100);assert.equal($('soloCountdown').hidden,true);
  doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));assert($('soloPauseOverlay'));click('soloQuit');assert.equal(home,1);assert.equal(frames.size,0);
  controller.show();assert(app.innerHTML.includes('30 P'));click('soloHome');assert.equal(home,2);assert(releases>=2);

  // Drive a complete successful round through the actual controller, not a direct state edit.
  controller.show();click('soloMusic');assert.equal(records.get('cad-solo-music'),false);
  const oldPlays=audioInstances[0].playCount;click('soloStart');assert.equal(audioInstances[0].playCount,oldPlays);
  advance(16);advance(3001);assert(app.innerHTML.includes('level-01.webp'));
  let last=-1000;
  for(let i=0;i<610&&$('soloThrow');i++){
   const near=$('soloTargets').children.some(e=>{
    const a=e.getAttribute('aria-label');if(!a?.startsWith('Restpunkte'))return false;
    const [x,y]=xy(e);return Math.hypot(x-500,y-300)<42;
   });
   if(Number($('soloCottonCount').textContent)<=2&&!$('soloReload').hasPointerCapture(9))hold('pointerdown');
   if(Number($('soloCottonCount').textContent)>=18&&$('soloReload').hasPointerCapture(9))hold('pointerup');
   if(near&&time-last>=350&&!$('soloThrow').disabled){$('soloThrow').dispatchEvent(throwEvent);last=time;}
   advance(100);
  }
  assert(app.innerHTML.includes('Level 1 geschafft!'));assert($('soloBuy5'));assert($('soloNext'));
  assert(app.innerHTML.includes('level-02.webp'));
  const coins=Number($('soloCoins').textContent);assert(coins>=10);
  click('soloBuy5');assert.equal($('soloShopAmmo').textContent,5);assert.equal($('soloCoins').textContent,coins-10);
  assert.match($('soloShopFeedback').textContent,/5 Turbo-Schüsse gekauft/);
  click('soloNext');advance(16);advance(3100);assert(app.innerHTML.includes('level-02.webp'));
  assert.equal($('soloPowerCount').textContent,5);click('soloPowerSelect');
  assert.equal($('soloWeaponText').textContent,'TURBO');$('soloThrow').dispatchEvent(throwEvent);assert.equal($('soloPowerCount').textContent,4);
  click('soloCottonSelect');assert.equal($('soloWeaponText').textContent,'WERFEN');
  for(let i=0;i<20;i++)$('soloThrow').dispatchEvent(throwEvent);
  assert.equal($('soloThrow').disabled,true);assert.equal($('soloCottonCount').textContent,0);
  advance(3010);assert.equal($('soloCottonCount').textContent,0);
  click('soloPowerSelect');assert.equal($('soloThrow').disabled,false);$('soloThrow').dispatchEvent(throwEvent);assert.equal($('soloPowerCount').textContent,3);
  click('soloCottonSelect');assert.equal($('soloThrow').disabled,true);
  hold('pointerdown');advance(490);assert.equal($('soloCottonCount').textContent,0);advance(510);assert.equal($('soloCottonCount').textContent,2);
  assert.equal($('soloThrow').disabled,true);hold('pointerup');assert.equal($('soloThrow').disabled,false);
  $('soloThrow').dispatchEvent(throwEvent);assert.equal($('soloCottonCount').textContent,1);
  hold('pointerdown');advance(2000);assert.equal($('soloCottonCount').textContent,5);
  hold('pointercancel');advance(2000);assert.equal($('soloCottonCount').textContent,5);
  hold('pointerdown');advance(1000);assert.equal($('soloCottonCount').textContent,7);click('soloPause');
  click('soloResume');advance(16);advance(1000);assert.equal($('soloCottonCount').textContent,7);
  click('soloPause');click('soloQuit');assert.equal(home,3);assert.equal(frames.size,0);

 }finally{
  controller?.stop();Math.random=original.random;
  for(const key of ['document','window','requestAnimationFrame','cancelAnimationFrame','Audio']){if(original[key]===undefined)delete globalThis[key];else globalThis[key]=original[key]}
 }
});
