"""Create the original accessories, summit chorten and signposts. Blender coordinates, +Y forward."""
import os,sys,math,json,struct,base64,random
from pathlib import Path
import bpy,bmesh
from mathutils import Vector
from math import sin,cos,pi,radians
base=Path(__file__).resolve().parent
os.chdir(base)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def collection(name):
 c=bpy.data.collections.new(name)
 S.collection.children.link(c)
 return c
kit=collection('01  远征套件  •  TRACK KIT')
temple=collection('02  山口白塔  •  SUMMIT')
coll=kit
def rgb(s):
 if type(s)!=str:return s
 s=s.lstrip('#');a=[int(s[j:j+2],16)/255 for j in [0,2,4]]
 return [v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in a]
def material(name,c,r=.52,m=0,em=0):
 a=bpy.data.materials.new(name)
 a.diffuse_color=(*rgb(c),1)
 a.use_nodes=True;b=a.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=a.diffuse_color
 b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m
 if em:b.inputs['Emission Color'].default_value=a.diffuse_color;b.inputs['Emission Strength'].default_value=em
 return a
matte=material('Powder steel','282b2a',.42,.45)
belt=material('Woven straps','292729',.85)
sand=material('Olive wax canvas','8b804b',.87)
orange=material('Recovery ladder orange','df5b21',.54)
silver=material('Cast aluminium','b5b6ac',.31,.78)
can=material('Jerrycan vermilion','ad2616',.42,.36)
brass=material('Hammered gold','d7993a',.36,.64)
blue=material('Turquoise glaze','236598',.48)
wood=material('Carved cedar','743629',.64)
cream=material('Limewashed stone','f5efdb',.76)
ash=material('Footing','a69378',.83)
yellow=material('Dandelion','fcba33')
colorflags=[blue,cream,can,material('Pine','14835a'),yellow]
def obj(name,mesh,mt):
 ob=bpy.data.objects.new(name,mesh)
 coll.objects.link(ob);mesh.materials.append(mt)
 return ob
def build(name,bm,mt):
 me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free()
 return obj(name,me,mt)
def bevel(ob,v,n=2):
 if v:
  f=ob.modifiers.new('Radius','BEVEL');f.width=v;f.segments=n;f.limit_method='ANGLE'
 return ob
def box(name,p,s,m,b=.0,rot=(0,0,0),n=2):
 bm=bmesh.new();bmesh.ops.create_cube(bm,size=1.)
 for v in bm.verts:
  for j,dim in enumerate(s):v.co[j]*=dim
 ob=build(name,bm,m);ob.location=p;ob.rotation_euler=rot
 return bevel(ob,b,n)
def cyl(name,p,r,h,m,top=None,n=24,b=.0):
 bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=top if top!=None else r,depth=h)
 ob=build(name,bm,m);ob.location=p
 return bevel(ob,b)
def rod(a,b,r,m,n=10):
 a,b=Vector(a),Vector(b);c=cyl('Rail',(a+b)*.5,r,(a-b).length,m,n=n)
 c.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 return c
def ball(name,p,r,m,n=20,rows=12):
 bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=rows,radius=1)
 for v in bm.verts:
  for j,d in enumerate(r):v.co[j]*=d
 ob=build(name,bm,m);ob.location=p;return ob
def mesh(name,vs,faces,m):
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],faces);me.update();return obj(name,me,m)
# Roll-top duffel, retaining straps, compression pouches
box('Canvas carrier',(-.27,.395,2.293),(.926,.59,.317),sand,.144,n=4)
for side in [-1,1]:
 box('Roll seams',(-.27+side*.249,.395,2.302),(.059,.609,.319),belt,.025)
 box('Tensioner',(-.27+side*.249,.123,2.347),(.085,.058,.085),silver,.011)
 box('Attachment',(-.27+side*.249,.102,2.345),(.044,.032,.057),matte,.006)
box('Carry handle',(-.27,.392,2.472),(.29,.044,.061),belt,.015)
for j in range(3):
 box('Tie down',(.496+j*.084,.38,2.396),(.034,.794,.052),matte,.012)
box('Compact box',(.52,.399,2.27),(.39,.746,.245),wood,.055)
# Jerry can set to one side of the rear-mounted spare
box('Rear bracket',(-.59,-2.352,1.22),(.448,.156,.551),matte,.029)
box('Jerry can',(-.598,-2.498,1.231),(.332,.161,.503),can,.048,n=3)
for s in [-1,1]:
 rod((-.599+s*.102,-2.586,1.08),(-.599-s*.102,-2.586,1.37),.017,can)
 box('Retainer',(-.598,-2.492,1.231+s*.166),(.369,.216,.034),matte,.011)
 rod((-.61+s*.074,-2.5,1.453),(-.61+s*.074,-2.5,1.555),.023,can)
rod((-.71,-2.5,1.558),(-.505,-2.5,1.558),.023,can)
cyl('Cap',(-.725,-2.494,1.487),.04,.061,matte,n=14)
box('Latch',(-.6,-2.607,1.396),(.092,.015,.046),silver,.006)
# Recovery boards strapped on the rear quarter glass, visible on either side.
for side in [-1,1]:
 x=side*1.009
 box('Side rack',(x, -1.63,1.593),(.059,.941,.404),matte,.026)
 for j in range(2):
  z=1.51+.169*j
  box('Recovery track',(x+side*.042,-1.63,z),(.043,.867,.153),orange,.018)
  for h in range(13):
   y=-2.014+.064*h
   box('Slot',(x+side*.065,y,z),(.011,.041,.074),belt)
   for d in [-1,1]:box('Cleat',(x+side*.072,y,z+.058*d),(.03,.024,.022),orange)
 for j in [-1,1]:
  y=-1.63+j*.27
  box('Straps',(x+side*.086,y,1.593),(.024,.037,.414),belt)
  rod((x,y,1.61),(x+side*.122,y,1.61),.022,silver,8)
for s in [-1,1]:
 rod((s*.913,2.47,.489),(s*.56,2.461,.905),.039,matte)
 rod((s*.501,2.47,.546),(s*.501,2.47,.867),.032,matte)
rod((-.569,2.47,.905),(.569,2.47,.905),.036,matte)
rod((-.969,1.496,1.244),(-1.025,1.07,1.838),.068,matte)
box('Ram air',(-1.037,1.104,1.903),(.181,.254,.133),matte,.053)
for j in range(4):box('Metal grille',(-1.044,1.229,1.873+j*.02),(.121,.012,.007),silver)
# Original roadside landmark with stepped plinth and a gilded spire.
coll=temple
for j in range(5):
 w=4.19-.253*j;box('Granite step',(0,0,j*.19+.095),(w,w,.19),ash if j<2 else cream,.026)
box('Pedestal',(0,0,1.47),(2.89,2.89,1.17),cream,.074)
for i in range(4):
 a=i*pi/2;dx,dy=sin(a),-cos(a)
 box('Painted panel',(dx*1.453,dy*1.453,1.493),(1.21,.079,.74),wood,.025,(0,0,a))
 for j in range(3):
  tx=cos(a)*(j-1)*.36;ty=sin(a)*(j-1)*.36
  c=ball('Golden wheel',(dx*1.519+tx,dy*1.519+ty,1.5),(.135,.069,.139),brass,12,8);c.rotation_euler.z=a
for j in range(5):box('Cornice',(0,0,2+j*.146),(3.21-.155*j,3.21-.155*j,.15),[wood,brass,cream,cream,cream][j],.022)
cyl('Drum',(0,0,2.91),1.21,.58,cream,1.402,n=32)
ball('Dome',(0,0,3.407),(1.428,1.428,.95),cream,36,18)
for i,(r,h,m) in enumerate([(1.08,4.142,wood),(1.023,4.249,brass),(.846,4.351,cream),(.809,4.462,wood)]):cyl('Gilded lotus',(0,0,h),r,.13,m,n=36)
for j in range(13):cyl('Spire',(0,0,4.59+j*.153),.73-.04*j,.163,brass,.627-.039*j,n=20)
for j in range(4):cyl('Finial',(0,0,6.598+j*.079),.357-.047*j,.097,brass,n=24)
ball('Sun',(0,0,7.149),(.221,.221,.221),brass)
cyl('Needle',(0,0,7.468),.104,.42,brass,.003,n=12)
for d in [-1,1]:
 a=(0,0,6.625);anchor=(d*4.3,.95,1.34)
 rod((anchor[0],anchor[1],-.17),anchor,.051,wood)
 rod(a,anchor,.012,wood)
 for j in range(17):
  def coord(t):
   return tuple(p+(q-p)*t for p,q in zip(a,anchor))
  u=Vector(coord((j+1.6)/19));v=Vector(coord((j+2.48)/19));off=Vector((.024*d,-.153,-.279))
  mesh('Wind flag',[u,v,v+off,u+off*.964],[(0,1,2,3),(3,2,1,0)],colorflags[j%5])
def export():
 # Save shared mesh groups with millimetre-quantized coordinates for the embedded WebGL version.
 bpy.context.view_layer.update()
 graph=bpy.context.evaluated_depsgraph_get()
 assets={}
 for name,group in [('kit',kit),('summit',temple)]:
  buckets={}
  for ob in group.objects:
   obj=ob.evaluated_get(graph)
   mesh=obj.to_mesh();mesh.calc_loop_triangles()
   m=mesh.materials[0]
   dst=buckets.setdefault(m.name,[list(m.diffuse_color[:3]),[],[]])
   n=len(dst[1])//3
   for p in mesh.vertices:
    v=obj.matrix_world@p.co
    dst[1].extend([round(v.x*1000),round(v.z*1000),round(-v.y*1000)])
   for f in mesh.loop_triangles:dst[2].extend([n+i for i in f.vertices])
   obj.to_mesh_clear()
  def enc(data,fmt):
   return base64.b64encode(struct.pack('<%d%s'%(len(data),fmt),*data)).decode('ascii')
  assets[name]=[[col,enc(v,'h'),enc(f,'H')] for col,v,f in buckets.values()]
  print('Asset',name,sum(len(d[2])//3 for d in buckets.values()),'triangles')
 (base/'src'/'blendmesh.json').write_text(json.dumps(assets,separators=(',',':')))
if '--models' in sys.argv:export()
