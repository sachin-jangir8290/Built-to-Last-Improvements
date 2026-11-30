/* ============================================================================
   Built to Last Improvements - custom service-area map
   Library: MapLibre GL JS (open source, vendored in this folder).
   Basemap: OpenFreeMap vector tiles (free, no key), recoloured to the site palette.
   Data: btlmap-data.js (town positions + real driving routes from the shop).

   Behaviour: every town has a route line from the home base. Hovering (or focusing / tapping)
   a town - on the map or in the town list - sends a pickup truck along that route line to the
   exact spot. When idle the truck tours the towns. Reduced-motion visitors get no animation.
   ========================================================================= */
(function () {
  'use strict';
  var script = document.currentScript;
  var BASE_URL = script ? script.src.replace(/[^/]*$/, '') : 'assets/map/';
  var STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
  var RED = '#d8ff00', RED_L = '#111111';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VAN_SVG =
    '<svg viewBox="0 0 64 38" width="58" height="34" aria-hidden="true" focusable="false">' +
    '<path d="M4 12h24v14H4z" fill="#d8ff00" stroke="#111" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M28 26V14h10l9 7h10a3 3 0 0 1 3 3v2a2 2 0 0 1-2 2H28z" fill="#d8ff00" stroke="#111" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M32 16.5h5.5l6 4.8H32z" fill="#111"/>' +
    '<circle cx="15" cy="29.5" r="5.2" fill="#111" stroke="#fff" stroke-width="2"/><circle cx="48" cy="29.5" r="5.2" fill="#111" stroke="#fff" stroke-width="2"/>' +
    '</svg>';
  /* location pin: the shape from the client-supplied location-pin SVG (viewBox 64x64, tip at 32,64) */
  var PIN_SVG =
    '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M32,0C18.745,0,8,10.745,8,24c0,5.678,2.502,10.671,5.271,15l17.097,24.156C30.743,63.686,31.352,64,32,64s1.257-0.314,1.632-0.844L50.729,39C53.375,35.438,56,29.678,56,24C56,10.745,45.255,0,32,0z M32,38c-7.732,0-14-6.268-14-14s6.268-14,14-14s14,6.268,14,14S39.732,38,32,38z"/>' +
    '<path fill="currentColor" d="M32,12c-6.627,0-12,5.373-12,12s5.373,12,12,12s12-5.373,12-12S38.627,12,32,12z M32,34c-5.523,0-10-4.478-10-10s4.477-10,10-10s10,4.478,10,10S37.523,34,32,34z"/>' +
    '<circle class="btlmap-pin__core" cx="32" cy="24" r="10"/></svg>';
  var SUN_SVG =
    '<svg viewBox="0 0 42 38" width="16" height="16" fill="none" stroke="#111" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 20 20 4l17 16M10 22v12h22V22"/></svg>';

  /* ---------- loader: MapLibre only downloads when a map is about to be seen ---------- */
  function loadLib(cb) {
    if (window.maplibregl) return cb();
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = BASE_URL + '../vendor/maplibre-gl.css';
    document.head.appendChild(l);
    var s = document.createElement('script');
    s.src = BASE_URL + '../vendor/maplibre-gl.js'; s.onload = cb;
    s.onerror = function () { [].forEach.call(document.querySelectorAll('.btlmap'), function (r) { r.classList.add('is-offline'); }); };
    document.head.appendChild(s);
  }
  function init() {
    var roots = [].slice.call(document.querySelectorAll('.btlmap'));
    if (!roots.length || !window.BTLMAP_DATA) return;
    var started = false;
    function go() { if (started) return; started = true; loadLib(function () { roots.forEach(boot); }); }
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); go(); } }, { rootMargin: '600px 0px' });
      roots.forEach(function (r) { io.observe(r); });
    } else go();
  }

  /* ---------- geometry helpers ---------- */
  function hav(a, b) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function prep(coords) {
    var cum = [0];
    for (var i = 1; i < coords.length; i++) cum.push(cum[i - 1] + hav(coords[i - 1], coords[i]));
    return { pts: coords, cum: cum, len: cum[cum.length - 1] };
  }
  function at(route, d) {          // position + covered part of the line at distance d (metres)
    var c = route.cum, p = route.pts, i = 1;
    while (i < c.length - 1 && c[i] < d) i++;
    var seg = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (d - c[i - 1]) / seg));
    var pos = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
    return { pos: pos, upto: p.slice(0, i).concat([pos]), dx: p[i][0] - p[i - 1][0] };
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------- one map ---------- */
  function boot(root) {
    if (root.__btlmap) return;
    root.__btlmap = true;
    var D = window.BTLMAP_DATA, prefix = root.getAttribute('data-root') || '';
    var base = D.base;
    var towns = D.towns.map(function (t) { var o = {}; for (var k in t) o[k] = t[k]; o.route = prep(D.routes[t.name]); return o; });
    var all = [base].concat(towns);
    var stage = root.querySelector('.btlmap__stage');
    var chips = [].slice.call(document.querySelectorAll('[data-btlmap-for="' + root.id + '"] [data-town]'));
    var mapReady = false, current = null, raf = 0, leaveTimer = 0, tourTimer = 0, tourI = -1, pausedUntil = 0;

    function bounds() { var b = new maplibregl.LngLatBounds(); all.forEach(function (c) { b.extend([c.lng, c.lat]); }); return b; }
    function pad() { var w = stage.clientWidth; return w < 520 ? { top: 70, bottom: 40, left: 34, right: 54 } : w >= 1000 ? { top: 70, bottom: 56, left: 180, right: 180 } : { top: 70, bottom: 52, left: 72, right: 96 }; }

    var map;
    try {
      map = new maplibregl.Map({
        container: root.querySelector('.btlmap__map'), style: STYLE_URL, bounds: bounds(), fitBoundsOptions: { padding: pad() },
        attributionControl: false, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, maxZoom: 13, minZoom: 6
      });
    } catch (err) { root.classList.add('is-offline'); return; } // no WebGL: the city list above the map still works
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    function themeBasemap() {
      map.getStyle().layers.forEach(function (l) {
        var id = l.id;
        try {
          if (l.type === 'background') map.setPaintProperty(id, 'background-color', '#f7f8f4');
          else if (l.type === 'fill' && /water/.test(id)) map.setPaintProperty(id, 'fill-color', '#d6e5ea');
          else if (l.type === 'fill' && /park|landcover|landuse|wood|grass/.test(id)) { map.setPaintProperty(id, 'fill-color', '#e4ecd6'); map.setPaintProperty(id, 'fill-opacity', 0.85); }
          else if (l.type === 'line' && /motorway|trunk|primary/.test(id)) map.setPaintProperty(id, 'line-color', '#cfd2c8');
          else if (l.type === 'line' && /road|street|highway|bridge|tunnel|minor|secondary|tertiary/.test(id)) map.setPaintProperty(id, 'line-color', '#e4e6df');
          else if (l.type === 'line' && /boundary|admin/.test(id)) map.setPaintProperty(id, 'line-color', '#c6c9bf');
          else if (l.type === 'symbol') {
            if (/poi|housenumber|transit|airport|aerodrome|rail/.test(id)) map.setLayoutProperty(id, 'visibility', 'none');
            else if (/place|city|town|village|suburb/.test(id)) map.setLayoutProperty(id, 'visibility', 'none');
            else { map.setPaintProperty(id, 'text-color', '#8b9086'); map.setPaintProperty(id, 'text-halo-color', '#ffffff'); }
          }
        } catch (e) { /* layer without that property */ }
      });
    }

    function hull(points) {
      var p = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
      var lo = [], up = [];
      p.forEach(function (pt) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pt) <= 0) lo.pop(); lo.push(pt); });
      p.slice().reverse().forEach(function (pt) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pt) <= 0) up.pop(); up.push(pt); });
      var h = lo.slice(0, -1).concat(up.slice(0, -1)), cx = 0, cy = 0;
      h.forEach(function (q) { cx += q[0]; cy += q[1]; }); cx /= h.length; cy /= h.length;
      var out = h.map(function (q) { var dx = q[0] - cx, dy = q[1] - cy, d = Math.sqrt(dx * dx + dy * dy) || 1; return [q[0] + dx / d * 0.06, q[1] + dy / d * 0.05]; });
      for (var r = 0; r < 3; r++) {
        var s = [];
        for (var i = 0; i < out.length; i++) { var a = out[i], b = out[(i + 1) % out.length]; s.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
        out = s;
      }
      out.push(out[0]); return out;
    }

    function addLayers() {
      map.addSource('btl-area', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [hull(all.map(function (c) { return [c.lng, c.lat]; }))] } } });
      map.addLayer({ id: 'btl-area-fill', type: 'fill', source: 'btl-area', paint: { 'fill-color': RED, 'fill-opacity': 0.09 } });
      map.addLayer({ id: 'btl-area-line', type: 'line', source: 'btl-area', paint: { 'line-color': RED_L, 'line-width': 1.4, 'line-opacity': 0.38, 'line-dasharray': [2, 2] } });
      var feats = towns.map(function (t) { return { type: 'Feature', properties: { name: t.name }, geometry: { type: 'LineString', coordinates: t.route.pts } }; });
      map.addSource('btl-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: feats } });
      map.addLayer({ id: 'btl-routes', type: 'line', source: 'btl-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': RED_L, 'line-width': 1.6, 'line-opacity': 0.4, 'line-dasharray': [1.5, 2] } });
      map.addSource('btl-trail', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[base.lng, base.lat], [base.lng, base.lat]] } } });
      map.addLayer({ id: 'btl-trail-glow', type: 'line', source: 'btl-trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': RED, 'line-width': 16, 'line-blur': 8, 'line-opacity': 0 } });
      map.addLayer({ id: 'btl-trail', type: 'line', source: 'btl-trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111111', 'line-width': 6, 'line-opacity': 0 } });
      map.addLayer({ id: 'btl-trail-red', type: 'line', source: 'btl-trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': RED, 'line-width': 3.4, 'line-opacity': 0 } });
    }

    /* ---------- markers ---------- */
    var van = document.createElement('div');
    van.className = 'btlmap-van'; van.setAttribute('aria-hidden', 'true');
    van.innerHTML = '<span class="btlmap-van__in">' + VAN_SVG + '</span>';
    var vanMarker = null;

    function addMarkers() {
      all.forEach(function (c, i) {
        var isBase = c === base;
        var el = document.createElement('div');
        el.className = 'btlmap-mk' + (isBase ? ' is-base' : '');
        el.setAttribute('aria-hidden', 'true');
        el.style.setProperty('--d', (isBase ? 100 : 350 + i * 110) + 'ms');
        el.innerHTML = '<span class="btlmap-mk__ring"></span>' + (isBase ? '<span class="btlmap-mk__ring"></span>' : '') +
          '<span class="btlmap-mk__pin">' + PIN_SVG + (isBase ? '<span class="btlmap-mk__sun">' + SUN_SVG + '</span>' : '') + '</span><span class="btlmap-mk__lbl"></span>';
        var lbl = el.querySelector('.btlmap-mk__lbl');
        lbl.textContent = c.name;
        if (isBase) { var s = document.createElement('small'); s.textContent = 'Home base'; lbl.appendChild(s); }
        else {
          el.addEventListener('mouseenter', function () { hover(c); });
          el.addEventListener('mouseleave', function () { leave(c); });
          el.addEventListener('click', function () { hover(c); holdFor(3500, c); });
        }
        c._el = el;
        new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([c.lng, c.lat]).addTo(map);
      });
      vanMarker = new maplibregl.Marker({ element: van, anchor: 'bottom', offset: [0, 8] }).setLngLat([base.lng, base.lat]).addTo(map);
    }

    /* label collision: right, left, above, below, else tucked until hot */
    var queued = false;
    function declutter() {
      queued = false; if (!mapReady) return;
      var placed = [], W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
      all.forEach(function (c) { var p = map.project([c.lng, c.lat]), ph = c === base ? 46 : 30; placed.push({ x1: p.x - ph * 0.4, x2: p.x + ph * 0.4, y1: p.y - ph, y2: p.y + 2 }); });
      all.slice().sort(function (a, b) { return (a === base ? 0 : 1) - (b === base ? 0 : 1); }).forEach(function (c) {
        var el = c._el, p = map.project([c.lng, c.lat]), lbl = el.querySelector('.btlmap-mk__lbl');
        var ph = c === base ? 46 : 30, cy = p.y - ph / 2;
        var w = c._w || (c._w = lbl.offsetWidth), h = lbl.offsetHeight || 26, off = c === base ? 28 : 18;
        var right = { x1: p.x + off, x2: p.x + off + w, y1: cy - h / 2 - 2, y2: cy + h / 2 + 2 };
        var left = { x1: p.x - off - w, x2: p.x - off, y1: right.y1, y2: right.y2 };
        var top = { x1: p.x - w / 2, x2: p.x + w / 2, y1: p.y - ph - 6 - h - 2, y2: p.y - ph - 4 };
        var bottom = { x1: p.x - w / 2, x2: p.x + w / 2, y1: p.y + 6, y2: p.y + 8 + h + 2 };
        function ok(b) {
          if (b.x1 < 4 || b.x2 > W - 4 || b.y1 < 4 || b.y2 > H - 4) return false;
          for (var i = 0; i < placed.length; i++) { var q = placed[i]; if (b.x1 < q.x2 && b.x2 > q.x1 && b.y1 < q.y2 && b.y2 > q.y1) return false; }
          return true;
        }
        var box = ok(right) ? right : ok(left) ? left : ok(top) ? top : ok(bottom) ? bottom : null;
        if (!box && c === base) box = right;
        el.classList.toggle('is-left', box === left); el.classList.toggle('is-top', box === top);
        el.classList.toggle('is-bottom', box === bottom); el.classList.toggle('is-tucked', !box);
        if (box) placed.push(box);
      });
    }
    function queueDeclutter() { if (!queued) { queued = true; requestAnimationFrame(declutter); } }

    /* ---------- the truck ---------- */
    function setTrail(coords, on) {
      var src = map.getSource('btl-trail');
      if (coords && coords.length > 1) src.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords } });
      ['btl-trail-glow', 'btl-trail', 'btl-trail-red'].forEach(function (id, i) { map.setPaintProperty(id, 'line-opacity', on ? [0.45, 0.9, 1][i] : 0); });
    }
    function mark(c, on) {
      if (c._el) c._el.classList.toggle('is-hot', on);
      chips.forEach(function (ch) { if (ch.getAttribute('data-town') === c.name) ch.classList.toggle('is-hot', on); });
      if (mapReady) map.setPaintProperty('btl-routes', 'line-opacity', on ? ['case', ['==', ['get', 'name'], c.name], 0.95, 0.14] : 0.4);
    }
    function drive(t) {
      // The map (and its markers) only exist once it has loaded; if WebGL is unavailable it never does, so do nothing.
      if (!mapReady || !vanMarker || !t._el) return;
      cancelAnimationFrame(raf); clearTimeout(leaveTimer);
      if (current && current !== t) { mark(current, false); if (current._el) current._el.classList.remove('is-arrived'); }
      current = t; mark(t, true);
      var r = t.route, km = r.len / 1000, dur = reduce ? 0 : Math.max(900, Math.min(2800, 650 + Math.sqrt(km) * 250));
      van.classList.add('is-on'); van.classList.remove('is-arrived');
      var t0 = null;
      function frame(ts) {
        if (!t0) t0 = ts;
        var p = dur ? Math.min(1, (ts - t0) / dur) : 1, s = at(r, ease(p) * r.len);
        vanMarker.setLngLat(s.pos);
        van.style.setProperty('--dir', s.dx < 0 ? -1 : 1);
        setTrail(s.upto, true);
        if (p < 1) raf = requestAnimationFrame(frame);
        else { van.classList.add('is-arrived'); t._el.classList.add('is-arrived'); }
      }
      raf = requestAnimationFrame(frame);
    }
    function park() {
      cancelAnimationFrame(raf);
      van.classList.remove('is-on', 'is-arrived');
      if (current) { mark(current, false); if (current._el) current._el.classList.remove('is-arrived'); current = null; }
      if (mapReady) setTrail(null, false);
    }
    var holdUntil = 0;
    function holdFor(ms) { holdUntil = Date.now() + ms; setTimeout(function () { if (Date.now() >= holdUntil && !hovering) park(); }, ms + 50); }
    var hovering = false;
    function hover(t) { hovering = true; pauseTour(9000); drive(t); }
    function leave() { hovering = false; clearTimeout(leaveTimer); leaveTimer = setTimeout(function () { if (!hovering && Date.now() >= holdUntil) park(); }, 450); }

    chips.forEach(function (ch) {
      var t = towns.filter(function (x) { return x.name === ch.getAttribute('data-town'); })[0];
      if (!t) return;
      ch.addEventListener('mouseenter', function () { hover(t); });
      ch.addEventListener('mouseleave', function () { leave(t); });
      ch.addEventListener('focus', function () { hover(t); });
      ch.addEventListener('blur', function () { leave(t); });
      ch.addEventListener('click', function () { hover(t); holdFor(3500); });
    });

    /* idle tour: the truck visits each town in turn until someone interacts */
    function pauseTour(ms) { pausedUntil = Date.now() + ms; }
    function tour() {
      if (!document.hidden && Date.now() > pausedUntil && !hovering && Date.now() >= holdUntil) {
        tourI = (tourI + 1) % towns.length; drive(towns[tourI]);
        setTimeout(function () { if (!hovering && Date.now() >= holdUntil && Date.now() > pausedUntil) park(); }, 2600 + 1400);
      }
      tourTimer = setTimeout(tour, 5200);
    }
    ['pointerdown', 'pointermove', 'wheel', 'keydown', 'focusin'].forEach(function (ev) { root.addEventListener(ev, function () { pauseTour(ev === 'pointermove' ? 4000 : 8000); }, { passive: true }); });


    /* ---------- popup card: photo, name, short description, "Read more" ---------- */
    var canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var pop = document.createElement('div');
    pop.className = 'btlmap-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-hidden', 'true');
    pop.innerHTML = '<button class="btlmap-pop__x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="btlmap-pop__img"><img alt="" decoding="async"></div>' +
      '<div class="btlmap-pop__body"><p class="btlmap-pop__tag"></p><h3 class="btlmap-pop__name"></h3><p class="btlmap-pop__desc"></p>' +
      '<a class="btlmap-pop__btn" href="#"><span>Read more</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>';
    root.appendChild(pop);
    var popFor = null, popSticky = false, popTimer = 0, popHoverTimer = 0;
    var popImg = pop.querySelector('img'), popName = pop.querySelector('.btlmap-pop__name'), popDesc = pop.querySelector('.btlmap-pop__desc'),
        popBtn = pop.querySelector('.btlmap-pop__btn'), popTag = pop.querySelector('.btlmap-pop__tag');

    function placePop() {
      if (!popFor) return;
      var W = map.getContainer().clientWidth, H = map.getContainer().clientHeight;
      if (W < 576) { pop.style.left = ''; pop.style.top = ''; pop.classList.remove('is-below', 'is-side'); return; }
      var p = map.project([popFor.lng, popFor.lat]);
      var pw = pop.offsetWidth, ph = pop.offsetHeight, pinH = popFor === base ? 52 : 34, m = 12;
      function cx(x) { return Math.max(m, Math.min(W - pw - m, x)); }
      function cy(y) { return Math.max(m, Math.min(H - ph - m, y)); }
      var tries = [
        { n: 'above', top: p.y - pinH - ph - 14, left: cx(p.x - pw / 2) },
        { n: 'below', top: p.y + 16, left: cx(p.x - pw / 2) },
        { n: 'right', top: cy(p.y - pinH / 2 - ph / 2), left: p.x + 24 },
        { n: 'left', top: cy(p.y - pinH / 2 - ph / 2), left: p.x - pw - 24 }
      ];
      var pick = null;
      for (var i = 0; i < tries.length; i++) {
        var t = tries[i];
        if (t.top >= m && t.top + ph <= H - m && t.left >= m && t.left + pw <= W - m) { pick = t; break; }
      }
      if (!pick) { // nothing fits cleanly: use the side with the most room, kept inside the map
        pick = (W - p.x > p.x) ? { n: 'right', top: cy(p.y - ph / 2), left: Math.min(p.x + 24, W - pw - m) } : { n: 'left', top: cy(p.y - ph / 2), left: Math.max(p.x - pw - 24, m) };
      }
      pop.style.left = pick.left + 'px'; pop.style.top = pick.top + 'px';
      pop.style.setProperty('--ax', Math.max(18, Math.min(pw - 18, p.x - pick.left)) + 'px');
      pop.classList.toggle('is-below', pick.n === 'below');
      pop.classList.toggle('is-side', pick.n === 'right' || pick.n === 'left');
    }
    function openPop(c, sticky) {
      clearTimeout(popTimer);
      if (popFor === c) { popSticky = popSticky || !!sticky; return; }
      if (popFor && popFor._el) popFor._el.classList.remove('has-pop');
      popFor = c; popSticky = !!sticky;
      popImg.src = prefix + c.img; popImg.alt = '';
      popName.textContent = c.name;
      popTag.textContent = c === base ? 'Home base' : 'Cities we serve';
      popDesc.textContent = c.desc || ''; popDesc.style.display = c.desc ? '' : 'none';
      popBtn.href = c.href; popBtn.setAttribute('aria-label', 'Read more about ' + c.name);
      pop.setAttribute('aria-label', c.name);
      pop.classList.remove('is-open'); placePop();
      requestAnimationFrame(function () { placePop(); pop.classList.add('is-open'); pop.setAttribute('aria-hidden', 'false'); });
      if (c._el) c._el.classList.add('has-pop');
    }
    function closePop(force) {
      if (!popFor || (popSticky && !force)) return;
      clearTimeout(popTimer);
      pop.classList.remove('is-open'); pop.setAttribute('aria-hidden', 'true');
      if (popFor._el) popFor._el.classList.remove('has-pop');
      popFor = null; popSticky = false;
    }
    function scheduleClose() { clearTimeout(popTimer); popTimer = setTimeout(function () { closePop(false); }, 380); }

    function initPopups() {
      all.forEach(function (c) {
        if (!c._el) return;
        if (canHover) {
          c._el.addEventListener('mouseenter', function () { clearTimeout(popTimer); clearTimeout(popHoverTimer); popHoverTimer = setTimeout(function () { openPop(c, false); }, 140); });
          c._el.addEventListener('mouseleave', function () { clearTimeout(popHoverTimer); scheduleClose(); });
        }
        c._el.addEventListener('click', function (e) { e.stopPropagation(); openPop(c, true); popSticky = true; });
      });
      pop.addEventListener('mouseenter', function () { clearTimeout(popTimer); });
      pop.addEventListener('mouseleave', function () { if (!popSticky) scheduleClose(); });
      pop.querySelector('.btlmap-pop__x').addEventListener('click', function () { closePop(true); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(true); });
      map.on('click', function () { closePop(true); });
      map.on('move', placePop);
      map.on('resize', placePop);
      // the town list opens the same card (works with keyboard and touch too)
      chips.forEach(function (ch) {
        var c = all.filter(function (x) { return x.name === ch.getAttribute('data-town'); })[0];
        if (!c) return;
        ch.addEventListener('click', function () { openPop(c, true); });
        ch.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hover(c); holdFor(3500); openPop(c, true); } });
      });
    }

    var reset = root.querySelector('.btlmap__reset');
    if (reset) reset.addEventListener('click', function () { map.fitBounds(bounds(), { padding: pad(), duration: reduce ? 0 : 900 }); park(); closePop(true); });

    map.on('load', function () {
      map.resize(); map.fitBounds(bounds(), { padding: pad(), duration: 0 });
      themeBasemap();
      setTimeout(function () { var a = root.querySelector('.maplibregl-ctrl-attrib'); if (a) a.classList.remove('maplibregl-compact-show'); }, 400);
      addLayers(); addMarkers(); initPopups(); mapReady = true;
      root.classList.remove('is-offline'); root.classList.add('is-live');
      declutter();
      all.forEach(function (c) { setTimeout(function () { if (c._el) c._el.classList.add('is-shown'); }, reduce ? 0 : 500 + all.indexOf(c) * 110); });
      if (!reduce) tourTimer = setTimeout(tour, 2600);
    });
    map.on('move', queueDeclutter);
    map.on('resize', function () { all.forEach(function (c) { c._w = 0; }); queueDeclutter(); });
    map.on('error', function (e) { if (!mapReady) root.classList.add('is-offline'); });
    // If the basemap never finishes loading (blocked network, no WebGL), show the "map could not load" note instead of an empty box.
    setTimeout(function () { if (!mapReady) root.classList.add('is-offline'); }, 12000);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { all.forEach(function (c) { c._w = 0; }); queueDeclutter(); });
    var lastW = root.clientWidth;
    window.addEventListener('resize', function () { if (Math.abs(root.clientWidth - lastW) < 80) return; lastW = root.clientWidth; map.fitBounds(bounds(), { padding: pad(), duration: 0 }); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
