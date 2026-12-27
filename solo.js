// Local, deterministic arcade simulation. No bot, opponent state or networking.
import {W,H,clamp,COUNTDOWN,AIM_SPEED} from './engine.js';
export const SOLO_SECONDS=60, SOLO_LEVELS=10, SOLO_FLIGHT=.34, SOLO_HIT_POINTS=10;
export const COTTON_MAGAZINE=10, COTTON_RELOAD=3, POWER_DAMAGE=20, POWER_PACK=5, POWER_PACK_COST=10;
export const ARENA_NAMES=Object.freeze(['Garten','Sonnenstrand','Spielplatz','Küchenchaos','Waldlichtung','Werkstatt','Schneedörfchen','Tropenlagune','Mondstation','Neon-Dachterrasse']);
export const TARGET_TYPES=Object.freeze({
 still:{points:10,color:'#74e9cf',label:'Erscheint'},
 fall:{points:20,color:'#f9cd73',label:'Fallend'},
 fast:{points:30,color:'#f6a0d8',label:'Schnell'},
 penalty:{points:-20,color:'#ff777f',label:'Meiden'}
});
export function levelRules(level){
 const n=clamp(Math.trunc(level)||1,1,SOLO_LEVELS)-1;
 return {goal:100+50*n,seconds:SOLO_SECONDS,maxTargets:Math.min(6,3+Math.floor(n/2)),
  radius:Math.max(43,72-n*2.7),speed:1+n*.075,life:Math.max(2.9,5.0-n*.17),
  interval:Math.max(.36,.88-n*.058)};
}
export function newSoloRun(){
 return {phase:'intro',paused:false,level:1,width:W,height:H,elapsed:0,countdown:COUNTDOWN,score:0,total:0,
  hits:0,throws:0,penalties:0,levelHits:0,levelThrows:0,levelPenalties:0,highestCleared:0,targets:[],shots:[],effects:[],
  nextId:1,spawnAt:0,spawned:0,coins:0,powerAmmo:0,weapon:'cotton',cottonAmmo:COTTON_MAGAZINE,reloadUntil:null,reward:null};
}
// Keep the virtual short side at 600 units, adapting the other axis to the actual viewport.
// A uniform SVG scale preserves circular hitboxes and original avatar aspect ratios.
export function soloFieldSize(pixelWidth,pixelHeight){
 if(!Number.isFinite(pixelWidth)||!Number.isFinite(pixelHeight)||pixelWidth<=0||pixelHeight<=0)return null;
 const scale=600/Math.min(pixelWidth,pixelHeight);
 return {width:pixelWidth*scale,height:pixelHeight*scale};
}
export function resizeSoloField(s,width,height){
 if(!s||!Number.isFinite(width)||!Number.isFinite(height)||width<300||height<300)return null;
 const sx=width/s.width,sy=height/s.height;
 if(Math.abs(sx-1)<1e-5&&Math.abs(sy-1)<1e-5)return null;
 s.width=width;s.height=height;
 for(const t of s.targets){t.x=clamp(t.x*sx,t.r,width-t.r);t.y=clamp(t.y*sy,t.r,height-t.r)}
 for(const q of [...s.shots,...s.effects]){q.x=clamp(q.x*sx,0,width);q.y=clamp(q.y*sy,0,height)}
 return {sx,sy};
}
export function moveSoloAim(s,aim,input,dt){
 return {x:clamp(aim.x+input.x*AIM_SPEED*dt,0,s.width),y:clamp(aim.y+input.y*AIM_SPEED*dt,0,s.height)};
}
export function startSoloLevel(s){
 if(!s||!['intro','passed'].includes(s.phase))return false;
 if(s.phase==='passed')s.level++;
 s.phase='countdown';s.paused=false;s.elapsed=0;s.countdown=COUNTDOWN;
 s.score=0;s.levelHits=0;s.levelThrows=0;s.levelPenalties=0;s.targets=[];s.shots=[];s.effects=[];
 s.spawnAt=0;s.spawned=0;s.cottonAmmo=COTTON_MAGAZINE;s.reloadUntil=null;s.weapon='cotton';s.reward=null;
 return true;
}
const range=(rng,a,b)=>a+(b-a)*rng();
function targetType(s,rng){
 // Three positive targets introduce the round; occasional clearly marked penalty targets follow.
 if(s.spawned===0)return 'still';
 if(s.spawned===1)return 'fall';
 if(s.spawned===2)return 'fast';
 const n=rng(),fastChance=Math.min(.29,.14+(s.level-1)*.017);
 const redLimit=s.level>=5?2:1;
 const negativeChance=s.targets.filter(t=>t.kind==='penalty').length>=redLimit?0:Math.min(.30,.20+(s.level-1)*.012);
 if(n<negativeChance)return 'penalty';
 return n<negativeChance+fastChance?'fast':n<negativeChance+fastChance+.36?'fall':'still';
}
function spawn(s,rng){
 const rule=levelRules(s.level);
 if(s.targets.length>=rule.maxTargets)return false;
 const kind=targetType(s,rng),type=TARGET_TYPES[kind];
 const r=rule.radius*(kind==='fast'?.85:kind==='fall'?.93:1);
 let candidate;
 for(let attempt=0;attempt<14;attempt++){
  const margin=r+14,W=s.width,H=s.height;
  let x=range(rng,margin,W-margin),y=range(rng,margin,H-margin),vx=0,vy=0,life=rule.life;
  if(kind==='fall'){y=margin;vy=range(rng,78,112)*rule.speed;life=10}
  if(kind==='fast'){
   // Enter above the thumb controls; moving targets can still traverse the whole field.
   y=Math.min(y,H-220-r*.2);
   const right=rng()<.5;x=right?margin:W-margin;vx=(right?1:-1)*range(rng,136,172)*rule.speed;life=10;
  }
  if((kind==='still'||kind==='penalty')&&y>H-220-r*.2&&(x<210+r*.2||x>W-210-r*.2))continue;
  candidate={id:s.nextId,kind,points:type.points,remaining:type.points,avatar:Math.min(14,Math.floor(rng()*15)),x,y,r,vx,vy,born:s.elapsed,life};
  if(s.targets.every(t=>Math.hypot(x-t.x,y-t.y)>r+t.r+9)){
   s.nextId++;s.spawned++;s.targets.push(candidate);return true;
  }
 }
 return false;
}
// A throw consumes one round at launch, even when it misses. The impact remembers its weapon.
export function cottonReloadLeft(s){return s.reloadUntil===null?0:Math.max(0,s.reloadUntil-s.elapsed)}
function updateReload(s){
 if(s.reloadUntil!==null&&s.elapsed>=s.reloadUntil-1e-8){
  s.reloadUntil=null;s.cottonAmmo=COTTON_MAGAZINE;
 }
}
export function selectSoloWeapon(s,weapon){
 if(!s||s.phase!=='playing'||s.paused||!['cotton','power'].includes(weapon))return false;
 if(weapon==='power'&&s.powerAmmo<=0)return false;
 s.weapon=weapon;return true;
}
export function soloCanThrow(s){
 return !!s&&s.phase==='playing'&&!s.paused&&s.elapsed<SOLO_SECONDS&&s.shots.length<256&&
  (s.weapon==='power'?s.powerAmmo>0:s.cottonAmmo>0&&s.reloadUntil===null);
}
export function soloThrow(s,x,y){
 if(!s||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>s.width||y<0||y>s.height||!soloCanThrow(s))return false;
 const weapon=s.weapon,damage=weapon==='power'?POWER_DAMAGE:SOLO_HIT_POINTS;
 if(weapon==='power'){
  s.powerAmmo--;if(s.powerAmmo===0)s.weapon='cotton';
 }else{
  s.cottonAmmo--;if(s.cottonAmmo===0)s.reloadUntil=s.elapsed+COTTON_RELOAD;
 }
 s.throws++;s.levelThrows++;
 s.shots.push({id:s.nextId++,x,y,t:s.elapsed,impact:s.elapsed+SOLO_FLIGHT,weapon,damage});
 return true;
}
export function soloAccuracy(s){return s.levelThrows?Math.round(s.levelHits/s.levelThrows*100):0}
export function levelReward(s){
 const accuracy=soloAccuracy(s),base=Math.floor(Math.max(0,s.score)/10);
 const bonus=accuracy>=90?10:accuracy>=75?5:accuracy>=60?2:0;
 return {base,bonus,accuracy,total:base+bonus};
}
export function buyPowerAmmo(s,count){
 if(!s||s.phase!=='passed'||!Number.isSafeInteger(count)||count<=0||count%POWER_PACK!==0)return false;
 const cost=count/POWER_PACK*POWER_PACK_COST;
 if(!Number.isSafeInteger(cost)||cost>s.coins)return false;
 s.coins-=cost;s.powerAmmo+=count;return true;
}
function impact(s,q){
 let hit=null,best=Infinity;
 for(const t of s.targets){
  const ratio=Math.hypot(q.x-t.x,q.y-t.y)/t.r;
  if(ratio<=1&&ratio<best){best=ratio;hit=t}
 }
 let points=0;
 if(hit){
  if(hit.kind==='penalty'){
   points=hit.remaining;hit.remaining=0;s.penalties++;s.levelPenalties++;
  }else{
   // Earn each hit's actual value. Only a depleted target disappears.
   points=Math.min(q.damage,hit.remaining);
   hit.remaining-=points;s.hits++;s.levelHits++;
  }
  s.score+=points;s.total+=points;
  if(hit.remaining===0)s.targets=s.targets.filter(t=>t.id!==hit.id);
 }
 s.effects.push({id:q.id,x:q.x,y:q.y,time:s.elapsed,points});
}
function finish(s){
 s.elapsed=SOLO_SECONDS;
 if(s.score>=levelRules(s.level).goal){
  s.highestCleared=s.level;s.phase=s.level===SOLO_LEVELS?'complete':'passed';
  s.reward=levelReward(s);s.coins+=s.reward.total;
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
  rest-=step;s.elapsed=Math.min(SOLO_SECONDS,s.elapsed+step);updateReload(s);
  for(const t of s.targets){t.x+=t.vx*step;t.y+=t.vy*step}
  s.targets=s.targets.filter(t=>s.elapsed-t.born<t.life&&t.x>=t.r&&t.x<=s.width-t.r&&t.y>=t.r&&t.y<=s.height-t.r);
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
