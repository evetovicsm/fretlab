/* SVG fretboard renderer. High e string on top, like tab. */
(function (GS) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };

  const FRET_W = 64;
  const OPEN_W = 46;
  const STRING_GAP = 34;
  const PAD_TOP = 22;
  const PAD_BOTTOM = 40;
  const LABEL_W = 24; // gutter for string names
  const MARKERS = [3, 5, 7, 9, 15, 17];

  class Fretboard {
    constructor(container, { onTap } = {}) {
      this.container = container;
      this.onTap = onTap;
      this.lefty = false;
      this.range = [0, GS.theory.NUM_FRETS];
      this.noteEls = new Map(); // "s:f" -> <g>
      this.fit = false; // stretch string spacing to fill the container (full screen)
      this.gap = STRING_GAP;
      this.dotR = 13;
      this.svg = el('svg', { class: 'fretboard', role: 'img', 'aria-label': 'Guitar fretboard' });
      container.appendChild(this.svg);
    }

    key(s, f) { return s + ':' + f; }

    /** Fill the container's height too: widen string spacing to match its shape. */
    setFit(fit) {
      this.fit = fit;
      this.cols = null; // force a redraw on the next setRange()
    }

    layout() {
      const [lo, hi] = this.range;
      const cols = [];
      let x = 8 + LABEL_W;
      for (let f = lo; f <= hi; f++) {
        const w = f === 0 ? OPEN_W : FRET_W;
        cols.push({ f, x0: x, x1: x + w, cx: x + w / 2 });
        x += w;
      }
      this.cols = cols;
      this.width = x + 8;
      this.gap = STRING_GAP;
      if (this.fit) {
        // Rendered SVG width comes from CSS (100% / min-width), independent of the viewBox height.
        const sw = this.svg.getBoundingClientRect().width;
        const ch = this.container.clientHeight;
        if (sw > 0 && ch > 0) {
          const want = (this.width * ch / sw - PAD_TOP - PAD_BOTTOM) / 5;
          this.gap = Math.max(STRING_GAP, Math.min(80, want));
        }
      }
      this.dotR = Math.round(Math.max(13, Math.min(21, this.gap * 0.3)));
      this.height = PAD_TOP + this.gap * 5 + PAD_BOTTOM;
    }

    colFor(f) { return this.cols.find((c) => c.f === f); }
    X(x) { return this.lefty ? this.width - x : x; }
    // Default: high e on top (like tab). Flipped: high e on the bottom (player's view).
    Y(s) { return PAD_TOP + (this.flip ? s : 5 - s) * this.gap; }

    /** Draw board, frets, strings and tap targets. */
    drawBase() {
      this.layout();
      const svg = this.svg;
      svg.innerHTML = '';
      svg.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
      const frets = this.cols.filter((c) => c.f > 0).length + (this.cols[0].f === 0 ? 0.7 : 0);
      this.container.style.setProperty('--fret-count', frets.toFixed(2));

      const defs = el('defs', {}, svg);
      const grad = el('linearGradient', { id: 'wood', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: '0', 'stop-color': '#3b2417' }, grad);
      el('stop', { offset: '0.5', 'stop-color': '#2d1a10' }, grad);
      el('stop', { offset: '1', 'stop-color': '#3b2417' }, grad);
      const glow = el('filter', { id: 'glow', x: '-60%', y: '-60%', width: '220%', height: '220%' }, defs);
      el('feGaussianBlur', { stdDeviation: '4', result: 'b' }, glow);
      const merge = el('feMerge', {}, glow);
      el('feMergeNode', { in: 'b' }, merge);
      el('feMergeNode', { in: 'SourceGraphic' }, merge);

      const top = PAD_TOP - 12;
      const bot = PAD_TOP + 5 * this.gap + 12;
      const boardStart = this.cols.find((c) => c.f > 0);
      const bx0 = Math.min(this.X(boardStart.x0), this.X(this.cols[this.cols.length - 1].x1));
      const bx1 = Math.max(this.X(boardStart.x0), this.X(this.cols[this.cols.length - 1].x1));
      el('rect', { x: bx0, y: top, width: bx1 - bx0, height: bot - top, fill: 'url(#wood)', rx: 3 }, svg);

      // Inlay markers.
      for (const c of this.cols) {
        if (c.f === 0) continue;
        const midY = (this.Y(0) + this.Y(5)) / 2;
        if (MARKERS.includes(c.f)) el('circle', { cx: this.X(c.cx), cy: midY, r: 6, class: 'inlay' }, svg);
        if (c.f === 12) {
          el('circle', { cx: this.X(c.cx), cy: PAD_TOP + 1.5 * this.gap, r: 6, class: 'inlay' }, svg);
          el('circle', { cx: this.X(c.cx), cy: PAD_TOP + 3.5 * this.gap, r: 6, class: 'inlay' }, svg);
        }
      }

      // Frets (right edge of each column) and nut.
      for (const c of this.cols) {
        if (c.f === 0) {
          el('rect', { x: this.X(c.x1) - (this.lefty ? 5 : 0), y: top, width: 5, height: bot - top, class: 'nut' }, svg);
          continue;
        }
        if (c === boardStart && c.f > 0 && this.cols[0].f !== 0) {
          el('line', { x1: this.X(c.x0), y1: top, x2: this.X(c.x0), y2: bot, class: 'fret' }, svg);
        }
        el('line', { x1: this.X(c.x1), y1: top, x2: this.X(c.x1), y2: bot, class: 'fret' }, svg);
        el('text', { x: this.X(c.cx), y: this.height - 6, class: 'fret-num' + (MARKERS.includes(c.f) || c.f === 12 ? ' strong' : '') }, svg).textContent = c.f;
      }

      // Strings, thicker toward low E.
      const x0 = Math.min(this.X(this.cols[0].x0), this.X(this.cols[this.cols.length - 1].x1));
      const x1 = Math.max(this.X(this.cols[0].x0), this.X(this.cols[this.cols.length - 1].x1));
      for (let s = 0; s < 6; s++) {
        el('line', { x1: x0, y1: this.Y(s), x2: x1, y2: this.Y(s), class: 'string', 'stroke-width': (2.6 - s * 0.36).toFixed(2) }, svg);
      }
      // String names in the gutter at the nut end.
      for (let s = 0; s < 6; s++) {
        el('text', { x: this.X(8 + LABEL_W / 2), y: this.Y(s), dy: '0.35em', class: 'string-name' }, svg).textContent = GS.theory.STRING_NAMES[s];
      }

      this.notesLayer = el('g', { class: 'notes' }, svg);

      // Tap targets.
      const hit = el('g', { class: 'hit' }, svg);
      for (const c of this.cols) {
        for (let s = 0; s < 6; s++) {
          const r = el('rect', {
            x: Math.min(this.X(c.x0), this.X(c.x1)), y: this.Y(s) - this.gap / 2,
            width: c.x1 - c.x0, height: this.gap, fill: 'transparent',
          }, hit);
          r.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            if (this.onTap) this.onTap(s, c.f);
          });
        }
      }
    }

    setRange(lo, hi, lefty, flip = false) {
      lo = Math.max(0, lo);
      hi = Math.min(GS.theory.NUM_FRETS, hi);
      if (this.range[0] === lo && this.range[1] === hi && this.lefty === lefty && this.flip === flip && this.cols) return;
      this.range = [lo, hi];
      this.lefty = lefty;
      this.flip = flip;
      this.drawBase();
    }

    /**
     * notes: [{ s, f, label, cls }] — cls may include root, third, fifth, dim (outside position),
     * hidden, ct (chord tone).
     */
    setNotes(notes) {
      const layer = this.notesLayer;
      layer.innerHTML = '';
      this.noteEls.clear();
      for (const n of notes) {
        const c = this.colFor(n.f);
        if (!c) continue;
        const g = el('g', { class: 'note ' + (n.cls || ''), transform: `translate(${this.X(c.cx)},${this.Y(n.s)})` }, layer);
        el('circle', { r: this.dotR + 4, class: 'halo' }, g);
        el('circle', { r: this.dotR, class: 'dot' }, g);
        const t = el('text', { class: 'lbl', dy: '0.35em' }, g);
        t.textContent = n.label || '';
        if ((n.label || '').length > 2) t.classList.add('small');
        this.noteEls.set(this.key(n.s, n.f), g);
      }
    }

    clearMarks(cls) {
      for (const g of this.noteEls.values()) g.classList.remove(cls);
    }

    mark(s, f, cls) {
      const g = this.noteEls.get(this.key(s, f));
      if (g) g.classList.add(cls);
      return g;
    }

    /** Temporary marker at any position (also off-scale), for quiz feedback. */
    flash(s, f, cls, label, ms = 900) {
      const c = this.colFor(f);
      if (!c) return;
      const g = el('g', { class: 'flash ' + cls, transform: `translate(${this.X(c.cx)},${this.Y(s)})` }, this.notesLayer);
      el('circle', { r: this.dotR + 3 }, g);
      if (label) {
        const t = el('text', { dy: '0.35em', class: 'lbl' }, g);
        t.textContent = label;
      }
      setTimeout(() => g.remove(), ms);
    }

    /** Keep a fret on screen while the guide travels; scroll only when it gets near the edge. */
    ensureVisible(f) {
      const c = this.colFor(f);
      const wrap = this.container;
      if (!c || wrap.scrollWidth <= wrap.clientWidth + 2) return;
      const ratio = wrap.scrollWidth / this.width;
      const x = this.X(c.cx) * ratio;
      const margin = wrap.clientWidth * 0.2;
      if (x < wrap.scrollLeft + margin || x > wrap.scrollLeft + wrap.clientWidth - margin) {
        wrap.scrollTo({ left: x - wrap.clientWidth / 2, behavior: 'smooth' });
      }
    }

    /** Scroll a given fret into view when the board is wider than the screen. */
    scrollToFret(f) {
      const c = this.colFor(f);
      const wrap = this.container;
      if (!c || wrap.scrollWidth <= wrap.clientWidth) return;
      const ratio = wrap.scrollWidth / this.width;
      const x = this.X(c.cx) * ratio;
      wrap.scrollTo({ left: x - wrap.clientWidth / 2, behavior: 'smooth' });
    }
  }

  GS.Fretboard = Fretboard;
})(window.GS = window.GS || {});
