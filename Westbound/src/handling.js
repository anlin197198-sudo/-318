// Two-axle road dynamics. u is forward, v right, r clockwise (m/s, m/s, rad/s).
// All forces below are per kg of sprung + payload mass. Angles are radians.
import {abs,cos,sin,PI,min,max,clamp,damp,lerp,smooth} from './route'
import {G,axleSpan,engine,mass,resistance} from './dynamics'

export const locks=[540,720,900,1080]
export const degrees=180/PI
// The driver feeds a turning rim through the hands. Keep one hand on the
// rim throughout a re-grip. Hands can let the rim slide on a rapid return.
export function gripPose(d,c){
 if(!c)return {turn:0,lift:0}
 return {turn:(d<0?c.gripL:c.gripR)||0,lift:c.exchange===d?sin(PI*c.feed):0}
}
export function gripStep(c,dt){
 const delta=c.handAngle-c.gripAngle
 c.gripAngle=c.handAngle
 const quiet=abs(delta)<.00001,returning=c.handAngle*delta<0
 const centred=abs(c.handAngle)<.002
 const turn=clamp(delta,-5.9*dt,5.9*dt)
 for(const d of [-1,1]){
  const key=d<0?'gripL':'gripR'
  let a=c[key]
  if(c.exchange===d){
   c.feed=clamp(c.feed+dt/.199)
   c[key]=lerp(c.pickup,c.offer,smooth(0,1,c.feed))
   if(c.feed>=1)c.exchange=0
   continue
  }
  if(centred||returning){
   // Let the wheel run back through a loose grip. Stop the hand near
   // nine or three o'clock even if a caster return exceeds arm speed.
   const goal=centred?0:clamp(c.handAngle,-.39,.39)
   a=stepTo(a,goal,dt*4.7)
  }else if(quiet){
   a=stepTo(a,clamp(a,-.36,.36),dt*1.23)
  }else{
   a+=turn
   const extreme=d*a>.441||d*a<-.841
   a=d*clamp(d*a,-.841,.441)
   if(!c.exchange&&extreme){
    c.exchange=d;c.feed=0;c.pickup=a
    c.offer=d*(d*a>0?-.625:.163)
   }
  }
  c[key]=a
 }
}
const stepTo=(x,y,h)=>x+clamp(y-x,-h,h)
const total=s=>locks.includes(s.lock)?s.lock:900
export const rackLimit=sport=>sport?.535:.565
export const rotation=(rack,s)=>rack*total(s)*.5/degrees
export const tachLimit=sport=>sport?7400:6500
export const actualSpeed=c=>Math.hypot(c.speed,c.lateral)
export const selector=c=>c.parkHold?'P':c.reverse?'R':!c.sequential&&actualSpeed(c)<.08&&!c.throttle?'N':(c.sequential?'M':'D')+(c.gear||1)
export const tuning=s=>s.assist===false?2:s.sportESC?1:0
export const driveNames=['公路','运动','关闭']
const gears=[[0,50,83,122,162,211,265],[0,65,103,148,192,238,292]]
const ratio=(sport,i)=>tachLimit(sport)*3.6/gears[+!!sport][i]
export function resetControls(c){
 Object.assign(c,{throttle:0,pressure:0,brakePedal:0,handAngle:0,roadAngle:0,turnHold:0,steerDir:0,handLock:0,engineDrag:0,
  gripAngle:0,gripL:0,gripR:0,exchange:0,pickup:0,offer:0,feed:0,
  gear:1,rpm:850,shift:0,shiftLock:0,gearReady:false,reverseWas:false,catchReverse:false,sequential:false,revLimit:0,
  powerSlip:0,slipF:0,slipR:0,frontUse:0,rearUse:0,frontLoad:.54,loadTransfer:0,tyreF:0,tyreR:0,
  absActive:0,esc:0,tc:0,frontRoll:0,rearRoll:0,brakeTravel:0,counter:0,frontSpin:0,rearSpin:0,frontPath:0,rearPath:0})
}

const sign=Math.sign
const gripCurve=(angle,stiffness,rear)=>Math.tanh(angle*stiffness)*(1-(rear?.108:.19)*smooth(.123,.56,abs(angle)))
// One contact patch in tyre space. At lock the friction vector points
// opposite the entire local sliding velocity, not along the vehicle axis.
function patch(u,v,capacity,angle,stiffness,power,braking,lock,control,service,rear,frontBias){
 const fy=gripCurve(angle,stiffness,rear)
 const keep=service?(rear?.97:frontBias):control
 const budget=capacity*Math.sqrt(max(0,1-fy*fy*keep*keep))
 const request=power-braking
 let fx=clamp(request,-budget,budget)
 const left=Math.sqrt(max(0,capacity*capacity-fx*fx))
 let side=service?clamp(fy*capacity,-left,left):fy*left
 const spin=power>0?clamp((power-fx)/max(.01,power)):0
 if(lock>0){
  const slide=.93*capacity/max(.001,Math.hypot(u,v))
  fx=lerp(fx,-u*slide,lock);side=lerp(side,-v*slide,lock)
 }
 return {x:fx,y:side,use:clamp(Math.hypot(fx,side)/max(.001,capacity)),spin,abs:service&&abs(request)>budget+.007}
}

// Explicit integration in a body frame with an exact finite rotation of the
// velocity vector. The centripetal terms therefore cannot add kinetic energy.
function tyreStep(c,sport,s,h,input){
 const {load,loose,deep,fast}=input
 const u=c.speed,v=c.lateral,r=c.spin,vel=Math.hypot(u,v)
 const base=mass(sport),weight=base+load,L=axleSpan(sport)
 const front=(sport?.501:.545)-.15*load/weight,a=L*(1-front),b=L*front
 const inertia=(sport?2.16:2.38)+.74*load/weight
 const normal=G*cos(c.pitch)*cos(c.roll),traction=c.mu*normal
 const grade=G*sin(c.pitch),camber=G*sin(c.roll)
 const cg=sport?.472:.675
 const loadF=clamp(front-c.loadTransfer*cg/L,.22,.81)
 const capF=traction*loadF,capR=traction-capF
 const delta=c.roadAngle,cs=cos(delta),sn=sin(delta)
 const uf=u*cs+(v+a*r)*sn,vf=(v+a*r)*cs-u*sn,vr=v-b*r
 const alphaF=-Math.atan2(vf,max(2,abs(uf))),alphaR=-Math.atan2(vr,max(2,abs(u)))
 const stiffness=Math.sqrt((sport?.992:.912)/c.mu)
 const response=(sport?11.65:10.55)*stiffness
 const tune=tuning(s),normalised=clamp(vel/5)
 const motor=driveline(c,sport,h,fast)
 const ebrake=c.handLock
 const driveF=sport?0:.445
 const engaged=c.parkHold?0:1
 const dist=(1-smooth(.55,.97,ebrake))*(1-(tune===0?.86:.69)*c.esc)
 const output=c.reverse?-3.62*smooth(10.5,9.6,-u):motor
 const thrust=output*c.throttle*base/weight*engaged*(1-deep)
 if(input.neutral)c.engineDrag=0
 const coast=c.engineDrag*sign(u)*base/weight*engaged
 // AWD can pull with its front axle while the rear wheels are locked.
 const driveFront=(thrust-coast)*driveF
 const driveRear=(thrust-coast)*(1-driveF)*dist
 const service=c.parkHold?1:c.pressure
 const demand=G*(sport?1.137:1.06)*service
 const resistanceU=resistance(sport,loose)*normal
 const drag=(.61*(sport?.688:1.043)/weight+loose*.00142)*vel+deep*1.88
 const brakeDir=sign(u||-grade||thrust)
 const control=tune===0?.96:tune===1?(fast?.75:.886):0
 // Rear unloading under braking reduces the available restoring moment.
 // Preserve lateral control at the rear by shifting ABS demand forward.
 const frontBias=min(.86,.932*front*(1-loadF)/((1-front)*loadF))
 const f=patch(uf,vf,capF,alphaF,response,driveFront,demand*loadF*brakeDir,0,control,service>.006,false,frontBias)
 const rear=patch(u,vr,capR,alphaR,response*(sport?1.13:1.21),driveRear,demand*(1-loadF)*brakeDir,ebrake,control,service>.006,true)
 let fx=f.x*cs-f.y*sn+rear.x
 const fyFront=f.y*cs+f.x*sn,fy=fyFront+rear.y
 let torque=a*fyFront-b*rear.y
 const beta=Math.atan2(-v,max(1,abs(u)))
 // Optional differential braking. Limit the yaw moment by wheel track and
 // charge the intervention to the car's actual longitudinal deceleration.
 const target=clamp(u*Math.tan(delta)/L,-traction/max(2,vel),traction/max(2,vel))
 const over=r-target
 const active=sign(over)===sign(beta)||abs(beta)<.065
 const limit=tune===0?2.9:tune===1?2.29:0
 const gain=smooth(tune===0?.039:.111,tune===0?.169:.286,abs(beta))*(1-ebrake*.72)*smooth(2.1,7,vel)
 const correct=active?clamp(over*4.85+3.36*beta,-limit,limit)*gain:0
 const extra=min(abs(correct),max(0,Math.sqrt(max(0,traction**2-fy*fy))-abs(fx)),traction*.31)
 torque-=sign(correct)*extra*(sport?.973:.983)
 fx-=extra*sign(u)
 c.esc=damp(c.esc,extra/max(.01,limit),extra?17:8,h)
 c.tc=damp(c.tc,tune!==2&&c.throttle>.05?max(rear.spin,f.spin):0,15,h)
 c.absActive=damp(c.absActive,vel>1.1&&(f.abs||rear.abs)?1:0,27,h)
 // Opposing brake torque and static rolling resistance can balance a slope
 // at rest, but neither may start a car rolling in the other direction.
 const holdCap=min(demand,traction)
 const holdRear=holdCap+(capR*(1-min(1,demand/traction)))*ebrake
 const free=thrust-grade
 let ax=fx-grade-u*drag-sign(u||free)*resistanceU
 let ay=fy-camber-v*drag
 const verySlow=vel<.22&&abs(r)<.21
 if(input.maintain)ax=0
 else if(verySlow&&abs(free)<=holdRear+resistanceU&&abs(u)<.0001)ax=-u/h
 else if(verySlow&&abs(u)<.0001){
  const pull=sign(free)*max(0,abs(free)-holdRear-resistanceU)
  ax=clamp(pull,-traction-grade,traction-grade)
 }
 // A locked wheel may bring the whole car to rest in a fraction of a step.
 if(u*(u+ax*h)<0&&abs(u)<.4&&abs(v)<.15)ax=-u/h
 let un=u+ax*h,vn=v+ay*h
 let rn=r+torque*h/inertia
 // At walking speeds, tyre relaxation becomes much faster than a frame.
 // Blend into the no-slip rolling constraint about the rear axle.
 const slow=(1-smooth(.44,3.7,vel))*(1-smooth(.6,1.8,abs(v)))
 if(slow>0){
  const aligned=un*Math.tan(delta)/L
  const k=slow*(1-Math.exp(-h*(vel<.18?52:23)))
  rn=lerp(rn,aligned,k)
  const reserve=Math.sqrt(max(0,traction*traction-fx*fx))
  vn=clamp(lerp(vn,aligned*b,k),v-h*(reserve+camber+v*drag),v+h*(reserve-camber-v*drag))
  if(abs(un)<.0001&&abs(v)<.024&&abs(r)<.026&&abs(camber)<traction){un=vn=rn=0}
  ay=(vn-v)/h
 }
 if(abs(un)<1e-8)un=0
 rn=clamp(rn,-6.3,6.3)
 const angle=(r+rn)*h*.5,x=cos(angle),z=sin(angle)
 c.speed=un*x+vn*z;c.lateral=vn*x-un*z;c.spin=rn
 c.yaw+=angle
 if(vel<.02&&abs(c.speed)<.0001)c.speed=0
 c.loadTransfer=damp(c.loadTransfer,(ax+grade)/normal,12,h)
 c.frontLoad=loadF;c.frontUse=f.use;c.rearUse=rear.use
 c.slipF=alphaF;c.slipR=alphaR
 c.powerSlip=damp(c.powerSlip,(1-ebrake)*rear.spin,13,h)
 c.tyreF=max(smooth(.085,.324,abs(alphaF)),f.spin*.65)*normalised
 c.tyreR=max(smooth(.094,.338,abs(alphaR)),ebrake,c.powerSlip)*normalised
 c.slip=max(c.tyreF,c.tyreR)
 c.gripUse=max(f.use,rear.use)
 c.frontRoll=uf*(1-.076*c.absActive)
 c.rearRoll=(u+c.powerSlip*c.throttle*11)*(1-ebrake)*(1-.071*c.absActive)
 c.frontSpin+=c.frontRoll*h;c.rearSpin+=c.rearRoll*h
 c.frontPath+=angle*cs*(1-.076*c.absActive);c.rearPath+=angle*(1-ebrake)*(1-.071*c.absActive)
 c.drift=Math.atan2(-c.lateral,max(.01,abs(c.speed)))*smooth(.45,2,vel)
 c.counter=clamp(-sign(c.drift)*delta*3.6)*smooth(.05,.16,abs(c.drift))
 return {ax,ay}
}
export function handle(c,sport,s,dt,input){
 const n=max(1,Math.ceil(270*dt-1e-7)),h=dt/n
 let sumX=0,sumS=0,ax=0,ay=0
 for(let i=0;i<n;i++){
  const u=c.speed*cos(c.pitch),v=c.lateral*cos(c.roll),a=c.yaw
  turnInput(c,sport,s,h,input.key,input.axis,input.raw)
  pedals(c,s,h,input)
  const acc=tyreStep(c,sport,s,h,input)
  ax+=acc.ax;ay+=acc.ay
  const un=c.speed*cos(c.pitch),vn=c.lateral*cos(c.roll),b=c.yaw
  sumX+=(u*sin(a)+v*cos(a)+un*sin(b)+vn*cos(b))*.5*h
  sumS+=(u*cos(a)-v*sin(a)+un*cos(b)-vn*sin(b))*.5*h
 }
 c.longG=ax/n/G;c.latG=ay/n/G
 return {x:c.x+sumX,s:c.s+sumS}
}

// The inner tyre travels on a smaller radius. The handwheel range changes
// steering ratio, never the physical travel of the steering rack.
export function ackermann(delta,sport,side){
 const t=Math.tan(delta),L=axleSpan(sport)
 return Math.atan(L*t/(L-side*(sport?.973:.983)*t))
}
export function syncSteering(c,sport,s){
 c.steer=clamp(c.steer,-1,1)
 c.roadAngle=c.steer*rackLimit(sport)
 c.handAngle=rotation(c.steer,s)
}
export function turnInput(c,sport,s,dt,key,axis,raw=false){
 if(raw&&!key){c.steerDir=c.turnHold=0;c.steer=raw==='mouse'?stepTo(c.steer,axis,dt*2.68):axis;syncSteering(c,sport,s);return}
 const v=actualSpeed(c),factor=([.77,1,1.27][s.sensitivity]||1)*(key||!axis?(900/total(s))**.6:1)
 const quick=smooth(1.8,19,v)
 const input=key||axis
 const catching=v>4&&input*c.drift<-.046
 let target,rate
 if(key){
  if(key!==c.steerDir)c.turnHold=0
  c.turnHold+=dt
  // At speed a tap feeds in a few degrees. A sustained press still has
  // the entire rack. Opposite lock can cross the centre more quickly.
  const steady=1.48/(1+.0108*v*v)
  const sweep=smooth(.39,1.18,c.turnHold)
  target=key
  rate=lerp(steady,1.29,sweep)
  if(key*c.steer<0)rate=max(rate,1.62+quick*.61)
  if(catching){
   rate=max(rate,1.54+1.38*smooth(.065,.265,abs(c.drift)))
   // Slow the last part of a corrective key press as the front tyres align
   // with the path. Holding the key keeps increasing steering to full lock.
   if(s.assist&&key*c.steer>=0){
    const need=clamp(abs(c.drift)+.083*c.spin*Math.sign(c.drift),.07,.519)
    const margin=need-abs(c.roadAngle)
    const limit=lerp(.34,rate,smooth(-.01,.121,margin))
    rate=lerp(limit,rate,smooth(.61,.96,c.turnHold))
   }
  }
 }else{
  c.turnHold=0
  const d=clamp(axis,-1,1)
  target=d*lerp(1,.255+.745*d*d,quick)
  rate=axis?2.58:1.73+quick*.14
 }
 c.steerDir=key
 // Self-aligning torque slows as the rack approaches centre.
 if(!input){
  const straighten=s.assist&&c.steer*c.drift<-.007&&c.spin*c.steer>0
  const caster=straighten?min(1.88,abs(c.spin)*2.13):0
  rate=min(rate+caster,.21+abs(c.steer)*(5.95+caster))
 }
 c.steer=stepTo(c.steer,target,rate*factor*dt)
 syncSteering(c,sport,s)
}

// Each gear has its own road speed at redline. Account for converter slip
// during pull-away, an interruption of torque and hysteresis on auto shifts.
function select(c,n,sport){
 c.gear=n;c.gearReady=true;c.shift=sport?.183:.24;c.shiftLock=sport?.45:.61
}
export function changeGear(c,sport,direction){
 if(!direction){c.sequential=!c.sequential;c.shiftLock=.3;return selector(c)}
 if(c.reverse)return '倒车时无法换挡'
 const next=c.gear+direction
 if(next<1||next>6)return next<1?'已在 1 挡':'已在 6 挡'
 if(ratio(sport,next)*abs(c.speed)>tachLimit(sport)*.998)return '转速过高，降挡保护'
 c.sequential=true;select(c,next,sport)
 return selector(c)
}
export function driveline(c,sport,dt,fast,cruise=false){
 const v=abs(c.speed),pedal=c.throttle,red=tachLimit(sport)
 const up=red*(.385+.38*pedal+(fast?.17:0)*pedal)
 const down=red*(.196+.144*pedal+(fast?.153:0)*pedal)
 c.shift=max(0,c.shift-dt);c.shiftLock=max(0,c.shiftLock-dt)
 if(!c.gearReady||c.reverse){
  c.gear=1;c.gearReady=true
  if(!c.reverse)while(c.gear<6&&v*ratio(sport,c.gear)>red*.425)c.gear++
 }else if((!c.sequential||cruise)&&c.shiftLock<=0){
  const current=v*ratio(sport,c.gear)
  if(c.gear<6&&current>up&&v*ratio(sport,c.gear+1)>down*1.04)select(c,c.gear+1,sport)
  else if(c.gear>1&&current<down&&v*ratio(sport,c.gear-1)<up*.98){
   let n=c.gear-1
   while(n>1&&v*ratio(sport,n)<down&&v*ratio(sport,n-1)<up*.93)n--
   select(c,n,sport)
  }
 }
 const rpm=v*ratio(sport,c.gear),neutral=840+pedal*(sport?1500:1160)
 const spin=c.powerSlip*pedal*red*.315
 const clutch=1-.69*sin(PI*c.shift/(sport?.183:.24))
 const aim=clamp(max(neutral,rpm+spin),810,red+85)
 c.rpm=damp(c.rpm,aim,cruise?11:16,dt)
 c.revLimit=smooth(red*.953,red,rpm)
 c.engineDrag=(.164+(sport?1.12:.97)*clamp(rpm/red)+.302/c.gear)*smooth(.9,3.9,v)*(1-pedal)**2*clutch
 const torque=clamp(.77+.27*sin(clamp(max(neutral,rpm)/red)*2.96),.67,1)
 const tractive=engine(v,sport,fast)*min(1,(sport?2.13:2.31)/c.gear+.263)
 return tractive*torque*clutch*(1-c.revLimit)
}
function pedals(c,s,dt,input){
 const {gas,stop,hand,keyBrake,fast,brakeOnly}=input
 const v=c.speed
 if(!stop)c.heldBrake=false
 if(stop&&(brakeOnly||keyBrake&&fast||gas||v>.06||!c.reverse&&(v<-.06||abs(c.lateral)>.21)))c.heldBrake=true
 const reversing=c.reverse
 c.reverse=!!(stop&&!c.heldBrake)
 if(reversing!==c.reverse)c.throttle=0
 const oppose=gas&&v<-.085&&c.reverseWas
 if(!gas&&!c.reverse&&v>=-.085)c.reverseWas=false
 if(c.reverse)c.reverseWas=true
 if(gas&&v>=-.02)c.reverseWas=false
 if(oppose)c.catchReverse=true
 if(!gas||v>=-.02)c.catchReverse=false
 // The service brake always wins a simultaneous throttle/brake request.
 const pedal=c.heldBrake?stop:c.catchReverse?gas:0
 c.throttle=stepTo(c.throttle,pedal?0:c.reverse?stop:gas,dt*(pedal?15:gas||c.reverse?fast?8.3:6.05:7.1))
 if(input.fixture){
  // F8's brake rig specifies pedal position at the actuator. Human reaction
  // is measured separately in the following test. No keyboard build-up.
  c.brakePedal=c.brakeTravel=c.pressure=pedal
  c.hand=!!hand;c.handLock=+c.hand;c.brake=max(pedal,c.handLock)
  c.throttle=gas
  return
 }
 const hard=keyBrake&&fast&&pedal
 const rise=[.67,.46,.305][s.brakeFeel]||.46
 c.brakeTravel=pedal&&keyBrake&&!hard?stepTo(c.brakeTravel,pedal,dt/rise):pedal
 c.brakePedal=c.brakeTravel*(keyBrake?.46+.54*c.brakeTravel:1)
 c.pressure=damp(c.pressure,c.brakePedal,hard?55:pedal?25:21,dt)
 if(!pedal&&c.pressure<.001)c.pressure=0
 if(c.pressure>.999)c.pressure=1
 c.hand=!!hand
 c.handLock=stepTo(c.handLock,hand?1:0,dt*(hand?10.6:4.52))
 c.brake=max(c.pressure,c.handLock)
 c.boost=damp(c.boost,fast&&gas&&!pedal?1:0,5,dt)
}
