import * as T from 'three'
import {bytes,decodeBands,texture,setShapes} from './strips'
import heads from './cast.json'
import front from './portraits.webp'
import profile from './profiles.webp'
import nape from './nape.webp'
import {skyVars} from './scene'
import {groom} from './groom'
import {sin,cos,abs,smooth} from './route'

const surfaces=[front,profile,nape].map(texture)
const library=new Map()
function characterMaterial(){
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69})
 m.onBeforeCompile=s=>{
  const names=['cheeks','temples','nape']
  names.forEach((name,i)=>s.uniforms[name]={value:surfaces[i]})
  s.uniforms.dayF=skyVars.dayF
  s.uniforms.rainF=skyVars.wet
  s.uniforms.goldF=skyVars.warm
  const flags='varying vec4 vSeams, vProfile; varying vec2 vFront; varying float vMix;\n'
  s.vertexShader=flags+'attribute vec4 seams, projections; attribute float pigment;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvSeams=seams;vProfile=projections;vFront=uv;vMix=pigment;')
  s.fragmentShader=flags+'uniform sampler2D cheeks, temples, nape;uniform float dayF, rainF, goldF;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 cheek=texture2D(cheeks,vFront,-.31).rgb;
   vec3 sideHair=texture2D(temples,vProfile.xy,-.185).rgb;
   vec3 occiput=texture2D(nape,vProfile.zw,-.18).rgb;
   vec3 album=mix(mix(cheek,sideHair,vSeams.x),occiput,vSeams.y);
   vec3 tone=mix(album,diffuseColor.rgb,vMix)*vSeams.z;
   float cornea=1.-smoothstep(.414,.521,vSeams.w);
   float hair=smoothstep(.715,.782,vSeams.w);
   float closeUp=1.-smoothstep(1.43,3.71,length(vViewPosition));
   float skin=(1.-cornea)*(1.-hair);
   diffuseColor.rgb=tone*vec3(.953,.924,.913);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(vSeams.w-.179*rainF,.334,.95);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   float h=dot(tone,vec3(.28,.59,.13));
   vec3 Dp=dFdx(vViewPosition),Dq=dFdy(vViewPosition);
   vec3 dirU=cross(Dq,normal),dirV=cross(normal,Dp);
   float area=dot(Dp,dirU);
   vec3 gradient=sign(area)*(dFdx(h)*dirU+dFdy(h)*dirV);
   normal=normalize(normal+gradient/max(.000000004,abs(area))*.000076*closeUp*(1.-cornea));
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 toViewer=normalize(vViewPosition);
   float fresnel=pow(1.-clamp(dot(normal,toViewer),0.,1.),3.1);
   vec3 forward=vec3(1.01,.957,.936);
   vec3 bounce=tone*forward*(.034+dayF*.26)*vSeams.z;
   outgoingLight+=bounce+dayF*fresnel*(mix(vec3(.032,.021,.014),vec3(.074,.036,.019),goldF));
   outgoingLight=mix(outgoingLight,tone*(.163+.887*dayF),.213+.111*hair+.269*cornea);
   outgoingLight+=dayF*cornea*vec3(.18,.17,.15)*pow(max(0.,dot(reflect(-toViewer,normal),normalize(vec3(-.384,.49,.816)))),72.);
   #include <opaque_fragment>
  `)
 }
 return m
}
const mat=characterMaterial()
function sculpt(id,quality=0){
 const key=id*2+quality
 if(library.has(key))return library.get(key)
 const source=heads[id][quality],p=bytes(source.data),n=p.byteLength/26
 const position=new Float32Array(3*n),uv=new Float32Array(2*n),projections=new Float32Array(4*n)
 const seams=new Float32Array(4*n),color=new Float32Array(3*n),pigment=new Float32Array(n)
 const brush=new T.Color()
 for(let i=0;i<n;i++){
  const k=i*26
  for(let j=0;j<3;j++)position[3*i+j]=p.getInt16(k+j*2,true)*.00005
  for(let j=0;j<2;j++)uv[i*2+j]=p.getUint16(k+6+j*2,true)/65535
  for(let j=0;j<4;j++)projections[4*i+j]=p.getUint16(k+10+2*j,true)/65535
  for(let j=0;j<4;j++)seams[4*i+j]=p.getUint8(k+18+j)/255
  brush.setRGB(p.getUint8(k+22)/255,p.getUint8(k+23)/255,p.getUint8(k+24)/255,T.SRGBColorSpace)
  brush.toArray(color,3*i);pigment[i]=p.getUint8(k+25)/255
 }
 const g=new T.BufferGeometry()
 for(let [name,v] of Object.entries({position,uv,projections,seams,color,pigment}))g.setAttribute(name,new T.BufferAttribute(v,v.length/n))
 g.setIndex(decodeBands(source.bands));g.computeVertexNormals()
 setShapes(g,source.keys,n)
 const fit=new Float32Array(n*3)
 for(let i=0;i<n;i++){
  const w=smooth(.127,.202,position[i*3+1])
  fit[i*3]=-position[i*3]*.104*w;fit[i*3+2]=-position[i*3+2]*.115*w
  fit[i*3+1]=-.019*w
 }
 const cap=new T.BufferAttribute(fit,3);cap.name='Cap'
 g.morphTargetsRelative=true
 ;(g.morphAttributes.position??=[]).push(cap)
 g.name=source.name+(quality?' / 远景':' / 肖像')
 library.set(key,g)
 return g
}
const hosts=[1,2,4,3,0,4,4,5,0,0,2,1,2,3,5]
export function who(look,index=0){return index?hosts[index-1]:[0,0,4,1,3,5,2][look]??0}
export function portrait(parent){
 let id=-1,lod=-1,current
 function use(look,index=0,quality=0){
  let next=who(look,index)
  if(next===id&&quality===lod)return
  if(current)parent.remove(current)
  id=next;lod=quality
  current=new T.Mesh(sculpt(id,lod),mat)
  current.name=fromIndex();current.castShadow=current.receiveShadow=true
  if(quality===0&&heads[id][2])current.add(groom(id,heads[id][2]))
  parent.add(current)
 }
 function fromIndex(){return '肖像 · '+heads[id][0].name}
 function express(t,talking=false,smile=0){
  if(!current||lod)return
  const time=t+id*.631,m=current.morphTargetInfluences,index=current.morphTargetDictionary
  const phase=time%(4.084+.081*id)-2.918
  m[index.Blink]=1-smooth(.008,phase>0?.117:.078,abs(phase))
  m[index.Speak]=talking?(.411+.307*sin(time*13.38)+.135*cos(time*19.7)+.096*cos(time*8.47))*smooth(.042,.385,.687+.52*sin(t*2.61)):0
  m[index.Smile]=talking?.216+.116*sin(time*2.431):smile+.103+.056*sin(time*1.47)
  if(index.Sway!=null)m[index.Sway]=.5+.319*sin(time*2.131)+.173*sin(time*3.7)
 }
 function wear(hat){
  if(!current)return
  if(current.children.length)current.children[0].visible=!hat
  current.morphTargetInfluences[current.morphTargetDictionary.Cap]=hat?1:0
 }
 return {use,wear,express,get mesh(){return current}}
}
