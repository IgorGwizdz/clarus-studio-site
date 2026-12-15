/* Clarus Studio site behaviour. No libraries. Every part checks that its elements exist. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var REDUCE = mq('(prefers-reduced-motion: reduce)');
  var track = function (name) { try { if (window.umami && window.umami.track) window.umami.track(name); } catch (e) {} };
  var setPill = function (btn, on, onBg, onFg) {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.style.background = on ? (onBg || '#EFE6DC') : 'transparent';
    btn.style.color = on ? (onFg || '#1C1512') : '#EFE6DC';
    btn.style.borderColor = on ? (onBg || '#EFE6DC') : '#5A4A40';
  };

  /* ---------- Loader: only on slow first loads, once per visit ---------- */
  (function () {
    var root = $('[data-ref=rootRef]');
    if (!root || document.documentElement.classList.contains('seen')) { if (root) root.remove(); return; }
    var ring = $('[data-ref=ringRef]', root), word = $('[data-ref=wordRef]', root), count = $('[data-ref=countRef]', root);
    var t0 = performance.now(), shown = 0, done = false, fontsReady = !document.fonts, loaded = document.readyState === 'complete';
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fontsReady = true; });
    window.addEventListener('load', function () { loaded = true; });
    if (word && word.animate && !REDUCE) {
      word.animate([{ opacity: 0, filter: 'blur(22px)', letterSpacing: '0.5em' }, { opacity: 1, filter: 'blur(0px)', letterSpacing: '-0.04em' }],
        { duration: 1500, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    } else if (word) { word.style.opacity = '1'; }
    var finish = function (quick) {
      if (done) return; done = true;
      try { sessionStorage.setItem('clarus-loaded', '1'); } catch (e) {}
      var gone = function () { root.remove(); };
      if (!root.animate) return gone();
      if (REDUCE || quick) { root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: quick ? 180 : 400, fill: 'forwards' }).onfinish = gone; return; }
      if (count) count.textContent = '100';
      if (ring) ring.setAttribute('stroke-dashoffset', '0');
      root.animate([{ clipPath: 'inset(0 0 0% 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 900, delay: 150, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' }).onfinish = gone;
    };
    var progress = function () {
      var imgs = $$('img'), ok = imgs.filter(function (i) { return i.complete; }).length;
      return Math.min(1, (fontsReady ? 0.3 : 0) + 0.7 * (imgs.length ? ok / imgs.length : 1)) * (loaded ? 1 : 0.96);
    };
    var tick = function () {
      if (done) return;
      var p = progress(); shown += (p - shown) * 0.08;
      var elapsed = performance.now() - t0;
      if (ring) ring.setAttribute('stroke-dashoffset', String(1194 * (1 - shown)));
      if (count) count.textContent = String(Math.round(shown * 100));
      var ready = loaded && fontsReady && p >= 0.999;
      if (ready && elapsed < 350) return finish(true);
      if (ready && elapsed > 1300 && shown > 0.985) return finish(false);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(function () { finish(false); }, 8000);
  })();

  /* ---------- Custom cursor and smooth wheel: computers with a mouse only ---------- */
  (function () {
    var ring = $('[data-ref=ringRef]:not(circle)'), dot = $('[data-ref=dotRef]');
    if (!ring || !dot || !mq('(pointer: fine) and (hover: hover)') || window.innerWidth <= 1024) return;
    document.documentElement.classList.add('cc-on');
    var pos = { x: -100, y: -100 }, rp = { x: -100, y: -100 }, scale = 1, hover = false, down = false, sy = 0, ty = 0, smooth = false;
    window.addEventListener('mousemove', function (e) { pos = { x: e.clientX, y: e.clientY }; ring.style.opacity = '1'; dot.style.opacity = hover ? '0' : '1'; });
    window.addEventListener('mouseover', function (e) {
      hover = !!(e.target.closest && e.target.closest('a, button, input, textarea, select, label, [role=button]'));
      ring.style.backgroundColor = hover ? 'rgba(160,124,242,0.16)' : 'transparent'; dot.style.opacity = hover ? '0' : '1';
    });
    window.addEventListener('mousedown', function () { down = true; });
    window.addEventListener('mouseup', function () { down = false; });
    document.addEventListener('mouseleave', function () { ring.style.opacity = '0'; dot.style.opacity = '0'; });
    if (!REDUCE) {
      window.addEventListener('wheel', function (e) {
        if (e.ctrlKey || e.defaultPrevented) return;
        if (e.target.closest && e.target.closest('textarea, select, [data-native-scroll], [data-menu]')) return;
        e.preventDefault();
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (!smooth) { sy = window.scrollY; ty = window.scrollY; }
        ty = Math.max(0, Math.min(max, ty + (e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY)));
        smooth = true;
      }, { passive: false });
      window.addEventListener('scroll', function () { if (!smooth) { sy = window.scrollY; ty = window.scrollY; } }, { passive: true });
    }
    (function tick() {
      requestAnimationFrame(tick);
      if (smooth) {
        sy += (ty - sy) * 0.09;
        if (Math.abs(ty - sy) < 0.5) { sy = ty; smooth = false; }
        window.scrollTo(0, sy);
      }
      rp.x += (pos.x - rp.x) * 0.16; rp.y += (pos.y - rp.y) * 0.16;
      scale += ((down ? 0.75 : hover ? 1.7 : 1) - scale) * 0.2;
      ring.style.transform = 'translate3d(' + rp.x.toFixed(1) + 'px,' + rp.y.toFixed(1) + 'px,0) scale(' + scale.toFixed(3) + ')';
      dot.style.transform = 'translate3d(' + pos.x + 'px,' + pos.y + 'px,0)';
    })();
  })();

  /* ---------- Header: pinned bar on scroll up, progress line, phone menu ---------- */
  (function () {
    var bar = $('[data-ref=barRef]'), prog = $('[data-ref=progRef]'), menu = $('[data-menu]');
    var lastY = window.scrollY || 0, pinned = false, barH = 66;
    var setPinned = function (p) {
      if (!bar || p === pinned) return; pinned = p;
      bar.style.transform = 'translateY(' + (p ? '0%' : '-100%') + ')';
      bar.style.visibility = p ? 'visible' : 'hidden';
      bar.style.transitionDelay = '0s, ' + (p ? '0s' : '0.55s');
      bar.setAttribute('aria-hidden', p ? 'false' : 'true');
      if (prog && prog.parentElement) prog.parentElement.style.transform = 'translateY(' + (p ? barH : 0) + 'px)';
    };
    var onScroll = function () {
      var y = window.scrollY || 0, max = document.documentElement.scrollHeight - window.innerHeight;
      if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0).toFixed(4) + ')';
      if (bar && bar.offsetHeight) barH = bar.offsetHeight;
      var p = pinned;
      if (y < 160) p = false; else if (y < lastY - 2) p = true; else if (y > lastY + 2) p = false;
      lastY = y; setPinned(p);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    if (menu) {
      var btns = $$('[data-on-click=toggleMenu]');
      var open = function (o) {
        menu.hidden = !o;
        document.documentElement.style.overflow = o ? 'hidden' : '';
        btns.forEach(function (b) { b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
        if (o) { var c = $('button', menu); if (c) c.focus(); }
      };
      btns.forEach(function (b) { b.addEventListener('click', function () { open(menu.hidden); }); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) open(false); });
    }
  })();

  /* ---------- Footer image drift ---------- */
  (function () {
    var img = $('footer [data-ref=imgRef]');
    if (!img || REDUCE || !img.animate) return;
    img.animate([{ transform: 'scale(1.08) translate(0px, 0px)' }, { transform: 'scale(1.18) translate(-40px, -24px)' }],
      { duration: 26000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  })();

  /* ---------- Home: fog lens hero, click to reveal ---------- */
  (function () {
    var hero = $('[data-ref=heroRef]'), fog = $('[data-ref=fogRef]'), img = hero ? $('[data-ref=imgRef]', hero) : null;
    if (!hero || !fog) return;
    if (REDUCE) {
      var m0 = 'radial-gradient(circle 260px at 68% 42%, transparent 0%, transparent 50%, #000 100%)';
      fog.style.maskImage = m0; fog.style.webkitMaskImage = m0; return;
    }
    var trail = [], lens = null, target = null, lastMove = -99999, reveal = null, revealed = false;
    hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); target = { x: e.clientX - r.left, y: e.clientY - r.top }; lastMove = performance.now(); });
    hero.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a, button, input, label')) return;
      var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = hero.clientWidth, h = hero.clientHeight;
      var far = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) * 1.15;
      revealed = !revealed; reveal = { x: x, y: y, far: far, start: performance.now(), open: revealed }; lastMove = performance.now();
    });
    var visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(hero);
    var g = function (x, y, r) { return 'radial-gradient(circle ' + Math.round(r) + 'px at ' + Math.round(x) + 'px ' + Math.round(y) + 'px, transparent 0%, transparent 45%, #000 100%)'; };
    (function tick(t) {
      requestAnimationFrame(tick);
      if (!visible || !t) return;
      var w = hero.clientWidth, h = hero.clientHeight, idle = t - lastMove > 2600 || !target;
      var tx = idle ? w * (0.58 + 0.26 * Math.sin(t * 0.00032)) : target.x;
      var ty = idle ? h * (0.42 + 0.12 * Math.sin(t * 0.00057 + 1)) : target.y;
      if (!lens) lens = { x: tx, y: ty };
      lens.x += (tx - lens.x) * 0.06; lens.y += (ty - lens.y) * 0.06;
      var last = trail[trail.length - 1];
      if (!last || Math.hypot(lens.x - last.x, lens.y - last.y) > 14) trail.push({ x: lens.x, y: lens.y, life: 1 });
      trail.forEach(function (p) { p.life -= 0.0055; });
      trail = trail.filter(function (p) { return p.life > 0; }).slice(-28);
      var R = idle ? 180 : 160;
      var layers = [g(lens.x, lens.y, R)].concat(trail.map(function (p) { return g(p.x, p.y, R * (0.25 + 0.75 * p.life)); }));
      if (reveal) {
        var k = Math.min(1, (t - reveal.start) / (reveal.open ? 1400 : 1100));
        var e = reveal.open ? 1 - Math.pow(1 - k, 3) : Math.pow(1 - k, 2);
        layers.push('radial-gradient(circle ' + Math.round(Math.max(1, e * reveal.far)) + 'px at ' + Math.round(reveal.x) + 'px ' + Math.round(reveal.y) + 'px, transparent 0%, transparent 88%, #000 100%)');
        if (!reveal.open && k >= 1) reveal = null;
      }
      var m = layers.join(',');
      fog.style.maskImage = m; fog.style.webkitMaskImage = m;
      fog.style.maskComposite = 'intersect'; fog.style.webkitMaskComposite = 'source-in';
      if (img) img.style.transform = 'translate(' + ((lens.x / w - 0.5) * -26).toFixed(1) + 'px,' + ((lens.y / h - 0.5) * -14).toFixed(1) + 'px)';
    })();
  })();

  /* ---------- Magnetic button ---------- */
  $$('[data-on-mousemove=magMove]').forEach(function (a) {
    var inner = a.querySelector('span');
    a.addEventListener('mousemove', function (e) {
      if (REDUCE) return;
      var r = a.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      a.style.transform = 'translate(' + Math.round(dx * 0.3) + 'px,' + Math.round(dy * 0.4) + 'px)';
      if (inner) inner.style.transform = 'translate(' + Math.round(dx * 0.12) + 'px,' + Math.round(dy * 0.15) + 'px)';
    });
    a.addEventListener('mouseleave', function () { a.style.transform = 'translate(0px,0px)'; if (inner) inner.style.transform = 'translate(0px,0px)'; });
  });

  /* ---------- Home: before / after ---------- */
  (function () {
    var cmp = $('.cmp'); if (!cmp) return;
    var aft = $('.aft', cmp), range = $('input[type=range]', cmp), line = $('div.cmph', cmp);
    var oldB = $('[data-on-click=showOld]'), newB = $('[data-on-click=showNew]');
    var nameIn = $('[data-on-change=setName]'), brands = $$('[data-brand]'), ups = $$('[data-brand-up]');
    var def = brands.length ? brands[0].textContent : '';
    var setPos = function (p) {
      if (aft) aft.style.clipPath = 'inset(0 0 0 ' + p + '%)';
      if (line) line.style.left = p + '%';
      if (range) range.value = p;
      if (oldB) setPill(oldB, p >= 50, '#EFE6DC', '#1C1512');
      if (newB) setPill(newB, p < 50, '#6E35E0', '#FFFFFF');
      if (newB) newB.style.color = '#FFFFFF';
    };
    if (range) {
      range.addEventListener('input', function () { if (aft) aft.classList.add('dragging'); setPos(Number(range.value)); });
      range.addEventListener('change', function () { if (aft) aft.classList.remove('dragging'); });
    }
    if (oldB) oldB.addEventListener('click', function () { setPos(100); });
    if (newB) newB.addEventListener('click', function () { setPos(0); track('compare-switch'); });
    if (mq('(max-width: 640px)')) setPos(100);
    if (nameIn) nameIn.addEventListener('input', function () {
      var v = nameIn.value.slice(0, 32).trim() || def;
      brands.forEach(function (b) { b.textContent = v; });
      ups.forEach(function (b) { b.textContent = v.toUpperCase(); });
    });
  })();

  /* ---------- Services: sideways steps on computers, questions ---------- */
  (function () {
    var wrap = $('[data-ref=hsWrap]'), pin = $('[data-ref=hsPin]'), trk = $('[data-ref=hsTrack]'), barEl = $('[data-ref=hsBar]'), align = $('[data-ref=hsAlign]');
    if (wrap && pin && trk && !REDUCE) {
      var on = false, dist = 0, hx = 0;
      var layout = function () {
        var vh = window.innerHeight;
        on = vh > 300 && window.innerWidth > 1024;
        if (!on) { pin.style.height = ''; pin.style.overflowX = ''; wrap.style.height = ''; trk.style.transform = ''; trk.style.paddingLeft = ''; trk.style.paddingRight = ''; hx = 0; return; }
        pin.style.height = vh + 'px'; pin.style.overflowX = 'hidden'; pin.removeAttribute('data-native-scroll');
        var padL = align ? Math.round(align.getBoundingClientRect().left) : 48;
        trk.style.paddingLeft = padL + 'px'; trk.style.paddingRight = padL + 'px';
        var last = trk.lastElementChild, tr = trk.getBoundingClientRect();
        var right = last ? last.getBoundingClientRect().right - tr.left - hx : trk.scrollWidth - padL;
        dist = Math.max(0, right - (pin.clientWidth - padL));
        wrap.style.height = (vh + dist) + 'px';
      };
      window.addEventListener('resize', layout); window.addEventListener('load', layout);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
      layout(); setTimeout(layout, 600);
      (function tick() {
        requestAnimationFrame(tick);
        if (!on) return;
        var r = wrap.getBoundingClientRect(), span = wrap.offsetHeight - window.innerHeight;
        var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0, target = -p * dist;
        hx += (target - hx) * 0.1; if (Math.abs(target - hx) < 0.1) hx = target;
        trk.style.transform = 'translate3d(' + hx.toFixed(2) + 'px,0,0)';
        if (barEl) barEl.style.transform = 'scaleX(' + (dist ? -hx / dist : 0).toFixed(4) + ')';
      })();
    }
    var faqs = $$('[data-faq]');
    var setFaq = function (el, o) {
      var b = $('[data-faq-btn]', el), icon = $('[data-faq-icon]', el), panel = $('[data-faq-panel]', el);
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
      if (icon) icon.style.transform = 'rotate(' + (o ? '45deg' : '0deg') + ')';
      panel.style.gridTemplateRows = o ? '1fr' : '0fr'; panel.style.opacity = o ? '1' : '0';
      panel.style.visibility = o ? 'visible' : 'hidden'; panel.style.transitionDelay = '0s, 0s, ' + (o ? '0s' : '0.5s');
    };
    faqs.forEach(function (el) {
      $('[data-faq-btn]', el).addEventListener('click', function () {
        var o = $('[data-faq-btn]', el).getAttribute('aria-expanded') !== 'true';
        faqs.forEach(function (x) { setFaq(x, x === el && o); });
      });
    });
  })();

  /* ---------- About: greeting in three languages ---------- */
  (function () {
    var btns = $$('[data-greet]'), p = $('[data-greeting]'), mk = $('[data-market]');
    if (!btns.length || !p) return;
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-pressed') === 'true') return;
        btns.forEach(function (x) { setPill(x, x === b); });
        p.textContent = b.getAttribute('data-text'); p.lang = b.getAttribute('data-greet');
        p.classList.toggle('sw1'); p.classList.toggle('sw2');
        if (mk) mk.textContent = b.getAttribute('data-market');
      });
    });
  })();

  /* ---------- Work: filters ---------- */
  (function () {
    var btns = $$('[data-filter]'), cards = $$('[data-cats]');
    if (!btns.length) return;
    var apply = function (id) {
      var n = 0;
      cards.forEach(function (c) {
        var show = id === 'all' || c.getAttribute('data-cats').split(' ').indexOf(id) >= 0;
        c.hidden = !show;
        if (show) { c.style.marginTop = (n % 2) ? '140px' : '0px'; n++; }
      });
    };
    btns.forEach(function (b) {
      b.addEventListener('click', function () { btns.forEach(function (x) { setPill(x, x === b); }); apply(b.getAttribute('data-filter')); });
    });
  })();

  /* ---------- Contact: service chips and Netlify form ---------- */
  (function () {
    var form = $('[data-contact-form]'); if (!form) return;
    var chips = $$('[data-chip]'), hiddenIn = form.querySelector('input[name=interested_in]');
    var sync = function () {
      if (hiddenIn) hiddenIn.value = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })
        .map(function (c) { return c.textContent.trim(); }).join(', ');
    };
    chips.forEach(function (c) { c.addEventListener('click', function () { setPill(c, c.getAttribute('aria-pressed') !== 'true'); sync(); }); });
    sync();
    var wrapEl = $('[data-form-wrap]'), sent = $('[data-sent]'), failed = $('[data-failed]');
    var btn = form.querySelector('button[type=submit]'), label = $('[data-btn-label]', form), idle = label ? label.textContent : '';
    var showSent = function () { if (wrapEl) wrapEl.hidden = true; if (sent) { sent.hidden = false; sent.setAttribute('tabindex', '-1'); sent.focus(); } };
    if (/[?&]sent=1/.test(location.search)) showSent();
    form.addEventListener('submit', function (e) {
      if (!window.fetch) return; // the browser posts the form normally
      e.preventDefault();
      if (btn.disabled) return;
      sync();
      btn.disabled = true; if (label) label.textContent = label.getAttribute('data-sending'); if (failed) failed.hidden = true;
      var body = new URLSearchParams(new FormData(form)).toString();
      fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
        .then(function (r) { if (!r.ok) throw new Error(r.status); track('form-sent'); showSent(); })
        .catch(function () { if (failed) failed.hidden = false; })
        .then(function () { btn.disabled = false; if (label) label.textContent = idle; });
    });
  })();
})();
