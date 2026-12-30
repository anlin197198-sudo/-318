import * as T from 'three'

// Coordinates in metres in the vehicle frame. Forward is -Z.
// Model, clearance checks, seat placement and arm IK use the same dimensions.
const suv={sport:false,hinge:-.946,end:.288,skin:.972,base:.596,belt:1.302,top:1.849,
 floor:.474,hip:.921,seatZ:-.023,seatX:.462,pedal:-.822,reach:-.664,wheel:1.227,
 grip:1.174,handle:.063,inside:1.018,pull:-.491,angle:1.115}
const gt={sport:true,hinge:-.932,end:.626,skin:.955,base:.236,belt:.834,top:1.37,
 floor:.147,hip:.462,seatZ:.194,seatX:.432,pedal:-.613,reach:-.483,wheel:.779,
 grip:.748,handle:.414,inside:.613,pull:-.363,angle:1.006}
export const spec=sport=>sport?gt:suv
export function handle(p,d,angle,inside=false){
 const z=(inside?p.pull:p.handle)-p.hinge,h=inside?p.inside:p.grip
 const lateral=inside?-.119:.09
 return new T.Vector3(d*(p.skin+Math.cos(angle)*lateral+Math.sin(angle)*z),h,p.hinge+Math.cos(angle)*z-Math.sin(angle)*lateral)
}
const upholstery=new T.MeshStandardMaterial({color:0x3e3f3d,roughness:.88})
const inset=new T.MeshStandardMaterial({color:0x272b2c,roughness:.9})
const piping=new T.MeshStandardMaterial({color:0xc38b51,metalness:.24,roughness:.65})
const cyan=new T.MeshBasicMaterial({color:0x76c1b6})
const innerLight=new T.MeshBasicMaterial({color:0xffda88})
// A cut pane with its own UVs. Transparent glass is never an opaque shadow caster.
function panel(k,points,material){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1,1,0],2))
 g.setIndex([0,1,2,2,3,0]);g.computeVertexNormals();k.geom(g,material,0,0,0)
}
export function buildCabin(group,sport,paint,kit,{trim,rubber,rim,alloy,glass,lightGlass,red}){
 const p=spec(sport),cab=new T.Group(),doors={},lateral=p.skin,base=p.base
 cab.name=sport?'GT • cockpit':'Trail • cockpit'
 group.add(cab)
 const k=kit(cab),{box,bar,cyl}=k
 const pane=glass.clone();pane.transparent=true;pane.opacity=sport?.36:.32
 pane.depthWrite=false;pane.side=T.DoubleSide;pane.color.set(0x456072);pane.envMapIntensity=.72
 const length=p.end-p.hinge,mid=(p.end+p.hinge)*.5
 box(0,p.floor-.082,mid,1.884,.171,length+.135,rubber,.053)
 box(0,p.floor+.102,mid,.304,.262,length+.08,inset,.052)
 box(0,p.floor+.211,p.seatZ+.052,.235,.096,.457,upholstery,.026)
 box(0,p.floor+.232,p.seatZ-.241,.154,.019,.23,rubber,.009)
 cyl(0,p.floor+.305,p.seatZ-.255,.022,.139,alloy)
 box(0,p.floor+.388,p.seatZ-.255,.061,.069,.091,trim,.025)
 box(0,p.belt-.114,p.hinge+.053,1.831,.271,.329,inset,.058)
 box(0,p.belt-.069,p.hinge+.213,.391,.201,.028,rubber,.016)
 box(0,p.belt-.061,p.hinge+.23,.316,.147,.014,rim,.006)
 for(let i=0;i<4;i++)box(.057-.037*i,p.belt-.024-.026*i,p.hinge+.239,.114+i*.043,.009,.005,cyan)
 box(-p.seatX,p.belt-.017,p.hinge+.164,.446,.201,.194,trim,.091)
 for(let i of [-1,1]){
  cyl(-p.seatX+i*.092,p.belt-.01,p.hinge+.26,.067,.021,rubber,Math.PI/2)
  bar([-p.seatX+i*.092,p.belt-.01,p.hinge+.272],[-p.seatX+i*.11,p.belt+.038,p.hinge+.272],.006,cyan)
  box(i*lateral,p.base-.042,mid,.112,.086,length+.08,trim,.017)
  box(i*(lateral-.055),p.base+.005,mid,.063,.009,length*.77,alloy)
  const x=i*p.seatX,h=p.hip,z=p.seatZ
  box(x,h-.194,z,.456,.272,.373,trim,.051)
  box(x,h-.126,z-.137,.508,.116,.527,upholstery,.044)
  box(x,h-.063,z-.156,.332,.043,.39,inset,.019)
  box(x,h+.161,z+.153,.512,.61,.132,inset,.059,-.163)
  box(x,h+.222,z+.104,.336,.417,.082,upholstery,.021,-.163)
  for(const side of [-1,1]){
   box(x+side*.211,h-.068,z-.153,.085,.117,.462,upholstery,.036)
   box(x+side*.201,h+.206,z+.096,.1,.503,.159,upholstery,.046,-.19)
   bar([x+side*.163,h+.027,z+.013],[x+side*.163,h+.407,z+.086],.0066,piping)
   bar([x+side*.076,h+.443,z+.218],[x+side*.076,h+.566,z+.233],.011,alloy)
  }
  box(x,h+.594,z+.24,.312,.197,.128,upholstery,.05,-.17)
  box(x-i*.252,h-.004,z+.028,.057,.034,.05,red,.007)
  if(!sport){
   box(i*.907,1.239,.311,.126,1.189,.089,trim,.032)
   bar([i*.872,1.674,.313],[i*.848,.703,.17],.019,rubber)
   box(i*.852,1.633,.266,.067,.087,.049,rim,.012)
  }
  box(i*.295,p.top-.035,p.hinge+.154,.449,.054,.194,rim,.019)
 }
 box(0,p.top-.106,p.hinge+.117,.307,.085,.06,trim,.028)
 box(0,p.top-.103,p.hinge+.152,.275,.061,.015,lightGlass,.009)
 box(0,p.top-.031,p.seatZ,.11,.033,.176,innerLight,.009)
 const steering=new T.Group()
 steering.position.set(-p.seatX,p.wheel,p.reach)
 steering.rotation.order='XYZ';steering.rotation.x=-.355;cab.add(steering)
 const w=kit(steering),r=sport?.158:.182
 w.geom(new T.TorusGeometry(r,.019,12,64),trim,0,0,0)
 const stripe=new T.MeshStandardMaterial({color:0xff992d,roughness:.48})
 w.geom(new T.TorusGeometry(r,.0201,12,9,.167),stripe,0,0,0,0,0,Math.PI/2-.0835)
 for(const side of [-1,1]){
  w.geom(new T.TorusGeometry(r,.021,12,19,.53),rubber,0,0,0,0,0,(side>0?0:Math.PI)-.265)
  w.box(side*.102,.011,.012,.061,.043,.018,trim,.008)
  w.box(side*.102,.019,.022,.027,.004,.004,alloy,.001)
 }
 w.cyl(0,0,0,.07,.055,rubber,Math.PI/2)
 w.cyl(0,0,.032,.033,.009,alloy,Math.PI/2)
 w.cyl(0,0,.037,.029,.006,trim,Math.PI/2)
 w.bar([-.017,-.008,.041],[0,.012,.041],.0029,alloy);w.bar([0,.012,.041],[.017,-.008,.041],.0029,alloy)
 for(let j of [.095,Math.PI-.095,Math.PI*1.5]){
  w.bar([.053*Math.cos(j),.053*Math.sin(j),0],[r*Math.cos(j),r*Math.sin(j),0],.021,rim)
 }
 w.bake()
 for(let i of [-1,1])box(-p.seatX+i*.109,p.floor+.083,p.pedal,.097,.147,.038,trim,.013,-.42)
 if(sport){
  panel(k,[[-.878,.841,-1.104],[-.67,1.356,-.3],[.67,1.356,-.3],[.878,.841,-1.104]],pane)
  panel(k,[[-.69,1.378,.513],[-.823,.938,1.462],[.823,.938,1.462],[.69,1.378,.513]],glass)
  for(let d of [-1,1]){
   panel(k,[[d*.892,.88,.605],[d*.661,1.382,.44],[d*.746,1.261,.836],[d*.88,.919,1.392]],glass)
   box(d*.912,.56,.664,.132,.636,.103,trim,.028)
   bar([d*.899,.862,.631],[d*.699,1.387,.442],.05,trim)
  }
 }else{
  box(0,1.574,-1.096,1.802,.624,.036,pane,.013,.279)
 }
 k.bake()
 for(const side of [-1,1]){
  const hinge=new T.Group(),inner=new T.Group()
  hinge.name=side<0?'Front left • hinge':'Front right • hinge'
  hinge.position.set(side*lateral,0,p.hinge);inner.position.copy(hinge.position).negate()
  cab.add(hinge);hinge.add(inner);doors[side]=hinge
  const q=kit(inner),x=side*lateral,h=p.belt-p.base,z=mid
  q.box(x,base+h*.5,z,.109,h,length-.015,paint,.037,sport?.029:0)
  q.box(x-side*.077,base+h*.51,z,.091,h*.926,length-.048,trim,.038)
  q.box(x-side*.129,base+h*.61,z,.031,.205,length*.826,upholstery,.014)
  q.box(x-side*.137,p.inside-.086,p.pull+.121,.116,.08,.479,inset,.027)
  q.bar([x-side*.164,p.inside-.045,p.pull+.09],[x-side*.163,p.inside+.048,p.pull-.116],.026,rim)
  q.box(x-side*.148,p.inside+.126,p.pull-.1,.039,.027,.121,alloy,.009)
  q.box(x-side*.142,base+.086,p.end-.131,.04,.056,.095,red,.016)
  q.box(x+side*.049,p.grip,z+(p.handle-mid),.064,.056,.217,trim,.021)
  q.box(x+side*.089,p.grip+.007,p.handle,.021,.019,.145,alloy,.007)
  q.box(x,p.belt-.006,z,.139,.045,length-.007,trim,.013,sport?.029:0)
  if(sport){
   const a=[side*.917,.84,-.896],b=[side*.681,1.344,-.286],c=[side*.687,1.361,.397],d=[side*.907,.865,.598]
   panel(q,[a,b,c,d],pane)
   q.bar(a,b,.018,trim);q.bar(b,c,.015,trim);q.bar(c,d,.017,rubber)
   q.bar([side*.958,.788,-.788],[side*1.139,.961,-.771],.027,trim)
   q.box(side*1.125,.974,-.777,.255,.127,.146,paint,.05)
   q.box(side*1.134,.966,-.694,.2,.082,.014,lightGlass,.006)
   q.box(x+side*.052,.332,z,.025,.036,length-.041,trim,.011)
  }else{
   q.box(x+side*.037,.735,z,.069,.122,length-.022,trim,.016)
   q.box(x,1.571,z,.032,.503,length-.082,pane,.013)
   for(let v of [p.hinge+.034,p.end-.033])q.box(x,1.571,v,.059,.564,.057,trim,.015)
   q.box(x,1.808,z,.061,.054,length-.028,trim,.01)
   q.box(side*1.073,1.302,-.862,.277,.086,.089,trim,.011)
   q.box(side*1.211,1.392,-.865,.276,.205,.147,trim,.049)
   q.box(side*1.214,1.392,-.79,.22,.142,.016,lightGlass,.007)
  }
  q.bake()
 }
 cab.traverse(o=>{if(o.material===pane)o.castShadow=false})
 return {doors,steering,spec:p}
}
