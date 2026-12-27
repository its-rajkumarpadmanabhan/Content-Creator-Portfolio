// Rajkumar 3D toon avatar. Built from primitives with three.js (r170), no external assets.
// createRk3D(host, { reduced }) -> { frame(lv, now), gesture(kind), dispose(), anchors() }
// World units: host box height = 100, y up from the box bottom, x = 0 at the box centre.
import * as THREE from 'three';

const V3 = THREE.Vector3, PI = Math.PI, UP = new V3(0, 1, 0);
const AW = 37300 / 808;                          // host width in world units (373:808 box)
const OX = .25, OT = .08, OW = 1.5, OH = 1.16;   // canvas overflow, as fractions of the host box
const C = {
  skin: '#D49463', lip: '#B56F58', hair: '#2E2329', tee: '#C9A6F2', teeD: '#B18DE2', pants: '#3A3331',
  white: '#F5F4F1', grey: '#A1A3AC', dark: '#1D1C21', yel: '#F9C81E', wood: '#EECDA2', ink: '#141217'
};
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pw = (c, k) => Math.sign(c) * Math.abs(c) ** k;
const v2 = a => a.map(p => new THREE.Vector2(p[0], p[1]));

// Smooth normals shared across duplicated vertices (sphere / lathe seams), so the outline hull has no cracks.
function weld(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 400) + '_' + Math.round(p.getY(i) * 400) + '_' + Math.round(p.getZ(i) * 400);
    let a = m.get(k); if (!a) m.set(k, a = [0, 0, 0, []]);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); a[3].push(i);
  }
  for (const a of m.values()) { const l = Math.hypot(a[0], a[1], a[2]) || 1; for (const i of a[3]) n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
// Unit sphere pushed through fn(v): the base of every organic part.
function sph(fn, ws = 16, hs = 10) {
  const g = new THREE.SphereGeometry(1, ws, hs), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return weld(g);
}
const ell = (a, b, c, ws, hs) => sph(v => v.set(v.x * a, v.y * b, v.z * c), ws, hs);
const rbox = (w, h, d, k = .5, ws, hs) => sph(v => v.set(pw(v.x, k) * w / 2, pw(v.y, k) * h / 2, pw(v.z, k) * d / 2), ws, hs);
// Tapered capsule along +Y: radius r0 at y = 0, r1 at y = len.
function cap(r0, r1, len, seg = 14, mid = 1) {
  const pts = [];
  for (let i = 0; i <= 5; i++) { const a = (i / 5 - 1) * PI / 2; pts.push([Math.max(1e-4, Math.cos(a) * r0), Math.sin(a) * r0]); }
  for (let i = 1; i < mid; i++) pts.push([r0 + (r1 - r0) * i / mid, len * i / mid]);
  for (let i = 0; i <= 5; i++) { const a = i / 5 * PI / 2; pts.push([Math.max(1e-4, Math.cos(a) * r1), len + Math.sin(a) * r1]); }
  return new THREE.LatheGeometry(v2(pts), seg);
}
// Capsule along X, centred, bent like a parabola (by: ends up/down, bz: ends back). Brows, lashes, lips, fingers, laces.
function bar(len, r, by = 0, bz = 0) {
  const g = cap(r, r, len, 8, 6).rotateZ(-PI / 2).translate(-len / 2, 0, 0), p = g.attributes.position, h = len / 2 + r;
  for (let i = 0; i < p.count; i++) { const t = (p.getX(i) / h) ** 2; p.setY(i, p.getY(i) + by * t); p.setZ(i, p.getZ(i) + bz * t); }
  return weld(g);
}
const bendZ = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - k * p.getX(i) ** 2); return g; };
const sleeveG = L => new THREE.LatheGeometry(v2([[1e-3, -3.7], [1.6, -3.5], [3.1, -2.6], [4, -1], [4.3, 1.5], [4.65, L], [4.3, L + .3], [2.2, L]]), 18);

function faceTex() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), U = u => u * W, V = v => (1 - v) * H;   // u = .25 is the front of the face
  x.fillStyle = C.skin; x.fillRect(0, 0, W, H);
  for (const u of [.16, .34]) {
    const g = x.createRadialGradient(U(u), V(.42), 0, U(u), V(.42), 60);
    g.addColorStop(0, 'rgba(226,106,80,.32)'); g.addColorStop(1, 'rgba(226,106,80,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  x.lineCap = x.lineJoin = 'round'; x.strokeStyle = x.fillStyle = '#1e1416';
  const soft = (draw, w0, w1, a, n = 6) => { for (let i = 0; i < n; i++) { x.globalAlpha = a; x.lineWidth = w1 + (w0 - w1) * (1 - i / (n - 1)); draw(); } x.globalAlpha = 1; };
  soft(() => {                                                          // stubble along the jaw, up to the sideburns
    x.beginPath(); x.moveTo(U(.03), V(.56)); x.quadraticCurveTo(U(.055), V(.3), U(.16), V(.215));
    x.quadraticCurveTo(U(.25), V(.15), U(.34), V(.215)); x.quadraticCurveTo(U(.445), V(.3), U(.47), V(.56)); x.stroke();
  }, 78, 46, .1);
  soft(() => { x.beginPath(); x.ellipse(U(.25), V(.165), 50, 40, 0, 0, 7); x.fill(); x.stroke(); }, 26, 2, .3);   // chin beard
  for (const s of [-1, 1]) soft(() => { x.beginPath(); x.moveTo(U(.25 + s * .066), V(.335)); x.quadraticCurveTo(U(.25 + s * .075), V(.27), U(.25 + s * .05), V(.22)); x.stroke(); }, 24, 8, .1);
  x.globalAlpha = .7; x.fillRect(0, V(.1), U(.5), H);
  x.globalAlpha = .9; x.beginPath(); x.ellipse(U(.25), V(.288), 15, 10, 0, 0, 7); x.fill();                      // soul patch
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function logoTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 352;
  const x = c.getContext('2d'), fam = '"Arial Rounded MT Bold","Nunito","Baloo 2","Fredoka","Poppins",system-ui,-apple-system,"Segoe UI",Arial,sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round';
  if ('letterSpacing' in x) x.letterSpacing = '14px';
  let fs = 150; x.font = `900 ${fs}px ${fam}`;
  const w = x.measureText('CHILL').width; if (w > 420) { fs *= 420 / w; x.font = `900 ${fs}px ${fam}`; }
  const pass = (col, lw, dy) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = lw; for (const [s, y] of [['CHILL', 102], ['OUT', 250]]) { x.strokeText(s, 263, y + dy); x.fillText(s, 263, y + dy); } };
  pass('rgba(122,98,168,.45)', 36, 7); pass('rgba(150,132,190,.9)', 27, 2); pass('#fff', 15, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createRk3D(host, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });   // throws when WebGL is unavailable
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const cv = renderer.domElement;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:absolute;left:${-OX * 100}%;top:${-OT * 100}%;width:${OW * 100}%;height:${OH * 100}%;max-width:none;display:block;pointer-events:none`;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.appendChild(cv);

  const scene = new THREE.Scene(), D = 420, VH = 100 * OH;
  const cam = new THREE.PerspectiveCamera(Math.atan(VH / 2 / D) * 360 / PI, 1, 200, 700);
  cam.position.set(AW * (OW / 2 - OX - .5), 100 * (1 + OT) - VH / 2, D);
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.65); sun.position.set(-.5, 1.05, .95); scene.add(sun);

  // ---------- materials
  const grad = a => { const t = new THREE.DataTexture(new Uint8Array(16).map((_, i) => 255 * a[i < 9 ? 0 : i < 12 ? 1 : 2]), 16, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
  const g3 = grad([.3, .72, 1]), gH = grad([0, .42, 1]);
  const toon = (color, o) => new THREE.MeshToonMaterial({ color, gradientMap: g3, ...o });
  const flat = (color, o) => new THREE.MeshBasicMaterial({ color, ...o });
  const olM = {};
  const outline = t => olM[t] || (olM[t] = Object.assign(flat(C.ink, { side: THREE.BackSide }), {
    onBeforeCompile(s) {
      s.uniforms.uT = { value: t };
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uT;');
    }
  }));
  const add = (parent, geo, mat, ol = 0, x = 0, y = 0, z = 0, og = geo) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
    if (ol) { const o = new THREE.Mesh(og, outline(ol)); o.morphTargetInfluences = m.morphTargetInfluences; m.add(o); }
    return m;
  };
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const aim = (o, a, b) => { o.quaternion.setFromUnitVectors(UP, new V3(...b).sub(new V3(...a)).normalize()); return o; };
  const limb = (parent, a, b, r0, r1, mat, ol) => aim(add(parent, cap(r0, r1, new V3(...b).distanceTo(new V3(...a))), mat, ol, ...a), a, b);

  const OL = .42, skinM = toon(C.skin), lipM = toon(C.lip), teeM = toon(C.tee), teeD = toon(C.teeD), pantsM = toon(C.pants);
  const whiteM = toon(C.white), greyM = toon(C.grey), darkM = toon(C.dark), hairM = toon(C.hair, { gradientMap: gH });
  const inkM = flat(C.ink), eyeW = flat('#F8F5F0');

  const root = grp(scene, 0, 4.1, 0), body = grp(root, 0, -3, 0); root.scale.setScalar(.982);   // root pivots at the soles; children use world coords

  // ---------- pants
  add(body, ell(11, 6.4, 6.6, 20, 12), pantsM, OL, -.5, 39.5, 0);
  limb(body, [-6, 36, 0], [-6.6, 9.2, .6], 5.2, 4.7, pantsM, OL);
  limb(body, [4.8, 36, 0], [12.4, 9.4, .6], 5.2, 4.7, pantsM, OL);
  const pkG = rbox(6.6, 8.6, 2.8, .4, 14, 10), flG = rbox(7.2, 3, 3.3, .4, 14, 8);
  for (const [x, y, z, ry, rz] of [[-9.9, 28.8, 3.2, -.7, .02], [10.6, 28.4, 3.6, .5, .28]]) {
    const g = grp(body, x, y, z); g.rotation.set(0, ry, rz); add(g, pkG, pantsM, .3); add(g, flG, pantsM, .3, 0, 3.1, 0);
  }

  // ---------- sneakers (plain: no logo)
  const upG = sph(v => { const t = (v.z + 1) / 2, h = 4.9 - 2.5 * ss(.15, .95, t); v.set(pw(v.x, .7) * 2.6 * (1 - .12 * t * t), v.y > 0 ? pw(v.y, .8) * h : v.y * .6, pw(v.z, .75) * 6.7); }, 30, 20);
  {                                                                 // grey toe and heel panels as vertex colours
    const p = upG.attributes.position, c = new Float32Array(p.count * 3), w = new THREE.Color(C.white), g = new THREE.Color(C.grey), o = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); o.lerpColors(w, g, Math.max(ss(2.7, 3.1, z + .35 * p.getY(i)), ss(-3.1, -3.5, z))).toArray(c, i * 3); }
    upG.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  const soleG = rbox(5.8, 1.7, 14.4, .4, 18, 8), stayG = ell(1.6, 1.2, 2.9, 12, 8), colG = ell(2.3, 1, 2.6, 12, 6), laceG = bar(2.2, .3, -.25, 0), upM = toon('#fff', { vertexColors: true });
  for (const [x, ry] of [[-8.6, -.95], [14.1, .8]]) {
    const g = grp(body, x, 3, 2); g.rotation.y = ry;
    add(g, soleG, whiteM, .36, 0, .85, 1.7); add(g, upG, upM, .36, 0, 1.4, 1.6); add(g, stayG, greyM, 0, 0, 4.2, 1.6); add(g, colG, darkM, 0, 0, 5.7, -2.2);
    for (let i = 0; i < 3; i++) add(g, laceG, whiteM, 0, 0, 5.5 - Math.abs(i - 1) * .14, .3 + i * 1.3);
  }

  // ---------- torso
  const torsoG = grp(body, 1, 43, 0), torso = grp(torsoG, -1, -43, 0);
  const shirt = add(torso, new THREE.LatheGeometry(v2([[10.4, 41.5], [11.5, 41.9], [11.9, 43.4], [11.8, 50], [11.7, 58], [11.9, 64], [11.85, 67.6], [11.3, 69.8], [9.7, 71.3], [7.2, 72.3], [5, 72.9], [3.9, 73.2]]), 30), teeM, OL, 1.2, 0, 0);
  shirt.scale.z = .6;
  const lg = new THREE.PlaneGeometry(15.4, 10.6, 12, 1);
  for (let p = lg.attributes.position, i = 0; i < p.count; i++) p.setZ(i, .6 * Math.sqrt(11.75 ** 2 - p.getX(i) ** 2) + .14);
  add(torso, lg, flat('#fff', { map: logoTex(), transparent: true, depthWrite: false }), 0, 1.2, 61.2, 0);
  const collar = add(torso, new THREE.TorusGeometry(4.2, .8, 8, 24), teeD, .3, 1.6, 72.7, .5); collar.rotation.x = PI / 2 + .28; collar.scale.y = .85;
  limb(torso, [1.5, 70, -.2], [1.8, 79.5, 0], 3.9, 3.2, skinM, .35);

  // ---------- head
  const R0 = [.02, .26, .08];                                    // rest pitch / yaw / roll
  const headG = grp(torso, 1.9, 76, 0), head = grp(headG, 0, 8.3, 0);
  const hg = sph(v => { const t = Math.max(0, -v.y); v.set(v.x * 6.9 * (1 - .07 * t - .2 * t * t), v.y * (v.y < 0 ? 7.7 : 7.4), v.z * 6.9 * (1 - .12 * t * t) + (v.z > 0 ? .5 * t * t : 0)); }, 28, 20);
  {                                                              // morph target 0: jaw drop
    const p = hg.attributes.position, d = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const w = ss(-3.9, -6.3, p.getY(i)) * (.35 + .65 * ss(-2, 3, p.getZ(i))); d[i * 3 + 1] = -1.15 * w; d[i * 3 + 2] = -.3 * w; }
    hg.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; hg.morphTargetsRelative = true;
  }
  const headM = add(head, hg, toon('#fff', { map: faceTex() }), .36);
  const earG = ell(1.4, 2.3, 1.1, 12, 8), earI = ell(.6, 1.3, .4, 8, 6);
  for (const s of [-1, 1]) { const e = add(head, earG, skinM, .3, s * 7.05, -.6, .2); e.rotation.y = s * .35; add(e, earI, lipM, 0, s * .25, 0, .85); }
  add(head, ell(.9, 2, .9, 10, 8), skinM, 0, 0, .5, 6.3); add(head, ell(1.45, 1.2, 1.3, 12, 8), skinM, 0, 0, -1.05, 6.75);
  const nwG = ell(.8, .7, .8, 8, 6); for (const s of [-1, 1]) add(head, nwG, skinM, 0, s * 1.15, -1.4, 6.3);
  add(head, bar(2.2, .2, .3, -.55), flat('#96563F'), 0, 0, -2.12, 7.5);

  // eyes: sclera, iris that follows the pointer, upper lid that scales down from the top, lash line, brow
  const eyes = [], sclG = ell(1.6, 1.05, .5, 16, 10), lidG = ell(1.78, 1.1, .68, 16, 10).translate(0, -1.1, 0), irisG = ell(.82, .82, .22, 12, 8);
  const pupG = ell(.45, .45, .15, 10, 6), hiG = ell(.19, .19, .1, 6, 4), lashG = bar(3.3, .19, -.46, -.28), browG = bar(3.1, .45, -.42, -.42), irisM = flat('#3A2114'), browM = flat('#1d1619');
  for (const s of [-1, 1]) {
    const e = grp(head, s * 2.95, 1, 5.9); e.rotation.y = s * .36;
    add(e, sclG, eyeW, .12);
    const iris = grp(e, 0, -.1, .34); add(iris, irisG, irisM); add(iris, pupG, inkM, 0, 0, 0, .12); add(iris, hiG, eyeW, 0, -.27, .28, .22);
    const lid = add(e, lidG, skinM, 0, 0, 1.13, 0), lash = add(e, lashG, inkM, 0, 0, 0, .62);
    const brow = add(head, browG, browM, 0, s * 3.05, 3.15, 6.05); brow.rotation.set(0, s * .36, s * .05);
    eyes.push({ iris, lid, lash, brow });
  }

  // mustache
  const ms = new THREE.Shape(); ms.moveTo(-2.6, -.85); ms.quadraticCurveTo(-1.5, .5, 0, .42); ms.quadraticCurveTo(1.5, .5, 2.6, -.85); ms.quadraticCurveTo(1.3, -.1, 0, -.2); ms.quadraticCurveTo(-1.3, -.1, -2.6, -.85);
  add(head, bendZ(new THREE.ExtrudeGeometry(ms, { depth: .3, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: 10 }), .055), hairM, 0, 0, -2.75, 6.32);

  // mouth: lip line (smile), interior that opens downwards from it, teeth, tongue, lower lip
  const mouth = grp(head, 0, -3.8, 6.1); mouth.rotation.x = .1;
  const mIn = add(mouth, sph(v => { const X = v.x * 2.3; v.set(X, (v.y > 0 ? v.y * .15 : v.y * 1.7) - .15, v.z * .42 - .06 * X * X); }, 18, 10), flat('#3B1216'));
  const teeth = add(mouth, bendZ(rbox(3.1, .62, .3, .45, 12, 6).translate(0, -.31, 0), .06), flat('#FBF8F2'), 0, 0, -.1, .3);
  const tongue = add(mouth, ell(1.2, .55, .3, 10, 6), flat('#D4605C'), 0, 0, 0, .25);
  const lipL = add(mouth, bar(4.6, .16, .5, -.38), inkM, 0, 0, 0, .3), lipB = add(mouth, bar(1.8, .34, .1, -.08), lipM, 0, 0, -.5, .2);

  // hair: instanced curls on an ellipsoid shell (seeded, so it is the same every time) + a filler volume
  const HC = [-.8, 3, -1.3], HR = [10.6, 10.6, 9.6], pts = [];
  let seed = 7; const rnd = () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
  const fib = (n, r0, r1, inset) => {
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), f = i * 2.39996, r = r0 + rnd() * (r1 - r0), k = .98 + rnd() * .05;
      const p = [HC[0] + Math.cos(f) * q * (HR[0] - r * inset) * k, HC[1] + y * (HR[1] - r * inset) * k, HC[2] + Math.sin(f) * q * (HR[2] - r * inset) * k];
      if (p[1] < -6 || (p[2] + .7 * r > -1 && p[1] - .5 * r < 2.4)) continue;                                           // keep ears / cheeks clear
      if (p[2] > .5 && Math.abs(p[0]) - .85 * r < 6.2 && p[1] - .85 * r < 5.8) continue;                // keep the face clear
      pts.push([p[0], p[1], p[2], r]);
    }
  };
  fib(110, 2, 2.9, 1); fib(330, .75, 1.4, .2);
  pts.push([-3.7, 6.6, 5.9, 1.5], [-1.8, 7, 6.3, 1.6], [.1, 7.1, 6.4, 1.6], [2, 7, 6.2, 1.5], [3.8, 6.7, 5.8, 1.5], [-5.4, 5.6, 4.9, 1.4], [5.4, 5.8, 4.8, 1.4], [-2.8, 5.6, 6.6, 1], [-4.4, 4.7, 5.9, .85], [-6.6, 3.6, 3, 1.3], [6.6, 3.8, 3, 1.3]);
  const curls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), hairM, pts.length), mt = new THREE.Matrix4();
  pts.forEach((p, i) => curls.setMatrixAt(i, mt.makeScale(p[3], p[3] * .94, p[3]).setPosition(p[0], p[1], p[2])));
  curls.frustumCulled = false; head.add(curls);
  add(head, ell(8.9, 8.6, 7.2, 18, 12), hairM, 0, -.8, 3.6, -2);

  // ---------- pencil arm (his right, viewer's left): shoulder > elbow > wrist, each a pivot
  const L1 = 13.4, L2 = 15.6, A0 = { sz: -.56, ez: -2.529, ex: .22 };
  const shG = grp(torso, -10.4, 67.1, .6), elG = grp(shG, 0, -L1, 0), haG = grp(elG, 0, -L2, 0);
  add(shG, cap(2.5, 2.3, L1), skinM, .36).rotation.z = PI;
  add(shG, sleeveG(8), teeM, OL).rotation.z = PI;
  add(elG, cap(2.35, 1.95, L2), skinM, .36).rotation.z = PI;
  add(elG, new THREE.CylinderGeometry(2.2, 2.3, 1.5, 14), darkM, .25, 0, 1.4 - L2, 0);              // wristband
  add(haG, rbox(4.3, 4.7, 4.2, .62, 14, 10), skinM, .32, 0, -2.5, 0);
  const fgG = bar(2.5, .78, 0, -.3); for (let i = 0; i < 4; i++) add(haG, fgG, skinM, .2, .15, -.9 - i * 1.07, 1.75);
  limb(haG, [-2, -1.4, .9], [-1.7, -4.3, 1.9], .85, .75, skinM, .2);
  const pen = grp(haG, 0, -2.5, .2); pen.rotation.z = .02;                                           // points along -Y (up, in the rest pose)
  const facet = g => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
  const penPart = (rt, rb, len, y, col, ol) => { const g = new THREE.CylinderGeometry(rt, rb, len, 6); add(pen, facet(g), toon(col), ol, 0, y, 0, g); };
  penPart(.92, .92, 19.5, -6.45, C.yel, .26); penPart(.92, .3, 2.6, -17.5, C.wood, .26); penPart(.3, .03, 1.1, -19.35, '#34323a', .2);

  // ---------- pocket arm (his left, viewer's right): static
  const S2 = [12.8, 67.1, 0], E2 = [16.8, 53.6, -2.5], W2 = [12, 45.8, 4.3], H2 = [9.9, 42.6, 4.4];
  limb(torso, S2, E2, 2.5, 2.3, skinM, .36); limb(torso, E2, W2, 2.35, 1.95, skinM, .36);
  aim(add(torso, sleeveG(8.2), teeM, OL, ...S2), S2, E2);
  const pocketHand = aim(add(torso, ell(2.2, 2.9, 1.6, 12, 8), skinM, .3, ...H2), W2, H2);
  const pm = add(body, rbox(6.4, 4.2, 2, .45, 14, 8), pantsM, .3, 8.6, 39.6, 4.4); pm.rotation.z = .5;   // pocket mouth over the fingers
  const wG = aim(grp(torso, W2[0] + .7, W2[1] + 1, W2[2] - 1), E2, W2);
  add(wG, new THREE.CylinderGeometry(2.15, 2.05, 1.5, 14), darkM, .25); add(wG, rbox(2.7, 3, 1.3, .4, 12, 8), darkM, .25, .9, 0, 2);

  // ---------- animation state
  let dead = false, last = 0, open = 0, loud = 0, prevLv = 0, nextBlink = 1.2, blinkT = -1, browT = -1, browCool = 0;
  let fx = 0, fy = 0, tx = 0, ty = 0, ptrX = 0, ptrY = 0, ptrNew = false, ptrT = -9, gk = null, gNew = false, g0 = 0, T0 = 0;
  const ga = [0, 0, 0, 0, 0], gt = [0, 0, 0, 0, 0], DUR = { wave: 1.4, point: .8, tap: .56 };
  const onPtr = e => { if (e.pointerType !== 'touch') { ptrX = e.clientX; ptrY = e.clientY; ptrNew = true; } };
  if (!reduced) window.addEventListener('pointermove', onPtr, { passive: true });

  function pose(t, dt) {
    const ea = tau => 1 - Math.exp(-dt / tau);
    // lip sync: interior hangs from the lip line; q morphs between rounder "oo" (-1) and wider "ee" (+1)
    const q = .6 * Math.sin(t * 6.3) + .4 * Math.sin(t * 10.1 + 1.7), k = ss(0, .25, open);
    const mw = 1 + k * (.2 * q - .05), sy = clamp(open * (1.02 - .28 * q), 0, 1.15), H = 1.85 * sy;
    mIn.scale.set(mw, Math.max(.03, sy), 1);
    teeth.visible = H > .15; teeth.scale.set(mw * .86, clamp(H / .8), 1);
    tongue.visible = H > .9; tongue.position.y = .5 - H; tongue.scale.setScalar(ss(.9, 1.5, H));
    lipL.scale.set(mw, 1 - .65 * k, 1); lipB.position.y = -.48 - H * .97; lipB.scale.x = mw;
    headM.morphTargetInfluences[0] = clamp(H / 1.85) * .95;

    // blink + brows
    if (t > nextBlink) { blinkT = 0; nextBlink = t + 2 + rnd() * 3; }
    let c = 0; if (blinkT >= 0) { blinkT += dt; if (blinkT >= .13) blinkT = -1; else c = Math.sin(PI * blinkT / .13); }
    let bl = 0; if (browT >= 0) { browT += dt; if (browT >= .5) browT = -1; else bl = Math.sin(PI * browT / .5) ** .7; }
    const lidS = .35 - .13 * bl + (1.05 - .35 + .13 * bl) * c;
    for (const e of eyes) {
      e.lid.scale.y = lidS; e.lash.position.y = 1.18 - 2.2 * lidS; e.lash.scale.y = 1 - .7 * c;
      e.iris.position.set(fx * .32, -.1 - fy * .2, .34); e.brow.position.y = 3.15 + .6 * bl + (reduced ? 0 : .05 * Math.sin(t * .9));
    }

    // gestures: raw targets -> smoothed offsets (so re-triggering never snaps)
    gt.fill(0);
    if (gk) {
      const p = (t - g0) / DUR[gk];
      if (p >= 1) gk = null;
      else if (gk === 'wave') { const e = ss(0, .2, p) * ss(1, .78, p), w = p * PI * 5; gt[0] = -.1 * e; gt[1] = e * (.18 * Math.sin(w) - .02); gt[3] = e * .12 * Math.sin(w - .7); gt[4] = -.05 * e; }
      else if (gk === 'point') { const e = ss(0, .32, p) * ss(1, .7, p); gt[0] = .06 * e; gt[1] = -.16 * e; gt[2] = .3 * e; gt[3] = -.22 * e; gt[4] = .07 * e; }
      else { const b = Math.sin(2 * PI * p) ** 2; gt[1] = -.05 * b; gt[2] = .08 * b; gt[3] = -.2 * b; }
    }
    for (let i = 0; i < 5; i++) ga[i] += (gt[i] - ga[i]) * ea(.05);

    let sway = 0, br = 0, nod = 0, hy = 0, hr = 0, ai = 0, wi = 0;
    if (!reduced) {
      sway = Math.sin(t * .8); br = Math.sin(t * 1.65);
      nod = .012 * Math.sin(t * 1.7) + .03 * open + loud * .02 * Math.sin(t * 6.1);
      hy = .02 * Math.sin(t * .63) + ga[4]; hr = .013 * Math.sin(t * .47 + 1) - .006 * sway;
      ai = .012 * Math.sin(t * 1.1); wi = .018 * Math.sin(t * .9 + 1) - .04 * loud;
      if (ptrNew) {
        ptrNew = false; ptrT = t; const r = host.getBoundingClientRect();
        tx = clamp((ptrX - r.left - r.width * .52) / (window.innerWidth * .4), -1, 1); ty = clamp((ptrY - r.top - r.height * .18) / (window.innerHeight * .4), -1, 1);
      }
      if (t - ptrT > 2.5) tx = ty = 0;
      fx += (tx - fx) * ea(.2); fy += (ty - fy) * ea(.2);
    }
    root.rotation.z = .006 * sway;
    if (!reduced) torsoG.rotation.set(0, .025 * Math.sin(t * .55), .008 * Math.sin(t * .8 + .9));
    torsoG.scale.set(1 + .005 * br, 1 + .007 * br, 1 + .024 * br);
    headG.rotation.set(R0[0] + nod + fy * .14, R0[1] + hy + fx * .14, R0[2] + hr);
    shG.rotation.set(0, 0, A0.sz + ga[0] + .4 * ai);
    elG.rotation.set(A0.ex + ga[2], 0, A0.ez + ga[1] + ai);
    haG.rotation.z = ga[3] + wi;
  }

  function frame(lv, now) {
    if (dead) return;
    if (!T0) T0 = now;
    const t = (now - T0) / 1000 + .001, dt = clamp(t - last, 0, .1); last = t;
    lv = clamp(+lv || 0, 0, 4);
    open += (lv / 4 - open) * (1 - Math.exp(-dt / .07)); loud += (lv / 4 - loud) * (1 - Math.exp(-dt / .3));
    if (lv === 4 && prevLv < 4 && t > browCool && rnd() < .55) { browT = 0; browCool = t + 1.1; }
    prevLv = lv;
    pose(t, dt);
    renderer.render(scene, cam);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || dead) return;
    renderer.setSize(w * OW, h * OH, false); cam.aspect = (w * OW) / (h * OH); cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  pose(0, 0);
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  // Host-box percentages [x, y] of the key points, for placing page stickers. Not needed for normal use.
  const AN = { pencilTip: [pen, 0, -19.9, 0], fist: [haG, 0, -2.5, 0], elbow: [elG, 0, 0, 0], shoulder: [shG, 0, 0, 0], mouth: [mouth, 0, 0, 0], eyes: [head, 0, 1, 6], face: [head, 0, -1, 6.9], pocketHand: [pocketHand, 0, 0, 0], hairTop: [head, HC[0], HC[1] + HR[1], HC[2]] };
  function anchors() {
    scene.updateMatrixWorld(); const o = {}, v = new V3();
    for (const k in AN) { const a = AN[k]; v.set(a[1], a[2], a[3]).applyMatrix4(a[0].matrixWorld).project(cam); o[k] = [+(((v.x + 1) / 2 * OW - OX) * 100).toFixed(1), +(((1 - v.y) / 2 * OH - OT) * 100).toFixed(1)]; }
    return o;
  }

  return {
    frame,
    gesture(kind) { if (kind === 'blink') blinkT = 0; else if (!reduced && !dead && DUR[kind]) { gk = kind; g0 = last; } },
    anchors,
    dispose() {
      if (dead) return; dead = true;
      ro.disconnect(); window.removeEventListener('pointermove', onPtr);
      const seen = new Set();
      scene.traverse(o => { if (o.geometry) seen.add(o.geometry); const m = o.material; if (m) { seen.add(m); if (m.map) seen.add(m.map); if (m.gradientMap) seen.add(m.gradientMap); } if (o.isInstancedMesh) o.dispose(); });
      seen.forEach(x => x.dispose());
      renderer.dispose(); renderer.forceContextLoss(); cv.remove();
    }
  };
}
