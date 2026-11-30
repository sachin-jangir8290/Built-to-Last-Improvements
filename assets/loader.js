// Home page loading screen. The ring fills while the page loads, then the logo flies from the centre into its place in the header.
(function () {
  var el = document.getElementById('btl-loader'), root = document.documentElement;
  if (!el || !root.classList.contains('is-loading')) return;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  var MIN = 2600, MAX = 7000, t0 = performance.now(), loaded = document.readyState === 'complete', finished = false;
  var num = el.querySelector('.bl-count b');
  window.addEventListener('load', function () { loaded = true; });
  function setP(p) { el.style.setProperty('--p', p.toFixed(4)); if (num) num.textContent = Math.round(p * 100); }
  function cleanup(fly) {
    root.classList.remove('is-loading'); root.classList.add('is-ready');
    requestAnimationFrame(function () { if (fly && fly.parentNode) fly.parentNode.removeChild(fly); if (el.parentNode) el.parentNode.removeChild(el); });
  }
  function finish() {
    if (finished) return; finished = true; setP(1);
    setTimeout(function () {
      var logo = el.querySelector('.bl-mark > img'), target = document.querySelector('.site-header .brand-logo');
      if (!logo || !target || !logo.getBoundingClientRect().width) { el.style.transition = 'opacity .6s ease'; el.style.opacity = 0; setTimeout(function () { cleanup(); }, 650); return; }
      var a = logo.getBoundingClientRect(), b = target.getBoundingClientRect();
      var fly = document.createElement('img');
      fly.className = 'bl-fly'; fly.src = logo.currentSrc || logo.src; fly.alt = ''; fly.setAttribute('aria-hidden', 'true');
      fly.style.width = a.width + 'px'; fly.style.height = a.height + 'px'; fly.style.transform = 'translate(' + a.left + 'px,' + a.top + 'px)';
      document.body.appendChild(fly);
      el.classList.add('is-leaving');
      var dx = b.left, dy = b.top, s = b.width / a.width;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        fly.style.transition = 'transform 1.05s cubic-bezier(.76,0,.24,1) .12s';
        fly.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
      }); });
      var done = false, end = function () { if (done) return; done = true; cleanup(fly); };
      fly.addEventListener('transitionend', end);
      setTimeout(end, 1500);
    }, 380);
  }
  function tick(now) {
    var e = now - t0, p = Math.min(1, e / MIN), eased = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    setP(Math.min(eased, loaded ? 1 : 0.9));
    if ((loaded && e >= MIN) || e >= MAX) return finish();
    requestAnimationFrame(tick);
  }
  setP(0); requestAnimationFrame(tick);
  setTimeout(finish, MAX + 800);
})();
