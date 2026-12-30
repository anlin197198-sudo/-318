"""Three-dimensional hair guides. The same root, part, sweep and wave guide
the render curves in Blender and the lightweight ribbons on the game rig."""
from kernel import *
import random
TONE=[0x151110,0x251b19,0x2d211c,0x342824,0x483832,0x4b3d38,0x695d58,0x928782,0xb8afa7,0xddd6cc]
# Guide coordinates in locally sculpted mm. Hair fibres fan in both directions
# from the guide and gather again at the tip. No portrait card or alpha plane.
STEPS=13
class Hair:
    def __init__(self,model):
        self.model=model;self.seed=45318+model.k*2197
        self.gen=random.Random(self.seed)
        self.guides=[]
        self.crown();self.temple();self.back()
        if model.tied:self.loose()
    def color(self):
        if self.model.k==2:return self.gen.choice([1,2,2,3,3,4,5,5,6,6,7,7,8,8])
        if self.model.k==5:return self.gen.choice([1,1,2,2,3,3,4,4,5,6])
        return self.gen.choice([0,0,1,1,1,2,2,2,2,3,3,4,4])
    def push(self,func,density,span,fly=.2,thickness=1.):
        pts=[V(func(i/(STEPS-1))) for i in range(STEPS)]
        # Avoid faceted changes of direction at the split between guide zones.
        for j in range(2):
            pts=[pts[0]]+[.235*pts[i-1]+.53*pts[i]+.235*pts[i+1] for i in range(1,STEPS-1)]+[pts[-1]]
        self.guides.append((pts,density,span,self.color(),self.gen.random()*6.283,fly,thickness))
    def find(self,a,t,h=0):
        obj=self.model
        t=min(t,obj.edge(a)-1.02) if abs(a)<1.86 else t
        p=obj.surfaceAt(a,clip(t,obj.H+.09,obj.C-5))
        normal=V((p.x*.013,(p.y-obj.height)*.0084,(p.z+4)*.0103)).normalized()
        return p+normal*h
    def crown(self):
        m=self.model;k=m.k;f=self.gen.uniform
        lift=(.625,.5,.573,.621,.727,.664)[k]
        # Part just off centre, tall at the roots but breaking into wind-blown
        # locks at the sides. The part is closer to the forehead than the tip.
        part=[-.57,.01,-.32,.028,.28,-.36][k]
        for i in range(225):
            a=f(-.751,.706);side=1 if a>part else -1
            near=bell(a-part,.31)
            height=m.edge(a)+f(-6.6,-.69) if i<131 else f(-82.,-58.)
            height=min(height,m.edge(a)-1.55)
            peak=f(6.74,16.35)*lift*(.71+.29*near)
            lean=side*f(.681,1.431)
            finish=f(-94.,-74.) if abs(a)>.56 else f(-103.,-83.)
            phase=f(.1,5.91);wind=f(2.13,7.18)*lift
            top=f(1.814,5.11)*lift
            fly=1 if i%13==0 else 0
            def path(t):
                l=sin(t*pi)
                turn=a+lean*(t*t*.43+.57*t)+.047*sin(t*7+phase)
                if not k:turn+=.299*l*bell(a+.123,.74)
                y=L(height,finish,t)-l*(10.47+wind*sin(t*3.7+phase))
                # Push the tip towards the crown; leave a few free flyaways.
                pad=-1.02+peak*l**.86+fly*3.9*t+top*sin(6.*t)+1.71*sin(t*12+phase)
                q=self.find(turn,y,pad)
                q.y+=top*l*(1.08+.717*sin(t*4.37+phase))
                q.x+=wind*l*.463*sin(t*4.49+phase)
                if not k:q.x+=.089*q.x*l+7.15*l*bell(a,.689)
                return q
            self.push(path,self.gen.randint(11,21),f(1.21,3.36),.93 if fly else .197)
        # Small root wisps are deliberately interleaved with the denser locks.
        for i in range(139):
            a=f(-.746,.751)
            y=m.edge(a)+f(-4.1,.566)
            angular=(1 if a>part else -1)*f(.04,.38)
            length=f(13,29);bulge=f(1.34,5.29)
            def path(t):
                return self.find(a+angular*(.31*t+.69*t*t),y-length*t,bulge*sin(t*pi)-.719)
            self.push(path,self.gen.randint(3,8),f(.43,1.51),.31,.832)
        if k==0:
            for j in range(74):
                a=f(-.648,.414);high=m.edge(a)-f(3.2,13.1)
                wind=f(.473,1.073);vol=f(5.,12.)
                phase=f(0,pi*2)
                def brush(t):
                    u=sin(pi*t)
                    angle=a+wind*(.54*t+.46*t*t)
                    y=L(high,-86,t)-u*7.3
                    p=self.find(angle,y,-1.4+vol*u+.94*sin(pi*t*3.2+phase))
                    p.x+=10.01*u;p.z-=s(0,.3,t)*u*3.1
                    p.y+=4.19*u
                    return p
                self.push(brush,self.gen.randint(7,17),f(1.1,2.4),.27)
        # Crown growth sweeps over the part, avoiding a star-like centre.
        for i in range(159):
            x=f(-69,67)
            a=math.asin(clip(x/77,-.985,.985));end=math.copysign(pi,a)-a
            s0=f(-96,-68);stop=f(-91,-46)
            apex=f(2.42,8.16)*lift
            twist=f(-7.7,14.4);pitch=f(-5.17,4.686)
            def path(t):
                u=sin(pi*t)
                y=L(s0,stop,t)-u*(25.-abs(x)*.21)
                turn=L(a,end,s(.04,.96,t))
                q=self.find(turn,min(y,-55),-1.1+apex*u)
                q.x=L(q.x,-x+twist*u,u**.71)
                q.y=L(q.y,m.height-m.crown+apex+pitch-.0039*x*x,u**2)
                return q
            self.push(path,self.gen.randint(9,18),f(1.33,3.69),.521)
    def temple(self):
        m=self.model;k=m.k;f=self.gen.uniform
        for d in [-1,1]:
            for i in range(148):
                a=f(.919,1.78)*d
                start=min(m.edge(a)+f(-14.,-5.33),22.)
                if i>82:start=L(start,-78,f(0,.932))
                length=f(.296,.851)
                rise=f(16.1,44.1)*(.81 if start<-51 else 1.)
                w=f(-5.1,2.7);phase=f(2.1,6.28)
                amp=f(1.93,6.99)*(1.06-.59*s(-49,7,start))
                if m.tied:rise*=.562;length*=1.362
                if .348<cos(a)<.669:start-=6.4
                def path(t):
                    b=a+d*(length*t**1.14+.0186*sin(t*6.2+phase))
                    y=min(m.edge(b)-3.94,start-rise*t+w*sin(t*5.)*t)
                    if m.tied:y+=.514*rise*t*t
                    return self.find(b,y,-.814+amp*sin(pi*t)+.84*sin(t*5.3+phase))
                self.push(path,self.gen.randint(8,16),f(1.07,2.6),.153)
    def back(self):
        m=self.model;f=self.gen.uniform
        for i in range(293):
            sign=self.gen.choice([-1,1])
            a=sign*f(1.739,pi+.05)
            stop=m.edge(a)-f(-.3,5) if i<140 else f(-24.,62.)
            if abs(a)<1.95:stop=min(stop,m.edge(a)-.86)
            length=f(22.,76.)
            swing=f(.088,.313)*sign
            height=f(1.419,5.7)
            if m.tied:swing*=2.1
            def path(t):
                b=a-swing*(1-t)
                y=stop-length*(1-t)
                return self.find(b,y,height*sin(pi*t)-.93)
            self.push(path,self.gen.randint(7,16),f(.98,3.2),.18)
    def loose(self):
        m=self.model;f=self.gen.uniform
        for d in [-1,1]:
            for i in range(24):
                a=d*f(.87,1.41)
                t0=m.edge(a)-f(19.,42.);r=self.find(a,t0,-1.)
                length=f(68,139)
                start=f(1.03,2.14)*d
                w=f(2.61,10.61);bend=f(-21,3.7)
                def path(t):
                    p=self.find(L(a,start,t),t0+t*length,w*sin(t*pi)+t*4)
                    p.x-=d*(16*t*t+3.16*sin(t*7.2))
                    p.z+=bend*t*t
                    return p
                self.push(path,self.gen.randint(2,5),1.05,.43,.783)
    def emit(self):
        buf=bytearray()
        for knots,n,r,c,phase,frizz,diam in self.guides:
            buf.extend(struct.pack('<6B',n,byte(r*.2),c,byte(phase/tau),byte(frizz),byte(diam)))
            for p in knots:buf.extend(struct.pack('<3h',*map(qmm,p)))
        return dict(p=b64(buf),t=TONE,n=STEPS,seed=self.seed)
    def object(self,head):
        parent=head.users_collection[0]
        strand=bpy.data.hair_curves.new(head.name+' · 梳理曲线')
        ob=bpy.data.objects.new(strand.name,strand);parent.objects.link(ob)
        ob.parent=head
        stream=[];widths=[];idx=[]
        def fibre(group,seed):
            pts,n,r,c,phase,frizz,diam=group
            axes=[]
            for i,p in enumerate(pts):
                d=(pts[min(i+1,STEPS-1)]-pts[max(i-1,0)]).normalized()
                up=V((p.x,p.y-self.model.height,p.z)).normalized()
                across=d.cross(up).normalized()
                normal=across.cross(d).normalized()
                if axes and axes[-1][0].dot(across)<0:across.negate()
                axes.append((across,normal))
            g=random.Random(self.seed+seed)
            f=g.uniform
            for h in range(n):
                a=f(-1,1)*r;v=f(-1,1)*r*.831
                j=f(0,tau)
                peak=f(.029,.062)*diam;low=f(-1.29,.627)
                d=f(-.38,.38)
                idx.append(clip(c+g.choice([-1,0,0,0,0,1]),0,len(TONE)-1))
                for i,(p,(across,norm)) in enumerate(zip(pts,axes)):
                    t=i/(STEPS-1)
                    fray=(.36+frizz*1.33)*sin(t*2.92)
                    drift=a*(.986-.38*sin(t*3.41))+sin(13.21*t+j)*fray*.294
                    lift=(v*(.537+.633*t)+d+fray*cos(10*t+j))*(.36+.66*sin(pi*t))+.89*low*t**3
                    stream.extend(to_blender(p+drift*across+lift*norm))
                    widths.append(.001*peak*(1-.93*t**2.37))
        for i,g in enumerate(self.guides):fibre(g,i)
        strand.add_curves([STEPS]*len(idx));strand.set_types(type='CATMULL_ROM')
        strand.position_data.foreach_set('vector',stream)
        a=strand.attributes.new('radius','FLOAT','POINT')
        a.data.foreach_set('value',widths)
        name='毛发 / 分束着色'
        material=bpy.data.materials.get(name)
        if not material:
            p=Paint(name,.592)
            p.bs.inputs['Specular IOR Level'].default_value=.254
            node=p.node('Attribute',-316,166)
            node.attribute_name='Fiber';p.base(node.outputs['Color'])
            material=p.mat;material.diffuse_color=clr(0x291e1a)+(1.,)
        strand.materials.append(material)
        tones=[clr(c)+(1.,) for c in TONE]
        a=strand.attributes.new('Fiber','FLOAT_COLOR','CURVE')
        a.data.foreach_set('color',[v for k in idx for v in tones[k]])
        return ob
