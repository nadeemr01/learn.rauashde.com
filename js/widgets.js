/* Интерактивные «живые» графики. Каждый виджет: W[name](host, opts). */
(function () {
  const W = {};
  const f = S.fmt, tx = S.tex;

  /* ---------- маленькие помощники интерфейса ---------- */
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === 'class') e.className = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  };
  const tex = (el, latex, display = false) => { try { katex.render(latex, el, { throwOnError: false, displayMode: display }); } catch (_) { el.textContent = latex; } };
  const shell = (host, title) => {
    host.classList.add('widget');
    if (title) host.append(h('p', { class: 'w-title' }, title));
    const plot = h('div', { class: 'w-plot' }), ctrl = h('div', { class: 'w-ctrl' }), out = h('div', { class: 'w-out' });
    host.append(plot, ctrl, out);
    return { plot, ctrl, out };
  };
  const slider = (parent, { label, min, max, step, value, fmt, oninput }) => {
    const id = 's' + Math.random().toString(36).slice(2, 8);
    const o = h('output', { for: id });
    const inp = h('input', { type: 'range', id, min, max, step, value });
    const show = () => { o.textContent = fmt ? fmt(+inp.value) : f(+inp.value, 2); };
    inp.addEventListener('input', () => { show(); oninput(+inp.value); });
    show();
    parent.append(h('label', { class: 'ctrl', for: id }, h('span', { class: 'ctrl-l' }, label), inp, o));
    return { input: inp, set: v => { inp.value = v; show(); oninput(+inp.value); } };
  };
  const seg = (parent, options, value, onchange, label) => {
    const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label || 'выбор' });
    const btns = options.map(([v, text]) => {
      const b = h('button', { type: 'button', class: 'seg-b', 'aria-pressed': String(v === value) }, text);
      b.addEventListener('click', () => { btns.forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); onchange(v); });
      return b;
    });
    wrap.append(...btns); parent.append(wrap); return wrap;
  };
  const check = (parent, label, value, onchange) => {
    const inp = h('input', { type: 'checkbox' }); inp.checked = value;
    inp.addEventListener('change', () => onchange(inp.checked));
    parent.append(h('label', { class: 'chk' }, inp, h('span', {}, label)));
    return inp;
  };
  const btn = (parent, text, onclick, cls = 'btn small') => { const b = h('button', { type: 'button', class: cls, onclick }, text); parent.append(b); return b; };
  const verdict = (ok, text) => h('span', { class: 'verdict ' + (ok === true ? 'good' : ok === false ? 'bad' : 'meh') }, text);
  const texSpan = latex => { const s = h('span'); tex(s, latex); return s; };
  const row = (...kids) => h('div', { class: 'w-row' }, ...kids);

  /* ===================================================== ГЛАВА 0 */
  W.meanvar = host => {
    const { plot, ctrl, out } = shell(host, 'Потяни точки вдоль оси: смотри, как меняются среднее и разброс');
    const xs = [3, 4.5, 5, 6, 6.5, 9];
    const P = new Plot(plot, { w: 640, h: 230, x: [0, 12], y: [0, 7], pad: { l: 20, r: 20, t: 10, b: 30 } });
    P.axes({ ylabels: false, yticks: [], xname: 'x' });
    const dots = xs.map((x, i) => { const c = P.dot(x, i + 0.8, 'pt', 8, P.gTop);
      P.draggable(c, nx => { xs[i] = Math.max(0, Math.min(12, Math.round(nx * 2) / 2)); c.setAttribute('cx', P.X(xs[i])); draw(); }); return c; });
    const draw = () => {
      P.clear(); const m = S.mean(xs);
      P.vline(m, 'ln-mean');
      P.text(m, 6.6, 'x̄ = ' + f(m, 2), 'p-label mean', 'middle');
      xs.forEach((x, i) => { const yy = i + 0.8; P.line(m, yy, x, yy, x >= m ? 'dev pos' : 'dev neg'); });
      const D = S.varPop(xs);
      out.replaceChildren(
        row(texSpan(`\\bar x=\\frac{\\sum x_i}{n}=\\frac{${tx(S.sum(xs), 1)}}{${xs.length}}=${tx(m)}`)),
        row(texSpan(`D=\\frac{\\sum (x_i-\\bar x)^2}{n}=${tx(D)}`), texSpan(`\\sigma=\\sqrt{D}=${tx(Math.sqrt(D))}`)),
        h('p', { class: 'w-note' }, 'Синие отрезки — отклонения вправо от среднего, красные — влево. Их сумма всегда равна нулю, поэтому для разброса берут квадраты.'));
    };
    draw();
  };

  W.correlation = host => {
    const { plot, ctrl, out } = shell(host, 'Двигай ползунок: облако точек сжимается в линию, когда связь сильнее');
    const r = S.rng(7), n = 60, a = [], b = [];
    for (let i = 0; i < n; i++) { a.push(S.gauss(r)); b.push(S.gauss(r)); }
    const P = new Plot(plot, { w: 640, h: 320, x: [-3.2, 3.2], y: [-3.2, 3.2], pad: { l: 30, r: 12, t: 10, b: 26 } });
    P.axes({ xname: 'x', yname: 'y', xlabels: false, ylabels: false });
    const draw = rho => {
      P.clear();
      const y = a.map((v, i) => rho * v + Math.sqrt(1 - rho * rho) * b[i]);
      a.forEach((v, i) => P.dot(v, y[i], 'pt', 4));
      const res = S.ols(a, y); P.fn(x => res.a0 + res.a1 * x, 'curve');
      const rr = S.corr(a, y), ab = Math.abs(rr);
      const word = ab < 0.3 ? 'слабая' : ab < 0.7 ? 'средняя' : ab < 0.9 ? 'сильная' : 'очень сильная';
      out.replaceChildren(row(texSpan(`r_{xy}=${tx(rr)}`), verdict(null, (rr >= 0 ? 'прямая, ' : 'обратная, ') + word + ' связь')));
    };
    slider(ctrl, { label: 'Сила связи', min: -0.99, max: 0.99, step: 0.01, value: 0.6, oninput: draw });
    draw(0.6);
  };

  W.matrixols = host => {
    const { plot, ctrl, out } = shell(host, 'МНК «как в Excel»: нажимай шаги по очереди (данные — 8 магазинов)');
    const x = [73, 85, 102, 115, 122, 126, 134, 147], y = [0.5, 0.7, 0.9, 1.1, 1.4, 1.4, 1.7, 1.9];
    const X = x.map(v => [1, v]), Xt = S.T(X), XtX = S.mul(Xt, X), C = S.inv(XtX), XtY = S.mul(Xt, y.map(v => [v])), b = S.mul(C, XtY);
    const m = (A, d = 0) => '\\begin{pmatrix}' + A.map(r => r.map(v => tx(v, d)).join('&')).join('\\\\') + '\\end{pmatrix}';
    const steps = [
      ['Шаг 1. Матрица X и вектор Y', `X=\\begin{pmatrix}1&73\\\\1&85\\\\\\dots&\\dots\\\\1&147\\end{pmatrix},\\quad Y=\\begin{pmatrix}0{,}5\\\\0{,}7\\\\\\dots\\\\1{,}9\\end{pmatrix}`, 'Первый столбец из единиц — «фиктивная» переменная для свободного члена α₀.'],
      ['Шаг 2. Перемножаем Xᵀ и X', `X^TX=${m(XtX)}`, 'В углу — число наблюдений n = 8, рядом Σx = 904 и Σx² = 106508. В Excel: =МУМНОЖ(ТРАНСП(X);X).'],
      ['Шаг 3. Обратная матрица', `(X^TX)^{-1}=${m(C, 5)}`, 'Её диагональ понадобится для стандартных ошибок. В Excel: =МОБР(…).'],
      ['Шаг 4. Xᵀ на Y', `X^TY=${m(XtY, 1)}`, 'Сверху Σy = 9,6, снизу Σxy.'],
      ['Шаг 5. Ответ', `\\hat\\alpha=(X^TX)^{-1}X^TY=${m(b, 5)}\\ \\Rightarrow\\ \\hat y=${tx(b[0][0], 4)}+${tx(b[1][0], 5)}x`, 'Ровно то же, что выдаёт «Анализ данных → Регрессия».']
    ];
    let k = 0;
    const draw = () => {
      plot.replaceChildren();
      steps.slice(0, k + 1).forEach(([t, l, note]) => {
        const box = h('div', { class: 'mstep' }, h('p', { class: 'mstep-t' }, t));
        const fm = h('div', { class: 'mstep-f' }); tex(fm, l, true); box.append(fm, h('p', { class: 'w-note' }, note)); plot.append(box);
      });
      nb.disabled = k >= steps.length - 1;
    };
    const nb = btn(ctrl, 'Следующий шаг', () => { k = Math.min(k + 1, steps.length - 1); draw(); });
    btn(ctrl, 'Сначала', () => { k = 0; draw(); }, 'btn small ghost');
    draw();
  };

  /* ===================================================== ГЛАВА 1 */
  W.cycles = host => {
    const { plot, ctrl, out } = shell(host, 'Экономические циклы: включай и выключай волны');
    const C = [['Китчина', 3.5, 0.6, 'c1'], ['Жугляра', 9, 1, 'c2'], ['Кузнеца', 20, 1.4, 'c3'], ['Кондратьева', 50, 2, 'c4']];
    const on = [true, true, false, false]; let sum = false;
    const P = new Plot(plot, { w: 640, h: 260, x: [0, 60], y: [-5, 5], pad: { l: 30, r: 12, t: 10, b: 30 } });
    P.axes({ xname: 'годы', ylabels: false, yticks: [0] });
    const draw = () => {
      P.clear();
      C.forEach(([n, T, A, cls], i) => { if (on[i] && !sum) P.fn(t => A * Math.sin(2 * Math.PI * t / T), 'curve ' + cls); });
      if (sum) P.fn(t => C.reduce((s, [n, T, A], i) => s + (on[i] ? A * Math.sin(2 * Math.PI * t / T) : 0), 0), 'curve');
    };
    C.forEach(([n, T], i) => check(ctrl, `${n} (${T} лет)`, on[i], v => { on[i] = v; draw(); }));
    check(ctrl, 'Показать сумму волн', false, v => { sum = v; draw(); });
    out.append(h('p', { class: 'w-note' }, 'Реальный ряд — это сумма многих волн плюс шум. Эконометрика учится разбирать такую сумму на части.'));
    draw();
  };

  /* ===================================================== ГЛАВА 2 */
  W.regression = (host, o = {}) => {
    const shops = o.data === 'shops';
    const xs = shops ? [73, 85, 102, 115, 122, 126, 134, 147] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const ys = shops ? [0.5, 0.7, 0.9, 1.1, 1.4, 1.4, 1.7, 1.9] : [2.2, 2.4, 4.1, 3.6, 5.4, 4.8, 6.9, 6.1, 7.8];
    const dom = shops ? { x: [60, 160], y: [0, 2.4] } : { x: [0, 10], y: [0, 10] };
    const { plot, ctrl, out } = shell(host, o.hero ? null : (o.title || 'Перетаскивай точки — прямая МНК пересчитывается сама'));
    const P = new Plot(plot, { w: 640, h: o.hero ? 360 : 380, ...dom, pad: { l: 44, r: 14, t: 12, b: 34 } });
    P.axes(shops ? { xname: 'x, чел.', yname: 'y, млн руб.' } : { xname: 'x', yname: 'y' });
    let showSq = !!o.squares, manual = false, ma0 = shops ? -0.5 : 1, ma1 = shops ? 0.015 : 0.5;
    xs.forEach((x, i) => {
      const c = P.dot(x, ys[i], 'pt', 7, P.gTop);
      P.draggable(c, (nx, ny) => { xs[i] = Math.max(dom.x[0], Math.min(dom.x[1], nx)); ys[i] = Math.max(dom.y[0], Math.min(dom.y[1], ny));
        c.setAttribute('cx', P.X(xs[i])); c.setAttribute('cy', P.Y(ys[i])); draw(); });
    });
    const draw = () => {
      P.clear(); const res = S.ols(xs, ys);
      const a0 = manual ? ma0 : res.a0, a1 = manual ? ma1 : res.a1;
      const g = Plot.el('g', {}, P.gData);
      xs.forEach((x, i) => {
        const yh = a0 + a1 * x, e = ys[i] - yh;
        if (showSq) { const side = Math.abs(P.Y(yh) - P.Y(ys[i]));
          Plot.el('rect', { x: e >= 0 ? P.X(x) : P.X(x) - side, y: Math.min(P.Y(yh), P.Y(ys[i])), width: side, height: side, class: 'sq' }, g); }
        P.line(x, ys[i], x, yh, 'resid', g);
      });
      P.fn(x => a0 + a1 * x, manual ? 'curve alt' : 'curve');
      if (manual) P.fn(x => res.a0 + res.a1 * x, 'curve ghost');
      const Q = S.sse(xs, ys, a0, a1), Qmin = res.SR, d = shops ? 4 : 2;
      const parts = [row(texSpan(`\\hat y=${tx(a0, d)}${a1 >= 0 ? '+' : ''}${tx(a1, d + (shops ? 1 : 0))}\\,x`),
        texSpan(`Q=\\sum e_j^2=${tx(Q, shops ? 4 : 2)}`), !manual ? texSpan(`R^2=${tx(res.R2)}`) : null)];
      if (manual) parts.push(row(Q <= Qmin * 1.02 ? verdict(true, 'Почти минимум! МНК даёт Q = ' + f(Qmin, shops ? 4 : 2)) :
        verdict(false, 'МНК даёт меньше: Q = ' + f(Qmin, shops ? 4 : 2) + ' (пунктир). Подкрути ползунки.')));
      out.replaceChildren(...parts);
    };
    if (!o.hero) {
      check(ctrl, 'Показать квадраты остатков', showSq, v => { showSq = v; draw(); });
      const man = h('div', { class: 'w-manual', hidden: '' });
      check(ctrl, 'Провести прямую самому', false, v => { manual = v; man.hidden = !v; draw(); });
      ctrl.append(man);
      slider(man, { label: 'α₀ (сдвиг)', min: shops ? -2 : -3, max: shops ? 1 : 6, step: shops ? 0.01 : 0.05, value: ma0, fmt: v => f(v, 2), oninput: v => { ma0 = v; draw(); } });
      slider(man, { label: 'α₁ (наклон)', min: shops ? 0 : -1, max: shops ? 0.04 : 2, step: shops ? 0.0005 : 0.01, value: ma1, fmt: v => f(v, shops ? 4 : 2), oninput: v => { ma1 = v; draw(); } });
    }
    draw();
  };

  /* ===================================================== ГЛАВА 3 */
  W.tdist = host => {
    const { plot, ctrl, out } = shell(host, 'Критерий Стьюдента: куда попала твоя статистика?');
    let k = 6, alpha = 0.05, t = 2.1;
    const P = new Plot(plot, { w: 640, h: 280, x: [-6, 6], y: [0, 0.45], pad: { l: 18, r: 18, t: 10, b: 30 } });
    const draw = () => {
      P.axes({ ylabels: false, yticks: [], xticks: [-6, -4, -2, 0, 2, 4, 6] }); P.clear();
      const c = S.tCrit(alpha, k), pdf = x => S.tPdf(x, k);
      P.area(pdf, -6, -c, 'area alt'); P.area(pdf, c, 6, 'area alt');
      P.area(pdf, -c, c, 'area');
      P.fn(pdf, 'curve');
      P.vline(t, 'ln-t'); P.text(t, 0.42, 't̃ = ' + f(t, 2), 'p-label strong', 'middle');
      P.text(c, 0.02, f(c, 2), 'p-label', 'middle'); P.text(-c, 0.02, f(-c, 2), 'p-label', 'middle');
      const p = S.tP2(t, k), sig = Math.abs(t) > c;
      out.replaceChildren(row(texSpan(`t_\\alpha(${k})=${tx(c, 3)}`), texSpan(`p=${tx(p, 4)}`)),
        row(sig ? verdict(true, '|t̃| > tα — оценка значима, принимаем H₁') : verdict(false, '|t̃| ≤ tα — оценка незначима, остаёмся с H₀')));
    };
    slider(ctrl, { label: 'Степени свободы n − 2', min: 1, max: 30, step: 1, value: k, fmt: v => String(v), oninput: v => { k = v; draw(); } });
    slider(ctrl, { label: 'Наблюдённое t̃', min: -6, max: 6, step: 0.05, value: t, oninput: v => { t = v; draw(); } });
    seg(ctrl, [[0.1, 'α = 0,1'], [0.05, 'α = 0,05'], [0.01, 'α = 0,01']], alpha, v => { alpha = v; draw(); }, 'уровень значимости');
    draw();
  };

  W.errors = host => {
    const { plot, ctrl, out } = shell(host, 'Ошибки 1-го и 2-го рода: двигай критическую точку');
    let thr = 1.65, d = 3;
    const P = new Plot(plot, { w: 640, h: 260, x: [-4, 7], y: [0, 0.46], pad: { l: 14, r: 14, t: 18, b: 28 } });
    const draw = () => {
      P.axes({ ylabels: false, yticks: [], xlabels: false }); P.clear();
      const f0 = x => S.normPdf(x), f1 = x => S.normPdf(x - d);
      P.area(f0, thr, 7, 'area alt'); P.area(f1, -4, thr, 'area beta');
      P.fn(f0, 'curve'); P.fn(f1, 'curve c3');
      P.vline(thr, 'ln-t'); P.text(0, 0.43, 'H₀ верна', 'p-label', 'middle'); P.text(d, 0.43, 'верна H₁', 'p-label', 'middle');
      P.text(thr, 0.02, 'θкр', 'p-label strong', 'middle');
      const a = 1 - S.normCdf(thr), b = S.normCdf(thr - d);
      out.replaceChildren(row(h('span', { class: 'key alt' }, 'α = ' + f(a, 3)), h('span', { class: 'key beta' }, 'β = ' + f(b, 3)), h('span', {}, 'мощность 1 − β = ' + f(1 - b, 3))),
        h('p', { class: 'w-note' }, 'Сдвинешь точку вправо — реже ошибаешься первого рода (α ↓), но чаще второго (β ↑). Обе ошибки сразу уменьшить нельзя: помогает только больше данных.'));
    };
    slider(ctrl, { label: 'Критическая точка θкр', min: -1, max: 5, step: 0.05, value: thr, oninput: v => { thr = v; draw(); } });
    slider(ctrl, { label: 'Насколько H₁ далеко от H₀', min: 1, max: 5, step: 0.1, value: d, oninput: v => { d = v; draw(); } });
    draw();
  };

  /* ===================================================== ГЛАВА 4 */
  W.linearize = host => {
    const { plot, ctrl, out } = shell(host, 'Выбери модель: слева исходные данные, справа после замены — точки выстраиваются в прямую');
    const models = {
      pow: { name: 'степенная', f: (a, b, x) => a * x ** b, A: 2, B: 0.6, tx: x => Math.log(x), ty: y => Math.log(y), back: (b0, b1) => [Math.exp(b0), b1],
        sub: '\\tilde y=\\ln y,\\ \\tilde x=\\ln x', eq: (a, b) => `y=${tx(a)}\\,x^{${tx(b)}}`, lx: 'ln x', ly: 'ln y' },
      exp: { name: 'показательная', f: (a, b, x) => a * b ** x, A: 1.5, B: 1.25, tx: x => x, ty: y => Math.log(y), back: (b0, b1) => [Math.exp(b0), Math.exp(b1)],
        sub: '\\tilde y=\\ln y,\\ \\tilde x=x', eq: (a, b) => `y=${tx(a)}\\cdot${tx(b)}^{x}`, lx: 'x', ly: 'ln y' },
      hyp: { name: 'гипербола', f: (a, b, x) => a + b / x, A: 2, B: 8, tx: x => 1 / x, ty: y => y, back: (b0, b1) => [b0, b1],
        sub: '\\tilde y=y,\\ \\tilde x=\\frac1x', eq: (a, b) => `y=${tx(a)}+\\frac{${tx(b)}}{x}`, lx: '1/x', ly: 'y' },
      log: { name: 'логарифмическая', f: (a, b, x) => a + b * Math.log(x), A: 1, B: 3, tx: x => Math.log(x), ty: y => y, back: (b0, b1) => [b0, b1],
        sub: '\\tilde y=y,\\ \\tilde x=\\ln x', eq: (a, b) => `y=${tx(a)}+${tx(b)}\\ln x`, lx: 'ln x', ly: 'y' }
    };
    const r = S.rng(11), noise = Array.from({ length: 14 }, () => S.gauss(r));
    const xs = Array.from({ length: 14 }, (_, i) => 0.6 + i * 0.65);
    const pl = h('div', { class: 'w-two' }); plot.append(pl);
    const h1 = h('div'), h2 = h('div'); pl.append(h1, h2);
    let key = 'pow';
    const draw = () => {
      h1.replaceChildren(); h2.replaceChildren();
      const M = models[key];
      const ys = xs.map((x, i) => M.f(M.A, M.B, x) * (key === 'pow' || key === 'exp' ? Math.exp(0.06 * noise[i]) : 1) + (key === 'hyp' || key === 'log' ? 0.25 * noise[i] : 0));
      const X1 = xs.map(M.tx), Y1 = ys.map(M.ty), res = S.ols(X1, Y1), [a, b] = M.back(res.a0, res.a1);
      const ymax = Math.max(...ys) * 1.1, ymin = Math.min(0, Math.min(...ys));
      const P1 = new Plot(h1, { w: 320, h: 250, x: [0, 10], y: [ymin, ymax], pad: { l: 36, r: 8, t: 10, b: 28 } });
      P1.axes({ nx: 4, ny: 4, xname: 'x', yname: 'y' });
      xs.forEach((x, i) => P1.dot(x, ys[i], 'pt', 4)); P1.fn(x => M.f(a, b, x), 'curve', 0.3, 10);
      const xr = [Math.min(...X1), Math.max(...X1)], yr = [Math.min(...Y1), Math.max(...Y1)], px = (xr[1] - xr[0]) * 0.08 || 1, py = (yr[1] - yr[0]) * 0.1 || 1;
      const P2 = new Plot(h2, { w: 320, h: 250, x: [xr[0] - px, xr[1] + px], y: [yr[0] - py, yr[1] + py], pad: { l: 36, r: 8, t: 10, b: 28 } });
      P2.axes({ nx: 4, ny: 4, xname: M.lx, yname: M.ly });
      X1.forEach((x, i) => P2.dot(x, Y1[i], 'pt alt', 4)); P2.fn(x => res.a0 + res.a1 * x, 'curve alt');
      out.replaceChildren(row(h('span', {}, 'Замена: '), texSpan(M.sub)), row(h('span', {}, 'Прямая по МНК: '), texSpan(`\\tilde y=${tx(res.a0)}${res.a1 >= 0 ? '+' : ''}${tx(res.a1)}\\tilde x`)),
        row(h('span', {}, 'Возвращаемся назад: '), texSpan(M.eq(a, b))));
    };
    seg(ctrl, Object.entries(models).map(([k, m]) => [k, m.name]), key, v => { key = v; draw(); }, 'модель');
    draw();
  };

  /* ===================================================== ГЛАВА 5 */
  W.r2 = host => {
    const { plot, ctrl, out } = shell(host, 'Добавляй шум и смотри, как падает R²');
    const r = S.rng(5), n = 20, xs = Array.from({ length: n }, (_, i) => 1 + i * 0.45), z = xs.map(() => S.gauss(r));
    const pl = h('div', { class: 'w-two wide-left' }); plot.append(pl); const a = h('div'), b = h('div'); pl.append(a, b);
    const P = new Plot(a, { w: 420, h: 260, x: [0, 10.5], y: [0, 14], pad: { l: 30, r: 8, t: 10, b: 26 } }); P.axes({ nx: 5, ny: 4 });
    const B = new Plot(b, { w: 200, h: 260, x: [0, 1], y: [0, 1], pad: { l: 8, r: 8, t: 10, b: 26 } });
    const draw = s => {
      P.clear(); B.clear(B.gGrid); B.clear();
      const ys = xs.map((x, i) => 2 + 0.9 * x + s * z[i]), res = S.ols(xs, ys);
      xs.forEach((x, i) => { P.line(x, ys[i], x, res.yhat[i], 'resid'); P.dot(x, ys[i], 'pt', 4); });
      P.fn(x => res.a0 + res.a1 * x, 'curve'); P.hline(res.my, 'ln-mean');
      const expl = res.ST - res.SR;
      B.rect(0.25, 0, 0.5, expl / res.ST, 'box good'); B.rect(0.25, expl / res.ST, 0.5, res.SR / res.ST, 'box bad');
      B.text(0.5, Math.max(0.04, expl / res.ST / 2), 'объяснено', 'p-label', 'middle'); B.text(0.5, Math.min(0.96, expl / res.ST + res.SR / res.ST / 2), 'остаток', 'p-label', 'middle');
      const F = (expl / 1) / (res.SR / (n - 2)), Fc = S.fCrit(0.05, 1, n - 2);
      out.replaceChildren(row(texSpan(`S^2=${tx(res.ST, 1)}=\\underbrace{${tx(expl, 1)}}_{\\hat S^2}+\\underbrace{${tx(res.SR, 1)}}_{S_R^2}`)),
        row(texSpan(`R^2=1-\\frac{S_R^2}{S^2}=${tx(res.R2, 3)}`), texSpan(`\\tilde F=${tx(F, 1)}`), F > Fc ? verdict(true, 'уравнение значимо (F > ' + f(Fc, 2) + ')') : verdict(false, 'уравнение незначимо (F ≤ ' + f(Fc, 2) + ')')));
    };
    slider(ctrl, { label: 'Шум (разброс точек)', min: 0, max: 6, step: 0.1, value: 1, oninput: draw });
    draw(1);
  };

  /* ===================================================== ГЛАВА 6 */
  W.vif = host => {
    const { plot, ctrl, out } = shell(host, 'Чем теснее связаны факторы x₁ и x₂, тем сильнее «раздуваются» ошибки');
    const r = S.rng(3), n = 50, a = [], b = []; for (let i = 0; i < n; i++) { a.push(S.gauss(r)); b.push(S.gauss(r)); }
    const pl = h('div', { class: 'w-two' }); plot.append(pl); const L = h('div'), R = h('div'); pl.append(L, R);
    const P = new Plot(L, { w: 320, h: 250, x: [-3, 3], y: [-3, 3], pad: { l: 26, r: 8, t: 10, b: 26 } }); P.axes({ xlabels: false, ylabels: false, xname: 'x₁', yname: 'x₂' });
    const B = new Plot(R, { w: 320, h: 250, x: [0, 3], y: [0, 10], pad: { l: 30, r: 8, t: 10, b: 26 } });
    const draw = rho => {
      P.clear(); const y = a.map((v, i) => rho * v + Math.sqrt(1 - rho * rho) * b[i]); a.forEach((v, i) => P.dot(v, y[i], 'pt', 3.5));
      const vif = 1 / (1 - rho * rho), k = Math.sqrt(vif);
      B.setDomain([0, 3], [0, Math.max(10, vif * 1.15)]); B.axes({ xticks: [], ny: 4 }); B.clear();
      B.hline(10, 'ln-crit'); B.text(2.95, 10, 'порог 10', 'p-label', 'end');
      B.rect(0.3, 0, 0.9, vif, vif > 10 ? 'box bad' : vif > 8 ? 'box meh' : 'box good'); B.text(0.75, vif, 'VIF', 'p-label strong', 'middle');
      B.rect(1.7, 0, 0.9, k, 'box'); B.text(2.15, k, '√VIF', 'p-label strong', 'middle');
      out.replaceChildren(row(texSpan(`r_{x_1x_2}=${tx(rho)}`), texSpan(`VIF=\\frac{1}{1-R_j^2}=${tx(vif, 1)}`)),
        row(verdict(vif <= 8 ? true : false, vif > 10 ? 'мультиколлинеарность!' : vif > 8 ? 'подозрительно' : 'всё спокойно'),
          h('span', {}, 'Стандартная ошибка оценки растёт в ' + f(k, 1) + ' раза')));
    };
    slider(ctrl, { label: 'Связь между x₁ и x₂', min: 0, max: 0.995, step: 0.005, value: 0.5, fmt: v => f(v, 3), oninput: draw });
    draw(0.5);
  };

  /* ===================================================== ГЛАВА 7 */
  W.residuals = host => {
    const { plot, ctrl, out } = shell(host, 'Выбери, какие данные сгенерировать, — и посмотри, что скажут тесты');
    let mode = 'ok', seed = 1;
    const draw = () => {
      plot.replaceChildren();
      const r = S.rng(seed * 97 + 13), n = 20, x = Array.from({ length: n }, (_, i) => 1 + i * 0.5), eps = []; let prev = 0;
      for (let i = 0; i < n; i++) {
        const g = S.gauss(r);
        if (mode === 'ok') eps.push(g * 0.8);
        else if (mode === 'het') eps.push(g * (0.1 + 0.25 * x[i]));
        else if (mode === 'non') eps.push(g * 0.35 + 0.35 * (x[i] - 5.75) ** 2 - 2.2);
        else { prev = 0.85 * prev + g * 0.6; eps.push(prev); }
      }
      const y = x.map((v, i) => 3 + 0.8 * v + eps[i]), res = S.ols(x, y);
      const byT = mode === 'ac', xa = byT ? x.map((_, i) => i + 1) : res.yhat;
      const lim = Math.max(...res.e.map(Math.abs)) * 1.25;
      const P = new Plot(plot, { w: 640, h: 240, x: [Math.min(...xa) - 0.5, Math.max(...xa) + 0.5], y: [-lim, lim], pad: { l: 40, r: 12, t: 10, b: 30 } });
      P.axes({ xname: byT ? 't (номер наблюдения)' : 'ŷ', yname: 'e', ny: 4 });
      if (byT) P.poly(xa.map((v, i) => [v, res.e[i]]), 'curve thin');
      xa.forEach((v, i) => P.dot(v, res.e[i], 'pt', 4.5));
      const sp = S.spearman(x, res.e.map(Math.abs)), [r05] = S.spearmanCrit(n), DW = S.dw(res.e), bnd = S.dwBounds(n, 1), dv = S.dwVerdict(DW, bnd.dL, bnd.dU), jb = S.jb(res.e);
      out.replaceChildren(
        row(h('b', {}, 'Спирмен: '), texSpan(`|r_{Xe}|=${tx(Math.abs(sp.r))}`), h('span', {}, 'крит. ' + f(r05, 2)), Math.abs(sp.r) <= r05 ? verdict(true, 'гомоскедастичность') : verdict(false, 'гетероскедастичность')),
        row(h('b', {}, 'Дарбин–Уотсон: '), texSpan(`DW=${tx(DW)}`), h('span', {}, `dL = ${f(bnd.dL)}, dU = ${f(bnd.dU)}`), verdict(dv.zone === 'ok' ? true : dv.zone === 'unk' ? null : false, dv.text)),
        row(h('b', {}, 'Жак–Бера: '), texSpan(`JB=${tx(jb.JB)},\\ p=${tx(jb.p, 3)}`), jb.p >= 0.05 ? verdict(true, 'похоже на нормальное') : verdict(false, 'не нормальное')));
    };
    seg(ctrl, [['ok', 'Всё хорошо'], ['het', 'Воронка'], ['non', 'Дуга'], ['ac', 'Волна по времени']], mode, v => { mode = v; draw(); }, 'вид данных');
    btn(ctrl, 'Другая выборка', () => { seed++; draw(); }, 'btn small ghost');
    draw();
  };

  W.dwscale = host => {
    const { plot, ctrl, out } = shell(host, 'Шкала Дарбина–Уотсона: подвигай DW');
    let DW = 1.6, n = 20, k = 1;
    const P = new Plot(plot, { w: 640, h: 120, x: [0, 4], y: [0, 1], pad: { l: 14, r: 14, t: 8, b: 28 } });
    const draw = () => {
      const { dL, dU } = S.dwBounds(n, k); P.axes({ xticks: [0, dL, dU, 2, 4 - dU, 4 - dL, 4], ylabels: false, yticks: [], fx: v => f(v, v % 1 ? 2 : 0) }); P.clear();
      P.rect(0, 0, dL, 1, 'zone bad'); P.rect(dL, 0, dU - dL, 1, 'zone meh'); P.rect(dU, 0, 4 - 2 * dU, 1, 'zone good'); P.rect(4 - dU, 0, dU - dL, 1, 'zone meh'); P.rect(4 - dL, 0, dL, 1, 'zone bad');
      P.vline(DW, 'ln-t'); knob.setAttribute('cx', P.X(DW));
      const v = S.dwVerdict(DW, dL, dU);
      out.replaceChildren(row(texSpan(`DW=${tx(DW)}`), texSpan(`\\rho\\approx1-\\frac{DW}{2}=${tx(1 - DW / 2)}`), verdict(v.zone === 'ok' ? true : v.zone === 'unk' ? null : false, v.text)));
    };
    const knob = P.dot(DW, 0.5, 'pt big', 9, P.gTop);
    const sl = slider(ctrl, { label: 'DW', min: 0, max: 4, step: 0.01, value: DW, oninput: v => { DW = v; draw(); } });
    P.draggable(knob, x => sl.set(Math.round(Math.max(0, Math.min(4, x)) * 100) / 100));
    slider(ctrl, { label: 'Число наблюдений n', min: 10, max: 30, step: 2, value: n, fmt: v => String(v), oninput: v => { n = v; draw(); } });
    seg(ctrl, [[1, 'k′ = 1'], [2, 'k′ = 2']], k, v => { k = v; draw(); }, 'число факторов');
    draw();
  };

  /* ===================================================== ГЛАВА 8 */
  W.gls = host => {
    const { plot, ctrl, out } = shell(host, 'ОМНК на пальцах: «выравниваем» разброс, а потом считаем обычным МНК');
    const r = S.rng(21), n = 24, x = Array.from({ length: n }, (_, i) => 1 + i * 0.4), y = x.map(v => 1 + 0.5 * v + S.gauss(r) * 0.18 * v);
    let after = false;
    const draw = () => {
      plot.replaceChildren();
      const X = x.map(v => [1, v]), ols = S.olsM(X, y);
      const w = x.map(v => 1 / v), Xw = X.map((rw, i) => rw.map(c => c * w[i])), yw = y.map((v, i) => v * w[i]), gls = S.olsM(Xw, yw);
      const e = after ? gls.e : ols.e, xa = after ? x : x, lim = Math.max(...e.map(Math.abs)) * 1.3;
      const P = new Plot(plot, { w: 640, h: 230, x: [0, 11], y: [-lim, lim], pad: { l: 44, r: 12, t: 10, b: 28 } });
      P.axes({ xname: 'x', yname: after ? 'ẽ' : 'e', ny: 4 });
      xa.forEach((v, i) => P.dot(v, e[i], after ? 'pt alt' : 'pt', 4.5));
      out.replaceChildren(
        row(h('b', {}, 'МНК: '), texSpan(`\\hat y=${tx(ols.b[0])}+${tx(ols.b[1], 3)}x,\\quad s_{\\hat\\alpha_1}=${tx(ols.se[1], 3)}`)),
        row(h('b', {}, 'ОМНК: '), texSpan(`\\hat y=${tx(gls.b[0])}+${tx(gls.b[1], 3)}x,\\quad s_{\\hat\\alpha_1}=${tx(gls.se[1], 3)}`)),
        h('p', { class: 'w-note' }, after ? 'После деления каждой строки на σⱼ (здесь ∝ x) остатки ровной полосой — условия МНК выполнены.' : 'У обычного МНК остатки расходятся воронкой: дисперсия не постоянна.'));
    };
    seg(ctrl, [[false, 'До преобразования'], [true, 'После (Σ^−1/2)']], after, v => { after = v; draw(); }, 'вид');
    draw();
  };

  /* ===================================================== ГЛАВА 9 */
  W.dynamics = host => {
    const { plot, ctrl, out } = shell(host, 'Показатели динамики: поменяй любое число в ряду');
    const years = [2007, 2008, 2009, 2010, 2011, 2012], y = [213.2, 242.8, 284.1, 276.6, 282.3, 290.6];
    const inputs = y.map((v, i) => { const inp = h('input', { type: 'number', step: '0.1', value: v, 'aria-label': 'уровень ' + years[i] }); inp.addEventListener('input', () => { y[i] = +inp.value || 0; draw(); }); return inp; });
    const tbl = h('div', { class: 'tbl-wrap' }); plot.append(tbl);
    const defs = [['Δy цепной', i => y[i] - y[i - 1], 1], ['Δy базисный', i => y[i] - y[0], 1], ['Tp цепной, %', i => y[i] / y[i - 1] * 100, 1],
      ['Tp базисный, %', i => y[i] / y[0] * 100, 1], ['Tпр цепной, %', i => y[i] / y[i - 1] * 100 - 100, 1], ['1% прироста', i => y[i - 1] / 100, 3]];
    const t = h('table', { class: 'tbl' });
    t.append(h('tr', {}, h('th', {}, 'Год'), ...years.map(v => h('th', {}, String(v)))));
    t.append(h('tr', {}, h('th', {}, 'yₜ'), ...inputs.map(inp => h('td', {}, inp))));
    const cells = defs.map(([name]) => { const tds = years.map(() => h('td')); t.append(h('tr', {}, h('th', {}, name), ...tds)); return tds; });
    tbl.append(t);
    const draw = () => {
      const n = y.length;
      defs.forEach(([, fn, d], k) => cells[k].forEach((td, i) => { td.textContent = i ? f(fn(i), d) : '—'; }));
      const ab = (y[n - 1] - y[0]) / (n - 1), tp = (y[n - 1] / y[0]) ** (1 / (n - 1)) * 100;
      out.replaceChildren(row(texSpan(`\\overline{\\nabla y}=\\frac{y_n-y_1}{n-1}=${tx(ab)}`), texSpan(`\\bar T_p=\\sqrt[${n - 1}]{y_n/y_1}\\cdot100\\%=${tx(tp, 1)}\\%`), texSpan(`\\bar y=${tx(S.mean(y), 1)}`)));
    };
    draw();
  };

  /* ===================================================== ГЛАВА 10 */
  W.movingavg = host => {
    const { plot, ctrl, out } = shell(host, 'Скользящая средняя: чем шире окно, тем глаже линия и тем больше теряем на краях');
    const r = S.rng(9), n = 28, y = Array.from({ length: n }, (_, i) => 20 + 0.6 * i + 4 * Math.sin(i / 2.2) + S.gauss(r) * 2.2);
    let m = 5;
    const P = new Plot(plot, { w: 640, h: 260, x: [0, n + 1], y: [Math.min(...y) - 2, Math.max(...y) + 2], pad: { l: 36, r: 12, t: 10, b: 28 } });
    P.axes({ xname: 't', ny: 4 });
    const draw = () => {
      P.clear(); P.poly(y.map((v, i) => [i + 1, v]), 'curve thin'); y.forEach((v, i) => P.dot(i + 1, v, 'pt', 3.2));
      const s = S.movingAvg(y, m); P.poly(s.map((v, i) => [i + 1, v]), 'curve alt thick');
      const lost = s.filter(v => v === null).length / 2;
      out.replaceChildren(row(texSpan(m % 2 ? `m=2p+1=${m},\\ p=${(m - 1) / 2}` : `m=${m}\\ \\text{(центрированная)}`), h('span', {}, `потеряно по ${lost} точк${lost === 1 ? 'е' : 'и'} в начале и в конце`)));
    };
    seg(ctrl, [[3, 'm = 3'], [5, 'm = 5'], [7, 'm = 7'], [4, 'm = 4 (центр.)'], [9, 'm = 9']], m, v => { m = v; draw(); }, 'окно сглаживания');
    draw();
  };

  /* ===================================================== ГЛАВА 11 */
  W.acf = host => {
    const { plot, ctrl, out } = shell(host, 'Сдвигай ряд на τ шагов: если копия «совпадает» с оригиналом — автокорреляция большая');
    const r = S.rng(4), n = 28, y = Array.from({ length: n }, (_, i) => 50 + 0.4 * i + 6 * Math.cos(2 * Math.PI * (i + 1) / 4) + S.gauss(r) * 1.6);
    let tau = 1;
    const top = h('div'), bot = h('div'); plot.append(top, bot);
    const P = new Plot(top, { w: 640, h: 200, x: [0, n + 1], y: [Math.min(...y) - 2, Math.max(...y) + 2], pad: { l: 36, r: 12, t: 10, b: 26 } }); P.axes({ xname: 't', ny: 3 });
    const maxT = 14, rs = Array.from({ length: maxT + 1 }, (_, k) => S.acf(y, k));
    const B = new Plot(bot, { w: 640, h: 180, x: [-0.6, maxT + 0.6], y: [-1, 1], pad: { l: 36, r: 12, t: 10, b: 26 } }); B.axes({ xticks: Array.from({ length: maxT + 1 }, (_, i) => i), yticks: [-1, -0.5, 0, 0.5, 1], xname: 'τ' });
    const draw = () => {
      P.clear(); P.poly(y.map((v, i) => [i + 1, v]), 'curve'); P.poly(y.slice(tau).map((v, i) => [i + 1, v]), 'curve alt dash');
      B.clear(); const tc = S.tCrit(0.05, n - tau - 2 > 0 ? n - tau - 2 : 1), m = n - tau, rc = tc / Math.sqrt(m - 2 + tc * tc);
      rs.forEach((v, k) => B.rect(k - 0.22, 0, 0.44, v, k === tau ? 'bar hl' : 'bar'));
      B.hline(rc, 'ln-crit'); B.hline(-rc, 'ln-crit');
      const rr = rs[tau], t = rr * Math.sqrt((m - 2) / (1 - rr * rr)), sig = Math.abs(t) > tc;
      out.replaceChildren(row(texSpan(`r(${tau})=${tx(rr, 3)}`), texSpan(`\\tilde t=${tx(t)}`), tau === 0 ? verdict(null, 'ряд с самим собой') : sig ? verdict(true, 'значим') : verdict(false, 'не значим')),
        h('p', { class: 'w-note' }, 'Пунктир — копия ряда, сдвинутая влево на τ. Штриховые линии на коррелограмме — граница значимости. Пики при τ = 4, 8, 12 выдают сезонность с периодом 4 (кварталы).'));
    };
    slider(ctrl, { label: 'Сдвиг τ', min: 0, max: maxT, step: 1, value: tau, fmt: v => String(v), oninput: v => { tau = v; draw(); } });
    draw();
  };

  /* ===================================================== ГЛАВА 12 */
  W.trig = host => {
    const { plot, ctrl, out } = shell(host, 'Тригонометрический тренд: добавляй гармоники, пока кривая не «сядет» на точки');
    let T = 4; const on = { 1: true, 2: false, 3: false, 4: false, 5: false, half: false };
    let P;
    const make = () => {
      const r = S.rng(T * 7), h0 = T === 4 ? 4 : 2, n = h0 * T;
      const y = Array.from({ length: n }, (_, i) => { const t = i + 1;
        return T === 4 ? 30 + 5 * Math.cos(2 * Math.PI * t / 4) + 3 * Math.sin(2 * Math.PI * t / 4) + 2 * (-1) ** t + S.gauss(r) * 0.7
          : 30 + 6 * Math.cos(2 * Math.PI * t / 12) + 2 * Math.sin(2 * Math.PI * t / 12) + 3 * Math.cos(4 * Math.PI * t / 12) + 1.5 * Math.sin(6 * Math.PI * t / 12) + S.gauss(r) * 0.8; });
      return { y, n };
    };
    let D = make();
    const draw = () => {
      plot.replaceChildren(); const { y, n } = D, ym = S.mean(y);
      P = new Plot(plot, { w: 640, h: 260, x: [0.5, n + 0.5], y: [Math.min(...y) - 3, Math.max(...y) + 3], pad: { l: 36, r: 12, t: 10, b: 26 } });
      P.axes({ xname: 't', ny: 4, nx: Math.min(n, 12) });
      const parts = [], lat = ['\\hat\\alpha_0'];
      for (let j = 1; j < T / 2; j++) if (on[j]) {
        const a = 2 / n * S.sum(y.map((v, i) => v * Math.cos(2 * Math.PI * j * (i + 1) / T))), b = 2 / n * S.sum(y.map((v, i) => v * Math.sin(2 * Math.PI * j * (i + 1) / T)));
        parts.push(t => a * Math.cos(2 * Math.PI * j * t / T) + b * Math.sin(2 * Math.PI * j * t / T)); lat.push(`[\\cos,\\sin]_{j=${j}}`);
      }
      if (on.half) { const c = 1 / n * S.sum(y.map((v, i) => v * (-1) ** (i + 1))); parts.push(t => c * Math.cos(Math.PI * t)); lat.push('(-1)^t'); }
      const fit = t => ym + parts.reduce((s, g) => s + g(t), 0);
      P.fn(fit, 'curve alt', 0.5, n + 0.5, 400);
      y.forEach((v, i) => P.dot(i + 1, v, 'pt', 4));
      const e = y.map((v, i) => v - fit(i + 1)), SR = S.sum(e.map(v => v * v)), ST = S.sum(y.map(v => (v - ym) ** 2));
      out.replaceChildren(row(texSpan('\\hat y_t=' + lat.join('+')), texSpan(`R^2=${tx(1 - SR / ST, 3)}`)));
    };
    const box = h('div', { class: 'w-row' }); ctrl.append(box);
    const buildChecks = () => {
      box.replaceChildren();
      for (let j = 1; j < T / 2; j++) check(box, `j = ${j} (период ${f(T / j, T % j ? 1 : 0)})`, on[j], v => { on[j] = v; draw(); });
      check(box, '(−1)ᵗ (период 2)', on.half, v => { on.half = v; draw(); });
    };
    seg(ctrl, [[4, 'Кварталы, T = 4'], [12, 'Месяцы, T = 12']], T, v => { T = v; D = make(); Object.keys(on).forEach(k => on[k] = k === '1'); buildChecks(); draw(); }, 'период');
    buildChecks(); draw();
  };

  /* ===================================================== ГЛАВА 13 */
  W.gaussnewton = host => {
    const { plot, ctrl, out } = shell(host, 'Нелинейный МНК: каждое нажатие — один шаг Гаусса–Ньютона');
    const r = S.rng(8), ts = Array.from({ length: 12 }, (_, i) => i + 1), ys = ts.map(t => 2 * Math.exp(0.22 * t) * (1 + 0.05 * S.gauss(r)));
    let a = 1, b = 0.05, hist = [];
    const Q = (a, b) => S.sum(ts.map((t, i) => (ys[i] - a * Math.exp(b * t)) ** 2));
    const P = new Plot(plot, { w: 640, h: 260, x: [0, 13], y: [0, Math.max(...ys) * 1.15], pad: { l: 40, r: 12, t: 10, b: 26 } }); P.axes({ xname: 't', yname: 'y', ny: 4 });
    const draw = () => {
      P.clear(); ys.forEach((v, i) => P.dot(ts[i], v, 'pt', 4.5));
      hist.forEach(([aa, bb], k) => P.fn(t => aa * Math.exp(bb * t), 'curve ghost', 0, 13));
      P.fn(t => a * Math.exp(b * t), 'curve alt', 0, 13);
      const list = h('ol', { class: 'iter' }, ...[...hist, [a, b]].map(([aa, bb]) => h('li', {}, `a = ${f(aa, 3)}, b = ${f(bb, 4)}, Q = ${f(Q(aa, bb), 2)}`)));
      list.start = 0;
      out.replaceChildren(row(texSpan(`f(t)=a\\,e^{bt}:\\quad a=${tx(a, 3)},\\ b=${tx(b, 4)}`), texSpan(`Q=${tx(Q(a, b), 2)}`)), list);
    };
    btn(ctrl, 'Сделать шаг', () => {
      const X = ts.map(t => [Math.exp(b * t), a * t * Math.exp(b * t)]), res = ts.map((t, i) => ys[i] - a * Math.exp(b * t));
      const Xt = S.T(X), d = S.mul(S.inv(S.mul(Xt, X)), S.mul(Xt, res.map(v => [v])));
      hist.push([a, b]); a += d[0][0]; b += d[1][0]; draw();
    });
    btn(ctrl, 'Начать заново', () => { a = 1; b = 0.05; hist = []; draw(); }, 'btn small ghost');
    draw();
  };

  /* ===================================================== ГЛАВА 14 */
  W.expsmooth = host => {
    const { plot, ctrl, out } = shell(host, 'Пример из лекции: ряд за 1993–2012 гг., линейная модель Брауна');
    const y = [4252, 4167, 3884, 3730, 3227, 2999, 2912, 2889, 2829, 2840, 2909, 2852, 2903, 2999, 2812, 2768, 2836, 2933, 2492, 2930];
    const n = y.length; let alpha = 0.11;
    const P = new Plot(plot, { w: 640, h: 270, x: [1992.5, 2015.5], y: [2300, 4400], pad: { l: 48, r: 12, t: 10, b: 26 } }); P.axes({ ny: 4, nx: 6, fx: v => String(v) });
    let sl;
    const draw = () => {
      const b = S.brown(y, alpha);
      P.clear(); P.poly(y.map((v, i) => [1993 + i, v]), 'curve thin'); y.forEach((v, i) => P.dot(1993 + i, v, 'pt', 3.5));
      P.poly(b.fc.map((v, i) => [1993 + i, i ? v : null]), 'curve alt');
      const fcs = [1, 2, 3].map(k => b.forecast(k));
      P.poly([[2012, y[n - 1]], ...fcs.map((v, k) => [2013 + k, v])], 'curve alt dash'); fcs.forEach((v, k) => P.dot(2013 + k, v, 'pt alt', 4.5));
      const mse = b.SSE / (n - 1);
      out.replaceChildren(row(texSpan(`\\alpha=${tx(alpha, 3)}`), texSpan(`\\overline{e^2}=\\frac{\\sum e_t^2}{${n - 1}}=${tx(mse, 0)}`), texSpan(`\\sqrt{\\overline{e^2}}=${tx(Math.sqrt(mse), 1)}`)),
        row(h('span', {}, 'Прогноз 2013–2015: ' + fcs.map(v => f(v, 1)).join('; '))));
    };
    sl = slider(ctrl, { label: 'Параметр сглаживания α', min: 0.02, max: 0.95, step: 0.005, value: alpha, fmt: v => f(v, 3), oninput: v => { alpha = v; draw(); } });
    btn(ctrl, 'Найти лучшее α', () => {
      let best = 0.02, bs = Infinity; for (let a = 0.02; a <= 0.95; a += 0.0005) { const s = S.brown(y, a).SSE; if (s < bs) { bs = s; best = a; } }
      const start = alpha, t0 = performance.now(), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const step = now => { const k = reduce ? 1 : Math.min(1, (now - t0) / 700); sl.set(start + (best - start) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    draw();
  };

  /* ===================================================== ГЛАВА 15 */
  W.dummy = host => {
    const { plot, ctrl, out } = shell(host, 'Фиктивная переменная z: β сдвигает прямую, γ меняет её наклон');
    let beta = -7, gamma = 0;
    const r = S.rng(15), xs = Array.from({ length: 10 }, (_, i) => 2 + i * 1.6), n0 = xs.map(() => S.gauss(r) * 3), n1 = xs.map(() => S.gauss(r) * 3);
    const P = new Plot(plot, { w: 640, h: 280, x: [0, 18], y: [60, 140], pad: { l: 40, r: 12, t: 10, b: 28 } }); P.axes({ xname: 'x (цена)', yname: 'y', ny: 4 });
    const draw = () => {
      P.clear(); const a0 = 126, a1 = -1.75;
      xs.forEach((x, i) => { P.dot(x, a0 + a1 * x + n0[i], 'pt', 4); P.dot(x, a0 + beta + (a1 + gamma) * x + n1[i], 'pt alt', 4); });
      P.fn(x => a0 + a1 * x, 'curve'); P.fn(x => a0 + beta + (a1 + gamma) * x, 'curve alt');
      out.replaceChildren(row(texSpan(`y=126-1{,}75x${beta >= 0 ? '+' : ''}${tx(beta, 1)}z${gamma >= 0 ? '+' : ''}${tx(gamma, 2)}xz`)),
        row(h('span', { class: 'key' }, 'z = 0: '), texSpan(`y=126-1{,}75x`), h('span', { class: 'key alt' }, 'z = 1: '), texSpan(`y=${tx(126 + beta, 1)}${a1 + gamma >= 0 ? '+' : ''}${tx(a1 + gamma, 2)}x`)));
    };
    slider(ctrl, { label: 'β (сдвиг)', min: -30, max: 30, step: 0.5, value: beta, fmt: v => f(v, 1), oninput: v => { beta = v; draw(); } });
    slider(ctrl, { label: 'γ (наклон)', min: -3, max: 3, step: 0.05, value: gamma, oninput: v => { gamma = v; draw(); } });
    draw();
  };

  window.W = W;
  window.UI = { h, tex };
})();
