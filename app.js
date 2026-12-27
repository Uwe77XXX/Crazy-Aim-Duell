import {VERSION,W,H,HP,DAMAGE,COTTON_MAGAZINE,FLIGHT,MOVE_SPEED,RX,RY,clamp,limitPosition,moveAim,vector,newMatch,action,tick,view,stopMovement} from './engine.js';
import {bindHold} from './hold.js';
import {avatarNames,avatarArt} from './avatars.js';
import {OnlineLink,LocalLink} from './net.js';
import {TiltInput} from './tilt.js';
import {createSoloController} from './solo-ui.js';
const app=document.querySelector('#app'),$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}
let profile=read('cad-profile',{name:'Spieler',avatar:0});
if(!profile||typeof profile!=='object')profile={name:'Spieler',avatar:0};
profile.avatar=clamp(Math.trunc(Number(profile.avatar)||0),0,14);
let haptics=read('cad-haptics',true),sound=read('cad-sound',true),audioCtx=null,installPrompt=null,toastTimer,wake=null;
let state=null,current=null,scene=null,role=null,seat=0,net=null,connected=false,guestToken=null,token='',mode='',phaseKey='',lastMessage=0,lastSent=0,lastPing=0,lastEvent=0,viewAt=0,lobbyTab='online',lobbyStatus='';
let aim={x:W/2,y:H/2},touchAim={x:0,y:0},touchMove={x:0,y:0},keys=new Set(),lastMove={x:0,y:0},lastMoveAt=0;
let releaseReload=null,pointerReload=false,keyReload=false,reloadWanted=false,lastReloadAt=0;
const tilt=new TiltInput();let tiltPending=false,tiltAttempt=0;
const b=(id,label,cls='')=>'<button id="'+id+'" class="'+cls+'">'+label+'</button>';
const on=(id,fn)=>{const el=$(id);if(el)el.onclick=fn};
const header=(page='')=>'<header class="page-head"><div class="brand"><span class="brand-icon">⊕</span> CRAZY AIM <span>DUELL</span></div><small>'+esc(page? page+' · ':'')+'V'+VERSION+'</small></header>';
function tell(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function beep(kind='tap'){if(!sound)return;try{audioCtx||=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;const [f,end,d]=kind==='hit'?[160,65,.16]:kind==='throw'?[420,180,.07]:[530,730,.07];o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d);g.gain.setValueAtTime(.034,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(t+d)}catch{}}
function buzz(s){if(haptics&&navigator.vibrate)try{navigator.vibrate(s)}catch{}}
function saveProfile(){if($('name'))profile.name=$('name').value.trim().slice(0,20)||'Spieler';store('cad-profile',profile)}
async function requestWake(){try{if(wake||!navigator.wakeLock||document.visibilityState!=='visible')return;wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>wake=null)}catch{}}
function releaseWake(){try{wake?.release()}catch{}wake=null}
function closeNet(){const n=net;net=null;try{n?.close()}catch{}connected=false;guestToken=null}
function screenAngle(){
 const modern=window.screen?.orientation?.angle,legacy=window.orientation;
 return Number.isFinite(modern)&&!(modern===0&&Number.isFinite(legacy)&&legacy!==0)?modern:Number.isFinite(legacy)?legacy:0;
}
function updateTiltUI(now=performance.now()){
 const toggle=$('tiltToggle'),panel=$('tiltPanel'),pad=$('movePad');
 if(toggle){
  const game=!!panel;
  const text=tiltPending?'Sensor wird geprüft …':game?(tilt.enabled?'✥ Steuerkreuz':'📱 Neigung'):(tilt.enabled?'📱 Neigung: an':'📱 Neigung: aus');
  if(toggle.textContent!==text)toggle.textContent=text;
  toggle.disabled=tiltPending;toggle.setAttribute('aria-pressed',String(tilt.enabled));toggle.classList.toggle('tilt-active',tilt.enabled);
 }
 if(panel&&pad){panel.hidden=!tilt.enabled;pad.hidden=tilt.enabled}
 if(tilt.enabled&&panel){
  const status=tilt.status(now),m=tilt.read(now),dot=$('tiltDot'),label=$('tiltStatus'),cal=$('tiltCalibrate');
  if(dot)dot.style.transform='translate(calc(-50% + '+m.x*24+'px),calc(-50% + '+m.y*24+'px))';
  const labelText=status==='ready'?'Neigung aktiv':status==='stale'?'Sensor pausiert':'Halte das Handy ruhig …';if(label&&label.textContent!==labelText)label.textContent=labelText;
  if(cal)cal.disabled=status!=='ready';
 }
}
async function toggleTilt(){
 if(tiltPending)return;
 if(tilt.enabled){
  ++tiltAttempt;tilt.disable();clearInputs();updateTiltUI();tell('Steuerkreuz aktiv');return;
 }
 if(!window.isSecureContext||!window.DeviceOrientationEvent){tell('Neigungssensor hier nicht verfügbar. Steuerkreuz bleibt aktiv.');return}
 tiltPending=true;const attempt=++tiltAttempt;updateTiltUI();
 try{
  // iOS requires this permission request directly within the button's user gesture.
  if(typeof window.DeviceOrientationEvent.requestPermission==='function'){
   const permission=await window.DeviceOrientationEvent.requestPermission();
   if(permission!=='granted')throw new Error('needPermission');
  }
  if(attempt!==tiltAttempt)return;
  clearInputs();tilt.enable();updateTiltUI();tell('Handy in bequemer Haltung halten. Neutralstellung wird erfasst.');
  setTimeout(()=>{
   if(attempt===tiltAttempt&&tilt.enabled&&!tilt.last){
    tilt.disable();clearInputs();updateTiltUI();tell('Kein Neigungssignal. Bitte Browser-Einstellungen prüfen. Steuerkreuz aktiv.');
   }
  },3000);
 }catch(e){if(attempt===tiltAttempt){tilt.disable();tell('Keine Sensorfreigabe. Steuerkreuz bleibt aktiv.')}}
 finally{if(attempt===tiltAttempt){tiltPending=false;updateTiltUI()}}
}
function calibrateTilt(){
 if(tilt.enabled){
  // Zero movement immediately, then keep the currently sampled holding position.
  clearInputs();
  tell(tilt.neutral?'Neutralstellung gespeichert':'Warte auf Sensorsignal …');updateTiltUI();
 }
}
window.addEventListener('deviceorientation',e=>{
 if(!tilt.enabled||document.visibilityState==='hidden')return;
 const first=!tilt.last;
 if(tilt.feed(e.beta,e.gamma,screenAngle(),performance.now())&&first)updateTiltUI();
},true);
function rotationChanged(){if(tilt.enabled){tilt.invalidate();clearInputs();updateTiltUI()}}
window.addEventListener('orientationchange',rotationChanged);
window.screen?.orientation?.addEventListener?.('change',rotationChanged);
function bindTiltControls(){on('tiltToggle',toggleTilt);on('tiltCalibrate',calibrateTilt);updateTiltUI()}
function reloadInput(){
 const held=pointerReload||keyReload;
 if(reloadWanted===held)return;
 if(held&&(current?.phase!=='battle'||!connected||current.paused||$('leaveOverlay')||$('disconnectOverlay')))return;
 reloadWanted=held;lastReloadAt=performance.now();dispatch({type:'reload',held});
 if(scene)updateFight();
}
function clearInputs(send=true){
 const wasReloading=reloadWanted;reloadWanted=false;pointerReload=false;keyReload=false;releaseReload?.();
 if(send&&wasReloading&&current?.phase==='battle'&&connected)dispatch({type:'reload',held:false});
 if(tilt.enabled)tilt.recenter(performance.now());touchAim={x:0,y:0};touchMove={x:0,y:0};keys.clear();lastMove={x:0,y:0};lastMoveAt=0;
 if(send&&current?.phase==='battle'&&connected)dispatch({type:'move',x:0,y:0});
 if(scene){$('aimKnob')?.style.setProperty('transform','translate(-50%,-50%)');document.querySelectorAll('.direction.active').forEach(el=>el.classList.remove('active'))}
}
function reset(){solo.stop();clearInputs(false);releaseReload=null;closeNet();state=null;current=null;scene=null;role=null;mode='';seat=0;phaseKey='';lastEvent=0;releaseWake();$('disconnectOverlay')?.remove();$('leaveOverlay')?.remove()}
function drawAvatars(){
 $('avatars').innerHTML=avatarNames.map((name,i)=>'<button class="avatar '+(profile.avatar===i?'active':'')+'" data-index="'+i+'" aria-pressed="'+(profile.avatar===i)+'">'+avatarArt(i,50)+'<small>'+esc(name)+'</small></button>').join('');
 $('avatars').querySelectorAll('button').forEach(el=>el.onclick=()=>{saveProfile();profile.avatar=Number(el.dataset.index);store('cad-profile',profile);drawAvatars();$('heroMe').innerHTML=avatarArt(profile.avatar,140);beep()});
}
function home(){
 reset();app.innerHTML='<section class="page">'+header()+
 '<div class="hero"><div><div class="eyebrow">FRONTAL-DUELL</div><h1>Crazy Aim<span>Duell</span></h1><p>Zielkreuz. Wattebausch. Ausweichen.</p></div><div class="hero-scene"><div id="heroMe">'+avatarArt(profile.avatar,140)+'</div><div class="hero-reticle">⊕</div><div>'+avatarArt((profile.avatar+8)%15,140)+'</div></div></div>'+
 '<div class="home-grid"><section class="panel"><div class="row heading"><h2>Deine Figur</h2><small>Number Rush</small></div><label for="name" class="sr-only">Dein Spielername</label><input id="name" value="'+esc(profile.name||'Spieler')+'" maxlength="20" placeholder="Spielername"><div id="avatars" class="avatars"></div></section>'+
 '<section class="panel actions"><h2>Spielmodus</h2><button class="primary mode-btn" id="multi"><span>📱</span><div>2 Handys<small>Mitspieler im WLAN / online</small></div></button><button class="mode-btn" id="bot"><span>🤖</span><div>Training gegen Bot<small>Zielen und ausweichen üben</small></div></button><button class="mode-btn solo-menu-btn" id="solo"><span>🎯</span><div>Singleplayer · Zieljagd<small>Level, Zeit &amp; Highscore</small></div></button>'+b('help','Duellregeln','ghost')+'</section></div>'+
 '<footer>'+b('sound',sound?'🔊 Ton an':'🔇 Ton aus','ghost')+b('haptics',haptics?'📳 Vibration an':'📴 Vibration aus','ghost')+b('tiltToggle','✥ Ausweichen: Steuerkreuz','ghost')+b('install','App installieren','ghost')+'</footer></section>';
 drawAvatars();bindTiltControls();$('name').onchange=saveProfile;
 on('multi',()=>{saveProfile();beep();lobby()});on('bot',()=>{saveProfile();beep();startBot()});on('solo',()=>{saveProfile();beep();reset();solo.show()});on('help',help);
 on('sound',()=>{sound=!sound;store('cad-sound',sound);$('sound').textContent=sound?'🔊 Ton an':'🔇 Ton aus';beep()});
 on('haptics',()=>{haptics=!haptics;store('cad-haptics',haptics);$('haptics').textContent=haptics?'📳 Vibration an':'📴 Vibration aus';buzz(35)});
 on('install',async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else tell('Android: Browser-Menü → App installieren. iPhone: Teilen → Zum Home-Bildschirm.')});
}
function help(){app.innerHTML='<section class="page narrow">'+header('Anleitung')+'<section class="panel"><h1>So spielt ihr</h1><p>Beide starten mit 100 LP. Der Gegner steht frontal vor dir, deine eigene Figur ist transparent.</p><div class="rules"><article><strong>Linker Joystick</strong><p>Bewege dein Fadenkreuz in jede Richtung. Beim Loslassen bleibt es an seinem Zielpunkt.</p></article><article><strong>Rechts: Werfen</strong><p>Ein Tipp wirft einen Wattebausch zum aktuellen Zielpunkt. 20 Wattebäusche im Magazin. NACHLADEN gedrückt halten: 2 Schuss pro Sekunde, jederzeit. Während des Ladens kannst du nicht werfen.</p></article><article><strong>Rechts unten: Ausweichen</strong><p>Wähle das Steuerkreuz oder die Neigungssteuerung. Halte das Handy zur Kalibrierung bequem und ruhig. Kippe es nach links, rechts, vorne oder hinten; je stärker, desto schneller. Ein ankommender Wattebausch trifft erst nach 0,42 s. Bewege deine transparente Figur weg von der Warnmarkierung.</p></article></div><p>Jeder Treffer kostet 5 LP. Wer zuerst 0 LP hat, verliert. Am Computer: WASD = zielen, Pfeiltasten = bewegen, Leertaste = werfen, R halten = nachladen.</p>'+b('home','Zurück','primary')+'</section></section>';on('home',home)}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
function lobby(tab=lobbyTab){reset();lobbyTab=tab;lobbyStatus='';app.innerHTML='<section class="page narrow">'+header('Multiplayer')+'<div class="row heading"><h1>2 Handys koppeln</h1>'+b('back','Zurück','ghost')+'</div><div class="tabs">'+b('onlineTab','Raumcode',tab==='online'?'active':'')+b('localTab','Lokal / Hotspot',tab==='local'?'active':'')+'</div><section class="panel" id="lobbyBody">'+(tab==='online'?'<h2>Mit Raumcode</h2><p>Beide öffnen dieselbe Version. Erstellt einen Raum und gebt den sechsstelligen Code auf dem zweiten Handy ein. Für die Kopplung ist Internet erforderlich.</p>'+b('host','Raum erstellen','primary')+'<div class="row"><input id="roomInput" inputmode="numeric" maxlength="6" placeholder="6-stelliger Raumcode" aria-label="Raumcode">'+b('join','Beitreten','accent')+'</div>':'<h2>Im selben WLAN / Hotspot</h2><p>Manuelle Kopplung ohne Signalisierungsserver: Einladung und Antwortcode zwischen beiden Geräten austauschen.</p>'+b('localHost','Handy 1 · Einladung erstellen','primary')+b('localGuest','Handy 2 · Einladung eingeben','accent'))+'<div id="netStatus" class="status">Bereit</div></section></section>';
 on('back',home);on('onlineTab',()=>lobby('online'));on('localTab',()=>lobby('local'));on('host',()=>onlineStart(true));on('join',()=>onlineStart(false));on('localHost',()=>localStart(true));on('localGuest',()=>localStart(false))
}
function status(s){lobbyStatus=s;if($('netStatus'))$('netStatus').textContent=s}
function callbacks(){return {status,open:networkOpen,data:networkData,close:networkClose}}
function setRole(host,kind){closeNet();role=host?'host':'guest';seat=host?0:1;mode=kind;token=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-');lastMessage=Date.now();lastSent=lastPing=0}
async function copyText(s){try{await navigator.clipboard.writeText(s);tell('Kopiert')}catch{const t=document.createElement('textarea');t.value=s;document.body.append(t);t.select();try{document.execCommand('copy');tell('Kopiert')}catch{tell('Bitte Text manuell kopieren.')}t.remove()}}
async function onlineStart(host){
 const code=host?String(Math.floor(100000+Math.random()*900000)):$('roomInput').value.trim();if(!/^\d{6}$/.test(code)){tell('Bitte sechs Ziffern eingeben.');return}
 setRole(host,'online');$('lobbyBody').innerHTML='<h2>'+(host?'Dein Raumcode':'Raum '+code)+'</h2>'+(host?'<div class="room-code">'+code+'</div>'+b('copyRoom','Code kopieren','ghost'):'')+'<div class="spinner"></div><div id="netStatus" class="status">Verbindung wird aufgebaut …</div>'+b('cancelConnect','Abbrechen','ghost');
 on('copyRoom',()=>copyText(code));on('cancelConnect',()=>lobby('online'));
 try{const n=new OnlineLink(callbacks());net=n;await n.open(host,code)}catch(e){if(role&&mode==='online')status(e.message)}
}
function localPanel(html){$('lobbyBody').innerHTML=html+'<div id="netStatus" class="status">'+esc(lobbyStatus||'Bereit')+'</div>'+b('cancelConnect','Abbrechen','ghost');on('cancelConnect',()=>lobby('local'))}
function codeBox(code){return '<textarea id="outCode" readonly aria-label="Kopplungscode">'+esc(code)+'</textarea><div class="row">'+b('copyCode','Code kopieren','ghost')+b('shareCode','Teilen','ghost')+'</div>'}
function codeButtons(code){on('copyCode',()=>copyText(code));on('shareCode',async()=>{if(navigator.share){try{await navigator.share({text:code,title:'Crazy Aim Kopplung'})}catch{}}else copyText(code)})}
async function localStart(host){
 setRole(host,'local');lobbyStatus='Bereit';try{net=new LocalLink(callbacks())}catch(e){status(e.message);return}
 const n=net;
 if(host){localPanel('<h2>Einladung wird erstellt</h2><div class="spinner"></div>');try{const code=await n.offer();if(net!==n)return;
 localPanel('<h2>1 · Einladung senden</h2>'+codeBox(code)+'<h2>2 · Antwort einfügen</h2><textarea id="inCode" placeholder="Antwortcode"></textarea>'+b('acceptLocal','Verbinden','primary'));codeButtons(code);
 on('acceptLocal',async()=>{try{await n.accept($('inCode').value);if(net===n)status('Verbindung wird aufgebaut …')}catch(e){status(e.message)}})
 }catch(e){if(net===n)status(e.message)}}
 else{localPanel('<h2>1 · Einladung einfügen</h2><textarea id="inCode" placeholder="Einladungscode"></textarea>'+b('makeAnswer','Antwort erstellen','primary'));on('makeAnswer',async()=>{try{status('Antwort wird erstellt …');const code=await n.answer($('inCode').value);if(net!==n)return;localPanel('<h2>2 · Antwort an Handy 1 senden</h2>'+codeBox(code)+'<p>Handy 1 fügt diesen Antwortcode ein.</p>');codeButtons(code)}catch(e){status(e.message)}})}
}
function networkOpen(){if(!role||!net)return;lastMessage=Date.now();status('Verbunden · Spiel wird vorbereitet …');net.send({type:'hello',version:VERSION,profile,token})}
function networkClose(){if(!role||!net)return;connected=false;clearInputs(false);if(state){state.paused=true;stopMovement(state);setView(view(state))}
 status('Verbindung unterbrochen. '+(mode==='online'?'Wiederverbindung läuft …':'WLAN / Hotspot prüfen.'));if(current&&current.phase!=='ended')showDisconnect()}
function networkData(m){
 if(!m||typeof m!=='object'||!net||!role)return;lastMessage=Date.now();
 if(m.type==='hello'){
  if(m.version!==VERSION){status('Bitte dieselbe App-Version auf beiden Geräten öffnen.');net.send({type:'error',message:'Unterschiedliche App-Versionen'});return}
  if(role==='host'){
   if(guestToken&&guestToken!==m.token){net.send({type:'error',message:'Raum bereits belegt'});return}
   if(!m.profile||typeof m.token!=='string')return;
   guestToken=m.token;if(!connected&&tilt.enabled)tilt.recenter(performance.now());connected=true;hideDisconnect();
   if(!state){state=newMatch([profile,m.profile]);beginMatch()}else{state.paused=false;stopMovement(state)}
   sendState(true);
  }
  return;
 }
 if(m.type==='error'){status(String(m.message||'Verbindungsfehler'));tell(String(m.message||'Verbindungsfehler'));return}
 if(m.type==='ping'){net.send({type:'pong'});return}
 if(m.type==='pong'){if(!connected)networkOpen();return}
 if(role==='host'&&state&&connected&&m.token===guestToken){
  if(m.type==='action'){if(action(state,1,m.action)&&m.action.type!=='move')sendState(true);return}
  if(m.type==='leave'){home();tell('Mitspieler hat das Duell verlassen.');return}
 }
 if(role==='guest'&&m.type==='state'&&m.state&&Array.isArray(m.state.players)&&m.state.players.length===2){
  if(!connected&&tilt.enabled)tilt.recenter(performance.now());connected=true;hideDisconnect();if(m.state.phase!=='ended')requestWake();setView(m.state);return;
 }
 if(role==='guest'&&m.type==='endedByLeave'){home();tell('Mitspieler hat das Duell verlassen.')}
}
function sendState(force=false){if(role==='host'&&state&&connected&&guestToken&&(force||Date.now()-lastSent>=45)){lastSent=Date.now();net?.send({type:'state',state:view(state)})}}
function startBot(){reset();role='bot';mode='bot';seat=0;state=newMatch([profile,{name:'Chaos-Bot',avatar:(profile.avatar+8)%15}],{bot:true});connected=true;beginMatch()}
function beginMatch(){lastEvent=0;phaseKey='';aim={x:W/2,y:H/2};requestWake();setView(view(state))}
function dispatch(a){
 if(!current||current.paused||!connected)return false;
 a={...a,phaseId:current.phaseId};if(role==='guest')return net?.send({type:'action',token,action:a})||false;
 const ok=action(state,seat,a);if(ok&&a.type!=='move'){setView(view(state));sendState(true)}return ok;
}
function showDisconnect(){if($('disconnectOverlay'))return;const el=document.createElement('div');el.id='disconnectOverlay';el.className='overlay';el.innerHTML='<div class="panel center"><h2>Verbindung unterbrochen</h2><p>Das Duell ist pausiert. '+(mode==='online'?'Wiederverbindung wird versucht.':'Bitte WLAN oder Hotspot prüfen.')+'</p>'+b('leaveDisconnected','Verlassen','ghost')+'</div>';document.body.append(el);on('leaveDisconnected',leavePrompt)}
function hideDisconnect(){$('disconnectOverlay')?.remove()}
function leavePrompt(){
 if($('leaveOverlay'))return;clearInputs();const el=document.createElement('div');el.id='leaveOverlay';el.className='overlay';el.innerHTML='<div class="panel center"><h2>Duell verlassen?</h2><p>Das laufende Spiel endet.</p><div class="row">'+b('stay','Weiterspielen','primary')+b('leaveNow','Verlassen','ghost')+'</div></div>';document.body.append(el);on('stay',()=>{el.remove();clearInputs()});on('leaveNow',()=>{net?.send({type:role==='host'?'endedByLeave':'leave',token});home()})
}
function setView(s){
 if(!s)return;current=s;viewAt=performance.now();const key=s.phase+':'+s.phaseId;
 if(phaseKey!==key){phaseKey=key;scene=null;clearInputs(false);if(s.phase==='briefing')renderBriefing();else if(s.phase==='countdown')renderCountdown();else if(s.phase==='battle')renderFight();else if(s.phase==='ended')renderEnd()}
 if(s.phase==='briefing')updateBriefing();else if(s.phase==='countdown'&&$('count'))$('count').textContent=Math.max(1,Math.ceil(s.left));else if(s.phase==='battle')updateFight();
}
function renderBriefing(){
 const me=current.players[seat],other=current.players[1-seat];
 app.innerHTML='<section class="page narrow">'+header('Duell')+'<section class="panel"><div class="match"><div>'+avatarArt(me.avatar,80)+'<b>'+esc(me.name)+'</b><small id="myReady"></small></div><strong>100 LP<br>VS<br>100 LP</strong><div>'+avatarArt(other.avatar,80)+'<b>'+esc(other.name)+'</b><small id="otherReady"></small></div></div><div class="rules"><article><strong>🎯 Zielen</strong><p>Linker Joystick bewegt dein Zielkreuz.</p></article><article><strong>⚪ Werfen</strong><p>Rechts tippen: 5 LP pro Treffer. 20 Wattebäusche. NACHLADEN halten: 2 pro Sekunde, jederzeit.</p></article><article><strong>↔ Ausweichen</strong><p>Steuerkreuz oder Handy-Neigung bewegt deine transparente Figur. Wähle die Steuerung für dein Gerät.</p></article></div><p>Weiche der roten Warnmarkierung aus, bevor der gegnerische Wattebausch ankommt.</p><div class="row">'+b('ready','Bereit · Duell starten','primary')+b('tiltToggle','✥ Ausweichen: Steuerkreuz','ghost')+b('leave','Verlassen','ghost')+'</div></section></section>';
 on('ready',()=>{dispatch({type:'ready'});beep()});on('leave',leavePrompt);bindTiltControls();updateBriefing();
}
function updateBriefing(){const p=current.players[seat],o=current.players[1-seat];$('myReady').textContent=p.ready?'✓ Bereit':'Wartet';$('otherReady').textContent=o.ready?'✓ Bereit':'Wartet';$('ready').disabled=p.ready;$('ready').textContent=p.ready?'Warte auf Gegner …':'Bereit · Duell starten'}
function renderCountdown(){app.innerHTML='<section class="page narrow">'+header('Start')+'<div class="countdown"><h2>Mach dich bereit!</h2><div id="count" class="count">3</div><p>Beide spielen gleichzeitig.</p>'+b('leave','Verlassen','ghost')+'</div></section>';on('leave',leavePrompt)}
const ns='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={}){const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el}
function fighter(p,isMe){
 // Same coordinate plane for both players. Own figure is deliberately translucent.
 return '<g id="'+(isMe?'meFig':'enemyFig')+'" class="fighter '+(isMe?'self':'opponent')+'"><g transform="translate(-69 -77)">'+avatarArt(p.avatar,138).replace('<svg ','<svg height="154" ')+'</g><g transform="translate(0 91)"><rect x="-52" y="-13" width="104" height="23" rx="11" fill="'+(isMe?'#12474d':'#3e2e1d')+'"/><text y="3" text-anchor="middle" fill="'+(isMe?'#9df9ef':'#ffe3b4')+'" font-size="17" font-weight="800">'+(isMe?'DU':'GEGNER')+'</text></g></g>';
}
function renderFight(){
 aim={x:W/2,y:H/2};lastMoveAt=0;
 const me=current.players[seat],other=current.players[1-seat];
 app.innerHTML='<section class="game"><header class="hud"><div class="hud-player"><div><b>'+esc(me.name)+'</b><strong id="myLP">100 LP</strong></div><div class="health"><i id="myBar"></i></div></div><div class="hud-center"><b>DUELL</b><small id="fightTime">00:00</small></div><div class="hud-player enemy"><div><b>'+esc(other.name)+'</b><strong id="enemyLP">100 LP</strong></div><div class="health"><i id="enemyBar"></i></div></div>'+b('leave','×','exit')+'</header>'+
 '<div class="fight-layout"><aside class="control-rail aim-rail"><span class="control-title">ZIELEN</span><div id="aimPad" class="joystick" role="application" aria-label="Joystick für Zielkreuz"><span class="joy-h">↔</span><span class="joy-v">↕</span><div id="aimKnob" class="joy-knob">⊕</div></div><span class="control-caption">Joystick</span></aside>'+
 '<div class="arena-wrap"><div class="arena"><svg id="field" viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-label="Duell-Spielfeld"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#273b56"/><stop offset="1" stop-color="#0d2032"/></linearGradient><radialGradient id="glow"><stop stop-color="#83c0e0" stop-opacity=".18"/><stop offset="1" stop-color="#172943" stop-opacity="0"/></radialGradient><pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#92b9d1" stroke-opacity=".13" stroke-width="1"/></pattern><radialGradient id="cottonFill"><stop stop-color="#fff"/><stop offset="1" stop-color="#c5e1ef"/></radialGradient></defs>'+
 '<rect width="1000" height="600" fill="url(#sky)"/><rect width="1000" height="600" fill="url(#grid)"/><ellipse cx="500" cy="300" rx="510" ry="320" fill="url(#glow)"/><rect x="18" y="18" width="964" height="564" rx="20" fill="none" stroke="#6b93a5" stroke-opacity=".35" stroke-width="2"/><circle cx="500" cy="300" r="115" fill="none" stroke="#8eb2cb" stroke-opacity=".15" stroke-width="2"/><path d="M500 20V580M20 300H980" stroke="#8eb2cb" stroke-opacity=".14" stroke-dasharray="14 14"/>'+
 fighter(me,true)+fighter(other,false)+'<g id="shotsLayer"></g><g id="effectsLayer"></g><g id="crosshair" stroke="#ffe081" stroke-width="4" fill="none"><circle r="23"/><path d="M-39 0H-15M15 0H39M0 -39V-15M0 15V39" stroke-linecap="round"/><circle r="3" fill="#ffe081" stroke="none"/></g></svg><div id="hitToast" class="hit-toast" hidden></div></div><div class="arena-legend"><span>◌ Du (transparent)</span><span>⊕ Zielkreuz</span><span>◎ Gegner</span></div></div>'+
 '<aside class="control-rail action-rail"><button id="throw" class="throw-btn"><span class="cotton-icon">⚪</span><strong>WERFEN</strong><small id="duelAmmo">20 / 20</small></button><button id="duelReload" class="reload-btn" aria-label="Watte nachladen, gedrückt halten"><strong>↻ NACHLADEN</strong><small id="duelReloadCount">Halten · +2/s</small></button><span class="control-title">AUSWEICHEN</span><button id="tiltToggle" class="tilt-switch">📱 Neigung</button><div id="movePad" class="dpad" role="application" aria-label="Steuerkreuz zum Ausweichen"><div class="direction up" data-dir="up">▲</div><div class="direction left" data-dir="left">◀</div><div class="dpad-center">✦</div><div class="direction right" data-dir="right">▶</div><div class="direction down" data-dir="down">▼</div></div><div id="tiltPanel" class="tilt-panel" hidden><div class="tilt-meter" aria-hidden="true"><div class="tilt-mark"></div><div id="tiltDot" class="tilt-dot"></div></div><small id="tiltStatus">Halte das Handy ruhig …</small><button id="tiltCalibrate" class="tilt-calibrate">Neu kalibrieren</button></div></aside></div><div class="orientation-hint">Für optimale Steuerung Handy quer halten.</div></section>';
 on('leave',leavePrompt);
 scene={shots:new Map(),effects:new Map(),lastTime:current.time};
 bindPad($('aimPad'),false);bindPad($('movePad'),true);bindTiltControls();
 $('throw').addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();fire()});
 $('throw').addEventListener('click',e=>{if(e.detail===0)fire()});
 releaseReload=bindHold($('duelReload'),held=>{pointerReload=held;reloadInput()});
 updateFight();drawScene(performance.now());
}
function bindPad(el,dpad){
 let pointer=null;
 const update=e=>{
  const r=el.getBoundingClientRect(),rx=(e.clientX-r.left-r.width/2)/(r.width/2),ry=(e.clientY-r.top-r.height/2)/(r.height/2);
  let v=vector(rx,ry)||{x:0,y:0};if(Math.hypot(rx,ry)<.12)v={x:0,y:0};
  if(dpad){
   if(v.x||v.y){const angle=Math.round(Math.atan2(v.y,v.x)/(Math.PI/4))*Math.PI/4;v={x:Math.abs(Math.cos(angle))<.1?0:Math.cos(angle),y:Math.abs(Math.sin(angle))<.1?0:Math.sin(angle)}}
   touchMove=v;
   for(const node of el.querySelectorAll('.direction'))node.classList.toggle('active',({up:v.y<-.3,down:v.y>.3,left:v.x<-.3,right:v.x>.3})[node.dataset.dir]);
  }else{touchAim=v;const d=Math.min(r.width,r.height)*.27;$('aimKnob').style.transform='translate(calc(-50% + '+(v.x*d)+'px),calc(-50% + '+(v.y*d)+'px))'}
 };
 function resetPad(e){if(e.pointerId!==pointer)return;pointer=null;if(dpad){touchMove={x:0,y:0};el.querySelectorAll('.direction').forEach(n=>n.classList.remove('active'))}else{touchAim={x:0,y:0};$('aimKnob')?.style.setProperty('transform','translate(-50%,-50%)')}}
 el.addEventListener('pointerdown',e=>{if(pointer!==null||e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();pointer=e.pointerId;el.setPointerCapture(pointer);update(e)});
 el.addEventListener('pointermove',e=>{if(e.pointerId===pointer){e.preventDefault();update(e)}});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,resetPad);
}
function inputFromKeys(left,right,up,down){return vector(Number(keys.has(right))-Number(keys.has(left)),Number(keys.has(down))-Number(keys.has(up)))}
const aimInput=()=>{const v=inputFromKeys('a','d','w','s');return v.x||v.y?v:touchAim};
const moveInput=now=>{const v=inputFromKeys('ArrowLeft','ArrowRight','ArrowUp','ArrowDown');return v.x||v.y?v:tilt.enabled?tilt.read(now):touchMove};
function fire(){if(current?.phase!=='battle'||!connected||current.paused||$('leaveOverlay')||$('disconnectOverlay')||reloadWanted||current.players[seat].reloading||current.players[seat].cottonAmmo<=0)return false;if(dispatch({type:'throw',x:aim.x,y:aim.y})){beep('throw');buzz(14);const t=$('throw');if(t){t.classList.remove('fired');void t.offsetWidth;t.classList.add('fired')}return true}return false}
window.addEventListener('keydown',e=>{if(current?.phase!=='battle')return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(k==='r'){e.preventDefault();keyReload=true;reloadInput();return}if(['a','d','w','s','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(k)){e.preventDefault();if(k===' '){if(!e.repeat)fire()}else keys.add(k)}});
window.addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;keys.delete(k);if(k==='r'){keyReload=false;reloadInput()}});
window.addEventListener('blur',()=>clearInputs());
window.addEventListener('focus',()=>{if(tilt.enabled)calibrateTiltSilently()});
function calibrateTiltSilently(){tilt.recenter(performance.now());updateTiltUI()}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')clearInputs();else{if(tilt.enabled)calibrateTiltSilently();if(current&&current.phase!=='ended')requestWake()}});
function updateFight(){
 if(!scene)return;const p=current.players[seat],o=current.players[1-seat];
 $('myLP').textContent=p.lp+' LP';$('enemyLP').textContent=o.lp+' LP';$('myBar').style.width=p.lp+'%';$('enemyBar').style.width=o.lp+'%';const reloading=reloadWanted||p.reloading;
 $('throw').disabled=!connected||current.paused||reloading||p.cottonAmmo<=0;
 $('duelAmmo').textContent=p.cottonAmmo+' / '+COTTON_MAGAZINE;
 const reload=$('duelReload');reload.disabled=!connected||current.paused;reload.classList.toggle('reloading',reloading);
 reload.setAttribute('aria-pressed',String(reloading));
 $('duelReloadCount').textContent=reloading?(p.cottonAmmo===COTTON_MAGAZINE?'Voll · loslassen':p.cottonAmmo+' / '+COTTON_MAGAZINE+' · +2/s'):'Halten · +2/s';
 const t=Math.max(0,Math.floor(current.time-(current.battleStarted??current.time)));$('fightTime').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
 const fresh=current.events.filter(e=>e.id>lastEvent);if(fresh.length){lastEvent=fresh.at(-1).id;const hit=fresh.filter(e=>e.type==='hit').at(-1);if(hit){const mine=hit.seat===seat,el=$('hitToast');el.textContent=mine?'Getroffen! −'+hit.damage+' LP':'Treffer! −'+hit.damage+' LP';el.className='hit-toast '+(mine?'hurt':'score');el.hidden=false;scene.lastHit=current.time;beep('hit');if(mine)buzz([45,25,45])}}
 if(scene.lastHit===undefined||current.time-scene.lastHit>.95)$('hitToast').hidden=true;
}
function drawScene(now){
 if(!scene||current?.phase!=='battle')return;
 // Small extrapolation for smooth movement between host snapshots.
 const delta=current.paused||!connected?0:Math.min(.075,Math.max(0,(now-viewAt)/1000));
 const time=current.time+delta;
 for(let i=0;i<2;i++){const p=current.players[i],m=limitPosition(p.x+p.dx*MOVE_SPEED*delta,p.y+p.dy*MOVE_SPEED*delta);$(i===seat?'meFig':'enemyFig').setAttribute('transform','translate('+m.x+' '+m.y+')')}
 $('crosshair').setAttribute('transform','translate('+aim.x+' '+aim.y+')');
 const active=new Set();
 for(const q of current.shots){
  active.add(q.id);let v=scene.shots.get(q.id),incoming=q.seat!==seat;
  if(!v){const g=svgEl('g'),ring=svgEl('circle',{fill:'none',stroke:incoming?'#ff8b89':'#a6eee7','stroke-width':3,'stroke-dasharray':incoming?'10 6':'5 7'}),trail=svgEl('line',{stroke:incoming?'#ffc9c1':'#9aeadd','stroke-width':4,'stroke-linecap':'round',opacity:.6}),ball=svgEl('circle',{fill:'url(#cottonFill)',stroke:'#fff','stroke-width':1.5});g.append(ring,trail,ball);$('shotsLayer').append(g);v={g,ring,trail,ball};scene.shots.set(q.id,v)}
  const u=clamp((time-q.t)/FLIGHT,0,1),x=q.startX+(q.x-q.startX)*u,y=q.startY+(q.y-q.startY)*u-Math.sin(u*Math.PI)*24;
  v.ring.setAttribute('cx',q.x);v.ring.setAttribute('cy',q.y);v.ring.setAttribute('r',incoming?RX+(1-u)*30:17+(1-u)*20);v.ring.setAttribute('opacity',incoming?.92:.65);
  v.ball.setAttribute('cx',x);v.ball.setAttribute('cy',y);v.ball.setAttribute('r',incoming?7+u*12:15-u*8);
  const a=clamp(u-.16,0,1);v.trail.setAttribute('x1',q.startX+(q.x-q.startX)*a);v.trail.setAttribute('y1',q.startY+(q.y-q.startY)*a-Math.sin(a*Math.PI)*24);v.trail.setAttribute('x2',x);v.trail.setAttribute('y2',y);
 }
 for(const [id,v] of scene.shots)if(!active.has(id)){v.g.remove();scene.shots.delete(id)}
 const eventSet=new Set();
 for(const e of current.events){const age=Math.max(0,time-e.time);if(age>.8)continue;eventSet.add(e.id);let v=scene.effects.get(e.id);if(!v){const g=svgEl('g'),r=svgEl('circle',{cx:e.x,cy:e.y,fill:'none',stroke:e.type==='hit'?'#ffbc78':'#afd8e5','stroke-width':5}),text=svgEl('text',{x:e.x,'text-anchor':'middle','font-size':25,'font-weight':900,fill:e.type==='hit'?'#fff0c5':'#c3dce7',stroke:'#182c40','stroke-width':4,'paint-order':'stroke'});text.textContent=e.type==='hit'?'−'+e.damage+' LP':'Daneben';g.append(r,text);$('effectsLayer').append(g);v={g,r,text};scene.effects.set(e.id,v)}v.g.setAttribute('opacity',1-age/.8);v.r.setAttribute('r',14+age*55);v.text.setAttribute('y',e.y-20-age*42)}
 for(const [id,v] of scene.effects)if(!eventSet.has(id)){v.g.remove();scene.effects.delete(id)}
}
function renderEnd(){
 clearInputs(false);releaseWake();hideDisconnect();const p=current.players[seat],o=current.players[1-seat],won=current.winner===seat;
 app.innerHTML='<section class="page narrow">'+header('Ergebnis')+'<section class="panel center"><h1 class="result-title '+(won?'win':'')+'">'+(won?'GEWONNEN!':current.winner===-1?'UNENTSCHIEDEN':'VERLOREN')+'</h1><div class="match"><div>'+avatarArt(p.avatar,105)+'<b>'+esc(p.name)+'</b></div><strong>🏆</strong><div>'+avatarArt(o.avatar,105)+'<b>'+esc(o.name)+'</b></div></div><div class="result-table"><strong>'+p.lp+'</strong><span>Rest-LP</span><strong>'+o.lp+'</strong><strong>'+p.throws+'</strong><span>Würfe</span><strong>'+o.throws+'</strong><strong>'+p.hits+'</strong><span>Treffer</span><strong>'+o.hits+'</strong></div>'+b('home','Hauptmenü','primary')+(role==='bot'?b('again','Noch ein Duell','ghost'):'')+'</section></section>';on('home',home);on('again',startBot)
}
let previous=0,acc=0,lastRender=0;
function loop(now){
 const dt=previous?Math.min(.1,(now-previous)/1000):0;previous=now;
 if(current?.phase==='battle'&&connected&&!current.paused&&!$('leaveOverlay')&&!$('disconnectOverlay')){
  if(reloadWanted&&now-lastReloadAt>130){dispatch({type:'reload',held:true});lastReloadAt=now}
  aim=moveAim(aim,aimInput(),dt);
  const m=moveInput(now);
  if(Math.abs(m.x-lastMove.x)>.001||Math.abs(m.y-lastMove.y)>.001||now-lastMoveAt>130){dispatch({type:'move',x:m.x,y:m.y});lastMove=m;lastMoveAt=now}
 }
 if(state&&(role==='host'||role==='bot')){
  acc+=dt;while(acc>=1/60){tick(state,1/60);acc-=1/60}
  if(now-lastRender>32){lastRender=now;setView(view(state));sendState()}
 }
 if(net&&Date.now()-lastPing>1200){lastPing=Date.now();net.send({type:'ping'})}
 if(net&&connected&&Date.now()-lastMessage>5000&&current&&current.phase!=='ended')networkClose();
 if(scene){drawScene(now);if(tilt.enabled)updateTiltUI(now)}requestAnimationFrame(loop);
}
const solo=createSoloController({app,onHome:home,beep,buzz,wake:requestWake,releaseWake,read,store});
home();requestAnimationFrame(loop);

