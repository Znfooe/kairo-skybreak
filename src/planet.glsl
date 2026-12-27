// Orthonormal view of the orbital system. All distances below are in planet radii.
float plHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float plNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  return mix(mix(plHash(i), plHash(i + vec2(1,0)), f.x),
             mix(plHash(i + vec2(0,1)), plHash(i + vec2(1,1)), f.x), f.y);
}

float plCloud(vec2 p) {
  const mat2 spin = mat2(1.68, 1.24, -1.24, 1.68);
  float s = .53 * plNoise(p);
  p = spin * p + 9.4;
  s += .27 * plNoise(p);
  p = spin * p + 7.3;
  s += .135 * plNoise(p);
  return s + .065 * plNoise(spin * p);
}

float plStars(vec2 p, float px) {
  vec2 id = floor(p);
  float power = plHash(id);
  vec2 offset = vec2(plHash(id + 6.2), plHash(id - 2.1));
  vec2 d = (fract(p) - .15 - .7 * offset) / max(.022, .72 * px);
  float flux = .078 + .49 * power * power * power * power;
  return flux * exp(-dot(d,d)) * smoothstep(.27, .81, power);
}

vec3 plSky(vec2 p, float px) {
  vec2 band = vec2(p.x, p.y - .48 * p.x - .24 + .11 * p.x * p.x);
  float dust = plCloud(band * vec2(1.4, 3.3) - 30.);
  float wisps = plCloud(band * vec2(3.3, 7.) + dust * 3.);
  float strip = abs(band.y + dust * .65 - .27);
  float gas = exp(-strip * 1.35) * (.26 + .87 * dust) * wisps;
  vec3 sky = vec3(.009, .024, .063) + vec3(.047,.21,.44) * gas;
  sky += vec3(.14,.34,.42) * smoothstep(.235,.75,gas);
  float stars = plStars(p * 14.,px * 14.) + .52 * plStars(p * 34.,px * 34.);
  sky += vec3(.76,.90,1.) * stars * (.51 + gas * 2.);
  // Distant beacons are resolved separately from the fine background stars.
  vec2 grid = p * 3.4;
  vec2 cell = floor(grid);
  float magnitude = plHash(cell - 3.);
  vec2 delta = fract(grid) - .2 - .6 * vec2(plHash(cell),plHash(cell + 1.));
  float dist = length(delta) / max(.012, 3.4 * px);
  float glow = exp(-dist * dist) + .16 * exp(-dist * .28);
  vec3 tint = mix(vec3(1.,.71,.46),vec3(.45,.77,1.),plHash(cell + 1.7));
  return sky + tint * glow * smoothstep(.75,.995,magnitude);
}

vec3 plWeather(vec3 n, float t, float tilt) {
  // Unwrap the visible hemisphere and advect long cloud decks at different speeds.
  float lat = dot(n.yz, vec2(sqrt(1. - tilt*tilt), tilt));
  float lon = atan(n.x, max(.001, n.z - tilt * n.y));
  vec2 st = vec2(lon * sqrt(max(0.,1. - lat*lat)) + t * .024, lat);
  vec2 current = vec2(st.x * 3., st.y * 6.);
  float haze = plCloud(current + 5.7);
  float eddy = plCloud(current * 2. + 1.55 * haze + vec2(t * .009, 0.));
  st.y += (haze - .5) * .154 + (eddy - .5) * .071;
  st.x += .12 * eddy + .08 * sin(st.y * 22.);
  float cells = plCloud(st * vec2(15., 42.) + 2.3 * eddy);
  float width = st.y + .024 * (cells - .5);
  float bands = plNoise(vec2(width * 12., 3.1)) * .56
              + plNoise(vec2(width * 47., 19.)) * .29
              + plNoise(vec2(width * 134., 50.)) * .15;
  float thermal = .57 * bands + .31 * cells + .19 * haze - .03;
  vec3 color = mix(vec3(.22,.029,.019), vec3(.99,.227,.045), smoothstep(.19,.55,thermal));
  color = mix(color,vec3(1.27,.765,.315),smoothstep(.46,.73,thermal));
  color += vec3(.18,.21,.19) * smoothstep(.55,.76,cells);
  return color;
}

float plTrack(float d, float gap, float aa) {
  return min(1.,gap/aa) * (1. - smoothstep(max(0.,gap - aa), gap + aa, abs(d)));
}

vec3 plBelt(vec3 under, vec2 p, float tilt, float px) {
  // The near half crosses the disk. The far half is drawn behind the globe.
  vec2 plane = p / vec2(1.,tilt);
  float r = length(plane);
  float aa = px * length(plane / vec2(1.,tilt)) / max(.01,r) * .62;
  float belt = plTrack(r - 1.776,.388,aa);
  float light = exp(-abs(r - 1.92) * 5.);
  vec3 col = under + vec3(.095,.284,.375) * light;
  if (r < 1.14 || r > 2.56) return col;
  float groove = mix(plNoise(vec2(58.*r,1.3)),.5,smoothstep(.008,.026,aa));
  float comb = .5 + (.5 * cos(r * 272.)) * (1. - smoothstep(.004,.017,aa));
  float ice = .19 + .32 * groove + .17 * comb + .30 * plNoise(vec2(17.*r,2.));
  float grains = mix(plNoise(plane * 70.),.5,smoothstep(.002,.009,px));
  ice *= .8 + .35 * grains;
  ice *= .36 + .64 * smoothstep(1.41,1.87,r);
  ice *= (1. - .97 * plTrack(r-2.015,.029,aa)) * (1. - .81 * plTrack(r-1.64,.008,aa));
  ice += .49 * plTrack(r-1.96,.012,aa) + .43 * plTrack(r-1.768,.008,aa);
  float filaments = plTrack(r-2.234,.006,aa) + .42 * plTrack(r-2.382,.003,aa)
                  + .46 * plTrack(r-1.263,.004,aa);
  float density = ice * belt + filaments;
  float shadow = smoothstep(-.48,.95,p.x) * (1. - smoothstep(.12,1.24,abs(plane.y - plane.x * .32)));
  vec3 color = mix(vec3(.29,.63,.9),vec3(.96,1.09,1.2),smoothstep(.22,.91,density));
  color += vec3(.71,.34,.08) * exp(-abs(plane.x + .95) * 2.);
  return col * (1. - .77 * density) + color * density * (1. - .72 * shadow);
}

vec3 orbitalView(vec2 uv, float aspect, vec2 mouse, float clockTime, float approach, float portrait) {
  vec2 center = mix(vec2(.713,.475), vec2(.5,.30), portrait);
  float radius = mix(min(.34,.212 * aspect), min(.34 * aspect,.18), portrait);
  radius *= mix(.80,1.,approach);
  vec2 q = (uv - center) * vec2(aspect,-1.) / radius;
  vec2 drag = mouse * vec2(.046,-.042);
  float px = max(.0001,abs(dFdx(q.x)));
  vec2 sky = q + drag * .21;
  q += drag;
  float d = length(q);
  vec3 color = vec3(0.);
  if (d > 1. - px) color = plSky(sky, px);
  vec2 moon = q + vec2(1.32 - .12 * portrait,-.875) - drag * .38;
  float md = length(moon);
  if (md < .14) {
    vec2 m = moon / .104;
    vec3 normal = vec3(m,sqrt(max(0.,1. - dot(m,m))));
    float sun = max(0.,dot(normal,vec3(-.74,.65,-.15)));
    vec3 rock = vec3(.038,.068,.113) + vec3(.8,.81,.8) * sun * (.21 + 1.3 * plCloud(m * 5.));
    rock += vec3(.25,.1,.041) * max(0.,m.x - m.y) * (1. - normal.z);
    color = mix(color,rock,plTrack(md,.104,px));
  }
  float angle = .367 + .043 * mouse.x + .05 * (approach - 1.) + handling.x*.43;
  float tilt = .209 + .024 * mouse.y;
  vec2 p = mat2(cos(angle),-sin(angle),sin(angle),cos(angle)) * q;
  vec3 light = normalize(vec3(-.78,.65,-.14));
  float back = max(0.,dot(p/max(d,.001),light.xy));
  float outer = max(0.,d - 1.);
  vec3 fire = vec3(1.,.245,.048);
  color += fire * (.043 + .75 * back * back) * (exp(-outer * 19.) + .21 * exp(-outer * 4.));
  if (p.y > 0. && d > 1. - px) color = plBelt(color,p,tilt,px);
  if (d < 1. + px) {
    vec3 n = vec3(p,sqrt(max(0.,1. - d*d)));
    float incidence = dot(n,light);
    float diffuse = smoothstep(-.16,.74,incidence);
    vec3 albedo = plWeather(n,clockTime,tilt);
    // The ring plane casts a soft band across the illuminated hemisphere.
    vec3 pole = vec3(0.,sqrt(1.-tilt*tilt),tilt);
    float ray = max(0.,-dot(n,pole)) / dot(pole,light);
    float shadow = plTrack(length(n + ray * light) - 1.82,.33,.1);
    vec3 world = vec3(.027,.04,.075) + albedo * (.086 + .94 * diffuse * (1. - .55 * shadow));
    world += fire * .18 * smoothstep(-.22,.48,incidence);
    float limb = 1. - n.z;
    world += mix(vec3(.046,.217,.34),vec3(1.,.62,.23),back)
           * limb * limb * (.76 + 1.4 * back);
    color = mix(color,world,plTrack(d,1.,px));
  }
  color += mix(vec3(.08,.39,.65), vec3(1.,.67,.31), back) * exp(-abs(d-1.) * 155.) * .82;
  if (p.y <= 0.) color = plBelt(color,p,tilt,px);
  vec2 sunrise = q - vec2(-.762,.65);
  float glare = exp(-length(sunrise) * 6.);
  float streak = exp(-abs(sunrise.y) * 230. - abs(sunrise.x) * 2.8);
  color += vec3(1.,.47,.14) * (.64 * glare + .26 * streak);
  float clear = mix(smoothstep(.11,.55,uv.x),1. - smoothstep(.41,.61,uv.y),portrait);
  return mix(vec3(.008,.018,.049),color,.26 + .74 * clear);
}
