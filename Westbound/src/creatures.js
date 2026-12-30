import * as T from 'three'
import {bytes,texture,decodeBands,setShapes} from './strips'
import {V,skyVars,camera} from './scene'
import {clamp,lerp,sin,cos,PI,smooth,min,max,abs} from './route'
import collection from './wildlife.json'
import side from './wild.webp'
import front from './muzzle.webp'
import chest from './breast.webp'

const skin=texture(side),portrait=texture(front),ruff=texture(chest)
const templates=new Map()
function skinMaterial(fibre){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.83})
 mat.customProgramCacheKey=()=>fibre?'animal_guard_2':'animal_coat_2'
 mat.onBeforeCompile=s=>{
  s.uniforms.flanks={value:skin};s.uniforms.muzzle={value:portrait};s.uniforms.ruff={value:ruff}
  for(const k of ['wet','dayF'])s.uniforms[k]=skyVars[k]
  const vary='varying vec4 pigment;varying vec4 region;'+(fibre?'varying vec3 strand;':'')+'\n'
  s.vertexShader=vary+'attribute vec4 plate; attribute vec4 tint;'+(fibre?'attribute vec3 tuft;':'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nregion=plate;pigment=tint;'+(fibre?'strand=tuft;':''))
  s.fragmentShader=vary+'uniform sampler2D flanks,muzzle,ruff;uniform float dayF,wet;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 hairs=diffuseColor.rgb;
   if(pigment.y>.5){
    vec3 fl=texture2D(flanks,region.xy,-.31).rgb;
    vec3 face=pigment.y>1.5?texture2D(ruff,region.zw,-.19).rgb:texture2D(muzzle,region.zw,-.22).rgb;
    hairs=mix(fl,face,pigment.x);
   }
   float closeUp=1.-smoothstep(2.,9.,length(vViewPosition));
   float shade=dot(hairs,vec3(.27,.649,.081));
   diffuseColor.rgb=hairs*pigment.z*(1.-.182*wet);
   ${fibre?`
    float tt=strand.y;
    float vel=strand.x*12.+strand.z*8. + .31*sin(17.*tt+strand.z);
    float thread=fract(vel)-.5;
    float tips=fract(sin(floor(vel)*13.03+strand.z)*82.310);
    float limit=.78+.22*tips;
    float amount=abs(thread)*2.+.329*tt+.14*tips;
    if(tt>limit||amount>.95)discard;
    diffuseColor.rgb*=.829+.45*tips;
   `:''}
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=max(.116,pigment.w-.127*wet);`)
  if(!fibre)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);
   vec3 nx=cross(py,normal),ny=cross(normal,px);
   float area=dot(px,nx);
   vec3 grad=(dFdx(shade)*nx+dFdy(shade)*ny)*sign(area)/max(.000000012,abs(area));
   normal=normalize(normal+grad*.000753*closeUp);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   outgoingLight+=dayF*(.107*diffuseColor.rgb+.008*edge*vec3(.78,.91,1.));
   ${fibre?'outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.25+.798*dayF),.28);':''}
   #include <opaque_fragment>`)
 }
 return mat
}
const coat=skinMaterial(false),locks=skinMaterial(true)

function pelage(g,hair){
 const buf=bytes(hair),num=buf.byteLength/14
 if(!num)return null
 const quads=4,count=num*(quads+1)*2
 const points=new Float32Array(count*3),normal=new Float32Array(count*3),tuft=new Float32Array(count*3)
 const idx=[],G=new T.BufferGeometry(),keys=['color','plate','tint','skinWeight','skinIndex']
 for(const name of keys){
  const a=g.attributes[name]
  G.setAttribute(name,new T.BufferAttribute(new a.array.constructor(count*a.itemSize),a.itemSize))
 }
 const q=V(),tangent=V(),cross=V(),n=V(),pt=V()
 let j=0
 for(let a=0;a<num;a++){
  const start=a*14,v=buf.getUint16(start,true)
  q.fromBufferAttribute(g.attributes.position,v)
  tangent.set(buf.getInt16(start+2,true),buf.getInt16(start+4,true),buf.getInt16(start+6,true)).multiplyScalar(.00005)
  n.set(buf.getInt8(start+8),buf.getInt8(start+9),buf.getInt8(start+10)).normalize()
  cross.crossVectors(tangent,n).normalize()
  const r=buf.getUint16(start+11,true)*.00002,ph=buf.getUint8(start+13)/255*6.283
  for(let u=0;u<=quads;u++)for(let d=0;d<2;d++,j++){
   const t=u/quads,root=q
   pt.copy(root).addScaledVector(tangent,t).addScaledVector(n,(.426*sin(t*3.2)-.199)*r)
   pt.addScaledVector(cross,r*((d?1:-1)*(1-.89*t)+sin(t*7.44+ph)*.291))
   pt.toArray(points,j*3);n.toArray(normal,j*3);tuft.set([d,t,ph],j*3)
   for(const name of keys)G.attributes[name].copyAt(j,g.attributes[name],v)
   if(!d&&u>0)idx.push(j-2,j-1,j,j,j-1,j+1)
  }
 }
 for(const [key,a] of Object.entries({normal,position:points,tuft}))G.setAttribute(key,new T.BufferAttribute(a,3))
 G.setIndex(idx)
 return G
}
function shapes(type,level){
 const key=type+level*4
 if(templates.has(key))return templates.get(key)
 const src=collection[type].variants[level],p=bytes(src.data),n=p.byteLength/24,g=new T.BufferGeometry()
 const position=new Float32Array(3*n),plate=new Float32Array(4*n),tint=new Float32Array(4*n),color=new Float32Array(3*n)
 const skinIndex=new Uint16Array(4*n),skinWeight=new Float32Array(4*n),c=new T.Color()
 for(let i=0;i<n;i++){
  const k=i*24
  for(let j=0;j<3;j++)position[3*i+j]=p.getInt16(k+j*2,true)*.0001
  for(let j=0;j<4;j++)plate[4*i+j]=p.getUint16(k+6+2*j,true)/65535
  for(let j=0;j<4;j++)tint[4*i+j]=p.getUint8(k+14+j)/(j===1?1:255)
  c.setRGB(p.getUint8(k+18)/255,p.getUint8(k+19)/255,p.getUint8(k+20)/255,T.SRGBColorSpace).toArray(color,3*i)
  skinIndex[4*i]=p.getUint8(k+21);skinIndex[4*i+1]=p.getUint8(k+22)
  const blend=skinWeight[4*i+1]=p.getUint8(k+23)/255
  skinWeight[4*i]=1-blend
 }
 for(const [name,array] of Object.entries({position,plate,tint,color,skinIndex,skinWeight}))
  g.setAttribute(name,new T.BufferAttribute(array,array.length/n))
 g.setIndex(decodeBands(src.bands));g.computeVertexNormals();setShapes(g,src.keys,n)
 const result={g,tuft:level?null:pelage(g,src.hair)}
 templates.set(key,result)
 return result
}
function articulate(group,parts,type){
 const table=collection[type].bones
 const bones=[],base={}
 for(const [joint,[parent,q]] of Object.entries(table)){
  const b=parts[joint]=new T.Bone()
  b.name=joint;b.position.fromArray(q)
  if(parent)b.position.sub(V().fromArray(table[parent][1]))
  ;(parts[parent]||group).add(b)
  base[joint]=b.position.clone()
  bones.push(b)
 }
 group.updateMatrixWorld(true)
 const sk=new T.Skeleton(bones),actor=new T.SkinnedMesh(shapes(type,1).g,coat)
 actor.name='四季 · '+['牦牛','斑鹿','赤狐','斑头雁'][type];actor.castShadow=actor.receiveShadow=true;actor.frustumCulled=false
 group.add(actor);actor.bind(sk)
 let fringe=null,level=1
 function lod(value,fur=true){
  if(level!==value){
   const {g,tuft}=shapes(type,value);level=value
   actor.geometry=g;actor.updateMorphTargets()
   if(tuft&&!fringe){
    fringe=new T.SkinnedMesh(tuft,locks)
    fringe.name='护毛';fringe.frustumCulled=false;fringe.receiveShadow=true
    group.add(fringe);fringe.bind(sk,actor.bindMatrix)
   }
  }
  if(fringe)fringe.visible=fur&&!value
 }
 return {actor,lod,base}
}
export function animal(type){
 const group=new T.Group(),parts={}
 return {group,parts,type,...articulate(group,parts,type)}
}

// Two-link inverse kinematics above a rolling lower hock. The foot stays
// level during stance and curls under the leg in the recovery phase.
const footTarget=V(),part=V(),across=new T.Vector3(1,0,0)
function stepLeg(a,i,swing,drive,lift,jump){
 const {base,parts,type}=a
 const A='leg'+i,B='shin'+i,C='hock'+i,D='hoof'+i
 const b=base[B],c=base[C],d=base[D]
 const L1=b.length(),L2=c.length(),Ld=d.length(),front=i<2
 const direction=v=>Math.atan2(-v.z,-v.y)
 const hock=direction(d)+(front?-.77:.44)*lift-.086*drive*swing
 const z=b.z+c.z+d.z+Ld*sin(hock)-swing*drive*[.333,.357,.136][type]
 const y=b.y+c.y+d.y+Ld*cos(hock)+lift*[.147,.182,.086][type]-jump
 const dst=clamp(Math.hypot(y,z),abs(L1-L2)+.002,L1+L2-.00008)
 const target=Math.atan2(-z,-y)
 const ang1=target+(front?-1:1)*Math.acos(clamp((L1*L1+dst*dst-L2*L2)/(2*L1*dst),-1,1))
 const ang2=Math.atan2(-z-L1*sin(ang1),-y-L1*cos(ang1))
 const roll=clamp(2*drive)
 const rotA=lerp(0,ang1-direction(b),roll),rotB=lerp(0,ang2-direction(c),roll)
 const rotC=hock-direction(d)
 parts[A].rotation.x=rotA
 parts[B].rotation.x=rotB-rotA
 parts[C].rotation.x=rotC-rotB
 parts[D].rotation.x=-rotC-lift*.37
 // Compensate the vertical movement of the ribcage at the shoulder/hip.
 // Project the heel centre into the track plane before compression.
 footTarget.copy(base[A])
 for(const [q,r] of [[b,rotA],[c,rotB],[d,rotC]])footTarget.add(part.copy(q).applyAxisAngle(across,r))
 const ankle=[.061,.044,.023][type]
 footTarget.add(part.set(0,-ankle,-ankle*.5).applyAxisAngle(across,-lift*.37))
 footTarget.applyQuaternion(parts.body.quaternion).add(parts.body.position)
 const correction=lift*[.132,.174,.071][type]-footTarget.y
 parts[A].position.copy(base[A]);parts[A].position.y+=clamp(correction,-.144,.084)
}
export function poseAnimal(a,t,pace,phase,feed,alarm=false,ph=0,near=null){
 const {parts:p,base:b,type:k,actor}=a
 const bird=k===3,dist=near??camera.position.distanceTo(a.group.position)/a.group.scale.x
 a.lod(dist<[19,17,11,12][k]?0:1,dist<[8,6,5,5][k])
 const drive=smooth(0,[2.88,4.19,3.14,2][k],pace)*.72+.28*smooth(0,.48,pace)
 const settle=sin(t*1.714+ph)
 const run=sin(phase*2+.73)
 const bounce=bird?0:drive*(.5+.5*run)*[.047,.093,.044][k]
 const n=p.neck.position
 p.body.position.copy(b.body);p.body.position.y+=bounce-.018*drive
 p.body.rotation.x=drive*.044*sin(2*phase-.23)
 p.body.rotation.z=drive*.041*sin(phase)
 n.copy(b.neck);n.y-=feed*[.431,.426,.208,.19][k]
 n.z-=feed*[.108,.113,.052,.023][k]
 p.neck.rotation.x=-feed*[.928,1.49,.998,1.19][k]+.027*settle+.073*drive*run+(alarm?.092:0)
 p.neck.rotation.y=.093*sin(t*.733+ph)
 p.head.rotation.set(-feed*[.222,.47,.321,.845][k]+.031*cos(t*1.45+ph)-.057*run*drive,.197*sin(t*.67+ph)+.013*sin(phase*4),.044*cos(t*.97+ph))
 p.tail.rotation.set((bird?.12:-.283)*drive+.048*settle,.24*sin(t*2.31+ph)+.137*drive*sin(phase),.211*cos(t*1.49+ph))
 p.brush.rotation.set(.073*sin(t*2.26),.21*sin(t*2.31+ph-.951),.294*cos(t*1.49+ph-.513))
 const blink=Math.pow(max(0,cos(t*1.861+ph)),262)
 if(actor.morphTargetInfluences?.length)actor.morphTargetInfluences[0]=blink
 if(!bird){
  for(let d of [-1,1]){
   const flick=Math.pow(max(0,cos(t*1.55+d+ph)),12)
   p['ear'+d].rotation.set(-.053*flick,d*(.074*settle+.34*flick),d*(.304*flick+.035*drive*run))
  }
  if(!k)p.chime.rotation.set(-p.neck.rotation.x*.94+.29*drive*sin(phase*2),.069*settle,.127*sin(2*t+ph))
  for(let i=0;i<4;i++){
   const q=phase+(i===0||i===3?0:PI)+(i<2?0:.936*(1-drive))
   stepLeg(a,i,sin(q),drive,drive*max(0,cos(q)),bounce-.018*drive)
  }
 }else{
  for(let d of [-1,1])p['wing'+d].rotation.z=d*(.052*sin(3.72*t+ph)+drive*.073*sin(16*t))
 }
}
