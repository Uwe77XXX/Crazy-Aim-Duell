import {W,H,clamp,vector,VERSION} from './engine.js';
import {bindHold} from './hold.js';
import {avatarArt} from './avatars.js';
import {newSoloRun,startSoloLevel,tickSolo,soloThrow,levelRules,TARGET_TYPES,SOLO_SECONDS,SOLO_FLIGHT,SOLO_LEVELS,SOLO_HIT_POINTS,soloFieldSize,resizeSoloField,moveSoloAim,COTTON_MAGAZINE,POWER_DAMAGE,POWER_PACK,POWER_PACK_COST,ARENA_NAMES,setSoloReload,selectSoloWeapon,soloCanThrow,soloAccuracy,buyPowerAmmo} from './solo.js';

const NS='http://www.w3.org/2000/svg';
const node=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const attr=(el,values)=>{for(const [k,v] of Object.entries(values))el.setAttribute(k,v)};
const $=id=>document.getElementById(id);
const pointsText=n=>n<0?'−'+Math.abs(n):String(n);
const legend=()=>Object.values(TARGET_TYPES).map(t=>'<span style="--target-color:'+t.color+'"><i></i><b>'+pointsText(t.points)+'</b> '+t.label+'</span>').join('');
const header=title=>'<header class="page-head"><div class="brand"><span class="brand-icon">⊕</span> CRAZY AIM <span>DUELL</span></div><small>'+title+' · V'+VERSION+'</small></header>';
const stat=(label,value)=>'<div class="solo-stat"><small>'+label+'</small><strong>'+value+'</strong></div>';
const finiteRecord=value=>Number.isFinite(value)&&value>=0?Math.floor(value):0;
const arenaPath=level=>'./assets/arenas/level-'+String(level).padStart(2,'0')+'.webp';
export function createSoloController({app,onHome,beep,buzz,wake,releaseWake,read,store}){
 let run=null,active=false,frame=0,lastNow=0,controller=null,aim={x:W/2,y:H/2},stick={x:0,y:0},held=null,pad=null,knob=null,keys=new Set(),scene=null,lastHitId=0,fieldObserver=null;
 let record={best:0,cleared:0},music=null,musicOn=true,releaseReload=null,pointerReload=false,keyReload=false;
 function musicLabel(){return musicOn?'🎵 Musik an':'🔇 Musik aus'}
 function playMusic(){
  if(!musicOn||typeof Audio!=='function')return;
  try{if(!music){music=new Audio(new URL('./assets/solo-music.mp3',import.meta.url).href);music.loop=true;music.preload='auto';music.volume=.48}music.play()?.catch(()=>{})}catch{}
 }
 function pauseMusic(reset=false){if(!music)return;try{music.pause();if(reset)music.currentTime=0}catch{}}
 function bindMusicButton(){const el=$('soloMusic');if(!el)return;el.textContent=musicLabel();el.setAttribute('aria-pressed',String(musicOn));el.onclick=()=>{musicOn=!musicOn;store('cad-solo-music',musicOn);el.textContent=musicLabel();el.setAttribute('aria-pressed',String(musicOn));if(!musicOn)pauseMusic();else if(run&&['countdown','playing'].includes(run.phase)&&!run.paused)playMusic()}}
 function getRecord(){
  const raw=read('cad-solo-record',{})||{};
  record={best:finiteRecord(raw.best),cleared:Math.min(SOLO_LEVELS,finiteRecord(raw.cleared))};
 }
 function saveRecord(){
  if(!run)return;
  const best=Math.max(record.best,run.total),cleared=Math.max(record.cleared,run.highestCleared);
  if(best!==record.best||cleared!==record.cleared){record={best,cleared};store('cad-solo-record',record)}
 }
 function toggleReload(){
  if(run){setSoloReload(run,pointerReload||keyReload);renderWeapons()}
 }
 function clearInput(){
  clearAim();pointerReload=false;keyReload=false;releaseReload?.();
  if(run)setSoloReload(run,false);
 }
 function clearAim(){
  const p=held;held=null;stick={x:0,y:0};keys.clear();
  if(p!==null&&pad?.hasPointerCapture(p))try{pad.releasePointerCapture(p)}catch{}
  if(knob)knob.style.transform='translate(-50%,-50%)';
 }
 function stop(){
  if(!active)return;
  saveRecord();pauseMusic(true);active=false;fieldObserver?.disconnect();fieldObserver=null;cancelAnimationFrame(frame);frame=0;lastNow=0;
  clearInput();releaseReload=null;controller?.abort();controller=null;scene=null;run=null;pad=null;knob=null;
  releaseWake();
 }
 function bindEvents(){
  controller=new AbortController();const opts={signal:controller.signal};
  window.addEventListener('keydown',e=>{
   if(!active||!run||run.phase!=='playing'||run.paused)return;
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   if(k==='r'){e.preventDefault();keyReload=true;toggleReload();return}
   if(k==='1'||k==='2'){e.preventDefault();if(!e.repeat&&selectSoloWeapon(run,k==='1'?'cotton':'power'))renderWeapons();return}
   if(['a','d','w','s','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(k)){
    e.preventDefault();if(k===' '){if(!e.repeat)fire()}else keys.add(k);
   }
  },opts);
  window.addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keys.delete(k);if(k==='r'){keyReload=false;toggleReload()}},opts);
  window.addEventListener('blur',clearInput,opts);
  window.addEventListener('resize',()=>{if(scene&&fitField())renderFrame()},opts);
  document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState!=='visible'&&['countdown','playing'].includes(run?.phase))pause();
  },opts);
 }
 function show(){
  stop();active=true;run=newSoloRun();musicOn=read('cad-solo-music',true)!==false;getRecord();bindEvents();
  app.innerHTML='<section class="page narrow solo-page">'+header('Singleplayer')+
   '<section class="panel solo-intro"><div class="solo-intro-hero"><div><h1>Zieljagd</h1><p>Triff die verrückten Figuren, bevor sie verschwinden. Du hast pro Level 60 Sekunden.</p></div><div class="solo-preview">'+avatarArt(8,78)+'<span>⊕</span>'+avatarArt(0,78)+'</div></div>'+
   '<div class="solo-summary">'+stat('Zeit pro Level','60 s')+stat('Ziel Level 1','100 P')+stat('Bestleistung',record.best+' P')+'</div>'+
   '<div class="rules solo-rules"><article><strong>Linker Joystick</strong><p>Bewege dein Fadenkreuz über das Feld.</p></article><article><strong>Wattebausch werfen</strong><p>'+COTTON_MAGAZINE+' Wattebäusche im Magazin. NACHLADEN gedrückt halten: 2 pro Sekunde, jederzeit.</p></article><article><strong>Level aufsteigen</strong><p>Mindestpunkte schaffen, Münzen und Genauigkeitsbonus sammeln und im Shop Turbo-Bäusche kaufen.</p></article></div>'+
   '<div class="solo-type-legend">'+legend()+'</div><p>Watte: '+SOLO_HIT_POINTS+' Schaden. Turbo: '+POWER_DAMAGE+'. Punkte erst beim vollständigen Abschuss. Rote Ziele kosten bei jedem Treffer '+Math.abs(TARGET_TYPES.penalty.points)+' Punkte. Präzise Würfe bringen Bonusmünzen!</p>'+
   '<div class="row"><button id="soloStart" class="primary">Level 1 starten</button><button id="soloHome" class="ghost">Hauptmenü</button><button id="soloMusic" class="ghost" aria-pressed="true">🎵 Musik an</button></div></section></section>';
  $('soloStart').onclick=()=>{beep();startRound()};$('soloHome').onclick=onHome;bindMusicButton();
 }
 function startRound(){
  if(!startSoloLevel(run))return;
  playMusic();clearInput();aim={x:run.width/2,y:run.height/2};lastHitId=0;lastNow=0;wake();
  renderField();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
 }
 function renderField(){
  const rule=levelRules(run.level);
  app.innerHTML='<section class="game solo-game">'+
   '<header class="solo-hud"><div class="solo-level"><small>LEVEL</small><strong>'+run.level+' <span>/ '+SOLO_LEVELS+'</span></strong></div>'+
   '<div class="solo-goal"><div><span>PUNKTE</span><strong id="soloScore">0 / '+rule.goal+'</strong></div><div class="health solo-progress"><i id="soloProgress" style="width:0%"></i></div></div>'+
   '<div class="solo-time"><small>ZEIT</small><strong id="soloClock">1:00</strong></div><div class="solo-total"><small>GESAMT</small><strong id="soloTotal">'+run.total+'</strong></div>'+
   '<button class="exit solo-pause" id="soloPause" aria-label="Pause">Ⅱ</button></header>'+
   '<div class="fight-layout solo-layout"><aside class="control-rail aim-rail"><span class="control-title">ZIELEN</span><div id="soloPad" class="joystick" role="application" aria-label="Joystick für Zielkreuz"><span class="joy-h">↔</span><span class="joy-v">↕</span><div id="soloKnob" class="joy-knob">⊕</div></div></aside>'+
   '<div class="arena-wrap"><div class="arena solo-arena" style="--arena-bg:url(' + arenaPath(run.level) + ')"><svg id="field" viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-label="Zieljagd-Spielfeld">'+
   '<defs><linearGradient id="soloSky" x2="0" y2="1"><stop stop-color="#293b51"/><stop offset="1" stop-color="#0d2032"/></linearGradient><pattern id="soloGrid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#92b9d1" stroke-opacity=".14"/></pattern><radialGradient id="soloGlow"><stop stop-color="#83c0e0" stop-opacity=".16"/><stop offset="1" stop-color="#172943" stop-opacity="0"/></radialGradient><radialGradient id="soloCotton"><stop stop-color="#fff"/><stop offset="1" stop-color="#c5e1ef"/></radialGradient><radialGradient id="soloPower"><stop stop-color="#fff5c3"/><stop offset="1" stop-color="#ffb043"/></radialGradient></defs>'+
   '<rect id="soloBackground" width="1000" height="600" fill="url(#soloSky)" opacity=".32"/><rect id="soloGridLayer" width="1000" height="600" fill="url(#soloGrid)" opacity=".15"/><ellipse id="soloGlowLayer" cx="500" cy="300" rx="480" ry="300" fill="url(#soloGlow)"/>'+
   '<g id="soloTargets"></g><g id="soloShots"></g><g id="soloEffects"></g><g id="soloCrosshair" stroke="#ffe081" stroke-width="4" fill="none"><circle r="23"/><path d="M-39 0H-15M15 0H39M0 -39V-15M0 15V39" stroke-linecap="round"/><circle r="3" fill="#ffe081" stroke="none"/></g></svg>'+
   '<div class="solo-count-overlay" id="soloCountdown"><span>Level '+run.level+' · '+ARENA_NAMES[run.level-1]+'</span><strong id="soloCount">3</strong><small>'+rule.goal+' Punkte · 60 Sekunden</small></div></div></div>'+
   '<aside class="control-rail action-rail solo-action"><button class="throw-btn solo-throw" id="soloThrow" disabled aria-label="Wattebausch werfen"><span id="soloWeaponIcon" class="cotton-icon">⚪</span><strong id="soloWeaponText">WERFEN</strong><small id="soloWeaponAmmo">20 / 20</small></button><div class="solo-weapons"><button id="soloCottonSelect" class="solo-weapon-choice selected" aria-label="Wattebausch auswählen" aria-pressed="true">⚪ <span id="soloCottonCount">20</span></button><button id="soloPowerSelect" class="solo-weapon-choice" aria-label="Turbo-Bausch auswählen" aria-pressed="false" disabled>⚡ <span id="soloPowerCount">0</span></button></div><button id="soloReload" class="reload-btn" disabled aria-label="Watte nachladen, gedrückt halten"><strong>↻ NACHLADEN</strong><small id="soloReloadCount">Halten · +2/s</small></button><span class="solo-avoid-hint">'+pointsText(TARGET_TYPES.penalty.points)+' meiden</span><span class="control-caption" id="soloHitStatus">0 Treffer</span></aside></div>'+
   '<div class="orientation-hint">Für optimale Steuerung Handy quer halten.</div></section>';
  pad=$('soloPad');knob=$('soloKnob');bindPad();
  $('soloThrow').addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();fire()});
  $('soloThrow').addEventListener('click',e=>{if(e.detail===0)fire()});
  releaseReload=bindHold($('soloReload'),held=>{pointerReload=held;toggleReload()});
  $('soloPause').onclick=pause;
  $('soloCottonSelect').onclick=()=>{if(selectSoloWeapon(run,'cotton')){beep();renderWeapons()}};
  $('soloPowerSelect').onclick=()=>{if(selectSoloWeapon(run,'power')){beep();renderWeapons()}};
  scene={targets:new Map(),shots:new Map(),effects:new Map(),lastPhase:'countdown',announced:false};
  fitField();
  fieldObserver?.disconnect();
  if(typeof ResizeObserver==='function'){fieldObserver=new ResizeObserver(()=>{if(scene&&fitField())renderFrame()});fieldObserver.observe($('field'))}
  renderFrame(); 
 }
 function fitField(){
  const field=$('field');if(!field||!run)return false;
  const r=field.getBoundingClientRect(),size=soloFieldSize(r.width,r.height);
  if(!size)return false;
  const scale=resizeSoloField(run,size.width,size.height);
  if(scale){aim={x:clamp(aim.x*scale.sx,0,run.width),y:clamp(aim.y*scale.sy,0,run.height)}}
  const width=run.width,height=run.height;
  field.setAttribute('viewBox','0 0 '+width+' '+height);
  attr($('soloBackground'),{width,height});attr($('soloGridLayer'),{width,height});
  attr($('soloGlowLayer'),{cx:width/2,cy:height/2,rx:width*.48,ry:height*.5});
  return !!scale;
 }
 function bindPad(){
  const update=e=>{
   const r=pad.getBoundingClientRect();
   const x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);
   stick=Math.hypot(x,y)<.12?{x:0,y:0}:vector(x,y)||{x:0,y:0};
   const d=Math.min(r.width,r.height)*.27;
   knob.style.transform='translate(calc(-50% + '+stick.x*d+'px),calc(-50% + '+stick.y*d+'px))';
  };
  pad.addEventListener('pointerdown',e=>{
   if(run.phase!=='playing'||run.paused||held!==null||e.button!==0&&e.pointerType==='mouse')return;
   e.preventDefault();held=e.pointerId;pad.setPointerCapture(held);update(e);
  });
  pad.addEventListener('pointermove',e=>{if(e.pointerId===held&&!run.paused){e.preventDefault();update(e)}});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(e.pointerId===held)clearAim()});
 }
 function input(){
  const v=vector(Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp')));
  return v.x||v.y?v:stick;
 }
 function renderWeapons(){
  const fireButton=$('soloThrow');if(!fireButton||!run)return;
  const power=run.weapon==='power',reloading=run.reloading;
  const playing=run.phase==='playing'&&!run.paused;
  fireButton.disabled=!soloCanThrow(run);
  fireButton.classList.toggle('power-selected',power);fireButton.classList.toggle('reloading',reloading);
  fireButton.setAttribute('aria-label',power?'Turbo-Bausch werfen':'Wattebausch werfen');
  $('soloWeaponIcon').textContent=power?'⚡':'⚪';
  $('soloWeaponText').textContent=power?'TURBO':'WERFEN';
  $('soloWeaponAmmo').textContent=power?run.powerAmmo+' Schuss':run.cottonAmmo+' / '+COTTON_MAGAZINE;
  $('soloCottonCount').textContent=run.cottonAmmo;
  const reload=$('soloReload');
  reload.disabled=!playing;reload.classList.toggle('reloading',reloading);
  reload.setAttribute('aria-pressed',String(reloading));
  $('soloReloadCount').textContent=reloading?(run.cottonAmmo===COTTON_MAGAZINE?'Voll · loslassen':run.cottonAmmo+' / '+COTTON_MAGAZINE+' · +2/s'):'Halten · +2/s';
  $('soloPowerCount').textContent=run.powerAmmo;
  const cotton=$('soloCottonSelect'),turbo=$('soloPowerSelect');
  cotton.disabled=!playing;turbo.disabled=!playing||run.powerAmmo<=0;
  cotton.classList.toggle('selected',!power);turbo.classList.toggle('selected',power);
  cotton.setAttribute('aria-pressed',String(!power));turbo.setAttribute('aria-pressed',String(power));
 }
 function fire(){
  if(!soloThrow(run,aim.x,aim.y))return;
  beep('throw');buzz(14);
  const el=$('soloThrow');el.classList.remove('fired');void el.offsetWidth;el.classList.add('fired');
  renderWeapons();
 }
 function pause(){
  if(!run||!['countdown','playing'].includes(run.phase)||run.paused)return;
  run.paused=true;pauseMusic();clearInput();lastNow=0;releaseWake();
  const el=document.createElement('div');el.className='overlay';el.id='soloPauseOverlay';
  el.innerHTML='<div class="panel center"><h2>Zieljagd pausiert</h2><p>Die Zeit ist angehalten.</p><button id="soloResume" class="primary">Weiterspielen</button><button id="soloMusic" class="ghost">🎵 Musik an</button><button id="soloQuit" class="ghost">Hauptmenü</button></div>';
  app.append(el);
  $('soloResume').onclick=()=>{el.remove();run.paused=false;lastNow=0;wake();playMusic();beep()};
  $('soloQuit').onclick=onHome;bindMusicButton();
 }
 function sync(map,items,make,draw){
  const live=new Set();
  for(const item of items){
   live.add(item.id);let el=map.get(item.id);
   if(!el){el=make(item);map.set(item.id,el)}
   draw(el,item);
  }
  for(const [id,el] of map)if(!live.has(id)){el.g.remove();map.delete(id)}
 }
 function makeTarget(t){
  const color=TARGET_TYPES[t.kind].color,penalty=t.kind==='penalty';
  const g=node('g'),sprite=node('g',{class:penalty?'penalty-sprite':'target-sprite'});
  // No visible hit circle. Increase the figure itself to fill the previous target area.
  sprite.innerHTML=avatarArt(t.avatar,t.r*1.94);
  const art=sprite.firstElementChild;attr(art,{x:-t.r*.97,y:-t.r,height:t.r*1.72});
  const txt=node('text',{x:0,y:t.r-2,'text-anchor':'middle','font-size':Math.max(28,t.r*.49),'font-weight':950,fill:penalty?'#ff8b93':color,stroke:'#101a29','stroke-width':5,'stroke-linejoin':'round','paint-order':'stroke'});
  txt.textContent=pointsText(t.remaining);
  g.append(sprite,txt);$('soloTargets').append(g);return {g,txt};
 }
 function drawTarget(e,t){
  const life=t.life-(run.elapsed-t.born);const fade=(t.kind==='still'||t.kind==='penalty')&&life<.55?.65+.35*Math.sin(run.elapsed*32)**2:1;
  const text=pointsText(t.remaining);if(e.txt.textContent!==text)e.txt.textContent=text;
  attr(e.g,{transform:'translate('+t.x+' '+t.y+')',opacity:fade,'aria-label':t.kind==='penalty'?'Minuspunkte-Ziel, '+text+' Punkte':'Restpunkte '+text});
 }
 function makeShot(q){
  const power=q.weapon==='power',g=node('g'),ring=node('circle',{cx:q.x,cy:q.y,fill:'none',stroke:power?'#ffcd57':'#c2ffe8','stroke-width':power?5:3,'stroke-dasharray':'7 6'}),trail=node('line',{stroke:power?'#ffd475':'#c5f7ea','stroke-width':power?7:4,'stroke-linecap':'round',opacity:.8}),ball=node('circle',{fill:power?'url(#soloPower)':'url(#soloCotton)',stroke:'#fff','stroke-width':1.5});
  g.append(ring,trail,ball);$('soloShots').append(g);return {g,ring,trail,ball};
 }
 function drawShot(e,q){
  const u=clamp((run.elapsed-q.t)/SOLO_FLIGHT,0,1),p=Math.max(0,u-.13);
  const x=v=>run.width*.5+(q.x-run.width*.5)*v,y=v=>run.height+(q.y-run.height)*v-Math.sin(v*Math.PI)*24;
  attr(e.ring,{cx:q.x,cy:q.y,r:17+(1-u)*18,opacity:.8});attr(e.ball,{cx:x(u),cy:y(u),r:(q.weapon==='power'?21:15)-u*8});
  attr(e.trail,{x1:x(p),y1:y(p),x2:x(u),y2:y(u)});
 }
 function makeEffect(q){
  const g=node('g'),color=q.points<0?'#ff8088':(q.points>0||q.damage>0)?'#b9ffdc':'#c6d9e7',ring=node('circle',{cx:q.x,cy:q.y,fill:'none',stroke:color,'stroke-width':4}),txt=node('text',{x:clamp(q.x,48,run.width-48),'text-anchor':'middle','font-size':q.points?31:21,'font-weight':950,fill:color,stroke:'#122438','stroke-width':4,'paint-order':'stroke'});
  txt.textContent=q.points<0?pointsText(q.points):q.points>0?'+'+q.points:q.damage>0?'Treffer':'Daneben';g.append(ring,txt);$('soloEffects').append(g);return {g,ring,txt};
 }
 function drawEffect(e,q){
  const age=run.elapsed-q.time;attr(e.g,{opacity:Math.max(0,1-age/.72)});attr(e.ring,{cx:q.x,cy:q.y,r:14+age*61});attr(e.txt,{y:clamp(q.y-18-age*46,29,run.height-7),x:clamp(q.x,48,run.width-48)});
 }
 function renderFrame(){
  if(!scene)return;
  const rule=levelRules(run.level),left=Math.ceil(Math.max(0,SOLO_SECONDS-run.elapsed)),on=run.phase==='playing';
  $('soloScore').textContent=pointsText(run.score)+' / '+rule.goal;
  $('soloProgress').style.width=clamp(run.score/rule.goal*100,0,100)+'%';
  $('soloClock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  $('soloClock').classList.toggle('urgent',left<=10);
  $('soloTotal').textContent=pointsText(run.total);
  $('soloScore').classList.toggle('negative-score',run.score<0);
  $('soloTotal').classList.toggle('negative-score',run.total<0);
  $('soloHitStatus').textContent=run.levelThrows?soloAccuracy(run)+' % genau'+(run.levelPenalties?' · '+run.levelPenalties+' Fehler':''):'0 Treffer';
  $('soloScore').classList.toggle('goal-met',run.score>=rule.goal);
  $('soloProgress').classList.toggle('goal-met',run.score>=rule.goal);
  renderWeapons();
  $('soloCountdown').hidden=on;$('soloCount').textContent=Math.max(1,Math.ceil(run.countdown));
  attr($('soloCrosshair'),{transform:'translate('+aim.x+' '+aim.y+')'});
  sync(scene.targets,run.targets,makeTarget,drawTarget);
  sync(scene.shots,run.shots,makeShot,drawShot);
  sync(scene.effects,run.effects,makeEffect,drawEffect);
  // Shot IDs strictly increase on launch and impact order is preserved.
  const hits=run.effects.filter(e=>e.id>lastHitId);
  if(hits.length){
   lastHitId=Math.max(...hits.map(e=>e.id),lastHitId);
   if(hits.some(e=>e.points<0)){beep('hit');buzz([55,30,55])}
   else if(hits.some(e=>e.damage>0)){beep('hit');buzz(26)}
   if(hits.some(e=>e.points>0))saveRecord()
  }
  if(run.score>=rule.goal&&!scene.announced){scene.announced=true;buzz([40,25,40]);}
  else if(run.score<rule.goal)scene.announced=false;
 }
 function loop(now){
  if(!active||!run||!scene)return;
  const dt=lastNow?Math.max(0,(now-lastNow)/1000):0;lastNow=now;
  if(!run.paused){
   if(run.phase==='playing')aim=moveSoloAim(run,aim,input(),Math.min(.1,dt));
   const phase=run.phase;
   tickSolo(run,dt);
   if(phase==='countdown'&&run.phase==='playing'){clearInput();beep();buzz(45)}
   if(['passed','failed','complete'].includes(run.phase)){result();return}
   renderFrame();
  }
  frame=requestAnimationFrame(loop);
 }
 function shopMarkup(){
  const reward=run.reward,arena=ARENA_NAMES[run.level];
  return '<section class="panel solo-shop"><div class="solo-shop-heading"><div><h2>⚡ Turbo-Bausch kaufen</h2><p>20 Punkte Trefferwirkung · begrenzte Schüsse</p></div><div class="solo-shop-balance"><small>MÜNZEN</small><strong id="soloCoins">'+run.coins+'</strong></div></div>'+
   '<div class="solo-shop-reward"><span>'+reward.base+' Münzen aus Punkten</span><span>+'+reward.bonus+' Genauigkeitsbonus</span><b>+'+reward.total+' verdient</b></div>'+
   '<p>Bonus: ab 60 % +2 · 75 % +5 · 90 % +10 Münzen.</p><p>Vorrat: <strong id="soloShopAmmo">'+run.powerAmmo+'</strong> Turbo-Schüsse. Nicht verbrauchte Schüsse bleiben erhalten.</p><div class="solo-shop-packs">'+[5,10,15].map(n=>'<button id="soloBuy'+n+'" class="solo-pack"><b>+'+n+' Schuss</b><small>'+n/POWER_PACK*POWER_PACK_COST+' Münzen</small></button>').join('')+'</div>'+
   '<div id="soloShopFeedback" class="solo-shop-feedback" role="status"></div><div class="solo-next"><div class="solo-next-art" style="background-image:url('+arenaPath(run.level+1)+')"></div><div><small>NÄCHSTE ARENA</small><strong>Level '+(run.level+1)+' · '+arena+'</strong><span>'+levelRules(run.level+1).goal+' Punkte in 60 Sekunden</span></div></div>'+
   '<div class="row solo-result-actions"><button id="soloNext" class="primary">Level '+(run.level+1)+' starten</button><button id="soloHome" class="ghost">Hauptmenü</button></div></section>';
 }
 function updateShop(){
  if(!$('soloCoins'))return;
  $('soloCoins').textContent=run.coins;$('soloShopAmmo').textContent=run.powerAmmo;
  for(const n of [5,10,15])$('soloBuy'+n).disabled=run.coins<n/POWER_PACK*POWER_PACK_COST;
 }
 function result(){
  clearInput();releaseReload=null;pad=null;knob=null;scene=null;fieldObserver?.disconnect();fieldObserver=null;releaseWake();pauseMusic();saveRecord();
  const passed=run.phase==='passed',complete=run.phase==='complete',success=passed||complete,goal=levelRules(run.level).goal;
  const percent=soloAccuracy(run);
  app.innerHTML='<section class="page '+(passed?'solo-intermission-page':'narrow')+' solo-page">'+header('Ergebnis')+(passed?'<div class="solo-intermission">':'')+'<section class="panel center solo-result">'+
   '<div class="solo-result-icon">'+(success?'🏆':'⊕')+'</div><h1 class="result-title '+(success?'win':'')+'">'+(complete?'Alle 10 Level geschafft!':passed?'Level '+run.level+' geschafft!':'Zeit abgelaufen')+'</h1>'+
   '<p>'+ (success?run.score+' von '+goal+' benötigten Punkten erreicht.': 'Dir fehlen '+(goal-run.score)+' Punkte für den Levelaufstieg.')+'</p>'+
   '<div class="solo-summary">'+stat('Levelpunkte',pointsText(run.score))+stat('Gesamtpunkte',pointsText(run.total))+stat('Bestleistung',record.best)+stat('Treffer',run.levelHits+' / '+run.levelThrows)+stat('Genauigkeit',percent+' %')+stat('Level geschafft',run.highestCleared+' / '+SOLO_LEVELS)+'</div>'+
   (run.levelPenalties?'<p class="solo-penalty-result">Rote Ziele: '+pointsText(TARGET_TYPES.penalty.points*run.levelPenalties)+' Punkte</p>':'')+
   (complete?'<p>Genauigkeitsbonus: +'+run.reward.bonus+' Münzen · Gesamtguthaben: '+run.coins+'</p>':'')+
   (passed?'':'<div class="row solo-result-actions"><button id="soloAgain" class="primary">Neue Zieljagd</button><button id="soloHome" class="ghost">Hauptmenü</button></div>')+'</section>'+
   (passed?shopMarkup()+'</div>':'')+'</section>';
  if(passed){
   $('soloNext').onclick=()=>{beep();startRound()};
   for(const n of [5,10,15])$('soloBuy'+n).onclick=()=>{if(buyPowerAmmo(run,n)){beep();buzz(25);updateShop();$('soloShopFeedback').textContent='+'+n+' Turbo-Schüsse gekauft'}};
   updateShop();
  }else $('soloAgain').onclick=()=>{beep();run=newSoloRun();pauseMusic(true);startRound()};
  $('soloHome').onclick=onHome;
  buzz(success?[60,40,90]:60);
 }
 return {show,stop};
}
