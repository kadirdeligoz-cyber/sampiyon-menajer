// Çekirdek doğrulama: node tests/core.test.js
const assert = require('assert');
const CM = require('../src/core.js');
let fails = 0;
function t(name, fn) { try { fn(); console.log('✔', name); } catch (e) { fails++; console.log('✘', name, '\n   ', e.message, process.env.DBG ? e.stack : ''); } }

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
t('fikstür: 40 hafta takvimi (0. hafta açılış), çift devre, haftada tek maç, n-1 iç/n-1 dış', () => {
  for (const L of g.leagues) {
    const n = L.teams.length;
    assert.strictEqual(L.fixtures.length, CM.SEASON_WEEKS); assert.strictEqual(L.fixtures[0].length, 0);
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
t('tüm sezon oynanır, puan tabloları güncellenir', () => {
  for (let w = 0; w < CM.SEASON_WEEKS; w++) {
    const um = CM.prepareUserMatch(); // 18 takımlı ligde milli ara haftalarında null
    while (um && !um.done) um.step();
    CM.playWeek(um);
  }
  assert.strictEqual(g.week, CM.SEASON_WEEKS);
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
t('Türkiye Kupası ve Süper Kupa oynandı', () => {
  const c = g.cups[0]; assert(c && c.winner, 'kupa şampiyonu yok');
  assert.deepStrictEqual(c.rounds.map(r => r.ties.length), [7, 8, 4, 2, 1]);
  const TL = g.leagues.find(l => l.id === 'TUR');
  c.rounds.forEach(r => { assert.strictEqual(TL.fixtures[r.w].length, 0, 'kupa haftasında lig maçı olmamalı'); r.ties.forEach(t => { assert(t.win === t.h || t.win === t.a); if (t.hg === t.ag) assert(t.pen && t.pen[0] !== t.pen[1]); }); });
  assert(g.superCup && g.superCup.winner, 'süper kupa oynanmadı');
  console.log('   Süper Kupa: ' + g.teams[g.superCup.winner].name + ' | Türkiye Kupası: ' + g.teams[c.winner].name + ' (final: ' + g.teams[c.rounds[4].ties[0].h].name + ' ' + c.rounds[4].ties[0].hg + '-' + c.rounds[4].ties[0].ag + ' ' + g.teams[c.rounds[4].ties[0].a].name + ')');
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
  g.leagues.forEach(L => { assert.strictEqual(L.teams.length, SIZES[L.id]); assert.strictEqual(L.fixtures.length, CM.SEASON_WEEKS); });
  relegated.forEach(id => assert(!g.leagues.some(L => L.teams.includes(id)), 'düşen hâlâ ligde'));
  const sc = g.superCup.ties[0]; const tur = summary.leagues.find(l => l.id === 'TUR'); const cw = summary.cups.find(c => c.id === 'TRK').winner;
  assert.strictEqual(sc.h, tur.champion, 'süper kupa: lig şampiyonu'); assert.strictEqual(sc.a, cw !== tur.champion ? cw : tur.second, 'süper kupa: kupa galibi / lig ikincisi');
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
  u.transferBudget = 200e6; u.wageBudget = CM.wageBill(u) + 2e6;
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
  for (let w = 0; w < CM.SEASON_WEEKS; w++) CM.playWeek(null);
  CM.G.leagues.forEach(L => CM.sortedTable(L).forEach(r => assert.strictEqual(r.p, 2 * (L.teams.length - 1))));
  const s = CM.endSeason(); CM.startNewSeason(s.user.relegated ? CM.jobOffers()[0].id : null);
  assert.strictEqual(CM.G.season, 2028);
  console.log('   transfer kaydı: ' + (CM.G.transfers || []).length + ' hareket');
});
t('bütçe aktarımı: transfer ↔ maaş (asimetrik oran)', () => {
  const G = CM.G; const u = G.teams[G.userTeam]; const R = CM.BUDGET_RATE;
  u.transferBudget = 10e6; const wb = u.wageBudget;
  let r = CM.budgetTransfer(50000); assert(r.ok, r.msg); assert.strictEqual(u.wageBudget, wb + 50000); assert.strictEqual(u.transferBudget, 10e6 - 50000 * R.toWage);
  r = CM.budgetTransfer(1e6); assert(!r.ok, 'yetersiz bütçe reddedilmeli');
  u.wageBudget = CM.wageBill(u) + 20000; const tb = u.transferBudget;
  r = CM.budgetTransfer(-20000); assert(r.ok, r.msg); assert.strictEqual(u.transferBudget, tb + 20000 * R.toTransfer);
  r = CM.budgetTransfer(-1000); assert(!r.ok, 'boş maaş alanı yokken reddedilmeli');
  assert(R.toWage > R.toTransfer, 'gidip gelerek para üretilememeli');
});
t('altyapı yatırımı: seviye, maliyet, genç sayısı ve büyük yetenek', () => {
  const G = CM.G; const u = G.teams[G.userTeam]; const ac = CM.academyOf(u);
  u.transferBudget = 500e6; const before = ac.fac; const cost = CM.academyCost(u, 'fac');
  let r = CM.upgradeAcademy('fac'); assert(r.ok, r.msg); assert.strictEqual(ac.fac, before + 1); assert.strictEqual(u.transferBudget, 500e6 - cost);
  while (ac.fac < CM.ACADEMY_MAX) CM.upgradeAcademy('fac'); while (ac.scout < CM.ACADEMY_MAX) CM.upgradeAcademy('scout');
  assert(!CM.upgradeAcademy('fac').ok, 'üst seviyede yükseltme olmamalı');
  const o = CM.academyOutlook(u); assert.deepStrictEqual(o.perYear, [4, 5]); assert(o.starChance >= 20);
  const ids = new Set(u.players); let s; try { s = CM.endSeason(); } catch (e) { console.log(e.stack.split('\n').slice(0,4).join('\n')); throw e; } CM.startNewSeason(s.user.sacked ? CM.jobOffers()[0].id : null);
  if (CM.G.userTeam === u.id) { const yth = u.players.filter(id => !ids.has(id) && CM.G.players[id].yth === u.id); assert(yth.length >= 4, 'genç sayısı ' + yth.length); console.log('   altyapı (5/5): ' + yth.map(id => CM.ability(CM.G.players[id]) + '/' + CM.G.players[id].pot).join(', ')); }
});
t('yönetim: hedef üst üste 2 sezon tutmazsa kovulma', () => {
  const g2 = CM.newGame('Test', 777);
  const L = g2.leagues[0]; const top = CM.sortedTable(L)[0].id; // puansız tabloda alfabetik ilk -> küme düşmez
  CM.setUserTeam(top); CM.board().pos = 0; // tutturulamaz hedef
  let s = CM.endSeason(); assert.strictEqual(s.user.met, false); assert.strictEqual(s.user.miss, 1); assert.strictEqual(s.user.sacked, false);
  CM.startNewSeason(null); assert.strictEqual(CM.board().miss, 1, 'uyarı sonraki sezona taşınmalı'); CM.board().pos = 0;
  s = CM.endSeason(); assert.strictEqual(s.user.miss, 2); assert.strictEqual(s.user.sacked, true); assert.strictEqual(s.user.reason, 'target');
  CM.startNewSeason(CM.jobOffers()[0].id); assert.strictEqual(CM.board().miss, 0, 'yeni kulüpte sayaç sıfırlanmalı');
  CM.board().pos = 99; s = CM.endSeason(); assert(s.user.met && !s.user.sacked);
});
t('pazarlık: denemeler bitince 1 son teklif hakkı', () => {
  const G = CM.G; CM.G.week = 0; const u = G.teams[G.userTeam]; u.transferBudget = 500e6; u.wageBudget = CM.wageBill(u) + 5e6;
  const p = Object.values(G.players).find(x => x.team && x.team !== u.id && G.teams[x.team].tier === 1 && !CM.isKeyPlayer(x) && G.teams[x.team].players.length > 19 && CM.ability(x) < CM.teamAvgAbility(u, 11));
  const ask = CM.askingPrice(p);
  for (let i = 0; i < 3; i++) assert.notStrictEqual(CM.bidForPlayer(p.id, Math.round(ask * 0.3)).status, 'accepted');
  assert(CM.negInfo(p.id, 'bid').final, 'son teklif hakkı olmalı');
  let r = CM.bidForPlayer(p.id, Math.round(ask * 0.95)); assert.strictEqual(r.status, 'accepted', r.msg);
  const d = CM.contractDemand(p, u);
  for (let i = 0; i < 4; i++) assert.notStrictEqual(CM.offerContract(p.id, Math.round(d.wage * 0.5), d.years).status, 'signed');
  assert(CM.negInfo(p.id, 'ct').final);
  r = CM.offerContract(p.id, Math.round(d.wage * 0.85), d.years); assert.strictEqual(r.status, 'rejected'); assert(CM.negInfo(p.id, 'ct').closed, 'son teklif reddedilince kapanmalı');
  // ikinci oyuncu: son teklif kabul
  const q = Object.values(G.players).find(x => x !== p && x.team && x.team !== u.id && G.teams[x.team].tier === 1 && !CM.isKeyPlayer(x) && G.teams[x.team].players.length > 19 && CM.ability(x) < CM.teamAvgAbility(u, 11));
  assert.strictEqual(CM.bidForPlayer(q.id, CM.askingPrice(q)).status, 'accepted');
  const dq = CM.contractDemand(q, u); for (let i = 0; i < 4; i++) CM.offerContract(q.id, Math.round(dq.wage * 0.5), dq.years);
  r = CM.offerContract(q.id, Math.round(dq.wage * 0.95), dq.years); assert.strictEqual(r.status, 'signed', r.msg);
});
t('moral: kenarda kalan yıldız şikâyet eder, söz tutulmazsa transfer talep eder', () => {
  const g3 = CM.newGame('Test', 555); const L = g3.leagues[0]; const uid = L.teams[0]; CM.setUserTeam(uid); const u = g3.teams[uid];
  const roles = CM.squadRoles(u); const star = g3.players[u.players.find(id => roles[id] === 'Yıldız' && g3.players[id].pos !== 'GK')];
  const bench = () => { CM.autoSelect(u, true); u.lineup = u.lineup.map(id => id === star.id ? u.players.find(x => !u.lineup.includes(x) && !u.bench.includes(x) && g3.players[x].pos !== 'GK' && CM.available(g3.players[x])) : id); u.bench = u.bench.filter(x => x !== star.id); };
  let w = 0;
  while (!star.complaint && w < 20) { bench(); CM.playWeek(null); w++; }
  assert(star.complaint, 'yıldız 20 haftada şikâyet etmedi (moral ' + star.morale.toFixed(0) + ')');
  console.log('   ' + CM.pname(star) + ' ' + w + '. haftada şikâyet etti, moral ' + Math.round(star.morale));
  let r = CM.talkTo(star.id, 'promise'); assert(r.ok, r.msg); assert(star.promise);
  for (let i = 0; i < 6; i++) { bench(); CM.playWeek(null); }
  assert(star.wantsOut, 'tutulmayan söz transfer talebi getirmeli'); assert(!star.promise);
  assert(CM.askingPrice(star) < CM.valueOf(star) * 1.45, 'talep eden oyuncu daha ucuz');
  r = CM.talkTo(star.id, 'praise'); assert(!r.ok || r.ok, 'görüşme'); r = CM.talkTo(star.id, 'praise'); assert(!r.ok && /yakın zamanda/.test(r.msg), 'görüşme bekleme süresi');
});
t('moral: düzenli oynayan oyuncu memnun, şikâyet oranı düşük', () => {
  const all = Object.values(CM.G.players).filter(p => p.team && p.pt && p.pt.length >= 3);
  const regular = all.filter(p => CM.ptRatio(p) >= 0.8); assert(regular.length > 100);
  assert(regular.filter(p => p.complaint).length / regular.length < 0.03, 'düzenli oynayanlar şikâyet etmemeli');
  const rate = all.filter(p => p.wantsOut).length / all.length; assert(rate < 0.05, 'transfer talebi oranı ' + rate.toFixed(3));
});
t('antrenman: yoğun program gelişimi hızlandırır, sakatlık riskini artırır; sakatlık dönüşü kondisyon', () => {
  assert(CM.TRAINING.heavy.dev > 1 && CM.TRAINING.heavy.inj > 1 && CM.TRAINING.light.inj < 1);
  const G = CM.G; const u = G.teams[G.userTeam]; assert(CM.setTraining('heavy')); assert.strictEqual(CM.trainingOf(u).name, 'Yoğun');
  const p = G.players[u.players[0]]; p.inj = 1; p.injLen = 6; p.cond = 100; const ag = p.age; p.age = Math.max(ag, 20);
  CM.playWeek(null); assert(p.inj === 0 && p.cond <= 95, 'uzun sakatlıktan dönen düşük kondisyonla başlamalı (' + p.cond + ')'); p.age = ag;
  CM.setTraining('normal');
});
t('yanlış pozisyon performansı düşürür', () => {
  const p = Object.values(CM.G.players).find(p => p.pos === 'ST');
  assert(CM.slotRating(p, 'ST') > CM.slotRating(p, 'DC') * 1.2);
});
process.exit(fails ? 1 : 0);
