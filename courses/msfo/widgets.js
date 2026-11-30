/* Интерактивные расчёты курса «МСФО» по задачам со слайдов. Подключаются к общему реестру W. */
(function () {
  const W = window.W, h = UI.h, f = S.fmt;
  const nf = d => v => (v === null || !isFinite(v)) ? '—' : v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const n0 = nf(0), n1 = nf(1), n2 = nf(2);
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
    const show = () => { o.textContent = fmt ? fmt(+inp.value) : n0(+inp.value); };
    inp.addEventListener('input', () => { show(); oninput(+inp.value); });
    show();
    parent.append(h('label', { class: 'ctrl', for: id }, h('span', { class: 'ctrl-l' }, label), inp, o));
    return inp;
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
  const verdict = (ok, text) => `<span class="verdict ${ok === true ? 'good' : ok === false ? 'bad' : 'meh'}">${text}</span>`;
  const numIn = (value, label, onin, step = 1) => { const i = h('input', { type: 'number', step, value, 'aria-label': label }); i.addEventListener('input', () => onin(+i.value || 0)); return i; };
  const tbl = (head, rows, cls = '') => `<div class="tbl-wrap"><table class="tbl ${cls}"><tr>${head.map((x, i) => `<th${i === 0 ? ' class="l"' : ''}>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((x, i) => `<td${i === 0 ? ' class="l"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</table></div>`;

  /* ---------- ОДДС косвенным методом ---------- */
  W.indirect = host => {
    const { plot, ctrl, out } = shell(host, 'ОДДС косвенным методом: от чистой прибыли к денежному потоку от операционной деятельности');
    const v = { np: 500, dep: 120, dInv: 80, dAR: 60, dAP: 40 };
    const rows = [['np', 'Чистая прибыль', 1], ['dep', '+ амортизация (расход без оттока денег)', 1], ['dAP', '+ прирост кредиторской задолженности', 1], ['dInv', '− прирост запасов', -1], ['dAR', '− прирост дебиторской задолженности', -1]];
    const t = h('table', { class: 'tbl' }, h('tr', {}, h('th', { class: 'l' }, 'Статья'), h('th', {}, 'Сумма')));
    rows.forEach(([k, label]) => t.append(h('tr', {}, h('td', { class: 'l' }, label), h('td', {}, numIn(v[k], label, x => { v[k] = x; draw(); }, 10)))));
    plot.append(h('div', { class: 'tbl-wrap' }, t));
    const draw = () => { const cf = rows.reduce((s, [k, , sg]) => s + sg * v[k], 0);
      out.innerHTML = `<p>Денежный поток от операционной деятельности = ${n0(v.np)} + ${n0(v.dep)} + ${n0(v.dAP)} − ${n0(v.dInv)} − ${n0(v.dAR)} = <b>${n0(cf)}</b></p>
        <p class="w-note">Прибыль ${cf < v.np ? 'больше' : 'меньше'} денег на ${n0(Math.abs(v.np - cf))}: часть денег «застряла» в запасах и долгах покупателей или, наоборот, пришла за счёт отсрочки платежей поставщикам.</p>`; };
    draw();
  };

  /* ---------- запасы: ФИФО и средневзвешенная ---------- */
  W.fifo = host => {
    const { plot, ctrl, out } = shell(host, 'Пылесосы за январь 2025: себестоимость продаж двумя способами (пример со слайда 9)');
    const lots = [['Остаток на 01.01', 10, 1570], ['Поступление 14.01', 70, 1600], ['Поступление 22.01', 60, 1630], ['Поступление 30.01', 140, 1700]];
    const sold = 170, rev = 405600; let m = 'fifo';
    plot.innerHTML = tbl(['Партия', 'Кол-во', 'Цена, руб.', 'Сумма'], lots.map(([a, q, p]) => [a, q, n0(p), n0(q * p)])) + '<p class="w-note">Продано за месяц 170 шт. (30 + 44 + 96), выручка 405 600 руб.</p>';
    const draw = () => {
      const total = lots.reduce((s, [, q, p]) => s + q * p, 0), qty = lots.reduce((s, [, q]) => s + q, 0);
      let cogs, steps;
      if (m === 'fifo') { let left = sold; cogs = 0; steps = [];
        for (const [a, q, p] of lots) { if (!left) break; const take = Math.min(q, left); cogs += take * p; left -= take; steps.push(`${take} × ${n0(p)}`); }
        steps = steps.join(' + ');
      } else { const avg = total / qty; cogs = avg * sold; steps = `${n0(total)} / ${qty} = ${n2(avg)} за ед.; × 170`; }
      out.innerHTML = tbl(['Показатель', 'Сумма, руб.'], [['Себестоимость продаж', `<b>${n0(cogs)}</b>`], ['Остаток запасов на 31.01', n0(total - cogs)], ['Валовая прибыль', n0(rev - cogs)]]) + `<p class="w-note">${steps}</p>`;
    };
    seg(ctrl, [['fifo', 'ФИФО'], ['avg', 'По средней себестоимости']], m, v => { m = v; draw(); }, 'Способ');
    draw();
  };

  /* ---------- справедливая стоимость: основной и наиболее благоприятный рынок ---------- */
  W.fvmarket = host => {
    const { plot, ctrl, out } = shell(host, 'Справедливая стоимость акции «Альфы» на двух рынках (пример со слайда 5)');
    const v = { pa: 20, ca: 2, pb: 19, cb: 0.5 }; let main = true;
    const t = h('table', { class: 'tbl' }, h('tr', {}, h('th', { class: 'l' }, ''), h('th', {}, 'Рынок А'), h('th', {}, 'Рынок Б')),
      h('tr', {}, h('td', { class: 'l' }, 'Цена продажи'), h('td', {}, numIn(v.pa, 'Цена А', x => { v.pa = x; draw(); }, 0.5)), h('td', {}, numIn(v.pb, 'Цена Б', x => { v.pb = x; draw(); }, 0.5))),
      h('tr', {}, h('td', { class: 'l' }, 'Затраты по сделке'), h('td', {}, numIn(v.ca, 'Затраты А', x => { v.ca = x; draw(); }, 0.5)), h('td', {}, numIn(v.cb, 'Затраты Б', x => { v.cb = x; draw(); }, 0.5))));
    plot.append(h('div', { class: 'tbl-wrap' }, t));
    const draw = () => {
      const na = v.pa - v.ca, nb = v.pb - v.cb;
      const best = nb > na ? 'Б' : 'А', fv = main ? v.pa : (nb > na ? v.pb : v.pa);
      out.innerHTML = `<p>Чистая цена: А — ${n1(na)}, Б — ${n1(nb)}. ${main ? 'Рынок А основной (на нём 70% сделок), поэтому берём <b>цену на рынке А</b>' : `Основного рынка нет, наиболее благоприятный — рынок ${best} (лучшая чистая цена), берём <b>его цену</b>`}: справедливая стоимость = <b>${n1(fv)}</b> долл.</p>
        <p class="w-note">Затраты по сделке помогают выбрать рынок, но в саму справедливую стоимость не входят: это цена «выхода».</p>`;
    };
    seg(ctrl, [[true, 'Рынок А — основной'], [false, 'Основного рынка нет']], main, x => { main = x; draw(); }, 'Ситуация');
    draw();
  };

  /* ---------- первоначальная стоимость ОС ---------- */
  W.ppe = host => {
    host.classList.add('widget');
    host.append(h('p', { class: 'w-title' }, 'Оборудование со слайда 14: отметь, что входит в первоначальную стоимость, и нажми «Проверить»'));
    const pv = 100 / 1.1 ** 10;
    const items = [['Цена 600 за вычетом возмещаемых налогов 50', 550, true], ['Проценты по кредиту до готовности (600 × 10% × 2/12)', 10, true], ['Транспортировка', 200, true], ['Монтаж', 80, true],
      ['Демонтаж и восстановление среды: 100 / 1,1¹⁰', pv, true], ['Материалы в пределах нормы (8 − 0,6)', 7.4, true], ['Оплата труда наладчиков', 6, true],
      ['Сверхнормативные материалы', 0.6, false], ['Обучение персонала', 5, false], ['Реклама при вводе', 3, false]];
    const list = h('div', { class: 'pick' }), boxes = [];
    items.forEach(([t, a]) => { const c = h('input', { type: 'checkbox' }); boxes.push(c); list.append(h('label', { class: 'chk pick-row' }, c, h('span', {}, t), h('b', {}, n1(a)))); });
    const out = h('div', { class: 'w-out' }), ctrl = h('div', { class: 'w-ctrl' });
    let months = 10;
    const check = () => {
      let sum = 0, ok = 0;
      items.forEach(([, a, inc], i) => { const on = boxes[i].checked; if (on) sum += a; const right = on === inc; if (right) ok++;
        boxes[i].parentElement.classList.toggle('good', right); boxes[i].parentElement.classList.toggle('bad', !right); });
      out.innerHTML = `<p>Верно отмечено: <b>${ok} из ${items.length}</b>. Твоя первоначальная стоимость: <b>${n2(sum)}</b> тыс. долл. Правильно: 550 + 10 + 280 + 38,55 + 13,4 = <b>891,95</b>.</p>
        <p>Амортизация за год (линейно, 10 лет, с месяца готовности): 891,95 / 10 × ${months}/12 = <b>${n2(891.95 / 10 * months / 12)}</b>.</p>
        <p class="w-note">На слайде итог 932 и амортизация 77,7, но по формуле самого слайда выходит 891,95 и 74,3. Скорее всего, опечатка в слайде.</p>`;
    };
    host.append(list, ctrl, out);
    ctrl.append(h('button', { type: 'button', class: 'btn small', onclick: check }, 'Проверить'));
    slider(ctrl, { label: 'Месяцев амортизации в году', min: 1, max: 12, step: 1, value: months, oninput: v => { months = v; if (out.innerHTML) check(); } });
  };

  /* ---------- переоценка ОС ---------- */
  W.reval = host => {
    const { plot, ctrl, out } = shell(host, 'Переоценка ОС: куда идёт дооценка и уценка (амортизацию для простоты не учитываем)');
    let v1 = 1200, v2 = 900; const cost = 1000;
    const step = (from, to, reserve, pnl) => {
      const d = to - from, lines = []; let r = reserve, p = pnl;
      if (d > 0) { const back = Math.min(d, p); if (back > 0) { lines.push(`Дт ОС ${n0(back)} — Кт Финансовый результат ${n0(back)} (сторнируем прошлую уценку)`); p -= back; }
        const rest = d - back; if (rest > 0) { lines.push(`Дт ОС ${n0(rest)} — Кт Резерв переоценки ${n0(rest)}`); r += rest; } }
      else if (d < 0) { const down = -d, use = Math.min(down, r); if (use > 0) { lines.push(`Дт Резерв переоценки ${n0(use)} — Кт ОС ${n0(use)} (гасим прошлую дооценку)`); r -= use; }
        const rest = down - use; if (rest > 0) { lines.push(`Дт Финансовый результат ${n0(rest)} — Кт ОС ${n0(rest)}`); p += rest; } }
      else lines.push('Стоимость не изменилась, проводок нет');
      return { lines, r, p };
    };
    const draw = () => {
      const a = step(cost, v1, 0, 0), b = step(v1, v2, a.r, a.p);
      plot.innerHTML = tbl(['Переоценка', 'Было → стало', 'Проводки', 'Резерв после'], [['1-я', `${n0(cost)} → ${n0(v1)}`, a.lines.join('<br>'), n0(a.r)], ['2-я', `${n0(v1)} → ${n0(v2)}`, b.lines.join('<br>'), n0(b.r)]]);
      out.innerHTML = `<p class="w-note">Правило со слайда: дооценка идёт в резерв переоценки (ПСД), но сначала сторнирует прошлую уценку через финансовый результат; уценка сначала гасит резерв от прошлой дооценки, остаток — в расходы.</p>`;
    };
    slider(ctrl, { label: '1-я переоценка: справедливая стоимость', min: 600, max: 1500, step: 50, value: v1, oninput: x => { v1 = x; draw(); } });
    slider(ctrl, { label: '2-я переоценка: справедливая стоимость', min: 600, max: 1500, step: 50, value: v2, oninput: x => { v2 = x; draw(); } });
    draw();
  };

  /* ---------- инвестиционная недвижимость: две модели ---------- */
  W.ipmodel = host => {
    const { plot, ctrl, out } = shell(host, 'Земельный участок «Альфы» (инвестиционная недвижимость): две модели учёта');
    const cost = 120; let fv23 = 160, fv24 = 80, model = 'fv';
    const draw = () => {
      let rows;
      if (model === 'fv') rows = [['31.12.2023', n0(fv23), `${fv23 - cost >= 0 ? 'Доход' : 'Расход'} от изменения справедливой стоимости: ${n0(fv23 - cost)}`], ['31.12.2024', n0(fv24), `${fv24 - fv23 >= 0 ? 'Доход' : 'Расход'} от изменения справедливой стоимости: ${n0(fv24 - fv23)}`]];
      else { const ca23 = Math.min(cost, fv23), ca24 = Math.min(cost, fv24);
        rows = [['31.12.2023', n0(ca23), ca23 < cost ? `Убыток от обесценения: ${n0(ca23 - cost)}` : 'Рост стоимости не отражается: 0'], ['31.12.2024', n0(ca24), ca24 < ca23 ? `Убыток от обесценения: ${n0(ca24 - ca23)}` : 'Изменений нет']]; }
      plot.innerHTML = tbl(['Дата', 'В ОФП, млн руб.', 'В ОПУ'], rows);
      out.innerHTML = model === 'fv' ? '<p class="w-note">Модель по справедливой стоимости: объект не амортизируется, все изменения справедливой стоимости — в прибыль или убыток.</p>'
        : '<p class="w-note">Модель по первоначальной стоимости: рост стоимости не признаётся, падение ниже балансовой — убыток от обесценения по IAS 36. Земля не амортизируется.</p>';
    };
    seg(ctrl, [['fv', 'Справедливая стоимость'], ['cost', 'Первоначальная стоимость']], model, x => { model = x; draw(); }, 'Модель');
    slider(ctrl, { label: 'Рыночная стоимость на 31.12.2023', min: 60, max: 200, step: 10, value: fv23, oninput: x => { fv23 = x; draw(); } });
    slider(ctrl, { label: 'Рыночная стоимость на 31.12.2024', min: 40, max: 200, step: 10, value: fv24, oninput: x => { fv24 = x; draw(); } });
    draw();
  };

  /* ---------- НИОКР: исследования и разработка ---------- */
  W.rnd = host => {
    const { plot, ctrl, out } = shell(host, 'Новое лекарство (слайд 27): что в расходы, что в актив');
    const monthly = 125; let res = 9, dev = 6, life = 10;
    const P = new Plot(plot, { w: 640, h: 120, x: [0, 24], y: [0, 2], pad: { l: 10, r: 10, t: 8, b: 26 } });
    const draw = () => {
      P.clear(); P.axes({ xticks: [0, 3, 6, 9, 12, 15, 18, 21, 24], yticks: [], ylabels: false, fx: v => v ? '+' + v + ' мес.' : 'фев. 2018' });
      P.rect(0, 0.5, res, 1, 'box ink'); P.rect(res, 0.5, dev, 1, 'box good');
      P.text(res / 2, 0.92, 'исследования', 'p-label inv', 'middle'); if (dev >= 3) P.text(res + dev / 2, 0.92, 'разработка', 'p-label inv', 'middle');
      const exp = monthly * res, cap = monthly * dev, cap18 = monthly * Math.max(0, Math.min(dev, 11 - res));
      const rec = res + dev, mon = ['февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря', 'января'][rec % 12], yr = 2018 + Math.floor((rec + 1) / 12);
      const am19 = rec <= 11 ? 12 : rec <= 22 ? 23 - rec : 0;
      out.innerHTML = tbl(['Показатель', 'тыс. $'], [['Расходы на исследования (ОПУ)', `(${n0(exp)})`], ['Капитализировано на стадии разработки', n0(cap)], ['из них к 31.12.2018 (капвложения)', n0(cap18)], [`НМА признан 1 ${mon} ${yr}; амортизация за 2019 (${am19} мес., срок ${life} лет)`, `(${n1(cap / life * am19 / 12)})`]])
        + '<p class="w-note">Затраты в месяц: 20 + 50 + 40 + 15 = 125. Расходы на исследования — всегда расход периода; на разработке — актив, когда выполнены все критерии IAS 38.</p>';
    };
    slider(ctrl, { label: 'Месяцев исследований', min: 3, max: 12, step: 1, value: res, oninput: x => { res = x; draw(); } });
    slider(ctrl, { label: 'Месяцев разработки', min: 1, max: 10, step: 1, value: dev, oninput: x => { dev = x; draw(); } });
    draw();
  };

  /* ---------- тест на обесценение одного актива ---------- */
  W.impair = (host, o = {}) => {
    const { plot, ctrl, out } = shell(host, o.hero ? null : 'Тест на обесценение: сначала максимум, потом минимум');
    let ca = 280, viu = 240, fv = 255;
    const P = new Plot(plot, { w: 640, h: 170, x: [0, 400], y: [0, 3], pad: { l: 12, r: 12, t: 8, b: 26 } });
    const draw = () => {
      const rec = Math.max(viu, fv), loss = Math.max(0, ca - rec);
      P.clear(); P.axes({ xticks: [0, 100, 200, 300, 400], yticks: [], ylabels: false });
      P.rect(0, 2.2, ca, 0.5, 'box ink'); P.text(ca + 6, 2.33, 'балансовая ' + n0(ca), 'p-label');
      P.rect(0, 1.3, viu, 0.5, viu >= fv ? 'box' : 'box soft'); P.text(viu + 6, 1.43, 'ценность использования ' + n0(viu), 'p-label');
      P.rect(0, 0.4, fv, 0.5, fv > viu ? 'box' : 'box soft'); P.text(fv + 6, 0.53, 'СС за вычетом затрат ' + n0(fv), 'p-label');
      P.vline(rec, 'ln-crit');
      out.innerHTML = `<p>Шаг 1: возмещаемая стоимость = max(${n0(viu)}; ${n0(fv)}) = <b>${n0(rec)}</b>. Шаг 2: min(балансовая ${n0(ca)}; возмещаемая ${n0(rec)}) = <b>${n0(Math.min(ca, rec))}</b> — это и будет в ОФП.</p>
        <p>${loss > 0 ? `${verdict(false, 'Обесценение')} Убыток ${n0(loss)} — в ОПУ: Дт Убыток от обесценения — Кт Актив.` : `${verdict(true, 'Обесценения нет')} Возмещаемая стоимость не меньше балансовой.`}</p>`;
    };
    slider(ctrl, { label: 'Балансовая стоимость', min: 100, max: 400, step: 5, value: ca, oninput: x => { ca = x; draw(); } });
    slider(ctrl, { label: 'Ценность использования', min: 50, max: 400, step: 5, value: viu, oninput: x => { viu = x; draw(); } });
    slider(ctrl, { label: 'СС за вычетом затрат на выбытие', min: 50, max: 400, step: 5, value: fv, oninput: x => { fv = x; draw(); } });
    draw();
  };

  /* ---------- ценность использования ---------- */
  W.viu = host => {
    const { plot, ctrl, out } = shell(host, 'Технология (пример 1 со слайда 9): ценность использования и убыток');
    const cf = [500, 420, 350, 200]; let r = 10, fv = 600; const ca = 1300;
    const t = h('table', { class: 'tbl' }, h('tr', {}, h('th', { class: 'l' }, 'Год'), ...cf.map((_, i) => h('th', {}, String(i + 1)))), h('tr', {}, h('td', { class: 'l' }, 'Чистый поток'), ...cf.map((c, i) => h('td', {}, numIn(c, 'Поток года ' + (i + 1), x => { cf[i] = x; draw(); }, 10)))));
    plot.append(h('div', { class: 'tbl-wrap' }, t));
    const draw = () => {
      const pv = cf.map((c, i) => c / (1 + r / 100) ** (i + 1)), viu = pv.reduce((a, b) => a + b, 0), rec = Math.max(viu, fv), loss = Math.max(0, ca - rec);
      out.innerHTML = `<p>Ценность использования = ${pv.map(n1).join(' + ')} = <b>${n1(viu)}</b>. Возмещаемая = max(${n1(viu)}; ${n0(fv)}) = <b>${n1(rec)}</b>.</p>
        <p>Балансовая стоимость 1 300 → ${loss > 0 ? `убыток от обесценения <b>${n1(loss)}</b>, в ОФП — ${n1(rec)}` : 'обесценения нет'}.</p>`;
    };
    slider(ctrl, { label: 'Ставка дисконтирования', min: 4, max: 20, step: 1, value: r, fmt: x => x + '%', oninput: x => { r = x; draw(); } });
    slider(ctrl, { label: 'Чистая цена продажи', min: 200, max: 1400, step: 50, value: fv, oninput: x => { fv = x; draw(); } });
    draw();
  };

  /* ---------- обесценение ЕГДС ---------- */
  W.cgu = host => {
    const { plot, ctrl, out } = shell(host, 'ЕГДС «4 автомобиля + лицензия»: распределение убытка (примеры 2 и 3)');
    let gw = 0, viu = 2200, floor = false;
    const draw = () => {
      const lic = 600, cars = 2400, carsAfter = cars - 600, start = gw + lic + cars, after1 = gw + lic + carsAfter;
      let rest = Math.max(0, after1 - viu), gwLoss = Math.min(gw, rest); rest -= gwLoss;
      let licLoss, carLoss;
      if (!floor) { licLoss = rest * lic / (lic + carsAfter); carLoss = rest - licLoss; }
      else { licLoss = Math.max(0, Math.min(rest * lic / (lic + carsAfter), lic - 600)); carLoss = rest - licLoss; }
      plot.innerHTML = tbl(['Актив', '1 января', 'После списания разбитой машины', 'Распределение остатка', 'После обесценения'], [
        ['Гудвил', n0(gw), n0(gw), gwLoss ? `(${n0(gwLoss)})` : '—', n0(gw - gwLoss)],
        ['Лицензия (НМА)', n0(lic), n0(lic), licLoss ? `(${n0(licLoss)})` : '—', n0(lic - licLoss)],
        ['Автомобили (ОС)', n0(cars), n0(carsAfter), carLoss ? `(${n0(carLoss)})` : '—', n0(carsAfter - carLoss)],
        ['<b>Итого</b>', n0(start), n0(after1), `(${n0(gwLoss + licLoss + carLoss)})`, `<b>${n0(after1 - gwLoss - licLoss - carLoss)}</b>`]]);
      out.innerHTML = `<p>Сначала списываем разбитую машину целиком (600), потом остаток убытка: ${gw ? 'в первую очередь на гудвил, затем ' : ''}пропорционально балансовой стоимости остальных активов.</p>
        <p class="w-note">${floor ? 'С ограничением: лицензию нельзя уценить ниже её справедливой стоимости за вычетом затрат (600), поэтому весь остаток ложится на автомобили.' : 'Так распределено на слайде. По правилу со слайда 14 актив нельзя уценить ниже СС за вычетом затрат на выбытие — включи переключатель, чтобы увидеть строгий вариант.'}</p>`;
    };
    seg(ctrl, [[0, 'Без гудвила (пример 2)'], [300, 'С гудвилом 300 (пример 3)']], gw, x => { gw = x; viu = x ? 2620 : 2200; vs.value = viu; vs.dispatchEvent(new Event('input')); }, 'Пример');
    seg(ctrl, [[false, 'Как на слайде'], [true, 'С ограничением «не ниже СС»']], floor, x => { floor = x; draw(); }, 'Ограничение');
    const vs = slider(ctrl, { label: 'Ценность использования ЕГДС', min: 1600, max: 3300, step: 20, value: viu, oninput: x => { viu = x; draw(); } });
    draw();
  };

  /* ---------- выручка: распределение цены сделки ---------- */
  W.rev15 = host => {
    const { plot, ctrl, out } = shell(host, 'Оборудование + 2 года обслуживания (пример 3): цена сделки, распределение и выручка');
    let price = 990, months = 1;
    const draw = () => {
      const eq = Math.round(price * 0.81), sv = Math.round(price * 0.19), revS = sv * months / 24, def = price - eq - revS;
      plot.innerHTML = tbl(['Обязанность', 'Цена обособленной продажи', 'Доля', 'Распределено', 'Выручка к 30.09.2024'], [['Поставка оборудования', '830', '0,81', n0(eq), n0(eq)], ['Обслуживание 24 мес.', '190', '0,19', n0(sv), `${n2(revS)} (${months}/24)`], ['<b>Итого</b>', '1 020', '1', n0(price), `<b>${n2(eq + revS)}</b>`]]);
      out.innerHTML = `<p>Отложенная выручка (обязательство по договору) = ${n0(price)} − ${n0(eq)} − ${n2(revS)} = <b>${n2(def)}</b>.</p>
        <p class="w-note">Переменное возмещение включают в цену в наиболее вероятной сумме. Доли на слайде округлены до 0,81 и 0,19.</p>`;
    };
    seg(ctrl, [[970, 'Оплата до 31.12 (970)'], [980, 'До 15.01 (980)'], [990, 'До 15.02 (990) — наиболее вероятно']], price, x => { price = x; draw(); }, 'Цена сделки');
    slider(ctrl, { label: 'Месяцев обслуживания к отчётной дате', min: 0, max: 24, step: 1, value: months, oninput: x => { months = x; draw(); } });
    draw();
  };

  /* ---------- аренда: график обязательства ---------- */
  W.lease = (host, o = {}) => {
    const { plot, ctrl, out } = shell(host, 'График обязательства по аренде у арендатора');
    const presets = { a: { L: 6200, pay: 1510, r: 10.94, n: 5, start: true, y0: 2023, name: 'Задача 1.1: 6 200, платёж 1 510 в начале года, 10,94%' },
      b: { L: 500, pay: 121.613, r: 12, n: 6, start: false, y0: 2022, name: 'Пример со слайда: 500, платёж 121,613 в конце года, 12%' } };
    let p = Object.assign({}, presets[o.preset || 'a']);
    const draw = () => {
      let bal = p.L; const rows = [];
      for (let t = 0; t < p.n; t++) {
        const open = bal;
        if (p.start) { const pay = Math.min(p.pay, bal), base = bal - pay, int = base * p.r / 100; bal = base + int; rows.push([p.y0 + t, n0(open), n0(pay), n0(int), n0(Math.max(0, bal))]); }
        else { const int = bal * p.r / 100, pay = Math.min(p.pay, bal + int); bal = bal + int - pay; rows.push([p.y0 + t, n1(open), n1(int), n1(pay), n1(Math.max(0, bal))]); }
      }
      plot.innerHTML = p.start
        ? tbl(['Год', 'Обязательство на 1.01', 'Платёж 1.01', 'Проценты = (обяз. − платёж) × ставка', 'Обязательство на 31.12'], rows)
        : tbl(['Год', 'Остаток на начало', 'Проценты = остаток × ставка', 'Платёж 31.12', 'Остаток на конец'], rows);
      const first = p.start ? (p.L - p.pay) * p.r / 100 : p.L * p.r / 100;
      out.innerHTML = `<p>Проводки первого года: Дт ППА — Кт Обязательство по аренде ${n0(p.L)}; уплата: Дт Обязательство по аренде ${n0(p.pay - first)} + Дт Финансовые расходы ${n0(first)} — Кт Расчётный счёт ${n0(p.pay)}.</p>
        <p class="w-note">${p.start ? 'Платёж в начале года: проценты начисляют на остаток после платежа. Так принято в задачах курса (в шаблоне тетради формула гр. 4 без вычета платежа — ошибка).' : 'Платёж в конце года: проценты начисляют на весь остаток на начало года.'}</p>`;
    };
    seg(ctrl, Object.entries(presets).map(([k, x]) => [k, x.name]), o.preset || 'a', k => { p = Object.assign({}, presets[k]); draw(); }, 'Пример');
    draw();
  };
})();
