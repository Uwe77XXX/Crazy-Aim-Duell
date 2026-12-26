// Device-orientation input, calibrated to a comfortable holding position.
// Only normalized movement vectors leave the device via the existing game protocol.
const RAD=Math.PI/180, DEG=180/Math.PI;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const zero=()=>({x:0,y:0});
export const TILT_DEADZONE=3, TILT_FULL=20, TILT_STALE_MS=2500;
export function normalizeOrientation(angle){
 return Number.isFinite(angle)?((Math.round(angle/90)*90%360)+360)%360:0;
}
export function screenGravity(beta,gamma,angle=0){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
 const br=beta*RAD,gr=gamma*RAD,theta=normalizeOrientation(angle)*RAD;
 // Gravity in the device axes: x right, y down, z into the display.
 const gx=Math.cos(br)*Math.sin(gr),gy=Math.sin(br),gz=Math.cos(br)*Math.cos(gr);
 // Map natural device coordinates to the current displayed screen coordinates.
 return {x:Math.cos(theta)*gx+Math.sin(theta)*gy,y:-Math.sin(theta)*gx+Math.cos(theta)*gy,z:gz};
}
export function tiltAngles(beta,gamma,angle=0){
 const g=screenGravity(beta,gamma,angle);if(!g)return null;
 // Use the third dimension to retain up/down sensitivity when held near upright.
 return {x:Math.atan2(g.x,Math.hypot(g.y,g.z))*DEG,y:Math.atan2(g.y,g.z)*DEG};
}
export function angleDelta(a,b){return ((a-b+180)%360+360)%360-180}
export function tiltVector(current,neutral,dead=TILT_DEADZONE,full=TILT_FULL){
 if(!current||!neutral)return zero();
 const x=angleDelta(current.x,neutral.x),y=angleDelta(current.y,neutral.y),n=Math.hypot(x,y);
 if(n<=dead)return zero();
 const speed=clamp((n-dead)/(full-dead),0,1);
 return {x:x/n*speed,y:y/n*speed};
}
export class TiltInput {
 constructor(){this.enabled=false;this.invalidate()}
 enable(){this.enabled=true;this.invalidate()}
 disable(){this.enabled=false;this.invalidate()}
 invalidate(){
  this.angle=null;this.last=null;this.neutral=null;this.sampleAt=-Infinity;this.output=zero();
 }
 recenter(now){
  this.output=zero();
  this.neutral=this.last&&now-this.sampleAt<=TILT_STALE_MS?{...this.last}:null;
  return !!this.neutral;
 }
 feed(beta,gamma,angle,now){
  if(!this.enabled||!Number.isFinite(now))return false;
  const next=tiltAngles(beta,gamma,angle);if(!next)return false;
  const orientation=normalizeOrientation(angle);
  const oldAt=this.sampleAt;
  // A rotated screen or resumed sensor is a new calibration; never jump on arrival.
  if(this.angle!==orientation||now-oldAt>TILT_STALE_MS){this.neutral=null;this.output=zero()}
  this.angle=orientation;this.last=next;this.sampleAt=now;
  if(!this.neutral){this.neutral={...next};this.output=zero();return true}
  const target=tiltVector(next,this.neutral);
  if(!target.x&&!target.y){this.output=zero();return true}
  const blend=clamp(1-Math.exp(-Math.max(1,now-oldAt)/55),.14,1);
  this.output={x:this.output.x+(target.x-this.output.x)*blend,y:this.output.y+(target.y-this.output.y)*blend};
  return true;
 }
 status(now){
  if(!this.enabled)return 'off';
  if(!this.last)return 'waiting';
  if(now-this.sampleAt>TILT_STALE_MS)return 'stale';
  return this.neutral?'ready':'waiting';
 }
 read(now){return this.status(now)==='ready'?{...this.output}:zero()}
}
