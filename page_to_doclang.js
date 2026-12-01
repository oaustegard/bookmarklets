javascript:
/* @title: Page to DocLang */
/* @description: Converts the main body of the page (or the current selection) to DocLang XML, with copy and .dclg download */
(function () {
  /* DocLang spec: https://github.com/doclang-project/doclang (targets 0.10) */
  const DL_VERSION = '0.10';
  const DL_NS = 'https://www.doclang.ai/ns/v0';
  const READABILITY_URL = 'https://cdn.jsdelivr.net/npm/@mozilla/readability@0.6.0/Readability.js';
  const READABILITY_SRI = 'sha384-e+TY0H9ZOYdOLMJKCM3iXGmTbjVVh+PJ+GTEKuGjQY0+bsSOJohq+GWUAmhGjKOi';
  const HOST_ID = 'p2dl-host';
  const log = (...args) => console.log('[page2doclang]', ...args);

  const INLINE = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'BIG', 'BR', 'CITE', 'CODE', 'DATA', 'DEL', 'DFN', 'EM', 'FONT',
    'I', 'IMG', 'INS', 'KBD', 'LABEL', 'MARK', 'MATH', 'Q', 'RUBY', 'RT', 'RP', 'S', 'SAMP', 'SMALL', 'SPAN', 'STRIKE',
    'STRONG', 'SUB', 'SUP', 'TIME', 'TT', 'U', 'VAR', 'WBR', 'PICTURE', 'ABBR', 'ACRONYM', 'NOBR']);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'VIDEO',
    'AUDIO', 'FORM', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'NAV', 'ASIDE', 'DIALOG', 'LINK', 'META', 'HEAD', 'OPTION',
    'HR', 'SOURCE', 'TRACK', 'MAP', 'AREA', 'RP']);
  const FORMAT = { B: 'bold', STRONG: 'bold', I: 'italic', EM: 'italic', DFN: 'italic', VAR: 'italic',
    U: 'underline', INS: 'underline', S: 'strikethrough', DEL: 'strikethrough', STRIKE: 'strikethrough',
    SUP: 'superscript', SUB: 'subscript' };
  const JUNK = ['nav', 'aside', 'footer', '[role=navigation]', '[role=banner]', '[role=contentinfo]',
    '[role=complementary]', '[role=search]', '.sidebar', '.advertisement', '.ads', '.ad-slot', '.social', '.share',
    '.sharing', '.related', '.comments', '#comments', '.cookie', '.newsletter', '.breadcrumb', '.breadcrumbs',
    '.skip-link', '.mw-editsection', '.navbox', '.printfooter', '.catlinks', '.MathJax_Preview'];
  const LANG3 = { en: 'eng', de: 'deu', fr: 'fra', es: 'spa', it: 'ita', pt: 'por', nl: 'nld', no: 'nor', nb: 'nob',
    nn: 'nno', sv: 'swe', da: 'dan', fi: 'fin', is: 'isl', pl: 'pol', cs: 'ces', sk: 'slk', ru: 'rus', uk: 'ukr',
    ja: 'jpn', zh: 'zho', ko: 'kor', ar: 'ara', he: 'heb', hi: 'hin', tr: 'tur', el: 'ell', hu: 'hun', ro: 'ron',
    id: 'ind', vi: 'vie', th: 'tha', fa: 'fas', ca: 'cat', et: 'est', lv: 'lav', lt: 'lit', sl: 'slv', hr: 'hrv',
    sr: 'srp', bg: 'bul', ms: 'msa', bn: 'ben', ta: 'tam', ur: 'urd', sw: 'swa' };
  /* Map common highlighter class names to GitHub Linguist keys (Annex C recommendation) */
  const LINGUIST = { js: 'JavaScript', javascript: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript',
    ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX', py: 'Python', python: 'Python', python3: 'Python',
    sh: 'Shell', bash: 'Shell', shell: 'Shell', zsh: 'Shell', console: 'Shell', shellsession: 'ShellSession',
    json: 'JSON', html: 'HTML', xml: 'XML', css: 'CSS', scss: 'SCSS', go: 'Go', golang: 'Go', rust: 'Rust', rs: 'Rust',
    java: 'Java', c: 'C', h: 'C', cpp: 'C++', 'c++': 'C++', cc: 'C++', cs: 'C#', csharp: 'C#', rb: 'Ruby', ruby: 'Ruby',
    php: 'PHP', sql: 'SQL', yaml: 'YAML', yml: 'YAML', toml: 'TOML', md: 'Markdown', markdown: 'Markdown',
    kotlin: 'Kotlin', kt: 'Kotlin', swift: 'Swift', r: 'R', dockerfile: 'Dockerfile', docker: 'Dockerfile',
    powershell: 'PowerShell', ps1: 'PowerShell', lua: 'Lua', perl: 'Perl', scala: 'Scala', haskell: 'Haskell',
    hs: 'Haskell', elixir: 'Elixir', ex: 'Elixir', julia: 'Julia', mojo: 'Mojo', latex: 'TeX', tex: 'TeX',
    diff: 'Diff', makefile: 'Makefile', make: 'Makefile', ini: 'INI', graphql: 'GraphQL', vue: 'Vue',
    svelte: 'Svelte', zig: 'Zig', dart: 'Dart', ocaml: 'OCaml', clojure: 'Clojure', nix: 'Nix', hcl: 'HCL',
    terraform: 'HCL', proto: 'Protocol Buffer', protobuf: 'Protocol Buffer', text: 'Text', plaintext: 'Text' };

  /* ---------- string helpers ---------- */

  const BAD_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
  const esc = (s) => String(s).replace(BAD_XML, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escAttr = (s) => esc(s).replace(/"/g, '&quot;');
  const squash = (s) => s.replace(/\s+/g, ' ');
  const BR = '<content>\n</content>';
  /* collapse space runs outside <content> (whose whitespace is literal) */
  const tidy = (s) => s.split(/(<content>[\s\S]*?<\/content>)/).map((part, i) => (i % 2 ? part : part.replace(/\s+/g, ' '))).join('');
  const trimInline = (s) => s.replace(/^(?:\s|<content>\n<\/content>)+|(?:\s|<content>\n<\/content>)+$/g, '');
  const literal = (s) => {
    const clean = String(s).replace(BAD_XML, '');
    if (!/[<&]/.test(clean)) return `<content>${clean}</content>`;
    return `<content><![CDATA[${clean.replace(/]]>/g, ']]]]><![CDATA[>')}]]></content>`;
  };
  const tag = (el) => (el.nodeName || '').toUpperCase();
  const cls = (el) => (typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '');

  function absUrl(raw) {
    if (!raw) return '';
    try { return new URL(raw.trim(), document.baseURI).href; } catch (e) { return ''; }
  }

  /* ---------- math ---------- */

  /* Stash facts Readability would strip (TeX sources, checkbox state) as data attributes on the live page before cloning */
  function prepass(root) {
    root.querySelectorAll('li input[type=checkbox]').forEach((box) => {
      const li = box.closest('li');
      if (li && !li.hasAttribute('data-p2dl-check')) li.setAttribute('data-p2dl-check', box.checked ? '1' : '0');
    });
    /* MathJax 2/3 drop the TeX source from the visible DOM */
    try {
      const md = window.MathJax && window.MathJax.startup && window.MathJax.startup.document;
      if (md && md.getMathItemsWithin) {
        md.getMathItemsWithin(root).forEach((item) => {
          const host = item.typesetRoot;
          const isTex = item.inputJax && /tex/i.test(item.inputJax.name || '');
          if (host && host.setAttribute && isTex && item.math && !/^\s*</.test(item.math)) {
            host.setAttribute('data-p2dl-tex', item.math);
            if (item.display) host.setAttribute('data-p2dl-display', '1');
          }
        });
      }
    } catch (e) { log('MathJax 3 scan failed', e); }
    /* KaTeX / MathML: tag the outermost visible wrapper, since Readability drops hidden a11y MathML */
    root.querySelectorAll('.katex-display, .katex, math').forEach((node) => {
      if (node.closest('[data-p2dl-tex]')) return;
      const m = mathOf(node);
      if (!m) return;
      /* Wikipedia: hidden MathML sits beside a visible render (MathJax or fallback image), sometimes inside a
         span.mwe-math-element wrapper; tag the wrapper, else the visible sibling, never an unrelated parent */
      const a11y = node.closest('.mwe-math-mathml-a11y, .mwe-math-mathml-inline, .mwe-math-mathml-display');
      let target = node;
      if (a11y) {
        const parent = a11y.parentElement;
        if (parent && tag(parent) === 'SPAN' && /mwe-math-element/.test(cls(parent))) target = parent;
        else target = a11y.nextElementSibling || a11y;
      }
      if (target.hasAttribute('data-p2dl-tex')) return;
      target.setAttribute('data-p2dl-tex', m.tex);
      if (m.display) target.setAttribute('data-p2dl-display', '1');
    });
    root.querySelectorAll('script[type^="math/tex"]').forEach((script) => {
      const host = script.previousElementSibling;
      if (host && /MathJax/.test(cls(host))) {
        host.setAttribute('data-p2dl-tex', script.textContent);
        if (/mode=display/.test(script.type)) host.setAttribute('data-p2dl-display', '1');
      }
    });
  }

  /* Returns { tex, display } for math-bearing elements, else null */
  function mathOf(el) {
    const t = tag(el);
    const c = cls(el);
    if (el.hasAttribute && el.hasAttribute('data-p2dl-tex')) {
      return { tex: el.getAttribute('data-p2dl-tex'), display: el.hasAttribute('data-p2dl-display') };
    }
    if (t === 'MATH' || /(^|\s)(katex|katex-display|mwe-math-element)(\s|$)/.test(c)) {
      const m = t === 'MATH' ? el : el.querySelector('math');
      const ann = el.querySelector('annotation[encoding="application/x-tex"]');
      let tex = ann ? ann.textContent : (m && m.getAttribute('alttext')) || '';
      if (!tex) {
        /* Wikipedia Parsoid keeps the source in data-mw */
        try { tex = JSON.parse((m || el).getAttribute('data-mw') || '{}').body.extsrc || ''; } catch (e) { tex = ''; }
      }
      if (!tex) {
        const img = el.querySelector('img[alt]');
        tex = img ? img.getAttribute('alt') : '';
      }
      tex = tex.replace(/^\s*\{\\displaystyle\s*([\s\S]*)\}\s*$/, '$1');
      const display = /katex-display/.test(c) || (m && m.getAttribute('display') === 'block') ||
        /mwe-math-element-block|mwe-math-element--display|mwe-math-fallback-image-display/.test(c + ' ' + (el.innerHTML || '').slice(0, 400));
      return tex ? { tex, display } : null;
    }
    return null;
  }

  function formula(tex) {
    const clean = tex.trim();
    return /\n/.test(clean) ? `<formula>${literal(clean)}</formula>` : `<formula>${esc(clean)}</formula>`;
  }

  /* ---------- visibility / skip rules ---------- */

  function skippable(el) {
    if (SKIP.has(tag(el))) return true;
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return true;
    const style = el.getAttribute('style') || '';
    return /display\s*:\s*none|visibility\s*:\s*hidden/i.test(style);
  }

  /* ---------- inline conversion ---------- */

  function inline(node) {
    if (node.nodeType === 3) return esc(squash(node.nodeValue));
    if (node.nodeType !== 1) return '';
    const el = node;
    const math = mathOf(el);
    if (math) return formula(math.tex);
    if (/MathJax_Preview/.test(cls(el))) return '';
    const t = tag(el);
    if (t === 'INPUT' && el.type === 'checkbox') return '';
    if (skippable(el)) return '';
    if (t === 'BR') return BR;
    if (t === 'IMG' || t === 'PICTURE') return picture(el, '') || '';
    if (t === 'CODE' || t === 'KBD' || t === 'SAMP' || t === 'TT') {
      const code = squash(el.textContent);
      return code.trim() ? `<code>${esc(code)}</code>` : '';
    }
    const inner = Array.from(el.childNodes).map(inline).join('');
    const pad = INLINE.has(t) ? '' : ' ';
    if (t === 'A') {
      const href = el.getAttribute('href') || '';
      const uri = absUrl(href);
      const text = trimInline(inner);
      if (text && /^(https?|mailto|ftp):/i.test(uri) && !href.startsWith('#')) {
        return `<text><href uri="${escAttr(uri)}"/>${text}</text>`;
      }
      return inner;
    }
    if (FORMAT[t]) {
      const text = trimInline(inner);
      if (!text) return inner;
      /* keep surrounding whitespace outside the formatting tag */
      const lead = /^\s/.test(inner) ? ' ' : '';
      const tail = /\s$/.test(inner) ? ' ' : '';
      return `${lead}<${FORMAT[t]}>${text}</${FORMAT[t]}>${tail}`;
    }
    if (t === 'Q') return `“${inner}”`;
    return pad + inner + pad;
  }

  /* ---------- block conversion ---------- */

  function isDisplayMath(el) {
    const m = mathOf(el);
    return m && m.display ? m : null;
  }

  /* Walks el's children, wrapping inline runs in <text> and converting block children */
  function blocks(el, out) {
    let buf = '';
    const flush = () => {
      const text = trimInline(tidy(buf));
      buf = '';
      if (!text) return;
      /* a run that is only one picture becomes a block-level picture */
      if (/^<picture>[\s\S]*<\/picture>$/.test(text) && text.split('<picture>').length === 2) {
        out.push(text);
      } else {
        out.push(`<text>${text}</text>`);
      }
    };
    Array.from(el.childNodes).forEach((child) => {
      if (child.nodeType === 3) { buf += inline(child); return; }
      if (child.nodeType !== 1) return;
      const dm = isDisplayMath(child);
      if (dm) { flush(); out.push(formula(dm.tex)); return; }
      if (mathOf(child)) { buf += inline(child); return; }
      if (skippable(child)) return;
      if (INLINE.has(tag(child)) && !hasBlockChild(child)) { buf += inline(child); return; }
      flush();
      block(child, out);
    });
    flush();
    return out;
  }

  function hasBlockChild(el) {
    if (tag(el) === 'A' || tag(el) === 'SPAN') {
      return !!el.querySelector('p, div, ul, ol, table, pre, h1, h2, h3, h4, h5, h6, blockquote, figure');
    }
    return false;
  }

  function block(el, out) {
    const t = tag(el);
    if (/^H[1-6]$/.test(t)) {
      const text = trimInline(tidy(Array.from(el.childNodes).map(inline).join('').split(BR).join(' ')));
      if (text) out.push(t === 'H1' ? `<heading>${text}</heading>` : `<heading level="${t[1]}">${text}</heading>`);
      return;
    }
    switch (t) {
      case 'UL': case 'OL': case 'MENU': { const l = list(el); if (l) out.push(l); return; }
      case 'DL': { const l = defList(el); if (l) out.push(l); return; }
      case 'TABLE': {
        if (isLayoutTable(el)) { blocks(el, out); return; }
        const tb = table(el, ''); if (tb) out.push(tb); return;
      }
      case 'PRE': { const c = codeBlock(el, ''); if (c) out.push(c); return; }
      case 'BLOCKQUOTE': {
        const inner = blocks(el, []);
        if (inner.length) out.push(`<group><label value="blockquote"/>${inner.join('')}</group>`);
        return;
      }
      case 'FIGURE': { figure(el, out); return; }
      default: blocks(el, out);
    }
  }

  function unwrapSingleText(parts) {
    if (parts.length === 1 && parts[0].startsWith('<text>') && parts[0].endsWith('</text>')) {
      return parts[0].slice(6, -7);
    }
    return parts.join('');
  }

  function list(el) {
    const ordered = tag(el) === 'OL';
    let body = '';
    let pendingOrphans = [];
    const items = Array.from(el.children);
    items.forEach((li) => {
      if (tag(li) !== 'LI') {
        /* stray nested lists or wrappers directly in UL/OL: attach to previous item */
        const parts = blocks({ childNodes: [li] }, []);
        if (parts.length) {
          if (body) body += parts.join('');
          else pendingOrphans = pendingOrphans.concat(parts);
        }
        return;
      }
      const box = Array.from(li.querySelectorAll('input[type=checkbox]')).find((b) => b.closest('li') === li);
      const check = li.getAttribute('data-p2dl-check') || (box ? (box.checked || box.hasAttribute('checked') ? '1' : '0') : '');
      const parts = pendingOrphans.concat(blocks(li, []));
      pendingOrphans = [];
      if (!parts.length && !check) return;
      const marker = check ? `<ldiv><marker><checkbox class="${check === '1' ? 'selected' : 'unselected'}"/></marker></ldiv>` : '<ldiv/>';
      body += marker + unwrapSingleText(parts);
    });
    if (!body && pendingOrphans.length) body = '<ldiv/>' + pendingOrphans.join('');
    if (!body) return '';
    return `<list${ordered ? ' class="ordered"' : ''}>${body}</list>`;
  }

  function defList(el) {
    let body = '';
    let open = false;
    Array.from(el.children).forEach((child) => {
      const t = tag(child);
      if (t === 'DIV') { body += defListBody(child); open = !!body; return; }
      if (t === 'DT') {
        const text = trimInline(tidy(Array.from(child.childNodes).map(inline).join('')));
        if (text) { body += `<ldiv/><text><bold>${text}</bold></text>`; open = true; }
      } else if (t === 'DD') {
        const parts = blocks(child, []);
        if (!parts.length) return;
        if (!open) { body += '<ldiv/>'; open = true; }
        body += parts.join('');
      }
    });
    return body ? `<list>${body}</list>` : '';
  }
  /* some sites wrap dt/dd pairs in a div */
  function defListBody(div) {
    const inner = defList(div);
    return inner ? inner.slice(6, -7) : '';
  }

  function isLayoutTable(el) {
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (role === 'presentation' || role === 'none') return true;
    if (/ltx_eqn|ltx_equation/.test(cls(el))) return true;
    if (el.querySelector('table')) return true;
    const rows = el.rows ? Array.from(el.rows) : [];
    if (!rows.length) return true;
    const maxCells = Math.max(...rows.map((r) => r.cells.length));
    return maxCells <= 1 && rows.length <= 2;
  }

  /* HTML table -> OTSL grid (fcel/ecel/ched/rhed/lcel/ucel/xcel/nl), rectangular by construction */
  function table(el, captionHtml) {
    const rows = Array.from(el.rows || []);
    if (!rows.length) return '';
    const grid = [];
    const headerRow = rows.map((tr) => {
      const inHead = tag(tr.parentElement) === 'THEAD';
      const cells = Array.from(tr.cells);
      return inHead || (cells.length > 0 && cells.every((c) => tag(c) === 'TH'));
    });
    rows.forEach((tr, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      Array.from(tr.cells).forEach((cell) => {
        while (grid[r][c]) c++;
        const colspan = Math.min(Math.max(parseInt(cell.getAttribute('colspan'), 10) || 1, 1), 200);
        let rowspan = parseInt(cell.getAttribute('rowspan'), 10);
        if (isNaN(rowspan) || rowspan < 0) rowspan = 1;
        if (rowspan === 0) rowspan = rows.length - r;
        rowspan = Math.min(rowspan, rows.length - r);
        for (let i = 0; i < rowspan; i++) {
          grid[r + i] = grid[r + i] || [];
          for (let j = 0; j < colspan; j++) {
            grid[r + i][c + j] = (i === 0 && j === 0)
              ? { cell, r, c }
              : { tok: i === 0 ? 'lcel' : (j === 0 ? 'ucel' : 'xcel') };
          }
        }
        c += colspan;
      });
    });
    const width = Math.max(...grid.map((row) => row.length));
    if (!width) return '';
    let body = '';
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < width; c++) {
        const slot = grid[r][c];
        if (!slot) { body += '<ecel/>'; continue; }
        if (slot.tok) { body += `<${slot.tok}/>`; continue; }
        const cell = slot.cell;
        const parts = blocks(cell, []);
        const content = unwrapSingleText(parts);
        if (!content) { body += '<ecel/>'; continue; }
        let tok = 'fcel';
        if (tag(cell) === 'TH' || headerRow[r]) {
          const scope = (cell.getAttribute('scope') || '').toLowerCase();
          if (scope === 'row' || scope === 'rowgroup') tok = 'rhed';
          else if (scope === 'col' || scope === 'colgroup' || headerRow[r]) tok = 'ched';
          else tok = c === 0 ? 'rhed' : 'ched';
        }
        body += `<${tok}/>${content}`;
      }
      body += '<nl/>\n';
    }
    let cap = captionHtml;
    if (!cap && el.caption) cap = trimInline(tidy(Array.from(el.caption.childNodes).map(inline).join('')));
    return `<table>${cap ? `<caption>${cap}</caption>` : ''}\n${body}</table>`;
  }

  function codeBlock(pre, captionHtml) {
    const clone = pre.cloneNode(true);
    clone.querySelectorAll('.line-number, .linenumber, .lineno, .gutter, [data-line-number]').forEach((n) => n.remove());
    const text = clone.textContent.replace(/\n+$/, '');
    if (!text.trim()) return '';
    const codeEl = pre.querySelector('code');
    const hay = [cls(pre), codeEl ? cls(codeEl) : '', cls(pre.parentElement || pre), cls((pre.parentElement && pre.parentElement.parentElement) || pre)].join(' ');
    const dataLang = pre.getAttribute('data-language') || pre.getAttribute('data-lang') || (codeEl && (codeEl.getAttribute('data-language') || codeEl.getAttribute('data-lang'))) || '';
    const m = hay.match(/(?:^|\s)(?:language|lang|highlight-source|highlight)-([\w+#.-]+)/i);
    const raw = (dataLang || (m && m[1]) || '').toLowerCase();
    const lang = raw ? (LINGUIST[raw] || raw) : '';
    const label = lang ? `<label value="${escAttr(lang)}"/>` : '';
    const cap = captionHtml ? `<caption>${captionHtml}</caption>` : '';
    return `<code>${label}${cap}${literal(text)}</code>`;
  }

  function pickImgSrc(img) {
    const candidates = [img.currentSrc, img.getAttribute('src'), img.getAttribute('data-src'),
      img.getAttribute('data-lazy-src'), img.getAttribute('data-original')];
    const srcset = img.getAttribute('srcset') || img.getAttribute('data-srcset');
    if (srcset) candidates.push(srcset.split(',').pop().trim().split(/\s+/)[0]);
    for (const c of candidates) {
      if (c && !/^data:/i.test(c.trim())) return absUrl(c);
    }
    return '';
  }

  function picture(el, captionHtml) {
    const img = tag(el) === 'IMG' ? el : el.querySelector('img');
    if (!img) return '';
    const w = parseInt(img.getAttribute('width'), 10);
    const h = parseInt(img.getAttribute('height'), 10);
    if ((w && w < 4) || (h && h < 4)) return '';
    const src = pickImgSrc(img);
    let alt = squash(img.getAttribute('alt') || '').trim();
    if (/^(refer to caption|image|photo|picture)$/i.test(alt)) alt = '';
    if (!src && !alt) return '';
    const cap = captionHtml ? `<caption>${captionHtml}</caption>` : '';
    const desc = alt ? `<description>${esc(alt)}</description>` : '';
    return `<picture>${cap}${desc}${src ? `<src uri="${escAttr(src)}"/>` : ''}</picture>`;
  }

  function figure(el, out) {
    const capEl = Array.from(el.children).find((c) => tag(c) === 'FIGCAPTION');
    const cap = capEl ? trimInline(tidy(Array.from(capEl.childNodes).map(inline).join(''))) : '';
    const imgs = el.querySelectorAll('img');
    const tbl = el.querySelector('table');
    const pre = el.querySelector('pre');
    if (tbl && !isLayoutTable(tbl)) { const t = table(tbl, cap); if (t) { out.push(t); return; } }
    if (pre) { const c = codeBlock(pre, cap); if (c) { out.push(c); return; } }
    if (imgs.length === 1) { const p = picture(imgs[0], cap); if (p) { out.push(p); return; } }
    const kids = { childNodes: Array.from(el.childNodes).filter((c) => c !== capEl) };
    const inner = blocks(kids, []);
    if (!inner.length && !cap) return;
    out.push(`<group>${cap ? `<caption>${cap}</caption>` : ''}${inner.join('')}</group>`);
  }

  /* ---------- main-content detection ---------- */

  function textLen(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim().length; }

  function pickMainHeuristic() {
    const arts = document.querySelectorAll('article');
    if (arts.length === 1 && textLen(arts[0]) > 400) return arts[0];
    const selectors = ['main', '[role=main]', '#content', '#main-content', '.post-content', '.entry-content',
      '.article-body', '.article-content', '#main', '.content'];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && textLen(el) > 400) return el;
    }
    /* score containers by the paragraph text they directly hold */
    const scores = new Map();
    document.querySelectorAll('p, pre, td, li').forEach((p) => {
      const len = textLen(p);
      if (len < 40) return;
      const parent = p.parentElement;
      if (!parent) return;
      scores.set(parent, (scores.get(parent) || 0) + len);
      const grand = parent.parentElement;
      if (grand) scores.set(grand, (scores.get(grand) || 0) + len / 2);
    });
    let best = null;
    let bestScore = 0;
    scores.forEach((s, el) => { if (s > bestScore) { best = el; bestScore = s; } });
    return best || document.body;
  }

  function stripJunk(root) {
    root.querySelectorAll(JUNK.join(',')).forEach((n) => n.remove());
    return root;
  }

  /* Readability's link-density pruning drops heading wrappers that carry edit links (e.g. Wikipedia's
     div.mw-heading > h2 + [edit]); remove the junk and unwrap lone headings first */
  function precleanForReadability(doc) {
    stripJunk(doc);
    doc.querySelectorAll('div').forEach((d) => {
      const kids = d.children;
      if (kids.length === 1 && /^H[1-6]$/.test(tag(kids[0])) && d.textContent.trim() === kids[0].textContent.trim()) {
        d.replaceWith(kids[0]);
      }
    });
    return doc;
  }

  function loadReadability() {
    return new Promise((resolve, reject) => {
      if (window.Readability) { resolve(window.Readability); return; }
      const timer = setTimeout(() => reject(new Error('timeout')), 5000);
      try {
        const s = document.createElement('script');
        s.src = READABILITY_URL;
        s.integrity = READABILITY_SRI;
        s.crossOrigin = 'anonymous';
        s.onload = () => { clearTimeout(timer); window.Readability ? resolve(window.Readability) : reject(new Error('no global')); };
        s.onerror = () => { clearTimeout(timer); reject(new Error('blocked or failed to load')); };
        (document.head || document.documentElement).appendChild(s);
      } catch (e) { clearTimeout(timer); reject(e); }
    });
  }

  async function extract() {
    const sel = window.getSelection && window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 20) {
      const box = document.createElement('div');
      for (let i = 0; i < sel.rangeCount; i++) box.appendChild(sel.getRangeAt(i).cloneContents());
      return { root: box, method: 'selection' };
    }
    try {
      const Readability = await loadReadability();
      const art = new Readability(precleanForReadability(document.cloneNode(true)), { keepClasses: true, serializer: (el) => el }).parse();
      if (art && art.content && (art.length || 0) > 200) {
        return { root: art.content, method: 'readability', title: art.title, byline: art.byline,
          date: art.publishedTime, lang: art.lang, excerpt: art.excerpt, titleDemoted: true };
      }
      log('Readability found too little content; using heuristic');
    } catch (e) {
      log('Readability unavailable:', e.message);
    }
    return { root: stripJunk(pickMainHeuristic().cloneNode(true)), method: 'heuristic' };
  }

  /* ---------- document head ---------- */

  const meta = (sel) => { const m = document.querySelector(sel); return m ? (m.getAttribute('content') || '').trim() : ''; };

  function isoDate(raw) {
    if (!raw) return '';
    const d = new Date(raw);
    return isNaN(d) ? '' : d.toISOString().slice(0, 10);
  }

  function lang3(raw) {
    const primary = (raw || '').toLowerCase().split(/[-_]/)[0];
    if (/^[a-z]{3}$/.test(primary)) return primary;
    return LANG3[primary] || '';
  }

  /* Prefer the page's own h1 when the <title> merely decorates it (e.g. "X - Wikipedia") */
  function bestTitle(info) {
    const raw = squash(info.title || document.title || '').trim();
    const h1 = document.querySelector('h1');
    const h1Text = h1 ? squash(h1.textContent).trim() : '';
    return h1Text && h1Text.length < raw.length && raw.includes(h1Text) ? h1Text : raw;
  }

  function buildHead(info) {
    const title = bestTitle(info);
    const author = squash(info.byline || meta('meta[name=author]') || meta('meta[property="article:author"]') || '').trim();
    const date = isoDate(info.date || meta('meta[property="article:published_time"]') || meta('meta[name=date]'));
    const lang = lang3(info.lang || document.documentElement.getAttribute('lang'));
    const summary = squash(info.excerpt || meta('meta[name=description]') || meta('meta[property="og:description"]') || '').trim();
    let head = '<head>';
    if (title) head += `<title>${esc(title)}</title>`;
    if (author && !/^https?:/i.test(author)) head += `<author_info><author>${esc(author.replace(/^by\s+/i, ''))}</author></author_info>`;
    if (date) head += `<date>${date}</date>`;
    if (lang) head += `<language>${lang}</language>`;
    if (summary) head += `<summary>${esc(summary)}</summary>`;
    head += `<generated_by>page-to-doclang bookmarklet (${info.method})</generated_by>`;
    head += `<p2dl_source_url>${esc(location.href)}</p2dl_source_url>`;
    head += `<p2dl_retrieved>${new Date().toISOString()}</p2dl_retrieved>`;
    return head + '</head>';
  }

  function convert(info) {
    const out = blocks(info.root, []);
    const hasH1 = out.some((b) => b.startsWith('<heading>'));
    const title = bestTitle(info);
    if (title && info.method !== 'selection' && (info.titleDemoted || !hasH1)) out.unshift(`<heading>${esc(title)}</heading>`);
    return `<doclang xmlns="${DL_NS}" version="${DL_VERSION}">\n${buildHead(info)}\n${out.join('\n')}\n</doclang>\n`;
  }

  /* ---------- UI ---------- */

  function el(name, styles, text) {
    const n = document.createElement(name);
    if (styles) Object.assign(n.style, styles);
    if (text != null) n.textContent = text;
    return n;
  }

  function slug(s) {
    return (s || 'page').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'page';
  }

  function showPanel(xml, info) {
    const old = document.getElementById(HOST_ID);
    if (old) old.remove();
    const host = el('div');
    host.id = HOST_ID;
    Object.assign(host.style, { position: 'fixed', inset: '0', zIndex: '2147483647' });
    const root = host.attachShadow({ mode: 'open' });
    const backdrop = el('div', { position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', font: '13px/1.4 system-ui, sans-serif' });
    const panel = el('div', { background: '#fff', color: '#111', width: 'min(960px, 92vw)', height: 'min(80vh, 900px)',
      borderRadius: '10px', boxShadow: '0 10px 40px rgba(0,0,0,0.35)', display: 'flex', flexDirection: 'column',
      padding: '14px', gap: '10px', boxSizing: 'border-box' });
    const bar = el('div', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
    const approxTokens = Math.round(xml.length / 3.6);
    const title = el('strong', { fontSize: '14px', marginRight: 'auto' }, 'DocLang');
    const stats = el('span', { color: '#555' }, `${xml.length.toLocaleString()} chars · ~${approxTokens.toLocaleString()} tokens · ${info.method}`);
    const status = el('span', { color: '#0a7a2f', minWidth: '70px' }, '');
    const btnStyle = { font: 'inherit', padding: '6px 12px', borderRadius: '6px', border: '1px solid #bbb',
      background: '#f4f4f4', color: '#111', cursor: 'pointer' };
    const copyBtn = el('button', btnStyle, 'Copy');
    const dlBtn = el('button', btnStyle, 'Download .dclg');
    const closeBtn = el('button', btnStyle, 'Close');
    const area = el('textarea', { flex: '1', width: '100%', boxSizing: 'border-box', font: '12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace',
      border: '1px solid #ccc', borderRadius: '6px', padding: '8px', resize: 'none', whiteSpace: 'pre', color: '#111', background: '#fafafa' });
    area.readOnly = true;
    area.spellcheck = false;
    area.value = xml;

    const close = () => { host.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(xml);
        status.textContent = '✓ Copied';
      } catch (e) {
        area.focus();
        area.select();
        const ok = document.execCommand && document.execCommand('copy');
        status.textContent = ok ? '✓ Copied' : 'Select all + copy';
      }
    };
    copyBtn.addEventListener('click', copy);
    dlBtn.addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
      a.download = `${slug(info.title || document.title)}.dclg`;
      root.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      status.textContent = '✓ Saved';
    });
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onKey, true);

    bar.append(title, stats, status, copyBtn, dlBtn, closeBtn);
    panel.append(bar, area);
    backdrop.append(panel);
    root.append(backdrop);
    document.body.appendChild(host);
    copy();
  }

  async function run() {
    log('Starting');
    try {
      prepass(document);
      const info = await extract();
      log('Extracted via', info.method);
      const xml = convert(info);
      log('Complete:', xml.length, 'chars');
      showPanel(xml, info);
    } catch (error) {
      console.error('[page2doclang] failed:', error);
      alert('Page to DocLang failed: ' + error.message);
    }
  }

  run();
})();
