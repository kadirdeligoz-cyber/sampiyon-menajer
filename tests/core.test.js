// Çekirdek doğrulama: node tests/core.test.js
const assert = require('assert');
const CM = require('../src/core.js');
let fails = 0;
function t(name, fn) { try { fn(); console.log('✔', name); } catch (e) { fails++; console.log('✘', name, '\n   ', e.message); } }

const g = CM.newGame('Test', 4242);
const SIZES = { ENG: 20, ESP: 20, ITA: 20, GER: 18, TUR: 18 };
t('5 gerçek lig (20/20/20/18/18), toplam 96 kulüp, gerçek oyuncular', () => {
  assert.strictEqual(g.leagues.length, 5);
  g.leagues.forEach(L => assert.strictEqual(L.teams.length, SIZES[L.id], L.id));
  assert.strictEqual(new Set(g.leagues.flatMap(L => L.teams)).size, 96);
  const real = Object.values(g.players).filter(p => p.real).length; assert(real > 1700, 'gerçek oyuncu ' + real);
  const names = g.leagues.flatMap(L => L.teams.map(id => g.teams[id].name));
  ['Arsenal', 'Real Madrid', 'Inter', 'FC Bayern München', 'Galatasaray', 'Fenerbahçe', 'Coventry City', 'Çorum FK'].forEach(n => assert(names.includes(n), n));
  assert.strictEqual(g.season, 2026);
});
t('her takımda 20-25 oyuncu, tüm alanlar dolu', () => {
  for (const L of g.leagues) for (const id of L.teams) {
    const tm = g.teams[id]; assert(tm.players.length >= 21 && tm.players.length <= 26, tm.name + ' ' + tm.players.length);
    for (const pid of tm.players) { const p = g.players[pid];
      for (const k of ['first', 'last', 'age', 'pos', 'pot', 'cond', 'morale', 'form', 'value', 'wage', 'contract']) assert(p[k] !== undefined && p[k] !== null, k);
      assert(CM.ability(p) >= 20 && CM.ability(p) <= 100); }
  }
});
t('büyük kulüpler daha güçlü ve zengin', () => {
  for (const L of g.leagues) {
    const ts = L.teams.map(id => g.teams[id]).sort((a, b) => b.rep - a.rep);
    const top = ts.slice(0, 3), bot = ts.slice(-3);
    const avg = a => a.reduce((s, x) => s + CM.teamAvgAbility(x, 11), 0) / a.length;
    const bud = a => a.reduce((s, x) => s + x.transferBudget, 0) / a.length;
    assert(avg(top) > avg(bot) + 8, L.id + ' güç farkı ' + avg(top).toFixed(1) + ' / ' + avg(bot).toFixed(1));
    assert(bud(top) > bud(bot) * 3, L.id + ' bütçe');
  }
});
t('fikstür: 38 hafta takvimi, çift devre, haftada tek maç, n-1 iç/n-1 dış', () => {
  for (const L of g.leagues) {
    const n = L.teams.length;
    assert.strictEqual(L.fixtures.length, 38);
    assert.strictEqual(L.fixtures.flat().length, n * (n - 1));
    assert.strictEqual(L.fixtures.filter(w => w.length).length, 2 * (n - 1));
    const home = {}, away = {}, pairs = new Set();
    L.fixtures.forEach((w, wi) => {
      if (!w.length) return;
      assert.strictEqual(w.length, n / 2);
      const seen = new Set();
      w.forEach(m => { assert(!seen.has(m.h) && !seen.has(m.a), 'aynı hafta iki maç w' + wi); seen.add(m.h); seen.add(m.a);
        assert.notStrictEqual(m.h, m.a); home[m.h] = (home[m.h] || 0) + 1; away[m.a] = (away[m.a] || 0) + 1;
        const k = m.h + '>' + m.a; assert(!pairs.has(k), 'tekrar ' + k); pairs.add(k); });
      assert.strictEqual(seen.size, n);
    });
    L.teams.forEach(id => { assert.strictEqual(home[id], n - 1); assert.strictEqual(away[id], n - 1); });
    assert.strictEqual(pairs.size, n * (n - 1));
  }
});
t('kullanıcı takımı seçimi', () => { CM.setUserTeam(g.leagues[4].teams[3]); assert(g.userTeam); });

// Tam sezon
let goals = 0, matches = 0, hw = 0, dr = 0, shots = 0, yc = 0, rc = 0, corners = 0, fouls = 0;
const t0 = Date.now();
t('38 hafta oynanır, puan tabloları güncellenir', () => {
  for (let w = 0; w < 38; w++) {
    const um = CM.prepareUserMatch(); // 18 takımlı ligde milli ara haftalarında null
    while (um && !um.done) um.step();
    CM.playWeek(um);
  }
  assert.strictEqual(g.week, 38);
  for (const L of g.leagues) {
    const tab = CM.sortedTable(L);
    tab.forEach(r => { assert.strictEqual(r.p, 2 * (L.teams.length - 1)); assert.strictEqual(r.w * 3 + r.d, r.pts); });
    const gf = tab.reduce((s, r) => s + r.gf, 0), ga = tab.reduce((s, r) => s + r.ga, 0); assert.strictEqual(gf, ga);
    for (const m of L.fixtures.flat()) { matches++; goals += m.hg + m.ag; if (m.hg > m.ag) hw++; if (m.hg === m.ag) dr++;
      const s = m.s; shots += s[0][1] + s[1][1]; yc += s[0][5] + s[1][5]; rc += s[0][6] + s[1][6]; corners += s[0][3] + s[1][3]; fouls += s[0][4] + s[1][4]; }
  }
});
console.log(`   ${matches} maç, ${Date.now() - t0}ms | gol/maç ${(goals / matches).toFixed(2)} | ev galibiyeti %${(hw / matches * 100).toFixed(0)} beraberlik %${(dr / matches * 100).toFixed(0)} | şut ${(shots / matches).toFixed(1)} korner ${(corners / matches).toFixed(1)} faul ${(fouls / matches).toFixed(1)} sarı ${(yc / matches).toFixed(2)} kırmızı ${(rc / matches).toFixed(2)}`);
t('istatistikler gerçekçi aralıkta', () => {
  const gpm = goals / matches; assert(gpm > 2.2 && gpm < 3.3, 'gol ' + gpm);
  assert(hw / matches > 0.38 && hw / matches < 0.56, 'ev'); assert(dr / matches > 0.17 && dr / matches < 0.33, 'beraberlik');
});
t('kalite sonucu belirler (güçlü takımlar üst sıralarda)', () => {
  let corr = 0;
  for (const L of g.leagues) {
    const tab = CM.sortedTable(L); const n = tab.length;
    const str = tab.map(r => CM.teamAvgAbility(g.teams[r.id], 11));
    const rankStr = str.map(s => str.filter(x => x > s).length);
    let d2 = 0; rankStr.forEach((r, i) => d2 += (r - i) ** 2);
    const rho = 1 - 6 * d2 / (n * (n * n - 1)); corr += rho;
    console.log(`   ${L.id}: şampiyon ${g.teams[tab[0].id].name} (${tab[0].pts}p), son ${g.teams[tab[n - 1].id].name} (${tab[n - 1].pts}p), Spearman ρ=${rho.toFixed(2)}`);
  }
  assert(corr / 5 > 0.55, 'ortalama ρ ' + (corr / 5).toFixed(2));
});
let summary;
t('sezon sonu: şampiyon, 2-3., küme düşen 3, gol kralı, en iyi oyuncu', () => {
  summary = CM.endSeason();
  for (const l of summary.leagues) { assert(l.champion && l.second && l.third); assert.strictEqual(l.relegated.length, 3); assert(l.topScorer && l.topScorer.goals > 8, 'gol kralı ' + (l.topScorer && l.topScorer.goals)); assert(l.bestPlayer); }
  assert.strictEqual(g.history.length, 1);
  console.log('   Gol kralları:', summary.leagues.map(l => l.id + ' ' + l.topScorer.name + ' ' + l.topScorer.goals).join(' | '));
});
const agesBefore = {}; Object.values(g.players).forEach(p => agesBefore[p.id] = p.age);
t('yeni sezon: küme düşme/yükselme, yaşlanma, yeni fikstür', () => {
  const relegated = summary.leagues.flatMap(l => l.relegated);
  const newTeam = summary.user.relegated ? CM.jobOffers()[0].id : null;
  CM.startNewSeason(newTeam);
  assert.strictEqual(g.season, 2027); assert.strictEqual(g.week, 0);
  g.leagues.forEach(L => { assert.strictEqual(L.teams.length, SIZES[L.id]); assert.strictEqual(L.fixtures.length, 38); });
  relegated.forEach(id => assert(!g.leagues.some(L => L.teams.includes(id)), 'düşen hâlâ ligde'));
  assert.strictEqual(new Set(g.leagues.flatMap(L => L.teams)).size, 96);
  const aged = Object.values(g.players).filter(p => agesBefore[p.id] !== undefined);
  assert(aged.every(p => p.age === agesBefore[p.id] + 1));
  for (const L of g.leagues) for (const id of L.teams) { const n = g.teams[id].players.length; assert(n >= 20 && n <= 30, g.teams[id].name + ' ' + n); }
});
t('kayıt/yükleme turu', () => {
  const s = CM.serialize(); console.log('   kayıt boyutu ' + (s.length / 1024).toFixed(0) + ' KB');
  const before = JSON.stringify(CM.sortedTable(g.leagues[0]));
  CM.load(s); assert.strictEqual(JSON.stringify(CM.sortedTable(CM.G.leagues[0])), before);
});
t('transfer: teklif, pazarlık, sözleşme, satış', () => {
  const G = CM.G; const u = G.teams[G.userTeam];
  u.transferBudget = 50e6; u.wageBudget = CM.wageBill(u) + 200000;
  const target = Object.values(G.players).find(p => p.team && p.team !== u.id && G.teams[p.team].tier === 1 && !CM.isKeyPlayer(p) && G.teams[p.team].players.length > 19 && CM.ability(p) < CM.teamAvgAbility(u, 11) + 3);
  const ask = CM.askingPrice(target);
  let r = CM.bidForPlayer(target.id, Math.round(ask * 0.5)); assert.strictEqual(r.status, 'rejected');
  r = CM.bidForPlayer(target.id, Math.round(ask * 0.85)); assert.strictEqual(r.status, 'counter');
  r = CM.bidForPlayer(target.id, r.fee); assert.strictEqual(r.status, 'accepted');
  const d = CM.contractDemand(target, u);
  r = CM.offerContract(target.id, Math.round(d.wage * 0.85), d.years); assert.strictEqual(r.status, 'counter');
  const budgetBefore = u.transferBudget;
  r = CM.offerContract(target.id, r.wage, r.years); assert.strictEqual(r.status, 'signed', r.msg);
  assert.strictEqual(target.team, u.id); assert(u.transferBudget < budgetBefore);
  // serbest oyuncu
  const fa = G.freeAgents.map(id => G.players[id])[0]; const fd = CM.contractDemand(fa, u);
  r = CM.offerContract(fa.id, fd.wage, fd.years); assert.strictEqual(r.status, 'signed', r.msg);
  // satış
  G.inbox.push({ id: 999, type: 'offer', pid: target.id, from: G.leagues[0].teams[0], fee: 1e6, week: 0 });
  r = CM.sellToOffer(999, true); assert.strictEqual(r.status, 'sold', r.msg); assert.notStrictEqual(target.team, u.id);
});
t('ikinci sezon da tamamlanır (AI transferleri dahil)', () => {
  for (let w = 0; w < 38; w++) CM.playWeek(null);
  CM.G.leagues.forEach(L => CM.sortedTable(L).forEach(r => assert.strictEqual(r.p, 2 * (L.teams.length - 1))));
  const s = CM.endSeason(); CM.startNewSeason(s.user.relegated ? CM.jobOffers()[0].id : null);
  assert.strictEqual(CM.G.season, 2028);
  console.log('   transfer kaydı: ' + (CM.G.transfers || []).length + ' hareket');
});
t('yanlış pozisyon performansı düşürür', () => {
  const p = Object.values(CM.G.players).find(p => p.pos === 'ST');
  assert(CM.slotRating(p, 'ST') > CM.slotRating(p, 'DC') * 1.2);
});
process.exit(fails ? 1 : 0);
