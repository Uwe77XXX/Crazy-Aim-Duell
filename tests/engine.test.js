import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,action,tick,view,vector,moveAim,W,H,HP,DAMAGE,COTTON_MAGAZINE,FLIGHT,MOVE_SPEED,limitPosition,stopMovement} from '../engine.js';
const fresh=(bot=false)=>newMatch([{name:'A',avatar:0},{name:'B',avatar:1}],{bot});
const act=(s,seat,a)=>action(s,seat,{phaseId:s.phaseId,...a});
const step=(s,t)=>{for(let i=0;i<Math.round(t*60);i++)tick(s,1/60)};
function fight(bot=false){const s=fresh(bot);act(s,0,{type:'ready'});if(!bot)act(s,1,{type:'ready'});step(s,3.04);assert.equal(s.phase,'battle');return s}
const throwAt=(s,i,x=s.players[1-i].x,y=s.players[1-i].y)=>act(s,i,{type:'throw',x,y});
test('Both ready, shared countdown, 100 LP and infinite battle time',()=>{const s=fresh();act(s,0,{type:'ready'});step(s,10);assert.equal(s.phase,'briefing');assert(!throwAt(s,0));act(s,1,{type:'ready'});step(s,1/60);assert.equal(s.phase,'countdown');assert(!throwAt(s,0));step(s,3);assert.equal(s.phase,'battle');assert.equal(s.left,null);assert(s.players.every(p=>p.lp===HP))});
test('Aiming joystick is independent of the player position, stops at edges',()=>{const start={x:500,y:300},a=moveAim(start,{x:1,y:0},.2);assert(a.x>start.x&&a.y===start.y);assert.deepEqual(moveAim(a,{x:0,y:0},1),a);assert.equal(moveAim(a,{x:1,y:0},20).x,W);assert.equal(moveAim(a,{x:0,y:-1},20).y,0);assert.deepEqual(start,{x:500,y:300})});
test('Both may throw simultaneously, no costs or cooldown; every hit does 5 LP',()=>{const s=fight();for(let i=0;i<3;i++){assert(throwAt(s,0));assert(throwAt(s,1))}assert.equal(s.shots.length,6);step(s,.2);assert.equal(s.players[0].lp,100);step(s,.3);assert.equal(s.players[0].lp,85);assert.equal(s.players[1].lp,85);assert.equal(s.players[0].throws,3);assert.equal(s.players[0].hits,3)});
test('A fixed shot target does not home in on a dodging opponent',()=>{const s=fight();const p=s.players[1];assert(throwAt(s,0));assert(act(s,1,{type:'move',x:1,y:0}));step(s,.5);assert(p.x>680+100);assert.equal(p.lp,100);assert(s.events.some(e=>e.type==='miss'));assert.equal(s.players[0].hits,0)});
test('Moving into a fixed shot target before impact can still be hit',()=>{const s=fight();const p=s.players[1];assert(throwAt(s,0,p.x+100,p.y));assert(act(s,1,{type:'move',x:1,y:0}));step(s,.5);assert.equal(p.lp,95)});
test('Simultaneous movement preserves speed for diagonals and bounds',()=>{const s=fight();const a=s.players[0],x=a.x,y=a.y;assert(act(s,0,{type:'move',x:1,y:1}));assert(act(s,1,{type:'move',x:-1,y:0}));step(s,.3);assert(Math.abs(Math.hypot(a.x-x,a.y-y)-MOVE_SPEED*.3)<1e-6);assert(s.players[1].x<680);for(let i=0;i<20;i++){act(s,0,{type:'move',x:1,y:1});step(s,.2)}assert.deepEqual({x:a.x,y:a.y},limitPosition(W,H))});
test('Release or stale movement input stops own character without affecting shots',()=>{const s=fight();act(s,0,{type:'move',x:1,y:0});step(s,.2);act(s,0,{type:'move',x:0,y:0});const x=s.players[0].x;step(s,.8);assert.equal(s.players[0].x,x);act(s,0,{type:'move',x:1,y:0});step(s,1);const after=s.players[0].x;step(s,1);assert.equal(s.players[0].x,after)});
test('20 hits defeat opponent without negative LP or extra counted damage',()=>{const s=fight();for(let i=0;i<20;i++)assert(throwAt(s,0));assert(!throwAt(s,0));step(s,.5);assert.equal(s.phase,'ended');assert.equal(s.winner,0);assert.equal(s.players[1].lp,0);assert.equal(s.players[0].hits,20);assert.equal(s.players[0].damage,100);assert(!throwAt(s,0))});
test('Simultaneous lethal impact is a draw',()=>{const s=fight();s.players.forEach(p=>p.lp=5);throwAt(s,0);throwAt(s,1);step(s,.5);assert.equal(s.winner,-1);assert.equal(s.phase,'ended')});
test('Invalid and old-phase messages rejected',()=>{const s=fight();assert(!act(s,0,{type:'throw',x:-1,y:0}));assert(!act(s,1,{type:'throw',x:W+1,y:H}));assert(!act(s,0,{type:'throw',x:NaN,y:0}));assert(!act(s,0,{type:'move',x:'1',y:0}));assert(!action(s,0,{type:'throw',x:0,y:0,phaseId:1}));assert(!action(s,2,{type:'move',x:0,y:0,phaseId:s.phaseId}));assert.equal(s.shots.length,0);assert.equal(vector(NaN,1),null)});
test('Pause freezes movement, flight and countdown, then resumes',()=>{const s=fight();throwAt(s,0);act(s,1,{type:'move',x:1,y:0});s.paused=true;stopMovement(s);const v=view(s);step(s,20);assert.equal(s.time,v.time);assert.equal(s.players[1].x,v.players[1].x);assert.equal(s.shots.length,1);assert(!throwAt(s,1));s.paused=false;step(s,.5);assert.equal(s.players[1].lp,95)});
test('Bot moves and throws without user actions',()=>{const s=fight(true);const p=s.players[1],x=p.x,y=p.y;step(s,7);assert(p.throws>0);assert(Math.hypot(p.x-x,p.y-y)>0);assert.equal(s.players[1].lp,100)});
test('Snapshots are copies and have identical authoritative data',()=>{const s=fight();throwAt(s,0);const a=view(s),b=view(s);assert.deepEqual(a,b);a.players[0].x=0;a.shots[0].x=0;assert.notEqual(s.players[0].x,0);assert.notEqual(s.shots[0].x,0)});

test('Both duel players start with 20, exhaust independently and refill only while holding',()=>{
 const s=fight(),[a,b]=s.players;
 for(let i=0;i<COTTON_MAGAZINE;i++)assert(throwAt(s,0,0,0));
 assert.equal(a.cottonAmmo,0);assert.equal(b.cottonAmmo,20);assert(!throwAt(s,0,0,0));step(s,2);assert.equal(a.cottonAmmo,0);
 assert(throwAt(s,1,0,0));assert.equal(b.cottonAmmo,19);
 for(let i=0;i<5;i++){assert(act(s,0,{type:'reload',held:true}));assert(act(s,1,{type:'reload',held:true}));step(s,.2)}
 assert.equal(a.cottonAmmo,2);assert.equal(b.cottonAmmo,20);assert(!throwAt(s,0,0,0));assert(!throwAt(s,1,0,0));
 assert(act(s,0,{type:'reload',held:false}));assert(throwAt(s,0,0,0));assert.equal(a.cottonAmmo,1);
 step(s,1);assert.equal(a.cottonAmmo,1);assert.equal(a.reloading,false);assert.equal(b.reloading,false);
});
test('Reload authoritative heartbeat, disconnect, invalid input and pause release',()=>{
 const s=fight(),p=s.players[1];p.cottonAmmo=10;
 assert(!act(s,1,{type:'reload',held:'true'}));assert(!action(s,1,{type:'reload',held:true,phaseId:1}));
 assert(act(s,1,{type:'reload',held:true}));step(s,2);assert.equal(p.cottonAmmo,11);assert.equal(p.reloading,false);
 assert(act(s,1,{type:'reload',held:true}));step(s,.25);assert(act(s,1,{type:'reload',held:true}));step(s,.25);assert.equal(p.cottonAmmo,12);
 const snapshot=view(s);assert.equal(snapshot.players[1].cottonAmmo,12);assert.equal(snapshot.players[1].reloading,true);
 stopMovement(s);s.paused=true;step(s,5);assert.equal(p.cottonAmmo,12);assert.equal(p.reloading,false);
 s.paused=false;step(s,2);assert.equal(p.cottonAmmo,12);
});
test('Bot uses same 20-shot magazine and refills at two per second',()=>{
 const s=fight(true),b=s.players[1];b.cottonAmmo=0;
 step(s,.49);assert.equal(b.cottonAmmo,0);step(s,.53);assert.equal(b.cottonAmmo,2);assert.equal(b.reloading,true);
 assert.equal(b.throws,0);step(s,4);assert.equal(b.cottonAmmo,10);assert.equal(b.throws,0);
});
