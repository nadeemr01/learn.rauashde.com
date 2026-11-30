/* Маленький SVG-плоттер в стиле тетради в клетку. Цвета задаются классами в CSS. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  class Plot {
    constructor(host, o = {}) {
      this.W = o.w || 640; this.H = o.h || 380;
      this.pad = Object.assign({ l: 48, r: 16, t: 14, b: 36 }, o.pad || {});
      this.svg = el('svg', { viewBox: `0 0 ${this.W} ${this.H}`, class: 'plot', role: 'img', 'aria-label': o.label || 'график' });
      host.appendChild(this.svg);
      this.setDomain(o.x || [0, 10], o.y || [0, 10]);
      this.gGrid = el('g', { class: 'p-grid' }, this.svg);
      this.gAxes = el('g', { class: 'p-axes' }, this.svg);
      this.gData = el('g', { class: 'p-data' }, this.svg);
      this.gTop = el('g', { class: 'p-top' }, this.svg);
    }
    setDomain(x, y) { this.x0 = x[0]; this.x1 = x[1]; this.y0 = y[0]; this.y1 = y[1]; }
    X(v) { const p = this.pad; return p.l + (v - this.x0) / (this.x1 - this.x0) * (this.W - p.l - p.r); }
    Y(v) { const p = this.pad; return this.H - p.b - (v - this.y0) / (this.y1 - this.y0) * (this.H - p.t - p.b); }
    invX(px) { const p = this.pad; return this.x0 + (px - p.l) / (this.W - p.l - p.r) * (this.x1 - this.x0); }
    invY(py) { const p = this.pad; return this.y0 + (this.H - p.b - py) / (this.H - p.t - p.b) * (this.y1 - this.y0); }
    clear(g) { (g || this.gData).replaceChildren(); }
    static ticks(a, b, n = 6) {
      const span = b - a, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
      const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
      for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-9; v += step) out.push(+v.toFixed(10));
      return out;
    }
    axes(o = {}) {
      this.clear(this.gGrid); this.clear(this.gAxes);
      const p = this.pad, xt = o.xticks || Plot.ticks(this.x0, this.x1, o.nx || 6), yt = o.yticks || Plot.ticks(this.y0, this.y1, o.ny || 5);
      const fx = o.fx || (v => S.fmt(v, Plot.dec(xt))), fy = o.fy || (v => S.fmt(v, Plot.dec(yt)));
      for (const v of xt) { el('line', { x1: this.X(v), x2: this.X(v), y1: p.t, y2: this.H - p.b }, this.gGrid);
        if (o.xlabels !== false) el('text', { x: this.X(v), y: this.H - p.b + 18, class: 'p-tick', 'text-anchor': 'middle' }, this.gAxes).textContent = fx(v); }
      for (const v of yt) { el('line', { x1: p.l, x2: this.W - p.r, y1: this.Y(v), y2: this.Y(v) }, this.gGrid);
        if (o.ylabels !== false) el('text', { x: p.l - 7, y: this.Y(v) + 4, class: 'p-tick', 'text-anchor': 'end' }, this.gAxes).textContent = fy(v); }
      const ax0 = Math.min(Math.max(0, this.y0), this.y1), ay0 = Math.min(Math.max(0, this.x0), this.x1);
      el('line', { x1: p.l, x2: this.W - p.r, y1: this.Y(o.xAxisAt ?? ax0), y2: this.Y(o.xAxisAt ?? ax0), class: 'p-axis' }, this.gAxes);
      el('line', { x1: this.X(o.yAxisAt ?? ay0), x2: this.X(o.yAxisAt ?? ay0), y1: p.t, y2: this.H - p.b, class: 'p-axis' }, this.gAxes);
      if (o.xname) el('text', { x: this.W - p.r - 2, y: this.H - p.b - 7, class: 'p-name', 'text-anchor': 'end' }, this.gAxes).textContent = o.xname;
      if (o.yname) el('text', { x: 6, y: p.t + 10, class: 'p-name' }, this.gAxes).textContent = o.yname;
    }
    static dec(t) { if (t.length < 2) return 0; const s = Math.abs(t[1] - t[0]); return s >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(s))); }
    dot(x, y, cls = 'pt', r = 5, g) { return el('circle', { cx: this.X(x), cy: this.Y(y), r, class: cls }, g || this.gData); }
    line(x1, y1, x2, y2, cls = 'ln', g) { return el('line', { x1: this.X(x1), y1: this.Y(y1), x2: this.X(x2), y2: this.Y(y2), class: cls }, g || this.gData); }
    fn(f, cls = 'curve', a = this.x0, b = this.x1, steps = 160, g) {
      let d = '', pen = false;
      for (let i = 0; i <= steps; i++) { const x = a + (b - a) * i / steps, y = f(x);
        if (!isFinite(y) || y < this.y0 - (this.y1 - this.y0) * 2 || y > this.y1 + (this.y1 - this.y0) * 2) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + this.X(x).toFixed(1) + ' ' + this.Y(y).toFixed(1); pen = true; }
      return el('path', { d, class: cls }, g || this.gData);
    }
    poly(pts, cls = 'curve', g) {
      let d = '', pen = false;
      for (const [x, y] of pts) { if (y === null || !isFinite(y)) { pen = false; continue; } d += (pen ? 'L' : 'M') + this.X(x).toFixed(1) + ' ' + this.Y(y).toFixed(1); pen = true; }
      return el('path', { d, class: cls }, g || this.gData);
    }
    area(f, a, b, cls = 'area', base = 0, g) {
      let d = `M${this.X(a)} ${this.Y(base)}`;
      for (let i = 0; i <= 80; i++) { const x = a + (b - a) * i / 80; d += `L${this.X(x).toFixed(1)} ${this.Y(f(x)).toFixed(1)}`; }
      d += `L${this.X(b)} ${this.Y(base)}Z`;
      return el('path', { d, class: cls }, g || this.gData);
    }
    rect(x, y, w, h, cls = 'box', g) {
      const X1 = this.X(x), X2 = this.X(x + w), Y1 = this.Y(y), Y2 = this.Y(y + h);
      return el('rect', { x: Math.min(X1, X2), y: Math.min(Y1, Y2), width: Math.abs(X2 - X1), height: Math.abs(Y2 - Y1), class: cls }, g || this.gData);
    }
    text(x, y, s, cls = 'p-label', anchor = 'start', g) { const t = el('text', { x: this.X(x), y: this.Y(y), class: cls, 'text-anchor': anchor }, g || this.gData); t.textContent = s; return t; }
    vline(x, cls = 'ln-v', g) { return el('line', { x1: this.X(x), x2: this.X(x), y1: this.pad.t, y2: this.H - this.pad.b, class: cls }, g || this.gData); }
    hline(y, cls = 'ln-v', g) { return el('line', { x1: this.pad.l, x2: this.W - this.pad.r, y1: this.Y(y), y2: this.Y(y), class: cls }, g || this.gData); }
    bars(vals, cls = 'bar', w = 0.5, g) { return vals.map(([x, y]) => this.rect(x - w / 2, 0, w, y, cls, g)); }
    /* перетаскивание точки мышью/пальцем */
    draggable(circle, onMove, onEnd) {
      circle.classList.add('drag');
      circle.setAttribute('tabindex', '0');
      const pt = this.svg.createSVGPoint();
      const toData = ev => { pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(this.svg.getScreenCTM().inverse()); return [this.invX(p.x), this.invY(p.y)]; };
      circle.addEventListener('pointerdown', ev => { ev.preventDefault(); circle.setPointerCapture(ev.pointerId); circle.classList.add('grab'); });
      circle.addEventListener('pointermove', ev => { if (!circle.hasPointerCapture(ev.pointerId)) return; const [x, y] = toData(ev); onMove(x, y); });
      const end = ev => { if (circle.hasPointerCapture(ev.pointerId)) circle.releasePointerCapture(ev.pointerId); circle.classList.remove('grab'); onEnd && onEnd(); };
      circle.addEventListener('pointerup', end); circle.addEventListener('pointercancel', end);
      circle.addEventListener('keydown', ev => {
        const dx = (this.x1 - this.x0) / 40, dy = (this.y1 - this.y0) / 40;
        const cx = this.invX(+circle.getAttribute('cx')), cy = this.invY(+circle.getAttribute('cy'));
        const m = { ArrowLeft: [-dx, 0], ArrowRight: [dx, 0], ArrowUp: [0, dy], ArrowDown: [0, -dy] }[ev.key];
        if (m) { ev.preventDefault(); onMove(cx + m[0], cy + m[1]); onEnd && onEnd(); }
      });
    }
  }
  Plot.el = el;
  window.Plot = Plot;
})();
