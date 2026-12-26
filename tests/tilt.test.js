import test from 'node:test';
import assert from 'node:assert/strict';
import {screenGravity,tiltAngles,tiltVector,angleDelta,TiltInput,TILT_STALE_MS,normalizeOrientation} from '../tilt.js';
import {newMatch,action,tick,W,H} from '../engine.js';
const near=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<tol,`${a} != ${b}`);
const zero={x:0,y:0};
test('Invalid and null orientation readings are ignored',()=>{
 assert.equal(screenGravity(null,0,90),null);
 assert.equal(tiltAngles(0,undefined,90),null);
 const t=new TiltInput();t.enable();assert(!t.feed(null,null,90,0));assert.deepEqual(t.read(100),zero);
});
test('Portrait and both landscape rotations map device gravity into the screen axes',()=>{
 const p=screenGravity(15,20,0),a=screenGravity(15,20,90),b=screenGravity(15,20,270),c=screenGravity(15,20,180);
 near(a.x,p.y);near(a.y,-p.x);near(b.x,-p.y);near(b.y,p.x);near(c.x,-p.x);near(c.y,-p.y);
 near(Math.hypot(p.x,p.y,p.z),1);near(a.z,p.z);
 assert.equal(normalizeOrientation(-90),270);
});
test('Comfortable calibration is neutral even with a steep resting phone angle',()=>{
 const t=new TiltInput();t.enable();
 assert(t.feed(0,80,90,5));assert.equal(t.status(5),'ready');assert.deepEqual(t.read(5),zero);
 t.feed(0,81,90,21);assert.deepEqual(t.read(21),zero);
 t.feed(1,79,90,38);assert.deepEqual(t.read(38),zero);
});
test('Tilting landscape in the two screen axes moves correspondingly',()=>{
 const neutral=tiltAngles(0,70,90);
 const right=tiltVector(tiltAngles(15,70,90),neutral);
 const left=tiltVector(tiltAngles(-15,70,90),neutral);
 const up=tiltVector(tiltAngles(0,85,90),neutral);
 const down=tiltVector(tiltAngles(0,55,90),neutral);
 assert(right.x>.6);assert(left.x<-.6);assert(up.y<-.6);assert(down.y>.6);
 near(up.x,0);near(down.x,0);
 const n2=tiltAngles(0,-70,270);
 assert(tiltVector(tiltAngles(-15,-70,270),n2).x>.6);
 assert(tiltVector(tiltAngles(0,-85,270),n2).y<-.6);
});
test('Small tilts dead zone; greater tilt produces faster movement; diagonals cannot exceed speed limit',()=>{
 const n={x:0,y:0};
 assert.deepEqual(tiltVector({x:1,y:2},n),zero);
 const a=tiltVector({x:7,y:0},n),b=tiltVector({x:14,y:0},n);
 assert(a.x>0&&a.x<b.x&&b.x<1);
 const diag=tiltVector({x:40,y:40},n);
 near(Math.hypot(diag.x,diag.y),1);
 assert.equal(tiltVector({x:-30,y:0},n).x,-1);
});
test('Pitch remains sensitive near upright and angle wrapping is continuous',()=>{
 const n=tiltAngles(0,85,90);
 const v=tiltVector(tiltAngles(0,65,90),n);assert(v.y>.95);
 near(angleDelta(-179,179),2);near(angleDelta(179,-179),-2);
});
test('Neutral button immediately stops movement and sets a new reference point',()=>{
 const t=new TiltInput();t.enable();t.feed(0,30,90,1);
 for(let i=1;i<=12;i++)t.feed(20,30,90,1+i*16);
 assert(t.read(193).x>.8);
 assert(t.recenter(193));assert.deepEqual(t.read(193),zero);
 t.feed(20,30,90,209);assert.deepEqual(t.read(209),zero);
});
test('Sensor interruption stops movement; new screen orientation cannot cause a jump',()=>{
 const t=new TiltInput();t.enable();t.feed(0,0,0,10);t.feed(0,45,0,90);
 assert(t.read(90).x>0);assert.deepEqual(t.read(90+TILT_STALE_MS+1),zero);
 t.feed(0,45,90,100);assert.deepEqual(t.read(100),zero);
 t.disable();assert(!t.feed(20,20,0,110));assert.deepEqual(t.read(110),zero);
});
test('Stale sample is recalibrated upon resumption and explicit invalidate waits for new sample',()=>{
 const t=new TiltInput();t.enable();t.feed(0,0,0,0);t.feed(0,25,0,100);
 const resume=100+TILT_STALE_MS+10;
 assert.equal(t.status(resume),'stale');t.feed(20,10,0,resume);assert.deepEqual(t.read(resume),zero);
 t.invalidate();assert.equal(t.status(resume),'waiting');assert.deepEqual(t.read(resume),zero);
 t.feed(30,-15,270,resume+20);assert.deepEqual(t.read(resume+20),zero);
});
test('Local tilt vector moves the same host-authoritative game character as a D-pad input, without changing aim or the opponent',()=>{
 const s=newMatch([{name:'A',avatar:0},{name:'B',avatar:1}]);
 const send=(i,a)=>action(s,i,{phaseId:s.phaseId,...a});send(0,{type:'ready'});send(1,{type:'ready'});
 for(let i=0;i<190;i++)tick(s,1/60);
 assert.equal(s.phase,'battle');const a={...s.players[0]},b={...s.players[1]},aim={x:W/2,y:H/2};
 const t=new TiltInput();t.enable();t.feed(0,70,90,1);
 for(let i=1;i<=12;i++)t.feed(25,70,90,1+i*16);
 const m=t.read(193);assert(send(0,{type:'move',...m}));for(let i=0;i<15;i++)tick(s,1/60);
 assert(s.players[0].x>a.x+50);assert.equal(s.players[1].x,b.x);assert.equal(s.players[1].y,b.y);
 assert(send(0,{type:'throw',...aim}));assert.equal(s.shots[0].x,aim.x);assert.equal(s.shots[0].y,aim.y);
 t.recenter(193);assert(send(0,{type:'move',...t.read(193)}));const x=s.players[0].x;tick(s,.1);assert.equal(s.players[0].x,x);
});
