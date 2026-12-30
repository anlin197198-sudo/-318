import * as T from 'three'
import {bytes} from './strips'
import {rand,clamp} from './route'
import {skyVars} from './scene'

const {sin,cos,PI}=Math,geometry=new Map()
const fibre=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.736})
fibre.onBeforeCompile=s=>{
 s.uniforms.sunDir=skyVars.sunDir
 s.uniforms.dayF=skyVars.dayF
 s.uniforms.golden=skyVars.warm
 const vary='varying vec3 thread; varying float tip;\n'
 s.vertexShader=vary+'attribute vec4 path;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nthread=mat3(modelViewMatrix)*path.xyz;tip=path.w;')
 s.fragmentShader=vary+'uniform float dayF,golden;uniform vec3 sunDir;\n'+s.fragmentShader
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 h=normalize(normalize(vViewPosition)+mat3(viewMatrix)*sunDir);
   float u=dot(normalize(thread),h);
   float gloss=exp(-13.*(u+.12)*(u+.12));
   vec3 glint=mix(vec3(.024,.022,.021),vec3(.041,.028,.016),golden)*gloss;
   outgoingLight=.47*outgoingLight+diffuseColor.rgb*(.12+dayF*.72)+glint*dayF*(.42+.58*tip);
   #include <opaque_fragment>`)
}
function ribbons(id,source){
 if(geometry.has(id))return geometry.get(id)
 const data=bytes(source.p),n=source.n,step=6+6*n,rng=rand(source.seed)
 const colors=source.t.map(q=>new T.Color(q)),a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3()
 const dir=new T.Vector3(),pos=new T.Vector3(),bias=new T.Vector3()
 const count=o=>Math.ceil(data.getUint8(o)*.394)
 let total=0
 for(let k=0;k<data.byteLength;k+=step)total+=2*n*count(k)
 const position=new Float32Array(total*3),normals=new Float32Array(total*3),color=new Float32Array(total*3)
 const path=new Float32Array(total*4),indices=new Uint32Array(total*3*(n-1)/n)
 const knots=Array.from({length:n},()=>new T.Vector3())
 let pt=0,j=0
 for(let k=0;k<data.byteLength;k+=step){
  const amount=count(k),span=data.getUint8(k+1)/51000,pal=data.getUint8(k+2)
  const wave=data.getUint8(k+3)/255*2*PI,frizz=data.getUint8(k+4)/255,width=data.getUint8(k+5)/255
  for(let i=0;i<n;i++){
   const o=k+6+i*6
   knots[i].set(data.getInt16(o,true),data.getInt16(o+2,true),data.getInt16(o+4,true)).multiplyScalar(.00005)
  }
  for(let h=0;h<amount;h++){
   const u=(rng()*2-1)*span,v=(rng()*1.81-.87)*span,phase=wave+rng()*PI*2
   const shade=colors[clamp(pal+Math.round((rng()-.5)*2.11),0,colors.length-1)]
   const thick=(.000104+rng()*.000091)*width
   for(let i=0;i<n;i++){
    const t=i/(n-1),p=knots[i]
    dir.subVectors(knots[Math.min(i+1,n-1)],knots[Math.max(0,i-1)]).normalize()
    up.set(p.x,p.y-.126,p.z+.006).normalize()
    a.crossVectors(dir,up).normalize()
    if(i>0&&bias.dot(a)<0)a.negate()
    bias.copy(a)
    b.crossVectors(a,dir).normalize()
    if(b.dot(up)<0)b.negate()
    const layer=(.00034+frizz*.00102)*sin(2.98*t)
    const radius=thick*(1-.896*t*t)
    pos.copy(p).addScaledVector(a,u*(.99-.39*sin(3.41*t))+.31*layer*sin(t*12.03+phase)).addScaledVector(b,(.32+.67*sin(PI*t))*(v+layer*cos(t*10.043+phase)))
    const gain=.74+.26*sin(PI*t*.839)
    for(let sign of [-1,1]){
     position[3*pt]=pos.x+sign*radius*a.x;position[3*pt+1]=pos.y+sign*radius*a.y;position[3*pt+2]=pos.z+sign*radius*a.z
     up.toArray(normals,pt*3)
     color[pt*3]=shade.r*gain;color[pt*3+1]=shade.g*gain;color[pt*3+2]=shade.b*gain
     dir.toArray(path,pt*4);path[pt*4+3]=t;pt++
    }
    if(i){indices[j++]=pt-4;indices[j++]=pt-3;indices[j++]=pt-2;indices[j++]=pt-3;indices[j++]=pt-1;indices[j++]=pt-2}
   }
  }
 }
 const g=new T.BufferGeometry()
 for(let [attr,v] of Object.entries({position,normal:normals,color,path}))g.setAttribute(attr,new T.BufferAttribute(v,v.length/total))
 g.setIndex(new T.BufferAttribute(indices,1))
 geometry.set(id,g);return g
}
export function groom(id,source){
 const m=new T.Mesh(ribbons(id,source),fibre)
 m.name='分区毛发';m.receiveShadow=true
 return m
}
