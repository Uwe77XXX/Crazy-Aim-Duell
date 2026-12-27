// A hold control accepts one pointer, cleans up on cancellation and supports
// keyboard activation. Releasing/cancelling never simulates extra refill time.
export function bindHold(el,onChange){
 let pointer=null,key=null,held=false;
 function update(){const next=pointer!==null||key!==null;if(held!==next){held=next;onChange(held)}}
 function release(){const p=pointer;pointer=null;key=null;update();if(p!==null&&el.hasPointerCapture?.(p))try{el.releasePointerCapture(p)}catch{}}
 el.addEventListener('pointerdown',e=>{
  if(el.disabled||pointer!==null||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();pointer=e.pointerId;try{el.setPointerCapture(pointer)}catch{}update();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>{
  if(e.pointerId===pointer){pointer=null;update()}
 });
 el.addEventListener('contextmenu',e=>e.preventDefault());
 el.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!el.disabled&&key===null){key=e.key;update()}}});
 el.addEventListener('keyup',e=>{if(e.key===key){e.preventDefault();e.stopPropagation();key=null;update()}});
 el.addEventListener('blur',release);
 return release;
}
