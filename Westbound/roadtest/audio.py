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
shots=[(0,4,.16,3.8),(4,5,1,1.39),(9,5,1,1.89),(14,5,1,2.4),(19,4,1,4.1),(23,4,.08,4.3),(27,5,.72,2.57),(32,4,.16,3.9)]
for start,d,speed,brake in shots:
    t=span(d);a=env(t,.11,.23)
    v=speed*(1-np.clip((t-brake)/2.4,0,1))+.018*np.sin(9.37*t)
    hz=30+64*v+1.4*np.sin(3*t)
    q=np.cumsum(hz)*tau/SR
    block=sum(k*np.sin(n*q+.045*np.sin(19*t)) for n,k in [(1,.57),(2,.29),(3,.138),(5,.084),(7,.02)])
    layer(start,(block+.46*band(t,38,109))*a*(.54+.62*v),.255,.48)
    for p in [.17,.8]:
        layer(start,(band(t,210,2655)+.31*band(t,3580,8310))*v*a,.083,p)
    if brake<3:
        burst(start+brake,.61,350,7030,.122,.47,3.1)
        if start<14:
            t=span(2.36);z=np.cumsum(831+21*np.sin(t*19)+27*np.sin(t*42)-74*t)*tau/SR
            layer(start+brake,(np.sin(z)*.24+band(t,693,2941)*.52)*env(t,.34,.6),.072)
for start in [4.89,9.89,14.8]:
    burst(start,.167,520,1357,.19,.56)
    burst(start+.012,.13,1854,6170,.046,.44)
for start,gain in [(17.5,.69),(29.56,1.18)]:
    t=span(1.25)
    u=np.cumsum(35+76*np.exp(-t*12))*tau/SR
    layer(start,env(t,.005,.36)*np.exp(-4.23*t)*(.8*np.sin(u)+.57*band(t,43,202)),gain)
    for a,b,d,x,y in [(0,.58,.24,220,7800),(.028,.43,.44,117,1710),(.19,.14,.37,270,6804),(.38,.09,.48,431,6732)]:
        burst(start+a,d,x,y,b*gain,.53,5.2)
    for j in range(28):
        t=span(.21)
        layer(start+rng.uniform(.045,.871),np.sin(tau*rng.uniform(1314,6184)*t)*np.exp(-38*t)*env(t,.001,.055),rng.uniform(.014,.103)*gain,rng.random())
for p in [.16,.85]:
    t=span(4)
    layer(19,band(t,2163,7816)*env(t,.18,.23),.082,p)
    layer(23,band(t,660,1530)*np.sin(12*t)**6*env(t,.66,.13),.074,p)
    for j in range(48):burst(23+rng.uniform(.31,3.85),.11,361,4565,rng.uniform(.012,.088),p)
t=span(DUR)
mix=np.tanh(mix*1.3)*env(t,.48,.77)
mix*=.676/max(.01,np.abs(mix).max())
assert mix.shape==(2,N_SAMPLES) and np.isfinite(mix).all() and .001<np.max(np.abs(mix))<1 and np.sqrt(np.mean(mix**2))>.001
with wave.open('build/audio.wav','wb') as w:
    w.setparams((2,2,SR,0,'NONE','NONE'))
    w.writeframes((mix.T*32767).astype('<i2').tobytes())
