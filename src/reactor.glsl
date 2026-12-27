#version 300 es
precision highp float;
out vec4 color;
uniform vec4 screen; // pixel width, pixel height, relative scroll, seconds
uniform vec2 pointer;
uniform vec4 gesture; // accumulated yaw, pitch, remaining toss phase, held
uniform int shot;
uniform sampler2D die;
#define T screen.w
#define U screen.z
const float PI=3.14159265;
const float TAU=6.28318531;
const vec3 ice=vec3(.13,.68,1.);
const vec3 fire=vec3(1.,.21,.035);
const vec3 warm=vec3(1.,.69,.29);
float sat(float a){return clamp(a,0.,1.);}
float sq(float x){return x*x;}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float cloud(vec2 p) {
  const mat2 rot=mat2(1.86,1.08,-1.08,1.86);
  float c=noise(p)*.55;
  p=rot*p+7.;
  c+=noise(p)*.27;
  p=rot*p+11.;
  return c+noise(p)*.13+noise(rot*p)*.05;
}
float band(float d,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(d));}
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(0.,max(d.x,d.y));}

// An HDR studio environment. The sharp strip lights are deliberately asymmetric:
// their movement across the polished bevels is what explains the surface.
vec3 studio(vec3 v) {
  float a=v.x+.27*v.y, b=v.y-.21*v.z;
  float ceiling=sat(.5+.52*b);
  vec3 e=mix(vec3(.007,.016,.032),vec3(.45,.74,1.),ceiling*ceiling);
  e*=.16+.84*smoothstep(.11,.28,abs(a+.16));
  e+=vec3(1.4,1.65,1.8)*band(b-.72,.1,.035)*band(a,.52,.04);
  e+=vec3(.94,1.06,1.27)*band(a+.61,.074,.022)*band(b-.18,.58,.04);
  e+=ice*band(a-.54,.034,.023)*1.4;
  e+=warm*band(b+.53,.13,.068)*sat(1.-a*a);
  e+=fire*band(a-.7,.11,.025)*band(b+.4,.75,.15);
  return e;
}

// Convex half-space clipping gives exact internal intersections with a
// step-cut beryl. No repeated distance marching or triangle mesh is needed.
void plane(vec3 p,vec3 d,vec3 n,float h,inout vec3 range,inout vec3 enter,inout vec3 leave) {
  float denom=dot(d,n);
  float dist=(h-dot(p,n))/(abs(denom)<1e-6?1e-6:denom);
  if (denom<0.) {
    range.z=max(range.z,min(range.x,dist));
    if(dist>range.x) {range.x=dist; enter=n;}
  }
  if (denom>=0. && dist<range.y) {range.y=dist; leave=n;}
}
vec3 stone(vec3 p,vec3 d,out vec3 enter,out vec3 leave) {
  vec3 span=vec3(-20.,20.,-20.);
  enter=vec3(0,0,1);
  leave=-enter;
  plane(p,d,vec3(0,0,1),.437,span,enter,leave);
  plane(p,d,vec3(0,0,-1),.71,span,enter,leave);
  vec2 n=vec2(1,0);
  for(int i=0;i<8;i++) {
    vec2 a=n*vec2(1.31,1.);
    float h=i%2==0?.96:1.12;
    plane(p,d,vec3(a,0.),h,span,enter,leave);
    plane(p,d,vec3(a,.38),h+.045,span,enter,leave);
    plane(p,d,vec3(a,1.42),h+.31,span,enter,leave);
    plane(p,d,vec3(a,-.85),h+.063,span,enter,leave);
    n=mat2(.7071,.7071,-.7071,.7071)*n;
  }
  return span;
}
vec3 prism(vec2 p) {
  vec2 q=p*1.42;
  float a=.42+.16*sin(T*.41)+U*.48+pointer.x*.29+gesture.x;
  float b=-.32+.13*cos(T*.52)-pointer.y*.22+gesture.y;
  mat3 rot=mat3(turn(.32+U*.26));
  rot=mat3(cos(a),0,sin(a),0,1,0,-sin(a),0,cos(a))*rot;
  rot=mat3(1,0,0,0,cos(b),-sin(b),0,sin(b),cos(b))*rot;
  vec3 eye=rot*vec3(q,4.);
  vec3 d=rot*vec3(0,0,-1);
  vec3 n,f;
  vec3 hit=stone(eye,d,n,f);
  float beam=abs(q.y-q.x*.095+.11);
  float fan=abs(q.y-q.x*.17+.12);
  float mist=cloud(q*2.+vec2(.008*T,0));
  vec3 c=vec3(.011,.019,.044)+vec3(.032,.09,.13)*mist;
  c+=ice*exp(-length(q+vec2(.53,-.19))*1.58)*.49;
  c+=warm*exp(-length(q-vec2(.55,-.51))*1.41)*.27;
  c+=vec3(.75,.96,1.)*(exp(-beam*240.)+.21*exp(-beam*15.))*(1.-smoothstep(-.6,0.,q.x));
  c+=vec3(.95,.45,.09)*(.4*exp(-fan*22.)+.89*exp(-fan*180.))*smoothstep(.0,1.,q.x);
  c+=ice*exp(-abs(q.y+q.x*.21+.027)*120.)*smoothstep(.0,1.,q.x);
  if(hit.x>hit.y) return c;
  n=normalize(n);
  vec3 pos=eye+d*hit.x;
  vec3 rd=refract(d,n,.657);
  vec3 inN,outN;
  mat3 inv=transpose(rot);
  vec3 refl=studio(inv*reflect(d,n));
  vec3 glass=vec3(.006,.014,.027);
  float depth=0.;
  // Each internal reflection samples a different face of the studio.
  for(int j=0;j<3;j++){
    vec3 ray=stone(pos,rd,inN,outN);
    outN=normalize(outN);
    depth+=ray.y;
    pos+=rd*ray.y;
    vec3 v=inv*pos;
    float edge=abs(dot(v,normalize(vec3(.16,.91,.23)))+.09);
    float caustic=abs(sin(13.*v.y+6.*v.z+sin(5.*v.x)+.24*T));
    float f0=abs(dot(outN,rd));
    float transparency=smoothstep(.68,.87,f0);
    vec3 escaped=inv*refract(rd,-outN,1.51);
    vec3 l=escaped+.21*v;
    vec3 tint=mix(vec3(.18,.78,1.),vec3(1.,.55,.1),smoothstep(-.12,.08,l.y+.25*l.x));
    vec3 env=studio(l);
    env.r=studio(l+vec3(.025,0.,.03)).r;
    env.b=studio(l-vec3(.025,0.,.03)).b;
    vec3 attenuation=exp(-vec3(.72,.29,.18)*depth);
    glass+=attenuation*(transparency*env*1.18+tint*(.08+.3*exp(-caustic*12.)));
    glass+=tint*(.9*exp(-edge*70.)+.1*exp(-edge*8.));
    rd=reflect(rd,outN);
  }
  vec3 v=inv*n;
  float fresnel=.039+.961*pow(1.-abs(v.z),4.);
  // Distance to the second entering plane (rather than a derivative of the
  // discontinuous normal) keeps the cut lines continuous on low-DPI screens.
  float facets=.68*exp(-abs(hit.x-hit.z)*94.)+.68*exp(-abs(hit.y-hit.x)*35.);
  float crack=cloud(pos.xy*5.+pos.zz);
  vec3 transmission=glass*(.51+.62*crack)+vec3(.016,.073,.083)*crack;
  c=mix(transmission,refl,fresnel)+refl*.125;
  c+=vec3(.68,.88,1.)*facets;
  c+=vec3(.94,.97,1.)*exp(-beam*50.)*(.22+.75*(1.-smoothstep(-.61,.11,q.x)));
  return c;
}

float relief(vec2 uv) { return textureLod(die,uv,0.).r; }
vec3 ripple(vec2 p) {
  // An oblique view of the liquid surface. Bend a reflected studio horizon
  // with the spatial derivative of two travelling capillary waves.
  vec2 water=p+vec2(.01,.338);
  float y=max(.18,1.-water.y*.96);
  vec2 q=vec2(water.x,water.y*2.77)/y;
  float r=length(q)+.0001;
  float phase=r*35.-T*3.28-U*9.+.29*noise(q*9.+T*.27);
  float wave=sin(phase+.31*sin(phase*.23))*.72+.22*cos(phase*1.92)+.14*sin(phase*.551);
  float ripples=wave/(1.+r*r*2.8);
  float hit=gesture.z;
  float flight=4.*hit*(1.-hit);
  float front=r-(1.-hit)*1.86;
  float rebound=r-max(0.,.23-hit)*2.46;
  float impulse=exp(-sq(front*4.))*hit+.9*exp(-sq(rebound*6.))*flight;
  ripples+=impulse*cos(front*27.)*.67+.043*sin(gesture.y)*sin(phase*.7);
  ripples+=.009*(noise(q*vec2(33.,158.)+.4*T)-.5);
  float rippleLight=cloud(q*vec2(1.3,5.2));
  vec3 n=normalize(vec3(q.x/r*ripples,1.,q.y/r*ripples+.032*rippleLight));
  vec3 v=reflect(normalize(vec3(water.x*.36,-.31,-1.)),n);
  vec3 c=studio(v)*vec3(.18,.37,.51);
  c+=ice*.18*exp(-abs(v.y-.4)*19.);
  c+=warm*impulse*.58;
  c+=warm*.74*exp(-abs(v.x)*7.)*smoothstep(-.1,.61,v.y);
  c+=warm*exp(-sq((q.x+v.x*.34)*4.))*exp(-abs(q.y+.5)*1.47)*(.54+.4*sin(phase));
  c*=.56+.63*rippleLight;
  c*=.55+.45*smoothstep(.02,.61,r);
  vec3 backdrop=vec3(.015,.03,.049)+ice*exp(-length(p-vec2(-.32,.33))*2.1)*.32;
  c=mix(c,backdrop,smoothstep(.04,.61,water.y));
  float lift=.16+.069*sin(T*1.3+U*1.1)+.076*sin(gesture.y)+.238*flight;
  float spin=gesture.x-.74+.24*sin(T*.57+U)-TAU*hit*hit;
  float lean=cos(spin), side=sin(spin);
  float roll=-.29+.17*sin(.66*T)+pointer.x*.16+.21*sin(gesture.y)-.27*flight;
  vec2 b=turn(roll)*(p-vec2(0.,lift))/.44;
  // Orthographic finite cylinder: the two end caps project to ellipses
  // separated by the true projected thickness of the reeded edge.
  float halfWidth=.071*side*sign(lean);
  float chord=sqrt(max(0.,1.-b.y*b.y));
  float reach=abs(lean)*chord;
  float diff=abs(b.x)-reach-abs(halfWidth);
  float aa=4.5/min(screen.x,screen.y);
  float distanceToRim=max(abs(b.y)-1.,diff);
  if(distanceToRim>aa) return c;
  float mask=1.-smoothstep(-aa,aa,distanceToRim);
  float lip=abs(b.x-halfWidth)-reach;
  float groovedAngle=asin(clamp(b.y,-1.,1.))*148.;
  float grooves=sin(groovedAngle)*smoothstep(.09,.58,chord);
  vec3 rimNormal=vec3(-sign(halfWidth)*abs(lean)*chord,b.y,abs(side)*chord);
  vec3 rimLight=studio(reflect(vec3(0.,0.,-1.),rimNormal));
  float grain=.59+.21*grooves+.12*sin(17.*b.y+spin);
  vec3 rim=vec3(1.,.64,.25)*(grain+.29*rimLight);
  rim+=warm*.39*band(diff+.005,.006,aa);
  rim*=.73+.27*chord;
  if(lip>aa || abs(lean)<.002) return mix(c,rim,mask);
  vec2 face=vec2((b.x-halfWidth)/max(.002,abs(lean)),b.y);
  float edge=length(face);
  vec3 gold=vec3(1.25,.79,.29);
  vec2 coin=turn(.19*sin(T*.72)+U*.82)*face;
  vec2 uv=vec2(.5)+coin*vec2(.49,-.49);
  vec2 e=vec2(.0025,0.);
  vec2 dv=vec2(relief(uv+e)-relief(uv-e),relief(uv-e.yx)-relief(uv+e.yx));
  e.x=.008;
  dv+=.32*vec2(relief(uv+e)-relief(uv-e),relief(uv-e.yx)-relief(uv+e.yx));
  float raised=relief(uv), speck=hash(floor(coin*456.));
  float patina=cloud(coin*6.);
  float etch=.033*sin(edge*811.)+.043*(speck-.5);
  dv+=coin*(etch+smoothstep(.961,1.,edge)*.78);
  vec3 normal=normalize(vec3(-dv,1.));
  vec3 light=normalize(vec3(-.71,.63,.57));
  float sheen=dot(normal,light);
  float stripe=dot(coin,vec2(.84,-.47))+.36*sin(T*1.3)+.48*sin(spin+.74);
  vec3 env=studio(reflect(vec3(.27+stripe*.62,-.07,-1.),normal));
  vec3 finish=gold*(.22+.47*sheen+.13*raised+.14*speck+.26*patina+etch);
  finish+=gold*(.05+.36*raised)*env;
  finish+=vec3(1.,.87,.52)*(.31*exp(-sq((stripe+.51)*5.))+.48*pow(sat(sheen),8.));
  finish*=.68+.32*smoothstep(.08,.62,patina+raised*.18);
  finish*=.58+.42*smoothstep(-.92,.27,stripe);
  finish*=.58+.42*abs(lean);
  finish+=warm*(.5+.45*gesture.w)*band(edge-.972,.008,.008);
  return mix(c,mix(finish,rim,smoothstep(-aa,aa,lip)),mask);
}

// Turned steel, nested aperture blades, an annular track and a set of
// independently machined shell plates in polar coordinates.
vec3 metal(vec2 p,float r,float a,float angle) {
  float brush=hash(vec2(floor(r*832.),floor(a*4.)));
  float streak=.52+.48*sin(a*2.+angle+1.4*sin(3.*a));
  vec3 m=mix(vec3(.043,.079,.117),vec3(.53,.64,.76),streak);
  m+=vec3(.7,.81,.92)*pow(abs(cos(a*3.+angle)),19.);
  m+=fire*.31*pow(sat(cos(a+1.1)),8.);
  return m*(.81+.19*brush+.064*noise(p*230.));
}
vec3 shell(vec2 p) {
  p=turn(-.19)*p;
  p.y*=1.09;
  float r=length(p), a=atan(p.y,p.x);
  float aa=.0028;
  float rotation=.28*sin(T*.38)+.18*pointer.x+U*.6-gesture.x;
  vec3 m=metal(p,r,a,rotation);
  vec3 c=vec3(.009,.019,.031)+vec3(.08,.25,.37)*exp(-r*2.2)*cloud(p*2.);
  c+=m*.16*band(r-.709,.229,.012);
  float slits=step(.06,sin(a*103.+.3));
  c+=m*.45*band(r-.717,.19,aa)*slits;
  c+=ice*(.23*exp(-abs(r-.91)*52.)+.38*band(r-.907,.004,.002));
  c+=ice*.5*band(r-.535,.006,.002);
  c+=m*(band(r-.568,.012,aa)+.42*band(r-.647,.024,aa));
  c+=fire*(.054*exp(-abs(r-.66)*8.)+.72*band(r-.675,.008,aa));
  if (r<.559){
    float blade=fract(a*18./TAU + r*.9 + rotation*.33);
    c=m*(.15+.41*blade+band(blade-.036,.027,.019)*.45)*(.28+1.1*r);
    c+=m*band(r-.495,.016,aa)+m*.37*band(r-.378,.023,aa);
    c+=ice*band(r-.441,.004,aa)*step(0.,cos(36.*a));
    if(r<.331) {
      vec3 normal=vec3(p/.331,sqrt(max(.0,1.-sq(r/.331))));
      vec3 spec=studio(reflect(vec3(0,0,-1),normal));
      c=spec*.26+vec3(.016,.028,.048)+fire*exp(-r*10.)*1.9;
      c+=fire*(band(r-.222,.007,aa)+.58*exp(-abs(r-.222)*25.));
      c+=warm*band(r-.111,.005,aa)+vec3(1.,.85,.56)*exp(-r*20.);
      c+=m*(band(r-.314,.018,aa)+band(r-.266,.011,aa));
    }
  }
  float id=floor((a-rotation)*12./TAU+.5);
  float theta=a-rotation-id*TAU/12.;
  float offset=.049*sin(T*1.18-id*TAU/12.)+.086*U+.057*sin(gesture.y)+.048*gesture.z;
  vec2 local=vec2(theta*.76,r-.768-offset);
  vec2 d=abs(local);
  float field=max(box(local,vec2(.175,.139))-.009,(d.x+d.y-.288)*.707);
  float under=max(box(local+vec2(.008,.03),vec2(.178,.139))-.009,(abs(local.x+.008)+abs(local.y+.03)-.293)*.707);
  c*=.24+.76*smoothstep(-.01,.045,under);
  c+=m*.31*(1.-smoothstep(-aa,aa,under));
  if(field<.003){
    bool burnt=mod(id,4.)==1.;
    vec3 albedo=burnt?vec3(1.,.199,.036):vec3(.84,.94,1.);
    float shine=sat(.52+.36*cos(a+.95)+.11*sin(7.*a+T*.6));
    vec3 flatMetal=(.23+.65*shine+.61*pow(shine,7.)+local.y*.61)*albedo;
    flatMetal+=m*.18;
    flatMetal*=.878+.078*hash(floor(vec2(a*80.,r*1147.)))+.062*noise(local*316.);
    float cut=max(abs(local.y+.079)-.025,d.x-.121);
    flatMetal*=1.-.73*band(cut,.003,.0019);
    flatMetal-=.21*albedo*step(cut,0.);
    flatMetal*=1.-.82*step(cut,-.008)*step(0.,sin(local.x*410.+.7));
    flatMetal+=vec3(.2,.225,.231)*band(local.y-.1,.002,aa);
    float bolt=length(vec2(d.x-.14,local.y-.077));
    flatMetal=mix(flatMetal,m*.23,1.-smoothstep(.014,.017,bolt));
    flatMetal+=m*band(bolt-.012,.003,.002);
    flatMetal*=1.-.59*band(field+.023,.002,.0018);
    flatMetal+=m*band(field+.016,.004,aa);
    flatMetal=mix(flatMetal,m*.7,smoothstep(-.012,-.006,field));
    flatMetal+=vec3(.72,.83,.96)*band(field+.004,.002,aa);
    c=mix(c,flatMetal,1.-smoothstep(-aa,aa,field));
  }
  return c;
}

vec3 resonance(vec2 p) {
  float r=length(p),a=atan(p.y,p.x)+gesture.x;
  vec3 m=metal(p,r,a,.35*T+gesture.y);
  vec3 c=vec3(.004,.035,.033)+vec3(.01,.22,.195)*exp(-r*1.75)*cloud(p*3.);
  c+=m*(.17+.11*sin(r*265.))*band(r-.32,.126,.005);
  c+=m*(band(r-.218,.012,.005)+band(r-.457,.005,.002));
  c+=vec3(.24,.96,.89)*(.32*exp(-abs(r-.412)*56.)+.48*band(r-.26,.005,.003));
  c+=ice*.32*exp(-r*5.);
  return c;
}

vec3 synapse(vec2 p) {
  vec2 q=(p-vec2(.34,-.864))/1.293;
  float r=length(q);
  vec2 st=floor(p*155.);
  float stars=pow(hash(st),54.)*exp(-dot(fract(p*155.)-.5,fract(p*155.)-.5)*22.);
  vec3 c=vec3(.003,.013,.038)+vec3(.073,.16,.28)*cloud(p*1.43)*.33+stars;
  float sun=length(p-vec2(-.61,.015));
  if(r<1.){
    vec3 normal=vec3(q,sqrt(1.-r*r));
    normal.yz=turn(.55*gesture.y)*normal.yz;
    vec2 world=vec2(atan(normal.x,normal.z)+T*.017+U*.26-.68*gesture.x, asin(clamp(normal.y,-1.,1.)));
    normal.yz=turn(-.55*gesture.y)*normal.yz;
    float land=cloud(world*3.8+vec2(5.,9.));
    float swell=cloud(world*13.+land*2.1);
    float coast=land+.27*swell-.64;
    float roads=hash(floor(world*365.));
    float cities=exp(-abs(coast)*33.)*smoothstep(.44,.74,swell)*smoothstep(.45,.87,roads);
    float air=cloud(world*9.-swell*1.7);
    c=mix(vec3(.005,.024,.065),vec3(.046,.095,.13),smoothstep(-.02,.066,coast));
    c+=vec3(1.,.44,.12)*cities*2.6;
    float day=sat(dot(normal,vec3(-.78,.61,-.25)));
    c+=vec3(.63,.84,.95)*smoothstep(.37,.84,air)*(.15+.72*day);
    c+=vec3(.125,.46,.88)*pow(1.-normal.z,2.7);
  }
  c+=ice*(.53*exp(-abs(r-1.)*61.)+.61*exp(-abs(r-1.)*284.));
  c+=warm*(exp(-sun*6.)*1.2+.52*exp(-abs(p.y-.015)*185.-sun*2.));
  return c;
}
vec3 ignition(vec2 p) {
  float r=max(.002,length(p)),a=atan(p.y,p.x);
  float z=log(r)*3.-T*.74-U*4.-gesture.y-gesture.z;
  float panel=fract(z);
  float blade=fract(a*28./TAU+floor(z)*.05);
  vec3 metalwork=metal(p,r,a,.2*T);
  vec3 c=metalwork*(.1+.24*panel+.062*sin(blade*8.));
  c*=.14+.86*smoothstep(.09,.13,panel)*smoothstep(.02,.04,blade);
  c+=metalwork*(band(panel-.14,.035,.016)+.36*band(blade-.07,.024,.012));
  c+=fire*(band(panel-.32,.03,.02)*band(blade-.5,.3,.03)+.35*exp(-abs(panel-.32)*13.));
  c+=ice*.63*band(panel-.82,.014,.012);
  float beam=hash(vec2(floor(a*183.),48.));
  c+=fire*pow(beam,10.)*smoothstep(.16,.76,sin(beam*57.+z*.75))*1.9;
  c+=warm*exp(-r*4.4)*2.4+vec3(.99,1.,1.)*exp(-r*9.4)*3.4;
  c+=warm*exp(-abs(p.y)*167.-r*2.);
  return c;
}
void main(){
  vec2 uv=gl_FragCoord.xy/screen.xy;
  float scale=min(screen.x,screen.y);
  vec2 p=(uv-vec2(.5,.55))*screen.xy*2./scale;
  p-=pointer*vec2(.056,-.059);
  vec3 c;
  if(shot==15) c=shell(p/.88);
  else if(shot==16) c=resonance(p);
  else if(shot==17) c=prism(p);
  else if(shot==18) c=ripple(p);
  else if(shot==19) c=synapse(p);
  else c=ignition(turn(U*.6+.13*T+gesture.x)*p);
  c*=.46+.54*smoothstep(0.,.31,uv.y);
  c*=1.-.68*smoothstep(.79,1.,uv.y);
  c+=.014*(hash(gl_FragCoord.xy)-.5);
  color=vec4(c,1.);
}
