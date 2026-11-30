// Design options for the 3D planner: visual variants of each feature, plus realistic thumbnails drawn by the 3D engine itself.
export function attach(c) {
  const { THREE, groups, parts, hooks, T, rndf, S0, mark, scene, renderer, api } = c;
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const box = c.box;
  const DEFAULT = { patio: 'Rectangular', pergola: 'Classic', dining: 'Table for six', firepit: 'Stone ring', pond: 'Natural', wall: 'Natural stone', planters: 'Corten steel', path: 'Flagstone' };
  const opt = (S, f) => (S.opts && S.opts[f]) || DEFAULT[f];

  // ---------- textures for the new finishes ----------
  const tile = (key, w, h, draw) => c.makeTex(key, w, h, draw);
  const blockTex = tile('opt-block', 256, 128, (x, w, h) => { const R = rndf(81); x.fillStyle = '#7d7a74'; x.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let k = -1; k < 3; k++) { const L = 150 + R() * 40; x.fillStyle = `rgb(${L},${L - 2},${L - 6})`; x.fillRect(k * 128 + (r ? 64 : 0) + 2, r * 64 + 2, 124, 60); } });
  const boardTex = tile('opt-board', 256, 256, (x, w, h) => { const R = rndf(82); x.fillStyle = '#a7a39b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const L = 148 + R() * 26; x.fillStyle = `rgb(${L},${L - 3},${L - 8})`; x.fillRect(0, i * 32 + 1, w, 30); for (let k = 0; k < 24; k++) { x.strokeStyle = `rgba(60,55,48,${0.08 + R() * 0.12})`; x.beginPath(); x.moveTo(R() * w, i * 32 + 2); x.lineTo(R() * w, i * 32 + 30); x.stroke(); } } });
  const paverTex = tile('opt-pav', 256, 128, (x, w, h) => { const R = rndf(83); x.fillStyle = '#a99877'; x.fillRect(0, 0, w, h); for (let r = 0; r < 2; r++) for (let k = -1; k < 3; k++) { x.fillStyle = `hsl(${30 + R() * 8},${22 + R() * 10}%,${60 + R() * 12}%)`; x.fillRect(k * 128 + (r ? 64 : 0) + 3, r * 64 + 3, 122, 58); } });
  const gravelTex = tile('opt-grav', 256, 256, (x, w, h) => { const R = rndf(84); x.fillStyle = '#cdc6b6'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const L = 120 + R() * 120, r = 1.5 + R() * 4; x.fillStyle = `rgb(${L},${L - 4},${L - 12})`; x.beginPath(); x.ellipse(R() * w, R() * h, r, r * 0.8, R() * 3, 0, 7); x.fill(); } });
  const woodLight = c.rep(T.wood(), 2, 1);
  const stone = M({ map: c.rep(T.stoneGrey(), 2, 2), roughness: 0.95 });
  const wallMats = { 'Natural stone': null, Block: M({ map: c.rep(blockTex, 7, 1.5), roughness: 0.95 }), 'Board-formed': M({ map: c.rep(boardTex, 5, 1), roughness: 0.9 }) };
  const planterMats = { 'Corten steel': null, Cedar: M({ map: woodLight, color: '#c79a62', roughness: 0.75 }), Stone: stone };
  const pathMats = { Flagstone: null, Pavers: M({ map: c.rep(paverTex, 1.2, 1), roughness: 0.9 }), Gravel: M({ map: c.rep(gravelTex, 1, 1), roughness: 1 }) };

  // ---------- patio shapes ----------
  const patioBox = c.patio.geometry, geoCache = {};
  const patioGeo = (shape) => {
    if (shape === 'Rectangular') return patioBox;
    if (geoCache[shape]) return geoCache[shape];
    const sh = new THREE.Shape();
    if (shape === 'L-shaped') { sh.moveTo(-7, -5); sh.lineTo(7, -5); sh.lineTo(7, 0.5); sh.lineTo(0, 0.5); sh.lineTo(0, 5); sh.lineTo(-7, 5); sh.closePath(); }
    else { sh.moveTo(-7, -5); sh.lineTo(2.5, -5); sh.bezierCurveTo(10.5, -5, 10.5, 5, 2.5, 5); sh.lineTo(-7, 5); sh.closePath(); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false, curveSegments: 24 });
    g.rotateX(-Math.PI / 2); g.translate(0, -0.175, 0);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 7) / 14, (p.getZ(i) + 5) / 10);
    return (geoCache[shape] = g);
  };

  // ---------- pergola variants ----------
  const dark = M({ color: '#2f3236', roughness: 0.5, metalness: 0.45 });
  const mkSlatted = () => {
    const g = new THREE.Group();
    [[-6.6, -4.6], [6.6, -4.6], [-6.6, 4.6], [6.6, 4.6]].forEach(([x, z]) => box(0.55, 8.6, 0.55, dark, x, 4.3, z, g));
    box(14.4, 0.5, 0.5, dark, 0, 8.5, -4.6, g); box(14.4, 0.5, 0.5, dark, 0, 8.5, 4.6, g);
    for (let i = 0; i < 21; i++) box(0.34, 0.24, 10.8, dark, -6.6 + i * 0.66, 8.85, 0, g);
    for (let i = 0; i < 12; i++) box(0.14, 6.2, 0.34, c.woodMat, -6.7, 3.4, -4.5 + i * 0.82, g);
    return g;
  };
  const mkVine = () => {
    const g = new THREE.Group(); const leaf = M({ color: '#3f8a26', roughness: 0.95 }), flower = M({ color: '#f7f2e4', roughness: 0.9 }); const R = rndf(91);
    [-5, 0, 5].forEach((x) => {
      const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; pts.push(new THREE.Vector3(x, Math.sin(a) * 8.2, -Math.cos(a) * 4.8)); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.2, 8), c.woodDark); tube.castShadow = true; g.add(tube);
      for (let k = 0; k < 22; k++) { const p = pts[Math.floor(R() * pts.length)]; const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + R() * 0.45, 1), leaf); s.position.set(p.x + (R() - 0.5) * 0.7, p.y + (R() - 0.5) * 0.5, p.z + (R() - 0.5) * 0.7); s.scale.y = 0.8; s.castShadow = true; g.add(s); if (k % 4 === 0) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), flower); f.position.set(s.position.x, s.position.y + 0.25, s.position.z + 0.2); g.add(f); } }
    });
    [-3.2, 3.2].forEach((z) => box(10.6, 0.34, 0.34, c.woodDark, 0, 7.4, z * 0.0 + z * 0.5, g)); box(10.6, 0.34, 0.34, c.woodDark, 0, 8.2, 0, g);
    return g;
  };
  // ---------- dining variants ----------
  const chair = (parent, x, z, ry) => { const g = new THREE.Group(); box(1.5, 0.18, 1.5, c.chairMat, 0, 1.55, 0, g); box(1.4, 0.12, 1.4, c.cushionMat, 0, 1.7, 0, g); box(1.5, 1.7, 0.16, c.chairMat, 0, 2.5, -0.7, g); [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([a, b]) => box(0.14, 1.5, 0.14, c.chairMat, a, 0.75, b, g)); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g); };
  const vase = (parent, y) => { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.7, 14), M({ color: '#b9532f', roughness: 0.8 })); v.position.set(0, y, 0); parent.add(v); const fm = M({ color: '#f6f1e2', roughness: 1 }); for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fm); f.position.set(Math.cos(i) * 0.3, y + 0.45 + Math.sin(i * 2) * 0.12, Math.sin(i) * 0.3); parent.add(f); } };
  const mkRound = () => {
    const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.18, 40), c.woodMat); top.position.y = 2.6; top.castShadow = top.receiveShadow = true; g.add(top);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.7, 2.5, 14), c.woodDark); ped.position.y = 1.25; ped.castShadow = true; g.add(ped);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; chair(g, Math.sin(a) * 3.6, Math.cos(a) * 3.6, a + Math.PI); }
    vase(g, 3.05); return g;
  };
  const mkLong = () => {
    const g = new THREE.Group(); box(9.8, 0.18, 3.2, c.woodMat, 0, 2.6, 0, g); [[-4.5, -1.3], [4.5, -1.3], [-4.5, 1.3], [4.5, 1.3]].forEach(([x, z]) => box(0.22, 2.5, 0.22, c.woodDark, x, 1.25, z, g));
    [-3.6, -1.2, 1.2, 3.6].forEach((x) => { chair(g, x, -2.5, 0); chair(g, x, 2.5, Math.PI); });
    for (let i = 0; i < 3; i++) { const v = new THREE.Group(); v.position.x = -3 + i * 3; vase(v, 3.05); g.add(v); } return g;
  };
  // ---------- fire pit variants ----------
  const fire = groups.firepit, concrete = M({ color: '#8c8a85', roughness: 0.9 });
  const mkFireTable = () => { const g = new THREE.Group(); box(5.4, 1.7, 5.4, concrete, 0, 0.85, 0, g); box(4.6, 0.1, 4.6, M({ color: '#1b1b1b', roughness: 0.4 }), 0, 1.72, 0, g); box(4.2, 0.12, 0.7, M({ color: '#2a0c04', emissive: '#ff5a14', emissiveIntensity: 1.3 }), 0, 1.78, 0, g); box(4.2, 0.12, 0.7, M({ color: '#2a0c04', emissive: '#ff5a14', emissiveIntensity: 1.3 }), 0, 1.78, 1.1, g); return g; };
  const mkSeatWall = () => { const g = new THREE.Group(); const sm = M({ map: c.rep(T.stoneGrey(), 1, 1), roughness: 0.95 }); for (let i = 0; i <= 15; i++) { const a = Math.PI * (1.08 + (i / 15) * 0.84); const m = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.2), sm); m.position.set(Math.cos(a) * 5.4, 0.85, Math.sin(a) * 5.4); m.rotation.y = -a + Math.PI / 2; m.castShadow = m.receiveShadow = true; g.add(m); const cap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.2, 1.4), concrete); cap.position.set(m.position.x, 1.8, m.position.z); cap.rotation.y = m.rotation.y; cap.castShadow = true; g.add(cap); } return g; };
  const fireKids = () => { const ring = [], core = [], chairs = []; fire.children.forEach((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry') ring.push(o); else if (o.isMesh && (o.geometry.type === 'CylinderGeometry' || o.geometry.type === 'CircleGeometry')) core.push(o); else if (o.isGroup && !o.userData.opt) chairs.push(o); }); const pts = fire.children.find((o) => o.isPoints), spr = fire.children.find((o) => o.isSprite); return { ring, core, chairs, pts, spr }; };
  // ---------- pond variants ----------
  const natural = new THREE.Group(); natural.name = 'natural';
  groups.pond.children.slice().forEach((o) => natural.add(o)); groups.pond.add(natural);
  const stoneEdge = M({ map: c.rep(T.stoneGrey(), 2, 1), roughness: 0.95 });
  const mkFormal = () => { const g = new THREE.Group(); box(10.8, 0.5, 6.2, M({ color: '#14232b', roughness: 1 }), 0, 0.25, 0, g, false); const w = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.0), c.waterMat); w.rotation.x = -Math.PI / 2; w.position.y = 0.55; w.receiveShadow = true; g.add(w); [[0, -2.8, 11.6, 1.0], [0, 2.8, 11.6, 1.0], [-5.6, 0, 1.0, 6.6], [5.6, 0, 1.0, 6.6]].forEach(([x, z, wd, dp]) => { const m = box(wd, 0.7, dp, stoneEdge, x, 0.45, z, g); m.material = stoneEdge; }); box(11.6, 0.2, 1.2, c.edgeMat, 0, 0.88, -2.8, g); box(11.6, 0.2, 1.2, c.edgeMat, 0, 0.88, 2.8, g); box(1.2, 0.2, 6.8, c.edgeMat, -5.6, 0.88, 0, g); box(1.2, 0.2, 6.8, c.edgeMat, 5.6, 0.88, 0, g); for (let i = 0; i < 3; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.4, 8), M({ color: '#eaf6ff', transparent: true, opacity: 0.55, roughness: 0.2 })); j.position.set(-2.4 + i * 2.4, 1.2, -2.8); j.rotation.x = 0.5; g.add(j); } return g; };
  const mkBowl = () => { const g = new THREE.Group(); const sm = M({ map: c.rep(T.stoneGrey(), 1, 1), roughness: 0.95 }); const o = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.2, 1.7, 40, 1, true), sm); o.position.y = 0.85; o.castShadow = o.receiveShadow = true; g.add(o); const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 40), sm); base.position.y = 0.1; g.add(base); const rim = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.22, 10, 48), sm); rim.rotation.x = Math.PI / 2; rim.position.y = 1.7; rim.castShadow = true; g.add(rim); const w = new THREE.Mesh(new THREE.CircleGeometry(2.45, 40), c.waterMat); w.rotation.x = -Math.PI / 2; w.position.y = 1.45; g.add(w); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.4, 10), sm); post.position.y = 2.0; g.add(post); const jet = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 10, 1, true), M({ color: '#eaf6ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide })); jet.position.y = 3.1; jet.rotation.x = Math.PI; g.add(jet); return g; };

  // ---------- put the variants into the scene ----------
  const pergolaV = { Classic: parts.pergola, Slatted: mkSlatted(), 'Vine arbor': mkVine() };
  const diningV = { 'Table for six': parts.dining, 'Round table for four': mkRound(), 'Long table for eight': mkLong() };
  const fireV = { table: mkFireTable(), wall: mkSeatWall() }; fireV.table.userData.opt = 1; fireV.wall.userData.opt = 1;
  const pondV = { Natural: natural, 'Formal pool': mkFormal(), 'Water bowl': mkBowl() };
  Object.entries(pergolaV).forEach(([k, g]) => { if (g !== parts.pergola) { g.visible = false; groups.set.add(g); } });
  Object.entries(diningV).forEach(([k, g]) => { if (g !== parts.dining) { g.visible = false; groups.set.add(g); } });
  Object.values(fireV).forEach((g) => { g.visible = false; fire.add(g); });
  Object.entries(pondV).forEach(([k, g]) => { if (g !== natural) { g.visible = false; groups.pond.add(g); } });

  const applyFire = (fg, kind, kids) => {
    const k = kids;
    k.ring.forEach((o) => { o.visible = kind === 'Stone ring' || kind === 'Seat wall'; });
    k.core.forEach((o) => { o.visible = kind !== 'Fire table'; });
    k.chairs.forEach((o) => { o.visible = kind !== 'Seat wall'; });
    if (k.pts) k.pts.position.y = kind === 'Fire table' ? 0.95 : 0;
    if (k.spr) k.spr.position.y = kind === 'Fire table' ? 3.1 : 2.2;
  };
  let lastSig = '', kidsCache = null;
  const applyHeavy = (S) => {
    const o = (f) => opt(S, f);
    c.patio.geometry = patioGeo(o('patio'));
    const wall = c.yardExtras && c.yardExtras[0], plant = c.yardExtras && c.yardExtras[1], path = c.yardExtras && c.yardExtras[2];
    if (wall) wall.children.forEach((m, i) => { if (i !== 1 && m.isMesh) m.material = wallMats[o('wall')] || stoneMatOf(m, 'wall'); });
    if (plant) plant.children.forEach((g) => { const body = g.children[0]; if (body) body.material = planterMats[o('planters')] || corten; });
    if (path) path.children.forEach((m) => { if (m.isMesh && m.geometry.type === 'BoxGeometry' && Math.abs(m.position.y - 0.16) < 0.01) { const k = o('path'); m.material = pathMats[k] || origSlab; m.scale.set(k === 'Gravel' ? 1.35 : 1, k === 'Gravel' ? 0.55 : 1, k === 'Gravel' ? 1.7 : 1); } });
  };
  // remember the original materials from the first wall, planter and slab we see
  let origWall = null, corten = null, origSlab = null;
  const stoneMatOf = () => origWall;
  const remember = () => {
    const wall = c.yardExtras && c.yardExtras[0], plant = c.yardExtras && c.yardExtras[1], path = c.yardExtras && c.yardExtras[2];
    if (!origWall && wall && wall.children[0]) origWall = wall.children[0].material;
    if (!corten && plant && plant.children[0] && plant.children[0].children[0]) corten = plant.children[0].children[0].material;
    if (!origSlab && path) { const s = path.children.find((m) => m.isMesh && m.geometry.type === 'BoxGeometry' && Math.abs(m.position.y - 0.16) < 0.01); if (s) origSlab = s.material; }
  };
  hooks.frame.push(() => {
    const S = S0(); const has = (f) => S.feats.indexOf(f) > -1;
    remember();
    // visibility is re-applied every frame because the main update also sets it
    const setSet = (V, key, on) => Object.entries(V).forEach(([k, g]) => { g.visible = on && k === key; });
    setSet(pergolaV, opt(S, 'pergola'), has('pergola')); setSet(diningV, opt(S, 'dining'), has('dining'));
    setSet(pondV, opt(S, 'pond'), has('pond'));
    const fk = opt(S, 'firepit'); fireV.table.visible = fk === 'Fire table'; fireV.wall.visible = fk === 'Seat wall';
    if (!kidsCache) kidsCache = fireKids(); applyFire(fire, fk, kidsCache);
    const sig = JSON.stringify(S.opts || {}) + '|' + S.w + 'x' + S.d + '|' + (c.yardExtras ? c.yardExtras.map((g) => g.children.length).join(',') : '') + '|' + (origWall ? 1 : 0) + (corten ? 1 : 0) + (origSlab ? 1 : 0);
    if (sig !== lastSig) { lastSig = sig; applyHeavy(S); mark(); }
  });

  // ---------- thumbnails drawn by the 3D engine ----------
  const thumbs = {};
  const TW = 264, TH = 198;
  const tScene = new THREE.Scene(); tScene.background = new THREE.Color('#dce8f0');
  tScene.add(new THREE.HemisphereLight('#ffffff', '#8a7a5a', 1.15));
  const tSun = new THREE.DirectionalLight('#fff4e0', 2.4); tSun.position.set(10, 18, 12); tScene.add(tSun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), M({ color: '#6aa83c', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; tScene.add(floor);
  const holder = new THREE.Group(); tScene.add(holder);
  const tCam = new THREE.PerspectiveCamera(30, TW / TH, 0.5, 400);
  const box3 = new THREE.Box3(), ctr = new THREE.Vector3(), siz = new THREE.Vector3();
  const slab = (shape) => { const m = new THREE.Mesh(patioGeo(shape), c.patioMat); m.position.y = 0.12; return m; };
  const shoot = (obj) => {
    holder.clear(); holder.add(obj); obj.updateMatrixWorld(true); box3.setFromObject(obj); box3.getCenter(ctr); box3.getSize(siz);
    const r = Math.max(siz.x, siz.z) * 0.5 + siz.y * 0.3, d = r * 2.35 + 3;
    tCam.position.set(ctr.x + d * 0.62, ctr.y + d * 0.52 + siz.y * 0.25, ctr.z + d * 0.8); tCam.lookAt(ctr.x, ctr.y * 0.7, ctr.z);
    const c2 = document.createElement('canvas'); c2.width = TW; c2.height = TH;
    renderer.render(tScene, tCam); c2.getContext('2d').drawImage(renderer.domElement, 0, 0, TW, TH);
    return c2.toDataURL('image/jpeg', 0.86);
  };
  const sample = {
    wall: (k) => { const g = new THREE.Group(); const m = wallMats[k] || origWall || stone; box(11, 3, 1.3, m, 0, 1.5, 0, g); box(11.2, 0.22, 1.6, c.edgeMat, 0, 3.1, 0, g); [0, 1, 2].forEach((i) => { const h = 1.4 - i * 0.45; box(3.6, h, 0.9, m, 3, h / 2, 1.1 + i * 0.9, g); }); return g; },
    planters: (k) => { const g = new THREE.Group(); const m = planterMats[k] || corten || M({ color: '#8a4a2a', roughness: 0.75, metalness: 0.3 }); box(6.4, 2.3, 2.6, m, 0, 1.15, 0, g); box(5.8, 0.2, 2.0, M({ color: '#3b2a1c', roughness: 1 }), 0, 2.3, 0, g); const R = rndf(5); const lm = M({ color: '#4a8f2a', roughness: 0.95 }); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5 + R() * 0.3, 8, 6), lm); s.position.set((R() - 0.5) * 5.2, 2.7 + R() * 0.3, (R() - 0.5) * 1.5); s.scale.y = 0.8; g.add(s); } return g; },
    path: (k) => { const g = new THREE.Group(); const m = pathMats[k] || origSlab || stone; const R = rndf(7); for (let i = 0; i < 6; i++) { const s = box(k === 'Gravel' ? 3.0 : 2.0, k === 'Gravel' ? 0.18 : 0.3, k === 'Gravel' ? 2.6 : 1.5, m, -5 + i * 2.1, 0.16, Math.sin(i * 1.3) * 0.9, g); s.rotation.y = (R() - 0.5) * 0.4; } return g; },
  };
  const makeAll = () => {
    const old = { size: renderer.getSize(new THREE.Vector2()), pr: renderer.getPixelRatio() };
    renderer.setPixelRatio(1); renderer.setSize(TW, TH, false); tScene.environment = scene.environment; tScene.environmentIntensity = 0.55;
    const put = (f, k, obj) => { try { thumbs[f + '|' + k] = shoot(obj); } catch (e) { /* skip a thumbnail that fails */ } };
    ['Rectangular', 'L-shaped', 'Curved'].forEach((k) => { const g = new THREE.Group(); g.add(slab(k)); put('patio', k, g); });
    Object.entries(pergolaV).forEach(([k, v]) => { const g = new THREE.Group(); g.add(slab('Rectangular')); const cl = v.clone(true); cl.visible = true; g.add(cl); put('pergola', k, g); });
    Object.entries(diningV).forEach(([k, v]) => { const g = new THREE.Group(); g.add(slab('Rectangular')); const cl = v.clone(true); cl.visible = true; g.add(cl); put('dining', k, g); });
    const kk = fireKids();
    ['Stone ring', 'Fire table', 'Seat wall'].forEach((k) => { const cl = fire.clone(true); cl.position.set(0, 0, 0); cl.scale.setScalar(1); cl.visible = true; cl.children.forEach((o) => { if (o.userData.opt) o.visible = false; }); const idx = (arr) => arr.map((o) => fire.children.indexOf(o)); const mk2 = { ring: idx(kk.ring).map((i) => cl.children[i]), core: idx(kk.core).map((i) => cl.children[i]), chairs: idx(kk.chairs).map((i) => cl.children[i]), pts: kk.pts ? cl.children[fire.children.indexOf(kk.pts)] : null, spr: kk.spr ? cl.children[fire.children.indexOf(kk.spr)] : null }; applyFire(cl, k, mk2); if (k === 'Fire table') cl.children[fire.children.indexOf(fireV.table)].visible = true; if (k === 'Seat wall') cl.children[fire.children.indexOf(fireV.wall)].visible = true; put('firepit', k, cl); });
    Object.entries(pondV).forEach(([k, v]) => { const cl = v.clone(true); cl.visible = true; const g = new THREE.Group(); g.add(cl); put('pond', k, g); });
    ['Block', 'Natural stone', 'Board-formed'].forEach((k) => put('wall', k, sample.wall(k)));
    ['Corten steel', 'Cedar', 'Stone'].forEach((k) => put('planters', k, sample.planters(k)));
    ['Flagstone', 'Pavers', 'Gravel'].forEach((k) => put('path', k, sample.path(k)));
    holder.clear();
    renderer.setPixelRatio(old.pr); renderer.setSize(old.size.x, old.size.y, false); mark();
    return thumbs;
  };
  // draw them once the wall, planters and path exist and the scene has settled
  const start = () => { remember(); const t = makeAll(); if (api.setThumbs) api.setThumbs(t); };
  setTimeout(() => { c.updateNow(); setTimeout(start, 700); }, 1800);
  c.expose('thumbs', () => thumbs);
}
