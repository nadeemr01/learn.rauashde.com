/* «Конспект» — учебные курсы по лекциям: вход, выбор курса, оглавление, параграфы, тесты, экзамен, страница «Ученики». */
(function () {
  const { h } = UI;
  const app = document.getElementById('app'), top = document.getElementById('top');
  const A = window.Auth;
  const COURSES = window.COURSES;
  const SITE = 'Конспект';
  const courseById = id => COURSES.find(c => c.id === id);

  /* ---------- оформление ---------- */
  const hostTheme = document.documentElement.dataset.theme;
  const themeKey = 'learn-theme';
  const getTheme = () => { try { return localStorage.getItem(themeKey); } catch (_) { return null; } };
  const applyTheme = () => { document.documentElement.dataset.theme = getTheme() || hostTheme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };
  applyTheme();
  const math = el => { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let toastT;
  const toast = msg => { document.querySelector('.toast')?.remove(); const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 1800); };

  /* оценки вместо звёзд: 3 → «5», 2 → «4», 1 → «3», 0 → «2» */
  const starsFor = r => r === 1 ? 3 : r >= 0.8 ? 2 : r >= 0.5 ? 1 : 0;
  const gradeOf = stars => stars + 2;
  const GRADE_WORD = { 5: 'Отлично', 4: 'Хорошо', 3: 'Удовлетворительно', 2: 'Не сдано' };
  const gradeHTML = (g, title) => g ? `<span class="grade g${g}" title="${title || 'Оценка за тест'}: ${g}">${g}</span>` : '<span class="grade none" aria-hidden="true"></span>';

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
    if (u) { try { const remote = await A.load(); for (const id of new Set([...Object.keys(all), ...Object.keys(remote || {})])) all[id] = mergeCourse(all[id], (remote || {})[id]); writeLocal(); A.push(all); } catch (_) { toast('Прогресс пока не загрузился с сервера, показываю сохранённый на устройстве'); } }
  };
  const chProgress = (cid, c) => { const st = peek(cid), q = st.quiz[c.n]; return { seen: Math.min((st.seen[c.n] || []).length, c.steps.length), total: c.steps.length, stars: q ? q.stars : 0, grade: q ? gradeOf(q.stars) : null }; };
  const courseStats = (cid, chapters) => {
    const st = peek(cid), total = chapters.reduce((s, c) => s + c.steps.length, 0);
    const read = chapters.reduce((s, c) => s + Math.min((st.seen[c.n] || []).length, c.steps.length), 0);
    const passed = chapters.filter(c => (st.quiz[c.n] || {}).stars > 0).length;
    return { total, read, passed };
  };

  /* ---------- загрузка курса ---------- */
  /* курсы грузятся строго по очереди (файлы глав пишут в общий window.COURSE),
     а файлы одного курса — параллельно, но выполняются по порядку (async = false) */
  const loading = {}; let queue = Promise.resolve();
  const loadCourse = course => {
    if (loading[course.id]) return loading[course.id];
    const p = queue.then(() => new Promise((res, rej) => {
      course.chapters = []; window.COURSE = course.chapters;
      let left = course.files.length;
      course.files.forEach(src => {
        const s = document.createElement('script'); s.src = src + '?v=' + (window.CONTENT_V || '1'); s.async = false;
        s.onload = () => { if (--left === 0) { course.chapters.sort((a, b) => a.n - b.n); res(course); } };
        s.onerror = () => { delete loading[course.id]; rej(new Error('Не загрузился файл ' + src)); };
        document.body.append(s);
      });
    }));
    queue = p.catch(() => {});
    return (loading[course.id] = p);
  };

  /* ---------- шапка ---------- */
  let cur = { course: null, view: '' };
  const renderTop = () => {
    const c = cur.course, r = cur.view;
    const link = (href, text, key) => `<a href="${href}" ${r === key ? 'aria-current="page"' : ''}>${text}</a>`;
    const nav = c ? `<nav class="top-nav" aria-label="Разделы курса">
        ${link(`#/${c.id}`, 'Оглавление', 'home')}${link(`#/${c.id}/glossary`, 'Словарь', 'glossary')}${link(`#/${c.id}/formulas`, c.formulasShort || 'Формулы', 'formulas')}${link(`#/${c.id}/exam`, 'Экзамен', 'exam')}</nav>` : '';
    const name = A.user ? (A.user.displayName || '').trim().split(/\s+/)[0] : '';
    const dark = document.documentElement.dataset.theme === 'dark';
    top.innerHTML = `<div class="wrap">
      <a class="logo" href="#/">${SITE}</a>
      ${c ? `<a class="crumb" href="#/${c.id}">${esc(c.short || c.title)}</a>` : ''}
      ${nav}
      <div class="top-side">
        ${A.admin ? link('#/admin', 'Ученики', 'admin') : ''}
        ${A.user ? `<a class="who" href="#/account" ${r === 'account' ? 'aria-current="page"' : ''}>${esc(name || 'Аккаунт')}</a>` : ''}
        <button class="icon-btn" id="theme" type="button" aria-label="${dark ? 'Включить светлую тему' : 'Включить тёмную тему'}" title="${dark ? 'Светлая тема' : 'Тёмная тема'}">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>
        </button>
      </div></div>`;
    top.querySelector('#theme').onclick = () => { try { localStorage.setItem(themeKey, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); } catch (_) {} applyTheme(); route(); };
  };

  /* ---------- вход и регистрация ---------- */
  let afterLogin = '#/';
  const login = (mode = 'in') => {
    cur = { course: null, view: 'login' }; renderTop();
    const ready = COURSES.filter(c => c.status === 'ready').map(c => c.inline || c.title);
    app.innerHTML = `<div class="wrap"><div class="auth-page">
      <div class="auth-intro">
        <h1 class="title-xl">${SITE}</h1>
        <p class="lead">Курсы по лекциям преподавателей: ${esc(ready.join(', '))}. Каждая тема объясняется с нуля, с примерами и графиками, после каждой главы — тест.</p>
        <p class="muted">Прогресс хранится в аккаунте, поэтому на телефоне и ноутбуке видно одно и то же.</p>
      </div>
      <div class="auth-card">
        <div class="tabs" role="tablist" aria-label="Вход или регистрация">
          <button class="tab" type="button" role="tab" data-m="in" aria-selected="${mode !== 'up'}">Вход</button>
          <button class="tab" type="button" role="tab" data-m="up" aria-selected="${mode === 'up'}">Регистрация</button></div>
        <form id="af" novalidate>
          ${mode === 'reset' ? '<p class="small">Введи почту: на неё придёт ссылка, по которой можно задать новый пароль.</p>' : ''}
          ${mode === 'up' ? '<label class="fld" for="nm">Имя<input id="nm" autocomplete="name" required></label>' : ''}
          <label class="fld" for="em">Почта<input id="em" type="email" autocomplete="email" required></label>
          ${mode !== 'reset' ? `<label class="fld" for="pw">Пароль${mode === 'up' ? ' <span class="muted">не короче 6 символов</span>' : ''}<input id="pw" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" required></label>` : ''}
          <p class="form-msg" id="msg" role="alert"></p>
          <button class="btn wide" type="submit">${mode === 'up' ? 'Зарегистрироваться' : mode === 'reset' ? 'Отправить ссылку' : 'Войти'}</button>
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
        else if (mode === 'reset') { await A.reset(v('em')); msg.className = 'form-msg ok'; msg.textContent = 'Письмо отправлено. Проверь почту, в том числе папку «Спам».'; }
        else await A.signIn(v('em'), v('pw'));
      } catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.code === 'x' ? err.message : A.message(err); }
      btn.disabled = false;
    };
    document.title = 'Вход — ' + SITE;
  };

  /* ---------- выбор курса ---------- */
  const picker = () => {
    cur = { course: null, view: 'picker' }; renderTop();
    const name = A.user && A.user.displayName ? A.user.displayName.split(' ')[0] : '';
    app.innerHTML = `<div class="wrap"><section class="picker">
      <h1>${name ? esc(name) + ', выбери курс' : 'Выбери курс'}</h1>
      <p class="lead">Курсы идут по лекциям преподавателя, глава за главой: короткие параграфы с примерами, в конце главы тест.</p>
      <ol class="shelf">${COURSES.map(c => {
        const st = peek(c.id), started = Object.keys(st.seen).length > 0;
        if (c.status !== 'ready') return `<li class="shelf-row soon"><div class="shelf-main"><h2>${esc(c.title)}</h2><p>${esc(c.blurb)}</p></div><div class="shelf-side"><span class="muted small">Готовится</span></div></li>`;
        const done = Object.values(st.quiz).filter(q => q.stars > 0).length;
        return `<li class="shelf-row"><div class="shelf-main"><h2><a href="#/${c.id}">${esc(c.title)}</a></h2><p class="shelf-by">${esc(c.teacher || '')}</p><p>${esc(c.blurb)}</p></div>
          <div class="shelf-side">${started ? `<span class="muted small">Сдано тестов: ${done} из ${c.chapterCount}</span>` : `<span class="muted small">${c.chapterCount} глав</span>`}<a class="btn" href="#/${c.id}">${started ? 'Продолжить' : 'Открыть курс'}</a></div></li>`;
      }).join('')}</ol>
      ${A.enabled ? '' : '<p class="setup-note">Вход ещё не подключён: прогресс сохраняется только в этом браузере.</p>'}
    </section></div>`;
    document.title = 'Курсы — ' + SITE;
  };

  /* ---------- оглавление курса ---------- */
  const courseHome = course => {
    const ch = course.chapters, cid = course.id, st = peek(cid), cs = courseStats(cid, ch);
    const next = ch.find(c => chProgress(cid, c).stars === 0) || ch[0];
    const np = chProgress(cid, next), started = Object.keys(st.seen).length > 0;
    const k = Math.min(np.seen, next.steps.length - 1) + 1;
    const hero = course.hero || {};
    const glossN = ch.reduce((s, c) => s + (c.terms || []).length, 0), formN = ch.reduce((s, c) => s + (c.formulas || []).length, 0);
    const examG = st.exam ? gradeOf(starsFor(st.exam / 20)) : null;
    app.innerHTML = `<div class="wrap">
      <section class="title-page${hero.widget ? '' : ' no-fig'}">
        <div class="tp-text">
          <p class="tp-by">${esc(course.teacher ? 'Курс лекций. ' + course.teacher : '')}</p>
          <h1 class="title-xl">${esc(course.title)}</h1>
          <p class="lead">${hero.lead || esc(course.blurb)}</p>
          <p class="tp-facts">${ch.length} глав, ${cs.total} параграфов, итоговый экзамен из 20 вопросов.</p>
          <div class="btn-row">
            <a class="btn" href="#/${cid}/c${next.n}-${k}">${started ? `Продолжить с § ${next.n}.${k}` : 'Начать с главы ' + ch[0].n}</a>
            ${started ? `<span class="muted small">Прочитано ${cs.read} из ${cs.total} §. Сдано тестов: ${cs.passed} из ${ch.length}</span>` : ''}
          </div>
        </div>
        ${hero.widget ? `<figure class="tp-fig"><div id="hero-w"></div><figcaption><b>Рис. 1.</b> ${hero.fig || ''}</figcaption></figure>` : ''}
      </section>
      <section class="toc" aria-labelledby="toc-h">
        <h2 id="toc-h">Оглавление</h2>
        <ol class="toc-list">${ch.map(c => { const p = chProgress(cid, c), cls = p.stars ? 'done' : p.seen ? 'started' : '';
          return `<li class="${cls}"><a href="#/${cid}/c${c.n}-1"><span class="toc-n">${c.n}</span><span class="toc-t">${c.title}<small>${c.lecture}</small></span><span class="toc-dots" aria-hidden="true"></span>
            <span class="toc-meta">${((window.VIDEOS || {})[cid] || {})[c.n] ? `<span class="toc-vid" title="Есть видеоурок">▶ ${window.VIDEOS[cid][c.n].min} мин</span> · ` : ''}${p.seen ? `${p.seen} из ${p.total} §` : `${p.total} §`}</span>${gradeHTML(p.grade)}</a></li>`; }).join('')}</ol>
        <ol class="toc-list toc-app">
          <li><a href="#/${cid}/glossary"><span class="toc-n">А</span><span class="toc-t">Словарь терминов</span><span class="toc-dots" aria-hidden="true"></span><span class="toc-meta">${glossN} терминов</span>${gradeHTML(null)}</a></li>
          <li><a href="#/${cid}/formulas"><span class="toc-n">Б</span><span class="toc-t">${course.formulasTitle || 'Формулы и правила'}</span><span class="toc-dots" aria-hidden="true"></span><span class="toc-meta">${formN} на одной странице</span>${gradeHTML(null)}</a></li>
          <li><a href="#/${cid}/exam"><span class="toc-n">В</span><span class="toc-t">Итоговый экзамен</span><span class="toc-dots" aria-hidden="true"></span><span class="toc-meta">${st.exam ? `лучший результат: ${st.exam} из 20` : '20 вопросов из всех глав'}</span>${gradeHTML(examG, 'Оценка за экзамен')}</a></li>
        </ol>
      </section></div>`;
    if (hero.widget && W[hero.widget]) W[hero.widget](document.getElementById('hero-w'), Object.assign({ hero: true }, hero.opts || {}));
    math(app);
    document.title = course.title + ' — ' + SITE;
  };

  /* ---------- параграф ---------- */
  const chapter = (course, n, k) => {
    const cid = course.id, c = course.chapters.find(x => x.n === +n); if (!c) return courseHome(course);
    k = Math.max(1, Math.min(c.steps.length, +k || 1));
    const s = c.steps[k - 1], st = S_(cid), seen = new Set(st.seen[c.n] || []);
    seen.add(k); st.seen[c.n] = [...seen]; save();
    const nxt = course.chapters.find(x => x.n === c.n + 1);
    const p = chProgress(cid, c);
    const vid = ((window.VIDEOS || {})[cid] || {})[c.n];
    const vidHTML = vid && k === 1 ? `<figure class="lesson-video"><video controls preload="none" playsinline poster="${vid.poster}"><source src="${vid.src}" type="video/mp4">${vid.vtt ? `<track kind="subtitles" srclang="ru" label="Русские субтитры" src="${vid.vtt}">` : ''}</video>
          <figcaption><b>Видеоурок${vid.title ? ': ' + vid.title : ` к главе ${c.n}`}</b> · ${vid.min} мин. Озвучка синтезированная; субтитры включаются в плеере.</figcaption></figure>` : '';
    app.innerHTML = `<div class="wrap chapter">
      <aside class="steps-nav" aria-label="Параграфы главы ${c.n}">
        <a class="back" href="#/${cid}">Оглавление</a>
        <p class="sn-ch">Глава ${c.n}. ${c.title}</p>
        ${vid && k !== 1 ? `<a class="sn-video" href="#/${cid}/c${c.n}-1">▶ Видеоурок к главе, ${vid.min} мин</a>` : ''}
        <ol>${c.steps.map((x, i) => `<li class="${seen.has(i + 1) ? 'seen' : ''}"><a href="#/${cid}/c${c.n}-${i + 1}" ${i + 1 === k ? 'aria-current="step"' : ''}><span class="sn-n">${c.n}.${i + 1}</span><span class="sn-t">${x.t}</span></a></li>`).join('')}
          <li class="quiz-link"><a href="#/${cid}/q${c.n}"><span class="sn-n"></span><span class="sn-t">Тест по главе${p.grade ? ` <span class="grade g${p.grade} sm" title="Оценка: ${p.grade}">${p.grade}</span>` : ''}</span></a></li></ol></aside>
      <article class="lesson">
        <header class="lesson-head"><p class="kicker">Глава ${c.n}. ${c.title}. <span class="muted">${c.lecture}</span></p><h1><span class="para">§ ${c.n}.${k}</span> ${s.t}</h1></header>
        ${vidHTML}<div class="lesson-body" id="lb">${s.body}</div>
        <nav class="lesson-foot" aria-label="Соседние параграфы">
          ${k > 1 ? `<a class="prev" href="#/${cid}/c${c.n}-${k - 1}"><small>Назад</small>§ ${c.n}.${k - 1}. ${c.steps[k - 2].t}</a>` : '<span></span>'}
          ${k < c.steps.length ? `<a class="btn" href="#/${cid}/c${c.n}-${k + 1}">Дальше: § ${c.n}.${k + 1}</a>` : `<a class="btn" href="#/${cid}/q${c.n}">Пройти тест по главе ${c.n}</a>`}
        </nav>
        ${k === c.steps.length && nxt ? `<p class="small muted next-ch">Следующая глава: <a href="#/${cid}/c${nxt.n}-1">${nxt.n}. ${nxt.title}</a></p>` : ''}
      </article></div>`;
    const lb = document.getElementById('lb');
    let fig = c.steps.slice(0, k - 1).reduce((s, x) => s + (x.body.match(/data-w=/g) || []).length, 0);
    lb.querySelectorAll('[data-w]').forEach(el => { const fn = W[el.dataset.w]; if (fn) fn(el, JSON.parse(el.dataset.o || '{}')); if (el.dataset.wide) el.classList.add('wide');
      fig++; const t = el.querySelector('.w-title'); if (t) t.insertAdjacentHTML('afterbegin', `<b>Рис. ${c.n}.${fig}.</b> `); });
    if (s.check) lb.append(inlineCheck(cid, c, k, s.check));
    if (s.excel) lb.append(h('details', { class: 'excel' }, h('summary', {}, 'Как это сделать в Excel'), h('div', { class: 'x', html: s.excel })));
    math(lb); document.title = `§ ${c.n}.${k}. ${s.t} — ${course.title}`;
  };
  const inlineCheck = (cid, c, k, q) => {
    const id = c.n + '.' + k, st = S_(cid), box = h('div', { class: 'check' }, h('p', { class: 'check-h' }, 'Проверь себя'), h('div', { class: 'q', html: q.q }));
    const opts = h('div', { class: 'opts' }), fb = h('div'); box.append(opts);
    q.opts.forEach((o, i) => {
      const b = h('button', { type: 'button', class: 'opt', html: `<span class="box">${'АБВГД'[i]}</span><span>${o}</span>` });
      b.onclick = () => { opts.querySelectorAll('.opt').forEach(x => x.disabled = true);
        const ok = i === q.a; b.classList.add(ok ? 'correct' : 'wrong'); if (!ok) opts.children[q.a].classList.add('correct');
        fb.className = 'feedback' + (ok ? '' : ' no'); fb.innerHTML = `<b class="fb-h">${ok ? 'Верно.' : 'Неверно.'}</b> ${q.why || ''}`; math(fb);
        if (ok && !st.checks[id]) { st.checks[id] = 1; save(); } };
      opts.append(b);
    });
    box.append(fb); return box;
  };

  /* ---------- тест ---------- */
  const shuffle = (a, seed) => { const r = S.rng(seed), b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const runQuiz = (qs, o) => {
    let i = 0; const res = [], seed = Date.now() % 100000;
    const draw = () => {
      if (i >= qs.length) return finish();
      const q = qs[i], type = q.type || (typeof q.a === 'boolean' ? 'tf' : 'single');
      app.innerHTML = `<div class="wrap"><div class="quiz">
        <div class="quiz-top"><a href="${o.backHref}" class="small">Выйти из теста</a><span class="small muted">Вопрос ${i + 1} из ${qs.length}</span></div>
        <div class="qbar" aria-hidden="true">${qs.map((_, k) => `<i class="${k < i ? (res[k] ? 'ok' : 'no') : k === i ? 'cur' : ''}"></i>`).join('')}</div>
        <p class="quiz-name">${o.title}</p>
        <div class="q-card"><div class="q-text">${q.q}</div><div id="qa"></div><div id="fb"></div><div class="q-actions" id="act"></div></div></div></div>`;
      const qa = document.getElementById('qa'), fb = document.getElementById('fb'), act = document.getElementById('act');
      let picked = type === 'multi' ? new Set() : null, getAnswer, mark;
      const ok = h('button', { type: 'button', class: 'btn', disabled: '' }, 'Ответить');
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
        fb.innerHTML = `<b class="fb-h">${good ? 'Верно.' : 'Неверно.'}</b> ${extra}${q.why || ''}`; math(fb);
        act.replaceChildren(h('button', { type: 'button', class: 'btn', onclick: () => { i++; draw(); } }, i + 1 < qs.length ? 'Следующий вопрос' : 'Посмотреть результат'));
        act.querySelector('button').focus();
      };
      act.append(ok); math(app.querySelector('.q-card'));
    };
    const finish = () => {
      const good = res.filter(Boolean).length, stars = starsFor(good / qs.length), g = gradeOf(stars), info = o.onFinish(good, stars);
      app.innerHTML = `<div class="wrap"><div class="quiz"><div class="result">
        <p class="quiz-name">${o.title}</p>
        <div class="big-grade g${g}" aria-label="Оценка ${g}">${g}</div>
        <p class="result-word">${GRADE_WORD[g]}: ${good} из ${qs.length} верно</p>
        <p class="result-say">${g === 5 ? 'Все ответы верные.' : g === 4 ? 'Хороший результат. Ниже разобраны ошибки.' : g === 3 ? 'Тест сдан. Перечитай параграфы, где были ошибки, и попробуй ещё раз.' : 'Тест не сдан: нужно ответить верно хотя бы на половину вопросов. Пройди параграфы главы ещё раз.'} ${info || ''}</p>
        <div class="btn-row center"><button class="btn ghost" id="again" type="button">Пройти ещё раз</button>${o.nextHref ? `<a class="btn" href="${o.nextHref}">${o.nextText || 'Дальше'}</a>` : ''}</div>
        ${res.some(x => !x) ? `<div class="review"><h2>Разбор ошибок</h2>${qs.map((q, k) => res[k] ? '' : `<div class="item"><p class="ri-q">${q.q}</p><p class="small">${q.why || ''}</p></div>`).join('')}</div>` : ''}
      </div></div></div>`;
      document.getElementById('again').onclick = () => runQuiz(o.sub ? o.sub() : qs, o);
      math(app);
    };
    draw();
  };
  const quiz = (course, n) => {
    const cid = course.id, c = course.chapters.find(x => x.n === +n); if (!c) return courseHome(course);
    const nxt = course.chapters.find(x => x.n === c.n + 1);
    runQuiz(c.quiz, { title: `Тест по главе ${c.n}. ${c.title}`, backHref: `#/${cid}/c${c.n}-${c.steps.length}`,
      nextHref: nxt ? `#/${cid}/c${nxt.n}-1` : `#/${cid}/exam`, nextText: nxt ? `Перейти к главе ${nxt.n}` : 'Итоговый экзамен',
      onFinish: (good, stars) => { const st = S_(cid), prev = st.quiz[c.n] || { best: 0, stars: 0 };
        st.quiz[c.n] = { best: Math.max(prev.best, good), stars: Math.max(prev.stars, stars) }; save();
        return prev.best && good > prev.best ? `Это лучше прошлой попытки (было ${prev.best}).` : ''; } });
    document.title = `Тест: ${c.title} — ${SITE}`;
  };
  const exam = course => {
    const cid = course.id, pool = course.chapters.flatMap(c => c.quiz.filter(q => q.type !== 'match').map(q => Object.assign({}, q, { q: `<span class="q-from">Глава ${c.n}</span>` + q.q })));
    const pick = () => shuffle(pool, Date.now() % 99991).slice(0, 20);
    runQuiz(pick(), { title: 'Итоговый экзамен. ' + course.title, sub: pick, backHref: `#/${cid}`, nextHref: `#/${cid}`, nextText: 'Вернуться к оглавлению',
      onFinish: good => { const st = S_(cid), prev = st.exam || 0; st.exam = Math.max(prev, good); save(); return prev && good > prev ? `Это лучше прошлой попытки (было ${prev}).` : ''; } });
    document.title = 'Итоговый экзамен — ' + course.title;
  };

  /* ---------- словарь, формулы ---------- */
  const glossary = course => {
    const items = course.chapters.flatMap(c => (c.terms || []).map(([t, d]) => ({ t, d, c }))).sort((a, b) => a.t.localeCompare(b.t, 'ru'));
    app.innerHTML = `<div class="wrap"><div class="page"><h1>Словарь терминов</h1><p class="lead">${items.length} терминов курса «${esc(course.title)}». Ссылка после определения ведёт к главе, где термин объясняется.</p>
      <input class="search" id="gs" type="search" placeholder="Найти термин" aria-label="Найти термин"><dl class="gloss"></dl></div></div>`;
    const dl = app.querySelector('dl'), inp = app.querySelector('input');
    const draw = () => { const q = inp.value.trim().toLowerCase();
      dl.innerHTML = items.filter(x => !q || x.t.toLowerCase().includes(q) || x.d.toLowerCase().includes(q)).map(x => `<dt>${x.t}</dt><dd>${x.d} <a href="#/${course.id}/c${x.c.n}-1">глава ${x.c.n}</a></dd>`).join('') || '<p class="muted">Ничего не нашлось. Попробуй другое слово.</p>'; math(dl); };
    inp.oninput = draw; draw(); document.title = 'Словарь — ' + course.title;
  };
  const formulas = course => {
    const ttl = course.formulasTitle || 'Формулы и правила';
    app.innerHTML = `<div class="wrap"><div class="page cheat"><h1>${ttl}</h1><p class="lead">Главное из каждой главы на одной странице. Удобно открыть перед семинаром.</p>
      ${course.chapters.filter(c => c.formulas && c.formulas.length).map(c => `<h2>${c.n}. ${c.title}</h2>${c.formulas.map(([nm, fm]) => `<div class="cheat-row"><div class="nm">${nm}</div><div class="fm">${fm.trim().startsWith('<') || !/[\\^_{}=]/.test(fm) ? fm : `$$${fm}$$`}</div></div>`).join('')}`).join('')}</div></div>`;
    math(app); document.title = ttl + ' — ' + course.title;
  };

  /* ---------- аккаунт ---------- */
  const account = () => {
    cur = { course: null, view: 'account' }; renderTop();
    const u = A.user;
    app.innerHTML = `<div class="wrap"><div class="page narrow"><h1>Аккаунт</h1>
      ${u ? `<form id="nf" class="fld-row"><label class="fld" for="nn">Имя<input id="nn" value="${esc(u.displayName || '')}" autocomplete="name"></label><button class="btn ghost" type="submit">Сохранить имя</button></form>
      <p class="muted">Почта: ${esc(u.email)}</p>
      <div class="btn-row"><button class="btn ghost" id="out" type="button">Выйти из аккаунта</button></div>` : '<p class="muted">Вход не подключён: прогресс хранится только в этом браузере.</p>'}
      <h2 class="h-sec">Сбросить прогресс</h2><p>Удалит отметки о прочитанных параграфах и оценки за тесты и экзамены во всех курсах${u ? ', в том числе в аккаунте' : ''}.</p>
      <button class="btn ghost danger" id="reset" type="button">Сбросить прогресс</button></div></div>`;
    app.querySelector('#nf')?.addEventListener('submit', async e => { e.preventDefault(); const v = app.querySelector('#nn').value.trim(); if (!v) return; try { await A.rename(v); toast('Имя сохранено'); renderTop(); } catch (err) { toast(A.message(err)); } });
    app.querySelector('#out')?.addEventListener('click', () => A.signOut());
    const rb = app.querySelector('#reset'); let armed = false;
    rb.onclick = () => { if (!armed) { armed = true; rb.textContent = 'Нажми ещё раз, чтобы сбросить'; return; } all = {}; save(); toast('Прогресс сброшен'); rb.textContent = 'Сбросить прогресс'; armed = false; };
    document.title = 'Аккаунт — ' + SITE;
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
    app.querySelector('.page').innerHTML = `<h1>Ученики</h1><p class="lead">Зарегистрировано: ${rows.length}. Данные обновляются при открытии страницы.</p>
      <div class="tbl-wrap"><table class="tbl admin-tbl"><thead><tr><th rowspan="2">Имя</th><th rowspan="2">Почта</th><th rowspan="2">Последний вход</th>${ready.map(c => `<th colspan="4">${esc(c.short || c.title)}</th>`).join('')}</tr>
      <tr>${ready.map(() => '<th>Прочитано §</th><th>Тесты сданы</th><th>Средняя оценка</th><th>Экзамен</th>').join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.name || '—')}</td><td>${esc(r.email || '')}</td><td>${fmtD(r.lastSeen)}</td>${ready.map(c => {
        const p = Object.assign(blank(), r.progress[c.id] || {}), q = Object.values(p.quiz), total = c.chapters.reduce((s, x) => s + x.steps.length, 0);
        const read = c.chapters.reduce((s, x) => s + Math.min((p.seen[x.n] || []).length, x.steps.length), 0);
        const avg = q.length ? (q.reduce((s, x) => s + gradeOf(x.stars), 0) / q.length).toFixed(1).replace('.', ',') : '—';
        return `<td>${read} из ${total}</td><td>${q.filter(x => x.stars > 0).length} из ${c.chapters.length}</td><td>${avg}</td><td>${p.exam ? `${p.exam} из 20` : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    document.title = 'Ученики — ' + SITE;
  };

  /* ---------- маршрутизация ---------- */
  const route = async () => {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    window.scrollTo(0, 0);
    if (!A.ready) { app.innerHTML = '<div class="wrap"><p class="muted loading">Загрузка…</p></div>'; return; }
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
    if (!course.chapters || !course.chapters.length) { app.innerHTML = '<div class="wrap"><p class="muted loading">Открываю курс…</p></div>';
      try { await loadCourse(course); } catch (err) { app.innerHTML = `<div class="wrap"><p class="loading">${esc(err.message)}. Обнови страницу.</p></div>`; return; } }
    const p = parts[1] || '', m = p.match(/^c(\d+)-(\d+)$/), q = p.match(/^q(\d+)$/);
    if (m) chapter(course, m[1], m[2]);
    else if (q) quiz(course, q[1]);
    else if (p === 'exam') exam(course);
    else if (p === 'glossary') glossary(course);
    else if (p === 'formulas') formulas(course);
    else courseHome(course);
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
