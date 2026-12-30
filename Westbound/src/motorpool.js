import {Vehicle} from './car'
import {unregister,register,collision} from './obstacles'
import {routes} from './backroads'
import {c,car,foot,state,swap} from './sim'
import {altitude,waterAt,road,paints,PI,sin,cos,abs,max,clamp} from './route'
import {resetBody} from './impact'

// The active ride and the vehicles left in the world form one fleet. Swapping
// a key changes which car has a driver, not the number of cars in the world.
const bays=[]
for(let s of [32,160,288,416,37280,37408,37536,37664,37792]){
 const p=road(s),i=bays.length,d=i%2?-1:1
 bays.push({x:p.x-d*21.6,s:s-d*3.24,yaw:d*PI*.5,model:i%3!==2?1:0,color:[5,2,1,4,3,1,5,2,4][i]})
}
for(const r of routes)bays.push({x:r.x-r.side*8.77,s:r.mid+18.94,yaw:PI,model:r.i%4===3?0:1,color:[1,4,2,3,5][r.i%5]})
const slots=new Map(),pool=[]
export const parked=slots
const range=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s)
function forget(i){
 const slot=slots.get(i)
 if(!slot)return
 unregister(slot.vehicle.root);slot.vehicle.root.visible=false
 pool.push(slot.vehicle);slots.delete(i)
}
function surface(row){
 const {x,s,yaw}=row,a=sin(yaw),b=cos(yaw)
 const y=altitude(x,s)
 const pitch=Math.atan((altitude(x+a*1.41,s+b*1.41)-altitude(x-a*1.41,s-b*1.41))/2.82)
 const roll=Math.atan((altitude(x+b,s-a)-altitude(x-b,s+a))*.5)
 return {y,pitch:clamp(pitch,-.54,.54),roll:clamp(roll,-.44,.44)}
}
export function parking(p,enabled=true,refresh=false){
 const saved=state.field?.fleet
 for(let [i,u] of slots)if(!enabled||refresh||range(p,u)>283)forget(i)
 if(!enabled)return
 for(let i=0;i<bays.length;i++){
  if(slots.has(i))continue
  const value=saved?.[i]||bays[i]
  if(range(value,p)>239||range(value,c)<4.3)continue
  let row={...value}
  const {x,s,yaw}=row,a=sin(yaw),b=cos(yaw)
  const {y,pitch,roll}=surface(row)
  if(!Number.isFinite(x+s+yaw+y)||y<waterAt(x,s)-.4)continue
  if(!saved?.[i]&&[-1.37,0,1.37].some(d=>collision(x+a*d,s+b*d,1.16,y,2.23)))continue
  const vehicle=pool.pop()||new Vehicle()
  vehicle.root.visible=true
  vehicle.paint.color.set(paints[row.color]);vehicle.switchType(row.model)
  const root=vehicle.root
  root.position.set(x,y+.022,-s);root.rotation.set(pitch,-yaw,roll,'YXZ')
  const block=register(root)
  const along=d=>[x+a*d,y+d*sin(pitch),-s-b*d]
  block.rail(along(-1.394),along(1.419),.996,'vehicle',.092,row.model?1.42:2.11)
  slots.set(i,{...row,pitch,roll,y,i,vehicle})
 }
}
export function available(p=foot,r=4.67){
 let result
 for(const slot of slots.values()){
  const d=range(slot,p)
  if(d<r&&abs(slot.y-p.y)<2.79){result=slot;r=d}
 }
 return result
}
export function trade(slot,prefs,save){
 if(!slot||!foot.on||state.board||foot.gear||!foot.grounded)return '请在车门旁站稳'
 const before={x:c.x,s:c.s,yaw:c.yaw,model:Number(!!car.sport),color:prefs.color}
 const {x,s,yaw,model,color,y,pitch,roll,i}=slot
 const backup={...c},vehicle=slot.vehicle
 forget(i)
 const apply=(model,color)=>{
  car.paint.color.set(paints[color]);car.switchType(model);car.update(c,0,state.time)
 }
 Object.assign(c,{x,s,yaw,y,pitch,roll,speed:0,brake:0,bump:0,steer:0,off:(x-road(s).x)/road(s).g})
 resetBody(c);apply(model,color)
 const issue=swap()
 if(issue||!state.board){
  Object.assign(c,backup);apply(before.model,before.color)
  parking(foot)
  return issue||'请靠近车门'
 }
 prefs.model=model;prefs.color=color
 state.field.fleet[i]=before
 state.branchCruise=null
 parking(foot);save()
 return ''
}
export const vehicleName=q=>q.model?'流星 GT':'远征 4×4'
export function initFleet(values){
 const result={}
 if(!values)return result
 for(let i=0;i<bays.length;i++){
  const v=values[i]
  if(v&&Number.isFinite(v.s+v.x+v.yaw)&&abs(v.s)<1e7&&abs(v.x)<1e7&&
   [0,1].includes(v.model)&&Number.isInteger(v.color)&&paints[v.color])result[i]=v
 }
 return result
}
