// Carte à gratter : plaque noire, la lumière de la lanterne y gratte le dessin.
// Passe 1 : traits et géométrie. Passe 2 : contours et grain de la plaque.
import * as THREE from '../vendor/three.js';
THREE.ColorManagement.enabled = false;

export const BONE = '#f1e7d0', EMBER = '#ff8b3d', DANGER = '#e0405a', VERDIGRIS = '#58b09c', BLACK = '#0b0a0d';

const NOISE = /* glsl */`
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const HATCH = /* glsl */`
float hatch(float c, float d){
  float w=fwidth(c)*1.3, f=abs(fract(c)-.5)*2., line=1.-smoothstep(d-w,d+w,f);
  return mix(line,d,smoothstep(.6,1.4,w))*smoothstep(.03,.1,d);
}
`;
/** Réglages partagés par toute la scène : lanterne, masque des cases éclairées, encre de l'étage. */
export const shared = {
  uLamp: { value: new THREE.Vector4(0, 1.2, 0, 1) }, uMask: { value: null }, uBoard: { value: new THREE.Vector2(7, 9) },
  uHue: { value: new THREE.Color(VERDIGRIS) }, uBone: { value: new THREE.Color(BONE) }, uEmber: { value: new THREE.Color(EMBER) }, uTime: { value: 0 },
  uPave: { value: null }, uRelief: { value: null }, uWall: { value: null }, uFace: { value: null }, uCut: { value: 0 }, // gravures des dalles, de la maçonnerie et des façades, une fois chargées
  uFeet: { value: Array.from({ length: 30 }, () => new THREE.Vector3()) }, uFeetN: { value: 0 }, // ce qui fait de l'ombre au sol : x, z, largeur
};

/** Chaque sommet porte aInk = (clarté propre, nature, finesse). Nature : 0 matière, 0.3 œil qui luit dans le noir, 1 flamme, 2 sol, 3 façade, 4 tranche du plateau. Finesse sous 21.5 : de la pierre. */
export function scratch() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: { ...shared, uFade: { value: 0 }, uFlash: { value: 0 }, uShade: { value: 0 } },
    vertexShader: /* glsl */`
      in vec3 aInk; out vec3 vL, vN, vW, vInk; out float vZ;
      void main(){ vL=position; vInk=aInk; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal;
        vec4 mv=viewMatrix*w; vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec3 vL, vN, vW, vInk; in float vZ;
      uniform vec4 uLamp; uniform sampler2D uMask; uniform vec2 uBoard; uniform vec3 uHue, uBone, uEmber; uniform float uTime, uFade, uFlash, uShade, uCut; uniform sampler2D uPave, uRelief, uWall, uFace; uniform vec3 uFeet[30]; uniform int uFeetN;
      ${NOISE}
      ${HATCH}
      void main(){
        if(uFade>0. && noise(vL*9.)*.7+noise(vL*27.)*.3 < uFade) discard;
        vec3 N=normalize(vN), V=normalize(cameraPosition-vW), G; bool inner=dot(N,V)<0.; if(inner) N=-N; G=N;
        float faceK=step(3.5,vInk.y), wallK=step(2.5,vInk.y), floorK=step(1.5,vInk.y)*(1.-wallK), flame=step(.5,vInk.y)*(1.-floorK)*(1.-wallK);
        float stone=0., cut=uCut*max(floorK,max(wallK,step(vInk.y,.1)*step(vInk.z,22.5)*step(vInk.x,.16)));
        // Le sol : une dalle sculptée par case, tournée au hasard. Sa pente accroche la lanterne.
        if(floorK*cut>.5){
          vec2 g=vW.xz+uBoard*.5, id=floor(g), f=g-id-.5; float k=hash(vec3(id+.37,uBoard.x)), j=hash(vec3(id+7.1,uBoard.y));
          vec2 sg=vec2(k<.5?1.:-1.,fract(k*2.)<.5?1.:-1.); bool turn=fract(k*4.)<.5;
          vec2 q=(turn?f.yx:f)*sg, gx=(turn?dFdx(g).yx:dFdx(g))*sg/3., gy=(turn?dFdy(g).yx:dFdy(g))*sg/3.; float n=j<.62?floor(j/.62*5.):5.+floor((j-.62)/.38*4.);
          vec2 uv=(vec2(mod(n,3.),floor(n/3.))+q+.5)/3.; uv.y=1.-uv.y; gx.y=-gx.y; gy.y=-gy.y;
          stone=textureGrad(uPave,uv,gx,gy).r; vec2 s=(textureGrad(uRelief,uv,gx,gy).rg-.5)*2.*sg; if(turn) s=s.yx; N=normalize(vec3(s.x,.9,s.y));
        }
        // Le bord de la lumière suit exactement les cases, avec une lisière grattée à la main.
        vec2 jit=(vec2(noise(vW*5.),noise(vW*5.+9.))-.5)*.34;
        float mask=texture(uMask,(vW.xz+jit*floorK+uBoard*.5)/uBoard).r;
        mask=smoothstep(.35,.65,mask)*(1.-uShade);
        vec3 L=uLamp.xyz-vW; float D=length(L); L/=max(D,.01);
        float lam=pow(clamp(dot(N,L)*.6+.4,0.,1.),2.1), att=1./(1.+D*D*.05);
        float key=max(dot(N,normalize(vec3(-.5,.8,.45))),0.);
        float rim=pow(1.-max(dot(N,V),0.),3.);
        float b=mask*uLamp.w*(lam*att*.95+key*.2+rim*.12+vInk.x*.6);
        float fr=vInk.z, wob=(noise(vL*3.2)-.5)*.75;
        float ink;
        if(floorK>.5){
          // Au sol, les traits rayonnent en cercles depuis la lanterne.
          float d2=length(vW.xz-uLamp.xz);
          ink=hatch(d2*fr+wob*1.3, clamp(b*.42,0.,.36));
        } else {
          ink=hatch((vL.y+vL.z*.3+vL.x*.12)*fr+wob, clamp(b,0.,.92));
          if(b>.55) ink=max(ink, hatch((vL.x*.8+vL.y*.55)*fr*.85+wob, (b-.55)*1.1));
          ink=max(ink, smoothstep(1.05,1.3,b));
        }
        // Pierre gravée : les dalles au sol, la maçonnerie en façade. La lumière tombe en cercles, plus discrets.
        if(cut>.5){
          if(faceK>.5){ // la tranche : corniche, puis ce qui pend dessous, quatre cases par image
            bool side=abs(G.x)>.5; float a=(side?vW.z+uBoard.y*.5:vW.x+uBoard.x*.5)+(side?1.:0.)+(G.x+G.z<0.?2.:0.); vec4 t=texture(uFace,vec2(a*.25,1.+vW.y/3.2));
            if(t.a<.5||vW.y<-3.15) discard; stone=t.g*1.25; ink=stone*mask*uLamp.w*.8*smoothstep(-3.6,-.1,vW.y); if(inner){ stone*=.25; ink*=.2; }
            if(t.r-t.b>.35){ stone=0.; flame=1.; }
          } else if(floorK>.5){
            float shadow=1.; // figurines et décor : un creux sous le socle, puis une ombre qui fuit la lanterne
            for(int i=0;i<uFeetN;i++){ vec3 p=uFeet[i]; vec2 o=vW.xz-p.xy, w=p.xy-uLamp.xz; float far=length(w); w/=max(far,.01); float l=min(1.25,.35+far*.45), t=clamp(dot(o,w),0.,l), d=length(o-w*t)/(p.z*(1.+t*.25)); shadow=min(shadow,1.-(1.-smoothstep(.55,1.15,d))*mix(.82,0.,smoothstep(0.,1.,t/l))*smoothstep(0.,.5,far+.25)); }
            float glow=.5+1.15/(1.+D*D*.42); ink=stone*clamp(b*1.55*glow,0.,1.15)*shadow; stone*=mix(1.,shadow,.6);
          } else {
            vec3 w=abs(G); w/=w.x+w.y+w.z; vec3 P=wallK>.5?vW:vL; float z=vInk.y>2.5?.34:.52;
            stone=texture(uWall,P.zy*z).r*w.x+texture(uWall,P.xz*z).r*w.y+texture(uWall,P.xy*z).r*w.z; ink=stone*clamp(b*1.5,0.,1.);
          }
        }
        vec3 col=mix(uBone,uEmber,cut*floorK*.34*exp(-D*D*.3))*ink;
        // Hors de la lumière : quelques traits rares, dans l'encre de l'étage.
        float dim=(1.-mask)*(.1+.22*key);
        float far=floorK>.5 ? hatch((vW.x+vW.z)*fr*.55+wob, dim*.35) : hatch((vL.y*.8+vL.x*.4)*fr*.7+wob, dim*1.1+rim*.3*(1.-mask));
        if(cut>.5) far=stone*(floorK>.5?.3+.3*max(dot(N,normalize(vec3(-.5,.7,.5))),0.):.3+.35*key)*(1.-mask);
        col+=uHue*far*.62;
        if(flame>.5) col=mix(uEmber,uBone,smoothstep(.55,1.,dot(N,V))*.35)*(.9+.1*sin(uTime*9.+vW.x*7.));
        if(vInk.y>.2&&vInk.y<.4) col=uBone*.95;
        col=mix(col,uBone,uFlash);
        oCol=vec4(col, max(mask,flame)*(floorK>.5?.45:1.)); oGeo=vec4(mix(G,vec3(0.,1.,0.),faceK)*.5+.5,vZ);
      }`,
  });
}

/** Figurine dessinée, dressée face à la caméra. Éclairée d'un bloc, selon la case où elle se tient. `hot` : ses flammes restent cuivre. */
export function painted(tex, hot) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: { ...shared, uArt: { value: tex }, uHot: { value: hot ? 1 : 0 }, uGhost: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uShade: { value: 0 }, uArmA: { value: new THREE.Vector4() }, uArmB: { value: new THREE.Vector4() }, uBody: { value: new THREE.Vector4(0, 1, 0, 0) }, uSize: { value: new THREE.Vector2(0.1, 1.4) } },
    vertexShader: /* glsl */`
      in vec3 aPart; uniform vec4 uArmA, uArmB, uBody; uniform vec2 uSize; uniform float uTime;
      out vec2 vU; out vec3 vL, vN; out float vZ; flat out vec3 vO;
      vec2 turn(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(p.x*c+p.y*s, p.y*c-p.x*s); }
      // Même calcul que Stage.tip : bras autour de l'épaule, buste penché au-dessus du socle, puis bascule du tout.
      void main(){ vU=uv; vL=position; vec3 p=position; float h=p.y;
        if(aPart.z>.5){ vec4 A=aPart.z<1.5?uArmA:uArmB; p.xy=aPart.xy+turn(p.xy-aPart.xy,A.x)+A.yz; h=aPart.y; }
        else { float up=smoothstep(uSize.x,uSize.x+.35*uSize.y,h); p.x+=uBody.w*up*sin(uTime*1.7+h*5.+p.x*3.)*abs(p.x)*.09; }
        float q=clamp((h-uSize.x)/(uSize.y-uSize.x),0.,1.); vec2 o=vec2(0.,uSize.x);
        if(p.y>uSize.x||aPart.z>.5){ p.xy=o+turn(p.xy-o,uBody.x*q*(2.-q)); p.y=uSize.x+(p.y-uSize.x)*uBody.y; p.x*=mix(1.,1./sqrt(uBody.y),smoothstep(0.,.3,q)); }
        p.xy=turn(p.xy,uBody.z);
        vO=modelMatrix[3].xyz; vN=mat3(modelMatrix)*normal; vec4 mv=modelViewMatrix*vec4(p,1.); vZ=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec2 vU; in vec3 vL, vN; in float vZ; flat in vec3 vO;
      uniform sampler2D uArt, uMask; uniform vec4 uLamp; uniform vec2 uBoard; uniform vec3 uHue, uBone; uniform float uHot, uFade, uFlash, uShade, uGhost, uTime;
      ${NOISE}${HATCH}
      void main(){
        vec4 t=texture(uArt,vU);
        float ash=noise(vL*9.)*.7+noise(vL*27.)*.3;
        if(t.a<.5 || (uFade>0. && ash < uFade)) discard;
        if(uGhost>.5 && noise(vec3(vL.x*6.,vL.y*6.-uTime*.7,3.))*.6+noise(vL*22.)*.4 < smoothstep(.62,.0,vL.y)*.78) discard; // un Revenant s'effiloche par le bas
        float hi=max(t.r,max(t.g,t.b)), lo=min(t.r,min(t.g,t.b)), flame=smoothstep(.45,.65,(hi-lo)/max(hi,.01));
        float l=mix(dot(t.rgb,vec3(.35,.45,.2)),hi*.8,flame);
        float mask=smoothstep(.35,.65,texture(uMask,(vO.xz+uBoard*.5)/uBoard).r);
        float D=distance(uLamp.xz,vO.xz), b=uLamp.w*(.5+.75/(1.+D*D*.06));
        // Les ombres sont gravées, les clairs restent pleins.
        float cut=hatch((vL.y+vL.x*.4)*24.+(noise(vL*3.)-.5),clamp(l*1.7,0.,1.));
        vec3 day=uBone*l*b*mix(.72+.38*cut,1.08,smoothstep(.2,.5,l));
        vec3 night=uHue*(l*.34+cut*l*.3);
        vec3 col=mix(night,day,mask);
        if(uGhost>.5) col=uHue*(l*1.25+cut*l*.5)*(.82+.18*sin(uTime*2.3+vL.y*5.))*mix(.75,1.15,mask);
        col=mix(col,t.rgb*1.1,flame*uHot);
        col=mix(col,uHue*(.03+.5*smoothstep(.55,.85,l)*cut),uShade); // devenue ombre : il n'en reste que l'arête
        col=mix(col,uBone,uFlash);
        float rim=uFade>0.?(1.-smoothstep(0.,.09,ash-uFade)):0.; col=mix(col,mix(uBone,vec3(1.,.55,.24),.6)*1.3,rim); // le bord se consume
        oCol=vec4(col,max(rim,max(mask*.8,flame*uHot))*(1.-uShade)); oGeo=vec4(normalize(vN)*.5+.5,vZ);
      }`,
  });
}
/** La ville à l'envers, très loin sous le plateau. */
export function chasm(tex) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { uArt: { value: tex }, uHue: shared.uHue },
    vertexShader: 'out vec2 vP; out float vZ; void main(){ vP=position.xz; vec4 m=modelViewMatrix*vec4(position,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: `precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo; in vec2 vP; in float vZ; uniform sampler2D uArt; uniform vec3 uHue;
      void main(){ float l=texture(uArt,vP/15.).r; oCol=vec4(uHue*l*.3*exp(-dot(vP,vP)/260.),0.); oGeo=vec4(0.); }`,
  });
}

/** Marque au sol, dessinée dans la case : style 0 cadre, 1 cadre épais, 2 hachures de danger, 3 porte, 4 flèche de sortie. */
export function marker(color, style) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(color) }, uTime: shared.uTime, uStyle: { value: style } },
    vertexShader: 'out vec2 vU; out float vZ; out vec3 vN; void main(){ vU=uv-.5; vN=mat3(modelMatrix)*normal; vec4 m=modelViewMatrix*vec4(position,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec2 vU; in float vZ; in vec3 vN; uniform vec3 uCol; uniform float uTime, uStyle;
      void main(){
        vec2 a=abs(vU); float m=max(a.x,a.y), k=0.;
        if(uStyle<.5) k=step(.36,m)*step(m,.43)*step(.14,min(a.x,a.y))+step(length(vU),.09);
        else if(uStyle<1.5) k=step(.38,m)*step(m,.46)*step(.1+.05*sin(uTime*4.),min(a.x,a.y));
        else if(uStyle<2.5) k=max(step(.43,m)*step(m,.47), step(m,.43)*step(.62,abs(fract((vU.x+vU.y)*4.+uTime*.35)-.5)*2.));
        else if(uStyle<3.5) k=step(.3,m)*step(m,.47)*step(.3,abs(fract(atan(vU.y,vU.x)*2.5+uTime*.25)-.5)*2.);
        else k=step(abs(vU.y*.9+a.x-.05+.06*sin(uTime*3.)),.06)*step(a.x,.3)+step(abs(vU.y*.9+a.x-.24+.06*sin(uTime*3.)),.05)*step(a.x,.3);
        if(k<.5) discard;
        oCol=vec4(uCol,1.); oGeo=vec4(normalize(vN)*.5+.5,vZ);
      }`,
  });
}

/** Case en fusion : une croûte noire fendue de métal clair, qui dérive lentement. */
export function molten() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uEmber: shared.uEmber, uTime: shared.uTime, uSize: { value: 1 } },
    vertexShader: 'out vec2 vU; out vec2 vP; out float vZ; void main(){ vU=uv-.5; vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; vec4 m=viewMatrix*w; vZ=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec2 vU, vP; in float vZ; uniform vec3 uEmber; uniform float uTime, uSize;
      ${NOISE}
      void main(){
        float d=max(abs(vU.x),abs(vU.y))+.07*noise(vec3(vP*7.,2.)), e=.49*uSize;
        if(d>e) discard;
        float n=noise(vec3(vP*3.2+uTime*.06,uTime*.09))+.5*noise(vec3(vP*7.5-uTime*.05,4.+uTime*.12)), vein=1.-smoothstep(.0,.13,abs(n-.75)), heart=smoothstep(.62,.25,n);
        float heat=clamp(vein*1.1+heart*.55+smoothstep(e-.08,e,d)*.5,0.,1.2), beat=.88+.12*sin(uTime*1.7+vP.x*2.+vP.y);
        oCol=vec4(mix(vec3(.05,.03,.03),uEmber*1.15+vec3(.18,.12,.04)*vein,heat)*beat,1.); oGeo=vec4(.5,1.,.5,vZ);
      }`,
  });
}

/** Le jour au sol, autour du soleil : des rayons taillés qui tournent à peine. `uDay` : portée en cases. */
export function daylight() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uEmber: shared.uEmber, uBone: shared.uBone, uTime: shared.uTime, uDay: { value: 0 }, uFade: { value: 0 } },
    vertexShader: 'out vec2 vP; out float vZ; void main(){ vP=position.xz; vec4 m=modelViewMatrix*vec4(position,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec2 vP; in float vZ; uniform vec3 uEmber, uBone; uniform float uTime, uDay;
      ${NOISE}
      void main(){
        float r=length(vP), a=atan(vP.y,vP.x), R=.75+uDay*1.02;
        float n=floor((a+uTime*.025)*13.), h=hash(vec3(n,3.,1.)), c=abs(fract((a+uTime*.025)*13.)-.5)*2.;
        float ray=step(c,(.62-.5*r/R)*(.55+.6*h))*step(r,R*(.62+.38*h)), rim=step(abs(r-R),.018)*step(.25,fract(a*18.));
        float k=max(ray,rim*step(.5,uDay)); if(k<.5 || r<.4) discard;
        oCol=vec4(mix(uBone,uEmber,clamp(r/R*1.1,0.,1.))*(.95-.55*r/R)*(.92+.08*sin(uTime*2.+h*6.)),.35); oGeo=vec4(.5,1.,.5,vZ);
      }`,
  });
}

/** Flaque d'ombre, au bord qui grouille. Nyra y passe d'une case à l'autre. */
export function pool() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uHue: shared.uHue, uTime: shared.uTime, uSize: { value: 0 } },
    vertexShader: 'out vec2 vU; out float vZ; void main(){ vU=uv-.5; vec4 m=modelViewMatrix*vec4(position,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
      in vec2 vU; in float vZ; uniform vec3 uHue; uniform float uTime, uSize;
      ${NOISE}
      void main(){
        float r=length(vU)*2., a=atan(vU.y,vU.x), e=uSize*(.62+.38*noise(vec3(cos(a)*2.6,sin(a)*2.6,uTime*5.)));
        if(r>e) discard;
        float rim=smoothstep(e-.09,e-.03,r), swirl=step(.8,noise(vec3(a*1.6+r*5.-uTime*7.,r*7.,uTime)));
        oCol=vec4(uHue*(rim*1.25+swirl*.3*r),0.); oGeo=vec4(.5,1.,.5,vZ);
      }`,
  });
}

export class Plate {
  constructor(renderer) {
    this.renderer = renderer;
    this.post = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      uniforms: { tCol: { value: null }, tGeo: { value: null }, uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uHue: shared.uHue, uBone: shared.uBone, uBack: { value: new THREE.Color(BLACK) }, uHurt: { value: 0 }, uAlpha: { value: 1 } },
      vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: /* glsl */`
        precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tCol, tGeo; uniform vec2 uRes; uniform float uPx, uHurt, uAlpha; uniform vec3 uHue, uBone, uBack;
        ${NOISE}
        void main(){
          vec2 px=uPx/uRes, q=vUv*uRes/uPx;
          vec2 uv=vUv+(vec2(noise(vec3(q*.07,1.)),noise(vec3(q*.07,9.)))-.5)*px*1.5;
          float r=.8+.6*noise(vec3(q*.03,3.));
          vec4 c=texture(tGeo,uv), a=texture(tGeo,uv+vec2(px.x*r,0.)), b=texture(tGeo,uv-vec2(px.x*r,0.)), d=texture(tGeo,uv+vec2(0.,px.y*r)), e=texture(tGeo,uv-vec2(0.,px.y*r));
          float here=step(.001,max(c.a,max(max(a.a,b.a),max(d.a,e.a))));
          float z=max(abs(a.a+b.a-2.*c.a),abs(d.a+e.a-2.*c.a))/max(c.a,.1), n=max(distance(a.rgb,b.rgb),distance(d.rgb,e.rgb));
          float edge=max(smoothstep(.006,.014,z),smoothstep(.4,.62,n)*.8)*here;
          vec4 k=texture(tCol,uv);
          vec3 col=uBack+k.rgb;
          col=mix(col, mix(uHue*.62,uBone,k.a), edge*mix(.75,.95,k.a));
          // Éraflures et poussière de la plaque.
          float dust=step(.985,hash(vec3(floor(q*.8),2.)))*.07, scr=smoothstep(.985,1.,noise(vec3(q.x*.9+q.y*.16,q.y*.012,4.)))*.05;
          col+=uHue*(dust+scr)*here;
          vec2 v=vUv-.5; col*=1.-dot(v,v)*.5;
          col=mix(col,vec3(.88,.25,.35),uHurt*smoothstep(.25,.75,length(v)*1.3)*.55);
          o=vec4(col, mix(max(here,0.),1.,uAlpha));
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.quad.frustumCulled = false;
    this.flat = new THREE.Scene().add(this.quad);
    this.cam = new THREE.Camera();
    this.main = this.#target(4, 4);
  }
  #target(w, h) { return new THREE.WebGLRenderTarget(w, h, { count: 2, samples: 4, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
  print(scene, camera, { from = this.main, out = null, w, h, px }) {
    if (from.width !== w || from.height !== h) from.setSize(w, h);
    const r = this.renderer, u = this.post.uniforms;
    r.setRenderTarget(from); r.setClearColor(0, 0); r.clear(); r.render(scene, camera);
    u.tCol.value = from.textures[0]; u.tGeo.value = from.textures[1]; u.uRes.value.set(w, h); u.uPx.value = px;
    r.setRenderTarget(out); r.render(this.flat, this.cam); r.setRenderTarget(null);
  }
  /** Tire une petite épreuve à fond transparent (portraits). */
  proof(scene, camera, w, h, px) {
    this.small ??= this.#target(w, h); this.sheet ??= new THREE.WebGLRenderTarget(w, h);
    if (this.sheet.width !== w || this.sheet.height !== h) this.sheet.setSize(w, h);
    const hurt = this.post.uniforms.uHurt.value; this.post.uniforms.uHurt.value = 0; this.post.uniforms.uAlpha.value = 0;
    this.print(scene, camera, { from: this.small, out: this.sheet, w, h, px });
    this.post.uniforms.uHurt.value = hurt; this.post.uniforms.uAlpha.value = 1;
    const buf = new Uint8Array(w * h * 4);
    this.renderer.readRenderTargetPixels(this.sheet, 0, 0, w, h, buf);
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), img = new ImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    canvas.getContext('2d').putImageData(img, 0, 0);
    return canvas.toDataURL();
  }
}
