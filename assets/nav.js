// Header dropdowns: hover (with a short grace period), click/tap, keyboard, and the mobile accordion.
(function () {
  var items = Array.prototype.slice.call(document.querySelectorAll('.desktop-nav .has-dd'));
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)');
  var timers = new WeakMap();
  function loadPhotos(item) { Array.prototype.forEach.call(item.querySelectorAll('img[data-src]'), function (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); }); }
  function place(item) {
    var t = item.querySelector('.dd-toggle'), p = item.querySelector('.dd-panel'); if (!t || !p) return;
    var tr = t.getBoundingClientRect(), pr = p.getBoundingClientRect();
    p.style.setProperty('--nx', Math.max(30, Math.min(pr.width - 30, tr.left + tr.width / 2 - pr.left)) + 'px');
  }
  function set(item, on) {
    clearTimeout(timers.get(item));
    item.classList.toggle('open', on);
    item.querySelector('.dd-toggle').setAttribute('aria-expanded', String(on));
    if (on) { loadPhotos(item); place(item); }
  }
  function closeAll(except) { items.forEach(function (i) { if (i !== except) set(i, false); }); }
  items.forEach(function (item) {
    var btn = item.querySelector('.dd-toggle'), panel = item.querySelector('.dd-panel');
    function links() { return Array.prototype.slice.call(panel.querySelectorAll('a')); }
    item.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && fine.matches) { closeAll(item); set(item, true); } });
    item.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && fine.matches) { timers.set(item, setTimeout(function () { set(item, false); }, 220)); } });
    btn.addEventListener('click', function (e) { var open = item.classList.contains('open'); var on = (fine.matches && e.detail > 0) ? true : !open; closeAll(item); set(item, on); }); // a mouse click keeps a hover-opened menu open; keyboard and touch still toggle
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); set(item, true); var l = links()[0]; if (l) l.focus(); }
      if (e.key === 'Escape') set(item, false);
    });
    panel.addEventListener('keydown', function (e) {
      var l = links(), i = l.indexOf(document.activeElement);
      if (e.key === 'Escape') { set(item, false); btn.focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); l[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); l[l.length - 1].focus(); }
    });
    var cols = Array.prototype.slice.call(panel.querySelectorAll('.dd-col[data-g]'));
    function pick(g) {
      Array.prototype.forEach.call(panel.querySelectorAll('[data-g].dd-photo,[data-g].dd-lead'), function (el) { el.classList.toggle('is-on', el.getAttribute('data-g') === g); });
    }
    cols.forEach(function (c) { var g = c.getAttribute('data-g'); c.addEventListener('mouseenter', function () { pick(g); }); c.addEventListener('pointerover', function () { pick(g); }); c.addEventListener('focusin', function () { pick(g); }); });
    item.addEventListener('pointerenter', function () { loadPhotos(item); });
    item.addEventListener('focusout', function (e) { if (!item.contains(e.relatedTarget)) set(item, false); });
  });
  document.addEventListener('pointerdown', function (e) { if (!e.target.closest('.has-dd')) closeAll(); });
  window.addEventListener('scroll', function () { if (!fine.matches) closeAll(); }, { passive: true });
  // mobile accordion
  Array.prototype.forEach.call(document.querySelectorAll('.m-toggle'), function (btn) {
    btn.addEventListener('click', function () {
      var acc = btn.parentNode, on = !acc.classList.contains('open');
      Array.prototype.forEach.call(document.querySelectorAll('.m-acc'), function (o) { if (o !== acc) { o.classList.remove('open'); o.querySelector('.m-toggle').setAttribute('aria-expanded', 'false'); } });
      acc.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on));
    });
  });
  var mt = document.querySelector('.menu-toggle');
  if (mt) mt.addEventListener('click', function () { if (mt.getAttribute('aria-expanded') !== 'true') document.querySelectorAll('.m-acc').forEach(function (a) { a.classList.remove('open'); a.querySelector('.m-toggle').setAttribute('aria-expanded', 'false'); }); });
})();
