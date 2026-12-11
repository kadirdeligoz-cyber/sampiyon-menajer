// Izgara ↔ ok deneyi: aynı takım, farklı koşu okları (+ topsuz diziliş). node tests/grid_check.js [maç] [rakip]
const CM = require('../src/core.js'); const N = +process.argv[2] || 600;
const g = CM.newGame('Deney', 99); const id = n => Object.keys(g.teams).find(k => g.teams[k].name === n);
if (process.argv[4]) CM.CAL.gridK = +process.argv[4];
const A = g.teams[id('Samsunspor')], B = g.teams[id(process.argv[3] || 'Göztepe')];
CM.setUserTeam(A.id); A.formation = '4-3-3'; CM.autoSelect(A, true); CM.CAL.aiWob = 0;
const sl = CM.FORMATIONS['4-3-3'].slots;
function arrows(spec) { A.moves = { f: A.formation, m: {} }; sl.forEach((s, i) => { if (spec[s]) A.moves.m[i] = spec[s]; }); }
function run(wob) { let pts = 0, gf = 0, ga = 0, xg = 0, xga = 0, cond = 0, wf = 0;
  for (let i = 0; i < N; i++) { const home = i % 2 === 0; const m = new CM.Match(home ? A : B, home ? B : A, {}); const k = home ? 'h' : 'a', ko = home ? 'a' : 'h';
    if (wob) m.setTactics(k, null, null, null, wob); m.runToEnd(); wf += m[k].wideF || 1;
    const us = m[k], th = m[ko]; gf += us.goals; ga += th.goals; xg += us.stats.xg; xga += th.stats.xg; pts += us.goals > th.goals ? 3 : us.goals === th.goals ? 1 : 0; cond += us.on.reduce((a, x) => a + x.cond, 0) / us.on.length; }
  return { puan: +(pts / N).toFixed(2), gol: +(gf / N).toFixed(2), yenen: +(ga / N).toFixed(2), xGfark: +((xg - xga) / N).toFixed(2), kond: +(cond / N).toFixed(1), wideF: +(wf / N).toFixed(3) }; }
const P = (l, o) => console.log(l.padEnd(34), JSON.stringify(o));
arrows({}); P('Ok yok', run());
arrows({ AMR: 'f', AML: 'f' }); P('Kanatlar ileri koşu', run());
arrows({ AMR: 'i', AML: 'i' }); P('Kanatlar içe kat', run());
arrows({ AMR: 'w', AML: 'w' }); P('Kanatlar çizgiye aç', run());
arrows({ MC: 'b' }); P('MC geriye düş', run());
arrows({ AMR: 'f', AML: 'f' }); P('Kanat ileri + 5li blok', run('back5'));
arrows({ AMR: 'f', AML: 'f' }); P('Kanat ileri + yüksek baskı', run('press'));
