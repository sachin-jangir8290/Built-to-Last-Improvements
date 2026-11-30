// Stage 1 effects for the 3D planner: night sky, fireflies, light pools, seasons, rain, pond caustics, fly-in.
export function attach(c) {
  const { THREE, scene, camera, world, hooks, reduce, low, T, rndf, mkC, S0, mark, art } = c;
  const R = rndf(2024);
  const glowTex = T.glow();

  // ---------- stars ----------
  const SN = 650, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) { const a = R() * Math.PI * 2, e = 0.12 + R() * 1.3; sp[i * 3] = Math.cos(a) * Math.cos(e) * 470; sp[i * 3 + 1] = Math.sin(e) * 470; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 470; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.renderOrder = -1; stars.visible = false; scene.add(stars);

  // ---------- fireflies ----------
  const FN = low ? 0 : 36, fp = new Float32Array(FN * 3), fseed = [];
  for (let i = 0; i < FN; i++) fseed.push([R() * 6.28, R() * 6.28, 0.3 + R() * 0.7, R()]);
  const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const flies = new THREE.Points(fgeo, new THREE.PointsMaterial({ map: glowTex, color: '#d8ff6a', size: 0.9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  flies.visible = false; flies.frustumCulled = false; world.add(flies);

  // ---------- light pools on the ground ----------
  const pools = new THREE.Group(); world.add(pools);
  const poolMat = (col) => new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const mkPool = (x, z, w, d, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMat(col)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.09, z); m.scale.set(w, d, 1); pools.add(m); return m; };
  let stringPools = [], windowPools = [], firePool = null;
  const buildPools = (S) => {
    pools.clear(); stringPools = []; windowPools = []; firePool = null;
    const W = S.w, D = S.d + 30;
    c.glowSprites.forEach((g, i) => { if (low && i % 2) return; const x = g.position.x * 0.86, z = g.position.z * 0.86; stringPools.push(mkPool(x, z, 7, 7, '#ffbe5a')); });
    [-17, -10, 10, 17, 0].forEach((z) => windowPools.push(mkPool(-W / 2 + 4.4, Math.max(-D / 2 + 3, Math.min(D / 2 - 3, z * 0.7)), 10, 7, '#ffc46e')));
    firePool = mkPool(0, 0, 16, 16, '#ff8a2a');
  };

  // ---------- falling leaves and petals (seasons) ----------
  const LN = low ? 50 : 130, lp = new Float32Array(LN * 3), lc = new Float32Array(LN * 3), lv = [];
  for (let i = 0; i < LN; i++) lv.push([R(), R(), R(), R() * 6.28, 0.6 + R() * 0.9]);
  const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lgeo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const leaves = new THREE.Points(lgeo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
  leaves.visible = false; leaves.frustumCulled = false; world.add(leaves);
  const LEAFC = { autumn: ['#d9531c', '#e8801c', '#f0a82c', '#b8401c'], spring: ['#f7c6d9', '#ffe3ec', '#f2a1c0', '#ffffff'] };
  const col = new THREE.Color();

  // ---------- rain ----------
  const RN = reduce ? 0 : (low ? 220 : 520), rp = new Float32Array(RN * 6), rs = [];
  for (let i = 0; i < RN; i++) rs.push([R(), R(), R(), 0.8 + R() * 0.6]);
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: '#cfe0f2', transparent: true, opacity: 0.5, depthWrite: false }));
  rain.visible = false; rain.frustumCulled = false; world.add(rain);

  // ---------- caustics on the pond floor ----------
  const cc = mkC(256, 256), cx = cc.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { const px = R() * 256, py = R() * 256, r = 10 + R() * 22; const g = cx.createRadialGradient(px, py, r * 0.55, px, py, r); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(160,230,255,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(px - r, py - r, r * 2, r * 2); }
  const cTex = new THREE.CanvasTexture(cc); cTex.wrapS = cTex.wrapT = THREE.RepeatWrapping; cTex.repeat.set(2, 2); cTex.colorSpace = THREE.SRGBColorSpace;
  const basin = c.pond.getObjectByName('basin');
  if (basin) { basin.material.emissiveMap = cTex; basin.material.emissive = new THREE.Color('#bfeaff'); basin.material.emissiveIntensity = 0.9; basin.material.needsUpdate = true; }

  c.fx = { pools, flies, leaves, rain };

  // ---------- state ----------
  const st = { season: 'summer', rain: false, night: 0, sunI: 0 };
  const mapleMats = []; c.plants['Japanese maple'].traverse((o) => { if (o.isMesh && o.material && o.geometry.type === 'IcosahedronGeometry') mapleMats.push(o.material); });
  const MAPLE = { summer: ['#8f2a1e', '#b8402c', '#d4553a'], spring: ['#7aa83a', '#97c24a', '#b6d65a'], autumn: ['#c2410c', '#e8801c', '#f0b030'] };
  const LAWN = { summer: ['#ffffff', '#7fba45'], spring: ['#f0ffd8', '#92d150'], autumn: ['#e9d9aa', '#b9a94a'] };
  const applySeason = () => {
    const s = st.season, M = MAPLE[s], L = LAWN[s];
    mapleMats.forEach((m, i) => m.color.set(M[i % 3]));
    c.lawn.material.color.set(L[0]); c.bladeMat.color.set(L[1]);
    const wet = st.rain ? 0.82 : 1; c.lawn.material.color.multiplyScalar(wet);
    c.patioMat.roughness = st.rain ? 0.5 : 0.95; c.patioMat.needsUpdate = true;
    leaves.visible = (s === 'autumn' || s === 'spring') && !reduce;
    mark();
  };
  const applyRain = () => { rain.visible = st.rain && RN > 0; scene.fog.near = st.rain ? 90 : 160; scene.fog.far = st.rain ? 330 : 520; applySeason(); c.refreshSun(); };

  hooks.update.push((S, sizeChanged) => {
    if (sizeChanged || !stringPools.length) buildPools(S);
    const season = S.season || 'summer', rn = !!S.rain;
    if (season !== st.season) { st.season = season; applySeason(); }
    if (rn !== st.rain) { st.rain = rn; applyRain(); }
    const g = c.groups.firepit; if (firePool) firePool.position.set(g.position.x, 0.09, g.position.z);
    mark();
  });

  hooks.sun.push((t, night) => {
    st.night = night;
    const o = Math.max(0, (night - 0.45) / 0.55);
    stars.material.opacity = o * (st.rain ? 0.3 : 1); stars.visible = o > 0.01;
    // rain dims the sun and the sky a little
    if (st.rain) { c.sun.intensity *= 0.5; c.hemi.intensity *= 0.85; }
    flies.material.opacity = Math.max(0, (night - 0.3) / 0.7) * 0.95; flies.visible = FN > 0 && flies.material.opacity > 0.02 && !st.rain;
    mark();
  });

  const lerp = (a, b, k) => a + (b - a) * k;
  hooks.frame.push((t, dt, night, animated) => {
    if (c.fxOff) { rain.visible = flies.visible = leaves.visible = pools.visible = false; return; }
    const S = S0(), W = S.w, D = S.d + 30;
    // pools
    const cozy = c.lightsG.visible;
    stringPools.forEach((m) => { m.material.opacity = cozy ? night * 0.5 : 0; m.visible = cozy && night > 0.02; });
    windowPools.forEach((m) => { m.material.opacity = night * 0.42; m.visible = night > 0.02; });
    if (firePool) { const on = c.groups.firepit.visible; firePool.visible = on; firePool.material.opacity = on ? (0.22 + night * 0.4) * (0.85 + 0.15 * Math.sin(t * 13)) : 0; }
    if (!animated) return;
    // caustics
    if (c.groups.pond.visible && basin) { cTex.offset.set(t * 0.02, t * 0.014); }
    // fireflies
    if (flies.visible) { for (let i = 0; i < FN; i++) { const s = fseed[i]; fp[i * 3] = Math.sin(t * 0.3 * s[2] + s[0]) * (W / 2 - 1); fp[i * 3 + 1] = 2 + Math.sin(t * 0.7 + s[1]) * 1.2 + s[3] * 2; fp[i * 3 + 2] = Math.cos(t * 0.25 * s[2] + s[1]) * (D / 2 - 1); } fgeo.attributes.position.needsUpdate = true; flies.material.size = 0.7 + 0.35 * Math.sin(t * 3); mark(); }
    // leaves and petals
    if (leaves.visible) {
      const pal = LEAFC[st.season] || LEAFC.autumn;
      for (let i = 0; i < LN; i++) { const v = lv[i]; const y = 11 - ((t * v[4] * 0.9 + v[2] * 11) % 11); lp[i * 3] = (v[0] - 0.5) * (W + 4) + Math.sin(t * 0.8 + v[3]) * 1.2; lp[i * 3 + 1] = y; lp[i * 3 + 2] = (v[1] - 0.5) * (D + 4) + Math.cos(t * 0.7 + v[3]) * 1.2; col.set(pal[i % pal.length]); lc[i * 3] = col.r; lc[i * 3 + 1] = col.g; lc[i * 3 + 2] = col.b; }
      lgeo.attributes.position.needsUpdate = true; lgeo.attributes.color.needsUpdate = true; mark();
    }
    // rain
    if (rain.visible) {
      for (let i = 0; i < RN; i++) { const v = rs[i]; const y = 30 - ((t * 40 * v[3] + v[2] * 30) % 30); const x = (v[0] - 0.5) * (W + 30), z = (v[1] - 0.5) * (D + 30); rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - 0.12; rp[i * 6 + 4] = y - 1.5; rp[i * 6 + 5] = z; }
      rgeo.attributes.position.needsUpdate = true; mark();
    }
  });

  // ---------- fly-in when the planner comes into view ----------
  let flown = false;
  const flyPrepare = () => { if (reduce) return; const k = c.PRES.view; c.setCam(k[0] + 1.3, 0.18, c.frameDist() * 2.8, false); };
  const flyGo = () => { if (flown || c.getUserMoved()) return; flown = true; const k = c.PRES.view; c.setCam(k[0], k[1], c.frameDist() * k[2], true, 2600); };
  if (!reduce) {
    flyPrepare();
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); flyGo(); } }, { threshold: 0.4 }).observe(c.host);
  }
  c.updateNow();
}
