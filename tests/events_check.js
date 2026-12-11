// Olay oranları (faul/kart/korner/penaltı/sakatlık) vs. hedef aralıklar — node tests/events_check.js [maç]
const CM = require('../src/core.js'); const N = +process.argv[2] || 800;
CM.newGame('Test', 31); const G = CM.G; const ts = G.leagues[0].teams.map(id => G.teams[id]); ts.forEach(t => CM.autoSelect(t, true));
const og = CM.Match.prototype.goal; const gk = {}; CM.Match.prototype.goal = function (...a) { gk[this._kind || 'open'] = (gk[this._kind || 'open'] || 0) + 1; return og.apply(this, a); };
let y = 0, r = 0, c = 0, pen = 0, penG = 0, inj = 0, g = 0; const rnd = (() => { let s = 5; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
for (let i = 0; i < N; i++) { const h = ts[Math.floor(rnd() * ts.length)]; let a; do { a = ts[Math.floor(rnd() * ts.length)]; } while (a === h);
  const m = new CM.Match(h, a, { commentary: true }).runToEnd(); y += m.h.stats.yc + m.a.stats.yc; r += m.h.stats.rc + m.a.stats.rc; c += m.h.stats.corners + m.a.stats.corners; g += m.h.goals + m.a.goals;
  for (const e of m.events) { if (e.type === 'pen') pen++; if (e.type === 'injury') inj++; } }
penG = gk.pen || 0;
const f = (v, d) => (v / N).toFixed(d || 2);
console.log('sarı/maç', f(y), '[3.2–4.5] | kırmızı/maç', f(r), '[~0.16] | korner/maç', f(c), '[9–11] | penaltı/maç', f(pen), '[~0.28] | penaltı gol dönüşümü %' + (pen ? (penG / pen * 100).toFixed(0) : '-'), '[75–78] | sakatlık/maç', f(inj), '[0.20–0.25] | gol/maç', f(g));
console.log('korner golü payı (gol içinde) %', ((gk.corner || 0) / g * 100).toFixed(1), '| gol türleri', JSON.stringify(gk));
