/* «В клетку» — учебная платформа: вход, выбор курса, главы, квизы, прогресс, страница администратора. */
(function () {
  const { h } = UI;
  const app = document.getElementById('app'), top = document.getElementById('top');
  const A = window.Auth;
  const COURSES = window.COURSES;
  const courseById = id => COURSES.find(c => c.id === id);

  /* ---------- оформление ---------- */
  const hostTheme = document.documentElement.dataset.theme;
  const themeKey = 'learn-theme';
  const getTheme = () => { try { return localStorage.getItem(themeKey); } catch (_) { return null; } };
  const applyTheme = () => { document.documentElement.dataset.theme = getTheme() || hostTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };
  applyTheme();
  const math = el => { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const starSvg = on => `<svg class="${on ? 'on' : ''}" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.9 6.3 20l1.4-6.3-4.8-4.3 6.4-.7z"/></svg>`;
  const starsHTML = (n, label = true) => `<span class="stars" ${label ? `aria-label="${n} из 3 звёзд"` : 'aria-hidden="true"'}>${[1, 2, 3].map(i => starSvg(i <= n)).join('')}</span>`;
  const logo = `<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="1" y="1" width="26" height="26" rx="5" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6"/>
    <path d="M1 10h26M1 19h26M10 1v26M19 1v26" stroke="var(--grid-strong)" stroke-width="1"/><circle cx="6" cy="21" r="2" fill="var(--pen)"/><circle cx="13" cy="15" r="2" fill="var(--pen)"/><circle cx="21" cy="8" r="2" fill="var(--pen)"/>
    <path d="M3 23L25 5" stroke="var(--red)" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  let toastT;
  const toast = msg => { document.querySelector('.toast')?.remove(); const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 1800); };

  /* ---------- прогресс (по курсам) ---------- */
  const blank = () => ({ xp: 0, seen: {}, checks: {}, quiz: {}, exam: null, streak: { last: null, count: 0 } });
  let all = {}, storeKey = 'learn-v1:guest';
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch (_) { return {}; } };
  const writeLocal = () => { try { localStorage.setItem(storeKey, JSON.stringify(all)); } catch (_) {} };
  const S_ = id => (all[id] = Object.assign(blank(), all[id] || {}));
  const peek = id => Object.assign(blank(), all[id] || {});
  const save = () => { writeLocal(); if (A.user) A.push(all); };
  const mergeCourse = (a = {}, b = {}) => {
    a = Object.assign(blank(), a); b = Object.assign(blank(), b);
    const r = blank(); r.xp = Math.max(a.xp, b.xp);
    for (const k of new Set([...Object.keys(a.seen), ...Object.keys(b.seen)])) r.seen[k] = [...new Set([...(a.seen[k] || []), ...(b.seen[k] || [])])];
    r.checks = Object.assign({}, a.checks, b.checks);
    for (const k of new Set([...Object.keys(a.quiz), ...Object.keys(b.quiz)])) { const x = a.quiz[k] || { best: 0, stars: 0 }, y = b.quiz[k] || { best: 0, stars: 0 }; r.quiz[k] = { best: Math.max(x.best, y.best), stars: Math.max(x.stars, y.stars) }; }
    r.exam = Math.max(a.exam || 0, b.exam || 0) || null;
    r.streak = (a.streak.last || '') >= (b.streak.last || '') ? a.streak : b.streak;
    return r;
  };
  const useAccount = async u => {
    storeKey = 'learn-v1:' + (u ? u.uid : 'guest'); all = readLocal();
    if (u) { try { const remote = await A.load(); for (const id of new Set([...Object.keys(all), ...Object.keys(remote || {})])) all[id] = mergeCourse(all[id], (remote || {})[id]); writeLocal(); A.push(all); } catch (_) { toast('Прогресс пока не загрузился с сервера, работаю с сохранённым на устройстве'); } }
  };
  const today = () => new Date().toISOString().slice(0, 10);
  const addXP = (cid, n, why) => {
    if (n <= 0) return; const st = S_(cid); st.xp += n;
    const t = today();
    if (st.streak.last !== t) { const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10); st.streak.count = st.streak.last === y ? st.streak.count + 1 : 1; st.streak.last = t; }
    save(); renderTop(); if (why) toast(`+${n} XP ${why}`);
  };
  const LEVELS = [[0, 'Первая точка'], [60, 'Облако точек'], [160, 'Прямая МНК'], [300, 'Значимый коэффициент'], [480, 'R² выше 0,9'], [700, 'Без автокорреляции'], [950, 'Сглаженный ряд'], [1250, 'Эконометрист']];
  const level = xp => { let i = 0; LEVELS.forEach((l, k) => { if (xp >= l[0]) i = k; }); const nx = LEVELS[i + 1]; return { i: i + 1, name: LEVELS[i][1], pct: nx ? (xp - LEVELS[i][0]) / (nx[0] - LEVELS[i][0]) : 1 }; };
  const chProgress = (cid, c) => { const st = S_(cid); return { seen: (st.seen[c.n] || []).length, total: c.steps.length, stars: (st.quiz[c.n] || {}).stars || 0 }; };

  /* ---------- загрузка курса ---------- */
  const loading = {};
  const loadCourse = course => loading[course.id] || (loading[course.id] = new Promise((res, rej) => {
    course.chapters = []; window.COURSE = course.chapters;
    let i = 0;
    const next = () => { if (i >= course.files.length) { course.chapters.sort((a, b) => a.n - b.n); return res(course); }
      const s = document.createElement('script'); s.src = course.files[i++]; s.onload = next; s.onerror = () => rej(new Error('Не загрузился файл ' + s.src)); document.body.append(s); };
    next();
  }));

  /* ---------- шапка ---------- */
  let cur = { course: null, view: '' };
  const renderTop = () => {
    const c = cur.course, r = cur.view, st = c ? S_(c.id) : null, L = st ? level(st.xp) : null;
    const nav = c ? `<nav class="top-nav" aria-label="Разделы курса">
        <a href="#/${c.id}" ${r === 'home' ? 'aria-current="page"' : ''}>Маршрут</a>
        <a href="#/${c.id}/glossary" ${r === 'glossary' ? 'aria-current="page"' : ''}>Словарь</a>
        <a href="#/${c.id}/formulas" ${r === 'formulas' ? 'aria-current="page"' : ''}>Шпаргалка</a>
        <a href="#/${c.id}/exam" ${r === 'exam' ? 'aria-current="page"' : ''}>Экзамен</a></nav>` : '';
    const who = A.user ? `<a class="user-chip" href="#/account" title="Аккаунт">${esc((A.user.displayName || A.user.email || '?').trim().slice(0, 1).toUpperCase())}</a>` : '';
    top.innerHTML = `<div class="wrap">
      <a class="logo" href="#/">${logo}<span>В клетку</span></a>
      ${c ? `<a class="crumb" href="#/${c.id}">${esc(c.title)}</a>` : ''}
      ${nav}
      <div class="top-stats">
        ${st ? `<span class="lvl" title="Уровень">Ур. <b>${L.i}</b> ${L.name}</span><span class="xpbar" aria-hidden="true"><i style="width:${Math.round(L.pct * 100)}%"></i></span>
        <span><b>${st.xp}</b> XP</span><span title="Дней подряд"><b>${st.streak.count}</b> дн.</span>` : ''}
        ${A.admin ? '<a class="small" href="#/admin">Ученики</a>' : ''}
        <button class="icon-btn" id="theme" aria-label="Сменить тему">${document.documentElement.dataset.theme === 'dark' ? '☀' : '☾'}</button>
        ${who}
      </div></div>`;
    top.querySelector('#theme').onclick = () => { try { localStorage.setItem(themeKey, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); } catch (_) {} applyTheme(); route(); };
  };

  /* ---------- вход и регистрация ---------- */
  let afterLogin = '#/';
  const login = (mode = 'in') => {
    cur = { course: null, view: 'login' }; renderTop();
    app.innerHTML = `<div class="wrap"><div class="auth-page">
      <div class="auth-intro"><h1>Учёба в клетку</h1><p class="lead">Интерактивные курсы по эконометрике и другим предметам: объяснения с нуля, живые графики и квизы. Прогресс сохраняется в аккаунте и виден с телефона и ноутбука.</p></div>
      <div class="auth-card">
        <div class="seg" role="tablist"><button class="seg-b" type="button" data-m="in" aria-pressed="${mode === 'in'}">Вход</button><button class="seg-b" type="button" data-m="up" aria-pressed="${mode === 'up'}">Регистрация</button></div>
        <form id="af" novalidate>
          ${mode === 'up' ? '<label class="fld" for="nm">Имя<input id="nm" autocomplete="name" required placeholder="Как к тебе обращаться"></label>' : ''}
          <label class="fld" for="em">Почта<input id="em" type="email" autocomplete="email" required placeholder="name@mail.ru"></label>
          ${mode !== 'reset' ? `<label class="fld" for="pw">Пароль<input id="pw" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required placeholder="${mode === 'up' ? 'не меньше 6 символов' : ''}"></label>` : ''}
          <p class="form-msg" id="msg" role="alert"></p>
          <button class="btn wide" type="submit">${mode === 'up' ? 'Зарегистрироваться' : mode === 'reset' ? 'Прислать ссылку для сброса' : 'Войти'}</button>
        </form>
        ${mode === 'in' ? '<button class="linkish" type="button" id="forgot">Забыл пароль</button>' : mode === 'reset' ? '<button class="linkish" type="button" id="back">Вернуться ко входу</button>' : ''}
      </div></div></div>`;
    app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => login(b.dataset.m));
    app.querySelector('#forgot')?.addEventListener('click', () => login('reset'));
    app.querySelector('#back')?.addEventListener('click', () => login('in'));
    const msg = app.querySelector('#msg'), f = app.querySelector('#af');
    f.onsubmit = async e => {
      e.preventDefault(); msg.className = 'form-msg'; msg.textContent = '';
      const v = id => (f.querySelector('#' + id) || {}).value || '';
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      try {
        if (mode === 'up') { if (!v('nm').trim()) throw { code: 'x', message: 'Введи имя.' }; await A.signUp(v('nm'), v('em'), v('pw')); }
        else if (mode === 'reset') { await A.reset(v('em')); msg.className = 'form-msg ok'; msg.textContent = 'Письмо со ссылкой отправлено. Проверь почту, в том числе папку «Спам».'; }
        else await A.signIn(v('em'), v('pw'));
      } catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.code === 'x' ? err.message : A.message(err); }
      btn.disabled = false;
    };
    document.title = 'Вход — В клетку';
  };

  /* ---------- выбор курса ---------- */
  const picker = () => {
    cur = { course: null, view: 'picker' }; renderTop();
    const name = A.user && A.user.displayName ? A.user.displayName.split(' ')[0] : '';
    app.innerHTML = `<div class="wrap"><section class="picker">
      <h1>${name ? esc(name) + ', выбери курс' : 'Выбери курс'}</h1>
      <p class="lead">Каждый курс — по лекциям преподавателя: короткие шаги, живые графики, квиз в конце главы и итоговый экзамен.</p>
      <div class="course-list">${COURSES.map(c => {
        const st = peek(c.id), done = Object.values(st.quiz).filter(q => q.stars > 0).length, stars = Object.values(st.quiz).reduce((s, q) => s + q.stars, 0);
        return c.status === 'ready' ? `<a class="course ready" href="#/${c.id}"><div class="course-t">${esc(c.title)}</div><div class="muted small">${esc(c.teacher || '')}</div>
          <p>${esc(c.blurb)}</p><div class="course-meta">${st.xp ? `<span><b>${st.xp}</b> XP</span><span><b>${done}</b> глав с квизом</span><span>${stars} ★</span>` : '<span>Ещё не начат</span>'}</div></a>`
          : `<div class="course soon" aria-disabled="true"><div class="course-t">${esc(c.title)}</div><p>${esc(c.blurb)}</p><div class="course-meta"><span class="soon-tag">Скоро</span></div></div>`;
      }).join('')}</div>
      ${A.enabled ? '' : '<p class="setup-note">Вход ещё не подключён: сайт работает в режиме настройки, прогресс сохраняется только в этом браузере.</p>'}
    </section></div>`;
    document.title = 'Курсы — В клетку';
  };

  /* ---------- главная курса ---------- */
  const courseHome = course => {
    const ch = course.chapters, cid = course.id, st = S_(cid);
    const next = ch.find(c => chProgress(cid, c).stars === 0) || ch[0];
    const np = chProgress(cid, next), started = Object.keys(st.seen).length > 0;
    const starsTotal = ch.reduce((s, c) => s + chProgress(cid, c).stars, 0), doneCh = ch.filter(c => chProgress(cid, c).stars > 0).length;
    const hero = course.hero || { title: course.title, lead: course.blurb };
    app.innerHTML = `<div class="wrap">
      <section class="hero">
        <div>
          <h1>${hero.title}</h1>
          <p class="lead">${hero.lead}</p>
          <div class="btn-row">
            <a class="btn" href="#/${cid}/c${next.n}-${Math.min(np.seen, next.steps.length - 1) + 1}">${started ? 'Продолжить: глава ' + next.n : 'Начать с главы ' + ch[0].n}</a>
            <a class="btn ghost" href="#/${cid}/formulas">Шпаргалка формул</a>
          </div>
          <div class="stats-line"><span><b>${doneCh} из ${ch.length}</b>глав с квизом</span><span><b>${starsTotal}</b>звёзд из ${ch.length * 3}</span><span><b>${st.xp}</b>XP</span></div>
        </div>
        ${hero.widget ? `<div class="hero-plot"><div class="hero-note hand">потяни меня
          <svg width="46" height="34" viewBox="0 0 46 34"><path d="M4 4C18 6 30 14 38 28M38 28l-8-2M38 28l1-8" fill="none" stroke="var(--pen)" stroke-width="2" stroke-linecap="round"/></svg></div><div id="hero-w"></div></div>` : ''}
      </section>
      <section class="section" aria-labelledby="route-h">
        <div class="section-head"><h2 id="route-h">Маршрут</h2><span class="muted small">Главы идут по порядку лекций; в любую можно зайти сразу.</span></div>
        <ol class="route">${ch.map(c => { const p = chProgress(cid, c), cls = p.stars ? 'done' : p.seen ? 'started' : '';
          return `<li class="${cls}"><span class="node">${c.n}</span><a href="#/${cid}/c${c.n}-1"><div class="t">${c.title}</div>
            <div class="meta"><span>${c.lecture}</span><span class="prog" aria-label="Пройдено шагов ${p.seen} из ${p.total}"><i style="width:${p.total ? p.seen / p.total * 100 : 0}%"></i></span>${starsHTML(p.stars)}</div></a></li>`; }).join('')}</ol>
      </section>
      <section class="section"><div class="extras">
        <a href="#/${cid}/glossary"><div class="t">Словарь</div><div class="muted small">Все термины курса простыми словами, с поиском.</div></a>
        <a href="#/${cid}/formulas"><div class="t">Шпаргалка</div><div class="muted small">Главные формулы каждой главы на одной странице.</div></a>
        <a href="#/${cid}/exam"><div class="t">Итоговый экзамен</div><div class="muted small">20 случайных вопросов из всех глав. ${st.exam ? 'Лучший результат: ' + st.exam + ' из 20.' : 'Ещё не сдавал.'}</div></a>
      </div></section></div>`;
    if (hero.widget && W[hero.widget]) W[hero.widget](document.getElementById('hero-w'), { hero: true });
    document.title = course.title + ' — В клетку';
  };

  /* ---------- глава ---------- */
  const chapter = (course, n, k) => {
    const cid = course.id, c = course.chapters.find(x => x.n === +n); if (!c) return courseHome(course);
    k = Math.max(1, Math.min(c.steps.length, +k || 1));
    const s = c.steps[k - 1], st = S_(cid), seen = new Set(st.seen[c.n] || []), firstTime = !seen.has(k);
    seen.add(k); st.seen[c.n] = [...seen]; save();
    if (firstTime && k > 1) addXP(cid, 5, 'за новый шаг');
    app.innerHTML = `<div class="wrap chapter">
      <aside class="steps-nav" aria-label="Шаги главы"><a class="back" href="#/${cid}">← Маршрут</a>
        <ol>${c.steps.map((x, i) => `<li class="${seen.has(i + 1) ? 'seen' : ''}"><a href="#/${cid}/c${c.n}-${i + 1}" ${i + 1 === k ? 'aria-current="step"' : ''}><span>${x.t}</span></a></li>`).join('')}
          <li class="quiz-link"><a href="#/${cid}/q${c.n}"><span>Квиз главы ${starsHTML(chProgress(cid, c).stars, false)}</span></a></li></ol></aside>
      <article class="lesson">
        <header class="lesson-head"><p class="kicker">Глава ${c.n}. ${c.lecture}. Шаг ${k} из ${c.steps.length}</p><h1>${c.title}</h1></header>
        <div class="lesson-body" id="lb"><h2>${s.t}</h2>${s.body}</div>
        <div class="lesson-foot">${k > 1 ? `<a class="btn ghost" href="#/${cid}/c${c.n}-${k - 1}">Назад</a>` : '<span></span>'}
          ${k < c.steps.length ? `<a class="btn" href="#/${cid}/c${c.n}-${k + 1}">Дальше</a>` : `<a class="btn" href="#/${cid}/q${c.n}">Пройти квиз</a>`}</div>
      </article></div>`;
    const lb = document.getElementById('lb');
    lb.querySelectorAll('[data-w]').forEach(el => { const fn = W[el.dataset.w]; if (fn) fn(el, JSON.parse(el.dataset.o || '{}')); if (el.dataset.wide) el.classList.add('wide'); });
    if (s.check) lb.append(inlineCheck(cid, c, k, s.check));
    if (s.excel) lb.append(h('details', { class: 'excel' }, h('summary', {}, 'Как это сделать в Excel'), h('div', { class: 'x', html: s.excel })));
    math(lb); document.title = `${c.title} — ${course.title}`;
  };
  const inlineCheck = (cid, c, k, q) => {
    const id = c.n + '.' + k, st = S_(cid), box = h('div', { class: 'check' }, h('div', { class: 'q', html: 'Проверь себя: ' + q.q }));
    const opts = h('div', { class: 'opts' }), fb = h('div'); box.append(opts);
    q.opts.forEach((o, i) => {
      const b = h('button', { type: 'button', class: 'opt', html: `<span class="box">${'АБВГД'[i]}</span><span>${o}</span>` });
      b.onclick = () => { opts.querySelectorAll('.opt').forEach(x => x.disabled = true);
        const ok = i === q.a; b.classList.add(ok ? 'correct' : 'wrong'); if (!ok) opts.children[q.a].classList.add('correct');
        fb.className = 'feedback' + (ok ? '' : ' no'); fb.innerHTML = `<span class="hand">${ok ? 'Верно!' : 'Не совсем.'}</span>${q.why || ''}`; math(fb);
        if (ok && !st.checks[id]) { st.checks[id] = 1; addXP(cid, 5, 'за проверку'); } };
      opts.append(b);
    });
    box.append(fb); return box;
  };

  /* ---------- квиз ---------- */
  const shuffle = (a, seed) => { const r = S.rng(seed), b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const runQuiz = (qs, o) => {
    let i = 0; const res = [], seed = Date.now() % 100000;
    const draw = () => {
      if (i >= qs.length) return finish();
      const q = qs[i], type = q.type || (typeof q.a === 'boolean' ? 'tf' : 'single');
      app.innerHTML = `<div class="wrap"><div class="quiz">
        <div class="quiz-top"><a href="${o.backHref}" class="small">← Назад</a><div class="dots" aria-label="Вопрос ${i + 1} из ${qs.length}">${qs.map((_, k) => `<i class="${k < i ? (res[k] ? 'ok' : 'no') : k === i ? 'cur' : ''}"></i>`).join('')}</div></div>
        <p class="muted small">${o.title}. Вопрос ${i + 1} из ${qs.length}</p>
        <div class="q-card"><div class="q-text">${q.q}</div><div id="qa"></div><div id="fb"></div><div class="q-actions" id="act"></div></div></div></div>`;
      const qa = document.getElementById('qa'), fb = document.getElementById('fb'), act = document.getElementById('act');
      let picked = type === 'multi' ? new Set() : null, getAnswer, mark;
      const ok = h('button', { type: 'button', class: 'btn', disabled: '' }, 'Проверить');
      if (type === 'single' || type === 'tf' || type === 'multi') {
        const opts = type === 'tf' ? ['Верно', 'Неверно'] : q.opts, order = type === 'tf' ? [0, 1] : shuffle(opts.map((_, k) => k), seed + i);
        const wrap = h('div', { class: 'opts' }); if (type === 'multi') qa.append(h('p', { class: 'q-hint' }, 'Верных ответов может быть несколько.'));
        order.forEach((k, pos) => {
          const b = h('button', { type: 'button', class: 'opt' + (type === 'multi' ? ' multi' : ''), 'aria-pressed': 'false', 'data-k': k, html: `<span class="box">${type === 'multi' ? '' : 'АБВГДЕ'[pos]}</span><span>${opts[k]}</span>` });
          b.onclick = () => {
            if (type === 'multi') { picked.has(k) ? picked.delete(k) : picked.add(k); b.setAttribute('aria-pressed', String(picked.has(k))); b.querySelector('.box').textContent = picked.has(k) ? '✓' : ''; }
            else { picked = k; wrap.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
            ok.disabled = type === 'multi' ? picked.size === 0 : false;
          };
          wrap.append(b);
        });
        qa.append(wrap);
        const right = type === 'tf' ? (q.a ? 0 : 1) : q.a;
        getAnswer = () => type === 'multi' ? [...picked].sort().join() === [...right].sort().join() : picked === right;
        mark = () => wrap.querySelectorAll('.opt').forEach(b => { const k = +b.dataset.k; b.disabled = true;
          const isRight = type === 'multi' ? right.includes(k) : k === right, isPicked = type === 'multi' ? picked.has(k) : k === picked;
          if (isRight) b.classList.add('correct'); else if (isPicked) b.classList.add('wrong'); });
      } else if (type === 'num') {
        const inp = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Ответ', placeholder: 'число', id: 'num' });
        qa.append(h('div', { class: 'num-in' }, inp, q.unit ? h('span', { class: 'muted' }, q.unit) : null));
        inp.addEventListener('input', () => { ok.disabled = !inp.value.trim(); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !ok.disabled) ok.click(); });
        const val = () => parseFloat(inp.value.replace(',', '.').replace('−', '-').replace(/\s/g, ''));
        getAnswer = () => Math.abs(val() - q.a) <= (q.tol ?? Math.abs(q.a) * 0.01 + 1e-9);
        mark = () => { inp.disabled = true; inp.classList.add(getAnswer() ? 'correct' : 'wrong'); };
        setTimeout(() => inp.focus(), 0);
      } else if (type === 'match') {
        const rights = shuffle(q.pairs.map(p => p[1]), seed + i), sels = [], box = h('div', { class: 'match' });
        q.pairs.forEach(([l], k) => {
          const sel = h('select', { 'aria-label': l.replace(/<[^>]+>/g, ''), id: 'm' + k }, h('option', { value: '' }, 'выбери…'), ...rights.map(r => h('option', { value: r }, r)));
          sel.onchange = () => { ok.disabled = sels.some(s => !s.value); };
          sels.push(sel); box.append(h('div', { class: 'match-row' }, h('span', { html: l }), sel));
        });
        qa.append(box);
        getAnswer = () => sels.every((s, k) => s.value === q.pairs[k][1]);
        mark = () => sels.forEach((s, k) => { s.disabled = true; s.classList.add(s.value === q.pairs[k][1] ? 'correct' : 'wrong'); });
      }
      ok.onclick = () => {
        const good = getAnswer(); res[i] = good; mark();
        fb.className = 'feedback' + (good ? '' : ' no');
        let extra = '';
        if (!good && type === 'num') extra = `Правильный ответ: <b>${S.fmt(q.a, q.dec ?? 2)}</b>${q.unit ? ' ' + q.unit : ''}. `;
        if (!good && type === 'match') extra = 'Правильно: ' + q.pairs.map(p => `${p[0]} — ${p[1]}`).join('; ') + '. ';
        fb.innerHTML = `<span class="hand">${good ? ['Верно!', 'Точно!', 'Отлично!'][i % 3] : 'Ошибка — разберём.'}</span>${extra}${q.why || ''}`; math(fb);
        act.replaceChildren(h('button', { type: 'button', class: 'btn', onclick: () => { i++; draw(); } }, i + 1 < qs.length ? 'Следующий вопрос' : 'Итоги'));
        act.querySelector('button').focus();
      };
      act.append(ok); math(app.querySelector('.q-card'));
    };
    const finish = () => {
      const good = res.filter(Boolean).length, r = good / qs.length, stars = r === 1 ? 3 : r >= 0.8 ? 2 : r >= 0.5 ? 1 : 0, info = o.onFinish(good, stars);
      app.innerHTML = `<div class="wrap"><div class="quiz"><div class="result">
        <p class="muted">${o.title}</p><h1>${good} из ${qs.length}</h1>
        <div class="big-stars">${[1, 2, 3].map(k => starSvg(k <= stars)).join('')}</div>
        <p class="lead" style="margin:0 auto 18px">${stars === 3 ? 'Идеально, все ответы верные.' : stars === 2 ? 'Очень хорошо! Загляни в разбор ошибок ниже.' : stars === 1 ? 'Зачёт есть. Перечитай шаги, где ошибся, и попробуй ещё раз.' : 'Пока не получилось — пройди шаги главы ещё раз, потом вернись.'} ${info || ''}</p>
        <div class="btn-row" style="justify-content:center"><button class="btn ghost" id="again">Пройти ещё раз</button>${o.nextHref ? `<a class="btn" href="${o.nextHref}">Дальше</a>` : ''}</div>
        ${res.some(x => !x) ? `<div class="review"><h3>Разбор ошибок</h3>${qs.map((q, k) => res[k] ? '' : `<div class="item"><p><b>${q.q}</b></p><p class="small">${q.why || ''}</p></div>`).join('')}</div>` : ''}
      </div></div></div>`;
      document.getElementById('again').onclick = () => runQuiz(o.sub ? o.sub() : qs, o);
      math(app);
    };
    draw();
  };
  const quiz = (course, n) => {
    const cid = course.id, c = course.chapters.find(x => x.n === +n); if (!c) return courseHome(course);
    const nxt = course.chapters.find(x => x.n === c.n + 1);
    runQuiz(c.quiz, { title: `Квиз главы ${c.n}. ${c.title}`, backHref: `#/${cid}/c${c.n}-${c.steps.length}`, nextHref: nxt ? `#/${cid}/c${nxt.n}-1` : `#/${cid}/exam`,
      onFinish: (good, stars) => { const st = S_(cid), prev = st.quiz[c.n] || { best: 0, stars: 0 }, gain = Math.max(0, good - prev.best) * 10;
        st.quiz[c.n] = { best: Math.max(prev.best, good), stars: Math.max(prev.stars, stars) }; save(); if (gain) addXP(cid, gain, 'за квиз'); else renderTop(); return gain ? `+${gain} XP.` : ''; } });
    document.title = `Квиз: ${c.title}`;
  };
  const exam = course => {
    const cid = course.id, pool = course.chapters.flatMap(c => c.quiz.filter(q => q.type !== 'match').map(q => Object.assign({}, q, { q: `<span class="muted small">Глава ${c.n}.</span><br>` + q.q })));
    const pick = () => shuffle(pool, Date.now() % 99991).slice(0, 20);
    runQuiz(pick(), { title: 'Итоговый экзамен', sub: pick, backHref: `#/${cid}`,
      onFinish: good => { const st = S_(cid), prev = st.exam || 0; st.exam = Math.max(prev, good); save(); const gain = Math.max(0, good - prev) * 5; if (gain) addXP(cid, gain, 'за экзамен'); return gain ? `+${gain} XP.` : ''; } });
    document.title = 'Итоговый экзамен — ' + course.title;
  };

  /* ---------- словарь, шпаргалка ---------- */
  const glossary = course => {
    const items = course.chapters.flatMap(c => (c.terms || []).map(([t, d]) => ({ t, d, c }))).sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    app.innerHTML = `<div class="wrap"><div class="page"><h1>Словарь</h1><p class="lead">${items.length} терминов. Нажми на номер главы, чтобы вернуться к объяснению.</p>
      <input class="search" id="gs" type="search" placeholder="Найти термин" aria-label="Найти термин"><dl class="gloss"></dl></div></div>`;
    const dl = app.querySelector('dl'), inp = app.querySelector('input');
    const draw = () => { const q = inp.value.trim().toLowerCase();
      dl.innerHTML = items.filter(x => !q || x.t.toLowerCase().includes(q) || x.d.toLowerCase().includes(q)).map(x => `<dt>${x.t}</dt><dd>${x.d} <a href="#/${course.id}/c${x.c.n}-1">глава ${x.c.n}</a></dd>`).join('') || '<p class="muted">Ничего не нашлось — попробуй другое слово.</p>'; math(dl); };
    inp.oninput = draw; draw(); document.title = 'Словарь — ' + course.title;
  };
  const formulas = course => {
    app.innerHTML = `<div class="wrap"><div class="page cheat"><h1>Шпаргалка</h1><p class="lead">Главные формулы курса. Удобно открыть перед семинаром.</p>
      ${course.chapters.filter(c => c.formulas && c.formulas.length).map(c => `<h3>${c.n}. ${c.title}</h3>${c.formulas.map(([nm, fm]) => `<div class="cheat-row"><div class="nm">${nm}</div><div class="fm">$$${fm}$$</div></div>`).join('')}`).join('')}</div></div>`;
    math(app); document.title = 'Шпаргалка — ' + course.title;
  };

  /* ---------- аккаунт ---------- */
  const account = () => {
    cur = { course: null, view: 'account' }; renderTop();
    const u = A.user;
    app.innerHTML = `<div class="wrap"><div class="page narrow"><h1>Аккаунт</h1>
      ${u ? `<form id="nf" class="fld-row"><label class="fld" for="nn">Имя<input id="nn" value="${esc(u.displayName || '')}" autocomplete="name"></label><button class="btn ghost" type="submit">Сохранить имя</button></form>
      <p class="muted">Почта: ${esc(u.email)}</p>
      <div class="btn-row"><button class="btn ghost" id="out">Выйти</button></div>` : '<p class="muted">Вход не подключён: прогресс хранится только в этом браузере.</p>'}
      <h3 style="margin-top:34px">Сбросить прогресс</h3><p>Удалит XP, звёзды и отметки о пройденных шагах во всех курсах${u ? ' — и в аккаунте тоже' : ''}.</p>
      <button class="btn ghost" id="reset">Сбросить прогресс</button></div></div>`;
    app.querySelector('#nf')?.addEventListener('submit', async e => { e.preventDefault(); const v = app.querySelector('#nn').value.trim(); if (!v) return; try { await A.rename(v); toast('Имя сохранено'); renderTop(); } catch (err) { toast(A.message(err)); } });
    app.querySelector('#out')?.addEventListener('click', () => A.signOut());
    const rb = app.querySelector('#reset'); let armed = false;
    rb.onclick = () => { if (!armed) { armed = true; rb.textContent = 'Нажми ещё раз, чтобы сбросить'; return; } all = {}; save(); toast('Прогресс сброшен'); rb.textContent = 'Сбросить прогресс'; armed = false; };
    document.title = 'Аккаунт — В клетку';
  };

  /* ---------- страница администратора ---------- */
  const admin = async () => {
    cur = { course: null, view: 'admin' }; renderTop();
    if (!A.admin) { app.innerHTML = `<div class="wrap"><div class="page"><h1>Ученики</h1><p>Эта страница доступна только администратору.</p></div></div>`; return; }
    app.innerHTML = `<div class="wrap"><div class="page wide-page"><h1>Ученики</h1><p class="muted">Загружаю…</p></div></div>`;
    let rows; try { rows = await A.adminData(); } catch (err) { app.querySelector('.muted').textContent = 'Не удалось загрузить: ' + A.message(err); return; }
    const ready = COURSES.filter(c => c.status === 'ready'); await Promise.all(ready.map(loadCourse));
    const fmtD = t => t && t.toDate ? t.toDate().toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
    rows.sort((a, b) => ((b.lastSeen && b.lastSeen.seconds) || 0) - ((a.lastSeen && a.lastSeen.seconds) || 0));
    app.querySelector('.page').innerHTML = `<h1>Ученики</h1><p class="lead">${rows.length} зарегистрировано. Таблица обновляется при открытии страницы.</p>
      <div class="tbl-wrap"><table class="tbl admin-tbl"><tr><th>Имя</th><th>Почта</th><th>Был</th>${ready.map(c => `<th>${esc(c.title)}: XP</th><th>Главы с квизом</th><th>★</th><th>Экзамен</th>`).join('')}</tr>
      ${rows.map(r => `<tr><td>${esc(r.name || '—')}</td><td>${esc(r.email || '')}</td><td>${fmtD(r.lastSeen)}</td>${ready.map(c => { const p = Object.assign(blank(), r.progress[c.id] || {}), q = Object.values(p.quiz);
        return `<td>${p.xp}</td><td>${q.filter(x => x.stars > 0).length} из ${c.chapters.length}</td><td>${q.reduce((s, x) => s + x.stars, 0)}</td><td>${p.exam ? p.exam + '/20' : '—'}</td>`; }).join('')}</tr>`).join('')}</table></div>`;
    document.title = 'Ученики — В клетку';
  };

  /* ---------- маршрутизация ---------- */
  const route = async () => {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!A.ready) { app.innerHTML = '<div class="wrap"><p class="muted" style="padding:60px 0">Загрузка…</p></div>'; return; }
    if (A.enabled && !A.user) { afterLogin = location.hash || '#/'; return login(parts[0] === 'signup' ? 'up' : 'in'); }
    if (!parts.length) return picker();
    if (parts[0] === 'account') return account();
    if (parts[0] === 'admin') return admin();
    if (parts[0] === 'login' || parts[0] === 'signup') { location.hash = '#/'; return; }
    const course = courseById(parts[0]);
    if (!course || course.status !== 'ready') return picker();
    cur = { course, view: parts[1] ? (parts[1].match(/^[a-z]+/) || [''])[0] : 'home' };
    if (cur.view === 'c' || cur.view === 'q') cur.view = 'lesson';
    renderTop();
    if (!course.chapters || !course.chapters.length) { app.innerHTML = '<div class="wrap"><p class="muted" style="padding:60px 0">Загружаю курс…</p></div>';
      try { await loadCourse(course); } catch (err) { app.innerHTML = `<div class="wrap"><p style="padding:60px 0">${esc(err.message)}. Обнови страницу.</p></div>`; return; } }
    const p = parts[1] || '', m = p.match(/^c(\d+)-(\d+)$/), q = p.match(/^q(\d+)$/);
    if (m) chapter(course, m[1], m[2]);
    else if (q) quiz(course, q[1]);
    else if (p === 'exam') exam(course);
    else if (p === 'glossary') glossary(course);
    else if (p === 'formulas') formulas(course);
    else courseHome(course);
    renderTop();
    app.focus({ preventScroll: true });
  };
  window.addEventListener('hashchange', route);
  let firstAuth = true;
  A.onChange(async u => {
    await useAccount(u);
    if (u && !firstAuth && cur.view === 'login') { location.hash = afterLogin && afterLogin !== '#/login' ? afterLogin : '#/'; }
    firstAuth = false;
    route();
  });
  route();
})();
