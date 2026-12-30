"""Pattern cutting and tailoring. Authored here in millimetres, on the
skeleton used by the vehicle / hiking IK. Only the joint interface is shared.
Sections are exported independently so equipment may be dressed at runtime."""
from kernel import *
import random
BLACK=0x161b1e
CORD=0x1d2223
STONE=0x4f4c48
MOSS=0x283a39
SLATE=0x30383c
ALLOY=0x999990
COPPER=0xb3653a
OCHRE=0xf3a557
LINER=0x1b2021
BONE={'hips':(None,(0,948,0)),'chest':('hips',(0,1008,0)),'head':('chest',(0,1535,-19)),'pack':('chest',(0,1362,165))}
for d,b in [(-1,'l'),(1,'r')]:
    BONE[b+'thigh']=('hips',(106*d,945,0))
    BONE[b+'shin']=(b+'thigh',(106*d,516,-9))
    BONE[b+'boot']=(b+'shin',(106*d,105,8))
    BONE[b+'arm']=('chest',(221*d,1401,-3))
    BONE[b+'fore']=(b+'arm',(264*d,1090,17))
    BONE[b+'hand']=(b+'fore',(274*d,787,-15))
    BONE[b+'fingers']=(b+'hand',(269*d,722,-17))
BONES=list(BONE)
def boneData():
    result={}
    for name,(par,origin) in BONE.items():
        rel=V(origin)
        if par:rel-=V(BONE[par][1])
        result[name]=[par,[k*.001 for k in rel]]
    return result

def atlas(x,y):return clip(x/1254),1-clip(y/1254)
def wrap(a,b,q,k,ao=1,rough=.76,ink=0xffffff):
    return (*atlas(*a),*atlas(*b),byte(q),k,byte(ao),byte(rough),*rgb(ink))
def shell(a,b,q,ao=1.):return wrap(a,b,q,1,ao)
def kit(a,b=None,q=0,ao=1.):return wrap(a,b or a,q,2,ao)
def solid(ink,a=1.,rough=.7,k=0):return (0.,0.,0.,0.,0,k,byte(a),byte(rough),*rgb(ink))
def pair(a,b,i):return (BONES.index(a),BONES.index(b),byte(i))
def fixed(a):return pair(a,a,0)
def armAt(d,y,x):
    q='r' if d>0 else 'l'
    if y<1210:return pair(q+'fore',q+'arm',s(1012,1176,y))
    return pair(q+'arm','chest',s(1302,1490,y)*(1.-s(144,262,abs(x)))*.928)
def legAt(d,y):
    q='r' if d>0 else 'l'
    if y<738:return pair(q+'shin',q+'thigh',s(435,602,y))
    return pair(q+'thigh','hips',s(807,976,y)*.886)
def trunk(y):return pair('hips','chest',s(930,1124,y))
def shape(p,bone,name):
    x,y,z=p;d=-1 if x<0 else 1;a=abs(x);key=BONES[bone[0]];h=key[1:]
    if key=='head':return (0,0,0)
    if key=='pack':return (-x*.065,-(y-1281)*.031,-(z-140)*.061) if name=='Frame' else (0,0,0)
    f=h in ('arm','fore','hand','fingers')
    if name=='Frame':
        if f:
            x0=d*L(269,217,s(1100,1435,y))
            r=L(.915,.842,s(788,1411,y))
            return (-(x-x0)*(1.-r)-d*L(11,21,s(800,1445,y)),0,-z*.064)
        if y<921:
            return (-(x-d*105)*L(.042,.092,s(121,405,y)),0.,-z*.053)
        upper=s(945,1301,y)*s(1530,1406,y)
        waist=bell(y-1063.,97.)
        taper=.008+.095*upper+.093*waist
        drape=-15*tent(abs(x)-77,y-1259,66,88)*s(-25,-114,z)+7.*upper
        return (-x*taper,(y-1389)*-.026*upper,-z*(.102*waist+.047*upper)+drape)
    if f:
        return ((x-d*258)*.052+3.2*d,0,z*.046)
    if y<937:return ((x-106*d)*s(206,721,y)*.054,0,z*.044)
    return (x*(.079*bell(y-1099,181)+.041*bell(y-1366,91)),0,z*.083*bell(y-1175,178)-13*tent(x,y-1088,160,123)*s(0,-120,z))

from outerwear import Outerwear
class Pattern(Shell,Outerwear):
    def __init__(self,detail,coat=0):
        self.coat=coat
        super().__init__('高原行装' if detail else '远景衣装')
        self.detail=detail
        self.rng=random.Random(318041)
        self.part='Jacket'
        self.jacket()
        self.section('Sleeves')
        for d in [-1,1]:self.sleeve(d)
        self.section('Gloves')
        for d in [-1,1]:self.glove(d)
        self.section('Trousers')
        self.trousers()
        self.section('Boots')
        for d in [-1,1]:self.boot(d)
        self.section('Rucksack')
        self.pack()
        self.section('Webbing')
        for d in [-1,1]:self.harness(d)
        self.sternum()
        self.hats()
        self.extras()
        print('Costume',self.detail,len(self.xyz),'vertices;',len(self.polygons),'quads',flush=True)
    def section(self,name):
        self.part=name;super().section(name)
    def point(self,p,paint,bone):
        if callable(bone):bone=bone(p)
        if isinstance(bone,str):bone=fixed(bone)
        if isinstance(paint,int):paint=solid(paint)
        v=self.add(p,paint+bone)
        return v
    def sew(self,centers,radii,ink,bone,around=7,wide=None,tall=None,up=(1,0,0),twist=0,roundness=1.,closed=False):
        # Rotation minimizing sweep. Cross-sections are round or lenticular.
        q=[V(a) for a in centers]
        m=len(q);n=around if self.detail else max(4,around//2)
        axis=V(up);first=len(self.xyz)
        for i,p in enumerate(q):
            if closed:delta=q[(i+1)%m]-q[i-1]
            else:delta=q[min(i+1,m-1)]-q[max(0,i-1)]
            if delta.length<.0001:delta=V((0,1,0))
            delta.normalize();u=axis-delta*axis.dot(delta)
            if u.length<.002:u=delta.orthogonal()
            axis=u.normalized();z=delta.cross(axis).normalized()
            w=radii[i] if type(radii) in (list,tuple) else radii
            rw=wide[i] if type(wide) in (list,tuple) else wide or w
            rh=tall[i] if type(tall) in (list,tuple) else tall or w
            basis=len(self.xyz)
            for j in range(n):
                a=tau*j/n
                ca=power(cos(a),roundness)*rw;sa=power(sin(a),roundness)*rh
                rot=twist*(i/(m-1)-.5)
                v=p+axis*(ca*cos(rot)-sa*sin(rot))+z*(ca*sin(rot)+sa*cos(rot))
                sh=ink if not callable(ink) else ink(i/(m-1),j/n,v)
                self.point(v,sh,bone)
            if i:self.row(basis-n,basis,n,True,True)
        if closed:self.row(basis,first,n,True,True)
    def trim(self,points,r,ink,bone,steps=14,n=6,**kw):
        p=list(map(V,points));m=steps if self.detail else max(3,steps//2)
        path=[cubic(p,i/m) for i in range(m+1)]
        self.sew(path,r,ink,bone,n,**kw)
    def block(self,c,size,paint,bone,ex=.39,rx=0,ry=0,rz=0):
        # Rounded hardware with chamfered edges and individual orientation.
        from mathutils import Euler
        R=Euler((rx,ry,rz),'YXZ').to_matrix()
        def vertex(a,v):
            t=a*tau;u=(v-.5)*pi
            r=power(cos(u),ex)
            pt=V((size[0]*r*power(sin(t),ex),size[1]*power(sin(u),ex),-size[2]*r*power(cos(t),ex)))
            self.point(V(c)+R@pt*.5,paint,bone)
        self.plane(7 if self.detail else 5,12 if self.detail else 8,vertex)
    def tubeRow(self,y,x,z,rx,rz,a,e=.98):
        return x+rx*power(sin(a),e),y,z-rz*power(cos(a),e)

    # PATTERN PANELS
    jacketRibs=[
      (891,183,137,146,6),(899,187,139,146,6),(913,187,138,146,7),
      (936,185,134,134,8),(957,184,132,139,8),(979,174,133,133,5),
      (1004,178,130,129,5),(1037,169,126,124,3),(1105,164,119,117,2),
      (1171,173,124,119,-2),(1234,184,131,118,-3),(1301,198,137,124,-5),
      (1344,207,131,125,-6),(1382,212,120,118,-5),(1416,205,106,111,-2),
      (1431,189,102,104,-2),(1455,143,94,98,-2),(1466,98,87,91,0),
      (1479,83,79,78,2),(1491,76,76,75,2)]
    faceUv=[(890,559,135),(957,509,132),(1066,425,117),(1161,346,113),
            (1268,247,125),(1341,185,136),(1402,129,145),(1424,114,136),
            (1447,100,94),(1466,91,67),(1491,76,49)]
    def surface(self,y,a,relief=0):
        w,f,r,c=hcurve(self.jacketRibs,y);u=sin(a);b=cos(a);side=abs(u)
        fwd=s(-.24,.23,b)
        t=power(u,.885)
        # Load wrinkles follow the flank and converge near the cinched waist.
        rip=1.43*sin(10*a+.017*y)+.821*sin(18*a-.051*y)
        F=0
        for line,amp,width,tilt,phase in [(943,5.4,9.,19,.61),(991,6.41,9.,-21,1.7),(1048,5.5,10,27,2.4),(1118,3.63,9,31,1.76),(1179,3.95,12,23,-.84),(1327,3.9,15,29,2.19)]:
            q=y-line-tilt*sin(3*a+phase)-6.*sin(7*a+phase)
            F+=amp*(bell(q,width)-.697*bell(q-10.,width*.84))*(.397+.627*side)
        R=(rip+F-2.89*bell(side-.798,.049)*s(1340,1151,y))*s(1481,1409,y)*s(897,929,y)
        R*=.25+.75*s(.01,.29,side)
        R+=relief+self.lofting(y,a)
        # A recessed armhole lets the deltoid move within the sleeve.
        inward=17*tent(side-.99,y-1329,.123,86)
        x=t*(w+R-inward)
        z=c-power(b,.899)*(L(r,f,fwd)+R)
        z+=3.84*bell(x,11)*fwd
        Y=y+s(1136,926,y)*(4.7*sin(3.*a)+2.21*sin(7.*a+.61))
        Y+=s(1404,1471,y)*(-7.14*b+.83*sin(6*a))
        return x,Y,z
    def fabric(self,y,a):
        if self.coat:return self.panel(y,a)
        u=sin(a);b=cos(a);y0,width=hcurve(self.faceUv,y)
        U=power(u,.927)
        x=315+width*U
        rearY=clip(y0+6.+5.9*s(1333,1422,y),97,558)
        q=s(-.245,.24,-b)
        occ=1.-.176*bell(abs(u)-.94,.218)-.085*bell(y-907,12)-.156*s(1419,1477,y)
        return shell((x,y0),(940-U*width*.956,rearY),q,occ)
    def jacket(self):
        self.section('Jacket')
        def jacket(a,t):
            a=a*tau;y=L(891,1491,t)
            self.point(self.surface(y,a),self.fabric(y,a),trunk(y))
        self.plane(83 if self.detail else 23,62 if self.detail else 23,jacket)
        if self.coat:
            self.upper()
            return
        # Reinforced lower lip, tonal double top-stitch, curved shoulder seams.
        for y in ([898,910] if self.detail else [899]):
            n=61 if self.detail else 24
            self.sew([self.surface(y,i*tau/n,1.2) for i in range(n)],1.58,solid(0x582d1e,.777,.841,4),'hips',5,closed=True,up=(0,1,0))
        self.section('Hood')
        self.hood()
        self.section('Collar')
        self.collar()
        self.section('Hardware')
        self.hardware()
    def hood(self):
        # Fallen hood on the upper back. The crest dips in its centre and
        # turns into the two reinforced tabs either side of the standing collar.
        rings=[(0,24,6,112,1327),(.13,98,29,118,1361),(.281,127,36,112,1381),
               (.352,132,32,117,1390),(.503,148,49,105,1419),(.621,154,41,103,1429),
               (.719,152,52,91,1445),(.881,137,53,74,1467),(1,56,5,51,1473)]
        def hood(a,t):
            angle=a*tau;u=sin(angle);b=cos(angle)
            w,h,z,y=hcurve(rings,t)
            x=w*power(u,.914)
            q=4.*sin(9*a*tau+11*t)+2.1*sin(16*a*tau-t*5.14)
            f=(.31+.69*sin(t*pi))*(6.9*sin(a*tau*3.+t*9.6)+.653*q)
            y+=11*u*u+f
            z-=power(b,.867)*(h+q)+abs(u)**2.14*13
            self.point((x,y,z),shell((940-x*.74,clip(148-(y-1348)*.681,52,141)),(1063-x*.62,777),s(-.22,.64,b),.913),'chest')
        self.plane(24 if self.detail else 10,52 if self.detail else 20,hood)
    def neck(self,t,a):
        # Fabric rolls over a dark bound edge then returns down the inside.
        ribs=[(0,100,97,5,1445),(.18,98,92,4,1468),(.39,92,88,3,1502),
             (.58,91,89,3,1525),(.674,94,89,3,1539),(.727,91,86,3,1541),
             (.76,86,82,3,1536),(.862,81,77,3,1513),(1,71,69,1,1463)]
        w,r,c,y=hcurve(ribs,t);b=cos(a);u=sin(a)
        h=s(.01,.576,t)*(1-s(.841,.993,t))
        y+=(-10.7*b-6.1*bell(u,.29)*s(.4,.889,b)+1.65*sin(4*a+.934)+1.433*sin(7.*a))*h
        w+=3.01*math.sin(7*a-3*t)+1.79*sin(11*a+9.14*t)
        r+=2.11*sin(9*a-6.17*t)+1.81*sin(13*a+7.04*t)
        z=c-r*power(b,.957)-4.7*h
        return (w-5.2*h)*power(u,.934),y,z
    def collar(self):
        def collar(a,t):
            b=cos(a*tau);u=sin(a*tau);p=self.neck(t,a*tau)
            if t<.717:
                tex=shell((942+136*power(u,.922),clip(843-231*t-12.81*u*u,691,845)),
                    (941-57*u,18+54*(1-t)),s(-.14,.13,-b),.81+.157*t)
            else:tex=kit((565+55.*u,160+t*38),ao=.54+.296*s(.942,.727,t))
            self.point(p,tex,'chest')
        self.plane(29 if self.detail else 13,60 if self.detail else 22,collar)
        if self.detail:
            for t,ink,w in [(.694,0x61351e,1.36),(.72,0x251d19,1.04),(.597,0x733b22,.74)]:
                line=[self.neck(t,i*tau/72) for i in range(72)]
                self.sew(line,w,solid(ink,.871,.854,4 if t!=.72 else 0),'chest',5,up=(0,1,0),closed=True)
        # Fleece below the collar occludes its bottom and hides no part of
        # the sculpted jaw. The top is a sloping hollow annulus.
        def fleece(q,t):
            a=q*tau;b=cos(a)
            w=L(81,46,t)
            self.point((sin(a)*w,1509.4-13.65*t-10.8*b,-cos(a)*(w-3)+3),kit((610+64*sin(a),602+53*t),ao=.32),'chest')
        self.plane(4,35 if self.detail else 16,fleece)
    def hardware(self):
        # Main water-resistant zipper and the standing collar slider.
        main=[self.surface(900+553*i/34,0,5.1) for i in range(35)]
        main.extend([self.neck(t,0) for t in (.088,.16,.28,.364,.431,.56,.69)])
        def path(ofs,pad):
            return [(ofs,y,z-pad) for _,y,z in main]
        skin=lambda p:trunk(p.y)
        self.sew(path(0,2.8),2,BLACK,skin,8,wide=4.2,tall=1.5,roundness=.422)
        for d in (-1,1):
            self.sew(path(d*5.2,1.55),1.21,solid(0x69341c,.888,.697,4),skin,5)
        if self.detail:
            for j,(x,y,z) in enumerate(main):
                if j%2==1 and y>954:
                    self.block((0,y,z-4.15),(6.73,1.9,1.21),solid(0x524c49,.59,.47),trunk(y))
            for d in (-1,1):
                a=d*.413
                p=V(self.surface(1363,a,6))
                self.block(p,(10,11,6),0x16171a,'chest',ry=-a)
                self.trim([p,p+V((-d,1,-5)),p+V((-2*d,-18,-10)),p+V((-d*2.5,-31,-14))],1.8,0x181918,'chest',9,7)
                self.block(p+V((-d*2,-28,-12)),(7,13,3),SLATE,'chest',rx=.23)
        for y,z in [(1506,-98),(1516,-98)]:
            self.block((0,y,z),(10,9,5),solid(0x484544,1,.29),'chest')
        self.trim([(0,1516,-99),(0,1513,-102),(0,1504,-106),(2,1486,-110)],1.65,0x191a18,'chest',9)
        self.block((2,1477,-111),(6.98,21.65,4.1),0x202325,'chest',rz=.076)
        self.block((2,1468,-111),(6.96,3,4.14),OCHRE,'chest')
    def sleeve(self,d):
        ribs=[(788,46,49,270,-14),(812,48,55,271,-14),(826,53,54,271,-14),(852,55,57,270,-11),
              (873,52,57,269,-9),(913,59,62,267,-1),(1001,63,68,264,7),(1031,59,69,263,14),
              (1057,69,76,259,19),(1091,64,77,256,22),(1111,66,74,251,20),
              (1134,71,73,250,13),(1187,69,71,246,4),(1267,73,78,231,-3),
              (1353,75,84,214,-1),(1383,71,81,208,-1),(1408,64,74,200,-2),
              (1431,52,64,187,0),(1447,38,51,169,-3),(1465,11,23,139,-4)]
        def arm(v,u):
            a=v*tau;b=cos(a);side=sin(a)
            y=788+u*670.
            rx,rz,x,z=hcurve(ribs,y)
            fold=.71*sin(y*.025+a*7.)+1.31*sin(6.*a+y*.031)
            for c,w,k,n in [(844,8,4,16),(899,10,3.81,10),(962,8,3.13,13),(1021,11,4.11,-23),
                                 (1058,9,4.67,15),(1097,12,6,-17),(1138,8,4.34,-21),(1204,9,3,25),(1307,10,2.6,-21)]:
                j=y-c-n*sin(a*2.+c*.012)-4.6*sin(5.*a+c*.031)
                fold+=k*(bell(j,w)-.66*bell(j-11,w))
            fold*=s(809,834,y)*s(1449,1401,y)
            fold-=2.27*bell(side-.994,.04)
            if self.coat:
                dye,puff=self.sleeveWeave(y,a,d)
                fold+=puff
            fold+=s(1234,1378,y)*s(1456,1404,y)*(2.16*sin(a*6+y*.043)+2.56*sin(4*a-y*.051))
            p=((x+side*(rx+fold))*d,y+s(1321,1459,y)*(-3.2+6.41*b),z-b*(rz+fold))
            # Outer sleeve on the left carries the dark shoulder pocket.
            pic=hcurve([(795,1210,343,29),(853,1161,338,31),(904,1104,325,34),
                      (995,1021,298,40),(1091,947,283,43),(1164,899,287,46),(1231,850,295,46),
                      (1291,801,299,47),(1367,748,305,45),(1419,714,310,33),(1458,699,307,11)],y)
            yy,x0,r=pic
            front=x0+power(b,.91)*r
            fY=hcurve([(788,558,515,25),(859,493,515,28),(1090,342,498,34),(1320,202,487,27),
                      (1379,154,475,18),(1443,123,465,9),(1458,121,455,7)],y)
            yy2,x2,w2=fY
            base=(x2+side*w2,yy2)
            if d<0:base=(625-base[0],base[1])
            if d<0 and 766<yy<834 and side>.45:front-=7.19
            view=s(-.843,.152,side)
            if y>1340:
                yy=max(719,yy)-1.65*b
                yy=yy+5.41*sin(a*2.)*s(1364,1429,y)
                front+=6.*sin(a)*s(1361,1421,y)
                view=L(view,.928,s(1348,1420,y))
            ao=.978-.298*s(.16,-.93,side)-.131*bell(y-803,13)
            self.point(p,dye if self.coat else shell(base,(front,yy),view,ao),armAt(d,p[1],p[0]))
        row0=len(self.xyz)
        self.plane(67 if self.detail else 23,35 if self.detail else 15,arm,True,d<0)
        if self.detail and not self.coat:
            for side0 in [-1,1]:
                line=[]
                for row in range(45,66):
                    base=row0+row*35
                    f=L(-.31,-.087,s(47,64,row)) if side0>0 else pi+.31
                    idx=f*35/tau
                    from math import floor
                    j=floor(idx);v=idx-j
                    p=V(self.xyz[base+j%35]).lerp(V(self.xyz[base+(j+1)%35]),v)
                    p.z-=1.03*side0
                    line.append(p)
                self.sew(line,1.28,solid(0x642f1c,.951,.731,4),lambda p:armAt(d,p.y,p.x),5)
        bone=('r' if d>0 else 'l')+'fore'
        def cuff(q,t):
            a=q*tau;b=cos(a);u=sin(a)
            w=49+1.72*sin(pi*t)
            self.point((d*270+u*(w-3.4),785+30*t,-14.-b*(w+1.4)),kit((559+44*u,133+23*t),ao=.69),'rfore' if d>0 else 'lfore')
        self.plane(6,27 if self.detail else 13,cuff)
        self.block((d*315,803,-25),(10,20,41),SLATE,bone,ry=d*.293)
        if self.detail and not self.coat:
            self.block((d*323,804,-24),(1.3,10,17),0x222527,bone,ry=d*.293)
            # Reflective embroidered mountain line, separate from the patch.
            p=[(d*299,1284,12),(d*299,1297,1),(d*299,1286,-6),(d*299,1293,-11),(d*299,1285,-19)]
            self.block((d*296,1289,-3),(11,30,49),0x26292a,('r' if d>0 else 'l')+'arm',.42,rz=d*.161)
            self.sew([(x+3*d,y,z) for x,y,z in p],1.07,0xb0ab92,('r' if d>0 else 'l')+'arm',6)
    def glove(self,d):
        b='r' if d>0 else 'l';hand=b+'hand'
        sy=pair(b+'fore',hand,.691)
        # Radial side, thenar pad and functional thumb set in opposition.
        palm=[(703,262,10,29,-18),(712,264,17,38,-18),(731,267,22,43,-18),
              (752,269,23,41,-17),(777,272,21,36,-15),(793,273,24,36,-13),
              (804,273,25,39,-12)]
        def make(u,t):
            a=u*tau;y=L(703,804,t)
            x,w,r,z=hcurve(palm,y)
            q=self.tubeRow(y,x*d,z,w,r,a,.841)
            k=pair(hand,b+'fore',s(777,798,y))
            self.point(q,kit((611+sin(a)*32,877-t*58),ao=.572+.367*t),k)
        self.plane(15 if self.detail else 6,20 if self.detail else 10,make)
        self.trim([(d*261,769,-26),(d*256,754,-49),(d*243,737,-60),(d*233,728,-63),
                   (d*228,719,-61),(d*227,716,-58),(d*229,712,-56)],10.83,0x2c2926,hand,11,10)
        self.block((d*251,747,-49),(26,41,27),0x3c3530,hand,.697,rx=.34,rz=-d*.56)
        digit=fixed(b+'fingers')
        for k in range(4):
            z=-48+20.5*k;x=267+(2.2 if k in (1,2) else -1.)
            l=(72.8,80.7,76.,62.)[k]
            A=(d*x,728,z);B=(d*(x-2.31),721-l*.32,z-2.)
            C=(d*(x-12.37),721-l*.67,z+1.65);D=(d*(x-26.21),722-l*.84,z+3.)
            p=list(map(V,[A,B,C,D]));m=11 if self.detail else 6
            path=[cubic(p,t/(m-1)) for t in range(m)]
            radius=[10.13*(1.-.11*t/(m-1))*s(m-.89,m-2.66,t) for t in range(m)]
            self.sew(path,radius,0x232220,digit,10,roundness=.844)
            if self.detail:
                for a in (.34,.662):
                    q=cubic(p,a)
                    self.block(q,(21.1,5,19.66),0x161a1c,digit,.678,rz=-d*a*.56)
                self.block((d*(x+8.),724,z),(10.,21.,17.),0x212727,hand,.741)
                self.trim([(d*(x+6.),730,z),(d*289,748,z*.92),(d*291,768,z*.73-3.)],.81,0x57493c,hand,5,4)
        if d<0:
            self.sew([(d*273,770,-16),(d*273,789,-16)],32,BLACK,hand,20,wide=30,tall=40)
            self.block((d*304,780,-17),(14,37,41),0x353738,hand,.77)
            self.block((d*310,780,-17),(5,32,31),solid(0x102422,.891,.265,3),hand,.862)
            for i in range(4):
                a=i*pi*.5
                self.block((d*313,780+11*sin(a),-17+11*cos(a)),(1.83,2,1.79),0xeee0c5,hand)
    def trousers(self):
        hips=[(785,29,61,24),(801,123,88,13),(848,152,107,13),(907,156,111,8),(935,149,109,8),(964,155,119,2),(994,143,110,0)]
        def seat(a,t):
            b=cos(a*tau);u=sin(a*tau)
            y=L(785,994,t);w,r,z=hcurve(hips,y)
            p=self.tubeRow(y,0,z,w,r,a*tau,.816)
            tex=kit((196+135*u,clip(348-298*t,58,285)),(573-133*u,clip(317-279*t,76,294)),s(.15,-.273,b),.718)
            self.point(p,tex,'hips')
        self.plane(13 if self.detail else 6,32 if self.detail else 16,seat)
        ribs=[(144,57,63,107,6),(162,61,64,107,6),(189,62,64,107,6),(211,57,61,107,4),
              (235,59,63,107,4),(297,60,68,107,5),(354,63,73,107,6),(416,68,79,106,5),
              (450,63,74,106,1),(474,66,78,106,-3),(501,68,81,106,-8),
              (531,71,81,106,-8),(552,71,79,106,-3),(579,70,82,105,0),
              (648,77,89,101,1),(751,85,99,94,1),(817,88,112,89,7),(865,87,106,83,7),
              (913,72,101,76,6),(969,64,97,73,5)]
        pic=[(144,1199,80,305,40),(194,1134,82,302,41),(238,1069,82,302,44),
             (331,945,88,298,56),(410,832,90,291,60),(494,688,94,285,62),
             (563,559,97,280,59),(669,448,98,281,71),(792,301,98,285,77),
             (856,226,109,279,79),(971,60,115,276,69)]
        for d in [-1,1]:
            def leg(v,u):
                a=v*tau;c=cos(a);b=sin(a)
                y=L(144,969,u)
                rx,rz,x,z=hcurve(ribs,y)
                folds=1.395*sin(9*a+y*.024)+1.537*cos(7*a-y*.035)
                for pos,am,t,rad in [(179,4,16,8),(217,3.11,-11,7.9),(278,3,28,9),(412,3.42,-21,11),
                                      (463,5.5,18,9),(491,6,-16,8),(551,4.9,24,9.4),(583,5.29,19,8.2),(737,3,25,12),(787,4,-19,8)]:
                    f=y-pos-t*sin(a+pos*.023)-6.68*cos(a*3+y*.008)
                    folds+=am*(bell(f,rad)-.719*bell(f-11,rad*.84))
                folds*=s(148,179,y)*s(913,819,y)
                folds+=5.76*tent(y-519,1-c,37,.224)
                off=x+(rx+folds)*power(b,.916)
                point=(off*d,y+4*s(261,151,y)*cos(3*a+.618),z-power(c,.91)*(rz+folds))
                ty,l,r,w=hcurve(pic,y)
                fx=l if d<0 else r
                bk=L(467 if d>0 else 667,477 if d>0 else 653,s(290,781,y))
                tex=kit((fx+w*b*d,ty),(bk-w*d*b*.93,ty),s(.244,-.339,c),
                  .951-.19*s(-.41,-1,b)*s(672,814,y)-.136*s(776,924,y))
                self.point(point,tex,legAt(d,y))
            self.plane(77 if self.detail else 26,32 if self.detail else 14,leg,True,d<0)
            if self.detail:
                for sign in [-1,1]:
                    seam=[]
                    for line in range(36):
                        y=151+line*18.6;rx,rz,x,z=hcurve(ribs,y)
                        seam.append((d*(x+sign*rx),y,z+4))
                    self.sew(seam,.861,0x35363b,lambda p:legAt(d,p.y),4)
                self.block((162*d,670,-74),(8.73,28.9,7.21),0x191a1b,('l' if d<0 else 'r')+'thigh',rx=-.19,ry=-d*.59,rz=-.24*d)
    def boot(self,d):
        b=('r' if d==1 else 'l')+'boot'
        x0=d*106
        # Leather upper wraps over the toes and closes around the ankle.
        tiers=[(28,60,-198,83),(42,64,-199,84),(56,65,-197,83),(69,63,-193,81),
            (82,61,-180,79),(91,59,-151,76),(104,57,-123,74),(128,56,-97,73),
            (151,54,-71,73),(173,53,-53,71),(196,54,-47,69),(203,49,-42,58)]
        def shoe(u,v):
            a=u*tau;y=L(28,203,v);w,fr,bk=hcurve(tiers,y)
            c=cos(a);s0=sin(a);z=L(fr,bk,.5-.5*power(c,.657))
            toe=s(68,-166,z)
            x=x0+(w*(.838+.18*toe)+1.1*sin(6*a+v))*power(s0,.81)-5*d*toe
            ty=clip(369-y*1.704,54,346)
            tx=clip(900-z*1.568,791,1206)
            if y>103:tx=min(tx,1058-(y-103)*.9)
            if y>169:ty=max(ty,118.-.37*(tx-818))
            if z<-103:ty=max(ty,244.+.23*(-z-177))
            self.point((x,y+4*s(-122,-198,z),z),kit((tx,ty),ao=.88+.101*toe),b)
        self.plane(20 if self.detail else 10,36 if self.detail else 16,shoe)
        def sole(u,v):
            a=u*tau;z=-56-144*power(cos(a),.729)
            x=x0+65.78*power(sin(a),.77)*(.867+.133*s(36,-93,z))-5*d*s(60,-155,z)
            q=7.4*bell(z+2,38)+11.6*s(-141,-198,z)
            k=1.-.05*bell(v-.62,.179)
            self.point((x0+(x-x0)*k,11+31.2*v+q,z),kit((clip(900-z*1.58,782,1221),368-42*v)),b)
        self.plane(7 if self.detail else 4,32 if self.detail else 13,sole)
        self.block((x0,17,-51),(108,25,243),BLACK,b,.42)
        if self.detail:
            for i in range(10):
                z=-169+25*i
                if -20<z<19:continue
                y=9.1+7.1*s(-139,-176,z)
                for sign in (-1,1):
                    self.block((x0+28*sign,y,z),(55,17.7,18),0x211e1d,b,.412,ry=sign*.22)
            path=[(-129,101,30),(-109,113,33.7),(-91,126,34),(-76,139,32.5),(-63,155,31),(-57,169,33)]
            for i,(z,y,w) in enumerate(path):
                for e in [-1,1]:
                    self.block((x0+w*e,y,z),(11.,10.,10.),solid(0x78655a,.812,.37),b,.76)
                    if i:
                        zp,yp,wp=path[i-1]
                        self.trim([(x0-e*wp,yp,zp),(x0,(yp+y)*.5+5.1,(zp+z)*.5-6.3),(x0+e*w,y,z)],
                                2.74,0x39281c,b,6,5)
    def pack(self):
        # Slim expedition pack with a water resistant lid, gusset, map pouch,
        # three compression straps and a shock cord under the front flap.
        ribs=[(949,83,74,190),(963,146,93,193),(978,164,98,194),
              (1018,168,101,197),(1091,166,100,194),(1191,161,107,193),
              (1303,155,104,192),(1365,153,101,194),(1387,157,108,193),
              (1428,164,111,190),(1461,148,108,186),(1483,129,95,186),(1492,98,78,188),(1496,1,2,192)]
        def packSurface(a,y,pad=0.):
            c=cos(a);u=sin(a)
            w,r,z=hcurve(ribs,y)
            slip=1.631*sin(a*4.+y*.019)+1.79*cos(10.*a+y*.021)+.98*sin(14*a+y*.076)
            return (power(u,.547)*(w+slip+pad),y+2.5*sin(a*3+y*.011),z-power(c,.563)*(r+slip+pad))
        def main(u,v):
            a=u*tau;y=L(949.,1496.,v)
            p=packSurface(a,y)
            yy=clip(1221.-(y-948.)*1.506,423,1214)
            W=hcurve([(419,91),(441,112),(539,168),(711,179),(878,191),(1092,184),(1200,156)],yy)[0]
            self.point(p,kit((1003-power(sin(a),.693)*W*(.78+.215*s(456,537,yy)),yy+8.4*(1.+cos(a))),(963+p[0]*.739,461+(p[2]-154)*.515),q=s(1415,1491,y),ao=.957-.24*s(-.83,.46,cos(a))), 'pack')
        self.plane(38 if self.detail else 16,48 if self.detail else 16,main)
        for d in (-1,1):
            # Expanding side pocket with a stitched storm cord.
            def pocket(a,v):
                a=a*tau;y=1039+190*v
                x=152+sin(a)*(41.6+4.31*sin(a*5-v*10))*s(-.23,.11,v)
                z=191-cos(a)*(79+3.56*sin(v*16))
                tx=823-38.*sin(a) if d>0 else 1188+34*sin(a)
                self.point((x*d,y,z),kit((tx,1069.-v*249.-3*sin(a))), 'pack')
            self.plane(20 if self.detail else 7,22 if self.detail else 10,pocket,True,d<0)
            for y in [1035,1186,1341]:
                z=202 if y!=1341 else 191;x=192 if y==1186 else 167
                self.block((d*x,y,z),(12,25,148),0x262527,'pack')
                self.block((d*(x+5),y,z+10),(17,32,49),BLACK,'pack')
                if self.detail:self.block((d*(x+14),y,z+8),(4,13,18),STONE,'pack')
            for y in (1136,1354):
                z=293 if y<1180 else 278;x=89*d
                self.trim([(x,y,z),(x+2*d,y-12,z+6),(x+9*d,y-28,z+4),(x+12*d,y-31,z+2)],1.813,COPPER,'pack',9)
            if self.detail:
                self.sew([packSurface(a*d,1382+7.2*cos(a*2),2.12) for a in [1.+j*.081 for j in range(27)]],2.3,0x242325,'pack')
        self.block((0,1350,302),(32,48,18),0x282729,'pack')
        self.block((0,1354,311),(22,26,6),0x17171a,'pack')
        if self.detail:
            for d in (-1,1):
                self.trim([(d*67,1240,295),(-d*53,1182,305),(d*54,1123,304),(-d*52,1062,300)],1.641,BLACK,'pack',23,5)
    def strapCurve(self,d):
        line=[]
        for y in [978,1059,1131,1231,1291,1339,1375,1414]:
            x=hcurve([(968,132),(1101,109),(1271,95),(1361,102),(1414,112)],y)[0]
            w=hcurve(self.jacketRibs,y)[0]
            a=math.asin(clip((x/w)**(1/.885)))
            px,Y,z=self.surface(y,a)
            line.append((d*(px+4.33),Y,z-8.42))
        w=[0,9,13][self.coat];h=[0,-4,-3][self.coat]
        line.extend([((118+w)*d,1437,-87-w*.71),((124+w)*d,1453+h,-54-w*.47),((131+w)*d,1463+h,-21),((134+w)*d,1465+h,11),
                     ((135+w)*d,1463+h,55),((128+w)*d,1453+h,92),(116*d,1434,126),(98*d,1408,170)])
        return list(map(V,line))
    def harness(self,d):
        # Slight concavity in both transverse directions, rather than a
        # floating plane. Interpolate through measured pressure points.
        path=self.strapCurve(d)
        N=49 if self.detail else 19
        centers=[cubic(path,i/(N-1)) for i in range(N)]
        up=V((1,0,0));axes=[]
        for i,c in enumerate(centers):
            t=(centers[min(N-1,i+1)]-centers[max(0,i-1)]).normalized()
            n=t.cross(up).normalized();axis=n.cross(t).normalized()
            axis=(axis+V((0.,-.187*d,0))*s(1383,1451,c.y)).normalized()
            n=t.cross(axis).normalized()
            axes.append((axis,n))
        def point(i,t,v):
            center=centers[i];x,y,z=center;a,b=axes[i]
            width=13+14*s(1040,1215,y)+3.8*s(1389,1461,y)
            p=center+t*a*width+b*(v-3.17*t*t)
            if z<0:p.z+=8.01*d*t*s(1468,1394,y)
            if z<0 and y<1430:p.z-=.934*bell(y-1283,64)*cos(t*6.)
            return p
        def pad(q,v):
            i=round(v*(N-1));a=q*tau
            t=power(cos(a),.526);h=power(sin(a),.571)
            P=point(i,t,11.12*h);shade=.689+.297*s(-.75,.111,h)
            self.point(P,kit((1012+21.*t,811-v*173),ao=shade),trunk(P.y))
        self.plane(N,15 if self.detail else 8,pad,True,True)
        for side in (-1,1):
            self.sew([point(i,side*.913,7.1) for i in range(N)],1.94,MOSS,lambda p:trunk(p.y),5)
        if self.detail:
            for side in (-1,1):
                self.sew([point(i,side*.799,10.68) for i in range(N)],.73,0x81735c,lambda p:trunk(p.y),4)
            self.sew([point(i,0.,11.6) for i in range(22)],1.34,0x262524,lambda p:trunk(p.y),7,wide=9.43,tall=1.74,roundness=.467)
        p=point(round(.174*(N-1)),0.,14.13)
        self.block(p,(40,36,14),0x1c1f21,'chest',ry=-d*.34)
        self.block(p+V((d*2,1,-7)),(26,21,8),0x35393a,'chest',ry=-d*.34)
        if self.detail:
            self.block(p+V((d*3.,.1,-12)),(22,8,3),0x141718,'chest',ry=-d*.34)
            path=[p+V((d*5,-9,-9)),p+V((d*3,-41,-5)),p+V((-d*3,-92,-1)),p+V((-d*12,-120,6))]
            self.trim(path,1.2,0x272829,'chest',10,7,wide=9.,tall=1.63,roundness=.43)
            self.block(path[-1],(18.47,6.2,3.25),0xb1743c,'chest',ry=-d*.32)
            connector=V(path[0]);connector.x+=19*d;connector.z+=9
            self.trim([connector,(d*169,1058,-65),(d*189,1036,-9),(d*184,1031,66),(d*153,1033,153)],3.74,0x202728,lambda p:trunk(p.y),16,8,wide=14.5,tall=2.8,up=(0,1,0),roundness=.385)
    def sternum(self):
        ps=[(-111,1273,-137),(-73,1272,-145),(-37,1271,-153),(22,1272,-157),(72,1273,-149),(109,1275,-136)]
        ps=[(x,y,z-[2,13,10][self.coat]) for x,y,z in ps]
        self.trim(ps,11,0x252729,'chest',14,9,wide=11.1,tall=3.76,up=(0,1,0),roundness=.463)
        self.block((15,1273,-157-[2,13,10][self.coat]),(59,33,13),0x282a29,'chest')
        self.block((18,1273,-165-[2,13,10][self.coat]),(26,23,8),0x181918,'chest')
        self.block((16,1274,-169-[2,13,10][self.coat]),(11,8,6),COPPER,'chest')
    def hats(self):
        self.section('Cap')
        # Six-panel cap, inset piping, curved brim and a brow seam.
        def crown(a,t):
            u=sin(a);b=cos(a)
            q=(.016+.981*t)*pi*.5;w=85.13*cos(q)**.722
            r=117*cos(q)**.761
            return u*w,1683+104*sin(q)+7.77*b,-11-b*r
        self.plane(15 if self.detail else 8,44 if self.detail else 16,
            lambda u,t:self.point(crown(u*tau,t),kit((1073+38*sin(u*tau),724+68*t),ao=.914),'head'))
        def brim(u,t):
            x=u*2-1
            Y=1679+16.3*(1-x*x)-9.1*t
            z=-37-61*(1-x*x)-81*t*(1-x*x)**.478
            self.point((x*81,Y,z),kit((1073+x*35,725+43*t),ao=.69),'head')
        self.plane(9 if self.detail else 4,35 if self.detail else 16,brim,False)
        self.sew([crown(i*tau/48,.023) for i in range(48)],4.35,0x252628,'head',7,closed=True,up=(0,1,0))
        self.sew([(x*81,1679+16.3*(1-x*x)-9.1,-37-61*(1-x*x)-81*(1-x*x)**.478) for x in [i/21-1 for i in range(43)]],1.97,0x292a29,'head',7,up=(0,1,0))
        if self.detail:
            for j in range(6):
                self.sew([crown((j+.5)*pi/3,i/11) for i in range(12)],.88,0x383b3b,'head',4)
        self.block((0,1787,-11),(14,7,14),0x262b2b,'head',.766)
        self.trim([(-23,1716,-124),(-8,1727,-123),(3,1720,-129),(12,1724,-125),(21,1716,-124)],1.35,OCHRE,'head',12)
        self.section('Goggles')
        for d in (-1,1):
            def oval(a,r):
                y=-sin(a);x=cos(a)
                return d*(35.71+28.9*r*x),1660+18.43*r*power(y,.882)+2*x,-118+12.63*r*x+5.28*r*r
            def lenses(u,v):
                self.point(oval(u*tau,v),solid(0x152528,.716,.211,3),'head')
            self.plane(8,31 if self.detail else 14,lenses,True,d>0)
            k=40 if self.detail else 17
            self.sew([oval(tau*i/k,1.01) for i in range(k)],2.19,0x242728,'head',6,up=(0,0,1),closed=True)
            self.trim([(d*62,1665,-104),(d*74,1666,-73),(d*79,1660,-26),(d*79,1654,-7)],2.01,0x282523,'head',13)
        self.trim([(-13,1670,-125),(0,1674,-127),(13,1670,-125)],1.71,0x3a3633,'head',10)
        self.section('Wool')
        def beanie(u,t):
            a=u*tau;r=cos(t*.995*pi*.5)**.722
            h=1.47*sin(56*a)*r
            p=((89+h)*r*sin(a),1693+106*sin(1.57*t)+6.65*cos(a)-3*sin(2*a),-10-(117+h)*r*cos(a))
            self.point(p,kit((1073+47*sin(a),734+88*t),ao=.82),'head')
        self.plane(17 if self.detail else 7,84 if self.detail else 25,beanie)
        def welt(u,t):
            a=u*tau;h=1.01*sin(54*a)+4.37*sin(pi*t)
            self.point(((90+h)*sin(a),1687+41*t+6.2*cos(a),-10-(116+h)*cos(a)),kit((1005+91*sin(a),1105+t*21)),'head')
        self.plane(8 if self.detail else 5,96 if self.detail else 24,welt)
        self.block((34,1708,-121),(19,24,4),0xa36a37,'head',ry=-.293)
    def extras(self):
        self.section('Scarf')
        def shawl(a,t):
            a=a*tau;b=cos(a);u=sin(a)
            ripple=4.73*sin(pi*t)+2.35*sin(5*a-3.14*t)+2.63*sin(10*a+t*7.51)
            w=105-7*t+ripple
            col=0x9d3223 if t<.17 or t>.841 else 0xc45131 if abs(t-.5)<.246 else 0xeaad54
            self.point((u*w,1473+68*t-b*16.+u*14*(1.23-t),-b*(w+11)),solid(col,.83+.163*sin(3*a+7*t),.811),'chest')
        self.plane(17 if self.detail else 6,42 if self.detail else 16,shawl)
        self.section('Pin')
        self.block((67,1318,-142),(36,48,8),0x212c2a,'chest',ry=-.21)
        self.block((68,1318,-147),(28,39,5),0xf2dfb6,'chest',ry=-.21)
        self.block((68,1328,-149),(29,12,5),0xb04420,'chest',ry=-.21)
        self.section('Apron')
        def apron(u,t):
            a=(u-.5)*L(2.253,1.524,t)
            y=761+546*t
            if y<926:
                x=198*sin(a);z=-142*cos(a)-14.
            else:x,_,z=self.surface(y,a,13.01)
            self.point((x,y,z),kit((1047+61*u,755-140*t),ao=.76),'chest' if y>=1023 else 'hips')
        self.plane(21,24,apron,False)
        for d in (-1,1):
            self.trim([(d*83,1291,-142),(d*87,1410,-109),(d*102,1451,-69),(d*94,1461,-8)],5.41,0x5a3926,'chest',10)
    def export(self):
        stream=bytearray()
        for p,q in zip(self.xyz,self.info):
            stream.extend(struct.pack('<3h4H10B',*[round(v*10) for v in p],*map(encodeUV,q[:4]),*q[4:]))
        return dict(data=b64(stream),bands=self.bands(),slots=self.sections)
