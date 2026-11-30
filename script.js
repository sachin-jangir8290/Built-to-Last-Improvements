const menuButton = document.querySelector('.menu-toggle');
const mobileNavigation = document.querySelector('.mobile-nav');
const siteHeader = document.querySelector('.site-header');

// Add motion as progressive enhancement; the page remains fully visible without JS.
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const revealTargets = [
  '.hero-copy', '.hero-image-wrap', '.services-heading', '.service-card',
  '.services-all', '.about-copy', '.about-photo-wrap', '.about-link',
  '.work-heading', '.work-card', '.work-all', '.area-heading', '.area-list li',
  '.faq-item', '.faq-intro', '.contact-copy', '.contact-panel'
].flatMap((selector) => Array.from(document.querySelectorAll(selector)));

if (!prefersReducedMotion.matches && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('motion-ready');
  revealTargets.forEach((element, index) => {
    element.classList.add('motion-reveal');
    if (element.matches('.service-card, .area-list li')) {
      element.style.setProperty('--reveal-delay', `${(index % 6) * 55}ms`);
    }
  });

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });

  revealTargets.forEach((element) => revealObserver.observe(element));
}

const setHeaderScrollState = () => {
  siteHeader.classList.toggle('is-scrolled', window.scrollY > 12);
};

window.addEventListener('scroll', setHeaderScrollState, { passive: true });
setHeaderScrollState();

menuButton.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
  mobileNavigation.classList.toggle('open', !isOpen);
});

mobileNavigation.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    mobileNavigation.classList.remove('open');
  });
});

document.querySelectorAll('.faq-item').forEach((item) => {
  item.addEventListener('toggle', () => {
    if (!item.open) return;
    document.querySelectorAll('.faq-item').forEach((otherItem) => {
      if (otherItem !== item) otherItem.open = false;
    });
  });
});

// ---- V2 homepage layer: hero word stagger, reveals for new sections, contact form ----
(() => {
  if (!prefersReducedMotion.matches) {
    if (document.documentElement.classList.contains('motion-ready') && 'IntersectionObserver' in window) {
      const targets = Array.from(document.querySelectorAll('.proof-head, .proof-stats li, .proof-photos figure, .case-section, .case-copy, .case-card, .contact-form, .contact-info, .planter-wrap, .blog-head, .blog-card, .blog-all, .trust-item, .why-card, .how-steps li, .ab2 .about-points li, .ab-media, .how-head, .area-side'));
      targets.forEach((el, i) => {
        el.classList.add('motion-reveal');
        if (el.matches('.proof-stats li, .proof-photos figure, .blog-card, .why-card, .how-steps li, .trust-item, .ab2 .about-points li')) el.style.setProperty('--reveal-delay', `${(i % 4) * 70}ms`);
      });
      const io = new IntersectionObserver((entries, obs) => {
        entries.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add('is-visible'); obs.unobserve(e.target); });
      }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
      targets.forEach((el) => io.observe(el));
    }
  }

  // Contact form: progress, inline validation, then opens the visitor's email app (no server needed).
  const form = document.querySelector('form[data-mailto]');
  if (form) {
    const fields = Array.from(form.querySelectorAll('.cf-field[data-msg]'));
    const bar = form.querySelector('.cf-progress i');
    const status = form.querySelector('.cf-status');
    const label = form.querySelector('.cf-label');
    const control = (f) => f.querySelector('input,select');
    const check = (f) => {
      const c = control(f);
      let ok = c.value.trim() !== '';
      if (ok && c.type === 'tel') ok = c.value.replace(/\D/g, '').length >= 7;
      return ok;
    };
    const paint = (f, showError) => {
      const c = control(f), ok = check(f);
      f.classList.toggle('is-valid', ok);
      f.classList.toggle('has-value', c.value.trim() !== '');
      const show = showError && !ok;
      if (show && !f.classList.contains('has-error')) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
      f.classList.toggle('has-error', show);
      c.setAttribute('aria-invalid', show ? 'true' : 'false');
      f.querySelector('.cf-err').textContent = show ? f.dataset.msg : '';
    };
    const progress = () => { const done = fields.filter(check).length; if (bar) form.style.setProperty('--p', (done / fields.length).toFixed(3)); if (!form.querySelector('.has-error')) status.textContent = ''; };
    fields.forEach((f) => {
      const c = control(f);
      c.addEventListener('input', () => { paint(f, f.classList.contains('has-error')); progress(); });
      c.addEventListener('change', () => { paint(f, f.classList.contains('has-error')); progress(); });
      c.addEventListener('blur', () => { if (c.value.trim() !== '') paint(f, true); else f.classList.remove('is-valid'); });
    });
    progress();
    // The form posts to the Review Widget endpoint (its script sends it in the background). If that script is blocked or the send fails,
    // fall back to the visitor's email app so no enquiry is lost.
    const viaEndpoint = () => (form.hasAttribute('data-rw-form') || /\/api\/f(\/|$)/.test(form.getAttribute('action') || '')) && !!window.ReviewWidgetForms;
    const openMail = () => {
      const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
      const subject = `Website inquiry: ${v('need')} in ${v('city')}`;
      const body = [`Name: ${v('name')}`, `Phone: ${v('phone')}`, `City: ${v('city')}`, `What do you need: ${v('need')}`, '', v('message')].concat(form.elements.sms_consent && form.elements.sms_consent.checked ? ['', 'SMS consent: Yes, I agree to receive SMS text messages.'] : []).join('\n');
      form.classList.add('is-sent');
      if (label) label.textContent = 'Opening your email app…';
      window.location.href = `mailto:BTLimprovements@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setTimeout(() => { form.classList.remove('is-sent'); if (label) label.textContent = 'Send it to Ryan'; }, 6000);
    };
    form.addEventListener('rw:error', () => { status.textContent = 'We could not send that just now, so your email app will open instead.'; setTimeout(openMail, 900); });
    form.addEventListener('submit', (e) => {
      let first = null;
      fields.forEach((f) => { paint(f, true); if (!first && !check(f)) first = f; });
      progress();
      if (first) { e.preventDefault(); e.stopImmediatePropagation(); control(first).focus(); return; }
      if (viaEndpoint()) return; // valid: the Review Widget script takes it from here
      e.preventDefault();
      openMail();
    });
  }
})();

// ---- Rotating hero headline ----
(() => {
  const h1 = document.querySelector('h1.rot');
  if (!h1) return;
  const slides = Array.from(h1.querySelectorAll('.rot-slide'));
  const nameEl = document.querySelector('.rot-name');
  const countEl = document.querySelector('.rot-count');
  const bar = document.querySelector('.rot-bar');
  const heroCopy = h1.closest('.hero-copy');
  const reduce = prefersReducedMotion.matches;
  const DURATION = 4800;

  if (reduce || slides.length < 2) {
    if (bar) bar.hidden = true;
    return;
  }

  // Split every headline into words, each inside a mask, so they can rise in one by one.
  slides.forEach((slide) => {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const mask = document.createElement('span');
            mask.className = 'w';
            const inner = document.createElement('span');
            inner.className = 'wi';
            inner.style.setProperty('--i', i++);
            inner.textContent = part;
            mask.append(inner);
            frag.append(mask);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    };
    const img = slide.querySelector('.rot-img');
    const words = slide.querySelectorAll('.w');
    walk(slide);
    const all = slide.querySelectorAll('.w');
    const lastWord = all[all.length - 1];
    if (img && lastWord) {
      const group = document.createElement('span');
      group.className = 'rot-end';
      const target = lastWord.closest('mark') || lastWord;
      target.replaceWith(group);
      group.append(target, img);
      slide.style.setProperty('--img-delay', `${150 + (all.length - 1) * 70 + 650}ms`);
    }
  });

  const fitHeight = (animate) => {
    if (!animate) h1.classList.add('no-anim');
    const active = slides.find((s) => s.classList.contains('is-active')) || slides[0];
    h1.style.height = `${active.offsetHeight}px`;
    if (!animate) { void h1.offsetHeight; h1.classList.remove('no-anim'); }
  };
  let index = 0;
  let timer = null;
  let hoverPaused = false;
  let offscreen = false;

  const restartBar = () => {
    if (!bar) return;
    bar.classList.remove('run');
    void bar.offsetWidth;
    bar.classList.add('run');
  };

  const show = (next, first) => {
    const prev = index;
    index = (next + slides.length) % slides.length;
    if (!first) {
      slides[prev].classList.remove('is-active');
      slides[prev].classList.add('is-leaving');
      const leaving = slides[prev];
      setTimeout(() => { leaving.classList.remove('is-leaving'); }, 700);
    }
    slides[index].classList.remove('is-leaving');
    slides[index].classList.add('is-active');
    if (nameEl) nameEl.textContent = slides[index].dataset.tag;
    if (countEl) countEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    fitHeight(!first);
    restartBar();
  };

  const stop = () => { clearInterval(timer); timer = null; if (bar) bar.classList.add('paused'); };
  const start = () => {
    if (timer || hoverPaused || offscreen || document.hidden) return;
    if (bar) bar.classList.remove('paused');
    timer = setInterval(() => show(index + 1), DURATION);
  };
  const sync = () => { stop(); start(); };

  h1.classList.add('rot-js');
  slides.forEach((s) => s.classList.remove('is-active'));
  void h1.offsetWidth;
  show(0, true);
  start();

  if (heroCopy) {
    heroCopy.addEventListener('mouseenter', () => { hoverPaused = true; sync(); });
    heroCopy.addEventListener('mouseleave', () => { hoverPaused = false; sync(); });
    heroCopy.addEventListener('focusin', () => { hoverPaused = true; sync(); });
    heroCopy.addEventListener('focusout', () => { hoverPaused = false; sync(); });
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', () => fitHeight(false));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitHeight(false));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { offscreen = !entries[0].isIntersecting; sync(); }, { threshold: 0.2 }).observe(h1);
  }
})();

// ---- Services: show the first three tiles, "View More" reveals the rest ----
(() => {
  const more = document.getElementById('sg-more');
  const btn = document.querySelector('.sg-btn');
  if (!more || !btn) return;
  const holder = btn.parentElement;
  const cards = Array.from(more.querySelectorAll('.service-card'));
  const reduce = prefersReducedMotion.matches;
  cards.forEach((c, i) => c.style.setProperty('--k', i));
  more.classList.add('is-ready');
  more.setAttribute('inert', '');
  more.setAttribute('aria-hidden', 'true');
  holder.hidden = false;
  btn.addEventListener('click', () => {
    if (more.classList.contains('is-open')) return;
    btn.setAttribute('aria-expanded', 'true');
    more.removeAttribute('inert');
    more.removeAttribute('aria-hidden');
    cards.forEach((c) => c.classList.add('is-visible'));
    more.classList.add('is-open');
    holder.classList.add('is-gone');
    const finish = () => {
      more.classList.add('is-done');
      holder.hidden = true;
      if (cards[0]) cards[0].focus({ preventScroll: true });
    };
    if (reduce) finish(); else setTimeout(finish, 1300);
  });
})();

// ---- Trust bar: count the "14" up once when it scrolls into view ----
(() => {
  const el = document.querySelector('.ti-count');
  if (!el || prefersReducedMotion.matches || !('IntersectionObserver' in window)) return;
  const to = +el.dataset.to;
  const io = new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    obs.disconnect();
    let t0 = null;
    const step = (ts) => {
      if (!t0) t0 = ts;
      const p = Math.min(1, (ts - t0) / 1100);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    el.textContent = '0';
    requestAnimationFrame(step);
  }, { threshold: 0.6 });
  io.observe(el);
})();

// ---- Trust bar: one soft shine when it first scrolls into view ----
(() => {
  const bar = document.querySelector('.trust-bar');
  if (!bar || prefersReducedMotion.matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { bar.classList.add('is-seen'); o.disconnect(); } }, { threshold: 0.5 });
  io.observe(bar);
})();

// ---- Stats tiles: count up once when the row scrolls into view ----
(() => {
  const list = document.querySelector('.ps2');
  if (!list) return;
  const nums = Array.from(list.querySelectorAll('.ps-n'));
  const reduce = prefersReducedMotion.matches;
  if (reduce || !('IntersectionObserver' in window)) { list.classList.add('is-seen'); return; }
  nums.forEach((n) => { n.textContent = '0'; });
  const io = new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    obs.disconnect();
    list.classList.add('is-seen');
    nums.forEach((n) => {
      const to = +n.dataset.to;
      if (to <= 1) { n.textContent = String(to); return; }
      let t0 = null;
      const step = (ts) => {
        if (!t0) t0 = ts;
        const p = Math.min(1, (ts - t0) / 1300);
        n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.4 });
  io.observe(list);
})();

// ---- Where we work: line the second paragraph up with the first (desktop only) ----
(() => {
  const top = document.querySelector('.area-top');
  const lead = top && top.querySelector('.area-lead');
  const side = top && top.querySelector('.area-side');
  if (!lead || !side) return;
  const fit = () => {
    top.style.removeProperty('--p2-offset');
    if (window.innerWidth <= 1100) return;
    const off = lead.getBoundingClientRect().top - side.getBoundingClientRect().top;
    top.style.setProperty('--p2-offset', Math.max(0, Math.round(off)) + 'px');
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

// ---- Project planner: live SVG yard, drag to place, sun, undo, save, PNG, then fills the contact form ----
(() => {
  const root = document.querySelector('[data-planner]');
  if (!root) return;
  const $ = (s, r = root) => r.querySelector(s);
  const $$ = (s, r = root) => Array.from(r.querySelectorAll(s));
  const reduce = prefersReducedMotion.matches;
  const art = $('.pl-art'), svgEl = $('.pl-scene'), cap = $('.pl-caption');
  const steps = $$('.pl-step'), dots = $$('.pl-dots i'), dotsEl = $('.pl-dots');
  const no = $('.pl-step-no'), next = $('.pl-next'), back = $('.pl-back');
  const LAST = steps.length - 1;
  let view3d = null;
  const X0 = 130, Y0 = 70, NS = 'http://www.w3.org/2000/svg', KEY = 'btl-planner-v1';
  const yds = $$('.yd'), roofs = $$('.rf'), lsEls = $$('.ls'), eave = $('.eave'), eave2 = $('.eave2'), land = $('.land');
  const slabsEl = $('.slabs'), shrubsEl = $('.shrubs');
  const PP = { Hydrangea: 0.3, Lavender: 0.48, Grasses: 0.66, 'Japanese maple': 0.86 };
  const GROUP = { patio: 'set', pergola: 'set', dining: 'set', firepit: 'firepit', pond: 'pond' };
  const RAD = { set: [60, 44], firepit: [50, 50], pond: [52, 42] };
  const defaults = () => ({ w: 30, d: 20, style: '', feats: [], mat: 'Pavers', plants: [], notes: [], contact: '', city: '', sun: 40, season: 'summer', rain: false, opts: {}, houseStyle: 'Ranch', wallColor: 'Warm white', roofColor: 'Slate', fenceStyle: 'Cedar', gate: false, trim: 'White', rot: { set: 0, firepit: 0, pond: 0 }, scl: { set: 1, firepit: 1, pond: 1 }, pos: { set: [0.22, 0.34], firepit: [0.62, 0.3], pond: [0.76, 0.74] } });
  let S = defaults();
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k])); parent.appendChild(e); return e; };
  const slabPts = [[0.42, 0.88], [0.52, 0.8], [0.62, 0.72], [0.72, 0.64], [0.82, 0.56]];
  const slabs = slabPts.map(() => mk('rect', { width: 28, height: 16, rx: 3, x: -14, y: -8, fill: 'url(#p-stonegrey)', stroke: '#d9d2c0', 'stroke-width': 1.2, filter: 'url(#shs)' }, slabsEl));
  const shrubs = [[0.07, 0.88, 11], [0.14, 0.93, 8], [0.93, 0.9, 12], [0.5, 0.95, 8], [0.95, 0.4, 9]].map((p) => ({ el: mk('circle', { r: p[2] + 3, fill: 'url(#bushG)', filter: 'url(#shd)' }, shrubsEl), p }));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dimsPx = () => ({ W: 170 + ((S.w - 10) / 50) * 270, H: 130 + ((S.d - 8) / 32) * 180 });
  let cW = dimsPx().W, cH = dimsPx().H, raf;
  const scaleOf = (W, H) => 0.55 + 0.45 * Math.min(W / 440, H / 310);
  const has = (arr, v) => arr.indexOf(v) > -1;
  const toggle = (arr, v) => { const i = arr.indexOf(v); i > -1 ? arr.splice(i, 1) : arr.push(v); };
  const groupOn = (g) => (g === 'set' ? ['patio', 'pergola', 'dining'].some((f) => has(S.feats, f)) : has(S.feats, g));

  // ---------- layout ----------
  const posPx = (g, W, H, sc) => {
    const r = RAD[g], hw = r[0] * sc, hh = r[1] * sc;
    return [clamp(S.pos[g][0] * W, hw + 8, W - hw - 8), clamp(S.pos[g][1] * H, hh + 8, H - hh - 8)];
  };
  const viewBoxFor = (W, H, ratio) => {
    const x1 = X0 - 80, x2 = X0 + W + 84, y1 = Y0 - 36, y2 = Y0 + H + 60;
    const cw = x2 - x1, ch = y2 - y1, wide = cw / ch > ratio;
    const vw = wide ? cw : ch * ratio, vh = wide ? cw / ratio : ch;
    return `${((x1 + x2) / 2 - vw / 2).toFixed(1)} ${((y1 + y2) / 2 - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  };
  const layout = (W, H) => {
    const sc = scaleOf(W, H);
    yds.forEach((r) => { r.setAttribute('width', Math.max(0, W)); r.setAttribute('height', Math.max(0, H)); });
    if (eave2) eave2.setAttribute('height', Math.max(0, H));
    roofs.concat(eave ? [eave] : []).forEach((r) => { r.setAttribute('y', Y0 - 900); r.setAttribute('height', H + 1800); });
    if (land) land.setAttribute('y', Y0 + H / 2 - 26);
    lsEls.forEach((l) => { l.setAttribute('width', Math.max(0, W - 24)); l.setAttribute('height', Math.max(0, H - 24)); });
    $$('.feat[data-f]').forEach((g) => {
      const f = g.dataset.f; if (!GROUP[f]) return;
      const p = posPx(GROUP[f], W, H, sc);
      g.setAttribute('transform', `translate(${X0 + p[0]} ${Y0 + p[1]}) scale(${sc})`);
    });
    $$('.pp').forEach((g) => { g.setAttribute('transform', `translate(${X0 + PP[g.dataset.p] * W} ${Y0 + clamp(0.1 * H, 24, 42)}) scale(${sc})`); });
    slabs.forEach((r, i) => r.setAttribute('transform', `translate(${X0 + slabPts[i][0] * W} ${Y0 + slabPts[i][1] * H}) rotate(-24) scale(${sc})`));
    shrubs.forEach((s) => { s.el.setAttribute('cx', X0 + s.p[0] * W); s.el.setAttribute('cy', Y0 + s.p[1] * H); });
    const yb = Y0 + H + 26, xr = X0 + W + 28;
    $('#tapeH').setAttribute('d', `M${X0} ${yb}H${X0 + W}M${X0} ${yb - 7}V${yb + 7}M${X0 + W} ${yb - 7}V${yb + 7}`);
    $('#tapeV').setAttribute('d', `M${xr} ${Y0}V${Y0 + H}M${xr - 7} ${Y0}H${xr + 7}M${xr - 7} ${Y0 + H}H${xr + 7}`);
    const put = (id, x, y, txt) => { const r = $('#' + id + 'r'); r.setAttribute('x', x - 31); r.setAttribute('y', y - 11); const t = $('#' + id + 't'); t.setAttribute('x', x); t.setAttribute('y', y + 4.5); t.textContent = txt; };
    put('tapeH', X0 + W / 2, yb, `${S.w} ft`); put('tapeV', xr, Y0 + H / 2, `${S.d + 30} ft`);
    const ratio = (svgEl.clientWidth && svgEl.clientHeight) ? svgEl.clientWidth / svgEl.clientHeight : 4 / 3;
    svgEl.setAttribute('viewBox', viewBoxFor(W, H, ratio));
  };
  const goto = () => {
    const { W, H } = dimsPx();
    cancelAnimationFrame(raf);
    if (reduce) { cW = W; cH = H; layout(cW, cH); return; }
    const a = cW, b = cH, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 340), e = 1 - Math.pow(1 - k, 3); cW = a + (W - a) * e; cH = b + (H - b) * e; layout(cW, cH); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };

  // ---------- sun ----------
  const shd = $$('#shd feDropShadow, #shs feDropShadow');
  const applySun = () => {
    const t = (S.sun - 50) / 50, a = Math.abs(t);
    const len = 4 + 9 * a, dx = -t * (3 + 9 * a), dy = 4 + 3 * a;
    shd.forEach((f, i) => { const k = i === 0 ? 1 : 0.4; f.setAttribute('dx', (dx * k).toFixed(2)); f.setAttribute('dy', (dy * k).toFixed(2)); f.setAttribute('stdDeviation', ((2.4 + 1.6 * a) * (i === 0 ? 1 : 0.4)).toFixed(2)); f.setAttribute('flood-opacity', (i === 0 ? 0.45 : 0.5) - 0.1 * a); });
    const night = Math.max(0, t);
    let tint;
    if (t <= 0) tint = `rgba(255,214,150,${(0.28 * a).toFixed(3)})`;
    else tint = `rgba(255,${Math.round(165 - 70 * t)},${Math.round(90 - 40 * t)},${(0.1 + 0.36 * t).toFixed(3)})`;
    art.style.setProperty('--stint', tint);
    art.style.setProperty('--night', night.toFixed(3));
  };

  // ---------- render from state ----------
  const rw = $('#pl-w'), rd = $('#pl-d'), rs = $('#pl-sun');
  const sliderFill = (el) => el.style.setProperty('--v', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
  const press = (sel, test) => $$(sel).forEach((b) => b.setAttribute('aria-pressed', test(b) ? 'true' : 'false'));
  const labelFeat = () => S.feats.map((f) => $(`.pl-feat[data-f="${f}"]`).dataset.v);
  const render = (sizeAnim) => {
    rw.value = S.w; rd.value = S.d + 30; rs.value = S.sun;
    $('#pl-wo').textContent = S.w + ' ft'; $('#pl-do').textContent = (S.d + 30) + ' ft'; $('#pl-ar').textContent = S.w * (S.d + 30);
    [rw, rd, rs].forEach(sliderFill);
    art.dataset.style = S.style;
    press('.pl-style', (b) => b.dataset.v === S.style);
    press('.pl-feat', (b) => has(S.feats, b.dataset.f));
    press('.pl-mat', (b) => b.dataset.v === S.mat);
    const mb = $$('.pl-mat').find((b) => b.dataset.v === S.mat); if (mb) art.dataset.mat = mb.dataset.m;
    press('.pl-plants .pl-chip', (b) => has(S.plants, b.dataset.v));
    press('.pl-note', (b) => has(S.notes, b.dataset.v));
    press('.pl-envb[data-season]', (b) => b.dataset.season === S.season);
    $('.pl-rain').setAttribute('aria-pressed', S.rain ? 'true' : 'false');
    press('.pl-fs', (b) => b.dataset.v === S.fenceStyle);
    press('.pl-hs', (b) => b.dataset.v === S.houseStyle);
    press('.pl-wc', (b) => b.dataset.v === S.wallColor);
    press('.pl-rc', (b) => b.dataset.v === S.roofColor);
    $('.pl-gate').setAttribute('aria-pressed', S.gate ? 'true' : 'false');
    $('.pl-gateopen').hidden = !(S.gate && view3d);
    press('.pl-trim', (b) => b.dataset.v === S.trim);
    $('.pl-fencebox').hidden = !has(S.feats, 'fence');
    $$('.pl-optgroup').forEach((g) => { g.hidden = !has(S.feats, g.dataset.f); });
    $$('.pl-optgroup .pl-optcard').forEach((b) => b.setAttribute('aria-pressed', optOf(b.dataset.f) === b.dataset.v ? 'true' : 'false'));
    press('.pl-contact', (b) => b.dataset.v === S.contact);
    $('#pl-city').value = S.city || '';
    $('.pl-send').disabled = !S.city;
    $$('.feat[data-f]').forEach((g) => g.classList.toggle('on', has(S.feats, g.dataset.f)));
    $$('.pp').forEach((g) => g.classList.toggle('on', has(S.plants, g.dataset.p)));
    applySun();
    if (sizeAnim === false) { const { W, H } = dimsPx(); cW = W; cH = H; layout(cW, cH); } else goto();
    updateNext();
    updateHint();
    if (view3d) view3d.update();
  };

  // ---------- history, save ----------
  let undo = [], redo = [], last = JSON.stringify(S), cur = 0;
  const btnU = $('#pl-undo'), btnR = $('#pl-redo');
  const store = (v) => { try { v === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch (e) { /* storage unavailable */ } };
  const save = () => store(JSON.stringify({ s: S, step: cur }));
  const hist = () => { btnU.disabled = !undo.length; btnR.disabled = !redo.length; };
  const commit = () => { const s = JSON.stringify(S); if (s === last) { save(); return; } undo.push(last); if (undo.length > 60) undo.shift(); last = s; redo = []; save(); hist(); };
  const restore = (str) => { S = Object.assign(defaults(), JSON.parse(str)); render(); save(); hist(); };
  btnU.addEventListener('click', () => { if (!undo.length) return; redo.push(last); last = undo.pop(); restore(last); cap.textContent = 'Undone.'; });
  btnR.addEventListener('click', () => { if (!redo.length) return; undo.push(last); last = redo.pop(); restore(last); cap.textContent = 'Redone.'; });
  $('#pl-reset').addEventListener('click', () => { S = defaults(); commit(); render(); show(0); cap.textContent = 'Plan reset. Undo brings it back.'; });

  // ---------- inputs ----------
  rw.addEventListener('input', () => { S.w = +rw.value; render(); cap.textContent = `${S.w} by ${S.d + 30} ft, about ${S.w * (S.d + 30)} sq ft.`; });
  rd.addEventListener('input', () => { S.d = +rd.value - 30; render(); cap.textContent = `${S.w} by ${S.d + 30} ft, about ${S.w * (S.d + 30)} sq ft.`; });
  rs.addEventListener('input', () => { S.sun = +rs.value; applySun(); sliderFill(rs); if (view3d) view3d.update(); });
  [rw, rd, rs].forEach((el) => el.addEventListener('change', commit));
  $$('.pl-style').forEach((b) => b.addEventListener('click', () => { S.style = b.dataset.v; render(); commit(); cap.textContent = `${S.style} style.`; }));
  const OPTS = {
    patio: ['Patio shape', ['Rectangular', 'L-shaped', 'Curved']],
    pergola: ['Pergola style', ['Classic', 'Slatted', 'Vine arbor']],
    dining: ['Dining table', ['Table for six', 'Round table for four', 'Long table for eight']],
    firepit: ['Fire pit style', ['Stone ring', 'Fire table', 'Seat wall']],
    pond: ['Pond style', ['Natural', 'Formal pool', 'Water bowl']],
    wall: ['Wall finish', ['Natural stone', 'Block', 'Board-formed']],
    planters: ['Planter material', ['Corten steel', 'Cedar', 'Stone']],
    path: ['Path material', ['Flagstone', 'Pavers', 'Gravel']],
  };
  const optOf = (f) => (S.opts && S.opts[f]) || OPTS[f][1][0];
  const optBox = document.createElement('div'); optBox.className = 'pl-optbox';
  Object.keys(OPTS).forEach((f) => {
    const g = document.createElement('div'); g.className = 'pl-optgroup'; g.dataset.f = f; g.hidden = true;
    g.innerHTML = `<p class="pl-hint">${OPTS[f][0]}</p><div class="pl-optcards">` + OPTS[f][1].map((v) => `<button type="button" class="pl-opt pl-optcard" data-f="${f}" data-v="${v}" aria-pressed="false"><span class="th"><img alt="" /></span><span class="nm">${v}</span></button>`).join('') + '</div>';
    optBox.appendChild(g);
  });
  $('.pl-fencebox').after(optBox);
  $$('.pl-optgroup .pl-optcard').forEach((b) => b.addEventListener('click', () => { S.opts = Object.assign({}, S.opts, { [b.dataset.f]: b.dataset.v }); render(); commit(); cap.textContent = `${b.dataset.v}.`; }));
  const optSummary = () => Object.keys(OPTS).filter((f) => has(S.feats, f)).map((f) => `${OPTS[f][0].replace(/ (shape|style|material|finish)$/, '')}: ${optOf(f)}`);
  const TIPS = {"patio": "More hours get spent on the patio than on any other part of a backyard, and it is the one surface that has to take furniture, foot traffic, weather and time without complaint. It is also, almost entirely, a product of what is underneath it.", "pergola": "Ryan designs the size, height and rafter spacing for your space specifically, then builds the whole thing himself.", "fence": "Fencing is the easiest trade in the world to do badly and have it look fine for a year.", "wall": "Engineered for the grade, drained behind the face, built by the owner.", "path": "Even a simple DG garden path needs this. Skipping the base is why paths shift, sink and crack inside a season.", "Drainage problems": "If you are planning a patio, a retaining wall or new landscape and you have a water problem, mention the water first. It changes the sequence and it usually changes the price in your favour.", "Sloped or hillside lot": "Bare slope plus a wet forecast is the one situation where Ryan will tell you to skip the nice version and get cover and drainage in now.", "Fire rebuild": "If your property burned and the slope above or below the house is still bare, that is worth a call before the next wet season rather than after it.", "Existing fence": "He also does fence repair and staining, which means he has no reason to talk you into a replacement you do not need."};
  const showTip = (step, text) => { const el = $(`.pl-step[data-step="${step}"] .pl-tip`); if (!el) return; el.hidden = !text; el.textContent = text || ''; if (text) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } };
  $$('.pl-feat').forEach((b) => b.addEventListener('click', () => { toggle(S.feats, b.dataset.f); showTip(2, has(S.feats, b.dataset.f) ? TIPS[b.dataset.f] : ''); render(); commit(); cap.textContent = S.feats.length ? labelFeat().join(', ') + '.' : 'Add features to your yard.'; }));
  $$('.pl-mat').forEach((b) => b.addEventListener('click', () => { S.mat = b.dataset.v; render(); commit(); cap.textContent = `${S.mat} surface.`; }));
  $$('.pl-plants .pl-chip').forEach((b) => b.addEventListener('click', () => { toggle(S.plants, b.dataset.v); render(); commit(); cap.textContent = S.plants.length ? S.plants.join(', ') + '.' : 'Choose your planting.'; }));
  $$('.pl-note').forEach((b) => b.addEventListener('click', () => { toggle(S.notes, b.dataset.v); showTip(5, has(S.notes, b.dataset.v) ? TIPS[b.dataset.v] : ''); render(); commit(); }));
  $$('.pl-contact').forEach((b) => b.addEventListener('click', () => { S.contact = S.contact === b.dataset.v ? '' : b.dataset.v; render(); commit(); }));
  $$('.pl-envb[data-season]').forEach((b) => b.addEventListener('click', () => { S.season = b.dataset.season; render(); commit(); cap.textContent = `${b.textContent} look.`; }));
  $('.pl-rain').addEventListener('click', () => { S.rain = !S.rain; render(); commit(); cap.textContent = S.rain ? 'Light rain.' : 'Rain off.'; });
  $$('.pl-fs').forEach((b) => b.addEventListener('click', () => { S.fenceStyle = b.dataset.v; render(); commit(); cap.textContent = `${S.fenceStyle} fence.`; }));
  $('.pl-gateopen').addEventListener('click', () => { if (view3d && view3d.tools.gate) view3d.tools.gate(); });
  $('.pl-gate').addEventListener('click', () => { S.gate = !S.gate; render(); commit(); cap.textContent = S.gate ? 'Gate added.' : 'Gate removed.'; });
  const HOUSECOL = { Ranch: ['Warm white', 'Slate'], 'Craftsman bungalow': ['Sage', 'Brown'], 'Spanish stucco': ['Sand', 'Terracotta'], 'Modern farmhouse': ['Warm white', 'Black'] };
  $$('.pl-hs').forEach((b) => b.addEventListener('click', () => { S.houseStyle = b.dataset.v; S.wallColor = HOUSECOL[b.dataset.v][0]; S.roofColor = HOUSECOL[b.dataset.v][1]; render(); commit(); cap.textContent = `${b.dataset.v} house.`; }));
  $$('.pl-wc').forEach((b) => b.addEventListener('click', () => { S.wallColor = b.dataset.v; render(); commit(); cap.textContent = `${b.dataset.v} walls.`; }));
  $$('.pl-rc').forEach((b) => b.addEventListener('click', () => { S.roofColor = b.dataset.v; render(); commit(); cap.textContent = `${b.dataset.v} roof.`; }));
  const houseNote = () => (S.houseStyle !== 'Ranch' || S.wallColor !== 'Warm white' || S.roofColor !== 'Slate' ? `${S.houseStyle}, ${S.wallColor.toLowerCase()} walls, ${S.roofColor.toLowerCase()} roof` : '');
  $$('.pl-trim').forEach((b) => b.addEventListener('click', () => { S.trim = b.dataset.v; render(); commit(); cap.textContent = `${S.trim} house trim.`; }));
  const LAYOUTS = {
    "Entertainer's yard": { style: 'Cozy', feats: ['patio', 'pergola', 'dining', 'firepit', 'fence'], plants: ['Hydrangea', 'Lavender'], mat: 'Pavers' },
    'Low-water garden': { style: 'Garden', feats: ['path', 'planters', 'wall', 'fence'], plants: ['Grasses', 'Lavender', 'Japanese maple'], mat: 'Gravel' },
    'Family retreat': { style: 'Modern', feats: ['patio', 'dining', 'pergola', 'pond', 'fence'], plants: ['Hydrangea', 'Grasses'], mat: 'Wood decking' },
  };
  $$('.pl-layout').forEach((b) => b.addEventListener('click', () => { Object.assign(S, JSON.parse(JSON.stringify(LAYOUTS[b.dataset.layout]))); render(); commit(); cap.textContent = `${b.dataset.layout}.`; }));
  $('#pl-city').addEventListener('change', (e) => { S.city = e.target.value; render(); commit(); });

  // ---------- drag to place ----------
  let drag = null, hinted = false;
  const svgPoint = (e) => { const r = svgEl.getBoundingClientRect(), vb = svgEl.viewBox.baseVal; return [vb.x + ((e.clientX - r.left) / r.width) * vb.width, vb.y + ((e.clientY - r.top) / r.height) * vb.height]; };
  const overlaps = (g, fx, fy, W, H, sc) => {
    const ax = clamp(fx * W, RAD[g][0] * sc + 8, W - RAD[g][0] * sc - 8), ay = clamp(fy * H, RAD[g][1] * sc + 8, H - RAD[g][1] * sc - 8);
    return Object.keys(RAD).some((o) => {
      if (o === g || !groupOn(o)) return false;
      const p = posPx(o, W, H, sc);
      return Math.abs(ax - p[0]) < (RAD[g][0] + RAD[o][0]) * sc * 0.86 && Math.abs(ay - p[1]) < (RAD[g][1] + RAD[o][1]) * sc * 0.86;
    });
  };
  const moveTo = (g, fx, fy) => {
    const W = cW, H = cH, sc = scaleOf(W, H), r = RAD[g];
    const px = Math.round(clamp(fx * W, r[0] * sc + 8, W - r[0] * sc - 8) / 10) * 10, py = Math.round(clamp(fy * H, r[1] * sc + 8, H - r[1] * sc - 8) / 10) * 10;
    const nx = px / W, ny = py / H;
    if (overlaps(g, nx, ny, W, H, sc)) return false;
    S.pos[g] = [nx, ny]; layout(cW, cH); return true;
  };
  const dragOK = () => art.dataset.drag === '1';
  $$('.feat[data-f]').forEach((el) => {
    const f = el.dataset.f; if (!GROUP[f]) return;
    const g = GROUP[f];
    el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${g === 'set' ? 'Patio and dining group' : f === 'firepit' ? 'Fire pit' : 'Garden pond'}. Use the arrow keys to move it.`);
    el.addEventListener('pointerdown', (e) => {
      if (!dragOK()) return;
      e.preventDefault();
      const p = svgPoint(e), W = cW, H = cH, sc = scaleOf(W, H), c = posPx(g, W, H, sc);
      drag = { g, ox: X0 + c[0] - p[0], oy: Y0 + c[1] - p[1] };
      svgEl.style.setProperty('--rx', '0deg'); svgEl.style.setProperty('--ry', '0deg');
      art.classList.add('is-dragging'); hinted = true; updateHint();
    });
    el.addEventListener('keydown', (e) => {
      if (!dragOK()) return;
      const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!k) return;
      e.preventDefault();
      const sc = scaleOf(cW, cH), c = posPx(g, cW, cH, sc);
      if (moveTo(g, (c[0] + k[0] * 10) / cW, (c[1] + k[1] * 10) / cH)) commit();
    });
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = svgPoint(e);
    moveTo(drag.g, (p[0] + drag.ox - X0) / cW, (p[1] + drag.oy - Y0) / cH);
  });
  const endDrag = () => { if (!drag) return; drag = null; art.classList.remove('is-dragging'); commit(); };
  window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
  const hintEl = $('.pl-drag-hint');
  const updateHint = () => { const any = ['set', 'firepit', 'pond'].some(groupOn); hintEl.hidden = !(dragOK() && any && !hinted); };

  // ---------- steps ----------
  const need = () => {
    const cats = [];
    const add = (c) => { if (cats.indexOf(c) < 0) cats.push(c); };
    S.feats.forEach((f) => add({ pergola: 'Pergola or deck', patio: 'Patio or hardscape', dining: 'Patio or hardscape', firepit: 'Patio or hardscape', pond: 'Landscape or irrigation', fence: 'Fence or gate', wall: 'Retaining wall', planters: 'Landscape or irrigation', path: 'Patio or hardscape' }[f]));
    if (S.plants.length) add('Landscape or irrigation');
    if (has(S.notes, 'Drainage problems')) add('Drainage');
    if (has(S.notes, 'Fire rebuild')) add('Fire rebuild');
    if (!cats.length) return 'Something else';
    return cats.length >= 3 ? 'Full backyard renovation' : cats[0];
  };
  const summary = () => {
    const rows = [['Space', `${S.w} by ${S.d + 30} ft`], ['Style', S.style || 'Not chosen'], ['Features', S.feats.length ? labelFeat().join(', ') : 'None yet'], ['Surface', S.mat], ['Planting', S.plants.length ? S.plants.join(', ') : 'None yet']];
    { const os = optSummary(); if (os.length) rows.splice(3, 0, ['Design', os.join(', ')]); }
    { const hn = houseNote(); if (hn) rows.splice(2, 0, ['House', hn]); }
    if (has(S.feats, 'fence')) rows.splice(3, 0, ['Fence', S.fenceStyle + (S.gate ? ', with a gate' : '')]);
    if (S.trim !== 'White') rows.push(['House trim', S.trim]);
    if (S.notes.length) rows.push(['Notes', S.notes.join(', ')]);
    if (S.contact) rows.push(['Contact', S.contact]);
    return rows;
  };
  const updateNext = () => { next.disabled = cur === 1 && !S.style; };
  const celebrate = () => {
    if (reduce) return;
    const box = $('.pl-panel') ? root : root; const wrapEl = document.createElement('div'); wrapEl.className = 'pl-confetti';
    const cols = ['#d8ff00', '#111111', '#ffffff', '#b9e000'];
    for (let i = 0; i < 46; i++) { const e = document.createElement('i'); const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260; e.style.setProperty('--dx', Math.cos(a) * d + 'px'); e.style.setProperty('--dy', (Math.sin(a) * d * 0.7 + 140) + 'px'); e.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); e.style.setProperty('--d', (Math.random() * 0.15) + 's'); e.style.setProperty('--c', cols[i % cols.length]); e.style.border = '1px solid rgba(17,17,17,.25)'; wrapEl.appendChild(e); }
    const rp = document.createElement('span'); rp.className = 'pl-ripple'; wrapEl.appendChild(rp);
    root.appendChild(wrapEl); setTimeout(() => wrapEl.remove(), 2600);
  };
  const show = (n, quiet) => {
    cur = n;
    steps.forEach((s, i) => { s.hidden = i !== n; });
    dots.forEach((d, i) => { d.classList.toggle('on', i < n); d.classList.toggle('cur', i === n); });
    dotsEl.style.setProperty('--p', n / LAST);
    no.textContent = n < LAST ? `Step ${n + 1} of ${LAST + 1}` : 'Ready to send';
    back.hidden = n === 0; next.hidden = n === LAST;
    art.dataset.mode = n >= 4 ? 'render' : 'blue';
    art.dataset.drag = n >= 2 && n <= 4 ? '1' : '0';
    art.style.setProperty('--z', n >= 4 ? 1.08 : 1);
    updateNext(); updateHint();
    if (n === 4) { const o = $('.pl-chips-out'); o.innerHTML = ''; [S.style, ...labelFeat(), S.mat, ...S.plants].filter(Boolean).forEach((t, i) => { const li = document.createElement('li'); li.textContent = t; li.style.animationDelay = i * 60 + 'ms'; o.appendChild(li); }); cap.textContent = 'Your layout preview.'; }
    if (n === LAST) { const l = $('.pl-list'); l.innerHTML = ''; summary().forEach(([k, v]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; d.append(dt, dd); l.appendChild(d); }); cap.textContent = 'Your plan is ready.'; }
    if (view3d) view3d.setStep(n);
    if (typeof updateItemBar === 'function') updateItemBar();
    if (n === LAST && !quiet) celebrate();
    save();
  };
  next.addEventListener('click', () => { if (cur < LAST && !next.disabled) show(cur + 1); });
  back.addEventListener('click', () => { if (cur > 0) show(cur - 1); });

  if (!reduce) {
    art.addEventListener('mousemove', (e) => { if (drag || art.dataset.mode !== 'render') return; const r = art.getBoundingClientRect(); svgEl.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 8 + 'deg'); svgEl.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 6 + 'deg'); });
    art.addEventListener('mouseleave', () => { svgEl.style.setProperty('--rx', '0deg'); svgEl.style.setProperty('--ry', '0deg'); });
  }

  // ---------- download PNG ----------
  const wrapText = (ctx, text, maxW) => { const words = text.split(' '), lines = []; let line = ''; words.forEach((w) => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }); if (line) lines.push(line); return lines; };
  const exportPlan = (mode) => {
    const SW = 1200;
    const finish = (picture, SH) => {
      const rows = summary().map((r) => `${r[0]}: ${r[1]}`), pad = 40, headH = 96;
      const probe = document.createElement('canvas').getContext('2d'); probe.font = '500 24px DM Sans, Arial, sans-serif';
      const lines = rows.flatMap((r) => wrapText(probe, r, SW - pad * 2));
      const footH = 40 + lines.length * 36 + 70;
      const cv = document.createElement('canvas'); cv.width = SW; cv.height = headH + SH + footH;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#111'; ctx.fillRect(0, 0, SW, headH);
      ctx.fillStyle = '#d8ff00'; ctx.font = '800 34px DM Sans, Arial, sans-serif'; ctx.fillText('Built to Last Improvements', pad, 58);
      ctx.fillStyle = '#fff'; ctx.font = '500 20px DM Sans, Arial, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('(323) 302-7927', SW - pad, 58); ctx.textAlign = 'left';
      ctx.drawImage(picture, 0, headH, SW, SH);
      ctx.fillStyle = '#f1f2f2'; ctx.fillRect(0, headH + SH, SW, footH);
      ctx.fillStyle = '#111'; ctx.font = '800 28px DM Sans, Arial, sans-serif'; ctx.fillText('My backyard plan', pad, headH + SH + 52);
      ctx.font = '500 24px DM Sans, Arial, sans-serif'; lines.forEach((l, i) => ctx.fillText(l, pad, headH + SH + 52 + 44 + i * 36));
      if (mode === 'print') { printSheet(cv.toDataURL('image/png')); return; }
      cv.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-backyard-plan.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); cap.textContent = 'Plan downloaded.'; }, 'image/png');
    };
    if (view3d) { finish(view3d.snapshot(SW, 900), 900); return; }
    const clone = svgEl.cloneNode(true);
    const st = S.style, ratio = 4 / 3;
    clone.setAttribute('viewBox', viewBoxFor(cW, cH, ratio));
    const css = `.feat,.pp{opacity:0}.feat.on,.pp.on{opacity:1}.fi{transform:none}.matfill{fill:url(#p-${art.dataset.mat})}.edge{stroke:#e9dfc6;stroke-width:4}.tape{display:none}.fglow{mix-blend-mode:screen}.cozytint{opacity:${st === 'Cozy' ? 0.22 : 0};mix-blend-mode:multiply}.lights{opacity:${st === 'Cozy' ? 1 : 0}}.slabs{opacity:${st === 'Modern' ? 1 : 0}}.shrubs{opacity:${st === 'Garden' ? 1 : 0}}`;
    const styleEl = document.createElementNS(NS, 'style'); styleEl.textContent = css; clone.insertBefore(styleEl, clone.firstChild);
    clone.setAttribute('xmlns', NS);
    const SH = Math.round(SW / ratio);
    clone.setAttribute('width', SW); clone.setAttribute('height', SH);
    clone.removeAttribute('style'); clone.removeAttribute('class');
    const img = new Image();
    img.onload = () => finish(img, SH);
    img.onerror = () => { cap.textContent = 'Could not create the image on this device.'; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  };
  const printSheet = (dataUrl) => {
    let sheet = document.getElementById('pl-printsheet');
    if (!sheet) { sheet = document.createElement('div'); sheet.id = 'pl-printsheet'; document.body.appendChild(sheet); }
    sheet.innerHTML = ''; const im = document.createElement('img'); im.alt = 'My backyard plan'; im.src = dataUrl; sheet.appendChild(im);
    const p = document.createElement('p'); p.textContent = 'Built to Last Improvements. (323) 302-7927.'; sheet.appendChild(p);
    const done = () => { window.removeEventListener('afterprint', done); sheet.innerHTML = ''; };
    window.addEventListener('afterprint', done);
    const go = () => window.print();
    if (im.complete) setTimeout(go, 50); else im.onload = () => setTimeout(go, 50);
  };
  $('.pl-dl:not(.pl-share):not(.pl-print)').addEventListener('click', () => exportPlan('png'));
  $('.pl-print').addEventListener('click', () => exportPlan('print'));
  const b64 = (str) => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (str) => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
  const shareUrl = () => { const o = JSON.parse(JSON.stringify(S)); delete o.city; delete o.notes; delete o.contact; return location.href.split('#')[0] + '#plan=' + b64(JSON.stringify(o)); };
  $('.pl-share').addEventListener('click', () => {
    const url = shareUrl();
    const ok = () => { cap.textContent = 'Link copied. Anyone who opens it sees this plan.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, () => { window.prompt('Copy this link', url); });
    else { const ta = document.createElement('textarea'); ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { window.prompt('Copy this link', url); } ta.remove(); }
  });

  // ---------- send to form ----------
  $('.pl-send').addEventListener('click', () => {
    const f = document.querySelector('form[data-mailto]');
    if (!f || !S.city) return;
    const set = (id, v) => { const el = f.querySelector('#' + id); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    const feats = labelFeat();
    let msg = `Project planner: yard about ${S.w} by ${S.d + 30} ft. Style: ${S.style || 'not chosen'}. Features: ${feats.length ? feats.join(', ') : 'none yet'}. Surface: ${S.mat}. Planting: ${S.plants.length ? S.plants.join(', ') : 'none yet'}.`;
    { const os = optSummary(); if (os.length) msg += ` Design options: ${os.join(', ')}.`; }
    { const hn = houseNote(); if (hn) msg += ` House: ${hn}.`; }
    if (has(S.feats, 'fence')) msg += ` Fence style: ${S.fenceStyle}${S.gate ? ', with a gate' : ''}.`;
    if (S.trim !== 'White') msg += ` House trim: ${S.trim}.`;
    if (S.notes.length) msg += ` Property notes: ${S.notes.join(', ')}.`;
    if (S.contact) msg += ` Best way to reach me: ${S.contact}.`;
    msg += ` City: ${S.city}.`;
    set('cf-need', need()); set('cf-city', S.city); set('cf-message', msg);
    const c = document.getElementById('contact');
    if (c) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => { const n = f.querySelector('#cf-name'); if (n) n.focus({ preventScroll: true }); }, 700);
  });

  // ---------- plan opened from a share link ----------
  let fromLink = false;
  try { const mm = /#plan=([A-Za-z0-9_-]+)/.exec(location.hash); if (mm) { const o = JSON.parse(unb64(mm[1])); if (o && typeof o === 'object' && Array.isArray(o.feats)) { S = Object.assign(defaults(), o); S.city = ''; S.notes = []; S.contact = ''; last = JSON.stringify(S); fromLink = true; } } } catch (e) { fromLink = false; }

  // ---------- resume ----------
  const banner = document.querySelector('.pl-resume');
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  const started = (s) => s && (s.style || (s.feats && s.feats.length) || (s.plants && s.plants.length) || s.w !== 30 || s.d !== 20 || s.city);
  if (banner && saved && started(saved.s) && !fromLink) {
    banner.hidden = false;
    banner.querySelector('.pl-resume-go').addEventListener('click', () => { S = Object.assign(defaults(), saved.s); last = JSON.stringify(S); render(false); show(Math.min(saved.step || 0, LAST), true); hist(); banner.hidden = true; });
    banner.querySelector('.pl-resume-new').addEventListener('click', () => { store(null); banner.hidden = true; save(); });
  }
  // ---------- 3D view (loaded only when the planner is near the screen) ----------
  const api3 = { art, host: art, reduce, night: 0, getS: () => S, setPos: (g, fx, fy) => { S.pos[g] = [fx, fy]; }, commit: () => { commit(); }, say: (m) => { cap.textContent = m; }, hinted: () => { hinted = true; updateHint(); } };
  const load3d = () => {
    if (!('WebGLRenderingContext' in window) || !window.HTMLCanvasElement) return;
    let imp; try { imp = new Function('u', 'return import(u)'); } catch (e) { return; }
    imp('./assets/planner3d.js').then((m) => { const v = m.create(api3); if (!v) return; view3d = v; art.classList.add('is-3d'); root.classList.add('has3d'); v.update(); v.setStep(cur); }).catch((err) => { console.warn('3D planner unavailable, using the 2D view.', err); });
  };
  let itemSel = null;
  const ITEMN = { set: 'Patio group', firepit: 'Fire pit', pond: 'Garden pond' };
  const updateItemBar = () => {
    const bar = $('.pl-itembar'); const ok = view3d && itemSel && cur >= 2 && cur <= 4 && (itemSel === 'set' ? ['patio', 'pergola', 'dining'].some((f) => has(S.feats, f)) : has(S.feats, itemSel));
    bar.hidden = !ok; if (ok) $('.pl-itemname').textContent = ITEMN[itemSel];
  };
  api3.setThumbs = (map) => { $$('.pl-optcard').forEach((b) => { const u = map[b.dataset.f + '|' + b.dataset.v]; if (u) b.querySelector('img').src = u; }); };
  api3.selectChanged = (k) => { itemSel = k; updateItemBar(); };
  $$('.pl-ib').forEach((b) => b.addEventListener('click', () => {
    if (!itemSel) return; const k = itemSel, a = b.dataset.act;
    if (a === 'rl' || a === 'rr') S.rot[k] = ((S.rot[k] || 0) + (a === 'rr' ? 15 : -15) + 360) % 360;
    else S.scl[k] = Math.max(0.7, Math.min(1.3, +(((S.scl[k] || 1) + (a === 'lg' ? 0.1 : -0.1)).toFixed(2))));
    render(); commit(); cap.textContent = `${ITEMN[k]}: ${a[0] === 'r' ? (S.rot[k] + ' degrees') : ('size ' + Math.round(S.scl[k] * 100) + '%')}.`;
  }));
  const toolBtn = (sel, name) => { const el = $(sel); el.addEventListener('click', () => { if (!view3d || !view3d.tools[name]) return; const on = view3d.tools[name](); el.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
  $('#pl-more').addEventListener('click', (e) => { const on = art.classList.toggle('is-more'); e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  toolBtn('#pl-measure', 'measure'); toolBtn('#pl-bab', 'ba'); toolBtn('#pl-sound', 'sound'); toolBtn('#pl-lock', 'lock');
  $('#pl-photo').addEventListener('click', () => { if (view3d && view3d.tools.photo) view3d.tools.photo(); });
  $$('.pl-cam').forEach((b) => b.addEventListener('click', () => { if (view3d) view3d.preset(b.dataset.cam); $$('.pl-cam').forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false')); }));
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); load3d(); } }, { rootMargin: '500px' }); io.observe(root); } else load3d();
  if ('ResizeObserver' in window) new ResizeObserver(() => layout(cW, cH)).observe(svgEl);
  render(false); show(0); hist();
  if (fromLink) { show(4); cap.textContent = 'Plan opened from a shared link.'; try { history.replaceState(null, '', location.href.split('#')[0] + '#planner'); } catch (e) { /* ignore */ } }
  if (banner && !banner.hidden) store(JSON.stringify(saved));
})();
