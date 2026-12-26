import {W,H,clamp,vector,moveAim,VERSION} from './engine.js';
import {avatarArt} from './avatars.js';
import {newSoloRun,startSoloLevel,tickSolo,soloThrow,levelRules,TARGET_TYPES,SOLO_SECONDS,SOLO_FLIGHT,SOLO_LEVELS} from './solo.js';

const NS='http://www.w3.org/2000/svg';
const node=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const attr=(el,values)=>{for(const [k,v] of Object.entries(values))el.setAttribute(k,v)};
const $=id=>document.getElementById(id);
const legend=()=>Object.values(TARGET_TYPES).map(t=>'<span style="--target-color:'+t.color+'"><i></i><b>'+t.points+'</b> '+t.label+'</span>').join('');
const header=title=>'<header class="page-head"><div class="brand"><span class="brand-icon">⊕</span> CRAZY AIM <span>DUELL</span></div><small>'+title+' · V'+VERSION+'</small></header>';
const stat=(label,value)=>'<div class="solo-stat"><small>'+label+'</small><strong>'+value+'</strong></div>';
const finiteRecord=value=>Number.isFinite(value)&&value>=0?Math.floor(value):0;
export function createSoloController({app,onHome,beep,buzz,wake,releaseWake,read,store}){
 let run=null,active=false,frame=0,lastNow=0,controller=null,aim={x:W/2,y:H/2},stick={x:0,y:0},held=null,pad=null,knob=null,keys=new Set(),scene=null,lastHitId=0;
 let record={best:0,cleared:0};
 function getRecord(){
  const raw=read('cad-solo-record',{})||{};
  record={best:finiteRecord(raw.best),cleared:Math.min(SOLO_LEVELS,finiteRecord(raw.cleared))};
 }
 function saveRecord(){
  if(!run)return;
  const best=Math.max(record.best,run.total),cleared=Math.max(record.cleared,run.highestCleared);
  if(best!==record.best||cleared!==record.cleared){record={best,cleared};store('cad-solo-record',record)}
 }
 function clearInput(){
  const p=held;held=null;stick={x:0,y:0};keys.clear();
  if(p!==null&&pad?.hasPointerCapture(p))try{pad.releasePointerCapture(p)}catch{}
  if(knob)knob.style.transform='translate(-50%,-50%)';
 }
 function stop(){
  if(!active)return;
  saveRecord();active=false;cancelAnimationFrame(frame);frame=0;lastNow=0;
  clearInput();controller?.abort();controller=null;scene=null;run=null;pad=null;knob=null;
  releaseWake();
 }
 function bindEvents(){
  controller=new AbortController();const opts={signal:controller.signal};
  window.addEventListener('keydown',e=>{
   if(!active||!run||run.phase!=='playing'||run.paused)return;
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   if(['a','d','w','s','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(k)){
    e.preventDefault();if(k===' '){if(!e.repeat)fire()}else keys.add(k);
   }
  },opts);
  window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key),opts);
  window.addEventListener('blur',clearInput,opts);
  document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState!=='visible'&&['countdown','playing'].includes(run?.phase))pause();
  },opts);
 }
 function show(){
  stop();active=true;run=newSoloRun();getRecord();bindEvents();
  app.innerHTML='<section class="page narrow solo-page">'+header('Singleplayer')+
   '<section class="panel solo-intro"><div class="solo-intro-hero"><div><h1>Zieljagd</h1><p>Triff die verrückten Figuren, bevor sie verschwinden. Du hast pro Level 60 Sekunden.</p></div><div class="solo-preview">'+avatarArt(8,78)+'<span>⊕</span>'+avatarArt(0,78)+'</div></div>'+
   '<div class="solo-summary">'+stat('Zeit pro Level','60 s')+stat('Ziel Level 1','100 P')+stat('Bestleistung',record.best+' P')+'</div>'+
   '<div class="rules solo-rules"><article><strong>Linker Joystick</strong><p>Bewege dein Fadenkreuz über das Feld.</p></article><article><strong>Wattebausch werfen</strong><p>Rechts tippen. Unbegrenzt viele Würfe, keine Nachladezeit.</p></article><article><strong>Level aufsteigen</strong><p>Erreiche die Mindestpunkte bis zum Zeitende. Die Ziele werden schneller und kleiner.</p></article></div>'+
   '<div class="solo-type-legend">'+legend()+'</div><p>Treffer zählen beim Aufprall. Fehlschüsse kosten keine Punkte. Es gibt keinen eigenen Avatar.</p>'+
   '<div class="row"><button id="soloStart" class="primary">Level 1 starten</button><button id="soloHome" class="ghost">Hauptmenü</button></div></section></section>';
  $('soloStart').onclick=()=>{beep();startRound()};$('soloHome').onclick=onHome;
 }
 function startRound(){
  if(!startSoloLevel(run))return;
  clearInput();aim={x:W/2,y:H/2};lastHitId=0;lastNow=0;wake();
  renderField();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);
 }
 function renderField(){
  const rule=levelRules(run.level);
  app.innerHTML='<section class="game solo-game">'+
   '<header class="solo-hud"><div class="solo-level"><small>LEVEL</small><strong>'+run.level+' <span>/ '+SOLO_LEVELS+'</span></strong></div>'+
   '<div class="solo-goal"><div><span>PUNKTE</span><strong id="soloScore">0 / '+rule.goal+'</strong></div><div class="health solo-progress"><i id="soloProgress" style="width:0%"></i></div></div>'+
   '<div class="solo-time"><small>ZEIT</small><strong id="soloClock">1:00</strong></div><div class="solo-total"><small>GESAMT</small><strong id="soloTotal">'+run.total+'</strong></div>'+
   '<button class="exit solo-pause" id="soloPause" aria-label="Pause">Ⅱ</button></header>'+
   '<div class="fight-layout solo-layout"><aside class="control-rail aim-rail"><span class="control-title">ZIELEN</span><div id="soloPad" class="joystick" role="application" aria-label="Joystick für Zielkreuz"><span class="joy-h">↔</span><span class="joy-v">↕</span><div id="soloKnob" class="joy-knob">⊕</div></div><span class="control-caption">Joystick</span></aside>'+
   '<div class="arena-wrap"><div class="arena solo-arena"><svg id="field" viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-label="Zieljagd-Spielfeld">'+
   '<defs><linearGradient id="soloSky" x2="0" y2="1"><stop stop-color="#293b51"/><stop offset="1" stop-color="#0d2032"/></linearGradient><pattern id="soloGrid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#92b9d1" stroke-opacity=".14"/></pattern><radialGradient id="soloGlow"><stop stop-color="#83c0e0" stop-opacity=".16"/><stop offset="1" stop-color="#172943" stop-opacity="0"/></radialGradient><radialGradient id="soloCotton"><stop stop-color="#fff"/><stop offset="1" stop-color="#c5e1ef"/></radialGradient></defs>'+
   '<rect width="1000" height="600" fill="url(#soloSky)"/><rect width="1000" height="600" fill="url(#soloGrid)"/><ellipse cx="500" cy="300" rx="480" ry="300" fill="url(#soloGlow)"/><rect x="14" y="14" width="972" height="572" rx="20" fill="none" stroke="#6b93a5" stroke-opacity=".4" stroke-width="2"/>'+
   '<g id="soloTargets"></g><g id="soloShots"></g><g id="soloEffects"></g><g id="soloCrosshair" stroke="#ffe081" stroke-width="4" fill="none"><circle r="23"/><path d="M-39 0H-15M15 0H39M0 -39V-15M0 15V39" stroke-linecap="round"/><circle r="3" fill="#ffe081" stroke="none"/></g></svg>'+
   '<div class="solo-count-overlay" id="soloCountdown"><span>Level '+run.level+'</span><strong id="soloCount">3</strong><small>'+rule.goal+' Punkte · 60 Sekunden</small></div></div></div>'+
   '<aside class="control-rail action-rail solo-action"><button class="throw-btn solo-throw" id="soloThrow" disabled><span class="cotton-icon">⚪</span><strong>WERFEN</strong><small>∞ Wattebäusche</small></button><div class="solo-type-legend compact">'+legend()+'</div><span class="control-caption" id="soloHitStatus">0 Treffer</span></aside></div>'+
   '<div class="orientation-hint">Für optimale Steuerung Handy quer halten.</div></section>';
  pad=$('soloPad');knob=$('soloKnob');bindPad();
  $('soloThrow').addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();fire()});
  $('soloThrow').addEventListener('click',e=>{if(e.detail===0)fire()});
  $('soloPause').onclick=pause;
  scene={targets:new Map(),shots:new Map(),effects:new Map(),lastPhase:'countdown',announced:false};
  renderFrame(); 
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
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(e.pointerId===held)clearInput()});
 }
 function input(){
  const v=vector(Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),Number(keys.has('s')||keys.has('ArrowDown'))-Number(keys.has('w')||keys.has('ArrowUp')));
  return v.x||v.y?v:stick;
 }
 function fire(){
  if(!soloThrow(run,aim.x,aim.y))return;
  beep('throw');buzz(14);
  const el=$('soloThrow');el.classList.remove('fired');void el.offsetWidth;el.classList.add('fired');
 }
 function pause(){
  if(!run||!['countdown','playing'].includes(run.phase)||run.paused)return;
  run.paused=true;clearInput();lastNow=0;releaseWake();
  const el=document.createElement('div');el.className='overlay';el.id='soloPauseOverlay';
  el.innerHTML='<div class="panel center"><h2>Zieljagd pausiert</h2><p>Die Zeit ist angehalten.</p><button id="soloResume" class="primary">Weiterspielen</button><button id="soloQuit" class="ghost">Hauptmenü</button></div>';
  app.append(el);
  $('soloResume').onclick=()=>{el.remove();run.paused=false;lastNow=0;wake();beep()};
  $('soloQuit').onclick=onHome;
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
  const color=TARGET_TYPES[t.kind].color;
  const g=node('g'),ring=node('circle',{r:t.r,fill:'#152b4099',stroke:color,'stroke-width':3});
  const sprite=node('g');sprite.innerHTML=avatarArt(t.avatar,t.r*1.48);
  const art=sprite.firstElementChild;attr(art,{x:-t.r*.74,y:-t.r*.82,height:t.r*1.43});
  const pill=node('rect',{x:-25,y:t.r-28,width:50,height:25,rx:11,fill:'#17283c',stroke:color,'stroke-width':1.5});
  const txt=node('text',{x:0,y:t.r-10,'text-anchor':'middle','font-size':19,'font-weight':900,fill:color});txt.textContent='+'+t.points;
  g.append(ring,sprite,pill,txt);$('soloTargets').append(g);return {g,ring};
 }
 function drawTarget(e,t){
  const life=t.life-(run.elapsed-t.born);const fade=t.kind==='still'&&life<.55?.65+.35*Math.sin(run.elapsed*32)**2:1;
  attr(e.g,{transform:'translate('+t.x+' '+t.y+')',opacity:fade});
 }
 function makeShot(q){
  const g=node('g'),ring=node('circle',{cx:q.x,cy:q.y,fill:'none',stroke:'#c2ffe8','stroke-width':3,'stroke-dasharray':'7 6'}),trail=node('line',{stroke:'#c5f7ea','stroke-width':4,'stroke-linecap':'round',opacity:.65}),ball=node('circle',{fill:'url(#soloCotton)',stroke:'#fff','stroke-width':1.5});
  g.append(ring,trail,ball);$('soloShots').append(g);return {g,ring,trail,ball};
 }
 function drawShot(e,q){
  const u=clamp((run.elapsed-q.t)/SOLO_FLIGHT,0,1),p=Math.max(0,u-.13);
  const x=v=>W*.5+(q.x-W*.5)*v,y=v=>H+(q.y-H)*v-Math.sin(v*Math.PI)*24;
  attr(e.ring,{r:17+(1-u)*18,opacity:.8});attr(e.ball,{cx:x(u),cy:y(u),r:15-u*8});
  attr(e.trail,{x1:x(p),y1:y(p),x2:x(u),y2:y(u)});
 }
 function makeEffect(q){
  const g=node('g'),color=q.points?'#b9ffdc':'#c6d9e7',ring=node('circle',{cx:q.x,cy:q.y,fill:'none',stroke:color,'stroke-width':4}),txt=node('text',{x:clamp(q.x,48,W-48),'text-anchor':'middle','font-size':q.points?31:21,'font-weight':950,fill:color,stroke:'#122438','stroke-width':4,'paint-order':'stroke'});
  txt.textContent=q.points?'+'+q.points:'Daneben';g.append(ring,txt);$('soloEffects').append(g);return {g,ring,txt};
 }
 function drawEffect(e,q){
  const age=run.elapsed-q.time;attr(e.g,{opacity:Math.max(0,1-age/.72)});attr(e.ring,{r:14+age*61});attr(e.txt,{y:clamp(q.y-18-age*46,29,H-7)});
 }
 function renderFrame(){
  if(!scene)return;
  const rule=levelRules(run.level),left=Math.ceil(Math.max(0,SOLO_SECONDS-run.elapsed)),on=run.phase==='playing';
  $('soloScore').textContent=run.score+' / '+rule.goal;
  $('soloProgress').style.width=Math.min(100,run.score/rule.goal*100)+'%';
  $('soloClock').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  $('soloClock').classList.toggle('urgent',left<=10);
  $('soloTotal').textContent=run.total;
  $('soloHitStatus').textContent=run.levelHits+' Treffer';
  $('soloScore').classList.toggle('goal-met',run.score>=rule.goal);
  $('soloProgress').classList.toggle('goal-met',run.score>=rule.goal);
  $('soloThrow').disabled=!on||run.paused;
  $('soloCountdown').hidden=on;$('soloCount').textContent=Math.max(1,Math.ceil(run.countdown));
  attr($('soloCrosshair'),{transform:'translate('+aim.x+' '+aim.y+')'});
  sync(scene.targets,run.targets,makeTarget,drawTarget);
  sync(scene.shots,run.shots,makeShot,drawShot);
  sync(scene.effects,run.effects,makeEffect,drawEffect);
  // Shot IDs strictly increase on launch and impact order is preserved.
  const hits=run.effects.filter(e=>e.id>lastHitId);
  if(hits.length){
   lastHitId=Math.max(...hits.map(e=>e.id),lastHitId);
   if(hits.some(e=>e.points)){beep('hit');buzz(26);saveRecord()}
  }
  if(run.score>=rule.goal&&!scene.announced){scene.announced=true;buzz([40,25,40]);}
 }
 function loop(now){
  if(!active||!run||!scene)return;
  const dt=lastNow?Math.max(0,(now-lastNow)/1000):0;lastNow=now;
  if(!run.paused){
   if(run.phase==='playing')aim=moveAim(aim,input(),Math.min(.1,dt));
   const phase=run.phase;
   tickSolo(run,dt);
   if(phase==='countdown'&&run.phase==='playing'){clearInput();beep();buzz(45)}
   if(['passed','failed','complete'].includes(run.phase)){result();return}
   renderFrame();
  }
  frame=requestAnimationFrame(loop);
 }
 function result(){
  clearInput();pad=null;knob=null;scene=null;releaseWake();saveRecord();
  const passed=run.phase==='passed',complete=run.phase==='complete',success=passed||complete,goal=levelRules(run.level).goal;
  const percent=run.levelThrows?Math.round(run.levelHits/run.levelThrows*100):0;
  app.innerHTML='<section class="page narrow solo-page">'+header('Ergebnis')+'<section class="panel center solo-result">'+
   '<div class="solo-result-icon">'+(success?'🏆':'⊕')+'</div><h1 class="result-title '+(success?'win':'')+'">'+(complete?'Alle 10 Level geschafft!':passed?'Level '+run.level+' geschafft!':'Zeit abgelaufen')+'</h1>'+
   '<p>'+ (success?run.score+' von '+goal+' benötigten Punkten erreicht.': 'Dir fehlen '+(goal-run.score)+' Punkte für den Levelaufstieg.')+'</p>'+
   '<div class="solo-summary">'+stat('Levelpunkte',run.score)+stat('Gesamtpunkte',run.total)+stat('Bestleistung',record.best)+stat('Treffer',run.levelHits+' / '+run.levelThrows)+stat('Genauigkeit',percent+' %')+stat('Level geschafft',run.highestCleared+' / '+SOLO_LEVELS)+'</div>'+
   (passed?'<p>Nächstes Level: '+levelRules(run.level+1).goal+' Punkte in 60 Sekunden.</p>':'')+
   '<div class="row solo-result-actions">'+(passed?'<button id="soloNext" class="primary">Level '+(run.level+1)+' starten</button>':'<button id="soloAgain" class="primary">Neue Zieljagd</button>')+'<button id="soloHome" class="ghost">Hauptmenü</button></div></section></section>';
  if(passed)$('soloNext').onclick=()=>{beep();startRound()};
  else $('soloAgain').onclick=()=>{beep();run=newSoloRun();startRound()};
  $('soloHome').onclick=onHome;
  buzz(success?[60,40,90]:60);
 }
 return {show,stop};
}
