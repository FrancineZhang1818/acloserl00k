/* A Closer Look (exhibition) — public site behaviour. No dependencies.
 * The mosaic engine, image loader and "Take a Closer Look" logic are carried over from the Type + Code website;
 * a "letter" there is a specimen family here (one square parent + its four numbered slices, same image set). */
(() => {
  'use strict';

  const MAN = window.ACL_MANIFEST;
  let CFG = window.ACL_LAYOUT;

  const $ = (s, r = document) => r.querySelector(s);
  const U = (v) => `calc(var(--u) * ${v})`;
  const MU = (v) => `calc(var(--mu) * ${v})`;
  const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const rand = (a, b) => a + Math.random() * Math.max(0, b - a);

  const SPEC = Object.fromEntries(MAN.specimens.map((s) => [s.id, s]));
  const FAM = Object.fromEntries(MAN.families.map((f) => [f.key, f]));
  const SLOTS = ['TL', 'TR', 'BL', 'BR'];
  const QUAD = MAN.slots;                         // TL:1 TR:2 BL:3 BR:4
  const COLS = 6, ROWS = 6;                       // 6 x 6, zero gap (more rows only in viewports taller than wide)
  let FAMILIES = [];                              // keys of complete families (all five files present)

  const K = (F, q) => `${F}|${q}`;                // a mosaic tile: one slice of one family
  const sliceSrc = (key) => { const [F, q] = key.split('|'); return enc(FAM[F].slices[q - 1]); };
  const parentSrc = (F) => enc(FAM[F].parent);

  function setBox(el, x, y, w, h = w, unit = U) {
    el.style.left = unit(x); el.style.top = unit(y);
    el.style.width = unit(w); el.style.height = unit(h);
  }

  function decode(src) {
    const im = new Image();
    im.src = src;
    return (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
  }

  /* ======================= FAMILY CHECK =======================
   * A family takes part in the mosaic and in "Take a Closer Look" only if its parent and all four slices exist.
   * HEAD requests are cheap; where they are unavailable (file://) the image itself is tried. */
  function exists(src) {
    return fetch(src, { method: 'HEAD', cache: 'no-store' })
      .then((r) => r.ok)
      .catch(() => new Promise((res) => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = src; }));
  }
  async function checkFamilies() {
    const ok = await Promise.all(MAN.families.map((f) =>
      Promise.all([f.parent, ...f.slices].map((p) => exists(enc(p)))).then((r) => r.every(Boolean))));
    FAMILIES = MAN.families.filter((_, i) => ok[i]).map((f) => f.key);
    const left = MAN.families.filter((_, i) => !ok[i]).map((f) => f.key);
    if (left.length) console.info('[acl] incomplete image families left out:', left.join(', '));
  }

  /* ======================= IMAGE BITMAPS (mosaic) =======================
   * Each slice is decoded once, resampled to the size it is displayed at and kept as an ImageBitmap; tiles are
   * <canvas> elements, so a tile changes instantly and completely. */
  const DPR = Math.min(3, window.devicePixelRatio || 1);
  const TILE_RES = () => Math.min(1000, Math.ceil((Math.max(screen.width, screen.height, innerWidth) / 6) * DPR));

  async function makeBitmap(src, size) {
    const img = new Image();
    img.src = src;
    await img.decode();
    const n = Math.min(size, img.naturalWidth);
    try {
      return await createImageBitmap(img, { resizeWidth: n, resizeHeight: n, resizeQuality: 'high' });
    } catch (_) {
      let c = img, w = img.naturalWidth;
      while (w / 2 >= n) {
        const t = document.createElement('canvas');
        t.width = t.height = Math.round(w / 2);
        const x = t.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(c, 0, 0, t.width, t.height);
        c = t; w = t.width;
      }
      const out = document.createElement('canvas');
      out.width = out.height = n;
      const x = out.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(c, 0, 0, n, n);
      return out;
    }
  }

  const media = {
    ready: new Map(), jobs: new Map(), queue: [], active: 0, LIMIT: 4,
    get(src) { return this.ready.get(src) || null; },
    load(src, size, urgent = false) {
      if (this.ready.has(src)) return Promise.resolve(this.ready.get(src));
      let job = this.jobs.get(src);
      if (!job) {
        let resolve;
        const p = new Promise((r) => { resolve = r; });
        job = { src, size, resolve, p, started: false };
        this.jobs.set(src, job);
        this.queue.push(job);
      }
      if (urgent && !job.started) { this.queue.splice(this.queue.indexOf(job), 1); this.queue.unshift(job); }
      this.pump();
      return job.p;
    },
    pump() {
      while (this.active < this.LIMIT && this.queue.length) {
        const job = this.queue.shift();
        job.started = true;
        this.active++;
        makeBitmap(job.src, job.size)
          .then((bm) => { this.ready.set(job.src, bm); job.resolve(bm); })
          .catch(() => job.resolve(null))
          .finally(() => { this.jobs.delete(job.src); this.active--; this.pump(); });
      }
    },
  };

  function paint(canvas, bm) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * DPR)), h = Math.max(1, Math.round(r.height * DPR));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    if (!bm) { ctx.clearRect(0, 0, w, h); return; }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bm, 0, 0, w, h);
  }
  function makeCanvas() {
    const c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  /* ======================= 01. MOSAIC (unchanged engine) =======================
   * Full-bleed 6 x 6 grid driven by ONE clock, so the rhythm is even everywhere:
   * - The clock ticks every (average tile interval / tile count) ms and every tick changes exactly one tile: the one
   *   whose turn is next. A tile's next turn is set when it changes, tileMinMs–tileMaxMs later.
   * - Complete images are planned, not inserted: the planner runs the clock ahead and picks the 2 x 2 spot whose four
   *   tiles' upcoming turns fall closest together (at least letterStepMs apart, all within letterSpreadMs). On those
   *   turns the tiles show slices 1 TL, 2 TR, 3 BL, 4 BR of one family, so the photograph assembles piece by piece,
   *   then dissolves the same way on the tiles' following normal turns.
   * - A complete image is on screen about letterShare of the time. No two tiles ever show the same slice. */
  const mosaic = {
    canvases: [], keys: [], due: [], gaps: [], targets: [], reserved: new Set(),
    raf: 0, running: false, visible: true, nextTick: 0, lastNow: 0, share: 0,

    // The grid takes its full size at once (so nothing below it moves while images load).
    build() {
      const grid = $('#mosaic-grid');
      for (let i = 0; i < ROWS * COLS; i++) {
        const c = makeCanvas();
        grid.appendChild(c);
        this.canvases.push(c);
        this.keys.push(null);
      }
      this.snap();
    },

    // Once the complete families are known: a random first composition with every slice different, then the clock.
    start() {
      this.keys = [];
      this.canvases.forEach((_, i) => { this.keys[i] = this.randomFree(i, false); });
      this.keys.forEach((key, i) => media.load(sliceSrc(key), TILE_RES(), true).then(() => { if (this.keys[i] === key) this.draw(i); }));
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe($('#landing'));
      let lastW = 0;
      new ResizeObserver(([e]) => {
        const w = e.contentRect.width;
        if (w === lastW) return;
        lastW = w;
        this.fitRows();
        this.redrawAll();
      }).observe($('#landing'));
      this.fitRows();
    },

    rows() { return this.canvases.length / COLS; },

    // Narrow, tall viewports only: add whole rows of square tiles until the mosaic is at least as tall as the viewport.
    fitRows() {
      const W = $('#mosaic-grid').clientWidth || innerWidth;
      const rows = Math.max(ROWS, Math.ceil(innerHeight / (W / COLS) - 1e-4));
      const n = rows * COLS, m = CFG.mosaic, now = performance.now();
      if (n === this.canvases.length) return this.snap();
      while (this.canvases.length > n) {
        this.canvases.pop().remove(); this.keys.pop(); this.due.pop(); this.gaps.pop();
      }
      this.targets.slice().forEach((t) => { if (t.cells.some((x) => x >= n)) this.release(t); });
      while (this.canvases.length < n) {
        const i = this.canvases.length, c = makeCanvas();
        $('#mosaic-grid').appendChild(c);
        this.canvases.push(c);
        const key = this.randomFree(i, false);
        this.keys.push(key);
        this.due.push(Math.max(now, this.nextTick) + rand(0, m.tileMaxMs));
        this.gaps.push([rand(m.tileMinMs, m.tileMaxMs), rand(m.tileMinMs, m.tileMaxMs)]);
        if (key) media.load(sliceSrc(key), TILE_RES(), true).then(() => { if (this.keys[i] === key) this.draw(i); });
      }
      this.snap();
    },

    // No hairlines: every tile edge sits on a whole device pixel and neighbours share edges exactly.
    snap() {
      const grid = $('#mosaic-grid');
      const D = window.devicePixelRatio || 1;
      const W = grid.clientWidth || innerWidth, unit = (W * D) / COLS;
      const edges = (n) => Array.from({ length: n + 1 }, (_, k) => Math.round(k * unit) / D);
      const track = (e) => e.slice(1).map((x, k) => `${x - e[k]}px`).join(' ');
      grid.style.gridTemplateColumns = track(edges(COLS));
      grid.style.gridTemplateRows = track(edges(this.rows()));
    },

    preloadAll() {
      for (const F of FAMILIES) for (let q = 1; q <= 4; q++) media.load(sliceSrc(K(F, q)), TILE_RES());
    },

    draw(i) { paint(this.canvases[i], this.keys[i] && media.get(sliceSrc(this.keys[i]))); },
    redrawAll() { this.canvases.forEach((_, i) => this.draw(i)); },
    isReady(key) { return !!media.get(sliceSrc(key)); },
    setKey(i, key) { this.keys[i] = key; this.draw(i); },

    restart() {
      cancelAnimationFrame(this.raf);
      this.running = true;
      const m = CFG.mosaic, now = performance.now();
      this.targets = []; this.reserved.clear();
      this.due = this.canvases.map(() => now + m.startDelayMs + rand(0, m.tileMaxMs));
      this.gaps = this.canvases.map(() => [rand(m.tileMinMs, m.tileMaxMs), rand(m.tileMinMs, m.tileMaxMs)]);
      this.nextTick = now + m.startDelayMs;
      this.lastNow = now;
      this.share = 0;
      this.raf = requestAnimationFrame((t) => this.frame(t));
    },
    pause() { this.running = false; cancelAnimationFrame(this.raf); },

    tickMs() { const m = CFG.mosaic; return (m.tileMinMs + m.tileMaxMs) / 2 / this.canvases.length; },

    frame(now) {
      if (!this.running) return;
      if (!document.hidden && this.visible) {
        try { this.advance(now); } catch (_) { /* keep running */ }
      } else {
        this.nextTick = Math.max(this.nextTick, now);
      }
      this.lastNow = now;
      this.raf = requestAnimationFrame((t) => this.frame(t));
    },

    advance(now) {
      const T = this.tickMs();
      if (now - this.nextTick > 250) this.nextTick = now;
      while (now >= this.nextTick) {
        this.tick(this.nextTick);
        this.nextTick += T;
      }
      const dt = Math.min(100, now - this.lastNow);
      const on = this.completeLetters().length ? 1 : 0;
      this.share += (on - this.share) * (dt / 3000);
    },

    tick(t) {
      const m = CFG.mosaic;
      if (this.share < m.letterShare && this.targets.length < 3) this.plan(t);
      const i = this.nextTile(this.due);
      this.change(i);
      this.due[i] = t + this.gaps[i].shift();
      this.gaps[i].push(rand(m.tileMinMs, m.tileMaxMs));
    },

    nextTile(due) {
      let i = 0;
      for (let j = 1; j < due.length; j++) if (due[j] < due[i]) i = j;
      return i;
    },

    foresee() {
      const T = this.tickMs(), due = this.due.slice(), n = due.length;
      const first = new Array(n).fill(Infinity);
      let t = this.nextTick;
      for (let k = 0, left = n; k < n * 2 && left; k++, t += T) {
        const i = this.nextTile(due);
        if (first[i] === Infinity) { first[i] = t; left--; }
        due[i] = t + this.gaps[i][0];
      }
      return { first };
    },

    targetOf(i) { return this.targets.find((x) => x.cells.includes(i)); },

    change(i) {
      const t = this.targetOf(i);
      if (t) {
        const n = t.cells.indexOf(i);
        if (!t.placed[n]) {
          t.placed[n] = true;
          this.setKey(i, K(t.letter, n + 1));
          if (t.placed.every(Boolean)) this.release(t);
          return;
        }
        this.release(t);
      }
      const k = this.randomFree(i);
      if (k) this.setKey(i, k);
    },

    release(t) {
      const j = this.targets.indexOf(t);
      if (j >= 0) this.targets.splice(j, 1);
      for (let q = 1; q <= 4; q++) this.reserved.delete(K(t.letter, q));
    },

    // An unused slice. Only when every slice is already on screen may one repeat, and then never next to its twin.
    randomFree(i, ready = true) {
      const shown = new Set(this.keys);
      const out = [], any = [];
      for (const F of FAMILIES) for (let q = 1; q <= 4; q++) {
        const k = K(F, q);
        if (this.reserved.has(k) || (ready && !this.isReady(k))) continue;
        any.push(k);
        if (!shown.has(k)) out.push(k);
      }
      if (out.length) return pick(out);
      const near = new Set([i - COLS, i + COLS, i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1].map((x) => this.keys[x]));
      const rest = any.filter((k) => !near.has(k) && k !== this.keys[i]);
      return rest.length ? pick(rest) : null;
    },

    spotCells(r, c) { return [r * COLS + c, r * COLS + c + 1, (r + 1) * COLS + c, (r + 1) * COLS + c + 1]; },

    completeLetters() {
      const out = [];
      for (let r = 0; r < this.rows() - 1; r++) for (let c = 0; c < COLS - 1; c++) {
        const cells = this.spotCells(r, c), k0 = this.keys[cells[0]];
        if (!k0) continue;
        const F = k0.split('|')[0];
        if (cells.every((x, n) => this.keys[x] === K(F, n + 1))) out.push(cells);
      }
      return out;
    },

    plan(now) {
      const m = CFG.mosaic;
      const busy = new Set([...this.targets.flatMap((x) => x.cells), ...this.completeLetters().flat()]);
      const shown = new Set(this.keys);
      const unique = this.canvases.length <= FAMILIES.length * 4;
      const letters = FAMILIES.filter((F) => [1, 2, 3, 4].every((q) => (!unique || !shown.has(K(F, q))) && !this.reserved.has(K(F, q)) && this.isReady(K(F, q))));
      if (!letters.length) return;
      const { first } = this.foresee();
      let best = null, bestSpan = Infinity;
      for (let r = 0; r < this.rows() - 1; r++) for (let c = 0; c < COLS - 1; c++) {
        const cells = this.spotCells(r, c);
        if (cells.some((x) => busy.has(x))) continue;
        const a = cells.map((x) => first[x]).sort((p, q) => p - q);
        if (a[0] <= now) continue;
        if (a[3] - a[0] > m.letterSpreadMs) continue;
        if (a[1] - a[0] < m.letterStepMs || a[2] - a[1] < m.letterStepMs || a[3] - a[2] < m.letterStepMs) continue;
        if (a[3] - a[0] < bestSpan) { bestSpan = a[3] - a[0]; best = cells; }
      }
      if (!best) return;
      const cells = best;
      const ring = new Set(cells.map((x) => this.keys[x]));
      cells.forEach((x) => [x - COLS, x + COLS, x % COLS ? x - 1 : -1, x % COLS < COLS - 1 ? x + 1 : -1]
        .forEach((y) => { if (y >= 0 && y < this.keys.length) ring.add(this.keys[y]); }));
      const ok = letters.filter((F) => [1, 2, 3, 4].every((q) => !ring.has(K(F, q))));
      if (!ok.length) return;
      const F = pick(ok);
      for (let q = 1; q <= 4; q++) this.reserved.add(K(F, q));
      this.targets.push({ letter: F, cells, placed: [false, false, false, false] });
    },
  };

  /* ======================= LOGOS =======================
   * The supplied SVG files, placed by the bounding box of their ink so they sit exactly where the reference has them.
   * mark: "a CLOSeR LOOK" (acloserlook Logo.svg, drawn upright in the file; shown turned 90° clockwise). */
  const LOGO = {
    mark: { vb: [259.11, 344.499], ink: [64.51, 36.18, 197.51, 306.93], turn: true },
    desc: { vb: [245.425, 158.804], ink: [23.08, 60.24, 227.18, 95.92] },
    map: { vb: [367.18, 196.894], ink: [53.8, 71.28, 314.25, 106.95] },
  };
  // Put a logo's INK box at (X, Y) with width W (in the given unit).
  function placeLogo(el, kind, X, Y, W, unit = U) {
    const L = LOGO[kind], [vw, vh] = L.vb, [x0, y0, x1, y1] = L.ink;
    if (L.turn) {
      const k = W / (y1 - y0);                       // turned: the ink's height in the file becomes its width
      const left = X - (vh - y1) * k, top = Y - x0 * k;
      const cx = left + (vh * k) / 2, cy = top + (vw * k) / 2;
      setBox(el, cx - (vw * k) / 2, cy - (vh * k) / 2, vw * k, vh * k, unit);
    } else {
      const k = W / (x1 - x0);
      setBox(el, X - x0 * k, Y - y0 * k, vw * k, vh * k, unit);
    }
  }
  const inkRatio = (kind) => { const [x0, y0, x1, y1] = LOGO[kind].ink; return LOGO[kind].turn ? (y1 - y0) / (x1 - x0) : (x1 - x0) / (y1 - y0); };

  /* ======================= TEXT BASELINES ======================= */
  // Where the browser puts the first baseline inside a line box, as a fraction of the font size.
  const baseCache = new Map();
  function baselineEm(font, lhRatio) {
    const key = font + '|' + lhRatio.toFixed(4);
    if (baseCache.has(key)) return baseCache.get(key);
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;left:-9999px;top:0;font:${font.replace('SIZE', `100px/${lhRatio}`)};white-space:pre;visibility:hidden`;
    probe.textContent = 'H';
    const mark = document.createElement('span');
    mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    probe.appendChild(mark);
    document.body.appendChild(probe);
    const v = (mark.getBoundingClientRect().top - probe.getBoundingClientRect().top) / 100;
    probe.remove();
    // cache only once the real font is in use (before that the fallback font's metrics are measured)
    if (!document.fonts || document.fonts.check(font.replace('SIZE', '100px'))) baseCache.set(key, v);
    return v;
  }
  const F_SANS = '600 SIZE "PP Neue Montreal"';
  const F_SANS_R = '400 SIZE "PP Neue Montreal"';
  const F_SERIF = '500 SIZE "Zenith"';
  const F_SERIF_I = 'italic 500 SIZE "Zenith"';
  // top of a text block whose first baseline must be at `baseline`
  const topFor = (font, baseline, size, lh) => baseline - baselineEm(font, lh / size) * size;

  /* ======================= 02. DESCRIPTION ======================= */
  const description = {
    layout(cfg, narrow) {
      const d = cfg.description;
      const stage = $('#description-stage');
      const els = ['.desc-info', '.desc-explore', '.desc-body', '.desc-credits', '.desc-heading', '.desc-logo-wrap'].map((s) => $(s, stage));
      const [info, explore, body, credits, heading, logoWrap] = els;
      const hImg = $('img', heading), mark = $('#desc-logo');
      if (narrow) {
        els.forEach((e) => e.removeAttribute('style'));
        stage.removeAttribute('style');
        requestAnimationFrame(() => {
          placeLogo(hImg, 'desc', 0, 0, heading.clientWidth, (v) => `${v}px`);
          placeLogo(mark, 'mark', 0, 0, logoWrap.clientWidth, (v) => `${v}px`);
        });
        return;
      }
      stage.style.setProperty('--fh', d.height);
      stage.style.setProperty('--fmax', d.maxScale);
      info.style.left = U(d.infoCenterX); info.style.top = U(topFor(F_SANS, d.infoBaseline, d.size, d.lineHeight));
      explore.style.left = U(d.infoCenterX); explore.style.top = U(topFor(F_SANS, d.exploreBaseline, d.size, d.lineHeight));
      body.style.left = U(d.bodyX); body.style.top = U(topFor(F_SANS, d.bodyBaseline, d.size, d.lineHeight));
      body.style.width = U(d.bodyWidth);
      credits.style.left = U(d.creditsX); credits.style.top = U(topFor(F_SANS, d.creditsBaseline, d.creditsSize, d.creditsLineHeight));
      heading.style.left = heading.style.top = '0';
      placeLogo(hImg, 'desc', d.headingX, d.headingY, d.headingWidth);
      logoWrap.style.left = logoWrap.style.top = '0';
      placeLogo(mark, 'mark', d.logoX, d.logoY, d.logoWidth);
    },
  };

  /* ======================= 03. COLLECTION ======================= */
  const collection = {
    items: [],
    build() {
      const stage = $('#collection-stage');
      MAN.collectionOrder.forEach((id, i) => {
        const s = SPEC[id];
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'coll-item';
        const img = document.createElement('img');
        img.src = enc(s.whole);
        img.alt = s.name;
        img.width = s.size[0]; img.height = s.size[1];
        img.decoding = 'async';
        img.loading = 'lazy';
        img.draggable = false;
        b.appendChild(img);
        b.addEventListener('click', () => specimens.show(id));
        stage.appendChild(b);
        this.items.push({ b, s, i });
      });
    },
    layout(cfg, narrow) {
      const c = cfg.collection, stage = $('#collection-stage');
      if (narrow) { stage.removeAttribute('style'); this.items.forEach((it) => it.b.removeAttribute('style')); return; }
      stage.style.setProperty('--fh', c.height);
      stage.style.setProperty('--fmax', c.maxScale);
      this.items.forEach(({ b, s, i }) => {
        const r = Math.floor(i / 5), k = i % 5;
        setBox(b, c.left + k * c.colStep, c.top + r * c.rowStep, c.width, c.width * s.size[1] / s.size[0]);
      });
    },
  };

  /* ======================= 04. TAKE A CLOSER LOOK =======================
   * Four independent positions, always four different specimens. Clicking a position gives ONLY that position a
   * random complete family whose specimen is not currently shown anywhere (its own included). Its centre image is the
   * family's parent (Whole10_square or Whole10_zoom) and its enlarged image is that position's slice of the SAME
   * family (1 TL, 2 TR, 3 BL, 4 BR). Both images are prepared first and swapped together. */
  const closeLook = {
    fams: {},
    els: {},

    build() {
      const stage = $('#closelook-stage');
      const svg = $('#closelook-lines');
      SLOTS.forEach((slot) => {
        const mk = (cls, label) => {
          const d = document.createElement('div');
          d.className = `cl-img ${cls}`;
          d.dataset.slot = slot;
          d.setAttribute('role', 'button');
          d.setAttribute('tabindex', '0');
          d.setAttribute('aria-label', label);
          const img = document.createElement('img');
          img.alt = '';
          img.decoding = 'async';
          img.draggable = false;
          d.appendChild(img);
          stage.appendChild(d);
          return d;
        };
        const lines = [0, 1].map(() => svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'line')));
        const big = mk(`cl-big cl-${slot}`, `${slot} detail — show another specimen`);
        const small = mk(`cl-small cl-${slot}`, `${slot} photograph — show another specimen`);
        this.els[slot] = { big, small, bigImg: $('img', big), smallImg: $('img', small), lines, token: 0 };
      });
      const go = (e) => {
        const hit = e.target.closest('.cl-img');
        if (hit && SLOTS.includes(hit.dataset.slot)) this.randomize(hit.dataset.slot);
      };
      stage.addEventListener('click', go);
      stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } });
    },

    start() {
      const used = new Set();
      SLOTS.forEach((s) => {
        let F = CFG.closeLook.initial[s];
        if (!FAMILIES.includes(F) || used.has(FAM[F].specimen)) F = pick(FAMILIES.filter((x) => !used.has(FAM[x].specimen)));
        used.add(FAM[F].specimen);
        this.fams[s] = F;
      });
      SLOTS.forEach((s) => this.render(s));
    },

    async render(slot) {
      const el = this.els[slot], F = this.fams[slot];
      const token = ++el.token;
      const small = parentSrc(F), big = sliceSrc(K(F, QUAD[slot]));
      await Promise.all([decode(small), decode(big)]);
      if (token !== el.token) return;
      el.smallImg.src = small;
      el.bigImg.src = big;
      const s = SPEC[FAM[F].specimen];
      el.smallImg.alt = `${s.name}`;
      el.bigImg.alt = `${s.name}, detail`;
      el.small.dataset.family = el.big.dataset.family = F;
    },

    randomize(slot) {
      const used = new Set(Object.values(this.fams).map((F) => FAM[F].specimen));
      const pool = FAMILIES.filter((F) => !used.has(FAM[F].specimen));
      if (!pool.length) return;
      this.fams = { ...this.fams, [slot]: pick(pool) };
      this.render(slot);
    },

    geometry(cfg) {
      const c = cfg.closeLook;
      const portrait = innerWidth / Math.max(1, innerHeight) < 0.8 && c.portrait;
      return portrait ? { w: c.portrait.width, h: c.portrait.height, slots: c.portrait.slots } : { w: cfg.page.width, h: c.height, slots: c.slots };
    },

    layout(cfg) {
      const c = cfg.closeLook, g = this.geometry(cfg), stage = $('#closelook-stage');
      stage.style.setProperty('--fw', g.w);
      stage.style.setProperty('--fh', g.h);
      stage.style.setProperty('--fmax', c.maxScale);
      SLOTS.forEach((s) => {
        const d = g.slots[s], el = this.els[s];
        setBox(el.big, d.big.x, d.big.y, d.big.size);
        setBox(el.small, d.small.x, d.small.y, d.small.size);
      });
      // outer-tangent connector lines, as in the reference
      $('#closelook-lines').setAttribute('viewBox', `0 0 ${g.w} ${g.h}`);
      const corner = (b, k) => [b.x + (k[1] === 'R' ? b.size : 0), b.y + (k[0] === 'B' ? b.size : 0)];
      const pairs = { TL: ['TR', 'BL'], TR: ['TL', 'BR'], BL: ['TL', 'BR'], BR: ['TR', 'BL'] };
      SLOTS.forEach((s) => {
        const d = g.slots[s];
        pairs[s].forEach((k, n) => {
          const [x1, y1] = corner(d.big, k), [x2, y2] = corner(d.small, k);
          const l = this.els[s].lines[n];
          l.setAttribute('x1', x1); l.setAttribute('y1', y1);
          l.setAttribute('x2', x2); l.setAttribute('y2', y2);
          l.setAttribute('stroke-width', c.lineWidth);
          l.setAttribute('stroke-opacity', c.lineOpacity ?? 1);
        });
      });
    },
  };

  /* ======================= 05. SPECIMEN DETAILS =======================
   * One specimen per screen, alphabetical, swiped / scrolled horizontally (touch, trackpad, mouse drag, arrow keys).
   * Every card uses the first specimen's layout: equal image width, images bottom-aligned in equal-height boxes,
   * title / italic subtitle / text on the same lines in every card. */
  const specimens = {
    cards: [],
    build() {
      const track = $('#spec-track');
      [...MAN.specimens].sort((a, b) => a.name.localeCompare(b.name)).forEach((s, i, all) => {
        const card = document.createElement('article');
        card.className = 'spec-card';
        card.id = `specimen-${s.id}`;
        card.setAttribute('aria-roledescription', 'slide');
        card.setAttribute('aria-label', `${i + 1} of ${all.length}: ${s.name}`);
        card.innerHTML = `<div class="stage"><div class="spec-imgbox"><img alt="" decoding="async" loading="lazy" draggable="false"></div>
          <h3 class="spec-title"></h3><p class="spec-sub"></p><p class="spec-body"></p></div>`;
        const img = $('img', card);
        img.src = enc(s.whole);
        img.alt = s.name;
        img.width = s.size[0]; img.height = s.size[1];
        $('.spec-title', card).textContent = s.name;
        $('.spec-sub', card).textContent = s.subtitle;
        $('.spec-body', card).textContent = s.body;
        track.appendChild(card);
        this.cards.push({ card, s });
      });
      this.bindScroll(track);
    },

    // tallest image (height / width) among all specimens: every image box gets this height
    maxRatio() { return Math.max(...MAN.specimens.map((s) => s.size[1] / s.size[0])); },

    layout(cfg, narrow) {
      const p = cfg.specimens, R = this.maxRatio();
      this.cards.forEach(({ card }) => {
        const stage = $('.stage', card), box = $('.spec-imgbox', card);
        const t = $('.spec-title', card), sub = $('.spec-sub', card), body = $('.spec-body', card);
        if (narrow) {
          [stage, box, t, sub, body].forEach((e) => e.removeAttribute('style'));
          box.style.aspectRatio = `${1} / ${R}`;
          return;
        }
        stage.style.setProperty('--fh', p.height);
        stage.style.setProperty('--fmax', p.maxScale);
        const W = p.imageWidth, X = (cfg.page.width - W) / 2, H = W * R, bottom = p.top + H;
        setBox(box, X, p.top, W, H);
        [t, sub, body].forEach((e) => { e.style.left = U(X); e.style.width = U(W); e.style.right = 'auto'; });
        t.style.fontSize = U(p.titleSize); t.style.lineHeight = U(p.titleSize * 1.2);
        t.style.top = U(topFor(F_SERIF, bottom + p.titleBaseline, p.titleSize, p.titleSize * 1.2));
        sub.style.fontSize = U(p.subtitleSize); sub.style.lineHeight = U(p.subtitleSize * 1.2);
        sub.style.top = U(topFor(F_SERIF_I, bottom + p.subtitleBaseline, p.subtitleSize, p.subtitleSize * 1.2));
        body.style.fontSize = U(p.bodySize); body.style.lineHeight = U(p.bodyLineHeight);
        body.style.top = U(topFor(F_SANS_R, bottom + p.bodyBaseline, p.bodySize, p.bodyLineHeight));
      });
    },

    // Scroll the page to the section and the track to one specimen.
    show(id) {
      const track = $('#spec-track');
      const i = this.cards.findIndex((c) => c.s.id === id);
      if (i < 0) return;
      track.scrollTo({ left: i * track.clientWidth, behavior: 'instant' });
      $('#specimens').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    index() { const t = $('#spec-track'); return Math.round(t.scrollLeft / Math.max(1, t.clientWidth)); },
    go(i) {
      const t = $('#spec-track'), n = this.cards.length;
      t.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * t.clientWidth, behavior: 'smooth' });
    },

    bindScroll(track) {
      // Touch and trackpads scroll natively. Mouse: drag to scroll, settling on the nearest specimen.
      let drag = null;
      track.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = { x: e.clientX, left: track.scrollLeft, id: e.pointerId, moved: false };
      });
      track.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < 4) return;
        if (!drag.moved) { drag.moved = true; track.classList.add('dragging'); track.setPointerCapture(e.pointerId); }
        track.scrollLeft = drag.left - dx;
      });
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const moved = drag.moved, dx = e.clientX - drag.x, from = Math.round(drag.left / Math.max(1, track.clientWidth));
        drag = null;
        if (!moved) return;
        track.classList.remove('dragging');
        try { track.releasePointerCapture(e.pointerId); } catch (_) {}
        const w = track.clientWidth;
        this.go(Math.abs(dx) > w * 0.12 ? from - Math.sign(dx) : from);
      };
      track.addEventListener('pointerup', end);
      track.addEventListener('pointercancel', end);
      track.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key];
        if (d) { e.preventDefault(); this.go(this.index() + d); }
        if (e.key === 'Home') { e.preventDefault(); this.go(0); }
        if (e.key === 'End') { e.preventDefault(); this.go(this.cards.length - 1); }
      });
      // keep the current specimen in place when the window is resized
      let last = 0;
      track.addEventListener('scroll', () => { last = track.scrollLeft / Math.max(1, track.clientWidth); }, { passive: true });
      new ResizeObserver(() => { track.scrollTo({ left: Math.round(last) * track.clientWidth, behavior: 'instant' }); }).observe(track);
    },
  };

  /* ======================= 06. EXHIBITION MAP =======================
   * Drawn in HTML from the reference's floor plan. Units (--mu) are pixels of the reference's 1580 x 544 map. */
  const MAP = {
    w: 1654, h: 544, planX: 430,
    inkLeft: 50, inkRight: 1603, // outermost visible map artwork
    windows: [[444, 123, 45, 130], [445, 294, 45, 129]],
    cabinets: [[613, 50, 606, 28], [613, 466, 606, 28], [1523, 168, 80, 129], [1523, 314, 80, 130]],
    tables: [[705, 133, 599, 107], [705, 305, 598, 107]],
    desk: [1342, 50, 258, 91, 89],                    // x, y, w, h, bottom-left inset (slanted side)
    thumbX: [758, 873, 989, 1105, 1220], thumbY: [158, 330],
    numX: [733, 848, 963, 1079, 1194], numBaseline: [170.5, 342.5],
    arrowsLeft: [[892, 272], [1144, 272], [1395, 272]], arrowUp: [1413, 475],
    // text column
    heading: [51, 49, 357],
    introBaseline: 129.8, listBaseline: 262.5, listNameX: 79,
    legendY: 477, legendX: [50, 148, 228, 315], swatch: 16,
  };
  const map = {
    build() {
      const order = MAN.collectionOrder;
      const list = $('#map-list');
      order.forEach((id, i) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="n">${i + 1}.</span><span class="nm"></span>`;
        $('.nm', li).textContent = SPEC[id].name;
        list.appendChild(li);
      });
      const plan = $('#map-plan');
      const add = (cls, [x, y, w, h]) => {
        const d = document.createElement('div');
        d.className = `mp ${cls}`;
        d.dataset.box = JSON.stringify([x - MAP.planX, y, w, h]);
        plan.appendChild(d);
        return d;
      };
      MAP.windows.forEach((b) => add('mp-window', b));
      MAP.cabinets.forEach((b) => add('mp-cabinet', b));
      MAP.tables.forEach((b) => add('mp-table', b));
      const [dx, dy, dw, dh, inset] = MAP.desk;
      const desk = add('mp-desk', [dx, dy, dw, dh]);
      // SVG polygon gives all four edges, including the diagonal, the same outline as the other furniture.
      const deskSVG = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      deskSVG.setAttribute('viewBox', `0 0 ${dw} ${dh}`);
      deskSVG.setAttribute('preserveAspectRatio', 'none');
      deskSVG.setAttribute('aria-hidden', 'true');
      const deskShape = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      deskShape.setAttribute('points', `0,0 ${dw},0 ${dw},${dh} ${inset},${dh}`);
      deskSVG.appendChild(deskShape);
      desk.appendChild(deskSVG);
      order.forEach((id, i) => {
        const r = i < 5 ? 0 : 1, k = i % 5;
        const img = document.createElement('img');
        img.className = 'mp-thumb';
        img.src = parentSrc(`${id}-zoom`);
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.dataset.box = JSON.stringify([MAP.thumbX[k] - MAP.planX, MAP.thumbY[r], 56, 56]);
        plan.appendChild(img);
        const n = document.createElement('span');
        n.className = 'mp-num';
        n.textContent = `${i + 1}.`;
        n.dataset.at = JSON.stringify([MAP.numX[k] - MAP.planX, MAP.numBaseline[r]]);
        plan.appendChild(n);
      });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'mp-arrows');
      svg.setAttribute('viewBox', `0 0 ${MAP.w - MAP.planX} ${MAP.h}`);
      svg.setAttribute('aria-hidden', 'true');
      const L = 38, H = 13;
      const arrow = (d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('stroke-width', 3.2); svg.appendChild(p); };
      MAP.arrowsLeft.forEach(([cx, cy]) => {
        const x0 = cx - MAP.planX - L / 2, x1 = x0 + L;
        arrow(`M${x1} ${cy}H${x0 + 1.5}M${x0 + H} ${cy - H}L${x0} ${cy}L${x0 + H} ${cy + H}`);
      });
      const [ux, uy] = MAP.arrowUp, x = ux - MAP.planX, y0 = uy - L / 2 + 0.5, y1 = uy + L / 2;
      arrow(`M${x} ${y1}V${y0 + 1.5}M${x - H} ${y0 + H}L${x} ${y0}L${x + H} ${y0 + H}`);
      plan.appendChild(svg);
    },

    layout(cfg, narrow) {
      const m = cfg.map, stage = $('#map-stage'), frame = $('#map-frame'), plan = $('#map-plan');
      const text = $('.map-text'), heading = $('.map-heading'), hImg = $('img', heading), intro = $('.map-intro');
      const list = $('#map-list'), legend = $('.map-legend');
      const sec = $('#map');
      const managed = [stage, frame, text, heading, intro, list, legend];
      this.footer(cfg);
      // sizes (in map units)
      sec.style.setProperty('--map-lh', m.textLineHeight);
      // text uses --mt: the map's own unit on wide screens, a readable fixed size on phones
      const MT = (v) => `calc(var(--mt) * ${v})`;
      intro.style.fontSize = MT(m.textSize); intro.style.lineHeight = MT(m.textLineHeight);
      list.style.fontSize = MT(m.listSize); list.style.lineHeight = MT(m.listLineHeight);
      legend.style.fontSize = MT(m.listSize); legend.style.lineHeight = MT(m.listLineHeight);
      $$('.map-list .n').forEach((n) => { n.style.width = MT(MAP.listNameX - MAP.heading[0]); n.style.fontSize = MT(m.numberSize); });
      $$('.map-legend li').forEach((li, i, all) => {
        li.style.width = i < all.length - 1 ? MT(MAP.legendX[i + 1] - MAP.legendX[i]) : 'auto';
      });
      $$('.map-legend .sw').forEach((s) => { s.style.width = s.style.height = MT(MAP.swatch); s.style.marginRight = MT(8); });
      // the plan itself (same in both modes; only its unit changes)
      plan.querySelectorAll('[data-box]').forEach((el) => setBox(el, ...JSON.parse(el.dataset.box), MU));
      plan.querySelectorAll('.mp-num').forEach((el) => {
        const [x, b] = JSON.parse(el.dataset.at);
        el.style.fontSize = MU(m.numberSize);
        el.style.left = MU(x);
        el.style.top = MU(b - baselineEm(F_SERIF, 1) * m.numberSize);
      });
      if (narrow) {
        managed.forEach((e) => { e.style.left = e.style.top = e.style.width = e.style.height = e.style.position = ''; });
        frame.style.overflow = '';
        ['--fh', '--fmax', '--mu', '--mt'].forEach((v) => stage.style.removeProperty(v));
        sec.style.setProperty('--mt', '1.1px');
        heading.style.width = '70%';
        heading.style.aspectRatio = `${inkRatio('map')}`;
        heading.style.marginBottom = '24px';
        intro.style.marginBottom = '28px'; list.style.marginBottom = '22px';
        const pw = MAP.w - MAP.planX;
        requestAnimationFrame(() => {
          const w = plan.clientWidth || frame.clientWidth;
          sec.style.setProperty('--mu', `${w / pw}px`);
          plan.style.height = `${(w / pw) * MAP.h}px`;
          placeLogo(hImg, 'map', 0, 0, heading.clientWidth, (v) => `${v}px`);
        });
        return;
      }
      heading.style.aspectRatio = ''; heading.style.marginBottom = intro.style.marginBottom = list.style.marginBottom = '';
      stage.style.setProperty('--fh', m.height);
      stage.style.setProperty('--fmax', m.maxScale);
      // Fit the complete artwork (including the far-right cabinets and desk) inside the
      // same left/right margins as the footer. The reference art extends beyond its old 1580px canvas.
      const gutter = m.footer.marginX;
      const k = (cfg.page.width - 2 * gutter) / (MAP.inkRight - MAP.inkLeft);
      const frameLeft = gutter - MAP.inkLeft * k;
      sec.style.setProperty('--mu', `calc(var(--u) * ${k})`);
      // --mu must be resolved where --u is defined (the stage)
      stage.style.setProperty('--mu', `calc(var(--u) * ${k})`);
      stage.style.setProperty('--mt', `calc(var(--u) * ${k})`);
      setBox(frame, frameLeft, (m.height - MAP.h * k) / 2, MAP.w * k, MAP.h * k); // complete map with equal margins
      frame.style.overflow = 'hidden';
      setBox(plan, MAP.planX, 0, MAP.w - MAP.planX, MAP.h, MU);
      setBox(text, 0, 0, MAP.planX, MAP.h, MU);
      const [hx, hy, hw] = MAP.heading;
      heading.style.position = 'absolute';
      heading.style.left = heading.style.top = '0';
      heading.style.width = heading.style.height = '0';
      placeLogo(hImg, 'map', hx, hy, hw, MU);
      const place = (el, x, baseline, font, size, lh) => {
        el.style.position = 'absolute';
        el.style.left = MU(x);
        el.style.top = MU(topFor(font, baseline, size, lh));
      };
      place(intro, MAP.heading[0], MAP.introBaseline, F_SANS, m.textSize, m.textLineHeight);
      place(list, MAP.heading[0], MAP.listBaseline, F_SERIF, m.listSize, m.listLineHeight);
      legend.style.position = 'absolute';
      legend.style.left = MU(MAP.legendX[0]);
      legend.style.top = MU(MAP.legendY);
      legend.style.height = MU(MAP.swatch);
    },

    // Minimal footer: exhibition date + location (left) and the "a CLOSeR LOOK" logo (right), linking to the top.
    footer(cfg) {
      const f = cfg.map.footer, el = $('.map-footer');
      el.style.setProperty('--ft-size', f.size);
      el.style.setProperty('--ft-lh', f.lineHeight);
      el.style.setProperty('--ft-x', f.marginX);
      el.style.setProperty('--ft-bottom', f.marginBottom);
      el.style.setProperty('--ft-logo', f.logoWidth);
      requestAnimationFrame(() => {
        const wrap = $('.map-footer-logo');
        placeLogo($('#footer-logo'), 'mark', 0, 0, wrap.clientWidth, (v) => `${v}px`);
      });
    },
  };
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ======================= LANDING LOGO ======================= */
  function layoutLanding(cfg) {
    const l = cfg.landing, el = $('#landing-logo');
    const W = $('#landing').clientWidth || innerWidth, F = cfg.page.width, u = W / F;
    el.style.setProperty('background', l.logoColor);
    if (innerHeight > innerWidth) {
      // portrait: the logo is centred in the first screen
      const w = F * l.narrowLogoWidth, h = w / inkRatio('mark');
      placeLogo(el, 'mark', (F - w) / 2, (innerHeight / 2) / u - h / 2, w);
    } else {
      placeLogo(el, 'mark', l.logoX, l.logoY, l.logoWidth);
    }
  }

  /* ======================= LAYOUT ======================= */
  let narrowNow = null;
  function applyLayout(cfg) {
    CFG = cfg;
    const root = document.documentElement;
    root.style.setProperty('--frame-w', cfg.page.width);
    root.style.setProperty('--bg', cfg.page.bg);
    root.style.setProperty('--text', cfg.page.text);
    root.style.setProperty('--line-color', cfg.closeLook.lineColor);
    root.style.setProperty('--desc-size', cfg.description.size);
    root.style.setProperty('--desc-lh', cfg.description.lineHeight);
    root.style.setProperty('--cr-size', cfg.description.creditsSize);
    root.style.setProperty('--cr-lh', cfg.description.creditsLineHeight);
    root.style.setProperty('--cr-gap', cfg.description.creditsGroupGap);
    const narrow = innerWidth < cfg.page.narrowWidth;
    narrowNow = narrow;
    root.classList.toggle('is-narrow', narrow);
    layoutLanding(cfg);
    description.layout(cfg, narrow);
    collection.layout(cfg, narrow);
    closeLook.layout(cfg);
    specimens.layout(cfg, narrow);
    map.layout(cfg, narrow);
    if (mosaic.canvases.length) mosaic.redrawAll();
  }

  /* ======================= INIT ======================= */
  mosaic.build();
  collection.build();
  closeLook.build();
  specimens.build();
  map.build();
  applyLayout(CFG);
  if (document.fonts) document.fonts.ready.then(() => { baseCache.clear(); applyLayout(CFG); });

  checkFamilies().then(() => {
    mosaic.start();
    mosaic.restart();
    closeLook.start();
    if (document.readyState === 'complete') mosaic.preloadAll();
    else addEventListener('load', () => mosaic.preloadAll());
  });

  let lastW = innerWidth, lastH = innerHeight;
  const onResize = () => {
    if (innerWidth === lastW && innerHeight === lastH && (innerWidth < CFG.page.narrowWidth) === narrowNow) return;
    lastW = innerWidth; lastH = innerHeight;
    applyLayout(CFG);
    if (mosaic.canvases.length) { mosaic.fitRows(); requestAnimationFrame(() => mosaic.redrawAll()); }
  };
  addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe(document.documentElement);   // also catches size changes without a resize event

  window.ACL = {
    applyLayout,
    get layout() { return CFG; },
    restartMosaic: () => mosaic.restart(),
    pauseMosaic: () => mosaic.pause(),
    get state() {
      return { families: FAMILIES.slice(), slots: { ...closeLook.fams }, mosaic: mosaic.keys.slice(), narrow: narrowNow, specimen: specimens.index() };
    },
  };

})();
