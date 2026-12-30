import * as T from 'three'
import {min,max,abs,clamp,smooth,sin} from './route'

// Local-space, bounded plastic deformation of the outer panels. Tyres, driver,
// hinges and cabin skeleton keep their original transforms. Repair always
// copies original vertex buffers, including the artist normals.
export function crashShape(dents){
 let front=0,back=0
 for(let d of dents||[]){
  const v=d.depth*d.nz*d.nz*max(.12,1-.83*abs(d.x))
  if(d.z<0)front=min(.42,front+v)
  else back=min(.28,back+v)
 }
 return {front,back}
}
export function impactDent(c,x,z,nx,nz,speed,sport){
 const intensity=clamp((speed-1.84)/18.4)
 if(intensity<=.006)return
 const body=c.bodyDamage
 const depth=(.015+.35*intensity)*intensity**.62
 const q={x:clamp(x,-1.12,1.12),z:clamp(z,-2.49,2.49),nx,nz,depth}
 const dents=body?.sport===!!sport?[...body.dents]:[]
 const close=dents.findIndex(d=>Math.hypot(d.x-q.x,d.z-q.z)<.62)
 if(close>=0){
  q.depth=min(.459,Math.hypot(q.depth,dents[close].depth))
  dents.splice(close,1)
 }
 dents.push(q)
 if(dents.length>7)dents.splice(dents.indexOf(dents.reduce((v,q)=>v.depth<q.depth?v:q)),1)
 c.bodyDamage={sport:!!sport,dents,...crashShape(dents)}
}
export function readDamage(data){
 if(!data||typeof data.sport!=='boolean'||!Array.isArray(data.dents))return null
 const dents=data.dents.slice(0,7).filter(d=>d&&[d.x,d.z,d.nx,d.nz,d.depth].every(Number.isFinite)&&abs(d.nx)<=1&&abs(d.nz)<=1&&d.depth<=.46&&d.depth>0)
 return {sport:data.sport,dents,...crashShape(dents)}
}
function bend(p,hits,sport){
 const {x,y,z}=p
 let dx=0,dy=0,dz=0
 for(const hit of hits){
  const front=abs(hit.nz)>.65
  const u=(x-hit.x)*hit.nz-(z-hit.z)*hit.nx
  const distance=(x-hit.x)*hit.nx+(z-hit.z)*hit.nz
  const height=1-smooth(sport?.94:1.16,sport?1.32:1.57,y)
  const attenuation=1-smooth(.0,front?1.44:.67,max(0,distance))
  const width=front?1.14:1.28
  const area=(.23+.77*Math.exp(-u*u/(width*width)))*(1-smooth(width*1.52,width*2.34,abs(u)))
  const amount=height*attenuation*area*hit.depth
  const ripple=sin(13.6*distance+sin(8*u)*.86+y*1.44)*sin(1.9*u+1.76)
  const high=smooth(.37,.91,y)
  dx+=amount*hit.nx*(front?1:.42)
  dz+=amount*hit.nz
  dy+=amount*((front?.45:.12)*high*(.73+ripple)-.3*(1-high))
 }
 p.x+=clamp(dx,-.24,.24);p.z+=clamp(dz,-.43,.43);p.y+=clamp(dy,-.133,.217)
}
export function panels(group,sport){
 const meshes=[]
 // Fixed shell geometry only. Run before the rigged cabin is installed.
 group.updateMatrixWorld(true)
 group.traverse(node=>{
  if(!node.isMesh||!node.geometry.attributes.normal)return
  const transform=node.matrixWorld.clone()
  meshes.push({node,transform,inverse:transform.clone().invert()})
 })
 let prev=null
 return body=>{
  if(prev===body)return
  prev=body
  const hits=body?.dents||[],v=new T.Vector3()
  for(const p of meshes){
   if(!p.original){
    if(!hits.length)continue
    const geometry=p.node.geometry.clone()
    p.original=geometry.attributes.position.array.slice()
    p.normals=geometry.attributes.normal.array.slice()
    p.node.geometry=geometry
   }
   const g=p.node.geometry,pos=g.attributes.position
   if(!hits.length){
    pos.array.set(p.original);g.attributes.normal.array.set(p.normals)
    g.attributes.normal.needsUpdate=true
   }else{
    for(let i=0;i<pos.count;i++){
     v.fromArray(p.original,i*3).applyMatrix4(p.transform)
     bend(v,hits,sport);v.applyMatrix4(p.inverse)
     pos.setXYZ(i,v.x,v.y,v.z)
    }
    g.computeVertexNormals()
   }
   pos.needsUpdate=true
   g.computeBoundingSphere()
  }
 }
}
