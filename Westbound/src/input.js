// Browser events and requestAnimationFrame share a monotonic clock. Sample
// the keys at each physics step's midpoint so short taps survive a slow draw.
const codes=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight'])
const history=new Map()
export function clearDriving(){history.clear()}
export function drivingEdge(code,down,time,keys){
 if(!codes.has(code)||keys.has(code)===down)return
 let q=history.get(code)
 if(!q){q={value:!down,edges:[]};history.set(code,q)}
 const edge={time:Math.max(time,q.edges.at(-1)?.time??0),down}
 q.edges.push(edge)
 if(q.edges.length>32)q.value=q.edges.shift().down
}
export function drivingKeys(keys,mid,width){
 if(!Number.isFinite(mid)||!history.size)return keys
 const result=new Set(keys)
 for(const [code,q] of history){
  let impulse=false
  while(q.edges.length&&q.edges[0].time<=mid){
   const edge=q.edges.shift()
   // Even a complete tap between two 90 Hz samples acts for one step.
   if(edge.down&&edge.time>mid-width)impulse=true
   q.value=edge.down
  }
  if(q.value||impulse)result.add(code)
  else result.delete(code)
  if(!q.edges.length)history.delete(code)
 }
 return result
}
