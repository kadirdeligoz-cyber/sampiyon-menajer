// Uçtan uca arayüz testi: node tests/e2e.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errs.push(m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../dist/index.html');
  await pg.goto(url);
  const shot = n => pg.screenshot({ path: path.resolve(__dirname, '../shots/' + n + '.png'), fullPage: false });
  const click = async sel => { await pg.locator(sel).first().click(); await pg.waitForTimeout(60); };
  const step = m => console.log('•', m);
  const noHScroll = async n => { const w = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (w > 1) errs.push(n + ': yatay taşma ' + w + 'px'); };

  await shot('01-menu'); await noHScroll('menu');
  await click('text=Yeni kariyer'); await shot('02-yeni');
  await pg.fill('#mgr', 'Test Menajer'); await click('[data-act=create]');
  await pg.waitForSelector('[data-act=pickteam]'); step('dünya oluşturuldu');
  await click('[data-act=lg][data-l=TUR]'); await shot('03-secim'); await noHScroll('select');
  await click('[data-act=pickteam] >> nth=4'); await shot('03b-takim');
  await click('[data-act=confirmteam]');
  await pg.waitForSelector('[data-act=skipweek]'); await shot('04-kulup'); await noHScroll('hub'); step('kulüp seçildi (0. hafta: sezon açılışı)');
  await click('[data-act=go][data-s=finance]'); await shot('04c-butce'); await noHScroll('finance');
  await click('[data-act=sponsor][data-i="1"]'); step('sponsor: ' + (await pg.locator('#toast').innerText().catch(() => '')));
  await click('[data-act=ticket][data-k=low]'); await pg.locator('text=Bilet fiyatı').scrollIntoViewIfNeeded(); await shot('04c2-bilet');
  await click('[data-act=back]'); await click('[data-act=go][data-s=board]'); await shot('04g-yonetim'); await noHScroll('board');
  await click('[data-act=back]'); await click('[data-act=go][data-s=finance]');
  if (await pg.locator('[data-act=budget]').count()) { await click('[data-act=budget] >> nth=0'); step('bütçe: ' + (await pg.locator('#toast').innerText().catch(() => ''))); }
  await click('[data-act=back]'); await click('[data-act=go][data-s=youth]'); await shot('04d-altyapi'); await noHScroll('youth');
  if (await pg.locator('[data-act=academy]:not([disabled])').count()) { await click('[data-act=academy]:not([disabled]) >> nth=0'); step('altyapı: ' + (await pg.locator('#toast').innerText().catch(() => ''))); }
  await click('#tabs [data-k=hub]'); await click('[data-act=go][data-s=training]'); await click('[data-act=training][data-k=heavy]'); await shot('04f-antrenman'); await noHScroll('training'); step('antrenman: yoğun');
  await click('#tabs [data-k=hub]');
  await click('[data-act=go][data-s=vacation]:visible'); await shot('04h-tatil'); await noHScroll('vacation'); await click('[data-act=vacgo][data-w="1"]'); await shot('04i-tatil-rapor'); step('tatil: ' + (await pg.locator('#toast').innerText().catch(() => ''))); await click('[data-act=back]');
  await click('#tabs [data-k=hub]');
  await click('#tabs [data-k=squad]'); await shot('05-kadro'); await noHScroll('squad');
  await click('[data-act=player]:visible'); await shot('06-oyuncu'); await noHScroll('player');
  await pg.locator('text=Moral ve rol').scrollIntoViewIfNeeded(); await shot('06b-moral');
  await click('[data-act=talk][data-k=praise]'); step('görüşme: ' + (await pg.locator('#toast').innerText().catch(() => '')));
  await click('#tabs [data-k=tactics]'); await click('[data-act=form][data-f="4-3-3"]'); await shot('07-taktik'); await noHScroll('tactics');
  await click('[data-act=slot][data-i="9"]'); await pg.waitForSelector('.sheet'); await click('.sheet [data-act=setslot] >> nth=2'); step('taktik/mevki değişti');
  await click('[data-act=instr][data-k=press][data-v="1"]'); await click('[data-act=instr][data-k=width][data-v="1"]');
  await click('[data-act=slot][data-i="1"]'); await pg.waitForSelector('.sheet [data-act=setrole]'); await click('.sheet [data-act=setrole] >> nth=1'); await shot('07c-rol'); await click('[data-act=close]');
  await pg.locator('text=Takım talimatları').scrollIntoViewIfNeeded(); await shot('07b-talimat'); await noHScroll('tactics2'); step('talimat + rol');
  // transfer
  await click('#tabs [data-k=transfer]'); await pg.selectOption('#f-pos', 'ST'); await pg.fill('#f-pr', '3'); await click('[data-act=fapply]');
  await shot('08-transfer'); await noHScroll('transfer');
  await click('.list [data-act=player]'); await shot('08b-scout'); if (await pg.locator('[data-act=scoutord]').count()) { await click('[data-act=scoutord][data-lv="2"]'); step('scout: ' + (await pg.locator('#toast').innerText().catch(() => ''))); } await click('[data-act=short]'); await click('[data-act=bid]');
  await pg.waitForSelector('text=Kalıcı transfer'); await click('[data-act=ofplan][data-k=half]'); await click('[data-act=ofsell][data-v="0.1"]'); await click('[data-act=ofset] >> nth=3');
  await click('[data-act=swappick]'); await pg.waitForSelector('.sheet [data-act=ofswap]'); await click('.sheet [data-act=ofswap] >> nth=0');
  await click('[data-act=ofswap][data-v=""]');
  await shot('08b-teklif-ekrani'); await noHScroll('offer');
  await click('[data-act=ofsend]');
  if (await pg.locator('[data-act=ofcounter]').count()) await click('[data-act=ofcounter]');
  let txt = await pg.locator('#view').innerText(); step('teklif yanıtı: ' + txt.split('\n').find(l => /kabul|redd|ciddi|istiyor|dar|yetersiz/i.test(l)));
  if (await pg.locator('#modal [data-act=ctsend]').count() && await pg.locator('#modal').isVisible()) {
    if (await pg.locator('[data-act=ctrole][data-v="İlk 11"]').count()) await click('[data-act=ctrole][data-v="İlk 11"]'); await click('[data-act=ctclause][data-v="2"]'); await shot('08c-sozlesme'); await noHScroll('ct');
    await click('[data-act=ctsend]');
    if (await pg.locator('[data-act=ctaccept]').count()) await click('[data-act=ctaccept]');
    step('sözleşme: ' + (await pg.locator('#toast').innerText().catch(() => '')));
  }
  if (await pg.locator('#modal').isVisible()) await click('[data-act=close]');
  // kiralık
  await click('#tabs [data-k=transfer]'); await click('[data-act=ttab][data-k=short]'); await shot('08d-takip'); await noHScroll('short');
  await click('[data-act=ttab][data-k=search]'); await pg.selectOption('#f-pos', ''); await pg.fill('#f-pr', '6'); await pg.fill('#f-amax', '21'); await click('[data-act=fapply]');
  await click('.list [data-act=player] >> nth=4'); await click('[data-act=bid]'); await click('[data-act=ofmode][data-k=loan]'); await click('[data-act=lshare][data-v="0.5"]');
  await click('[data-act=lsend]'); if (await pg.locator('[data-act=lsend]').count()) await click('[data-act=lsend]');
  await shot('08e-kiralik'); step('kiralık: ' + (await pg.locator('#view .msg').count() ? await pg.locator('#view .msg').first().innerText() : 'imzalandı'));
  await click('#tabs [data-k=transfer]'); await click('[data-act=ttab][data-k=loans]'); await noHScroll('loans');
  await pg.evaluate(() => { const g = CM.G; const u = g.teams[g.userTeam]; const b = Object.values(g.teams).find(x => x.tier === 1 && x.id !== u.id); const p = u.players.map(id => g.players[id]).filter(x => !x.loan && !x.pendingSale).pop(); b.transferBudget += 5e7; g.inbox.unshift({ id: g.nextMsg++, type: 'offer', pid: p.id, from: b.id, fee: 2e6, max: 2.3e6, rounds: 0, week: g.week, text: b.name + ', ' + CM.pname(p) + ' için 2 Mn € teklif etti.' }); });
  await click('[data-act=ttab][data-k=offers]'); await click('[data-act=coopen] >> nth=0'); await shot('08e-karsi-teklif'); await noHScroll('counter');
  await click('[data-act=coset] >> nth=3'); await click('[data-act=cosend]'); step('karşı teklif: ' + (await pg.locator('#toast').innerText().catch(() => '-')));
  if (await pg.locator('[data-act=coopen]').count()) { await click('[data-act=coopen] >> nth=0'); await click('[data-act=coset] >> nth=0'); await click('[data-act=cosend]'); step('2. karşı teklif: ' + (await pg.locator('#toast').innerText().catch(() => '-'))); }
  await shot('08f-karsi-teklif-sonuc');
  await shot('09-teklif');
  if (await pg.locator('.sheet').count() && await pg.locator('#modal').isVisible()) await click('[data-act=close]');
  // serbest oyuncu
  await click('#tabs [data-k=transfer]'); await click('[data-act=ttab][data-k=free]'); await click('[data-act=fapply]'); await click('.list [data-act=player] >> nth=5'); await click('[data-act=contract]');
  await click('[data-act=ctsend]'); if (await pg.locator('[data-act=ctaccept]').count()) await click('[data-act=ctaccept]');
  step('serbest: ' + (await pg.locator('#toast').innerText().catch(() => '')));
  if (await pg.locator('#modal').isVisible()) await click('[data-act=close]');
  // canlı maç
  await click('#tabs [data-k=hub]'); await click('[data-act=go][data-s=cup]'); await shot('04e-kupa'); await noHScroll('cup');
  await click('#tabs [data-k=hub]'); await click('[data-act=skipweek]'); if (await pg.locator('[data-act=skipweek]').count()) { await shot('04i-hazirlik-2'); step('hazırlık: ' + (await pg.locator('#view h2').first().innerText())); await click('[data-act=skipweek]'); } await pg.waitForSelector('[data-act=go][data-s=prematch]');
  await click('text=Maç öncesi'); await shot('10-maconcesi'); await noHScroll('prematch');
  await click('[data-act=go][data-s=scout]'); await shot('10e-rakip'); await noHScroll('scout');
  await pg.locator('text=Önerilen plan').scrollIntoViewIfNeeded(); await shot('10f-plan'); await click('[data-act=applyplan][data-m="1"]'); await click('[data-act=mplan][data-k=trail][data-v="1"]'); step('rakip analizi: plan uygulandı'); await click('[data-act=back]');
  await click('[data-act=go][data-s=press]'); await shot('10c-basin'); await noHScroll('press');
  let qn = 0; while (await pg.locator('[data-act=pressans]').count() && qn++ < 4) await click('[data-act=pressans] >> nth=' + (qn === 1 ? 2 : 0));
  await shot('10d-basin-cevap'); step('basın: ' + (await pg.locator('#view .msg').count()) + ' cevap'); await click('[data-act=back]');
  const fix = await pg.locator('[data-act=autosel]').count(); if (fix) await click('[data-act=autosel]');
  await click('[data-act=kickoff]'); await click('[data-act=speed][data-x="4"]');
  await pg.waitForTimeout(2500); await shot('11-canli'); await noHScroll('live');
  await click('[data-act=lsub]'); await click('[data-act=linstr][data-k=tempo][data-v="1"]'); await click('[data-act=subout] >> nth=7'); await click('[data-act=subin] >> nth=0'); await click('[data-act=close]');
  await click('[data-act=pause]'); await click('[data-act=skip]');
  await pg.waitForSelector('#ftbtn:not([disabled])'); await click('#ftbtn'); await shot('12-sonuc'); await noHScroll('result'); step('canlı maç bitti');
  if (await pg.locator('[data-act=postans]').count()) { await pg.locator('[data-act=postans]').first().scrollIntoViewIfNeeded(); await shot('12b-mac-sonu-basin'); await click('[data-act=postans] >> nth=0'); step('maç sonu basın: ' + (await pg.locator('#view .msg').first().innerText())); }
  const sc = await pg.locator('.sc').innerText(); step('skor ' + sc);
  await click('[data-act=afterresult]');
  // kaydet + yeniden yükle
  await pg.reload(); await click('[data-act=continue]'); await pg.waitForSelector('text=Maç öncesi');
  const wk = await pg.evaluate(() => CM.G.week); if (wk !== 3) errs.push('yükleme sonrası hafta ' + wk); step('kaydet/yükle OK (hafta ' + wk + ')');
  // sezon sonuna kadar hızlı sonuç
  let w, it = 0, euroShots = 0, euroGrp = false;
  const CM_WEEKS = await pg.evaluate(() => CM.SEASON_WEEKS);
  while ((w = await pg.evaluate(() => CM.G.week)) < CM_WEEKS && it++ < 95) {
    await click('#tabs [data-k=hub]');
    if (w >= 16 && !euroGrp && await pg.locator('text=⭐').count()) { euroGrp = true; await click('[data-act=go][data-s=cup]'); await shot('04h-avrupa'); await noHScroll('euro'); step('Avrupa: ' + (await pg.locator('#view .acc').first().innerText().catch(() => '-'))); await click('#tabs [data-k=hub]'); }
    const offers = await pg.locator('[data-act=offer][data-y="0"]').count(); if (offers) await click('[data-act=offer][data-y="0"]');
    if (await pg.locator('[data-act=skipweek]').count()) { await click('[data-act=skipweek]'); step('milli ara geçildi (hafta ' + w + ')'); if (w === 8) { await shot('04b-milliara'); await noHScroll('idle'); } continue; }
    const isCup = await pg.locator('h2:has-text("Türkiye Kupası")').count(); const isEuro = await pg.locator('h2:has-text("⭐")').count();
    await click('text=Maç öncesi'); if (isEuro && !euroShots) await shot('10b-avrupa-oncesi'); await click('[data-act=quick]');
    if (await pg.locator('[data-act=postans]').count()) await click('[data-act=postans] >> nth=0');
    if (isEuro) { await pg.waitForSelector('[data-act=afterresult]'); if (euroShots++ < 2) await shot('18-avrupa-sonuc-' + euroShots); step('Avrupa maçı (hafta ' + w + '): ' + (await pg.locator('.sc').innerText()) + ' ' + (await pg.locator('.score + div').first().innerText().catch(() => ''))); await click('[data-act=afterresult]'); continue; }
    if (isCup) { await pg.waitForSelector('[data-act=afterresult]'); await shot('17-kupa-sonuc-' + w); step('kupa maçı: ' + (await pg.locator('.sc').innerText()) + ' ' + (await pg.locator('.score + div').first().innerText().catch(() => ''))); } await pg.waitForSelector('[data-act=afterresult]');
    if (w === 20 && !(await pg.evaluate(() => CM.G.week === 20))) { await click('#tabs [data-k=table]'); await shot('13-tablo'); await noHScroll('table'); await click('[data-act=go][data-s=fixtures]'); await shot('14-fikstur'); await click('#tabs [data-k=hub]'); continue; }
    await click('[data-act=afterresult]');
  }
  if (!(await pg.locator('text=Sezon sonu').count())) { await click('#tabs [data-k=hub]'); }
  if (await pg.locator('[data-act=seasonend]').count()) await click('[data-act=seasonend]');
  await pg.waitForSelector('[data-act=newseason]'); await shot('15-sezonsonu'); await noHScroll('seasonend'); step('sezon sonu ekranı');
  if (await pg.locator('[data-act=job]').count()) await click('[data-act=job]');
  await click('[data-act=newseason]'); await pg.waitForSelector('[data-act=skipweek], [data-act=go][data-s=prematch]', { timeout: 15000 });
  const s = await pg.evaluate(() => [CM.G.season, CM.G.week, CM.G.history.length]); step('yeni sezon ' + s.join('/'));
  if (s[0] !== 2027 || s[1] !== 0) errs.push('yeni sezon başlamadı');
  await shot('16-yenisezon');
  console.log(errs.length ? 'HATALAR:\n' + errs.join('\n') : 'Hata yok ✔');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
