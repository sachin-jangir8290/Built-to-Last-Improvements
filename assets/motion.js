// Scroll animations: heading word reveal, photo curtain wipe, parallax, count-up. Skipped for reduced motion.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var root = document.documentElement; root.classList.add('mo-on');
  var inView = function (cb, opts) { return new IntersectionObserver(function (es, o) { es.forEach(function (e) { if (e.isIntersecting) { cb(e.target); o.unobserve(e.target); } }); }, opts); };

  // 1. headings -> words in a mask (skips the planner, whose headings change)
  var heads = Array.prototype.slice.call(document.querySelectorAll('main h2')).filter(function (h) { return !h.closest('#planner, .planner, .pl-step, [aria-live]') && h.textContent.trim().length > 2; });
  var hio = inView(function (h) { h.classList.add('mo-in'); }, { threshold: 0.4, rootMargin: '0px 0px -8% 0px' });
  heads.forEach(function (h) {
    var n = 0, walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (t) {
      if (!t.nodeValue.trim()) return;
      var frag = document.createDocumentFragment();
      t.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        var w = document.createElement('span'), i = document.createElement('span');
        w.className = 'mo-w'; i.className = 'mo-wi'; i.style.setProperty('--i', n++); i.textContent = part; w.appendChild(i); frag.appendChild(w);
      });
      t.parentNode.replaceChild(frag, t);
    });
    h.classList.add('mo-split'); hio.observe(h);
  });

  // 2. photos -> curtain wipe
  var imgs = document.querySelectorAll('.pg-photo img.pg-main, .faq-photo img, .work-card img, .about-photo-wrap img, .comparison-pair img');
  var iio = inView(function (im) { im.classList.add('mo-in'); }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
  var pending = [];
  imgs.forEach(function (im) { if (im.closest('.pg-hero-dark')) return; im.classList.add('mo-img'); pending.push(im); iio.observe(im); });
  // safety net: never leave a photo hidden. Reveal anything that is on screen, and everything a few seconds after load.
  var reveal = function (im) { im.classList.add('mo-in'); };
  var sweep = function (all) { var vh = window.innerHeight; pending = pending.filter(function (im) { if (im.classList.contains('mo-in')) return false; var r = im.getBoundingClientRect(); if (all || (r.top < vh && r.bottom > 0)) { reveal(im); return false; } return true; }); };
  window.addEventListener('scroll', function () { if (pending.length) sweep(false); }, { passive: true });
  window.addEventListener('load', function () { setTimeout(function () { sweep(false); }, 600); setTimeout(function () { sweep(true); }, 7000); });

  // 3. count-up on whole numbers at the start of proof chips
  var cio = inView(function (el) {
    var end = +el.getAttribute('data-end'), t0 = null, dur = 1100;
    var tick = function (ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(end * e); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, { threshold: 0.6 });
  document.querySelectorAll('.trust-item .ti-tx strong').forEach(function (s) {
    var m = s.firstChild && s.firstChild.nodeType === 3 && s.firstChild.nodeValue.match(/^(\d{1,3})(\s.*)$/);
    if (!m || +m[1] < 2) return;
    var num = document.createElement('span'); num.className = 'mo-count'; num.setAttribute('data-end', m[1]); num.textContent = '0';
    s.firstChild.nodeValue = m[2]; s.insertBefore(num, s.firstChild); cio.observe(num);
  });

  // 4. parallax: hero photo drifts slower than the page, cutouts float
  var par = [];
  document.querySelectorAll('.pg-hero-dark>.bg img').forEach(function (el) { par.push({ el: el, k: 0.16, hero: true }); });
  document.querySelectorAll('.pg-cut').forEach(function (el) { par.push({ el: el, k: -0.07 }); });
  if (par.length && window.matchMedia('(min-width: 761px)').matches) {
    par.forEach(function (p) { p.el.classList.add('mo-par'); });
    var ticking = false, vh = window.innerHeight;
    var run = function () {
      ticking = false;
      par.forEach(function (p) {
        var r = p.el.getBoundingClientRect(); if (r.bottom < -80 || r.top > vh + 80) return;
        var off = p.hero ? window.scrollY : (r.top + r.height / 2 - vh / 2);
        var y = Math.max(-60, Math.min(60, off * p.k));
        p.el.style.translate = '0 ' + y.toFixed(1) + 'px';
      });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    window.addEventListener('resize', function () { vh = window.innerHeight; });
    run();
  }
})();
