import numpy as np
import wave
SR,DUR=44100,36
N_SAMPLES=round(SR*DUR)
rng=np.random.default_rng(33180)
mix=np.zeros((2,N_SAMPLES))
tau=2*np.pi
def span(d):return np.arange(round(d*SR))/SR
def layer(t0,x,g,pan=.5):
    lo=round(t0*SR);i=max(0,lo);a=max(0,-lo);n=min(len(x)-a,N_SAMPLES-i)
    if n>0:mix[:,i:i+n]+=x[a:a+n]*g*np.sqrt([[1-pan],[pan]])
def band(t,lo,hi):
    n=len(t);f=np.fft.rfftfreq(n,1/SR)
    a=np.fft.rfft(rng.standard_normal(n))
    a*=1/np.sqrt((1+(lo/(f+.1))**6)*(1+(f/hi)**6))
    y=np.fft.irfft(a,n)
    return y/y.std()
def env(t,a,b):return np.sin(np.clip(np.minimum(t/a,(t[-1]-t)/b),0,1)*np.pi/2)**2
def burst(pos,d,f,F,g,p,k=6):
    t=span(d);layer(pos,band(t,f,F)*env(t,.004,.04)*np.exp(-k*t/d),g,p)
t=span(DUR)
for p in [.09,.85]:
    layer(0,band(t,88,678)*(.82+.2*np.sin(t*2+p*4))+.17*band(t,1100,5500),.037,p)
shots=[(0,3.5,'road'),(3.5,5,'wheel'),(8.5,5.5,'coast'),(14,4,'stop'),(18,4,'hard'),(22,5.5,'skid'),(27.5,4.5,'cab'),(32,4,'road')]
for start,d,name in shots:
    t=span(d);a=env(t,.067,.157)
    v=np.ones_like(t)*.62
    tire=np.zeros_like(t)
    if name=='wheel':
        v*=0
        for lo,hi in [(0,.68),(1.19,2.01),(2.11,2.79),(3.46,4.24)]:
            z=span(hi-lo)
            layer(start+lo,(band(z,460,1770)+.34*band(z,2070,5200))*env(z,.08,.17),.049)
            if lo in [0,2.11]:burst(start+hi,.14,70,322,.298,.45)
    elif name=='coast':v=1-.183*np.minimum(t/5,1)
    elif name in ['stop','hard']:
        hard=name=='hard'
        q=np.maximum(0,t-(.017 if hard else .225))
        v=np.maximum(0,1-q/2.436)
        tire=env(t,.07 if hard else .51,.71)*np.clip((t-(0 if hard else .28))*7,0,1)*np.clip(v*5,0,1)
        burst(start,.19,58,372,.18,.5)
    elif name in ['skid','cab']:
        q=t*.5
        v=np.interp(q,[0,.7,1.3,2.2,2.75],[.81,.72,.601,.474,.45])
        tire=np.interp(q,[0,.27,.38,.72,1.21,1.58,2,2.23,3],[0,0,.53,.82,1,.79,.4,0,0])
        for j in [.3,.72]:burst(start+j*2,.195,364,3511,.22,.68)
    inside=name in ['wheel','cab']
    hz=28+v*(56 if name!='road' else 74)+1.29*np.sin(2.318*t)
    if name in ['skid','cab']:
        hz+=np.interp(q,[0,.67,.85,1.01,1.68,1.88,2.7],[0,0,41,84,81,35,12])
    ph=np.cumsum(hz)*tau/SR
    motor=sum(k*np.sin(j*ph+.04*np.sin(9*t)) for j,k in [(1,.58),(2,.31),(3,.15),(5,.083),(7,.026)])
    layer(start,(motor+.36*band(t,37,107))*a*(.47+.62*v),.26,.49)
    for pan in [.17,.83]:
        layer(start,(band(t,146,1654)+.29*band(t,3906,8554))*v*a,.039 if inside else .079,pan)
        if np.any(tire):
            p=np.cumsum(801+63*np.sin(24*t)+22*np.sin(73*t)+174*pan+v*112)*tau/SR
            layer(start,(.36*np.sin(p)+.1*np.sin(2*p)+.57*band(t,698,3277))*a*tire,.119 if inside else .163,pan)
t=span(DUR)
mix=np.tanh(mix*1.3)*env(t,.48,.77)
mix*=.676/max(.01,np.abs(mix).max())
assert mix.shape==(2,N_SAMPLES) and np.isfinite(mix).all() and .001<np.max(np.abs(mix))<1 and np.sqrt(np.mean(mix**2))>.001
with wave.open('build/audio.wav','wb') as w:
    w.setparams((2,2,SR,0,'NONE','NONE'))
    w.writeframes((mix.T*32767).astype('<i2').tobytes())
