import * as T from 'three'
import {texture,bytes,decodeBands} from './strips'
import {skyVars} from './scene'
import {portrait,who} from './portrait'
import {smooth,abs} from './route'
import garment from './shell.webp'
import overcoat from './outer.webp'
import supplies from './kit.webp'
import data from './fabric.json'
const art=texture(garment),gear=texture(supplies),outerwear=texture(overcoat)
const shades=[0xc95821,0x21655a,0x314f75,0xae2c22,0xd79427,0x58643b,0x72486b,0xd7c1a1,0x32383c,0x6c3930,0x397d79,0x8d5933,0x5e7466,0x1a394f,0x93392c]
const stitch=new Map(),meshCache=new Map(),clothCache=new Map()
const order=Object.keys(data.bones)
function material(dye){
 if(clothCache.has(dye))return clothCache.get(dye)
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.774})
 const color=dye?new T.Color(shades[dye%shades.length]):new T.Color(0xffffff)
 mat.onBeforeCompile=s=>{
  s.uniforms.coats={value:outerwear};s.uniforms.jacket={value:art};s.uniforms.kit={value:gear}
  s.uniforms.dye={value:color}
  for(const k of ['tNoise','wet','dayF','zenith','horizon'])s.uniforms[k]=skyVars[k]
  const v='varying vec4 cut; varying vec4 pattern; varying vec3 origin;\n'
  s.vertexShader=v+'attribute vec4 swatch; attribute vec4 chart;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ncut=swatch;pattern=chart;origin=position;')
  s.fragmentShader=v+'uniform sampler2D jacket,kit,tNoise,coats; uniform vec3 dye,zenith,horizon;uniform float wet,dayF;\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 cloth=diffuseColor.rgb;
   float fabricID=cut.y;
   bool tinted=fabricID>.51&&fabricID<1.5;
   if(fabricID>4.5){
    cloth=mix(texture2D(coats,pattern.xy,-.267).rgb,texture2D(coats,pattern.zw,-.267).rgb,cut.x);
    if(dye.r<.99){
     bool parka=pattern.y>.5;
     float value=dot(cloth,vec3(.273,.581,.146));
     float mask=parka?smoothstep(.12,.57,(cloth.b-cloth.r)/max(.001,cloth.b)):smoothstep(.197,.666,(cloth.r-cloth.b)/max(.01,cloth.r));
     if(parka||value<.206)cloth=mix(cloth,dye*pow(max(.001,value)*(parka?6.21:3.88),.913),mask*.933);
    }
   }else if(tinted){
    cloth=mix(texture2D(jacket,pattern.xy,-.29).rgb,texture2D(jacket,pattern.zw,-.29).rgb,cut.x);
   }else if(fabricID>1.5&&fabricID<2.5){
    cloth=mix(texture2D(kit,pattern.xy,-.163).rgb,texture2D(kit,pattern.zw,-.163).rgb,cut.x)*1.053;
   }
   if((tinted||(fabricID>3.5&&fabricID<4.5))&&dye.r<.99){
    float value=dot(cloth,vec3(.708,.201,.091));
    float mask=smoothstep(.169,.714,(cloth.r-cloth.b)/max(.001,cloth.r));
    cloth=mix(cloth,dye*pow(max(.001,value)*2.69,.83),mask);
   }
   vec2 pitch=vec2(origin.x+origin.z*.776,origin.y+origin.z*.319);
   float detail=1.-smoothstep(1.42,4.65,length(vViewPosition));
   float n=texture2D(tNoise,pitch*1.298).r-.5;
   float weave=sin(pitch.x*1579.)*sin(pitch.y*1601.+pitch.x*327.);
   float bumpHeight=dot(cloth,vec3(.286,.544,.17));
   diffuseColor.rgb=cloth*cut.z*(1.-wet*.114+detail*(.144*n+.048*weave));
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=max(.17,cut.w-.148*wet);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
   vec3 cx=cross(dy,normal),cy=cross(normal,dx);
   float area=dot(dx,cx);
   vec3 grad=(dFdx(bumpHeight)*cx+dFdy(bumpHeight)*cy)*sign(area)/max(.000000011,abs(area));
   normal=normalize(normal+grad*.000687*detail);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
   outgoingLight+=dayF*(.142*diffuseColor.rgb+(.003+.033*edge)*vec3(.777,.863,.948));
   if(fabricID>2.5&&fabricID<3.5){
    vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 sky=mix(horizon,zenith,pow(max(0.,refl.y),.53));
    outgoingLight+=sky*(.163+.21*edge)*(.1+.9*smoothstep(.027,.125,refl.y-.041*sin(refl.x*25.)));
   }
   #include <opaque_fragment>`)
 }
 clothCache.set(dye,mat)
 return mat
}
function pattern(lod){
 if(stitch.has(lod))return stitch.get(lod)
 const src=data.layout[lod],p=bytes(src.data),n=p.byteLength/24
 const position=new Float32Array(3*n),chart=new Float32Array(4*n),swatch=new Float32Array(4*n),color=new Float32Array(3*n)
 const skinIndex=new Uint16Array(4*n),skinWeight=new Float32Array(4*n),c=new T.Color()
 const Frame=new Float32Array(3*n),Build=new Float32Array(3*n)
 for(let i=0;i<n;i++){
  const k=i*24
  for(let j=0;j<3;j++)position[3*i+j]=p.getInt16(k+j*2,true)*.0001
  for(let j=0;j<4;j++)chart[4*i+j]=p.getUint16(k+6+2*j,true)/65535
  for(let j=0;j<4;j++)swatch[4*i+j]=p.getUint8(k+14+j)/(j===1?1:255)
  c.setRGB(p.getUint8(k+18)/255,p.getUint8(k+19)/255,p.getUint8(k+20)/255,T.SRGBColorSpace).toArray(color,3*i)
  skinIndex[4*i]=p.getUint8(k+21);skinIndex[4*i+1]=p.getUint8(k+22)
  const blend=skinWeight[4*i+1]=p.getUint8(k+23)/255
  skinWeight[4*i]=1-blend
  const b=order[skinIndex[4*i]],x=position[i*3],y=position[i*3+1],z=position[i*3+2],d=x<0?-1:1,h=b.slice(1)
  function move(A,X,Y,Z){A[i*3]=X;A[i*3+1]=Y;A[i*3+2]=Z}
  const bell=(t,w)=>Math.exp(-((t/w)**2))
  if(b==='head')continue
  if(b==='pack'){move(Frame,-x*.065,-(y-1.281)*.031,-(z-.14)*.061);continue}
  if(['arm','fore','hand','fingers'].includes(h)){
   const x0=d*(.269-.052*smooth(1.1,1.435,y))
   move(Frame,-(x-x0)*(.085+.073*smooth(.788,1.411,y))-d*(.011+.01*smooth(.8,1.445,y)),0,-z*.064)
   move(Build,(x-d*.258)*.052+.0032*d,0,z*.046)
  }else if(y<.921){
   move(Frame,-(x-d*.105)*(.042+.05*smooth(.121,.405,y)),0,-z*.053)
   move(Build,(x-.106*d)*smooth(.206,.721,y)*.054,0,z*.044)
  }else{
   const upper=smooth(.945,1.301,y)*smooth(1.53,1.406,y),waist=bell(y-1.063,.097)
   const drape=-.015*bell(abs(x)-.077,.066)*bell(y-1.259,.088)*smooth(-.025,-.114,z)+.007*upper
   move(Frame,-x*(.008+.095*upper+.093*waist),-(y-1.389)*.026*upper,-z*(.102*waist+.047*upper)+drape)
   move(Build,x*(.079*bell(y-1.099,.181)+.041*bell(y-1.366,.091)),0,z*.083*bell(y-1.175,.178)-.013*bell(x,.16)*bell(y-1.088,.123)*smooth(0,-.12,z))
  }
 }
 const g=new T.BufferGeometry()
 for(const [name,array] of Object.entries({position,chart,swatch,color,skinIndex,skinWeight}))
  g.setAttribute(name,new T.BufferAttribute(array,array.length/n))
 const idx=decodeBands(src.bands)
 g.setIndex(idx);g.computeVertexNormals()
 setMorphs(g,Frame,Build)
 const chunks={}
 let slot=0
 for(let i=0;i<idx.length;i+=3){
  const ix=idx[i]
  while(slot+1<src.slots.length&&ix>=src.slots[slot+1][0])slot++
  ;(chunks[src.slots[slot][1]]??=[]).push(ix,idx[i+1],idx[i+2])
 }
 const result={g,chunks}
 stitch.set(lod,result)
 return result
}
function setMorphs(g,small,large){
 g.morphTargetsRelative=true
 g.morphAttributes.position=[small,large].map(arr=>new T.BufferAttribute(arr,3))
}
function cut(lod,list){
 const key=[lod,...list].join('/')
 if(meshCache.has(key))return meshCache.get(key)
 const {g,chunks}=pattern(lod),tailored=new T.BufferGeometry()
 for(const [name,a] of Object.entries(g.attributes))tailored.setAttribute(name,a)
 tailored.morphTargetsRelative=true;tailored.morphAttributes.position=g.morphAttributes.position
 const array=Object.entries(chunks).filter(([name])=>!list.includes(name)).flatMap(([,idx])=>idx)
 tailored.setIndex(array)
 meshCache.set(key,tailored);return tailored
}
export function outfit(man,joints,lod=0){
 for(const [key,[parent,pos]] of Object.entries(data.bones)){
  const joint=joints[key]=new T.Bone()
  joint.name=key;joint.position.fromArray(pos);(joints[parent]||man).add(joint)
 }
 man.updateMatrixWorld(true)
 const body=new T.SkinnedMesh(pattern(lod).g,material(0))
 body.name='山行 · 连续蒙皮';body.castShadow=body.receiveShadow=true;body.frustumCulled=false
 man.add(body);body.bind(new T.Skeleton(order.map(name=>joints[name])))
 const face=portrait(joints.head)
 let look=1,profile=0,guest='',hat=false,wrap=false,dye=0,identity=0,quality=lod,pack=true,index=0
 function apply(){
  const hidden=[]
  if(!pack)hidden.push('Rucksack','Webbing')
  if(hat||look!==0)hidden.push('Cap')
  if(look!==0)hidden.push('Goggles')
  if(hat||look!==2)hidden.push('Wool')
  if(!wrap)hidden.push('Scarf')
  if(!['weather','sky','forest','post','flight'].includes(guest))hidden.push('Pin')
  if(!['honey','tea','fruit','library','art','cycle','bamboo'].includes(guest))hidden.push('Apron')
  body.geometry=cut(2*profile+quality,hidden);body.material=material(dye)
  body.morphTargetInfluences[0]=[0,.991,0,.795,0,.808][identity]
  body.morphTargetInfluences[1]=[0,0,.486,.182,.789,.27][identity]
  face.wear(hat||look===0||look===2)
 }
 function change(options={}){
  look=options.look??1;index=options.index||0;guest=options.job||''
  wrap=!!options.scarf;dye=options.outfit||0;pack=options.pack??!guest
  profile=Math.max(0,Math.min(2,options.coat|0))
  identity=who(look,index)
  face.use(look,index,quality)
  apply()
 }
 function features(level,t){
  if(quality!==level){quality=level;face.use(look,index,quality);apply()}
  if(!quality)face.express(t)
 }
 const costume={face,change,features,helmet(v){if(hat!==!!v){hat=!!v;apply()}}}
 return {body,costume}
}
