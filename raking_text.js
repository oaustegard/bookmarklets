javascript:
/* @title: Raking Light Text */
/* @description: Treats the page's text as raised type and lights it from above: each light casts perspective drop shadows, tints the glyph edges that face it and leaves the page darker away from it. The pointer moves the light; a panel sets the effect strength and light height. */
(function () {
  /* Run again to switch it off */
  if (window.__rakingText) { window.__rakingText.stop(); return; }

  try {
    console.log('Raking Light Text: starting');

    /* Model: every text element is a slab of height h = HEIGHT_PER_PX x size x sqrt(size/36) x effect, lit by point lights
       lightH pixels above the page. A slab at distance d from the point under a light casts its outline
       d*h/(H-h) further away, so shadows grow with distance and with font size. */
    const HEIGHT_PER_PX = 0.22;
    const MAX_HEIGHT = 12;            /* at effect 1: display-size headings do not throw shadows across the page */
    const LIGHT_RADIUS = 90;          /* light size in px: softens shadows that fall further */
    const MAX_ELEMENTS = 8000;
    const MAX_MIN_SIZE = 48;          /* top of the cutoff slider */
    const COLORS = ['255,214,160', '160,196,255', '255,160,208', '170,255,190'];
    const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg', 'SVG', 'CANVAS', 'IFRAME', 'CODE', 'PRE']);
    const opts = window.__rakingTextOptions || {};   /* a page may preset { effect, height } before running it */

    let effect = opts.effect ?? 1.6;  /* 0 = off, 1 = gentle, 3 = theatrical */
    let lightH = opts.height ?? 480;
    let minSize = opts.minSize ?? 20; /* text smaller than this many px keeps its own look */
    const lights = [{ x: innerWidth * 0.3, y: innerHeight * 0.25, color: COLORS[0] }];
    let items = [];
    let dirty = true;
    let raf = 0;

    /* Collect elements that directly contain visible text */
    function scan() {
      const seen = new Set(items.map((it) => it.el));
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          const p = node.parentElement;
          if (!p || SKIP.has(p.tagName) || p.closest('svg,code,pre,textarea,[contenteditable=""],[contenteditable="true"]')) return NodeFilter.FILTER_REJECT;
          if (p.closest('#raking-text-ui')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      let node;
      while ((node = walker.nextNode()) && items.length < MAX_ELEMENTS) {
        const el = node.parentElement;
        if (seen.has(el)) continue;
        seen.add(el);
        items.push({ el, size: parseFloat(getComputedStyle(el).fontSize) || 16, original: el.style.textShadow });
      }
      dirty = true;
      console.log(`Raking Light Text: ${items.length} text elements`);
    }

    /* One element's shadow list for all lights */
    function shadowFor(rect, size, original) {
      /* height grows faster than size (size^1.5): headings stand tall, body text stays low enough to read */
      const h = Math.min(MAX_HEIGHT, size * HEIGHT_PER_PX * Math.sqrt(size / 36)) * effect;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const strength = Math.min(1.8, 0.5 + 0.55 * effect);
      const parts = [];
      for (const L of lights) {
        const dx = cx - L.x, dy = cy - L.y;
        const d2 = dx * dx + dy * dy;
        const k = h / Math.max(1, lightH - h);
        const near = (lightH * lightH) / (d2 + lightH * lightH);   /* 1 under the light, falling with distance */
        /* small type gets a fainter shadow, so body text reads as embossed rather than doubled */
        const weight = Math.min(1, 0.5 + h / 10);
        const alpha = Math.min(0.85, (0.12 + 0.36 * near) * weight * strength);
        parts.push(`${(dx * k).toFixed(2)}px ${(dy * k).toFixed(2)}px ${(0.8 + LIGHT_RADIUS * k).toFixed(2)}px rgba(0,0,0,${alpha.toFixed(3)})`);
        /* the edge facing the light catches it: a thin tint toward the light */
        const d = Math.sqrt(d2) || 1;
        const t = 0.4 + h * 0.07;
        const tint = Math.min(0.95, (0.25 + 0.5 * near) * Math.min(1.4, 0.4 + 0.45 * effect));
        parts.push(`${(-dx / d * t).toFixed(2)}px ${(-dy / d * t).toFixed(2)}px 0px rgba(${L.color},${tint.toFixed(3)})`);
      }
      if (original) parts.push(original);
      return parts.join(', ');
    }

    /* Light falloff: the page darkens away from every light (a mask keeps it clear near any of them),
       and each light adds a faint glow of its colour */
    function drawFalloff() {
      const reach = Math.round(lightH * 1.5);
      const dark = Math.min(0.62, 0.16 * effect);
      const at = (L) => `${L.x.toFixed(0)}px ${L.y.toFixed(0)}px`;
      const mask = lights.map((L) => `radial-gradient(circle ${reach}px at ${at(L)}, transparent 0, transparent 18%, #000 100%)`).join(', ');
      shade.style.background = `rgba(10,8,6,${dark.toFixed(3)})`;
      shade.style.maskImage = mask;
      shade.style.webkitMaskImage = mask;
      shade.style.maskComposite = 'intersect';
      shade.style.webkitMaskComposite = 'source-in';
      glow.style.background = lights.map((L) => `radial-gradient(circle ${Math.round(reach * 0.6)}px at ${at(L)}, rgba(${L.color},${Math.min(0.3, 0.08 * effect).toFixed(3)}), transparent)`).join(', ');
    }

    function render() {
      raf = 0;
      if (!dirty) return;
      dirty = false;
      const vh = innerHeight, vw = innerWidth;
      /* read every rect first, then write, so the browser lays out once */
      const rects = items.map((it) => it.el.getBoundingClientRect());
      for (let i = 0; i < items.length; i++) {
        const r = rects[i];
        if (r.bottom < -50 || r.top > vh + 50 || r.right < -50 || r.left > vw + 50 || r.width === 0) continue;
        items[i].el.style.textShadow = effect > 0 && items[i].size >= minSize ? shadowFor(r, items[i].size, items[i].original) : items[i].original;
      }
      drawFalloff();
      drawMarkers();
    }
    const schedule = () => { dirty = true; if (!raf) raf = requestAnimationFrame(render); };

    /* UI: falloff layers, a dot per light, and a small control panel */
    const ui = document.createElement('div');
    ui.id = 'raking-text-ui';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
    const shade = document.createElement('div');
    shade.style.cssText = 'position:fixed;inset:0;pointer-events:none;';
    const glow = document.createElement('div');
    glow.style.cssText = 'position:fixed;inset:0;pointer-events:none;mix-blend-mode:soft-light;';
    ui.append(shade, glow);
    const panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:12px;bottom:12px;width:230px;pointer-events:auto;font:12px/1.4 system-ui,sans-serif;color:#f4efe6;background:rgba(20,18,16,0.86);padding:10px 12px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,0.35);';
    const row = (label, min, max, step, value) => {
      const wrap = document.createElement('label');
      wrap.style.cssText = 'display:block;margin:2px 0 6px;';
      const text = document.createElement('span');
      text.textContent = label;
      const input = document.createElement('input');
      input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
      input.style.cssText = 'display:block;width:100%;accent-color:#ffcf7a;margin:2px 0 0;';
      wrap.append(text, input);
      panel.appendChild(wrap);
      return input;
    };
    const title = document.createElement('div');
    title.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-weight:600;margin-bottom:4px;';
    title.textContent = 'Raking light';
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = '×'; close.title = 'Turn off (Esc)';
    close.style.cssText = 'font:16px/1 system-ui;color:#f4efe6;background:none;border:0;cursor:pointer;padding:0 2px;';
    title.appendChild(close);
    panel.appendChild(title);
    const effectInput = row('Effect', 0, 3, 0.05, effect);
    const heightInput = row('Light height', 120, 1600, 10, lightH);
    const minInput = row(`Skip text below ${minSize} px`, 0, MAX_MIN_SIZE, 1, minSize);
    const minLabel = minInput.previousSibling;
    const keys = document.createElement('div');
    keys.style.cssText = 'opacity:0.7;';
    keys.textContent = 'P pin a light · C clear pins · [ ] effect · + − height · Esc off';
    panel.appendChild(keys);
    ui.appendChild(panel);
    document.body.appendChild(ui);
    effectInput.addEventListener('input', () => { effect = +effectInput.value; schedule(); });
    heightInput.addEventListener('input', () => { lightH = +heightInput.value; schedule(); });
    minInput.addEventListener('input', () => { minSize = +minInput.value; schedule(); });
    close.addEventListener('click', () => stop());

    const markers = [];
    function drawMarkers() {
      while (markers.length < lights.length) {
        const m = document.createElement('div');
        m.style.cssText = 'position:fixed;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;pointer-events:none;';
        ui.insertBefore(m, panel); markers.push(m);
      }
      while (markers.length > lights.length) markers.pop().remove();
      lights.forEach((L, i) => {
        markers[i].style.left = `${L.x}px`;
        markers[i].style.top = `${L.y}px`;
        markers[i].style.background = `rgb(${L.color})`;
        markers[i].style.boxShadow = `0 0 14px 5px rgba(${L.color},0.85)`;
      });
      effectInput.value = effect;
      heightInput.value = lightH;
      minInput.value = minSize;
      minLabel.textContent = minSize > 0 ? `Skip text below ${minSize} px` : 'Skip no text';
    }

    /* Input */
    const onMove = (e) => {
      const p = e.touches ? e.touches[0] : e;
      if (!p || panel.contains(e.target)) return;
      lights[0].x = p.clientX; lights[0].y = p.clientY;
      schedule();
    };
    const onKey = (e) => {
      if (e.target.closest && e.target.closest('input:not([type=range]),textarea,[contenteditable="true"]')) return;
      if (e.key === 'Escape') { stop(); return; }
      if (e.key === '+' || e.key === '=') lightH = Math.min(1600, Math.round(lightH * 1.2));
      else if (e.key === '-' || e.key === '_') lightH = Math.max(120, Math.round(lightH / 1.2));
      else if (e.key === ']') effect = Math.min(3, +(effect + 0.25).toFixed(2));
      else if (e.key === '[') effect = Math.max(0, +(effect - 0.25).toFixed(2));
      else if (e.key === 'p' || e.key === 'P') { if (lights.length < 4) lights.push({ x: lights[0].x, y: lights[0].y, color: COLORS[lights.length] }); }
      else if (e.key === 'c' || e.key === 'C') lights.length = 1;
      else return;
      schedule();
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('touchmove', onMove, { passive: true });
    addEventListener('scroll', schedule, { passive: true, capture: true });
    addEventListener('resize', schedule);
    addEventListener('keydown', onKey);
    let rescanTimer = 0;
    const observer = new MutationObserver((list) => {
      if (list.every((m) => ui.contains(m.target))) return;
      clearTimeout(rescanTimer); rescanTimer = setTimeout(scan, 600);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    function stop() {
      removeEventListener('pointermove', onMove);
      removeEventListener('touchmove', onMove);
      removeEventListener('scroll', schedule, { capture: true });
      removeEventListener('resize', schedule);
      removeEventListener('keydown', onKey);
      observer.disconnect();
      clearTimeout(rescanTimer);
      if (raf) cancelAnimationFrame(raf);
      for (const it of items) it.el.style.textShadow = it.original;
      ui.remove();
      delete window.__rakingText;
      console.log('Raking Light Text: off');
    }
    window.__rakingText = {
      stop, lights,
      get effect() { return effect; }, set effect(v) { effect = +v; schedule(); },
      get height() { return lightH; }, set height(v) { lightH = +v; schedule(); },
      get minSize() { return minSize; }, set minSize(v) { minSize = +v; schedule(); },
      moveTo(x, y) { lights[0].x = x; lights[0].y = y; schedule(); },
    };

    scan();
    render();
    console.log('Raking Light Text: on');
  } catch (error) {
    console.error('Raking Light Text error:', error);
    alert('Raking Light Text failed: ' + error.message);
  }
})();
