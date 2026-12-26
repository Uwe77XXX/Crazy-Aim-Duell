import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloController} from '../solo-ui.js';

// Lightweight DOM seam for controller integration. This is not a layout/browser test.
test('Solo controller: menu, countdown, hit, record, pause, failure, re-entry and cleanup',()=>{
 const ids=new Map(),frames=new Map(),records=new Map();let frameId=0,time=0;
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
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
 }
 const doc=new EventTarget();doc.getElementById=id=>ids.get(id)||null;doc.createElement=t=>new El(t);doc.createElementNS=(_,t)=>new El(t);doc.visibilityState='visible';
 const original={document:globalThis.document,window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,random:Math.random};
 Object.assign(globalThis,{document:doc,window:new EventTarget(),requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id)});
 Math.random=()=>.5;
 const app=new El('main'),$=id=>ids.get(id);
 let wakes=0,releases=0,home=0,controller;
 const advance=ms=>{time+=ms;const tasks=[...frames];frames.clear();for(const [,fn] of tasks)fn(time)};
 const click=id=>$(id).onclick();
 try{
  controller=createSoloController({app,onHome:()=>{home++;controller.stop();app.innerHTML=''},beep(){},buzz(){},wake(){wakes++},releaseWake(){releases++},read:(k,f)=>records.get(k)||f,store:(k,v)=>records.set(k,v)});
  controller.show();assert(app.innerHTML.includes('Zieljagd'));click('soloStart');assert.equal(wakes,1);
  advance(16);advance(3001);assert.equal($('soloCountdown').hidden,true);
  assert.equal($('soloThrow').disabled,false);assert.equal($('soloTargets').children.length,2);
  assert.equal($('meFig'),undefined);assert.equal($('movePad'),undefined);
  let throwEvent=new Event('pointerdown');Object.assign(throwEvent,{pointerType:'touch',button:0});$('soloThrow').dispatchEvent(throwEvent);
  advance(350);assert.equal($('soloScore').textContent,'10 / 100');assert.equal(records.get('cad-solo-record').best,10);
  const old=$('soloCrosshair').getAttribute('transform');
  let down=new Event('pointerdown');Object.assign(down,{pointerType:'touch',button:0,pointerId:1,clientX:90,clientY:50});$('soloPad').dispatchEvent(down);
  advance(100);assert.notEqual($('soloCrosshair').getAttribute('transform'),old);
  let up=new Event('pointerup');Object.assign(up,{pointerId:1});$('soloPad').dispatchEvent(up);
  const stopped=$('soloCrosshair').getAttribute('transform');advance(100);assert.equal($('soloCrosshair').getAttribute('transform'),stopped);
  click('soloPause');const frozen=$('soloClock').textContent;advance(10000);assert.equal($('soloClock').textContent,frozen);
  click('soloResume');advance(16);advance(61000);assert(app.innerHTML.includes('Zeit abgelaufen'));assert.equal(frames.size,0);
  click('soloAgain');advance(16);advance(3100);assert.equal($('soloCountdown').hidden,true);
  doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));assert($('soloPauseOverlay'));click('soloQuit');assert.equal(home,1);assert.equal(frames.size,0);
  controller.show();assert(app.innerHTML.includes('10 P'));click('soloHome');assert.equal(home,2);assert(releases>=2);
 }finally{
  controller?.stop();Math.random=original.random;
  for(const key of ['document','window','requestAnimationFrame','cancelAnimationFrame']){if(original[key]===undefined)delete globalThis[key];else globalThis[key]=original[key]}
 }
});
