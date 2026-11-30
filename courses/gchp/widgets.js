/* Интерактивные рисунки курса «ГЧП». Подключаются к общему реестру W. */
(function () {
  const W = window.W, h = UI.h, f = S.fmt;
  const n0 = v => f(v, 0), n1 = v => f(v, 1);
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
    return { input: inp, set: v => { inp.value = v; show(); } };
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
  const mln = v => n0(v) + ' млн';

  /* ---------- МГД: кто покрывает недобор ---------- */
  W.mgd = (host, o = {}) => {
    const { plot, ctrl, out } = shell(host, o.hero ? null : 'МГД: подвигай фактическую выручку платной дороги и уровень гарантии');
    const plan = 100; let g = 80, fact = 60;
    const P = new Plot(plot, { w: 640, h: o.hero ? 330 : 300, x: [0, 10], y: [0, 160], pad: { l: 46, r: 10, t: 12, b: 26 } });
    const draw = () => {
      P.clear(); P.axes({ xticks: [], yticks: [0, 40, 80, 120], xlabels: false, yname: 'млн руб. в год' });
      const covered = Math.max(fact, g), comp = Math.max(0, g - fact), loss = Math.max(0, plan - covered);
      P.rect(1, 0, 3, Math.min(fact, 160), 'box');
      if (comp > 0) P.rect(1, fact, 3, comp, 'box good');
      if (loss > 0) P.rect(1, covered, 3, loss, 'box bad').setAttribute('fill-opacity', '.28');
      P.hline(plan, 'ln-t'); P.hline(g, 'ln-crit');
      P.text(9.9, plan + 4, `План: ${plan}`, 'p-label strong', 'end');
      P.text(9.9, g - 9, `МГД: ${g}`, 'p-label', 'end');
      const lab = (y0, y1, s, cls = 'p-label') => { if (y1 - y0 >= 7) P.text(4.4, (y0 + y1) / 2 - 3, s, cls); };
      lab(0, Math.min(fact, 160), `платят пользователи: ${n0(fact)}`);
      lab(fact, fact + comp, `доплачивает государство: ${n0(comp)}`);
      lab(covered, plan, `недобор, который несёт частный партнёр: ${n0(loss)}`);
      let msg;
      if (fact >= plan) msg = `Выручка ${mln(fact)} не ниже плана, гарантия не нужна. Делить ли доход сверх плана, решает конкретное соглашение: это не обязательная часть МГД.`;
      else if (fact >= g) msg = `Выручка ${mln(fact)} выше гарантии ${mln(g)}, поэтому государство ничего не доплачивает. Недобор ${mln(plan - fact)} против плана несёт частный партнёр.`;
      else msg = `Пользователи заплатили ${mln(fact)}. Государство доплачивает <b>${mln(comp)}</b> до уровня МГД. Ещё <b>${mln(loss)}</b> недобора против плана несёт частный партнёр: риск спроса <b>разделён</b>.`;
      out.innerHTML = `<p class="w-note" style="font-size:15px;color:var(--ink)">${msg}</p>`;
    };
    slider(ctrl, { label: 'Фактическая выручка', min: 0, max: 150, step: 5, value: fact, fmt: mln, oninput: v => { fact = v; draw(); } });
    slider(ctrl, { label: 'Уровень МГД', min: 0, max: 100, step: 5, value: g, fmt: mln, oninput: v => { g = v; draw(); } });
    draw();
  };

  /* ---------- три механизма платежей и риск спроса ---------- */
  W.paymech = host => {
    const { plot, ctrl, out } = shell(host, 'Доход частного партнёра при разном спросе (план — 100, МГД — 80)');
    let d = 70;
    const P = new Plot(plot, { w: 640, h: 300, x: [0, 150], y: [0, 160], pad: { l: 46, r: 14, t: 12, b: 36 } });
    const M = [['Прямой сбор платы', x => x, 'curve c4'], ['МГД', x => Math.max(x, 80), 'curve c2 dash'], ['Плата за доступность', () => 100, 'curve c1']];
    const draw = () => {
      P.clear(); P.axes({ xticks: [0, 25, 50, 75, 100, 125, 150], yticks: [0, 40, 80, 120, 160], fx: v => v + '%', xname: 'спрос, % от прогноза', yname: 'доход, млн' });
      M.forEach(([, fn, cls]) => P.fn(fn, cls, 0, 150));
      P.vline(d, 'ln-v');
      M.forEach(([, fn]) => P.dot(d, fn(d), 'pt big', 4.5));
      P.text(148, 150, 'прямой сбор', 'p-label', 'end'); P.text(4, 86, 'МГД', 'p-label'); P.text(148, 104, 'плата за доступность', 'p-label', 'end');
      out.innerHTML = `<table class="tbl"><tr><th class="l">Механизм</th><th>Доход при спросе ${d}%</th><th class="l">Риск спроса несёт</th></tr>
        <tr><td class="l">Прямой сбор платы</td><td>${mln(d)}</td><td class="l">в основном частный партнёр</td></tr>
        <tr><td class="l">МГД</td><td>${mln(Math.max(d, 80))}</td><td class="l">стороны делят: ниже 80 — государство</td></tr>
        <tr><td class="l">Плата за доступность</td><td>${mln(100)}</td><td class="l">в основном публичная сторона</td></tr></table>`;
    };
    slider(ctrl, { label: 'Спрос', min: 0, max: 150, step: 5, value: d, fmt: v => v + '%', oninput: v => { d = v; draw(); } });
    draw();
  };

  /* ---------- госзакупка и ГЧП: когда платит бюджет ---------- */
  W.budget = host => {
    const { plot, ctrl, out } = shell(host, 'Платежи бюджета по годам: школа за 1 000 млн, эксплуатация 40 млн в год, срок 15 лет');
    let r = 10, eff = 15;
    const P = new Plot(plot, { w: 640, h: 300, x: [0.3, 15.7], y: [0, 450], pad: { l: 46, r: 10, t: 12, b: 34 } });
    const draw = () => {
      const capex = [300, 400, 300], opex = 40, n = 12, k = r / 100, A = 1000 * k / (1 - (1 + k) ** -n);
      const gov = [], ppp = [];
      for (let t = 1; t <= 15; t++) { gov.push(t <= 3 ? capex[t - 1] : opex); ppp.push(t <= 3 ? 0 : A + opex * (1 - eff / 100)); }
      P.clear(); P.axes({ xticks: [1, 3, 5, 7, 9, 11, 13, 15], yticks: [0, 100, 200, 300, 400], xname: 'год', yname: 'млн руб.' });
      gov.forEach((v, i) => P.rect(i + 1 - 0.38, 0, 0.36, v, 'box ink'));
      ppp.forEach((v, i) => P.rect(i + 1 + 0.02, 0, 0.36, v, 'box'));
      P.text(15.6, 425, 'серые — госзакупка, синие — ГЧП', 'p-label', 'end');
      const sg = gov.reduce((a, b) => a + b, 0), sp = ppp.reduce((a, b) => a + b, 0);
      out.innerHTML = `<div class="w-row"><span>Госзакупка: пик <b>${mln(400)}</b> в год, всего ${mln(sg)}</span><span>ГЧП: пик <b>${mln(ppp[3])}</b> в год, всего ${mln(sp)}</span></div>
        <p class="w-note">При ГЧП бюджет не платит на стройке, а потом платит частями весь срок. В сумме выходит больше на ${mln(sp - sg)}: так стоит частное финансирование, его частично отбивает экономия на эксплуатации.</p>`;
    };
    slider(ctrl, { label: 'Ставка частного финансирования', min: 4, max: 20, step: 1, value: r, fmt: v => v + '%', oninput: v => { r = v; draw(); } });
    slider(ctrl, { label: 'Экономия на эксплуатации у частника', min: 0, max: 40, step: 5, value: eff, fmt: v => v + '%', oninput: v => { eff = v; draw(); } });
    draw();
  };

  /* ---------- 224-ФЗ: чьим будет объект ---------- */
  W.ownership = host => {
    const { plot, ctrl, out } = shell(host, 'СГЧП: когда объект обязательно передают публичному партнёру');
    let pubFin = 300, pubProp = 100, privFin = 700, privPay = 0;
    const P = new Plot(plot, { w: 640, h: 170, x: [0, 1400], y: [0, 3], pad: { l: 12, r: 12, t: 8, b: 26 } });
    const draw = () => {
      const pub = pubFin + pubProp, prv = privFin + privPay;
      P.clear(); P.axes({ xticks: [0, 200, 400, 600, 800, 1000, 1200, 1400], yticks: [], ylabels: false });
      P.rect(0, 1.9, pubFin, 0.7, 'box ink'); P.rect(pubFin, 1.9, pubProp, 0.7, 'box ink').setAttribute('fill-opacity', '.3');
      P.rect(0, 0.6, privFin, 0.7, 'box'); P.rect(privFin, 0.6, privPay, 0.7, 'box soft');
      P.text(pub + 12, 2.12, `публичная составляющая: ${n0(pub)}`, 'p-label'); P.text(prv + 12, 0.82, `частная составляющая: ${n0(prv)}`, 'p-label');
      out.innerHTML = pub > prv
        ? `<p>${verdict(false, 'Передача обязательна')} Публичная составляющая больше частной, поэтому в соглашение обязательно включают обязанность частного партнёра передать объект в публичную собственность не позднее прекращения соглашения.</p>`
        : `<p>${verdict(true, 'Объект может остаться у частного партнёра')} Частная составляющая не меньше публичной: обязательной передачи нет, право собственности частного партнёра может сохраниться и после окончания соглашения.</p>`;
    };
    slider(ctrl, { label: 'Финансирование публичного партнёра', min: 0, max: 1000, step: 50, value: pubFin, oninput: v => { pubFin = v; draw(); } });
    slider(ctrl, { label: 'Стоимость переданного имущества и прав', min: 0, max: 400, step: 50, value: pubProp, oninput: v => { pubProp = v; draw(); } });
    slider(ctrl, { label: 'Финансирование частного партнёра', min: 0, max: 1000, step: 50, value: privFin, oninput: v => { privFin = v; draw(); } });
    slider(ctrl, { label: 'Плата частного партнёра', min: 0, max: 300, step: 50, value: privPay, oninput: v => { privPay = v; draw(); } });
    draw();
  };

  /* ---------- два ограничения финансового участия концедента ---------- */
  W.grant = host => {
    host.classList.add('widget');
    host.append(h('p', { class: 'w-title' }, 'Проверка двух ограничений финансового участия концедента (ст. 10.1 115-ФЗ)'));
    const F = [['cre', 'Создание / реконструкция'], ['ops', 'Эксплуатация и обслуживание'], ['int', 'Проценты и допустимые затраты'], ['gr', 'Капитальный грант'], ['pay', 'Плата концедента'], ['mgd', 'МГД']];
    const presets = { base: { cre: 1000, ops: 400, int: 100, gr: 700, pay: 650, mgd: 0 }, a: { cre: 1000, ops: 600, int: 100, gr: 700, pay: 850, mgd: 0 }, b: { cre: 1000, ops: 400, int: 100, gr: 700, pay: 850, mgd: 0 } };
    const v = Object.assign({}, presets.base), inputs = {};
    const tbl = h('table', { class: 'tbl' }, h('tr', {}, h('th', { class: 'l' }, 'Показатель'), h('th', {}, 'млн руб.')));
    F.forEach(([k, label], i) => { const inp = h('input', { type: 'number', min: 0, step: 50, value: v[k], 'aria-label': label });
      inp.addEventListener('input', () => { v[k] = +inp.value || 0; draw(); }); inputs[k] = inp;
      tbl.append(h('tr', {}, h('td', { class: 'l', html: (i === 3 ? '<b>Участие концедента:</b> ' : i === 0 ? '<b>Расходы:</b> ' : '') + label }), h('td', {}, inp))); });
    const ctrl = h('div', { class: 'w-ctrl' }), out = h('div', { class: 'w-out' });
    seg(ctrl, [['base', 'Пример из лекции'], ['a', 'Случай А'], ['b', 'Случай Б']], 'base', k => { Object.assign(v, presets[k]); F.forEach(([x]) => inputs[x].value = v[x]); draw(); }, 'Пример');
    host.append(h('div', { class: 'tbl-wrap' }, tbl), ctrl, out);
    const draw = () => {
      const lim = 0.8 * v.cre, total = v.cre + v.ops + v.int, part = v.gr + v.pay + v.mgd;
      const ok1 = v.gr <= lim, ok2 = part < total;
      out.innerHTML = `<p>Проверка 1. Грант ${n0(v.gr)} ${ok1 ? '≤' : '>'} 80% × ${n0(v.cre)} = ${n0(lim)} ${verdict(ok1, ok1 ? 'допустимо' : 'нарушено')}</p>
        <p>Проверка 2. Грант + плата + МГД = ${n0(part)} ${ok2 ? '<' : '≥'} учитываемых расходов ${n0(total)} ${verdict(ok2, ok2 ? 'допустимо' : 'нарушено')}</p>`;
    };
    draw();
  };

  /* ---------- сроки запуска проекта по частной инициативе ---------- */
  W.chki = (host, o = {}) => {
    const { plot, ctrl, out } = shell(host, 'Сколько займёт запуск проекта по частной инициативе: верхние сроки по закону');
    let law = o.law || '115', other = false, alt = false;
    const wd = d => Math.round(d * 7 / 5);
    const steps = () => {
      if (law === '115') {
        const s = [['Получивший орган передаёт предложение в уполномоченный орган', '≤ 10 раб. дней', wd(10)], ['Уполномоченный орган рассматривает предложение', '≤ 30 календ. дней', 30]];
        if (alt) s.push(['Переговоры, доработка и повторное рассмотрение (переговоры — без жёсткого срока)', '≤ 10 раб. дней', wd(10)]);
        s.push(['Публикация на torgi.gov.ru', '≤ 10 дней', 10], ['Приём заявлений о готовности от других инвесторов', '45 дней', 45], ['Проверка заявлений уполномоченным органом', '≤ 10 раб. дней', wd(10)]);
        if (!other) s.push(['Решение о заключении КС с инициатором', '≤ 30 календ. дней', 30], ['Подписание КС', '≤ 1 мес.', 30]);
        else s.push(['Решение о заключении КС на конкурсной основе', '≤ 45 раб. дней', wd(45)], ['Конкурс (обычно 5 месяцев и больше)', '≈ 5 мес.', 150]);
        return s;
      }
      const s = [['Публичный партнёр рассматривает предложение (с гарантией ≥ 5%)', '≤ 90 дней', 90], ['Направление в уполномоченный орган', '≤ 10 дней', 10],
        ['Оценка эффективности и сравнительного преимущества (ВЭБ.РФ — 30 дней внутри, если больше 3 млрд)', '≤ 90 дней', 90], ['Заключение направляется публичному партнёру', '≤ 5 дней', 5],
        ['Решение о реализации проекта', '≤ 30 дней', 30], ['Публикация решения', '≤ 10 дней', 10], ['Приём заявлений от других инвесторов', '45 дней', 45]];
      if (!other) s.push(['Решение о заключении соглашения с инициатором', '≤ 30 календ. дней', 30], ['Подписание', '≤ 1 мес.', 30]);
      else s.push(['Конкурс после окончания 45-дневного срока', '≤ 180 дней', 180]);
      return s;
    };
    const draw = () => {
      const s = steps(), total = s.reduce((a, x) => a + x[2], 0), max = 180;
      plot.innerHTML = `<ol class="tl">${s.map(([t, d, days]) => `<li><span class="tl-t">${t}</span><span class="tl-d">${d}</span><span class="tl-bar"><i style="width:${Math.max(2, days / max * 100)}%"></i></span></li>`).join('')}</ol>`;
      out.innerHTML = `<p>Итого до подписания в худшем случае: около <b>${n0(total)} дней</b>, это примерно ${n1(total / 30.4)} мес. ${other ? 'Появился другой инвестор, поэтому проект уходит на конкурс.' : 'Других заявителей нет, соглашение заключают с инициатором без конкурса.'}</p>
        <p class="w-note">Рабочие дни пересчитаны в календарные (×7/5), чтобы сложить сроки.</p>`;
    };
    seg(ctrl, [['115', 'Концессия, 115-ФЗ'], ['224', 'СГЧП, 224-ФЗ']], law, v => { law = v; altBox.hidden = law !== '115'; draw(); }, 'Закон');
    seg(ctrl, [[false, 'Других заявителей нет'], [true, 'Есть другой заявитель']], other, v => { other = v; draw(); }, 'Другие заявители');
    const altBox = h('span'); ctrl.append(altBox);
    seg(altBox, [[false, 'Решение: «возможно»'], [true, '«На иных условиях»']], alt, v => { alt = v; draw(); }, 'Решение уполномоченного органа');
    altBox.hidden = law !== '115';
    draw();
  };

  /* ---------- энергосервис: расходы заказчика ---------- */
  W.esco = host => {
    const { plot, ctrl, out } = shell(host, 'Энергосервис: расходы заказчика на энергию до, во время и после контракта');
    let s = 30, p = 80, n = 5;
    const P = new Plot(plot, { w: 640, h: 280, x: [-0.6, 12.6], y: [0, 120], pad: { l: 40, r: 10, t: 12, b: 34 } });
    const draw = () => {
      P.clear(); P.axes({ xticks: [0, 2, 4, 6, 8, 10, 12], yticks: [0, 20, 40, 60, 80, 100, 120], xname: 'год', yname: 'расходы, %' });
      const esco = s * p / 100;
      for (let t = 0; t <= 12; t++) {
        if (t === 0) { P.rect(t - 0.35, 0, 0.7, 100, 'box ink'); continue; }
        P.rect(t - 0.35, 0, 0.7, 100 - s, 'box ink');
        if (t <= n) P.rect(t - 0.35, 100 - s, 0.7, esco, 'box');
      }
      P.hline(100, 'ln-v'); P.text(0.5, 108, 'до', 'p-label'); P.text((1 + n) / 2, 108, 'контракт', 'p-label', 'middle'); if (n < 12) P.text((n + 13) / 2, 108, 'после', 'p-label', 'middle');
      out.innerHTML = `<p>Во время контракта заказчик платит за энергию ${n0(100 - s)} и энергосервисной компании ${n1(esco)}: всего ${n1(100 - s + esco)} вместо 100, экономия ${n1(s - esco)} в год. После контракта вся экономия (${n0(s)}) остаётся у заказчика.</p>
        <p class="w-note">Серые столбики — оплата энергии, синие — оплата энергосервисной компании из достигнутой экономии.</p>`;
    };
    slider(ctrl, { label: 'Экономия энергии', min: 5, max: 50, step: 5, value: s, fmt: v => v + '%', oninput: v => { s = v; draw(); } });
    slider(ctrl, { label: 'Доля экономии в оплату ЭСКО', min: 50, max: 100, step: 5, value: p, fmt: v => v + '%', oninput: v => { p = v; draw(); } });
    slider(ctrl, { label: 'Срок контракта', min: 2, max: 10, step: 1, value: n, fmt: v => v + ' лет', oninput: v => { n = v; draw(); } });
    draw();
  };

  /* ---------- DSCR ---------- */
  W.dscr = host => {
    const { plot, ctrl, out } = shell(host, 'DSCR: хватает ли проекту денег, чтобы обслуживать долг');
    let rev = 450, cost = 270, ds = 150;
    const P = new Plot(plot, { w: 640, h: 130, x: [0, 3.2], y: [0, 2], pad: { l: 14, r: 14, t: 10, b: 28 } });
    const draw = () => {
      const cf = rev - cost, d = cf / ds;
      P.clear(); P.axes({ xticks: [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3], yticks: [], ylabels: false, fx: v => f(v, v % 0.5 ? 2 : 1) });
      P.rect(0, 0.5, 1, 1, 'zone bad'); P.rect(1, 0.5, 0.25, 1, 'zone meh'); P.rect(1.25, 0.5, 0.75, 1, 'zone good'); P.rect(2.5, 0.5, 0.7, 1, 'zone good').setAttribute('fill-opacity', '.4');
      P.text(0.5, 1.6, 'денег на долг нет', 'p-label', 'middle'); P.text(1.62, 1.6, 'нормативное значение', 'p-label', 'middle'); P.text(2.85, 1.6, 'можно больше кредита', 'p-label', 'middle');
      const x = Math.max(0, Math.min(3.15, d)); P.line(x, 0.35, x, 1.65, 'ln-t'); P.dot(x, 1, 'pt big', 6);
      let say = d < 1 ? 'Меньше 1: денежного потока не хватает, чтобы заплатить проценты и вернуть долг в этом периоде.' : d < 1.25 ? 'Больше 1: заёмщику хватает средств на погашение долга, но запас ниже нормативного диапазона 1,25–2.' : d <= 2 ? 'В нормативном диапазоне 1,25–2: положительный результат для банка.' : d > 2.5 ? 'Больше 2,5: заёмщик может взять более крупный кредит.' : 'Больше 2: запас прочности выше нормативного диапазона.';
      out.innerHTML = `<p>Денежный поток для обслуживания долга: ${n0(rev)} − ${n0(cost)} = <b>${n0(cf)}</b> млн. DSCR = ${n0(cf)} / ${n0(ds)} = <b>${f(d, 2)}</b>. ${say}</p>`;
    };
    slider(ctrl, { label: 'Выручка за период', min: 100, max: 800, step: 10, value: rev, fmt: mln, oninput: v => { rev = v; draw(); } });
    slider(ctrl, { label: 'Затраты за период', min: 0, max: 600, step: 10, value: cost, fmt: mln, oninput: v => { cost = v; draw(); } });
    slider(ctrl, { label: 'Обслуживание долга', min: 20, max: 400, step: 10, value: ds, fmt: mln, oninput: v => { ds = v; draw(); } });
    draw();
  };

  /* ---------- NPV, IRR, DPP и временная схема возврата ---------- */
  W.npv = host => {
    const { plot, ctrl, out } = shell(host, 'Денежные потоки проекта и дисконтированный накопленный итог');
    let r = 10, prof = 'late';
    const flows = () => prof === 'late' ? [-30, -30, 4, 4, 4, 4, 4, 4, 4, 4, 4, 40, 40] : [-30, -30, ...Array(11).fill(116 / 11)];
    const P = new Plot(plot, { w: 640, h: 300, x: [0.3, 13.7], y: [-70, 70], pad: { l: 42, r: 10, t: 12, b: 34 } });
    const npvAt = (cf, k) => cf.reduce((s, c, i) => s + c / (1 + k) ** (i + 1), 0);
    const irr = cf => { let lo = -0.9, hi = 1; if (npvAt(cf, lo) * npvAt(cf, hi) > 0) return null; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; npvAt(cf, m) > 0 ? lo = m : hi = m; } return (lo + hi) / 2; };
    const draw = () => {
      const cf = flows(), k = r / 100; let acc = 0; const cum = [], cumD = [];
      cf.forEach((c, i) => { acc += c / (1 + k) ** (i + 1); cumD.push([i + 1, acc]); });
      P.clear(); P.axes({ xticks: [1, 3, 5, 7, 9, 11, 13], yticks: [-60, -40, -20, 0, 20, 40], xname: 'год', yname: 'млн' });
      cf.forEach((c, i) => P.rect(i + 1 - 0.3, Math.min(0, c), 0.6, Math.abs(c), c < 0 ? 'box bad' : 'box'));
      P.poly(cumD, 'curve c1 thick'); cumD.forEach(([x, y]) => P.dot(x, y, 'pt', 3));
      const npv = acc, ir = irr(cf), dpp = cumD.find(([, y]) => y >= 0);
      out.innerHTML = `<div class="w-row"><span>NPV при ставке ${r}%: <b>${f(npv, 1)}</b> млн</span><span>IRR: <b>${ir === null ? '—' : f(ir * 100, 1) + '%'}</b></span><span>DPP: <b>${dpp ? dpp[0] + '-й год' : 'не окупается за 13 лет'}</b></span></div>
        <p class="w-note">Столбики — поток года, жёлтая линия — накопленный дисконтированный поток. Сумма потоков в обоих вариантах одинакова (56 млн), разница только во времени поступлений.</p>`;
    };
    seg(ctrl, [['late', 'Возврат в конце (риск выше)'], ['even', 'Равномерный возврат']], prof, v => { prof = v; draw(); }, 'Профиль потока');
    slider(ctrl, { label: 'Ставка дисконтирования', min: 0, max: 20, step: 1, value: r, fmt: v => v + '%', oninput: v => { r = v; draw(); } });
    draw();
  };

  /* ---------- кто несёт риск: упражнение ---------- */
  W.risk = host => {
    host.classList.add('widget');
    host.append(h('p', { class: 'w-title' }, 'Распредели риски концессии так, как в типовой матрице из лекции, и нажми «Проверить»'));
    const C = 'Концедент', K = 'Концессионер', B = 'Обе стороны';
    const R = [['Оспаривание результатов конкурса', C, 'Законность конкурса — зона государства: смягчается чётким управлением с его стороны.'],
      ['Подготовка земельного участка', C, 'Изъять землю и освободить её от прав третьих лиц может только публичная сторона.'],
      ['Получение разрешений и согласий', K, 'Концессионер проводит юридическую проверку на подготовительном этапе.'],
      ['Достижение финансового закрытия', K, 'Привлечь кредит — задача частной стороны: нужен продуманный финансовый план.'],
      ['Качество проектирования и строительства', K, 'Концессионер выбирает проектировщиков и подрядчиков и отвечает за результат.'],
      ['Недостижение планируемой выручки', B, 'В таблице риск отнесён к обеим сторонам: помогают маркетинговый анализ и механизмы корректировки платы.'],
      ['Строительство конкурирующих объектов', C, 'Решения о новых дорогах или мостах принимает государство.'],
      ['Достаточность государственных субсидий', C, 'Наличие бюджетных денег надо прояснить до заключения КС.'],
      ['Рефинансирование', K, 'Условия нового долга — забота концессионера: финансовый план и анализ рынка.'],
      ['Форс-мажор', B, 'Несут обе стороны: нужны положения о форс-мажоре, компенсациях и освобождении от ответственности.']];
    const pick = {}, rows = [];
    const list = h('div', { class: 'risk-list' });
    R.forEach(([name], i) => { const res = h('span', { class: 'risk-res' }); const line = h('div', { class: 'risk-row' }, h('span', { class: 'risk-n' }, name));
      seg(line, [[C, 'Концедент'], [K, 'Концессионер'], [B, 'Обе']], null, v => { pick[i] = v; res.innerHTML = ''; line.classList.remove('ok', 'no'); }, name);
      line.append(res); rows.push([line, res]); list.append(line); });
    const out = h('div', { class: 'w-out' });
    const btn = h('button', { type: 'button', class: 'btn small', onclick: () => {
      let good = 0;
      R.forEach(([, right, why], i) => { const [line, res] = rows[i], ok = pick[i] === right; if (ok) good++;
        line.classList.toggle('ok', ok); line.classList.toggle('no', !ok);
        res.innerHTML = ok ? `<b class="ok-t">Верно.</b> ${why}` : `<b class="no-t">${pick[i] ? 'Нет' : 'Не выбрано'}: ${right.toLowerCase()}.</b> ${why}`; });
      out.innerHTML = `<p>Совпало с матрицей лекции: <b>${good} из ${R.length}</b>. Общий принцип: риск несёт та сторона, которая лучше и дешевле им управляет.</p>`;
    } }, 'Проверить');
    host.append(list, h('div', { class: 'w-ctrl' }, btn), out);
  };

  /* ---------- компенсация при досрочном расторжении ---------- */
  W.termination = host => {
    const { plot, ctrl, out } = shell(host, 'Что получает частная сторона при досрочном расторжении в зависимости от причины');
    let cause = 'pub'; const v = { debt: 600, int: 60, eq: 300, ret: 120 };
    const P = new Plot(plot, { w: 640, h: 150, x: [0, 1150], y: [0, 2], pad: { l: 12, r: 12, t: 10, b: 26 } });
    const parts = [['debt', 'непогашенный долг', 'box'], ['int', 'проценты и комиссии', 'box soft'], ['eq', 'собственные средства инвестора', 'box good'], ['ret', 'компенсация доходности', 'box meh']];
    const draw = () => {
      const incl = { priv: ['debt', 'int'], fm: ['debt', 'int', 'eq'], pub: ['debt', 'int', 'eq', 'ret'] }[cause];
      P.clear(); P.axes({ xticks: [0, 200, 400, 600, 800, 1000], yticks: [], ylabels: false });
      let x = 0; parts.forEach(([k, , cls]) => { if (!incl.includes(k)) return; P.rect(x, 0.6, v[k], 0.9, cls); x += v[k]; });
      out.innerHTML = `<p>Компенсация: <b>${mln(x)}</b> = ${parts.filter(([k]) => incl.includes(k)).map(([k, t]) => `${t} (${n0(v[k])})`).join(' + ')}.</p>
        <p class="w-note">${cause === 'priv' ? 'По вине частной стороны возвращают только долг банку с процентами: собственные деньги инвестора теряются.' : cause === 'fm' ? 'При форс-мажоре инвестору возвращают ещё и вложенный капитал, но без доходности.' : 'По вине публичной стороны компенсация максимальная: долг, капитал и упущенная доходность.'}</p>`;
    };
    seg(ctrl, [['priv', 'По вине частной стороны'], ['fm', 'Форс-мажор'], ['pub', 'По вине публичной стороны']], cause, c => { cause = c; draw(); }, 'Причина расторжения');
    slider(ctrl, { label: 'Непогашенный долг', min: 0, max: 800, step: 50, value: v.debt, fmt: mln, oninput: x => { v.debt = x; draw(); } });
    slider(ctrl, { label: 'Собственные средства', min: 0, max: 400, step: 50, value: v.eq, fmt: mln, oninput: x => { v.eq = x; draw(); } });
    draw();
  };

  /* ---------- сравнительное преимущество: PBV и PRV ---------- */
  W.vfm = host => {
    const { plot, ctrl, out } = shell(host, 'Сравнительное преимущество: ГЧП против госконтракта (дисконтированные млн руб.)');
    const v = { pbvP: 900, prvP: 80, pbvC: 850, prvC: 220 };
    const P = new Plot(plot, { w: 640, h: 150, x: [0, 1300], y: [0, 2], pad: { l: 12, r: 12, t: 10, b: 26 } });
    const draw = () => {
      const sp = v.pbvP + v.prvP, sc = v.pbvC + v.prvC;
      P.clear(); P.axes({ xticks: [0, 200, 400, 600, 800, 1000, 1200], yticks: [], ylabels: false });
      P.rect(0, 1.15, v.pbvP, 0.6, 'box'); P.rect(v.pbvP, 1.15, v.prvP, 0.6, 'box bad'); P.text(sp + 10, 1.37, `ГЧП: ${n0(sp)}`, 'p-label strong');
      P.rect(0, 0.3, v.pbvC, 0.6, 'box ink'); P.rect(v.pbvC, 0.3, v.prvC, 0.6, 'box bad'); P.text(sc + 10, 0.52, `госконтракт: ${n0(sc)}`, 'p-label strong');
      out.innerHTML = sp <= sc ? `<p>${verdict(true, 'Преимущество есть')} Расходы бюджета вместе с рисковыми обязательствами при ГЧП (${n0(sp)}) не больше, чем при госконтракте (${n0(sc)}).</p>`
        : `<p>${verdict(false, 'Преимущества нет')} При ГЧП бюджет в сумме тратит и рискует больше (${n0(sp)} против ${n0(sc)}): проект не пройдёт этот этап оценки.</p>`;
      out.innerHTML += '<p class="w-note">Синие и серые полосы — PBV, красные — PRV. Технические параметры и сроки в обоих вариантах считаются одинаковыми.</p>';
    };
    slider(ctrl, { label: 'PBV при ГЧП', min: 400, max: 1100, step: 25, value: v.pbvP, oninput: x => { v.pbvP = x; draw(); } });
    slider(ctrl, { label: 'PRV при ГЧП', min: 0, max: 300, step: 10, value: v.prvP, oninput: x => { v.prvP = x; draw(); } });
    slider(ctrl, { label: 'PBV при госконтракте', min: 400, max: 1100, step: 25, value: v.pbvC, oninput: x => { v.pbvC = x; draw(); } });
    slider(ctrl, { label: 'PRV при госконтракте', min: 0, max: 300, step: 10, value: v.prvC, oninput: x => { v.prvC = x; draw(); } });
    draw();
  };
})();
