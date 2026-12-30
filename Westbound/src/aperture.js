// Far-field circle of confusion. The colour sample is rejected whenever its
// depth belongs to a sharp foreground object, even across a stray lock of hair.
import * as T from 'three'
import {renderer,scene,camera} from './scene'
let dest,quad,glass,ortho,frame
const size=new T.Vector2()
function setup(){
 dest=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,samples:Math.min(4,renderer.capabilities.maxSamples),
  depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),colorSpace:T.SRGBColorSpace})
 glass=new T.ShaderMaterial({
  uniforms:{film:{value:dest.texture},dof:{value:dest.depthTexture},nearFar:{value:new T.Vector2()},pitch:{value:new T.Vector2()},
   focal:{value:1},diameter:{value:.014}},
  depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 st;
  void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 st;uniform sampler2D film,dof;uniform vec2 nearFar,pitch;
  uniform float focal,diameter;
  float depth(vec2 q){
   float d=texture2D(dof,q).r;
   return nearFar.x*nearFar.y/(nearFar.x+(1.-d)*(nearFar.y-nearFar.x));
  }
  float coc(float d){return clamp(1.-(focal+.074)/max(.001,d),0.,1.);}
  void main(){
   float z=depth(st),amount=coc(z);
   vec2 step0=vec2(.373)/vec2(textureSize(film,0));
   vec3 center=(texture2D(film,st+step0).rgb+texture2D(film,st-step0).rgb
    +texture2D(film,st+step0*vec2(-1.,1.)).rgb+texture2D(film,st+step0*vec2(1.,-1.)).rgb)*.25;
   vec3 c=center;
   if(amount>.046){
    vec2 stepUV=diameter*amount*pitch;
    vec2 blade=vec2(.96891,.247404);
    vec3 total=center;float weight=1.;
    mat2 golden=mat2(-.737369,.67549,-.67549,-.737369);
    for(int i=0;i<34;i++){
     blade=golden*blade;
     float r=sqrt((float(i)+.5)/34.);
     vec2 q=clamp(st+stepUV*r*blade,vec2(.00001),vec2(.99999));
     float sampleDepth=depth(q);
     float w=smoothstep(.01,.92,coc(sampleDepth)/amount);
     vec3 col=texture2D(film,q).rgb;
     w*=1.+.331*smoothstep(.56,.98,max(max(col.r,col.g),col.b));
     total+=w*col;weight+=w;
    }
    c=mix(center,total/weight,smoothstep(.046,.214,amount));
   }
   vec2 edge=st-.5;
   float vignette=1.-.173*smoothstep(.07,.471,dot(edge,edge));
   c=(c*vec3(1.012,.995,.977)+vec3(.00032,.00098,.002))*vignette;
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`
 })
 quad=new T.Mesh(new T.PlaneGeometry(2,2),glass);quad.frustumCulled=false
 frame=new T.Scene();frame.add(quad)
 ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
}
export function expose(distance,blur=.0175){
 if(blur<=0){renderer.render(scene,camera);return}
 if(!dest)setup()
 renderer.getDrawingBufferSize(size)
 if(size.x<1840)size.multiplyScalar(Math.min(1.62,2028/size.x)).round()
 if(dest.width!==size.x||dest.height!==size.y)dest.setSize(size.x,size.y)
 const u=glass.uniforms
 u.nearFar.value.set(camera.near,camera.far)
 u.focal.value=distance;u.diameter.value=blur;u.pitch.value.set(size.y/size.x,1)
 const target=renderer.getRenderTarget()
 try{renderer.setRenderTarget(dest);renderer.render(scene,camera)}
 finally{renderer.setRenderTarget(target)}
 renderer.render(frame,ortho)
}
