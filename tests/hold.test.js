import test from 'node:test';
import assert from 'node:assert/strict';
import {bindHold} from '../hold.js';
test('Hold control captures one pointer, releases on up/cancel/lost capture/blur/reset',()=>{
 class El extends EventTarget{
  setPointerCapture(p){this.pointer=p}
  hasPointerCapture(p){return this.pointer===p}
  releasePointerCapture(p){if(this.pointer===p)this.pointer=null}
 }
 const el=new El(),events=[],reset=bindHold(el,v=>events.push(v));
 const pointer=(type,p=1)=>{const e=new Event(type);Object.assign(e,{pointerType:'touch',pointerId:p,button:0});el.dispatchEvent(e)};
 pointer('pointerdown');pointer('pointerdown',2);pointer('pointerup',2);assert.deepEqual(events,[true]);
 pointer('pointerup');pointer('pointerdown');pointer('pointercancel');pointer('pointerdown');pointer('lostpointercapture');
 pointer('pointerdown');el.dispatchEvent(new Event('blur'));pointer('pointerdown');reset();
 assert.deepEqual(events,[true,false,true,false,true,false,true,false,true,false]);
 el.disabled=true;pointer('pointerdown');assert.equal(events.length,10);
});
