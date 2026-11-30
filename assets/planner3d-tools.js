// Stage 2 tools for the 3D planner: extra features, fence styles, house trim, walk-through, before/after, measuring.
export function attach(c) {
  const { THREE, scene, camera, renderer, controls, world, groups, hooks, reduce, T, rndf, S0, mark, art, host, cvs } = c;
  const lerp = (a, b, t) => a + (b - a) * t;
  const stoneMat = new THREE.MeshStandardMaterial({ map: c.rep(T.stoneGrey(), 3, 1), roughness: 0.95 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#cfc8b8', roughness: 0.9 });
  const cortenMat = new THREE.MeshStandardMaterial({ color: '#8a4a2a', roughness: 0.75, metalness: 0.3 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#3b2a1c', roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4a8f2a', roughness: 0.95 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: '#f2a1c0', roughness: 0.9 });
  const mk = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // ---------- new features ----------
  const gates = [];
  const wallG = new THREE.Group(), plantersG = new THREE.Group(), pathG = new THREE.Group(), gateG = new THREE.Group();
  [wallG, plantersG, pathG, gateG].forEach((g) => { g.visible = false; world.add(g); });
  const bollards = [];
  let lastKey = '';
  const rebuild = (S) => {
    const W = S.w, D = S.d + 30, sc = c.getSc();
    [wallG, plantersG, pathG, gateG].forEach((g) => g.clear()); bollards.length = 0;
    // retaining wall along the back, with steps
    const wl = Math.max(6, W - 2.4);
    mk(B(wl, 3.0, 1.3), stoneMat, 0, 1.5, -D / 2 + 0.95, wallG);
    mk(B(wl + 0.2, 0.22, 1.6), capMat, 0, 3.1, -D / 2 + 0.95, wallG);
    for (let i = 0; i < 3; i++) { const h = 1.4 - i * 0.45; mk(B(4.2, h, 0.9), stoneMat, W / 2 - 6, h / 2, -D / 2 + 2.2 + i * 0.9, wallG); }
    // raised planters along the front
    const n = Math.max(1, Math.min(3, Math.floor((W - 6) / 9)));
    const R = rndf(5);
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 5.5 + i * 9, z = D / 2 - 2.0, g = new THREE.Group(); g.position.set(x, 0, z);
      mk(B(6.4, 2.3, 2.6), cortenMat, 0, 1.15, 0, g); mk(B(5.8, 0.2, 2.0), soilMat, 0, 2.3, 0, g);
      for (let k = 0; k < 9; k++) { const s = mk(new THREE.SphereGeometry(0.45 + R() * 0.3, 8, 6), leafMat, (R() - 0.5) * 5.2, 2.7 + R() * 0.3, (R() - 0.5) * 1.5, g); s.scale.y = 0.8; if (k % 3 === 0) mk(new THREE.SphereGeometry(0.2, 6, 5), bloomMat, s.position.x + 0.1, 3.15, s.position.z, g); }
      plantersG.add(g);
    }
    // lit stone path from the back door
    const x0 = -W / 2 + 3, x1 = Math.min(W / 2 - 8, -2), cnt = Math.max(3, Math.floor((x1 - x0) / 2.1));
    for (let i = 0; i <= cnt; i++) {
      const x = lerp(x0, x1, i / cnt), z = Math.sin(i * 1.3) * 0.9 + 0.6;
      const s = mk(B(2.0 + R() * 0.3, 0.3, 1.5 + R() * 0.3), stoneMat, x, 0.16, z, pathG); s.rotation.y = (R() - 0.5) * 0.4;
      if (i % 2 === 1) {
        const side = i % 4 === 1 ? 1.6 : -1.6;
        const post = mk(new THREE.CylinderGeometry(0.12, 0.14, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.5, metalness: 0.5 }), x, 0.6, z + side, pathG);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffbe5a', emissiveIntensity: 0.3 }));
        top.position.set(x, 1.2, z + side); pathG.add(top);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color: '#ffc864', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(3.2, 3.2, 1); gl.position.set(x, 1.2, z + side); pathG.add(gl);
        bollards.push({ top, gl, post });
      }
    }
    // gates: one in the street-front fence, one in the east fence. Each swings open.
    gates.length = 0;
    const frontX = -W / 2 - 27;
    const blackM = new THREE.MeshStandardMaterial({ color: '#111', metalness: 0.6, roughness: 0.4 });
    const makeGate = (x, hz, name) => {
      const root = new THREE.Group(); root.position.set(x, 0, hz); root.userData = { gate: name, t: 0, open: false };
      const leaf = new THREE.Group(); root.add(leaf); root.userData.leaf = leaf;
      const tag = (m, r) => { m.userData.role = r; return m; };
      tag(mk(B(0.3, 5.6, 0.3), c.woodDark, 0, 2.8, 0.2, leaf), 'dark'); tag(mk(B(0.3, 5.6, 0.3), c.woodDark, 0, 2.8, 3.8, leaf), 'dark');
      [0.8, 2.8, 4.8].forEach((y) => tag(mk(B(0.28, 0.3, 4.0), c.woodDark, 0, y, 2.0, leaf), 'dark'));
      for (let i = 0; i < 5; i++) tag(mk(B(0.12, 4.9, 0.55), c.woodMat, 0.17, 2.7, 0.55 + i * 0.7, leaf), 'board');
      tag(mk(B(0.2, 0.3, 0.5), blackM, 0.25, 2.8, 3.55, leaf), 'latch');
      [-0.3, 4.3].forEach((z) => {
        mk(B(0.9, 6.8, 0.9), stoneMat, 0, 3.4, z, root); mk(B(1.2, 0.25, 1.2), capMat, 0, 6.9, z, root);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffbe5a', emissiveIntensity: 0.3 })); top.position.set(0, 7.4, z); root.add(top);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color: '#ffc864', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(3.6, 3.6, 1); gl.position.set(0, 7.4, z); root.add(gl);
        bollards.push({ top, gl });
      });
      gateG.add(root); gates.push(root);
    };
    makeGate(W / 2 + 0.6, D / 2 - 11, 'rear'); makeGate(frontX, -2, 'front');
    lastKey = `${W}x${D}`;
  };

  // ---------- styles for fence, gate and house trim ----------
  const orig = c.fenceSides.map((f) => ({ map: f.bm.map, pm: f.pmat.map }));
  const FENCE = { Cedar: { col: '#b88a58', pcol: '#ffffff', map: true, metal: 0, rough: 0.8 }, 'White vinyl': { col: '#f3f3ef', pcol: '#e6e6e1', map: false, metal: 0, rough: 0.45 }, 'Black aluminum': { col: '#1d1f22', pcol: '#131518', map: false, metal: 0.6, rough: 0.35 } };
  const TRIM = { White: '#f4efe4', Charcoal: '#34373b', Sage: '#a9b79a' };
  let curFence = '', curTrim = '';
  const applyFence = (name) => {
    const f = FENCE[name] || FENCE.Cedar;
    c.fenceSides.forEach((side, i) => { side.bm.map = f.map ? orig[i].map : null; side.bm.color.set(f.col); side.bm.metalness = f.metal; side.bm.roughness = f.rough; side.bm.needsUpdate = true; side.pmat.map = f.map ? orig[i].pm : null; side.pmat.color.set(f.map ? '#9a6634' : f.pcol); side.pmat.metalness = f.metal; side.pmat.roughness = f.rough; side.pmat.needsUpdate = true; });
    gateG.traverse((m) => { if (!m.isMesh) return; const r = m.userData.role; if (!r || r === 'latch') return; m.material = f.map ? (r === 'dark' ? c.woodDark : c.woodMat) : new THREE.MeshStandardMaterial({ color: f.col, roughness: f.rough, metalness: f.metal }); });
    curFence = name;
  };

  // ---------- bare yard for before and after ----------
  const bare = new THREE.Group(); bare.visible = false; world.add(bare);
  const bareBuild = (S) => {
    bare.clear(); const W = S.w, D = S.d + 30, R = rndf(12);
    const dirt = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: c.rep(T.soil(), W / 6, D / 6), color: '#b69b6d', roughness: 1 })); dirt.rotation.x = -Math.PI / 2; dirt.position.y = 0.01; dirt.receiveShadow = true; bare.add(dirt);
    for (let i = 0; i < 26; i++) { const r = 0.25 + R() * 0.7; const m = new THREE.Mesh(R() > 0.5 ? new THREE.DodecahedronGeometry(r) : B(r * 1.6, r, r * 1.2), new THREE.MeshStandardMaterial({ color: R() > 0.5 ? '#8a7f6e' : '#6b5a46', roughness: 1 })); m.position.set((R() - 0.5) * (W - 3), r * 0.4, (R() - 0.5) * (D - 3)); m.rotation.set(R() * 3, R() * 3, R() * 3); m.castShadow = true; bare.add(m); }
    for (let i = 0; i < 14; i++) { const w = 0.5 + R() * 1.2; const m = new THREE.Mesh(B(w, 0.15, 2.5 + R() * 3), new THREE.MeshStandardMaterial({ color: '#9a8a70', roughness: 1 })); m.position.set((R() - 0.5) * (W - 4), 0.1, (R() - 0.5) * (D - 4)); m.rotation.y = R() * 3; m.castShadow = true; bare.add(m); }
  };
  const hideForBare = () => [c.lawn, c.blades, groups.set, groups.firepit, groups.pond, c.fenceGroup, c.plantG, c.slabG, c.shrubG, c.lightsG, c.ring, wallG, plantersG, pathG, gateG, ...(c.fx ? [c.fx.pools, c.fx.flies, c.fx.leaves] : [])];
  const baUI = document.createElement('div'); baUI.className = 'pl-ba3'; baUI.hidden = true;
  baUI.innerHTML = '<span class="pl-ba3-l">Before</span><span class="pl-ba3-r">After</span><div class="pl-ba3-h" role="slider" aria-label="Before and after" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" tabindex="0"><i></i></div>';
  c.wrap.appendChild(baUI);
  let baOn = false, baPos = 0.5;
  const setBaPos = (p) => { baPos = Math.max(0.04, Math.min(0.96, p)); baUI.style.setProperty('--x', (baPos * 100) + '%'); baUI.querySelector('.pl-ba3-h').setAttribute('aria-valuenow', Math.round(baPos * 100)); mark(); };
  setBaPos(0.5);
  const v2 = new THREE.Vector2();
  const baRender = () => {
    const W = renderer.getSize(v2).x, H = v2.y, px = Math.round(W * baPos);
    const sets = hideForBare(); const vis = sets.map((o) => o.visible);
    renderer.setScissorTest(true);
    sets.forEach((o) => { o.visible = false; }); bare.visible = true;
    renderer.setScissor(0, 0, px, H); renderer.render(scene, camera);
    bare.visible = false; sets.forEach((o, i) => { o.visible = vis[i]; });
    renderer.setScissor(px, 0, W - px, H); renderer.render(scene, camera);
    renderer.setScissorTest(false);
  };
  const toggleBA = () => {
    baOn = !baOn; baUI.hidden = !baOn; art.classList.toggle('is-ba', baOn);
    if (baOn) { bareBuild(S0()); c.setRenderOverride(baRender); api.say('Drag the handle to compare the bare yard with your plan.'); } else { c.setRenderOverride(null); }
    mark(); return baOn;
  };
  const api = c.api;
  const handle = baUI.querySelector('.pl-ba3-h');
  const moveHandle = (e) => { const r = host.getBoundingClientRect(); setBaPos((e.clientX - r.left) / r.width); };
  handle.addEventListener('pointerdown', (e) => { e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.dataset.drag = '1'; });
  handle.addEventListener('pointermove', (e) => { if (handle.dataset.drag === '1') moveHandle(e); });
  handle.addEventListener('pointerup', () => { handle.dataset.drag = ''; });
  handle.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); setBaPos(baPos - 0.04); } if (e.key === 'ArrowRight') { e.preventDefault(); setBaPos(baPos + 0.04); } });

  // ---------- measuring ----------
  const mray = new THREE.Raycaster(), mplane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), mhit = new THREE.Vector3(), mndc = new THREE.Vector2();
  const mG = new THREE.Group(); world.add(mG);
  const mPts = [], mLabel = document.createElement('div'); mLabel.className = 'pl-dim pl-dim-m'; mLabel.style.display = 'none'; c.wrap.appendChild(mLabel);
  const mDot = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), new THREE.MeshBasicMaterial({ color: '#d8ff00' })); mG.add(m); return m; };
  const mLine = new THREE.Mesh(B(1, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: '#d8ff00' })); mLine.visible = false; mG.add(mLine);
  let mOn = false, down = null;
  const mReset = () => { while (mG.children.length > 1) mG.remove(mG.children[mG.children.length - 1]); mPts.length = 0; mLine.visible = false; mLabel.style.display = 'none'; mark(); };
  const mMid = new THREE.Vector3();
  const mUpdateLabel = () => { if (mPts.length < 2) return; mMid.copy(mPts[0]).add(mPts[1]).multiplyScalar(0.5); c.label(mLabel, mMid.x, 0.8, mMid.z, `${mPts[0].distanceTo(mPts[1]).toFixed(1)} ft`); };
  const mClick = (e) => {
    const r = cvs.getBoundingClientRect(); mndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); mray.setFromCamera(mndc, camera);
    if (!mray.ray.intersectPlane(mplane, mhit)) return;
    if (mPts.length >= 2) mReset();
    const p = mhit.clone(); p.y = 0.2; mPts.push(p); const d = mDot(); d.position.copy(p);
    if (mPts.length === 2) { const a = mPts[0], b = mPts[1]; const len = a.distanceTo(b); mLine.visible = true; mLine.position.copy(a).add(b).multiplyScalar(0.5); mLine.scale.set(Math.max(len, 0.01), 1, 1); mLine.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); mLabel.style.display = ''; api.say(`${len.toFixed(1)} ft between the two points.`); } else api.say('Now tap the second point.');
    mark();
  };
  cvs.addEventListener('pointerdown', (e) => { if (mOn) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cvs.addEventListener('pointerup', (e) => { if (!mOn || !down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); if (moved < 6 && performance.now() - down.t < 500) mClick(e); down = null; });
  const toggleMeasure = () => { mOn = !mOn; c.blockDrag = mOn || walking || !!c.locked; art.classList.toggle('is-measuring', mOn); cvs.style.cursor = mOn ? 'crosshair' : ''; if (mOn) { api.say('Tap two points on the ground to measure.'); } else mReset(); return mOn; };

  // ---------- walk-through ----------
  let walking = false, saved = null;
  const eye = new THREE.Vector3(), fwd = new THREE.Vector3();
  const setWalkView = () => { controls.target.copy(eye).addScaledVector(fwd, 0.5); camera.position.copy(eye); controls.update(); };
  const enterWalk = () => {
    const S = S0(); walking = true; c.blockDrag = true; c.setUserMoved(true); controls.autoRotate = false;
    saved = { zoom: controls.enableZoom, pan: controls.enablePan, minD: controls.minDistance, maxD: controls.maxDistance, maxP: controls.maxPolarAngle, rs: controls.rotateSpeed };
    controls.enableZoom = false; controls.enablePan = false; controls.minDistance = 0.5; controls.maxDistance = 0.5; controls.maxPolarAngle = 2.05; controls.rotateSpeed = -0.45;
    eye.set(S.w / 2 - 3, 5.6, (S.d + 30) / 2 - 2.5); fwd.set(-S.w * 0.55, -0.12, -(S.d + 30) * 0.6).normalize();
    camera.position.copy(eye); setWalkView();
    api.say('Walk view. Drag to look around, arrow keys to walk.');
  };
  const exitWalk = () => {
    if (!walking) return; walking = false; c.blockDrag = mOn || !!c.locked;
    Object.assign(controls, { enableZoom: saved.zoom, enablePan: saved.pan, minDistance: saved.minD, maxDistance: saved.maxD, maxPolarAngle: saved.maxP, rotateSpeed: saved.rs });
  };
  cvs.addEventListener('keydown', (e) => {
    if (!walking) return;
    const k = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (!k) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const f = new THREE.Vector3().subVectors(controls.target, camera.position); f.y = 0; f.normalize(); const rgt = new THREE.Vector3(-f.z, 0, f.x);
    const S = S0(), mv = f.multiplyScalar(k[0] * 1.4).addScaledVector(rgt, k[1] * 1.4);
    const nx = Math.max(-S.w / 2 - 6, Math.min(S.w / 2 + 6, camera.position.x + mv.x)), nz = Math.max(-(S.d + 30) / 2 - 6, Math.min((S.d + 30) / 2 + 6, camera.position.z + mv.z));
    const dx = nx - camera.position.x, dz = nz - camera.position.z; camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz; controls.update(); mark();
  }, true);
  c.onPreset = (name) => { if (name === 'walk') { enterWalk(); return true; } exitWalk(); return false; };

  // ---------- selection reporting for the item bar ----------
  c.onSelect = (k) => { if (api.selectChanged) api.selectChanged(k); };

  // ---------- state sync ----------
  const key = (S) => `${S.w}x${S.d}`;
  hooks.update.push((S, sizeChanged) => {
    if (key(S) !== lastKey) { rebuild(S); applyFence(curFence || S.fenceStyle || 'Cedar'); bareBuild(S); }
    const has = (f) => S.feats.indexOf(f) > -1;
    wallG.visible = has('wall'); plantersG.visible = has('planters'); pathG.visible = has('path');
    gateG.visible = has('fence') && !!S.gate;
    if (!!S.gate !== lastGate) { lastGate = !!S.gate; c.rebuildYard(S, true); if (lastGate && has('fence')) { setTimeout(() => { gates.forEach((g) => { g.userData.open = true; }); mark(); setTimeout(() => { gates.forEach((g) => { g.userData.open = false; }); mark(); }, 1900); }, 700); } }
    if ((S.fenceStyle || 'Cedar') !== curFence) applyFence(S.fenceStyle || 'Cedar');
    const tr = S.trim || 'White'; if (tr !== curTrim) { c.trimMat.color.set(TRIM[tr] || TRIM.White); curTrim = tr; }
    // keep the grass away from the new features
    const W = S.w, D = S.d + 30, ex = [];
    if (wallG.visible) { ex.push([0, -D / 2 + 0.95, Math.max(6, W - 2.4) / 2 + 0.3, 1.0]); ex.push([W / 2 - 6, -D / 2 + 3.0, 2.4, 2.0]); }
    if (plantersG.visible) plantersG.children.forEach((g) => ex.push([g.position.x, g.position.z, 3.3, 1.4]));
    if (pathG.visible) { const xs = pathG.children.filter((m) => m.geometry && m.geometry.type === 'BoxGeometry').map((m) => m.position.x); if (xs.length) { const a = Math.min(...xs), b = Math.max(...xs); ex.push([(a + b) / 2, 0.6, (b - a) / 2 + 1.3, 1.5]); } }
    if (c.slabG.visible) { const ch = c.slabG.children; for (let i = 0; i + 1 < ch.length && ex.length < 10; i += 2) { const p = ch[i].position, q = ch[i + 1].position; ex.push([(p.x + q.x) / 2, (p.z + q.z) / 2, Math.abs(p.x - q.x) / 2 + 1.7, Math.abs(p.z - q.z) / 2 + 1.5]); } }
    c.setEx(ex.slice(0, 10));
    mark();
  });
  hooks.frame.push((t, dt, night) => {
    const on = night * 0.9;
    bollards.forEach((b) => { b.gl.material.opacity = on; b.top.material.emissiveIntensity = 0.3 + night * 2.2; });
    gates.forEach((g) => { const u = g.userData, tg = u.open ? 1 : 0; if (Math.abs(tg - u.t) > 0.002) { u.t += (tg - u.t) * Math.min(1, dt * 4.5); u.leaf.rotation.y = u.t * 1.45; mark(); } else u.leaf.rotation.y = tg * 1.45; });
    if (mOn && mPts.length === 2) mUpdateLabel();
  });

  // ---------- gates: click one, or use the chip, to swing it open or shut ----------
  const gray = new THREE.Raycaster(), gndc = new THREE.Vector2();
  const toggleGate = (only) => { const gs = only ? [only] : gates; if (!gs.length) return false; const to = !gs[0].userData.open; gs.forEach((g) => { g.userData.open = to; }); api.say(to ? 'Gate open.' : 'Gate closed.'); mark(); return to; };
  let gdown = null, lastGate = false;
  cvs.addEventListener('pointerdown', (e) => { gdown = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cvs.addEventListener('pointerup', (e) => {
    const d = gdown; gdown = null;
    if (!d || mOn || walking || c.locked || !gateG.visible) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 500) return;
    const r = cvs.getBoundingClientRect(); gndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); gray.setFromCamera(gndc, camera);
    const hit = gray.intersectObjects(gates, true); if (!hit.length) return;
    let o = hit[0].object; while (o && !(o.userData && o.userData.gate)) o = o.parent; if (o) toggleGate(o);
  });
  c.expose('gate', () => toggleGate());
  c.yardExtras = [wallG, plantersG, pathG, gateG];
  const toggleLock = () => {
    c.locked = !c.locked; controls.enabled = !c.locked; c.blockDrag = c.locked || mOn || walking; art.classList.toggle('is-locked', c.locked); c.applyTouch();
    api.say(c.locked ? 'View locked. Scroll the page freely. Tap the lock again to unlock.' : 'View unlocked.'); return c.locked;
  };
  c.expose('lock', toggleLock);
  c.expose('ba', toggleBA); c.expose('measure', toggleMeasure);
  c.updateNow();
}
