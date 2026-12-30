import * as T from 'three'
import assets from './blendmesh.json'
function array(data,constructor){
 let raw=atob(data),bytes=Uint8Array.from(raw,s=>s.charCodeAt(0))
 return new constructor(bytes.buffer)
}
const built={}
export function blenderModel(name){
 if(!built[name]){
  let o=new T.Group()
  for(let [color,vertices,indices] of assets[name]){
   const g=new T.BufferGeometry(),pos=array(vertices,Int16Array)
   g.setAttribute('position',new T.BufferAttribute(Float32Array.from(pos,v=>v*.001),3))
   g.setIndex(new T.BufferAttribute(array(indices,Uint16Array),1))
   let tri=g.toNonIndexed();tri.computeVertexNormals();g.dispose()
   let mat=new T.MeshStandardMaterial({color:new T.Color(...color),roughness:.58,metalness:.095,side:T.DoubleSide})
   let part=new T.Mesh(tri,mat);part.receiveShadow=part.castShadow=true;part.userData.blend=true;o.add(part)
  }
  built[name]=o
 }
 return built[name].clone()
}
