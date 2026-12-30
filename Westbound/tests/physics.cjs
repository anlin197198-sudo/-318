const {buildSync}=require('esbuild'),path=require('node:path'),assert=require('node:assert/strict')
function load(){
 const code=buildSync({stdin:{contents:['dynamics','projectile','obstacles','pantry','route','bodywork'].map(x=>"export * as "+x+" from './"+x+".js'").join('\n'),resolveDir:path.resolve(__dirname,'../src')},platform:'node',format:'cjs',write:false,bundle:true}).outputFiles[0].text
 const m={exports:{}}
 Function('module','exports','require',code)(m,m.exports,require)
 return m.exports
}
function verify(){
 const {dynamics:d,route:r,obstacles:o,projectile:q,pantry:p,bodywork:b}=load()
 let n=0
 const equal=(a,b,tol=1e-7)=>{assert.ok(Number.isFinite(a+b)&&Math.abs(a-b)<tol,a+' ≠ '+b);n++}
 const ok=(v,s)=>{assert.ok(v,s);n++}
 const rows=[],collisions=[],hits=[]
 for(let sport of [false,true])for(let speed of [40,60,80,100,120]){
  const run=(wet=0,snow=0,dirt=0,grade=0,kg=0)=>d.stopping(speed,wet,snow,dirt,Math.atan(grade),sport,kg)
  const dry=run(),rain=run(1),ice=run(0,1),dirt=run(0,0,1),up=run(0,0,0,.08),down=run(0,0,0,-.08)
  ok(dry.s<rain.s&&rain.s<ice.s&&dry.s<dirt.s,'lower grip increases distance')
  ok(up.s<dry.s&&down.s>dry.s,'slope sign')
  ok(run(0,0,0,0,190).s>=dry.s,'mass change')
  for(const t of [dry,rain,ice,dirt,up,down]){
   ok(t.stopped&&t.s>0&&t.t>0,'finite stop')
   ok(t.path.slice(1).every((e,i)=>e.v<=t.path[i].v&&e.s>=t.path[i].s),'monotone braking')
   equal(t.path.at(-1).v,0)
  }
  rows.push([sport?1:0,speed,...[dry,rain,ice,dirt,up,down].map(q=>+q.s.toFixed(3))])
  for(let [mass,other] of [[0,0],[1570,0],[5480,-30]]){
   const m=d.bumper(speed,sport,0,mass,other)
   equal(m.u-m.v,m.e*(m.before-m.other))
   equal(m.j,(m.before-m.v)*m.m)
   if(mass)equal(m.before*m.m+m.other*m.m2,m.v*m.m+m.u*m.m2)
   ok(m.loss>=0,'inelastic impact')
   collisions.push([speed,mass,other,+m.v.toFixed(4),+m.u.toFixed(4),+m.loss.toFixed(3)])
  }
 }
 equal(d.impact(3,.35,.7),0)
 ok(d.impact(-7,.18,1,.82,1.22)<d.impact(-7,.18,1),'off-centre angular response')
 ok(d.force(15,100,.68,0,false,0,0,3.5)<d.force(15,100,.68,0,false),'traction shared')
 equal(d.gravity(12,0,Math.sqrt(24/d.G)),0)
 equal(d.gravity(0,d.jumpSpeed,2*d.jumpSpeed/d.G),0)
 for(let dx of [4,12,24,50,80])for(let y of [-1.2,.2,2,4]){
  const pitch=d.aimPitch(d.arrowSpeed,dx,y),t=dx/(Math.cos(pitch)*d.arrowSpeed)
  equal(d.gravity(0,d.arrowSpeed*Math.sin(pitch),t),y,1e-6)
 }
 ok(d.aimPitch(4,20,7)===null,'unreachable shot')
 for(const sport of [true,false]){
  for(const r of [30,45,65,80,100])for(const v of [20,40,60,80,100,120]){
   const paths=[0,1,2].map(s=>d.bend(v,r,s===1,s===2,sport))
   ok(paths[0].offset<=paths[1].offset+1e-6&&paths[1].offset<=paths[2].offset+1e-6,'wet curve')
   for(const a of paths){
    const rack=d.rackForRadius(a.v,r,sport)
    const u=d.steering(a.v,sport,rack,a.mu)
    const left=d.steering(a.v,sport,-rack,a.mu)
    equal(u.rate,-left.rate)
    equal(u.rate*a.v,Math.min(a.required,a.limit))
    equal(a.actual,a.v/u.rate)
    ok(u.wash>=0&&u.wash<=1&&u.demand>=u.rate,'bounded slip')
    ok(a.offset>=-1e-6&&Number.isFinite(a.offset),'outward skid')
   }
  }
  for(const incline of [0,4,9,14,19,24,29,32])for(const surface of [0,1,2]){
   const run=(dir,mode,load=0)=>d.ramp(incline*dir,mode,surface===1,surface===2,sport,load)
   const coast=run(1,0),service=run(1,1),hand=run(1,2),power=run(1,3)
   equal(coast.s,-run(-1,0).s)
   equal(service.s,-run(-1,1).s)
   equal(hand.s,-run(-1,2).s)
   ok(coast.s<=hand.s+.00001&&hand.s<=service.s+.00001&&service.s<=.00001,'static brake force')
   ok(power.v>=coast.v,'engine on grade')
   if(!incline&&surface===0)ok(power.s>run(1,3,220).s,'cargo acceleration')
   if(!incline)equal(coast.s,0)
   if(service.mu>=incline/100)equal(service.s,0)
   if(hand.mu*.455>=incline/100)equal(hand.s,0)
  }
 }
 // Compare the impulse solver with the changes in the two complete
 // linear and angular velocity vectors in the contact frame.
 for(const ratio of [0,1460/5480,2180/1570])for(const e of [.08,.18,.235])for(let k=0;k<29;k++){
  const a=1.81*Math.cos(k*.68),b=2.21*Math.sin(k*.68),a2=2.11*Math.sin(k*.71),b2=2.53*Math.cos(k*.71)
  const massI=2.38,otherI=3.86,friction=.14+.18*(k%4)/3
  const x=-18.3-.095*k,y=Math.sin(k*1.32)*23.4,x2=ratio?3:0,y2=ratio?5*Math.cos(.82*k):0,w=Math.cos(k)*2.46,w2=ratio?Math.sin(k)*1.74:0
  const norm=x-x2+a*w-a2*w2,slip=y-y2+b*w-b2*w2
  const {j,t,loss}=d.resolveImpulse(norm,slip,e,friction,ratio,a,b,a2,b2,massI,otherI)
  const nx=x+j,ny=y+t,nw=w+(a*j+b*t)/massI
  const ux=x2-ratio*j,uy=y2-ratio*t,uw=w2-ratio*(a2*j+b2*t)/otherI
  const energy=(x,y,w,I)=>.5*(x*x+y*y+w*w*I)
  const change=(energy(x,y,w,massI)-energy(nx,ny,nw,massI))+(ratio?(energy(x2,y2,w2,otherI)-energy(ux,uy,uw,otherI))/ratio:0)
  ok(j>0&&Math.abs(t)<=j*friction+1e-7,'Coulomb friction cone')
  equal(nx-ux+a*nw-a2*uw,-e*norm)
  ok(change>=-1e-7,'passive angled collision')
  equal(change,loss)
  if(ratio){equal(nx+ux/ratio,x+x2/ratio);equal(ny+uy/ratio,y+y2/ratio)}
 }
 // Sweep a moving disc into a vehicle corner at different phase offsets.
 // The contact point and surface normal must agree even at coarse time steps.
 for(const side of [-1,1])for(let k=0;k<12;k++){
  const w=.94,z=2.21,rad=1.005,x=w+.04+k*.082
  const limit=-z-Math.sqrt(rad*rad-(x-w)**2)
  for(const n of [1,3,17,43,127]){
   let q,start,h=26/n
   for(let j=0;j<n&&!q;j++){
    start=-13.61+h*j
    q=o.sweepBox(x*side,start,0,h,w,z,rad)
   }
   ok(q&&q.fraction>=0&&q.fraction<=1,'rounded corner intercept')
   equal(start+q.fraction*h,limit,1e-6)
   equal(q.nx,side*(x-w)/rad,1e-6)
   equal(q.ns,(limit+z)/rad,1e-6)
  }
 }
 ok(!o.sweepBox(1.951,-8,0,20,.94,2.21,1.005),'lateral miss')
 ok(!o.sweepBox(0,-5,0,-8,.94,2.21,1.005),'moving apart')
 ok(o.sweepBox(0,0,0,0,.94,2.21,1.005).depth>1.9,'recover an overlap')
 // Real spatial buckets with a rail 12 cm in diameter. Translate the contact
 // through the integration interval to avoid testing a privileged sample point.
 const site=r.road(82),x=site.x,y=site.h+1.36,s=site.s
 for(const fps of [15,24,30,60,90,144]){
  let count=0
  for(let k=0;k<23;k++){
   const a={userData:{}},reg=o.register(a),depth=6+k/17
   reg.rail([x-1,y,-s-depth],[x+1,y,-s-depth],.06,'steel',-.19,.16)
   const fly=()=>q.trace('bow',{x,y,s},0,.008,d.arrowSpeed)
   const arrow=fly()
   let hit=null
   while(!hit&&arrow.t<.3)hit=q.advance(arrow,1/fps,{},null)
   ok(hit?.hit==='cover','thin rail intercept '+fps+' at '+k)
   ok(arrow.s<=s+depth+.01,'no tunnelling')
   count++;o.unregister(a)
   ok(!q.advance(fly(),.18,{},null),'no invisible contact after removal')
  }
  hits.push([fps,count])
 }
 const car={};b.impactDent(car,0,-2.29,0,1,18,false)
 const damage=b.readDamage(JSON.parse(JSON.stringify(car.bodyDamage)))
 ok(damage.front>.25&&damage.back===0,'front compression persisted')
 equal(damage.front,car.bodyDamage.front)
 for(let i=0;i<18;i++)b.impactDent(car,i*.2,2,0,-1,i+1,false)
 ok(car.bodyDamage.back<=.28&&car.bodyDamage.dents.length<=7,'bounded plastic damage')
 const st={field:{wallet:0}},pack=p.pantry(st),g=pack.mass(),price=pack.price(0,1,true)
 pack.shift(0,true);pack.shift(0,false)
 equal(pack.mass(),g)
 ok(!pack.take(10,80),'no overfill')
 for(let id=0;id<18;id++)for(let i=0;i<15;i++)ok(pack.price(id,i,false)>pack.price(id,i,true),'market margin')
 const before=pack.mass();ok(!!pack.craft(1,false,{}),'missing ingredients')
 equal(pack.mass(),before)
 const ledger=pack.d.bag.slice()
 ok(!pack.craft(0,false,{x:0,s:0}),'start simmer')
 ok(!!pack.craft(0,false,{x:0,s:0})&&!pack.serve(),'stove cannot double-spend')
 pack.tick(8,0);equal(pack.serve(),12);ok(!pack.serve(),'can collect once')
 equal(pack.d.bag[9],ledger[9]-1)
 for(let form of p.formulas){
  const st={field:{wallet:0}},casePack=p.pantry(st,{bag:Array(18).fill(2)})
  const a=casePack.d.bag.slice()
  ok(!casePack.craft(form.index,true,{x:1,s:1}),'can prepare '+form.index)
  if(form.duration){
   casePack.tick(10,0)
   equal(casePack.serve(),form.id)
   equal(casePack.d.bag[9],a[9])
  }
  if(form.id===22)equal(casePack.capacity(),31000)
  else equal(casePack.d.bag[form.id],a[form.id]+form.count)
 }
 // Two-body following, analytic stops under rolling friction + quadratic drag.
 for(const sport of [0,1])for(const surface of [0,1,2])for(const speed of [20,40,80,100,120]){
  const exact=(coupe,load)=>{
   const mu=[coupe?.992:.912,coupe?.690:.610,.289][surface]
   const a=(mu+(coupe?.0147:.0137))*9.80665
   const k=.61*(coupe?.688:1.043)/((coupe?1460:2180)+load)
   return Math.log1p(k*(speed/3.6)**2/a)/(2*k)
  }
  let prev=Infinity
  for(const reaction of [0,.2,.5,1,1.6,2.5]){
   const v=speed/3.6
   const q=d.headway({sport,speed,reaction,gap:25,surface,load:75})
   equal(q.rear.s,exact(sport,75),.035);equal(q.lead.s,exact(true,110),.035)
   equal(q.at(0).clearance,25);equal(q.at(reaction).rear,reaction*v)
   equal(q.at(q.end).clearance,25+q.lead.s-q.rear.s-v*reaction)
   ok(q.smallest<=prev+1e-6,'sensitivity to reaction delay')
   prev=q.smallest
   if(q.cross){
    equal(q.cross.clearance,0,.0001)
    ok(q.cross.frontSpeed<=q.cross.rearSpeed&&q.cross.t<=q.end,'positive approach velocity')
   }else ok(q.smallest>0,'positive clearance')
  }
 }
 return {n,rows,collisions,hits}
}
if(require.main===module){
 const q=verify()
 console.log('PASS',q.n,'assertions,',q.rows.length,'road sets,',q.collisions.length,'ideal impacts,',q.hits.reduce((v,row)=>v+row[1],0),'thin rail intercepts')
}
module.exports=verify
