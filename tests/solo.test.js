import test from 'node:test';
import assert from 'node:assert/strict';
import {newSoloRun,startSoloLevel,tickSolo,soloThrow,levelRules,TARGET_TYPES,SOLO_LEVELS,SOLO_SECONDS,SOLO_FLIGHT} from '../solo.js';
import {W,H} from '../engine.js';
function rng(seed=123){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function playing(){const s=newSoloRun();startSoloLevel(s);tickSolo(s,3,rng());assert.equal(s.phase,'playing');return s}
const target=(s,kind='still',x=500,y=300,r=60,vx=0,vy=0,id=999)=>({id,kind,points:TARGET_TYPES[kind].points,avatar:0,x,y,r,vx,vy,born:s.elapsed,life:100});
function isolate(s,t){s.targets=[t];s.spawnAt=100}
test('Solo run is separate, no player, bot or health state; three second countdown',()=>{
 const s=newSoloRun();assert.equal(s.phase,'intro');assert(!('players' in s));assert(!('bot' in s));
 assert(startSoloLevel(s));assert(!soloThrow(s,500,300));tickSolo(s,2.9,rng());assert.equal(s.phase,'countdown');
 tickSolo(s,.1,rng());assert.equal(s.phase,'playing');assert.equal(s.elapsed,0);assert.equal(s.score,0);
});
test('Ten progressively tougher levels, 60s each and 100 / 150 / 200 progression',()=>{
 for(let l=1;l<=SOLO_LEVELS;l++){
  const r=levelRules(l);assert.equal(r.goal,100+50*(l-1));assert.equal(r.seconds,60);
  if(l>1){const prev=levelRules(l-1);assert(r.radius<=prev.radius&&r.speed>=prev.speed&&r.life<=prev.life&&r.interval<=prev.interval&&r.maxTargets>=prev.maxTargets)}
 }
});
test('Different targets appear within field, fall and move sideways; no target pileup from spawning',()=>{
 const s=playing(),random=rng(5),kinds=new Set();
 for(let i=0;i<150;i++){tickSolo(s,.1,random);assert(s.targets.length<=3);for(const t of s.targets){kinds.add(t.kind);assert(t.x>=t.r&&t.x<=W-t.r);assert(t.y>=t.r&&t.y<=H-t.r);assert(t.avatar>=0&&t.avatar<15);assert(t.kind==='fall'?t.vy>0:t.kind==='fast'?t.vx!==0:!t.vx&&!t.vy)}}
 assert.deepEqual([...kinds].sort(),['fall','fast','still']);
});
test('No cooldown; one target scores at most once despite same instant shots',()=>{
 const s=playing();isolate(s,target(s));for(let i=0;i<8;i++)assert(soloThrow(s,500,300));
 tickSolo(s,SOLO_FLIGHT-.01);assert.equal(s.score,0);tickSolo(s,.02);
 assert.equal(s.score,10);assert.equal(s.total,10);assert.equal(s.levelThrows,8);assert.equal(s.levelHits,1);assert.equal(s.targets.length,0);
});
test('Moving targets are hit at impact, not when launched',()=>{
 const s=playing();isolate(s,target(s,'fast',500,300,40,170));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,0);
 const t=s.targets[0];soloThrow(s,t.x+t.vx*SOLO_FLIGHT,t.y);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,20);assert.equal(s.hits,1);
});
test('All target types award exactly the indicated points',()=>{
 const s=playing();
 for(const kind of Object.keys(TARGET_TYPES)){isolate(s,target(s,kind));assert(soloThrow(s,500,300));tickSolo(s,SOLO_FLIGHT+.01)}
 assert.equal(s.score,45);assert.equal(s.total,45);assert.equal(s.hits,3);
});
test('Overlapping moving targets: one throw cannot score twice',()=>{
 const s=playing();s.spawnAt=100;s.targets=[target(s,'still'),target(s,'fast',515,300,60,0,0,1000)];
 soloThrow(s,515,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,20);assert.equal(s.targets.length,1);
});
test('Misses never deduct points; invalid shots rejected',()=>{
 const s=playing();isolate(s,target(s));assert(!soloThrow(s,-1,0));assert(!soloThrow(s,NaN,300));assert(!soloThrow(s,1001,10));assert(soloThrow(s,0,0));tickSolo(s,.4);
 assert.equal(s.score,0);assert.equal(s.levelHits,0);assert.equal(s.levelThrows,1);
});
test('Once quota is met, keep scoring until exact 60s; next level resets only round values',()=>{
 const s=playing();for(let i=0;i<10;i++){isolate(s,target(s));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.02)}
 assert.equal(s.score,100);assert.equal(s.phase,'playing');
 isolate(s,target(s,'fall'));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.02);
 tickSolo(s,60-s.elapsed,rng());assert.equal(s.phase,'passed');assert.equal(s.total,115);assert.equal(s.highestCleared,1);
 assert(startSoloLevel(s));assert.equal(s.level,2);assert.equal(s.score,0);assert.equal(s.elapsed,0);assert.equal(s.total,115);assert.equal(s.hits,11);assert.equal(s.levelHits,0);assert.equal(s.phase,'countdown');
});
test('Failure and final victory stop the timer; no throws after deadline',()=>{
 const s=playing();s.score=99;s.elapsed=59.9;tickSolo(s,.1);assert.equal(s.phase,'failed');assert.equal(s.elapsed,60);assert(!soloThrow(s,500,300));assert(!startSoloLevel(s));
 const f=playing();f.level=SOLO_LEVELS;f.elapsed=59.9;f.score=levelRules(f.level).goal;tickSolo(f,1);assert.equal(f.phase,'complete');assert.equal(f.highestCleared,10);assert(!startSoloLevel(f));
});
test('Last instant throw only counts if impact before the timer expires',()=>{
 const s=playing();s.elapsed=59.8;isolate(s,target(s));assert(soloThrow(s,500,300));tickSolo(s,.2);assert.equal(s.score,0);assert.equal(s.phase,'failed');
 const f=playing();f.elapsed=59.65;isolate(f,target(f));assert(soloThrow(f,500,300));tickSolo(f,.35);assert.equal(f.score,10);assert.equal(f.elapsed,60);
});
test('Paused round freezes countdown, targets, flight and score',()=>{
 const s=newSoloRun();startSoloLevel(s);s.paused=true;tickSolo(s,10);assert.equal(s.countdown,3);s.paused=false;tickSolo(s,3);
 isolate(s,target(s));soloThrow(s,500,300);s.paused=true;tickSolo(s,60);assert.equal(s.elapsed,0);assert.equal(s.shots.length,1);assert(!soloThrow(s,500,300));
 s.paused=false;tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,10);
});
