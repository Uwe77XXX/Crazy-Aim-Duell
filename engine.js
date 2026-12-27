// Crazy Aim Duell: independent host-authoritative real-time game.
export const VERSION='0.4.1', W=1000,H=600, HP=100, DAMAGE=5, FLIGHT=.42,
 MOVE_SPEED=290,AIM_SPEED=480,RX=55,RY=67, COUNTDOWN=3;
export const COTTON_MAGAZINE=20, RELOAD_INTERVAL=.5;
// Both modes use the same timed magazine. Only simulation ticks can refill it.
export function setReload(p,held){
 if(typeof held!=='boolean')return false;
 if(p.reloading!==held){p.reloading=held;p.reloadProgress=0}
 return true;
}
export function tickReload(p,dt){
 if(!p.reloading||p.cottonAmmo>=COTTON_MAGAZINE){p.reloadProgress=0;return}
 p.reloadProgress+=dt;
 while(p.reloadProgress>=RELOAD_INTERVAL-1e-8&&p.cottonAmmo<COTTON_MAGAZINE){
  p.reloadProgress=Math.max(0,p.reloadProgress-RELOAD_INTERVAL);p.cottonAmmo++;
 }
 if(p.cottonAmmo>=COTTON_MAGAZINE)p.reloadProgress=0;
}
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function vector(x,y){
 if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const n=Math.hypot(x,y);return n>1?{x:x/n,y:y/n}:{x,y};
}
export function limitPosition(x,y){return {x:clamp(x,80,W-80),y:clamp(y,89,H-89)}}
export function moveAim(aim,input,dt){
 return {x:clamp(aim.x+input.x*AIM_SPEED*dt,0,W),y:clamp(aim.y+input.y*AIM_SPEED*dt,0,H)};
}
function player(p,seat){
 return {name:String(p?.name||'Spieler').slice(0,20),avatar:clamp(Math.trunc(Number(p?.avatar)||0),0,14),
 x:seat===0?W*.32:W*.68,y:seat===0?H*.57:H*.43,dx:0,dy:0,inputAt:0,lp:HP,ready:false,throws:0,hits:0,damage:0,cottonAmmo:COTTON_MAGAZINE,reloading:false,reloadProgress:0,reloadAt:0};
}
export function newMatch(profiles,{bot=false}={}){
 return {phase:'briefing',phaseId:1,players:profiles.map(player),time:0,battleStarted:null,left:null,paused:false,winner:null,
 shots:[],events:[],nextId:1,bot,botAt:0,botMoveAt:0,botAim:{x:W*.5,y:H*.5}};
}
function event(s,type,seat,x,y,damage=0){
 s.events.push({id:s.nextId++,type,seat,x,y,damage,time:s.time});
 s.events=s.events.slice(-40);
}
function shoot(s,seat,x,y){
 const p=s.players[seat];
 if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W||y<0||y>H)return false;
 if(p.cottonAmmo<=0||p.reloading)return false;
 // Safety cap against malformed automated floods; no cooldown between loaded shots.
 if(s.shots.filter(q=>q.seat===seat).length>=256)return false;
 p.cottonAmmo--;p.throws++;s.shots.push({id:s.nextId++,seat,x,y,startX:p.x,startY:p.y,t:s.time,impact:s.time+FLIGHT});
 return true;
}
export function stopMovement(s){for(const p of s.players){p.dx=0;p.dy=0;p.inputAt=s.time;setReload(p,false)}}
export function action(s,seat,a){
 if(!s||s.paused||!a||!Number.isInteger(seat)||seat<0||seat>1||a.phaseId!==s.phaseId)return false;
 const p=s.players[seat];
 if(s.phase==='briefing'&&a.type==='ready'){p.ready=true;return true}
 if(s.phase!=='battle'||p.lp<=0)return false;
 if(a.type==='move'){
  const v=vector(a.x,a.y);if(!v)return false;
  p.dx=v.x;p.dy=v.y;p.inputAt=s.time;return true;
 }
 if(a.type==='reload'){if(!setReload(p,a.held))return false;p.reloadAt=s.time;return true}
 if(a.type==='throw')return shoot(s,seat,a.x,a.y);
 return false;
}
function startCountdown(s){s.phase='countdown';s.phaseId++;s.left=COUNTDOWN;stopMovement(s)}
function startBattle(s){s.phase='battle';s.phaseId++;s.left=null;s.battleStarted=s.time;s.botAt=s.time+.85;s.botMoveAt=s.time;stopMovement(s)}
function runBot(s,dt){
 const b=s.players[1],p=s.players[0];
 if(s.time>=s.botMoveAt){
  let angle=Math.random()*Math.PI*2;
  const incoming=s.shots.find(q=>q.seat===0&&Math.hypot((q.x-b.x)/RX,(q.y-b.y)/RY)<1.5&&q.impact-s.time>.17);
  if(incoming&&Math.random()<.58){
   angle=Math.atan2(b.y-incoming.y,b.x-incoming.x)+(Math.random()-.5)*.8;
  }
  if(b.x<130)angle=0;if(b.x>W-130)angle=Math.PI;
  if(b.y<125)angle=Math.PI/2;if(b.y>H-125)angle=-Math.PI/2;
  const speed=.45+Math.random()*.45;
  b.dx=Math.cos(angle)*speed;b.dy=Math.sin(angle)*speed;b.inputAt=s.time;
  s.botMoveAt=s.time+.22+Math.random()*.45;
 }
 const targetX=clamp(p.x+p.dx*MOVE_SPEED*.12,0,W),targetY=clamp(p.y+p.dy*MOVE_SPEED*.12,0,H);
 const dx=targetX-s.botAim.x,dy=targetY-s.botAim.y,dist=Math.hypot(dx,dy),max=370*dt;
 if(dist>0){s.botAim.x+=dx*Math.min(1,max/dist);s.botAim.y+=dy*Math.min(1,max/dist)}
 // The bot uses exactly the same magazine rules, automatically holding reload
 // whenever its ammo is low. It can still dodge and aim during this time.
 if(b.reloading){
  if(b.cottonAmmo>=COTTON_MAGAZINE)setReload(b,false);
  else {b.reloadAt=s.time;return}
 }else if(b.cottonAmmo<=3){setReload(b,true);b.reloadAt=s.time;return}
 if(s.time>=s.botAt){
  // The bot must aim and may miss.
  shoot(s,1,clamp(s.botAim.x+(Math.random()-.5)*75,0,W),clamp(s.botAim.y+(Math.random()-.5)*75,0,H));
  s.botAt=s.time+.48+Math.random()*.5;
 }
}
export function tick(s,dt){
 if(!s||s.paused||s.phase==='ended')return;
 dt=clamp(dt,0,.1);s.time+=dt;
 if(s.phase==='briefing'){if(s.bot)s.players[1].ready=true;if(s.players.every(p=>p.ready))startCountdown(s);return}
 if(s.phase==='countdown'){s.left=Math.max(0,s.left-dt);if(s.left<=1e-8)startBattle(s);return}
 if(s.phase!=='battle')return;
 if(s.bot)runBot(s,dt);
 for(const p of s.players){
  // Prevent a held movement from surviving an interrupted connection.
  if(s.time-p.inputAt>.65){p.dx=0;p.dy=0}
  if(s.time-p.reloadAt>.65)setReload(p,false);
  tickReload(p,dt);
  const pos=limitPosition(p.x+p.dx*MOVE_SPEED*dt,p.y+p.dy*MOVE_SPEED*dt);p.x=pos.x;p.y=pos.y;
 }
 const pending=[];
 for(const q of s.shots){
  if(q.impact>s.time+1e-8){pending.push(q);continue}
  const enemy=1-q.seat,p=s.players[enemy],a=s.players[q.seat];
  const r=Math.hypot((q.x-p.x)/RX,(q.y-p.y)/RY);
  if(r<=1&&p.lp>0){
   const amount=Math.min(DAMAGE,p.lp);p.lp-=amount;a.hits++;a.damage+=amount;
   event(s,'hit',enemy,q.x,q.y,amount);
  }else event(s,'miss',enemy,q.x,q.y);
 }
 s.shots=pending;
 // Evaluate both players after all impacts of the same simulation tick.
 if(s.players.some(p=>p.lp===0)){s.phase='ended';s.phaseId++;s.winner=s.players.every(p=>p.lp===0)?-1:s.players.findIndex(p=>p.lp>0);s.shots=[];stopMovement(s)}
}
export function view(s){
 if(!s)return null;
 const {botAt,botMoveAt,botAim,...visible}=s;
 return {...visible,players:s.players.map(p=>({...p})),shots:s.shots.map(q=>({...q})),events:s.events.map(e=>({...e}))};
}
