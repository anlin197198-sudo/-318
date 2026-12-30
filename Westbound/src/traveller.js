import * as T from 'three'
import {scene,shadow} from './scene'
import {clamp,sin,cos,lerp,max,abs,waterAt} from './route'
import {walkPose} from './gait'
import {outfit} from './outfitter'
export function traveller(){
 const man=new T.Group(),joints={}
 const {body,costume}=outfit(man,joints)
 costume.change()
 const shade=shadow(1.06,1.04,.021);man.add(shade);scene.add(man)
 const ripple=new T.Group();scene.add(ripple)
 for(let i=0;i<3;i++){
  const ring=new T.Mesh(new T.RingGeometry(.94,1,36),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xd6feff,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2;ripple.add(ring)
 }
 const {hips,chest,pack,head}=joints
 const legs=[-1,1].map(d=>{
  const joint=q=>joints[(d<0?'l':'r')+q]
  return {d,thigh:joint('thigh'),shin:joint('shin'),boot:joint('boot'),arm:joint('arm'),fore:joint('fore')}
 })
 function pose(step,amp,air,f){
  shade.position.x=shade.position.z=0
  pack.position.z=.165
  for(const d of ['l','r']){
   joints[d+'shin'].rotation.set(0,0,0)
   joints[d+'fore'].rotation.set(0,0,0)
  }
  const t=f.gait,p=f.pace,swim=f.swimming,crouch=f.bend||0,land=f.land
  if(swim<.022){
   walkPose({man,joints},f)
  }else{
  const stride=cos(step)*amp,breath=sin(t*2.9),bounce=(1-cos(2*step))*.5*amp
  const rocking=cos(step)*amp
  let pelvis=.938-.035*amp-.044*p*amp+.034*bounce-.324*crouch-.113*land
  hips.position.y=lerp(pelvis,1.091+.022*sin(t*4.7),swim)
  hips.position.x=.021*stride*(1-swim)
  hips.rotation.set(0,.136*stride,-.05*stride-.041*swim*sin(step))
  chest.rotation.set(-.076-.145*p-.082*amp-.28*crouch-.19*f.slope*amp-.22*land-.17*f.vault-.84*swim,
   -.229*stride*(1-swim)+.21*swim*cos(step),.061*rocking-.19*f.lean+.11*swim*sin(step),'YXZ')
  chest.position.y=.06+.0037*breath+.007*bounce
  head.rotation.set(.078+breath*.015+.119*amp+.087*p+.201*crouch+.56*swim,
   .099*stride+.092*sin(.93*t)*(1-amp),-.017*sin(2.19*t))
  pack.rotation.set(-.017-.078*bounce-.052*land,.03*stride,.04*rocking)
  pack.position.y=.352+.022*bounce+.002*breath
  for(let {d,thigh,shin,boot,arm,fore} of legs){
   const clock=step+(d===1?0:Math.PI),cycle=cos(clock),lift=max(0,-sin(clock))
   const off=cycle*amp*(.322+.112*p-.098*crouch)
   const up=lift**1.76*(.159+.156*p)*amp
   const reach=pelvis-.105-up
   const flex=Math.acos(clamp((reach*reach+off*off-.429**2-.411**2)/(2*.429*.411),-1,1))
   let a=Math.atan2(off,reach)+Math.atan2(.411*sin(flex),.429+.411*cos(flex))
   let b=-flex
   if(air){a=.54+.41*d+.26*f.vault;b=-.73-.34*d-.52*f.vault}
   thigh.rotation.set(lerp(a,-1.03+cycle*.3,swim),0,d*(.015+.105*crouch))
   shin.rotation.x=lerp(b,-.35+.23*sin(clock),swim)
   boot.rotation.set(lerp(-a-b-.39*lift-.15*p*lift-.062*(air?1:0),-.42,swim),-d*.071,0)
   const push=cycle*amp
   const sweep=air?.41*d-.056:.12-push*(.49+.33*p)-.27*p
   arm.rotation.set(lerp(sweep,1.17+1.84*sin(clock),swim),.077*d,d*(.059+.064*amp+(air?.32:0)+swim*(.56+.41*cos(clock))))
   fore.rotation.set(lerp(.189+.27*amp+.63*p+.44*crouch+(air?.41:0),.54+.4*cycle,swim),0,-d*(.064+.065*amp))
  }
  }
  shade.position.y=.016-f.jump;shade.visible=!(f.depth>.05||air);shade.material.opacity=.65
  ripple.visible=f.on&&f.depth>.07&&f.jump<.53
  if(ripple.visible){
   ripple.position.set(f.x,waterAt(f.x,f.s)+.035,-f.s)
   ripple.rotation.y=-f.yaw
   ripple.children.forEach((ring,i)=>{
    const u=(t*.93+i/3)%1
    ring.scale.set(.195+u*.76,.28+u*.87,1)
    ring.position.z=u*f.speed*.24
    ring.material.opacity=(1-u)*(.17+amp*.25)
   })
  }
 }
 return {man,pose,joints,ripple,shade,costume,body}
}

// Distant walkers use the coarser export from the same patterns and sculpt.
export function localWalker(i){
 const group=new T.Group(),joints={},look=[1,3,2,4,5,6][i%6]
 const {costume}=outfit(group,joints,1)
 costume.change({look,coat:i%3,outfit:[2,0,7,3,1,0,13,8][i%8],pack:i%3===1,scarf:i%7===2})
 group.scale.set(.972+(i%3)*.046,.91+(i%6)*.024,1)
 const shade=shadow(.817,1.005);group.add(shade)
 function features(near,t){costume.features(near?0:1,t+i)}
 return {group,joints,features,pose(angle,walk=1){
  joints.head.rotation.y=.23*sin(angle*.27);joints.chest.rotation.x=-.06
  joints.hips.position.y=.92+.021*sin(angle)**2
  for(const [d,dir] of [['l',1],['r',-1]]){
   let sway=dir*sin(angle)*walk
   joints[d+'thigh'].rotation.x=.078*walk+.357*sway
   joints[d+'shin'].rotation.x=(-.148-.455*max(0,dir*cos(angle)))*walk
   joints[d+'arm'].rotation.set(-.14-.42*sway,0,-dir*.093)
   joints[d+'fore'].rotation.set(.39+.18*walk,0,dir*.063)
  }
 }}
}
