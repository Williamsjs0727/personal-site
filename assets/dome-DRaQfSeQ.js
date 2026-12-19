import{c as T}from"./camera-B_o9zwCn.js";import{s as L}from"./player-Ch2Gzx48.js";const b=(t,o,r)=>t+(o-t)*r;function l(t,o,r){const e=T((r-t)/(o-t),0,1);return e*e*(3-2*e)}function S(t){const o=T(t,0,1);return{p:o,reveal:l(.005,.145,o),exit:l(0,.39,o),type:l(.01,.225,o),push:l(.025,.86,o),focus:l(.13,.65,o),lift:l(.29,.93,o),orbit:l(.08,.95,o),open:l(.21,.91,o),day:l(.265,.79,o),copy:l(.72,.955,o),lab:l(.81,.99,o),edge:l(.455,.79,o)}}function C(t,o,r){const{p:e,push:h,lift:a,orbit:n,open:f}=t,{w:i,h:p,x:m,y:u,r:A}=o,z=i/p<=1.15,w=b(A*.195,A,l(.03,.945,e)**1.26),y=b(6,r.elevation,a),P=z?.63:.682,g=z?.25:.222,k=n===1?0:Math.sin(Math.PI*n),s=b(P*i,m,n)-k*i*(z?.045:.085),d=b(g*p+w*.465,u,h);return{x:s,y:d,r:w,elevation:y,rotation:r.rotation-82*(1-n),extension:b(.07,r.progress,f),perspective:.045*(1-a)+.21*k,horizon:b(d+w*(.32*Math.sin(y*Math.PI/180)-.322),p*1.16,t.edge),slope:(z?.018:.066)*(1-h)}}function O(t,o,r,e,h=.965*Math.hypot(o,r)){if(e<=0)return t;const a=l(0,.53,e),n=l(.015,.9,e),i=-.832*180/Math.PI-t.rotation,p=i-360*Math.round(i/360),m=t.r/(1-(1-t.r/h)*n),u=b(t.elevation,Math.asin(.444)*180/Math.PI,a);return{...t,r:m,elevation:u,rotation:t.rotation+p*a,x:b(t.x,o*.5,a),y:b(t.y,r*.5+m*.308,a),perspective:n*.46}}const j=`#version 300 es
precision highp float;
uniform vec4 view; // screen centre of study, projected radius, viewport width
uniform vec3 params; // yaw, elevation, canopy fraction
uniform vec4 shot; // inverse camera distance, table back edge, roll, daylight
uniform float night;
uniform float passage;
uniform int samples;
out vec4 pixel;
const float tau=6.2831853;
const float start=1.345, end=0.318;
const vec3 sun=vec3(-.575,.789,-.217);
const vec3 warm=vec3(1.,.91,.72);
const vec3 satin=vec3(.99,.965,.913);
float yaw,span,st;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float bell(float v){return exp(-v*v);}
vec3 environment(vec3 v){
  float az=atan(v.x,v.z);
  vec3 wall=mix(vec3(.27,.245,.206),vec3(.92,.936,.96),smoothstep(-.24,.92,v.y));
  wall+=.20*sin(az*3.+v.y*1.37)+.065*cos(az*8.+1.);
  wall*=1.-.7*smoothstep(.18,.22,v.z)*(1.-smoothstep(.79,.86,abs(v.x)))*(1.-smoothstep(.1,.16,v.y));
  wall=mix(wall,vec3(.91,.821,.656),1.-smoothstep(-.42,-.02,v.y));
  float pane=abs(v.x+.55+.21*v.y);
  float skylight=(1.-smoothstep(.095,.12,pane))*smoothstep(.05,.18,v.y)*(1.-smoothstep(.93,.97,v.y));
  wall+=vec3(1.15,1.11,1.07)*skylight;
  wall+=vec3(1.35,1.28,1.18)*bell((v.x+.38+.21*v.y)*90.)*smoothstep(-.2,.5,v.y);
  wall+=vec3(.85,.91,.98)*(1.-smoothstep(.11,.145,abs(az-1.63)))*smoothstep(-.08,.03,v.y);
  wall+=warm*2.2*pow(sat(dot(v,sun)),96.);
  wall*=1.-.50*bell((v.y+.087)*13.);
  wall+=vec3(.9,.85,.74)*bell((v.y-.024)*45.);
  vec3 sky=mix(vec3(.16,.164,.254),vec3(.98,.60,.393),bell((v.y-.065)*5.));
  sky+=vec3(.5,.32,.23)*bell((v.y-.028)*51.);
  wall=mix(wall,wall*vec3(.52,.63,.88)+sky*vec3(.35,.24,.18),night);
  return max(mix(wall*.63+sky*.53,wall,shot.w),vec3(.055));
}
vec3 metal(vec3 n,vec3 eye,float red){
  vec3 reflected=reflect(-eye,n);
  vec3 spec=environment(reflected);
  float edge=pow(1.-abs(dot(n,eye)),4.);
  vec3 steel=spec*satin*.91+.056+.15*edge;
  vec3 paint=vec3(.62,.036,.014)*(.77+.34*max(dot(n,sun),0.))+spec*vec3(.318,.021,.01)+.2*max(spec-.86,0.)+.3*edge;
  return mix(steel,paint,red);
}
// Coordinates on the spherical envelope. Local longitude determines whether
// the ray meets a moving transparent leaf, a seam or the fixed porthole.
vec4 panels(vec3 p){
  float r=length(p.xz);
  float a=mod(atan(p.x,p.z)-yaw-start,tau);
  float k=clamp(floor(a/st+.5),0.,6.);
  float d=(a-st*k)*r;
  return vec4(a,d,k,r);
}
float aperture(vec3 p){
  float angle=yaw+.832;
  vec3 axis=vec3(sin(angle)*.896,.444,cos(angle)*.896);
  return length(p-axis)-.347;
}
vec3 tabletop(vec3 p){
  float x=p.x,z=p.z;
  // Soften distant reflections as they approach the far edge.
  float scale=mix(.32,1.,shot.w);
  float u=clamp(x*.51-z*.83,-5.,5.)*scale;
  float v=cos(u*4.+.77)+.48*cos(8.*u+.23)+.25*cos(11.*u);
  vec3 color=vec3(.969,.89,.734)+vec3(.026,.038,.059)*v;
  color+=vec3(.035,.043,.054)*sin(.8*x+z*.78);
  color+=warm*.07*bell(13.*(u-.56));
  vec3 dusk=vec3(.187,.18,.215)+vec3(.25,.125,.049)*smoothstep(-2.,2.,x)
    +vec3(.174,.083,.033)*bell(u*1.6)+v*.013;
  vec3 midnight=vec3(.125,.145,.203)+vec3(.035,.036,.048)*v;
  midnight+=vec3(.25,.136,.075)*bell((u-.56)*3.)+vec3(.072,.071,.096)*sin(.78*z+.8*x);
  midnight+=vec3(.11,.126,.14)*bell(length(p.xz)*.9);
  color=mix(dusk*(1.-.4*night),mix(color,midnight,night),shot.w);
  float radius=length(p.xz);
  color*=1.-.46*exp(-44.*abs(radius-1.))-.089*exp(-.96*radius*radius);
  if(radius>2.18)return color;
  // Trace the same canopy towards the soft key light, including the cutout.
  float b=dot(p,sun);
  float disc=b*b+1.-dot(p,p);
  float opacity=0.;
  if(disc>0.){
    float t=-b+sqrt(disc);
    vec3 a=p+t*sun;
    if(a.y>0.){
      vec4 s=panels(a);
      float f=.006+.04*a.y;
      float hole=smoothstep(-f,f,aperture(a));
      float m=smoothstep(-f,f,(s.x-(tau+end-start))*s.w)*hole;
      float glass=1.-smoothstep(-f,f,(s.x-span)*s.w);
      opacity=max(m,.15*glass+.75*bell(s.y/(.012+f))*glass);
      opacity=max(opacity,1.-smoothstep(.17,.23,s.w));
      float beam=sin(x*16.+2.2*sin(5.*z-2.*x))+sin(z*22.+2.8*cos(x*8.)+yaw)+.36*cos(26.*x-4.*z);
      beam+=.38*sin(21.*x+38.*z)+.22*sin(33.*x-53.*z+1.7*sin(13.*x));
      float caustic=bell(beam*4.)+.45*bell(1.8*beam);
      float spread=smoothstep(.0,.14,disc)*smoothstep(.02,.19,a.y);
      float intensity=spread*(.5+.5*sq(sin(8.*z-3.*x)))*(.56+.44*sq(cos(x*9.-z*2.)));
      color+=glass*vec3(.174,.165,.123)*caustic*intensity;
      color+=glass*warm*.12*spread*bell((abs(s.y)-.066)*37.);
      color*=1.-.05*glass*vec3(1.,.49,.12);
      opacity*=smoothstep(.0,.036,a.y)*smoothstep(.0,.052,disc);
    }
  }
  color*=1.-opacity*vec3(.386,.35,.293)*(1.+night*.45);
  vec3 q=p+sun*.035/sun.y;
  color*=1.-.18*bell((length(q.xz)-1.)*60.);
  return color;
}
// Closed annular cylinders for the foot ring and multi-piece pivot.
void cylinder(vec3 ro,vec3 rd,float outerR,float innerR,float bottom,float top,float cap,inout vec3 color,inout float depth){
  float t=(top-ro.y)/rd.y;
  vec3 p=ro+t*rd;
  float r=length(p.xz);
  if(t>0.&&r<outerR&&r>innerR&&t<depth){
    float edge=smoothstep(outerR-.006,outerR,r)-smoothstep(-innerR-.006,-innerR,-r);
    vec3 n=normalize(vec3(p.x/r*edge,1.,p.z/r*edge));
    float angle=atan(p.x,p.z);
    float brush=.026*sin(2500.*r)+.012*cos(970.*r);
    float shine=pow(abs(cos(angle+1.05)),14.);
    color=vec3(.702,.687,.657)+.175*sin(2.*angle)+.32*shine+brush+.062*cos(5.*angle);
    color=mix(color,metal(n,-rd,0.),abs(edge)*.73);
    if(cap<0.) color=vec3(.18,.161,.132);
    depth=t;
  }
  float za=dot(rd.xz,rd.xz);
  float zb=dot(ro.xz,rd.xz);
  for(int i=0;i<2;i++){
    float radius=i==0?outerR:innerR;
    if(radius<.001)continue;
    float q=zb*zb-za*(dot(ro.xz,ro.xz)-radius*radius);
    if(q<=0.)continue;
    float sense=i==0?1.:-1.;
    t=(-zb-sense*sqrt(q))/za;
    p=ro+t*rd;
    if(p.y>=bottom&&p.y<top&&t<depth){
      float edge=smoothstep(top-.006,top,p.y)-smoothstep(-bottom-.006,-bottom,-p.y);
      vec3 n=normalize(vec3(p.x/radius*sense,edge*.58,p.z/radius*sense));
      color=metal(n,-rd,0.)*(.77+.2*edge+.023*sin(p.y*1350.));
      if(cap<0.)color*=.33;
      depth=t;
    }
  }
}
float coverage;
void shell(vec3 p, vec3 eye, float t, inout vec3 color, inout float depth){
  if(t<=0.||t>=depth||p.y<.026||p.y>.991)return;
  vec4 s=panels(p);
  bool fixedPart=s.x>=tau+end-start;
  float cut=aperture(p);
  vec3 side=normalize(vec3(p.z,0.,-p.x));
  float seam=s.y;
  float red=step(5.9,s.z);
  float first=(s.x-tau)*s.w;
  if(s.x>tau-.15){seam=first;red=0.;}
  float trim=(s.x-tau-end+start)*s.w;
  if(abs(trim)<abs(seam)){seam=trim;red=0.;}
  float width=.012+.003*red+.005*(1.-smoothstep(.045,.06,p.y));
  if(abs(seam)<width){
    float d=seam/width;
    vec3 normal=p*sqrt(max(0.,1.-d*d))+side*d;
    color=metal(normal,eye,red)*(1.-.27*smoothstep(.76,1.,abs(d)));
    color*=.87+.13*smoothstep(.03,.09,p.y);
    if(p.y<.072){
      color=metal(normal,eye,red)*.77;
      if(length(vec2(seam,p.y-.052))<.006)color=vec3(.93,.827,.64);
    }
    depth=t;coverage=1.;
    return;
  }
  if(fixedPart){
    if(cut<0.)return;
    float f=dot(p,eye)>0.?1.:-1.;
    vec3 n=p*f;
    vec3 sheen=metal(n,eye,0.);
    float shine=pow(sat(dot(reflect(-eye,n),sun)),20.);
    color=mix(vec3(.46,.426,.37)+.24*dot(n,sun),min(sheen,vec3(.96)),.28)+.29*shine;
    color+=.11*pow(1.-abs(dot(n,eye)),2.);
    if(cut<.008)color=mix(vec3(.29,.26,.205),vec3(.99,.97,.88),smoothstep(.0,.008,cut));
    color+=.011*sin(900.*p.y);
    depth=t;coverage=1.;
    return;
  }
  if(s.x>span)return;
  // Transparent stretched skin. Raised ribs, Fresnel reflections, slight
  // tension between battens and a polished lower rim share one geometry.
  float arch=s.y/s.w/st;
  vec3 n=normalize(p+side*(.105*arch+.015*sin(arch*19.0+p.y*7.)+.026*cos(p.y*11.+arch*7.)));
  float facing=abs(dot(n,eye));
  float fresnel=.066+.67*pow(1.-facing,2.6);
  vec3 light=environment(reflect(-eye,n));
  vec3 tint=vec3(.38,.61,.558);
  float tintAmount=.15+.12*(1.-facing);
  coverage=1.-(1.-coverage)*(1.-tintAmount)*(1.-fresnel);
  color=mix(color,tint,tintAmount);
  color=mix(color,light,fresnel);
  color+=min(max(light-.88,0.),vec3(1.))*.076;
  color+=warm*(.15*bell(arch*46.+10.*sin(p.y*6.))+.07*bell(arch*26.+6.*cos(p.y*11.)));
  color*=1.-.088*bell((abs(seam)-width-.017)*47.);
  color+=vec3(.22,.255,.23)*bell((abs(seam)-width-.004)*210.);
  if(p.y<.038)color=mix(color,metal(n,eye,0.),.5);
  depth=t;
}
vec4 render(vec2 coord){
  float elev=params.y;
  vec3 eye=vec3(0.,sin(elev),cos(elev));
  vec3 up=vec3(0.,eye.z,-eye.y);
  vec2 uv=(coord-view.xy)/view.z;
  vec3 center=vec3(uv.x,0.,0.)+up*(uv.y+.5*(1.06-eye.y));
  // Intersect rays from a moving perspective camera. Offset origins to
  // keep precision stable as the lens approaches the parallel end pose.
  vec3 rd=normalize(-eye+center*shot.x);
  vec3 ro=center*(1.-4.*shot.x)+eye*4.;
  float depth=rd.y<-.0001?-ro.y/rd.y:1000.;
  float back=shot.y-(coord.x-view.x)*shot.z;
  float feather=1.+shot.w*shot.w*view.w*.075;
  coverage=1.-smoothstep(back-feather,back+feather,coord.y);
  vec3 color=vec3(0.);
  if(coverage>0.){
    vec3 point=ro+min(depth,40.)*rd;
    color=tabletop(point)*coverage;
    color+=vec3(.38,.225,.127)*bell((coord.y-back+3.)/2.5)*(1.-shot.w);
  }
  if(abs(uv.x)>1.07||uv.y>1.1||uv.y< -1.15)return vec4(color,coverage);
  float base=depth;
  cylinder(ro,rd,1.015,.972,0.,.037,0.,color,depth);
  if(depth<base)coverage=1.;
  float b=dot(ro,rd);
  float h=b*b+1.-dot(ro,ro);
  if(h>0.){
    float d=sqrt(h);
    // The exhibition lives behind the near opening. Derive its boundary
    // from the actual sphere hit, including a rotated or tilted start pose.
    vec3 hit=ro+rd*(-b-d);
    float door=0.;
    if(passage>.16&&hit.y>.026&&aperture(hit)<0.){
      door=smoothstep(.16,.4,passage);
      if(door>=1.)return vec4(0.);
    }
    shell(ro+rd*(-b+d),-rd,-b+d,color,depth);
    shell(hit,-rd,-b-d,color,depth);
    if(door>0.)return vec4(color,coverage)*(1.-door);
  }
  if(abs(uv.x)<.235){
    float before=depth;
    cylinder(ro,rd,.177,0.,.958,.99,-1.,color,depth);
    cylinder(ro,rd,.202,0.,.98,1.031,1.,color,depth);
    cylinder(ro,rd,.047,0.,1.031,1.044,1.,color,depth);
    cylinder(ro,rd,.014,0.,1.044,1.046,-1.,color,depth);
    if(depth<before)coverage=1.;
  }
  return vec4(color,coverage);
}
void main(){
  yaw=params.x;
  span=(tau-start+end)*mix(.23,1.,params.z);
  st=span/6.;
  vec2 uv=gl_FragCoord.xy;
  // One copy of the ray tracer for both the travel and still passes.
  // A dynamic bound keeps drivers from compiling five copies of render().
  const vec2 jitter[4]=vec2[4](vec2(-.375,-.125),vec2(.125,-.375),
    vec2(-.125,.375),vec2(.375,.125));
  int taps=abs(uv.x-view.x)<view.z*1.08&&abs(uv.y-view.y)<view.z*.91?samples:1;
  vec4 c=vec4(0.);
  for(int i=0;i<taps;i++){
    c+=render(uv+(taps==1?vec2(0.):jitter[i]));
  }
  c/=float(taps);
  c.rgb+=(hash(uv)-.5)*.019*c.a;
  pixel=c;
}
`,D=`#version 300 es
void main(){
  vec2 corner=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(corner*2.0-1.0,0.,1.);
}`;function N(t,o,r){const e=t.getContext("webgl2",{antialias:!1,alpha:!0,depth:!1,powerPreference:"low-power"});if(!e)throw new Error("WebGL 2 unavailable");const h=r&&e.getExtension("KHR_parallel_shader_compile"),a=e.createProgram();for(const[s,d]of[[e.VERTEX_SHADER,D],[e.FRAGMENT_SHADER,j]]){const c=e.createShader(s);e.shaderSource(c,d),e.compileShader(c),e.attachShader(a,c),e.deleteShader(c)}e.linkProgram(a);let n,f=0,i=0,p=0,m=null,u;function A(){if(!e.getProgramParameter(a,e.LINK_STATUS))throw new Error(e.getProgramInfoLog(a)||"Domie shader unavailable");n=Object.fromEntries(["view","params","shot","samples","night","passage"].map(s=>[s,e.getUniformLocation(a,s)]))}function z(){if(!e.isContextLost()){if(!e.getProgramParameter(a,h.COMPLETION_STATUS_KHR)){f=requestAnimationFrame(z);return}try{A(),w.p||(e.useProgram(a),e.viewport(0,0,1,1),e.uniform4f(n.view,1,1,1,1),e.uniform1i(n.samples,1),e.drawArrays(e.TRIANGLES,0,3),e.clear(e.COLOR_BUFFER_BIT),e.flush()),g()}catch(s){r(s)}}}h?f=requestAnimationFrame(z):A();let w=S(0),y=null;function P(s){const d=y||w;if(!m||!n||!d.p||!t.isConnected||e.isContextLost()||!y&&t.closest("[data-away]"))return;if(!u||y){const E=t.getBoundingClientRect(),F=o.getBoundingClientRect();if(!E.width||!E.height)return;u={box:E,obj:F}}const{box:c,obj:M}=u,I=Math.min(window.devicePixelRatio||1,2),q=Math.min(s?I:1,Math.sqrt((s?385e4:84e4)/(c.width*c.height))),v=Math.round(c.width*q),R=Math.round(c.height*q);t.width!==v&&(t.width=v),t.height!==R&&(t.height=R),e.useProgram(a),e.viewport(0,0,v,R);const _=C(d,{w:v,h:R,x:(M.x-c.x+M.width/2)*v/c.width,y:(c.bottom-M.y-M.height/2)*R/c.height,r:M.width*.48*v/c.width},m),x=O(_,v,R,d.passage||0,d.radius&&d.radius*v/c.width);e.uniform1f(n.passage,d.passage||0),e.uniform4f(n.view,x.x,x.y,x.r,v),e.uniform3f(n.params,x.rotation*Math.PI/180,x.elevation*Math.PI/180,x.extension),e.uniform4f(n.shot,x.perspective,x.horizon,x.slope,d.day),e.uniform1i(n.samples,s&&q<1.5&&v*R<18e5?4:1),e.uniform1f(n.night,document.documentElement.dataset.theme==="dark"?1:0),e.drawArrays(e.TRIANGLES,0,3)}function g(){if(clearTimeout(p),!n||!m||y||!w.p){cancelAnimationFrame(i),i=0;return}i||(i=requestAnimationFrame(()=>{i=0,P(!1)})),p=setTimeout(()=>{!i&&!y&&P(!0)},420)}const k=new ResizeObserver(()=>{u=null,g()});return k.observe(t),k.observe(o),window.addEventListener("harbour:theme",g),{travel(s){w=s,g()},project(s){cancelAnimationFrame(i),clearTimeout(p),i=0,u=null,y=s,s?P(!1):g()},update(s){m=s,g()},dispose(){window.removeEventListener("harbour:theme",g),k.disconnect(),cancelAnimationFrame(f),cancelAnimationFrame(i),clearTimeout(p),e.deleteProgram(a)}}}function H(t,o,r,e){var n;const h=!!e;if(!e){r=document.createElement("canvas"),r.setAttribute("aria-hidden","true");try{e=N(r,o);const f=Number(((n=document.querySelector(".roof-range"))==null?void 0:n.value)??19)/24;e.update({rotation:0,elevation:24,progress:f,moving:!1})}catch{r=null}}const a=S(1);L(t,{canvas:r,bounds:()=>o.getBoundingClientRect(),paint({passage:f,radius:i,t:p}){h||(r.style.opacity=Math.min(1,p*4)),e.project({...a,passage:f,radius:i})},restore(){h?e.project(null):e==null||e.dispose()}})}export{S as a,N as c,H as s};
