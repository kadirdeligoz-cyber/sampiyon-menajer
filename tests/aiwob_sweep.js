// Yapay zekâ WIBWOB kalibrasyonu: aiWob + seçim olasılıklarını denge bantlarına karşı tara.
// node tests/aiwob_sweep.js <aiWob> <seed,seed> [comp,back5,press] [sezon]
const CM = require('../src/core.js'); const w = +process.argv[2]; const seeds = (process.argv[3] || '7,11').split(',').map(Number);
const P = process.argv[4] ? process.argv[4].split(',').map(Number) : null; const S = +process.argv[5] || 4; if (process.argv[6]) Object.assign(CM.CAL, JSON.parse(process.argv[6]));
for (const seed of seeds) { CM.CAL.aiWob = w; if (P) CM.CAL.aiWobP = { comp: P[0], back5: P[1], press: P[2] }; const r = CM.balanceRun({ seasons: S, seed }); const bad = r.checks.filter(c => !c.ok);
  console.log(`aiWob=${w} P=${P || 'varsayılan'} seed=${seed}: ${r.checks.length - bad.length}/${r.checks.length}` + bad.map(c => ` | ${c.label} ${(+c.v).toFixed(3)} [${(+c.lo).toFixed(3)}–${(+c.hi).toFixed(3)}]`).join('')); }
