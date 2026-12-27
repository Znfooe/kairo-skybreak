#version 300 es
precision highp float;
// CUT_IDS
in vec2 uv;
out vec4 pixel;
uniform sampler2D source, target, stock;
uniform vec4 timeline; // blend, edit index, aspect, clock
uniform vec4 edit;     // optical process, film travel axis, feather width
uniform vec2 eye;

mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float grain(vec2 p){return texture(stock,p).r-.5;}
vec2 border(vec2 p){return 1.-abs(1.-abs(p));}
float develop(float f,float rank,float w){
  float position=mix(-w,1.+w,f);
  return smoothstep(-w,w,position-clamp(rank,0.,1.));
}
// Integrate all channels at the same point. No RGB separation or added light.
vec4 streak(sampler2D plate, vec2 xy, vec2 d){
  return (texture(plate,xy)*3.+
          (texture(plate,border(xy+d))+texture(plate,border(xy-d)))*2.+
          texture(plate,border(xy+2.*d))+texture(plate,border(xy-2.*d)))/9.;
}
vec4 defocus(sampler2D plate,vec2 xy,vec2 radius){
  vec4 sum=texture(plate,xy)*2.;
  vec2 r=vec2(1.,0.);
  for(int j=0;j<6;j++){
    sum+=texture(plate,border(xy+r*radius));
    r=mat2(.5,.8660254,-.8660254,.5)*r;
  }
  return sum*.125;
}
void main(){
  int mode=int(edit.x+.5);
  float f=timeline.x, id=timeline.y, w=edit.w;
  float power=4.*f*(1.-f);
  vec2 ratio=vec2(timeline.z,1.);
  vec2 axis=edit.yz, across=vec2(-axis.y,axis.x);
  vec2 v=uv-.5, p=(v+vec2(0.,.04)-.014*eye)*ratio;
  vec2 metric=p/length(ratio);
  float r=length(metric);
  float u=dot(v,axis), h=dot(v,across);
  vec2 film=vec2(u,h);
  float seed=fract(.61803399*id);
  float rank=.5+.72*u;
  float shade=1., paper=0.;
  vec2 displacement=vec2(0.);
  vec2 blur=vec2(0.);
  float focus=0.;

  if(mode==CUT_MATCH){
    // Register the two subjects, allowing one face to settle before the other disappears.
    rank=.5+(r-.27)*.47+u*.07;
  }else if(mode==CUT_WHIP){
    rank=.5+.49*u;
    blur=axis/ratio*.0055*power;
  }else if(mode==CUT_RACK){
    // A moving plane of sharpness, not a uniform blur of both scenes.
    rank=.5+.34*u;
    focus=.012*power;
  }else if(mode==CUT_PLUNGE){
    rank=.83-1.18*r;
    blur=p/ratio*.022*power;
    displacement=p/ratio*power*min(.48,r);
  }else if(mode==CUT_TRACK){
    rank+=.08*h*h;
    displacement=axis*.12*(h+.24)*power;
  }else if(mode==CUT_ROLL || mode==CUT_ORBIT){
    float spin=(mode==CUT_ROLL?.12:.51)*sign(axis.x);
    vec2 arc=turn(spin*power*(1.-r))*p;
    displacement=(arc-p)/ratio;
    rank=mode==CUT_ROLL?.5+.28*(u-h):.46+dot(arc,axis)*.57/length(ratio)+.21*r;
  }else if(mode==CUT_TEAR){
    // The two sides of the torn print have independent fibre lengths.
    float fibres=grain(vec2(h*3.1,seed)+film*.19);
    float teeth=grain(film*vec2(.7,11.)+fibres*.09);
    float grit=texture(stock,uv*vec2(5.,4.)).b-.5;
    rank+=.23*fibres+.054*teeth+.009*grit;
    w=.006;
    float lip=mix(-w,1.+w,f)-rank;
    float backing=.016+.015*grain(film*vec2(.84,5.))+.008*grit;
    paper=smoothstep(-.004,.001,lip)*(1.-smoothstep(backing,backing+.004,lip));
    shade-=.38*exp(-abs(lip-backing)*33.);
  }else if(mode==CUT_SCREEN){
    // A variable-size printed dot screen, spaced in physical pixels.
    float pitch=max(6.,float(textureSize(source,0).y)*.011);
    vec2 cell=turn(.34)*uv*vec2(textureSize(source,0))/pitch;
    float dotSize=length(fract(cell)-.5);
    rank=.45+.54*u+(dotSize-.35)*.83;
    w=max(.038,.73/pitch);
  }else if(mode==CUT_BRUSH){
    float brush=grain(vec2(u*.17,h*2.7)+seed);
    float fibre=grain(vec2(u*.47,h*29.)+seed);
    float dry=texture(stock,vec2(u*.18,h*3.37)).b-.5;
    rank+=brush*.52+fibre*.33+dry*.165+.075*sin(h*15.);
    shade-=.3*exp(-abs(rank-f)*11.);
  }else if(mode==CUT_PANELS){
    // A slanted centre spread opens along two unequal gutters.
    float gap=u-h*.16;
    rank=.13+abs(gap)*1.24+h*.095;
    displacement=axis*sign(gap)*.31*power;
    float seam=abs(mix(-w,1.+w,f)-rank);
    shade-=.56*(1.-smoothstep(.001,.016,seam));
  }else if(mode==CUT_FACETS){
    vec2 a=abs(fract(vec2(u*3.7-h,h*2.3+u*.4)+seed)-.5);
    float facet=max(a.x,a.y);
    rank+=.48*(facet-.32);
    vec2 plane=fract(vec2(u*3.7-h,h*2.3+u*.4)+seed)-.5;
    displacement=power*.17*mix(plane.yx,plane,step(a.y,a.x));
    shade-=.19*facet;
  }else if(mode==CUT_FOLD){
    float crease=fract(u*3.75+.5);
    float fold=abs(crease-.5);
    rank+=.35*(fold-.25);
    displacement=power*(axis*(fold-.25)*.33+across*fold*h*.14);
    shade-=.52*fold*(1.+.51*sign(crease-.5));
  }else if(mode==CUT_SIGNAL){
    float envelope=exp(-h*h*9.);
    float wave=envelope*(sin(h*26.+2.8*f)+.41*sin(h*51.-f));
    rank+=.122*wave;
    displacement=axis*.047*wave*power;
  }else if(mode==CUT_RAIN){
    float streaks=grain(film*vec2(.12,3.75)+seed);
    float filament=grain(film*vec2(.53,16.43));
    rank+=.42*streaks+.09*filament;
    displacement=axis*power*(.14*streaks+.061*filament);
  }else if(mode==CUT_RIPPLE){
    vec2 lake=(v-vec2(0.,.066))*vec2(1.,1.62);
    float radius=length(lake), d=radius-.76*f;
    float wake=sin(d*61.)*exp(-abs(d)*6.);
    rank=radius*1.17+.049*wake;
    displacement=lake*(power*.15*wake);
  }else if(mode==CUT_BEAM){
    // The near edge of the overpass overtakes both cameras.
    float delta=rank-mix(-w,1.+w,f);
    shade-=.83*(1.-smoothstep(.024,.125,abs(delta)));
    blur=axis/ratio*.006*power;
  }else if(mode==CUT_IRIS){
    rank=.85-1.2*r;
    displacement=-p/ratio*.32*power;
    blur=-p/ratio*.013*power;
  }else if(mode==CUT_EXPOSURE){
    // Night-port windows carry through first. The existing luminance is the matte.
    float key=dot(texture(source,uv).rgb,vec3(.2126,.7152,.0722));
    rank=.29+.54*sqrt(key)+u*.33;
  }else if(mode==CUT_FROST){
    vec2 veins=v*vec2(1.,1.7);
    rank+=.31*grain(veins)+.32*abs(grain(veins*3.+seed))-.048;
  }else if(mode==CUT_ECLIPSE){
    rank=.41+u*.75+h*h*.69;
    shade-=.38*(1.-smoothstep(.01,.27,abs(rank-f)));
  }
  float alpha=develop(f,rank,w);
  vec2 a=border(uv-displacement*f), b=border(uv+displacement*(1.-f));
  vec4 fromPlate, toPlate;
  if(mode==CUT_RACK){
    fromPlate=defocus(source,a,focus*alpha/ratio);
    toPlate=defocus(target,b,focus*(1.-alpha)/ratio);
  }else if(dot(blur,blur)>.0000001){
    fromPlate=streak(source,a,blur);
    toPlate=streak(target,b,blur);
  }else{
    fromPlate=texture(source,a);
    toPlate=texture(target,b);
  }
  vec4 result=mix(fromPlate,toPlate,alpha);
  result.rgb*=mix(1.,shade,power);
  if(paper>0.) result=mix(result,vec4(.91,.902,.86,1.),paper*power);
  pixel=result;
}
