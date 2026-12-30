// The look: surface-locked halftone, ink lines, misregistered colour, and the wave that swaps worlds.
import * as THREE from 'three';

export const PRESETS = {
  comic:     { dot: 7,  ink: 1.5, misprint: 1.6, soft: 0 },
  riso:      { dot: 12, ink: 0.0, misprint: 4.0, soft: 0 },
  storybook: { dot: 6,  ink: 0.7, misprint: 0.0, soft: 0.85 },
};

const V = h => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
// Sky and haze: three colours from horizon to top, for each world
export const AIR = { a: ['#ffe699', '#ff9eb3', '#b399ff'], b: ['#fff7ad', '#ffd41a', '#ff8c1f'], haze: 1 };
export function setAir(air = AIR) { const m = { ...AIR, ...air }; uniforms.uAirA.value = m.a.map(V); uniforms.uAirB.value = m.b.map(V); uniforms.uHaze.value = m.haze; }

export const uniforms = {
  uAirA: { value: AIR.a.map(V) }, uAirB: { value: AIR.b.map(V) }, uHaze: { value: 1 },
  uTime: { value: 0 }, uTick: { value: 0 }, uPx: { value: 1 }, uFocal: { value: 1000 },
  uDot: { value: 7 }, uInk: { value: 1.5 }, uMis: { value: 1.6 }, uSoft: { value: 0 },
  uOrigin: { value: new THREE.Vector3() }, uRadius: { value: 1e4 }, uAge: { value: 99 },
  uFrom: { value: 0 }, uTo: { value: 0 }, uHop: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.8, 0.66, 0.34).normalize() },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uWide: { value: null }, uWideM: { value: new THREE.Matrix4() }, uSigns: { value: null }, uIndoor: { value: 0 },
};

const COMMON = /* glsl */`
precision highp float;
uniform float uTime,uTick,uPx,uFocal,uDot,uSoft,uRadius,uAge,uFrom,uTo,uHop;
uniform vec3 uOrigin,uSun;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float hop(vec3 p){float d=(distance(p,uOrigin)-uRadius)/6.;return exp(-d*d)*uHop;}
`;
const LOOK = /* glsl */`
// Distance to the centre of a rotated dot grid cell, 0 to .707
float grid(vec2 p,float a){float c=cos(a),s=sin(a);return length(fract(mat2(c,-s,s,c)*p)-.5);}
float cover(float d,float k,float aa){return k<=.01?0.:1.-smoothstep(-aa,aa,d-.74*sqrt(k));}
// Nearest black square of a chessboard, where black squares are those whose coordinates add up to an even number
vec2 blackSquare(vec2 q){vec2 c=floor(vec2(q.x+q.y,q.x-q.y)*.5+.5);return vec2(c.x+c.y,c.x-c.y);}
// Which world this point is printed in. The edge of the wave is itself a halftone.
float world(float dist,out float edge){
  float e=clamp((uRadius-dist)/(8.+dist*.12),0.,1.);
  float inside=cover(grid(gl_FragCoord.xy/(13.*uPx),.4),e,.06);
  if(e>=1.)inside=1.;
  edge=inside*(1.-smoothstep(.15,.95,e))*step(.001,e);
  return mix(uFrom,uTo,inside);
}
uniform vec3 uAirA[3],uAirB[3];uniform float uHaze,uIndoor;
vec3 air(float y,float w){
  vec3 a=mix(uAirA[0],uAirA[1],smoothstep(0.,.24,y));
  a=mix(a,uAirA[2],smoothstep(.2,.8,y));
  vec3 b=mix(uAirB[0],uAirB[1],smoothstep(0.,.2,y));
  b=mix(b,uAirB[2],smoothstep(.25,.85,y));
  return mix(a,b,w);
}
vec2 oct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
const vec3 HOT=vec3(1.,.98,.86);
`;

export function comicMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, side: THREE.DoubleSide,
    vertexShader: COMMON + /* glsl */`
in vec3 colA,colB;in vec4 fx;
out vec3 vA,vB,vW,vL,vN,vLN;out vec2 vUv;out vec4 vFx;out float vZ;
void main(){
  mat4 M=modelMatrix;vFx=fx;
#ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;vFx.w=.04+mod(fx.w+float(gl_InstanceID)*.137,.95);   // each copy gets its own outline
#endif
  vec4 w=M*vec4(position,1.);
  w.y+=hop(w.xyz);
  vW=w.xyz;vL=position*vec3(length(M[0].xyz),length(M[1].xyz),length(M[2].xyz));vLN=normal;vN=mat3(M)*normal;vA=colA;vB=colB;vUv=uv;
  vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;
}`,
    fragmentShader: COMMON + LOOK + /* glsl */`
in vec3 vA,vB,vW,vL,vN,vLN;in vec2 vUv;in vec4 vFx;in float vZ;
uniform highp sampler2DShadow uShadow,uWide;uniform highp sampler2DArray uSigns;   // pages of lettering: which page is folded into the first number, two for each
vec3 page(vec2 u){float l=floor(u.x*.5);return vec3(u.x-2.*l,u.y,l);}
uniform mat4 uShadowM,uWideM;
layout(location=0) out vec4 oCol;layout(location=1) out vec4 oGeo;
// One round dot, with its edge softened by exactly one screen pixel in whichever direction it is seen
float spot(vec2 d,float r,mat2 J){float l=length(d),a=clamp(.7*length((d/max(l,1e-4))*J),.01,.6);return 1.-smoothstep(-a,a,l-r);}
// Dots are glued to the surface. As it recedes, every other dot (the black squares of a chessboard stay, the white ones go)
// shrinks away while its neighbours grow to take its place. What is left is the same grid, turned 45 degrees and 1.4 times
// coarser, so sizes on screen stay close to even and no dot moves, doubles or pops.
float halftone(vec2 p,float k,float floorish,float calm){
  float size=max(uDot*uPx*vZ/uFocal,.004),lv=2.*log2(size),n=floor(lv),s=exp2(n*.5),f=smoothstep(.2,.8,lv-n);
  mat2 R=mod(n,2.)<.5?mat2(.8776,-.4794,.4794,.8776):mat2(.2816,-.9595,.9595,.2816),J=R*mat2(dFdx(p),dFdy(p))/s;vec2 q=R*(p/s);
  float seen=max(length(J[0]),length(J[1]))*s/size*(1.+floorish);   // pixels are this big compared with a dot cell; floors go plain sooner, to stay calm underfoot
  float flatten=max(max(max(uSoft,calm),smoothstep(.22,.42,seen)),smoothstep(45.,170.,vZ)*.6);   // distance settles into quieter, flatter tone
  if(flatten>=1.||k<=.01)return k<=.01?0.:k;
  vec2 o=q-vec2(1.,0.);
  float kept=spot(q-blackSquare(q),.74*sqrt(k*(1.+f)),J),going=spot(o-blackSquare(o),.74*sqrt(k*(1.-f)),J);
  return mix(max(kept,going),k,flatten);
}
// A sharp shadow map near the point of interest, and a coarse one for the rest of the district
float sunlight(vec3 p,vec3 n){
  float slant=1.-max(dot(n,uSun),0.);
  vec3 s=(uShadowM*vec4(p+n*(.03+.09*slant),1.)).xyz,e=abs(s-.5);
  float outside=smoothstep(.44,.49,max(e.x,e.y)),l=0.,far=1.;
  if(outside<1.){s.z-=.0004;vec2 r=vec2(.75)/vec2(textureSize(uShadow,0));   // four taps, each already a smooth 2x2
    l=.25*(texture(uShadow,s+vec3(r.x,r.y,0.))+texture(uShadow,s+vec3(-r.x,r.y,0.))+texture(uShadow,s+vec3(r.x,-r.y,0.))+texture(uShadow,s-vec3(r.x,r.y,0.)));}
  if(outside>0.){vec3 w=(uWideM*vec4(p+n*.45,1.)).xyz;e=abs(w-.5);
    if(max(e.x,max(e.y,e.z))<.5)far=mix(texture(uWide,w-vec3(0.,0.,.0012)),1.,smoothstep(.45,.5,max(e.x,e.y)));}
  return mix(l,far,outside);
}
void main(){
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
  float edge,w=world(distance(vW,uOrigin),edge);
  vec3 base=mix(vA,vB,w);
  vec3 an=abs(vLN);
  vec2 p=an.x>an.y&&an.x>an.z?vL.zy:an.y>an.z?vL.xz:vL.xy;
  int kind=int(vFx.x+.5);float glow=vFx.y,seed=vFx.z,shine=smoothstep(.45,.9,glow);   // shine: how much light this throws around it after a burst
  if(kind==1&&an.y<.5){                       // distant facades: printed windows
    vec2 c=p/vec2(2.6,3.4),f=fract(c),a=max(fwidth(c),1e-3);
    // Edges one pixel soft; where a window is smaller than a pixel, settle on the average instead of sparkling
    vec2 o2=clamp((vec2(.26,.275)-abs(f-vec2(.5,.525)))/a+.5,0.,1.);o2=mix(o2,vec2(.52,.55),smoothstep(.35,.9,a));
    float on=o2.x*o2.y;
    float r=hash(floor(c)+seed*91.);shine=on*step(.7,r)*.8;
    base=mix(base,r>.7?mix(vec3(1.,.93,.66),vec3(.35,.95,1.),w):base*.62,on);
  }else if(kind==2){                          // lettering
    float word=texture(uSigns,page(vUv)).r;base=mix(base,mix(vec3(1.,.96,.84),vec3(1.,.96,.4),w),word);glow=.94;shine=word*.8;
  }else if(kind==7){                          // added for the site: black lettering on a colour plate, as on the Playful pages
    float word=texture(uSigns,page(vUv)).r;base=mix(base,vec3(.07),word);glow=.94;
  }else if(kind==3){                          // glass
    float s=vUv.x*.8+vUv.y+seed;
    vec3 lit=mix(vec3(1.,.86,.48),vec3(.30,.96,1.),w);
    base=mix(base,mix(base,vec3(1.),.38),step(.55,fract(s*1.3))*step(fract(s*1.3),.8));
    if(seed>.66){base=mix(lit,lit*vec3(1.,.72,.75),step(vUv.y,.35+.3*fract(seed*37.)));glow=.8;shine=.7;}
  }else if(kind==4){                          // awning stripes
    base=mix(base,mix(vec3(1.,.95,.86),vec3(1.,.9,.25),w),step(.5,fract(vUv.x)));
  }else if(kind==5){                          // road: broad dry-brush patches
    base*=.94+.12*step(.55,noise(p*vec2(.5,.16)));
  }
  if(kind==6){                                // water: drifting cut-paper bands
    vec2 q=vW.xz*vec2(.10,.42)+vec2(uTime*.12,uTime*.05);float r=noise(q)*.65+noise(q*2.7+3.)*.35;
    float near=1.-smoothstep(.25,.9,length(fwidth(q)));   // bands finer than a pixel would sparkle at the horizon
    base=mix(base,mix(base,vec3(1.),.34),mix(.12,step(.6,r)*step(r,.68),near));base*=1.-.12*mix(.15,step(r,.34),near);
  }
  float ndl=dot(n,uSun);
  float v;if(uIndoor>.5)v=.60+.34*n.y+.10*n.x+.05*n.z+.10*(noise(p*.16+seed*7.)-.5);   // lamps overhead, everywhere the same
  else{v=clamp(ndl*2.1,0.,1.)*sunlight(vW,n);
  v=v*(.80+.2*smoothstep(0.,9.,vW.y))+(1.-v)*(.10+.30*noise(p*.16+seed*7.)*smoothstep(12.,0.,vW.y));}
  v=clamp(max(v,glow),0.,1.);
  float k=1.-v,floorish=smoothstep(.5,.9,n.y);
  // Ground is mostly flat tone with a whisper of dots, or it becomes a mesh that fights with everything standing on it
  float dots=halftone(p,k,floorish,kind==5||kind==6?floorish*.86:0.);
  vec3 shade=base*mix(vec3(.66,.47,.84),vec3(.55,.42,.90),w)+mix(vec3(.05,.0,.09),vec3(.05,.0,.12),w);
  vec3 lit=base*mix(vec3(1.06,1.,.95),vec3(1.05),w);
  vec3 c=mix(lit,shade,dots);
  vec3 dir=normalize(vW-cameraPosition);
  float fog=1.-exp(-max(0.,vZ-24.)*.0105*uHaze);
  c=mix(c,air(max(dir.y,0.),w),fog*.93);
  c=mix(c,HOT,edge);
  oCol=vec4(c,1.-shine*w*(1.-edge));oGeo=vec4(oct(n),vFx.w,vZ);   // alpha below 1 marks a light; other shaders just write 1
}`,
  });
}

// For a mesh whose own vertex shader moves its points: give the same movement here and set the result as mesh.customDepthMaterial,
// so its shadow moves too. The vertex shader only has to set gl_Position; the camera it sees is the sun.
export function shadowMaterial(vertexShader, own = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...uniforms, ...own }, vertexShader, side: THREE.DoubleSide, colorWrite: false,
    fragmentShader: 'precision lowp float;out vec4 o;void main(){o=vec4(1.);}' });
}

export function skyMesh() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...uniforms, uInv: { value: new THREE.Matrix4() } }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: `uniform mat4 uInv;out vec3 vD;void main(){vec4 p=uInv*vec4(position.xy,1.,1.);vD=p.xyz/p.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: COMMON + LOOK + /* glsl */`
in vec3 vD;layout(location=0) out vec4 oCol;layout(location=1) out vec4 oGeo;
void main(){
  vec3 d=normalize(vD);float edge;
  float w=world(length(d-normalize(uOrigin-cameraPosition))*150.+20.,edge);
  if(uIndoor>.5){oCol=vec4(mix(air(0.,w),HOT,edge),1.);oGeo=vec4(0.,0.,0.,600.);return;}   // indoors there is only distance
  // Wrapped round the horizon, straight ahead at -z. The two ends meet behind, where they are blended so no seam shows
  float turn=atan(d.x,-d.z),y=max(d.y,0.),back=smoothstep(2.2,3.1416,abs(turn));vec2 q=vec2(turn,d.y/max(length(d.xz),.05));
  vec3 c=air(y,w);
  // Sun discs hang where the street vanishes
  float r=length(q-vec2(-.03,.13));
  c=mix(c,mix(vec3(1.,.80,.62),vec3(1.,.66,.2),w),(1.-step(.23,r))*.55);
  c=mix(c,vec3(1.,.97,.82),1.-step(.14,r));
  // Flat cut-paper clouds: wrapped round the horizon, turning into a flat layer overhead, which has no pole to pinch at
  vec2 cp=q*vec2(3.6,13.)+vec2(uTime*.006,0.);
  float n=noise(cp)*.6+noise(cp*2.3+4.)*.3+noise(cp*5.)*.1;
  if(back>0.){vec2 o=cp-vec2(sign(turn)*22.6195,0.);n=mix(n,noise(o)*.6+noise(o*2.3+4.)*.3+noise(o*5.)*.1,back*.5);}
  float up=smoothstep(.45,.75,d.y);
  if(up>0.){vec2 o=d.xz/(max(d.y,0.)+.3)*vec2(4.6,6.4)+vec2(uTime*.006+31.,17.);float m=noise(o)*.6+noise(o*2.3+4.)*.3+noise(o*5.)*.1;
    n=.5+(mix(n,m,up)-.5)/sqrt(up*up+(1.-up)*(1.-up));}   // two mixed noises are flatter than one: stretch them back
  float cl=step(.6,n)*smoothstep(.1,.2,y);
  c=mix(c,mix(vec3(1.,.86,.82),vec3(1.,.95,.55),w),cl*.75);
  c=mix(c,mix(vec3(1.,.74,.80),vec3(1.,.72,.12),w),cl*(1.-step(.67,n))*.6);
  float k=smoothstep(.12,.9,y)*mix(.34,.5,w)*mix(1.,.35,smoothstep(.45,.9,y))*(1.-cl);   // small dots overhead, so the top of the sky stays deep
  // Dots on a map of the sky that keeps circles round everywhere (stereographic, centred straight ahead). It shrinks away from
  // the centre, so dots thin out by the same chessboard steps as on surfaces. Its one bad point is behind, below the first dots
  float tight=2./max(1.-d.z,.02),lv=2.*log2(tight),l=floor(lv),f=smoothstep(.4,1.,lv-l),C=cos(.5),S=sin(.5);
  vec2 g=mat2(C,-S,S,C)*(d.xy*tight*uFocal/(uDot*uPx*2.4))-.5;if(mod(l,2.)>.5)g=mat2(.7071,-.7071,.7071,.7071)*g;g*=exp2(-l*.5);
  vec2 h=g-vec2(1.,0.);float dt=max(cover(length(g-blackSquare(g)),k*(1.+f),.06),cover(length(h-blackSquare(h)),k*(1.-f),.06));dt=mix(dt,k,uSoft);
  c=mix(c,mix(vec3(.80,.48,.93),vec3(.96,.16,.45),w),dt*.75);
  c=mix(c,HOT,edge);
  oCol=vec4(c,1.);oGeo=vec4(0.,0.,0.,600.);
}` }));
  m.frustumCulled = false; m.renderOrder = 1000;   // last, so only the sky you can see is shaded
  m.onBeforeRender = (r, s, cam) => {
    m.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  };
  return m;
}

export const GLSL = { COMMON, LOOK };

// The sheet it is all printed on, made once and repeated: a separate grain for each of three inks, and in the last channel something soft and cloudy
function paper(n = 256) {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, soft = step => { const m = n / step, v = Float32Array.from({ length: m * m }, rnd), at = (x, y) => v[(y % m) * m + x % m], e = t => t * t * (3 - 2 * t);
    return (x, y) => { const i = Math.floor(x / step), j = Math.floor(y / step), a = e(x / step - i), b = e(y / step - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const fine = [0, 1, 2].map(() => soft(2)), cloud = soft(8), d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; fine.forEach((f, c) => { d[k + c] = 255 * (f(x, y) * .55 + rnd() * .45); }); d[k + 3] = 255 * cloud(x, y); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
// Final pass: ink, misregistration, impact lines, paper.
export function printMaterial(rt) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { ...uniforms, tCol: { value: rt.textures[0] }, tGeo: { value: rt.textures[1] },
      uRes: { value: new THREE.Vector2() }, uHit: { value: new THREE.Vector2(.5, .5) }, uSunUp: { value: new THREE.Vector2(-.7, .7) }, tGlow: { value: null }, uGlow: { value: 0 }, uKeep: { value: 0 }, uRiso: { value: 1 }, tPaper: { value: paper() }, uRush: { value: 0 }, uPanel: { value: 0 }, uLean: { value: 1 }, uSplit: { value: 0 }, uInkA: { value: new THREE.Vector3(0, .55, .88) }, uInkB: { value: new THREE.Vector3(1, .27, .66) }, uInkC: { value: new THREE.Vector3(1, .9, .05) } },
    vertexShader: `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: COMMON + /* glsl */`
in vec2 vUv;out vec4 o;uniform sampler2D tCol,tGeo,tGlow,tPaper;uniform vec2 uRes,uHit,uSunUp;uniform vec3 uInkA,uInkB,uInkC;uniform float uInk,uMis,uGlow,uKeep,uRiso,uRush,uPanel,uLean,uSplit;
// The page can be cut into panels, each with its own framing, so everything below reads the picture through P
vec2 P;vec2 raw(){return vUv;}
#define vUv P
// Riso: the picture is pulled apart into three spot inks, blue, fluorescent pink and yellow, and laid back down one over another on cream paper.
// Each plate has its own grain and its own uneven roller. The grain belongs to the paper, so it never crawls.
vec3 riso(vec3 c,vec2 at){
  c=clamp(c,0.,1.);
  vec4 leaf=texture(tPaper,at/256.);float roll=texture(tPaper,at/vec2(6400.,1400.)).a*.6+texture(tPaper,at/vec2(900.,3600.)+.37).a*.4;
  float b=1.-c.r,m=clamp((1.-c.g/(1.-.45*b*.86))/.72,0.,1.),y=clamp((1.-c.b/((1.-.12*b)*(1.-.34*m*.86)))/.94,0.,1.);
  vec3 d=vec3(b,m,y);d=mix(d,smoothstep(.04,.96,d),.6);
  vec3 g=leaf.rgb-.5;
  // Grain shows most where a plate is half covered, and solid areas keep small flecks of bare paper
  d=clamp(d+g*(d*(1.-d)*1.5+d*.16)-d*(roll-.35)*.16,0.,1.);
  vec3 paper=vec3(1.,.972,.915)-(leaf.a-.5)*.03;
  return paper*mix(vec3(1.),uInkA,d.x)*mix(vec3(1.),uInkB,d.y)*mix(vec3(1.),uInkC,d.z);
}
// Packed normals jump where the packing folds (facing -z), so a jump only counts if the real directions differ too
vec3 unoct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
float apart(vec4 a,vec4 b){return distance(a.xy,b.xy)>=.55&&dot(unoct(a.xy),unoct(b.xy))<.9?1.:0.;}
bool differs(vec2 at,vec4 g){vec4 h=texture(tGeo,at);return abs(h.z-g.z)>.002||(g.z>.001&&apart(h,g)>.5);}
void main(){
  vec2 px=uPx/uRes;P=raw();
  // Three slanted panels: across a wide page, down a tall one. The middle stays true; the outer two lean in close and are printed in two inks
  float gutter=1.,side=0.;
  if(uPanel>0.){
    vec2 q=P-.5;float tall=step(uRes.x,uRes.y),s=mix(q.x+q.y*.16*uLean,q.y+q.x*.12*uLean,tall),cut=.2,far=abs(abs(s)-cut)*max(uRes.x,uRes.y)/uPx;
    side=step(cut,abs(s))*sign(s);float zoom=side==0.?1.12:side*uLean>0.?1.9:1.5;
    P=.5+(q-side*mix(vec2(.33,0.),vec2(0.,.33),tall))/mix(1.,zoom,uPanel)+side*mix(vec2(.33,0.),vec2(0.,.33),tall)*(1.-uPanel*.55);
    gutter=far<5.*uPanel?1.:far<8.*uPanel?0.:2.;
  }
  float kick=exp(-uAge*3.5)*step(uAge,3.);
  // Each colour plate slips by whole pixels, the same distance everywhere, so it reads as a print and never as blur
  // Far things slip further, as if printed out of focus: distance without any blur
  float deep=texture(tGeo,vUv).w;deep=smoothstep(35.,150.,deep)*(1.-smoothstep(330.,560.,deep));
  vec2 off=floor(vec2(1.,.35)*uPx*uMis*(.55+deep*.9+kick*7.+uSplit*5.+uPanel*1.5)+.5)/uRes;
  vec3 c=vec3(texture(tCol,vUv+off).r,texture(tCol,vUv).g,texture(tCol,vUv-off).b);
  // Lamps, signs and lit windows spill onto what is near them. It goes under the ink, so lines stay black, and hardly at all on the lights themselves, so their dots stay
  if(uGlow>0.){float a=texture(tCol,vUv).a;c+=texture(tGlow,vUv).rgb*(.55+2.9*c)*uGlow*(1.-.75*c)*a*a;}
  // Line boil: only the ink is redrawn on every held frame; the colour under it stays put
  vec2 at=vUv*uRes/uPx,bo=(vec2(noise(at/38.+uTick*7.1),noise(at/38.+uTick*3.7+50.))-.5)*px*1.1*min(uInk,1.);
  vec2 uv=vUv+bo;
  vec4 g=texture(tGeo,uv);
  // The one impact drawing: darks slam to solid ink and lines thicken, for a tenth of a second
  float hit=1.-step(.1,uAge);
  float pen=max(uInk,.7),t=pen*mix(1.,.55,smoothstep(8.,50.,g.w))*(1.+hit*.5),T=pen*mix(1.7,1.3,smoothstep(8.,50.,g.w))*(1.+hit*.5),z=g.w,e=0.,rim=0.,jag=0.;
  // Most of the page is not near a line: four quick looks around settle that and skip the rest
  vec2 X=vec2(T*px.x,0.),Y=vec2(0.,T*px.y);
  if(differs(uv+X,g)||differs(uv-X,g)||differs(uv+Y,g)||differs(uv-Y,g))for(int i=0;i<4;i++){
    float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a))*px;
    vec4 h=texture(tGeo,uv+d*t),m=texture(tGeo,uv-d*t);
    float p=max(step(.002,abs(h.z-g.z)),apart(h,g)*step(.001,g.z)),
          q=max(step(.002,abs(m.z-g.z)),apart(m,g)*step(.001,g.z));
    z=min(z,min(h.w,m.w));jag=max(jag,max(p,q));
    // A sliver thinner than the pen would turn solid black far away: draw it lightly there
    float faint=1.-p*q*.65*smoothstep(14.,40.,g.w);
    // A seam lying in the surface (paving, road paint) breaks into dashes once it is thinner than the pen: let it go quietly
    if(g.w>6.&&p+q>.5){
      vec4 l=p*q>.5?m:texture(tGeo,uv+d*t*(p>q?2.3:-2.3)),mid=p>q?h:q>p?m:g,far_=p*q>.5?h:g;
      float same=step(abs(l.z-far_.z),.002)*(1.-apart(l,far_));
      faint*=1.-same*(1.-smoothstep(.004,.015,abs(l.w+far_.w-2.*mid.w)/g.w))*.85*smoothstep(6.,16.,g.w);
    }
    e+=(p+q)*faint;
    // Outline: where something stands well in front of what is behind it, the line swells outward
    vec4 H=texture(tGeo,uv+d*T),N=texture(tGeo,uv-d*T);
    vec2 gap=vec2(H.w,N.w);gap=smoothstep(.10,.30,(g.w-gap)/gap)*step(.002,abs(vec2(H.z,N.z)-g.z));
    rim+=(gap.x+gap.y)*(1.-gap.x*gap.y*.7*smoothstep(20.,60.,z));z=min(z,min(H.w,N.w));
  }
  // Soften stair-steps, but only where two things meet, so dots and flat colour stay crisp
  if(jag>0.){
    vec2 s=.5/uRes,S=vec2(s.x,-s.y);
    c=mix(c,vec3(texture(tCol,vUv+off+s).r+texture(tCol,vUv+off-s).r+texture(tCol,vUv+off+S).r+texture(tCol,vUv+off-S).r,
      texture(tCol,vUv+s).g+texture(tCol,vUv-s).g+texture(tCol,vUv+S).g+texture(tCol,vUv-S).g,
      texture(tCol,vUv-off+s).b+texture(tCol,vUv-off-s).b+texture(tCol,vUv-off+S).b+texture(tCol,vUv-off-S).b)*.25,.8);
  }
  float on=step(.05,uInk);
  e=smoothstep(.15,.6,e/8.)*on*(1.-smoothstep(26.,85.,z));
  rim=smoothstep(.1,.36,rim/8.)*on*mix(1.,.72,smoothstep(20.,120.,z))*(1.-smoothstep(330.,560.,z));   // landmarks keep their outline right to the horizon
  e=max(e,rim);
  // Sunlit edge: a thin highlight where a near thing meets something far behind it on the side facing the sun
  if(g.w<45.&&g.z>.001&&uSoft<1.){
    float past=texture(tGeo,uv+uSunUp*px*(2.2+t*2.)).w,glint=smoothstep(.12,.35,(past-g.w)/g.w)*(1.-smoothstep(18.,45.,g.w))*(1.-uSoft);
    c=mix(c,min(c*1.25+vec3(.22,.17,.10),1.),glint*.75);
  }
  c=mix(c,mix(vec3(.13,.03,.24),c*1.12,smoothstep(.34,.44,dot(c,vec3(.3,.59,.11)))),hit*.9);
  if(uRiso>0.)c=mix(c,riso(c,at),uRiso);
  c=mix(c,mix(vec3(.13,.03,.24),c*.3,.35),e*.92);
  if(uPanel>0.){
    float l=dot(c,vec3(.3,.59,.11));vec3 two=l>.6?vec3(1.,.972,.915):l>.3?(side*uLean>0.?uInkB:uInkC):vec3(.13,.03,.24);
    c=mix(c,two,abs(side)*step(.5,uPanel));c=gutter==1.?vec3(1.,.972,.915):gutter==0.?vec3(.13,.03,.24):c;
  }
  // Impact lines, one short beat after a hit
  if(uAge<.34){
    vec2 v=(vUv-uHit)*vec2(uRes.x/uRes.y,1.);float an=atan(v.y,v.x);
    // Beams come to a point toward the hit, like pen strokes
    float beam=noise(vec2(an*26.,uTick*3.))-.74-.26*(1.-smoothstep(.12,.7,length(v)*(.8+.4*noise(vec2(an*40.,9.)))));
    c=mix(c,vec3(.13,.03,.24),step(-.045,beam)*hit);       // each is inked on the first drawing
    c=mix(c,vec3(1.,.98,.88),step(0.,beam)*smoothstep(.34,.12,uAge));
  }
  // Going fast: pen strokes stream in from the edges, redrawn on every held frame, and the middle stays clear
  if(uRush>.01){
    vec2 v=vUv*2.-1.;float r=length(v),an=atan(v.y*uRes.y,v.x*uRes.x),k=floor(uTick),cell=floor(an*22.);
    float from=1.06-.22*uRush+(hash(vec2(cell,k))-.5)*.5,thin=abs(fract(an*22.)-.5)*2.;      // each starts at its own distance, as a point, and widens outward
    float ray=step(.45,hash(vec2(cell+9.,k)))*step(thin,clamp((r-from)*1.3,0.,.7));
    c=mix(c,hash(vec2(cell,3.))>.4?vec3(1.,.98,.9):vec3(.13,.03,.24),ray*uRush);
  }
  c+=(hash(floor(vUv*uRes/uPx)+uTick)-.5)*.02;
  o=vec4(c,1.-e*uKeep);   // when smoothMaterial follows, how much ink is here. On the canvas it must be 1, or the web page shows through
}` });
}

// Gathers the lights into a very small picture, then blurs it across (uStep.x) and down (uStep.y)
export function glowMaterial() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tIn: { value: null }, uStep: { value: new THREE.Vector2() } },
    vertexShader: `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: /* glsl */`
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tIn;uniform vec2 uStep;
void main(){
  vec3 c=vec3(0.);
  if(uStep.x+uStep.y==0.){vec2 cell=max(abs(dFdx(vUv)),abs(dFdy(vUv)))*.25;   // sixteen looks spread over the pixel, so small lights do not blink
    for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec4 t=texture(tIn,vUv+(vec2(x,y)-1.5)*cell);c+=t.rgb*(1.-t.a);}o=vec4(c/16.,1.);return;}
  float sum=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);c+=texture(tIn,vUv+uStep*float(i)).rgb*w;sum+=w;}
  o=vec4(c/sum,1.);
}` });
}

// Only for screens with few pixels per inch: find the stair-steps in the ink and slide along them, as FXAA does.
// It looks at the ink alone, so dots, lettering and paper stay exactly as printed.
export function smoothMaterial(texture) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { tInk: { value: texture } },
    vertexShader: `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: /* glsl */`
precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D tInk;
float ink(vec2 at){return textureLod(tInk,at,0.).a;}
void main(){
  vec2 px=1./vec2(textureSize(tInk,0));vec4 c=textureLod(tInk,vUv,0.);o=vec4(c.rgb,1.);
  float m=c.a,n=ink(vUv+vec2(0.,px.y)),s=ink(vUv-vec2(0.,px.y)),e=ink(vUv+vec2(px.x,0.)),w=ink(vUv-vec2(px.x,0.));
  float lo=min(m,min(min(n,s),min(e,w))),hi=max(m,max(max(n,s),max(e,w)));if(hi-lo<.12)return;
  float ne=ink(vUv+px),sw=ink(vUv-px),nw=ink(vUv+vec2(-px.x,px.y)),se=ink(vUv+vec2(px.x,-px.y));
  bool flat_=abs(nw-2.*w+sw)+2.*abs(n-2.*m+s)+abs(ne-2.*e+se)>=abs(nw-2.*n+ne)+2.*abs(w-2.*m+e)+abs(sw-2.*s+se);
  float a=flat_?s:w,b=flat_?n:e,ga=abs(a-m),gb=abs(b-m),step1=flat_?px.y:px.x;if(ga>=gb)step1=-step1;
  float mid=.5*(m+(ga>=gb?a:b)),g=.25*max(ga,gb);
  vec2 along=flat_?vec2(px.x,0.):vec2(0.,px.y),at=vUv+(flat_?vec2(0.,step1*.5):vec2(step1*.5,0.));
  float d1=0.,d2=0.,v1=0.,v2=0.;bool go1=true,go2=true;
  for(int i=1;i<=10&&(go1||go2);i++){float d=i<6?float(i):float(i)*2.-5.;
    if(go1){d1=d;v1=ink(at-along*d)-mid;go1=abs(v1)<g;}
    if(go2){d2=d;v2=ink(at+along*d)-mid;go2=abs(v2)<g;}}
  float near=min(d1,d2),v=d1<d2?v1:v2,shift=(v<0.)!=(m-mid<0.)?.5-near/(d1+d2):0.;
  float round_=smoothstep(0.,1.,abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/(hi-lo));shift=max(shift,round_*round_*.6);   // lone specks and corners
  o.rgb=textureLod(tInk,vUv+(flat_?vec2(0.,step1*shift):vec2(step1*shift,0.)),0.).rgb;
}` });
}
