#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform sampler2D source, target, stock;
uniform vec4 timeline; // progress, cut index, aspect, seconds
uniform vec2 eye;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 field(vec2 v){return texture(stock,v).rgb-.5;}
vec4 refractFrame(sampler2D img,vec2 p,vec2 fringe){
  vec4 frame=texture(img,p);
  frame.r=texture(img,p+fringe).r;
  frame.b=texture(img,p-fringe).b;
  return frame;
}
void main(){
  float f=timeline.x, id=timeline.y, t=timeline.w;
  vec2 aspect=vec2(timeline.z,1.);
  vec2 pivot=vec2(.5)+eye*.038;
  if(id<.5)pivot=mix(vec2(.5,.36),vec2(.676,.38),smoothstep(.8,1.35,aspect.x))+eye*.019;
  vec2 p=(uv-pivot)*aspect;
  float r=length(p), power=4.*f*(1.-f);
  float key=mod(floor(id+1.),7.);
  float phase=fract(id*.618034);
  vec2 v=turn(phase*4.-1.)*p;
  vec2 flow=vec2(.32*f+.018*t,phase+.05*f);
  // A ridged, domain-warped film. The central location of the front depends
  // solely on scroll, while the micro-grain slowly travels through it.
  vec2 q=v*.48+phase;
  vec3 base=field(q-flow*.33);
  vec3 grain=field(q*1.76+base.rg*.54+flow);
  vec3 emulsion=field(q*3.+base.gr*.74+grain.rg*.21-.41*flow);
  vec2 brush=vec2(grain.g+emulsion.r,base.r+grain.r);
  float edge=base.r*.63+grain.r*.24+emulsion.r*.16;
  float energy=.56;
  vec3 dye=mix(vec3(.14,.69,.98),vec3(1.,.32,.09),step(.48,phase));
  if(key==1.||key==0.){
    // pressure lens / iris
    float radius=r/length(aspect);
    edge+=.91*(radius-.28);
    brush+=p*(1.18+.3*grain.g);
  }else if(key==2.||key==6.){
    // flowing emulsion pulled into a bundle of fine filaments
    vec2 fibre=vec2(v.x*4.+brush.x*.35,v.y*.29+phase);
    float thread=field(fibre).r;
    edge+=v.x*.36+thread*.22;
    brush+=turn(-phase*4.+1.)*vec2(.29,thread*1.8+.87);
    dye=vec3(.93,.52,.18);
  }else if(key==3.||key==4.){
    // torn ink with broken screen print and a granular exposed rim
    float speck=field(v*4.4+flow).b;
    edge+=.33*v.y+.108*speck;
    brush+=vec2(.16,.12)*speck;
    energy=.39;
  }else{
    // differential rotation across the focal plane
    float a=atan(p.y,p.x+.00001);
    edge+=sin(a*2.+r*6.+grain.r*3.)*.21+v.y*.12;
    brush+=vec2(p.y,-p.x)*1.36;
  }
  float boundary=f+(edge*power*.81);
  float reveal=mix(f,smoothstep(.21,.79,boundary),.86);
  float caustic=exp(-abs(boundary-.5)*15.);
  vec2 ray=(brush*.041+p*.151)*power/aspect;
  vec2 split=power*(.0028+.011*caustic)*(brush+vec2(.23,.08))/aspect;
  vec2 a=uv-ray*(.56+.76*f);
  vec2 b=uv+ray*(1.25-.73*f)-p*.17*power/aspect;
  // Fold overscan back at the lens edge rather than stretching the last texel.
  a=1.-abs(1.-abs(a)); b=1.-abs(1.-abs(b));
  vec4 first=refractFrame(source,a,split);
  vec4 second=refractFrame(target,b,-split);
  vec4 outColor=mix(first,second,reveal);
  float stria=abs(fract((boundary+emulsion.g*.044)*13.)-.5);
  float glint=(.05+.88*caustic*caustic+.1*caustic/(.3+stria*8.))*power*energy;
  vec3 foil=mix(dye,dye.gbr,smoothstep(-.31,.36,grain.g+emulsion.g));
  float film=field(uv*vec2(6.,4.)).b;
  outColor.rgb+=foil*glint+power*(.052*film-.049);
  outColor.a=max(outColor.a,glint);
  pixel=vec4(min(outColor.rgb,vec3(outColor.a)),outColor.a);
}
