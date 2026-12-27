#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform sampler2D pilot;
uniform sampler2D city;
uniform vec4 frameA, frameB;
uniform vec2 pointer;
uniform vec4 optics; // shutter, roll, aspect, deployment
uniform vec2 focal;
uniform float dispersion, blend, mist, portrait, clockTime;

uniform vec4 handling; // pointer spin, pitch, impulse, contact
uniform vec4 edition; // continuous travel, observatory target, cut treatment, elapsed
uniform vec4 orbit; // space blend, orbit approach, multispectral sweep, warp
// PLANET

// Project a navigation sight around the sun. Occlude the segments behind
// foreground hair and armour, so they occupy a different depth plane.
vec3 sight(vec3 rgb, vec2 art) {
  vec2 p = (art - vec2(.584,.429)) * vec2(1.777,.999);
  float r = length(p);
  float da = max(.00034, fwidth(r));
  float bearing = atan(p.y,p.x+.00001);
  float a = bearing + clockTime*.045 + handling.x;
  float sky = smoothstep(.08,.17,rgb.b-rgb.r) * (1.-smoothstep(.54,.62,art.x));
  float red = smoothstep(.55,.86,rgb.r-rgb.b);
  float tick = smoothstep(.68,.95,cos(a*192.));
  float scale = (1.-smoothstep(.002,.003,abs(r-.394))) * tick;
  scale += (1.-smoothstep(.006,.007,abs(r-.397))) * step(.97,cos(a*24.));
  float outer = plTrack(r-.385,.00052,da);
  float arc = plTrack(r-.416,.00155,da) * step(.51,sin(a*5.));
  float inner = plTrack(r-.351,.00072,da) + plTrack(r-.336,.001,da)*step(.2,cos((bearing-clockTime*.05)*6.));
  vec2 rotated = mat2(.957,.29,-.29,.957)*p;
  float path = length(rotated * vec2(.61,3.7));
  float thread = plTrack(path-.433,.00094,fwidth(path)*.75);
  rgb = mix(rgb,vec3(.08,.19,.26),clamp((scale*.53+outer*.5+arc*.6+thread*.41)*sky,0.,1.));
  return mix(rgb,vec3(1.),clamp(red*(inner*.71+thread*.85),0.,1.));
}

vec3 lens(sampler2D art, vec2 pos, vec2 shift) {
  // Fold just the overscan in the open sky, preserving the subject's aspect.
  pos.x = abs(pos.x);
  vec3 rgb = texture(art, pos).rgb;
  if (dispersion > .0001) {
    rgb.r = texture(art, pos + shift).r;
    rgb.b = texture(art, pos - shift).b;
  }
  return rgb;
}

// Conservation of perspective: the rails are drawn in inverse distance,
// carrying the eye through a shaft and into the open reactor chamber.
vec3 shaft(vec2 xy, float travel, float phase, float clock) {
  float d = max(.028,length(xy));
  float a = atan(xy.y,xy.x+.000001);
  float id = floor((a+3.15)*80.);
  float seed = plHash(vec2(id,14.5));
  float z = .33/d + travel * 8.;
  float head = fract(z * (.42+.7*seed)+seed*60.);
  float wire = smoothstep(.89,.985,cos(a*220.)) * smoothstep(.48,.82,head);
  float gate = smoothstep(.96,1.,cos(z*7.4+a*.0));
  float strut = pow(max(0.,cos((a+.06*clock)*16.)),24.);
  vec3 paint = mix(vec3(.075,.77,1.),vec3(1.,.19,.035),step(.74,seed));
  vec3 c = vec3(.009,.035,.09) + (wire*2. + strut*.4)*paint;
  c += vec3(.72,.92,1.)*gate*step(.18,cos(a*8.))*phase;
  c += vec3(.07,.43,.98)*(.067/(d+.045));
  return c*smoothstep(.017,.15,d)+vec3(.64,.92,1.)*exp(-d*15.);
}

vec3 drydock(vec2 q, float t, float intro) {
  vec2 f=q+.015*pointer;
  float r=length(f);
  float a=atan(f.y,f.x+.000001);
  vec2 grid=abs(fract(f*16.+.5)-.5);
  vec2 minor=abs(fract(f*80.+.5)-.5);
  float trace=1.-smoothstep(.002,.017,min(grid.x,grid.y));
  float cross=1.-smoothstep(.016,.028,max(grid.x,grid.y));
  vec3 cyan=vec3(.26,.84,1.);
  vec3 c=vec3(.021,.056,.098)+cyan*(.05*trace+.22*cross+.018*step(min(minor.x,minor.y),.05));
  c+=vec3(.03,.12,.18)*exp(-r*3.);
  float band=plTrack(r-.395,.00065,.001)+plTrack(r-.384,.00039,.001);
  float mark=plTrack(r-.365,.008,.001)*step(.85,cos(a*192.+t));
  float fan=plTrack(r-.369,.0017,.001)*step(.68,cos(a*9.+t*.32));
  float amber=plTrack(r-.401,.0022,.0008)*step(.81,cos(a*4.-t*.3));
  c+= cyan*(band*.42+mark*.33+fan*.96) + vec3(1.,.27,.04)*amber;
  c+= vec3(.94,.3,.04) * exp(-r*7.)*(.28+intro);
  return c;
}

vec3 singularity(vec2 p, float t, vec3 stars) {
  vec2 disk=mat2(.946,.325,-.325,.946)*p;
  float d=length(p);
  float inner=length(disk*vec2(1.,2.3));
  float bend=max(0.,1.43-abs(disk.x));
  float h=disk.y+.59*bend*bend;
  float beam=exp(-abs(h)*11.)*.94+exp(-abs(disk.y)*27.)*1.7;
  float flicker=plNoise(vec2(inner*42.,atan(p.y,p.x+.00001)*5.+t*.48));
  vec3 gold=mix(vec3(.88,.084,.015),vec3(1.,.86,.47),flicker);
  vec3 result = stars*.51+gold*beam*exp(-inner*.22)+gold*(.19/max(.04,abs(d-.81)))*.48;
  result=mix(vec3(.002,.005,.015),result,smoothstep(.762,.785,d));
  return result+vec3(1.,.72,.37)*exp(-abs(d-.79)*151.)+gold*exp(-abs(disk.y-.06)*66.);
}

void main() {
  vec2 scale = vec2(optics.z,1.);
  float travel = edition.x;
  vec2 ray = (uv - focal) * scale;
  float radius = length(ray);
  float speed = optics.x * optics.x;
  float angle = optics.y * (1. + smoothstep(.0, .82, radius) * .6);
  float ca = cos(angle), sa = sin(angle);
  vec2 warped = mat2(ca,sa,-sa,ca) * ray / scale;
  warped *= 1. - speed * min(.22,radius*.23);
  vec2 a = (warped + focal - frameA.xy) / frameA.zw;
  vec2 b = (warped + focal - frameB.xy) / frameB.zw;
  vec2 d = (a - vec2(.71,.45)) * vec2(1.5,1.);
  float depth = 1. - smoothstep(.18,.52,length(d));
  vec2 offset = pointer * vec2(.009,.014);
  vec2 grip=vec2(sin(handling.x),sin(handling.y));
  float dolly=.105*dot(grip,grip)+.125*handling.z;
  a=mix(a,vec2(.67,.358),dolly)+grip*vec2(.033,-.025);
  b=mix(b,vec2(.62,.48),dolly)+grip*vec2(.055,-.06);
  a += offset * (.35 + 1.18 * depth);
  vec2 drift = vec2(sin(clockTime*.68),sin(clockTime*.85));
  a += drift*vec2(.0036,.0053)*(.54+depth);
  b += drift*vec2(.0029,.0036);
  // The pilot's pupil lands on the crop used by the incoming RETINA plate.
  // It stays registered through the overlap rather than exposing two eyes.
  if (edition.z>.5 && travel<.155){
    float shot=travel*7.;
    float k=1.-smoothstep(.075,.925,shot);
    float zoom=1.+.37*k;
    vec2 crop=max(vec2(1.),vec2(1.777/scale.x,scale.x/1.777));
    vec2 anchor=vec2(.5,.46+.04*zoom)+vec2(.057,-.008)*min(1.,scale.x)*k/scale;
    vec2 eye=vec2(.697,.299)+pointer*vec2(.015,.016);
    vec2 detail=eye+(uv-anchor)/(crop*(2.98+.72*shot)*zoom);
    a=mix(a,detail,smoothstep(0.,.48,shot));
  }
  // Wind ripples the silk and hair tips but leaves the face registered.
  float silk = smoothstep(.68,.82,a.y) * (1. - smoothstep(.19,.54,a.x));
  float hair = smoothstep(.82,1.,a.x) * (1. - smoothstep(.45,.65,a.y));
  a.y += (.011 * silk + .006 * hair) * sin(clockTime * 1.55 + a.x * 20.);
  b += offset * (.5 + b.x * b.x + b.y * .25);

  vec2 shift = vec2(.0042,.0013) * dispersion;
  vec3 rgb = vec3(0.);
  if (blend < 1.) rgb = lens(pilot, a, shift * (1. + depth * .45));
  if (blend > 0.) {
    // Expanding optical iris, centered on the point shared by both shots.
    float aperture = blend * 1.35 - .18;
    float mask = min(.99,length(ray / max(1.,optics.z * .78)));
    float t = mix(blend, smoothstep(mask - .18, mask + .18, aperture), speed);
    rgb = mix(rgb, lens(city, b, shift), t);
  }
  float edge = 1. - smoothstep(-.24,.54,uv.x);
  float clouds = smoothstep(.63,.98,uv.y) * (1. - smoothstep(.2,.65,uv.x));
  float haze = min(.87, .75 * edge + clouds * .30 + .28 * blend * (1. - smoothstep(.26,.56,uv.x)));
  if (portrait > .5) haze = smoothstep(.398,.672,uv.y);
  vec3 ice = mix(vec3(.827,.932,.997),vec3(.988,.996,1.),uv.y);
  rgb = mix(rgb, ice, haze);
  if (blend < 1.) {
    vec3 ui = sight(rgb,a);
    if (portrait < .5 && length(uv-vec2(.318,.17)-drift*.013) < .162) {
      vec2 m = ((uv-vec2(.318,.17))*scale + pointer * .009) / .046;
      float arc=.331+handling.x;
      m = mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*m/(1.+.8*handling.z);
      float d = length(m);
      vec3 normal = vec3(m.x,-m.y,sqrt(max(0.,1.-d*d)));
      float light = max(0.,dot(normal,vec3(-.6,.74,.05)));
      vec3 moon = mix(vec3(.066,.15,.22),vec3(.935,.99,1.),light);
      if(d<1.) moon += .14 * plNoise(m*8.) + pow(1.-normal.z,4.)*.22;
      float belt = length(m*vec2(1.,5.));
      float halo = plTrack(belt-1.85,.074,.037) + .6*plTrack(belt-2.11,.025,.03);
      if(m.y<0.) ui=mix(ui,vec3(.09,.16,.22),.6*halo);
      ui=mix(ui,moon,1.-smoothstep(.97,1.02,d));
      if(m.y>=0.)ui=mix(ui,mix(vec3(.08,.13,.23),vec3(1.),step(d,1.)),halo*.78);
    }
    vec2 visor=(a-vec2(.696,.300))*vec2(1.78,1.);
    float glint=exp(-abs(visor.y+.29*visor.x)*650.-length(visor)*34.);
    ui+=vec3(.06,.68,.99)*glint*pow(max(.0,sin(clockTime*1.37)),6.);
    rgb = mix(rgb,ui,1.-max(blend,speed));
  }
  float shade = smoothstep(.705,.986,uv.y) * smoothstep(.43,.73,uv.x);
  rgb = mix(rgb,vec3(.012,.033,.084), .74 * shade * (1. - portrait));
  vec2 axis=vec2(mix(.56,.5,portrait),mix(.48,.305,portrait));
  vec2 q=(uv-axis)*scale;
  if (mist>0. && orbit.x<1.) {
    rgb=mix(rgb,drydock(q,clockTime,optics.x),mist);
  }
  if (speed>.001 && travel>1.) {
    float strength=pow(speed,1.85);
    rgb=mix(rgb,shaft(q,travel,1.-orbit.w,clockTime),strength);
  }
  if (orbit.x > 0.) {
    vec3 stars = orbitalView(uv + warped * orbit.w * .045, optics.z, pointer+grip*1.35, clockTime+handling.x*10., orbit.y+handling.z*.63, portrait);
    if(edition.y>.001) {
      float iceWorld=smoothstep(.0,1.,edition.y);
      if(edition.z>.5 && travel>3. && edition.y<1.){
        // Ice advances along ridges in the actual surface, not over the HUD.
        float ridge=abs(plNoise(uv*scale*6.)-.5);
        float edge=.57*(.5-uv.y)+.18*(.5-uv.x)+.34*ridge;
        float freeze=smoothstep(.31,.69,edition.y+edge*4.*edition.y*(1.-edition.y));
        iceWorld=mix(iceWorld,freeze,smoothstep(3.,3.063,travel));
      }
      float iceLight=dot(stars,vec3(.34,.55,.11));
      vec3 blue=iceLight*vec3(.53,1.15,1.38)+stars*.1;
      stars=mix(stars,blue,iceWorld);
      if(edition.y>1.) {
        vec2 centre=mix(vec2(.713,.475),vec2(.5,.30),portrait);
        float size=mix(min(.34,.212*optics.z),min(.34*optics.z,.18),portrait);
        vec2 d=(uv-centre)*scale/size + pointer*.043;
        float spin=handling.x*.36;
        d=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*d;
        vec3 hole=singularity(d,clockTime,vec3(.1,.16,.31)*plHash(floor(uv*840.))*step(.996,plHash(floor(uv*840.))));
        float collapse=edition.y-1.;
        float falloff=1.-smoothstep(.1,2.,length(d));
        collapse+=step(.5,edition.z)*(falloff-.52)*1.6*collapse*(1.-collapse);
        stars=mix(stars,hole,smoothstep(0.,1.,collapse));
      }
    }
    rgb=mix(rgb,stars,orbit.x);
  }
  if (speed > .001) {
    // Radial shutter streaks, phase-locked to the camera, not free particles.
    float bearing = atan(ray.y,ray.x + .00001);
    float channel = bearing * 59. + angle * 22.;
    float rand = fract(sin(floor(channel) * 13.456) * 794.71);
    float ink = pow(max(0.,cos(channel * 6.28318)), 15.);
    float line = ink * smoothstep(.12 + .65*rand, .94, radius) * speed;
    rgb = mix(rgb,vec3(1.),.84 * line);
    float reticle = .083 + .5*(1.-speed) + .22*optics.w;
    float ring = 1. - smoothstep(.0008,.0025,abs(radius-reticle));
    float ticks = step(.87,cos(100.*(bearing + angle))) * step(abs(radius-reticle-.008),.006);
    rgb = mix(rgb,vec3(.98,1.,1.),clamp((ticks + ring)*speed*speed*.69,0.,1.));
  }
  if (orbit.z > .001) {
    float sweep = orbit.z * 1.3 - .14;
    float band = uv.x + .09 * (uv.y-.5);
    float y = dot(rgb,vec3(.27,.62,.11));
    float edgeInk = length(vec2(dFdx(y),dFdy(y)));
    vec2 grid = abs(fract(uv * scale * 18.)-.5);
    vec3 cyan = vec3(.20,.92,1.);
    vec3 negative = vec3(.011,.048,.11) + cyan * (pow(max(.0,1.-y),1.9) *.7+min(.8,edgeInk*2.3));
    negative += step(min(grid.x,grid.y),.011) * vec3(.016,.06,.079);
    negative += .053 * cos(gl_FragCoord.y*1.75) * cyan;
    negative = mix(negative,vec3(1.,.235,.035),smoothstep(.3,.72,rgb.r-rgb.b));
    rgb = mix(rgb,negative,1. - smoothstep(sweep-.06,sweep+.06,band));
    rgb += cyan * exp(-105.*abs(band - sweep));
  }
  pixel = vec4(rgb, 1.);
}
