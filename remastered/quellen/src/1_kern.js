'use strict';
const T = THREE, $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => lerp(a, b, 1 - Math.exp(-r * dt)), ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, rnd = (a, b) => a + Math.random() * (b - a);
T.Object3D.prototype.removeFromParent = function () { if (this.parent) this.parent.remove(this); return this; };
// Bogenlaengen gewundener Rohre: 48 Stuetzstellen reichen, spart beim Aufbau spuerbar Zeit
{ const g = T.Curve.prototype.getLengths; T.Curve.prototype.getLengths = function (d) { return g.call(this, d === undefined && this.arcLengthDivisions === 200 ? 48 : d); }; }
const lin = h => new T.Color(h).convertSRGBToLinear();
// ---------------- Renderer: alles in HDR, Tonwert und Farbstimmung erst ganz am Ende ----------------
// Xbox-Browser und alles, was beim ersten Versuch am Speicher gescheitert ist: halb so grosse gemalte Texturen, keine Mehrfachabtastung, hoechstens 1440 Zeilen
const XBOX = /Xbox/i.test(navigator.userAgent), SPARM = XBOX || (() => { try { return +sessionStorage.getItem('nm-spar') > 0; } catch (_) { return false; } })();
const R = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping; document.body.prepend(R.domElement);
const GL2 = R.capabilities.isWebGL2; if (GL2) { R.getContext().getExtension('EXT_color_buffer_float'); R.getContext().getExtension('EXT_color_buffer_half_float'); }
const S = new T.Scene(); S.background = lin(0x05030a); S.fog = new T.FogExp2(lin(0x1a0c1c).getHex(), .0125);
const cam = new T.PerspectiveCamera(30, 1, 4, 230), mcam = cam.clone(); cam.layers.enable(1); // Ebene 1: Boden, nicht im Spiegelbild
const RT = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: T.HalfFloatType };
const mirror = new T.WebGLRenderTarget(4, 4, RT);
const base = new T.WebGLRenderTarget(4, 4, RT);
const comp = new T.EffectComposer(R, base); comp.addPass(new T.RenderPass(S, cam));
const bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .62, .75, .92);
for (const t of [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]) t.texture.type = T.HalfFloatType;
comp.addPass(bloom);
const final = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, flip: { value: 0 }, dk: { value: 0 }, sun: { value: 0 } },
  vertexShader: 'varying vec2 vv;void main(){vv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,hurt,flip,dk,sun;varying vec2 vv;
  vec3 aces(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;x=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 v=vv;float cs=cos(flip*3.14159);vec2 w0=v;float out_=0.;if(flip>.001){float s=abs(cs)<.02?.02:cs;v.y=.5+(v.y-.5)/s;float wv=sin(flip*3.14159);v.x+=sin(v.y*22.+t*9.)*.012*wv;v.y+=sin(v.x*16.+t*7.)*.012*wv+(flip>.99?sin(v.x*9.+t*1.4)*.0012:0.);out_=step(1.,v.y)+step(v.y,0.);}vec2 q=v-.5;float r=dot(q,q);vec3 c;c.r=texture2D(tDiffuse,v-q*r*.006).r;c.g=texture2D(tDiffuse,v).g;c.b=texture2D(tDiffuse,v+q*r*.006).b;
   c*=1.55*(1.-smoothstep(.12,.62,r)*.72);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c*vec3(.90,.95,1.16),c*vec3(1.07,1.,.90),smoothstep(.02,.45,l));c=mix(vec3(l),c,1.12);c*=mix(vec3(1.),vec3(.70,.80,1.0),dk);c=mix(c,c*vec3(1.22,1.04,.80)+vec3(.05,.022,.0)*(1.-v.y),sun);if(flip>0.){vec3 m=mix(vec3(l),c.bgr,.55)*vec3(.55,1.0,1.75)+vec3(.0,.012,.04);c=mix(c,m,flip);c=mix(c,vec3(.02,.09,.25)*(1.-abs(w0.y-.5)),min(out_,1.));}
   c=aces(c);c=pow(c,vec3(1./2.2));c+=(h(v*917.+fract(t))-.5)*.018;gl_FragColor=vec4(mix(c,vec3(c.r,c.g*.4,c.b*.4),hurt*.5),1.);}` });
comp.addPass(final);
// Sechs Stufen: Zeilen im Bild, Bodenspiegel, Schatten, Kantenglaettung, Kerzenlichter, Metallspiegelung, volle Lichtbahnen
// Zwei Betriebsarten: Leistung (60 Bilder/s) senkt zuerst die Aufloesung, Qualitaet (30 Bilder/s) haelt sie so hoch wie moeglich
const LVS = [[[400, 0, 0, 0, 1, 0, 0], [540, 0, 0, 0, 2, 1, 0], [700, 0, 1, 0, 3, 1, 0], [860, 1, 1, 0, 4, 1, 1], [1080, 1, 1, 4, 6, 1, 1], [2160, 1, 1, 4, 6, 1, 1]], [[640, 0, 0, 0, 1, 1, 0], [860, 0, 1, 0, 3, 1, 0], [1080, 0, 1, 0, 4, 1, 1], [1080, 1, 1, 0, 6, 1, 1], [1440, 1, 1, 4, 6, 1, 1], [2160, 1, 1, 4, 6, 1, 1]]]; if (SPARM) for (const L of LVS) { L.length = 5; for (const l of L) l[3] = 0; } let MODE = 0, LV = LVS[0]; const QMAX = LV.length - 1;
R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); FEHL('Der Grafikspeicher war voll (WebGL-Kontext verloren)', 1); });
const GPU = (() => { try { const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); } catch (_) { return ''; } })(), SOFT = /SwiftShader|llvmpipe|Basic Render|Software/i.test(GPU);
let quality = SOFT ? 0 : /UHD|HD Graphics|Intel\(R\) Graphics|Mali|PowerVR|Adreno \(TM\) [3-6]|VideoCore|GMA/i.test(GPU) ? 1 : matchMedia('(pointer:coarse)').matches ? 2 : 4;
const U = { mir: { value: mirror.texture }, res: { value: new T.Vector2(1, 1) }, mk: { value: 1 }, t: { value: 0 } }, low = [], zier = []; // zier: feiner Zierrat, faellt nur in den beiden untersten Leistungsstufen weg
// // low: Zusatzebenen, die nur in hohen Stufen gezeichnet werden
let dyn = 1, dist = 17.2, env = null, sizedFor = -1; const TOUCH = matchMedia('(pointer:coarse)').matches && (navigator.maxTouchPoints || 0) > 0;
// Spielfeld: am Handy bleiben links und rechts (hochkant unten) Streifen fuer die Tasten frei, damit nichts verdeckt wird
function feld() { const W = innerWidth, H = innerHeight, tasten = TOUCH && !document.body.classList.contains('titel') && document.body.classList.contains('bereit') && !document.body.classList.contains('pad'); if (!tasten) return [0, 0, W, H]; if (W > H) { const g = Math.round(Math.max(118, Math.min(200, W * .168))), gl = Math.round(Math.max(150, Math.min(250, W * .215))); return [gl, 0, W - g - gl, H, g]; } return [0, 0, W, Math.round(H * .58)]; }
function lichtStufe(q) { const L = LV[q]; pool.forEach((o, i) => o.l.visible = i < L[4]); S.environment = L[5] ? env : null; if (moon) moon.castShadow = !!L[2]; }
function size() {
  const [fx, fy, w, h, fr = 0] = feld(), st = document.body.style, L = LV[quality], p = Math.min(devicePixelRatio || 1, quality === 5 || MODE ? 2 : 1.5, L[0] / h) * dyn; R.setPixelRatio(p); R.setSize(w, h); R.domElement.style.marginLeft = fx + 'px'; st.setProperty('--fx', fx + 'px'); st.setProperty('--fr', fr + 'px'); st.setProperty('--fw', w + 'px'); st.setProperty('--fh', h + 'px');
  if (sizedFor !== quality) { sizedFor = quality; comp.reset(L[3] && GL2 ? new T.WebGLMultisampleRenderTarget(4, 4, RT) : new T.WebGLRenderTarget(4, 4, RT)); lichtStufe(quality); pool.forEach((q, i) => { if (i >= L[4]) q.src = null; }); for (const o of low) o.visible = !!L[6]; for (const [o, n] of fein) o.count = L[6] ? n : 0; for (const [o, z] of zier) { const aus = !MODE && quality < 2; if (!!o.userData.off !== aus) { o.userData.off = aus; o.visible = !aus && zone === z; } } }
  comp.setPixelRatio(p); comp.setSize(w, h); const W = Math.floor(w * p), H = Math.floor(h * p); if (quality < 3) bloom.setSize(W >> 1, H >> 1);
  U.res.value.set(W, H); U.mk.value = L[1]; mirror.setSize(L[1] ? W >> 1 : 4, L[1] ? H >> 1 : 4);
  cam.aspect = w / h; cam.updateProjectionMatrix(); dist = 17.2 * Math.max(1, 7.8 / (8.4 * cam.aspect));
}
addEventListener('resize', size);
// ---------------- Umgebungslicht fuer Metall und Politur ----------------
{ const e = new T.Scene(), m = (c, k) => new T.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), side: T.DoubleSide }), b = (w, h, x, y, z, c, k) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m(c, k)); o.position.set(x, y, z); o.lookAt(0, 0, 0); e.add(o); };
  e.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), m(0x2a1c30, .5))); b(6, 9, -8, 5, -7, 0x5878ff, 3); b(6, 9, 7, 6, -8, 0x6a80ff, 2.4); b(3, 3, -7, 1, 8, 0xff9a40, 9); b(2, 2, 8, 0, 7, 0xffa050, 9); b(14, 6, 0, -9, 0, 0x5a1a10, .8); b(3, 3, 1, 10, 3, 0xffb060, 4);
  const p = new T.PMREMGenerator(R); env = p.fromScene(e, .04).texture; }
// ---------------- Paket auspacken ----------------
const bytes = id => { const s = $(id).textContent.trim(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a; };
const PK = {}, TX = {}; let BONES;
// Ersatz fuer Browser ohne DecompressionStream: gzip (RFC 1951) in reinem JavaScript
function entpacken(a) { let p = 10, bb = 0, bn = 0, o = 0; const F1 = a[3]; if (F1 & 4) p += 2 + a[p] + (a[p + 1] << 8); if (F1 & 8) while (a[p++]); if (F1 & 16) while (a[p++]); if (F1 & 2) p += 2; const e = a.length, out = new Uint8Array(a[e - 4] | a[e - 3] << 8 | a[e - 2] << 16 | a[e - 1] << 24 >>> 0);
  const bits = n => { while (bn < n) { bb |= a[p++] << bn; bn += 8; } const v = bb & (1 << n) - 1; bb >>>= n; bn -= n; return v; };
  const baum = L => { const C = new Uint16Array(16), O = new Uint16Array(16), Y = new Uint16Array(L.length); for (const l of L) C[l]++; C[0] = 0; for (let i = 1; i < 16; i++) O[i] = O[i - 1] + C[i - 1]; L.forEach((l, i) => { if (l) Y[O[l]++] = i; }); return { C, Y }; }, lies = t => { let c = 0, f = 0, x = 0; for (let l = 1; l < 16; l++) { if (!bn) { bb = a[p++]; bn = 8; } c |= bb & 1; bb >>>= 1; bn--; const n = t.C[l]; if (c - n < f) return t.Y[x + c - f]; x += n; f = f + n << 1; c <<= 1; } throw new Error('Paket beschädigt'); };
  const LB1 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], D1 = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], OR = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  for (let end = 0; !end;) { end = bits(1); const art = bits(2); if (!art) { bb = bn = 0; const n = a[p] | a[p + 1] << 8; p += 4; out.set(a.subarray(p, p + n), o); p += n; o += n; continue; } let t, d; if (art === 1) { t = baum([...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); d = baum(Array(30).fill(5)); } else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < nc; i++) cl[OR[i]] = bits(3); const h = baum(cl), L = []; while (L.length < nl + nd) { const s = lies(h); if (s < 16) L.push(s); else { const v = s === 16 ? L[L.length - 1] : 0; let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (r--) L.push(v); } } t = baum(L.slice(0, nl)); d = baum(L.slice(nl)); }
    for (;;) { const s = lies(t); if (s < 256) out[o++] = s; else if (s === 256) break; else { let n = LB1[s - 257] + bits(LX[s - 257]); const q = lies(d), w = D1[q] + bits(DX[q]); while (n--) { out[o] = out[o - w]; o++; } } } } return out.buffer; }
async function unpack() {
  const roh = bytes('assets'); $('assets').remove(); const buf = window.DecompressionStream ? await new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : entpacken(roh), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = 4 + n;
  for (const k in H) {
    const h = H[k], g = new T.BufferGeometry(), P = new Uint16Array(buf, o0 + h.P, h.n * 4), p = new Float32Array(h.n * 3);
    for (let i = 0; i < h.n; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = P[i * 4 + j] * h.sc + h.lo[j];
    const il = (A, o, nm) => g.setAttribute(nm, new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new A(buf.slice(o0 + o, o0 + o + h.n * 4)), 4), 3, 0, true));
    { const N = new Int8Array(buf, o0 + h.N, h.n * 4); for (let i = 0; i < h.n * 4; i += 4) if (!N[i] && !N[i + 1] && !N[i + 2]) N[i + 1] = 127; } g.setAttribute('position', new T.BufferAttribute(p, 3)); il(Int8Array, h.N, 'normal'); il(Uint8Array, h.C, 'color'); il(Uint8Array, h.O, 'orm');
    if (h.U !== undefined) { const u = new Uint16Array(buf, o0 + h.U, h.n * 2), f = new Float32Array(h.n * 2); for (let i = 0; i < f.length; i++) { const v = u[i], e = v >> 10 & 31, m = v & 1023; f[i] = (v >> 15 ? -1 : 1) * (e ? Math.pow(2, e - 15) * (1 + m / 1024) : m / 16777216); } g.setAttribute('uv', new T.BufferAttribute(f, 2)); }
    if (h.J !== undefined) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(buf, o0 + h.J, h.n * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(buf, o0 + h.W, h.n * 4), 4, true)); }
    g.setIndex(new T.BufferAttribute(new (h.b === 2 ? Uint16Array : Uint32Array)(buf, o0 + h.I, h.i), 1)); g.computeBoundingSphere(); PK[k] = g;
  }
  await Promise.all([...document.querySelectorAll('script[data-tex]')].map(async s => {
    const url = URL.createObjectURL(new Blob([bytes(s.id)], { type: 'image/webp' })), im = new Image(); im.src = url; await im.decode(); s.remove();
    const t = new T.Texture(im); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (s.id.endsWith('_c') || s.id.startsWith('glass')) t.encoding = T.sRGBEncoding; t.needsUpdate = true; TX[s.id] = t; }));
}
// ---------------- Kruemmung fuer den Glasturm (siehe 16_turm.js) ----------------
{ const B = w => `{float bK=projectionMatrix[0][1]*1e3;if(bK>1e-3){float bC=projectionMatrix[1][0]*1e7,bA=(${w}.x-bC)*bK,bR=1./bK+${w}.z;${w}.x=bC+sin(bA)*bR;${w}.z=cos(bA)*bR-1./bK;NRM}}`, C = T.ShaderChunk, N1 = '\n#if defined(STANDARD) && !defined(FLAT_SHADED)\nvNormal=vec3(vNormal.x*cos(bA)+vNormal.z*sin(bA),vNormal.y,vNormal.z*cos(bA)-vNormal.x*sin(bA));\n#endif\n';
  C.project_vertex = `vec4 mvPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\n#ifndef NOBEND\nif(projectionMatrix[0][1]>1e-6){vec4 bW=modelMatrix*mvPosition;${B('bW').replace('NRM', N1)}\nmvPosition=viewMatrix*bW;}else mvPosition=modelViewMatrix*mvPosition;\n#else\nmvPosition=modelViewMatrix*mvPosition;\n#endif\ngl_Position=projectionMatrix*mvPosition;`;
  C.worldpos_vertex = C.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', `worldPosition = modelMatrix * worldPosition;\n#ifndef NOBEND\n${B('worldPosition').replace('NRM', '')}\n#endif`);
  const s = T.ShaderLib.sprite, a = 'vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );'; if (!s.vertexShader.includes(a)) console.error('Sprite'); s.vertexShader = s.vertexShader.replace(a, `vec4 bW = modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );${B('bW').replace('NRM', '')}vec4 mvPosition = viewMatrix * bW;`); }
// ---------------- Materialien ----------------
T.ShaderChunk.tonemapping_fragment = 'gl_FragColor.rgb=vec3(gl_FragColor.r>0.?min(gl_FragColor.r,9.):0.,gl_FragColor.g>0.?min(gl_FragColor.g,9.):0.,gl_FragColor.b>0.?min(gl_FragColor.b,9.):0.);\n' + T.ShaderChunk.tonemapping_fragment; // einzelne Glanzpunkte zuegeln
const NOISE = `float nh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(nh(i),nh(i+vec3(1,0,0)),f.x),mix(nh(i+vec3(0,1,0)),nh(i+vec3(1,1,0)),f.x),f.y),mix(mix(nh(i+vec3(0,0,1)),nh(i+vec3(1,0,1)),f.x),mix(nh(i+vec3(0,1,1)),nh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;
// Figuren und Ausstattung: Farbe/Rauheit/Metall je Eckpunkt, dazu Randlicht, Trefferblitz und Aufloesen
function uber({ skin = false, rim = 0x000000, rimK = 0 } = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, skinning: skin, envMapIntensity: .75 }); m.u = { rim: { value: lin(rim).multiplyScalar(rimK) }, fl: { value: 0 }, dis: { value: 0 }, dc: { value: lin(0xff5a18).multiplyScalar(7) }, jg: { value: new T.Vector4(0, 0, 0, 0) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRim: m.u.rim, uFl: m.u.fl, uDis: m.u.dis, uDc: m.u.dc, uJg: m.u.jg });
    s.vertexShader = 'attribute vec3 orm;varying vec3 vO;varying vec3 vL;uniform vec4 uJg;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=orm;vL=position;\n#ifdef USE_SKINNING\nif(uJg.w>.5){float pk=smoothstep(-.13,-.30,position.x)*step(1.0,position.y)*step(position.y,1.9);transformed+=uJg.xyz*pk*(.55+.9*max(0.,position.y-1.15));float hr=step(1.70,position.y)*smoothstep(.088,.135,length(vec2(position.x+.022,position.z)))*smoothstep(2.0,1.74,position.y);transformed+=uJg.xyz*vec3(.95,.55,.9)*hr;if(position.z>.185&&position.y<.965&&position.y>.77&&abs(position.x-.02)<.06){float q=(.965-position.y)/.17;transformed.x+=uJg.x*1.5*q;transformed.z+=abs(uJg.y)*.5*q;}}\n#endif\n');
    s.fragmentShader = 'varying vec3 vO;varying vec3 vL;uniform vec3 uRim,uDc;uniform float uFl,uDis;\n' + NOISE + s.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*vColor.rgb;float dn=1.;if(uDis>0.){dn=ns(vL*9.)*.6+ns(vL*23.)*.4;if(dn<uDis*1.05)discard;}')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vO.x;').replace('#include <metalnessmap_fragment>', '\n#ifdef USE_ENVMAP\nfloat metalnessFactor=vO.y;\n#else\nfloat metalnessFactor=vO.y*.25;\n#endif\n')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vColor.rgb*vO.z*5.+uRim*pow(max(0.,1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.)),2.6)*(.35+.65*clamp(normal.y+.4,0.,1.))+(vec3(1.,.6,.35)*.35+vColor.rgb*vColor.rgb)*uFl*1.5;if(uDis>0.)totalEmissiveRadiance+=uDc*smoothstep(.12,0.,dn-uDis*1.05);');
  }; m.customProgramCacheKey = () => 'uber'; return m;
}
const M = {};
function mats() {
  const std = (c, n, col, o = {}) => new T.MeshStandardMaterial(Object.assign({ map: TX[c], normalMap: TX[n], color: lin(col), roughness: .86, metalness: 0, envMapIntensity: .4 }, o));
  M.wall = std('wall_c', 'wall_n', 0xd08a72, { normalScale: new T.Vector2(1.25, 1.25) }); M.face = std('wall_c', 'wall_n', 0xb87a68, { normalScale: new T.Vector2(1.2, 1.2) });
  M.stone = std('trim_c', 'trim_n', 0xc2a8a4, { vertexColors: true, roughness: .78 }); M.stone.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*vColor.rgb;'); }; M.stone.customProgramCacheKey = () => 'stone';
  M.trim = std('trim_c', 'trim_n', 0xa58c88, { roughness: .75 }); M.uber = uber(); M.carpet = new T.MeshStandardMaterial({ map: TX.carpet_c, roughness: .95, color: lin(0xc8a8a0), envMapIntensity: .15, polygonOffset: true, polygonOffsetFactor: -1 });
  M.floor = std('floor_c', 'floor_n', 0xb4a8b0, { roughnessMap: TX.floor_r, roughness: 1, envMapIntensity: .35 });
  M.floor.onBeforeCompile = s => { Object.assign(s.uniforms, { mir: U.mir, res: U.res, mk: U.mk });
    s.fragmentShader = 'uniform sampler2D mir;uniform vec2 res;uniform float mk;\n' + s.fragmentShader.replace('#include <tonemapping_fragment>', `if(mk>.5){vec2 q=gl_FragCoord.xy/res;q.y=1.-q.y;q+=(normal.xy-normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz).xy)*.10;float b=.0016+roughnessFactor*.020;vec3 a=vec3(0.);float ws=0.;
      for(int i=-3;i<=3;i++){float w=1.-abs(float(i))*.22;vec2 d=vec2(float(i-(i/2)*2)*.35,float(i))*b;a+=min(texture2D(mir,q+d).rgb,vec3(5.))*w;a+=min(texture2D(mir,q+d.yx*vec2(.45,.5)).rgb,vec3(5.))*w;ws+=2.*w;}
      float f=.20+.62*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.2);gl_FragColor.rgb+=a/ws*f*(1.-roughnessFactor*.85);}\n#include <tonemapping_fragment>`); };
  M.dark = new T.MeshBasicMaterial({ color: 0x000000 });
}
