import test from 'node:test';
import assert from 'node:assert/strict';
import {newSoloRun,startSoloLevel,tickSolo,soloThrow,levelRules,TARGET_TYPES,SOLO_LEVELS,SOLO_SECONDS,SOLO_FLIGHT,SOLO_HIT_POINTS,soloFieldSize,resizeSoloField,moveSoloAim} from '../solo.js';
import {W,H} from '../engine.js';
function rng(seed=123){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function playing(){const s=newSoloRun();startSoloLevel(s);tickSolo(s,3,rng());assert.equal(s.phase,'playing');return s}
const target=(s,kind='still',x=500,y=300,r=60,vx=0,vy=0,id=999)=>({id,kind,points:TARGET_TYPES[kind].points,remaining:TARGET_TYPES[kind].points,avatar:0,x,y,r,vx,vy,born:s.elapsed,life:100});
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
 for(let i=0;i<550;i++){tickSolo(s,.1,random);assert(s.targets.length<=3);assert(s.targets.filter(t=>t.kind==='penalty').length<=1);for(const t of s.targets){kinds.add(t.kind);assert(t.x>=t.r&&t.x<=W-t.r);assert(t.y>=t.r&&t.y<=H-t.r);assert(t.avatar>=0&&t.avatar<15);assert(t.kind==='fall'?t.vy>0:t.kind==='fast'?t.vx!==0:!t.vx&&!t.vy)}}
 assert.deepEqual([...kinds].sort(),['fall','fast','penalty','still']);
});
test('No cooldown; one target scores at most once despite same instant shots',()=>{
 const s=playing();isolate(s,target(s));for(let i=0;i<8;i++)assert(soloThrow(s,500,300));
 tickSolo(s,SOLO_FLIGHT-.01);assert.equal(s.score,0);tickSolo(s,.02);
 assert.equal(s.score,10);assert.equal(s.total,10);assert.equal(s.levelThrows,8);assert.equal(s.levelHits,1);assert.equal(s.targets.length,0);
});
test('Moving targets are hit at impact, not when launched',()=>{
 const s=playing();isolate(s,target(s,'fast',500,300,40,170));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,0);
 const t=s.targets[0];soloThrow(s,t.x+t.vx*SOLO_FLIGHT,t.y);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,10);assert.equal(s.hits,1);assert.equal(s.targets[0].remaining,20);
});
test('10, 20 and 30 point targets require respectively one, two and three hits; remaining points update',()=>{
 const s=playing();
 for(const kind of ['still','fall','fast']){
  const t=target(s,kind),value=t.remaining;isolate(s,t);
  const old=s.score;
  for(let i=1;i<=value/SOLO_HIT_POINTS;i++){
   assert(soloThrow(s,500,300));tickSolo(s,SOLO_FLIGHT+.01);
   assert.equal(s.score,old+i*10);assert.equal(t.remaining,value-i*10);
   assert.equal(s.targets.length,t.remaining>0?1:0);
  }
 }
 assert.equal(s.score,60);assert.equal(s.total,60);assert.equal(s.hits,6);
});
test('Three overlapping impacts remove 30-point target once, additional shots cannot score',()=>{
 const s=playing();isolate(s,target(s,'fast'));
 for(let i=0;i<6;i++)assert(soloThrow(s,500,300));
 tickSolo(s,.35);assert.equal(s.score,30);assert.equal(s.targets.length,0);assert.equal(s.hits,3);
});
test('Overlapping moving targets: one throw cannot score twice',()=>{
 const s=playing();s.spawnAt=100;s.targets=[target(s,'still'),target(s,'fast',515,300,60,0,0,1000)];
 soloThrow(s,515,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,10);assert.equal(s.targets.length,2);
 assert.equal(s.targets[0].remaining,10);assert.equal(s.targets[1].remaining,20);
});
test('Red target deducts 10 once, even below zero; no positive hit for penalty',()=>{
 const s=playing();isolate(s,target(s,'penalty'));
 for(let i=0;i<4;i++)assert(soloThrow(s,500,300));
 tickSolo(s,.35);assert.equal(s.score,-10);assert.equal(s.total,-10);
 assert.equal(s.penalties,1);assert.equal(s.levelPenalties,1);assert.equal(s.hits,0);assert.equal(s.levelHits,0);
 assert.equal(s.targets.length,0);assert.equal(s.effects[0].points,-10);
 isolate(s,target(s,'still'));soloThrow(s,500,300);tickSolo(s,.35);
 assert.equal(s.score,0);assert.equal(s.total,0);assert.equal(s.hits,1);
});
test('Ignoring a red target or losing a partially hit target has no additional penalty',()=>{
 const s=playing(),red=target(s,'penalty');red.life=.1;isolate(s,red);tickSolo(s,.2);
 assert.equal(s.score,0);assert.equal(s.penalties,0);
 const t=target(s,'fast');t.life=.5;isolate(s,t);
 soloThrow(s,500,300);tickSolo(s,.35);assert.equal(s.score,10);tickSolo(s,.2);assert.equal(s.targets.length,0);assert.equal(s.score,10);
});
test('Red targets begin after introduction, never two at the same time',()=>{
 const s=playing();assert(s.targets.every(t=>t.kind!=='penalty'));
 s.targets=[];s.spawned=3;s.spawnAt=0;tickSolo(s,.03,()=>.05);
 assert.equal(s.targets.length,1);assert.equal(s.targets[0].kind,'penalty');assert.equal(s.targets[0].remaining,-10);
 s.spawnAt=0;tickSolo(s,.03,()=>.05);assert.equal(s.targets.filter(t=>t.kind==='penalty').length,1);
});
test('A penalty can cause a previously reached quota to fail',()=>{
 const s=playing();s.score=100;s.total=100;isolate(s,target(s,'penalty'));soloThrow(s,500,300);tickSolo(s,.35);
 tickSolo(s,60-s.elapsed,rng());assert.equal(s.phase,'failed');assert.equal(s.score,90);assert.equal(s.total,90);
});
test('Field matches wide and portrait aspect ratios; aiming uses the entire new width',()=>{
 const wide=soloFieldSize(900,300),portrait=soloFieldSize(300,900);
 assert.deepEqual(wide,{width:1800,height:600});assert.deepEqual(portrait,{width:600,height:1800});
 assert.equal(soloFieldSize(0,200),null);const s=playing();resizeSoloField(s,wide.width,wide.height);
 assert.equal(moveSoloAim(s,{x:1750,y:300},{x:1,y:0},1).x,1800);
 assert(soloThrow(s,1700,300));assert(!soloThrow(s,1801,300));
 const t=target(s,'still',1700,300);isolate(s,t);tickSolo(s,.35);assert.equal(s.score,10);
});
test('Resize remaps targets, pending throws and effects without distorting hitbox or resetting points',()=>{
 const s=playing(),t=target(s,'fast',500,300,60);isolate(s,t);soloThrow(s,500,300);tickSolo(s,.35);
 assert.equal(t.remaining,20);soloThrow(s,500,300);
 const ratio=resizeSoloField(s,1800,600);assert.deepEqual(ratio,{sx:1.8,sy:1});
 assert.equal(t.x,900);assert.equal(t.y,300);assert.equal(t.r,60);assert.equal(t.remaining,20);assert.equal(s.shots[0].x,900);
 tickSolo(s,.35);assert.equal(t.remaining,10);assert.equal(s.score,20);
 resizeSoloField(s,600,1200);assert.equal(t.x,300);assert.equal(t.y,600);assert.equal(t.r,60);assert.equal(s.score,20);
});
test('Misses never deduct points; invalid shots rejected',()=>{
 const s=playing();isolate(s,target(s));assert(!soloThrow(s,-1,0));assert(!soloThrow(s,NaN,300));assert(!soloThrow(s,1001,10));assert(soloThrow(s,0,0));tickSolo(s,.4);
 assert.equal(s.score,0);assert.equal(s.levelHits,0);assert.equal(s.levelThrows,1);
});
test('Once quota is met, keep scoring until exact 60s; next level resets only round values',()=>{
 const s=playing();for(let i=0;i<10;i++){isolate(s,target(s));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.02)}
 assert.equal(s.score,100);assert.equal(s.phase,'playing');
 isolate(s,target(s,'fall'));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.02);
 tickSolo(s,60-s.elapsed,rng());assert.equal(s.phase,'passed');assert.equal(s.total,110);assert.equal(s.highestCleared,1);
 assert(startSoloLevel(s));assert.equal(s.level,2);assert.equal(s.score,0);assert.equal(s.elapsed,0);assert.equal(s.total,110);assert.equal(s.hits,11);assert.equal(s.levelHits,0);assert.equal(s.phase,'countdown');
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
