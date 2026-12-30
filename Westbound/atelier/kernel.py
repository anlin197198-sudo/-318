"""Geometry assembly for the Westbound cast. Scene units are millimetres here,
metres in the delivered blend and in Three. X left, Y up and Z towards the back
of the actor. All mesh strips, islands and their UV sets start empty."""
import base64, math, json, struct
from math import pi,tau,sin,cos,sqrt,exp,atan2,acos
from pathlib import Path
from mathutils import Vector as V
import bpy
here=Path(__file__).resolve().parent
root=here.parent
def clip(n,a=0,b=1):return min(b,max(a,n))
def s(a,b,x):
    t=clip((x-a)/(b-a))
    return t*t*(3-2*t)
def L(a,b,r):return a+(b-a)*r
def power(v,p):return math.copysign(abs(v)**p,v)
def bell(x,w=1):return exp(-(x/w)**2)
def tent(x,y,u,v):return exp(-((x/u)**2+(y/v)**2))
def hcurve(points,t):
    # Hermite spline with a local monotonicity constraint on the tangents.
    if t<=points[0][0]:return points[0][1:]
    if t>=points[-1][0]:return points[-1][1:]
    j=1
    while t>points[j][0]:j+=1
    a=points[j-1];b=points[j]
    pre=points[j-2] if j>1 else None
    post=points[j+1] if j+1<len(points) else None
    h=b[0]-a[0]; f=(t-a[0])/h
    def sample(k):
        u=(b[k]-a[k])/h
        if abs(u)<1e-8:return a[k]
        def slope(v):return 2*u*v/(u+v) if v*u>0 else 0
        f0=slope((a[k]-pre[k])/(a[0]-pre[0])) if pre else u
        f1=slope((post[k]-b[k])/(post[0]-b[0])) if post else u
        return a[k]+(3-2*f)*f*f*h*u+f*(1-f)*h*(f0*(1-f)-f1*f)
    return tuple(sample(i) for i in range(1,len(a)))
def cubic(points,t):
    m=len(points)-1;f=clip(t)*m;i=min(m-1,int(f));f-=i
    a,b,c,d=[points[clip(j,0,m)] for j in (i-1,i,i+1,i+2)]
    return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)
def linear(x):
    q=x/255
    return q/12.92 if q<=.04045 else ((q+.055)/1.055)**2.4
def rgb(hex):return tuple((hex>>i)&255 for i in (16,8,0))
def clr(hex):return tuple(map(linear,rgb(hex)))
def to_blender(t):return t[0]*.001,-t[2]*.001,t[1]*.001
def b64(buf):return base64.b64encode(buf).decode('ascii')
def byte(q):return int(clip(round(q*255),0,255))
def encodeUV(q):return int(clip(round(q*65535),0,65535))
def qmm(q):return int(clip(round(q*20),-32767,32767))

# A strip can be open, looped, or the end cap of a joined surface.
class Shell:
    def __init__(self,label):
        self.name=label
        self.xyz=[];self.surfaces=[];self.polygons=[]
        self.info=[];self.deltas={};self.sections=[]
    def section(self,name):
        self.sections.append((len(self.xyz),name))
    def delta(self,name,i,d):
        if sum(q*q for q in d)>.0004:self.deltas.setdefault(name,{})[i]=tuple(d)
    def add(self,p,attr):
        self.xyz.append(tuple(p));self.info.append(attr)
        return len(self.xyz)-1
    def row(self,a,b,n,wrap=True,invert=False):
        self.surfaces.append((a,b,n,wrap,invert))
        for i in range(n-1+int(wrap)):
            j=(i+1)%n
            f=(a+i,b+i,b+j,a+j)
            self.polygons.append(f[::-1] if invert else f)
    def plane(self,rows,cols,fn,wrap=True,invert=False):
        i0=len(self.xyz)
        for i in range(rows):
            a=len(self.xyz)
            for j in range(cols):fn(j/(cols if wrap else cols-1),i/(rows-1))
            if i:self.row(a-cols,a,cols,wrap,invert)
        return i0
    def mesh(self):
        geo=bpy.data.meshes.new(self.name)
        geo.from_pydata([to_blender(t) for t in self.xyz],[],self.polygons)
        geo.update()
        geo.polygons.foreach_set('use_smooth',[True]*len(self.polygons))
        return geo
    def group(self,obj):
        for (i,n),(j,_) in zip(self.sections,self.sections[1:]+[(len(self.xyz),'')]):
            if j>i:obj.vertex_groups.new(name=n).add(list(range(i,j)),1,'REPLACE')
    def shape(self,obj):
        if not self.deltas:return
        obj.shape_key_add(name='Basis',from_mix=False)
        for key,d in self.deltas.items():
            block=obj.shape_key_add(name=key,from_mix=False);block.value=0.
            for i,t in d.items():block.data[i].co+=V(to_blender(t))
    def attr(self,geo,name,info):
        a=geo.color_attributes.new(name=name,type='FLOAT_COLOR',domain='POINT')
        a.data.foreach_set('color',[r for val in info for r in val])
    def uv(self,geo,name,points):
        layer=geo.uv_layers.new(name=name,do_init=False)
        loop=[0]*len(geo.loops);geo.loops.foreach_get('vertex_index',loop)
        layer.data.foreach_set('uv',[q for i in loop for q in points[i]])
    def bands(self):
        # Compact run-length representation of the same quads as in the .blend.
        n=len(self.xyz)
        if n>=65535:raise ValueError(self.name+' exceeded the shared index width '+str(n))
        runs=[]
        for a,b,size,w,flip in self.surfaces:
            fmt=size+int(w)*8192+int(flip)*16384
            if runs and b-a==size and runs[-1][2]==fmt and a==runs[-1][1]+(runs[-1][3]-1)*size:
                runs[-1][3]+=1
            else:runs.append([a,b,fmt,1])
        return b64(b''.join(struct.pack('<4H',*row) for row in runs))
    def keys(self):
        return {name:b64(b''.join(struct.pack('<Hhhh',i,*map(qmm,d)) for i,d in values.items())) for name,values in self.deltas.items()}

class Paint:
    def __init__(self,name,rough=.66):
        self.mat=bpy.data.materials.new(name)
        self.mat.use_nodes=True
        self.tree=self.mat.node_tree
        self.bs=self.tree.nodes.get('Principled BSDF')
        self.bs.inputs['Roughness'].default_value=rough
    def node(self,kind,x,y):
        a=self.tree.nodes.new('ShaderNode'+kind);a.location=(x,y);return a
    def link(self,out,key):
        if isinstance(out,(float,int,tuple)):key.default_value=out
        else:self.tree.links.new(out,key)
    def attr(self,name,x,y):
        a=self.node('VertexColor',x,y);a.layer_name=name;return a.outputs
    def colour(self,kind,a,b,f,x,y):
        node=self.node('MixRGB',x,y);node.blend_type=kind
        for i,o in enumerate((f,a,b)):self.link(o,node.inputs[i])
        return node.outputs[0]
    def texture(self,image,uv,x,y):
        node=self.node('TexImage',x,y);node.image=image
        src=self.node('UVMap',x-230,y);src.uv_map=uv
        self.link(src.outputs[0],node.inputs[0]);return node.outputs[0]
    def separate(self,source,x,y):
        n=self.node('SeparateColor',x,y);self.link(source,n.inputs[0]);return n.outputs
    def load(self,file):
        src=bpy.data.images.load(str(here/'art'/file),check_existing=True)
        if not src.packed_file:src.pack()
        return src
    def base(self,source):self.link(source,self.bs.inputs['Base Color'])
