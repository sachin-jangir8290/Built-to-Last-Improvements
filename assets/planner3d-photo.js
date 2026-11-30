// Stage 3: use the visitor's own photo as the backdrop. The photo is read in the browser and never uploaded.
export function attach(c) {
  const { THREE, scene, groups, renderer, controls, hooks, art, wrap, api, mark } = c;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.hidden = true; input.setAttribute('aria-label', 'Choose a photo of your yard');
  wrap.appendChild(input);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.4 }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.03; catcher.receiveShadow = true; catcher.visible = false; scene.add(catcher);
  let on = false, url = null;
  const hideList = () => [c.sky, c.ground, c.lawn, c.blades, c.houseGroup, c.fenceGroup, c.edging, c.slabG, c.shrubG, ...(c.yardExtras || []), ...(c.hoodHide || [])].filter(Boolean);
  const btn = () => document.getElementById('pl-photo');
  const enter = (file) => {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      on = true; c.photoImg = im; wrap.style.backgroundImage = `url("${url}")`; wrap.classList.add('has-photo'); art.classList.add('is-photo');
      catcher.visible = true; renderer.setClearColor(0x000000, 0); controls.enableRotate = false; c.setUserMoved(true);
      c.setCam(0.0, 0.95, c.frameDist() * 1.0, true);
      if (btn()) btn().setAttribute('aria-pressed', 'true');
      api.say('Photo added. Move your items over it. Your photo stays on this device.'); mark();
    };
    im.onerror = () => { api.say('That file could not be read as a picture.'); };
    im.src = url;
  };
  const exit = () => {
    on = false; c.photoImg = null; wrap.style.backgroundImage = ''; wrap.classList.remove('has-photo'); art.classList.remove('is-photo');
    catcher.visible = false; controls.enableRotate = true; c.setUserMoved(false);
    if (btn()) btn().setAttribute('aria-pressed', 'false');
    c.updateNow(); c.frameCamera(true); api.say('Photo removed.'); mark();
  };
  input.addEventListener('change', () => { const f = input.files && input.files[0]; if (f) enter(f); input.value = ''; });
  hooks.frame.push(() => { if (on) hideList().forEach((o) => { if (o.visible) o.visible = false; }); });
  c.expose('photo', () => { if (on) { exit(); return false; } input.click(); return false; });
}
