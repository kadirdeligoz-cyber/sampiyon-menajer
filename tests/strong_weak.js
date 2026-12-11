// Güçlü-zayıf dengesi: ligin en güçlü 3 takımı, en zayıf 3 takıma karşı (her yönde) — node tests/strong_weak.js [maç/çift]
const CM = require('../src/core.js'); const n = +process.argv[2] || 60;
CM.newGame('Test', 99); const G = CM.G;
for (const L of G.leagues) {
  const ts = L.teams.map(id => G.teams[id]); ts.forEach(t => CM.autoSelect(t, true));
  const sorted = ts.slice().sort((a, b) => CM.teamAvgAbility(b, 11) - CM.teamAvgAbility(a, 11)); const top = sorted.slice(0, 3), bot = sorted.slice(-3);
  const gap = top.reduce((s, t) => s + CM.teamAvgAbility(t, 11), 0) / 3 - bot.reduce((s, t) => s + CM.teamAvgAbility(t, 11), 0) / 3;
  let w = 0, d = 0, l = 0, g = 0, N = 0;
  for (const a of top) for (const b of bot) for (const [h, v] of [[a, b], [b, a]]) for (let i = 0; i < n; i++) {
    const m = new CM.Match(h, v, {}).runToEnd(); const sa = h === a ? m.h.goals : m.a.goals, sb = h === a ? m.a.goals : m.h.goals; g += m.h.goals + m.a.goals; N++;
    if (sa > sb) w++; else if (sa < sb) l++; else d++; }
  console.log(L.id.padEnd(4), 'yetenek farkı', gap.toFixed(1).padStart(5), '| güçlü G %' + (w / N * 100).toFixed(1), 'B %' + (d / N * 100).toFixed(1), 'M %' + (l / N * 100).toFixed(1), '| gol/maç', (g / N).toFixed(2));
}
