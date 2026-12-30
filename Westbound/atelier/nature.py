"""Westbound, field collection. Four independent sets of hand-landmarked
contours. Anatomical stations live in 2D plate units along with an independent
lateral cross section. All model vertices are stored in metric 3D space.
Positive local Z runs along the spine, from the nose to the dock."""
from kernel import *
import random
LABEL=['雪岭 · 高原牦牛','林间 · 斑鹿','溪畔 · 赤狐','湖心 · 斑头雁']
# side X origin, ground line, millimetres / plate pixel
REG=[(450,506,3.57),(1252,502,3.32),(343,979,1.422),(1153,941,1.26)]
# Cheek, orbit and muzzle landmarks for the second UV set.
FRONT=[
[(78,319,17,2.71),(106,325,99,2.76),(141,331,195,2.73),(164,333,276,2.99),(191,335,373,3.71),(210,335,454,4.03),(227,335,520,3.65),(251,334,605,3.25)],
[(112,940,41,4.36),(137,943,211,4.49),(151,942,309,4.16),(161,942,411,3.84),(174,942,483,4.22),(190,942,580,3.82)],
[(557,323,689,2.99),(592,323,816,2.91),(623,325,914,3.21),(646,327,1017,3.52),(664,328,1102,3.81),(676,326,1154,3.83),(695,329,1230,3.4)],
[(521,941,636,5.15),(551,940,812,5.14),(568,940,891,5.09),(587,940,1080,5.1),(614,940,1237,5.1)]]
def frac(v):return v-math.floor(v)
def pair(a,b=None,w=0):return (a,b or a,byte(w))
def mono(col,rough=.72,ao=1):return (0.,0.,0.,0.,0,0,byte(ao),byte(rough),*rgb(col))
def linear_color(a,b,t):
    return sum(int(L(u,v,t))<<shift for u,v,shift in zip(rgb(a),rgb(b),(16,8,0)))
def mapped(u,v,w=0,x=320,y=320,ao=1,rough=.813):
    return (clip(u/1536),1-clip(v/1024),clip(x/1254),1-clip(y/1254),byte(w),1,byte(ao),byte(rough),255,255,255)
class Wild(Shell):
    def __init__(self,k,detail):
        super().__init__(LABEL[k])
        self.k=k;self.d=detail
        self.cz,self.g,self.m=REG[k]
        self.joints={};self.guide=[];self.hairs=[]
        self.rng=random.Random(119+155*k)
        self.core=[(0,206,347),(0,243,1163),(0,726,251),(0,838,999)][k]
        self.joint('body',None,self.core)
        self.joint('neck','body',[(0,177,259),(0,223,1086),(0,685,207),(0,788,942)][k])
        self.joint('head','neck',[(0,145,159),(0,153,1026),(0,629,148),(0,575,982)][k])
        self.section('躯干')
        [self.yak,self.deer,self.fox,self.goose][k]()
        if k!=3:
            for j in range(4):self.leg(j)
        self.section('面部')
        self.face()
        if k!=3:self.ears()
        if k<2:self.horns()
        self.tail()
        if detail:self.comb()
        print('Wild',self.name,self.d,len(self.xyz),len(self.polygons),len(self.joints),len(self.guide),flush=True)
    def pos(self,p):return V((p[0]*self.m,(self.g-p[1])*self.m,(p[2]-self.cz)*self.m))
    def joint(self,key,parent,p):self.joints[key]=(parent,tuple(self.pos(p)))
    def v(self,p,color,j):
        a,b,w=j if not isinstance(j,str) else pair(j)
        order=list(self.joints)
        return self.add(self.pos(p),(*color,order.index(a),order.index(b),w))
    def loft(self,rows,cols,fn,flip=False,loop=True):
        return self.plane(rows if self.d else max(3,(rows+2)//3),cols if self.d else max(5,(cols+2)//3),fn,loop,flip)
    def pipe(self,points,col,j,n=12,r=18,basis=(1,0,0),relief=None):
        pts=[V(p) for p in points]
        tangent=None
        for i in range(r if self.d else max(3,r//3+1)):
            t=i/(r-1 if self.d else max(2,r//3))
            # Spline of centres and the two semi-axes in the section plane
            q=cubic(pts,t);p=q.xyz
            direction=(cubic(pts,t+.002).xyz-cubic(pts,t-.002).xyz).normalized()
            if tangent is None:tangent=V(basis)
            cross=direction.cross(tangent).normalized()
            if cross.length<.2:cross=direction.orthogonal().normalized()
            tangent=cross.cross(direction).normalized()
            a=len(self.xyz);N=n if self.d else max(5,(n+1)//3)
            for h in range(N):
                rad=tau*h/N;f=relief(rad,t) if relief else 1
                pos=p+(tangent*cos(rad)+cross*sin(rad))*max(.026,q[3])*f
                self.v(pos,col(pos,t,rad) if callable(col) else col,j(pos,t) if callable(j) else j)
            if i:self.row(a-N,a,N)
    def ellipsoid(self,c,rad,col,j,n=15,r=10):
        def fn(u,v):
            a=u*tau;b=(v-.5)*pi;f=max(.01,cos(b))
            p=V((c[0]+rad[0]*sin(a)*f,c[1]-rad[1]*cos(a)*f,c[2]+rad[2]*sin(b)))
            self.v(p,col(p,u,v) if callable(col) else col,j)
        self.loft(r,n,fn)
    def breast(self,p,col):
        x,y,z=p;k=self.k
        if k==0:
            u=321+x*2.41;v=clip(267+(y-225)*1.743,289,601)
            f=s(259,163,z)*s(151,234,y)
        elif k==1:
            u=942+x*(1.61+.41*s(194,293,y));v=clip(240+(y-175)*2,237,502)
            f=s(1129,1044,z)*s(145,199,y)
        elif k==2:
            u=319+x*2.11;v=clip(875+(y-674)*1.821,873,1109)
            f=s(234,141,z)*s(639,697,y)
        else:
            u=940+x*(1.39+.29*s(750,842,y));v=clip(793+(y-595)*1.149,784,1222)
            f=s(1020,912,z)*s(567,608,y)
        return (*col[:2],clip(u/1254),1-v/1254,byte(f),2,*col[6:])
    def torso(self,outline,shape,rows=70,cols=58):
        # Continuous varying superellipse around the rib cage and haunches.
        def fn(u,v):
            a=tau*u;z=L(outline[0][0],outline[-1][0],v)
            top,base,width,spine=hcurve(outline,z)
            y=spine+(top-spine if cos(a)>0 else base-spine)*abs(cos(a))**.961
            x=power(sin(a),.918)*width
            p,ink,j=shape(V((x,y,z)),a,top,base)
            self.v(p,self.breast(p,ink) if rows>52 else ink,j)
        self.loft(rows,cols,fn)
    def upright(self,outline,shape,rows=36,cols=40):
        def fn(u,v):
            a=tau*u;y=L(outline[0][0],outline[-1][0],v)
            front,back,width,base=hcurve(outline,y)
            x=power(sin(a),.931)*width
            z=base+(front-base if cos(a)>0 else back-base)*abs(cos(a))**.939
            p,ink,j=shape(V((x,y,z)),a)
            self.v(p,ink if rows==65 else self.breast(p,ink),j)
        self.loft(rows,cols,fn,True)
    def yak(self):
        def coat(p,a,top,base):
            x,y,z=p
            lock=.45*sin(z*.36+1.11*sin(y*.047)+a*2)+.31*sin(z*.165+y*.041)+.26*sin(z*.634-y*.071)+.55*sin(z*.068+a*.91)
            breeze=self.d*s(65,382,y)
            p.x*=1+(.016+.046*breeze)*lock+.015*sin(a*16.+z*.08)
            p.y+=self.d*(lock*2.97+sin(a*11+z*.27)*3.4)*(1.+2.64*s(311,428,y))
            p.z+=2.47*breeze*sin(a*9+y*.066)
            return p,mapped(clip(z,142,675),clip(y,top+9,base-9),ao=1-.18*s(213,410,y)),pair('neck','body',s(156,310,z))
        self.torso([(129,137,185,3,158),(153,109,226,45,165),(190,97,278,64,169),(228,65,358,86,185),(255,43,393,98,207),(302,30,408,110,225),(354,44,413,117,223),(418,89,402,115,241),(474,99,418,110,250),(515,98,398,104,231),(579,93,403,102,223),(630,101,424,99,237),(673,118,403,79,245),(696,168,372,52,227),(707,225,329,31,250),(710,255,298,2,267)],coat,99,74)
        # Leather, two plaited cords and hammered copper herding bell
        self.section('皮绳与铜铃')
        for offset,radius,ink in [(0,6.7,0x762719),(-5,1.5,0xba7b4c),(5,1.3,0x263d3e)]:
            def fn(u,v):
                a=u*tau;h=v*tau
                x=(80+radius*.6*cos(h))*sin(a)
                y=182-(106+radius*.84*cos(h))*cos(a)
                z=212+offset+cos(a)*32+radius*sin(h)
                self.v((x,y,z),mono(ink,.66,.91+sin(a*114)*.075),'neck')
            if self.d or not offset:self.loft(56 if offset else 100,7,lambda u,v:fn(v,u))
        self.joint('chime','neck',(0,286,180))
        def brass(p,t,a):
            return mono(linear_color(0x7b4725,0xe9b668,.40+.12*sin(a*8)+.13*sin(a*21+t)+.099*math.cos(t*31)),.423)
        self.pipe([(0,279,180,4),(0,293,180,5),(0,298,178,12),(0,303,178,16),(0,319,178,19),(0,321,178,21),(0,323,178,21),(0,323,178,18),(0,302,178,13),(0,300,178,.5)],brass,'chime',32,29)
        self.ellipsoid((0,322,178),(4.5,7,4.5),mono(0x533a26,.5),'chime')
    def deer(self):
        def coat(p,a,top,base):
            x,y,z=p
            p.x*=1+.04*bell(z-1132,28)*sin(a*4)+.018*sin(a*3)*bell(z-1336,44)
            return p,mapped(z,clip(y,top+4,base-4),ao=1-.084*s(240,329,y)),pair('neck','body',s(1049,1147,z))
        self.torso([(991,155,182,6,168),(1008,149,238,32,183),(1033,155,261,44,211),(1068,192,278,55,228),(1102,192,317,61,245),(1128,185,322,66,248),(1178,190,321,68,258),(1228,189,320,67,260),(1280,186,292,59,244),(1310,185,292,61,245),(1344,195,315,58,238),(1372,209,310,46,242),(1387,237,280,19,259),(1388,250,268,2,260)],coat)
        self.section('颈毛')
        self.upright([(140,996,1022,12,1012),(159,986,1041,33,1014),(184,995,1057,38,1023),(209,1004,1084,42,1046),(250,1026,1138,48,1079),(267,1068,1155,38,1115),(279,1090,1131,5,1111)],lambda p,a:(p,mapped(max(p.z,996),p.y),pair('neck','body',s(211,278,p.y))))
    def fox(self):
        def coat(p,a,top,base):
            x,y,z=p;t=sin(z*.243+a*5)+sin(y*.234+a*11)
            p.x*=1+.018*t;p.y+=2*t
            return p,mapped(z,clip(y,top+5,base-6),ao=1-.13*s(716,802,y)),pair('neck','body',s(140,237,z))
        self.torso([(104,646,680,12,661),(124,600,714,41,655),(157,568,755,60,665),(193,593,784,76,691),(226,635,803,82,709),(270,648,804,76,724),(352,647,792,66,721),(402,642,801,70,712),(455,655,821,74,721),(495,679,798,58,739),(524,715,774,38,738),(528,728,755,4,739)],coat)
    def goose(self):
        def coat(p,a,top,base):
            return p,mapped(p.z,clip(p.y,top+4,base-5)),pair('neck','body',s(880,1011,p.z))
        self.torso([(876,818,865,2,830),(886,775,908,37,828),(908,764,939,75,834),(961,771,970,103,854),(1037,753,984,118,855),(1115,747,985,129,854),(1191,751,984,124,874),(1268,779,977,100,872),(1350,804,942,72,873),(1416,839,908,39,875),(1430,863,894,3,874)],coat)
        self.upright([(551,950,998,13,975),(588,947,1016,32,983),(622,955,1010,31,979),(670,940,996,30,966),(727,901,977,37,943),(754,889,976,40,933),(784,881,997,49,932),(823,878,1006,54,951),(858,907,994,20,968)],lambda p,a:(p,mapped(p.z,p.y),pair('neck','body',s(719,854,p.y))),54,35)
        for d in (-1,1):
            j='wing'+str(d);self.joint(j,'body',(d*71,812,1022))
            self.section('覆羽 '+str(d))
            for i in range(18 if self.d else 9):
                t=i/(17 if self.d else 8);z=1035+280*t
                z0=1034+343*t;y0=758+33*t;z1=1112+345*t;y1=884+29*sin(pi*t)
                def feather(u,v):
                    a=tau*u;f=sin(v*pi)**.393
                    y=L(y0,y1,v)+cos(a)*f*(28-11*t)
                    z=L(z0,z1,v)-cos(a)*f*27
                    x=(27+f*(80-29*t)+sin(a)*f*(16-5*t)+13*sin(pi*t))*d
                    self.v((x,y,z),mapped(z,clip(y,780+34*t,920-19*t),ao=.96+.04*cos(a)),pair('body',j,s(.11,.83,v)))
                self.loft(13,12,feather,d>0)
    def leg(self,index):
        d=1 if index%2 else -1
        fore=index<2;k=self.k
        # Humerus / femur, tibia, metacarpal or metatarsal, pastern. Stations
        # include the moving elbow or stifle as well as the lower carpal joint.
        coords=[
        [[(264,304,52,56),(304,306,51,50),(351,334,38,40),(390,328,24,28),(420,326,17,19),(438,327,16,17),(456,329,14,15),(473,332,19,21),(489,330,14,17)],
         [(230,605,58,63),(293,573,54,55),(354,575,39,38),(390,624,31,37),(415,655,19,22),(433,666,16,19),(451,670,14,17),(474,677,18,20),(489,678,15,18)]],
        [[(241,1111,27,31),(269,1116,29,32),(309,1133,21,25),(347,1129,19,21),(375,1125,12,14),(389,1126,13,15),(403,1127,11,12),(446,1127,8,9),(470,1127,10,12),(488,1124,8,10)],
         [(210,1318,34,42),(251,1310,40,48),(283,1303,33,38),(306,1319,30,35),(339,1360,23,24),(357,1387,16,17),(371,1390,12,14),(393,1392,10,11),(445,1399,8,9),(472,1402,11,12),(490,1399,8,9)]],
        [[(692,216,38,45),(737,216,34,42),(782,246,28,30),(817,245,22,27),(865,241,16,20),(903,242,13,17),(926,243,13,17),(952,240,14,17),(963,238,15,19)],
         [(694,457,41,49),(746,443,47,59),(798,420,36,47),(831,429,29,38),(869,461,23,27),(885,478,17,22),(901,478,14,17),(934,470,12,15),(953,464,15,19),(964,461,17,18)]]
        ][k][0 if fore else 1]
        x=d*[[62,64],[36,36],[36,38]][k][0 if fore else 1]
        hop=coords[-1][1];offset=(0 if d>0 else [-17,-10,-12][k] if fore else [14,16,15][k])
        def point(y):
            z,w,h=hcurve(coords,y)
            return (x*(.914+.1*s(coords[0][0],coords[-3][0],y)),y,z+offset*s(coords[2][0],coords[-1][0],y))
        joint=[coords[0][0],coords[2][0],coords[5][0],coords[-1][0]]
        names=[n+str(index) for n in ('leg','shin','hock','hoof')]
        self.section('前肢 '+str(d) if fore else '后肢 '+str(d))
        for h,j in enumerate(names):
            self.joint(j,names[h-1] if h else 'body',point(joint[h]))
        def fn(u,v):
            y=L(coords[0][0],coords[-1][0]+2,v)
            z,w,r=hcurve(coords,y);a=tau*u
            p=V(point(y))+V((sin(a)*w,0,-cos(a)*r))
            if y<joint[1]-16:
                skin=pair('body',names[0],s(joint[0],joint[1]-16,y))
            elif y<joint[2]-18:
                skin=pair(names[0],names[1],s(joint[1]-16,joint[1]+24,y))
            elif y<joint[3]-12:
                skin=pair(names[1],names[2],s(joint[2]-18,joint[2]+19,y))
            else:skin=pair(names[2],names[3],s(joint[3]-12,joint[3]+2,y))
            ox=z-cos(a)*r*.799
            if k==0:ox=L(ox, (330 if fore else 676)-cos(a)*9,s(392,459,y))
            if k==1 and not fore:ox=L(ox,1394+.133*(y-414)-cos(a)*6,s(333,387,y))
            if k==1 and fore:ox=L(ox,1127-cos(a)*7,s(333,387,y))
            if k==2:ox=L(ox,(243 if fore else 474-s(907,958,y)*9)-cos(a)*10,s(812,890,y))
            self.v(p,mapped(ox,y,ao=(.78 if d<0 else 1)-.12*s(joint[3]-32,joint[3],y)),skin)
        self.loft(45,23,fn,True)
        x,y,z=point(joint[-1]);j=names[-1]
        if k==2:
            self.ellipsoid((x,963,z-8),(19,15,27),mono(0x362820),j)
            if self.d:
                for toe in range(4):
                    dx=toe-1.5
                    self.ellipsoid((x+dx*8.2,969,z-23+3*dx*dx),(6,8.56,13),mono([0x43322a,0x4b3b31,0x564335,0x3c302c][toe]),j)
                    self.pipe([(x+dx*8,970,z-30+3*dx*dx,2),(x+dx*8,975,z-40+3*dx*dx,.1)],mono(0x1f1b19),j,7,5)
            return
        r=1.0 if k==0 else .68
        for toe in (-1,1):
            def cloven(u,v):
                a=tau*u;w=.67+.36*sin(pi*.77*v)
                p=(x+r*(toe*(7.63+2*v)+power(sin(a),.749)*9.13*w),L(y-9,self.g,v),z+r*(-5-v*13-power(cos(a),.772)*21.24*w))
                f=.35+.153*cos(2*a)+.16*sin(7*a)+.033*sin(45*v)-.21*s(.83,1,v)
                self.v(p,mono(linear_color(0x291f1a,0xb29a7f,f),.609),j)
            self.loft(11,16,cloven,True)
            if self.d:
                self.pipe([(x+toe*5,y-21*r,z+9*r,4*r),(x+toe*6,y-14*r,z+17*r,4*r),(x+toe*6,y-7*r,z+19*r,.3)],mono(0x564331),j,8,6)
    def face(self):
        k=self.k
        outline=[
        [(77,121,141,3,134),(84,102,159,31,130),(93,90,179,46,133),(107,82,186,55,131),(126,77,186,60,130),(141,73,182,60,131),(153,68,179,58,128),(168,60,173,53,121),(186,48,164,46,111),(196,40,153,42,96),(205,36,138,38,85),(214,38,130,34,70),(223,46,124,30,68),(229,58,111,18,79),(231,84,100,3,92)],
        [(111,996,1006,3,999),(116,984,1019,22,1002),(127,968,1031,34,1001),(137,959,1037,36,999),(149,939,1037,33,992),(156,929,1031,29,979),(163,925,1029,25,960),(170,932,1020,22,956),(176,944,1011,19,978),(185,997,1006,4,1002)],
        [(558,129,149,6,134),(570,112,165,31,135),(582,94,179,44,135),(602,82,184,51,133),(623,73,185,50,129),(638,69,179,47,131),(649,60,172,41,117),(657,46,162,35,103),(663,40,151,31,85),(671,49,148,25,77),(678,61,127,15,85),(680,80,99,3,91)],
        [(521,951,964,3,956),(525,934,983,17,958),(534,921,999,25,957),(551,909,1009,34,956),(568,903,1017,35,953),(581,911,1017,35,962),(593,935,1014,31,968),(605,960,1001,20,979),(609,971,998,5,981)]
        ][k]
        ze,ye,eyew,eyeh=[(111,141,7.78,4.56),(980,136,6.6,4.21),(91,624,8.2,4.05),(930,551,7.26,7.02)][k]
        def side(y,z):
            f,b,w,m=hcurve(outline,y)
            q=clip((m-z)/max(.1,m-f) if z<m else (z-m)/max(.1,b-m))
            return w*(1-q**(2/.939))**(.931*.5)
        def sculpt(p):
            x,y,z=p;d=1 if x>0 else -1
            orbit=tent(y-ye,z-ze,eyeh*1.47,eyew*1.35)
            brow=tent(y-ye+eyeh*1.61,z-ze,eyeh*1.23,eyew*1.82)
            cheek=tent(y-ye-1.91*eyeh,z-ze-1.47*eyew,eyeh*2.4,eyew*1.87)
            p.x+=d*(-1.14*orbit+1.06*brow+.98*cheek)
            p.x-=d*[3.8,.6,4.91,0.][k]*tent(y-ye,z-ze,[23,11,22,8][k],[21,12,27,4][k])
            p.x+=d*[.0,.0,4.4,.0][k]*tent(y-ye,z-ze-42,19,22)
            if not k:
                p.z+=2.71*tent(y-210,abs(x)-14,6,6.5)*s(51,38,z)
                p.z-=1.6*bell(x,17.)*s(111,157,y)*s(201,188,y)
            return p
        def paint(p,a):
            x,y,z=p;xc,yc,ratio=hcurve(FRONT[k],y)
            if k==0:ratio=L(ratio,4.09,s(79,56,z)*s(168,196,y))
            transition=[(83,111),(958,977),(76,93),(902,934)][k]
            f=s(*transition,z)
            facial=s(.036,.66,cos(a))*(1-f)
            # The orbit is registered to a single UV island to preserve one pupil.
            if k!=3:facial*=1-.999*tent(y-ye,z-ze,eyeh*2.72,eyew*3.12)
            if k==0:facial*=s(63,85,y)*s(235,220,y)+.049
            if k<3:
                brow=s(ye-eyeh*1.43,ye-eyeh*3.72,y)
                facial=L(facial,1.-s(-.213,-.818,cos(a)),brow)
                if k==2:yc=max(713,yc)
                if k==1:yc=max(78,yc)
                if k==0:yc=max(52,yc)
            if k==3:facial=0
            shift=abs(x)-side(ye,ze)
            if k<3:
                eyeX=[140,145,109][k]
                ratio=L(ratio,eyeX/max(1,side(ye,ze)-1.66),tent(y-ye,z-ze,14,23))
            u=xc+x*ratio
            if k<3:
                d=1 if x>=0 else -1
                h=tent(y-ye,z-ze,eyeh*2.48,eyew*3.2)
                u=L(u,xc+d*(eyeX+(z-ze)*4.28),h)
                z+=h*[5,7,8][k]
            return mapped(clip(z,[37,928,46,904][k],[173,1031,176,1014][k]),clip(y,outline[0][0]+5,outline[-1][0]-5),facial,clip(u,627*(k%2)+45,627*(k%2)+580),yc,1-.147*tent(y-ye,z-ze,eyeh*1.55,eyew*1.22))
        def head(p,a):
            p=sculpt(p)
            return p,paint(p,a),pair('head','neck',s(*[(143,181),(997,1033),(148,180),(965,1010)][k],p.z)*s(ye-19,ye+36,p.y))
        self.upright(outline,head,65,80)
        self.section('眼睑与虹膜')
        for d in (-1,1):
            # Eyelids and an actual convex tear layer. Aperture shuts on a shape key.
            def pos(u,v):
                z=ze+u*eyew
                y=ye+v*eyeh*(max(.003,1-u*u)**.67)-u*([.847,1.04,1.82,0][k])
                x=side(y,z)
                p=sculpt(V((x*d,y,z)))
                p.x+=d*(1.4+1.71*(1-v*v)*(1-u*u))
                return p
            if self.d:
                def eye(u,v):
                    t=2*u-1;w=2*v-1;p=pos(t,w)
                    t0=pos(t,0)
                    r=sqrt((1.16*t)**2+(.68*w)**2)
                    iris=linear_color([0x361e12,0x492612,0x945829,0xcc7623][k],0x160e0b,clip(.176+.519*abs(w)+.113*sin(31*atan2(w,t))+.44*s(.67,.93,r)))
                    if r<(.461 if k!=2 else .608) or r>.91:iris=0x100e0e
                    ix=self.v(p,mono(iris,.142),'head')
                    self.delta('Blink',ix,self.pos(t0)-self.pos(p)-V((d*.002,0,0)))
                self.loft(13,21,eye,d<0,False)
                for top in (-1,1):
                    def eyelid(u,v):
                        t=u*2-1;p=pos(t,top)
                        p.x+=d*(.58*sin(pi*v)-v*1.65)
                        p.y+=top*v*(1-u*(u-1))*[1.78,1.14,1.34,1.51][k]
                        q=pos(t,0)
                        col=linear_color(0x221712,[0x594137,0x805537,0x5c3218,0x33271c][k],v*.87)
                        if k==3:col=linear_color(0xbc701e,0x1f1613,v)
                        ix=self.v(p,mono(col,.452),'head')
                        self.delta('Blink',ix,V((d*1.8*(1-v),self.m*(p.y-q.y)*(1-v),0)))
                    self.loft(5,22,eyelid,d*top<0,False)
                p=pos(-.26,-.39);p.x+=d*.25
                before=len(self.xyz)
                self.ellipsoid(p,(.461,.573,.831),mono(0xe7e7df,.19),'head',8,5)
                for ix in range(before,len(self.xyz)):self.delta('Blink',ix,(-d*9,0,0))
        self.mouth()
    def mouth(self):
        self.section('喙与口鼻')
        k=self.k
        if k==3:
            self.torso([(852,574,579,3,577),(857,570,580,9,576),(871,564,580,14,574),(891,555,581,17,572),(903,548,582,15,569),(919,560,580,12,571),(924,567,577,2,573)],lambda p,a,t,b:(p,mapped(p.z,L(p.y,(t+b)*.5,.129),rough=.447),'head'),28,25)
            for d in (-1,1):
                self.ellipsoid((14*d,565,882),(2,1.63,4),mono(0x6b3c13,.46),'head')
                self.pipe([(6*d,578,856,.17),(14*d,577,873,1),(16*d,576,898,1.1),(14*d,575,909,.5)],mono(0x462719),'head',7,9)
            return
        y,z,w,h,r=[(210,48,23.6,12.4,13.7),(161,934,13,8.1,9.3),(663,46,10,7.5,8.6)][k]
        def nose(u,v):
            a=tau*u;b=(v-.5)*pi
            x=w*power(sin(a),.87)*max(.01,cos(b))**.77*(1-.13*sin(b))
            sy=y+h*sin(b)
            sz=z-r*power(cos(a),.816)*max(.01,cos(b))**.68
            hole=tent(abs(x)-w*.57,sy-y+x*x/w*.113,w*.191,h*.461)
            sz+=.456*r*s(0,.8,cos(a))*hole
            if not k:
                img=mapped(clip(sz,40,65),clip(sy,201,221),s(-.2,.566,cos(a)),335+x*4.02,447+sin(b)*51,.9-.5*hole,.403)
            else:
                img=mapped(clip(sz,z-r*.69,z+.46*r),sy,s(-.27,.56,cos(a)),[0,942,328][k]+x*3.78,[0,417,1098][k]+sin(b)*[0,42,31][k],1.-.59*hole,.304)
            self.v((x,sy,sz),img,'head')
        self.loft(21,36,nose)
        for d in (-1,1):
            if self.d:
                self.pipe([(d*.136*w,y+.92*h,z-r*.71,.3),(d*.567*w,y+.981*h,z-r*.27,.91),(d*w,y+h*.927,z+.41*r,1.29),(d*1.29*w,y+h*.71,z+1.47*r,.28)],mono(0x271912),'head',7,16)
                R=self.rng.uniform
                count=[9,7,21][k]
                for i in range(count):
                    dx=R(.866,1.13)*w
                    self.pipe([(dx*d,y+R(.33,.82)*h,z+R(.36,.89)*r,.23 if k<2 else .18),((dx+R(8,17))*d,y+R(-1,11),z+r*R(1.1,1.75),.132),((dx+R(19,42))*d,y+R(-17,18),z+r*R(2.4,4.74),.018)],mono([0x958372,0x736257,0xd8c6af][k]),'head',4,7)
    def ears(self):
        for d in (-1,1):
            key='ear'+str(d);k=self.k
            start,mid,end,wide,deep=[
            ((47,127,151),(86,126,183),(103,145,204),15,8),
            ((26,136,1015),(56,120,1038),(74,105,1059),13,7),
            ((23,598,131),(41,556,124),(58,522,106),22,9)][k]
            self.joint(key,'head',(start[0]*d,*start[1:]))
            self.section('耳廓 '+str(d))
            def shape(u,v):
                a=tau*u;f=sin(v*pi)**.73
                if k==2:f=(1-v**1.59)**.895*(.877+.35*sin(v*pi))
                p=cubic([V(t) for t in (start,mid,end)],v)
                w=sin(a)*f*wide
                if k<2:
                    p.y+=w*(.96 if k==0 else .818)
                    p.x+=w*(.12 if k==0 else .47)
                    p.z+=w*.19
                else:
                    p.x+=w*.826;p.z+=w*.668
                p.z-=f*(deep*cos(a)-(.987*deep*bell(sin(a),.619)*s(.1,.51,cos(a))))
                t=p.copy();p.x*=d
                if k==1 and cos(a)>.0:color=mapped(clip(t.z,1019,1053),clip(t.y,109,134),.42,clip(943+p.x*3.97,668,1220),clip(176-138*v+w*2,34,168))
                elif k==2:color=mapped(clip(t.z,113,148),clip(t.y,533,589),s(-.27,.35,cos(a)),clip(325+d*(128+v*112+w*2.9),65,564),clip(863-v*244,665,883))
                elif k==0:color=mapped(clip(t.z,157,201),clip(t.y,119,147),.45,clip(331+p.x*2.919,31,598),clip(88+w*2.44+v*109,68,211))
                else:color=mono(0x876647)
                self.v(p,color,pair('head',key,s(.02,.49,v)))
            self.loft(23,25,shape,d<0)
    def horns(self):
        for d in (-1,1):
            self.section('角 '+str(d))
            if self.k==0:
                def ivory(p,t,a):
                    # Growth rings, weathering and dark horn tips
                    f=clip(.61+.12*sin(a*8+3*t)+.12*sin(t*217+sin(5*a))+.083*cos(a*41+9*t)-.27*s(.17,0,t))
                    base=linear_color(0x836048,0xe9ddc7,f)
                    return mono(linear_color(base,0x211f1f,s(.355,.919,t)),.47+.249*(1-t))
                def ridges(a,t):
                    return 1+.023*sin(7*a+6*t)+.018*cos(17*a+4*t)+.027*sin(197*t+1.42*sin(3*a))*(1-t)
                points=[(43*d,109,140,20),(64*d,107,151,18),(90*d,98,172,16),(110*d,79,183,13),(119*d,55,177,9.2),(116*d,31,162,6.7),(109*d,14,145,3.1),(107*d,8,141,.38)]
                self.pipe(points,ivory,'head',27,77,(0,1,0),ridges)
            else:
                def velvet(p,t,a):
                    base=linear_color(0x51331a,0xbc9262,.358+.157*sin(8*a+t*2.16)+.113*sin(a*17+t*16)+.32*t)
                    return mono(linear_color(base,0xe9d0a3,s(.78,.976,t)),.69)
                def limb(pts,r=19,n=15):
                    def ridge(a,t):return 1+(.103*sin(10*a+5*t)+.032*sin(7*a+t*25))*(1-.95*t*t)
                    self.pipe([(d*x,y,z,w) for x,y,z,w in pts],velvet,'head',n,r,(1,0,0),ridge)
                limb([(18,128,1001,9),(23,115,1007,8),(33,106,1022,8),(53,101,1050,6.8),(73,94,1083,6),(97,75,1114,5.7),(127,63,1141,5.2),(146,53,1173,4.2),(152,56,1200,2.9),(153,54,1212,.3)],58,19)
                limb([(24,114,1009,7.2),(31,97,1003,5.7),(35,78,998,4.6),(40,58,1003,.34)])
                limb([(46,102,1041,6),(54,79,1035,5),(59,55,1032,3.77),(60,16,1037,.21)])
                limb([(57,59,1034,4),(62,53,1054,3.8),(63,34,1062,2.9),(67,12,1071,.34)])
                limb([(60,99,1064,5),(64,83,1056,4.1),(65,58,1058,.25)])
                limb([(94,79,1110,5),(104,57,1114,4.6),(112,29,1125,3.7),(119,14,1133,.25)])
                limb([(104,55,1114,4),(111,47,1130,3.2),(121,11,1151,.29)])
                limb([(141,56,1166,4.8),(148,45,1176,4.6),(157,8,1192,.21)])
    def tail(self):
        k=self.k
        self.section('尾')
        pts=[
        [(0,121,635,21),(0,133,673,28),(0,176,704,24),(0,249,709,25),(0,311,714,29),(0,364,714,23),(0,422,701,12),(0,442,698,.25)],
        [(0,219,1360,14),(0,236,1383,17),(0,262,1393,12),(0,283,1389,3),(0,286,1386,.27)],
        [(0,719,479,31),(0,769,521,59),(0,818,552,67),(0,857,599,72),(0,885,650,71),(0,910,698,58),(0,937,732,34),(0,964,746,.44)],
        [(0,823,1328,54),(0,846,1408,41),(0,857,1473,23),(0,878,1514,1)]][k]
        self.joint('tail','body',pts[0][:3]);self.joint('brush','tail',pts[len(pts)//2][:3])
        def paint(p,t,a):
            c=cubic([V(q) for q in pts],t).xyz
            u=L(c.z,p.z,.51);v=L(c.y,p.y,.65)
            if k==0:u=clip(u,643,714);v=clip(v,125,409)
            if k==1:u=clip(u,1373,1388)
            if k==2:u=clip(u,476,729);v=clip(v,724,958)
            return mapped(u,v)
        self.pipe(pts,paint,lambda p,t:pair('tail','brush',s(.258,.664,t)),31,49,(1,0,0),lambda a,t:1+.039*sin(11*a+t*15)+.031*cos(5*a-t*4))
    def comb(self):
        # Rooted guard hair and undercoat guides. Store roots on the rigged
        # surface so the coat follows the actual skin, including the tail.
        k=self.k;R=self.rng.uniform
        if k==3:return
        labels=[];normals=[V() for _ in self.xyz]
        for (i,n),(j,_) in zip(self.sections,self.sections[1:]+[(len(self.xyz),'')]):labels.extend([n]*(j-i))
        for a,b,c,d in self.polygons:
            normal=(V(self.xyz[b])-V(self.xyz[d])).cross(V(self.xyz[c])-V(self.xyz[a])).normalized()
            for q in (a,b,c,d):normals[q]+=normal
        for i,(vertex,section) in enumerate(zip(self.xyz,labels)):
            if not self.info[i][5]:continue
            p=V(vertex);x=p.x/self.m;y=self.g-p.y/self.m;z=self.cz+p.z/self.m
            out=normals[i].normalized()
            if not out.length:continue
            if section=='躯干':
                if k==0:
                    f=s(96,416,y);lim=.615
                    length=R(12,38)*(.54+.46*s(51,131,y))+f*R(21,49)
                    if z<192:length*=.56
                    tangent=V((.11*sin(z*.09),-1,.24+.19*sin(z*.16+y*.05)))
                    if y<113:tangent.z+=.83
                elif k==1:
                    if z>1100 and R(0,1)>.165:continue
                    lim=.361;length=R(4,13);tangent=V((0,-.63,1))
                else:
                    lim=.524;length=R(5,18)*s(564,615,y);tangent=V((x*.0024,-.522,.175+.825*s(118,238,z)))
                if k<2 and out.y>.55:tangent=V((x*.007,-.23,1))
            elif section=='尾':
                lim=[.682,.265,.766][k];length=R(20,56) if k!=1 else R(5,13)
                tangent=V((0,-1,.11 if k!=2 else 1.34))
            elif section=='面部':
                if k==0:
                    if y>119 and z<130:continue
                    if y>183 and z<111:continue
                    tangent=V((sin(z*.2)*.21,-1,.17 if y>105 else -.7))
                    lim=.519;length=R(9,23) if y<171 else R(10,43)
                elif k==1:
                    if z<1002:continue
                    lim=.23;length=R(3,7);tangent=V((0,-1,1.31))
                else:
                    if z<112 or y<581:continue
                    tangent=V((x*.01,-.34,1));lim=.42;length=R(8,17)
            elif section=='颈毛':
                lim=.41;length=R(5,14);tangent=V((.01,-1,.61))
            elif section.startswith('耳廓'):
                lim=.21;length=R(5,11);tangent=V((0,-1,1.1))
            elif section.startswith(('前肢','后肢')) and k==0 and y>410 and y<470:
                lim=.176;length=R(7,16);tangent=V((0,-1,.31))
            else:continue
            if R(0,1)>lim:continue
            tangent=tangent-out*min(1.,tangent.dot(out))*.89
            tangent.normalize()
            delta=(out*R(.096,.39)+tangent+V((R(-.095,.095),R(-.1,.1),R(-.118,.118)))).normalized()*length*self.m
            self.guide.append((i,delta,out,R(.044,.098)*length*self.m,R(0,tau)))
    def export(self):
        buf=bytearray()
        for p,attr in zip(self.xyz,self.info):
            assert max(map(abs,p))<3276
            buf.extend(struct.pack('<3h4H10B',*(round(q*10) for q in p),*map(encodeUV,attr[:4]),*attr[4:]))
        hair=b''.join(struct.pack('<H3h3bHB',i,*(round(x*20) for x in d),*(round(x*126) for x in n),round(r*50),byte(ph/tau)) for i,d,n,r,ph in self.guide)
        return dict(data=b64(buf),bands=self.bands(),hair=b64(hair),keys=self.keys())
    def bones(self):
        return {j:[p,[round(v*.001,5) for v in q]] for j,(p,q) in self.joints.items()}

def run(argv):
    src=[];figures=[]
    for k in range(4):
        m=Wild(k,1);q=Wild(k,0)
        assert m.joints==q.joints
        figures.append(m)
        src.append(dict(bones=m.bones(),variants=[m.export(),q.export()]))
    (root/'src'/'wildlife.json').write_text(json.dumps(src,separators=(',',':')),encoding='utf8')
    if 'rig' in argv:
        from rigging import habitat
        habitat(figures,argv)
