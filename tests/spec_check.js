// Verilen formül şartnamesinin (efektif özellik, bölge geçişleri, sigmoid gol) birebir referans simülasyonu.
// Amaç: şartnamenin kendi sabitlerinin kendi 4 hedefini tutturup tutturmadığını ölçmek. node tests/spec_check.js
let seed = 12345; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const sg = x => 1 / (1 + Math.exp(-x)); const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const N = () => { let z = 0; for (let i = 0; i < 12; i++) z += R(); return z - 6; };
const K = ['tackling', 'positioning', 'strength', 'decisions', 'jumping', 'passing', 'vision', 'workrate', 'stamina', 'dribbling', 'pace', 'agility', 'finishing', 'composure', 'gk'];
const W = { DC: [.75, .2, .05], FB: [.6, .3, .1], MC: [.25, .55, .2], FW: [0, .2, .8] };
const SHAPE = ['DC', 'DC', 'FB', 'FB', 'MC', 'MC', 'MC', 'MC', 'FW', 'FW'];
function team(level, sd) { const ps = SHAPE.map(pos => { const a = {}; K.forEach(k => a[k] = cl(Math.round(level + sd * N()), 1, 20)); return { a, w: W[pos], cond: 1, morale: 0, cons: cl(Math.round(10 + 4 * N()), 1, 20) }; }); const gk = { a: {}, cond: 1, morale: 0, cons: 10 }; K.forEach(k => gk.a[k] = cl(Math.round(level + sd * N()), 1, 20)); return { ps, gk, shots: 0, goals: 0 }; }
function eff(p, k) { return p.a[k] * (0.65 + 0.35 * p.cond) * (1 + 0.08 * p.morale) * p.F; }
function zones(t) { let s = 0, o = 0, h = 0; for (const p of t.ps) { const d = .3 * eff(p, 'tackling') + .25 * eff(p, 'positioning') + .2 * eff(p, 'strength') + .15 * eff(p, 'decisions') + .1 * eff(p, 'jumping'); const m = .3 * eff(p, 'passing') + .25 * eff(p, 'vision') + .2 * eff(p, 'decisions') + .15 * eff(p, 'workrate') + .1 * eff(p, 'stamina'); const a = .25 * eff(p, 'dribbling') + .25 * eff(p, 'pace') + .2 * eff(p, 'vision') + .15 * eff(p, 'agility') + .15 * eff(p, 'decisions'); s += p.w[0] * d; o += p.w[1] * m; h += p.w[2] * a; } return [s, o, h]; }
function shot(att, dfn, C) { att.shots++; const sh = att.ps[Math.floor(R() * 10)]; const q = .45 * eff(sh, 'finishing') + .3 * eff(sh, 'composure') + .15 * eff(sh, 'decisions') + .1 * eff(sh, 'strength'); const g = dfn.gk; const qk = .5 * eff(g, 'gk') + .25 * eff(g, 'agility') + .25 * eff(g, 'positioning'); if (R() < cl(sg(C - 1.95 + .11 * (q - qk)), .03, .45)) att.goals++; }
function match(H, A, C, pact) { for (const t of [H, A]) { for (const p of [...t.ps, t.gk]) { const sd = .12 * (1 - (p.cons - 1) / 25); p.F = cl(1 + sd * N(), .82, 1.18); p.cond = 1; } }
  for (let m = 0; m < 90; m++) { for (const t of [H, A]) for (const p of t.ps) p.cond = Math.max(.25, p.cond - .0055 * (1.25 - .025 * p.a.stamina));
    if (R() > pact) continue; const zh = zones(H), za = zones(A); const hp = R() < sg(.05 + .04 * (zh[1] - za[1])); const [at, df, az, dz] = hp ? [H, A, zh, za] : [A, H, za, zh];
    if (R() > sg(1.10 + .04 * (az[0] - .65 * dz[2]))) { shot(df, at, C); continue; } if (R() > sg(.05 * (az[1] - dz[1]))) continue; if (R() < sg(-.45 + .05 * (az[2] - dz[0]))) shot(at, df, C); } }
function run(lA, lB, n, C, pact) { let g = 0, s = 0, hw = 0, aw = 0, d = 0; for (let i = 0; i < n; i++) { const H = team(lA, 2), A = team(lB, 2); match(H, A, C || 0, pact || .44); g += H.goals + A.goals; s += H.shots + A.shots; if (H.goals > A.goals) hw++; else if (H.goals < A.goals) aw++; else d++; } return { gol: +(g / n).toFixed(2), sutTakim: +(s / n / 2).toFixed(1), evG: +(hw / n * 100).toFixed(1), dep: +(aw / n * 100).toFixed(1), ber: +(d / n * 100).toFixed(1) }; }
if (require.main === module) {
  console.log('Şartname sabitleriyle eşit takımlar (1000 maç):', JSON.stringify(run(12, 12, 1000)));
  const st = run(16, 10, 1000); console.log('16 vs 10 (güçlü evinde):', JSON.stringify(st), '→ güçlü galibiyet %' + st.evG);
  const sa = run(10, 16, 1000); console.log('10 vs 16 (güçlü deplasmanda):', JSON.stringify(sa), '→ güçlü galibiyet %' + sa.dep);
}
module.exports = { run };
