import test from 'node:test';
import assert from 'node:assert/strict';
import {newSoloRun,startSoloLevel,tickSolo,soloThrow,levelRules,TARGET_TYPES,SOLO_LEVELS,SOLO_SECONDS,SOLO_FLIGHT,SOLO_HIT_POINTS,soloFieldSize,resizeSoloField,moveSoloAim,COTTON_MAGAZINE,POWER_DAMAGE,POWER_PACK,POWER_PACK_COST,setSoloReload,selectSoloWeapon,soloCanThrow,soloAccuracy,levelReward,buyPowerAmmo,ARENA_NAMES} from '../solo.js';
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
test('Shots within the magazine have no cooldown; one target scores at most once despite same instant shots',()=>{
 const s=playing();isolate(s,target(s));for(let i=0;i<8;i++)assert(soloThrow(s,500,300));
 tickSolo(s,SOLO_FLIGHT-.01);assert.equal(s.score,0);tickSolo(s,.02);
 assert.equal(s.score,10);assert.equal(s.total,10);assert.equal(s.levelThrows,8);assert.equal(s.levelHits,1);assert.equal(s.targets.length,0);
});
test('Moving targets are hit at impact, not when launched',()=>{
 const s=playing();isolate(s,target(s,'fast',500,300,40,170));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,0);
 const t=s.targets[0];soloThrow(s,t.x+t.vx*SOLO_FLIGHT,t.y);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,0);assert.equal(s.hits,1);assert.equal(s.targets[0].remaining,20);
});
test('10, 20 and 30 point targets require respectively one, two and three hits; remaining points update',()=>{
 const s=playing();
 for(const kind of ['still','fall','fast']){
  const t=target(s,kind),value=t.remaining;isolate(s,t);
  const old=s.score;
  for(let i=1;i<=value/SOLO_HIT_POINTS;i++){
   assert(soloThrow(s,500,300));tickSolo(s,SOLO_FLIGHT+.01);
   assert.equal(s.score,old+(i*10===value?value:0));assert.equal(t.remaining,value-i*10);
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
 soloThrow(s,515,300);tickSolo(s,SOLO_FLIGHT+.01);assert.equal(s.score,0);assert.equal(s.targets.length,2);
 assert.equal(s.targets[0].remaining,10);assert.equal(s.targets[1].remaining,20);
});
test('Red target deducts 20 per impact, even below zero, and stays until expiry',()=>{
 const s=playing();isolate(s,target(s,'penalty'));
 for(let i=0;i<4;i++)assert(soloThrow(s,500,300));
 tickSolo(s,.35);assert.equal(s.score,-80);assert.equal(s.total,-80);
 assert.equal(s.penalties,4);assert.equal(s.levelPenalties,4);assert.equal(s.hits,0);assert.equal(s.levelHits,0);
 assert.equal(s.targets.length,1);assert.equal(s.targets[0].remaining,-20);assert(s.effects.every(e=>e.points===-20));
 isolate(s,target(s,'still'));soloThrow(s,500,300);tickSolo(s,.35);
 assert.equal(s.score,-70);assert.equal(s.total,-70);assert.equal(s.hits,1);
});
test('Ignoring a red target or losing a partially hit target has no additional penalty',()=>{
 const s=playing(),red=target(s,'penalty');red.life=.1;isolate(s,red);tickSolo(s,.2);
 assert.equal(s.score,0);assert.equal(s.penalties,0);
 const t=target(s,'fast');t.life=.5;isolate(s,t);
 soloThrow(s,500,300);tickSolo(s,.35);assert.equal(s.score,0);tickSolo(s,.2);assert.equal(s.targets.length,0);assert.equal(s.score,0);
});
test('Red targets begin after introduction, never two at the same time',()=>{
 const s=playing();assert(s.targets.every(t=>t.kind!=='penalty'));
 s.targets=[];s.spawned=3;s.spawnAt=0;tickSolo(s,.03,()=>.05);
 assert.equal(s.targets.length,1);assert.equal(s.targets[0].kind,'penalty');assert.equal(s.targets[0].remaining,-20);
 s.spawnAt=0;tickSolo(s,.03,()=>.05);assert.equal(s.targets.filter(t=>t.kind==='penalty').length,1);
});
test('A penalty can cause a previously reached quota to fail',()=>{
 const s=playing();s.score=100;s.total=100;isolate(s,target(s,'penalty'));soloThrow(s,500,300);tickSolo(s,.35);
 tickSolo(s,60-s.elapsed,rng());assert.equal(s.phase,'failed');assert.equal(s.score,80);assert.equal(s.total,80);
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
 tickSolo(s,.35);assert.equal(t.remaining,10);assert.equal(s.score,0);
 resizeSoloField(s,600,1200);assert.equal(t.x,300);assert.equal(t.y,600);assert.equal(t.r,60);assert.equal(s.score,0);
});
test('Misses never deduct points; invalid shots rejected',()=>{
 const s=playing();isolate(s,target(s));assert(!soloThrow(s,-1,0));assert(!soloThrow(s,NaN,300));assert(!soloThrow(s,1001,10));assert(soloThrow(s,0,0));tickSolo(s,.4);
 assert.equal(s.score,0);assert.equal(s.levelHits,0);assert.equal(s.levelThrows,1);
});
test('Once quota is met, keep scoring until exact 60s; next level resets only round values',()=>{
 const s=playing();for(let i=0;i<10;i++){isolate(s,target(s));soloThrow(s,500,300);tickSolo(s,SOLO_FLIGHT+.02)}
 assert.equal(s.score,100);assert.equal(s.phase,'playing');
 tickSolo(s,3,rng());isolate(s,target(s,'fall'));assert(soloThrow(s,500,300));assert(soloThrow(s,500,300));tickSolo(s,SOLO_FLIGHT+.02);
 tickSolo(s,60-s.elapsed,rng());assert.equal(s.phase,'passed');assert.equal(s.total,120);assert.equal(s.highestCleared,1);
 assert(startSoloLevel(s));assert.equal(s.level,2);assert.equal(s.score,0);assert.equal(s.elapsed,0);assert.equal(s.total,120);assert.equal(s.hits,12);assert.equal(s.levelHits,0);assert.equal(s.phase,'countdown');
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

test('20 standard throws empty magazine; no automatic reload; hold for two rounds per second',()=>{
 const s=playing();s.targets=[];s.spawnAt=100;
 for(let i=0;i<COTTON_MAGAZINE;i++)assert(soloThrow(s,0,0));
 assert.equal(s.cottonAmmo,0);assert.equal(s.levelThrows,20);assert(!soloCanThrow(s));assert(!soloThrow(s,0,0));
 tickSolo(s,4);assert.equal(s.cottonAmmo,0);
 assert(setSoloReload(s,true));tickSolo(s,.49);assert.equal(s.cottonAmmo,0);
 tickSolo(s,.01);assert.equal(s.cottonAmmo,1);tickSolo(s,.5);assert.equal(s.cottonAmmo,2);
 assert(!soloThrow(s,0,0));setSoloReload(s,false);assert(soloThrow(s,0,0));assert.equal(s.cottonAmmo,1);
});
test('Top up a partial magazine; releasing cancels partial time; pause/reset and turbo economy',()=>{
 const s=playing();s.spawnAt=100;s.powerAmmo=2;
 for(let i=0;i<5;i++)assert(soloThrow(s,0,0));assert.equal(s.cottonAmmo,15);
 assert(setSoloReload(s,true));tickSolo(s,1.25);assert.equal(s.cottonAmmo,17);
 setSoloReload(s,false);tickSolo(s,2);assert.equal(s.cottonAmmo,17);
 setSoloReload(s,true);tickSolo(s,.25);assert.equal(s.cottonAmmo,17);
 s.paused=true;tickSolo(s,5);assert.equal(s.cottonAmmo,17);assert(!setSoloReload(s,true));
 setSoloReload(s,false);s.paused=false;
 assert(selectSoloWeapon(s,'power'));assert(soloThrow(s,0,0));assert.equal(s.powerAmmo,1);
 setSoloReload(s,true);assert(!soloThrow(s,0,0));tickSolo(s,10);assert.equal(s.cottonAmmo,20);assert.equal(s.powerAmmo,1);
 setSoloReload(s,false);assert(soloThrow(s,0,0));assert.equal(s.powerAmmo,0);
 s.phase='passed';assert(startSoloLevel(s));assert.equal(s.cottonAmmo,20);assert.equal(s.reloading,false);assert.equal(s.weapon,'cotton');
});
test('Power ammo doubles damage, deducts on a miss, remembers weapon in flight, and falls back when empty',()=>{
 const s=playing();isolate(s,target(s,'fast'));assert(!selectSoloWeapon(s,'power'));
 s.powerAmmo=3;assert(selectSoloWeapon(s,'power'));assert(soloThrow(s,500,300));
 assert(selectSoloWeapon(s,'cotton'));tickSolo(s,.35);assert.equal(s.score,0);assert.equal(s.targets[0].remaining,10);assert.equal(s.hits,1);
 assert(selectSoloWeapon(s,'power'));assert(soloThrow(s,500,300));tickSolo(s,.35);assert.equal(s.score,30);assert.equal(s.hits,2);assert.equal(s.targets.length,0);
 assert(soloThrow(s,0,0));assert.equal(s.powerAmmo,0);assert.equal(s.weapon,'cotton');tickSolo(s,.35);assert.equal(s.score,30);assert.equal(s.levelThrows,3);
 assert.equal(s.cottonAmmo,20);assert(!selectSoloWeapon(s,'power'));
});
test('Turbo hit against red gives the same -20 penalty and consumes ammo',()=>{
 const s=playing();isolate(s,target(s,'penalty'));s.powerAmmo=1;selectSoloWeapon(s,'power');
 assert(soloThrow(s,500,300));tickSolo(s,.35);
 assert.equal(s.total,-20);assert.equal(s.hits,0);assert.equal(s.levelPenalties,1);assert.equal(s.powerAmmo,0);
});
test('Accuracy rewards have distinct tiers; score converts at ten points per coin',()=>{
 for(const [h,t,b] of [[0,0,0],[5,10,0],[6,10,2],[15,20,5],[9,10,10],[10,10,10]]){
  const s=playing();s.score=157;s.levelHits=h;s.levelThrows=t;
  assert.equal(soloAccuracy(s),t?Math.round(h/t*100):0);
  assert.deepEqual(levelReward(s),{base:15,bonus:b,accuracy:t?Math.round(h/t*100):0,total:15+b});
 }
});
test('Successful result awards coins exactly once; five-shot purchases, budget, carrying balance',()=>{
 const s=playing();s.score=150;s.total=150;s.levelHits=9;s.levelThrows=10;
 assert(!buyPowerAmmo(s,5));s.elapsed=59.9;tickSolo(s,.1);
 assert.equal(s.phase,'passed');assert.equal(s.coins,25);assert.equal(s.reward.bonus,10);
 tickSolo(s,20);assert.equal(s.coins,25);
 for(const n of [0,-5,1,2.5,6,Infinity,15,NaN])assert(!buyPowerAmmo(s,n));
 assert(buyPowerAmmo(s,10));assert.equal(s.coins,5);assert.equal(s.powerAmmo,10);
 assert(!buyPowerAmmo(s,5));assert.equal(s.score,150);assert.equal(s.total,150);
 assert(startSoloLevel(s));assert.equal(s.level,2);assert.equal(s.score,0);assert.equal(s.coins,5);assert.equal(s.powerAmmo,10);
 assert(!buyPowerAmmo(s,5));
});
test('No reward or shop when level fails; each run starts with empty pocket and full magazine',()=>{
 const s=playing();s.score=90;s.levelHits=9;s.levelThrows=10;s.elapsed=59.9;tickSolo(s,.1);
 assert.equal(s.phase,'failed');assert.equal(s.coins,0);assert.equal(s.reward,null);assert(!buyPowerAmmo(s,5));
 const fresh=newSoloRun();assert.equal(fresh.coins,0);assert.equal(fresh.powerAmmo,0);assert.equal(fresh.cottonAmmo,20);
 assert.equal(ARENA_NAMES.length,SOLO_LEVELS);assert.equal(new Set(ARENA_NAMES).size,SOLO_LEVELS);
});
