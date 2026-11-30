# В клетку — учебные курсы

Статический сайт (GitHub Pages) с интерактивными курсами. Адрес: https://learn.rauashde.com

- `index.html` — оболочка; `js/app.js` — маршруты, главы, квизы, аккаунт, страница «Ученики».
- `js/courses.js` — список курсов. Новый курс: файлы глав в `courses/<id>/`, запись в `COURSES` со статусом `ready`.
- `js/auth.js` + `js/firebase-config.js` — вход (Firebase Auth) и синхронизация прогресса (Firestore).
- `firestore.rules` — правила доступа к данным (вставляются в консоли Firebase → Firestore → Rules).
