"""Sculpt the six adults in the reference sheet in an empty scene. Widths,
profile distances, folds, and surface controls are defined in physical mm.
No saved model, scan, depth map or proxy mesh is an input to this builder."""
from kernel import *
import random

# Per adult: front measurements on the supplied 512 px tiles: face centre,
# eye line and half separation, nasal sill, oral fissure, menton, trichion,
# front scale, temple/malar/gonial widths, bridge, mandible, eye aperture.
FRONT=[
 (262,196,66,297,347,446,62,.485,72,70.6,60.9,1.,1.,1.00),
 (261,210,66,308,356,451,61,.471,68,67,55.8,.91,.87,1.17),
 (262,193,67,292,343,452,47,.479,73.8,74.5,62.3,1.04,1.08,.89),
 (263,201,69,303,355,461,48,.468,72.5,71,61.3,.94,.97,1.07),
 (262,188,69,286,343,466,41,.451,71.7,71.9,62.9,1.06,1.08,.94),
 (264,203,67,303,355,455,41,.462,69,68.2,57.6,.949,.94,1.01)]
# Profile and rear landmarks captured independently from the front.
# X at the auditory canal / pupil / tagged cheek / nares / brow / lower lip.
PROFILE=[
 (234,210,306,347,435,83,192,273,204,324,255,239,405),
 (225,222,312,355,436,91,193,269,225,331,256,245,390),
 (203,213,308,347,449,75,161,247,199,335,256,228,382),
 (233,207,302,350,445,76,193,272,225,334,255,243,394),
 (217,202,295,345,450,71,178,258,199,319,254,238,404),
 (220,211,302,351,443,80,179,255,222,346,256,244,380)]
LABEL=['陆川','向晴','陈伯','卓玛','洛桑','江月']
HAIR=[0x211b19,0x231c19,0x655c58,0x251b19,0x211919,0x302521]
def tile(k,u,v):
    return ((512*(k%3)+clip(u,3,508))/1536,1-(512*(k//3)+clip(v,3,508))/1024)
def bitangent(a):return (V((0,1,0)) if abs(a.y)<.75 else V((1,0,0))).cross(a).normalized()

def portrait_material():
    p=Paint('人像 ｜ 日光皮肤与发丝')
    mats=[]
    for n,name in enumerate(['portraits','profiles','nape']):
        mats.append(p.texture(p.load(name+'.png'),['正面','侧面','后脑'][n],-1610,510-332*n))
    weights=p.attr('Projection',-1510,-543)
    a,b,c=p.separate(weights[0],-1210,-425)
    albedo=p.colour('MIX',mats[0],mats[1],a,-1130,442)
    albedo=p.colour('MIX',albedo,mats[2],b,-893,295)
    K=p.attr('Pigment',-900,-161)
    tex=p.colour('MIX',albedo,K[0],K[1],-654,207)
    tex=p.colour('MULTIPLY',tex,c,1.,-436,212)
    p.base(tex)
    p.link(weights[1],p.bs.inputs['Roughness'])
    p.bs.inputs['Subsurface Weight'].default_value=.043
    p.bs.inputs['Subsurface Scale'].default_value=.0031
    p.bs.inputs['Specular IOR Level'].default_value=.211
    bump=p.node('Bump',-371,-174)
    p.link(.158,bump.inputs['Strength']);p.link(.00031,bump.inputs['Distance'])
    p.link(albedo,bump.inputs['Height']);p.link(bump.outputs[0],p.bs.inputs['Normal'])
    return p.mat

class Portrait(Shell):
    def __init__(self,k,detail=1):
        super().__init__('%02d  %s · 头颈'%(k+1,LABEL[k]))
        self.k=k;self.female=k in (1,3,5);self.tied=self.female
        self.rng=random.Random(986239+k)
        self.detail=detail
        self.cx,self.eye,self.pd,self.nostrils,self.mouth,self.chin,self.line,self.K,W,M,J,self.nasal,self.sq,self.open=FRONT[k]
        self.X,self.ey,self.ns,self.ms,self.cs,self.hs,self.ear0,self.ear1,self.earUp,self.earLo,self.bx,self.by,self.nape=PROFILE[k]
        self.C=(self.chin-self.eye)*self.K;self.N=(self.nostrils-self.eye)*self.K
        self.L=(self.mouth-self.eye)*self.K
        self.E=self.pd*self.K
        self.T=(self.line-self.eye)*self.K
        self.height=self.C+[8,5,7,5.8,6.5,6][k]
        self.W=W
        self.crown=[-111,-113,-112,-120,-118,-115][k]
        self.H=[-108,-105,-104,-106,-109,-104][k]
        self.skin=0xb47e66
        self.moustache=k in (2,4)
        self.earD=[-4,-6,-7,-4,-5,-7][k]
        self.pScale=[2.135,2.23,2.222,2.124,2.193,2.239][k]
        self.dJaw=J
        self.halfEye=[16.2,15.4,16.2,16.,16.8,15.54][k]
        self.halfMouth=[28.3,26.3,29.,27.,28.2,26.4][k]
        # Four anchor planes define each horizontal section, pre-sculpt.
        # A local slope limiter keeps the jaw and nape independent.
        C,N,F=self.C,self.N,self.L
        neck=[55.4,48.,56.,51.7,56.2,49.9][k]
        zN=4 if self.female else 0
        self.ribs=[
          (self.H,.04,1,0,-1),(self.H+4,26.,31.,0,-27.),
          (-90,47.,65.,0,-58.),(-74,W*.829,83.7,-.7,-72.8),
          (-57,W*.941,91.9,-1.34,-84),(-35,W*.992,95.72,-2.,-90.5),
          (-18,W*.994,96.3,-2.4,-93.4),(-7,W*.988,92.75,-2.2,-94.),
          (0,W*.994,91.8,-2.,-92.8),(10,M*1.019,92.7,-2.,-90.8),
          (23,M*1.011,93.8,-2.1,-87.7),(N,M*.971,91.5,-3.4,-77.1),
          (F,J*1.053,91.6,-5.4,-64.7+zN),(F+14,J*.994,89.8,-8.,-58.4+zN),
          (C-15,J*.94,91.6,-10.,-55.54+zN),(C-6,neck,89.7,-9.,-54.4+zN),
          (C-1.35,neck*.98,84.1,-7.9,-54.2+zN),
          (C+1.52,neck*.958,76.12,-6.2,-54.2+zN),
          (C+1.81,neck*.952,69.4,-5.,-54.5+zN),
          (C+1.86,neck*.95,61.23,-4.7,-54.6+zN),
          (C+3.17,neck*.947,54.719,-4.,-55+zN),
          (C+7.6,neck*.944,50.95,-3.9,-55.54+zN),
          (C+16,neck*.958,49.6,-4.,-56.9+zN),(C+32,neck*1.01,47.5,-4.7,-60.44+zN),
          (C+57,neck*1.118,49.,-6.,-66.2+zN),(C+93,neck*1.413,60.,-7.,-75.)]
        self.vertMapping=[(self.crown,14),(self.H+4,30),(self.T,self.hs),(0,self.ey),
                   (N,self.ns),(F,self.ms),(C,self.cs),(C+32,465),(C+94,475)]
        self.backline=[(self.crown,13),(self.T,77),(0,self.by),(N,335),(C-20,self.nape),(C+17,448),(C+95,478)]
        self.widthline=[(-84,160),(-34,148),(0,W/self.K),(N,M/self.K-3),(F,J/self.K-3),
                      (C-22,J/self.K-13),(C-11,87),(C-4,59),(C,38),(C+18,35)]
        self.sideContour=[(0,W),(18,M*1.02),(43,M*.989),(F-5,J*1.061),(F+9,J*1.005),(C-19,neck*1.038),(C+1,neck*.955),(C+22,neck*.98),(C+50,neck*1.082),(C+93,neck*1.413)]
        self.table={}
        self.face()
        self.innerMouth()
        self.ears()
        if self.tied:self.knot()
        if detail:self.features()
        self.validate()
    def features(self):
        # Two curved waterlines, a dark lash root, lower-lid highlights and
        # a small reflected sky patch are bound to the palpebral opening.
        self.section('05  睑缘 · 睫毛')
        def eyePatch(x,z,push=.179):
            w=self.row_at(z)[0]
            return self.surfaceAt(math.asin(clip(x/w,-1,1)),z)+V((0.,0.,-push))
        def mark(v,move):
            self.delta('Blink',v,(0.,move,-.64))
        for d in (-1,1):
            for upper in (True,False):
                t=-.635 if upper else .635
                previous=None
                for j in range(4):
                    first=len(self.xyz)
                    for i in range(42):
                        x=i/41;taper=sin(x*pi)**.57
                        q=x*2-1
                        p=eyePatch(d*(self.E+q*self.halfEye),t,
                                  taper*(.096+.129*sin(j*pi/3)))
                        p.y+=(-1 if upper else 1)*taper*(j/3-.61)*(.498 if upper else .244)
                        rough=.468 if upper else .343
                        ink=(0x331f1c if self.female else 0x392824) if upper else 0xac705b
                        ids=self.add(p,self.solid(ink,rough,.886))
                        goal=self.height-(1.35-.986*q)*taper
                        mark(ids,goal-p.y)
                    if previous!=None:self.row(previous,first,42,False,upper!=(d>0))
                    previous=first
                if upper:
                    ran=self.rng
                    for j in range(39):
                        a=j/38
                        x=d*(self.E+(-.822+1.754*a)*self.halfEye)
                        p=eyePatch(x,t,.19)
                        length=(2.5 if self.female else 1.57)*ran.uniform(.57,1.3)*sin(a*pi)**.449
                        begin=len(self.xyz)
                        pts=[p+V((-d*length*.376*j,length*(.42*j*j-.115*j),-length*j)) for j in (0,.43,.77,1.)]
                        self.filament(pts,0x211615,.066)
                        for i in range(begin,len(self.xyz)):
                            mark(i,self.height-p.y-1.245)
            # Corneal catchlight is geometry with a low-roughness material.
            for l,q in enumerate([(-2.41,-.196,.553),(2.1,-.155,.236)]):
                off,t,r=q;center=eyePatch(d*self.E+off,t,.277)
                def glint(a,b):
                    p=center+V((r*b*cos(a*tau),r*.708*b*sin(a*tau),-.16*(1-b)))
                    colour=0xd4dee1 if not l else 0x8b8477
                    i=self.add(p,self.solid(colour,.264,.877))
                    self.delta('Blink',i,(0.,-2.,2.74))
                self.plane(3,10,glint)
        if self.k in (2,4):
            self.section('06  胡须')
            for n in range(272):
                r=self.rng
                d=r.choice([-1,1])
                if n<157:
                    x=d*r.uniform(.66,self.halfMouth*1.07)
                    t=r.uniform(self.L-14.6,self.L-7.4)
                    length=r.uniform(2.6,7.73)
                    move=d*length*.49
                else:
                    x=d*r.uniform(.18,32.5)
                    t=self.C-r.uniform(4,20.)
                    move=d*r.uniform(-.13,1.36);length=r.uniform(1.78,6.71)
                root=eyePatch(x,t,.15)
                first=len(self.xyz)
                pts=[root+V((-move*a,-length*a,-1.22*sin(2.87*a))) for a in (0.,.27,.64,1.)]
                ink=r.choice([0xa8a095,0xc6bbad,0x756963,0x544945] if self.k==2 else [0x281b15,0x36221d,0x221a14])
                self.filament(pts,ink,.105 if self.k==2 else .091)
                for j in range(first,len(self.xyz)):self.delta('Speak',j,(0.,-3.71 if n>=157 else .68,1.05 if n>=157 else -.34))
    def validate(self):
        n=len(self.xyz)
        if n>=65535:raise RuntimeError('head size '+str(n))
        assert self.xyz and all(math.isfinite(c) for q in self.xyz for c in q)
    def pos(self,x,t,d):return (-x,self.height-t,-d)
    def row_at(self,t):
        if t not in self.table:self.table[t]=hcurve(self.ribs,t)
        return self.table[t]
    def albedo(self,fx,fy,sx,sy,rx,ry,side=0,back=0,ao=1,rough=.66,tint=0,ink=0):
        k=self.k
        return (*tile(k,fx,fy),*tile(k,sx,sy),*tile(k,rx,ry),
                byte(side),byte(back),byte(ao),byte(rough),*rgb(ink),byte(tint))
    def solid(self,pigment,rough=.7,ao=1):return (0.,0.,0.,0.,0.,0.,0,0,byte(ao),byte(rough),*rgb(pigment),255)
    def sculpt(self,x,t):
        # The support of each volume is measured in millimetres, with swept
        # profiles for the side walls of the nose, mouth corners and alar folds.
        a=abs(x);u=a-self.E;n=t-self.N;k=self.k
        old=k in (2,4,5);g=self.nasal
        # Glabella, supraorbital ridges and the temporal groove
        d=2.17*tent(x,t+13,13,12)
        d+=[3.86,3.2,4.5,3.68,5.7,3.1][k]*tent(u,t+15.2+.071*u-.0035*u*u,24,7.41)
        d-=1.26*tent(a-60,t+4,10,16)
        d-=5.77*tent(u,t,19.5,11.54)
        d+=4.19*tent(u,t+.25,13.44,7.18)
        rim=((u/self.halfEye)**2)
        arc=max(0,1-rim)**.71
        above=-1.1-.072*u-4.86*arc*self.open
        below=.9-.046*u+3.45*arc*self.open
        d+=1.151*tent(u,t-above+.61,16,1.23)+.967*tent(u,t-below-.51,15.4,1.57)
        d-=.62*tent(u,t-above+2.8,16,1.63)
        d+=(1.45 if old else .776)*tent(u,t-9.1,17.1,3.16)
        d-=.784*tent(u+2,t-13.7,17.55,4.4)
        # Zygomatic arch, medial cheek volumes, hollow in front of masseter.
        d+=5.91*tent(a-47,t-20.5+.153*(a-47),18.4,18.9)
        d+=1.89*tent(a-24,t-28.,16,14.7)
        d-=2.15*self.sq*tent(a-52,t-self.L+6,14.6,22.17)
        d+=1.12*self.sq*tent(a-47,t-self.C+33,18,19.)
        # Nasion, dorsum, tip, columella and sculpted nostrils. The projection
        # and the actual silhouette are separate from the mapped skin.
        bridge=6.5+2.99*s(-6,32,t)
        d+=g*15.7*tent(x,n+20.3,bridge,32.)
        d+=g*2.23*tent(x,n+22.1,15.,28.)
        d+=g*12.35*tent(x,n+7.17,9.97,9.6)
        d-=1.83*tent(a-10.2,n+8.78,4.27,3.69)
        d+=g*10.56*tent(a-12.45,n+3.35,6.47,6.25)
        d-=g*3.11*tent(a-19.5,n+3.73,2.1,5.6)
        d+=4.92*tent(x,n-.59,4.44,4.19)
        d-=g*6.45*tent(a-10.12,n+1.14+.093*(a-10),3.6,2.49)
        d-=2.67*tent(x,n-5.98,16.,3.6)
        # Philtrum, nasolabial crease, cupid's bow, upper and lower vermilion.
        crease=a-20.3-.53*n+.0042*n*n
        d-=(1.85 if old else 1.1)*tent(crease,n-11,3.1,15.6)
        d+=1.39*tent(a-5,n-11.5,3.,8.33)-.48*tent(x,n-12.55,3.6,8.8)
        q=t-self.L;v=a/self.halfMouth
        d+=5.96*tent(x,q+5,28,20.8)
        d+=3.91*tent(x,q+3.78-.95*bell(x,3.64),22,3.95)
        d+=3.06*tent(x,q-5.35,19.03,4.74)
        d-=1.76*tent(x,q,22,.89)
        d-=1.52*tent(a-self.halfMouth,q,3.45,4.84)
        d-=2.49*tent(x,q-13.9,18.,6.37)
        d+=2.88*self.sq*tent(x,t-self.C+13.47,22.1,9.56)
        if k in (2,4):d+=2.24*tent(x,q+8,35,12)+2.31*tent(x,t-self.C+8,44,16)
        # Slight asymmetry is especially visible in the expression shapes.
        return (d+.37*math.sin(x*.072+.3*k)*bell(t-18,66))*s(self.C+1,self.C-3,t)
    def face(self):
        self.section('01  颅面 · 喉结 · 颈部')
        N,F,C=self.N,self.L,self.C
        # Face and occipital triangles are kept on a continuous quad strip.
        # Lip and palpebral openings have distinct rings at the same latitude.
        if self.detail:
            front,rear=68,60
            z=[*range(-102,-22,2),*range(-22,22,2),*range(22,32,3),
               *[N+off for off in (-15.5,-13,-11,-9,-7.1,-5,-3.7,-2.2,-1.4,-.5,.7,1.67,3.1,4.94,7,10,12.6)],
               *[F+off for off in (-10,-8,-6.7,-5.15,-4,-2.67,-1.44,0,1.3,2.5,4,5.3,6.7,8.6,11.3,13.5,16.1,19.5)],
               C-21,C-17,C-14,C-11,C-9,C-6,C-4,C-2.5,C-1.,C,C+.97,C+1.5,C+1.81,C+1.86,C+3.17,C+5.7,C+7.6,
               *[C+n for n in (9,11,15,20,24,28,32,38,44,50,60,73,93)]]
            extra=8
        else:
            front,rear=21,19
            z=[-93,-76,-60,-43,-27,-18,-12,-7,0,7,11,19,26,N-11,N-7,N-3,N,N+4,N+11,F-4,F,F+5,F+13,C-20,C-11,C-5,C,C+1.51,C+1.86,C+8,C+16,C+30,C+56,C+93]
            extra=2
        y=[self.H+.018]
        for t in sorted(z):
            if t-y[-1]>.38 or C+1.49<t<C+1.87:y.append(t)
        eyes=0 if 0 in y else min(y,key=lambda a:abs(a))
        lips=min(y,key=lambda a:abs(a-F))
        angles=[power(i/front,1.075)*pi*.5 for i in range(-front,front+1)]+[pi*.5+i*pi/rear for i in range(1,rear)]
        n=len(angles)
        self.stride=n;self.circ=angles;self.lines=[]
        prev=None
        for t in y:
            w,fr,side,rear=self.row_at(t)
            steps=extra if t in (eyes,lips) else 1
            for step in range(steps):
                ratio=step/(steps-1) if steps>1 else 1.
                tg=t+(1.27*(ratio-.5) if steps>1 else 0.)
                self.lines.append(tg)
                w,fr,side,rear=self.row_at(tg)
                row=len(self.xyz)
                for a in angles:
                    u=sin(a);b=cos(a);r=abs(u)
                    # Lift the corner of the mandible towards the ear; the
                    # throat flows underneath it and down into the jacket.
                    lift=s(F-7,C-4,tg)*s(C+43,C-7,tg)
                    delta=lift*(19.9*r**2.13+3.55*s(.0,-.81,b))
                    h=tg-delta
                    q=s(C-22,C+9,tg)
                    lateral=s(.97,.24,b)
                    nW=self.ribs[-5][1]
                    lateral=s(.974,.347,b)*s(19,49,h)
                    w0=L(w,hcurve(self.sideContour,h)[0],lateral)
                    m0=L(side,-4.31,lateral)
                    x=w0*u;xx=abs(x)
                    if b>0:
                        yoke=L(2.36,2.021,s(F,C+10,tg))
                        d=m0+(fr-m0)*clip(1-r**yoke)**.486
                        d=L(d,m0+(L(86.1,49.8,s(C-18,C+15,tg))-m0)*clip(1-r**yoke)**.486,
                            lateral*s(.48,.02,b)*s(C-24,C-11,tg)*s(C+49,C+14,tg))
                        # Tighten corners of the chin without losing the jaw.
                        d-=lift*6.15*r*r*s(.0,.76,b)
                        d+=s(C+3,C+15,t)*(3.16*tent(x,h-C-19.,8.,9.)+1.33*bell(xx-30-.19*(h-C),5.1))*s(.0,.49,b)
                    else:d=m0-b*(rear-m0)
                    mat=.68;ao=1.;ink=0;shade=0;shut=None;talk=None;grin=None
                    tx=self.cx+x/self.K;ty=self.eye+h/self.K
                    if b>0 and abs(t)<17.5:
                        q=(xx-self.E)/self.halfEye
                        if abs(q)<1:
                            span=clip(1-q*q)**.74
                            top=(-4.65-.24*sin(x*.182))*self.open*span
                            bottom=3.64*self.open*span
                            center=(-.019-1.08*q+.13*sin(x*.111))*span**.39
                            gap=s(17.54,.11,abs(t))
                            upper=t<0 or (t==eyes and step==0)
                            aperture=ratio if t==eyes else float(not upper)
                            seam=L(top,bottom,aperture)
                            sh=(center+seam-1.27*(aperture-.5)*span)*gap
                            h+=sh
                            ty+=sh/self.K
                            if t==eyes:
                                arc=math.sin(pi*ratio)
                                d+=1.33*span*arc
                                if step not in (0,steps-1):mat=.414
                            shut=(0.,(seam-1.294*span)*gap,-1.09*span*gap)
                            ao*=1-.047*span*bell(t+4.9,2.17)
                    lipShape=0;depthSpeech=0
                    if b>0 and abs(t-F)<19.7:
                        v=xx/self.halfMouth
                        if v<1.34:
                            shape=clip(1-v*v)**.67
                            slope=(-.862*min(1.,v*v)+.32*bell(x,5.07)-.16*bell(xx-12,6.16)+.128*sin(.059*x))*s(1.31,.854,v)
                            span=s(19.7,.28,abs(t-F))
                            val=ratio if t==lips else float(t>F)
                            h+=span*(slope-(val-.5)*.84*shape)
                            ty+=(slope-(val-.5)*.84*shape)*span/self.K
                            if t==lips and shape>.007:
                                cavity=sin(pi*ratio)*shape**.65
                                d-=.027*cavity
                                depthSpeech=3.99*cavity
                                if step not in (0,steps-1):
                                    ink=0x2c1113 if ratio>.46 else 0x502424;shade=.91*shape;ao=.847
                            lipShape=shape*span
                            if shape>.0:
                                mat=.539 if abs(t-F)<8 else .68
                                talk=(.4-1.44*val)*4.97*lipShape
                    if b>0 and t<C+7:
                        d+=self.sculpt(x,h)*s(.992,.786,r)
                    # Use the true source throat rather than the underside
                    # of the photographed chin. Occlusion follows the collar.
                    neck=s(C-1.1,C+2,tg)
                    ao*=1-.38*neck*s(-.23,.72,b)-.216*s(C+11,C+54,t)
                    mat-=.112*tent(x,t-N+8.4,13.,11.1)
                    sideY=hcurve(self.vertMapping,h)[0]
                    sideX=self.X+(d-self.earD)*self.pScale
                    backY=hcurve(self.backline,h)[0]
                    limit=L(137,88,s(230,405,backY))
                    backX=self.bx-clip(x*1.83,-limit,limit)
                    sideX=clip(sideX,124+s(9,77,h)*37,388 if self.k in (0,3) else 372)
                    if self.k==2:sideX=clip(self.X+(d-self.earD)*2.1,119,344)
                    # Below the eyes the cheeks are lit from only one side
                    # in the profile study. Bias the transition to the temple.
                    mixture=s(.748,.298,b)
                    mixture=L(mixture,s(.793,.435,b),s(14.,58.,t))
                    extent=hcurve(self.widthline,h)[0]
                    border=s(extent*.862,extent*1.006,abs(tx-self.cx))
                    if tg>F-9:mixture=max(mixture,border*s(F-9,F+7,tg))
                    backs=s(-.25,-.814,b)
                    frontNeck=self.cx+x*.71/self.K
                    ty=L(ty,min(502,self.chin+17.8+max(0,t-C)*.683),neck)
                    tx=L(tx,frontNeck,neck)
                    mixture=L(mixture,s(.775,.122,b),neck*s(-.08,.8,b))
                    if self.k in (2,4):mixture*=1-.43*s(44,80,t)*s(.32,.68,b)*(1-neck)
                    if b<-.07:
                        backs=max(backs,s(-.038,-.415,b)*s(87,53,tg))
                    if b<.0:
                        sideX=L(sideX,clip(sideX,166,350),s(35,65,h))
                    if t>C-7:
                        sideX=clip(sideX,160,336)
                        sideY=min(461,sideY)
                        backX=clip(backX,176,336)
                    if t>C+5:ao*=.918+.092*bell(xx-29.,5.4)
                    if tg<97 and (tg<-21 or b<.786):
                        x,h,d,g=self.cranial(a,h,x,d)
                        mat=L(mat,.744,g)
                        # Front, profile and back are registered by their own
                        # measurements. Preserve the soft hairline on skin.
                        if h<self.T+4:
                            ty=L(6.4,self.line+4/self.K,clip((h-self.crown)/(self.T+4-self.crown)))
                            tx=self.cx+x/self.K*.956
                        if tg< -14:
                            mx=hcurve([(3,127),(32,145),(74,181),(142,170),(184,156)],ty)[0]
                            tx=clip(tx,self.cx-mx,self.cx+mx)
                            sideX=self.X+(d-self.earD)*self.pScale
                            sideY=hcurve(self.vertMapping,h)[0]
                            left=hcurve([(8,194),(39,135),(72,108),(141,89),(201,79)],sideY)[0]
                            right=hcurve([(8,296),(40,357),(72,384),(98,381),(148,366),(207,355)],sideY)[0]
                            sideX=clip(sideX,left,right)
                            backY=hcurve(self.backline,h)[0]
                            m=hcurve([(12,55),(32,88),(65,124),(108,145),(184,151),(227,144)],backY)[0]
                            backX=self.bx+clip(-x*1.744,-m,m)
                            wg=s(-13,-38,tg)
                            mixture=L(mixture,s(.849,.398,b),wg)
                        if tg<-53:ao*=.993
                        # Root pigment binds slight differences in exposure.
                        shade=max(shade,.062*g)
                        if g>.01:ink=HAIR[self.k]
                    v=self.add(self.pos(x,h,d),self.albedo(tx,ty,sideX,sideY,backX,backY,mixture,backs,ao,mat,shade,ink))
                    if self.detail:
                        if shut:self.delta('Blink',v,shut)
                        if t>F-18 and b>.06:
                            jaw=s(F-1,F+14,t)*s(C+19,C+1,t)*s(.05,.801,b)
                            travel=(talk if talk is not None else 0)-jaw*3.62
                            self.delta('Speak',v,(0.,travel,1.34*jaw+depthSpeech))
                            smirk=tent(xx-self.halfMouth,t-F,16.5,14)
                            self.delta('Smile',v,(-math.copysign(smirk*2.19,x),smirk*3.77,1.28*smirk))
                if prev!=None:self.row(prev,row,n)
                prev=row

        self.adjustJaw()
    def innerMouth(self):
        if not self.detail:return
        self.section('02  齿弓和唇内侧')
        # Short continuous upper incisal edge, seated behind the inner upper lip.
        def arch(u,v):
            x=(u*2-1)*22.3
            d=93.134-.00926*x*x
            h=self.L-2.23+v*3.35+.031*abs(x)
            q=self.add(self.pos(x,h,d),self.solid(0xd6b492,.43,.422))
            self.delta('Speak',q,(0,1.11,.07))
        self.plane(4,23,arch,False,True)
    def ears(self):
        # Physical left and right shells. The helix follows a traced outer
        # contour. Two return loops and an embedded root make a genuine back.
        self.section('03  耳甲腔 · 对耳轮 · 耳垂')
        loop=[(-8,-27),(1,-28),(9,-25),(13,-21),(14,-15),(11,-6),
              (14,1),(16,8),(18,16),(17,22),(13,26),(6,26.5),(-2,22.6),
              (-10,15.4),(-15,6),(-17,-4),(-17,-14),(-14,-21)]
        q=list(map(V,loop))
        def shape(t):
            f=len(q)*t;i=int(f);f-=i
            a,b,c,d=(q[(i+j)%len(q)] for j in range(-1,3))
            return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
        for side in [-1,1]:
            n=58 if self.detail else 19
            prev=None
            rows=[(max(.001,i/20),0.) for i in range(21)]+[(.995,.17),(.967,.32),(.885,.54),(.69,.73),(.483,.84),(.21,.91),(.016,1.)]
            if not self.detail:rows=rows[::3]+[rows[-1]]
            for ri,(r,bend) in enumerate(rows):
                a0=len(self.xyz)
                for j in range(n):
                    xx,yy=shape(j/n);u=xx*r;v=yy*r
                    # Rotation of the pinna out from the head, not a flat disc.
                    h=(self.earUp+self.earLo-2*self.ey)*.227+v
                    d=self.earD+u*.936+2.96*bend
                    w=L(5.8,7.2,s(14,-15,v))-.333*u-.044*v
                    w+=2.59*bell(r-.872,.102)-1.63*bell(r-.689,.097)
                    w+=1.7*tent(u+6,v+3,3.01,10.81)+2.44*tent(u-9,v-4,3.29,4.83)
                    w+=.99*tent(u+2,v+14,7.3,2.61)
                    w-=3.13*tent(u-2.79,v-1.13,6.21,6.36)
                    w+=1.6*tent(u-7.8,v-18,7.71,5.73)
                    if bend>0:w=L(w,1.23-.29*u-14.2*bend,min(1,2.23*bend))
                    w-=6.41*s(7.23,14.68,u)
                    x=(self.W+w)*side
                    trig=s(23,13,v)*s(12.,-.7,u)
                    sideU=L(self.ear0+1.210,self.ear1-1.07,(u+17.2)/35.4)
                    sideV=L(self.earUp+1.84,self.earLo-1.41,(v+28.1)/54.65)
                    fx=self.cx+side*clip(self.W/self.K+15.14+(w-5.49)*1.178,148.,182.-max(0,v)*.53)
                    fy=self.eye+max(-7,h/.483)
                    rx=self.bx-side*clip(148.+.84*w,141.,157.)
                    ry=self.by+h*1.93
                    # Warm transmitted light on the lobe, concha shaded.
                    sideMix=.981-.28*s(.77,.95,r)*s(-6,-13,u)-.52*s(.93,.78,r)*bend
                    back=s(.14,.38,bend)
                    occlusion=1.-.21*s(.2,.73,bend)
                    idx=self.add(self.pos(x,h,d),self.albedo(fx,fy,sideU,sideV,rx,ry,sideMix,back,occlusion,.611))
                if prev!=None:self.row(prev,a0,n,True,side==1)
                prev=a0

    def edge(self,a):
        # Measured root distribution. Temple, notch above ear, nape and
        # frontal hairline are continuous, with a deliberately uneven part.
        c=cos(a)
        lip=hcurve([(-1,89),(-.661,84),(-.407,74),(-.306,54),(-.241,18),(-.157,-3.87),
             (.02,-6.6),(.16,3),(.298,28),(.346,31.1),(.431,-11.9),
             (.501,-19.4),(.628,-36.),(.731,-57.),(.84,self.T-1.9),(.944,self.T-3.2),(1,self.T) ],c)[0]
        return lip+.73*sin(19*a+.53*self.k)+.477*sin(33*a)+1.75*sin(3*a+self.k)
    def cranial(self,a,t,x0,d0):
        # One continuous skin and scalp surface. Volume and colour are
        # feathered across the hairline, with no separate outer hair shell.
        u,c=sin(a),cos(a);k=self.k
        r=self.edge(a)-t
        g=s(-.99,23.65,r)
        crown=s(-39,self.H,t)
        amount=[7.6,6.9,4.9,7.7,7.9,6.81][k]
        top=s(self.H+1,self.H+22,t)
        lift=s(-.42,.88,c)*s(-55,-89,t)
        nape=s(-.11,-.81,c)*s(-7,55,t)
        rough=(.966*sin(14*a+.041*t+1.1*cos(4*a-.061*t))+
                .464*sin(29*a+.144*t)+.35*sin(38*a-.047*t+3.7*cos(a*9.)))
        k1=g*(amount+4.11*lift-3.3*nape+rough)*top
        d=d0+c*k1
        x=x0+u*k1
        # Vary the quiff across the part. The top ring converges to one point.
        h=t-(self.H-self.crown)*crown
        h-=lift*top*(1.61*rough+3.41*sin(a*3.3+k)-1.17*sin(a*6.18))
        return x,h,d,g
    def adjustJaw(self):
        # Distribute the chin-to-throat arc over the lateral jaw. Smoothing
        # is limited to the lower neck, excluding the lip, teeth and chin pad.
        n=self.stride;rows=len(self.lines)
        pts=[V(v) for v in self.xyz]
        mask=[]
        for j,t in enumerate(self.lines):
            if t<=self.L+7 or j>=rows-1:continue
            for i,a in enumerate(self.circ):
                w=.86*s(self.L+7,self.C-8,t)*s(.982,.231,cos(a))*s(self.C+72,self.C+15,t)
                if w>.001:mask.append((j*n+i,j*n+(i+1)%n,j*n+(i-1)%n,w))
        for _ in range(26 if self.detail else 4):
            new=pts.copy()
            for i,r,l,w in mask:
                p=(pts[i-n]+pts[i+n])*.376+(pts[r]+pts[l])*.124
                new[i]=pts[i].lerp(p,w)
            pts=new
        for i,_,_,_ in mask:self.xyz[i]=tuple(pts[i])
    def surfaceAt(self,a,h):
        # World-space guide attachment. Sample the already sculpted head,
        # using the same polygon orientation on both sides of the part.
        from bisect import bisect_right
        a=(a+pi*.5)%tau-pi*.5
        q=self.circ;n=self.stride
        j=clip(bisect_right(q,a)-1,0,n-1)
        w=(a-q[j])/((q[j+1] if j+1<n else q[0]+tau)-q[j])
        v=self.lines
        idx=clip(bisect_right(v,h)-1,0,len(v)-2)
        r=clip((h-v[idx])/(v[idx+1]-v[idx]))
        def row(m):
            i=m*n
            return V(self.xyz[i+j]).lerp(V(self.xyz[i+(j+1)%n]),w)
        return row(idx).lerp(row(idx+1),r)
    def knot(self):
        k=self.k
        pony=k==1
        if pony:
            stages=[(47,8,11,-75),(56,17,16,-82),(63,12,11,-89),(75,19,19,-93),
                    (91,26,24,-95),(111,31,28,-94),(139,33,26,-92),(161,31,22,-94),
                    (193,22,16,-96),(211,12,9,-101),(222,1,2,-109)]
        else:
            stages=[(31,2,2,-75),(39,22,19,-77),(52,38,31,-80),
                    (71,47,37,-85),(91,46,36,-80),(107,31,26,-76),(114,17,17,-72),(118,1,1,-71)]
        H,W=(29,60) if self.detail else (12,21)
        self.section('05  低马尾' if pony else '05  发髻')
        def behind(u,v):
            t=L(stages[0][0],stages[-1][0],v)
            a=u*tau;w,h,d=hcurve(stages,t)
            noise=sin(11*a+v*7.+k)+.73*sin(19*a-4.4*v)
            x=(w+noise)*sin(a)+2.11*sin(v*7.2)
            depth=d+(h+noise)*cos(a)
            if pony:
                t+=v**9*(4.16*noise+2.9*sin(a*7))
                by=clip(328+(t-47)*1.13,315,505)
                sx=clip(79+(depth+95)*1.389,51,111)
                sy=clip(325+(t-47)*1.19,321,501)
                bx=256-x*1.82
            else:
                sx=clip(105+(depth+81)*1.9,67,149);sy=clip(299+(t-37)*1.62,309,425)
                bx=255-1.898*x;by=clip(301+(t-31)*1.678,299,444)
            q=self.add(self.pos(x,t,depth),self.albedo(0,0,sx,sy,bx,by,1,s(.21,-.814,cos(a)),.859,.68,.13,HAIR[k]))
            if pony:self.delta('Sway',q,(-22*v*v,-3*v,-3*v*v))
        self.plane(H,W,behind)
    def filament(self,pts,colour,r=.14,corners=3):
        vs=list(map(V,pts));m=len(pts);ax=bitangent((vs[1]-vs[0]).normalized())
        pigment=self.solid(colour,.625)
        for i,p in enumerate(vs):
            t=(vs[min(i+1,m-1)]-vs[max(i-1,0)]).normalized()
            bx=t.cross(ax).normalized();ax=bx.cross(t).normalized()
            radius=r*(1-.85*(i/(m-1))**1.81)
            n=len(self.xyz)
            for j in range(corners):
                a=j*tau/corners
                self.add(p+radius*(cos(a)*ax+sin(a)*bx),pigment)
            if i:self.row(n-corners,n,corners,True,True)
    def emit(self):
        # Signed coordinates are quantised at 50 microns. Pigment and three
        # sets of UVs are sufficient for material changes without rebuilding.
        stream=bytearray()
        for p,q in zip(self.xyz,self.info):
            stream.extend(struct.pack('<3h6H8B',*map(qmm,p),*map(encodeUV,q[:6]),*q[6:]))
        return dict(name=LABEL[self.k],data=b64(stream),bands=self.bands(),keys=self.keys())
    def object(self,collection,material):
        geo=self.mesh()
        geo.materials.append(material)
        for i,name in enumerate(['正面','侧面','后脑']):self.uv(geo,name,[r[i*2:i*2+2] for r in self.info])
        geo.uv_layers.active_index=0
        self.attr(geo,'Projection',[tuple(x/255 for x in r[6:10]) for r in self.info])
        self.attr(geo,'Pigment',[(*map(linear,r[10:13]),r[13]/255) for r in self.info])
        ob=bpy.data.objects.new(self.name,geo);collection.objects.link(ob)
        self.group(ob);self.shape(ob)
        return ob
