// Denge kalibrasyonu: node tests/balance.js [sezon] [maç]
// 1) Çok sezonlu otomatik simülasyon (lig istatistikleri, hedef aralıklar)
// 2) Kontrollü deneyler: aynı iki takım, tek değişken; xG farkı ve maç başı puan
const CM = require('../src/core.js');
const SEASONS = process.argv[2] != null ? +process.argv[2] : 2; const N = +process.argv[3] || 600;
if (SEASONS) { const r = CM.balanceRun({ seasons: SEASONS, seed: 7 });
console.log('== ' + SEASONS + ' sezon otomatik simülasyon (' + r.secs + ' sn)');
for (const c of r.checks) console.log((c.ok ? '✔' : '✘') + ' ' + c.label + ': ' + c.v + (c.real != null ? '  gerçek ' + c.real : '') + '  [' + c.lo + '–' + c.hi + ']');
console.log('Spearman', JSON.stringify(r.rho), '| ilk-11 ort. (ilk→son sezon)', JSON.stringify(r.inflation)); }

const g = CM.newGame('Deney', 99); const id = n => Object.keys(g.teams).find(k => g.teams[k].name === n);
const A = g.teams[id('Samsunspor')], B = g.teams[id('Göztepe')];
A.formation = '4-3-3'; CM.autoSelect(A, true); // kanat oyuncusu olan diziliş
function run(label, setup, n) {
  n = n || N; let pts = 0, xgd = 0, gd = 0, sh = 0;
  for (let i = 0; i < n; i++) {
    const home = i % 2 === 0; const ctx = (setup && setup()) || {};
    const m = home ? new CM.Match(A, B, {}) : new CM.Match(B, A, {});
    const s = home ? m.h : m.a, o = home ? m.a : m.h;
    if (ctx.ins) s.ins = Object.assign({}, CM.insOf(null), ctx.ins); if (ctx.oins) o.ins = Object.assign({}, CM.insOf(null), ctx.oins);
    m.calc(s); m.calc(o); m.runToEnd();
    pts += s.goals > o.goals ? 3 : s.goals === o.goals ? 1 : 0; xgd += s.stats.xg - o.stats.xg; gd += s.goals - o.goals; sh += s.stats.shots;
  }
  const row = { label, ppm: pts / n, xgd: xgd / n, gd: gd / n, sh: sh / n };
  console.log(label.padEnd(44) + ' puan/maç ' + row.ppm.toFixed(2) + ' · xG farkı ' + (row.xgd >= 0 ? '+' : '') + row.xgd.toFixed(2) + ' · şut ' + row.sh.toFixed(1));
  return row;
}
const asUser = on => { g.userTeam = on ? A.id : 'none'; };
console.log('\n== Kontrollü deneyler (' + N + ' maç, ' + A.name + ' vs ' + B.name + ', ev/deplasman dönüşümlü)');
asUser(false); CM.staffR(A); CM.staffR(B);
const c0 = A.staffR.c; A.staffR.c = 5; const coLo = run('Hoca 5/20 (yapay zekâ)');
A.staffR.c = 18; const coHi = run('Hoca 18/20 (yapay zekâ)'); A.staffR.c = c0;
asUser(true); CM.teState(A);
A.te.fam = 25; const teLo = run('Taktiksel Etkinlik düşük (anlama 25)', () => ({ ins: {} }));
A.te.fam = 95; const teHi = run('Taktiksel Etkinlik yüksek (anlama 95)', () => ({ ins: {} }));
A.te.fam = 60;
const base = run('Temel (normal talimatlar)', () => ({ ins: {}, oins: {} }));
const rbHi = run('Kanatlar arkaya · rakip çizgisi önde', () => ({ ins: { runs: 1 }, oins: { line: 1 } }));
const rbHi0 = run('Karışık · rakip çizgisi önde', () => ({ ins: { runs: 0 }, oins: { line: 1 } }));
const rbLo = run('Kanatlar arkaya · rakip derin', () => ({ ins: { runs: 1 }, oins: { line: -1 } }));
const rbLo0 = run('Karışık · rakip derin', () => ({ ins: { runs: 0 }, oins: { line: -1 } }));
const rf = run('Kanatlar ayağa · rakip normal', () => ({ ins: { runs: -1 }, oins: {} }));
const shD = run('Uzaktan şut sık · rakip derin', () => ({ ins: { shoot: 1 }, oins: { line: -1, press: -1 } }));
const shD0 = run('Uzaktan şut normal · rakip derin', () => ({ ins: { shoot: 0 }, oins: { line: -1, press: -1 } }));
const shN = run('Uzaktan şut sık · rakip normal', () => ({ ins: { shoot: 1 }, oins: {} }));
const shL = run('Uzaktan şut az · rakip normal', () => ({ ins: { shoot: -1 }, oins: {} }));
const sl = CM.FORMATIONS[A.formation].slots; A.moves = { f: A.formation, m: {} }; sl.forEach((x, i) => { if (/^(AMR|AML|MR|ML)$/.test(x)) A.moves.m[i] = 'f'; });
const mvF = run('Kanatlara ileri koşu oku', () => ({ ins: {}, oins: {} })); A.moves = null;
console.log('\n== Özet (fark = puan/maç)');
const d = (a, b) => (a.ppm - b.ppm >= 0 ? '+' : '') + (a.ppm - b.ppm).toFixed(2) + ' (xG ' + (a.xgd - b.xgd >= 0 ? '+' : '') + (a.xgd - b.xgd).toFixed(2) + ')';
console.log('Hoca 18 vs 5:', d(coHi, coLo), '| TE 95 vs 25:', d(teHi, teLo));
console.log('Arkaya koşu: önde çizgiye', d(rbHi, rbHi0), '· derine', d(rbLo, rbLo0), '| Ayağa vs temel', d(rf, base));
console.log('Uzaktan sık: derin bloka', d(shD, shD0), '· normale', d(shN, base), '| az vs temel', d(shL, base), '| ileri koşu oku', d(mvF, base));
