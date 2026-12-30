// F8 emergency stop. Both vehicles start at the same speed; the virtual
// driver's reaction is measured from the brake lights, not from the countdown.
// The lead is the same 1,570 kg sedan as in the ordinary road contact solver.
import * as T from 'three'
import {c,traffic,state,keys,pad,physics} from './sim'
import {weather} from './view'
import {adhesion,force,velocityStep,G} from './dynamics'
import {haloTex} from './scene'

const f=(v,n=2)=>v.toFixed(n)
const hud=()=>document.getElementById('benchCue')

export function setFollowing(t){
 const p=t.params,m=t.target=traffic[2],v=p.speed/3.6
 t.follow=true;t.ticks=0;t.cueTick=p.manual?116+Math.floor(Math.random()*148):135
 t.cue=t.cueTick/90;t.delayTick=Math.round(p.reaction*90)
 t.reaction=null;t.signalX=0;t.lit=false;t.minGap=t.clearance=p.gap
 t.span=(p.sport?1.33+.991:1.29+1.005)+2.21
 t.leadSpeed=v;t.leadingMu=adhesion(p.surface===1,p.surface===2,0,true)
 Object.assign(m,{x:c.x,s:c.s+p.gap+t.span,v,dir:1,kx:0,ks:0,spin:0,park:0,offset:0,angle:0,wait:false})
 state.course.follow=m;state.course.maintain=true
 // Independent high-visibility flares attached to the rear of the lead.
 const bulb=t.flare=new T.Group()
 const mat=t.flareMaterial=new T.SpriteMaterial({map:haloTex,transparent:true,color:0xff1905,depthWrite:false,blending:T.AdditiveBlending})
 for(let sign of [-1,1]){
  const q=new T.Sprite(mat)
  q.scale.set(1.77,1.06,1);q.position.set(.763*sign,.86,2.35);bulb.add(q)
 }
 t.rig.add(bulb)
 syncFollowing(t)
}
export function syncFollowing(t){
 const m=t.target
 const lean=t.lit&&t.leadSpeed>.03?-.039:0
 m.m.position.set(m.x,t.y0+.023,-m.s)
 m.m.rotation.set(lean,0,0,'YXZ')
 m.m.userData.stopLamp.emissiveIntensity=t.lit?5:.17
 t.flare.visible=!!t.lit;t.flare.position.copy(m.m.position);t.flare.rotation.copy(m.m.rotation)
}
export function clearFollowing(t){
 hud().hidden=true
 if(!t.follow)return
 t.flareMaterial.dispose();t.flare.clear()
 t.target.m.userData.stopLamp.emissiveIntensity=.33
}
export function followStep(t,h){
 const {manual}=t.params,course=state.course,m=t.target
 const pressed=manual?(keys.has('KeyS')||keys.has('ArrowDown')||pad.brake>.05):t.ticks>=t.cueTick+t.delayTick
 if(pressed&&!t.lit){
  t.early=t.done=true;t.t+=h;t.result='提前制动　·　请等前车亮起刹车灯再按 S'
  return
 }
 if(pressed&&t.reaction===null&&!t.collided){
  t.reaction=(t.ticks-t.cueTick)/90
  t.reactionDist=c.s-t.signalX
 }
 course.braking=pressed
 course.maintain=!t.collided&&t.reaction===null
 const v=t.leadSpeed
 const a=t.lit&&v>0?force(v,-1.15*G,t.leadingMu,0,true,0,110):0
 const next=velocityStep(v,a,h,true)
 // Contact is swept over the actual interval of motion. Before any impulse
 // the lead advances by the trapezoid of its two endpoint velocities.
 m.v=(v+next)/2;m.park=0;m.ks=m.kx=m.spin=0
 physics(h,weather.wet,weather.snow,()=>{})
 if(m.park>0){
  const fraction=m.preImpactT||0
  m.s+=m.v*fraction+m.ks*(h-fraction)
  t.leadSpeed=Math.max(0,m.ks+a*(h-fraction))
  m.preImpactT=m.preImpactX=m.preImpactS=0
 }else{
  m.s+=m.v*h
  t.leadSpeed=next
 }
 t.ticks++;t.t=t.ticks/90
 if(t.ticks===t.cueTick){t.lit=true;t.signalX=c.s}
 t.d=t.lit?c.s-t.signalX:0
 t.clearance=Math.max(0,m.s-c.s-t.span+(c.bodyDamage?.front||0))
 t.minGap=t.collided?0:Math.min(t.minGap,t.clearance)
 if(!t.collided&&c.lastImpact){
  t.collided=t.t;t.impact={...c.lastImpact};t.minGap=0
 }
 t.mark()
 if(t.collided&&t.t-t.collided>=.45||!t.collided&&t.lit&&c.speed<.0001&&t.leadSpeed<.0001||t.t>=24){
  t.done=true
  const time=t.reaction===null?'未制动':'反应 '+f(t.reaction)+' s　·　反应距离 '+f(t.reactionDist)+' m'
  t.result=(manual?'手动　':'')+time+(t.collided?'　·　追尾，相对速度 '+f(t.impact.approach*3.6,1)+' km/h':'　·　'+(c.speed>.01?'到时，尚未停稳':'停车净距 '+f(t.clearance)+' m'))
 }
}
export function followingReadout(t){
 const q=hud(),manual=t.params.manual
 const stopped=t.done&&!t.collided
 q.hidden=t.done||t.paused
 q.classList.toggle('red',t.lit&&!t.collided&&t.reaction===null)
 q.textContent=t.dt<0?'准备跟车　'+Math.ceil(-t.dt):!t.lit?'跟车中　·　留意前车尾灯':t.collided?'发生接触':t.reaction!==null?c.brake?'正在制动':'已松开刹车':manual?'前车急刹　　按住 S':'前车急刹　　等待制动'
 const phase=t.early?'过早踩刹车':t.collided?'追尾接触':stopped?c.speed>.01?'测试结束':'刹停车距':t.lit?'前车制动':'保持跟车'
 const note=t.done?t.result:'初始净距 '+t.params.gap+' m　·　'+(manual?'前车刹车灯亮时按住 S，直至停稳':'前车先刹，后车延迟 '+f(t.params.reaction,1)+' 秒制动')+'　·　直线行驶'
 const data=[f(c.speed*3.6,1),f(t.leadSpeed*3.6,1),f(t.collided?0:Math.max(t.minGap,0)),t.reaction===null?'—':f(t.reaction)]
 return {phase,note,data}
}
