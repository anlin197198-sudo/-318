import {abs,max,min,clamp,smooth} from './route'

// Two motor channels, in normalized controller units. These are short
// vibration cues and never issue a steering wheel torque command.
export function vibration(c,t){
 const speed=Math.hypot(c.speed,c.lateral),rolling=smooth(1,9,speed)
 const shock=clamp(c.shake)*Math.exp(-max(0,c.shockTime)*8.5)
 const brake=rolling*max(0,-c.longG)
 const lock=rolling*c.absActive*(Math.floor(t/54)%2?.43:1)
 const rear=rolling*max(c.tyreR,c.handLock)
 const ripple=rolling*c.bump*(.5+.5*Math.abs(Math.sin(t*.023)))
 const corner=rolling*max(c.tyreF,c.tc*.78)
 const heavy=shock+.18*brake+.36*rear+.22*ripple
 const light=shock*.61+.39*lock+.23*corner+.133*rear+.24*ripple
 return [clamp(heavy),clamp(light)]
}

let motor=null,last=-1,failed=null
export const supportsRumble=gp=>!!(gp?.mapping==='standard'&&gp.vibrationActuator?.playEffect&&failed!==gp.vibrationActuator)
export function quietPad(){
 if(!motor)return
 try{motor.reset?.()?.catch?.(()=>{})}catch{}
 motor=null;last=-1
}
export function rumble(gp,level,c,now,enabled){
 if(!level||!enabled||!supportsRumble(gp)){
  quietPad()
  return
 }
 const out=gp.vibrationActuator
 if(motor&&out!==motor)quietPad()
 if(last>=0&&now-last<43)return
 last=now
 const [strong,weak]=vibration(c,now)
 if(!(max(strong,weak)>.042)){quietPad();return}
 const intensity=level===2?.79:.394
 const error=()=>{failed=out;if(out===motor)quietPad()}
 motor=out
 try{
  const pulse=out.playEffect('dual-rumble',{startDelay:0,duration:73,
   strongMagnitude:min(1,strong*intensity),weakMagnitude:min(1,weak*intensity)})
  pulse?.catch?.(error)
 }catch{error()}
}
