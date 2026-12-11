// WIBWOB deneyi: aynı iki takım, aynı diziliş (4-3-3); A topsuz dizilişi değiştirir. node tests/wob_check.js [maç]
const CM = require('../src/core.js'); const N = +process.argv[2] || 800;
const g = CM.newGame('Deney', 99); const id = n => Object.keys(g.teams).find(k => g.teams[k].name === n);
const OPP = process.argv[3] || 'Göztepe'; const A = g.teams[id(process.argv[4] || 'Samsunspor')], B = g.teams[id(OPP)];
CM.setUserTeam(A.id); A.formation = '4-3-3'; CM.autoSelect(A, true); // kullanıcı takımı dizilişini korur; rakip yapay zekâ
CM.CAL.aiWob = 0; // yapay zekâ topsuz diziliş kullanmasın; yalnız deneyin etkisi
function run(wob, bwob) { let pts = 0, gf = 0, ga = 0, xg = 0, xga = 0, cond = 0, n = 0;
  for (let i = 0; i < N; i++) { const home = i % 2 === 0; const m = new CM.Match(home ? A : B, home ? B : A, {}); const k = home ? 'h' : 'a', ko = home ? 'a' : 'h';
    if (wob) m.setTactics(k, null, null, null, wob); if (bwob) m.setTactics(ko, null, null, null, bwob); m.runToEnd();
    const us = m[k], th = m[ko]; gf += us.goals; ga += th.goals; xg += us.stats.xg; xga += th.stats.xg; pts += us.goals > th.goals ? 3 : us.goals === th.goals ? 1 : 0; cond += us.on.reduce((a, x) => a + x.cond, 0) / us.on.length; n++; }
  return { 'puan/maç': +(pts / n).toFixed(2), 'gol': +(gf / n).toFixed(2), 'yenen': +(ga / n).toFixed(2), 'xG fark': +((xg - xga) / n).toFixed(2), 'son kondisyon': +(cond / n).toFixed(1) }; }
console.log('Temel (topsuz = aynı)       ', JSON.stringify(run(null)));
for (const w of ['comp', 'back5', 'press']) console.log(('Topsuz: ' + CM.WOB[w].name).padEnd(28), JSON.stringify(run(w)));
console.log('Rakip kompakt blok, biz aynı ', JSON.stringify(run(null, 'comp')));
console.log('Rakip 5li blok, biz aynı     ', JSON.stringify(run(null, 'back5')));
