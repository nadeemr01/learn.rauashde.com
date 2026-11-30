/* Аккаунты и синхронизация прогресса через Firebase (Auth + Firestore).
   Если firebase-config.js ещё не заполнен, сайт работает в режиме настройки (без входа). */
(function () {
  const cfg = window.FIREBASE_CONFIG;
  const A = { ready: false, enabled: !!(cfg && cfg.apiKey), user: null, admin: false, listeners: [] };
  let auth, db, pushT;

  const ERR = {
    'auth/invalid-email': 'Почта записана с ошибкой.',
    'auth/missing-email': 'Введи почту.',
    'auth/user-not-found': 'Такого аккаунта нет. Проверь почту или зарегистрируйся.',
    'auth/wrong-password': 'Неверный пароль.',
    'auth/invalid-credential': 'Неверная почта или пароль.',
    'auth/invalid-login-credentials': 'Неверная почта или пароль.',
    'auth/email-already-in-use': 'Эта почта уже зарегистрирована. Войди или восстанови пароль.',
    'auth/weak-password': 'Пароль слишком короткий: нужно хотя бы 6 символов.',
    'auth/too-many-requests': 'Слишком много попыток. Подожди пару минут и попробуй снова.',
    'auth/network-request-failed': 'Нет связи с сервером. Проверь интернет.',
    'auth/missing-password': 'Введи пароль.'
  };
  A.message = e => ERR[e && e.code] || ('Не получилось: ' + ((e && e.message) || 'неизвестная ошибка'));

  A.onChange = fn => { A.listeners.push(fn); if (A.ready) fn(A.user); };
  const emit = () => A.listeners.forEach(fn => fn(A.user));

  if (!A.enabled) { A.ready = true; window.Auth = A; return; }

  firebase.initializeApp(cfg);
  auth = firebase.auth(); auth.languageCode = 'ru';
  db = firebase.firestore();

  auth.onAuthStateChanged(async u => {
    A.user = u; A.admin = false;
    if (u) {
      try { A.admin = (await db.collection('admins').doc(u.uid).get()).exists; } catch (_) {}
      db.collection('users').doc(u.uid).set({ name: u.displayName || '', email: u.email, lastSeen: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    }
    A.ready = true; emit();
  });

  A.signIn = (email, pass) => auth.signInWithEmailAndPassword(email.trim(), pass);
  A.signUp = async (name, email, pass) => {
    const c = await auth.createUserWithEmailAndPassword(email.trim(), pass);
    await c.user.updateProfile({ displayName: name.trim() });
    await db.collection('users').doc(c.user.uid).set({ name: name.trim(), email: c.user.email, createdAt: firebase.firestore.FieldValue.serverTimestamp(), lastSeen: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
    A.user = auth.currentUser; emit();
  };
  A.reset = email => auth.sendPasswordResetEmail(email.trim());
  A.signOut = () => auth.signOut();
  A.rename = async name => { await auth.currentUser.updateProfile({ displayName: name }); await db.collection('users').doc(A.user.uid).set({ name }, { merge: true }); };

  /* прогресс: один документ progress/{uid} = { courses: {id: state}, updatedAt } */
  A.load = async () => {
    if (!A.user) return null;
    const d = await db.collection('progress').doc(A.user.uid).get();
    return d.exists ? (d.data().courses || {}) : {};
  };
  A.push = all => {
    if (!A.user) return;
    clearTimeout(pushT);
    pushT = setTimeout(() => {
      const clean = JSON.parse(JSON.stringify(all));
      db.collection('progress').doc(A.user.uid).set({ courses: clean, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
    }, 1200);
  };

  /* только для администратора (правила Firestore проверяют коллекцию admins) */
  A.adminData = async () => {
    const [us, ps] = await Promise.all([db.collection('users').get(), db.collection('progress').get()]);
    const est = { serverTimestamps: 'estimate' };
    const prog = {}; ps.forEach(d => { prog[d.id] = d.data(est); });
    const out = []; us.forEach(d => out.push(Object.assign({ uid: d.id }, d.data(est), { progress: (prog[d.id] || {}).courses || {}, updatedAt: (prog[d.id] || {}).updatedAt })));
    return out;
  };

  window.Auth = A;
})();
