// Steering wheel coordinates, with the driver's eye on +Z and rim radius 1.
import * as T from 'three'
import {material,kit} from './car'
import {cos,sin,TAU,abs,max} from './route'
import {gripPose} from './handling'
const vec=(...a)=>new T.Vector3(...a)
const down=vec(0,-1,0)
const curve=nodes=>new T.CatmullRomCurve3(nodes.map(a=>vec(...a.slice(0,3))),false,'catmullrom',.42)
const power=(n,p)=>Math.sign(n)*abs(n)**p
// Variable elliptical sections around a centre line. A consistent tangent
// frame keeps the seams on the same side across each finger joint.
function loft(nodes,axis=[0,1,0],round=.85,fold=null,rings=4,sides=16){
 const path=curve(nodes),size=curve(nodes.map(([, , ,a,b=a])=>[a,b,0]))
 const ref=vec(...axis),pos=[],uv=[],tri=[],count=(nodes.length-1)*rings
 const radial=vec(),normal=vec(),v=vec()
 for(let i=0;i<=count;i++){
  const p=i/count,t=path.getTangent(p),center=path.getPoint(p),r=size.getPoint(p)
  radial.crossVectors(t,ref).normalize();normal.crossVectors(radial,t).normalize()
  for(let j=0;j<sides;j++){
   const a=j*TAU/sides,k=fold?fold(a,p):1
   v.copy(center).addScaledVector(normal,power(cos(a),round)*k*r.x).addScaledVector(radial,power(sin(a),round)*k*r.y)
   pos.push(v.x,v.y,v.z);uv.push(j/sides,p)
   if(i){
    const q=i*sides+j,b=i*sides+(j+1)%sides
    tri.push(q-sides,b-sides,q,b-sides,b,q)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(tri);g.computeVertexNormals()
 return g
}
const seam=(part,coords,r,m)=>part.geom(new T.TubeGeometry(curve(coords),coords.length*4,r,5,false),m,0,0,0)
function buildGrip(m){
 const group=new T.Group(),k=kit(group)
 const form=(nodes,mat,axis,round,fold)=>k.geom(loft(nodes,axis,round,fold),mat,0,0,0)
 const wrinkle=(a,p)=>1+sin(36*p+3*cos(a))*.016+sin(21*p-2*a)*.019
 // The wrist broadens at the base of the thumb, narrowing past the knuckles.
 form([[.267,-.372,.359,.16,.121],[.227,-.245,.286,.177,.14],[.16,-.146,.214,.179,.139],
  [.116,-.018,.172,.169,.129],[.088,.119,.158,.148,.108],[.059,.192,.146,.105,.081],
  [.044,.226,.132,.042,.038],[.038,.234,.121,.001,.001]],m.palm,[1,0,.43],.87,wrinkle)
 // Four fingers fold behind the wheel. The fingertips stay behind the rim.
 for(let j=0;j<4;j++){
  const y=.17-j*.116,s=[1,1.04,.988,.844][j],r=.061*s,b=.013*j
  const curveY=[.017,0,-.006,-.014][j],z=-.011*j
  const finger=[[-.008,y,.194+z,.01],[.064,y,.206+z,r*.92,r*.88],[.135,y,.171+z,r*1.06,r*1.14],
   [.171+b*.4,y+curveY,.067,r,r*1.03],[.152,y+curveY,-.041,r*.955,r],
   [.083,y+curveY,-.129,r*.89,r*.86],[-.021,y+curveY,-.154,r*.855,r*.85],
   [-.067,y+curveY,-.122,r*.58],[-.079,y+curveY,-.102,.001]]
  form(finger,m.back,undefined,.84,wrinkle)
  seam(k,[[.064,y+r*.84,.218+z],[.114,y+r*.87,.192+z],[.165,y+curveY+r*.8,.138+z],[.191,y+curveY+r*.78,.061]],.003,m.seam)
  for(let n of [-1,0,1])seam(k,[[.169+n*.005,y-.033,.178-n*.009+z],[.182+n*.006,y,.16-n*.009+z],[.179+n*.005,y+.028,.147-n*.009+z]],.0025,m.seam)
 }
 // Opposed thumb with a distinct thenar pad and tapered distal phalanx.
 form([[.133,-.119,.252,.018],[.085,-.042,.236,.094,.086],[.019,.027,.227,.114,.093],
  [-.061,.119,.192,.089,.081],[-.095,.199,.156,.075,.071],[-.107,.266,.137,.071,.067],
  [-.11,.298,.118,.058,.056],[-.12,.324,.101,.029,.028],[-.121,.328,.099,.001]],m.top,[1,.23,.02],.89,wrinkle)
 seam(k,[[.067,.006,.308],[-.015,.081,.283],[-.084,.143,.257],[-.121,.214,.214],[-.141,.282,.184],[-.141,.29,.154]],.0049,m.edge)
 seam(k,[[-.031,.059,.306],[-.068,.123,.277],[-.104,.179,.241],[-.121,.239,.212],[-.13,.289,.183]],.0039,m.seam)
 seam(k,[[-.155,.213,.19],[-.13,.21,.221],[-.078,.209,.233],[-.04,.217,.191]],.0043,m.edge)
 seam(k,[[-.157,.196,.173],[-.132,.184,.224],[-.094,.185,.236],[-.055,.193,.221]],.003,m.palm)
 // Back-of-hand panel, edge binding, saddle stitching and worn flex creases.
 seam(k,[[.035,-.157,.287],[.102,-.094,.322],[.157,.006,.294],[.164,.076,.263],[.124,.165,.229]],.007,m.edge)
 seam(k,[[.041,-.15,.299],[.11,-.092,.33],[.163,.007,.298],[.168,.072,.266]],.0029,m.seam)
 for(let i=0;i<4;i++){
  const y=-.114-.026*i
  seam(k,[[.118,y,.343+.012*i],[.177,y+.042,.325+.018*i],[.249,y+.045,.296+.02*i],[.286,y+.037,.258+.024*i]],.0045,m.edge)
 }
 form([[.264,-.33,.367,.18,.13],[.231,-.254,.297,.187,.142],[.21,-.212,.267,.178,.139]],m.edge,[1,0,.4],.75,wrinkle)
 seam(k,[[.063,-.237,.32],[.151,-.218,.409],[.253,-.192,.403],[.341,-.191,.363],[.39,-.196,.279]],.005,m.honey)
 seam(k,[[.269,.018,.178],[.233,.05,.252],[.201,.081,.266],[.175,.125,.253],[.155,.143,.24]],.0058,m.honey)
 seam(k,[[.174,.118,.25],[.137,.085,.286],[.113,.052,.299],[.126,-.038,.316],[.153,-.084,.34]],.005,m.seam)
 k.bake()
 return group
}
function buildSleeve(m){
 const group=new T.Group(),k=kit(group)
 const fold=(a,p)=>1+.03*sin(13*p+3*a)+.026*sin(7*a-8*p)+.05*cos(4*a+29*p)+.027*cos(71*p-2*a)
 const band=(nodes,mat,ratio=.93,rough=fold)=>k.geom(loft(nodes.map(([y,w])=>[0,y,0,w,w*ratio]),[1,0,0],.9,rough,3,24),mat,0,0,0)
 band([[.056,.142],[0,.179],[-.073,.19],[-.18,.194],[-.31,.217]],m.cuff,.88)
 band([[-.037,.186],[-.051,.199],[-.13,.203],[-.161,.193]],m.edge,.93)
 band([[-.055,.2],[-.069,.201]],m.seam,.94)
 band([[-.166,.191],[-.185,.224],[-.252,.24],[-.32,.218],[-.39,.257],[-.477,.254],
  [-.59,.23],[-.731,.269],[-.877,.271],[-1,.281],[-1.173,.294],[-1.32,.287],[-1.582,.315],[-2.31,.344]],m.cloth)
 band([[-.178,.216],[-.193,.232],[-.211,.235]],m.honey)
 band([[-.223,.24],[-.231,.248],[-.249,.247]],m.edge)
 band([[-.393,.257],[-.405,.26],[-.419,.257]],m.cuff)
 seam(k,[[.19,-.23,.149],[.205,-.29,.132],[.211,-.384,.144],[.218,-.442,.131],[.223,-.651,.108],[.252,-.88,.095],[.283,-1.18,.147]],.0069,m.cuff)
 k.bake()
 return group
}
export function hands(column,grain){
 const m={back:material(0x4b5057,.78,.02,.19),top:material(0x424546,.72,.06,.17),palm:material(0x393c3e,.71,.025,.14),
  edge:material(0x14181a,.71,.02,.113),seam:material(0x797d7c,.85,.02,.16),honey:material(0xc58145,.8,.03,.29),
  cuff:material(0x28292a,.79,.025,.15),cloth:material(0x424d5b,.89,.01,.15)}
 for(const mat of [m.top,m.palm,m.back,m.cuff,m.cloth]){
  mat.bumpMap=grain;mat.bumpScale=.0039;mat.map=grain
 }
 const right=buildGrip(m),arm=buildSleeve(m)
 const both=[{d:1,hand:right,sleeve:arm},{d:-1,hand:right.clone(),sleeve:arm.clone()}]
 const wrist=vec(),offset=vec()
 for(const a of both){a.hand.scale.x=a.d;column.add(a.hand,a.sleeve)}
 return (driver,visible)=>{
  for(const {d,hand,sleeve} of both){
   hand.visible=sleeve.visible=visible
   if(!visible)continue
   const {turn,lift}=gripPose(d,driver),r=.987+.103*lift
   hand.position.set(r*(d*cos(turn)+.185*sin(turn)),r*(.185*cos(turn)-d*sin(turn)),.009+.202*lift)
   hand.rotation.set(0,-d*.147*lift,-turn*.715)
   wrist.set(d*.227,-.257,.30).applyQuaternion(hand.quaternion).add(hand.position)
   offset.set(d*1.89,-1.53,1.36).sub(wrist)
   sleeve.scale.y=max(1,offset.length()/1.92)
   sleeve.position.copy(wrist);sleeve.quaternion.setFromUnitVectors(down,offset.normalize())
  }
 }
}
