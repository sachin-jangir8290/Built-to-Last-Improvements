// Backyard planner in 3D (Three.js). Everything is built from code: shapes, procedural textures and lighting.
// Loaded on demand by script.js. Returns null when WebGL is not available so the SVG planner stays in place.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

export function create(api) {
  const { art, host, reduce } = api;
  const low = window.matchMedia('(max-width: 900px)').matches || window.matchMedia('(pointer: coarse)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !low, powerPreference: 'high-performance', alpha: true });
    if (!renderer.getContext()) return null;
  } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const wrap = document.createElement('div');
  wrap.className = 'pl-3d';
  const cvs = renderer.domElement;
  cvs.tabIndex = 0;
  cvs.setAttribute('role', 'img');
  cvs.setAttribute('aria-label', 'Interactive 3D view of your backyard. Drag to look around. Press Enter to choose an item, then use the arrow keys to move it.');
  wrap.appendChild(cvs);
  const dimH = document.createElement('div'); dimH.className = 'pl-dim';
  const dimV = document.createElement('div'); dimV.className = 'pl-dim';
  wrap.append(dimH, dimV);
  host.insertBefore(wrap, host.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 4 / 3, 0.5, 900);
  const controls = new OrbitControls(camera, cvs);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 10; controls.maxDistance = 170; controls.maxPolarAngle = 1.5; controls.screenSpacePanning = false;
  controls.autoRotateSpeed = 0.7;
  const hooks = { frame: [], update: [], sun: [] };
  const tools = {};
  let bladeFactor = 1;
  let renderOverride = null;

  // ---------- helpers ----------
  const rndf = (seed) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texCache = {};
  const makeTex = (key, w, h, draw, srgb = true) => {
    if (texCache[key]) return texCache[key];
    const c = mkC(w, h), x = c.getContext('2d');
    draw(x, w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(aniso, 8);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache[key] = t; return t;
  };
  const rep = (t, x, y) => { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.anisotropy = t.anisotropy; if (t.colorSpace) c.colorSpace = t.colorSpace; return c; };
  const noiseFill = (x, w, h, base, amt, seed, n = 9000) => {
    const R = rndf(seed); x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const v = (R() - 0.5) * amt; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`; x.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3); }
  };

  // ---------- procedural textures ----------
  const T = {
    grass: () => makeTex('grass', 512, 512, (x, w, h) => {
      const R = rndf(11); x.fillStyle = '#5f9d33'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) { const g = 105 + R() * 70; x.fillStyle = `rgba(${40 + R() * 50 | 0},${g | 0},${25 + R() * 30 | 0},.55)`; x.fillRect(R() * w, R() * h, 1 + R() * 1.5, 2 + R() * 5); }
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, 0, w / 2, h); x.fillStyle = 'rgba(0,0,0,.09)'; x.fillRect(w / 2, 0, w / 2, h);
    }),
    soil: () => makeTex('soil', 256, 256, (x, w, h) => noiseFill(x, w, h, '#cdbb8e', 110, 5, 7000)),
    stucco: () => makeTex('stucco', 256, 256, (x, w, h) => noiseFill(x, w, h, '#e9dec7', 40, 8, 5000)),
    roof: () => makeTex('roof', 512, 256, (x, w, h) => {
      const R = rndf(21); x.fillStyle = '#2e3236'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) for (let c = -1; c < 17; c++) { const L = 70 + R() * 26; x.fillStyle = `rgb(${L},${L + 4},${L + 9})`; x.fillRect(c * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 13); }
    }),
    wood: () => makeTex('wood', 256, 256, (x, w, h) => {
      const R = rndf(31); x.fillStyle = '#b07a46'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${R() > .5 ? '60,34,12' : '230,180,120'},${.1 + R() * .22})`; x.lineWidth = .6 + R() * 2; const px = R() * w; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + R() * 8 - 4, h * .3, px + R() * 8 - 4, h * .7, px + R() * 6 - 3, h); x.stroke(); }
    }),
    stoneGrey: () => makeTex('sg', 256, 256, (x, w, h) => {
      const R = rndf(41); x.fillStyle = '#85827a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { const L = 110 + R() * 60; x.fillStyle = `rgb(${L},${L - 3},${L - 8})`; x.beginPath(); x.ellipse(R() * w, R() * h, 18 + R() * 30, 12 + R() * 20, R() * 3, 0, 7); x.fill(); }
      noiseFill(x, w, h, 'rgba(0,0,0,0)', 90, 42, 3000);
    }),
    glow: () => makeTex('glow', 128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, false),
    waterBump: () => makeTex('wb', 256, 256, (x, w, h) => { const R = rndf(51); x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 20); const px = R() * w, py = R() * h; x.save(); x.translate(px, py); g.addColorStop(0, `rgba(255,255,255,${.2 + R() * .3})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-20, -20, 40, 40); x.restore(); } }, false),
  };
  // surface materials: [colour map, bump map, size of one tile in feet]
  const surf = (kind) => {
    if (texCache['s-' + kind]) return texCache['s-' + kind];
    const draw = {
      pavers: (x, b, w, h) => { const R = rndf(61); x.fillStyle = '#a89774'; x.fillRect(0, 0, w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) { const px = c * 256 + (r ? 128 : 0), py = r * 128; const l = 62 + R() * 12; x.fillStyle = `hsl(${34 + R() * 8},${24 + R() * 10}%,${l}%)`; x.fillRect(px + 3, py + 3, 250, 122); b.fillStyle = `rgb(${190 + R() * 50 | 0},${190 + R() * 50 | 0},${190 + R() * 50 | 0})`; b.fillRect(px + 3, py + 3, 250, 122); } },
      stone: (x, b, w, h) => { const R = rndf(71), cols = 6, rows = 3, cw = w / cols, ch = h / rows, J = []; for (let i = 0; i < cols; i++) { J[i] = []; for (let j = 0; j < rows; j++) J[i][j] = [(R() - .5) * cw * .5, (R() - .5) * ch * .5]; } x.fillStyle = '#7e6f52'; x.fillRect(0, 0, w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); const P = (i, j) => [i * cw + J[((i % cols) + cols) % cols][((j % rows) + rows) % rows][0], j * ch + J[((i % cols) + cols) % cols][((j % rows) + rows) % rows][1]]; for (let i = -1; i <= cols; i++) for (let j = -1; j <= rows; j++) { const pts = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; const poly = (c, ins) => { c.beginPath(); pts.forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }; x.fillStyle = `hsl(${36 + R() * 8},${22 + R() * 12}%,${60 + R() * 14}%)`; poly(x); x.fill(); x.strokeStyle = '#7e6f52'; x.lineWidth = 5; x.stroke(); b.fillStyle = `rgb(${170 + R() * 60 | 0},${170 + R() * 60 | 0},${170 + R() * 60 | 0})`; poly(b); b.fill(); b.strokeStyle = '#000'; b.lineWidth = 6; b.stroke(); } },
      wood: (x, b, w, h) => { const R = rndf(81), n = 8, pw = w / n; x.fillStyle = '#3f2a14'; x.fillRect(0, 0, w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { x.fillStyle = `hsl(${27 + R() * 8},${48 + R() * 10}%,${38 + R() * 14}%)`; x.fillRect(i * pw + 2, 0, pw - 4, h); b.fillStyle = '#bbb'; b.fillRect(i * pw + 2, 0, pw - 4, h); for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(50,28,10,${.1 + R() * .25})`; x.lineWidth = .6 + R() * 1.4; const gx = i * pw + 6 + R() * (pw - 12); x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx + R() * 6 - 3, h); x.stroke(); } const j = R() * h; x.fillStyle = '#2a1a0a'; x.fillRect(i * pw + 2, j, pw - 4, 3); b.fillStyle = '#000'; b.fillRect(i * pw + 2, j, pw - 4, 3); } },
      gravel: (x, b, w, h) => { const R = rndf(91); x.fillStyle = '#cdc6b6'; x.fillRect(0, 0, w, h); b.fillStyle = '#555'; b.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const L = 120 + R() * 120, r = 2 + R() * 5, px = R() * w, py = R() * h; x.fillStyle = `rgb(${L},${L - 4},${L - 12})`; x.beginPath(); x.ellipse(px, py, r, r * .8, R() * 3, 0, 7); x.fill(); b.fillStyle = `rgb(${150 + R() * 100 | 0},${150 + R() * 100 | 0},${150 + R() * 100 | 0})`; b.beginPath(); b.ellipse(px, py, r, r * .8, 0, 0, 7); b.fill(); } },
    }[kind];
    const W = 512, H = kind === 'pavers' ? 256 : kind === 'stone' ? 256 : 512;
    const c = mkC(W, H), b = mkC(W, H);
    draw(c.getContext('2d'), b.getContext('2d'), W, H);
    const map = new THREE.CanvasTexture(c), bump = new THREE.CanvasTexture(b);
    [map, bump].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(aniso, 8); });
    map.colorSpace = THREE.SRGBColorSpace;
    const tile = { pavers: [2, 1], stone: [4, 2], wood: [4, 4], gravel: [4, 4] }[kind];
    return (texCache['s-' + kind] = { map, bump, tile });
  };

  // ---------- sky, light, environment ----------
  const skyU = { top: { value: new THREE.Color('#5b9be0') }, hor: { value: new THREE.Color('#cfe6ff') }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color('#fff2d0') } };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.55)); float s = max(dot(normalize(vP), normalize(sunDir)),0.0); c += sunCol * (pow(s,900.0)*2.0 + pow(s,40.0)*0.35); gl_FragColor = vec4(c,1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), skyMat);
  scene.add(sky);
  const skyScene = new THREE.Scene();
  const skyEnv = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), skyMat);
  skyScene.add(skyEnv);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.fog = new THREE.Fog('#cfe6ff', 160, 520);

  const hemi = new THREE.HemisphereLight('#cfe3ff', '#6e5a3a', 0.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2dc', 2.6); sun.castShadow = true;
  const smap = low ? 1024 : 2048; sun.shadow.mapSize.set(smap, smap); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  const fireLight = new THREE.PointLight('#ff8a2a', 0, 40, 1.6); scene.add(fireLight);

  // ---------- world containers ----------
  const world = new THREE.Group(); scene.add(world);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ map: rep(T.soil(), 90, 90), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; ground.receiveShadow = true; scene.add(ground);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: rep(T.grass(), 4, 3), roughness: 1 }));
  lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; world.add(lawn);
  const edging = new THREE.Group(); world.add(edging);
  const fenceGroup = new THREE.Group(); world.add(fenceGroup);
  const houseGroup = new THREE.Group(); world.add(houseGroup);

  // grass blades (instanced), with wind and a shader mask so features can sit on the lawn
  const MAXG = low ? 9000 : 26000;
  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.05, 0, 0, 0.05, 0, 0, 0, 0.55, 0]), 3));
  bladeGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  const ex = { a: new THREE.Vector4(0, 0, 0, 0), b: new THREE.Vector4(0, 0, 0, 0), c: new THREE.Vector4(0, 0, 0, 0), on: new THREE.Vector3(0, 0, 0), list: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) };
  const wind = { value: reduce ? 0 : 1 }, tUni = { value: 0 };
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#7fba45', side: THREE.DoubleSide, roughness: 0.9 });
  bladeMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = tUni; sh.uniforms.uWind = wind; sh.uniforms.uA = { value: ex.a }; sh.uniforms.uB = { value: ex.b }; sh.uniforms.uC = { value: ex.c }; sh.uniforms.uOn = { value: ex.on }; sh.uniforms.uR = { value: ex.list };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uTime; uniform float uWind; uniform vec4 uA; uniform vec4 uB; uniform vec4 uC; uniform vec3 uOn; uniform vec4 uR[10];\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 io = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz;
      float m = 0.0;
      if (uOn.x > .5 && abs(io.x-uA.x) < uA.z && abs(io.z-uA.y) < uA.w) m = 1.0;
      if (uOn.y > .5 && pow((io.x-uB.x)/uB.z,2.0)+pow((io.z-uB.y)/uB.w,2.0) < 1.0) m = 1.0;
      if (uOn.z > .5 && pow((io.x-uC.x)/uC.z,2.0)+pow((io.z-uC.y)/uC.w,2.0) < 1.0) m = 1.0;
      for (int i = 0; i < 10; i++) { if (uR[i].z > 0.0 && abs(io.x-uR[i].x) < uR[i].z && abs(io.z-uR[i].y) < uR[i].w) m = 1.0; }
      transformed.x += sin(uTime*1.7 + io.x*.8 + io.z*.5) * transformed.y * .22 * uWind;
      transformed *= (1.0 - m);`);
  };
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, MAXG);
  blades.frustumCulled = false; blades.receiveShadow = true; world.add(blades);
  const bladeSeed = []; { const R = rndf(101); for (let i = 0; i < MAXG; i++) bladeSeed.push([R(), R(), R() * 6.28, 0.7 + R() * 0.8, R()]); }
  const col = new THREE.Color();
  for (let i = 0; i < MAXG; i++) { col.setHSL(0.24 + bladeSeed[i][4] * 0.06, 0.55, 0.28 + bladeSeed[i][4] * 0.16); blades.setColorAt(i, col); }
  const dummy = new THREE.Object3D();

  // ---------- house ----------
  const stuccoMat = new THREE.MeshStandardMaterial({ map: rep(T.stucco(), 4, 2), roughness: 0.95 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1b2630', roughness: 0.15, metalness: 0.3, emissive: '#ffb45a', emissiveIntensity: 0.05 });
  const roofT = rep(T.roof(), 3, 6);
  const roofMat = new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.8 });
  function buildHouse(W, D) {
    houseGroup.clear();
    const len = D + 30, depth = 16, wallH = 11;
    const g = houseGroup; g.position.set(-W / 2 - depth / 2 - 0.2, 0, 0);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(depth, wallH, len), stuccoMat); wall.position.y = wallH / 2; wall.castShadow = wall.receiveShadow = true; g.add(wall);
    const sh = new THREE.Shape(); sh.moveTo(-depth / 2 - 1.6, 0); sh.lineTo(depth / 2 + 1.6, 0); sh.lineTo(0, 5.6); sh.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(sh, { depth: len + 2.4, bevelEnabled: false });
    roofGeo.translate(0, 0, -(len + 2.4) / 2);
    const uv = roofGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.07, uv.getY(i) * 0.07);
    const roof = new THREE.Mesh(roofGeo, roofMat); roof.position.y = wallH; roof.castShadow = roof.receiveShadow = true; g.add(roof);
    // face toward the yard (+x side): door, windows, step
    const fx = depth / 2 + 0.06;
    const mkWin = (z, w, h, y) => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.25, h + 0.6, w + 0.6), trimMat); f.position.set(fx, y, z); g.add(f); const p = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, w), glassMat); p.position.set(fx + 0.06, y, z); p.userData.glass = true; g.add(p); };
    mkWin(-10, 4, 4.5, 6.4); mkWin(10, 4, 4.5, 6.4); mkWin(-17, 4, 4.5, 6.4); mkWin(17, 4, 4.5, 6.4);
    const doorF = new THREE.Mesh(new THREE.BoxGeometry(0.25, 7.4, 7.4), trimMat); doorF.position.set(fx, 3.7, 0); g.add(doorF);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.8, 6.6), glassMat); door.position.set(fx + 0.06, 3.5, 0); door.userData.glass = true; g.add(door);
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.8, 0.2), trimMat); mull.position.set(fx + 0.1, 3.5, 0); g.add(mull);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 8.4), new THREE.MeshStandardMaterial({ color: '#b9b2a4', roughness: 0.9 })); step.position.set(fx + 1.1, 0.25, 0); step.castShadow = step.receiveShadow = true; g.add(step);
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, len + 2.4), new THREE.MeshStandardMaterial({ color: '#d9dcdd', roughness: 0.4, metalness: 0.5 })); gutter.position.set(depth / 2 + 1.5, wallH - 0.1, 0); g.add(gutter);
    g.userData.glassMats = true;
  }

  // ---------- furniture and feature builders ----------
  const woodMat = new THREE.MeshStandardMaterial({ map: rep(T.wood(), 1, 1), roughness: 0.7 });
  const woodDark = new THREE.MeshStandardMaterial({ map: rep(T.wood(), 1, 1), color: '#8a5a2b', roughness: 0.75 });
  const chairMat = new THREE.MeshStandardMaterial({ map: rep(T.wood(), 1, 1), color: '#d4a96e', roughness: 0.7 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: '#f1e6cd', roughness: 1 });
  const box = (w, h, d, m, x, y, z, parent, cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };

  const groups = { set: new THREE.Group(), firepit: new THREE.Group(), pond: new THREE.Group() };
  Object.entries(groups).forEach(([k, g]) => { g.userData.grp = k; world.add(g); });
  const parts = {};   // name -> object (for visibility)

  // patio set: patio slab, pergola, dining
  const patioMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const patio = new THREE.Mesh(new THREE.BoxGeometry(14, 0.35, 10), patioMat); patio.position.y = 0.12; patio.castShadow = patio.receiveShadow = true;
  patio.userData.grp = 'set'; groups.set.add(patio); parts.patio = patio;
  const pergola = new THREE.Group(); parts.pergola = pergola; groups.set.add(pergola);
  [[-6.6, -4.6], [6.6, -4.6], [-6.6, 4.6], [6.6, 4.6]].forEach(([x, z]) => box(0.7, 8.6, 0.7, woodDark, x, 4.3, z, pergola));
  box(14.6, 0.6, 0.55, woodDark, 0, 8.55, -4.6, pergola); box(14.6, 0.6, 0.55, woodDark, 0, 8.55, 4.6, pergola);
  for (let i = 0; i < 9; i++) box(0.4, 0.5, 11, woodMat, -6.4 + i * 1.6, 8.9, 0, pergola);
  for (let i = 0; i < 6; i++) box(14.8, 0.18, 0.28, woodMat, 0, 9.22, -4.3 + i * 1.72, pergola);
  const dining = new THREE.Group(); parts.dining = dining; groups.set.add(dining);
  box(6.2, 0.18, 3.2, woodMat, 0, 2.6, 0, dining); [[-2.8, -1.3], [2.8, -1.3], [-2.8, 1.3], [2.8, 1.3]].forEach(([x, z]) => box(0.2, 2.5, 0.2, woodDark, x, 1.25, z, dining));
  const chair = (x, z, ry) => { const c = new THREE.Group(); box(1.5, 0.18, 1.5, chairMat, 0, 1.55, 0, c); box(1.4, 0.12, 1.4, cushionMat, 0, 1.7, 0, c); box(1.5, 1.7, 0.16, chairMat, 0, 2.5, -0.7, c); [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([a, b]) => box(0.14, 1.5, 0.14, chairMat, a, 0.75, b, c)); c.position.set(x, 0, z); c.rotation.y = ry; dining.add(c); };
  chair(-1.7, -2.5, 0); chair(1.7, -2.5, 0); chair(-1.7, 2.5, Math.PI); chair(1.7, 2.5, Math.PI); chair(-4.3, 0, -Math.PI / 2); chair(4.3, 0, Math.PI / 2);
  { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.7, 14), new THREE.MeshStandardMaterial({ color: '#b9532f', roughness: 0.8 })); v.position.set(0, 3.05, 0); v.castShadow = true; dining.add(v);
    const fm = new THREE.MeshStandardMaterial({ color: '#f6f1e2', roughness: 1 }); for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), i % 3 ? fm : new THREE.MeshStandardMaterial({ color: '#7bb04a', roughness: 1 })); f.position.set(Math.cos(i) * 0.3, 3.5 + Math.sin(i * 2) * 0.15, Math.sin(i) * 0.3); dining.add(f); } }

  // fire pit
  const fire = groups.firepit; parts.firepit = fire;
  { const sg = new THREE.MeshStandardMaterial({ map: rep(T.stoneGrey(), 1, 1), roughness: 0.95 });
    const R = rndf(7); for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, r = 2.4; const s = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.8 + R() * 0.25, 0.8), sg); s.position.set(Math.cos(a) * r, 0.45 + (i % 2) * 0.05, Math.sin(a) * r); s.rotation.y = -a; s.castShadow = s.receiveShadow = true; fire.add(s); }
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + 0.14, r = 2.4; const s = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.7, 0.8), sg); s.position.set(Math.cos(a) * r, 1.2, Math.sin(a) * r); s.rotation.y = -a; s.castShadow = true; fire.add(s); }
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.6, 24), new THREE.MeshStandardMaterial({ color: '#14100c', roughness: 1 })); basin.position.y = 0.4; fire.add(basin);
    const emb = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshStandardMaterial({ color: '#2a0c04', emissive: '#ff5a14', emissiveIntensity: 1.4, roughness: 1 })); emb.rotation.x = -Math.PI / 2; emb.position.y = 0.72; fire.add(emb); fire.userData.ember = emb;
    const adir = (a) => { const c = new THREE.Group(); box(1.7, 0.2, 1.6, chairMat, 0, 1.4, 0, c); const b = box(1.7, 2.1, 0.2, chairMat, 0, 2.3, -0.8, c); b.rotation.x = -0.28; box(0.2, 0.2, 1.7, chairMat, -0.9, 2.0, 0, c); box(0.2, 0.2, 1.7, chairMat, 0.9, 2.0, 0, c); [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(([x, z]) => box(0.16, 1.4, 0.16, chairMat, x, 0.7, z, c)); c.position.set(Math.sin(a) * 5.0, 0, Math.cos(a) * 5.0); c.rotation.y = a + Math.PI; fire.add(c); };
    adir(0.2); adir(2.4); adir(-2.0);
    // flame particles
    const N = 70, pos = new Float32Array(N * 3), colr = new Float32Array(N * 3), age = new Float32Array(N), vel = new Float32Array(N * 3);
    const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gm.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    const pm = new THREE.PointsMaterial({ size: 2.6, map: T.glow(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const pts = new THREE.Points(gm, pm); pts.frustumCulled = false; fire.add(pts);
    fire.userData.flame = { N, pos, colr, age, vel, gm, R: rndf(19) };
    for (let i = 0; i < N; i++) age[i] = Math.random();
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color: '#ff8a2a', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(7, 7, 1); gl.position.y = 2.2; fire.add(gl); fire.userData.glowSprite = gl;
  }

  // pond
  const pond = groups.pond; parts.pond = pond;
  const waterBump = rep(T.waterBump(), 2, 2);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#2f86a6', roughness: 0.06, metalness: 0.15, bumpMap: waterBump, bumpScale: 0.35, transparent: true, opacity: 0.93 });
  { const sh = new THREE.Shape(); const pts = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; const r = 1 + 0.16 * Math.sin(3 * a + 1) + 0.1 * Math.sin(5 * a + 2); pts.push(new THREE.Vector2(Math.cos(a) * 6.4 * r, Math.sin(a) * 4.4 * r)); }
    sh.setFromPoints(pts);
    const basin = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#12384a', roughness: 1 })); basin.rotation.x = -Math.PI / 2; basin.position.y = 0.06; basin.name = 'basin'; pond.add(basin);
    const water = new THREE.Mesh(new THREE.ShapeGeometry(sh), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0.34; water.receiveShadow = true; pond.add(water);
    const rm = new THREE.MeshStandardMaterial({ map: rep(T.stoneGrey(), 1, 1), roughness: 1 }); const R = rndf(23);
    pts.forEach((p, i) => { if (i % 2) return; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + R() * 0.55, 1), rm); s.position.set(p.x * 1.08, 0.35, -p.y * 1.08); s.scale.set(1.2, 0.7 + R() * 0.3, 1); s.rotation.set(R(), R() * 6, R()); s.castShadow = s.receiveShadow = true; pond.add(s); });
    const lm = new THREE.MeshStandardMaterial({ color: '#4f9a2e', roughness: 0.8, side: THREE.DoubleSide });
    [[-2.2, 0.8, 0.9], [1.6, -0.9, 0.75], [2.6, 1.3, 0.6], [-0.4, -1.8, 0.65]].forEach(([x, z, r]) => { const l = new THREE.Mesh(new THREE.CircleGeometry(r, 18, 0.3, 5.7), lm); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.37, z); pond.add(l); });
    const fl = new THREE.MeshStandardMaterial({ color: '#f2a1c0', roughness: 0.7 }); [[-2.2, 0.8], [1.6, -0.9]].forEach(([x, z]) => { for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 6), fl); p.position.set(x + Math.cos(k) * 0.16, 0.5, z + Math.sin(k) * 0.16); p.rotation.set(Math.sin(k) * 0.9, 0, -Math.cos(k) * 0.9); pond.add(p); } });
    const fallM = new THREE.MeshBasicMaterial({ map: rep(T.waterBump(), 1, 3), color: '#e8f6ff', transparent: true, opacity: 0.55, depthWrite: false }); pond.userData.fallTex = fallM.map;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), fallM); fall.position.set(3.6, 1.7, -3.6); fall.rotation.y = -0.5; pond.add(fall);
    [[3.6, -4.4, 1.1], [4.3, -3.9, 0.8], [2.9, -4.2, 0.8]].forEach(([x, z, r]) => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), rm); s.position.set(x, 0.9, z); s.scale.y = 1.4; s.castShadow = true; pond.add(s); });
  }

  // fence (instanced boards), edging
  const fenceMat = new THREE.MeshStandardMaterial({ map: rep(T.wood(), 1, 1), color: '#b88a58', roughness: 0.8 });
  const fenceSides = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [-1, 0, 0]].map((n) => {
    const bm = fenceMat.clone(), pmat = woodDark.clone();
    const boards = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 1, 0.12), bm, 200); boards.castShadow = boards.receiveShadow = true; boards.frustumCulled = false;
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 6.4, 0.5), pmat, 20); posts.castShadow = true; posts.frustumCulled = false;
    fenceGroup.add(boards, posts);
    return { n: new THREE.Vector3(...n), boards, posts, bm, pmat };
  });
  const fenceRails = [0, 1].map(() => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 0.16), woodDark, 2); m.frustumCulled = false; fenceGroup.add(m); return m; });
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#ddd3bb', roughness: 0.9 });

  // plants
  const plantG = new THREE.Group(); world.add(plantG);
  const plants = {};
  { const leaf = new THREE.MeshStandardMaterial({ color: '#2f6f22', roughness: 0.9 }), bloom = new THREE.MeshStandardMaterial({ color: '#f7f4e6', roughness: 0.9 });
    const hy = new THREE.Group(); const hb = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), leaf); hb.scale.y = 0.85; hb.position.y = 1.9; hb.castShadow = true; hy.add(hb); const R = rndf(33);
    for (let i = 0; i < 16; i++) { const a = R() * 6.28, e = 0.4 + R() * 0.9; const b = new THREE.Mesh(new THREE.SphereGeometry(0.55 + R() * 0.2, 9, 7), bloom); b.position.set(Math.cos(a) * 1.9 * Math.cos(e), 2.2 + Math.sin(e) * 1.4, Math.sin(a) * 1.9 * Math.cos(e)); b.castShadow = true; hy.add(b); } plants.Hydrangea = hy;
    const lv = new THREE.Group(); const lg = new THREE.MeshStandardMaterial({ color: '#5f8f3a', roughness: 1 }), lp = new THREE.MeshStandardMaterial({ color: '#8b63c9', roughness: 0.9 }); const R2 = rndf(35);
    for (let i = 0; i < 54; i++) { const a = R2() * 6.28, r = R2() * 2.1, h = 1.5 + R2() * 1.0; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, h, 4), lg); st.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); lv.add(st); const tp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.55, 6), lp); tp.position.set(st.position.x, h + 0.1, st.position.z); lv.add(tp); } plants.Lavender = lv;
    const gs = new THREE.Group(); const gm = new THREE.MeshStandardMaterial({ color: '#c3b86a', roughness: 1, side: THREE.DoubleSide }); const R3 = rndf(37);
    for (let i = 0; i < 70; i++) { const a = R3() * 6.28, r = R3() * 1.2, h = 2.2 + R3() * 1.8; const b = new THREE.Mesh(new THREE.ConeGeometry(0.06, h, 3), gm); b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); b.rotation.set((R3() - 0.5) * 0.7, 0, (R3() - 0.5) * 0.7); gs.add(b); } plants.Grasses = gs;
    const mp = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 4.6, 8), new THREE.MeshStandardMaterial({ color: '#4a3326', roughness: 1 })); tr.position.y = 2.3; tr.castShadow = true; mp.add(tr);
    const cm = [new THREE.MeshStandardMaterial({ color: '#8f2a1e', roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: '#b8402c', roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: '#d4553a', roughness: 0.85 })]; const R4 = rndf(39);
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + R4() * 0.8, 1), cm[i % 3]); c.position.set((R4() - 0.5) * 3.4, 5.4 + R4() * 1.8, (R4() - 0.5) * 3.4); c.scale.y = 0.75; c.castShadow = true; mp.add(c); } plants['Japanese maple'] = mp;
    Object.values(plants).forEach((p) => { p.visible = false; plantG.add(p); }); }

  // style extras
  const slabG = new THREE.Group(); world.add(slabG);
  { const m = new THREE.MeshStandardMaterial({ map: rep(T.stoneGrey(), 1, 1), roughness: 0.95 }); for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 1.6), m); s.castShadow = s.receiveShadow = true; s.userData.i = i; slabG.add(s); } }
  const shrubG = new THREE.Group(); world.add(shrubG);
  { const m = new THREE.MeshStandardMaterial({ color: '#3f8a26', roughness: 0.95 }), f = new THREE.MeshStandardMaterial({ color: '#f4e8ee', roughness: 1 }); const R = rndf(45);
    for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.1 + R() * 0.7, 12, 9), m); s.scale.y = 0.8; s.castShadow = true; s.userData.i = i; shrubG.add(s); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), f); b.position.set((R() - 0.5) * 1.4, 0.7 + R() * 0.4, (R() - 0.5) * 1.4); s.add(b); } } }
  const lightsG = new THREE.Group(); world.add(lightsG);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff1b8' }); const bulbs = [];
  const glowSprites = [];

  // selection ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.12, 56), new THREE.MeshBasicMaterial({ color: '#d8ff00', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.visible = false; world.add(ring);

  // dimension lines
  const dimMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const dimLines = new THREE.Group(); world.add(dimLines);
  const dl = () => new THREE.Mesh(new THREE.BoxGeometry(1, 0.12, 0.12), dimMat);
  const dimMeshes = { h: dl(), v: dl(), ha: dl(), hb: dl(), va: dl(), vb: dl() }; Object.values(dimMeshes).forEach((m) => dimLines.add(m));

  // ---------- state sync ----------
  const S0 = () => api.getS();
  let cur = { w: -1, d: -1 }, sc = 1, lastSun = -1, envT = 0, selected = null, step = 0, hovered = null;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sizeFor = (k) => { const b = ({ set: [7.3, 5.3, 7.2], firepit: [5.7, 5.7, 5.4], pond: [6.8, 5.0, 6.0] })[k]; const m = ((S0().scl || {})[k]) || 1; return [b[0] * m, b[1] * m, b[2] * m]; };
  const clampPos = (k, x, z, W, D) => { const s = sizeFor(k), a = s[0] * sc, b = s[1] * sc; return [Math.max(-W / 2 + a + 0.6, Math.min(W / 2 - a - 0.6, x)), Math.max(-D / 2 + b + 0.6, Math.min(D / 2 - b - 0.6, z))]; };
  const worldPos = (k, S) => { const W = S.w, D = S.d + 30; const f = S.pos[k]; return clampPos(k, -W / 2 + f[0] * W, -D / 2 + f[1] * D, W, D); };
  const place = (S) => {
    const scl = S.scl || {}, rot = S.rot || {};
    ['set', 'firepit', 'pond'].forEach((k) => { const p = worldPos(k, S); groups[k].position.set(p[0], 0, p[1]); groups[k].scale.setScalar(sc * (scl[k] || 1)); groups[k].rotation.y = ((rot[k] || 0) * Math.PI) / 180; });
    const on = (k) => (k === 'set' ? ['patio', 'pergola', 'dining'].some((f) => S.feats.indexOf(f) > -1) : S.feats.indexOf(k) > -1);
    const set = on('set'), fp = on('firepit'), po = on('pond');
    const sp = groups.set.position, fpp = groups.firepit.position, pp = groups.pond.position;
    const box2 = (k, a, b) => { const ang = ((rot[k] || 0) * Math.PI) / 180, cs = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang)), m = sc * (scl[k] || 1); return [(cs * a + sn * b) * m, (sn * a + cs * b) * m]; };
    const A = box2('set', 7.6, 5.6), Pn = box2('pond', 7.0, 5.0), f = 3.3 * sc * (scl.firepit || 1);
    ex.a.set(sp.x, sp.z, A[0], A[1]); ex.b.set(fpp.x, fpp.z, f, f); ex.c.set(pp.x, pp.z, Pn[0], Pn[1]);
    ex.on.set(set && S.feats.indexOf('patio') > -1 ? 1 : 0, fp ? 1 : 0, po ? 1 : 0);
  };
  const rebuildYard = (S, keepCam) => {
    const W = S.w, D = S.d + 30, LD = D; cur.w = W; cur.d = D;
    sc = Math.max(0.45, Math.min(1.0, Math.min(W / 30, D / 24)));
    lawn.scale.set(W, LD, 1); lawn.material.map.repeat.set(W / 6, LD / 6);
    edging.clear();
    // grass
    const n = Math.min(MAXG, Math.max(3500 * bladeFactor, Math.round(W * LD * (low ? 22 : 60) * bladeFactor)));
    for (let i = 0; i < n; i++) { const s = bladeSeed[i]; dummy.position.set(-W / 2 + s[0] * W, 0, -LD / 2 + s[1] * LD); dummy.rotation.set(0, s[2], 0); dummy.scale.set(1, s[3], 1); dummy.updateMatrix(); blades.setMatrixAt(i, dummy.matrix); }
    blades.count = n; blades.instanceMatrix.needsUpdate = true;
    // fence: north, south, east, and the street front (each side is its own mesh)
    const frontX = -W / 2 - 27, gateHinge = { 2: D / 2 - 11, 3: -2 };
    const gateGap = (side, z) => !!S.gate && gateHinge[side] !== undefined && z > gateHinge[side] - 0.5 && z < gateHinge[side] + 4.5;
    const R = rndf(77), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    const run = (side, x1, z1, x2, z2, rotY) => { const f = fenceSides[side]; let bi = 0, pi = 0; const len = Math.hypot(x2 - x1, z2 - z1), cnt = Math.max(2, Math.floor(len / 0.5)); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      for (let i = 0; i < cnt && bi < 200; i++) { const t = (i + 0.5) / cnt, h = 5.2 + R() * 0.3; p3.set(lerp(x1, x2, t), h / 2, lerp(z1, z2, t)); if (gateGap(side, p3.z)) continue; s3.set(1, h, 1); m4.compose(p3, q, s3); f.boards.setMatrixAt(bi++, m4); }
      const pc = Math.max(2, Math.ceil(len / 8) + 1); for (let i = 0; i < pc && pi < 20; i++) { const t = i / (pc - 1); p3.set(lerp(x1, x2, t), 3.2, lerp(z1, z2, t)); if (gateGap(side, p3.z)) continue; s3.set(1, 1, 1); m4.compose(p3, q, s3); f.posts.setMatrixAt(pi++, m4); }
      f.boards.count = bi; f.posts.count = pi; f.boards.instanceMatrix.needsUpdate = true; f.posts.instanceMatrix.needsUpdate = true; };
    run(0, frontX, -LD / 2 - 0.6, W / 2 + 0.6, -LD / 2 - 0.6, 0); run(1, frontX, LD / 2 + 0.6, W / 2 + 0.6, LD / 2 + 0.6, 0); run(2, W / 2 + 0.6, -LD / 2 - 0.6, W / 2 + 0.6, LD / 2 + 0.6, Math.PI / 2); run(3, frontX, -LD / 2 - 0.6, frontX, LD / 2 + 0.6, Math.PI / 2);
    const m4r = m4, q2 = q, p3r = p3, s3r = s3;
    // rails
    [[0, -LD / 2 - 0.6], [1, LD / 2 + 0.6]].forEach(([idx, z]) => { [1.4, 4.2].forEach((y, k) => { p3.set((frontX + W / 2 + 0.6) / 2, y, z - 0.08 * (idx ? -1 : 1)); q.identity(); s3.set(W / 2 + 0.6 - frontX, 1, 1); m4.compose(p3, q, s3); fenceRails[idx].setMatrixAt(k, m4); }); fenceRails[idx].count = 2; fenceRails[idx].instanceMatrix.needsUpdate = true; });
    buildHouse(W, D);
    // plants
    const back = -D / 2 + 2.6 * sc;
    Object.keys(PP3).forEach((k) => { const o = plants[k]; o.position.set(-W / 2 + PP3[k] * W, 0, back); o.scale.setScalar(sc * (k === 'Japanese maple' ? 1.05 : 0.95)); });
    // slabs & shrubs
    const sp = [[0.42, 0.88], [0.52, 0.8], [0.62, 0.72], [0.72, 0.64], [0.82, 0.56], [0.9, 0.46]];
    slabG.children.forEach((s, i) => { s.position.set(-W / 2 + sp[i][0] * W, 0.14, -D / 2 + sp[i][1] * D); s.rotation.y = -0.4; s.scale.setScalar(sc); });
    const sh = [[0.06, 0.88], [0.12, 0.95], [0.94, 0.9], [0.5, 0.95], [0.95, 0.4], [0.07, 0.3], [0.45, 0.1]];
    shrubG.children.forEach((s, i) => { s.position.set(-W / 2 + sh[i][0] * W, 0.8 * sc, -D / 2 + sh[i][1] * D); s.scale.setScalar(sc); });
    // string lights around the yard
    lightsG.clear(); bulbs.length = 0; glowSprites.length = 0;
    const pathPts = []; const lx = W / 2 - 0.4, lz = D / 2 - 0.4; const per = [[-lx, -lz], [lx, -lz], [lx, lz], [-lx, lz]];
    for (let e = 0; e < 3; e++) { const a = per[e], b = per[e + 1]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]), cnt = Math.max(3, Math.floor(len / 3)); for (let i = 0; i <= cnt; i++) { const t = i / cnt; pathPts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.sin(t * Math.PI * cnt) ]); } }
    const wp = []; pathPts.forEach((p, i) => { const y = 5.9 - Math.abs(Math.sin((i % 1) * 0)) * 0 + 0; wp.push(new THREE.Vector3(p[0], 5.9 - 0.5 * Math.abs(p[2]), p[1])); });
    pathPts.forEach((p, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), bulbMat); b.position.set(p[0], 5.7 - 0.45 * Math.abs(p[2]), p[1]); lightsG.add(b); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color: '#ffc864', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(1.9, 1.9, 1); s.position.copy(b.position); lightsG.add(s); glowSprites.push(s); });
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pathPts.map((p) => new THREE.Vector3(p[0], 5.75 - 0.45 * Math.abs(p[2]) + 0.15, p[1])));
    lightsG.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#1b1b1b' })));
    // sun shadow frustum
    const ext = Math.max(W, LD) * 0.8 + 22; const c = sun.shadow.camera; c.left = -ext; c.right = ext; c.top = ext; c.bottom = -ext; c.near = 1; c.far = 340; c.updateProjectionMatrix();
    // dim lines
    const hy = D / 2 + 3.2, vx = W / 2 + 3.2;
    const put = (m, x, z, len, rot) => { m.position.set(x, 0.2, z); m.rotation.y = rot; m.scale.set(len, 1, 1); };
    put(dimMeshes.h, 0, hy, W, 0); put(dimMeshes.ha, -W / 2, hy, 3, Math.PI / 2); put(dimMeshes.hb, W / 2, hy, 3, Math.PI / 2);
    put(dimMeshes.v, vx, 0, D, Math.PI / 2); put(dimMeshes.va, vx, -D / 2, 3, 0); put(dimMeshes.vb, vx, D / 2, 3, 0);
    if (!userMoved && !keepCam) frameCamera(false);
    place(S);
  };
  const PP3 = { Hydrangea: 0.3, Lavender: 0.48, Grasses: 0.66, 'Japanese maple': 0.86 };

  // ---------- camera ----------
  const sph = new THREE.Spherical(), tgt = new THREE.Vector3();
  const frameDist = () => (Math.max(cur.w, cur.d * 0.75) * 1.05 + 20) * (camera.aspect < 1.2 ? Math.min(1.6, 1.2 / camera.aspect) : 1);
  const camTween = { on: false };
  const setCam = (az, pol, dist, animate = true, dur = 900, tx = 0) => {
    const target = new THREE.Vector3(tx, 1.5, 0);
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const to = { r: dist, p: pol, t: az };
    camTween.on = !!animate && !reduce; camTween.t0 = performance.now(); camTween.dur = dur;
    camTween.from = { r: from.radius, p: from.phi, t: from.theta, tg: controls.target.clone() }; camTween.to = to; camTween.tg = target;
    if (!camTween.on) applyCam(1);
    dirty = true;
  };
  const applyCam = (k) => { const f = camTween.from, t = camTween.to; const r = lerp(f.r, t.r, k), p = lerp(f.p, t.p, k); let dth = t.t - f.t; while (dth > Math.PI) dth -= Math.PI * 2; while (dth < -Math.PI) dth += Math.PI * 2; const th = f.t + dth * k; controls.target.lerpVectors(f.tg, camTween.tg, k); sph.set(r, p, th); camera.position.setFromSpherical(sph).add(controls.target); controls.update(); };
  const PRES = { top: [0.55, 0.12, 2.0], patio: [1.0, 0.98, 1.12], garden: [-0.3, 0.9, 1.15], view: [0.62, 0.88, 1.7], street: [-1.5708, 1.2, 1.25, -24] };
  function frameCamera(animate) { const k = PRES[currentPreset] || PRES.view; setCam(k[0], k[1], frameDist() * k[2], animate, 900, k[3] || 0); }
  let currentPreset = 'view';
  const stepCam = (n) => { if (userMoved) return; const map = { 0: 'view', 1: 'view', 2: 'view', 3: 'patio', 4: 'view', 5: 'garden', 6: 'view' }; currentPreset = map[n] || 'view'; frameCamera(true); controls.autoRotate = n === 4 && !reduce; };
  let userMoved = false;
  controls.addEventListener('start', () => { userMoved = true; controls.autoRotate = false; camTween.on = false; });

  // ---------- sun ----------
  const mixC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  function applySun(S, force) {
    const s = S.sun; if (!force && s === lastSun) return; lastSun = s;
    const t = (s - 50) / 50, a = Math.abs(t), night = Math.max(0, t);
    const elev = (62 - 54 * Math.pow(a, 1.15)) * Math.PI / 180, az = (t * 66) * Math.PI / 180;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(elev) * -1, Math.sin(elev), Math.cos(az) * Math.cos(elev) * 0.9 + 0.4).normalize();
    sun.position.copy(dir).multiplyScalar(160); sun.target.position.set(0, 0, 0);
    sun.intensity = lerp(2.9, 1.5, a * a) * (night > 0.7 ? 1 - (night - 0.7) * 2.2 : 1);
    sun.color.copy(mixC('#fff3df', t < 0 ? '#ffd9a0' : '#ff9a52', a));
    hemi.intensity = lerp(0.75, 0.3, a * a); hemi.color.copy(mixC('#cfe3ff', t < 0 ? '#ffe2c0' : '#7d86c8', a));
    skyU.top.value.copy(mixC('#4f93e0', t < 0 ? '#8fb8e8' : '#26356a', a)); skyU.hor.value.copy(mixC('#d6eaff', t < 0 ? '#ffd9a8' : '#ff9a5a', a));
    skyU.sunDir.value.copy(dir); skyU.sunCol.value.copy(sun.color);
    scene.fog.color.copy(skyU.hor.value); renderer.toneMappingExposure = lerp(1.0, 0.82, a * a);
    api.night = night; glassMat.emissiveIntensity = 0.05 + night * 1.6;
    hooks.sun.forEach((h) => h(t, night, dir));
    envDirty = true; dirty = true;
  }
  let envDirty = true;
  const updateEnv = (now) => { if (!envDirty || now - envT < 260) return; envT = now; envDirty = false; const rt = pmrem.fromScene(skyScene, 0, 1, 900); if (scene.environment && scene.environment.dispose) {} scene.environment = rt.texture; scene.environmentIntensity = 0.55; };

  // ---------- update from planner state ----------
  let prev = {}, dirty = true;
  const diff = (S) => ({ size: S.w + 'x' + S.d, mat: S.mat, style: S.style, feats: S.feats.join(','), plants: S.plants.join(','), pos: JSON.stringify([S.pos, S.rot, S.scl]) });
  function update() {
    const S = S0(); const d = diff(S);
    if (d.size !== prev.size) rebuildYard(S);
    if (d.mat !== prev.mat || !prev.mat) { const m = surf({ Pavers: 'pavers', 'Natural stone': 'stone', 'Wood decking': 'wood', Gravel: 'gravel' }[S.mat]); patioMat.map = rep(m.map, 14 / m.tile[0], 10 / m.tile[1]); patioMat.bumpMap = rep(m.bump, 14 / m.tile[0], 10 / m.tile[1]); patioMat.bumpScale = 1.4; patioMat.needsUpdate = true; patio.scale.y = S.mat === 'Wood decking' ? 1.6 : 1; patio.position.y = S.mat === 'Wood decking' ? 0.2 : 0.12; }
    if (d.feats !== prev.feats || d.pos !== prev.pos || d.size !== prev.size) place(S);
    ['patio', 'pergola', 'dining'].forEach((f) => { const on = S.feats.indexOf(f) > -1; if (parts[f].visible !== on) { parts[f].visible = on; } });
    groups.set.visible = ['patio', 'pergola', 'dining'].some((f) => S.feats.indexOf(f) > -1);
    groups.firepit.visible = S.feats.indexOf('firepit') > -1; groups.pond.visible = S.feats.indexOf('pond') > -1;
    fenceGroup.visible = S.feats.indexOf('fence') > -1;
    Object.keys(plants).forEach((k) => { plants[k].visible = S.plants.indexOf(k) > -1; });
    slabG.visible = S.style === 'Modern'; shrubG.visible = S.style === 'Garden'; lightsG.visible = S.style === 'Cozy';
    applySun(S, d.size !== prev.size && false);
    hooks.update.forEach((h) => h(S, d.size !== prev.size));
    prev = d; dirty = true;
    const names = [S.style, ...S.feats]; cvs.setAttribute('aria-label', `Interactive 3D view of your backyard, ${S.w} by ${S.d + 30} feet. ${names.filter(Boolean).join(', ')}. Drag to look around. Press Enter to choose an item, then use the arrow keys to move it.`);
  }
  const clock = new THREE.Clock();
  const fadeFence = () => {
    if (!fenceGroup.visible) return;
    const cx = camera.position.x, cz = camera.position.z, l = Math.hypot(cx, cz) || 1, elev = Math.atan2(camera.position.y, l);
    fenceSides.forEach((f) => {
      const facing = (f.n.x * cx + f.n.z * cz) / l, tgt = (facing > 0.35 && elev < 0.5) ? 0.4 : 1; if (f.h === undefined) f.h = 1;
      if (Math.abs(f.h - tgt) > 0.005) { f.h += (tgt - f.h) * 0.2; f.boards.scale.y = f.h; f.posts.scale.y = f.h; dirty = true; }
    });
    fenceRails[0].visible = fenceSides[0].h === undefined || fenceSides[0].h > 0.95; fenceRails[1].visible = fenceSides[1].h === undefined || fenceSides[1].h > 0.95;
  };

  // ---------- picking and dragging ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const setNdc = (e) => { const r = cvs.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); };
  const pickGroup = () => {
    const objs = []; ['set', 'firepit', 'pond'].forEach((k) => { if (groups[k].visible) objs.push(groups[k]); });
    const h = ray.intersectObjects(objs, true); if (!h.length) return null; let o = h[0].object; while (o && !o.userData.grp) o = o.parent; return o ? o.userData.grp : null;
  };
  const showRing = (k) => { if (!k) { ring.visible = false; return; } const s = sizeFor(k); ring.visible = true; ring.position.set(groups[k].position.x, 0.1, groups[k].position.z); const r = Math.max(s[0], s[1]) * sc * 1.05; ring.scale.set(r * (k === 'set' ? 1.0 : 1), r * (k === 'set' ? 0.75 : 1), 1); dirty = true; };
  const overlaps = (k, x, z) => ['set', 'firepit', 'pond'].some((o) => { if (o === k || !groups[o].visible) return false; const dx = x - groups[o].position.x, dz = z - groups[o].position.z; return Math.hypot(dx, dz) < (sizeFor(k)[2] + sizeFor(o)[2]) * sc * 0.8; });
  const commitPos = (k, x, z) => { const S = S0(); api.setPos(k, (x + S.w / 2) / S.w, (z + (S.d + 30) / 2) / (S.d + 30)); };
  const moveGroup = (k, x, z) => { const S = S0(); const c = clampPos(k, Math.round(x), Math.round(z), S.w, S.d + 30); if (overlaps(k, c[0], c[1])) return false; groups[k].position.set(c[0], groups[k].position.y, c[1]); commitPos(k, c[0], c[1]); place(S); prev.pos = JSON.stringify([S.pos, S.rot, S.scl]); showRing(k); dirty = true; return true; };
  let drag = null;
  cvs.addEventListener('pointerdown', (e) => {
    if (ctx.blockDrag || art.dataset.drag !== '1' || e.button !== 0) return;
    setNdc(e); const k = pickGroup(); if (!k) return;
    ray.ray.intersectPlane(plane, hit); drag = { k, ox: groups[k].position.x - hit.x, oz: groups[k].position.z - hit.z }; selected = k; if (ctx.onSelect) ctx.onSelect(k); controls.enabled = false; try { cvs.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointer */ } cvs.style.cursor = 'grabbing'; groups[k].position.y = 0.25; api.hinted(); showRing(k);
  });
  cvs.addEventListener('pointermove', (e) => {
    setNdc(e);
    if (drag) { if (ray.ray.intersectPlane(plane, hit)) { const k = drag.k; moveGroup(k, hit.x + drag.ox, hit.z + drag.oz); groups[k].position.y = 0.25; } return; }
    if (art.dataset.drag === '1') { const k = pickGroup(); if (k !== hovered) { hovered = k; cvs.style.cursor = k ? 'grab' : ''; showRing(k || selected); } }
  });
  const endDrag = (e) => { if (!drag) return; groups[drag.k].position.y = 0; drag = null; controls.enabled = true; cvs.style.cursor = ''; try { cvs.releasePointerCapture(e.pointerId); } catch (x) { /* already released */ } api.commit(); dirty = true; };
  cvs.addEventListener('pointerup', endDrag); cvs.addEventListener('pointercancel', endDrag);
  cvs.addEventListener('keydown', (e) => {
    if (art.dataset.drag !== '1') return;
    const avail = ['set', 'firepit', 'pond'].filter((k) => groups[k].visible);
    if (!avail.length) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selected = avail[(avail.indexOf(selected) + 1) % avail.length]; showRing(selected); if (ctx.onSelect) ctx.onSelect(selected); api.say({ set: 'Patio group selected', firepit: 'Fire pit selected', pond: 'Garden pond selected' }[selected] + '. Use the arrow keys to move it.'); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !selected || !groups[selected].visible) return;
    e.preventDefault(); const p = groups[selected].position; if (moveGroup(selected, p.x + d[0], p.z + d[1])) api.commit();
  });

  // ---------- resize, loop ----------
  const resize = () => { const w = host.clientWidth || 600, h = host.clientHeight || 450; renderer.setSize(w, h, false); cvs.style.width = '100%'; cvs.style.height = '100%'; camera.aspect = w / h; camera.fov = w / h < 1 ? 52 : 40; camera.updateProjectionMatrix(); dirty = true; };
  new ResizeObserver(resize).observe(host); resize();
  let visible = true, tabVis = !document.hidden, running = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) kick(); }, { threshold: 0.01 }).observe(host);
  document.addEventListener('visibilitychange', () => { tabVis = !document.hidden; if (tabVis) kick(); });
  const proj = new THREE.Vector3();
  const label = (el, x, y, z, txt) => { proj.set(x, y, z).project(camera); const r = host.getBoundingClientRect(); el.style.transform = `translate(${((proj.x + 1) / 2) * r.width}px, ${((1 - proj.y) / 2) * r.height}px) translate(-50%,-50%)`; el.textContent = txt; el.style.opacity = proj.z < 1 ? '1' : '0'; };
  // automatic quality: if frames stay slow, step the picture down so the planner stays usable
  let lastT = 0, slowAcc = 0, qLevel = 0;
  const degrade = (lv) => {
    if (lv === 1) { renderer.setPixelRatio(1); resize(); }
    if (lv === 2) { if (sun.shadow.map) sun.shadow.map.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(1024, 1024); bladeFactor = 0.5; blades.count = Math.max(1500, Math.floor(blades.count * 0.5)); }
    if (lv === 3) { ctx.fxOff = true; sun.castShadow = false; }
    dirty = true;
  };
  function frame() {
    running = false; if (!visible || !tabVis) { lastT = 0; return; }
    { const nowT = performance.now(); if (lastT) { const gap = nowT - lastT; if (gap < 400) { slowAcc = gap > 45 ? slowAcc + gap : Math.max(0, slowAcc - gap * 0.6); if (slowAcc > 3000 && qLevel < 3) { qLevel++; slowAcc = 0; degrade(qLevel); } } } lastT = nowT; }
    const now = performance.now(), dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (camTween.on) { const k = Math.min(1, (now - camTween.t0) / camTween.dur), e = 1 - Math.pow(1 - k, 3); applyCam(e); if (k >= 1) camTween.on = false; dirty = true; }
    controls.update();
    const animated = !reduce;
    if (animated) {
      tUni.value = t;
      const S = S0(), night = api.night || 0;
      if (groups.firepit.visible) {
        const f = fire.userData.flame, L = f.R; for (let i = 0; i < f.N; i++) { f.age[i] += dt * (0.7 + (i % 5) * 0.12); if (f.age[i] > 1) { f.age[i] = 0; const a = L() * 6.28, r = L() * 1.1; f.pos[i * 3] = Math.cos(a) * r; f.pos[i * 3 + 1] = 0.9; f.pos[i * 3 + 2] = Math.sin(a) * r; f.vel[i * 3] = (L() - 0.5) * 0.5; f.vel[i * 3 + 1] = 2.6 + L() * 2.4; f.vel[i * 3 + 2] = (L() - 0.5) * 0.5; } f.pos[i * 3] += f.vel[i * 3] * dt; f.pos[i * 3 + 1] += f.vel[i * 3 + 1] * dt; f.pos[i * 3 + 2] += f.vel[i * 3 + 2] * dt; const a = f.age[i], b = Math.max(0, 1 - a) ; f.colr[i * 3] = b * 1.0; f.colr[i * 3 + 1] = b * b * 0.55; f.colr[i * 3 + 2] = b * b * b * 0.18; }
        f.gm.attributes.position.needsUpdate = true; f.gm.attributes.color.needsUpdate = true;
        const fl = 0.8 + Math.sin(t * 17) * 0.12 + Math.sin(t * 29) * 0.08; fireLight.visible = true; fireLight.intensity = (16 + night * 55) * fl * sc; const gp = groups.firepit.position; fireLight.position.set(gp.x, 3.2 * sc, gp.z); fire.userData.glowSprite.material.opacity = (0.18 + night * 0.45) * fl;
        fire.userData.ember.material.emissiveIntensity = 1.2 + fl * 0.8;
      } else fireLight.visible = false;
      if (groups.pond.visible) { waterBump.offset.set(t * 0.012, t * 0.017); pond.userData.fallTex.offset.y = -t * 0.9; }
      Object.keys(plants).forEach((k) => { const p = plants[k]; if (!p.visible) return; const sway = Math.sin(t * 1.3 + p.position.x) * (k === 'Japanese maple' ? 0.012 : 0.04); p.rotation.z = sway; p.rotation.x = Math.cos(t * 1.1 + p.position.x) * 0.5 * sway; });
      if (lightsG.visible) { const tw = 0.8 + Math.sin(t * 2.2) * 0.12; glowSprites.forEach((s, i) => { s.material.opacity = (0.55 + night * 0.45) * (0.85 + 0.15 * Math.sin(t * 2 + i)); }); }
      dirty = true;
    } else {
      const gp = groups.firepit.position; fireLight.visible = groups.firepit.visible; fireLight.intensity = (16 + (api.night || 0) * 55) * 0.8 * sc; fireLight.position.set(gp.x, 3.2 * sc, gp.z);
    }
    hooks.frame.forEach((h) => h(t, dt, api.night || 0, animated));
    updateEnv(now);
    if (dirty || controls.autoRotate) {
      fadeFence();
      if (controls.autoRotate) controls.update();
      if (renderOverride) renderOverride(); else renderer.render(scene, camera);
      if (art.dataset.mode === 'blue' && cur.w > 0) {
        const hy = cur.d / 2 + 3.2, vx = cur.w / 2 + 3.2; label(dimH, 0, 0.2, hy + 1.2, `${cur.w} ft`); label(dimV, vx + 1.2, 0.2, 0, `${cur.d} ft`); dimLines.visible = true; dimH.style.display = dimV.style.display = '';
      } else { dimLines.visible = false; dimH.style.display = dimV.style.display = 'none'; }
      dirty = animated ? true : false;
    }
    kick();
  }
  function kick() { if (!running && visible && tabVis) { running = true; requestAnimationFrame(frame); } }
  controls.addEventListener('change', () => { dirty = true; kick(); });

  // ---------- snapshot for the PNG ----------
  function snapshot(w, h) {
    const oldSize = renderer.getSize(new THREE.Vector2()), oldPR = renderer.getPixelRatio(), oa = camera.aspect, of = camera.fov;
    const hideDim = dimLines.visible; dimLines.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = 40; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const c = mkC(w, h), c2 = c.getContext('2d');
    if (ctx.photoImg) { const im = ctx.photoImg, k = Math.max(w / im.width, h / im.height); c2.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); }
    c2.drawImage(cvs, 0, 0, w, h);
    renderer.setPixelRatio(oldPR); renderer.setSize(oldSize.x, oldSize.y, false); camera.aspect = oa; camera.fov = of; camera.updateProjectionMatrix(); dimLines.visible = hideDim; dirty = true; kick();
    return c;
  }

  const ctx = {
    THREE, scene, camera, renderer, controls, world, groups, parts, plants, hooks, api, art, host, wrap, cvs, reduce, low, T, rndf, mkC, makeTex, rep, S0,
    lawn, blades, bladeMat, ground, houseGroup, fenceGroup, fenceSides, fenceRails, lightsG, glowSprites, glassMat, hemi, sun, fireLight, fire, pond, waterMat, patioMat, patio, pergola, dining,
    sky, edging, yardExtras: null, photoImg: null,
    edgeMat, woodMat, woodDark, chairMat, cushionMat, box, skyMat, skyU, slabG, shrubG, plantG, ring, dimLines, dimH, dimV, bulbMat, stuccoMat, trimMat, roofMat,
    fxOff: false, locked: false, applyTouch: () => { cvs.style.touchAction = (ctx.locked || (low && !(step >= 2 && step <= 4))) ? 'pan-y' : 'none'; },
    blockDrag: false, onPreset: null, onSelect: null, fx: null, expose: (n, f) => { tools[n] = f; },
    setEx: (arr) => { ex.list.forEach((v, i) => { const r = arr[i]; if (r) v.set(r[0], r[1], r[2], r[3]); else v.set(0, 0, 0, 0); }); },
    mark: () => { dirty = true; kick(); },
    refreshSun: () => applySun(S0(), true),
    getSc: () => sc, getCur: () => cur, getSelected: () => selected, setSelected: (k) => { selected = k; }, getStep: () => step, getPrev: () => prev,
    sizeFor, clampPos, worldPos, place, showRing, overlaps, moveGroup, commitPos, setNdc, ray, plane, hit, pickGroup, mix: mixC,
    setRenderOverride: (f) => { renderOverride = f; dirty = true; kick(); },
    setCam, frameDist, PRES, stepCam, frameCamera, setUserMoved: (v) => { userMoved = v; }, getUserMoved: () => userMoved, label,
    isDragging: () => !!drag, setDirty: () => { dirty = true; kick(); }, rebuildYard, buildHouse, updateNow: () => update(),
  };
  const loadExtra = (name) => import(name).then((m) => m.attach(ctx)).catch((e) => console.warn('3D extras unavailable', name, e));

  const view = {
    update() { update(); kick(); },
    setStep(n) { step = n; ctx.applyTouch(); stepCam(n); dirty = true; if (n !== 2 && n !== 3 && n !== 4) { ring.visible = false; } kick(); },
    preset(name) { if (ctx.onPreset && ctx.onPreset(name)) { kick(); return; } userMoved = false; currentPreset = name; frameCamera(true); controls.autoRotate = false; userMoved = true; kick(); },
    snapshot,
    destroy() { renderer.dispose(); wrap.remove(); },
  };
  update(); applySun(S0(), true); stepCam(0); ctx.applyTouch(); kick();
  view.ctx = ctx; view.tools = tools; view.extras = Promise.all([loadExtra('./planner3d-fx.js'), loadExtra('./planner3d-tools.js'), loadExtra('./planner3d-photo.js'), loadExtra('./planner3d-audio.js'), loadExtra('./planner3d-options.js'), loadExtra('./planner3d-hood.js')]);
  return view;
}
