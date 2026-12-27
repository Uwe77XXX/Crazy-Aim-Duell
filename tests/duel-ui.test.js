import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the real duel UI controller with simulated DOM/time. Host simulation
// and network protocol inputs use the real engine; no device layout is asserted.
test('Bot duel UI: 20 rounds, hold at any count, cancel, keyboard, interrupted play',async()=>{
 const ids=new Map(),frames=new Map();let frameId=0,time=0;
 class El extends EventTarget{
  constructor(tag='div'){super();this.tagName=tag;this.id='';this.parent=null;this.children=[];this.style={setProperty(k,v){this[k]=v}};this.hidden=false;this.disabled=false;this.classList={toggle(){},add(){},remove(){}};this.attrs={};this.textContent='';this.pointer=null;this._html=''}
  set innerHTML(s){for(const c of [...this.children])c.remove();this._html=s;for(const m of s.matchAll(/<([a-zA-Z0-9]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const e=new El(m[1]);e.id=m[2];this.append(e)}}
  get innerHTML(){return this._html}
  append(...els){for(const e of els){e.parent=this;this.children.push(e);if(e.id)ids.set(e.id,e)}}
  remove(){for(const c of [...this.children])c.remove();if(this.id&&ids.get(this.id)===this)ids.delete(this.id);if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]}
  querySelectorAll(){return []}
  hasPointerCapture(id){return this.pointer===id}
  setPointerCapture(id){this.pointer=id}
  releasePointerCapture(id){if(this.pointer===id)this.pointer=null}
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
 }
 const doc=new EventTarget(),win=new EventTarget(),app=new El('main'),body=new El('body'),toast=new El();app.id='app';toast.id='toast';body.append(app,toast);
 doc.body=body;doc.getElementById=id=>ids.get(id)||null;doc.querySelector=sel=>sel==='#app'?app:null;doc.querySelectorAll=()=>[];doc.createElement=t=>new El(t);doc.createElementNS=(_,t)=>new El(t);doc.visibilityState='visible';
 const originals={document:globalThis.document,window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,localStorage:globalThis.localStorage};
 Object.assign(globalThis,{document:doc,window:win,requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},cancelAnimationFrame:id=>frames.delete(id),localStorage:{getItem:k=>k==='cad-sound'?'false':null,setItem(){}}});
 const $=id=>ids.get(id),advance=ms=>{for(let i=0;i<Math.ceil(ms/16);i++){time+=16;const tasks=[...frames];frames.clear();for(const [,fn] of tasks)fn(time)}};
 const pointer=(id,type,ptr=1)=>{const event=new Event(type);Object.assign(event,{pointerType:'touch',pointerId:ptr,button:0,clientX:50,clientY:50});$(id).dispatchEvent(event)};
 const key=(type,k)=>{const e=new Event(type);Object.assign(e,{key:k,repeat:false});win.dispatchEvent(e)};
 try{
  await import('../app.js');$('name').value='Tester';$('bot').onclick();$('ready').onclick();advance(3400);
  assert($('duelReload'));assert.equal($('duelAmmo').textContent,'20 / 20');
  assert(!app.innerHTML.match(/id="(?:meFig|enemyFig)"[^>]*><ellipse/));
  for(let i=0;i<20;i++)pointer('throw','pointerdown');assert.equal($('duelAmmo').textContent,'0 / 20');assert($('throw').disabled);
  advance(1200);assert.equal($('duelAmmo').textContent,'0 / 20');
  pointer('duelReload','pointerdown');assert($('throw').disabled);advance(1100);assert.equal($('duelAmmo').textContent,'2 / 20');
  pointer('duelReload','pointerup');assert(!$('throw').disabled);advance(650);assert.equal($('duelAmmo').textContent,'2 / 20');
  pointer('throw','pointerdown');assert.equal($('duelAmmo').textContent,'1 / 20');
  key('keydown','r');advance(1100);assert.equal($('duelAmmo').textContent,'3 / 20');key('keyup','r');assert(!$('throw').disabled);
  pointer('duelReload','pointerdown');advance(600);assert.equal($('duelAmmo').textContent,'4 / 20');
  pointer('duelReload','pointercancel');advance(650);assert.equal($('duelAmmo').textContent,'4 / 20');
  pointer('duelReload','pointerdown');advance(600);assert.equal($('duelAmmo').textContent,'5 / 20');
  win.dispatchEvent(new Event('blur'));assert(!$('throw').disabled);advance(650);assert.equal($('duelAmmo').textContent,'5 / 20');
  $('leave').onclick();$('leaveNow').onclick();assert($('bot'));
 }finally{
  for(const [k,v] of Object.entries(originals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}
 }
});
