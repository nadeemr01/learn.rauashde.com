/* Математика тренажёра: описательная статистика, МНК, распределения, тесты остатков, ряды. */
(function () {
  const S = {};

  S.sum = a => a.reduce((s, v) => s + v, 0);
  S.mean = a => S.sum(a) / a.length;
  S.varPop = a => { const m = S.mean(a); return S.sum(a.map(v => (v - m) ** 2)) / a.length; };
  S.varSample = a => { const m = S.mean(a); return S.sum(a.map(v => (v - m) ** 2)) / (a.length - 1); };
  S.cov = (x, y) => { const mx = S.mean(x), my = S.mean(y); return S.sum(x.map((v, i) => (v - mx) * (y[i] - my))) / x.length; };
  S.corr = (x, y) => {
    const mx = S.mean(x), my = S.mean(y);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < x.length; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  };

  /* ---------- парная регрессия ---------- */
  S.ols = (x, y) => {
    const n = x.length, mx = S.mean(x), my = S.mean(y);
    let sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
    const a1 = sxx ? sxy / sxx : 0, a0 = my - a1 * mx;
    const yhat = x.map(v => a0 + a1 * v), e = y.map((v, i) => v - yhat[i]);
    const SR = S.sum(e.map(v => v * v)), ST = S.sum(y.map(v => (v - my) ** 2));
    const s2 = n > 2 ? SR / (n - 2) : NaN, s = Math.sqrt(s2);
    const sa1 = s / Math.sqrt(sxx), sa0 = s * Math.sqrt(S.sum(x.map(v => v * v)) / n) / Math.sqrt(sxx);
    return { n, a0, a1, mx, my, sxx, yhat, e, SR, ST, R2: ST ? 1 - SR / ST : 0, s2, s, sa1, sa0, t1: a1 / sa1, t0: a0 / sa0 };
  };
  S.sse = (x, y, a0, a1) => S.sum(x.map((v, i) => (y[i] - a0 - a1 * v) ** 2));

  /* ---------- матрицы ---------- */
  S.T = A => A[0].map((_, j) => A.map(r => r[j]));
  S.mul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
  S.inv = A => {
    const n = A.length, M = A.map((r, i) => [...r, ...A.map((_, j) => (i === j ? 1 : 0))]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      [M[c], M[p]] = [M[p], M[c]];
      const d = M[c][c]; for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(r => r.slice(n));
  };
  /* МНК в матричной форме: X — строки наблюдений (с единицей в начале), y — вектор */
  S.olsM = (X, y) => {
    const Xt = S.T(X), XtX = S.mul(Xt, X), C = S.inv(XtX);
    if (!C) return null;
    const b = S.mul(C, S.mul(Xt, y.map(v => [v]))).map(r => r[0]);
    const yhat = X.map(r => r.reduce((s, v, k) => s + v * b[k], 0));
    const e = y.map((v, i) => v - yhat[i]), n = y.length, k = X[0].length - 1;
    const SR = S.sum(e.map(v => v * v)), my = S.mean(y), ST = S.sum(y.map(v => (v - my) ** 2));
    const s2 = SR / (n - k - 1);
    const se = C.map((r, i) => Math.sqrt(s2 * r[i]));
    return { b, yhat, e, SR, ST, R2: 1 - SR / ST, s2, se, t: b.map((v, i) => v / se[i]), C, n, k };
  };

  /* ---------- распределения ---------- */
  const lgamma = z => {
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
    z -= 1; let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  };
  const betacf = (a, b, x) => {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
    for (let m = 1; m <= 200; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  };
  S.ibeta = (a, b, x) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  };
  S.tPdf = (t, k) => Math.exp(lgamma((k + 1) / 2) - lgamma(k / 2) - 0.5 * Math.log(k * Math.PI) - (k + 1) / 2 * Math.log(1 + t * t / k));
  /* p-значение двустороннее: P(|T|>|t|) */
  S.tP2 = (t, k) => S.ibeta(k / 2, 0.5, k / (k + t * t));
  /* критическая точка двусторонняя: P(|T|>t)=alpha */
  S.tCrit = (alpha, k) => { let lo = 0, hi = 1000; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (S.tP2(m, k) > alpha) lo = m; else hi = m; } return (lo + hi) / 2; };
  S.normPdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  S.normCdf = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
  /* правый хвост F(k1,k2) */
  S.fP = (F, k1, k2) => S.ibeta(k2 / 2, k1 / 2, k2 / (k2 + k1 * F));
  S.fCrit = (alpha, k1, k2) => { let lo = 0, hi = 1e4; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (S.fP(m, k1, k2) > alpha) lo = m; else hi = m; } return (lo + hi) / 2; };

  /* ---------- тесты остатков ---------- */
  S.rank = a => {
    const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length);
    for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = avg; i = j + 1; }
    return r;
  };
  S.spearman = (x, y) => { const rx = S.rank(x), ry = S.rank(y), n = x.length;
    const D2 = S.sum(rx.map((v, i) => (v - ry[i]) ** 2)); return { r: 1 - 6 * D2 / (n * (n * n - 1)), D2 }; };
  S.dw = e => { let num = 0; for (let t = 1; t < e.length; t++) num += (e[t] - e[t - 1]) ** 2; return num / S.sum(e.map(v => v * v)); };
  /* фрагмент таблицы Спирмена из лекции (alpha=0,05 и 0,01) */
  S.spearmanCrit = n => {
    const T = { 5: [0.94, null], 6: [0.85, null], 7: [0.78, 0.94], 8: [0.72, 0.88], 9: [0.68, 0.83], 10: [0.64, 0.79], 11: [0.61, 0.76],
      12: [0.58, 0.73], 13: [0.56, 0.70], 14: [0.54, 0.68], 15: [0.52, 0.66], 16: [0.50, 0.64], 17: [0.48, 0.62], 18: [0.47, 0.60],
      19: [0.46, 0.58], 20: [0.45, 0.57], 21: [0.44, 0.56], 22: [0.43, 0.54], 23: [0.42, 0.53], 24: [0.41, 0.52], 25: [0.39, 0.51],
      26: [0.39, 0.50], 27: [0.38, 0.49], 28: [0.38, 0.48], 29: [0.37, 0.48], 30: [0.36, 0.47], 35: [0.33, 0.43], 40: [0.31, 0.40] };
    if (T[n]) return T[n];
    const keys = Object.keys(T).map(Number).sort((a, b) => a - b); let best = keys[0];
    for (const k of keys) if (k <= n) best = k; return T[best];
  };
  /* таблица Дарбина–Уотсона (alpha=0,05) из лекции: n -> [dL1,dU1,dL2,dU2] */
  S.dwTable = {
    6: [0.61, 1.40, null, null], 7: [0.70, 1.36, 0.47, 1.90], 8: [0.76, 1.33, 0.56, 1.78], 9: [0.82, 1.32, 0.63, 1.70],
    10: [0.88, 1.32, 0.70, 1.64], 11: [0.93, 1.32, 0.66, 1.60], 12: [0.97, 1.33, 0.81, 1.58], 13: [1.01, 1.34, 0.86, 1.56],
    14: [1.05, 1.35, 0.91, 1.55], 15: [1.08, 1.36, 0.95, 1.54], 16: [1.10, 1.37, 0.98, 1.54], 17: [1.13, 1.38, 1.02, 1.54],
    18: [1.16, 1.39, 1.05, 1.53], 19: [1.18, 1.40, 1.08, 1.53], 20: [1.20, 1.41, 1.10, 1.54], 22: [1.24, 1.43, 1.15, 1.54],
    24: [1.27, 1.45, 1.19, 1.55], 25: [1.29, 1.45, 1.21, 1.55], 26: [1.30, 1.46, 1.22, 1.55], 28: [1.33, 1.48, 1.26, 1.56], 30: [1.35, 1.49, 1.28, 1.57]
  };
  S.dwBounds = (n, k) => {
    const keys = Object.keys(S.dwTable).map(Number); let best = keys[0];
    for (const kk of keys) if (Math.abs(kk - n) < Math.abs(best - n)) best = kk;
    const r = S.dwTable[best]; return k === 2 ? { dL: r[2], dU: r[3], n: best } : { dL: r[0], dU: r[1], n: best };
  };
  S.dwVerdict = (DW, dL, dU) => {
    if (DW < dL) return { zone: 'pos', text: 'положительная автокорреляция' };
    if (DW < dU) return { zone: 'unk', text: 'зона неопределённости' };
    if (DW <= 4 - dU) return { zone: 'ok', text: 'автокорреляции нет' };
    if (DW <= 4 - dL) return { zone: 'unk', text: 'зона неопределённости' };
    return { zone: 'neg', text: 'отрицательная автокорреляция' };
  };
  S.jb = e => { const n = e.length, m = S.mean(e), s = Math.sqrt(S.varPop(e));
    const Sk = S.sum(e.map(v => ((v - m) / s) ** 3)) / n, K = S.sum(e.map(v => ((v - m) / s) ** 4)) / n;
    const JB = n / 6 * (Sk * Sk + (K - 3) ** 2 / 4); return { Sk, K, JB, p: Math.exp(-0.5 * JB) }; };

  /* ---------- временные ряды ---------- */
  S.acf = (y, tau) => { const n = y.length; if (tau === 0) return 1; return S.corr(y.slice(0, n - tau), y.slice(tau)); };
  S.movingAvg = (y, m) => {
    const n = y.length, out = new Array(n).fill(null);
    if (m % 2 === 1) { const p = (m - 1) / 2; for (let t = p; t < n - p; t++) out[t] = S.mean(y.slice(t - p, t + p + 1)); }
    else { const p = m / 2; for (let t = p; t < n - p; t++) { let s = 0.5 * y[t - p] + 0.5 * y[t + p]; for (let i = t - p + 1; i < t + p; i++) s += y[i]; out[t] = s / m; } }
    return out;
  };
  /* линейная модель Брауна; начальные условия по регрессии на время */
  S.brown = (y, alpha) => {
    const n = y.length, t = y.map((_, i) => i + 1), reg = S.ols(t, y), b = (1 - alpha) / alpha;
    let S1 = reg.a0 - b * reg.a1, S2 = reg.a0 - 2 * b * reg.a1;
    let a0 = 2 * S1 - S2, a1 = alpha / (1 - alpha) * (S1 - S2);
    const fc = [], e = [], A0 = [], A1 = [];
    for (let i = 0; i < n; i++) {
      const f = a0 + a1; fc.push(f); e.push(y[i] - f);
      S1 = alpha * y[i] + (1 - alpha) * S1; S2 = alpha * S1 + (1 - alpha) * S2;
      a0 = 2 * S1 - S2; a1 = alpha / (1 - alpha) * (S1 - S2); A0.push(a0); A1.push(a1);
    }
    const SSE = S.sum(e.slice(1).map(v => v * v));
    return { fc, e, SSE, a0, a1, reg, forecast: k => a0 + a1 * k };
  };
  S.expSmooth = (y, alpha) => { const out = [y[0]]; for (let i = 1; i < y.length; i++) out.push(alpha * y[i] + (1 - alpha) * out[i - 1]); return out; };

  /* ---------- случайные числа с зерном ---------- */
  S.rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  S.gauss = r => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* ---------- форматирование по-русски ---------- */
  S.fmt = (v, d = 2) => {
    if (v === null || v === undefined || !isFinite(v)) return '—';
    const s = Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d);
    return s.replace('-', '−').replace('.', ',');
  };
  S.tex = (v, d = 2) => S.fmt(v, d).replace('−', '-').replace(',', '{,}');

  window.S = S;
})();
