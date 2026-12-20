javascript:
/* @title: Raking Light Text */
/* @description: Treats the page's text as raised type and lights it from above: each light casts perspective drop shadows and tints the glyph edges that face it. The pointer moves the light. */
(function () {
  /* Run again to switch it off */
  if (window.__rakingText) { window.__rakingText.stop(); return; }

  try {
    console.log('Raking Light Text: starting');

    /* Model: every text element is a slab whose height is its font size times HEIGHT_PER_PX, lit by point
       lights LIGHT_H pixels above the page. A slab of height h at distance d from the point under a light
       casts its outline d*h/(H-h) further away, so the offset grows with distance and with font size. */
    const HEIGHT_PER_PX = 0.22;
    const MAX_HEIGHT = 12;            /* so display-size headings do not throw shadows across the page */
    const LIGHT_RADIUS = 40;          /* light size in px: softens shadows that fall further */
    const MAX_ELEMENTS = 8000;
    const COLORS = ['255,214,160', '160,196,255', '255,160,208', '170,255,190'];
    const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'svg', 'SVG', 'CANVAS', 'IFRAME', 'CODE', 'PRE']);

    let lightH = 520;
    const lights = [{ x: innerWidth * 0.3, y: innerHeight * 0.25, color: COLORS[0], pinned: false }];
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
        const size = parseFloat(getComputedStyle(el).fontSize) || 16;
        items.push({ el, h: Math.min(MAX_HEIGHT, size * HEIGHT_PER_PX), original: el.style.textShadow });
      }
      dirty = true;
      console.log(`Raking Light Text: ${items.length} text elements`);
    }

    /* One element's shadow list for all lights */
    function shadowFor(rect, h, original) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const parts = [];
      for (const L of lights) {
        const dx = cx - L.x, dy = cy - L.y;
        const d2 = dx * dx + dy * dy;
        const k = h / Math.max(1, lightH - h);
        const near = (lightH * lightH) / (d2 + lightH * lightH);   /* 1 under the light, falling with distance */
        const sx = dx * k, sy = dy * k;
        const blur = 0.8 + LIGHT_RADIUS * k;
        /* small type gets a fainter shadow, so body text reads as embossed rather than doubled */
        const weight = Math.min(1, 0.45 + h / 12);
        parts.push(`${sx.toFixed(2)}px ${sy.toFixed(2)}px ${blur.toFixed(2)}px rgba(0,0,0,${((0.1 + 0.32 * near) * weight).toFixed(3)})`);
        /* the edge facing the light catches it: a thin tint toward the light */
        const d = Math.sqrt(d2) || 1;
        const t = 0.35 + h * 0.06;
        parts.push(`${(-dx / d * t).toFixed(2)}px ${(-dy / d * t).toFixed(2)}px 0px rgba(${L.color},${(0.25 + 0.45 * near).toFixed(3)})`);
      }
      if (original) parts.push(original);
      return parts.join(', ');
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
        items[i].el.style.textShadow = shadowFor(r, items[i].h, items[i].original);
      }
      drawMarkers();
    }
    const schedule = () => { dirty = true; if (!raf) raf = requestAnimationFrame(render); };

    /* UI: a glowing dot per light and a hint line */
    const ui = document.createElement('div');
    ui.id = 'raking-text-ui';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
    const hint = document.createElement('div');
    hint.style.cssText = 'position:fixed;right:10px;bottom:10px;font:12px/1.4 system-ui,sans-serif;color:#fff;background:rgba(0,0,0,0.65);padding:6px 9px;border-radius:6px;';
    ui.appendChild(hint);
    document.body.appendChild(ui);
    const markers = [];
    function drawMarkers() {
      while (markers.length < lights.length) {
        const m = document.createElement('div');
        m.style.cssText = 'position:fixed;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;';
        ui.appendChild(m); markers.push(m);
      }
      while (markers.length > lights.length) markers.pop().remove();
      lights.forEach((L, i) => {
        markers[i].style.left = `${L.x}px`;
        markers[i].style.top = `${L.y}px`;
        markers[i].style.background = `rgb(${L.color})`;
        markers[i].style.boxShadow = `0 0 12px 4px rgba(${L.color},0.8)`;
      });
      hint.textContent = `Raking light: height ${lightH}px · + / − height · P pin a light · C clear pins · Esc off`;
    }

    /* Input */
    const onMove = (e) => {
      const p = e.touches ? e.touches[0] : e;
      if (!p) return;
      lights[0].x = p.clientX; lights[0].y = p.clientY;
      schedule();
    };
    const onKey = (e) => {
      if (e.target.closest && e.target.closest('input,textarea,[contenteditable="true"]')) return;
      if (e.key === 'Escape') { stop(); return; }
      if (e.key === '+' || e.key === '=') { lightH = Math.min(3000, Math.round(lightH * 1.2)); schedule(); }
      else if (e.key === '-' || e.key === '_') { lightH = Math.max(80, Math.round(lightH / 1.2)); schedule(); }
      else if (e.key === 'p' || e.key === 'P') {
        if (lights.length < 4) { lights.push({ x: lights[0].x, y: lights[0].y, color: COLORS[lights.length], pinned: true }); schedule(); }
      } else if (e.key === 'c' || e.key === 'C') { lights.length = 1; schedule(); }
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('touchmove', onMove, { passive: true });
    addEventListener('scroll', schedule, { passive: true, capture: true });
    addEventListener('resize', schedule);
    addEventListener('keydown', onKey);
    let rescanTimer = 0;
    const observer = new MutationObserver(() => { clearTimeout(rescanTimer); rescanTimer = setTimeout(scan, 600); });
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
    window.__rakingText = { stop, lights, get height() { return lightH; } };

    scan();
    render();
    console.log('Raking Light Text: on');
  } catch (error) {
    console.error('Raking Light Text error:', error);
    alert('Raking Light Text failed: ' + error.message);
  }
})();
