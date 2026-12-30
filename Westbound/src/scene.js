import * as T from 'three'
import reliefURL from './terrain.webp'
import {sin,cos,max,min,abs,PI,TAU,noise,rand,clamp,lerp,smooth,pf} from './route'
export const V=(x,y,z)=>new T.Vector3(x,y,z), col=x=>new T.Color(x)
export const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.075,6900)
export const canvas=document.getElementById('land'), renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
scene.fog=new T.FogExp2(0xffe6cb,.0014)
export function resize(q=1){
 let w=innerWidth,h=innerHeight
 renderer.setPixelRatio(min(devicePixelRatio*(q===0?.78:1),[1040,1680,2400][q]/w,2))
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
 renderer.shadowMap.enabled=q>0
}
export const sun=new T.DirectionalLight(0xffeacc,2.45),hemi=new T.HemisphereLight(0xc7e2ff,0xe8c8b6,1.58)
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.029;sun.shadow.bias=-.00024
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:320});sun.shadow.camera.updateProjectionMatrix()
scene.add(hemi,sun,sun.target)
const texcanvas=(n,fn)=>{let c=document.createElement('canvas');c.width=c.height=n;let ctx=c.getContext('2d');fn(ctx,n);let t=new T.CanvasTexture(c);t.wrapT=t.wrapS=T.RepeatWrapping;return t}
export const grain=texcanvas(512,(c,N)=>{
 let r=rand(1088),d=c.createImageData(N,N)
 for(let i=0;i<d.data.length;i+=4){d.data[i]=r()*255;d.data[i+1]=r()*255;d.data[i+2]=r()*255;d.data[i+3]=255}c.putImageData(d,0,0)
})
export const shadowTex=texcanvas(128,(c,n)=>{let g=c.createRadialGradient(64,64,4,64,64,64); g.addColorStop(0,'#000000ec');g.addColorStop(.46,'#000000ae');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,n,n)})
export const haloTex=texcanvas(128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffffff');g.addColorStop(.18,'#ffffff74');g.addColorStop(.45,'#ffffff23');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)})
export function shadow(rx,rz,y=.017){const m=new T.Mesh(new T.PlaneGeometry(rx,rz),new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.82,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.position.y=y;m.rotation.x=-PI/2;return m}
const relief=new T.TextureLoader().load(reliefURL)
relief.colorSpace=T.SRGBColorSpace;relief.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
export const skyVars={surfaceTex:{value:relief},sunDir:{value:V(0,.5,-.7).normalize()},horizon:{value:col(0xffd8b3)},zenith:{value:col(0x3b79b0)},sunTint:{value:col(0xffd8a9)},mist:{value:scene.fog.color},fogD:{value:.0014},timeF:{value:0},dayF:{value:1},warm:{value:0},overcast:{value:0},wet:{value:0},snowRoad:{value:0},frost:{value:0},alt:{value:.9},tNoise:{value:grain},carP:{value:V(0,0,0)},front:{value:V(0,0,-1)},lamps:{value:0},night:{value:0}}
const glsl = `
uniform vec3 sunDir,horizon,zenith,sunTint,mist,front,carP;
uniform float fogD,timeF,dayF,overcast,warm,wet,snowRoad,frost,alt,lamps,night;
uniform sampler2D tNoise;
uniform sampler2D surfaceTex;
vec3 patchColor(vec2 pos,vec2 tile){
  vec2 uv=tile*.5+.011+.478*(1.-abs(2.*fract(pos*.5)-1.));
  return texture2D(surfaceTex,uv).rgb;
}
float valueOf(vec3 color){
  return dot(color,vec3(.26,.65,.09));
}
float N(vec2 q){vec2 i=floor(q),f=fract(q);return texture2D(tNoise,(i+f*f*(3.-2.*f)+.5)/512.,-12.).r;}
float ridge(vec2 q){return abs(N(q)-.5);}
float fbm(vec2 p){
 mat2 a=mat2(1.73,1.18,-1.18,1.73);float v=0.;
 v+=N(p)*.53;p=a*p;v+=N(p)*.25;p=a*p;v+=N(p)*.124;p=a*p;v+=N(p)*.062;p=a*p;v+=N(p)*.034;
 return v;
}
vec3 skybase(vec3 v){
 float h=clamp(v.y,0.,1.);float d=max(0.,dot(v,sunDir));
 vec3 base=mix(horizon,zenith,pow(h,.57));
 base+=sunTint*(pow(d,7.)*.35+pow(d,46.)*.41+pow(d,280.)*.65)*(1.-overcast*.9);
 return base;
}
vec3 atmosFog(vec3 p,vec3 val){
 vec3 d=p-cameraPosition;float t=length(d)*fogD;
 vec3 h=mist+sunTint*pow(max(0.,dot(normalize(d),sunDir)),6.)*.19*(1.-overcast);
 return mix(val,h,1.-exp(-t*t*.56-t*.28));
}
vec3 beam(vec3 p){
 vec3 d=p-carP;
 float f=dot(front.xz,d.xz);
 float q=abs(d.x*front.z-d.z*front.x);
 float l=(1.-smoothstep(.7,1.45+max(0.,f)*.36,q))*smoothstep(.8,3.,f)*(1.-smoothstep(5.,52.,f))*(1.-smoothstep(1.5,5.0,abs(d.y)));
 return vec3(1.,.94,.78)*l*lamps*(.37-.275*dayF);
}
`
const sky=new T.Mesh(new T.SphereGeometry(4200,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyVars,
vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:glsl+`
varying vec3 v;
void main(){
 vec3 dir=normalize(v);float h=max(0.,dir.y),dp=max(0.,dot(dir,sunDir));
 vec3 c=skybase(dir);
 vec2 proj=dir.xz/(h+.024);
 vec2 skyUV=proj*1.12+vec2(timeF*.004,0.);
 float f=fbm(skyUV*vec2(.68,1.2));
 float clouds=smoothstep(.54-overcast*.24,.77-overcast*.18,f+N(skyUV*18.)*.035);
 float low=smoothstep(.018,.16,h);
 float bright=dayF*(1.-overcast*.53);
 vec3 cloudColor=mix(vec3(.048,.06,.102),mix(vec3(.97,.95,.89),vec3(.51,.6,.72),smoothstep(.62,.9,f)),bright);
 cloudColor=mix(cloudColor,sunTint*(.7+dp*.44),warm*.67);
 float star=step(.9972,texture2D(tNoise,dir.xz*1.15).g);
 c+=night*star*smoothstep(0.,.4,h)*.76;
 c=mix(c,cloudColor,clouds*low*.88);
 c+=vec3(1.,.89,.66)*smoothstep(.99977,.99989,dp)*2.35*(1.-overcast*.98);
 c+=sunTint*pow(dp,1170.)*(1.-overcast)*.5;
 c=mix(c,horizon,smoothstep(.0,.11,-dir.y));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`}))
sky.renderOrder=-100;sky.frustumCulled=false;scene.add(sky)
// Three uneven rings of peaks. Lighting and the snow line follow the surface normals.
function mountains(k){
 const x=[],idx=[],N=856,H=48,r=640+530*k
 for(let j=0;j<=H;j++)for(let i=0;i<=N;i++){
  const t=i*TAU/N,f=j/H,c=cos(t),a=sin(t),u=c*(8+f*5)+k*15,v=a*(8+f*5)
  const ridge=1-abs(noise(c*2.67+k*81,a*2.67)-.5)*2
   const ridgeB=1-abs(noise(c*6.7-k*17,a*6.7-28)-.5)*2
   const crest=.164+.226*ridge**2+.16*ridgeB+.374*noise(c*3.48+k*43,a*3.48+20)+.087*noise(c*13,a*13)
   const center=.654+.156*noise(c*4.1+k*35,a*4.1)
   const teeth=.039*(1-abs(noise(u*2.33,v*2.33)-.5)*2)+.026*noise(u*6,v*6)+.0081*noise(u*16,v*16)
  const r1=r*(.32+1.25*f)+90*noise(c*4+k,a*4)
  const h=r*(max(0,1-abs(f-center)*1.62)*crest*.659+teeth-.159)
  x.push(a*r1,h,-c*r1)
  if(j*i){let d=j*(N+1)+i;idx.push(d-N-2,d,d-1,d-N-2,d-N-1,d)}
 }
 let g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(x,3));g.setIndex(idx);g.computeVertexNormals()
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...skyVars,band:{value:k},rad:{value:r}},side:T.DoubleSide,
 vertexShader:`varying vec3 p;varying vec3 n;void main(){p=position;n=(modelMatrix*vec4(normal,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:glsl+`
 varying vec3 p;varying vec3 n;uniform float rad;uniform float band;
 void main(){
  vec3 nn=normalize(n); if(nn.y<0.)nn=-nn;
  float y=p.y/rad;
   vec2 uv=vec2(atan(p.x,-p.z)*93.,length(p.xz)*.041+p.y*.048);
   float m=fbm(uv*.335);
   float fine=fbm(uv*2.8+vec2(m*.77));
   float spur=abs(2.*fbm(vec2(uv.x*.94+fine*.29,uv.y*.374))-1.);
   float seam=abs(2.*N(uv*vec2(1.89,.87)+fine*.92)-1.);
   vec3 detail=patchColor(uv*vec2(.14,.186)+m*.6,vec2(1.,0.));
   float flake=valueOf(detail);
   float slope=clamp(abs(nn.y)*.87+fine*.4-.2+flake*.54-.09,0.,1.);
   float lit=max(0.,dot(nn,sunDir)*.69+.097*flake+.48*(m-.46));
   float occlusion=.74+.39*spur+.18*seam+.47*(fine-.43);
   vec3 rock=mix(vec3(.052,.089,.084),vec3(.18,.158,.143),smoothstep(.02,.24,y));
   rock*=clamp(.37+1.7*detail+vec3(.38*m+.24*fine),.24,1.57);
   float line=y+.127*slope+.14*m+.04*fine+alt*.116+band*.017+frost*.071+.12*flake;
   float snow=smoothstep(.544,.591,line)*smoothstep(.16,.68,slope+.51*spur+.22*seam-.18);
   vec3 ice=mix(vec3(.36,.49,.62),vec3(.852,.896,.937),smoothstep(.44,.833,m*.57+fine*.42+flake*.66));
   vec3 albedo=mix(rock,ice,snow)*occlusion;
   vec3 base=albedo*(vec3(.34,.474,.66)*(.072+dayF*.68)+sunTint*lit*(1.-overcast*.86)*1.19);
   float haze=clamp(.107+band*.128+max(0.,.191-y)*1.78+overcast*.58+(1.-alt)*.46,.07,.989);
   vec3 valley=mix(mist,vec3(.38,.56,.72)*dayF,.39*dayF);
   base=mix(base,valley+sunTint*pow(max(dot(normalize(p),sunDir),0.),5.)*.20,haze);
   gl_FragColor=vec4(base,1.);
  #include <colorspace_fragment>
 }`}))
 m.renderOrder=-80-k;scene.add(m);return m
}
const ranges=[mountains(0),mountains(1),mountains(2)]
export const waterMat=new T.ShaderMaterial({uniforms:skyVars,side:T.DoubleSide,
vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:glsl+`
varying vec3 w;
void main(){
 vec3 eye=normalize(w-cameraPosition);vec2 p=w.xz*vec2(.58,1.92);
 float n=fbm(p+timeF*.37);float ripples=N(p*3.-timeF*.6);
 vec3 r=reflect(eye,normalize(vec3(.07*n-.035,1.,.09*ripples-.045)));
 vec3 tint=mix(vec3(.019,.225,.232)*(.078+dayF*.81),skybase(r),pow(1.-abs(eye.y),5.)*.62);
 tint*=.8+.29*n+.12*ripples;tint+=sunTint*pow(max(dot(sunDir,r),0.),210.)*.9;
 gl_FragColor=vec4(atmosFog(w,tint),1.);
 #include <colorspace_fragment>
}`})
// Use actual shadow mapping for the tarmac, vegetation, rock and houses.
export function surface(type,opts={}){
 let mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,...opts})
 mat.customProgramCacheKey=()=>type
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,skyVars)
  shader.vertexShader='varying vec3 wPos; varying vec3 objN;\n'+shader.vertexShader.replace('#include <project_vertex>',`
  vec4 w4=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  w4=instanceMatrix*w4;
  #endif
  wPos=(modelMatrix*w4).xyz; objN=normal;
  #include <project_vertex>`)
  let frag=glsl+'\nvarying vec3 wPos; varying vec3 objN;\n'+shader.fragmentShader
  const tex=type==='apron'?`
    vec2 at=wPos.xz;
    float noiseV=texture2D(tNoise,at*.0535).r;
    float grain=texture2D(tNoise,at*.226).g;
    float streak=N(at*.6)+N(at*.11)*1.3;
    float nearG=1.-smoothstep(13.,43.,distance(wPos,cameraPosition));
    float wetCell=smoothstep(.29,1.73,streak*.64+noiseV*.5);
    vec2 slabs=abs(fract(at/vec2(11.,16.))-.5);
    float cracks=1.-smoothstep(.0001,.002+max(fwidth(at.x),fwidth(at.y))*.054,min(slabs.x,slabs.y));
    diffuseColor.rgb*=.563+noiseV*.45+grain*.348*nearG+streak*.15-.28*cracks;
    diffuseColor.rgb*=1.-wet*(.35+.25*wetCell);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.625,.712,.81)*(.718+noiseV*.24),snowRoad*(.27+.61*wetCell));
   `:type==='earth'?`
    vec2 xy=wPos.xz+wPos.y*.37;
    float g=fbm(xy*.16);
    float r=N(xy*4.);
    float lines=sin(wPos.y*3.+g*7.);
    float granite=smoothstep(.2,.7,1.-abs(objN.y));
    float grain=texture2D(tNoise,xy*.175).r;
    float turf=texture2D(tNoise,xy*vec2(.049,.095)+g*.081).g;
    float dune=smoothstep(.37,.73,N(xy*.37+g));
    float detail=1.-smoothstep(4.,40.,distance(wPos,cameraPosition));
    diffuseColor.rgb*=.57+g*.6+r*.22+.145*lines*granite+.094*dune;
    diffuseColor.rgb*=mix(1.,.55+.45*grain+.46*turf,detail);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.14,.915,.75),dune*.42);
    vec2 tile=wPos.xz*.268+vec2(.081,.17)*g;
    vec3 meadow=patchColor(tile,vec2(0.,1.));
    vec3 crag=patchColor(vec2(wPos.x*.109+wPos.z*.074,wPos.y*.126)+vec2(.236,.341)*g,vec2(1.,0.));
    vec3 native=mix(meadow,crag,granite);
    float texel=clamp(.32+valueOf(native)*4.56,.42,1.78);
    vec3 grassShade=mix(diffuseColor.rgb,native*vec3(.845,.979,.823),.275);
    diffuseColor.rgb=mix(diffuseColor.rgb,grassShade*texel,.24+.73*detail);
    diffuseColor.rgb*=1.+.32*(fbm(wPos.xz*.046)-.5)-wet*.19;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.83,.88),frost*smoothstep(.18,.76,abs(objN.y))*(.54+r*.4));
  `:type==='gravel'?`
    vec2 xy=wPos.xz;
    float gravel=texture2D(tNoise,xy*.146).g;
    float pebble=N(xy*21.);
    float dirt=fbm(xy*.37);
    float k=vMapUv.x;
    float ruts=1.-smoothstep(.17,.44,abs(abs(abs(k)-1.85+.11*sin(vMapUv.y*.17))-.87));
    float crown=1.-smoothstep(.04,.42,abs(k+.2*(dirt-.5)));
    float grass=smoothstep(3.01,4.14,abs(k)+.22*(dirt-.4));
    diffuseColor.rgb*=.39+gravel*.36+dirt*.6+pebble*.32+.23*ruts;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.107,.036),(.34*crown+grass)*(.53+.35*gravel));
    vec3 stones=patchColor(xy*.283+vec2(.121,.084)*dirt,vec2(1.,1.));
    float coverage=1.-smoothstep(14.,58.,distance(wPos,cameraPosition));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,stones,.46)*clamp(.36+3.8*valueOf(stones),.51,1.74),coverage);
    diffuseColor.rgb*=1.-wet*(.16+.23*ruts);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.82,.84),frost*clamp(.53-.38*ruts+.39*dirt,0.,1.));
  `:type==='pavement'?`
    vec2 rc=vMapUv;
    float x=rc.x;
    float a=abs(x);
    float fine=texture2D(tNoise,wPos.xz*.095).g;
    float n=N(wPos.xz*.72);
    float weather=N(wPos.xz*.097);
    float tracks=1.-smoothstep(.26,.62,abs(abs(a-2.59)-.91));
    float repave=step(.75,N(rc*vec2(.26,.058)))*.13;
    diffuseColor.rgb=vec3(.082,.084,.087)*(.61+.31*n+.42*fine+.21*weather-tracks*.145-repave);
    vec3 tar=patchColor(wPos.xz*.182+vec2(.031,.041)*n,vec2(0.,0.));
    float closeRoad=(1.-smoothstep(4.,64.,distance(wPos,cameraPosition)));
    diffuseColor.rgb*=mix(1.,clamp(.545+4.32*valueOf(tar),.56,1.57),closeRoad);
    vec2 crackPos=rc*vec2(3.7,.52);
    float crack=ridge(crackPos+vec2(n,weather)*1.7);
    diffuseColor.rgb*=1.-(1.-smoothstep(.0,.034,crack))*smoothstep(.58,.69,weather)*.19;
    diffuseColor.rgb+=.007*(texture2D(tNoise,rc*vec2(.86,.0058)).r-.46);
    float tunnel=max(smoothstep(3979.,3994.,-wPos.z)*(1.-smoothstep(4274.,4291.,-wPos.z)),smoothstep(32760.,32775.,-wPos.z)*(1.-smoothstep(32985.,33000.,-wPos.z)));
    diffuseColor.rgb+=smoothstep(vColor.b*100.-.34,vColor.b*100.,a)*(.073+.14*n);
    if(night>0.&&vColor.b>.078){
     float off=abs(mod(wPos.z+12.,24.)-12.);
     float halo=clamp(1.-length(vec2(a-6.,off))/11.,0.,1.);
     diffuseColor.rgb+=night*vec3(.77,.51,.20)*halo*halo;
    }
    float thin=1.-smoothstep(.067,.079+min(.25,fwidth(a)*.41),abs(a-.163));
    float side=1.-smoothstep(.082,.1+min(.25,fwidth(a)*.46),abs(a-vColor.b*100.+.35));
    float dashed=step(5.5, vColor.b*100.)*smoothstep(6.3,7.9,vColor.b*100.)*(1.-smoothstep(.066,.09+min(.15,fwidth(a)*.45),abs(a-4.27)))*step(6.,mod(rc.y,10.));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.52,.072),thin*(.62+.33*fine));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.82,.71),max(side,dashed)*(.65+fine*.32));
    float roadWet=wet*(1.-tunnel);
    float wetPatch=smoothstep(.37,.68,weather*.62+n*.25+fine*.16)*(1.-tracks*.81);
    diffuseColor.rgb*=1.-roadWet*(.26+.30*wetPatch);
    float bank=frost*smoothstep(3.66,5.62,a+weather-.41)*.57;
    float slush=clamp(.43+.14*fine+.13*n+.11*weather-.394*tracks,0.,1.);
    float cover=max(bank,snowRoad*slush*(1.-.7*max(max(side,thin),dashed)))*(1.-tunnel);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.634,.713,.756)*(.69+.26*fine+.19*n),cover);
  `:''
  let finish=type==='apron'?`
    vec3 ray=normalize(wPos-cameraPosition),refl=reflect(ray,vec3(0.,1.,0.));
    vec3 blurred=normalize(refl+vec3(grain-.47,noiseV-.5,wetCell-.65)*.048);
    outgoingLight=mix(outgoingLight,skybase(blurred)*.68,wet*pow(1.-abs(ray.y),2.1)*(.3+.43*wetCell));
    outgoingLight+=sunTint*pow(max(0.,dot(refl,sunDir)),23.)*(.053+.288*wet)*(1.-overcast);
   `:type==='canopy'?'outgoingLight+=diffuseColor.rgb*(.18+.29*dayF+pow(max(0.,dot(normalize(wPos-cameraPosition), sunDir)),7.)*.64);':type==='pavement'?`
    vec3 ray=normalize(wPos-cameraPosition);vec3 refl=reflect(ray,vec3(0.,1.,0.));
    float gloss=pow(max(0.,dot(refl,sunDir)),28.);
    outgoingLight*=1.-tunnel*.87;
    outgoingLight+=vec3(.114,.10,.061)*tunnel*smoothstep(-.75,1.,cos(wPos.z*.392699))*.63;
    outgoingLight+=sunTint*gloss*(1.-tunnel)*(.073+wet*.31)*(.65+n*.62)*(1.-overcast);
    vec3 reflected=skybase(normalize(refl+vec3(n-.5,fine-.5,weather-.53)*.057));
    outgoingLight=mix(outgoingLight,reflected*.62,roadWet*pow(1.-abs(ray.y),2.71)*(.23+weather*.422+wetPatch*.18));
  `:type==='light'?'outgoingLight+=vColor.rgb*(.08+1.45*night);':''
  shader.fragmentShader=frag.replace('#include <color_fragment>','#include <color_fragment>\n'+tex)
  .replace('#include <opaque_fragment>',finish+'\noutgoingLight=atmosFog(wPos,outgoingLight+beam(wPos)*(.39+diffuseColor.rgb));\n#include <opaque_fragment>')
  .replace('#include <fog_fragment>','')
 }
 return mat
}
export const earthMat=surface('earth'),detailMat=surface('details'),lightMat=surface('light'),roadMat=surface('pavement',{map:texcanvas(2,(c,n)=>{c.fillStyle='white';c.fillRect(0,0,n,n)})})
export const gravelMat=surface('gravel',{map:roadMat.map})
const def=skyVars
export function setSky(t,hours,s,x,y,wet,snowy,mist,blizzard,menu,base=0){
 const p=pf(s)
 const el=sin((hours-6)*PI/12),day=smooth(-.23,.12,el),warm=day*(1-smooth(.09,.6,el)),over=clamp(wet*.94+snowy*.74+mist*.53)
 const az=-.70+.079*(hours-6)
 let dir=def.sunDir.value.set(sin(az),max(.09,abs(el)*.87),-cos(az)).normalize()
 if(menu)dir.set(.23,.324,-1).normalize()
 def.sunTint.value.set(0x97baff).multiplyScalar(.14).lerp(col(0xfff2d9).lerp(col(0xffaf6f),warm),day)
 def.zenith.value.set(0x050e22).lerp(col(0x2164a5).lerp(col(0x45618d),warm).lerp(col(0x697580),over),day)
 def.horizon.value.set(0x2d3d61).lerp(col(0xd9eeef).lerp(col(0xffc08c),warm).lerp(col(0xa8b5bd),over),day)
 scene.fog.color.copy(def.horizon.value).lerp(col(0x90aec3),day*(1-warm)*.40)
 scene.fog.density=def.fogD.value=.00117+.00235*wet+.0027*snowy+mist*.0034
 def.warm.value=warm;def.overcast.value=over;def.timeF.value=t;def.dayF.value=day;def.night.value=1-day
 def.wet.value=wet;def.snowRoad.value=snowy;def.frost.value=clamp(p.snow*.94+blizzard*.63)
 const alt=def.alt.value=p.peak*(1-p.ct*.57)
 sky.position.copy(camera.position)
 ranges.forEach((m,k)=>{m.position.set(x-clamp(x*.3,-96,96),base-18-k*5,-s);m.scale.y=((.42+.60*alt)*(.8+.12*k))*(1+k*.096);m.rotation.y=k*1.6+s*.00015})
 sun.color.copy(def.sunTint.value)
 sun.intensity=(3.0-.28*warm)*(1-.86*over)
 hemi.color.set(0xabcaff).lerp(col(0xe7f3ff),day*.36);hemi.groundColor.set(0xb89c88).lerp(col(0xc4a399),warm)
 hemi.intensity=.34+day*(1.13+over*.58)
 sun.target.position.set(x,y,-s)
 sun.position.copy(sun.target.position).addScaledVector(dir,150)
}
