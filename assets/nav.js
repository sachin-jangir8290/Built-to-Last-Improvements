// Header dropdowns: hover (with a short grace period), click/tap, keyboard, and the mobile accordion.
(function () {
  var items = Array.prototype.slice.call(document.querySelectorAll('.desktop-nav .has-dd'));
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)');
  var timers = new WeakMap();
  function set(item, on) {
    clearTimeout(timers.get(item));
    item.classList.toggle('open', on);
    item.querySelector('.dd-toggle').setAttribute('aria-expanded', String(on));
  }
  function closeAll(except) { items.forEach(function (i) { if (i !== except) set(i, false); }); }
  items.forEach(function (item) {
    var btn = item.querySelector('.dd-toggle'), panel = item.querySelector('.dd-panel');
    function links() { return Array.prototype.slice.call(panel.querySelectorAll('a')); }
    item.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && fine.matches) { closeAll(item); set(item, true); } });
    item.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && fine.matches) { timers.set(item, setTimeout(function () { set(item, false); }, 220)); } });
    btn.addEventListener('click', function () { var on = !item.classList.contains('open'); closeAll(item); set(item, on); });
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
