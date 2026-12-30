import * as T from 'three'
import {clamp} from './route'
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
// All targets are in actor space, so this works on a pitched and banked vehicle too.
export function space(actor,node,point=vec(),orientation=rot()){
 for(let n=node;n&&n!==actor;n=n.parent){
  point.applyQuaternion(n.quaternion).add(n.position)
  orientation.premultiply(n.quaternion)
 }
 return {point,orientation}
}
export function orient(actor,node,q){
 const ref=space(actor,node.parent).orientation
 node.quaternion.copy(ref.invert().multiply(q))
}
// Two-link analytic IK, controlling the bending plane with an elbow / knee pole.
// Preserve twist about the long axis using the bind frame, not last frame's solution.
function twoBone(actor,upper,lower,tip,target,pole){
 const parent=space(actor,upper.parent)
 const root=upper.position.clone().applyQuaternion(parent.orientation).add(parent.point)
 const l=lower.position.length(),r=tip.length()
 const dir=target.clone().sub(root)
 const reach=clamp(dir.length(),Math.abs(l-r)+.001,l+r-.0002)
 dir.normalize()
 if(dir.lengthSq()<.5)dir.set(0,-1,0)
 const hint=pole.clone().addScaledVector(dir,-pole.dot(dir))
 if(hint.lengthSq()<.00001)hint.set(1,0,0).cross(dir)
 const u=(l*l-r*r+reach*reach)/(2*reach)
 const mid=hint.normalize().multiplyScalar(Math.sqrt(Math.max(0,l*l-u*u))).addScaledVector(dir,u)
 const end=dir.multiplyScalar(reach).sub(mid)
 const qi=parent.orientation.clone().invert()
 upper.quaternion.setFromUnitVectors(lower.position.clone().normalize(),mid.normalize().applyQuaternion(qi))
 const ref=parent.orientation.clone().multiply(upper.quaternion)
 lower.quaternion.setFromUnitVectors(tip.clone().normalize(),end.normalize().applyQuaternion(ref.invert()))
}
export function leg(h,name,target,pole,shoe){
 const j=h.joints,knee=j[name+'shin'],ankle=j[name+'boot']
 twoBone(h.man,j[name+'thigh'],knee,ankle.position,target,pole)
 orient(h.man,ankle,shoe)
}
export function arm(h,name,target,pole,grip=0){
 const j=h.joints,w=j[name+'hand'],under=j[name+'fore']
 const tip=w?w.position.clone():vec(0,-.297,-.032)
 tip.y-=.061
 twoBone(h.man,j[name+'arm'],under,tip,target,pole)
 if(w){
  w.rotation.set(.037+.124*grip,(name==='r'?1:-1)*grip*.31,0)
  if(j[name+'fingers'])j[name+'fingers'].rotation.x=.06+.91*grip
 }
}
// Shape-preserving cubic interpolation with nonuniform key times. The tangents go
// to zero only at direction changes, avoiding a stop at each authored pose.
export function sample(seq,t){
 const n=seq.length
 if(t<=seq[0][0])return seq[0].slice(1)
 if(t>=seq[n-1][0])return seq[n-1].slice(1)
 let i=0
 while(i<n-2&&t>seq[i+1][0])i++
 const a=seq[i],b=seq[i+1],d=b[0]-a[0],u=(t-a[0])/d
 const slope=(i,k)=>{
  if(!i||i===n-1)return 0
  const p=seq[i-1],q=seq[i],r=seq[i+1]
  const v=(q[k]-p[k])/(q[0]-p[0]),w=(r[k]-q[k])/(r[0]-q[0])
  return v*w<=0?0:2*v*w/(v+w)
 }
 let out=[]
 for(let k=1;k<a.length;k++){
  const m=slope(i,k),o=slope(i+1,k)
  out.push(a[k]+(b[k]-a[k])*u*u*(3-2*u)+d*(m*u*(1-u)*(1-u)-o*u*u*(1-u)))
 }
 return out
}
