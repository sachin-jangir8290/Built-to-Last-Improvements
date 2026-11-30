// House styles and a generic neighbourhood around the yard (neighbours, street, trees, hedges, mountain ridge).
// Everything is generated in code. The neighbourhood is generic and does not show the visitor's real street.
export function attach(c) {
  const { THREE, scene, world, hooks, T, rndf, S0, mark, renderer, api, low } = c;
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const WALL = { 'Warm white': '#f1ebdc', Sage: '#a9b79a', Sand: '#d9c39b', Charcoal: '#5b6066' };
  const ROOF = { Slate: '#7a8088', Brown: '#8a6347', Terracotta: '#d9703c', Black: '#2f3134' };
  const STYLES = ['Ranch', 'Craftsman bungalow', 'Spanish stucco', 'Modern farmhouse'];
  const DEF = { Ranch: ['Warm white', 'Slate'], 'Craftsman bungalow': ['Sage', 'Brown'], 'Spanish stucco': ['Sand', 'Terracotta'], 'Modern farmhouse': ['Warm white', 'Black'] };

  // ---------- neutral textures (tinted by colour) ----------
  const tex = (key, w, h, draw) => c.makeTex(key, w, h, draw);
  const lap = tex('h-lap', 256, 256, (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, i * 16 + 13, w, 3); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(0, i * 16, w, 2); } });
  const batten = tex('h-batt', 256, 256, (x, w, h) => { x.fillStyle = '#f4f4f2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(i * 24 + 20, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(i * 24 + 6, 0, 8, h); } });
  const shingleW = tex('h-shw', 256, 256, (x, w, h) => { const R = rndf(5); x.fillStyle = '#e9e9e6'; x.fillRect(0, 0, w, h); for (let r = 0; r < 12; r++) for (let k = -1; k < 12; k++) { const L = 226 + R() * 24; x.fillStyle = `rgb(${L},${L},${L - 3})`; x.beginPath(); x.roundRect ? x.roundRect(k * 24 + (r % 2 ? 12 : 0) + 1, r * 21 + 1, 22, 20, [0, 0, 8, 8]) : x.rect(k * 24 + (r % 2 ? 12 : 0) + 1, r * 21 + 1, 22, 20); x.fill(); x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke(); } });
  const stuccoN = tex('h-stu', 256, 256, (x, w, h) => { const R = rndf(6); x.fillStyle = '#f2efe8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = R() * 40 - 20; x.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 120})`; x.fillRect(R() * w, R() * h, 2, 2); } });
  const shingleR = tex('h-shr', 512, 256, (x, w, h) => { const R = rndf(7); x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let k = -1; k < 17; k++) { const L = 188 + R() * 36; x.fillStyle = `rgb(${L},${L},${L})`; x.fillRect(k * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 13); } });
  const tileR = tex('h-til', 256, 256, (x, w, h) => { x.fillStyle = '#e6dfd6'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.45, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fillRect(i * 16, 0, 16, h); } for (let r = 0; r < 10; r++) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, r * 26, w, 2); } });
  const metalR = tex('h-met', 256, 256, (x, w, h) => { x.fillStyle = '#dcdee0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 11; i++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(i * 24, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(i * 24 + 3, 0, 2, h); } });
  const brick = tex('h-brk', 256, 128, (x, w, h) => { const R = rndf(8); x.fillStyle = '#7b5a4c'; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let k = -1; k < 8; k++) { const L = 130 + R() * 40; x.fillStyle = `rgb(${L + 30},${L - 20},${L - 40})`; x.fillRect(k * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 13); } });
  const asphalt = tex('h-asp', 256, 256, (x, w, h) => { const R = rndf(9); x.fillStyle = '#4b4d50'; x.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const L = 60 + R() * 60; x.fillStyle = `rgb(${L},${L},${L + 3})`; x.fillRect(R() * w, R() * h, 2, 2); } });
  const rp = (t, x, y) => c.rep(t, x, y);

  // ---------- one house, in four styles ----------
  const dark = M({ color: '#1f2124', roughness: 0.45, metalness: 0.4 });
  const woodP = M({ map: rp(T.wood(), 1, 1), color: '#9b6a3a', roughness: 0.75 });
  const concrete = M({ color: '#b9b5ab', roughness: 0.95 });
  const lampMats = [];
  const lampMat = () => { const m = M({ color: '#fff0c0', emissive: '#ffbe5a', emissiveIntensity: 0.3 }); lampMats.push(m); return m; };
  const gutterM = M({ color: '#d9dcdd', roughness: 0.4, metalness: 0.5 });
  const mkBox = (g, w, h, d, m, x, y, z, cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  const gable = (len, depth, rise, over, m) => {
    const sh = new THREE.Shape(); sh.moveTo(-depth / 2 - over, 0); sh.lineTo(depth / 2 + over, 0); sh.lineTo(0, rise); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: len + over * 2, bevelEnabled: false }); geo.translate(0, 0, -(len + over * 2) / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.06, uv.getY(i) * 0.06);
    const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; return o;
  };
  const houseModel = (kind, L, wallHex, roofHex, glass, trim) => {
    const g = new THREE.Group(), depth = 16;
    const P = { Ranch: { wh: 10, rise: 3.6, over: 2.8, wt: lap, wr: [6, 3], rt: shingleR }, 'Craftsman bungalow': { wh: 10.5, rise: 6.4, over: 2.3, wt: shingleW, wr: [5, 3], rt: shingleR }, 'Spanish stucco': { wh: 11, rise: 3.2, over: 1.5, wt: stuccoN, wr: [4, 2], rt: tileR }, 'Modern farmhouse': { wh: 11, rise: 5.4, over: 1.7, wt: batten, wr: [6, 2], rt: metalR } }[kind];
    const wm = M({ map: rp(P.wt, P.wr[0] * (L / 50 + 0.4), P.wr[1]), color: wallHex, roughness: 0.92 });
    mkBox(g, depth, P.wh, L, wm, 0, P.wh / 2, 0);
    const rm = M({ map: rp(P.rt, 3, 5), color: roofHex, roughness: kind === 'Modern farmhouse' ? 0.4 : 0.85, metalness: kind === 'Modern farmhouse' ? 0.5 : 0 });
    const roof = gable(L, depth, P.rise, P.over, rm); roof.position.y = P.wh; g.add(roof);
    const fx = depth / 2 + 0.06;
    const frame = kind === 'Modern farmhouse' ? dark : trim;
    const win = (z, w, h, y, arch) => {
      mkBox(g, 0.25, h + 0.6, w + 0.6, frame, fx, y, z, false);
      const p = mkBox(g, 0.3, h, w, glass, fx + 0.06, y, z, false);
      if (arch) { const f = new THREE.Mesh(new THREE.CircleGeometry(w / 2 + 0.3, 20, 0, Math.PI), frame); f.rotation.y = Math.PI / 2; f.position.set(fx + 0.02, y + h / 2, z); g.add(f); const gl = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 20, 0, Math.PI), glass); gl.rotation.y = Math.PI / 2; gl.position.set(fx + 0.09, y + h / 2, z); g.add(gl); }
      mkBox(g, 0.34, h, 0.12, frame, fx + 0.1, y, z, false); return p;
    };
    const zs = L > 40 ? [-17, -10, 10, 17] : (L >= 22 ? [-(L / 2 - 4.5), L / 2 - 4.5] : []);
    if (kind === 'Ranch') { if (L > 40) { win(-8, 8, 4.6, 5.8); win(8, 4, 4.2, 5.8); win(-17, 4, 4.2, 5.8); win(17, 4, 4.2, 5.8); } else if (zs.length) { win(zs[0], 5, 4.4, 5.8); win(zs[1], 4, 4.2, 5.8); } }
    else if (kind === 'Craftsman bungalow') { zs.forEach((z) => { win(z - 1.2, 2.2, 4.2, 6.3); win(z + 1.2, 2.2, 4.2, 6.3); }); }
    else if (kind === 'Spanish stucco') { zs.forEach((z) => win(z, 3.2, 4.6, 5.2, true)); }
    else { zs.forEach((z) => win(z, 3.4, 6.4, 5.6)); }
    // door
    if (kind === 'Spanish stucco') { mkBox(g, 0.25, 7.4, 4.6, trim, fx, 3.7, 0, false); mkBox(g, 0.3, 7.0, 4.2, woodP, fx + 0.06, 3.5, 0, false); const a = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20, 0, Math.PI), woodP); a.rotation.y = Math.PI / 2; a.position.set(fx + 0.1, 7.0, 0); g.add(a); }
    else if (kind === 'Modern farmhouse') { mkBox(g, 0.28, 7.6, 8.2, dark, fx, 3.8, 0, false); mkBox(g, 0.3, 7.2, 3.9, glass, fx + 0.06, 3.7, -2.0, false); mkBox(g, 0.3, 7.2, 3.9, glass, fx + 0.06, 3.7, 2.0, false); }
    else { mkBox(g, 0.25, 7.4, 5.2, trim, fx, 3.7, 0, false); mkBox(g, 0.3, 7.0, 4.8, kind === 'Ranch' ? woodP : M({ color: '#6b4a2d', roughness: 0.7 }), fx + 0.06, 3.5, 0, false); }
    mkBox(g, 2.6, 0.5, 8.4, concrete, fx + 1.2, 0.25, 0);
    // style details
    if (kind === 'Ranch' || kind === 'Craftsman bungalow') mkBox(g, 2.4, 7, 2.4, M({ map: rp(brick, 1, 2), roughness: 0.95 }), -2, P.wh + 3.2, kind === 'Ranch' ? -7 : 8);
    if (kind === 'Craftsman bungalow' || kind === 'Modern farmhouse') {
      const px = depth / 2 + 3.4, pw = Math.min(kind === 'Craftsman bungalow' ? 14 : 16, L - 1);
      mkBox(g, 6.8, 0.5, pw, concrete, px, 0.25, 0);
      [-1, 1].forEach((s) => [0.45, 1].forEach((k) => {
        const z = s * (pw / 2 - 0.9) * k;
        if (kind === 'Craftsman bungalow') { mkBox(g, 1.5, 2.6, 1.5, M({ map: rp(T.stoneGrey(), 1, 1), roughness: 0.95 }), px + 2.7, 1.8, z); mkBox(g, 0.9, 6.2, 0.9, woodP, px + 2.7, 5.7, z); }
        else mkBox(g, 0.5, 8.6, 0.5, dark, px + 3.0, 4.8, z);
      }));
      if (kind === 'Craftsman bungalow') { const pr = gable(pw, 7.4, 2.8, 0.8, rm); pr.rotation.y = 0; pr.position.set(px, 9.1, 0); g.add(pr); for (let i = -6; i <= 6; i += 2) mkBox(g, 0.34, 0.34, 1.2, woodP, depth / 2 + 0.3, P.wh - 0.4, i * 3.2, false); }
      else { const pr = mkBox(g, 7.4, 0.35, pw + 1, rm, px + 0.2, 9.2, 0); pr.rotation.z = 0.12; }
    }
    if (kind === 'Spanish stucco') { mkBox(g, 2.4, 6, 2.4, M({ map: rp(stuccoN, 1, 1), color: wallHex, roughness: 0.9 }), -3, P.wh + 2.6, -8); mkBox(g, 3.0, 0.4, 3.0, M({ color: '#d9703c', roughness: 0.8 }), -3, P.wh + 5.7, -8); }
    // ---- street front (west face): door, windows, porch, gutters, lamps ----
    {
      const gx = -(depth / 2 + 0.06), sill = concrete;
      const fwin = (z, w, hh, y, arch) => {
        mkBox(g, 0.25, hh + 0.6, w + 0.6, frame, gx, y, z, false);
        mkBox(g, 0.3, hh, w, glass, gx - 0.06, y, z, false);
        if (arch) { const fr = new THREE.Mesh(new THREE.CircleGeometry(w / 2 + 0.3, 20, 0, Math.PI), frame); fr.rotation.y = -Math.PI / 2; fr.position.set(gx - 0.02, y + hh / 2, z); g.add(fr); const gl = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 20, 0, Math.PI), glass); gl.rotation.y = -Math.PI / 2; gl.position.set(gx - 0.09, y + hh / 2, z); g.add(gl); }
        mkBox(g, 0.34, hh, 0.12, frame, gx - 0.1, y, z, false);
        mkBox(g, 0.55, 0.28, w + 1.3, sill, gx - 0.22, y - hh / 2 - 0.42, z, false);
      };
      const fz = L > 40 ? [-17, -10.5, 10.5, 17] : (L >= 22 ? [-(L / 2 - 4.5), L / 2 - 4.5] : []);
      if (kind === 'Ranch') { if (L > 40) { fwin(-17, 4, 4.2, 5.6); fwin(-10.5, 7, 4.6, 5.6); fwin(10.5, 5, 4.4, 5.6); fwin(17, 4, 4.2, 5.6); } else fz.forEach((z) => fwin(z, 4.5, 4.2, 5.6)); }
      else if (kind === 'Craftsman bungalow') { fz.forEach((z) => { fwin(z - 1.25, 2.2, 4.4, 6.3); fwin(z + 1.25, 2.2, 4.4, 6.3); }); }
      else if (kind === 'Spanish stucco') { fz.forEach((z) => { fwin(z, 3.2, 4.6, 5.0, true); mkBox(g, 0.9, 0.7, 4.4, M({ color: '#7a5a3a', roughness: 0.9 }), gx - 0.6, 3.0, z, false); for (let k = -1; k <= 1; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), M({ color: '#4a8f2a', roughness: 0.95 })); b.position.set(gx - 0.6, 3.5, z + k * 1.2); g.add(b); const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), M({ color: '#e8556a', roughness: 0.9 })); f.position.set(gx - 0.75, 3.8, z + k * 1.2); g.add(f); } }); }
      else fz.forEach((z) => fwin(z, 3.4, 6.4, 5.6));
      // front door
      const doorMat = kind === 'Modern farmhouse' ? dark : M({ color: kind === 'Spanish stucco' ? '#6b3f22' : '#7a3b2a', roughness: 0.6 });
      if (kind === 'Modern farmhouse') { mkBox(g, 0.28, 7.6, 8.2, dark, gx, 3.8, 0, false); mkBox(g, 0.3, 7.2, 3.9, glass, gx - 0.06, 3.7, -2.0, false); mkBox(g, 0.3, 7.2, 3.9, glass, gx - 0.06, 3.7, 2.0, false); }
      else { mkBox(g, 0.28, 7.6, 5.4, frame, gx, 3.8, 0, false); mkBox(g, 0.3, 7.2, 4.8, doorMat, gx - 0.07, 3.6, 0, false); for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) mkBox(g, 0.1, 2.5, 1.7, M({ color: '#1b1b1b', transparent: true, opacity: 0.16 }), gx - 0.22, 2.4 + r * 3.0, -1.2 + k * 2.4, false); mkBox(g, 0.2, 0.3, 0.3, M({ color: '#d4af37', metalness: 0.8, roughness: 0.3 }), gx - 0.28, 3.6, 1.7, false); if (kind === 'Spanish stucco') { const a = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20, 0, Math.PI), doorMat); a.rotation.y = -Math.PI / 2; a.position.set(gx - 0.1, 7.2, 0); g.add(a); } }
      // entry: steps, and for some styles a porch
      mkBox(g, 2.4, 0.5, 8.0, concrete, gx - 1.2, 0.25, 0); mkBox(g, 1.6, 0.25, 7.0, concrete, gx - 2.6, 0.12, 0);
      if (kind === 'Craftsman bungalow' || kind === 'Modern farmhouse') {
        const px = -(depth / 2 + 3.4), pw = Math.min(kind === 'Craftsman bungalow' ? 14 : 16, L - 1);
        mkBox(g, 6.8, 0.5, pw, concrete, px, 0.25, 0);
        [-1, 1].forEach((s) => [0.45, 1].forEach((k) => {
          const z = s * (pw / 2 - 0.9) * k;
          if (kind === 'Craftsman bungalow') { mkBox(g, 1.5, 2.6, 1.5, M({ map: rp(T.stoneGrey(), 1, 1), roughness: 0.95 }), px - 2.7, 1.8, z); mkBox(g, 0.9, 6.2, 0.9, woodP, px - 2.7, 5.7, z); }
          else mkBox(g, 0.5, 8.6, 0.5, dark, px - 3.0, 4.8, z);
        }));
        if (kind === 'Craftsman bungalow') { const pr = gable(pw, 7.4, 2.8, 0.8, rm); pr.position.set(px, 9.1, 0); g.add(pr); for (let i = -6; i <= 6; i += 2) mkBox(g, 0.34, 0.34, 1.2, woodP, -(depth / 2 + 0.3), P.wh - 0.4, i * 3.2, false); }
        else { const pr = mkBox(g, 7.4, 0.35, pw + 1, rm, px - 0.2, 9.2, 0); pr.rotation.z = -0.12; }
      } else if (kind === 'Ranch') {
        mkBox(g, 5.2, 0.35, 9.0, rm, gx - 2.0, 8.3, 0); [-1, 1].forEach((s) => mkBox(g, 0.4, 8.0, 0.4, trim, gx - 4.4, 4.1, s * 4.0));
      }
      // porch lamps beside the door
      [-1, 1].forEach((s) => { const z = s * (kind === 'Modern farmhouse' ? 5.4 : 3.8); mkBox(g, 0.3, 0.7, 0.4, dark, gx - 0.3, 6.6, z, false); const bl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), lampMat()); bl.position.set(gx - 0.55, 6.5, z); g.add(bl); });
      // gutters and downpipes along both eaves
      const ex2 = depth / 2 + P.over - 0.35;
      [-1, 1].forEach((s) => { mkBox(g, 0.35, 0.4, L + P.over * 2 - 0.4, gutterM, s * ex2, P.wh - 0.15, 0, false); [-1, 1].forEach((z) => { const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, P.wh - 0.4, 8), gutterM); dp.position.set(s * (depth / 2 + 0.2), (P.wh - 0.4) / 2, z * (L / 2 - 0.8)); g.add(dp); }); });
    }
    return g;
  };

  // ---------- our house (replaces the original block) ----------
  const ours = new THREE.Group(); world.add(ours);
  let ourKey = '';
  const buildOurs = (S) => {
    ours.clear();
    const st = S.houseStyle || 'Ranch', wc = WALL[S.wallColor] || WALL[DEF[st][0]], rc = ROOF[S.roofColor] || ROOF[DEF[st][1]];
    const L = S.d + 30, g = houseModel(st, L, wc, rc, c.glassMat, c.trimMat); ours.add(g); ours.position.set(-S.w / 2 - 8.2, 0, 0);
    // from the street gate to the door (the front fence sits 18.8 ft in front of the wall centre)
    const ent = new THREE.Group(); ours.add(ent);
    const slabM = M({ map: rp(T.stoneGrey(), 1, 1), roughness: 0.95 }), R = rndf(21);
    for (let x = -10.2; x > -18.4; x -= 2.5) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 3.0), slabM); s.position.set(x, 0.14, (R() - 0.5) * 0.3); s.rotation.y = (R() - 0.5) * 0.1; s.receiveShadow = true; ent.add(s); }
    [[-12.5, -2.6], [-12.5, 2.6], [-16.0, -2.6], [-16.0, 2.6]].forEach(([x, z]) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), dark); post.position.set(x, 0.6, z); ent.add(post); const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), lampMat()); top.position.set(x, 1.25, z); ent.add(top); });
    { const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 8), woodP); mp.position.set(-17.2, 1.6, 4.2); ent.add(mp); const mb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 1.3), dark); mb.position.set(-17.2, 3.4, 4.2); ent.add(mb); const fl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), M({ color: '#c33', roughness: 0.6 })); fl.position.set(-17.2, 3.7, 3.7); ent.add(fl); }
    const bedM = M({ color: '#3b2a1c', roughness: 1 }), leaf = M({ color: '#3f8a26', roughness: 0.95 }), leaf2 = M({ color: '#5aa534', roughness: 0.95 }), bloom = M({ color: '#f2a1c0', roughness: 0.9 }), white = M({ color: '#f6f1e2', roughness: 0.9 });
    for (let z = -L / 2 + 3; z <= L / 2 - 3; z += 3.4) {
      if (Math.abs(z) < (st === 'Craftsman bungalow' || st === 'Modern farmhouse' ? 9 : 6)) continue;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 3.0), bedM); bed.position.set(-10.4, 0.2, z); ent.add(bed);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(1.0 + R() * 0.4, 10, 8), R() > 0.5 ? leaf : leaf2); sh.position.set(-10.2, 1.2, z + (R() - 0.5)); sh.scale.y = 0.85; sh.castShadow = true; ent.add(sh);
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.17, 6, 5), R() > 0.4 ? bloom : white); f.position.set(-11.3 + (R() - 0.5) * 0.6, 0.55 + R() * 0.4, z + (R() - 0.5) * 2.4); ent.add(f); }
    }
  };

  // ---------- the neighbourhood ----------
  const hood = new THREE.Group(); world.add(hood);
  let hoodKey = '';
  const lawnMat = M({ map: rp(T.grass(), 8, 8), color: '#b9d19b', roughness: 1 });
  const treeParts = {};
  const mkInst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.receiveShadow = false; hood.add(m); return m; };
  const buildHood = (S) => {
    hood.clear();
    const W = S.w, D = S.d, R = rndf(1234), xBack = W / 2, house = { len: 34, depth: 16 };
    const plane = (x, z, w, d, m, y = -0.02) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; hood.add(o); return o; };
    const ourLen = D + 30, gap = 9, nz = ourLen / 2 + gap + house.len / 2, hx = -W / 2 - 8.2;
    // lot grass: the side areas, neighbours' back lawns, the lawn behind our back fence
    plane(0, 0, W + 8, ourLen + 10, lawnMat, -0.03);
    [-1, 1].forEach((s) => plane(0, s * (nz + 2), W + 8, house.len + 12, lawnMat, -0.03));
    plane(xBack + 18, 0, 36, 190, lawnMat, -0.03);
    // street in front of the houses (west): front lawns, pavement, road, pavement, opposite lawns
    const frontL = -W / 2 - 16.2, pv1 = -W / 2 - 30, roadX = pv1 - 14.6, pv2 = pv1 - 29.2;
    plane((frontL + pv1) / 2 + 1.3, 0, frontL - pv1 - 2.6, 420, lawnMat, -0.03);
    plane(pv1, 0, 5.2, 420, M({ color: '#c9c6bd', roughness: 1 }), -0.01);
    plane(roadX, 0, 24, 420, M({ map: rp(asphalt, 4, 40), roughness: 0.95 }), -0.015);
    plane(roadX, 0, 0.35, 420, M({ color: '#e8d27a', roughness: 0.9 }), -0.005);
    plane(pv2, 0, 5.2, 420, M({ color: '#c9c6bd', roughness: 1 }), -0.01);
    plane(pv2 - 36, 0, 66, 420, lawnMat, -0.03);
    // neighbouring houses: next door either side, one behind the back fence, two across the street
    const pal = [['Craftsman bungalow', '#d8c9a6', '#6b4e38'], ['Spanish stucco', '#eadfce', '#c9622f'], ['Ranch', '#b9c4cf', '#3b3f44'], ['Modern farmhouse', '#f3f1ea', '#2a2c2e'], ['Ranch', '#d9b8a0', '#5b4a3d'], ['Craftsman bungalow', '#8fa08a', '#4b4036']];
    const place = (i, x, z, ry, len) => { const p = pal[i % pal.length]; const g = houseModel(p[0], len, p[1], p[2], c.glassMat, c.trimMat); g.position.set(x, 0, z); g.rotation.y = ry; if (i > 1) g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); hood.add(g); return g; };
    place(0, hx, -nz, 0, house.len); place(1, hx, nz, 0, house.len);
    place(2, xBack + 42, -26, Math.PI, 36); place(3, xBack + 42, 34, Math.PI, 36);
    place(4, pv2 - 24, -34, 0, 34); place(5, pv2 - 24, 38, 0, 34);
    // driveway beside next door, pavement crossing, low fences along the lot lines
    plane(hx - 14, -nz + 3, 18, 8, M({ color: '#bdb9ae', roughness: 1 }), -0.01);
    const fenceM = M({ color: '#e9e5da', roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.0, ourLen + 40), M({ color: '#8d6a47', roughness: 0.9 })); back.position.set(xBack + 1.8, 3, 0); back.castShadow = true; hood.add(back);
    // trees (instanced): round trees, palms and cypress
    const TN = low ? 14 : 30;
    const trunkI = mkInst(new THREE.CylinderGeometry(0.35, 0.55, 1, 7), M({ color: '#5a4332', roughness: 1 }), TN);
    const blobI = mkInst(new THREE.IcosahedronGeometry(1, 1), M({ color: '#ffffff', roughness: 0.95 }), TN * 4);
    const coneI = mkInst(new THREE.ConeGeometry(1, 1, 8), M({ color: '#ffffff', roughness: 0.95 }), 24);
    const frondI = mkInst(new THREE.ConeGeometry(0.42, 7, 4), M({ color: '#4d7a32', roughness: 0.9 }), 16 * 10);
    const dm = new THREE.Object3D(), col = new THREE.Color();
    let ti = 0, bi = 0, ci = 0, fi = 0;
    const clear = (x, z) => x > -W / 2 - 17 && x < W / 2 + 3 && Math.abs(z) < ourLen / 2 + 1;
    const spots = [];
    for (let i = 0; i < TN * 3 && spots.length < TN; i++) { const x = (R() - 0.2) * (W + 120) - 40, z = (R() - 0.5) * 220; if (clear(x, z)) continue; if (x < frontL - 4 && x > pv2 - 8) continue; if (Math.abs(z) > nz - house.len / 2 - 2 && Math.abs(z) < nz + house.len / 2 + 2 && x < xBack + 8 && x > hx - 12) continue; spots.push([x, z]); }
    spots.forEach(([x, z], i) => {
      const kind = i % 6 === 0 ? 'palm' : i % 5 === 0 ? 'cypress' : 'round', s = 0.8 + R() * 0.6;
      if (kind === 'round') { const h = 5 + R() * 3; dm.position.set(x, h / 2, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, h, 1); dm.updateMatrix(); trunkI.setMatrixAt(ti++, dm.matrix); for (let b = 0; b < 3 && bi < TN * 4; b++) { const r = (3 + R() * 2) * s; dm.position.set(x + (R() - 0.5) * 3, h + 1 + b * 0.6 + R(), z + (R() - 0.5) * 3); dm.scale.set(r, r * 0.85, r); dm.updateMatrix(); blobI.setMatrixAt(bi, dm.matrix); col.setHSL(0.27 + R() * 0.06, 0.5, 0.28 + R() * 0.12); blobI.setColorAt(bi++, col); } }
      else if (kind === 'cypress' && ci < 24) { const h = 14 + R() * 6; dm.position.set(x, h / 2, z); dm.scale.set(2.2 * s, h, 2.2 * s); dm.updateMatrix(); coneI.setMatrixAt(ci, dm.matrix); col.setHSL(0.3, 0.45, 0.2 + R() * 0.06); coneI.setColorAt(ci++, col); }
      else if (kind === 'palm' && fi < 16 * 9) { const h = 15 + R() * 8; dm.position.set(x, h / 2, z); dm.rotation.set(0, 0, 0); dm.scale.set(0.8, h, 0.8); dm.updateMatrix(); if (ti < TN) trunkI.setMatrixAt(ti++, dm.matrix); for (let f = 0; f < 9 && fi < 16 * 10; f++) { const a = (f / 9) * Math.PI * 2; dm.position.set(x + Math.cos(a) * 2.6, h + 0.2, z + Math.sin(a) * 2.6); dm.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); dm.scale.set(1.2, 0.8, 0.6); dm.updateMatrix(); frondI.setMatrixAt(fi++, dm.matrix); } }
    });
    trunkI.count = ti; blobI.count = bi; coneI.count = ci; frondI.count = fi;
    [trunkI, blobI, coneI, frondI].forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    // hedges along the back lawn and between lots
    const hedge = M({ color: '#3c6f2a', roughness: 1 });
    [[xBack + 4, -18], [xBack + 4, 22], [xBack + 4, 60], [xBack + 4, -60]].forEach(([x, z]) => { const h = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.4, 22), hedge); h.position.set(x, 1.7, z); h.castShadow = true; hood.add(h); });
  };

  // ---------- mountain ridge on the horizon ----------
  const ridge = (radius, height, seed, base) => {
    const geo = new THREE.CylinderGeometry(radius, radius, height, 180, 1, true); const p = geo.attributes.position; const R = rndf(seed);
    const ph = [R() * 6, R() * 6, R() * 6, R() * 6];
    for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) { const a = Math.atan2(p.getZ(i), p.getX(i)); const north = Math.max(0, -Math.sin(a)); p.setY(i, height / 2 + base + (Math.sin(a * 3 + ph[0]) * 0.4 + Math.sin(a * 7 + ph[1]) * 0.28 + Math.sin(a * 13 + ph[2]) * 0.16 + Math.sin(a * 29 + ph[3]) * 0.07 + 0.7) * (22 + 46 * north)); } else p.setY(i, -2); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#8394aa', side: THREE.DoubleSide, fog: true })); m.position.y = 0; m.frustumCulled = false; scene.add(m); return m;
  };
  const far = ridge(445, 60, 11, 6), near = ridge(405, 40, 23, 0);

  // ---------- hooks ----------
  const tint = (night) => { const h = c.skyU.hor.value, t = c.skyU.top.value; const f = new THREE.Color().copy(h).lerp(new THREE.Color('#6f86a2'), 0.6); const n = new THREE.Color().copy(h).lerp(new THREE.Color('#4a6458'), 0.7).multiplyScalar(0.8); const dim = 1 - night * 0.82; far.material.color.copy(f).multiplyScalar(dim); near.material.color.copy(n).multiplyScalar(dim); };
  hooks.sun.push((t, night) => { tint(night); lampMats.forEach((m) => { m.emissiveIntensity = 0.3 + night * 2.4; }); });
  hooks.frame.push(() => {
    const S = S0(); c.houseGroup.visible = false;
    const k = `${S.w}x${S.d}|${S.houseStyle}|${S.wallColor}|${S.roofColor}`;
    if (k !== ourKey) { ourKey = k; buildOurs(S); mark(); }
    const hk = `${S.w}x${S.d}`;
    if (hk !== hoodKey) { hoodKey = hk; buildHood(S); mark(); }
  });
  c.hoodHide = [ours, hood, far, near];

  // ---------- thumbnails for the house styles ----------
  const TW = 264, TH = 198;
  const tScene = new THREE.Scene(); tScene.background = new THREE.Color('#dce8f0');
  tScene.add(new THREE.HemisphereLight('#ffffff', '#8a7a5a', 1.15));
  const tSun = new THREE.DirectionalLight('#fff4e0', 2.4); tSun.position.set(-8, 20, 24); tScene.add(tSun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(90, 40), M({ color: '#7bb04a', roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; tScene.add(floor);
  const tCam = new THREE.PerspectiveCamera(30, TW / TH, 1, 500);
  const thumbs = {};
  const makeThumbs = () => {
    const old = { size: renderer.getSize(new THREE.Vector2()), pr: renderer.getPixelRatio() };
    renderer.setPixelRatio(1); renderer.setSize(TW, TH, false); tScene.environment = scene.environment; tScene.environmentIntensity = 0.55;
    STYLES.forEach((st) => {
      const g = houseModel(st, 34, WALL[DEF[st][0]], ROOF[DEF[st][1]], c.glassMat, c.trimMat); const hold = new THREE.Group(); hold.add(g); tScene.add(hold);
      tCam.position.set(52, 24, 44); tCam.lookAt(-2, 5, 0);
      renderer.render(tScene, tCam); const c2 = document.createElement('canvas'); c2.width = TW; c2.height = TH; c2.getContext('2d').drawImage(renderer.domElement, 0, 0, TW, TH);
      thumbs['house|' + st] = c2.toDataURL('image/jpeg', 0.86); tScene.remove(hold);
    });
    renderer.setPixelRatio(old.pr); renderer.setSize(old.size.x, old.size.y, false); mark();
    if (api.setThumbs) api.setThumbs(thumbs);
  };
  setTimeout(() => { c.updateNow(); setTimeout(makeThumbs, 900); }, 2200);
}
