// HD-Bild: Das Spiel malt weiter in 240 Zeilen; dieses Modul rechnet das fertige Bild auf der Grafikkarte auf die Auflösung des Bildschirms
// hoch (höchstens 1920×1080). Vier Durchgänge: Raster glätten (dd) → Kanten rund ziehen (xBR, doppelte Größe) → nachschärfen (RCAS) →
// richtungsgeführt auf Bildschirmgröße (EASU) mit Farbkorrektur und Vignette. Die Leinwand #hd liegt deckend über #screen; Tests und
// Bildschirmfotos lesen weiter #screen. Ohne WebGL 2 oder nach Verlust der Grafikkarte bleibt das Pixelbild. Wird es zu langsam, rechnet
// es erst in 720 Zeilen, dann gar nicht mehr (nur diese Sitzung; Optionen → DIAGNOSE zeigt die Stufe).
// Optionen → BILD: HD | PIXEL | RÖHRE. Im HD-Bild malen FX und Tiles Verläufe weich statt gerastert (View.soft).
'use strict';

const HdBild = (() => {
  const VS = `#version 300 es
  in vec2 p; out vec2 uv; uniform float fl; void main(){ uv = p*0.5+0.5; if (fl > 0.5) uv.y = 1.0-uv.y; gl_Position = vec4(p,0.,1.); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 ts; uniform vec2 os; uniform float k; uniform float vg;
  `;
  // Raster glätten: Schachbrett- und Punktmuster (Dither) erkennen und zu einer Mischfarbe verschmelzen, echte Kanten bleiben
  const DD = HEAD + `vec3 F(ivec2 p){ return texelFetch(t, clamp(p, ivec2(0), ivec2(ts)-1), 0).rgb; } float D(vec3 a, vec3 b){ vec3 d = abs(a-b); return max(d.r,max(d.g,d.b)); }
    void main(){ ivec2 p = ivec2(uv*ts); vec3 c=F(p), n=F(p+ivec2(0,-1)), s=F(p+ivec2(0,1)), w=F(p+ivec2(-1,0)), e=F(p+ivec2(1,0)), nw=F(p+ivec2(-1,-1)), ne=F(p+ivec2(1,-1)), sw=F(p+ivec2(-1,1)), se=F(p+ivec2(1,1));
    vec3 a4=(n+s+w+e)*0.25, ad=(nw+ne+sw+se)*0.25; float c4 = D(c,a4), s4 = max(max(D(n,a4),D(s,a4)),max(D(w,a4),D(e,a4))), sd = max(max(D(nw,c),D(ne,c)),max(D(sw,c),D(se,c)));
    float chk = smoothstep(0.02,0.035,c4)*(1.-smoothstep(0.16,0.30,c4))*(1.-smoothstep(0.35,0.8,s4/(c4+1e-3)))*(1.-smoothstep(0.35,0.9,sd/(c4+1e-3)));
    vec3 a8 = (a4+ad)*0.5; float s8 = max(s4, max(max(D(nw,a8),D(ne,a8)),max(D(sw,a8),D(se,a8)))); float dot1 = smoothstep(0.012,0.02,c4)*(1.-smoothstep(0.08,0.14,c4))*(1.-smoothstep(0.5,1.1,s8/(c4+1e-3)));
    o = vec4(mix(mix(c,a8,dot1*0.75),(c+a4)*0.5,chk),1.); }`;
  // xBR 2×: findet die Richtung von Pixeltreppen und rundet sie ab; wo das Bild nur sanft verläuft (Licht, Nebel, Himmel), mischt es weich
  const XBR = HEAD + `const vec4 Ao=vec4(1.,-1.,-1.,1.), Bo=vec4(1.,1.,-1.,-1.), Co=vec4(1.5,0.5,-0.5,0.5), Ax=vec4(1.,-1.,-1.,1.), Bx=vec4(0.5,2.,-0.5,-2.), Cx=vec4(1.,1.,-0.5,0.), Ay=vec4(1.,-1.,-1.,1.), By=vec4(2.,0.5,-2.,-0.5), Cy=vec4(2.,0.,-1.,0.5), Ci=vec4(0.25);
    const vec3 Y=vec3(14.352,28.176,5.472); uniform float eqt;
    vec4 df(vec4 a, vec4 b){ return abs(a-b); } vec4 eq(vec4 a, vec4 b){ return step(df(a,b), vec4(eqt)); } vec4 neq(vec4 a, vec4 b){ return vec4(1.)-eq(a,b); } float cdf(vec3 a, vec3 b){ vec3 d = abs(a-b); return d.r+d.g+d.b; }
    vec4 wd(vec4 a, vec4 b, vec4 c, vec4 d, vec4 e, vec4 f, vec4 g, vec4 h){ return df(a,b)+df(a,c)+df(d,e)+df(d,f)+4.*df(g,h); }
    vec3 P(ivec2 c, int x, int y){ return texelFetch(t, clamp(c+ivec2(x,y), ivec2(0), ivec2(ts)-1), 0).rgb; }
    void main(){ vec2 pos = uv*ts; ivec2 ct = ivec2(floor(pos)); vec2 fp = fract(pos); float sc = os.x/ts.x; vec4 dl = vec4(1./sc), dL = vec4(0.5/sc,1./sc,0.5/sc,1./sc), dU = dL.yxwz;
    vec3 A1=P(ct,-1,-2),B1=P(ct,0,-2),C1=P(ct,1,-2),A=P(ct,-1,-1),B=P(ct,0,-1),C=P(ct,1,-1),D=P(ct,-1,0),E=P(ct,0,0),Fv=P(ct,1,0),G=P(ct,-1,1),H=P(ct,0,1),I=P(ct,1,1),G5=P(ct,-1,2),H5=P(ct,0,2),I5=P(ct,1,2),A0=P(ct,-2,-1),D0=P(ct,-2,0),G0=P(ct,-2,1),C4=P(ct,2,-1),F4=P(ct,2,0),I4=P(ct,2,1);
    vec4 b=vec4(dot(B,Y),dot(D,Y),dot(H,Y),dot(Fv,Y)), c=vec4(dot(C,Y),dot(A,Y),dot(G,Y),dot(I,Y)), d=b.yzwx, e=vec4(dot(E,Y)), f=b.wxyz, g=c.zwxy, h=b.zwxy, i=c.wxyz;
    vec4 i4=vec4(dot(I4,Y),dot(C1,Y),dot(A0,Y),dot(G5,Y)), i5=vec4(dot(I5,Y),dot(C4,Y),dot(A1,Y),dot(G0,Y)), h5=vec4(dot(H5,Y),dot(F4,Y),dot(B1,Y),dot(D0,Y)), f4=h5.yzwx;
    vec4 fx=Ao*fp.y+Bo*fp.x, fxl=Ax*fp.y+Bx*fp.x, fxu=Ay*fp.y+By*fp.x;
    vec4 ir0 = step(vec4(1e-4),df(e,f))*step(vec4(1e-4),df(e,h));
    vec4 ir1 = ir0*clamp(neq(f,b)*neq(f,c)+neq(h,d)*neq(h,g)+eq(e,i)*(neq(f,f4)*neq(f,i4)+neq(h,h5)*neq(h,i5))+eq(e,g)+eq(e,c),0.,1.);
    vec4 i2l = step(vec4(1e-4),df(e,g))*step(vec4(1e-4),df(d,g)), i2u = step(vec4(1e-4),df(e,c))*step(vec4(1e-4),df(b,c));
    vec4 f45i = clamp((fx+dl-Co-Ci)/(2.*dl),0.,1.), f45=clamp((fx+dl-Co)/(2.*dl),0.,1.), f30=clamp((fxl+dL-Cx)/(2.*dL),0.,1.), f60=clamp((fxu+dU-Cy)/(2.*dU),0.,1.);
    vec4 w1=wd(e,c,g,i,h5,f4,h,f), w2=wd(h,d,i5,f,i4,b,e,i);
    vec4 edi=step(w1,w2)*ir0, ed=step(w1+vec4(0.1),w2)*step(vec4(0.5),ir1), edl=step(2.*df(f,g),df(h,c))*i2l*ed, edu=step(2.*df(h,c),df(f,g))*i2u*ed;
    f45*=ed; f30*=edl; f60*=edu; f45i*=edi; vec4 px=step(df(e,f),df(e,h)); vec4 m=max(max(f30,f60),max(f45,f45i));
    vec3 r1=E; r1=mix(r1,mix(H,Fv,px.x),m.x); r1=mix(r1,mix(B,D,px.z),m.z); vec3 r2=E; r2=mix(r2,mix(Fv,B,px.y),m.y); r2=mix(r2,mix(D,H,px.w),m.w);
    vec3 xb = mix(r1,r2,step(cdf(E,r1),cdf(E,r2)));
    vec2 q = fp-0.5; ivec2 s = ivec2(q.x<0. ? -1 : 1, q.y<0. ? -1 : 1); vec2 w = abs(q); vec3 N=P(ct,s.x,0), M=P(ct,0,s.y), K=P(ct,s.x,s.y); vec3 sm = mix(mix(E,N,w.x),mix(M,K,w.x),w.y); // weich gemischt
    vec3 E2 = E+E, kn = max(max(abs(E2-D-Fv),abs(E2-B-H)),max(abs(E2-A-I),abs(E2-C-G))); // Knick: ein gleichmäßiger Anstieg ist Licht, ein Sprung eine Kante
    o=vec4(mix(sm,xb,smoothstep(0.06,0.17,max(kn.r,max(kn.g,kn.b)))),1.); }`;
  // RCAS: Schärfe, die nicht überschwingt
  const RCAS = HEAD + `vec3 F(ivec2 p){ return texelFetch(t, clamp(p, ivec2(0), ivec2(ts)-1), 0).rgb; }
    void main(){ ivec2 p = ivec2(uv*ts); vec3 b=F(p+ivec2(0,-1)), d=F(p+ivec2(-1,0)), e=F(p), f=F(p+ivec2(1,0)), h=F(p+ivec2(0,1)); vec3 mn = min(min(b,d),min(f,h)), mx = max(max(b,d),max(f,h)); vec3 hmn = min(mn,e)/(4.*mx+1e-4), hmx = (1.-max(mx,e))/(4.*mn-4.-1e-4); vec3 lb = max(-hmn,hmx); float lobe = max(-0.1875, min(max(lb.r,max(lb.g,lb.b)),0.))*k; o = vec4((lobe*(b+d+f+h)+e)/(4.*lobe+1.),1.); }`;
  // EASU: Vergrößern entlang der Kanten
  const EASU = HEAD + `vec3 F(vec2 p){ return texelFetch(t, clamp(ivec2(p), ivec2(0), ivec2(ts)-1), 0).rgb; }
    float L(vec3 c){ return c.r*0.5+c.b*0.5+c.g; }
    void tap(inout vec3 aC, inout float aW, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c){ vec2 v = vec2(dot(off,dir), dot(off,vec2(-dir.y,dir.x))); v *= len; float d2 = min(dot(v,v),clp); float wB = 0.4*d2-1.0, wA = lob*d2-1.0; wB *= wB; wA *= wA; wB = 1.5625*wB-0.5625; float w = wB*wA; aC += c*w; aW += w; }
    void setf(inout vec2 dir, inout float len, float w, float lA, float lB, float lC, float lD, float lE){ float dc = lD-lC, cb = lC-lB; float lx = 1.0/max(max(abs(dc),abs(cb)),1e-5); float dx = lD-lB; dir.x += dx*w; lx = clamp(abs(dx)*lx,0.,1.); lx *= lx; len += lx*w; float ec = lE-lC, ca = lC-lA; float ly = 1.0/max(max(abs(ec),abs(ca)),1e-5); float dy = lE-lA; dir.y += dy*w; ly = clamp(abs(dy)*ly,0.,1.); ly *= ly; len += ly*w; }
    void main(){ vec2 pp = uv*ts-0.5, fp = floor(pp); pp -= fp;
    vec3 b=F(fp+vec2(0,-1)), c=F(fp+vec2(1,-1)), e=F(fp+vec2(-1,0)), f=F(fp), g=F(fp+vec2(1,0)), h=F(fp+vec2(2,0)), i=F(fp+vec2(-1,1)), j=F(fp+vec2(0,1)), kk=F(fp+vec2(1,1)), l=F(fp+vec2(2,1)), n=F(fp+vec2(0,2)), oo=F(fp+vec2(1,2));
    float bL=L(b),cL=L(c),eL=L(e),fL=L(f),gL=L(g),hL=L(h),iL=L(i),jL=L(j),kL=L(kk),lL=L(l),nL=L(n),oL=L(oo);
    vec2 dir = vec2(0.); float len = 0.;
    setf(dir,len,(1.-pp.x)*(1.-pp.y),bL,eL,fL,gL,jL); setf(dir,len,pp.x*(1.-pp.y),cL,fL,gL,hL,kL); setf(dir,len,(1.-pp.x)*pp.y,fL,iL,jL,kL,nL); setf(dir,len,pp.x*pp.y,gL,jL,kL,lL,oL);
    float d2 = dot(dir,dir); bool z = d2 < 1.0/32768.0; float dr = z ? 1.0 : inversesqrt(d2); if (z) dir.x = 1.0; dir *= dr; len *= 0.5; len *= len;
    float st = dot(dir,dir)/max(max(abs(dir.x),abs(dir.y)),1e-5); vec2 l2 = vec2(1.+(st-1.)*len, 1.-0.5*len); float lob = 0.5+(0.21-0.5)*len, clp = 1.0/lob;
    vec3 mn = min(min(f,g),min(j,kk)), mx = max(max(f,g),max(j,kk)); vec3 aC = vec3(0.); float aW = 0.;
    tap(aC,aW,vec2(0,-1)-pp,dir,l2,lob,clp,b); tap(aC,aW,vec2(1,-1)-pp,dir,l2,lob,clp,c); tap(aC,aW,vec2(-1,1)-pp,dir,l2,lob,clp,i); tap(aC,aW,vec2(0,1)-pp,dir,l2,lob,clp,j); tap(aC,aW,-pp,dir,l2,lob,clp,f); tap(aC,aW,vec2(-1,0)-pp,dir,l2,lob,clp,e); tap(aC,aW,vec2(1,1)-pp,dir,l2,lob,clp,kk); tap(aC,aW,vec2(2,1)-pp,dir,l2,lob,clp,l); tap(aC,aW,vec2(2,0)-pp,dir,l2,lob,clp,h); tap(aC,aW,vec2(1,0)-pp,dir,l2,lob,clp,g); tap(aC,aW,vec2(1,2)-pp,dir,l2,lob,clp,oo); tap(aC,aW,vec2(0,2)-pp,dir,l2,lob,clp,n);
    vec3 q = min(mx,max(mn,aC/aW));
      q = mat3(1.11805,-0.03195,-0.03195, -0.10725,1.04275,-0.10725, -0.0108,-0.0108,1.1392)*q; // Sättigung 1,15 (wie der bisherige Röhrenlook)
      q = max(((q-0.5)*1.06+0.5)*1.06, q*0.82); // Kontrast; im Dunkeln sanfter, damit nichts absäuft
      vec2 v = uv*2.-1.; q *= 1.-clamp((length(v)*0.70711-0.62)/0.38,0.,1.)*vg; // Vignette
      float rn = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))); // feines Rauschen: glättet Farbstufen in dunklen Verläufen
      o = vec4(q+(rn-0.5)/255.,1.); }`;

  let cv = null, gl = null, want = false, lost = false, level = 0, err = '', sw = 0, sh = 0, W = 0, H = 0, cssW = 0, cssH = 0;
  let P = null, T = null, buf = null;
  const hint = typeof location !== 'undefined' ? location.search : '';
  const MAXW = [1920, 1280];

  function program(fs) {
    const p = gl.createProgram();
    for (const [ty, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const sd = gl.createShader(ty); gl.shaderSource(sd, s); gl.compileShader(sd);
      if (!gl.getShaderParameter(sd, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sd) || 'Shader');
      gl.attachShader(p, sd); gl.deleteShader(sd);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Programm');
    const u = {}; for (const n of ['t', 'ts', 'os', 'k', 'vg', 'eqt', 'fl']) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }
  function texture(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function target(w, h) {
    const t = texture(w, h), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  }
  function drop() { if (!T) return; gl.deleteTexture(T.src); for (const k of ['a', 'b', 'c']) { gl.deleteTexture(T[k].t); gl.deleteFramebuffer(T[k].f); } T = null; }
  function sizeSrc(w, h) { drop(); sw = w; sh = h; T = { src: texture(w, h), a: target(w, h), b: target(w * 2, h * 2), c: target(w * 2, h * 2) }; }
  function sizeOut() { // Ausgabe: Bildschirmgröße in echten Bildpunkten, höchstens 1920 (Stufe 1: 1280) breit
    if (!cv) return;
    const d = Math.min(window.devicePixelRatio || 1, 3), w0 = Math.max(2, Math.round(cssW * d)), h0 = Math.max(2, Math.round(cssH * d)), m = MAXW[Math.min(level, 1)], k = Math.min(1, m / w0, (m * 0.5625 + 8) / h0);
    const w = Math.round(w0 * k), h = Math.round(h0 * k);
    if (w === W && h === H) return;
    W = cv.width = w; H = cv.height = h;
  }
  function setup() {
    P = { dd: program(DD), xbr: program(XBR), rcas: program(RCAS), easu: program(EASU) };
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    T = null; sw = sh = 0;
  }
  function start() { // Leinwand und WebGL erst anlegen, wenn HD gewählt ist
    if (cv || err) return;
    try {
      cv = document.createElement('canvas'); cv.id = 'hd'; cv.setAttribute('aria-hidden', 'true');
      gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('kein WebGL 2');
      setup();
      cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; show(); });
      cv.addEventListener('webglcontextrestored', () => { try { setup(); lost = false; show(); } catch (e2) { fail(e2); } });
      const s = document.getElementById('screen'); s.parentNode.insertBefore(cv, s.nextSibling);
    } catch (e) { fail(e); }
  }
  function fail(e) { err = String(e && e.message || e).slice(0, 80); if (cv && cv.parentNode) cv.parentNode.removeChild(cv); cv = null; gl = null; T = null; }
  const live = () => want && !!gl && !lost && level < 2;
  function show() { // Rückfall: solange HD gewählt, aber nicht möglich ist, bekommt das Pixelbild dieselben Farben (Klasse crt, siehe index.html)
    if (cv) cv.style.display = live() ? 'block' : 'none';
    const s = document.getElementById('screen'); if (s && want) s.classList.toggle('crt', !live());
    if (s) s.style.visibility = live() && typeof View !== 'undefined' && View.lite ? 'hidden' : ''; // das HD-Bild deckt es zu: der Browser muss es nicht auch noch auf den Schirm bringen
  }

  function pass(q, tex, tw, th, out, w, h, flip) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, w, h); gl.useProgram(q.p); gl.bindTexture(gl.TEXTURE_2D, tex);
    const u = q.u; if (u.ts) gl.uniform2f(u.ts, tw, th); if (u.os) gl.uniform2f(u.os, w, h); if (u.k) gl.uniform1f(u.k, 0.5); if (u.vg) gl.uniform1f(u.vg, 0.42); if (u.eqt) gl.uniform1f(u.eqt, 15); if (u.fl) gl.uniform1f(u.fl, flip ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(src) { // nach jedem gezeichneten Spielbild (Game.render)
    if (!live() || !W) return;
    if (src.width !== sw || src.height !== sh) sizeSrc(src.width, src.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.src);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    pass(P.dd, T.src, sw, sh, T.a, sw, sh);
    pass(P.xbr, T.a.t, sw, sh, T.b, sw * 2, sh * 2);
    pass(P.rcas, T.b.t, sw * 2, sh * 2, T.c, sw * 2, sh * 2);
    pass(P.easu, T.c.t, sw * 2, sh * 2, null, W, H, true);
    n++;
  }
  // Tempo beobachten: kommen Bilder zu spät, obwohl das Spiel selbst schnell fertig war, bremst die Grafikkarte → eine Stufe kleiner
  let n = 0, lastNow = 0, winN = 0, winSlow = 0;
  function watch(now, cpu, calm) { // calm: Spiel läuft ohne Ladevorgang
    const dt = now - lastNow; lastNow = now;
    if (!live() || !calm || dt <= 0 || dt > 250 || cpu > 12) return;
    winN++; if (dt > 24) winSlow++;
    if (winN < 240) return;
    if (winSlow > 60) { level++; W = H = 0; sizeOut(); show(); console.info('[NACHTMAHR] HD-Bild: Stufe ' + level); if (typeof Flug !== 'undefined') Flug.spur('H', level); }
    winN = winSlow = 0;
  }
  return {
    set(v) { want = !!v && !/[?&]nohd\b/.test(hint); const st = typeof Flug !== 'undefined' ? Flug.stufe : 0; if (want && st < 2) start(); if (want && level > 1) level = 1; winN = winSlow = 0; if (want && typeof Speicher !== 'undefined' && Speicher.tight && level < 1) level = 1; if (st > 1) level = 2; W = H = 0; sizeOut(); show(); return live(); },
    resize(w, h) { cssW = w; cssH = h; if (cv) { cv.style.width = w + 'px'; cv.style.height = h + 'px'; } sizeOut(); },
    frame, watch,
    get on() { return live(); }, get canvas() { return cv; }, get frames() { return n; },
    get stat() { return err ? err : !want ? 'aus' : lost ? 'verloren' : level >= 2 ? 'zu langsam' : W + 'x' + H; }, get level() { return level; },
  };
})();
