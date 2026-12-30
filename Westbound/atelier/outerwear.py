"""Additional patterns for the expedition down parka and shearling field jacket.
Panels are modelled independently, including the folded cuffs, lining, quilted
channels, ribbed sweater, hand pockets, brass fittings and contrasting yokes."""
from kernel import *
def texture(u,v,x,y,f=0,ao=1.,gloss=.695):
    return (clip(u/1254),1-clip(v/1254),clip(x/1254),1-clip(y/1254),byte(f),5,byte(ao),byte(gloss),255,255,255)
def single(u,v,ao=1.,rough=.731):
    return texture(u,v,u,v,0,ao,rough)
def paint(c,a=1,rough=.631,k=0):
    return (0.,0.,0.,0.,0,k,byte(a),byte(rough),*rgb(c))
def lumbar(p):
    return 'chest' if p.y>=1050 else 'hips'
class Outerwear:
    downChart=[(891,586,139),(911,569,139),(963,528,138),(1036,467,132),(1113,406,126),
      (1199,345,126),(1287,281,121),(1360,218,124),(1420,144,131),(1441,113,95),(1470,87,64),(1491,64,49)]
    canvasChart=[(891,1214,143),(925,1191,143),(994,1126,135),(1081,1044,124),(1153,975,123),
      (1221,908,124),(1304,830,132),(1351,787,134),(1398,751,134),(1433,730,112),(1456,714,69),(1491,686,54)]
    def lofting(self,y,a):
        side=sin(a);b=cos(a)
        # Break the flat silhouette at the seam rather than drawing a line on a cylinder.
        if self.coat==1:
            yuv=hcurve(self.downChart,y)[0]
            t=yuv+3.7*sin(4*a+y*.031)+2.43*sin(a*9+y*.006)
            edge=min(abs(t-q) for q in (144,218,281,345,406,467,528,569))
            relief=11.57+3.58*sin(a*5+y*.016)-10.851*bell(edge,7.88)+1.05*sin(t*.37+2.11*sin(a*8))
            return relief*(1-.76*bell(side,.102)*s(.1,.84,b))*s(1491,1447,y)
        if self.coat==2:
            f=s(.31,.67,b);t=abs(side)
            flap=s(1186,1197,y)*s(1346,1335,y)*s(.168,.217,t)*s(.87,.807,t)*f
            welt=3.94*bell(side,.126)*f+2.1*bell(y-911,10)
            seam=s(1233,1314,y)*bell(y-1350+19*side*side,7)
            return (2.39+welt+flap*(7.3+3.2*bell(y-1283.,11.64))-1.36*seam)*s(1491,1460,y)
        return 0.
    def panel(self,y,a):
        u=sin(a);b=cos(a)
        yy,w=hcurve(self.downChart if self.coat==1 else self.canvasChart,y)
        U=power(u,.962);flip=s(.34,-.25,b)
        if self.coat==1:
            return texture(315+U*w,yy,941-U*w,clip(yy+9.71*s(164,509,yy)-3,74,582),flip,
                .99-.107*(abs(u)**6)-.082*bell(y-909,21),.613)
        return texture(317+U*w,yy,941-U*w,clip(yy-6,692,1206),flip,.98-.146*abs(u)**5,.824)
    def upper(self):
        self.section('Collar');high=self.detail
        if self.coat==1:
            def top(a,t):
                a*=tau;u=sin(a);b=cos(a)
                p=self.neck(t,a);x,y,z=p
                g=7.84+5.71*sin(t*4.42)+1.41*sin(7*a+5*t)+2.2*sin(13*a)*sin(pi*t)
                q=x+u*g,y+8.6*sin(t*pi),z-b*g
                if t<.727:
                    tex=texture(315+u*62,clip(102-96*t-12*u*u,24,89),941-61*u,clip(62-66*t,16,69),s(.13,-.11,b),.964)
                else:tex=single(330+u*32,22+12*t,.57)
                self.point(q,tex,'chest')
            self.plane(27 if high else 11,61 if high else 24,top)
            self.section('Hardware')
            self.parkaZip()
        else:
            self.stormCollar()
            self.section('Hardware')
            self.tacks()
        for d in [-1,1]:
            if high:
                # Lower hand pockets, set in obliquely.
                y0,y1=(994,1159) if self.coat==1 else (981,1131)
                track=[V(self.surface(L(y0,y1,i/15),d*L(1.146,.807,i/15),2.02)) for i in range(16)]
                self.sew(track,1.2,0x18212d if self.coat==1 else 0x452f21,lumbar,6)
                if self.coat==1:
                    p=track[-1]
                    self.trim([p,p+V((0,-7,-5)),p+V((2,-18,-6)),p+V((4,-30,-5))],1.53,0xeaa52e,'chest',7)
                    self.block(p+V((4,-30,-5)),(6,10,4),0xe4a73b,'chest')
        if high:
            for y in [904,919] if self.coat==2 else [913]:
                self.sew([self.surface(y,i*tau/74,1.5) for i in range(74)],1.24,0x2c221b if self.coat==2 else 0x151f2d,'hips',5,up=(0,1,0),closed=True)
    def parkaZip(self):
        main=[self.surface(896+558*i/48,0,4.7) for i in range(49)]
        main.extend([(x,y+7.6*sin(t*pi),z-9.1-5.91*sin(t*4.42)) for t in (.066,.161,.27,.36,.477,.552,.671) for x,y,z in [self.neck(t,0)]])
        self.sew(main,2,0x141b24,lumbar,9,wide=4.7,tall=2.6,roundness=.42)
        self.block((0,1526,-109),(12,14,8),0x1a1a1c,'chest')
        self.trim([(0,1529,-113),(0,1512,-118),(-3,1499,-120),(-5,1489,-121),(5,1489,-121),(3,1499,-120),(.7,1512,-118)],2.46,0xe6a839,'chest',21)
        self.block((0,1517,-117),(7.4,7.,4),0xa3631e,'chest')
        if self.detail:
            for side in [-1,1]:
                self.sew([(x+side*7.11,y,z+.41) for x,y,z in main],.83,0x202434,lumbar,5)
    def stormCollar(self):
        def knit(a,t):
            a*=tau;u=sin(a);b=cos(a)
            w,h,f=hcurve([(0,85,1430,1),(.3,77,1477,1),(.41,74,1489,1),(.48,81,1493,1),(.68,80,1510,1),(.81,76,1526,1),(.9,70,1523,.8),(1,66,1491,.64)],t)
            w+=1.65*sin(58*a)+1.94*sin(7*a+t*9.11)
            p=(w*u,h-8.6*b+1.5*sin(5*a),-6.-w*1.031*b)
            self.point(p,single(314+u*32,clip(707-t*56,668,703),f,.93),'chest')
        self.plane(18 if self.detail else 9,116 if self.detail else 29,knit)
        # The collar is a rolled band, sloping out to two forward points.
        def rolled(q,t):
            a=L(.094,2*pi-.094,q)
            front=abs(cos(a*.5));edge=bell(min(q,1-q),.037)
            u=sin(a);b=cos(a)
            w,y=hcurve([(0,75,1452),(.18,80,1487),(.282,86,1509),(.38,96,1512),(.51,113,1495),(.72,133,1467),(.812,139,1450),(.908,133,1444),(1,109,1461)],t)
            w+=2.26*sin(13*a+t*11)+1.53*sin(27*a+4*t)+1.21*sin(41*a+t*13.35)
            R=w*(1-.093*b*b)+6
            y-=front**4*L(3,33,s(.15,.86,t))+7*edge
            y+=8.11*sin(a)**2+7.43*s(.21,.66,t)
            x=u*(R+4.)+(-1 if q>.5 else 1)*edge*7.
            z=-b*(R+4.)-edge*10.
            color=texture(246+14*sin(a*5.71),clip(661+54*t-4*cos(a*8),668,707),
                      945+66*sin(1.82*a),clip(642+46*t,646,676),s(.3,-.3,b),.82+.14*s(.21,.7,t),.972)
            self.point((x,y,z),color,'chest')
        self.plane(22 if self.detail else 9,103 if self.detail else 24,rolled,False)
    def tacks(self):
        self.sew([self.surface(y,0,5.12) for y in [905+522*i/32 for i in range(33)]],2.33,0x4b2e1e,lumbar,7,wide=19.7,tall=3.71,roundness=.352)
        def tack(y,a):
            x,Y,z=self.surface(y,a,10.62 if a==0 else 3.64)
            j='chest' if y>1048 else 'hips'
            self.block((x,Y,z),(13.37,13.37,4.11),paint(0xad7742,1,.352),j,1.,ry=-a)
            if self.detail:self.block((x+sin(a)*2.63,Y,z-cos(a)*2.63),(9.4,9.4,1.72),paint(0x956535,1,.327),j,1.,ry=-a)
        for y in (910,968,1062,1154,1238,1322,1401):tack(y,0.)
        for d in (-1,1):
            tack(1302,.702*d)
            if self.detail:
                path=[self.surface(1291.-8*sin(pi*i/16),d*L(.294,1.123,i/16),2.63) for i in range(17)]
                self.sew(path,1.93,0x42291b,'chest',6)
                self.sew([(x,y+5.34,z) for x,y,z in path],.664,0xc4905c,'chest',5)
    def sleeveWeave(self,y,a,d):
        # UV switch on the inseam keeps the yellow sleeve binding continuous.
        t=s(790,1458,y)
        b=cos(a);side=sin(a)
        yy=L(579,111,(y-788.)/670)
        chart=[(116,462,6),(151,470,18),(203,485,28),(257,492,32),(309,502,33),(355,512,32),(422,516,34),(474,521,33),(540,527,29),(583,526,19)]
        if self.coat==2:
            chart=[(113,468,5),(154,478,15),(212,491,24),(283,495,32),(340,505,32),(386,514,32),(442,520,36),(501,523,34),(580,521,29)]
        x,w=hcurve(chart,yy)
        u=power(.73*side-.566*b,.86)
        U=x+w*u;B=941+(x-315)+w*power(.823*side+.421*b,.87)
        if d<0:U=629-U
        else:B=1882-B
        fold=.0
        if self.coat==1:
            d0=min(abs(yy+sin(3*a+.017*y)*5-z) for z in (171,227,282,342,395,446,505,558))
            fold=(7.73-7.6*bell(d0,7.4))*s(829,894,y)*s(1441,1378,y)
        if self.coat==2:yy+=628
        return texture(U,yy,B,yy,s(.212,-.216,b),.981-.213*s(.001,-.844,side),.63 if self.coat==1 else .816),fold
