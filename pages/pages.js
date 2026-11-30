// Inner pages: reveal on scroll (once), hero zoom-in. Content is always visible without JavaScript.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector('.pg-hero-dark');
  if (hero) requestAnimationFrame(() => hero.classList.add('is-in'));
  if (reduce || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('motion-ready');
  const targets = Array.from(document.querySelectorAll('.pg-reveal'));
  targets.forEach((el, i) => {
    el.classList.add('motion-reveal');
    const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.classList.contains('pg-reveal')) : [];
    const k = sibs.indexOf(el);
    if (k > 0) el.style.setProperty('--reveal-delay', `${Math.min(k, 6) * 80}ms`);
  });
  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => { if (!e.isIntersecting) return; e.target.classList.add('is-visible'); obs.unobserve(e.target); });
  }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
  targets.forEach((el) => io.observe(el));
  const sunSvg = document.querySelector('.pg-sun');
  if (sunSvg) {
    const sio = new IntersectionObserver((es) => es.forEach((e) => {
      sunSvg.classList.toggle('is-live', e.isIntersecting);
      if (e.isIntersecting) sunSvg.classList.add('is-drawn');
    }), { threshold: 0.35 });
    sio.observe(sunSvg);
  }
})();
