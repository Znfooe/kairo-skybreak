#version 300 es
precision highp float;
in vec3 vPos,vNormal,local,vUv;
uniform vec4 lens;
uniform float phase;
out vec4 color;
float hash(vec3 v){
  vec3 p=fract(v*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),f.x),
  mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),f.x),f.y),
  mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),f.x),
  mix(hash(a+vec3(0,1,1)),hash(a+1.),f.x),f.y),f.z);
}
vec3 studio(vec3 r) {
  vec3 a=mix(vec3(.019,.031,.058),vec3(.61,.75,.93),smoothstep(-.37,.92,r.y));
  float soft=dot(r,normalize(vec3(.7,.92,-.14)));
  a*=.23+smoothstep(.24,.26,abs(soft));
  a+=vec3(.78,.9,1.2)*(smoothstep(.61,.69,r.y)*1.4+smoothstep(.92,.93,-r.x)*3.);
  a+=vec3(.26,.84,1.)*exp(-22.*abs(.4*r.x+.22*r.z+r.y+.52))*3.;
  a+=vec3(1.,.27,.038)*smoothstep(.47,.63,r.x)*(2.*smoothstep(-.6,.4,r.z)+exp(-11.*abs(r.y+.22))*5.);
  a+=vec3(3.)*smoothstep(.97,.99,dot(r,normalize(vec3(-.6,.85,.4))));
  return a;
}
float trace(float t, float width){return 1.-smoothstep(width,width+.006,abs(t));}
void main(){
  vec3 e=normalize(vec3(0.,0.,4.)-vPos);
  vec3 n=normalize(vNormal);
  vec3 r=reflect(-e,n);
  float fres=pow(1.-max(0.,dot(e,n)),3.);
  vec3 c;
  if(lens.w<.5){
    // Volumetric solar granulation below a dielectric outer skin.
    vec3 p=normalize(local)*3.7+phase*vec3(.03,.09,.018);
    p+=.7*noise3(p+phase*.17);
    float j=noise3(p*2.2)+.49*noise3(p*5.1)+.24*noise3(p*11.2)+.12*noise3(p*24.);
    float lava=pow(max(0.,1.-abs(j-.89)),6.);
    float arc=exp(-abs(j-.907)*72.);
    c=mix(vec3(.29,.007,.001),vec3(2.,.24,.006),smoothstep(.52,1.1,j));
    c+=vec3(2.8,.74,.033)*lava+vec3(1.6,2.,.61)*arc;
    c+=studio(r)*(.032+.51*fres)+vec3(2.,.8,.039)*fres;
  }else{
    vec2 q=vUv.xy;
    float mat=floor(vUv.z);
    float id=floor(fract(vUv.z)*100.+.5);
    float paint=step(2.5,mod(id,4.));
    float grain=hash(vec3(floor(q.y*734.),id,0.))-.5;
    float scratch=hash(floor(local*229.))-.5;
    vec3 env=studio(normalize(r+.012*vec3(grain,scratch,grain)));
    float ndl=max(0.,dot(n,normalize(vec3(-.46,.83,.44))));
    float rim=max(0.,dot(n,-normalize(vPos)));
    float sheen=.28+ndl*.65+fres*.86;
    vec3 body=mix(vec3(.54,.655,.76),vec3(.99,.085,.004),paint);
    if(lens.w<2.5) body=mix(body*.23,vec3(.8,.32,.065),step(2.5,mod(id,5.)));
    c=(body*(.045+ndl*.64)+env*(.13+.71*fres))*(.98+.10*grain+.05*scratch);
    float ends=min(q.x,1.-q.x);
    float gasket=trace(ends-.085,.023);
    float bevel=trace(ends-.121,.007);
    if(mat>1.5)c=env*vec3(.38,.43,.49)*(.77+grain*.22+fres);
    if(mat>2.5)c=env*.12+vec3(.035,.046,.057)*sheen;
    c=mix(c,env*.026,gasket)+bevel*env*.44;
    c*=.52+.48*smoothstep(.003,.075,ends);
    vec2 d=(vec2(ends,q.y)-vec2(.191,.5))*vec2(2.5,1.);
    float screw=length(d);
    float louvre=step(.32,q.x)*step(q.x,.669)*step(.392,q.y)*step(q.y,.55);
    if(mat<1.5){
      c=mix(c,(env*.24+vec3(.02,.04,.06))*(.6+.6*sin(q.x*189.)),louvre);
      c=mix(c,vec3(.03)+env*trace(screw-.04,.008)*(.54+d.y*10.),trace(screw,.052));
      c+=vec3(1.,.12,.007)*trace(q.y-.635,.014)*step(.3,ends);
    }
    float hot=.69+.31*sin(id*2.+phase*1.4);
    if(mat>3.5)c=vec3(.063,.64,1.46)*hot*(.86+.14*cos(q.x*40.))+env*.21;
    if(mat>2.5&&mat<3.5)c+=vec3(3.,.44,.018)*trace(q.y-.5,.135)*hot;
    c+=vec3(1.,.155,.008)*rim*rim*(1.96-.44*lens.w)*clamp(1.-lens.y,0.,1.);
    c+=env*fres*.23;
  }
  c=pow(max(vec3(0.),1.-exp(-c*1.28)),vec3(.57));
  color=vec4(c,lens.z);
}
