async()=>{
 const t=window.test,R=[],f=t.foot
 const step=(n)=>{for(let j=0;j<n;j++)t.physics(1/90,0,0,()=>{})}
 t.action('start')
 for(let r of t.routes){
  t.enter(r.mid)
  let q=t.trailhead(r)
  t.updateWorld(r.mid,true,1,r.x)
  t.mountFoot(q.x,q.s,q.yaw)
  t.button('KeyJ')
  let s={i:r.i}
  if(!f.gear)s.bike=document.getElementById('notice').innerText
  else {
   t.button('KeyX')
   let left=0,high=0,maxDist=0
   for(let j=0;j<1740&&f.gear?.auto;j++){
    step(9)
    const a=t.branch(f.s)
    if(!a)break
    left=Math.max(left,Math.abs((f.x-a.x)/a.g));high=Math.max(high,f.jump)
    maxDist=Math.max(maxDist,a.dist)
   }
   s.bike=[Math.round(100*maxDist/r.dist),+left.toFixed(2),+high.toFixed(1)]
   t.button('KeyJ');step(360)
   if(f.gear)s.stop=f.gear.type
  }
  q=t.launchPoint(r)
  t.mountFoot(q.x,q.s,q.yaw);t.button('KeyU')
  if(!f.gear)s.wing=document.getElementById('notice').innerText
  else{
   t.keys.add('Space');step(90*6);t.keys.clear()
   s.wing=Math.round(f.jump)
   if(f.gear)t.button('KeyU')
   step(90*22)
   if(f.gear)s.land=[f.jump,Math.round(f.x),Math.round(f.s)]
  }
  R.push(s)
 }
 return R
}
