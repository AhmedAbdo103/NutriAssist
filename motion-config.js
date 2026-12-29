/* نسِّق — shared spring motion settings and lightweight offline motion engine.
   No runtime CDN, no added package, and no dependency on a network connection. */
(function (window, document) {
  'use strict';
  if (window.NasaqMotion) return;

  const SETTINGS = Object.freeze({
    quick: Object.freeze({ stiffness: 430, damping: 38, mass: 1, restSpeed: 0.035, restDelta: 0.25 }),
    standard: Object.freeze({ stiffness: 340, damping: 34, mass: 1, restSpeed: 0.025, restDelta: 0.2 }),
    playful: Object.freeze({ stiffness: 420, damping: 23, mass: 1, restSpeed: 0.02, restDelta: 0.18 })
  });
  const active = new WeakMap();
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionAllowed = () => !(reduced && reduced.matches);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  function springNumber(owner, key, from, to, setter, preset) {
    let map = active.get(owner);
    if (!map) { map = new Map(); active.set(owner, map); }
    const old = map.get(key);
    if (old && old.frame) cancelAnimationFrame(old.frame);
    const cfg = typeof preset === 'string' ? (SETTINGS[preset] || SETTINGS.quick) : (preset || SETTINGS.quick);
    if (!motionAllowed()) { setter(to); map.delete(key); return; }
    let x = Number.isFinite(from) ? from : to;
    let velocity = old && Number.isFinite(old.velocity) ? old.velocity : 0;
    let last = 0;
    const state = { frame: 0, velocity: velocity };
    const tick = now => {
      const dt = last ? Math.min((now - last) / 1000, 0.032) : 1 / 60;
      last = now;
      const acceleration = (-cfg.stiffness * (x - to) - cfg.damping * velocity) / cfg.mass;
      velocity += acceleration * dt;
      x += velocity * dt;
      setter(x);
      state.velocity = velocity;
      if (Math.abs(velocity) <= cfg.restSpeed && Math.abs(to - x) <= cfg.restDelta) {
        setter(to); map.delete(key); return;
      }
      state.frame = requestAnimationFrame(tick);
    };
    map.set(key, state);
    state.frame = requestAnimationFrame(tick);
  }

  function pressScale(el, target, preset) {
    if (!el || !el.isConnected) return;
    const current = Number.parseFloat(el.style.scale || getComputedStyle(el).scale || '1');
    springNumber(el, 'press-scale', Number.isFinite(current) ? current : 1, target,
      value => { el.style.scale = String(value); }, preset || 'quick');
  }

  function watchDrawer() {
    const root = document.getElementById('na-side-drawer');
    const panel = root && root.querySelector('.na-drawer-panel');
    if (!root || !panel || !window.MutationObserver) return;
    let x = root.classList.contains('is-open') ? 0 : 105;
    const render = value => { x = value; panel.style.transition = 'none'; panel.style.transform = 'translateX(' + value + '%)'; };
    const update = () => springNumber(panel, 'drawer-x', x, root.classList.contains('is-open') ? 0 : 105, render, 'standard');
    render(x);
    new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  function watchFoodSheet() {
    const root = document.getElementById('food-picker-modal');
    const sheet = root && root.querySelector('.modal-animate');
    if (!root || !sheet || !window.MutationObserver) return;
    let y = 0;
    const visible = () => !root.classList.contains('hidden') && getComputedStyle(root).display !== 'none';
    const render = value => { y = value; sheet.style.transition = 'none'; sheet.style.translate = '0 ' + value + 'px'; };
    const update = () => {
      if (!visible()) return;
      render(14);
      springNumber(sheet, 'food-sheet-y', 14, 0, render, 'standard');
    };
    new MutationObserver(update).observe(root, { attributes: true, attributeFilter: ['class', 'style'] });
    if (visible()) update();
  }

  function bindPressMotion() {
    const selector = '#main-app-shell nav .nav-pill, #main-app-shell nav .mobile-nav-btn, .app-screen button, .card-3d';
    document.addEventListener('pointerdown', event => {
      const el = event.target.closest(selector);
      if (!el || el.disabled || el.closest('#nasaq-offline-assistant-launch')) return;
      pressScale(el, 0.982, 'quick');
    }, true);
    const release = event => {
      const el = event.target && event.target.closest ? event.target.closest(selector) : null;
      if (el) pressScale(el, 1, 'quick');
    };
    document.addEventListener('pointerup', release, true);
    document.addEventListener('pointercancel', release, true);
    document.addEventListener('click', event => {
      const el = event.target.closest('#main-app-shell nav .nav-pill, #main-app-shell nav .mobile-nav-btn');
      if (!el) return;
      pressScale(el, 1.035, 'quick');
      window.setTimeout(() => { if (el.isConnected) pressScale(el, 1, 'quick'); }, 90);
    }, true);
  }

  function bindAssistantInertia() {
    const launch = document.getElementById('nasaq-offline-assistant-launch');
    if (!launch) return;
    let sample = null;
    let dragged = false;
    const bounds = () => ({ maxX: Math.max(0, innerWidth - launch.offsetWidth), maxY: Math.max(0, innerHeight - launch.offsetHeight) });
    document.addEventListener('pointerdown', event => {
      if (event.target !== launch && !launch.contains(event.target)) return;
      sample = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), vx: 0, vy: 0 };
      dragged = false;
      try { launch.setPointerCapture(event.pointerId); } catch (_) {}
    }, true);
    document.addEventListener('pointermove', event => {
      if (!sample || sample.id !== event.pointerId) return;
      const now = performance.now(), dt = Math.max(1, now - sample.t);
      const vx = (event.clientX - sample.x) / dt, vy = (event.clientY - sample.y) / dt;
      sample.vx = sample.vx * 0.55 + vx * 0.45;
      sample.vy = sample.vy * 0.55 + vy * 0.45;
      if (Math.abs(event.movementX || 0) + Math.abs(event.movementY || 0) > 2) dragged = true;
      sample.x = event.clientX; sample.y = event.clientY; sample.t = now;
    }, true);
    const finish = event => {
      if (!sample || sample.id !== event.pointerId) return;
      const current = sample;
      sample = null;
      if (!dragged || !motionAllowed()) return;
      const start = launch.getBoundingClientRect();
      const edge = bounds();
      let x = clamp(start.left, 0, edge.maxX), y = clamp(start.top, 0, edge.maxY);
      let vx = clamp(current.vx * 1000, -1800, 1800), vy = clamp(current.vy * 1000, -1800, 1800);
      let last = 0;
      const friction = 5.2;
      const tick = now => {
        const dt = last ? Math.min((now - last) / 1000, 0.032) : 1 / 60;
        last = now;
        const decay = Math.exp(-friction * dt);
        const nx = x + vx * dt, ny = y + vy * dt;
        vx *= decay; vy *= decay;
        const max = bounds();
        x = clamp(nx, 0, max.maxX); y = clamp(ny, 0, max.maxY);
        launch.style.left = x + 'px'; launch.style.top = y + 'px'; launch.style.right = 'auto'; launch.style.bottom = 'auto';
        const hitX = nx !== x, hitY = ny !== y;
        if (hitX) vx = -vx * 0.22;
        if (hitY) vy = -vy * 0.22;
        if (Math.abs(vx) < 16 && Math.abs(vy) < 16) {
          const pos = { x, y };
          try { localStorage.setItem('nasaqAssistantLauncherPositionV2', JSON.stringify(pos)); } catch (_) {}
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    document.addEventListener('pointerup', finish, true);
    document.addEventListener('pointercancel', finish, true);
  }

  function init() {
    watchDrawer();
    watchFoodSheet();
    bindPressMotion();
    bindAssistantInertia();
  }
  window.NasaqMotion = Object.freeze({ settings: SETTINGS, springNumber, pressScale, init });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window, document);
