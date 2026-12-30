import numpy as np
import wave
SR,DUR=44100,36
N_SAMPLES=round(SR*DUR)
rng=np.random.default_rng(318)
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
for pan in [.11,.89]:
    wind=(.89+.3*np.sin(t*.59+pan*6)+.17*np.cos(t*1.76))*(1-.33*np.exp(-((t-28)/3)**2))
    layer(0,env(t,1,1.4)*wind*(band(t,78,414)+.28*band(t,415,1520)),.034,pan)
for start,d,away in [(0,4.84,False),(31.04,4.96,True)]:
    t=span(d);v=t/d if away else 1-t/d
    a=env(t,.67,.94)*(.92-.57*v)
    phase=tau*np.cumsum(67+9*v+1.2*np.sin(t*1.97))/SR
    growl=(np.sin(phase)+.56*np.sin(phase*2.03)+.32*np.sin(phase*2.91)+.41*band(t,49,282))
    layer(start,a*growl,.122,.58)
    layer(start,a*(.34*band(t,980,3400)+band(t,274,918)),.054,.35)
for sec in [5.1,5.33,5.89,9.6,13.74,14.41,23.61,24.13]:
    t=span(.208);p=rng.uniform(.2,.8)
    freq=rng.uniform(2060,3140)+654*np.sin(t*23)+93*np.sin(t*197)
    layer(sec,np.sin(tau*np.cumsum(freq)/SR)*env(t,.042,.135),.027,p)
for j in range(6):
    at=8.761+.7933*j
    burst(at,.27,68,204,.159,.43+.13*(j%2),5)
    burst(at+.049,.28,422,3340,.081,.43+.13*(j%2),3.8)
    burst(at+.371,.36,860,4290,.036,.4,4)
for at,base,g,pan in [(16.94,581,.086,.56),(17.43,572,.061,.51),(18.82,586,.104,.47),(20.29,582,.075,.42)]:
    t=span(1.69)
    bell=sum(np.sin(t*tau*base*r)*np.exp(-k*t)*gain for r,k,gain in [(1,4,1),(1.61,6.1,.56),(2.746,8,.36),(4.35,9.98,.22)])
    layer(at,bell*env(t,.003,.16),g,pan)
    burst(at,.147,680,3880,.071,pan)
t=span(4.92)
layer(21.51,env(t,.41,.74)*band(t,355,2210),.031,.49)
for at in [21.83,22.62,23.71,24.19,25.53]:
    for j in range(10):
        burst(at+rng.uniform(0,.38),.14,rng.uniform(460,870),2310,.033,.67)
t=span(5.39)
layer(26.04,env(t,.33,.51)*band(t,1930,6140),.021,.62)
for at in rng.uniform(26.25,31.31,92):
    burst(at,rng.uniform(.031,.17),rng.uniform(440,1435),5900,rng.uniform(.024,.115),rng.uniform(.32,.8))
mix*=.88/max(.01,np.abs(mix).max())
assert mix.shape==(2,N_SAMPLES) and np.isfinite(mix).all() and .001<np.max(np.abs(mix))<1 and np.sqrt(np.mean(mix**2))>.001
with wave.open('build/audio.wav','wb') as w:
    w.setparams((2,2,SR,0,'NONE','NONE'))
    w.writeframes((mix.T*32767).astype('<i2').tobytes())
