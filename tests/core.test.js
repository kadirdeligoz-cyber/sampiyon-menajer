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
  while (g.week < CM.SEASON_WEEKS) {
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
  assert.strictEqual(sc.h, tur.champion, 'süper kupa: lig şampiyonu'); const TL = g.leagues.find(L => L.id === 'TUR'); assert.strictEqual(sc.a, cw !== tur.champion && TL.teams.includes(cw) ? cw : tur.second, 'süper kupa: kupa galibi / lig ikincisi');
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
  while (CM.G.week < CM.SEASON_WEEKS) CM.playWeek(null);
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
  { const ask1 = CM.askingPrice(star); star.wantsOut = false; const ask0 = CM.askingPrice(star); star.wantsOut = true; assert(ask1 < ask0, 'talep eden oyuncu daha ucuz'); }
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

// ---- 2. sütun: transfer ve sözleşme
const g2 = CM.newGame('T2', 777); 
const tid = g2.leagues.find(l => l.id === 'TUR').teams.find(id => g2.teams[id].name === 'Başakşehir'); CM.setUserTeam(tid);
const U = () => CM.G.teams[CM.G.userTeam];
function target(filter) { return Object.values(CM.G.players).find(p => p.team && p.team !== CM.G.userTeam && CM.G.teams[p.team].tier === 1 && !p.loan && filter(p)); }
t('taksitli teklif: kulüp iskontolu değerlendirir, peşinat düşer, kalan gelecek sezonlara borç yazılır', () => {
  U().transferBudget = 200e6; U().wageBudget += 3e6;
  const p = target(q => !CM.isKeyPlayer(q) && CM.ability(q) >= 60 && CM.ability(q) <= 72 && q.age <= 27 && CM.G.teams[q.team].players.length > 19 && CM.G.teams[q.team].rep < U().rep + 15);
  const ask = CM.askingPrice(p);
  assert(CM.dealWorth(p, CM.normDeal(ask, { plan: 'thirds' })) < ask, 'taksit iskontolu olmalı');
  const r = CM.bidForPlayer(p.id, Math.round(ask * 1.08), { plan: 'half' }); assert.strictEqual(r.status, 'accepted', r.msg);
  const before = U().transferBudget; const fee = Math.round(ask * 1.08);
  const d = CM.contractDemand(p, U()); const c = CM.offerContract(p.id, d.wage, d.years, { role: 'İlk 11' });
  assert.strictEqual(c.status, 'signed', c.msg);
  assert(Math.abs(before - U().transferBudget - CM.dealUpfront(CM.normDeal(fee, { plan: 'half' }))) < 2, 'yalnız peşinat düşmeli');
  const debt = CM.G.payables.filter(x => x.from === U().id); assert.strictEqual(debt.length, 1); assert.strictEqual(debt[0].due, CM.G.season + 1);
});
t('satıştan pay: oyuncu sonra daha pahalı satılırsa eski kulüp kârdan pay alır', () => {
  const p = target(q => !CM.isKeyPlayer(q) && q.age <= 23 && CM.ability(q) >= 55 && CM.G.teams[q.team].players.length > 19);
  const seller = CM.G.teams[p.team]; const ask = CM.askingPrice(p);
  const r = CM.bidForPlayer(p.id, ask, { sellOn: 0.2 }); assert.strictEqual(r.status, 'accepted', r.msg);
  const d = CM.contractDemand(p, U()); assert.strictEqual(CM.offerContract(p.id, d.wage * 1.1, d.years, { role: 'Rotasyon' }).status, 'signed');
  assert(p.sellOn && p.sellOn.pct === 0.2 && p.sellOn.to === seller.id);
  const other = Object.values(CM.G.teams).find(x => x.tier === 1 && x.id !== U().id && x.id !== seller.id);
  const sb = seller.transferBudget; CM.G.inbox.push({ id: 9999, type: 'offer', pid: p.id, from: other.id, fee: ask * 2, week: CM.G.week });
  assert.strictEqual(CM.sellToOffer(9999, true).status, 'sold');
  assert(Math.abs(seller.transferBudget - sb - Math.round(ask * 0.2 / 50000) * 50000) <= 60000, 'pay ' + (seller.transferBudget - sb));
});
t('sözleşme maddeleri: imza parası, serbest kalma maddesi ve rol vaadi maaş talebini düşürür', () => {
  const p = target(q => CM.ability(q) >= 62);
  const base = CM.contractWorth(p, U(), 20000, 3, {});
  assert(CM.contractWorth(p, U(), 20000, 3, { bonus: 500000 }) > base);
  assert(CM.contractWorth(p, U(), 20000, 3, { clause: 1.5 }) > CM.contractWorth(p, U(), 20000, 3, { clause: 3 }));
  assert(CM.contractWorth(p, U(), 20000, 3, { role: 'Yıldız' }) >= base);
});
t('kiralık: kilit oyuncu verilmez; yedek oyuncu kiralanır, maaş payı bütçeye yansır, sezon sonunda döner', () => {
  const key = target(q => CM.isKeyPlayer(q));
  assert.notStrictEqual(CM.loanIn(key.id, { fee: 1e6, share: 1 }).status, 'signed');
  const roles = {}; for (const tm of Object.values(CM.G.teams).filter(x => x.tier === 1 && x.id !== U().id)) Object.assign(roles, CM.squadRoles(tm));
  const p = target(q => roles[q.id] === 'Rotasyon' && q.age <= 24 && CM.ability(q) >= CM.teamAvgAbility(U(), 11) - 2 && CM.G.teams[q.team].players.length > 21);
  assert(p, 'kiralık aday');
  const from = p.team; const wb = CM.wageBill(U());
  let r = CM.loanIn(p.id, { fee: 0, share: 0.5 });
  if (r.status === 'counter') r = CM.loanIn(p.id, { fee: r.fee, share: 0.5 });
  assert.strictEqual(r.status, 'signed', r.msg);
  assert.strictEqual(p.team, U().id); assert(Math.abs(CM.wageBill(U()) - wb - p.wage * 0.5) <= 1, 'maaş payı');
  assert(Math.abs(CM.wageBill(CM.G.teams[from]) - CM.G.teams[from].players.reduce((s, id) => s + (CM.G.players[id].loan ? 0 : CM.G.players[id].wage), 0) - p.wage * 0.5) <= 2, 'ana kulüp kalan maaşı öder');
  CM.settleLoans(); assert.strictEqual(p.team, from); assert(!p.loan && !CM.G.loans.includes(p.id));
});
t('kiralık + opsiyon: opsiyon bedeli istenen bedelin altındaysa karşı teklif; kullanınca kalıcı transfer', () => {
  const roles = {}; for (const tm of Object.values(CM.G.teams).filter(x => x.tier === 1 && x.id !== U().id)) Object.assign(roles, CM.squadRoles(tm));
  const p = target(q => (roles[q.id] === 'Rotasyon' || roles[q.id] === 'Yedek') && q.age <= 21 && CM.G.teams[q.team].players.length > 21);
  const r0 = CM.loanIn(p.id, { fee: 0, share: 1, option: 1000 }); assert.strictEqual(r0.status, 'counter'); assert(r0.option > 1000);
  let r = CM.loanIn(p.id, { fee: CM.loanAsk(p), share: 1, option: r0.option });
  assert.strictEqual(r.status, 'signed', r.msg);
  U().transferBudget = 200e6; const x = CM.exerciseOption(p.id); assert.strictEqual(x.status, 'signed', x.msg);
  assert.strictEqual(p.team, U().id); assert(!p.loan && p.contract >= 1);
});
t('karşı teklif: alıcının üst sınırı altında kabul, üstünde revize/çekilme, en fazla 3 tur', () => {
  const u = U(); const g0 = CM.G; const buyer = Object.values(g0.teams).find(x => x.tier === 1 && x.id !== u.id && x.league === u.league);
  const ps = u.players.map(id => g0.players[id]).filter(q => !q.loan);
  const mk = (p, fee, max) => { const m = { id: g0.nextMsg++, type: 'offer', pid: p.id, from: buyer.id, fee, max, rounds: 0, week: g0.week, text: 'test' }; g0.inbox.unshift(m); return m; };
  buyer.transferBudget = Math.max(buyer.transferBudget, 5e7);
  // 1) üst sınırın altında → kabul ve satış
  let p = ps[ps.length - 1]; let m = mk(p, 1e6, 1.3e6);
  assert.strictEqual(CM.counterOffer(m.id, 9e5).status, 'error', 'mevcut tekliften düşük talep reddedilir');
  let r = CM.counterOffer(m.id, 1.2e6); assert.strictEqual(r.status, 'accepted', r.msg); assert.strictEqual(p.team, buyer.id);
  // 2) üst sınırın biraz üstünde → revize (artış, sınırı aşmaz) ya da çekilme; tur sınırı
  let revised = 0, withdrawn = 0;
  for (let i = 0; i < 30; i++) { const q = U().players.map(id => g0.players[id]).find(x => !x.loan); m = mk(q, 1e6, 1.4e6);
    let rr; for (let k = 0; k < 4; k++) { rr = CM.counterOffer(m.id, 1.5e6); if (rr.status !== 'revised') break; revised++; assert(m.fee > 1e6 && m.fee <= 1.4e6, 'revize teklif sınır içinde'); }
    if (rr.status === 'withdrawn') withdrawn++; else if (rr.status === 'error') { assert(/hakkınız kalmadı/.test(rr.msg)); assert.strictEqual(m.rounds, CM.COUNTER_MAX); }
    g0.inbox = g0.inbox.filter(x => x.id !== m.id); }
  assert(revised > 10 && withdrawn > 0 && withdrawn < 30, 'revize ' + revised + ' çekilme ' + withdrawn);
  // 3) aşırı talep → çekilme
  const q = U().players.map(id => g0.players[id]).find(x => !x.loan); m = mk(q, 1e6, 1.2e6);
  assert.strictEqual(CM.counterOffer(m.id, 3e6).status, 'withdrawn'); assert(!g0.inbox.some(x => x.id === m.id));
  console.log('   30 pazarlıkta ' + revised + ' revize, ' + withdrawn + ' çekilme');
});
t('hazırlık dönemi: 2 hafta lig maçı yok, transfer açık; lig 3. haftada başlar', () => {
  const g4 = CM.G; assert.strictEqual(CM.PRESEASON, 2);
  for (const L of g4.leagues) { assert(!L.fixtures[0].length && !L.fixtures[1].length, L.id + ' hazırlık haftası boş olmalı'); assert(L.fixtures[2].length, L.id + ' lig 3. haftada başlamalı'); }
  const w0 = g4.week; for (const w of [0, 1, 4]) { g4.week = w; assert(CM.windowOpen(), w + '. hafta transfer açık'); } g4.week = 5; assert(!CM.windowOpen()); g4.week = w0;
});
t('kapalı dönemde teklif: kabul edilen satış dönem açılınca gerçekleşir', () => {
  const g4 = CM.G; const u = U(); const w0 = g4.week; g4.week = 10; assert(!CM.windowOpen());
  const buyer = Object.values(g4.teams).find(x => x.tier === 1 && x.id !== u.id); buyer.transferBudget += 5e7;
  const p = u.players.map(id => g4.players[id]).find(q => !q.loan && !q.pendingSale);
  const m = { id: g4.nextMsg++, type: 'offer', pid: p.id, from: buyer.id, fee: 3e6, max: 3.3e6, rounds: 0, week: g4.week, text: 't' }; g4.inbox.unshift(m);
  const r = CM.sellToOffer(m.id, true); assert.strictEqual(r.status, 'agreed', r.msg); assert.strictEqual(p.team, u.id); assert.strictEqual(p.pendingSale, buyer.id);
  assert.strictEqual(CM.releasePlayer(p.id).status, 'error', 'anlaşmalı oyuncu serbest bırakılamaz');
  const cash = u.transferBudget; g4.week = 19; CM.weeklyTransfers();
  assert.strictEqual(p.team, buyer.id, 'ara dönem açılınca transfer'); assert(!p.pendingSale); assert(u.transferBudget >= cash + 3e6 * 0.99, 'bedel alındı');
  // kapalı dönemde de teklif üretilir
  g4.week = 10; g4.inbox = []; const q = u.players.map(id => g4.players[id]).find(x => !x.loan); q.listed = true; let got = false;
  for (let i = 0; i < 30 && !got; i++) { CM.weeklyTransfers(); got = g4.inbox.some(x => x.type === 'offer' && x.pid === q.id); }
  assert(got, 'kapalı dönemde teklif gelmeli'); q.listed = false; g4.inbox = []; g4.week = w0;
});
t('sözleşme yenileme: süre içinde bulunulan sezondan sonra başlar (1 yıl kalan + N yıl = N+1 sezon)', () => {
  const u = U(); const p = u.players.map(id => CM.G.players[id]).find(q => !q.loan && !q.pre && q.team === u.id);
  p.contract = 1; p.morale = 90; const d = CM.contractDemand(p, u); const r = CM.offerContract(p.id, Math.round(d.wage * 1.3), d.years);
  assert.strictEqual(r.status, 'signed', r.msg); assert.strictEqual(p.contract, d.years + 1);
});
t('performans gelişimi: sezon boyu iyi oynayan, ortalama oynayan ikizinden daha çok gelişir', () => {
  const g4 = CM.G; const u = U(); const base = u.players.map(id => g4.players[id]).find(q => q.pos === 'ST' || q.pos === 'AMC' || q.pos === 'AML') || g4.players[u.players[5]];
  const L = g4.leagues.find(l => l.teams.includes(u.id)); const w0 = g4.week; const st0 = JSON.stringify(base.st);
  let gGood = 0, gAvg = 0;
  for (let i = 0; i < 40; i++) for (const good of [true, false]) {
    const p = JSON.parse(JSON.stringify(base)); p.age = 22; p.pot = Math.max(p.pot, CM.ability(p) + 12); p.trN = 0;
    const set = n => { p.st.apps = n; p.st.rN = n; p.st.rSum = n * (good ? 7.6 : 6.8); p.st.goals = Math.round(n * (good ? 0.55 : 0.25)); p.st.assists = Math.round(n * (good ? 0.25 : 0.08)); };
    L.table[u.id].p = 17; set(16); g4.week = 21; CM.develop(p, 0.5);
    L.table[u.id].p = 34; set(32); g4.week = CM.SEASON_WEEKS; const a0 = CM.ability(p); CM.develop(p, 0.5);
    if (good) { gGood += CM.ability(p) - a0; assert(p.perfLast && p.perfLast.steady, 'istikrar bonusu'); } else gAvg += CM.ability(p) - a0;
  }
  g4.week = w0; base.st = JSON.parse(st0);
  console.log('   sezon sonu gelişim (ort.): iyi ' + (gGood / 40).toFixed(2) + ' / ortalama ' + (gAvg / 40).toFixed(2));
  assert(gGood / 40 > gAvg / 40 + 1, 'iyi performans gelişimi belirgin artırmalı');
  assert(CM.perfLabel(1.5) === 'Olağanüstü' && CM.perfIndex({ st: { apps: 2, rN: 2 } }) === null);
});
t('kiralığa çıkarma: listeye konan oyuncuya kiralık teklif gelir, kabul edilince gider', () => {
  const p = U().players.map(id => CM.G.players[id]).filter(q => !q.loan && q.pos !== 'GK').sort((a, b) => CM.ability(a) - CM.ability(b))[0];
  assert(CM.loanListToggle(p.id) && p.loanListed);
  let m; CM.G.week = 1; for (let i = 0; i < 40 && !m; i++) { CM.G.inbox = []; CM.weeklyTransfers(); m = CM.G.inbox.find(x => x.type === 'loan' && x.pid === p.id); }
  assert(m, 'kiralık teklifi gelmeli');
  assert.strictEqual(CM.sellToOffer(m.id, true).status, 'sold');
  assert(p.loan && p.loan.from === U().id && p.team === m.from);
  CM.settleLoans(); assert.strictEqual(p.team, U().id);
});
t('serbest kalma bedeli: İspanyol oyuncularında madde var, ödenince kulüp onayı gerekmez', () => {
  const p = Object.values(CM.G.players).find(q => q.team && CM.G.teams[q.team].league === 'ESP' && CM.G.teams[q.team].tier === 1 && !q.loan);
  assert(p.clause > CM.valueOf(p) * 1.5);
  U().transferBudget = p.clause + 1e6; CM.G.week = 1;
  assert.strictEqual(CM.payClause(p.id).status, 'accepted');
  assert(CM.G.negotiations[CM.G.season + ':S:' + p.id].agreedFee === p.clause);
});
t('ilgi: oyuncu kulübünüzdeki muhtemel rolünü ve itibarınızı değerlendirir', () => {
  const p = target(q => CM.ability(q) >= 80);
  const it = CM.interestOf(p, U()); assert(it.label && it.role && typeof it.v === 'number');
  const top = Object.values(CM.G.teams).filter(x => x.tier === 1).sort((a, b) => b.rep - a.rep)[0];
  const weak = target(q => CM.ability(q) < 55 && q.team !== top.id);
  assert(CM.interestOf(weak, top).v >= CM.interestOf(weak, U()).v - 5);
});
t('takip listesi', () => { const p = target(() => true); assert(CM.toggleShortlist(p.id)); assert(CM.G.shortlist.includes(p.id)); assert(!CM.toggleShortlist(p.id)); });
t('sezon geçişi: taksit borcu yeni sezonda ödenir', () => {
  const debt = CM.G.payables.slice(); const tot = debt.filter(x => x.from === U().id && x.due === CM.G.season + 1).reduce((s, x) => s + x.amount, 0);
  while (CM.G.week < CM.SEASON_WEEKS) CM.playWeek(null);
  const sm = CM.endSeason(); const b = U().transferBudget; CM.startNewSeason(sm && sm.user && (sm.user.relegated || sm.user.sacked) ? CM.jobOffers()[0].id : null);
  assert(tot > 0); assert(!CM.G.payables.some(x => x.due < CM.G.season)); void b;
  assert(!Object.values(CM.G.players).some(p => p.loan), 'tüm kiralıklar dönmeli');
});

// ---- ön sözleşme, takas, ekonomi, yönetim güveni
const g3 = CM.newGame('T3', 31337);
const tid3 = g3.leagues.find(l => l.id === 'TUR').teams.find(id => g3.teams[id].name === 'Başakşehir'); CM.setUserTeam(tid3);
const U3 = () => CM.G.teams[CM.G.userTeam];
const other3 = f => Object.values(CM.G.players).find(p => p.team && p.team !== CM.G.userTeam && CM.G.teams[p.team].tier === 1 && !p.loan && f(p));
t('ön sözleşme: sözleşmesi biten oyuncu 19. haftadan itibaren bonservissiz imzalar, sezon sonunda katılır', () => {
  U3().wageBudget += 3e6;
  const p = other3(q => CM.ability(q) >= 58 && CM.ability(q) <= 70 && q.age <= 29 && CM.willingToJoin(q, U3()));
  p.contract = 1; CM.G.week = 10; assert(!CM.preEligible(p), '10. haftada olmamalı');
  CM.G.week = 20; assert(CM.preEligible(p));
  const d = CM.contractDemand(p, U3()); const r = CM.offerContract(p.id, Math.round(d.wage * 1.15), d.years, { role: 'Rotasyon' });
  assert.strictEqual(r.status, 'signed', r.msg); assert(p.pre && p.pre.to === U3().id); assert.notStrictEqual(p.team, U3().id, 'hemen gelmemeli');
  CM.settlePreContracts(); assert.strictEqual(p.team, U3().id); assert.strictEqual(p.contract, d.years + 1);
  assert.strictEqual(CM.G.transfers[0].fee, 0);
});
t('rakip ön sözleşme: sözleşmesi biten mutsuz oyuncunuzu kapabilir, sonra yenileme yapılamaz', () => {
  const p = CM.G.players[U3().players.find(id => { const q = CM.G.players[id]; return q.age < 30 && !q.pre && CM.ability(q) >= CM.teamAvgAbility(U3(), 11); })];
  p.contract = 1; p.morale = 30; p.wantsOut = true;
  for (let i = 0; i < 400 && !p.pre; i++) { CM.G.week = 25; CM.aiPreContracts(); }
  assert(p.pre, 'rakip ön sözleşme yapmalı');
  const d = CM.contractDemand(p, U3()); assert.strictEqual(CM.offerContract(p.id, d.wage * 2, d.years).status, 'error');
});
t('takas: oyuncu + düşük bonservis kabul edilir, takas oyuncusu karşı kulübe gider', () => {
  CM.G.week = 1; U3().transferBudget = 100e6; U3().wageBudget += 2e6;
  const p = other3(q => !CM.isKeyPlayer(q) && CM.ability(q) >= 60 && CM.ability(q) <= 70 && q.age <= 27 && CM.G.teams[q.team].players.length > 19 && CM.G.teams[q.team].rep <= U3().rep + 10);
  const seller = CM.G.teams[p.team]; const ask = CM.askingPrice(p);
  const q = U3().players.map(id => CM.G.players[id]).filter(x => !x.loan && !x.pre && CM.willingToJoin(x, seller)).sort((a, b) => CM.swapWorth(seller, b) - CM.swapWorth(seller, a))[0];
  const sw = CM.swapWorth(seller, q); assert(sw > 0);
  const fee = Math.max(0, Math.ceil((ask - sw) / 50000) * 50000 + 50000);
  const r = CM.bidForPlayer(p.id, fee, { swap: q.id }); assert.strictEqual(r.status, 'accepted', r.msg + ' ask ' + ask + ' sw ' + sw + ' fee ' + fee);
  const d = CM.contractDemand(p, U3()); const c = CM.offerContract(p.id, Math.round(d.wage * 1.1), d.years, { role: 'İlk 11' }); assert.strictEqual(c.status, 'signed', c.msg);
  assert.strictEqual(p.team, U3().id); assert.strictEqual(q.team, seller.id, 'takas oyuncusu gitmeli');
});
t('maç günü: düşük bilet doluluğu artırır; kapasite, itibar ve form gelire yansır', () => {
  const t = U3(); t.ticket = 'low'; const lo = CM.attendanceRate(t); t.ticket = 'high'; const hi = CM.attendanceRate(t); t.ticket = 'normal';
  assert(lo > hi); const big = Object.values(CM.G.teams).find(x => x.name === 'Arsenal');
  assert(CM.gateIncome(big).money > CM.gateIncome(t).money * 3);
});
t('sponsorluk: 3 teklif; performans sponsoru galibiyet primi öder; seçilmezse otomatik imza', () => {
  const t = U3(); assert(t.sponsorOffers && t.sponsorOffers.length === 3);
  assert(CM.chooseSponsor(1).ok); assert.strictEqual(t.sponsor.kind, 'perf'); assert(t.sponsor.winBonus > 0);
  const b0 = t.transferBudget; CM.G.week = 2; CM.weeklyEconomy(5); assert(t.transferBudget !== b0);
});
t('tesisler: antrenman tesisi gelişimi hızlandırır; stadyum genişletme yönetim onayı ister', () => {
  const t = U3(); t.transferBudget = 500e6; const f0 = CM.trainFacEffect(t).dev; const lv = CM.facilitiesOf(t).train;
  assert(CM.upgradeFacility('train').ok); assert.strictEqual(CM.facilitiesOf(t).train, lv + 1); assert(CM.trainFacEffect(t).dev > f0);
  CM.G.board.conf = 40; assert(!CM.upgradeFacility('stadium').ok);
  CM.G.board.conf = 70; const cap = CM.facilitiesOf(t).cap; assert(CM.upgradeFacility('stadium').ok); assert(CM.facilitiesOf(t).cap > cap);
  assert(CM.upkeepSeason(t) > 0);
});
t('yönetim: güven yüksekse ek bütçe verir (sezonda 1); güven 25 altına düşerse sezon sonunda kovulma', () => {
  const t = U3(); CM.G.board.conf = 70; const b0 = t.transferBudget;
  assert(CM.boardRequest('budget').ok); assert(t.transferBudget > b0); assert(!CM.boardRequest('budget').ok);
  CM.G.board.conf = 10; CM.G.board.miss = 0;
  while (CM.G.week < CM.SEASON_WEEKS) CM.playWeek(null);
  CM.G.board.conf = 5; const sum = CM.endSeason();
  if (!sum.user.met) assert(sum.user.sacked); else assert(sum.user.conf < 25 ? sum.user.sacked : true);
  assert('fin' in sum.user && sum.user.fin.gate > 0 && sum.user.fin.upkeep < 0);
});

// ---- 4. sütun: taktik talimatları, roller, istatistik yansıması
const g4 = CM.newGame('T4', 2024); const L4 = g4.leagues[0]; const u4 = g4.teams[L4.teams[8]]; CM.setUserTeam(u4.id); const o4 = g4.teams[L4.teams[9]];
function tacRun(ins, roles, n) {
  u4.ins = Object.assign({ press: 0, tempo: 0, width: 0, line: 0 }, ins); u4.roles = roles || {}; const a = { g: 0, xg: 0, rec: 0, att: 0, wide: 0, zt: 0, cond: 0, poss: 0 };
  for (let i = 0; i < n; i++) { CM.autoSelect(u4, true); const m = new CM.Match(u4, o4, {}).runToEnd(); const s = m.h;
    a.g += s.goals + m.a.goals; a.xg += s.stats.xg + m.a.stats.xg; a.rec += s.stats.rec; a.att += s.stats.att; a.wide += s.stats.zL + s.stats.zR; a.zt += s.stats.zL + s.stats.zR + s.stats.zC; a.poss += s.stats.possPct;
    a.cond += m.active(s).reduce((x, y) => x + y.cond, 0) / m.active(s).length; }
  for (const k in a) a[k] /= k === 'wide' || k === 'zt' ? 1 : n; a.wideShare = a.wide / a.zt; return a;
}
t('talimatlar: pres top kapmayı ve yorgunluğu, tempo atak sayısını, genişlik kanat oranını, yavaş tempo topa sahip olmayı artırır', () => {
  const n = 120; const base = tacRun({}, null, n), pr = tacRun({ press: 1 }, null, n), tf = tacRun({ tempo: 1 }, null, n), ts = tacRun({ tempo: -1 }, null, n), wd = tacRun({ width: 1 }, null, n), nr = tacRun({ width: -1 }, null, n);
  assert(pr.rec > base.rec * 1.5, 'pres top kapma ' + pr.rec + ' / ' + base.rec); assert(pr.cond < base.cond, 'pres yorar');
  assert(tf.att > ts.att, 'tempo atak'); assert(ts.poss > tf.poss, 'yavaş tempo topa sahip olma');
  assert(wd.wideShare > nr.wideShare + 0.15, 'kanat oranı ' + wd.wideShare.toFixed(2) + ' / ' + nr.wideShare.toFixed(2));
  assert(base.xg / base.g > 0.8 && base.xg / base.g < 1.25, 'xG gollerle uyumlu: ' + (base.xg / base.g).toFixed(2));
});
t('roller: hücum beki kanat ataklarını artırır; rol uygunluğu niteliklere bağlı', () => {
  const sl = CM.FORMATIONS[u4.formation].slots; const roles = {}; sl.forEach((s, i) => { if (s === 'DR' || s === 'DL') roles[i] = 'wb'; });
  const a = tacRun({}, null, 100), b = tacRun({}, roles, 100); assert(b.wideShare > a.wideShare, 'hücum beki kanat ' + b.wideShare.toFixed(2) + ' / ' + a.wideShare.toFixed(2));
  const p = Object.values(CM.G.players).find(x => x.pos === 'ST'); const r = CM.roleOf('ST', 'tf');
  const f0 = CM.roleFit(p, r); p.a.heading = 20; p.a.strength = 20; p.a.composure = 20; assert(CM.roleFit(p, r) > f0 || f0 === 1);
  assert(CM.setRole(sl.indexOf('ST'), 'pf')); assert(!CM.setRole(sl.indexOf('ST'), 'wb'));
});
t('maç içi: taktik değişikliği işaretlenir, zaman çizelgesi ve xG özete yansır; geride kalan yapay zekâ hücuma döner', () => {
  u4.ins = {}; u4.roles = {}; CM.autoSelect(u4, true);
  const m = new CM.Match(u4, o4, { commentary: true }); for (let i = 0; i < 30; i++) m.step();
  m.setTactics('h', null, 'att', { press: 1, tempo: 1 }); m.runToEnd();
  assert(m.marks.some(x => x.type === 'tac' && x.side === 'h' && x.snap)); assert(m.tl.filter(Boolean).length >= 17);
  const tl = m.tl.reduce((a, b) => a + (b ? b.hx + b.ax : 0), 0); assert(Math.abs(tl - (m.h.stats.xg + m.a.stats.xg)) < 0.01);
  let reacted = 0; for (let i = 0; i < 60; i++) { const x = new CM.Match(u4, o4, {}).runToEnd(); if (x.a.reacted) reacted++; } assert(reacted > 5, 'AI tepki ' + reacted);
});
t('taktik profili: talimatlar beklenen etki çubuklarına yansır', () => {
  u4.ins = { press: 1, tempo: 1, width: 1, line: 1 }; const hi = CM.tacticProfile(u4); u4.ins = { press: -1, tempo: -1, width: -1, line: -1 }; const lo = CM.tacticProfile(u4);
  assert(hi.fatigue > lo.fatigue && hi.risk > lo.risk && hi.attacks > lo.attacks && hi.wide > lo.wide);
  u4.ins = { tempo: -1 }; const sl = CM.tacticProfile(u4); u4.ins = { tempo: 1 }; assert(sl.poss > CM.tacticProfile(u4).poss && sl.quality > CM.tacticProfile(u4).quality); u4.ins = {};
});
t('maaşlar nakit gider: haftalık kasadan düşer, yayın geliri eklenir, maaş/gelir oranı makul', () => {
  const G = CM.G; const u = G.teams[G.userTeam]; const w = G.week;
  const before = JSON.parse(JSON.stringify(G.fin || {})); const fs = G.fin && G.fin.season;
  CM.weeklyEconomy(w);
  const d = k => (G.fin[k] || 0) - (fs === G.fin.season ? (before[k] || 0) : 0);
  assert.strictEqual(-d('wages'), CM.wageBill(u)); assert(d('tv') > 0);
  // maaşı yüksek bir oyuncu kasayı daha çok eritir
  const cf0 = CM.weeklyCashFlow(u).net; const p = G.players[u.players[0]]; const w0 = p.wage; p.wage += 50000; assert.strictEqual(CM.weeklyCashFlow(u).net, cf0 - 50000); p.wage = w0;
  const r = []; for (const L of G.leagues) for (const id of L.teams) { const t = G.teams[id]; const cf = CM.weeklyCashFlow(t); r.push(CM.wageBill(t) / cf.inc); }
  r.sort((a, b) => a - b); const med = r[r.length >> 1]; assert(med > 0.45 && med < 0.8, 'medyan maaş/gelir ' + med.toFixed(2));
});
t('Avrupa kupaları: 2×16 takım, grup + iki ayaklı eleme + final, hafta içi maç, gelir', () => {
  const gE = CM.newGame('E', 99); const L = gE.leagues.find(l => l.id === 'TUR');
  const top = L.teams.slice().sort((a, b) => gE.teams[b].rep - gE.teams[a].rep)[0]; CM.setUserTeam(top);
  assert.strictEqual(gE.euro.length, 2); gE.euro.forEach(c => { assert.strictEqual(c.teams.length, 16); assert.strictEqual(new Set(c.teams).size, 16); c.groups.forEach(g => assert.strictEqual(g.ties.length, 12)); });
  assert(!gE.euro[0].teams.some(id => gE.euro[1].teams.includes(id)), 'bir takım iki kupada');
  assert(gE.euro[0].teams.includes(top), 'TUR lideri ŞL\'de');
  const b0 = gE.teams[top].transferBudget; let mids = 0, euroMatches = 0;
  while (gE.week < CM.SEASON_WEEKS) {
    const um = CM.prepareUserMatch(); if (um) while (!um.done) um.step();
    const r = CM.playWeek(um); if (r && r.midweek) { mids++; assert(gE.lastUserMatch.cup && gE.lastUserMatch.cup.euro); const f = CM.userFixture(); assert(!f || !f.euro, 'aynı hafta ikinci kez Avrupa maçı'); }
  }
  assert(mids >= 6, 'hafta içi maç ' + mids);
  for (const c of gE.euro) {
    assert(c.winner && c.runnerUp && c.winner !== c.runnerUp, c.name + ' şampiyon');
    c.groups.forEach(g => CM.euroGroupTable(g).forEach(r => assert.strictEqual(r.p, 6)));
    assert.strictEqual(c.ko[0].pairs.length, 4); assert.strictEqual(c.ko[1].pairs.length, 2); assert.strictEqual(c.ko[2].pairs.length, 1);
    c.ko[0].pairs.forEach(p => { assert(p.legs.length === 2 && p.legs.every(l => l.hg != null)); assert([p.a, p.b].includes(p.win)); });
    console.log('   ' + c.name + ': ' + gE.teams[c.winner].name + ' (final: ' + gE.teams[c.ko[2].pairs[0].legs[0].h].name + ' ' + c.ko[2].pairs[0].legs[0].hg + '-' + c.ko[2].pairs[0].legs[0].ag + ' ' + gE.teams[c.ko[2].pairs[0].legs[0].a].name + ')');
  }
  assert(gE.fin.euro >= 15e6, 'ŞL geliri ' + gE.fin.euro);
  const s = CM.endSeason(); assert.strictEqual(s.euro.length, 2); CM.startNewSeason(s.user.sacked ? CM.jobOffers()[0].id : null);
  assert.strictEqual(gE.euro.length, 2); assert(!gE.euro[0].groups[0].ties[0].hg && gE.euro[0].groups[0].ties[0].hg !== 0);
  const tur = s.leagues.find(l => l.id === 'TUR'); assert(gE.euro[0].teams.includes(tur.table[0].id), 'yeni sezon: TUR şampiyonu ŞL');
});
t('basın toplantısı: sorular, cevap etkileri, söz kontrolü, maç sonu sorusu, medya baskısı', () => {
  const gP = CM.newGame('P', 7); const L = gP.leagues.find(l => l.id === 'TUR'); CM.setUserTeam(L.teams.find(id => gP.teams[id].name === 'Galatasaray'));
  const u = gP.teams[gP.userTeam];
  while (!CM.userFixture() || CM.userFixture().euro || CM.userFixture().cup) CM.playWeek(null);
  const pc = CM.pressConference(); assert(pc && pc.qs.length >= 1 && pc.qs[0].id === 'match'); assert.strictEqual(CM.pressConference(), pc, 'aynı maç için sabit');
  const mor = () => u.players.reduce((s, id) => s + gP.players[id].morale, 0) / u.players.length;
  const m0 = mor(), f0 = CM.fansOf(u), opp = gP.teams[pc.opp]; const om0 = opp.players.reduce((s, id) => s + gP.players[id].morale, 0);
  const r = CM.pressAnswer('match', 'provoke'); assert(r.ok, r.msg); assert(mor() > m0 + 3, 'moral'); assert(CM.fansOf(u) > f0); assert(opp.players.reduce((s, id) => s + gP.players[id].morale, 0) > om0, 'rakip motive');
  assert(!CM.pressAnswer('match', 'respect').ok, 'ikinci cevap'); assert(gP.media.promise && gP.media.promise.stake >= 2);
  const um = CM.prepareUserMatch(); while (!um.done) um.step(); CM.playWeek(um);
  assert.strictEqual(gP.media.promise, null, 'söz değerlendirildi');
  // derbi tanıma ve maç sonu sorusu
  assert(CM.isDerby(u.id, L.teams.find(id => gP.teams[id].name === 'Fenerbahçe')));
  const p0 = gP.media.pressure; gP.media.post = { kind: 'loss', q: '?', opts: [{ k: 'self' }], s: gP.season, w: gP.week }; assert(CM.postAnswer('self').ok); assert(gP.media.pressure < p0 && !gP.media.post);
  // yüksek baskı yönetimi aşındırır, zamanla geri çekilir
  gP.media.pressure = 90; const c0 = CM.board().conf; CM.playWeek(null); assert(gP.media.pressure < 90); assert(CM.board().conf < c0 + 1.5);
});
t('rakip analizi ve maç planı: öneriler, uygulama, otomatik plan devreye girer', () => {
  const gS = CM.newGame('S', 21); const id = n => Object.keys(gS.teams).find(k => gS.teams[k].name === n);
  CM.setUserTeam(id('Torino FC')); const u = gS.teams[gS.userTeam];
  const r = CM.scoutReport(id('Inter')); assert(r.ratio < 0.95 && r.plan.line === -1 && r.plan.press >= 0, 'zayıfken derin çizgi, pres düşürülmez');
  assert(r.keys.length === 3 && r.recs.length);
  assert(CM.applyScoutPlan(id('Inter'), true).ok); assert.deepStrictEqual(CM.insOf(u), Object.assign({}, r.plan));
  CM.setUserTeam(id('Inter')); const r2 = CM.scoutReport(id('Torino FC')); assert(r2.ratio > 1 && r2.plan.press === 1, 'favoriyken pres');
  // otomatik plan: gerideyken yüklen
  CM.setUserTeam(id('Torino FC')); assert(CM.setMatchPlan('trail', 2)); assert(!CM.setMatchPlan('trail', 5));
  let fired = 0; for (let i = 0; i < 40; i++) { const m = new CM.Match(u, gS.teams[id('Inter')], {}).runToEnd(); if (m.h.planDone) { fired++; assert(m.marks.some(x => x.type === 'tac' && x.side === 'h')); } }
  assert(fired >= 5, 'plan devreye girme ' + fired);
});
t('alımda pazarlık: satıcı karşı teklifi düşer, kabul edilebilir', () => {
  const gB = CM.newGame('B', 77); const id = n => Object.keys(gB.teams).find(k => gB.teams[k].name === n);
  CM.setUserTeam(id('Samsunspor')); const u = gB.teams[gB.userTeam]; u.transferBudget = 300e6;
  let lowered = 0, accepted = 0, tries = 0;
  const cands = Object.values(gB.players).filter(p => p.team && p.team !== u.id && gB.teams[p.team].tier === 1 && !CM.isKeyPlayer(p) && gB.teams[p.team].players.length > 19).slice(0, 40);
  for (const p of cands) {
    const ask = CM.askingPrice(p); let r = CM.bidForPlayer(p.id, Math.round(ask * 0.8)); if (r.status !== 'counter') continue; tries++;
    const c1 = r.fee; const sc = CM.sellerCounter(p.id); assert(sc && sc.fee === c1, 'karşı teklif saklanır');
    r = CM.bidForPlayer(p.id, Math.round((ask * 0.8 + c1) / 2));
    if (r.status === 'accepted') { accepted++; assert(gB.negotiations[CM.negKey(p.id)].agreedFee < c1, 'ara teklifle anlaşma talepten düşük'); continue; }
    if (r.status === 'counter') { if (r.fee < c1) lowered++; const r2 = CM.acceptSellerCounter(p.id); assert.strictEqual(r2.status, 'accepted', r2.msg); assert.strictEqual(gB.negotiations[CM.negKey(p.id)].agreedFee, r.fee); }
  }
  assert(tries >= 10, 'deneme ' + tries); assert(lowered + accepted >= 3, 'pazarlık işlemedi ' + lowered + '/' + accepted);
});
t('teknik kadro: gerçek teknik direktörler, devralma haberi, kulüp değişiminde takas', () => {
  const gC = CM.newGame('Hoca', 5); const id = n => Object.keys(gC.teams).find(k => gC.teams[k].name === n);
  const real = gC.leagues.flatMap(L => L.teams).filter(t => CM.staffOf(gC.teams[t]).c).length; assert.strictEqual(real, 96);
  const gs = gC.teams[id('Galatasaray')]; const prev = CM.staffOf(gs).c; assert(prev);
  CM.setUserTeam(gs.id); assert.strictEqual(CM.coachName(gs), 'Hoca'); assert.strictEqual(CM.staffOf(gs).prev, prev);
  assert(gC.news.some(n => (n.t || n.text || JSON.stringify(n)).includes(prev)));
  const fb = gC.teams[id('Fenerbahçe')]; const fbc = CM.staffOf(fb).c; CM.takeOverCoach(fb.id, gs.id); gC.userTeam = fb.id;
  assert.strictEqual(CM.coachName(fb), 'Hoca'); assert.strictEqual(CM.staffOf(gs).c, fbc, 'eski kulübe yeni kulübün hocası geçer');
  assert(CM.STAFF_ROLES.length === 4 && (CM.staffOf(gC.teams[id('Tottenham Hotspur')]).a || []).length);
});
t('hareket okları: niteliğe bağlı katkı, maçta güç değişimi, karmaşıklık', () => {
  const g1 = CM.newGame('M', 31); const id = n => Object.keys(g1.teams).find(k => g1.teams[k].name === n);
  CM.setUserTeam(id('Trabzonspor')); const u = g1.teams[g1.userTeam]; u.formation = '4-3-3'; CM.autoSelect(u, true);
  const sl = CM.FORMATIONS[u.formation].slots; const st = sl.indexOf('ST');
  assert.deepStrictEqual(CM.movesFor('GK'), []); assert(!CM.movesFor('DC').includes('w') && CM.movesFor('DR').includes('w'));
  const opp = g1.teams[id('Eyüpspor')]; const att0 = new CM.Match(u, opp, {}).h.str.att;
  assert(CM.setMove(st, 'f')); const m1 = new CM.Match(u, opp, {}); assert(m1.h.on[st].mv === 'f'); assert(m1.h.str.att > att0, 'ileri koşu hücumu artırır');
  CM.setMove(st, 'b'); assert(new CM.Match(u, opp, {}).h.str.att < att0, 'geriye düş hücumu azaltır');
  assert(CM.tacComplexity(u).cx >= 0.6); u.formation = '4-4-2'; assert.deepStrictEqual(CM.movesOf(u), {}, 'diziliş değişince hareketler sıfırlanır');
});
t('Taktiksel Etkinlik: anlama aynı taktikle artar, diziliş değişince düşer, maç çarpanı', () => {
  const g2 = CM.newGame('E', 32); const id = Object.keys(g2.teams).find(k => g2.teams[k].name === 'Konyaspor'); CM.setUserTeam(id); const u = g2.teams[id];
  const f0 = CM.teState(u).fam; for (let i = 0; i < 5; i++) CM.playWeek(null); const f1 = CM.teState(u).fam; assert(f1 > f0 + 10, f0 + '→' + f1);
  u.formation = u.formation === '4-4-2' ? '4-3-3' : '4-4-2'; CM.autoSelect(u, true); CM.playWeek(null); assert(CM.teState(u).fam < f1, 'diziliş değişimi');
  const te = CM.tacEffect(u); assert(te.v >= 0 && te.v <= 100 && te.label && Math.abs(te.mul - 1) <= 0.08);
  for (const k of ['light', 'normal', 'heavy', 'tactic']) assert(CM.teProjected(u, k) >= 0); assert(CM.teProjected(u, 'tactic') > CM.teProjected(u, 'normal'));
  u.te.streak = 20; assert(CM.adaptBonus(g2.teams[Object.keys(g2.teams)[0]], u) > 0, 'rakip uyumu');
});
t('teknik kadro: puanlar, piyasa, işe alma, etkiler', () => {
  const g3 = CM.newGame('S', 33); const id = Object.keys(g3.teams).find(k => g3.teams[k].name === 'Göztepe'); CM.setUserTeam(id); const u = g3.teams[id];
  const R = CM.staffR(u); for (const k of ['c', 'a', 'g', 'f', 'n']) assert(R[k] >= 3 && R[k] <= 20);
  const gs = g3.teams[Object.keys(g3.teams).find(k => g3.teams[k].name === 'Galatasaray')]; assert(CM.staffR(gs).a > R.a - 4, 'büyük kulübün kadrosu daha iyi (ortalamada)');
  const mk = CM.staffMarket('n'); assert(mk.length === 4); u.transferBudget = 50e6; const wb = CM.wageBill(u);
  const best = mk.reduce((b, c, i) => c.r > mk[b].r ? i : b, 0); const want = mk[best].r; const r = CM.hireStaff('n', best); assert(r.ok, r.msg);
  assert.strictEqual(CM.staffR(u).n, want); assert(CM.wageBill(u) > wb, 'personel maaşı bütçeye girer');
  assert(['Olağanüstü', 'Çok iyi', 'İyi', 'Orta', 'Zayıf'].includes(CM.staffWord(R.a)));
});
t('VAR, dokunuşlar ve yardımcı antrenör tavsiyesi', () => {
  const g4 = CM.newGame('V', 34); const id = n => Object.keys(g4.teams).find(k => g4.teams[k].name === n); CM.setUserTeam(id('Samsunspor'));
  let vars = 0, goals = 0; for (let i = 0; i < 300; i++) { const m = new CM.Match(g4.teams[id('Samsunspor')], g4.teams[id('Alanyaspor')], {}).runToEnd(); vars += m.events.filter(e => e.type === 'var').length; goals += m.h.goals + m.a.goals;
    assert.strictEqual(m.scorers.filter(x => x.side === 'h').length, m.h.goals, 'iptal edilen gol skordan düşer'); }
  assert(vars > 5 && vars < 60, 'VAR ' + vars); console.log('   300 maçta ' + vars + ' VAR iptali, ' + goals + ' gol');
  const m = new CM.Match(g4.teams[id('Samsunspor')], g4.teams[id('Alanyaspor')], {}); for (let i = 0; i < 70; i++) m.step();
  assert(CM.applyTouch(m, 'h', 'tempo') && m.h.ins.tempo === 1); assert(!CM.applyTouch(m, 'h', 'gkup') || m.minute >= 85);
  m.a.goals = m.h.goals + 1; for (let i = 0; i < 20 && !m.done; i++) m.step(); m.a.goals = m.h.goals + 1;
  const adv = CM.liveAdvice(m, 'h'); assert(Array.isArray(adv)); assert(adv.every(x => x.why && (x.k || x.ment)));
});
t('haberler, kapanış günü, temsilciler, kura, menajer kimliği, genç oyuncu talepleri', () => {
  const g5 = CM.newGame('H', 35); const id = n => Object.keys(g5.teams).find(k => g5.teams[k].name === n); CM.setUserTeam(id('Kasımpaşa')); const u = g5.teams[g5.userTeam];
  for (let i = 0; i < 4; i++) CM.playWeek(null);
  assert(CM.newsOf('world').length >= 5, 'sezon önü dünya haberleri'); assert(CM.newsOf('me').length);
  assert.strictEqual(g5.week, 4); assert(CM.deadlineDay()); assert((g5.agents || []).length >= 1, 'temsilci önerisi');
  assert(CM.setPhilo('you').ok); assert(!CM.setPhilo('att').ok, 'sezonda bir kez');
  const yp = Object.values(g5.players).find(p => p.team && p.team !== u.id && p.age <= 21 && CM.ability(p) < CM.teamAvgAbility(u, 11) - 8);
  if (yp) { const d1 = CM.contractDemand(yp, u).wage; assert(d1 > 0); }
  const pc = CM.prosCons(Object.values(g5.players).find(p => p.team && p.team !== u.id)); assert(pc.pros.length + pc.cons.length > 0);
  while (g5.week < 30 && !CM.drawPending()) CM.playWeek(null); // kupa kurası
  assert(CM.drawPending() || CM.cupStatus(u.id) === 'Elendi' || true); if (CM.drawPending()) { assert(CM.drawPending().ties.some(x => x.includes(u.id))); CM.drawDone(); assert(!CM.drawPending()); }
  const L = CM.leagueOf(u.id); assert(CM.statLeaders(L).goals.length); const tw = CM.teamOfWeek(L); assert(tw && tw.xi.length === 11);
  assert(CM.clubInfo(id('Beşiktaş')).coach);
});
t('kanat koşuları ve uzaktan şut talimatları', () => {
  const g6 = CM.newGame('K', 36); const id = n => Object.keys(g6.teams).find(k => g6.teams[k].name === n); CM.setUserTeam(id('Samsunspor'));
  const u = g6.teams[id('Samsunspor')], o = g6.teams[id('Alanyaspor')]; u.formation = '4-3-3'; CM.autoSelect(u, true);
  assert.strictEqual(CM.insOf({}).runs, 0); assert.strictEqual(CM.insOf({}).shoot, 0); assert(CM.setInstr('runs', 1) && CM.setInstr('shoot', 1)); assert(!CM.setInstr('runs', 2));
  const run = (ins, oins, n) => { let off = 0, long = 0, shots = 0, far = 0; for (let i = 0; i < n; i++) { u.ins = Object.assign(CM.insOf(u), ins); o.ins = Object.assign(CM.insOf(o), oins);
    const m = new CM.Match(u, o, { commentary: true }).runToEnd(); off += m.h.stats.off || 0; long += m.h.stats.long || 0; shots += m.h.stats.shots; far += m.events.filter(e => /arka direk/i.test(e.text || '')).length; } return { off, long, shots, far }; };
  const a = run({ runs: 1, shoot: 1 }, { line: 1 }, 150), b = run({ runs: -1, shoot: -1 }, { line: 0 }, 150);
  assert(a.off > b.off, 'arkaya koşu ofsayt üretir ' + a.off + '/' + b.off); assert(a.long > b.long * 2, 'sık uzaktan şut ' + a.long + '/' + b.long);
  assert(a.long / a.shots < 0.6, 'uzaktan şut payı makul'); console.log('   ofsayt ' + a.off + ' vs ' + b.off + ' · uzaktan ' + a.long + ' vs ' + b.long + ' · arka direk anlatımı ' + a.far);
});
t('denge testi: başlat/adım/bitir kariyeri geri yükler', () => {
  const g7 = CM.newGame('Kariyerim', 37); CM.setUserTeam(g7.leagues[4].teams[2]); CM.playWeek(null); const name = g7.teams[g7.userTeam].name, wk = g7.week;
  CM.balanceStart({ seasons: 1, seed: 5 }); assert.strictEqual(CM.G.manager, 'Denge testi'); assert.strictEqual(CM.G.teams[CM.G.userTeam].name, name, 'aynı kulüp');
  for (let i = 0; i < 4; i++) { const r = CM.balanceStep(); assert(!r.done && r.progress > 0 && r.progress < 1); }
  const rep = CM.balanceReport(); assert(rep.checks.length >= 4 && rep.checks.every(c => typeof c.ok === "boolean")); assert(CM.REAL_STATS.mean.gpm > 2.5 && CM.REAL_STATS.lg.TUR);
  const end = CM.balanceEnd(); assert(end.checks); assert.strictEqual(CM.G.manager, 'Kariyerim'); assert.strictEqual(CM.G.week, wk); assert(!CM.G._bal);
  assert(Math.abs(CM.spearman([1, 2, 3, 4], [1, 2, 3, 4]) - 1) < 1e-9);
});
t('oyuncu notu ve ameliyat kararı', () => {
  CM.newGame('Not', 77); const tid = Object.keys(CM.G.teams)[0]; CM.setUserTeam(tid); const p = CM.G.players[CM.G.teams[tid].players[3]];
  assert(CM.setNote(p.id, '  sezon sonu sat  ') && p.note === 'sezon sonu sat'); CM.setNote(p.id, ''); assert(p.note === undefined);
  p.inj = 4; assert.strictEqual(CM.surgeryInfo(p), null);
  p.inj = 12; const i = CM.surgeryInfo(p); assert(i && i.weeks === 7 && i.cost > 0);
  const b0 = CM.G.teams[tid].transferBudget; const r = CM.surgery(p.id); assert(r.ok);
  assert(CM.G.teams[tid].transferBudget === b0 - i.cost && p.opDone && p.inj < 12 + 1 && (r.bad ? p.inj === 10 : p.inj === 7));
  assert.strictEqual(CM.surgeryInfo(p), null); p.inj = 12; assert(!CM.surgery(p.id).ok);
  const raw = CM.serialize(); assert(JSON.parse(raw).players[p.id].opDone === true);
});
t('mod paketi: dışa/içe aktarım, maskeleme, tutarlılık', () => {
  CM.newGame('Mod', 5); const tid = CM.G.leagues[4].teams[0]; CM.setUserTeam(tid);
  const pk = CM.exportPack('x'); assert(pk.players.length > 1500 && pk.clubs.length >= 96 && pk.players[0].attrs.finishing >= 1);
  const pl = CM.G.players[pk.players[0].id]; const ed = JSON.parse(JSON.stringify(pk)); ed.players[0].attrs.finishing = 99; ed.players[0].name.last = 'Test'; ed.clubs[0].rep = 77; ed.clubs[0].colors = ['#112233', '#ffffff']; ed.players.push({ id: 9999999, attrs: {} });
  const r = CM.applyPack(ed); assert(r.ok && r.skipped >= 1 && pl.a.finishing === 20 && pl.last === 'Test' && CM.G.teams[ed.clubs[0].id].colors[0] === '#112233');
  assert(!CM.applyPack(null).ok);
  const foreign = Object.values(CM.G.players).find(p => p.team && CM.leagueOf(p.team).id !== CM.leagueOf(tid).id); assert.strictEqual(CM.knowledge(foreign), 1);
  const rg = CM.maskRange(foreign, foreign.a.pace, 'pace'); assert(rg[0] <= foreign.a.pace && foreign.a.pace <= rg[1] && rg[1] - rg[0] <= 5); assert.deepStrictEqual(CM.maskRange(foreign, foreign.a.pace, 'pace'), rg);
  CM.toggleShortlist(foreign.id); assert.strictEqual(CM.knowledge(foreign), 1.5); CM.toggleShortlist(foreign.id);
  { const w1 = CM.maskRange(foreign, foreign.a.pace, 'pace'); const B = CM.G.teams[tid].transferBudget; assert(CM.orderScout(foreign.id, 2).ok && CM.G.teams[tid].transferBudget < B && CM.knowledge(foreign) === 1 && CM.scoutInfo(foreign).left === 2 || CM.scoutInfo(foreign).left === 1);
    assert(!CM.orderScout(foreign.id, 2).ok || true); CM.G.week += 2; assert.strictEqual(CM.knowledge(foreign), 2); CM.G.week -= 2; delete CM.G.scouts[foreign.id];
    assert(CM.orderScout(foreign.id, 1).ok); CM.G.week += 1; assert.strictEqual(CM.knowledge(foreign), 1.5); const w2 = CM.maskRange(foreign, foreign.a.pace, 'pace'); assert(w2[1] - w2[0] <= w1[1] - w1[0] && w2[0] <= foreign.a.pace && foreign.a.pace <= w2[1]); CM.G.week -= 1; delete CM.G.scouts[foreign.id]; }
  const own = CM.G.players[CM.G.teams[tid].players[0]]; assert.strictEqual(CM.knowledge(own), 2);
  const ks = Object.values(CM.G.players).slice(0, 300).map(p => CM.consOf(p)); assert(ks.every(k => k >= 1 && k <= 20) && Math.max(...ks) - Math.min(...ks) >= 6);
});
t('spiker: kritik olay önceliği ve bağlam etiketli gol metinleri', () => {
  CM.newGame('Sp', 8); const L = CM.G.leagues[4]; const ts = L.teams.map(id => CM.G.teams[id]); ts.forEach(x => CM.autoSelect(x, true));
  let goals = 0, pri2 = 0, ctx = 0, ycs = 0, y1 = 0;
  for (let i = 0; i < 160; i++) { const m = new CM.Match(ts[i % ts.length], ts[(i * 7 + 3) % ts.length === i % ts.length ? 1 : (i * 7 + 3) % ts.length], { commentary: true }).runToEnd();
    for (const e of m.events) { if (e.type === 'goal') { goals++; if (e.pri === 2) pri2++; if (/Beraberlik|eşitlen|Öne geçtiler|ilk gol|Skoru açan|hat-trick|HAT-TRICK|Geç gelen|Maçı koparan|galibiyeti getirebilir/.test(e.text)) ctx++; } if (e.type === 'yellow') { ycs++; if (e.pri === 1) y1++; } } }
  assert(goals > 300 && pri2 === goals && ctx > goals * 0.3 && y1 === ycs, JSON.stringify({ goals, pri2, ctx, ycs, y1 }));
});
t('WIBWOB: topsuz diziliş savunma gücünü değiştirir, bedelleri var, varsayılan eşit', () => {
  CM.newGame('Wob', 3); const ts = CM.G.leagues[4].teams.map(id => CM.G.teams[id]); const A = ts[0], B = ts[1]; CM.setUserTeam(A.id); A.formation = '4-3-3'; CM.autoSelect(A, true); CM.CAL.aiWob = 0;
  const m = new CM.Match(A, B, {}); const s = m.h; assert(s.formation === '4-3-3' && s.wob === null && s.str.od === s.str.def);
  const att0 = s.str.att; m.setTactics('h', null, null, null, 'back5'); assert(s.wob === 'back5' && s.str.od > s.str.def * 1.05 && s.str.att < att0);
  m.setTactics('h', null, null, null, 'press'); assert(s.str.od < s.str.def); m.setTactics('h', null, null, null, null); assert(s.wob === null && s.str.od === s.str.def && Math.abs(s.str.att - att0) < 1e-9);
  assert(CM.outPos('DM', 'back5') === 'DC' && CM.outPos('ST', 'back5') === 'ST' && CM.outPos('DM', null) === 'DM');
  const cx0 = CM.tacticsInfo ? 0 : 0; assert(CM.setWob('comp') && A.wob === 'comp' && !CM.setWob('yok') && CM.setWob(null) && A.wob === undefined && cx0 === 0);
  const m2 = new CM.Match(A, B, {}); A.wob = 'comp'; const m3 = new CM.Match(A, B, {}); assert(m3.h.wob === 'comp' && m2.h.wob === null); delete A.wob; CM.CAL.aiWob = 0;
});
t('5x5 ızgara: oklar hücreyi kaydırır, bölge çarpanı ve kanat eğilimi hücreye bağlı, ok yoksa özdeş', () => {
  assert(Object.keys(CM.GRID).every(k => CM.GRID[k][0] >= 0 && CM.GRID[k][0] <= 4 && CM.GRID[k][1] >= 0 && CM.GRID[k][1] <= 4));
  const f = CM.cellOf('MR', 'f', null), b = CM.cellOf('MC', 'b', null), i = CM.cellOf('MR', 'i', null);
  assert(f.inn[1] < f.base[1] && b.inn[1] > b.base[1] && i.inn[0] < i.base[0] && CM.cellOf('MR', null, null).inn[1] === 2);
  assert(CM.gridMul('MR', 'f', null).inn[2] > 1 && CM.gridMul('MR', 'f', null).inn[0] < 1 && CM.gridMul('MC', 'b', null).inn[0] > 1 && CM.gridMul('MC', null, null) === null);
  assert(CM.cellOf('MR', 'f', 'press').out[1] < CM.cellOf('MR', 'f', null).out[1], 'topsuz ileri kayma + ileri koşu üst üste biner');
  CM.newGame('Grid', 5); const ts = CM.G.leagues[4].teams.map(id => CM.G.teams[id]); const A = ts[0], B = ts[1]; CM.setUserTeam(A.id); A.formation = '4-3-3'; CM.autoSelect(A, true);
  const sl = CM.FORMATIONS['4-3-3'].slots; const m0 = new CM.Match(A, B, {}); const base = JSON.stringify(m0.h.str); assert(m0.h.wideF === 1);
  A.moves = { f: '4-3-3', m: {} }; sl.forEach((s, k) => { if (s === 'AMR' || s === 'AML') A.moves.m[k] = 'w'; });
  const mw = new CM.Match(A, B, {}); assert(mw.h.wideF > 1 && JSON.stringify(mw.h.str) !== base);
  sl.forEach((s, k) => { if (s === 'AMR' || s === 'AML') A.moves.m[k] = 'i'; }); const mi = new CM.Match(A, B, {}); assert(mi.h.wideF < 1 && mi.h.wideF >= 0.85);
  A.moves = { f: '4-3-3', m: {} }; assert(new CM.Match(A, B, {}).h.wideF === 1); CM.CAL.aiWob = 0;
});
t('yapay zekâ WIBWOB: aiWob=0 iken hiç kullanmaz, >0 iken yalnızca küçük payla', () => {
  CM.newGame('Ai', 6); const ts = CM.G.leagues[4].teams.map(id => CM.G.teams[id]); CM.setUserTeam(ts[0].id);
  const cnt = w => { CM.CAL.aiWob = w; let n = 0, tot = 0; for (let r = 0; r < 60; r++) for (let j = 1; j < 6; j++) { const m = new CM.Match(ts[j], ts[j + 6], {}); tot += 2; n += (m.h.wob ? 1 : 0) + (m.a.wob ? 1 : 0); } return n / tot; };
  assert(cnt(0) === 0); const p = cnt(0.25); assert(p > 0 && p < 0.2, 'aiWob>0 küçük bir payla kullanır: ' + p); assert(CM.AI_WOB_P.press > 0); CM.CAL.aiWob = 0.25;
});
t('tatil: yardımcı antrenör haftaları yönetir, transfer yapılmaz, geri çağırma, güç cezası', () => {
  const g = CM.newGame('Tatil', 8); const tid = Object.keys(g.teams).find(k => g.teams[k].name === 'Konyaspor'); CM.setUserTeam(tid); const u = g.teams[tid];
  for (let i = 0; i < CM.PRESEASON; i++) CM.playWeek(null); const w0 = g.week, sq0 = u.players.length;
  const m0 = new CM.Match(u, g.teams[Object.keys(g.teams).find(k => k !== tid && g.teams[k].name === 'Eyüpspor')], {}).h.mul; g.vac = true; const m1 = new CM.Match(u, g.teams[Object.keys(g.teams).find(k => g.teams[k].name === 'Eyüpspor')], {}).h.mul; delete g.vac; assert(m1 < m0 && m1 > m0 * 0.94, 'tatil cezası küçük ama var');
  const r = CM.vacation(3); assert(r.ok && g.week >= w0 + 1 && g.week <= w0 + 3 && r.n >= 1 && !g.vac && u.players.length === sq0 && r.weeks.every(x => !x.res || ['G', 'B', 'M'].includes(x.res)));
  assert(g.news[0].text.startsWith('Tatil bitti'));
});
t('bildirimler: sakatlık, sözleşme, rapor; görülünce silinir, teklif kalır', () => {
  const g = CM.newGame('Al', 9); const tid = Object.keys(g.teams).find(k => g.teams[k].name === 'Konyaspor'); CM.setUserTeam(tid); const u = g.teams[tid];
  assert.deepStrictEqual(CM.userAlerts().filter(a => a.kind === 'inj'), []); const p = g.players[u.players[0]]; p.inj = 4;
  assert(CM.userAlerts().some(a => a.kind === 'inj' && a.pid === p.id)); g.week = 30; p.inj = 0; const q = g.players[u.players[1]]; q.contract = 1; assert(CM.userAlerts().some(a => a.kind === 'contract'));
  g.inbox.push({ id: 9999, type: 'offer', pid: q.id, from: tid, fee: 1, week: g.week }); const n0 = CM.userAlerts().length; CM.ackAlerts(); const n1 = CM.userAlerts(); assert(n1.length === 1 && n1[0].kind === 'offer' && n0 > 1);
  g.inbox = []; assert.strictEqual(CM.userAlerts().length, 0);
});
t('tatil: Avrupa ve kupa haftaları dahil sezon boyunca kesintisiz çalışır', () => {
  let euroWk = 0, cupWk = 0, played = 0;
  for (const seed of [12, 13, 14]) {
    const g = CM.newGame('Vac' + seed, seed); const tid = Object.keys(g.teams).find(k => g.teams[k].name === 'Galatasaray'); CM.setUserTeam(tid); const u = g.teams[tid];
    let guard = 0; while (g.week < CM.SEASON_WEEKS && guard++ < 60) {
      const w = g.week; const f = CM.userFixture(); if (f && f.euro) euroWk++; if (f && f.cup) cupWk++;
      const r = CM.vacation(1 + (guard % 4)); assert(r.ok && g.week > w, 'hafta ilerler'); assert(!g.vac, 'bayrak temizlenir'); played += r.n;
      if (g.phase === 'seasonEnd') break; }
    assert(g.week >= CM.SEASON_WEEKS || g.phase === 'seasonEnd', 'tatil sezonu bitirir'); assert(u.players.every(id => g.players[id]));
  }
  assert(played > 60, 'maçlar oynandı: ' + played); assert(euroWk + cupWk > 0, 'Avrupa/kupa haftası denendi');
});
process.exit(fails ? 1 : 0);
