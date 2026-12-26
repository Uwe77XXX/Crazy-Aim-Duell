// Local, deterministic arcade simulation. No bot, opponent state or networking.
import {W,H,clamp,COUNTDOWN} from './engine.js';
export const SOLO_SECONDS=60, SOLO_LEVELS=10, SOLO_FLIGHT=.34;
export const TARGET_TYPES=Object.freeze({
 still:{points:10,color:'#74e9cf',label:'Erscheint'},
 fall:{points:15,color:'#f9cd73',label:'Fallend'},
 fast:{points:20,color:'#f6a0d8',label:'Schnell'}
});
export function levelRules(level){
 const n=clamp(Math.trunc(level)||1,1,SOLO_LEVELS)-1;
 return {goal:100+50*n,seconds:SOLO_SECONDS,maxTargets:Math.min(6,3+Math.floor(n/2)),
  radius:Math.max(43,72-n*2.7),speed:1+n*.075,life:Math.max(2.9,5.0-n*.17),
  interval:Math.max(.36,.88-n*.058)};
}
export function newSoloRun(){
 return {phase:'intro',paused:false,level:1,elapsed:0,countdown:COUNTDOWN,score:0,total:0,
  hits:0,throws:0,levelHits:0,levelThrows:0,highestCleared:0,targets:[],shots:[],effects:[],
  nextId:1,spawnAt:0,spawned:0};
}
export function startSoloLevel(s){
 if(!s||!['intro','passed'].includes(s.phase))return false;
 if(s.phase==='passed')s.level++;
 s.phase='countdown';s.paused=false;s.elapsed=0;s.countdown=COUNTDOWN;
 s.score=0;s.levelHits=0;s.levelThrows=0;s.targets=[];s.shots=[];s.effects=[];
 s.spawnAt=0;s.spawned=0;
 return true;
}
const range=(rng,a,b)=>a+(b-a)*rng();
function targetType(s,rng){
 // An easy first target, then one falling target. Later targets mix all three classes.
 if(s.spawned===0)return 'still';
 if(s.spawned===1)return 'fall';
 if(s.spawned===2)return 'fast';
 const n=rng(),fastChance=Math.min(.39,.14+(s.level-1)*.025);
 return n<fastChance?'fast':n<fastChance+.40?'fall':'still';
}
function spawn(s,rng){
 const rule=levelRules(s.level);
 if(s.targets.length>=rule.maxTargets)return false;
 const kind=targetType(s,rng),type=TARGET_TYPES[kind];
 const r=rule.radius*(kind==='fast'?.85:kind==='fall'?.93:1);
 let candidate;
 for(let attempt=0;attempt<14;attempt++){
  const margin=r+14;
  let x=range(rng,margin,W-margin),y=range(rng,margin,H-margin),vx=0,vy=0,life=rule.life;
  if(kind==='fall'){y=margin;vy=range(rng,78,112)*rule.speed;life=10}
  if(kind==='fast'){
   const right=rng()<.5;x=right?margin:W-margin;vx=(right?1:-1)*range(rng,136,172)*rule.speed;life=10;
  }
  candidate={id:s.nextId,kind,points:type.points,avatar:Math.min(14,Math.floor(rng()*15)),x,y,r,vx,vy,born:s.elapsed,life};
  if(s.targets.every(t=>Math.hypot(x-t.x,y-t.y)>r+t.r+9)){
   s.nextId++;s.spawned++;s.targets.push(candidate);return true;
  }
 }
 return false;
}
export function soloThrow(s,x,y){
 if(!s||s.phase!=='playing'||s.paused||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W||y<0||y>H||s.elapsed>=SOLO_SECONDS||s.shots.length>=256)return false;
 s.throws++;s.levelThrows++;
 s.shots.push({id:s.nextId++,x,y,t:s.elapsed,impact:s.elapsed+SOLO_FLIGHT});
 return true;
}
function impact(s,q){
 let hit=null,best=Infinity;
 for(const t of s.targets){
  const ratio=Math.hypot(q.x-t.x,q.y-t.y)/t.r;
  if(ratio<=1&&ratio<best){best=ratio;hit=t}
 }
 if(hit){
  s.targets=s.targets.filter(t=>t.id!==hit.id);
  s.score+=hit.points;s.total+=hit.points;s.hits++;s.levelHits++;
 }
 s.effects.push({id:q.id,x:q.x,y:q.y,time:s.elapsed,points:hit?.points||0});
}
function finish(s){
 s.elapsed=SOLO_SECONDS;
 if(s.score>=levelRules(s.level).goal){
  s.highestCleared=s.level;s.phase=s.level===SOLO_LEVELS?'complete':'passed';
 }else s.phase='failed';
 s.shots=[];s.targets=[];s.paused=false;
}
export function tickSolo(s,dt,rng=Math.random){
 if(!s||s.paused||!Number.isFinite(dt)||dt<=0||!['countdown','playing'].includes(s.phase))return;
 // Substeps preserve flight collision and exact level time even when rendering stutters.
 let rest=dt;
 while(rest>1e-8&&['countdown','playing'].includes(s.phase)){
  if(s.phase==='countdown'){
   const step=Math.min(rest,s.countdown);rest-=step;s.countdown-=step;
   if(s.countdown<=1e-8){
    s.countdown=0;s.phase='playing';spawn(s,rng);spawn(s,rng);s.spawnAt=levelRules(s.level).interval;
   }
   continue;
  }
  const step=Math.min(rest,.025,SOLO_SECONDS-s.elapsed);
  rest-=step;s.elapsed=Math.min(SOLO_SECONDS,s.elapsed+step);
  for(const t of s.targets){t.x+=t.vx*step;t.y+=t.vy*step}
  s.targets=s.targets.filter(t=>s.elapsed-t.born<t.life&&t.x>=t.r&&t.x<=W-t.r&&t.y>=t.r&&t.y<=H-t.r);
  const pending=[];
  for(const q of s.shots){
   if(q.impact<=s.elapsed+1e-8)impact(s,q);
   else pending.push(q);
  }
  s.shots=pending;
  s.effects=s.effects.filter(e=>s.elapsed-e.time<.72).slice(-100);
  if(s.elapsed>=SOLO_SECONDS-1e-8){finish(s);break}
  if(s.elapsed>=s.spawnAt){
   const made=spawn(s,rng);
   s.spawnAt=s.elapsed+(made?levelRules(s.level).interval:.16);
  }
 }
}
