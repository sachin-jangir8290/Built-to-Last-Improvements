// Stage 4: optional ambient sound, generated in the browser (no audio files). Off until the visitor turns it on.
export function attach(c) {
  const { groups, S0, api } = c;
  let ac = null, master = null, on = false, timer = null;
  const nodes = {};
  const build = () => {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const noise = () => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    // water: filtered noise with a slow swell
    const wg = ac.createGain(); wg.gain.value = 0; const wb = ac.createBiquadFilter(); wb.type = 'bandpass'; wb.frequency.value = 900; wb.Q.value = 0.6;
    noise().connect(wb); wb.connect(wg); wg.connect(master);
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.35; const ld = ac.createGain(); ld.gain.value = 250; lfo.connect(ld); ld.connect(wb.frequency); lfo.start();
    // fire: low rumble and short crackles
    const fg = ac.createGain(); fg.gain.value = 0; const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 420; noise().connect(fl); fl.connect(fg); fg.connect(master);
    const cg = ac.createGain(); cg.gain.value = 0; const ch = ac.createBiquadFilter(); ch.type = 'highpass'; ch.frequency.value = 1800; noise().connect(ch); ch.connect(cg); cg.connect(master);
    // rain: bright noise
    const rg = ac.createGain(); rg.gain.value = 0; const rh = ac.createBiquadFilter(); rh.type = 'highpass'; rh.frequency.value = 2200; noise().connect(rh); rh.connect(rg); rg.connect(master);
    // crickets at night: two pulsing tones
    const kg = ac.createGain(); kg.gain.value = 0; kg.connect(master);
    [4200, 4650].forEach((f, i) => { const o = ac.createOscillator(); o.frequency.value = f; const g = ac.createGain(); g.gain.value = 0; o.connect(g); g.connect(kg); o.start(); const p = ac.createOscillator(); p.type = 'square'; p.frequency.value = 6 + i * 1.4; const pg = ac.createGain(); pg.gain.value = 0.05; p.connect(pg); pg.connect(g.gain); p.start(); });
    Object.assign(nodes, { wg, fg, cg, rg, kg });
    return true;
  };
  const tick = () => {
    if (!on || !ac) return;
    const S = S0(), t = ac.currentTime, night = c.api.night || 0;
    const pond = groups.pond.visible, fire = groups.firepit.visible, rain = !!S.rain;
    nodes.wg.gain.setTargetAtTime(pond ? 0.22 : 0, t, 0.4);
    nodes.fg.gain.setTargetAtTime(fire ? 0.12 : 0, t, 0.4);
    if (fire && Math.random() < 0.55) nodes.cg.gain.setTargetAtTime(0.03 + Math.random() * 0.09, t, 0.004); else nodes.cg.gain.setTargetAtTime(0, t + 0.02, 0.03);
    nodes.rg.gain.setTargetAtTime(rain ? 0.1 : 0, t, 0.4);
    nodes.kg.gain.setTargetAtTime(night > 0.45 && !rain ? 0.05 : 0, t, 0.8);
  };
  const toggle = () => {
    if (!on) {
      if (!ac && !build()) { api.say('Sound is not available on this device.'); return false; }
      ac.resume(); on = true; master.gain.setTargetAtTime(0.9, ac.currentTime, 0.3); timer = setInterval(tick, 110); tick();
      api.say('Sound on. Water, fire and night sounds follow your yard.');
    } else {
      on = false; clearInterval(timer); master.gain.setTargetAtTime(0, ac.currentTime, 0.2); api.say('Sound off.');
    }
    return on;
  };
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (on) ac.resume(); });
  c.expose('sound', toggle);
}
