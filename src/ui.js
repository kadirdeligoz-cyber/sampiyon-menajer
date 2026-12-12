/* Champions Manager TR 26-27 — mobil arayüz */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const G = () => CM.G;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const M = v => CM.fmtMoney(v);
const KEY = 'sm0102_';
const S = { screen: 'menu', params: {}, stack: [], match: null, timer: null, speed: 1, paused: false, filters: null, sortSquad: 'pos', lg: null, tableTab: 'pts', fxWeek: null, tTab: 'search' };

// ------------------------------------------------------------ kayıt
const store = {
  get(k) { try { return localStorage.getItem(KEY + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(KEY + k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(KEY + k); } catch (e) { /* yok */ } },
};
function meta() { try { return JSON.parse(store.get('meta') || '{}'); } catch (e) { return {}; } }
function saveTo(slot, silent) {
  if (!G()) return false;
  const data = LZString.compressToUTF16(CM.serialize());
  const ok = store.set(slot, data);
  if (ok) {
    const m = meta(); const t = G().teams[G().userTeam];
    m[slot] = { team: t ? t.name : '-', season: CM.seasonLabel(G().season), week: G().week, date: new Date().toLocaleString('tr-TR'), manager: G().manager };
    store.set('meta', JSON.stringify(m));
  }
  if (!silent) toast(ok ? 'Kariyer kaydedildi.' : 'Kayıt başarısız: tarayıcı depolaması kullanılamıyor.');
  return ok;
}
function loadFrom(slot) {
  const raw = store.get(slot); if (!raw) { toast('Bu yuvada kayıt yok.'); return false; }
  try { CM.load(LZString.decompressFromUTF16(raw)); return true; } catch (e) { toast('Kayıt okunamadı.'); return false; }
}
const autosave = () => { if (G() && G()._bal) return false; return saveTo('auto', true); };

// ------------------------------------------------------------ yardımcılar
// Ses efektleri (WebAudio, dosyasız): gol, düdük, kart; kapatılabilir
const sfx = (() => { let ctx = null; const on = () => store.get('sfx') !== '0';
  const tone = (f, t0, d, type, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, ctx.currentTime + t0); g.gain.setValueAtTime(0.0001, ctx.currentTime + t0); g.gain.exponentialRampToValueAtTime(vol || 0.12, ctx.currentTime + t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + d); o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + d + 0.05); };
  return { on, play(k) { if (!on()) return; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume();
    if (k === 'goal') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, 0.28, 'triangle', 0.14)); if (navigator.vibrate) navigator.vibrate([60, 40, 90]); }
    else if (k === 'whistle') { tone(2300, 0, 0.35, 'square', 0.05); tone(2250, 0.4, 0.5, 'square', 0.05); }
    else if (k === 'card') tone(420, 0, 0.16, 'sawtooth', 0.07); } catch (e) { /* ses yok */ } } };
})();
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => el.hidden = true, 2600); }
function crest(t, size) {
  size = size || 32; const [c1, c2] = t.colors; const ini = esc(t.short.slice(0, 3).toUpperCase());
  const shapes = [
    `<path d="M16 1 L30 5 V15 C30 24 23 29 16 31 C9 29 2 24 2 15 V5 Z" fill="${c1}" stroke="${c2}" stroke-width="2"/><path d="M16 2 V30" stroke="${c2}" stroke-width="5" opacity=".55"/>`,
    `<circle cx="16" cy="16" r="14.5" fill="${c1}" stroke="${c2}" stroke-width="2.5"/><circle cx="16" cy="16" r="9" fill="none" stroke="${c2}" stroke-width="1.2" opacity=".7"/>`,
    `<path d="M3 3 H29 V18 C29 25 22 29 16 31 C10 29 3 25 3 18 Z" fill="${c1}" stroke="${c2}" stroke-width="2"/><path d="M3 12 H29" stroke="${c2}" stroke-width="6" opacity=".55"/>`,
    `<path d="M16 1 L31 16 L16 31 L1 16 Z" fill="${c1}" stroke="${c2}" stroke-width="2"/>`,
  ];
  const txt = c1 === '#ffffff' || c1 === '#f5c518' ? '#111' : '#fff';
  return `<svg class="crest" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${shapes[t.crest % 4]}<text x="16" y="19.5" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="9" fill="${txt}" stroke="rgba(0,0,0,.35)" stroke-width=".4">${ini}</text></svg>`;
}
function stars(rep) { const n = Math.max(1, Math.min(5, Math.round((rep - 30) / 13))); return '<span class="acc" aria-label="itibar ' + n + '/5">' + '★'.repeat(n) + '<span class="mut">' + '★'.repeat(5 - n) + '</span></span>'; }
function abCls(v) { return v >= 78 ? 't1' : v >= 66 ? 't2' : v >= 55 ? 't3' : 't4'; }
function ab(v) { return `<span class="ab ${abCls(v)}">${Math.round(v)}</span>`; }
// Prosedürel, kurgusal oyuncu portresi (gerçek kişiye benzetme amacı yok): id'den türetilen ten, saç, sakal; forma kulüp renginde
function hashN(n, k) { let x = (n * 2654435761 + k * 40503) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }
const SKIN = ['#f5d0b0', '#e9b48f', '#d39a72', '#b07850', '#8a5a3b', '#5e3b26'], HAIR = ['#1b1410', '#3a2618', '#6b4425', '#a8743b', '#d9b26a', '#2b2b2b', '#8c8c8c'];
function face(p, size) {
  size = size || 40; const id = typeof p.id === 'number' ? p.id : String(p.id).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const h = k => hashN(id, k); const nat = p.nat; const darkP = ['TUR', 'ESP', 'ITA', 'FOR'].includes(nat) ? 0.35 : 0.2;
  const sk = SKIN[Math.min(5, Math.floor(h(1) < darkP ? 3 + h(2) * 3 : h(3) * 3))]; const hc = p.age >= 33 && h(4) < .4 ? HAIR[6] : HAIR[Math.floor(h(5) * 6)];
  const t = p.team ? team(p.team) : null; const [j1, j2] = t ? t.colors : ['#56627a', '#c9d1e0'];
  const st = Math.floor(h(6) * 5); const hair = [
    'M11 17 Q11 6 20 6 Q29 6 29 17 Q27 11 20 11 Q13 11 11 17Z',
    'M10.5 18 Q10 5 20 5 Q30 5 29.5 18 Q28 9 20 9.5 Q12 9 10.5 18Z',
    'M12 14 Q14 7 20 7 Q26 7 28 14 Q24 10.5 20 10.5 Q16 10.5 12 14Z',
    'M10 19 Q9 4 20 4 Q31 4 30 19 L28.5 13 Q20 7 11.5 13Z',
    'M13 12 Q20 8.5 27 12 Q24 10 20 10 Q16 10 13 12Z'][st];
  const beard = h(7) < (p.age > 24 ? .35 : .12);
  return `<svg class="face" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><defs><clipPath id="fc${id}"><circle cx="20" cy="20" r="20"/></clipPath></defs><g clip-path="url(#fc${id})"><rect width="40" height="40" fill="${t ? 'var(--panel2)' : '#1b2233'}"/>
    <path d="M4 40 Q6 29 20 28 Q34 29 36 40Z" fill="${j1}"/><path d="M16 28.6 L20 33 L24 28.6" fill="none" stroke="${j2}" stroke-width="1.6"/>
    <rect x="16.5" y="22" width="7" height="7" rx="2" fill="${sk}"/><ellipse cx="20" cy="17.5" rx="8.2" ry="9.6" fill="${sk}"/>
    <circle cx="11.9" cy="18" r="1.6" fill="${sk}"/><circle cx="28.1" cy="18" r="1.6" fill="${sk}"/>
    ${beard ? `<path d="M12.2 19 Q13 27.5 20 27.5 Q27 27.5 27.8 19 Q26 24 20 24 Q14 24 12.2 19Z" fill="${hc}" opacity=".85"/>` : ''}
    <path d="${hair}" fill="${hc}"/><circle cx="16.7" cy="17.6" r=".95" fill="#1a1a1a"/><circle cx="23.3" cy="17.6" r=".95" fill="#1a1a1a"/>
    <path d="M15.2 15.4 L18.2 15" stroke="${hc}" stroke-width=".9" stroke-linecap="round"/><path d="M21.8 15 L24.8 15.4" stroke="${hc}" stroke-width=".9" stroke-linecap="round"/>
    <path d="M18 22.6 Q20 23.6 22 22.6" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".8" stroke-linecap="round"/></g></svg>`;
}
function posTag(pos) { return `<span class="pos ${CM.POS_GROUP[pos]}">${CM.POS_TR[pos]}</span>`; }
function attrCls(v) { return v >= 18 ? 'v5' : v >= 15 ? 'v4' : v >= 10 ? 'v3' : 'v1'; } // 1–9 gri · 10–14 sarı-beyaz · 15–17 turuncu · 18–20 kırmızı-altın
function contractEnd(p) { return p.contract <= 0 ? 'Yok' : 'Haz ' + (G().season + p.contract); }
function moraleTxt(m) { return m >= 80 ? '<span class="good">Çok iyi</span>' : m >= 60 ? 'İyi' : m >= 40 ? '<span class="warn">Orta</span>' : '<span class="bad">Düşük</span>'; }
function team(id) { return G().teams[id]; }
function userTeam() { return G().teams[G().userTeam]; }
function playerStatus(p) {
  const t = [];
  if (p.inj > 0) t.push(`<span class="tag bad">Sakat ${p.inj}h</span>`);
  if (p.ban > 0) t.push(`<span class="tag bad">Cezalı ${p.ban}</span>`);
  if (p.pendingSale) t.push(`<span class="tag acc">Satıldı → ${esc(CM.G.teams[p.pendingSale].short || CM.G.teams[p.pendingSale].name)}</span>`);
  if (p.listed) t.push('<span class="tag warn">Satışta</span>');
  if (p.pre) t.push(`<span class="tag ${p.team === G().userTeam ? 'bad' : 'info'}">Ön sözleşme: ${esc(G().teams[p.pre.to].short || G().teams[p.pre.to].name)}</span>`);
  if (p.loanListed) t.push('<span class="tag info">Kiralık listesinde</span>');
  if (p.loan) t.push(p.loan.to === G().userTeam ? '<span class="tag info">Kiralık</span>' : p.loan.from === G().userTeam ? '<span class="tag info">Bizden kiralık</span>' : '<span class="tag">Kiralık</span>');
  if (p.team === G().userTeam) {
    if (p.wantsOut) t.push('<span class="tag bad">Ayrılmak istiyor</span>');
    else if (p.complaint) t.push('<span class="tag warn">Mutsuz</span>');
    if (p.promise) t.push('<span class="tag info">Söz verildi</span>');
  }
  if (p.contract === 1 && p.team === G().userTeam) t.push('<span class="tag warn">Söz. bitiyor</span>');
  return t.join(' ');
}
const ICON = {
  club: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 L20 5 V12 C20 17 16 20.5 12 22 C8 20.5 4 17 4 12 V5 Z"/></svg>',
  squad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-4 3.4-6 6.5-6s5.7 2 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c3 0 5 1.6 5.5 5"/></svg>',
  tactic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18"/><circle cx="12" cy="12" r="3"/></svg>',
  transfer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
  league: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
};

// ------------------------------------------------------------ yönlendirme
function go(screen, params, opts) {
  if (S.screen === 'live' && screen !== 'live' && S.match && !S.match.done && !(opts && opts.force)) { toast('Maç devam ediyor.'); return; }
  if (!(opts && opts.replace) && S.screen !== screen) S.stack.push([S.screen, S.params]);
  if (opts && opts.reset) S.stack = [];
  if (S.stack.length > 30) S.stack.shift();
  S.screen = screen; S.params = params || {};
  render(); window.scrollTo(0, 0);
}
function back() { const p = S.stack.pop(); if (p) { S.screen = p[0]; S.params = p[1]; render(); } else go('hub', {}, { reset: true }); }
const TABS = [['hub', 'Kulüp', 'club'], ['squad', 'Kadro', 'squad'], ['tactics', 'Taktik', 'tactic'], ['transfer', 'Transfer', 'transfer'], ['table', 'Lig', 'league']];
const TAB_OF = { offer: 'transfer', board: 'hub', hub: 'hub', squad: 'squad', player: 'squad', tactics: 'tactics', transfer: 'transfer', table: 'table', fixtures: 'table', prematch: 'hub', result: 'hub', finance: 'hub', youth: 'hub', cup: 'hub', training: 'hub' };

// Kulüp renk teması: kullanıcı kulübünün renkleri arayüze akar (okunabilirlik için açıklık sınırlanır)
const SIDE2 = [['news', 'Haberler'], ['fixtures', 'Fikstür'], ['training', 'Antrenman'], ['scout', 'Rakip analizi'], ['youth', 'Altyapı'], ['finance', 'Finans'], ['board', 'Yönetim'], ['cup', 'Kupalar'], ['vacation', 'Tatile çık'], ['mods', 'Mod paketi'], ['balance', 'Denge testi']];
const COLS = new Set(['hub', 'player', 'board', 'finance', 'club', 'training', 'youth', 'prematch', 'result', 'seasonend', 'cup', 'news']);
// Sol menü üstü: tarih, büyük "Devam Et" ve yeni mesaj uyarısı (masaüstü)
function sideTop() {
  const g = G(); const f = CM.userFixture(); const end = g.phase === 'seasonEnd' || g.phase === 'summary';
  const label = end ? 'Sezonu bitir' : f ? 'Maça git' : 'Haftayı geç';
  const msgs = CM.userAlerts().length;
  return `<div class="side-top"><div class="side-date">${esc(CM.seasonLabel(g.season))} · ${Math.min(g.week + 1, CM.SEASON_WEEKS)}. hafta</div><button class="side-cont" data-act="cont">${label} ›</button>${msgs ? `<button class="side-msg" data-act="msgs">● ${msgs} yeni mesaj</button>` : ''}</div>`;
}
function applyTheme(t) {
  const r = document.documentElement.style; if (!t) { r.removeProperty('--club1'); r.removeProperty('--club2'); return; }
  const lum = h => { const [a, b, c] = hexRgb(h); return (0.299 * a + 0.587 * b + 0.114 * c) / 255; };
  let [c1, c2] = t.colors; if (lum(c1) > 0.8 && lum(c2) < 0.8) [c1, c2] = [c2, c1];
  r.setProperty('--club1', c1); r.setProperty('--club2', c2);
}
function render() {
  const sc = SCREENS[S.screen]; const out = sc(S.params) || {};
  const showBack = out.back !== false && S.stack.length > 0;
  const ut = G() && G().userTeam ? team(G().userTeam) : null; applyTheme(ut);
  $('#view').className = COLS.has(S.screen) ? 'cols' : '';
  document.body.dataset.screen = S.screen; document.body.classList.toggle('ingame', !!(ut && TAB_OF[S.screen]));
  $('#top').innerHTML = `${showBack ? '<button class="iconbtn" data-act="back" aria-label="Geri">‹</button>' : ''}${ut && TAB_OF[S.screen] ? `<span class="topcrest">${crest(ut, 30)}</span>` : ''}<h1>${out.title || ''}${out.sub ? `<div class="sub">${out.sub}</div>` : ''}</h1>${out.right || ''}`;
  $('#view').innerHTML = out.html || '';
  const tabs = $('#tabs'); const inGame = G() && G().userTeam && TAB_OF[S.screen];
  tabs.hidden = !inGame;
  if (inGame) tabs.innerHTML = sideTop() + '<div class="in">' + TABS.map(([k, l, i]) => `<button data-act="tab" data-k="${k}" class="${TAB_OF[S.screen] === k ? 'on' : ''}">${ICON[i]}${l}</button>`).join('') + '</div>'
    + '<div class="side2">' + SIDE2.map(([k, l]) => `<button data-act="go" data-s="${k}" class="${S.screen === k ? 'on' : ''}">${l}</button>`).join('') + '</div>';
  if (out.after) out.after();
}

// ------------------------------------------------------------ modal
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; }
function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

// ============================================================ EKRANLAR
const SCREENS = {};

// 1. Ana menü
SCREENS.menu = () => {
  const m = meta(); const auto = m.auto;
  return { title: '', back: false, html: `
    <div class="hero"><div class="board">Futbol Menajerliği · Sezon 2026-27 · Gerçek kulüpler</div>
      <h1 class="logo" lang="en">Champions<br>Manager TR<span class="by">by Deligoz</span></h1>
      <p class="mut small" style="max-width:34ch">5 lig, 100 kulüp, 2.000'den fazla kurgusal futbolcu. Kadronu kur, taktiğini seç, şampiyonluğa oyna.</p></div>
    ${auto ? `<button class="btn pri block" data-act="continue">Devam et<div class="tiny" style="text-transform:none;letter-spacing:0;font-family:var(--f-body);font-weight:500">${esc(auto.team)} · ${esc(auto.season)} · ${auto.week}. hafta</div></button>` : ''}
    <button class="btn ${auto ? '' : 'pri'} block" data-act="go" data-s="newcareer">Yeni kariyer</button>
    <button class="btn block" data-act="go" data-s="load">Kariyer yükle</button>
    <button class="btn block" data-act="go" data-s="balance">Denge testi</button>
    <div class="card small mut"><b class="acc">Nasıl oynanır</b>Kulübünü seç → kadro ve taktiği ayarla → her hafta maç öncesi ekranından maçı canlı izle veya hızlı sonuçlandır. Transferler 1-5. ve 20-23. haftalarda açıktır; kapalı dönemde gelen teklifleri kabul ederseniz oyuncu dönem açılınca gider. Serbest oyuncular her zaman imzalanabilir. Sezon 41 haftadır: ilk 2 hafta hazırlık dönemi (1. hafta Türkiye Süper Kupası), lig 3. haftada başlar. Almanya ve Türkiye ligleri 18 takımlıdır (34 maç); Süper Lig'in boş haftalarında Türkiye Kupası turları oynanır. Son haftadan sonra sezon sonu ödülleri dağıtılır, her ligde son 3 takım küme düşer. Süper Lig kadroları 2026-27 güncel kadrolarıdır, diğer ligler 2025-26 sezon sonu bilgisine dayanır; yetenek puanları tahminidir.</div>` };
};

// 2. Yeni kariyer
SCREENS.newcareer = () => ({ title: 'Yeni kariyer', html: `
  <div class="card"><label class="f" for="mgr">Menajer adı<input id="mgr" maxlength="28" value="${esc(store.get('lastname') || '')}" placeholder="Örn. Kadir Deligöz" autocomplete="off"></label>
  <p class="small mut" style="margin:0">Dünya her kariyerde yeniden oluşturulur: takım isimleri, armalar ve oyuncular kurgusaldır, güçleri ve bütçeleri kulüp itibarına göre dağıtılır.</p>
  <button class="btn pri block" data-act="create">Dünyayı oluştur</button></div>` });

// 3. Lig ve takım seçimi
SCREENS.select = () => {
  const g = G(); S.lg = S.lg || g.leagues[0].id;
  const L = g.leagues.find(l => l.id === S.lg);
  const ts = L.teams.map(team).sort((a, b) => b.rep - a.rep);
  return { title: 'Kulüp seç', sub: esc(g.manager), back: false, html: `
    <div class="chips">${g.leagues.map(l => `<button class="chip ${l.id === S.lg ? 'on' : ''}" data-act="lg" data-l="${l.id}">${esc(l.country)}</button>`).join('')}</div>
    <h2>${esc(L.name)}</h2>
    <div class="list">${ts.map(t => `<button class="li" data-act="pickteam" data-t="${t.id}">${crest(t, 34)}<div class="grow"><div class="ell"><b>${esc(t.name)}</b></div><div class="small mut">${stars(t.rep)} · Hedef: ${CM.boardTarget(t)}</div>${CM.coachName(t) ? `<div class="tiny mut ell">T.D.: ${esc(CM.coachName(t))}</div>` : ''}</div><div style="text-align:right"><div class="num small">${M(t.transferBudget)}</div>${ab(CM.teamAvgAbility(t, 11))}</div></button>`).join('')}</div>` };
};

// 4. Kulüp ana ekranı
// Hafif atmosfer: kulüp renginde, takıma göre değişen stadyum / şehir silüeti (dosyasız SVG)
function stadiumBanner(t) {
  const h = k => hashN(t.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7), k); const [c1, c2] = t.colors || ['#2a3b66', '#ffb627'];
  let city = ''; let x = 0; let i = 0; while (x < 360) { const w = 10 + Math.floor(h(i + 10) * 16), bh = 8 + Math.floor(h(i + 40) * 30); city += `<rect x="${x}" y="${60 - bh}" width="${w}" height="${bh}" fill="rgba(8,12,24,.55)"/>`; if (h(i + 70) > .6) city += `<rect x="${x + 2}" y="${60 - bh + 4}" width="2" height="2" fill="#ffd36a" opacity=".7"/>`; x += w + 1; i++; }
  const lights = [30, 330].map(l => `<line x1="${l}" y1="60" x2="${l}" y2="14" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><rect x="${l - 8}" y="10" width="16" height="6" fill="#fff" opacity=".85"/><path d="M${l - 8} 16 L${l - 40} 60 H${l + 40} L${l + 8} 16Z" fill="#fff" opacity=".06"/>`).join('');
  return `<svg class="stadium" viewBox="0 0 360 60" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/></linearGradient></defs><rect width="360" height="60" fill="url(#sg)"/>${city}${lights}<path d="M70 60 Q70 30 120 28 H240 Q290 30 290 60Z" fill="rgba(12,18,34,.85)" stroke="${c2}" stroke-width="1"/><path d="M84 60 Q86 38 124 36 H236 Q274 38 276 60Z" fill="${c2}" opacity=".18"/><rect x="104" y="44" width="152" height="16" rx="3" fill="#1d6b3f"/></svg>`;
}
// Ana sayfa küçük kartları: lig durumu (kendi sıramız çevresi) ve son maçlar
function hubTable(L, tab, t) {
  if (!tab.length || !tab[0].p) return '';
  const pos = tab.findIndex(r => r.id === t.id); const lo = Math.max(0, Math.min(pos - 2, tab.length - 5)); const idx = [];
  if (lo > 0) idx.push(0); for (let i = lo; i < Math.min(tab.length, lo + 5); i++) idx.push(i);
  const rows = idx.map((i, k) => { const r = tab[i]; const tm = team(r.id); const gap = k && idx[k] - idx[k - 1] > 1 ? ' gap' : '';
    return `<div class="mrow${r.id === t.id ? ' me' : ''}${gap}"><span class="mp">${i + 1}</span>${crest(tm, 20)}<span class="grow ell">${esc(tm.short || tm.name)}</span><span class="mf">${(r.form || []).slice(-5).map(x => `<i class="f${x}"></i>`).join('')}</span><span class="mn">${r.p}</span><span class="mn">${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</span><b class="mn">${r.pts}</b></div>`; }).join('');
  return `<div class="card hubtab"><div class="row"><h2 class="grow" style="margin:0">Lig durumu</h2><button class="btn sm" data-act="go" data-s="table">Tümü ›</button></div><div class="mrow mh"><span class="mp">#</span><span style="width:20px"></span><span class="grow">Takım</span><span class="mf">Form</span><span class="mn">O</span><span class="mn">Av</span><b class="mn">P</b></div>${rows}</div>`;
}
function hubForm(L, t) {
  const out = [];
  for (let w = G().week - 1; w >= 0 && out.length < 5; w--) { const f = (L.fixtures[w] || []).find(m => (m.h === t.id || m.a === t.id) && m.hg != null); if (f) out.push({ f, w }); }
  if (!out.length) return '';
  return `<div class="card hubform"><h2 style="margin:0 0 8px">Son maçlar</h2><div class="formstrip">${out.reverse().map(({ f, w }) => { const home = f.h === t.id; const my = home ? f.hg : f.ag, op = home ? f.ag : f.hg; const c = my > op ? 'W' : my < op ? 'L' : 'D'; const o = team(home ? f.a : f.h);
    return `<div class="fm ${c}" title="${esc(o.name)}"><span class="tiny mut">${w + 1}.hf ${home ? 'E' : 'D'}</span>${crest(o, 26)}<b>${my}-${op}</b></div>`; }).join('')}</div></div>`;
}
SCREENS.alerts = () => {
  const al = CM.userAlerts(); CM.ackAlerts(); const ic = { offer: '💼', draw: '🎲', inj: '🩹', contract: '📄', scout: '🔍' };
  return { title: 'Mesajlar', sub: al.length + ' bildirim', html: al.length ? `<div class="list">${al.map(a => a.act === 'player' ? `<button class="li card" data-act="player" data-p="${a.pid}"><span>${ic[a.kind]}</span><div class="grow">${esc(a.text)}</div><span class="mut">›</span></button>` : `<button class="li card" data-act="tab" data-k="hub"><span>${ic[a.kind]}</span><div class="grow">${esc(a.text)}</div><span class="mut">›</span></button>`).join('')}</div>` : '<div class="card small mut">Yeni bildirim yok.</div>' };
};
SCREENS.vacation = () => {
  const g = G(), t = userTeam(), a = CM.staffR(t).a, left = CM.SEASON_WEEKS - g.week; const rep = S.vacRep;
  const chips = [1, 2, 4, 8].filter(n => n < left).concat([left]).map(n => `<button class="btn" data-act="vacgo" data-w="${n}">${n === left ? 'Sezon sonuna (' + n + ' hf)' : n + ' hafta'}</button>`).join('');
  const rows = rep ? rep.weeks.map(x => x.res ? `<div class="row small"><span class="tag ${x.res === 'G' ? 'good' : x.res === 'M' ? 'bad' : ''}">${x.res}</span><span class="grow ell">${x.home ? '' : '@ '}${esc(x.opp)}</span><b class="num">${x.home ? x.gf + '-' + x.ga : x.ga + '-' + x.gf}</b></div>` : '').join('') : '';
  return { title: 'Tatile çık', sub: 'Yardımcı antrenör yönetir', html: `<div class="card"><p class="small" style="margin:0 0 8px">Siz yokken yardımcı antrenörünüz (<b>${CM.staffWord(a)}</b>, ${a}/20) kadroyu seçer ve değişiklikleri yapar. Yapamayacakları: taktik değişikliği, canlı müdahale, transfer ve teklif cevabı (teklifler cevapsız kalır).</p>
    <p class="tiny mut" style="margin:0 0 8px">Bedel: taktik uyumu düşer (yardımcı kalitesine göre yaklaşık %${Math.max(0, Math.round((1 - (0.955 + 0.0025 * a)) * 100 * 10) / 10)} güç kaybı). Üst üste 3 yenilgi veya 5 sakat oyuncuda sizi geri çağırır.</p>
    <div class="btns">${chips}</div></div>${rep ? `<div class="card"><h2>Tatil raporu</h2><div class="small">${rep.n} maç · ${rep.pts} puan${rep.stop ? ' · <b class="warn">' + esc(rep.stop) + '</b>' : ''}</div>${rows}</div>` : ''}` };
};
SCREENS.hub = () => {
  const g = G(); const t = userTeam(); const L = CM.leagueOf(t.id);
  const tab = CM.sortedTable(L); const pos = tab.findIndex(r => r.id === t.id) + 1; const row = L.table[t.id];
  const f = CM.userFixture(); const wn = CM.windowName();
  let next = '';
  if (g.phase === 'seasonEnd' || g.phase === 'summary') next = `<div class="card"><h3>Sezon tamamlandı</h3><p class="mut small" style="margin:0">Sezon tamamlandı. Şampiyonlar, küme düşenler ve ödüller açıklanmak üzere.</p><button class="btn pri block" data-act="seasonend">Sezon sonu</button></div>`;
  else if (f) {
    const home = f.h === t.id; const opp = team(home ? f.a : f.h); const oL = L.table[opp.id]; const oPos = tab.findIndex(r => r.id === opp.id) + 1;
    const venue = f.neutral ? 'Tarafsız saha' : home ? 'İç saha' : 'Deplasman';
    const oLg = f.euro ? CM.leagueOf(opp.id) : null;
    next = `<div class="card" ${f.cup ? 'style="border-color:var(--acc)"' : ''}><div class="row"><h2 class="grow">${g.week + 1}. hafta${f.euro ? ' · hafta içi' : ''} · ${f.cup ? (f.euro ? '⭐ ' : '🏆 ') + esc(f.cupName) + ' · ' + esc(f.round) : venue}</h2><span class="tag ${wn ? 'good' : ''}">${wn ? 'Transfer açık' : 'Transfer kapalı'}</span></div>
      <div class="vs">${crest(home ? t : opp, 58)}<b>${f.neutral ? 'TARAFSIZ' : home ? 'İÇ SAHA' : 'DEPLASMAN'}<span>VS</span></b>${crest(home ? opp : t, 58)}</div>
      <div class="row"><div class="grow"><h3 class="ell">${esc(opp.name)}</h3><div class="small mut">${oLg ? esc(oLg.name) + ' · ' : oL ? oPos + '. sırada · ' + oL.pts + ' puan · ' : f.cup ? 'Alt lig · ' : ''}${f.cup ? venue + ' · ' : ''}${stars(opp.rep)}</div></div></div>
      <button class="btn pri block" data-act="go" data-s="prematch">Maç öncesi</button><button class="btn block" style="margin-top:6px" data-act="go" data-s="vacation">🏖 Tatile çık (yardımcı antrenör)</button></div>`;
  }
  else { const cupWk = CM.weekTies(g.week).length > 0; const pre = g.week < CM.PRESEASON; const lbl = pre ? 'Hazırlık dönemi ' + (g.week + 1) + '/' + CM.PRESEASON : cupWk ? 'Kupa haftası' : 'Milli ara';
    next = `<div class="card"><div class="row"><h2 class="grow">${g.week + 1}. hafta · ${lbl}</h2><span class="tag ${wn ? 'good' : ''}">${wn ? 'Transfer açık' : 'Transfer kapalı'}</span></div>
      <p class="mut small" style="margin:0 0 10px">${pre ? 'Hazırlık dönemi: kadronuzu, taktiğinizi ve transferlerinizi planlayın; gelen teklifleri değerlendirin. ' + (g.week === CM.PRESEASON - 1 ? 'Lig gelecek hafta başlıyor.' : 'Lig ' + (CM.PRESEASON + 1) + '. haftada başlıyor.') + (cupWk && t.league === 'TUR' ? ' Bu hafta Türkiye Süper Kupası oynanıyor.' : '') : cupWk ? 'Bu hafta kupa maçları oynanıyor; takımınızın maçı yok.' : 'Bu hafta liginizde maç yok. Diğer ligler oynamaya devam ediyor.'}</p>
      <button class="btn pri block" data-act="skipweek">Haftayı geç</button><button class="btn block" style="margin-top:6px" data-act="go" data-s="vacation">🏖 Tatile çık (yardımcı antrenör)</button></div>`; }
  const offers = g.inbox.filter(m => m.type === 'offer' || m.type === 'loan');
  const b = CM.board(); const onTrack = pos <= b.pos;
  const boardCard = g.phase === 'season' && (b.miss || (g.week >= 8 && !onTrack)) ? `<div class="msg ${b.miss && !onTrack ? 'bad' : 'warn'} small"><b>Yönetim${b.miss ? ' son uyarı' : ''}:</b> ${b.miss ? 'Geçen sezon hedef tutmadı. Bu sezon da en kötü ' + b.pos + '. sırada bitiremezseniz yollar ayrılacak.' : 'Hedefin (en kötü ' + b.pos + '. sıra) gerisindesiniz.'} Şu an ${pos}. sıradasınız.</div>` : '';
  return { title: esc(t.name), sub: `${CM.seasonLabel(g.season)} · ${esc(L.name)} · ${esc(g.manager)}`, back: false,
    right: `<button class="iconbtn" data-act="menu" aria-label="Menü">☰</button>`,
    html: `
    <div class="card hubmain">${stadiumBanner(t)}<div class="row">${crest(t, 56)}<div class="grow"><div class="big">${pos}.</div><div class="small mut">${row.pts} puan · ${row.w}G ${row.d}B ${row.l}M · Averaj ${row.gf - row.ga >= 0 ? '+' : ''}${row.gf - row.ga}</div><div class="small">${row.form.map(x => `<span class="tag ${x === 'G' ? 'good' : x === 'M' ? 'bad' : ''}">${x}</span>`).join(' ')}</div></div></div>
      <div class="kv"><div><span>Transfer bütçesi</span><b>${M(t.transferBudget)}</b></div><div><span>Maaş (haftalık)</span><b>${M(CM.wageBill(t))} / ${M(t.wageBudget)}</b></div><div><span>Yönetim hedefi</span><b>${b.target} <span class="mut small">(≤${b.pos}.)</span></b></div><div><span>Kulüp itibarı</span><b>${stars(t.rep)}</b></div><div><span>Soyunma odası</span><b>${CM.teamHarmony(t).label}</b></div><div><span>Antrenman</span><b>${CM.trainingOf(t).name}</b></div></div>
      <button class="li" data-act="go" data-s="board" style="margin-top:8px;padding:8px 0;border:0;background:none;width:100%"><div class="grow"><div class="row small"><span class="grow">Yönetim güveni</span><b class="${confCls(b.conf)}">${Math.round(b.conf == null ? 60 : b.conf)}</b></div>${meter(b.conf == null ? 60 : b.conf)}
        <div class="row small" style="margin-top:6px"><span class="grow">Taraftar memnuniyeti</span><b class="${confCls(CM.fansOf(t))}">${Math.round(CM.fansOf(t))}</b></div>${meter(CM.fansOf(t))}</div><span class="mut">›</span></button>
      <div class="btns"><button class="btn sm" data-act="go" data-s="finance">Bütçe</button><button class="btn sm" data-act="go" data-s="board">Yönetim</button><button class="btn sm" data-act="go" data-s="youth">Tesisler</button><button class="btn sm" data-act="go" data-s="training">Antrenman</button>${(g.cups || []).length || g.superCup || (g.euro || []).length ? '<button class="btn sm" data-act="go" data-s="cup">Kupalar</button>' : ''}</div>
      ${(() => { const es = CM.euroStatus(t.id); return es ? `<div class="small mut" style="margin-top:6px">⭐ ${esc(es.c.name)}: <b class="${es.text === 'Elendi' ? 'bad' : 'acc'}">${esc(es.text)}</b></div>` : ''; })()}
      ${CM.cupStatus(t.id) ? `<div class="small mut" style="margin-top:6px">🏆 Türkiye Kupası: <b class="${CM.cupStatus(t.id) === 'Elendi' ? 'bad' : 'acc'}">${CM.cupStatus(t.id)}</b></div>` : ''}</div>
    ${boardCard}
    ${CM.drawPending() ? `<button class="li card" data-act="go" data-s="draw" style="width:100%;border-color:var(--acc)"><div class="grow"><b>🎱 ${esc(CM.drawPending().cup)} · ${esc(CM.drawPending().round)} kurası</b><div class="small mut">Kura çekimi başlamak üzere; rakibinizi canlı görün.</div></div><span class="mut">›</span></button>` : ''}
    ${CM.windowOpen() && CM.deadlineDay() ? `<button class="li card" data-act="tgo" data-k="agents" style="width:100%;border-color:var(--warn)"><div class="grow"><b class="warn">⏰ Transfer kapanış günü</b><div class="small mut">Pencere bu hafta kapanıyor. Temsilci önerileri ve teklifler arttı.</div></div><span class="mut">›</span></button>` : ''}
    ${t.sponsorOffers && !t.sponsor ? `<div class="msg warn small"><b>Forma sponsoru seçin.</b> 3 teklif masada; 2. haftaya kadar seçmezseniz garantili teklif otomatik imzalanır. <button class="btn sm pri" data-act="go" data-s="finance" style="margin-top:6px">Teklifleri gör</button></div>` : ''}
    ${next}
    ${hubTable(L, tab, t)}${hubForm(L, t)}
    ${mediaCard()}
    ${offers.length ? `<h2>Gelen teklifler</h2><div class="list">${offers.map(o => { const p = g.players[o.pid]; return `<div class="li" style="cursor:default;flex-wrap:wrap">${crest(team(o.from), 28)}<div class="grow small">${esc(o.text)}<div class="mut">Piyasa değeri ${M(CM.valueOf(p))}</div></div><div class="row"><button class="btn sm pri" data-act="offer" data-id="${o.id}" data-y="1">Kabul</button><button class="btn sm" data-act="offer" data-id="${o.id}" data-y="0">Ret</button></div></div>`; }).join('')}</div>` : ''}
    <div class="btns"><button class="btn" data-act="go" data-s="fixtures">Fikstür</button><button class="btn" data-act="go" data-s="table">Puan tablosu</button></div>
    <div class="row"><h2 class="grow">Senin için</h2><button class="btn sm" data-act="go" data-s="news">Tüm haberler ›</button></div><div class="card news">${CM.newsOf('me').slice(0, 6).map(n => `<div><span class="tiny mut">${CM.seasonLabel(n.s)} · ${n.w}. hf</span><br>${esc(n.text)}</div>`).join('') || '<span class="mut">Henüz haber yok.</span>'}</div>
    ${(() => { const w = CM.newsOf('world').concat(CM.newsOf('tr')).slice(0, 3); return w.length ? `<button class="li card" data-act="go" data-s="news" style="width:100%;display:block;text-align:left"><b>🌍 Futbol dünyası</b>${w.map(n => `<div class="small mut ell">• ${esc(n.text)}</div>`).join('')}</button>` : ''; })()}
    ${g.history.length ? `<h2>Geçmiş sezonlar</h2><div class="list">${g.history.slice().reverse().map(h => `<div class="li" style="cursor:default"><div class="grow"><b>${h.season}</b> <span class="mut small">${esc(h.user.teamName)}</span></div><b class="${h.user.champion ? 'acc' : h.user.relegated ? 'bad' : ''}">${h.user.pos}.</b></div>`).join('')}</div>` : ''}` };
};

// 5. Kadro
SCREENS.squad = () => {
  const t = userTeam(); const xi = new Set(t.lineup); const bench = new Set(t.bench);
  const order = { pos: (a, b) => CM.POS.indexOf(a.pos) - CM.POS.indexOf(b.pos) || CM.ability(b) - CM.ability(a), ab: (a, b) => CM.ability(b) - CM.ability(a), age: (a, b) => a.age - b.age, val: (a, b) => b.value - a.value };
  const ps = t.players.map(id => G().players[id]).sort(order[S.sortSquad]);
  return { title: 'Kadro', sub: `${ps.length} oyuncu · Maaş ${M(CM.wageBill(t))}/hf`, html: `
    <div class="chips">${[['pos', 'Mevki'], ['ab', 'Yetenek'], ['age', 'Yaş'], ['val', 'Değer']].map(([k, l]) => `<button class="chip ${S.sortSquad === k ? 'on' : ''}" data-act="sortsq" data-k="${k}">${l}</button>`).join('')}</div>
    ${squadTable(ps, xi, bench)}
    <div class="list sqlist">${ps.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}${face(p, 34)}<div class="grow"><div class="ell"><b>${esc(CM.pname(p))}</b> ${xi.has(p.id) ? '<span class="tag good">11</span>' : bench.has(p.id) ? '<span class="tag info">Yedek</span>' : ''}</div><div class="small mut row sqsub">${p.age} y · F ${p.form.toFixed(1)} <span class="bar sqc"><i style="width:${p.cond}%;background:${p.cond > 80 ? 'var(--good)' : p.cond > 60 ? 'var(--warn)' : 'var(--bad)'}"></i></span> ${playerStatus(p)}</div></div>${ab(CM.ability(p))}</button>`).join('')}</div>` };
};

// Oyuncu profili: 8 eksenli radar (1-20) ve mevki haritası
function radarAxes(p) {
  const a = p.a; const w = (o) => Object.entries(o).reduce((s, [k, v]) => s + (a[k] || 0) * v, 0);
  return p.pos === 'GK'
    ? [['Refleks', w({ reflexes: 1 })], ['Elle kontrol', w({ handling: 1 })], ['Bire bir', w({ oneOnOne: 1 })], ['Pozisyon', w({ positioning: 1 })], ['Karar', w({ decisions: .6, composure: .4 })], ['Fizik', w({ strength: .5, agility: .5 })], ['Oyun kurma', w({ passing: .6, vision: .4 })], ['Hız', w({ pace: .6, agility: .4 })]]
    : [['Bitiricilik', w({ finishing: .7, composure: .3 })], ['Hız', w({ pace: .7, agility: .3 })], ['Fizik', w({ strength: .5, stamina: .5 })], ['Savunma', w({ tackling: .5, positioning: .5 })], ['Hava topu', w({ heading: .7, strength: .3 })], ['Yaratıcılık', w({ vision: .5, passing: .5 })], ['Teknik', w({ dribbling: .4, technique: .6 })], ['Zihinsel', w({ decisions: .4, composure: .3, workrate: .3 })]];
}
function radarSVG(p) {
  const ax = radarAxes(p); const n = ax.length, R = 38, cx = 60, cy = 52;
  const pt = (i, v) => { const t = -Math.PI / 2 + i * 2 * Math.PI / n; const r = R * Math.max(0, Math.min(20, v)) / 20; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  const poly = vals => vals.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
  // karşılaştırma: kendi kadrondaki aynı mevki grubunun ortalaması
  const t = userTeam(); const same = t ? t.players.map(id => G().players[id]).filter(q => q && q.id !== p.id && CM.POS_GROUP[q.pos] === CM.POS_GROUP[p.pos]) : [];
  const cmp = same.length ? ax.map((_, i) => same.reduce((s, q) => s + radarAxes(q)[i][1], 0) / same.length) : null;
  const rings = [5, 10, 15, 20].map(v => `<polygon points="${poly(ax.map(() => v))}" fill="none" stroke="var(--line)" stroke-width=".5"/>`).join('');
  const spokes = ax.map((_, i) => { const [x, y] = pt(i, 20); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line)" stroke-width=".5"/>`; }).join('');
  const labels = ax.map(([l, v], i) => { const [x, y] = pt(i, 25.5); return `<text x="${x.toFixed(1)}" y="${(y + 2).toFixed(1)}" text-anchor="${Math.abs(x - cx) < 4 ? 'middle' : x < cx ? 'end' : 'start'}" class="rl">${l} <tspan class="${attrCls(v)}">${Math.round(v)}</tspan></text>`; }).join('');
  return `<svg class="radar" viewBox="-14 -2 148 108" role="img" aria-label="Nitelik radarı">${rings}${spokes}${cmp ? `<polygon points="${poly(cmp)}" fill="none" stroke="var(--mut)" stroke-width=".8" stroke-dasharray="2 1.5"/>` : ''}<polygon points="${poly(ax.map(x => x[1]))}" fill="rgba(242,179,61,.28)" stroke="var(--acc)" stroke-width="1.2"/>${labels}</svg>${cmp ? '' : ''}`;
}
function posMapSVG(p) {
  const abv = CM.ability(p); const pos = CM.POS; const xy = slotCoords(pos);
  const dots = pos.map((x, i) => { const v = CM.slotRating(p, x); const nat = x === p.pos; const c = nat ? 'var(--good)' : v >= abv - 3 ? '#9fdc7c' : v >= abv * 0.85 ? 'var(--warn)' : 'rgba(240,98,90,.55)';
    const [px, py] = xy[i]; const X = px * 0.6, Y = py * 0.9; return `<circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="${nat ? 4.6 : v >= abv * 0.85 ? 3.6 : 2.4}" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width=".5"/><text x="${X.toFixed(1)}" y="${(Y + 9).toFixed(1)}" text-anchor="middle" class="pm">${CM.POS_TR[x]}</text>`; }).join('');
  return `<svg class="posmap" viewBox="-2 -2 64 94" role="img" aria-label="Mevki haritası"><rect x="0" y="0" width="60" height="90" rx="2" fill="#1d5a3a" stroke="rgba(255,255,255,.55)" stroke-width=".4"/><line x1="0" y1="45" x2="60" y2="45" stroke="rgba(255,255,255,.45)" stroke-width=".4"/><rect x="15" y="0" width="30" height="12" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".4"/><rect x="15" y="78" width="30" height="12" fill="none" stroke="rgba(255,255,255,.45)" stroke-width=".4"/>${dots}</svg>`;
}
// Masaüstü: yoğun kadro tablosu (renk kodlu nitelik özetleri)
function squadTable(ps, xi, bench) {
  const c = v => `<td class="ac ${attrCls(v)}">${Math.round(v)}</td>`;
  const rows = ps.map(p => { const ax = radarAxes(p); const cond = Math.round(p.cond);
    return `<tr data-act="player" data-p="${p.id}" class="${xi.has(p.id) ? 'xi' : ''}"><td>${posTag(p.pos)}</td><td class="tn"><span class="row" style="gap:8px">${face(p, 26)}<span class="ell"><b>${esc(CM.pname(p))}</b>${bench.has(p.id) ? ' <span class="tag info">Y</span>' : ''}</span></span></td><td>${p.age}</td><td>${ab(CM.ability(p))}</td><td class="mut">${Math.round(p.pot)}</td>
      ${ax.slice(0, 8).map(x => c(x[1])).join('')}<td><span class="cond" style="--c:${cond}%;--k:${cond > 80 ? 'var(--good)' : cond > 60 ? 'var(--warn)' : 'var(--bad)'}">${cond}</span></td><td>${moraleTxt(p.morale)}</td><td>${p.form.toFixed(1)}</td><td>${p.st.apps}</td><td>${p.st.goals}</td><td class="mut">${M(CM.valueOf(p))}</td><td class="mut">${contractEnd(p)}</td><td>${playerStatus(p)}</td></tr>`; }).join('');
  const hd = ['Bit.', 'Hız', 'Fiz.', 'Sav.', 'Hava', 'Yar.', 'Tek.', 'Zih.'];
  return `<div class="tscroll sqtable"><table class="t big"><thead><tr><th>Mvk</th><th>Oyuncu</th><th>Yaş</th><th>Yet.</th><th>Pot.</th>${hd.map(h => `<th title="${h}">${h}</th>`).join('')}<th>Kond.</th><th>Moral</th><th>Form</th><th>Maç</th><th>Gol</th><th>Değer</th><th>Sözl.</th><th>Durum</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
// 6. Oyuncu detay
function scoutCard(p, kn) {
  const si = CM.scoutInfo(p), L = CM.SCOUT_LV; const btn = lv => `<button class="btn" data-act="scoutord" data-p="${p.id}" data-lv="${lv}">${L[lv].name}<br><span class="tiny mut">${M(L[lv].cost)}</span></button>`;
  const st = si && !si.done ? `<div class="msg info small">Rapor hazırlanıyor: ${si.left} hafta kaldı.</div>` : '';
  return `<div class="small mut" style="margin-bottom:6px">Özellikler aralık olarak gösteriliyor (kendi liginiz dışı). ${kn === 1.5 ? 'Aralık yarıya indi (kısa gözlem/takip). ' : ''}Kesin değer için <b>tam rapor</b> isteyin; eşzamanlı rapor kapasitesi ${CM.scoutSlots()}.</div>${st}<div class="btns">${kn < 1.5 ? btn(1) : ''}${btn(2)}</div>`;
}
SCREENS.player = ({ id }) => {
  const g = G(); const p = g.players[id]; if (!p) return { title: 'Oyuncu', html: '<p>Oyuncu bulunamadı (emekli olmuş olabilir).</p>' };
  const t = p.team ? team(p.team) : null; const mine = p.team === g.userTeam; const abv = CM.ability(p);
  const kn = CM.knowledge(p);
  const grp = (title, keys) => `<div class="grp"><h2 style="font-size:14px">${title}</h2>${keys.map(k => { if (kn >= 2) return `<div class="a"><span>${CM.ATTR_TR[k]}</span><b class="${attrCls(p.a[k])}">${Math.round(p.a[k])}</b></div>`; const r = CM.maskRange(p, p.a[k], k); return `<div class="a"><span>${CM.ATTR_TR[k]}</span><b class="${attrCls((r[0] + r[1]) / 2)} rng">${r[0]}–${r[1]}</b></div>`; }).join('')}</div>`;
  const isGK = p.pos === 'GK';
  let actions = '';
  if (mine && p.loan) actions = `<div class="card"><h2>Kiralık oyuncu</h2><div class="kv"><div><span>Ana kulübü</span><b>${esc(team(p.loan.from).name)}</b></div><div><span>Maaş payınız</span><b>%${Math.round(p.loan.share * 100)} · ${M(Math.round(p.wage * p.loan.share))}/hf</b></div><div><span>Süre</span><b>Sezon sonu</b></div><div><span>Satın alma opsiyonu</span><b>${p.loan.option ? M(p.loan.option) : 'Yok'}</b></div></div>
      ${p.loan.option ? `<button class="btn pri block" style="margin-top:8px" data-act="option" data-p="${p.id}">Opsiyonu kullan (${M(p.loan.option)})</button>` : ''}</div>`;
  else if (mine) actions = `<div class="btns"><button class="btn" data-act="list" data-p="${p.id}">${p.listed ? 'Satış listesinden çıkar' : 'Satış listesine koy'}</button><button class="btn" data-act="loanlist" data-p="${p.id}">${p.loanListed ? 'Kiralık listesinden çıkar' : 'Kiralık listesine koy'}</button></div><div class="btns"><button class="btn" data-act="renew" data-p="${p.id}">Sözleşme uzat</button><button class="btn dng" data-act="release" data-p="${p.id}">Serbest bırak (${M(CM.releaseCost(p))})</button></div>`;
  else if (t && p.loan && p.loan.from === g.userTeam) actions = `<div class="msg info small">Bizden kiralık: ${esc(t.name)} maaşın %${Math.round(p.loan.share * 100)}'ini ödüyor; sezon sonunda döner.${p.loan.option ? ' Satın alma opsiyonu: ' + M(p.loan.option) + '.' : ''}</div>`;
  else if (t) actions = `<div class="btns"><button class="btn pri" data-act="bid" data-p="${p.id}">Teklif ekranı</button><button class="btn" data-act="short" data-p="${p.id}">${(g.shortlist || []).includes(p.id) ? '★ Takipte' : '☆ Takip et'}</button></div>`;
  else actions = `<button class="btn pri block" data-act="contract" data-p="${p.id}">Sözleşme teklif et (serbest)</button>`;
  return { title: esc(CM.pname(p)), sub: `${CM.POS_TR[p.pos]} · ${p.age} yaş · ${CM.NAT_TR[p.nat] || p.nat}`, html: `
    <div class="card phead"><div class="row">${face(p, 64)}<div class="grow"><div class="row" style="gap:6px">${t ? crest(t, 22) : '<span class="tag">Serbest</span>'}<b class="ell">${t ? esc(t.name) : 'Kulüpsüz'}</b></div><div class="tiny mut">${posTag(p.pos)} ${CM.NAT_TR[p.nat] || p.nat}</div><div class="small">${playerStatus(p) || '<span class="mut">Oynamaya hazır</span>'}</div></div><div style="text-align:center">${kn >= 2 ? ab(abv) : (() => { const r = [Math.max(1, Math.round(abv) - 3), Math.min(100, Math.round(abv) + 3)]; return `<span class="ab ${abCls(abv)} rng">${r[0]}–${r[1]}</span>`; })()}<div class="tiny mut">Yetenek</div></div><div style="text-align:center"><span class="ab" style="background:var(--bg2)">${kn < 2 ? (p.age < 24 ? (() => { const lo = Math.max(1, Math.round(p.pot) - 5 + (p.id % 4)); return lo + '–' + (lo + 6); })() : '?') : mine || p.age < 24 ? Math.round(p.pot) : '?'}</span><div class="tiny mut">Potansiyel</div></div></div>
      <div class="kv"><div><span>Piyasa değeri</span><b>${M(CM.valueOf(p))}</b></div><div><span>Maaş</span><b>${M(p.wage)}/hf</b></div><div><span>Sözleşme</span><b>${contractEnd(p)}</b></div><div><span>Moral</span><b>${moraleTxt(p.morale)}</b></div><div><span>Form (son 5)</span><b>${p.form.toFixed(2)}</b></div><div><span>Kondisyon</span><b>%${Math.round(p.cond)}</b></div>${p.clause ? `<div><span>Serbest kalma bedeli</span><b>${M(p.clause)}</b></div>` : ''}${mine && p.promisedRole && p.promisedRole.until >= g.season ? `<div><span>Sözleşmede rol vaadi</span><b>${p.promisedRole.role}</b></div>` : ''}</div></div>
    <div class="card"><div class="attrs">${grp('Teknik', CM.ATTRS.technical)}${grp(isGK ? 'Kalecilik' : 'Mental', isGK ? CM.ATTRS.goalkeeping : CM.ATTRS.mental)}${grp('Fiziksel', CM.ATTRS.physical)}${grp(isGK ? 'Mental' : 'Kalecilik', isGK ? CM.ATTRS.mental : CM.ATTRS.goalkeeping)}</div></div>
    <div class="card"><h2>Profil ve pozisyonlar</h2>${kn < 2 ? scoutCard(p, kn) : `<div class="prof">${radarSVG(p)}${posMapSVG(p)}</div>`}${kn < 2 ? '' : `<div class="row wrap" style="gap:6px">${CM.POS.filter(x => x !== 'GK' || isGK).map(x => { const v = Math.round(CM.slotRating(p, x)); return `<span class="tag" style="font-size:12px">${CM.POS_TR[x]} <b class="${v >= abv - 3 ? 'good' : v >= abv * 0.8 ? 'warn' : 'bad'}">${v}</b></span>`; }).join('')}</div>`}</div>
    <div class="card"><h2>Bu sezon</h2><div class="kv"><div><span>Maç</span><b>${p.st.apps}</b></div><div><span>Gol / Asist</span><b>${p.st.goals} / ${p.st.assists}</b></div><div><span>Ort. puan</span><b>${p.st.rN ? CM.avgRating(p).toFixed(2) : '-'}</b></div><div><span>Kart (S/K)</span><b>${p.st.yc} / ${p.st.rc}</b></div><div><span>Kariyer maç</span><b>${p.career.apps}</b></div><div><span>Kariyer gol</span><b>${p.career.goals}</b></div></div>
      ${(() => { const v = CM.perfIndex(p); const lb = CM.perfLabel(v); const pl = p.perfLast && p.perfLast.season === CM.G.season - 1 ? p.perfLast : null;
        return (lb ? `<div class="small" style="margin-top:8px">Sezon performansı: <b class="${v >= 0.6 ? 'good' : v >= 0.2 ? 'acc' : v < -0.4 ? 'bad' : ''}">${lb}</b>${v > 0.4 ? ' · gelişimi hızlandırıyor' + (p.perfH != null && p.perfH >= 0.6 && v >= 0.6 ? ' (istikrarlı: sezon sonu ×1,5)' : '') : v < -0.2 ? ' · gelişimi yavaşlıyor' : ''}</div>` : '<div class="tiny mut" style="margin-top:8px">Performans endeksi için düzenli forma gerekir (maçların %40\'ı, en az 5 maç).</div>')
          + (pl && pl.bonus > 0 ? `<div class="tiny mut">Geçen sezon performans katkısı: +${pl.bonus} yetenek${pl.steady ? ' (istikrar bonusu)' : ''}</div>` : ''); })()}</div>
    ${surgeryCard(p)}${noteCard(p)}${compareBtn(p)}
    ${mine ? moraleCard(p) : (() => { const pc = CM.prosCons(p); return pc.pros.length || pc.cons.length ? `<div class="card"><h2>Gözlemci raporu</h2>${pc.pros.map(x => `<div class="small good">+ ${esc(x)}</div>`).join('')}${pc.cons.map(x => `<div class="small bad">− ${esc(x)}</div>`).join('')}</div>` : ''; })()}
    ${actions}` };
};
function surgeryCard(p) {
  const i = CM.surgeryInfo(p); if (!i) return '';
  return `<div class="card" style="border-color:var(--warn)"><h2>Sakatlık kararı</h2><p class="small mut" style="margin:0 0 8px">${esc(CM.pname(p))} ${p.inj} hafta yok. Ameliyat süreyi <b>${i.weeks} haftaya</b> indirir; %${Math.round(i.risk * 100)} komplikasyon riski (ek 3 hafta ve bir fiziksel özellikte -1). Konservatif tedavide süre değişmez.</p>
    <button class="btn pri block" data-act="surgery" data-p="${p.id}" ${i.can ? '' : 'disabled'}>Ameliyat et (${M(i.cost)})</button></div>`;
}
function noteCard(p) {
  return `<div class="card"><h2>Kişisel not</h2><textarea id="pnote" rows="2" maxlength="240" placeholder="Oyuncu için not (örn. 'Sezon sonu sat', 'Sağ bek adayı')" style="width:100%;box-sizing:border-box">${esc(p.note || '')}</textarea><button class="btn sm block" data-act="pnote" data-p="${p.id}" style="margin-top:6px">Notu kaydet</button></div>`;
}
function compareBtn(p) {
  const a = S.cmpA && S.cmpA !== p.id && G().players[S.cmpA];
  return a ? `<button class="btn pri block" data-act="cmpgo" data-p="${p.id}">⚖ ${esc(CM.pname(a))} ile karşılaştır</button>` : `<button class="btn block" data-act="cmpset" data-p="${p.id}">⚖ Karşılaştırmaya ekle${S.cmpA === p.id ? ' (seçili)' : ''}</button>`;
}
SCREENS.mods = () => ({ title: 'Mod paketi', sub: 'Açık veri: JSON', html: `
  <div class="card"><p class="small mut" style="margin-top:0">Dünyayı (kulüpler, oyuncular, sözleşmeler, özellikler) JSON olarak dışa aktarın, harici bir editörle düzenleyin ve geri yükleyin. Yükleme mevcut kayıtları <b>id'ye göre günceller</b>; yeni kulüp/oyuncu eklemez. Geçersiz alanlar atlanır, değerler 1–20 aralığına sıkıştırılır.</p>
  <div class="btns"><button class="btn pri" data-act="packexp">Dışa aktar (.json)</button><label class="btn" for="packfile" style="text-align:center;cursor:pointer">İçe aktar…<input id="packfile" type="file" accept="application/json,.json" hidden data-act="packimp"></label></div>
  <div id="packmsg" class="small" style="margin-top:8px"></div></div>
  <div class="card small mut"><b>Biçim</b><pre style="white-space:pre-wrap;font-size:11px;margin:6px 0 0">{ "meta": {...},
  "clubs": [{ "id", "name", "short", "rep", "colors": ["#hex","#hex"], "formation", "transferBudget", "wageBudget" }],
  "players": [{ "id", "club_id", "name": {"first","last"}, "nationality", "age", "position",
     "contract": {"value","weekly_wage","years"}, "attrs": {"finishing": 19, ...}, "hidden": {"pa","con"} }] }</pre></div>` });
SCREENS.compare = ({ a, b }) => {
  const A = G().players[a], B = G().players[b]; if (!A || !B) return { title: 'Karşılaştırma', html: '<p>Oyuncu bulunamadı.</p>' };
  const same = (A.pos === 'GK') === (B.pos === 'GK');
  const row = (l, x, y, f, hi, tx, ty) => { const cx = hi == null ? '' : hi > 0 ? (x > y ? 'good' : x < y ? 'bad' : '') : hi < 0 ? (x < y ? 'good' : x > y ? 'bad' : '') : ''; const cy = hi == null ? '' : hi > 0 ? (y > x ? 'good' : y < x ? 'bad' : '') : hi < 0 ? (y < x ? 'good' : y > x ? 'bad' : '') : ''; return `<div class="cmprow"><b class="${cx}">${tx != null ? tx : f ? f(x) : x}</b><span class="mut small">${l}</span><b class="${cy}">${ty != null ? ty : f ? f(y) : y}</b></div>`; };
  const head = q => `<div class="cmph">${face(q, 56)}<b class="ell">${esc(CM.pname(q))}</b><span class="tiny mut">${CM.POS_TR[q.pos]} · ${q.age} y</span>${q.team ? crest(team(q.team), 22) : ''}</div>`;
  const kA = CM.knowledge(A), kB = CM.knowledge(B);
  const mk = (q, kq, x) => { if (kq >= 2) return [Math.round(q.a[x]), null]; const r = CM.maskRange(q, q.a[x], x); return [(r[0] + r[1]) / 2, '~' + r[0] + '–' + r[1]]; };
  const keys = k => k.map(x => { const [a1, ta] = mk(A, kA, x), [b1, tb] = mk(B, kB, x); return row(CM.ATTR_TR[x], a1, b1, null, 1, ta, tb); }).join('');
  const rad = same ? (() => { const ax = radarAxes(A), bx = radarAxes(B), n = ax.length, R = 56, cx = 80, cy = 74; const pt = (i, v) => { const t = -Math.PI / 2 + i * 2 * Math.PI / n; const r = R * Math.max(0, Math.min(20, v)) / 20; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
    const poly = vals => vals.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
    const rings = [5, 10, 15, 20].map(v => `<polygon points="${poly(ax.map(() => v))}" fill="none" stroke="var(--line)" stroke-width=".5"/>`).join('');
    const lab = ax.map((q, i) => { const [x, y] = pt(i, 24.5); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="7" fill="var(--mut)">${q[0]}</text>`; }).join('');
    return `<svg viewBox="0 0 160 150" class="radar" style="max-width:340px;width:100%;margin:0 auto;display:block">${rings}<polygon points="${poly(ax.map(q => q[1]))}" fill="#ffb627" fill-opacity=".25" stroke="#ffb627" stroke-width="1.6"/><polygon points="${poly(bx.map(q => q[1]))}" fill="#22d3c5" fill-opacity=".22" stroke="#22d3c5" stroke-width="1.6"/>${lab}</svg>`; })() : '<div class="tiny mut">Kaleci ve saha oyuncusunun radarı karşılaştırılamaz.</div>';
  const isGK = A.pos === 'GK' && B.pos === 'GK';
  return { title: 'Karşılaştırma', sub: esc(CM.pname(A)) + ' · ' + esc(CM.pname(B)), html: `
    <div class="card"><div class="cmphead">${head(A)}<span class="mut">VS</span>${head(B)}</div>${rad}</div>
    <div class="card">${row('Yetenek', Math.round(CM.ability(A)), Math.round(CM.ability(B)), null, 1, kA < 2 ? '~' + (Math.round(CM.ability(A)) - 3) + '–' + (Math.round(CM.ability(A)) + 3) : null, kB < 2 ? '~' + (Math.round(CM.ability(B)) - 3) + '–' + (Math.round(CM.ability(B)) + 3) : null)}${kA >= 2 && kB >= 2 ? row('Potansiyel', Math.round(A.pot || CM.ability(A)), Math.round(B.pot || CM.ability(B)), null, 1) : ''}${row('Yaş', A.age, B.age, null, 0)}${row('Değer', CM.valueOf(A), CM.valueOf(B), M, 0)}${row('Maaş/hf', A.wage, B.wage, M, -1)}${row('Form', +A.form.toFixed(1), +B.form.toFixed(1), null, 1)}${row('Sezon gol', A.st.goals, B.st.goals, null, 1)}${row('Sezon asist', A.st.assists, B.st.assists, null, 1)}</div>
    <div class="card"><h2 style="font-size:14px">Teknik</h2>${keys(CM.ATTRS.technical)}<h2 style="font-size:14px">${isGK ? 'Kalecilik' : 'Mental'}</h2>${keys(isGK ? CM.ATTRS.goalkeeping : CM.ATTRS.mental)}<h2 style="font-size:14px">Fiziksel</h2>${keys(CM.ATTRS.physical)}</div>
    <div class="btns"><button class="btn" data-act="cmpclear">Seçimi temizle</button><button class="btn" data-act="player" data-p="${A.id}">${esc(CM.pname(A))}</button><button class="btn" data-act="player" data-p="${B.id}">${esc(CM.pname(B))}</button></div>` };
};
function moraleCard(p) {
  if (!p.role) { const t = userTeam(), roles = CM.squadRoles(t); t.players.forEach(id => { G().players[id].role = roles[id]; }); }
  const r = CM.ptRatio(p); const exp = CM.ROLE_EXPECT[p.role || 'İlk 11'];
  const pct = x => x == null ? '-' : '%' + Math.round(x * 100);
  const state = p.wantsOut ? '<span class="bad">Transfer talep etti</span>' : p.complaint ? '<span class="warn">Oynama süresinden şikâyetçi</span>' : '<span class="good">Memnun</span>';
  return `<div class="card"><h2>Moral ve rol</h2>
    <div class="kv"><div><span>Kadro rolü</span><b>${esc(p.role || '-')}</b></div><div><span>Moral</span><b>${CM.moraleLabel(p.morale)} <span class="mut small">(${Math.round(p.morale)})</span></b></div>
      <div><span>Beklediği süre</span><b>${pct(exp)}</b></div><div><span>${(p.pt || []).length ? 'Son ' + p.pt.length + ' maç' : 'Oynama süresi'}</span><b class="${r != null && r < exp - 0.15 ? 'bad' : 'good'}">${pct(r)}</b></div></div>
    <div class="small" style="margin:8px 0">Durum: ${state}${p.promise ? ` · Söz: ${p.promise.until}. haftanın sonuna kadar maçların %${Math.round(p.promise.need * 100)}'inde oynayacak` : ''}</div>
    <div class="btns">${p.complaint && !p.promise ? `<button class="btn sm pri" data-act="talk" data-k="promise" data-p="${p.id}">Forma sözü ver</button>` : ''}<button class="btn sm" data-act="talk" data-k="praise" data-p="${p.id}">Öv</button><button class="btn sm" data-act="talk" data-k="criticize" data-p="${p.id}">Eleştir</button></div>
    <div class="tiny mut" style="margin-top:4px">Her oyuncuyla 4 haftada bir görüşebilirsiniz. Tutulmayan söz moral çöküşü ve transfer talebi getirir.</div></div>`;
}

// Antrenman
SCREENS.training = () => {
  const g = G(); const t = userTeam(); const cur = t.training || 'normal';
  const young = t.players.map(id => g.players[id]).filter(p => p.age <= 23).sort((a, b) => (b.pot - CM.ability(b)) - (a.pot - CM.ability(a)));
  const inj = t.players.map(id => g.players[id]).filter(p => p.inj > 0);
  const h = CM.teamHarmony(t);
  return { title: 'Antrenman', sub: esc(t.name), html: `
    ${teCard(t, true)}
    <h2>Antrenman yoğunluğu</h2>
    <div class="list">${Object.entries(CM.TRAINING).map(([k, v]) => `<button class="li ${k === cur ? 'me' : ''}" data-act="training" data-k="${k}"><div class="grow"><b>${v.name}</b>${k === cur ? ' <span class="tag good">Seçili</span>' : ''}<div class="small mut">${v.desc}</div><div class="tiny acc">Taktik anlama: +${CM.teProjected(t, k)}/hafta (tahmini)</div><div class="tiny mut">Gelişim ×${v.dev} · Maçta sakatlanma ×${v.inj} · Haftalık toparlanma ${v.rec >= 0 ? '+' : ''}${v.rec}</div></div></button>`).join('')}</div>
    <div class="card"><div class="kv"><div><span>Soyunma odası</span><b>${h.label} <span class="mut small">(${h.v})</span></b></div><div><span>Mutsuz oyuncu</span><b class="${h.unhappy ? 'warn' : 'good'}">${h.unhappy}</b></div></div>
      <p class="small mut" style="margin:8px 0 0">Gençler sezon ortasında (${CM.MID_SEASON_DEV + 1}. hafta) ve sezon sonunda gelişir. Gelişimi yaş, potansiyel, oynama süresi, antrenman ve altyapı tesisleri belirler.</p></div>
    <h2>Gelişim potansiyeli olan gençler</h2>
    <div class="list">${young.slice(0, 8).map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><b>${esc(CM.pname(p))}</b><div class="small mut">${p.age} yaş · Potansiyel ${p.pot} · Bu sezon ${p.st.apps} maç</div></div>${ab(CM.ability(p))}</button>`).join('') || '<div class="card mut small">23 yaş altı oyuncu yok.</div>'}</div>
    ${inj.length ? `<h2>Sakatlar</h2><div class="list">${inj.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><b>${esc(CM.pname(p))}</b><div class="small mut">${p.inj} hafta</div></div></button>`).join('')}</div>` : ''}` };
};

// 7. Taktik
const SLOT_Y = { GK: 90, DR: 72, DC: 75, DL: 72, DM: 59, MR: 46, MC: 48, ML: 46, AMR: 28, AMC: 31, AML: 28, ST: 13 };
const SLOT_X = { DR: 84, MR: 84, AMR: 80, DL: 16, ML: 16, AML: 20 };
function slotCoords(slots) {
  const groups = {}; slots.forEach((s, i) => { const k = SLOT_X[s] ? s : s; (groups[k] = groups[k] || []).push(i); });
  const out = [];
  for (const k in groups) {
    const idx = groups[k];
    idx.forEach((i, j) => {
      let x = SLOT_X[k] || 50;
      if (!SLOT_X[k] && idx.length > 1) { const span = idx.length === 2 ? 30 : idx.length === 3 ? 54 : 60; x = 50 - span / 2 + span * j / (idx.length - 1); }
      out[i] = [x, SLOT_Y[k]];
    });
  }
  return out;
}
// Hareket okları (taktik tahtası)
function moveVec(mv, x) { const side = x < 42 ? -1 : x > 58 ? 1 : 0; return mv === 'f' ? [0, -13] : mv === 'b' ? [0, 10] : mv === 'w' ? [side * 11 || 9, -5] : mv === 'i' ? [-side * 12, -7] : mv === 'r' ? [(side ? -side : 1) * 8, -11] : null; }
function moveArrows(t, xy) {
  const mv = CM.movesOf(t); let out = '';
  for (const i in mv) { const c = xy[i]; if (!c) continue; const v = moveVec(mv[i], c[0]); if (!v) continue;
    const L = Math.hypot(v[0], v[1]); const ux = v[0] / L, uy = v[1] / L; const sx = c[0] + ux * 5, sy = c[1] + uy * 5; const ex = sx + v[0], ey = sy + v[1];
    const hx = ex - ux * 3.2, hy = ey - uy * 3.2; const px = -uy * 1.9, py = ux * 1.9;
    out += `<line x1="${sx}" y1="${sy}" x2="${hx}" y2="${hy}" stroke="var(--acc)" stroke-width="2.5" stroke-dasharray="${mv[i] === 'r' ? '3 2' : '0'}" vector-effect="non-scaling-stroke" stroke-linecap="round"/><polygon points="${ex},${ey} ${hx + px},${hy + py} ${hx - px},${hy - py}" fill="var(--acc)"/>`; }
  return out ? `<svg class="mvs" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${out}</svg>` : '';
}
// Taktiksel Etkinlik kartı
function teCard(t, compact) {
  const te = CM.tacEffect(t); const tr = te.trend > 0 ? '<b class="good">▲</b>' : te.trend < 0 ? '<b class="bad">▼</b>' : '<b class="mut">▶</b>';
  const bar = (l, v, tip) => `<div class="row small"><span style="width:96px" class="mut">${l}</span><div class="bar grow"><i style="width:${v}%;background:${v >= 70 ? 'var(--good)' : v >= 45 ? 'var(--acc)' : 'var(--bad)'}"></i></div><b class="num" style="width:28px;text-align:right">${v}</b></div>${tip && !compact ? `<div class="tiny mut" style="margin:-2px 0 4px 96px">${tip}</div>` : ''}`;
  return `<div class="card"><div class="row"><div class="grow"><div class="small mut">Taktiksel Etkinlik</div><div class="big ${te.v >= 70 ? 'good' : te.v >= 45 ? 'acc' : 'bad'}">${te.v} ${tr}</div><div class="small">${esc(te.label)}</div></div><div style="text-align:right" class="small"><div class="mut">Maç etkisi</div><b class="${te.mul >= 1 ? 'good' : 'bad'}">${te.mul >= 1 ? '+' : ''}${((te.mul - 1) * 100).toFixed(1)}%</b>${te.prev != null ? `<div class="tiny mut">4 hf önce ${te.prev}</div>` : ''}</div></div>
    ${bar('Anlama', te.fam, 'Aynı diziliş/zihniyetle her hafta artar (yardımcı antrenör ve taktik antrenmanı hızlandırır); diziliş değişince düşer.')}
    ${bar('Yeterlilik', te.fit, 'İlk 11\'in rol ve mevki uyumu.')}${bar('Benimseme', te.buy, 'Soyunma odası morali.')}${bar('Rakip analizi', te.ana, te.scouted ? 'Bu hafta rakip analizi yapıldı.' : 'Analist kalitesi; maç öncesi Rakip analizi ekranına bakmak artırır.')}
    <div class="small" style="margin-top:6px">Karmaşıklık: <b class="${te.cx.over > 0 ? 'bad' : 'good'}">${te.cx.cx}</b> / kapasite ${te.cx.cap}${te.cx.over > 0 ? ' — <span class="bad">plan bu kadro için fazla karmaşık</span>' : ''}${te.streak >= 10 ? ` · <span class="warn">${te.streak} haftadır aynı diziliş: rakipler tarzınızı çözüyor</span>` : ''}</div></div>`;
}
function pitchHTML(t, act) {
  const slots = CM.FORMATIONS[t.formation].slots; const xy = slotCoords(slots); const rk = act === 'slot' ? CM.teamRoles(t) : null;
  return `<div class="pitch"><div class="box t"></div><div class="box b"></div>${act === 'slot' ? gridOverlay(t, slots) + moveArrows(t, xy) + wobArrows(t, slots, xy) : ''}${slots.map((s, i) => {
    const p = G().players[t.lineup[i]]; const [x, y] = xy[i];
    if (!p || p.team !== t.id) return `<button class="slot" style="left:${x}%;top:${y}%" data-act="${act}" data-i="${i}"><span class="dot empty">+</span><span class="ps">${CM.POS_TR[s]}</span></button>`;
    const fam = CM.familiarity(p.pos, s); const v = Math.round(CM.slotRating(p, s)); const bad = !CM.available(p);
    return `<button class="slot" style="left:${x}%;top:${y}%" data-act="${act}" data-i="${i}"><span class="dot ${bad || fam < .8 ? 'mis' : fam === 1 ? 'ok' : ''}">${v}</span><span class="nm">${esc(p.last)}${bad ? ' ⚠' : ''}</span><span class="ps">${CM.POS_TR[s]}${fam < 1 ? ' · ' + CM.POS_TR[p.pos] : ''}</span>${rk ? `<span class="rl">${esc(CM.roleOf(s, rk[i]).name)}${CM.movesOf(t)[i] ? ' · ' + CM.MOVES[CM.movesOf(t)[i]].short : ''}</span>` : ''}</button>`;
  }).join('')}</div>`;
}
// 5x5 sanal ızgara: ok/topsuz diziliş seçili oyuncuların topla (turuncu) ve topsuz (turkuaz) hücreleri
function gridOverlay(t, slots) {
  const mv = CM.movesOf(t); let out = ''; for (let i = 1; i < 5; i++) out += `<line x1="${i * 20}" y1="0" x2="${i * 20}" y2="100" class="gl"/><line x1="0" y1="${i * 20}" x2="100" y2="${i * 20}" class="gl"/>`;
  slots.forEach((sl, i) => { const m = mv[i]; if (!m && !(t.wob && CM.outPos(sl, t.wob) !== sl)) return; const c = CM.cellOf(sl, m, t.wob);
    const rc = (cell, col) => `<rect x="${cell[0] * 20 + 1}" y="${cell[1] * 20 + 1}" width="18" height="18" rx="2" fill="${col}" opacity=".16" stroke="${col}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
    if (m && (c.inn[0] !== c.base[0] || c.inn[1] !== c.base[1])) out += rc(c.inn, 'var(--acc)');
    if (t.wob && (c.out[0] !== c.base[0] || c.out[1] !== c.base[1])) out += rc(c.out, '#22d3c5'); });
  return `<svg class="mvs grid" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`;
}
// Topsuz diziliş okları: topu kaybedince oyuncunun çekildiği/çıktığı mevki (turkuaz kesikli)
function wobArrows(t, slots, xy) {
  if (!t.wob || !CM.WOB[t.wob]) return ''; let out = '';
  slots.forEach((sl, i) => { const op = CM.outPos(sl, t.wob); if (op === sl) return; const c = xy[i]; const y2 = SLOT_Y[op]; if (y2 == null) return; const dy = y2 - c[1]; if (Math.abs(dy) < 3) return;
    const sy = c[1] + Math.sign(dy) * 5, ey = y2; out += `<line x1="${c[0] + 4}" y1="${sy}" x2="${c[0] + 4}" y2="${ey}" stroke="#22d3c5" stroke-width="2.2" stroke-dasharray="3 2" vector-effect="non-scaling-stroke" stroke-linecap="round"/><circle cx="${c[0] + 4}" cy="${ey}" r="1.6" fill="#22d3c5"/>`; });
  return out ? `<svg class="mvs" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${out}</svg>` : '';
}
function wobCard(t) {
  const W = CM.WOB; const cur = W[t.wob] ? t.wob : '';
  return `<h2>Topsuz diziliş</h2><div class="card"><div class="chips" style="margin:0 0 8px"><button class="chip ${cur === '' ? 'on' : ''}" data-act="wob" data-k="">Aynı</button>${Object.entries(W).map(([k, w]) => `<button class="chip ${cur === k ? 'on' : ''}" data-act="wob" data-k="${k}">${w.name}</button>`).join('')}</div>
    <p class="small mut" style="margin:0">${cur ? W[cur].desc : 'Top rakipteyken de aynı diziliş korunur. Topsuz diziliş seçerseniz oyuncular savunma fazında farklı mevkide durur (sahada turkuaz oklar).'}</p>
    <p class="tiny mut" style="margin:6px 0 0">Bedel: yer değiştiren oyuncu %15 fazla yorulur, geçişte hücum gücü düşer (oyuncu başına %1.5, en çok %6), karar/pozisyon alma düşük oyuncular daha verimsiz oynar ve taktik karmaşıklığı artar.</p></div>`;
}
function strengthBars(st) {
  const row = (l, v) => `<div class="row small"><span style="width:76px" class="mut">${l}</span><div class="bar grow"><i style="width:${Math.min(100, v)}%"></i></div><b class="num" style="width:28px;text-align:right">${v}</b></div>`;
  return row('Savunma', st.def) + row('Orta saha', st.mid) + row('Hücum', st.att) + row('Kaleci', st.gk);
}
SCREENS.tactics = () => {
  const t = userTeam(); const issues = CM.validateLineup(t); const F = CM.FORMATIONS[t.formation];
  return { title: 'Taktik', sub: `${t.formation} · ${CM.MENTALITY[t.mentality].name}`, html: `
    <div class="chips">${CM.FORMATION_KEYS.map(f => `<button class="chip ${f === t.formation ? 'on' : ''}" data-act="form" data-f="${f}">${f}</button>`).join('')}</div>
    <p class="small mut" style="margin:0">${F.desc}</p>
    <div class="chips">${Object.entries(CM.MENTALITY).map(([k, m]) => `<button class="chip ${k === t.mentality ? 'on' : ''}" data-act="ment" data-m="${k}">${m.name}</button>`).join('')}</div>
    ${issues.length ? `<div class="msg bad small">${issues.map(esc).join('<br>')}</div>` : ''}
    ${pitchHTML(t, 'slot')}
    ${wobCard(t)}
    <p class="tiny mut" style="margin:4px 0 0">Oklar oyuncu hareketleridir: mevkiye dokunup <b>Hareket</b> seçin (ileri koşu, serbest dolaş, içe kat, çizgiye aç, geriye düş). Etki oyuncunun ilgili niteliklerine bağlıdır; her hareket plan karmaşıklığını artırır.</p>
    ${teCard(t)}
    <h2>Takım talimatları</h2>
    <div class="card">${instrHTML(CM.insOf(t), 'instr')}</div>
    <h2>Maç planı</h2>
    <div class="card">${matchPlanHTML(t)}</div>
    <h2>Taktik profili</h2>
    <div class="card">${profileHTML(CM.tacticProfile(t))}<p class="tiny mut" style="margin:6px 0 0">Talimatlar ve rollerin beklenen etkisi (dengeli taktiğe göre). Yeşil lehinize, kırmızı bedel. Gerçek etki rakibe ve oyuncuların niteliklerine bağlıdır.</p></div>
    <p class="tiny mut" style="margin:0">Daire içindeki sayı oyuncunun o mevkideki etkin gücüdür. Yeşil çerçeve doğal mevki, kırmızı çerçeve yabancı mevki ya da oynayamaz durumdadır. Mevkiye dokunup oyuncu veya rol değiştirin.</p>
    <div class="card">${strengthBars(CM.teamStrength(t))}</div>
    <h2>Yedekler (${t.bench.length}/5)</h2>
    <div class="list">${t.bench.map(id => { const p = G().players[id]; return `<button class="li" data-act="benchrm" data-p="${id}">${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))}</div>${ab(CM.ability(p))}<span class="mut">✕</span></button>`; }).join('')}
      ${t.bench.length < 5 ? '<button class="li" data-act="benchadd"><span class="pos">+</span><div class="grow mut">Yedek ekle</div></button>' : ''}</div>
    <div class="btns"><button class="btn" data-act="autosel">Otomatik kadro</button><button class="btn pri" data-act="go" data-s="prematch">Maç öncesi</button></div>` };
};
// Taktik talimatları ve profil
function matchPlanHTML(t) {
  const pl = CM.matchPlanOf(t);
  return Object.entries(CM.MATCH_PLAN).map(([k, P]) => `<div class="instr"><div class="row small"><b class="grow">${P.name}</b><span class="seg">${P.opts.map((o, j) => `<button class="${pl[k] === j ? 'on' : ''}" data-act="mplan" data-k="${k}" data-v="${j}">${o}</button>`).join('')}</span></div></div>`).join('')
    + '<p class="tiny mut" style="margin:6px 0 0">Seçilen dakikadan sonra skor durumuna göre zihniyet ve talimatlar otomatik değişir (maç başına bir kez). Canlı maçta elle değişiklik her zaman mümkün.</p>';
}
function instrHTML(ins, act) {
  return CM.INSTR_KEYS.map(k => { const I = CM.INSTR[k]; const v = ins[k] || 0;
    return `<div class="instr"><div class="row small"><b class="grow">${I.name}</b><span class="seg">${I.opts.map((o, j) => `<button class="${v === j - 1 ? 'on' : ''}" data-act="${act}" data-k="${k}" data-v="${j - 1}">${o}</button>`).join('')}</span></div><div class="tiny mut">${I.desc[v + 1]}</div></div>`; }).join('');
}
function profileHTML(pr) {
  const rows = [['poss', 'Topa sahip olma'], ['attacks', 'Atak sayısı'], ['quality', 'Pozisyon kalitesi'], ['wide', 'Kanat kullanımı'], ['fatigue', 'Yorgunluk'], ['risk', 'Savunma riski']];
  return rows.map(([k, l]) => { const v = pr[k]; const neg = k === 'fatigue' || k === 'risk';
    const cls = Math.abs(v) < 0.08 ? '' : (v > 0) !== neg ? 'up' : 'dn';
    return `<div class="prow"><span class="l">${l}</span><span class="pb"><i class="${cls}" style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(v) * 50}%"></i></span><span class="tiny ${cls === 'up' ? 'good' : cls === 'dn' ? 'bad' : 'mut'}">${Math.abs(v) < 0.08 ? '—' : v > 0 ? '↑' : '↓'}</span></div>`; }).join('');
}
// Momentum: 5 dakikalık dilimlerde topa sahip olma ve xG; taktik/değişiklik/gol işaretleri
// Maç sonu: şut haritası (konum türe göre tahmini, deterministik) ve kümülatif xG grafiği
const SHOT_D = { pen: [11, 11], header: [4, 9], corner: [4, 9], farpost: [4, 8], open: [7, 17], cross: [9, 19], long: [20, 31] };
function shotMapSVG(r) {
  const W = 105, H = 68; let o = '';
  const L = '#ffffff'; const ln = (d) => '<path d="' + d + '" fill="none" stroke="rgba(255,255,255,.28)" stroke-width=".4"/>';
  o += '<rect width="105" height="68" rx="2" fill="#0f2a1c"/>' + ln('M52.5 0V68') + '<circle cx="52.5" cy="34" r="9" fill="none" stroke="rgba(255,255,255,.28)" stroke-width=".4"/>' + ln('M0 13.8H16.5V54.2H0') + ln('M105 13.8H88.5V54.2H105') + ln('M0 24.8H5.5V43.2H0') + ln('M105 24.8H99.5V43.2H105');
  const C = { h: '#ffb627', a: '#22d3c5' };
  for (const x of (r.shots || [])) {
    const hh = hashN(x.i || 1, x.m * 7 + 3), hv = hashN(x.i || 1, x.m * 13 + 5); const dd = SHOT_D[x.k] || SHOT_D.open;
    const d = dd[0] + (dd[1] - dd[0]) * hh; const span = x.k === 'long' ? 15 : x.k === 'pen' ? 0 : 9; const y = 34 + (hv - .5) * 2 * span;
    const cx = x.s === 'h' ? 105 - d : d; const rad = Math.max(1.2, Math.min(3.4, 1.1 + Math.sqrt(x.x) * 4.5)); const c = C[x.s];
    const t = esc(x.p) + ' ' + x.m + "' · xG " + x.x.toFixed(2) + ' · ' + ({ goal: 'GOL', save: 'kurtarıldı', miss: 'auta/yan', block: 'bloklandı' }[x.r]);
    if (x.r === 'goal') o += '<g><title>' + t + '</title><circle cx="' + cx.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (rad + .6).toFixed(1) + '" fill="' + c + '" stroke="#fff" stroke-width=".7"/></g>';
    else o += '<g><title>' + t + '</title><circle cx="' + cx.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="' + (x.r === 'save' ? c : 'none') + '" fill-opacity=".55" stroke="' + c + '" stroke-width=".6" ' + (x.r === 'block' ? 'stroke-dasharray="1 .8"' : '') + '/></g>';
  }
  return '<svg class="shotmap" viewBox="0 0 105 68" role="img" aria-label="Şut haritası">' + o + '</svg>' +
    '<div class="tiny mut shotleg"><span><i style="background:#ffb627"></i>' + esc(r.h.name) + '</span><span><i style="background:#22d3c5"></i>' + esc(r.a.name) + '</span><span>Beyaz halkalı dolu = gol · yarı dolu = kurtarış · boş = auta/blok · boyut = xG</span></div><div class="tiny mut">Konumlar şut türüne göre yaklaşık yerleştirilir; kesin koordinat değildir.</div>';
}
function xgChartSVG(r) {
  const sh = r.shots || []; const W = 340, H = 130, pl = 24, pb = 16, pt = 8; const T = Math.max(90, ...sh.map(x => x.m)); const cum = { h: 0, a: 0 };
  const pts = { h: [[0, 0]], a: [[0, 0]] }; const gl = [];
  for (const x of sh.slice().sort((a, b) => a.m - b.m)) { cum[x.s] += x.x; pts[x.s].push([x.m, cum[x.s]]); if (x.r === 'goal') gl.push({ s: x.s, m: x.m, v: cum[x.s], p: x.p }); }
  const mx = Math.max(1, cum.h, cum.a) * 1.1; const X = m => pl + (m / T) * (W - pl - 6), Y = v => H - pb - (v / mx) * (H - pb - pt);
  const C = { h: '#ffb627', a: '#22d3c5' }; let o = '';
  for (let g = 0; g <= Math.floor(mx); g++) o += '<line x1="' + pl + '" x2="' + (W - 6) + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="rgba(255,255,255,.08)"/><text x="' + (pl - 4) + '" y="' + (Y(g) + 3) + '" text-anchor="end" font-size="8" fill="var(--mut)">' + g + '</text>';
  for (const m of [0, 15, 30, 45, 60, 75, 90]) if (m <= T) o += '<text x="' + X(m) + '" y="' + (H - 3) + '" text-anchor="middle" font-size="8" fill="var(--mut)">' + m + "'</text>";
  o += '<line x1="' + X(45) + '" x2="' + X(45) + '" y1="' + pt + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,.12)" stroke-dasharray="2 2"/>';
  for (const k of ['h', 'a']) { const p = pts[k].concat([[T, cum[k]]]); let d = ''; p.forEach((q, i) => { d += (i ? 'H' + X(q[0]).toFixed(1) + 'V' : 'M') + (i ? Y(q[1]).toFixed(1) : X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)); }); o += '<path d="' + d + '" fill="none" stroke="' + C[k] + '" stroke-width="2" stroke-linejoin="round"/>'; }
  for (const g of gl) o += '<g><title>' + esc(g.p) + ' ' + g.m + "'</title><circle cx=\"" + X(g.m).toFixed(1) + '" cy="' + Y(g.v).toFixed(1) + '" r="3.6" fill="' + C[g.s] + '" stroke="#fff" stroke-width="1"/></g>';
  return '<svg class="xgchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Kümülatif xG">' + o + '</svg><div class="tiny mut shotleg"><span><i style="background:#ffb627"></i>' + esc(r.h.name) + ' ' + cum.h.toFixed(2) + '</span><span><i style="background:#22d3c5"></i>' + esc(r.a.name) + ' ' + cum.a.toFixed(2) + '</span><span>● gol</span></div>';
}
function momentumSVG(tl, marks, userSide) {
  const W = 340, H = 96, n = 18, bw = W / n; let bars = '';
  for (let i = 0; i < n; i++) {
    const b = tl[i] || [0, 0, 0, 0]; const tot = b[0] + b[1];
    if (!tot) continue;
    const dom = (b[0] - b[1]) / tot; const xg = b[2] - b[3];
    const v = clamp01(dom * 0.6 + clampS(xg) * 0.4);
    const h = Math.abs(v) * (H / 2 - 6); const up = v >= 0;
    bars += `<rect x="${i * bw + 1.5}" y="${up ? H / 2 - h : H / 2}" width="${bw - 3}" height="${Math.max(1, h)}" rx="2" fill="var(--${up ? 'acc' : 'info'})" opacity="${0.45 + Math.min(0.55, Math.abs(b[2] + b[3]) * 1.5)}"><title>${i * 5}-${i * 5 + 5}': top %${Math.round(b[0] / tot * 100)}-%${Math.round(b[1] / tot * 100)}, xG ${b[2].toFixed(2)}-${b[3].toFixed(2)}</title></rect>`;
  }
  const mx = (mk) => { const m = parseInt(mk.min, 10) || 0; const mm = mk.half === 2 ? Math.max(45, m) : Math.min(45, m); return mm / 90 * W; };
  const mk = (marks || []).map(m => { const x = mx(m); const c = m.type === 'goal' ? 'var(--good)' : m.type === 'tac' ? 'var(--warn)' : 'var(--fg)';
    return m.type === 'goal' ? `<circle cx="${x}" cy="${m.side === 'h' ? 6 : H - 6}" r="3.5" fill="${c}"><title>${m.min}' Gol: ${m.text}</title></circle>`
      : `<line x1="${x}" x2="${x}" y1="2" y2="${H - 2}" stroke="${c}" stroke-width="${m.type === 'tac' ? 2 : 1}" stroke-dasharray="${m.type === 'tac' ? '0' : '3 3'}" opacity=".8"><title>${m.min}' ${m.type === 'tac' ? 'Taktik: ' : 'Değişiklik: '}${m.text}</title></line>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="mom" role="img" aria-label="Maç momentumu"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="var(--line)"/><line x1="${W / 2}" x2="${W / 2}" y1="0" y2="${H}" stroke="var(--line)" stroke-dasharray="2 3"/>${bars}${mk}</svg>
    <div class="row tiny mut" style="justify-content:space-between"><span>0'</span><span>▲ ${userSide === 'h' ? 'Biz' : 'Ev sahibi'} · ▼ ${userSide === 'a' ? 'Biz' : 'Deplasman'} · <span style="color:var(--warn)">│</span> taktik · ┆ değişiklik · ● gol</span><span>90'</span></div>`;
}
function clamp01(v) { return Math.max(-1, Math.min(1, v)); }
function clampS(x) { return Math.max(-1, Math.min(1, x / 0.6)); }
// Taktik değişikliklerinin etkisi: değişiklik öncesi ve sonrası dakika başı değerler
function tacImpact(r, userSide) {
  const tac = (r.marks || []).filter(m => m.type === 'tac' && m.side === userSide); if (!tac.length) return '';
  const minOf = m => { const v = parseInt(m.min, 10) || 0; return m.half === 2 ? Math.max(45, v) : Math.min(45, v); };
  const pts = [{ min: 0, snap: { h: { poss: 0, xg: 0, shots: 0, att: 0 }, a: { poss: 0, xg: 0, shots: 0, att: 0 } } }].concat(tac.map(m => ({ min: minOf(m), snap: m.snap, text: m.text }))).concat([{ min: 93, snap: r.end }]);
  const o = userSide === 'h' ? 'a' : 'h';
  const per = (a, b) => { const d = Math.max(1, b.min - a.min); const tp = (b.snap[userSide].poss - a.snap[userSide].poss) + (b.snap[o].poss - a.snap[o].poss) || 1;
    return { poss: Math.round((b.snap[userSide].poss - a.snap[userSide].poss) / tp * 100), xg: (b.snap[userSide].xg - a.snap[userSide].xg) / d * 90, xga: (b.snap[o].xg - a.snap[o].xg) / d * 90, sh: (b.snap[userSide].shots - a.snap[userSide].shots) / d * 90 }; };
  let rows = '';
  for (let i = 1; i < pts.length - 1; i++) {
    const before = per(pts[i - 1], pts[i]), after = per(pts[i], pts[i + 1]);
    const d = (x, y, inv) => { const df = y - x; const c = Math.abs(df) < 0.05 * Math.max(1, Math.abs(x)) ? 'mut' : (df > 0) !== !!inv ? 'good' : 'bad'; return `<b class="${c}">${typeof x === 'number' && x % 1 ? x.toFixed(2) : x} → ${typeof y === 'number' && y % 1 ? y.toFixed(2) : y}</b>`; };
    rows += `<div class="card small"><div><span class="tag warn">${tac[i - 1].min}'</span> ${esc(pts[i].text)}</div>
      <div class="kv" style="margin-top:6px"><div><span>Topa sahip olma %</span>${d(before.poss, after.poss)}</div><div><span>xG (90 dk ölçeğinde)</span>${d(+before.xg.toFixed(2), +after.xg.toFixed(2))}</div><div><span>Rakip xG (90 dk)</span>${d(+before.xga.toFixed(2), +after.xga.toFixed(2), true)}</div><div><span>Şut (90 dk)</span>${d(Math.round(before.sh), Math.round(after.sh))}</div></div></div>`;
  }
  return `<h2>Taktik değişikliklerinin etkisi</h2><p class="tiny mut" style="margin:0 0 6px">Değişiklikten önceki ve sonraki dönemin 90 dakikaya ölçeklenmiş değerleri. Kısa dönemlerde şans payı yüksektir.</p>${rows}`;
}
function slotPicker(i) {
  const t = userTeam(); const slot = CM.FORMATIONS[t.formation].slots[i];
  const cur = t.lineup[i];
  const ps = t.players.map(id => G().players[id]).sort((a, b) => CM.slotRating(b, slot) - CM.slotRating(a, slot));
  const rk = CM.teamRoles(t)[i]; const curP = G().players[cur]; const roles = CM.rolesFor(slot);
  const mvs = CM.movesFor(slot); const curMv = CM.movesOf(t)[i] || '';
  openModal(`<div class="hd"><h3 class="grow">${CM.POS_TR[slot]} mevkii</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
    ${mvs.length ? `<div class="small mut">Hareket (ok)</div><div class="chips"><button class="chip ${!curMv ? 'on' : ''}" data-act="setmove" data-i="${i}" data-k="">Yok</button>${mvs.map(k => `<button class="chip ${curMv === k ? 'on' : ''}" data-act="setmove" data-i="${i}" data-k="${k}">${CM.MOVES[k].name}</button>`).join('')}</div>${curMv ? `<div class="tiny mut" style="margin:-4px 0 8px">${CM.MOVES[curMv].desc}${curP ? ' · ' + esc(CM.sname(curP)) + ' için etki: ' + CM.moveMul(curP, curMv).map((v, k) => ['Sav', 'Ort', 'Hüc'][k] + ' ' + (v >= 1 ? '+' : '') + Math.round((v - 1) * 100) + '%').join(', ') : ''}</div>` : ''}` : ''}
    ${roles.length > 1 ? `<div class="small mut">Rol${curP ? ' · ' + esc(CM.sname(curP)) + ' için uygunluk' : ''}</div>
    <div class="list">${roles.map(r => { const f = curP ? CM.roleFit(curP, r) : null; return `<button class="li ${r.k === rk ? 'me' : ''}" data-act="setrole" data-i="${i}" data-k="${r.k}"><div class="grow"><b>${r.name}</b>${r.k === rk ? ' <span class="tag good">Seçili</span>' : ''}<div class="tiny mut">${r.desc}</div></div>${f != null ? `<span class="tag ${f >= 0.55 ? 'good' : f >= 0.4 ? 'warn' : 'bad'}">${CM.roleFitLabel(f)}</span>` : ''}</button>`; }).join('')}</div><h2>Oyuncu</h2>` : ''}
    <div class="list">${ps.map(p => { const v = Math.round(CM.slotRating(p, slot)); const where = t.lineup.indexOf(p.id); const ok = CM.available(p);
      return `<button class="li ${p.id === cur ? 'me' : ''}" data-act="setslot" data-i="${i}" data-p="${p.id}" ${ok ? '' : 'disabled style="opacity:.45"'}>${posTag(p.pos)}<div class="grow"><div class="ell">${esc(CM.pname(p))}</div><div class="tiny mut">${where >= 0 ? 'İlk 11 · ' + CM.POS_TR[CM.FORMATIONS[t.formation].slots[where]] : t.bench.includes(p.id) ? 'Yedek' : 'Kadro dışı'} · Kond. %${Math.round(p.cond)} ${playerStatus(p)}</div></div><span class="ab ${abCls(v)}">${v}</span></button>`; }).join('')}</div>`);
}
function benchPicker() {
  const t = userTeam();
  const ps = t.players.map(id => G().players[id]).filter(p => !t.lineup.includes(p.id) && !t.bench.includes(p.id) && CM.available(p)).sort((a, b) => CM.ability(b) - CM.ability(a));
  openModal(`<div class="hd"><h3 class="grow">Yedek seç</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
    <div class="list">${ps.map(p => `<button class="li" data-act="benchpick" data-p="${p.id}">${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))}</div>${ab(CM.ability(p))}</button>`).join('') || '<div class="li mut">Uygun oyuncu yok.</div>'}</div>`);
}

// 8. Transfer
function defaultFilters() { return { pos: '', ageMin: 16, ageMax: 40, abMin: 0, price: 0, league: '', q: '', listed: false }; }
SCREENS.transfer = () => {
  const g = G(); const t = userTeam(); S.filters = S.filters || defaultFilters(); const F = S.filters; const wn = CM.windowName();
  const tabs = [['agents', 'Temsilciler'], ['search', 'Oyuncu ara'], ['short', 'Takip'], ['free', 'Serbest'], ['offers', 'Teklifler'], ['mine', 'Listelerim'], ['loans', 'Kiralıklar'], ['log', 'Hareketler']];
  let body = '';
  if (S.tTab === 'search' || S.tTab === 'free') {
    const free = S.tTab === 'free';
    let ps = free ? g.freeAgents.map(id => g.players[id]) : Object.values(g.players).filter(p => p.team && p.team !== t.id && team(p.team).tier === 1);
    ps = ps.filter(p => p && (!F.pos || p.pos === F.pos) && p.age >= F.ageMin && p.age <= F.ageMax && CM.ability(p) >= F.abMin && (!F.price || CM.valueOf(p) <= F.price) && (free || !F.league || team(p.team).league === F.league) && (!F.listed || p.listed) && (!F.q || CM.pname(p).toLocaleLowerCase('tr').includes(F.q.toLocaleLowerCase('tr'))));
    ps.sort((a, b) => CM.ability(b) - CM.ability(a));
    const total = ps.length; ps = ps.slice(0, 60);
    body = `<div class="card"><div class="fgrid">
      <label class="f" for="f-pos">Mevki<select id="f-pos" data-f="pos"><option value="">Tümü</option>${CM.POS.map(x => `<option value="${x}" ${F.pos === x ? 'selected' : ''}>${CM.POS_TR[x]}</option>`).join('')}</select></label>
      ${free ? '' : `<label class="f" for="f-lg">Lig<select id="f-lg" data-f="league"><option value="">Tümü</option>${g.leagues.map(l => `<option value="${l.id}" ${F.league === l.id ? 'selected' : ''}>${esc(l.country)}</option>`).join('')}</select></label>`}
      <label class="f" for="f-amin">Yaş (en az)<input id="f-amin" type="number" inputmode="numeric" data-f="ageMin" value="${F.ageMin}"></label>
      <label class="f" for="f-amax">Yaş (en çok)<input id="f-amax" type="number" inputmode="numeric" data-f="ageMax" value="${F.ageMax}"></label>
      <label class="f" for="f-ab">En düşük yetenek<input id="f-ab" type="number" inputmode="numeric" data-f="abMin" value="${F.abMin}"></label>
      <label class="f" for="f-pr">En yüksek değer (M€)<input id="f-pr" type="number" inputmode="decimal" data-f="price" value="${F.price ? F.price / 1e6 : ''}" placeholder="Sınırsız"></label>
      <label class="f" for="f-q" style="grid-column:1/-1">İsim<input id="f-q" data-f="q" value="${esc(F.q)}" placeholder="Oyuncu adı"></label></div>
      ${free ? '' : `<label class="row small" for="f-ls"><input id="f-ls" type="checkbox" data-f="listed" style="width:auto" ${F.listed ? 'checked' : ''}> Yalnız satış listesindekiler</label>`}
      <div class="btns"><button class="btn" data-act="freset">Sıfırla</button><button class="btn pri" data-act="fapply">Ara</button></div></div>
      <div class="small mut">${total} oyuncu bulundu${total > 60 ? ' (ilk 60 gösteriliyor)' : ''}</div>
      <div class="list">${ps.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><div class="ell"><b>${esc(CM.pname(p))}</b> ${p.listed ? '<span class="tag warn">Satışta</span>' : ''}</div><div class="small mut ell">${p.age} yaş · ${p.team ? esc(team(p.team).name) : 'Serbest'} · ${M(CM.valueOf(p))}</div></div>${ab(CM.ability(p))}</button>`).join('') || '<div class="li mut">Sonuç yok.</div>'}</div>`;
  } else if (S.tTab === 'agents') {
    const ag = (g.agents || []).filter(a => g.players[a.pid]); const big = (g.transfers || []).filter(x => x.fee >= 5e6 && x.season === g.season && x.to && team(x.to)).slice(0, 5);
    body = `${CM.deadlineDay() && wn ? '<div class="msg warn small"><b>⏰ Kapanış günü:</b> pencere bu hafta kapanıyor; temsilci önerileri ve kulüplerin hareketliliği arttı.</div>' : ''}
      ${(g.rumors || []).length || big.length ? `<div class="card"><b>Gündem</b>${(g.rumors || []).slice(0, 4).map(r => `<div class="small" style="margin-top:4px">🗣 ${esc(r.text)}</div>`).join('')}${big.map(x => `<div class="small" style="margin-top:4px">✅ ${esc(x.name)}: ${x.from && team(x.from) ? esc(team(x.from).name) : 'serbest'} → ${esc(team(x.to).name)} (${M(x.fee)})</div>`).join('')}</div>` : ''}
      <h2>Temsilci önerileri</h2>${wn ? '' : '<div class="msg small">Transfer dönemi kapalı; temsilci önerileri dönem açılınca gelir.</div>'}
      <div class="list">${ag.map(a => { const p = g.players[a.pid]; return `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><b>${esc(CM.pname(p))}</b> <span class="tiny mut">${p.age} yaş</span><div class="small mut">${esc(a.text)}</div></div>${ab(CM.ability(p))}</button>`; }).join('') || (wn ? '<div class="li mut">Şu an öneri yok.</div>' : '')}</div>`;
  } else if (S.tTab === 'offers') {
    const offers = g.inbox.filter(m => m.type === 'offer' || m.type === 'loan');
    body = (offers.length && !CM.windowOpen() ? '<div class="msg warn small">Transfer dönemi kapalı: kabul ettiğiniz satış teklifleri anlaşma olarak kaydedilir, oyuncu dönem açılınca ayrılır.</div>' : '') + (offers.length ? `<div class="list">${offers.map(o => { const p = g.players[o.pid]; const canCo = o.type === 'offer' && CM.counterLeft(o) > 0; const co = S.co && S.co.id === o.id ? S.co : null;
      return `<div class="li" style="cursor:default;flex-wrap:wrap">${crest(team(o.from), 28)}<div class="grow small">${esc(o.text)}<div class="mut">Değer ${M(CM.valueOf(p))}${o.type === 'offer' ? ' · Karşı teklif hakkı: ' + CM.counterLeft(o) : ''}</div></div><div class="row" style="flex-basis:100%;justify-content:flex-end;margin-top:6px"><button class="btn sm pri" data-act="offer" data-id="${o.id}" data-y="1">Kabul</button>${canCo ? `<button class="btn sm" data-act="coopen" data-id="${o.id}">Karşı teklif</button>` : ''}<button class="btn sm" data-act="offer" data-id="${o.id}" data-y="0">Ret</button></div>
      ${co ? `<div style="flex-basis:100%;margin-top:8px"><div class="small mut">Talebiniz (şu anki teklif ${M(o.fee)})</div>
        <div class="stepper"><button class="btn" data-act="costep" data-d="-1" aria-label="Azalt">−</button><div class="v">${M(co.ask)}</div><button class="btn" data-act="costep" data-d="1" aria-label="Artır">+</button></div>
        <div class="chips">${[1.1, 1.2, 1.35, 1.5].map(x => `<button class="chip ${co.ask === CM.roundMoney(o.fee * x) ? 'on' : ''}" data-act="coset" data-v="${CM.roundMoney(o.fee * x)}">+%${Math.round((x - 1) * 100)}</button>`).join('')}</div>
        <div class="tiny mut" style="margin:6px 0">Kulübün bir üst sınırı var: altındaysa satış hemen gerçekleşir, üstündeyse teklifini yükseltebilir ya da aşırı talepte görüşmeden çekilebilir.</div>
        <div class="btns"><button class="btn" data-act="coclose">Vazgeç</button><button class="btn pri" data-act="cosend">Karşı teklifi gönder</button></div></div>` : ''}</div>`; }).join('')}</div>` : '<div class="card mut">Bekleyen teklif yok. Oyuncularınızı satış listesine koyarsanız diğer kulüpler transfer döneminde teklif yapar.</div>');
  } else if (S.tTab === 'short') {
    const ps = (g.shortlist || []).map(id => g.players[id]).filter(Boolean);
    body = ps.length ? `<div class="list">${ps.map(p => `<button class="li" data-act="${p.team && p.team !== t.id ? 'bid' : 'player'}" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><div class="ell"><b>${esc(CM.pname(p))}</b> ${playerStatus(p)}</div><div class="small mut ell">${p.age} yaş · ${p.team ? esc(team(p.team).name) : 'Serbest'} · ${M(CM.valueOf(p))}${p.clause ? ' · Madde ' + M(p.clause) : ''}</div></div>${ab(CM.ability(p))}</button>`).join('')}</div>` : '<div class="card mut">Takip listeniz boş. Oyuncu sayfasında ☆ Takip et ile ekleyin.</div>';
  } else if (S.tTab === 'loans') {
    const inn = t.players.map(id => g.players[id]).filter(p => p.loan);
    const out = (g.loans || []).map(id => g.players[id]).filter(p => p && p.loan && p.loan.from === t.id);
    const row = (p, txt) => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><b>${esc(CM.pname(p))}</b><div class="small mut ell">${txt}</div></div>${ab(CM.ability(p))}</button>`;
    body = `<h2>Kiralık gelenler</h2>${inn.length ? `<div class="list">${inn.map(p => row(p, esc(team(p.loan.from).name) + ' · maaşın %' + Math.round(p.loan.share * 100) + "'i bizden" + (p.loan.option ? ' · opsiyon ' + M(p.loan.option) : ''))).join('')}</div>` : '<div class="card mut small">Kiralık oyuncunuz yok. Rakip oyuncunun teklif ekranında "Kiralık" seçin.</div>'}
      <h2>Kiralık verilenler</h2>${out.length ? `<div class="list">${out.map(p => row(p, esc(team(p.team).name) + ' · ' + p.st.apps + ' maç · ort. ' + (p.st.rN ? CM.avgRating(p).toFixed(2) : '-'))).join('')}</div>` : '<div class="card mut small">Kiralık verdiğiniz oyuncu yok. Oyuncuyu "Kiralık listesine koy"duğunuzda kulüplerden teklif gelir.</div>'}`;
  } else if (S.tTab === 'mine') {
    const ps = t.players.map(id => g.players[id]).filter(p => p.listed || p.loanListed);
    body = ps.length ? `<div class="list">${ps.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))} ${p.listed ? '<span class="tag warn">Satış</span>' : '<span class="tag info">Kiralık</span>'}</div><span class="small">${M(CM.valueOf(p))}</span>${ab(CM.ability(p))}</button>`).join('')}</div>` : '<div class="card mut">Listeleriniz boş. Kadro ekranından bir oyuncu açıp "Satış listesine koy" veya "Kiralık listesine koy" deyin.</div>';
  } else {
    const tr = g.transfers || [];
    body = tr.length ? `<div class="list">${tr.map(x => `<div class="li" style="cursor:default"><div class="grow small"><b>${esc(x.name)}</b><div class="mut ell">${esc(x.from)} → ${esc(x.to)}</div></div><span class="small num">${x.kind ? '<span class="tag info">' + x.kind + '</span> ' : ''}${x.fee ? M(x.fee) : x.kind ? '' : 'Serbest'}</span></div>`).join('')}</div>` : '<div class="card mut">Henüz transfer yapılmadı.</div>';
  }
  return { title: 'Transfer', sub: `Bütçe ${M(t.transferBudget)} · Maaş ${M(CM.wageBill(t))}/${M(t.wageBudget)}`, html: `
    <div class="msg ${wn ? 'good' : 'warn'} small">${wn ? `<b>${wn} açık.</b> Teklifler hemen yanıtlanır.` : '<b>Transfer dönemi kapalı.</b> Bonservisli transferler 1-4. ve 19-22. haftalarda yapılabilir; serbest oyuncularla her zaman anlaşabilirsiniz.'}</div>
    <div class="chips">${tabs.map(([k, l]) => `<button class="chip ${S.tTab === k ? 'on' : ''}" data-act="ttab" data-k="${k}">${l}</button>`).join('')}</div>${body}` };
};
function readFilters() {
  const F = S.filters; document.querySelectorAll('[data-f]').forEach(el => {
    const k = el.dataset.f;
    if (k === 'listed') F[k] = el.checked;
    else if (k === 'price') F[k] = el.value ? Math.round(parseFloat(el.value) * 1e6) : 0;
    else if (['ageMin', 'ageMax', 'abMin'].includes(k)) F[k] = parseInt(el.value || '0', 10) || 0;
    else F[k] = el.value;
  });
  if (!F.ageMax) F.ageMax = 40;
}

// Teklif / sözleşme pencereleri
function stepAmt(v) { return v >= 2e7 ? 1e6 : v >= 5e6 ? 5e5 : v >= 1e6 ? 1e5 : v >= 1e5 ? 1e4 : 1000; }
// Teklif ekranı: rakip oyuncuya kalıcı veya kiralık teklif
function ofState(pid) {
  const p = G().players[pid];
  if (!S.of || S.of.pid !== pid) { const v = CM.valueOf(p); S.of = { pid, mode: 'perm', fee: v, plan: 'full', sellOn: 0, addonPct: 0, swap: null, lfee: 0, share: 1, optMult: 0, msg: '' }; }
  return S.of;
}
function stanceOf(p) {
  if (p.loan) return ['bad', 'Kiralık oynuyor (sezon sonunda döner)'];
  if (p.wantsOut) return ['good', 'Oyuncu transfer talep etti; kulüp satmaya açık'];
  if (p.listed) return ['good', 'Satış listesinde'];
  if (CM.isKeyPlayer(p)) return ['bad', 'Kilit oyuncu; yüksek bedel ister'];
  return ['', 'Uygun teklif değerlendirilir'];
}
SCREENS.offer = ({ id }) => {
  const g = G(); const p = g.players[id]; const u = userTeam();
  if (!p || !p.team || p.team === u.id) return { title: 'Teklif', html: '<div class="card mut">Bu oyuncuya teklif yapılamaz.</div>' };
  const s = team(p.team); const O = ofState(p.id); const val = CM.valueOf(p); const it = CM.interestOf(p, u);
  const [stc, stt] = stanceOf(p); const wn = CM.windowName(); const k = g.season + ':' + (g.week <= CM.PRESEASON + 2 ? 'S' : 'W') + ':' + p.id;
  const n = g.negotiations[k] || {}; const shortlisted = (g.shortlist || []).includes(p.id);
  const itCls = it.v >= 55 ? 'good' : it.v >= 35 ? 'warn' : 'bad';
  let body;
  if (O.mode === 'perm') {
    const d = CM.normDeal(O.fee, { plan: O.plan, sellOn: O.sellOn, addon: Math.round(O.fee * O.addonPct), swap: O.swap });
    const up = CM.dealUpfront(d); const rest = d.fee - up;
    const sq = O.swap ? g.players[O.swap] : null;
    body = `<div class="card">
      <div class="small mut">Toplam bonservis</div>
      <div class="stepper"><button class="btn" data-act="ofstep" data-d="-1" aria-label="Azalt">−</button><div class="v">${M(O.fee)}</div><button class="btn" data-act="ofstep" data-d="1" aria-label="Artır">+</button></div>
      <div class="chips">${[0.8, 1, 1.2, 1.5, 2].map(x => `<button class="chip" data-act="ofset" data-v="${Math.round(val * x)}">×${x}</button>`).join('')}</div>
      <div class="small mut" style="margin-top:10px">Ödeme planı</div>
      <div class="chips wrapc">${Object.entries(CM.PAY_PLANS).map(([k2, v]) => `<button class="chip ${O.plan === k2 ? 'on' : ''}" data-act="ofplan" data-k="${k2}">${v.name}</button>`).join('')}</div>
      <div class="small mut" style="margin-top:10px">Satıştan pay (eski kulübe, kâr üzerinden)</div>
      <div class="chips">${CM.SELL_ON.map(x => `<button class="chip ${O.sellOn === x ? 'on' : ''}" data-act="ofsell" data-v="${x}">${x ? '%' + x * 100 : 'Yok'}</button>`).join('')}</div>
      <div class="small mut" style="margin-top:10px">Takas oyuncusu (bonservise ek)</div>
      ${sq && sq.team === u.id ? `<div class="li small" style="cursor:default">${posTag(sq.pos)}<div class="grow"><b>${esc(CM.pname(sq))}</b><div class="tiny mut">${s.name} için değeri ~${M(CM.swapWorth(s, sq))}</div></div><button class="btn sm" data-act="ofswap" data-v="">Çıkar</button></div>` : `<button class="btn sm" data-act="swappick">+ Kadronuzdan oyuncu ekle</button>`}
      <div class="small mut" style="margin-top:10px">Koşullu bonus (20 lig maçı oynarsa)</div>
      <div class="chips">${[0, 0.1, 0.2].map(x => `<button class="chip ${O.addonPct === x ? 'on' : ''}" data-act="ofaddon" data-v="${x}">${x ? '%' + x * 100 + ' · ' + M(Math.round(O.fee * x)) : 'Yok'}</button>`).join('')}</div>
      <div class="kv" style="margin-top:10px"><div><span>Şimdi ödenecek</span><b class="${up > u.transferBudget ? 'bad' : ''}">${M(up)}</b></div><div><span>Sonraki sezonlar</span><b>${rest ? M(rest) : '-'}</b></div>
        <div><span>Bütçeniz</span><b>${M(u.transferBudget)}</b></div><div><span>Toplam maliyet (en fazla)</span><b>${M(d.fee + d.addon)}</b></div></div>
      <div class="tiny mut" style="margin:6px 0">Kulüpler taksiti peşinden az, gençlerde satıştan payı daha çok değerli bulur.</div>
      ${(() => { const sc = !n.agreedFee && CM.sellerCounter(p.id); if (!sc) return ''; const lo = n.log && n.log.length ? O.lastBid || Math.round(sc.fee * 0.85) : Math.round(sc.fee * 0.85);
        const mids = [0.25, 0.5, 0.75].map(x => CM.roundMoney(lo + (sc.fee - lo) * x)).filter((v, i, a) => v > lo && v < sc.fee && a.indexOf(v) === i);
        return `<div class="msg warn small" style="margin-top:8px"><b>${esc(s.name)} karşı teklifi: ${M(sc.fee)}</b> (aynı ödeme koşullarıyla)<div class="tiny" style="margin-top:4px">Kabul edebilir ya da aradaki bir bedelle pazarlığa devam edebilirsiniz. Kulübün açıklamadığı bir alt sınırı var; ona yaklaştıkça talebini düşürür.</div></div>
          <button class="btn block" data-act="ofacceptc" style="margin-top:6px">Karşı teklifi kabul et (${M(sc.fee)})</button>
          ${mids.length ? `<div class="small mut" style="margin-top:8px">Pazarlık için bedel seçin, sonra "Teklifi gönder":</div><div class="chips">${mids.map(v => `<button class="chip ${O.fee === v ? 'on' : ''}" data-act="ofset" data-v="${v}">${M(v)}</button>`).join('')}</div>` : ''}`; })()}
      ${n.agreedFee ? `<div class="msg good small">Kulüp ${M(n.agreedFee)} bedeli kabul etti.</div><button class="btn pri block" data-act="contract" data-p="${p.id}">Oyuncuyla sözleşme görüş</button>` : negBtn(CM.negInfo(p.id, 'bid'), 'ofsend', 'Teklifi gönder')}
      ${p.clause && !n.agreedFee ? `<button class="btn block" style="margin-top:8px" data-act="ofclause">Serbest kalma bedelini öde (${M(p.clause)})</button>` : ''}</div>`;
  } else {
    const opt = O.optMult ? Math.round(val * O.optMult) : 0;
    body = `<div class="card">
      <div class="small mut">Kiralama bedeli (sezon sonuna kadar)</div>
      <div class="stepper"><button class="btn" data-act="lfstep" data-d="-1" aria-label="Azalt">−</button><div class="v">${M(O.lfee)}</div><button class="btn" data-act="lfstep" data-d="1" aria-label="Artır">+</button></div>
      <div class="small mut" style="margin-top:10px">Maaşın ne kadarını siz ödersiniz?</div>
      <div class="chips">${CM.LOAN_SHARES.map(x => `<button class="chip ${O.share === x ? 'on' : ''}" data-act="lshare" data-v="${x}">%${x * 100}</button>`).join('')}</div>
      <div class="small mut" style="margin-top:10px">Satın alma opsiyonu</div>
      <div class="chips">${[0, 1, 1.2, 1.5].map(x => `<button class="chip ${O.optMult === x ? 'on' : ''}" data-act="lopt" data-v="${x}">${x ? M(Math.round(val * x)) : 'Yok'}</button>`).join('')}</div>
      <div class="kv" style="margin-top:10px"><div><span>Haftalık maaş yükünüz</span><b>${M(Math.round(p.wage * O.share))}</b></div><div><span>Boş maaş alanı</span><b class="${u.wageBudget - CM.wageBill(u) >= p.wage * O.share ? 'good' : 'bad'}">${M(u.wageBudget - CM.wageBill(u))}</b></div>
        <div><span>Kalan hafta</span><b>${CM.weeksLeft()}</b></div><div><span>Opsiyon</span><b>${opt ? M(opt) : '-'}</b></div></div>
      <div class="tiny mut" style="margin:6px 0">Kulüpler kilit ve ilk 11 oyuncularını kiralamaz. Maaş katkısı düştükçe daha yüksek bedel isterler. Oyuncu sizde forma bulamayacaksa gelmez.</div>
      <button class="btn pri block" data-act="lsend">Kiralık teklifi gönder</button></div>`;
  }
  return { title: 'Teklif: ' + esc(CM.pname(p)), sub: esc(s.name) + ' · ' + (wn || 'Transfer dönemi kapalı'), html: `
    <div class="card"><div class="row">${crest(s, 40)}<div class="grow"><b>${esc(CM.pname(p))}</b> ${posTag(p.pos)}<div class="small mut">${p.age} yaş · ${esc(s.name)} · Sözleşme ${contractEnd(p)}</div></div>${ab(CM.ability(p))}
      <button class="iconbtn" data-act="short" data-p="${p.id}" aria-label="Takip listesi" title="Takip listesi">${shortlisted ? '★' : '☆'}</button></div>
      <div class="kv"><div><span>Piyasa değeri</span><b>${M(val)}</b></div><div><span>Maaşı</span><b>${M(p.wage)}/hf</b></div>
        <div><span>Kulübün tavrı</span><b class="${stc} small">${stt}</b></div><div><span>Oyuncunun ilgisi</span><b class="${itCls}">${it.label}</b></div>
        <div><span>Sizdeki rolü</span><b>${it.role}</b></div><div><span>Serbest kalma bedeli</span><b>${p.clause ? M(p.clause) : 'Yok'}</b></div></div>
      ${it.willing ? '' : '<div class="msg bad small">Oyuncu kulübünüzü şu an kariyeri için yeterince büyük bulmuyor.</div>'}</div>
    ${wn ? '' : '<div class="msg warn small"><b>Transfer dönemi kapalı.</b> Teklifler 1-4. ve 19-22. haftalarda gönderilebilir.</div>'}
    ${CM.preEligible(p) ? `<div class="card" style="border-color:var(--acc)"><b>Ön sözleşme mümkün</b><div class="small mut">Sözleşmesi bu sezon bitiyor. Bonservis ödemeden şimdi anlaşabilirsiniz; oyuncu sezon sonunda katılır (maaş talebi ~%10 daha yüksek).</div><button class="btn pri block" style="margin-top:8px" data-act="contract" data-p="${p.id}">Ön sözleşme görüş</button></div>` : ''}
    ${p.pre ? `<div class="msg ${p.pre.to === u.id ? 'good' : 'warn'} small">${p.pre.to === u.id ? 'Ön sözleşme imzalandı: sezon sonunda kadronuza katılacak.' : esc(team(p.pre.to).name) + ' ile ön sözleşmesi var.'}</div>` : ''}
    <div class="chips"><button class="chip ${O.mode === 'perm' ? 'on' : ''}" data-act="ofmode" data-k="perm">Kalıcı transfer</button><button class="chip ${O.mode === 'loan' ? 'on' : ''}" data-act="ofmode" data-k="loan">Kiralık</button></div>
    ${O.msg || ''}
    ${body}
    ${(n.log || []).length ? `<h2>Görüşme geçmişi</h2><div class="list">${n.log.slice().reverse().map(x => `<div class="li small" style="cursor:default"><span class="tag ${x.cls}">${x.w + 1}. hf</span><div class="grow">${esc(x.txt)}</div></div>`).join('')}</div>` : ''}` };
};
function contractModal(pid, wage, years, msg) {
  const p = G().players[pid]; const t = userTeam(); const renew = p.team === t.id;
  const d = CM.contractDemand(p, t);
  const keep = S.ct && S.ct.pid === pid ? S.ct.terms : null;
  wage = wage == null ? Math.round(d.wage * 0.9 / 50) * 50 : wage; years = years || d.years;
  S.ct = { pid, wage, years, terms: keep || { bonus: 0, clause: 0, role: null } };
  const T = S.ct.terms; const nat = CM.naturalRole(p, t);
  const k = CM.G.season + ':' + (CM.G.week <= CM.PRESEASON + 2 ? 'S' : 'W') + ':' + pid; const bk = G().negotiations[k] || {};
  const deal = renew ? null : bk.deal || (bk.agreedFee ? CM.normDeal(bk.agreedFee) : null);
  const up = deal ? CM.dealUpfront(deal) : 0;
  const bonusOpts = [0, 10, 26, 52].map(x => Math.round(d.wage * x / 1000) * 1000);
  const roles = ['Rotasyon', 'İlk 11', 'Yıldız'].filter(r => CM.ROLE_ORDER.indexOf(r) > (nat === 'Genç' ? 1 : CM.ROLE_ORDER.indexOf(nat)));
  const pre = !renew && !bk.agreedFee && CM.preEligible(p);
  openModal(`<div class="hd"><div class="grow"><h3 class="ell">${renew ? 'Sözleşme yenileme' : pre ? 'Ön sözleşme' : 'Sözleşme görüşmesi'}</h3><div class="small mut">${esc(CM.pname(p))} · Şu anki maaş ${M(p.wage)}/hf${deal ? ' · Bonservis ' + M(deal.fee) + (up < deal.fee ? ' (peşin ' + M(up) + ')' : '') : ''}</div></div><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
    ${msg || ''}
    <div class="small mut">Haftalık maaş · Bütçede kalan ${M(t.wageBudget - CM.wageBill(t) + (renew ? p.wage : 0))}</div>
    <div class="stepper"><button class="btn" data-act="wstep" data-d="-1">−</button><div class="v" id="wv">${M(wage)}</div><button class="btn" data-act="wstep" data-d="1">+</button></div>
    <div class="small mut">Süre (yıl)${renew ? ' · yeni sözleşme mevcut sözleşme yerine bu sezonun sonundan itibaren işler' : ''}</div>
    <div class="chips">${[1, 2, 3, 4, 5].map(y => `<button class="chip ${y === years ? 'on' : ''}" data-act="yset" data-y="${y}">${y} yıl · Haz ${G().season + y + (renew ? 1 : 0)}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:8px">İmza parası (transfer bütçesinden, tek sefer)</div>
    <div class="chips">${bonusOpts.map(x => `<button class="chip ${T.bonus === x ? 'on' : ''}" data-act="ctbonus" data-v="${x}">${x ? M(x) : 'Yok'}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:8px">Serbest kalma bedeli (düşük madde oyuncuyu cezbeder, ama rakipler ödeyip alabilir)</div>
    <div class="chips">${CM.CLAUSE_MULT.map(x => `<button class="chip ${T.clause === x ? 'on' : ''}" data-act="ctclause" data-v="${x}">${x ? M(Math.round(CM.valueOf(p) * x)) : 'Yok'}</button>`).join('')}</div>
    <div class="small mut" style="margin-top:8px">Rol vaadi · beklenen rolü: <b>${nat}</b></div>
    ${roles.length ? '' : '<div class="tiny mut">Oyuncu zaten en üst rolü bekliyor.</div>'}<div class="chips"><button class="chip ${!T.role ? 'on' : ''}" data-act="ctrole" data-v="">Yok</button>${roles.map(r => `<button class="chip ${T.role === r ? 'on' : ''}" data-act="ctrole" data-v="${r}">${r}</button>`).join('')}</div>
    <div class="tiny mut" style="margin:4px 0 8px">Beklenen rolün üstünde vaat maaş talebini düşürür; tutulmazsa moral daha hızlı bozulur.</div>
    ${negBtn(CM.negInfo(pid, 'ct'), 'ctsend', 'Teklif et')}`);
}
function negBtn(n, act, label) {
  if (n.closed) return '<div class="msg bad small">Görüşmeler bu dönem için kapandı.</div>';
  if (n.final) return `<div class="msg warn small"><b>Son teklif hakkı.</b> Normal denemeleriniz bitti. Son bir revize teklif yapabilirsiniz; karşı taraf biraz daha esnek davranır ama sonuç kesindir.</div><button class="btn pri block" data-act="${act}">Son teklifi gönder</button>`;
  return `<button class="btn pri block" data-act="${act}">${label}</button><div class="tiny mut" style="text-align:center;margin-top:4px">Kalan deneme: ${n.left} · ardından 1 son teklif hakkı</div>`;
}
function res(r) { const cls = { accepted: 'good', signed: 'good', sold: 'good', released: 'good', counter: 'warn' }[r.status] || 'bad'; return `<div class="msg ${cls} small">${esc(r.msg)}</div>`; }

// 9. Fikstür
SCREENS.fixtures = () => {
  const g = G(); S.lg = S.lg && g.leagues.some(l => l.id === S.lg) ? S.lg : CM.leagueOf(g.userTeam).id;
  const L = g.leagues.find(l => l.id === S.lg); const mineL = L.teams.includes(g.userTeam);
  let html = `<div class="chips">${g.leagues.map(l => `<button class="chip ${l.id === S.lg ? 'on' : ''}" data-act="lgfx" data-l="${l.id}">${esc(l.country)}</button>`).join('')}</div>`;
  if (S.fxWeek == null) S.fxWeek = Math.min(CM.SEASON_WEEKS - 1, g.week);
  if (mineL && S.params.mode !== 'week') {
    html += `<div class="row"><h2 class="grow">${esc(userTeam().name)} fikstürü</h2><button class="btn sm" data-act="fxmode" data-m="week">Haftalara göre</button></div>
      <div class="list">${L.fixtures.map((w, i) => { const f = w.find(m => m.h === g.userTeam || m.a === g.userTeam); if (!f) { const ct = CM.weekTies(i).find(m => m.h === g.userTeam || m.a === g.userTeam); if (ct) { const ho = ct.h === g.userTeam; const op = team(ho ? ct.a : ct.h); const pl = ct.hg != null; const my = ho ? ct.hg : ct.ag, o2 = ho ? ct.ag : ct.hg;
          return `<div class="li" style="cursor:default"><span class="tiny mut num" style="width:28px">${i + 1}</span>${crest(op, 24)}<div class="grow ell">🏆 ${esc(op.name)} <span class="tiny mut">${esc(ct.round)}</span></div><b class="num ${pl ? (ct.win === g.userTeam ? 'good' : 'bad') : ''}">${pl ? my + '-' + o2 + (ct.pen ? ' p' : '') : i === g.week ? 'Sıradaki' : '-'}</b></div>`; }
        return `<div class="li" style="cursor:default"><span class="tiny mut num" style="width:28px">${i + 1}</span><div class="grow mut small">${i === 0 ? 'Sezon açılışı' : CM.weekTies(i).length ? 'Kupa haftası' : 'Milli ara'}</div></div>`; } const home = f.h === g.userTeam; const opp = team(home ? f.a : f.h);
        const played = f.hg != null; const my = home ? f.hg : f.ag, op = home ? f.ag : f.hg; const r = played ? (my > op ? 'good' : my < op ? 'bad' : '') : '';
        return `<div class="li" style="cursor:default"><span class="tiny mut num" style="width:28px">${i + 1}</span>${crest(opp, 24)}<div class="grow ell">${esc(opp.name)} <span class="tiny mut">${home ? '(E)' : '(D)'}</span></div><b class="num ${r}">${played ? my + '-' + op : i === g.week ? 'Sıradaki' : '-'}</b></div>`; }).join('')}</div>`;
  } else {
    const w = S.fxWeek;
    html += `<div class="row"><button class="btn sm" data-act="fxw" data-d="-1" ${w <= 0 ? 'disabled' : ''}>‹</button><h2 class="grow" style="text-align:center">${w + 1}. hafta</h2><button class="btn sm" data-act="fxw" data-d="1" ${w >= CM.SEASON_WEEKS - 1 ? 'disabled' : ''}>›</button></div>
      <div class="list">${L.fixtures[w].length ? '' : '<div class="card mut small">Bu hafta bu ligde maç yok (milli ara).</div>'}${L.fixtures[w].map(f => `<div class="fx ${f.h === g.userTeam || f.a === g.userTeam ? 'me' : ''}"><span class="h">${esc(team(f.h).name)}</span><span class="r">${f.hg != null ? f.hg + '-' + f.ag : 'v'}</span><span class="a2">${esc(team(f.a).name)}</span></div>`).join('')}</div>
      ${mineL ? '<button class="btn block" data-act="fxmode" data-m="team">Takımımın fikstürü</button>' : ''}`;
  }
  return { title: 'Fikstür', sub: esc(L.name), html };
};

// 10. Puan tablosu
SCREENS.table = () => {
  const g = G(); S.lg = S.lg && g.leagues.some(l => l.id === S.lg) ? S.lg : CM.leagueOf(g.userTeam).id;
  const L = g.leagues.find(l => l.id === S.lg); const tab = CM.sortedTable(L);
  let body;
  if (S.tableTab === 'pts') {
    body = `<div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Takım</th><th>O</th><th>G</th><th>B</th><th>M</th><th>AG</th><th>YG</th><th>Av</th><th>P</th></tr></thead><tbody>${tab.map((r, i) => `<tr class="${r.id === g.userTeam ? 'me' : ''} ${i < 3 ? 'z-top' : i >= tab.length - 3 ? 'z-rel' : ''}"><td>${i + 1}</td><td class="tn" data-act="club" data-t="${r.id}" style="cursor:pointer">${esc(team(r.id).name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gf - r.ga > 0 ? '+' : ''}${r.gf - r.ga}</td><td class="pts">${r.pts}</td></tr>`).join('')}</tbody></table></div>
      <div class="tiny mut row"><span style="width:10px;height:10px;background:var(--good);display:inline-block;border-radius:2px"></span> İlk 3 &nbsp; <span style="width:10px;height:10px;background:var(--bad);display:inline-block;border-radius:2px"></span> Küme düşme hattı</div>`;
  } else if (S.tableTab === 'lead') {
    const sl = CM.statLeaders(L); const blk = (h, arr, f) => `<div class="card"><b>${h}</b>${arr.map((p, i) => `<button class="li" data-act="player" data-p="${p.id}" style="padding:6px 0"><span class="mut" style="width:18px">${i + 1}</span><div class="grow ell">${esc(CM.pname(p))} <span class="tiny mut">${esc(team(p.team).short || team(p.team).name)}</span></div><b>${f(p)}</b></button>`).join('') || '<div class="tiny mut">Veri yok.</div>'}</div>`;
    body = blk('Gol', sl.goals, p => p.st.goals) + blk('Asist', sl.assists, p => p.st.assists) + blk('Ortalama puan', sl.rating, p => CM.avgRating(p).toFixed(2)) + blk('Maçın oyuncusu', sl.motm, p => p.st.motm);
  } else if (S.tableTab === 'totw') {
    const tw = CM.teamOfWeek(L);
    body = tw ? `<p class="small mut" style="margin:0 0 6px">${tw.week + 1}. haftanın en yüksek puanlı 11'i (4-3-3)</p><div class="list">${tw.xi.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow ell"><b>${esc(CM.pname(p))}</b> <span class="tiny mut">${esc(team(p.team).name)}</span></div><b class="acc">${p.lastR.r.toFixed(1)}</b></button>`).join('')}</div>` : '<div class="card mut">Henüz maç oynanmadı.</div>';
  } else {
    const ps = L.teams.flatMap(id => team(id).players.map(pid => g.players[pid])).filter(p => p.st.goals > 0).sort((a, b) => b.st.goals - a.st.goals || b.st.assists - a.st.assists).slice(0, 20);
    body = `<div class="tscroll"><table class="t"><thead><tr><th>#</th><th>Oyuncu</th><th>Maç</th><th>Asist</th><th>Gol</th></tr></thead><tbody>${ps.map((p, i) => `<tr class="${p.team === g.userTeam ? 'me' : ''}" data-act="player" data-p="${p.id}" style="cursor:pointer"><td>${i + 1}</td><td class="tn">${esc(CM.sname(p))}<div class="tiny mut">${esc(team(p.team).name)}</div></td><td>${p.st.apps}</td><td>${p.st.assists}</td><td class="pts">${p.st.goals}</td></tr>`).join('') || '<tr><td></td><td class="mut">Henüz gol atılmadı.</td></tr>'}</tbody></table></div>`;
  }
  return { title: 'Lig', sub: `${esc(L.name)} · ${g.week}. hafta sonrası`, html: `
    <div class="chips">${g.leagues.map(l => `<button class="chip ${l.id === S.lg ? 'on' : ''}" data-act="lgtab" data-l="${l.id}">${esc(l.country)}</button>`).join('')}</div>
    <div class="chips"><button class="chip ${S.tableTab === 'pts' ? 'on' : ''}" data-act="ttabl" data-k="pts">Puan durumu</button><button class="chip ${S.tableTab === 'gs' ? 'on' : ''}" data-act="ttabl" data-k="gs">Gol krallığı</button><button class="chip ${S.tableTab === 'lead' ? 'on' : ''}" data-act="ttabl" data-k="lead">İstatistik liderleri</button><button class="chip ${S.tableTab === 'totw' ? 'on' : ''}" data-act="ttabl" data-k="totw">Haftanın takımı</button><button class="chip" data-act="go" data-s="fixtures">Fikstür</button></div>${body}` };
};

// 11. Maç öncesi
SCREENS.prematch = () => {
  const g = G(); const f = CM.userFixture(); if (!f) return { title: 'Maç öncesi', html: '<div class="card">Bu hafta maç yok.</div>' };
  const t = userTeam(); const issues = CM.validateLineup(t);
  const H = team(f.h), A = team(f.a); const opp = H.id === t.id ? A : H;
  CM.autoSelect(opp);
  const sH = CM.teamStrength(H), sA = CM.teamStrength(A); const L = CM.leagueOf(t.id);
  const cmp = (l, a, b) => `<div class="statrow"><div class="l">${l}</div><div class="v">${a}</div><div class="dbar"><i style="width:${a / (a + b) * 100}%"></i><i style="width:${b / (a + b) * 100}%"></i></div><div class="v">${b}</div></div>`;
  const out = opp.players.map(id => g.players[id]).filter(p => !CM.available(p));
  const tpos = id => L.table[id] ? `${CM.sortedTable(L).findIndex(r => r.id === id) + 1}. sıra · ${L.table[id].pts}p` : f.euro ? (() => { const oL = CM.leagueOf(id); return oL ? esc(oL.name) + ' · ' + (CM.sortedTable(oL).findIndex(r => r.id === id) + 1) + '. sıra' : ''; })() : 'Alt lig';
  const euroNote = f.euro ? `<div class="msg small">⭐ Hafta içi Avrupa maçı. Hafta sonu lig maçı var: kondisyonu düşük oyuncuları dinlendirmeyi düşünün.</div>` : '';
  return { title: 'Maç öncesi', sub: `${g.week + 1}. hafta · ${f.cup ? esc(f.cupName) + ' · ' + esc(f.round) + (f.neutral ? ' (tarafsız saha)' : '') : esc(L.name)}`, html: `
    <div class="card"><div class="score"><div class="tm">${crest(H, 52)}<span>${esc(H.name)}</span><span class="tiny mut">${H.formation} · ${CM.MENTALITY[H.mentality].name}</span>${CM.coachName(H) ? `<span class="tiny mut ell">${esc(CM.coachName(H))}</span>` : ''}</div><div class="sc" style="font-size:28px">VS</div><div class="tm">${crest(A, 52)}<span>${esc(A.name)}</span><span class="tiny mut">${A.formation} · ${CM.MENTALITY[A.mentality].name}</span>${CM.coachName(A) ? `<span class="tiny mut ell">${esc(CM.coachName(A))}</span>` : ''}</div></div>
      <div class="row small mut" style="justify-content:space-between"><span>${tpos(H.id)}</span><span>${tpos(A.id)}</span></div></div>
    <div class="card">${cmp('Savunma', sH.def, sA.def)}${cmp('Orta saha', sH.mid, sA.mid)}${cmp('Hücum', sH.att, sA.att)}${cmp('Kaleci', sH.gk, sA.gk)}
      ${(() => { const te = CM.tacEffect(t); return `<div class="small" style="margin-top:6px">Taktiksel Etkinlik <b class="${te.v >= 70 ? 'good' : te.v >= 45 ? 'acc' : 'bad'}">${te.v}</b> · ${esc(te.label)} <span class="mut">(${te.mul >= 1 ? '+' : ''}${((te.mul - 1) * 100).toFixed(1)}%)</span></div>`; })()}</div>
    <button class="li card" data-act="club" data-t="${opp.id}" style="width:100%"><div class="grow"><b>🏟 ${esc(opp.name)} kulüp sayfası</b><div class="small mut">Teknik direktör, gol kralları, son transferler, haberler</div></div><span class="mut">›</span></button>
    <button class="li card" data-act="go" data-s="scout" style="width:100%"><div class="grow"><b>🔍 Rakip analizi</b><div class="small mut">Güçlü/zayıf yönler, kilit oyuncular ve önerilen maç planı</div></div><span class="mut">›</span></button>
    ${(() => { const pc = CM.pressConference(); if (!pc) return ''; const n = Object.keys(pc.ans).length; return `<button class="li card" data-act="go" data-s="press" style="width:100%"><div class="grow"><b>🎙 Basın toplantısı</b>${pc.derby ? ' <span class="tag bad">Derbi</span>' : ''}<div class="small mut">${n ? n + '/' + pc.qs.length + ' soru yanıtlandı' : pc.qs.length + ' soru bekliyor · katılmazsanız basınla ilişki zayıflar'}</div></div><span class="mut">›</span></button>`; })()}
    ${euroNote}${issues.length ? `<div class="msg bad small"><b>Kadronuzda sorun var:</b><br>${issues.map(esc).join('<br>')}<br><button class="btn sm" style="margin-top:8px" data-act="autosel">Otomatik düzelt</button></div>` : ''}
    ${out.length ? `<div class="msg small"><b>${esc(opp.name)} eksikleri:</b> ${out.map(p => esc(CM.sname(p))).join(', ')}</div>` : ''}
    <div class="btns"><button class="btn" data-act="go" data-s="tactics">Taktik / kadro</button><button class="btn" data-act="quick">Hızlı sonuç</button></div>
    <button class="btn pri block" data-act="kickoff">Maça başla</button>` };
};

// 12. Canlı maç
SCREENS.live = () => {
  const m = S.match; if (!m) return { title: 'Maç', html: '' };
  const userSide = m.h.team.id === G().userTeam ? 'h' : 'a';
  return { title: 'Canlı', sub: `${G().week + 1}. hafta`, back: false, html: `
    <div class="card" style="position:sticky;top:calc(52px + env(safe-area-inset-top, 0px));z-index:5"><div class="score"><div class="tm">${crest(m.h.team, 40)}<span>${esc(m.h.team.short)}</span></div><div><div class="sc" id="lsc">0-0</div><div class="minute" id="lmin">0'</div></div><div class="tm">${crest(m.a.team, 40)}<span>${esc(m.a.team.short)}</span></div></div>
      <div class="row" id="lctl" style="gap:6px">${[1, 2, 4].map(x => `<button class="chip ${S.speed === x ? 'on' : ''}" data-act="speed" data-x="${x}">${x}×</button>`).join('')}<span class="grow"></span><button class="btn sm" data-act="pause" id="pbtn">Duraklat</button><button class="btn sm" data-act="lsub">Değişiklik</button></div>
      <div class="tiny mut" id="lsubs"></div></div>
    <div class="card p2d-card" id="l2d">${pitch2D(m)}<div id="lmom" class="lmom"></div></div>
    <div class="chips ltabs">${[['ozet', 'Maç özeti'], ['ist', 'İstatistikler'], ['bolge', 'Aksiyon bölgeleri'], ['tak', 'Taktik']].map(([k, l]) => `<button class="chip ${(S.ltab || 'ozet') === k ? 'on' : ''}" data-act="ltab" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="card lt lt-ist" id="lstats"></div>
    <div class="card lt lt-bolge" id="lzone"></div>
    <div class="card small lt lt-tak" id="ladv"></div>
    <div class="row small lt lt-tak"><label class="row" for="autosubs" style="gap:6px"><input type="checkbox" id="autosubs" style="width:auto" ${m.opts.userAutoSubs ? 'checked' : ''} data-act="autosubs"> Yardımcı antrenör yorgun oyuncuları değiştirsin</label><label class="row" for="sfxon" style="gap:6px;margin-left:12px"><input type="checkbox" id="sfxon" style="width:auto" ${sfx.on() ? 'checked' : ''} data-act="sfxtoggle"> Ses</label></div>
    <div class="card feed lt lt-ozet" id="feed"></div>
    <div class="btns"><button class="btn" data-act="skip">Sona atla</button><button class="btn pri" data-act="fulltime" id="ftbtn" disabled>Maç sonucu</button></div>`,
    after: () => { const v = $('#view'); if (v) v.dataset.ltab = S.ltab || 'ozet'; drawLive(true); startTimer(); void userSide; } };
};
// ---- 2D maç görünümü: yatay saha (105×68), ev sahibi sağa hücum eder. Konumlar formasyon dizilimi + motorun görsel durumundan (m.vis) türetilir.
function hexRgb(h) { const x = String(h || '#888').replace('#', ''); const v = x.length === 3 ? x.split('').map(c => c + c).join('') : x; return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) || 0); }
function kitColors(m) {
  const H = m.h.team.colors, A = m.a.team.colors; const d = (a, b) => { const x = hexRgb(a), y = hexRgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]); };
  const a = d(H[0], A[0]) < 140 ? (d(H[0], A[1]) < 140 ? '#f4f4f4' : A[1]) : A[0];
  return { h: [H[0], H[1]], a: [a, a === A[0] ? A[1] : A[0]] };
}
function base2D(m, k) {
  const sd = m[k]; const act = m.active(sd); const xy = slotCoords(act.map(x => x.pos));
  return act.map((x, i) => { const [px, py] = xy[i]; let X = 5 + (92 - py) * (43 / 80), Y = px * 0.68; if (k === 'a') { X = 105 - X; Y = 68 - Y; } return { X, Y, id: x.p.id, gk: x.pos === 'GK', pos: x.pos }; });
}
function pitch2D(m) {
  const kc = kitColors(m); pitch2D.kc = kc;
  const dots = k => base2D(m, k).map((d, i) => `<g class="pl" id="p2${k}${i}" style="transform:translate(${d.X}px,${d.Y}px)"><circle r="1.9" fill="${d.gk ? '#e8d34a' : kc[k][0]}" stroke="${kc[k][1]}" stroke-width=".55"/></g>`).join('');
  return `<svg class="p2d" viewBox="-2 -2 109 72" role="img" aria-label="2D maç görünümü">
    <rect x="-2" y="-2" width="109" height="72" fill="#1d5a3a"/>${[0, 1, 2, 3, 4, 5, 6].map(i => i % 2 ? `<rect x="${i * 15}" y="0" width="15" height="68" fill="rgba(255,255,255,.035)"/>` : '').join('')}
    <g fill="none" stroke="rgba(255,255,255,.7)" stroke-width=".35"><rect x="0" y="0" width="105" height="68"/><line x1="52.5" y1="0" x2="52.5" y2="68"/><circle cx="52.5" cy="34" r="9.15"/>
    <rect x="0" y="13.85" width="16.5" height="40.3"/><rect x="88.5" y="13.85" width="16.5" height="40.3"/><rect x="0" y="24.85" width="5.5" height="18.3"/><rect x="99.5" y="24.85" width="5.5" height="18.3"/>
    <rect x="-1.6" y="30.35" width="1.6" height="7.3"/><rect x="105" y="30.35" width="1.6" height="7.3"/></g>
    <circle cx="52.5" cy="34" r=".5" fill="rgba(255,255,255,.7)"/>${dots('h')}${dots('a')}
    <g id="p2ball" class="pl ball" style="transform:translate(52.5px,34px)"><circle r="1.05" fill="#fff" stroke="#111" stroke-width=".3"/></g>
    <text id="p2flash" x="52.5" y="36" text-anchor="middle" class="p2flash"></text></svg>
    <div class="p2leg tiny"><span><i style="background:${kc.h[0]};border-color:${kc.h[1]}"></i>${esc(m.h.team.short)} →</span><span id="p2cap" class="grow ell mut"></span><span>← ${esc(m.a.team.short)}<i style="background:${kc.a[0]};border-color:${kc.a[1]}"></i></span></div>`;
}
function upd2D(m) {
  const svg = document.querySelector('#l2d svg'); if (!svg) return;
  const v = m.vis || { s: 'h', z: 'C', k: 'kick' }; const dir = s => s === 'h' ? 1 : -1;
  const atk = v.s, de = atk === 'h' ? 'a' : 'h';
  // top konumu (hücum eden takımın yönüne göre)
  const laneY = z => { const top = z === 'L' ? 9 : z === 'R' ? 59 : 34; return atk === 'h' ? top : 68 - top; };
  const goalX = atk === 'h' ? 104 : 1; const jit = (n, a) => (Math.sin(m.minute * 12.9898 + n * 78.233) * 43758.5453 % 1) * a;
  let bx = 52.5, by = 34, push = 0;
  const f = (x) => atk === 'h' ? x : 105 - x; // hücum yönüne göre x
  switch (v.k) {
    case 'pos': bx = f(46 + jit(1, 12)); by = 34 + jit(2, 18); push = 6; break;
    case 'att': case 'off': bx = f(80 + jit(3, 6)); by = laneY(v.z); push = 16; break;
    case 'shot': case 'save': bx = f(97); by = 30 + jit(4, 8); push = 20; break;
    case 'long': bx = f(99); by = 32 + jit(5, 4); push = 14; break;
    case 'goal': bx = goalX; by = 34 + jit(6, 2.5); push = 20; break;
    case 'cor': bx = atk === 'h' ? 104.5 : 0.5; by = (v.z === 'L') === (atk === 'h') ? 0.5 : 67.5; push = 22; break;
    case 'foul': bx = f(55 + jit(7, 14)); by = 34 + jit(8, 22); push = 4; break;
    default: bx = 52.5; by = 34;
  }
  if (m.done) { bx = 52.5; by = 34; push = 0; }
  for (const k of ['h', 'a']) {
    const ps = base2D(m, k); const attacking = k === atk; const d = dir(k);
    ps.forEach((p, i) => {
      const g = document.getElementById('p2' + k + i); if (!g) return;
      let X = p.X, Y = p.Y;
      if (!p.gk) {
        X += d * (attacking ? push : -push * 0.45);
        Y += (by - Y) * (attacking ? 0.12 : 0.28); // topa doğru sıkışma
        if (v.k === 'cor' && !attacking) X = k === 'h' ? Math.min(X, 14) : Math.max(X, 91);
        if (v.k === 'cor' && attacking && /^(DC|ST|AMC|MC)$/.test(p.pos)) X = atk === 'h' ? 97 + jit(i, 4) : 8 - jit(i, 4);
        X += jit(i * 3 + (k === 'h' ? 1 : 2), 3) - 1.5; Y += jit(i * 5 + (k === 'h' ? 3 : 4), 3) - 1.5;
      } else Y = 34 + (by - 34) * 0.15;
      X = Math.max(1, Math.min(104, X)); Y = Math.max(1, Math.min(67, Y));
      g.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`;
    });
  }
  // topu taşıyan: hücum eden takımda topa en yakın oyuncu topa yanaşır
  const ball = document.getElementById('p2ball'); if (ball) ball.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
  const fl = document.getElementById('p2flash'); if (fl) { const on = v.k === 'goal' && m.minute - v.min <= 1 && !m.done; fl.textContent = on ? 'GOL!' : ''; fl.classList.toggle('on', on); }
  const cap = document.getElementById('p2cap'); const last = m.events[m.events.length - 1];
  if (cap && last) cap.textContent = last.min + "' " + last.text;
}
// Son 5 dakika baskı çubuğu: motorun possession tick oranı; rakip baskı kurunca taktik uyarısı
function updMom(m) {
  const el = $('#lmom'); if (!el) return; const k = m.h.team.id === G().userTeam ? 'h' : 'a'; const bk = Math.min(19, Math.floor((m.minute - 1) / 5)); const cur = m.tl[bk] || {}, prev = m.tl[bk - 1] || {};
  const hp = (cur.hp || 0) + ((cur.hp || 0) + (cur.ap || 0) < 3 ? (prev.hp || 0) : 0), ap = (cur.ap || 0) + ((cur.hp || 0) + (cur.ap || 0) < 3 ? (prev.ap || 0) : 0); const t = hp + ap;
  if (t < 2) { el.innerHTML = ''; return; } const mine = Math.round((k === 'h' ? hp : ap) / t * 100), opp = 100 - mine;
  el.innerHTML = `<div class="row tiny"><span class="grow">Son 5 dk baskı</span><b>${mine}% · ${opp}%</b></div><div class="mombar"><i style="width:${mine}%"></i><i class="o" style="width:${opp}%"></i></div>${opp >= 68 && !m.done ? '<div class="tiny warn" style="margin-top:3px">⚠ Rakip baskı kuruyor; presi/çizgiyi gözden geçir ya da değişiklik yap.</div>' : mine >= 72 && !m.done ? '<div class="tiny good" style="margin-top:3px">Üstünlük bizde.</div>' : ''}`;
}
function drawLive(full) {
  const m = S.match; if (!m || S.screen !== 'live') return;
  $('#lsc').textContent = m.h.goals + '-' + m.a.goals;
  $('#lmin').textContent = m.done ? 'MS' : (m.events.length ? m.label(m.minute) : '0') + "'";
  const side = m.h.team.id === G().userTeam ? m.h : m.a;
  $('#lsubs').textContent = 'Değişiklik hakkı: ' + (3 - side.subs) + ' · ' + side.formation + ' · ' + CM.MENTALITY[side.mentality].name;
  upd2D(m); updMom(m);
  const lz = $('#lzone'); if (lz && (full || m.minute % 3 === 0 || m.done)) { const z = x => { const t = x.stats.zL + x.stats.zC + x.stats.zR || 1; return [x.stats.zL, x.stats.zC, x.stats.zR].map(v => Math.round(v / t * 100)); }; const row = (s, c) => { const [l, cc, r] = z(s); return `<div class="small" style="margin-top:8px"><b>${esc(s.team.short || s.team.name)}</b> · atak yönü</div><div class="zones"><div style="flex:${l || .1}">Sol %${l}</div><div style="flex:${cc || .1}">Merkez %${cc}</div><div style="flex:${r || .1}">Sağ %${r}</div></div>`; }; lz.innerHTML = '<div class="mut small">Atakların geliştiği bölge (maç boyunca)</div>' + row(m.h) + row(m.a) + `<div class="tiny mut" style="margin-top:8px">Şutlar: ${m.h.stats.shots}-${m.a.stats.shots} · Korner: ${m.h.stats.corners}-${m.a.stats.corners} · Faul: ${m.h.stats.fouls}-${m.a.stats.fouls}</div>`; }
  const ls = $('#lstats');
  if (ls && (full || m.minute % 3 === 0 || m.done)) {
    const hs = m.h.stats, as = m.a.stats; const tp = hs.poss + as.poss || 1; const us = side === m.h ? 'h' : 'a';
    const st = (l, a, b, f) => `<div class="statrow"><div class="l">${l}</div><div class="v">${f ? f(a) : a}</div><div class="dbar"><i style="width:${(a + b) ? a / (a + b) * 100 : 50}%"></i><i style="width:${(a + b) ? b / (a + b) * 100 : 50}%"></i></div><div class="v">${f ? f(b) : b}</div></div>`;
    const tl = m.tl.map(b => b ? [b.hp, b.ap, b.hx, b.ax] : null);
    ls.innerHTML = momentumSVG(tl, m.marks, us) + st('Topla oynama %', Math.round(hs.poss / tp * 100), Math.round(as.poss / tp * 100)) + st('xG', hs.xg, as.xg, x => x.toFixed(2)) + st('Şut (isabet)', hs.shots, as.shots, null) + st('Top kapma (pres)', hs.rec, as.rec);
  }
  const adv = $('#ladv');
  if (adv && (full || m.minute % 5 === 0 || m.done)) {
    const k = m.h.team.id === G().userTeam ? 'h' : 'a'; const s = m[k]; const a = m.done ? [] : CM.liveAdvice(m, k); const I = s.ins || {};
    const cur = x => x.ins ? Object.entries(x.ins).every(([kk, v]) => (I[kk] || 0) === v) : x.gk ? s.gkUp : false;
    adv.innerHTML = `<div class="row"><b class="grow">Yardımcı antrenör</b><span class="tiny mut">${CM.staffR(s.team).a}/20</span></div>${a.length ? a.map(x => `<div class="row" style="margin-top:4px"><span class="grow">💬 ${esc(x.why)}</span><button class="btn sm pri" data-act="${x.ment ? 'advment' : 'touch'}" data-k="${x.k || ''}" data-m="${x.ment || ''}">Uygula</button></div>`).join('') : '<div class="tiny mut">Şu an önerilecek bir değişiklik yok.</div>'}
      ${m.done ? '' : `<div class="tiny mut" style="margin-top:8px">Taktiksel dokunuşlar (oyun durmadan)</div><div class="chips" style="margin:4px 0 0">${CM.TOUCHES.map(x => `<button class="chip ${cur(x) ? 'on' : ''}" data-act="touch" data-k="${x.k}" ${x.gk && !(m.half === 2 && m.minute >= 85) ? 'disabled' : ''}>${x.name}</button>`).join('')}</div>`}`;
  }
  const feed = $('#feed');
  const evs = m.events; const start = full ? 0 : (drawLive.n || 0);
  let html = '';
  if (!full) for (let i = start; i < evs.length; i++) { const t = evs[i].type; if (t === 'goal') sfx.play('goal'); else if (t === 'red' || t === 'yellow' || t === 'card') sfx.play('card'); }
  for (let i = start; i < evs.length; i++) { const e = evs[i]; html = `<div class="ev ${e.type}${e.pri ? ' p' + e.pri : ''}"><span class="m">${e.min}'</span><span class="x">${esc(e.text)}</span></div>` + html; }
  if (full) feed.innerHTML = html; else if (html) feed.insertAdjacentHTML('afterbegin', html);
  drawLive.n = evs.length;
  if (m.done && !drawLive.fin) { drawLive.fin = true; if (!full) sfx.play('whistle'); } if (!m.done) drawLive.fin = false;
  if (m.done) { const ft = $('#ftbtn'); if (ft) ft.disabled = false; stopTimer(); const pb = $('#pbtn'); if (pb) pb.disabled = true; }
}
function startTimer() {
  stopTimer(); if (!S.match || S.match.done || S.paused) return;
  const ms = { 1: 380, 2: 170, 4: 55 }[S.speed];
  S.timer = setInterval(() => { if (!S.match || S.screen !== 'live') return stopTimer(); const n0 = S.match.events.length; S.match.step(); drawLive(false);
    if (S.speed !== 4 && !S.match.done && S.match.events.slice(n0).some(e => e.pri === 2)) { stopTimer(); S.timer = setTimeout(() => { S.timer = null; startTimer(); }, 1000); } }, ms);
}
function stopTimer() { if (S.timer) clearInterval(S.timer); S.timer = null; }
function liveSubModal() {
  const m = S.match; const sideK = m.h.team.id === G().userTeam ? 'h' : 'a'; const s = m[sideK];
  S.paused = true; stopTimer(); const pb = $('#pbtn'); if (pb) pb.textContent = 'Devam';
  const act = m.active(s); const bench = s.bench.map(id => G().players[id]);
  S.subOut = S.subOut || null;
  openModal(`<div class="hd"><h3 class="grow">Değişiklik ve taktik · ${m.label(m.minute)}'</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
    <div class="small mut">Diziliş</div><div class="chips">${CM.FORMATION_KEYS.map(f => `<button class="chip ${f === s.formation ? 'on' : ''}" data-act="lform" data-f="${f}">${f}</button>`).join('')}</div>
    <div class="small mut">Topsuz diziliş</div><div class="chips"><button class="chip ${!s.wob ? 'on' : ''}" data-act="lwob" data-k="">Aynı</button>${Object.entries(CM.WOB).map(([k, w]) => `<button class="chip ${s.wob === k ? 'on' : ''}" data-act="lwob" data-k="${k}">${w.name}</button>`).join('')}</div>
    <div class="chips">${Object.entries(CM.MENTALITY).map(([k, x]) => `<button class="chip ${k === s.mentality ? 'on' : ''}" data-act="lment" data-m="${k}">${x.name}</button>`).join('')}</div>
    <div style="margin-top:8px">${instrHTML(s.ins || {}, 'linstr')}</div>
    <h2>Oyundan çıkacak (${3 - s.subs} hak)</h2>
    <div class="list">${act.map(x => `<button class="li ${S.subOut === x.p.id ? 'me' : ''}" data-act="subout" data-p="${x.p.id}">${posTag(x.pos)}<div class="grow ell">${esc(CM.sname(x.p))} ${x.inj ? '<span class="tag bad">Sakat</span>' : ''}${x.yc ? '<span class="tag warn">Sarı</span>' : ''}</div><span class="tiny mut">%${Math.round(x.cond)}</span><b class="num">${x.rating.toFixed(1)}</b></button>`).join('')}</div>
    <h2>Oyuna girecek</h2>
    <div class="list">${bench.map(p => { const outMP = act.find(x => x.p.id === S.subOut); const v = outMP ? Math.round(CM.slotRating(p, outMP.pos)) : CM.ability(p); return `<button class="li" data-act="subin" data-p="${p.id}" ${S.subOut && s.subs < 3 ? '' : 'disabled style="opacity:.5"'}>${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))}</div><span class="ab ${abCls(v)}">${v}</span></button>`; }).join('') || '<div class="li mut">Yedek kalmadı.</div>'}</div>`);
}

// Haberler (Senin için / Dünya / Transfer)
SCREENS.news = () => {
  const g = G(); S.newsTab = S.newsTab || 'me'; const fl = g.flow || 'den';
  const list = CM.newsOf(S.newsTab);
  return { title: 'Haberler', html: `<div class="chips">${[['me', 'Senin için'], ['world', 'Dünya'], ['tr', 'Transferler']].map(([k, l]) => `<button class="chip ${S.newsTab === k ? 'on' : ''}" data-act="newstab" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="card news">${list.map(n => `<div><span class="tiny mut">${CM.seasonLabel(n.s)} · ${n.w}. hf</span><br>${esc(n.text)}</div>`).join('') || '<span class="mut">Bu bölümde haber yok.</span>'}</div>
    <h2>Haber akışı</h2><div class="card"><div class="chips">${[['sim', 'Basitleştirilmiş'], ['den', 'Dengeli'], ['wide', 'Geniş özet']].map(([k, l]) => `<button class="chip ${fl === k ? 'on' : ''}" data-act="flow" data-k="${k}">${l}</button>`).join('')}</div><p class="tiny mut" style="margin:0">Basitleştirilmiş: yalnız kulübünüz ve transferler. Dengeli: sezonun önemli anları. Geniş: şampiyonluk/düşme yarışları, kulisler ve söylentiler daha sık.</p></div>` };
};
// Kupa kurası töreni
SCREENS.draw = () => {
  const d = CM.drawPending(); if (!d) return { title: 'Kura', html: '<div class="card mut">Bekleyen kura yok.</div>' };
  const n = Math.min(S.drawN || 0, d.ties.length); const me = G().userTeam;
  return { title: 'Kura çekimi', sub: esc(d.cup) + ' · ' + esc(d.round), html: `
    <div class="card small mut">Torbalar karıştırıldı. ${n < d.ties.length ? 'Sıradaki eşleşmeyi çekin ya da tümünü bir kerede açın.' : 'Kura tamamlandı.'}</div>
    <div class="list">${d.ties.slice(0, n).map(([h, a], i) => `<div class="li ${h === me || a === me ? 'me' : ''}" style="cursor:default"><span class="mut" style="width:22px">${i + 1}.</span><div class="grow"><b>${esc(team(h).name)}</b> <span class="mut">–</span> <b>${esc(team(a).name)}</b></div>${h === me || a === me ? '<span class="tag good">Siz</span>' : ''}</div>`).join('')}</div>
    <div class="btns">${n < d.ties.length ? '<button class="btn" data-act="drawnext">Sıradaki eşleşme</button><button class="btn pri" data-act="drawall">Tümünü çek</button>' : '<button class="btn pri block" data-act="drawok">Tamam</button>'}</div>` };
};
// Kulüp sayfası
SCREENS.balance = () => {
  const B = S.bal || {}; const run = G() && G()._bal;
  const sea = B.n || 2;
  if (run) { const p = Math.round((B.p || 0) * 100);
    return { title: 'Denge testi', sub: 'Çalışıyor…', back: false, html: `<div class="card"><h3>${sea} sezon otomatik oynatılıyor</h3>
      <div class="bar" style="height:10px;background:var(--line);border-radius:6px;overflow:hidden"><i style="display:block;height:100%;width:${p}%;background:var(--acc)"></i></div>
      <p class="small mut" id="balp">%${p} · ${esc(B.lbl || '')}</p><p class="tiny mut">Kariyeriniz yedeklendi; test bitince ya da durdurulunca geri yüklenir. Test sırasında kayıt yapılmaz.</p>
      <button class="btn dng block" data-act="balstop">Durdur ve raporla</button></div>` }; }
  const R = B.rep; const pc = (x, d) => (x == null ? '–' : (Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)));
  const KIND = { open: 'Akan oyun', cross: 'Orta (ayak)', header: 'Kafa (orta)', corner: 'Korner', long: 'Uzaktan', farpost: 'Arka direk', pen: 'Penaltı', fk: 'Serbest vuruş', counter: 'Kontra' };
  const rep = R ? `<h2>Rapor <span class="tiny mut">${R.rows.length} sezon · ${R.secs} sn</span></h2>
    <div class="card"><div class="tscroll"><table class="t"><tr><th style="text-align:left">Ölçüt</th><th>Sim</th><th>Gerçek</th><th>Hedef</th><th></th></tr>${R.checks.map(c => `<tr><td style="text-align:left">${esc(c.label)}<div class="tiny mut">${esc(c.src || '')}</div></td><td class="num">${c.v}</td><td class="num mut">${c.real ?? '–'}</td><td class="tiny mut">${c.lo}–${c.hi}</td><td>${c.ok ? '<span class="good">✔</span>' : '<span class="bad">✘</span>'}</td></tr>`).join('')}</table></div>
    <p class="tiny mut">${R.checks.filter(c => c.ok).length}/${R.checks.length} ölçüt hedefte. Gerçek: football-data.co.uk maç verisi, 2021-22 → 2025-26, beş lig (25 lig-sezon). Hedef = gerçek ortalama ± 2·SS/√k (k = simüle edilen lig-sezon sayısı): sim gerçek dağılımdan geliyorsa değer %95 olasılıkla bu banttadır; sezon arttıkça bant daralır. Uzaktan şut ve VAR tek lige (Premier League) dayanır.</p></div>
    <div class="card"><h3>Lig bazında (sim / gerçek)</h3><div class="tscroll"><table class="t"><tr><th style="text-align:left">Lig</th><th>Gol/m</th><th>Ev %</th><th>Ber. %</th><th>Şut/m</th></tr>${Object.values(R.byLg || {}).map(x => `<tr><td style="text-align:left" class="ell">${esc(x.name)}</td><td class="num">${x.sim.gpm} <span class="mut">/ ${x.real.gpm}</span></td><td class="num">${x.sim.home} <span class="mut">/ ${x.real.home}</span></td><td class="num">${x.sim.draw} <span class="mut">/ ${x.real.draw}</span></td><td class="num">${x.sim.spm} <span class="mut">/ ${x.real.spm}</span></td></tr>`).join('')}</table></div></div>
    <div class="card"><h3>Sezonlar</h3><div class="tscroll"><table class="t"><tr><th>Sezon</th><th>Gol/m</th><th>Ev %</th><th>Ber. %</th><th>Kulüp</th><th>Sıra (bek.)</th><th>TE</th></tr>${R.rows.map(r => `<tr><td>${esc(CM.seasonLabel(r.season))}</td><td class="num">${pc(r.gpm, 2)}</td><td class="num">${pc(r.home * 100)}</td><td class="num">${pc(r.draw * 100)}</td><td class="ell" style="max-width:90px">${esc(r.userTeam)}</td><td class="num">${r.userPos} (${r.userExp || '–'})</td><td class="num">${r.teAvg ?? '–'}</td></tr>`).join('')}</table></div>
    <div class="tiny mut">Spearman (beklenen ↔ gerçek sıralama): ${Object.entries(R.rho).map(([k, v]) => k + ' ' + v).join(' · ')}</div>
    <div class="tiny mut">İlk 11 ortalaması (ilk → son sezon): ${Object.entries(R.inflation).filter(([, v]) => v).map(([k, v]) => k + ' ' + v[0] + '→' + v[1]).join(' · ')}</div></div>
    <div class="card"><h3>Şut ve gol türleri</h3><div class="tscroll"><table class="t"><tr><th style="text-align:left">Tür</th><th>Şut</th><th>Gol</th><th>Dönüşüm</th></tr>${Object.keys(Object.assign({}, R.shots, R.goals)).map(k => `<tr><td style="text-align:left">${esc(KIND[k] || k)}</td><td class="num">${R.shots[k] || 0}</td><td class="num">${R.goals[k] || 0}</td><td class="num">${R.shots[k] ? pc((R.goals[k] || 0) / R.shots[k] * 100) + '%' : '–'}</td></tr>`).join('')}</table></div></div>` : '';
  return { title: 'Denge testi', html: `<div class="card"><p class="small mut" style="margin-top:0">Ayrı bir dünyada birkaç sezonu tek tuşla otomatik oynatır; sonuçları son 5 sezonun gerçek lig istatistikleriyle (Premier League, LaLiga, Serie A, Bundesliga, Süper Lig) karşılaştırır: gol, ev sahibi avantajı, beraberlik, şut, isabet, korner, kart, faul, şampiyon puanı, puan dağılımı, sıralama uyumu, uzaktan şut ve VAR. ${G() && G().userTeam ? 'Mevcut kariyeriniz yedeklenir ve test sonunda geri yüklenir.' : ''}</p>
    <div class="chips">${[1, 2, 3].map(n => `<button class="chip ${sea === n ? 'on' : ''}" data-act="balnum" data-n="${n}">${n} sezon</button>`).join('')}</div>
    <p class="tiny mut">Süre tahmini: sezon başına ~15-40 sn (cihaza bağlı).</p>
    <button class="btn pri block" data-act="balrun">Testi başlat</button></div>${rep}
    <details class="card small"><summary><b>Kontrollü deney sonuçları (talimat etkileri)</b></summary><p class="tiny mut">Samsunspor (4-3-3) – Göztepe, 2.500 maç, iç saha/deplasman dönüşümlü. Fark: maç başı puan (xG farkı). Puan farkı ±0,07 içinde gürültüdür; xG farkı daha güvenilirdir.</p>
    <div class="tscroll"><table class="t"><tr><td style="text-align:left">Hoca 18 vs 5</td><td>+0,08 (+0,12)</td></tr><tr><td style="text-align:left">Taktiksel etkinlik 95 vs 25</td><td>+0,23 (+0,15)</td></tr><tr><td style="text-align:left">Arkaya koşu · önde savunma çizgisine</td><td>+0,04 (+0,04)</td></tr><tr><td style="text-align:left">Arkaya koşu · derin bloka</td><td>+0,02 (0,00)</td></tr><tr><td style="text-align:left">Uzaktan sık · derin bloka</td><td>+0,17 (+0,18)</td></tr><tr><td style="text-align:left">Uzaktan sık · normal rakibe</td><td>0,00 (+0,02)</td></tr></table></div>
    <p class="tiny mut">Sık uzaktan şut derin bloka karşı belirgin kazanç sağlar; arkaya koşunun etkisi küçük. Hiçbir talimat her rakibe karşı baskın değil.</p></details>` };
};

SCREENS.club = ({ id }) => {
  const ci = CM.clubInfo(id); if (!ci) return { title: 'Kulüp', html: '' }; const t = ci.t;
  const pl = (arr, f) => arr.map(p => `<button class="li" data-act="player" data-p="${p.id}" style="padding:6px 0">${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))}</div><b>${f(p)}</b></button>`).join('') || '<div class="tiny mut">Veri yok.</div>';
  return { title: esc(t.name), sub: ci.L ? esc(ci.L.name) + (ci.pos ? ' · ' + ci.pos + '. sıra' : '') : 'Alt lig', html: `
    <div class="card"><div class="row">${crest(t, 52)}<div class="grow"><h3>${esc(t.name)}</h3><div class="small mut">${stars(t.rep)} · Teknik direktör: <b>${esc(ci.coach || '—')}</b></div><div class="small mut">Kadro değeri ${M(ci.value)} · Yaş ort. ${ci.avgAge.toFixed(1)} · ${t.formation}</div></div></div></div>
    <h2>Teknik kadro</h2>${staffHTML2(t)}
    <h2>Gol kralları</h2><div class="card">${pl(ci.scorers, p => p.st.goals)}</div>
    <h2>En yüksek performans</h2><div class="card">${pl(ci.perf, p => CM.avgRating(p).toFixed(2))}</div>
    <h2>Son transferler</h2><div class="card">${ci.tr.map(x => `<div class="small" style="margin:3px 0">${x.to === t.id ? '<b class="good">GELEN</b>' : '<b class="bad">GİDEN</b>'} ${esc(x.name)} · ${x.to === t.id ? (x.from && team(x.from) ? esc(team(x.from).name) : 'serbest') : x.to && team(x.to) ? esc(team(x.to).name) : '—'}${x.fee ? ' · ' + M(x.fee) : ''}</div>`).join('') || '<div class="tiny mut">Bu dönem hareket yok.</div>'}</div>
    <h2>Haberler</h2><div class="card news">${ci.news.map(n => `<div><span class="tiny mut">${CM.seasonLabel(n.s)} · ${n.w}. hf</span><br>${esc(n.text)}</div>`).join('') || '<span class="mut">Haber yok.</span>'}</div>` };
};

// Rakip analizi
SCREENS.scout = () => {
  const g = G(); const f = CM.userFixture(); if (!f) return { title: 'Rakip analizi', html: '<div class="card mut">Bu hafta maç yok.</div>' };
  const t = userTeam(); const oid = f.h === t.id ? f.a : f.h; const o = team(oid); const r = CM.scoutReport(oid);
  const cmp = (l, a, b) => `<div class="statrow"><div class="l">${l}</div><div class="v">${a}</div><div class="dbar"><i style="width:${a / (a + b) * 100}%"></i><i style="width:${b / (a + b) * 100}%"></i></div><div class="v">${b}</div></div>`;
  const I = CM.INSTR; const cur = CM.insOf(t);
  const planRows = CM.INSTR_KEYS.map(k => `<div class="li small" style="cursor:default"><span class="grow">${I[k].name}</span><span class="mut">${I[k].opts[cur[k] + 1]}</span><span style="margin:0 6px">→</span><b class="${r.plan[k] !== cur[k] ? 'acc' : ''}">${I[k].opts[r.plan[k] + 1]}</b></div>`).join('');
  return { title: 'Rakip analizi', sub: esc(o.name), html: `
    <div class="card"><div class="row">${crest(o, 44)}<div class="grow"><h3 class="ell" data-act="club" data-t="${o.id}" style="cursor:pointer">${esc(o.name)} ›</h3>${CM.coachName(o) ? `<div class="tiny mut">Teknik direktör: ${esc(CM.coachName(o))}</div>` : ''}<div class="small mut">${r.formation} · ${CM.MENTALITY[r.mentality].name} · Son maçlar: ${r.form.map(x => `<span class="tag ${x === 'G' ? 'good' : x === 'M' ? 'bad' : ''}">${x}</span>`).join(' ') || '-'}</div></div></div>
      <div class="msg small" style="margin:8px 0 0">Beklenen oyun: <b>${esc(r.pred.label)}</b></div></div>
    <div class="card"><div class="row tiny mut" style="justify-content:space-between"><span>${esc(t.short || t.name)}</span><span>${esc(o.short || o.name)}</span></div>${cmp('Savunma', r.sU.def, r.sO.def)}${cmp('Orta saha', r.sU.mid, r.sO.mid)}${cmp('Hücum', r.sU.att, r.sO.att)}${cmp('Kaleci', r.sU.gk, r.sO.gk)}
      <div class="kv" style="margin-top:6px"><div><span>Forvet hızımız</span><b>${r.ourPace.toFixed(1)}</b></div><div><span>Rakip savunma hızı</span><b>${r.theirDefPace.toFixed(1)}</b></div><div><span>Kondisyonumuz</span><b>%${Math.round(r.ourCond)}</b></div><div><span>Rakip kondisyonu</span><b>%${Math.round(r.theirCond)}</b></div></div></div>
    <h2>Kilit oyuncular</h2><div class="list">${r.keys.map(k => `<div class="li" style="cursor:default">${posTag(k.pos)}<div class="grow ell">${esc(k.name)}<div class="tiny mut">Form ${k.form.toFixed(1)}</div></div>${ab(k.r)}</div>`).join('')}</div>
    ${r.out.length ? `<div class="msg small"><b>Eksikler:</b> ${r.out.map(x => esc(x.name) + ' (' + x.why + ')' + (x.key ? ' ★' : '')).join(', ')}</div>` : ''}
    <h2>Öneriler</h2><div class="card small">${r.recs.length ? r.recs.map(x => `<div style="margin-bottom:6px">${x.v ? `<b>${I[x.k].name}: ${I[x.k].opts[x.v + 1]}</b> — ` : ''}${esc(x.why)}</div>`).join('') : '<span class="mut">Belirgin bir avantaj/zaaf yok; mevcut taktiğiniz korunur.</span>'}
      ${r.notes.map(n => `<div class="tiny mut" style="margin-top:4px">• ${esc(n)}</div>`).join('')}</div>
    <h2>Önerilen plan</h2><div class="card"><div class="list">${planRows}<div class="li small" style="cursor:default"><span class="grow">Zihniyet</span><span class="mut">${CM.MENTALITY[t.mentality].name}</span><span style="margin:0 6px">→</span><b>${CM.MENTALITY[r.planMentality].name}</b></div></div>
      <div class="btns" style="margin-top:8px"><button class="btn" data-act="applyplan" data-o="${oid}" data-m="0">Talimatları uygula</button><button class="btn pri" data-act="applyplan" data-o="${oid}" data-m="1">Tümünü uygula</button></div>
      <p class="tiny mut" style="margin:6px 0 0">Öneriler maç motorunun simülasyonlarıyla kalibre edildi; ortalamada küçük ama gerçek bir avantaj sağlar, sonucu garanti etmez.</p></div>
    <h2>Maç planı</h2><div class="card">${matchPlanHTML(t)}</div>` };
};

// Basın toplantısı
SCREENS.press = () => {
  const pc = CM.pressConference(); if (!pc) return { title: 'Basın toplantısı', html: '<div class="card mut">Bu hafta maç yok.</div>' };
  const m = CM.mediaOf(); S.pressMsg = S.pressMsg || {};
  if (S.pressMsg.key !== pc.key) S.pressMsg = { key: pc.key };
  return { title: 'Basın toplantısı', sub: esc(team(pc.opp).name) + ' maçı öncesi', html: `
    <div class="card small"><div class="row"><span class="grow">Medya baskısı</span><b>${CM.mediaLabel(m.pressure)}</b></div>${pressMeter(m.pressure)}<p class="tiny mut" style="margin:6px 0 0">Cevaplarınız takım morali, oyuncular, taraftar ve medya baskısını etkiler. İddialı sözler sonuçla birlikte değerlendirilir.</p></div>
    ${pc.qs.map(q => pressQ(q, pc.ans[q.id], 'pressans', S.pressMsg)).join('')}
    <button class="btn pri block" data-act="back">${pc.done ? 'Toplantıyı bitir' : 'Maç öncesine dön'}</button>` };
};

// 13. Maç sonucu
SCREENS.result = () => {
  const g = G(); const r = g.lastUserMatch; if (!r) return { title: 'Sonuç', html: '' };
  const L = CM.leagueOf(g.userTeam); const wk = r.cup && r.cup.euro ? CM.euroWeekTies(r.week - 1).filter(f => f.cupName === r.cup.name && f.hg != null) : r.cup ? CM.weekTies(r.week - 1) : (L.fixtures[r.week - 1] || []);
  const me = r.h.id === g.userTeam ? r.h : r.a;
  const st = (l, a, b, pct) => `<div class="statrow"><div class="l">${l}</div><div class="v">${a}${pct ? '%' : ''}</div><div class="dbar"><i style="width:${(a + b) ? a / (a + b) * 100 : 50}%"></i><i style="width:${(a + b) ? b / (a + b) * 100 : 50}%"></i></div><div class="v">${b}${pct ? '%' : ''}</div></div>`;
  const hs = r.h.stats, as = r.a.stats;
  const sc = side => r.scorers.filter(x => x.side === side).map(x => `${esc(x.name)} ${x.min}'`).join('<br>');
  const cupOut = c => {
    if (c.g != null) { const es = CM.euroStatus(g.userTeam); return `<b>${esc(es ? es.text.replace(/^Grup \w+ · /, 'Grupta ') : '')}</b>`; }
    if (c.leg === 1) return '<span class="mut">İlk maç · rövanş ' + (c.w + 2) + '. haftada</span>';
    return `<b class="${c.win === g.userTeam ? 'good' : 'bad'}">${c.win === g.userTeam ? (c.round === 'Final' ? 'KUPA BİZİM!' : 'Tur atladık') : 'Elendik'}</b>`;
  };
  const cupLine = r.cup ? `<div class="small" style="text-align:center;margin-top:6px">${r.cup.euro ? '⭐' : '🏆'} ${esc(r.cup.name)} · ${esc(r.cup.round)}${r.cup.agg ? ` · Toplam <b>${r.cup.agg[0]}-${r.cup.agg[1]}</b>` : ''}${r.cup.pen ? ` · Penaltılar <b>${r.cup.pen[0]}-${r.cup.pen[1]}</b>` : ''} · ${cupOut(r.cup)}</div>` : '';
  return { title: 'Maç sonucu', sub: `${r.week}. hafta${r.cup ? ' · ' + esc(r.cup.name) : ''}`, back: false, html: `
    <div class="card"><div class="score"><div class="tm">${crest(team(r.h.id), 46)}<span>${esc(r.h.name)}</span></div><div class="sc">${r.h.goals}-${r.a.goals}</div><div class="tm">${crest(team(r.a.id), 46)}<span>${esc(r.a.name)}</span></div></div>
      ${cupLine}
      <div class="row small" style="align-items:flex-start"><div class="grow">${sc('h')}</div><div class="grow" style="text-align:right">${sc('a')}</div></div>
      ${r.motm ? `<div class="small mut" style="text-align:center">Maçın oyuncusu: <b class="acc">${esc(r.motm.name)}</b> (${r.motm.rating.toFixed(1)})</div>` : ''}</div>
    ${(() => { const m = CM.mediaOf(); if (m.post) return '<h2>🎙 Maç sonu</h2>' + pressQ(m.post, null, 'postans'); return S.postMsg ? `<div class="msg small">🎙 ${esc(S.postMsg)}</div>` : ''; })()}
    ${r.tl ? `<h2>Maçın akışı</h2><div class="card">${momentumSVG(r.tl, r.marks, r.h.id === g.userTeam ? 'h' : 'a')}</div>` : ''}
    ${r.shots && r.shots.length ? `<h2>Şut haritası</h2><div class="card">${shotMapSVG(r)}</div><h2>Gol beklentisi akışı</h2><div class="card">${xgChartSVG(r)}</div>` : ''}
    <div class="card">${st('Topla oynama', hs.possPct, as.possPct, true)}${hs.xg != null ? st('Gol beklentisi (xG)', +hs.xg.toFixed(2), +as.xg.toFixed(2)) : ''}${st('Şut', hs.shots, as.shots)}${st('İsabetli şut', hs.sot, as.sot)}${st('Korner', hs.corners, as.corners)}${hs.att != null ? st('Atak', hs.att, as.att) + st('Top kapma (pres)', hs.rec, as.rec) : ''}${st('Faul', hs.fouls, as.fouls)}${st('Sarı kart', hs.yc, as.yc)}${st('Kırmızı kart', hs.rc, as.rc)}</div>
    ${hs.zL != null ? (() => { const z = me === r.h ? hs : as; const zt = z.zL + z.zC + z.zR || 1; return `<div class="card small"><div class="mut">Atak yönümüz</div><div class="zones"><div style="flex:${z.zL || 0.1}">Sol %${Math.round(z.zL / zt * 100)}</div><div style="flex:${z.zC || 0.1}">Orta %${Math.round(z.zC / zt * 100)}</div><div style="flex:${z.zR || 0.1}">Sağ %${Math.round(z.zR / zt * 100)}</div></div></div>`; })() : ''}
    ${tacImpact(r, r.h.id === g.userTeam ? 'h' : 'a')}
    <h2>Oyuncu puanları</h2>
    <div class="list">${me.players.map(x => `<div class="li" style="cursor:default">${posTag(x.pos)}<div class="grow ell">${esc(x.name)} ${x.start ? '' : '<span class="tag info">Sonradan</span>'} ${x.goals ? '⚽'.repeat(x.goals) : ''}${x.yc ? ' <span class="tag warn">S</span>' : ''}${x.red ? ' <span class="tag bad">K</span>' : ''}${x.inj ? ' <span class="tag bad">Sakat</span>' : ''}</div><b class="num ${x.rating >= 7.5 ? 'good' : x.rating < 6 ? 'bad' : ''}">${x.rating.toFixed(1)}</b></div>`).join('')}</div>
    <h2>${r.cup ? 'Turun diğer sonuçları' : 'Haftanın diğer sonuçları'}</h2>
    <div class="list">${wk.map(f => `<div class="fx ${f.h === g.userTeam || f.a === g.userTeam ? 'me' : ''}"><span class="h">${esc(team(f.h).name)}</span><span class="r">${f.hg}-${f.ag}${f.pen ? '<span class="tiny"> p' + f.pen[0] + '-' + f.pen[1] + '</span>' : ''}</span><span class="a2">${esc(team(f.a).name)}</span></div>`).join('')}</div>
    <button class="btn pri block" data-act="afterresult">${g.week >= CM.SEASON_WEEKS ? 'Sezon sonu' : 'Devam'}</button>` };
};

// 14. Sezon sonu
// Kupalar
SCREENS.cup = () => {
  const g = G(); const tie = f => `<div class="fx ${f.h === g.userTeam || f.a === g.userTeam ? 'me' : ''}"><span class="h">${esc(team(f.h).name)}</span><span class="r">${f.hg != null ? f.hg + '-' + f.ag + (f.pen ? '<span class="tiny"> p' + f.pen[0] + '-' + f.pen[1] + '</span>' : '') : 'v'}</span><span class="a2">${esc(team(f.a).name)}</span></div>`;
  let html = '';
  if (g.superCup) { const t = g.superCup.ties[0]; html += `<h2>${esc(g.superCup.name)}</h2><div class="small mut">1. hafta · Tarafsız saha · Lig şampiyonu - Kupa galibi</div><div class="list">${tie(t)}</div>${g.superCup.winner ? `<div class="msg good small">🏆 ${esc(team(g.superCup.winner).name)}</div>` : ''}`; }
  for (const c of (g.cups || [])) {
    html += `<h2>${esc(c.name)}</h2>${c.winner ? `<div class="msg good small">🏆 Şampiyon: <b>${esc(team(c.winner).name)}</b></div>` : ''}`;
    for (const r of c.rounds.slice().reverse()) if (r.ties.length) html += `<div class="small mut" style="margin:10px 0 4px">${esc(r.name)} · ${r.w + 1}. hafta${r.name === 'Final' ? ' · tarafsız saha' : ''}</div><div class="list">${r.ties.map(tie).join('')}</div>`;
    const next = c.rounds.find(r => !r.ties.length); if (next && !c.winner) html += `<div class="small mut" style="margin-top:8px">Sonraki tur kurası önceki tur bitince çekilir.</div>`;
    if (c.byes.length) html += `<div class="tiny mut" style="margin-top:8px">1. turu oynamadan Son 16'ya kalanlar: ${c.byes.map(id => esc(team(id).short || team(id).name)).join(', ')}</div>`;
  }
  const domestic = html; html = '';
  for (const c of (g.euro || [])) {
    const mine = c.teams.includes(g.userTeam);
    html += `<h2>⭐ ${esc(c.name)}</h2>${c.winner ? `<div class="msg good small">🏆 Şampiyon: <b>${esc(team(c.winner).name)}</b></div>` : ''}`;
    for (const r of c.ko.slice().reverse()) if (r.pairs.length) html += `<div class="small mut" style="margin:10px 0 4px">${esc(r.name)} · ${r.w.map(x => x + 1).join(' / ')}. hafta${r.name === 'Final' ? ' · tarafsız saha' : ''}</div><div class="list">${r.pairs.map(p => p.legs.map(tie).join('')).join('')}</div>`;
    const grpHTML = gr => { const tb = CM.euroGroupTable(gr); return `<div class="card small" style="padding:8px 10px"><div class="row"><b class="grow">Grup ${gr.name}</b><span class="tiny mut">O · AV · P</span></div>${tb.map((x, i) => `<div class="row ${x.id === g.userTeam ? 'acc' : ''}" style="padding:2px 0"><span class="mut" style="width:16px">${i + 1}</span>${crest(team(x.id), 18)}<span class="grow ell">${esc(team(x.id).name)} <span class="tiny mut">${team(x.id).league}</span></span><span class="num">${x.p} · ${x.gf - x.ga >= 0 ? '+' : ''}${x.gf - x.ga} · <b>${x.pts}</b></span></div>`).join('')}</div>`; };
    const ug = c.groups.find(gr => gr.ids.includes(g.userTeam));
    html += (ug ? grpHTML(ug) : '') + c.groups.filter(gr => gr !== ug).map(grpHTML).join('');
    if (mine && ug) { const myT = ug.ties.filter(t => t.h === g.userTeam || t.a === g.userTeam); html += `<div class="small mut" style="margin:8px 0 4px">Grup maçlarımız (${myT.map(t => t.w + 1).join(', ')}. haftalar)</div><div class="list">${myT.map(tie).join('')}</div>`; }
  }
  if ((g.euro || []).length) html += `<div class="tiny mut" style="margin-top:8px">Avrupa maçları hafta içi oynanır (lig maçından önce). İlk 2 gruptan çeyrek finale çıkar; çeyrek ve yarı final iki maç, final tek maç.</div>`;
  html = (g.euro || []).some(c => c.teams.includes(g.userTeam)) ? html + domestic : domestic + html;
  return { title: 'Kupalar', sub: CM.seasonLabel(g.season), html: html || '<div class="card mut">Bu sezon kupa yok.</div>' };
};

function pressMeter(v) { const c = v >= 70 ? 'bad' : v >= 50 ? 'warn' : 'good'; return `<span class="bar" style="display:block;margin-top:3px"><i style="width:${Math.round(v)}%;background:var(--${c})"></i></span>`; }
function mediaCard() {
  const m = CM.mediaOf(); const heads = m.heads.slice(0, 3);
  return `<h2>Medya</h2><div class="card"><div class="row small"><span class="grow">Medya baskısı</span><b class="${m.pressure >= 70 ? 'bad' : m.pressure >= 50 ? 'warn' : 'good'}">${CM.mediaLabel(m.pressure)}</b></div>${pressMeter(m.pressure)}
    <div class="row small" style="margin-top:6px"><span class="grow">Basınla ilişki</span><b class="${confCls(m.rel)}">${Math.round(m.rel)}</b></div>${meter(m.rel)}
    ${heads.length ? `<div class="news" style="margin-top:8px">${heads.map(h => `<div><span class="tiny mut">${esc(h.paper)} · ${h.w + 1}. hf</span><br><b>${esc(h.text)}</b></div>`).join('')}</div>` : '<p class="tiny mut" style="margin:8px 0 0">Maç öncesi basın toplantıları moral, taraftar ve medya baskısını etkiler. Katılmadığınız her maç basınla ilişkiyi zayıflatır.</p>'}</div>`;
}
function pressQ(q, ans, act, msgs) {
  return `<div class="card"><div class="small"><b>${esc(q.q)}</b></div>${ans ? `<div class="msg small" style="margin:8px 0 0">↳ “${esc(q.opts.find(o => o.k === ans).label)}”${msgs && msgs[q.id] ? '<br><span class="mut">' + esc(msgs[q.id]) + '</span>' : ''}</div>`
    : `<div class="list" style="margin-top:8px">${q.opts.map(o => `<button class="li" data-act="${act}" data-q="${q.id || ''}" data-k="${o.k}"><div class="grow"><div>“${esc(o.label)}”</div>${o.hint ? `<div class="tiny mut">${esc(o.hint)}</div>` : ''}</div><span class="mut">›</span></button>`).join('')}</div>`}</div>`;
}
function confCls(v) { return v >= 60 ? 'good' : v >= 35 ? 'warn' : 'bad'; }
function meter(v) { return `<span class="bar" style="display:block;margin-top:3px"><i style="width:${Math.round(v)}%;background:var(--${confCls(v) === 'good' ? 'good' : confCls(v) === 'warn' ? 'warn' : 'bad'})"></i></span>`; }
function finTable(f, title) {
  if (!f) return '';
  const inc = (f.gate || 0) + (f.sponsor || 0) + (f.tv || 0) + (f.euro || 0) + (f.bonus || 0) + (f.prize || 0); const op = inc + (f.upkeep || 0) + (f.wages || 0);
  const r = (l, v, cls) => `<div class="li small" style="cursor:default"><span class="grow">${l}</span><b class="${cls || (v >= 0 ? '' : 'bad')}">${v >= 0 ? '' : '−'}${M(Math.abs(v))}</b></div>`;
  return `<h2>${title}</h2><div class="card"><div class="list">
    ${r('Maç günü geliri' + (f.games ? ' <span class="mut tiny">(ort. ' + Math.round(f.att / f.games).toLocaleString('tr-TR') + ' seyirci)</span>' : ''), f.gate || 0)}${r('Sponsorluk', f.sponsor || 0)}${f.tv ? r('Yayın ve ticari gelir', f.tv) : ''}${f.euro ? r('Avrupa kupaları (UEFA ödülleri)', f.euro) : ''}${f.bonus ? r('Sponsor primleri', f.bonus) : ''}${f.prize ? r('Ödül / yönetim desteği', f.prize) : ''}
    ${f.wages ? r('Maaşlar', f.wages) : ''}${r('Tesis ve stadyum giderleri', f.upkeep || 0)}${inc > 0 && f.wages ? `<div class="li tiny mut" style="cursor:default"><span class="grow">Maaş / gelir oranı</span><b class="${-f.wages / inc > 0.7 ? 'bad' : ''}">%${Math.round(-f.wages / inc * 100)}</b></div>` : ''}${r('<b>Faaliyet sonucu</b>', op, op >= 0 ? 'good' : 'bad')}
    ${f.tIn ? r('Oyuncu satışları', f.tIn) : ''}${f.tOut ? r('Oyuncu alımları (peşin)', f.tOut) : ''}${f.invest ? r('Tesis yatırımları', f.invest) : ''}${f.fine ? r('Para cezaları', f.fine) : ''}</div></div>`;
}
// Bütçe aktarımı
SCREENS.finance = () => {
  const t = userTeam(); const bill = CM.wageBill(t); const free = Math.max(0, t.wageBudget - bill); const R = CM.BUDGET_RATE;
  const amts = [5e3, 1e4, 25e3, 5e4, 1e5, 25e4];
  const up = amts.filter(a => a * R.toWage <= t.transferBudget); const down = amts.filter(a => a <= free);
  const g = G(); const fc = CM.facilitiesOf(t); const sp = t.sponsor; const tk = t.ticket || 'normal';
  const est = CM.gateIncome(t);
  return { title: 'Bütçe', sub: esc(t.name), html: `
    <div class="card"><div class="kv"><div><span>Transfer bütçesi</span><b class="${t.transferBudget < 0 ? 'bad' : ''}">${M(t.transferBudget)}</b></div><div><span>Maaş bütçesi</span><b>${M(t.wageBudget)}/hf</b></div>
      <div><span>Mevcut maaşlar</span><b>${M(bill)}/hf</b></div><div><span>Boş maaş alanı</span><b class="${free > 0 ? 'good' : 'bad'}">${M(free)}/hf</b></div></div>
      ${(() => { const wk = CM.weeklyCashFlow(t); return `<div class="kv" style="margin-top:6px"><div><span>Tahmini haftalık net</span><b class="${wk.net >= 0 ? 'good' : 'bad'}">${wk.net >= 0 ? '+' : '−'}${M(Math.abs(wk.net))}</b></div><div><span>Yayın ve ticari</span><b>${M(CM.tvIncome(t))}/sezon</b></div></div>`; })()}
      <p class="tiny mut" style="margin:8px 0 0">Transfer bütçesi kulübün kasasıdır: maç günü, sponsorluk, yayın gelirleri her hafta eklenir; maaşlar ve tesis giderleri her hafta düşülür. Maaş bütçesi yönetimin izin verdiği üst sınırdır. Kasa eksiye düşerse yönetimin güveni hızla azalır.</p></div>
    <h2>Forma sponsoru</h2>
    ${t.sponsorOffers && !sp ? `<div class="list">${t.sponsorOffers.map((o, i) => `<div class="card"><div class="row"><div class="grow"><b>${esc(o.name)}</b><div class="small mut">${o.desc}</div></div><b>${M(o.base)}<span class="tiny mut">/sezon</span></b></div>
        ${o.winBonus ? `<div class="small" style="margin-top:4px">Galibiyet primi ${M(o.winBonus)} · Hedef primi ${M(o.targetBonus)}</div>` : ''}<button class="btn block ${i === 0 ? 'pri' : ''}" style="margin-top:8px" data-act="sponsor" data-i="${i}">Anlaş${o.years > 1 ? ' (' + o.years + ' sezon)' : ''}</button></div>`).join('')}</div>`
      : sp ? `<div class="card"><div class="row"><div class="grow"><b>${esc(sp.name)}</b><div class="small mut">${sp.years > 1 ? CM.seasonLabel(sp.until) + ' sonuna kadar' : 'Bu sezon'}</div></div><b>${M(sp.base)}<span class="tiny mut">/sezon</span></b></div>${sp.winBonus ? `<div class="small">Galibiyet primi ${M(sp.winBonus)} · Hedef primi ${M(sp.targetBonus)}</div>` : ''}</div>` : '<div class="card mut small">Sponsor yok.</div>'}
    <h2>Bilet fiyatı</h2>
    <div class="card"><div class="chips">${Object.entries(CM.TICKET).map(([k, v]) => `<button class="chip ${k === tk ? 'on' : ''}" data-act="ticket" data-k="${k}">${v.name}</button>`).join('')}</div>
      <div class="kv" style="margin-top:8px"><div><span>Bilet</span><b>${M(CM.ticketPrice(t))}</b></div><div><span>Kapasite</span><b>${fc.cap.toLocaleString('tr-TR')}</b></div><div><span>Tahmini doluluk</span><b>%${Math.round(CM.attendanceRate(t) * 100)}</b></div><div><span>Maç başı gelir</span><b>${M(est.money)}</b></div></div>
      <p class="tiny mut" style="margin:6px 0 0">Yüksek fiyat maç başı geliri artırabilir ama doluluğu ve taraftar memnuniyetini düşürür; memnuniyet de sponsor tekliflerini ve yönetimin güvenini etkiler.</p></div>
    ${finTable(g.fin && g.fin.season === g.season ? g.fin : null, 'Bu sezon')}
    ${finTable(g.fin && g.fin.season !== g.season ? g.fin : g.finPrev, 'Geçen sezon')}
    <div class="card small"><div class="row"><span class="grow">Tesis giderleri (sezonluk)</span><b class="bad">−${M(CM.upkeepSeason(t))}</b></div></div>
    ${(() => { const pay = (G().payables || []).filter(x => x.from === t.id || x.to === t.id); if (!pay.length) return ''; const sum = pay.reduce((a, x) => a + (x.to === t.id ? x.amount : -x.amount), 0);
      return `<h2>Taksitler</h2><div class="card"><div class="list">${pay.map(x => `<div class="li small" style="cursor:default"><div class="grow">${esc(x.name)} · ${x.to === t.id ? esc(team(x.from).name) + "'dan alacak" : esc(team(x.to).name) + "'a borç"}<div class="tiny mut">${CM.seasonLabel(x.due)} sezon başında</div></div><b class="${x.to === t.id ? 'good' : 'bad'}">${x.to === t.id ? '+' : '−'}${M(x.amount)}</b></div>`).join('')}</div><div class="small" style="margin-top:6px">Net: <b class="${sum >= 0 ? 'good' : 'bad'}">${M(sum)}</b></div></div>`; })()}
    <h2>Transfer → Maaş</h2>
    <div class="card"><p class="small mut" style="margin-top:0">Maaş sınırını haftalık €1 yükseltmek için yönetim kasadan €${R.toWage} ayırır. Maaşların kendisi de her hafta kasadan ödenir; sınır kalıcıdır.</p>
      <div class="chips" style="flex-wrap:wrap;overflow:visible">${up.map(a => `<button class="chip" data-act="budget" data-w="${a}">+${M(a)}/hf <span class="mut">(${M(a * R.toWage)})</span></button>`).join('') || '<span class="mut small">Transfer bütçesi yetersiz.</span>'}</div></div>
    <h2>Maaş → Transfer</h2>
    <div class="card"><p class="small mut" style="margin-top:0">Yalnızca kullanılmayan maaş alanı aktarılabilir. Haftalık her €1 için transfer bütçesine €${R.toTransfer} eklenir.</p>
      <div class="chips" style="flex-wrap:wrap;overflow:visible">${down.map(a => `<button class="chip" data-act="budget" data-w="${-a}">−${M(a)}/hf <span class="mut">(+${M(a * R.toTransfer)})</span></button>`).join('') || '<span class="mut small">Boş maaş alanı yok.</span>'}</div></div>` };
};

// Yönetim
// Teknik kadro kartı (gerçek veri: Wikipedia, Aralık 2026)
function staffHTML2(t) {
  const num = (G().prefs || {}).staffNum !== false; const L = CM.staffList(t);
  return `<div class="card"><div class="row"><span class="grow small mut">Personel nitelikleri</span><span class="seg"><button class="${num ? 'on' : ''}" data-act="staffnum" data-v="1">Sayı</button><button class="${num ? '' : 'on'}" data-act="staffnum" data-v="0">Kelime</button></span></div>
    <div class="list">${L.map(x => `<div class="li" style="cursor:default;flex-wrap:wrap"><div class="grow"><b>${x.label}</b><div class="small">${x.names.length ? x.names.map(esc).join(', ') : '<span class="mut">Kulüp personeli (isim verisi yok)</span>'}</div><div class="tiny mut">${x.eff}${x.wage ? ' · ' + M(x.wage) + '/hf' : ''}</div></div>${x.r != null ? `<b class="${x.r >= 14 ? 'good' : x.r >= 10 ? 'acc' : 'bad'}">${num ? x.r + '/20' : CM.staffWord(x.r)}</b>` : '<span class="tag">Siz</span>'}${x.k !== 'c' && t.id === G().userTeam ? `<button class="btn sm" data-act="staffmkt" data-k="${x.k}" style="margin-left:8px">Değiştir</button>` : ''}</div>`).join('')}</div>
    ${CM.staffOf(t).prev && t.id === G().userTeam ? `<p class="tiny mut" style="margin:6px 0 0">Önceki teknik direktör: ${esc(CM.staffOf(t).prev)}</p>` : ''}<p class="tiny mut" style="margin:6px 0 0">Gerçek isimler Wikipedia (Aralık 2026); puanlar oyun tahminidir. Piyasadaki adaylar kurgusaldır.</p></div>`;
}
function staffMarketModal(k) {
  const num = (G().prefs || {}).staffNum !== false; const t = userTeam(); const cur = CM.staffR(t)[k]; const lbl = CM.STAFF_ALL.find(x => x[0] === k)[1];
  openModal(`<div class="hd"><h3 class="grow">${lbl} adayları</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
    <p class="small mut" style="margin:0 0 8px">Mevcut: ${num ? cur + '/20' : CM.staffWord(cur)} · ${CM.STAFF_EFFECT[k]}. Eski personele 8 haftalık maaş tazminatı ödenir.</p>
    <div class="list">${CM.staffMarket(k).map((c, i) => `<div class="li" style="cursor:default"><div class="grow"><b>${esc(c.name)}</b> <span class="tiny mut">${CM.NAT_TR[c.nat] || ''}</span><div class="small mut">${M(c.wage)}/hf</div></div><b class="${c.r > cur ? 'good' : c.r < cur ? 'bad' : ''}" style="margin-right:8px">${num ? c.r + '/20' : CM.staffWord(c.r)}</b><button class="btn sm pri" data-act="hirestaff" data-k="${k}" data-i="${i}">İşe al</button></div>`).join('') || '<div class="li mut">Şu an aday yok; birkaç hafta sonra tekrar bakın.</div>'}</div>`);
}
SCREENS.board = () => {
  const g = G(); const t = userTeam(); const b = CM.board(); const c = b.cmp || {}; const L = CM.leagueOf(t.id);
  const pos = CM.sortedTable(L).findIndex(r => r.id === t.id) + 1; const conf = b.conf == null ? 60 : b.conf;
  const part = (l, v) => `<div><span>${l}</span><b class="${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '+' : ''}${Math.round(v)}</b></div>`;
  return { title: 'Yönetim', sub: esc(t.name), html: `
    <div class="card"><div class="row"><div class="grow"><div class="small mut">Yönetimin güveni</div><div class="big ${confCls(conf)}">${Math.round(conf)}</div></div><div style="text-align:right"><div class="small mut">Hedef</div><b>${b.target}</b><div class="small">en kötü ${b.pos}. · şu an ${pos}.</div></div></div>${meter(conf)}
      <p class="small mut" style="margin:8px 0 0">${conf >= 75 ? 'Yönetim size tam güveniyor. Sezon sonunda güven primi (ek bütçe) verilecek.' : conf >= 50 ? 'Yönetim çalışmalarınızdan memnun.' : conf >= 25 ? 'Yönetim gidişattan tedirgin.' : '<b class="bad">Yönetim sabrını yitirmek üzere: sezon sonunda güven 25 altında kalırsa görevinize son verilir.</b>'}</p></div>
    <h2>Bu sezon güvene etkiler</h2>
    <div class="card"><div class="kv">${part('Sonuçlar ve hedef', c.res || 0)}${part('Finansal yönetim', c.fin || 0)}${part('Taraftar', c.fan || 0)}${part('Kupalar', c.cup || 0)}${c.med ? part('Medya', c.med) : ''}</div>
      <p class="tiny mut" style="margin:8px 0 0">8. haftadan itibaren hedefin önündeyseniz güven her hafta artar, gerisindeyseniz sıra farkına göre azalır. Bütçeyi eksiye düşürmek ve maaş bütçesini aşmak güveni düşürür. Sezon sonunda hedefi tutturmak +15, tutturamamak −12 ile −30 arası etki eder.</p></div>
    ${(b.log || []).length ? `<div class="card news">${b.log.map(x => `<div><span class="tiny mut">${CM.seasonLabel(x.s)} · ${x.w}. hf</span> <b class="${x.v >= 0 ? 'good' : 'bad'}">${x.v >= 0 ? '+' : ''}${x.v}</b> ${esc(x.why)}</div>`).join('')}</div>` : ''}
    <h2>Teknik kadro</h2>${staffHTML2(t)}
    <h2>Menajer kimliği</h2><div class="card"><div class="chips">${Object.entries(CM.PHILO).map(([k, x]) => `<button class="chip ${CM.philoOf() === k ? 'on' : ''}" data-act="philo" data-k="${k}">${x.name}</button>`).join('')}</div><p class="small mut" style="margin:0">${CM.PHILO[CM.philoOf()].desc} Sezonda bir kez değiştirilebilir.</p></div>
    <h2>Talepler</h2>
    <div class="card"><div class="row"><div class="grow"><b>Ek transfer bütçesi</b><div class="small mut">Sezonda bir kez. Güven en az 65 olmalı; onaylanırsa güven −6, reddedilirse −3.</div></div></div>
      <button class="btn block ${conf >= 65 ? 'pri' : ''}" style="margin-top:8px" data-act="boardreq" data-k="budget" ${b.reqS === g.season ? 'disabled' : ''}>${b.reqS === g.season ? 'Bu sezon istendi' : 'Talep et (~' + M(CM.finBase(t) * 0.1) + ')'}</button></div>
    <div class="card"><div class="row"><div class="grow"><b>Stadyum genişletme</b><div class="small mut">Yönetim onayı gerekir (güven ≥ 55). Tesisler ekranından.</div></div></div><button class="btn block" style="margin-top:8px" data-act="go" data-s="youth">Tesislere git</button></div>` };
};
// Altyapı yatırımı
SCREENS.youth = () => {
  const g = G(); const t = userTeam(); const ac = CM.academyOf(t); const o = CM.academyOutlook(t);
  const bar = lv => `<span class="lv">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</span>`;
  const item = (kind, name, desc) => { const c = CM.academyCost(t, kind); return `<div class="card"><div class="row"><div class="grow"><h3 style="margin:0">${name}</h3><div class="small mut">${desc}</div></div>${bar(ac[kind])}</div>
    ${c == null ? '<div class="small good" style="margin-top:8px">En üst seviye.</div>' : `<button class="btn block ${c <= t.transferBudget ? 'pri' : ''}" data-act="academy" data-k="${kind}" ${c > t.transferBudget ? 'disabled' : ''}>${ac[kind] + 1}. seviyeye yükselt · ${M(c)}</button>`}</div>`; };
  const yth = t.players.map(id => g.players[id]).filter(p => p.yth === t.id).sort((a, b) => b.pot - a.pot);
  const fc = CM.facilitiesOf(t); const tc = CM.trainFacilityCost(t), sc = CM.stadiumCost(t); const conf = CM.board().conf == null ? 60 : CM.board().conf;
  const facCards = `<div class="card"><div class="row"><div class="grow"><h3 style="margin:0">Antrenman tesisleri</h3><div class="small mut">23 yaş altı gelişim hızı ve sakatlık süreleri (gelişim ×${CM.trainFacEffect(t).dev.toFixed(2)}, sakatlık ×${CM.trainFacEffect(t).injLen.toFixed(2)}).</div></div>${bar(fc.train)}</div>
      ${tc == null ? '<div class="small good" style="margin-top:8px">En üst seviye.</div>' : `<button class="btn block ${tc <= t.transferBudget ? 'pri' : ''}" data-act="facility" data-k="train" ${tc > t.transferBudget ? 'disabled' : ''}>${fc.train + 1}. seviyeye yükselt · ${M(tc)}</button>`}</div>
    <div class="card"><div class="row"><div class="grow"><h3 style="margin:0">Stadyum</h3><div class="small mut">${fc.cap.toLocaleString('tr-TR')} koltuk · doluluk %${Math.round(CM.attendanceRate(t) * 100)}. Genişletme +%10 kapasite; yönetim onayı (güven ≥ 55) gerekir.</div></div></div>
      ${sc == null ? '' : `<button class="btn block" data-act="facility" data-k="stadium" ${sc > t.transferBudget || conf < 55 ? 'disabled' : ''}>+${(Math.round(fc.cap * 0.1 / 500) * 500).toLocaleString('tr-TR')} koltuk · ${M(sc)}${conf < 55 ? ' · onay yok' : ''}</button>`}</div>
    <div class="card small"><div class="row"><span class="grow">Tüm tesislerin sezonluk gideri</span><b class="bad">−${M(CM.upkeepSeason(t))}</b></div><div class="tiny mut">Her seviye bakım giderini artırır; gider her hafta bütçeden düşer.</div></div>`;
  return { title: 'Tesisler', sub: esc(t.name), html: `${facCards}<h2>Altyapı</h2>
    <div class="card"><div class="kv"><div><span>Transfer bütçesi</span><b>${M(t.transferBudget)}</b></div><div><span>Sezon sonu çıkacak genç</span><b>${o.perYear[0]}-${o.perYear[1]}</b></div>
      <div><span>Büyük yetenek şansı</span><b>%${o.starChance} / genç</b></div><div><span>Genç gelişim hızı</span><b class="${o.growth >= 0 ? 'good' : 'bad'}">${o.growth >= 0 ? '+' : ''}${o.growth}%</b></div></div>
      <p class="small mut" style="margin:8px 0 0">Altyapıdan oyuncular her sezon sonunda A takıma katılır. Yatırım bedeli transfer bütçesinden tek seferde düşülür.</p></div>
    ${item('fac', 'Altyapı tesisleri', 'Gençlerin başlangıç kalitesi ve potansiyeli; 21 yaş altı gelişim hızı.')}
    ${item('scout', 'Gençlik scout ağı', 'Her yıl çıkan genç sayısı ve büyük yetenek bulma şansı.')}
    <h2>Altyapıdan yetişenler</h2>
    <div class="list">${yth.map(p => `<button class="li" data-act="player" data-p="${p.id}">${posTag(p.pos)}<div class="grow"><b>${esc(CM.pname(p))}</b><div class="small mut">${p.age} yaş · Potansiyel ${p.pot}</div></div>${ab(CM.ability(p))}</button>`).join('') || '<div class="card mut small">Henüz altyapıdan çıkan oyuncu yok. İlk grup sezon sonunda gelir.</div>'}</div>` };
};

SCREENS.seasonend = () => {
  const g = G(); const s = g.lastSummary; if (!s) return { title: 'Sezon sonu', html: '' };
  const u = s.user; const sacked = u.sacked !== undefined ? u.sacked : u.relegated;
  const line = (ic, txt) => `<span>${ic}</span><span>${txt}</span>`;
  return { title: 'Sezon sonu', sub: s.season, back: false, html: `
    <div class="card" style="border-color:${u.champion ? 'var(--acc)' : sacked ? 'var(--bad)' : 'var(--line)'}"><div class="row">${crest(team(u.team), 52)}<div class="grow"><div class="big ${u.champion ? 'acc' : sacked ? 'bad' : ''}">${u.pos}.</div><div class="small">${esc(u.teamName)}</div></div></div>
      <p style="margin:0">${u.champion ? '<b class="acc">ŞAMPİYON!</b> Taraftarlar sokaklarda, yönetim yeni sezon için bütçeyi artırdı.' :  sacked ? (u.reason === 'confidence' ? '<b class="bad">Görevinize son verildi.</b> Yönetimin güveni ' + u.conf + "'e düştü." : u.reason === 'target' ? '<b class="bad">Görevinize son verildi.</b> Hedef (' + esc(u.target) + ', en kötü ' + u.targetPos + '. sıra) üst üste ' + CM.BOARD_MAX_MISS + ' sezon tutmadı.' : '<b class="bad">Küme düştünüz.</b> Yönetim yollarınızı ayırdı.') + ' Kariyerinize devam etmek için aşağıdan yeni bir kulüp seçin.'
        : 'Sezonu ' + u.pos + '. sırada tamamladınız. Hedef: ' + esc(u.target || '') + (u.targetPos ? ' (en kötü ' + u.targetPos + '.)' : '') + (u.met === false ? ' — <b class="bad">hedef tutmadı.</b> Yönetim gelecek sezon için son uyarısını yaptı.' : u.met ? ' — <b class="good">hedef tuttu.</b>' : '')}</p></div>
    ${(s.euro || []).length ? `<div class="card"><h2>Avrupa</h2><div class="honour">${s.euro.map(c => line('⭐', esc(c.name) + ': <b>' + esc(team(c.winner).name) + '</b> <span class="mut small">(' + esc(team(c.runnerUp).name) + ')</span>')).join('')}</div></div>` : ''}
    ${s.leagues.map(l => `<div class="card"><h2>${esc(l.name)}</h2><div class="honour">
      ${line('🏆', '<b>' + esc(team(l.champion).name) + '</b> <span class="mut small">' + l.table[0].pts + ' puan</span>')}
      ${line('🥈', esc(team(l.second).name))}${line('🥉', esc(team(l.third).name))}
      ${l.id === 'TUR' ? (s.cups || []).map(c => line('🏆', esc(c.name) + ': <b>' + esc(team(c.winner).name) + '</b> <span class="mut small">(' + esc(team(c.runnerUp).name) + ')</span>')).join('') : ''}
      ${line('⬇', '<span class="bad">' + l.relegated.map(id => esc(team(id).name)).join(', ') + '</span>')}
      ${l.promoted ? line('⬆', '<span class="good">' + l.promoted.map(id => esc(team(id).name)).join(', ') + '</span>') : ''}
      ${line('⚽', 'Gol kralı: <b>' + esc(l.topScorer.name) + '</b> <span class="mut small">(' + esc(l.topScorer.team) + ', ' + l.topScorer.goals + ' gol)</span>')}
      ${line('★', 'Sezonun oyuncusu: <b>' + esc(l.bestPlayer.name) + '</b> <span class="mut small">(' + esc(l.bestPlayer.team) + ', ort. ' + l.bestPlayer.rating + ')</span>')}</div></div>`).join('')}
    ${sacked ? `<h2>İş teklifleri</h2><div class="list">${CM.jobOffers().map(t => `<button class="li ${S.job === t.id ? 'me' : ''}" data-act="job" data-t="${t.id}">${crest(t, 30)}<div class="grow"><div class="ell"><b>${esc(t.name)}</b></div><div class="small mut">${esc(CM.leagueOf(t.id).name)} · ${stars(t.rep)}</div></div>${ab(CM.teamAvgAbility(t, 11))}</button>`).join('')}</div>` : ''}
    <button class="btn pri block" data-act="newseason" ${sacked && !S.job ? 'disabled' : ''}>Yeni sezona başla (${CM.seasonLabel(g.season + 1)})</button>` };
};

// Kariyer yükle
SCREENS.load = () => {
  const m = meta();
  const slot = k => { const x = m[k]; return `<div class="card"><div class="row"><div class="grow"><b>${k === 'auto' ? 'Otomatik kayıt' : 'Yuva ' + k.slice(-1)}</b><div class="small mut">${x ? `${esc(x.manager)} · ${esc(x.team)} · ${esc(x.season)} · ${x.week}. hafta<br>${esc(x.date)}` : 'Boş'}</div></div></div>
    <div class="btns">${G() && G().userTeam && k !== 'auto' ? `<button class="btn" data-act="saveslot" data-k="${k}">Buraya kaydet</button>` : ''}${x ? `<button class="btn pri" data-act="loadslot" data-k="${k}">Yükle</button>` : ''}${x && k !== 'auto' ? `<button class="btn dng" data-act="delslot" data-k="${k}">Sil</button>` : ''}</div></div>`; };
  return { title: 'Kayıtlar', html: ['auto', 'slot1', 'slot2', 'slot3'].map(slot).join('') + '<p class="tiny mut">Kayıtlar bu tarayıcının yerel depolamasında tutulur. Her hafta sonunda otomatik kayıt alınır.</p>' };
};

// ============================================================ AKSİYONLAR
function balLoop() {
  if (!G() || !G()._bal) return;
  const t0 = Date.now(); let r = { done: false };
  while (!S.bal.stop && Date.now() - t0 < 45) { r = CM.balanceStep(); if (r.done) break; S.bal.p = r.progress; }
  if (r.done || S.bal.stop) { const hadCareer = !!G()._bal.backup; S.bal.rep = CM.balanceEnd(); S.bal.stop = false; S.bal.p = 0;
    void hadCareer; S.screen = 'balance'; render(); return; }
  S.bal.lbl = CM.seasonLabel(G().season) + ' · ' + (G().week + 1) + '. hafta';
  if (S.screen === 'balance') { const b = document.querySelector('#view .bar i'); const t = document.getElementById('balp'); if (b) b.style.width = Math.round(S.bal.p * 100) + '%'; if (t) t.textContent = '%' + Math.round(S.bal.p * 100) + ' · ' + S.bal.lbl; }
  setTimeout(balLoop, 0);
}
const ACT = {
  balnum: d => { S.bal = Object.assign(S.bal || {}, { n: +d.n }); render(); },
  balrun: () => { S.bal = { n: (S.bal && S.bal.n) || 2, p: 0 }; if (G() && G().userTeam && !G()._bal) autosave();
    CM.balanceStart({ seasons: S.bal.n, seed: (Date.now() % 1e6) + 1 }); render(); balLoop(); },
  balstop: () => { S.bal.stop = true; },
  setmove: d => { CM.setMove(+d.i, d.k || null); autosave(); slotPicker(+d.i); render(); },
  advment: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; S.match.setTactics(k, null, d.m); toast('Zihniyet değişti.'); drawLive(true); },
  touch: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; if (CM.applyTouch(S.match, k, d.k)) toast('Taktiksel dokunuş uygulandı.'); drawLive(true); },
  staffnum: d => { const g = G(); g.prefs = g.prefs || {}; g.prefs.staffNum = d.v === '1'; autosave(); render(); },
  staffmkt: d => staffMarketModal(d.k),
  hirestaff: d => { const r = CM.hireStaff(d.k, +d.i); toast(r.msg); if (r.ok) { closeModal(); autosave(); render(); } },
  philo: d => { const r = CM.setPhilo(d.k); if (!r.ok && r.msg) toast(r.msg); autosave(); render(); },
  newstab: d => { S.newsTab = d.k; render(); },
  flow: d => { CM.setFlow(d.k); autosave(); render(); },
  drawnext: () => { S.drawN = (S.drawN || 0) + 1; render(); },
  drawall: () => { S.drawN = 99; render(); },
  drawok: () => { CM.drawDone(); S.drawN = 0; autosave(); go('hub'); },
  club: d => { closeModal(); go('club', { id: d.t }); },
  tgo: d => { S.tTab = d.k; go('transfer'); },
  applyplan: d => { const r = CM.applyScoutPlan(d.o, d.m === '1'); toast(r.msg); autosave(); render(); },
  mplan: d => { CM.setMatchPlan(d.k, +d.v); autosave(); render(); },
  pressans: d => { const r = CM.pressAnswer(d.q, d.k); if (r.ok) { S.pressMsg[d.q] = r.msg; autosave(); } else toast(r.msg); render(); },
  postans: d => { const r = CM.postAnswer(d.k); S.postMsg = r.msg; autosave(); render(); },
  back, close: closeModal,
  go: d => go(d.s),
  tab: d => { S.stack = []; S.screen = d.k; S.params = {}; render(); window.scrollTo(0, 0); },
  continue: () => { if (loadFrom('auto')) { S.lg = null; afterLoad(); } },
  create: () => {
    const name = ($('#mgr').value || '').trim() || 'Menajer'; store.set('lastname', name);
    $('#view').innerHTML = '<div class="card">Dünya oluşturuluyor…</div>';
    setTimeout(() => { CM.newGame(name); S.lg = null; go('select', {}, { reset: true }); }, 30);
  },
  lg: d => { S.lg = d.l; render(); },
  pickteam: d => {
    const t = team(d.t); const ps = t.players.map(id => G().players[id]).sort((a, b) => CM.ability(b) - CM.ability(a)).slice(0, 5);
    openModal(`<div class="hd">${crest(t, 48)}<div class="grow"><h3>${esc(t.name)}</h3><div class="small mut">${esc(CM.leagueOf(t.id).name)} · ${stars(t.rep)}</div></div><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
      <div class="kv"><div><span>Transfer bütçesi</span><b>${M(t.transferBudget)}</b></div><div><span>Maaş bütçesi</span><b>${M(t.wageBudget)}/hf</b></div><div><span>Kadro</span><b>${t.players.length} oyuncu</b></div><div><span>Diziliş</span><b>${t.formation}</b></div><div><span>Yönetim hedefi</span><b>${CM.boardTarget(t)}</b></div><div><span>İlk 11 ortalaması</span><b>${Math.round(CM.teamAvgAbility(t, 11))}</b></div></div>
      <h2>Yıldızlar</h2><div class="list">${ps.map(p => `<div class="li" style="cursor:default">${posTag(p.pos)}<div class="grow ell">${esc(CM.pname(p))} <span class="tiny mut">${p.age}</span></div>${ab(CM.ability(p))}</div>`).join('')}</div>
      <button class="btn pri block" data-act="confirmteam" data-t="${t.id}">Bu kulübü çalıştır</button>`);
  },
  confirmteam: d => { closeModal(); CM.setUserTeam(d.t); CM.autoSelect(team(d.t), true); autosave(); S.lg = null; go('hub', {}, { reset: true }); },
  menu: () => openModal(`<div class="hd"><h3 class="grow">Menü</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div>
      <button class="btn block" data-act="savequick">Hızlı kaydet (yuva 1)</button><button class="btn block" data-act="mgo" data-s="load">Kayıtlar</button><button class="btn block" data-act="mgo" data-s="fixtures">Fikstür</button><button class="btn block" data-act="mgo" data-s="balance">Denge testi</button><button class="btn dng block" data-act="mainmenu">Ana menüye dön</button>`),
  mgo: d => { closeModal(); go(d.s); },
  savequick: () => { saveTo('slot1'); closeModal(); },
  mainmenu: () => { closeModal(); autosave(); stopTimer(); S.match = null; go('menu', {}, { reset: true, force: true }); },
  packexp: async () => { const j = JSON.stringify(CM.exportPack('Kariyer dışa aktarımı'));
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null; // artifact görüntüleyicide indirme yeteneği
    if (dl) { try { const r = await dl.save({ filename: 'cmtr-paket.json', data: j }); toast(r.status === 'saved' ? 'Paket kaydedildi.' : 'Paket gönderildi.'); } catch (e) { toast(e && e.code === 'declined' ? 'İndirme iptal edildi.' : 'İndirme kullanılamıyor.'); } return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([j], { type: 'application/json' })); a.download = 'cmtr-paket.json'; document.body.appendChild(a); a.click(); a.remove(); toast('Paket indirildi.'); },
  packimp: () => { const f = $('#packfile').files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { let r; try { r = CM.applyPack(JSON.parse(rd.result)); } catch (e) { r = { ok: false, msg: 'JSON okunamadı.' }; } $('#packmsg').innerHTML = `<span class="${r.ok ? 'good' : 'bad'}">${esc(r.msg)}</span>`; if (r.ok) { autosave(); render(); } }; rd.readAsText(f); },
  pnote: d => { CM.setNote(+d.p, ($('#pnote') || {}).value); toast('Not kaydedildi.'); autosave(); },
  surgery: d => { const r = CM.surgery(+d.p); toast(r.msg); if (r.ok) autosave(); render(); },
  cmpset: d => { S.cmpA = +d.p; toast('Karşılaştırma için ikinci oyuncuyu aç.'); render(); },
  cmpgo: d => { const a = S.cmpA; go('compare', { a, b: +d.p }); },
  cmpclear: () => { S.cmpA = null; back(); },
  player: d => go('player', { id: +d.p }),
  sortsq: d => { S.sortSquad = d.k; render(); },
  form: d => { const t = userTeam(); t.formation = d.f; t.roles = {}; CM.autoSelect(t, true); render(); },
  instr: d => { CM.setInstr(d.k, +d.v); render(); },
  setrole: d => { CM.setRole(+d.i, d.k); slotPicker(+d.i); render(); },
  linstr: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; S.match.setTactics(k, null, null, { [d.k]: +d.v }); liveSubModal(); drawLive(true); },
  ment: d => { userTeam().mentality = d.m; render(); },
  wob: d => { CM.setWob(d.k || null); render(); },
  lwob: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; CM.setWob(d.k || null); S.match.setTactics(k, null, null, null, d.k || null); liveSubModal(); drawLive(false); },
  slot: d => slotPicker(+d.i),
  setslot: d => {
    const t = userTeam(); const i = +d.i, pid = +d.p; const prev = t.lineup.indexOf(pid);
    if (prev >= 0 && prev !== i) t.lineup[prev] = t.lineup[i]; // yer değiştir
    t.bench = t.bench.filter(x => x !== pid);
    const old = t.lineup[i]; t.lineup[i] = pid;
    if (prev < 0 && old && !t.bench.includes(old) && t.bench.length < 5 && G().players[old] && CM.available(G().players[old])) t.bench.push(old);
    closeModal(); render();
  },
  benchrm: d => { const t = userTeam(); t.bench = t.bench.filter(x => x !== +d.p); render(); },
  benchadd: () => benchPicker(),
  benchpick: d => { const t = userTeam(); if (t.bench.length < 5) t.bench.push(+d.p); closeModal(); render(); },
  autosel: () => { CM.autoSelect(userTeam(), true); toast('Kadro yardımcı antrenör tarafından seçildi.'); render(); },
  ttab: d => { S.tTab = d.k; render(); },
  fapply: () => { readFilters(); render(); },
  freset: () => { S.filters = defaultFilters(); render(); },
  bid: d => go('offer', { id: +d.p }),
  sponsor: d => { const r = CM.chooseSponsor(+d.i); toast(r.msg); autosave(); render(); },
  ticket: d => { CM.setTicket(d.k); render(); },
  facility: d => { const r = CM.upgradeFacility(d.k); toast(r.msg); autosave(); render(); },
  boardreq: d => { const r = CM.boardRequest(d.k); toast(r.msg); autosave(); render(); },
  ofswap: d => { S.of.swap = d.v ? +d.v : null; closeModal(); render(); },
  swappick: () => { const u = userTeam(); const s = team(G().players[S.of.pid].team);
    const ps = u.players.map(id => G().players[id]).filter(q => !q.loan && !q.pre).sort((a, b) => CM.swapWorth(s, b) - CM.swapWorth(s, a));
    openModal(`<div class="hd"><h3 class="grow">Takas oyuncusu</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div><div class="small mut">${esc(s.name)} için tahmini değer (mevki ihtiyacına göre)</div>
      <div class="list" style="max-height:60vh;overflow:auto">${ps.map(q => `<button class="li" data-act="ofswap" data-v="${q.id}">${posTag(q.pos)}<div class="grow"><b>${esc(CM.pname(q))}</b><div class="tiny mut">${q.age} yaş · değer ${M(CM.valueOf(q))}${CM.willingToJoin(q, s) ? '' : ' · <span class="bad">gitmek istemez</span>'}</div></div><b class="small">${M(CM.swapWorth(s, q))}</b></button>`).join('')}</div>`); },
  short: d => { const on = CM.toggleShortlist(+d.p); toast(on ? 'Takip listesine eklendi.' : 'Takip listesinden çıkarıldı.'); autosave(); render(); },
  ofmode: d => { S.of.mode = d.k; S.of.msg = ''; render(); },
  ofstep: d => { S.of.fee = Math.max(0, S.of.fee + (+d.d) * stepAmt(S.of.fee)); render(); },
  ofset: d => { S.of.fee = +d.v; render(); },
  ofplan: d => { S.of.plan = d.k; render(); },
  ofsell: d => { S.of.sellOn = +d.v; render(); },
  ofaddon: d => { S.of.addonPct = +d.v; render(); },
  ofsend: () => {
    const O = S.of; O.lastBid = O.fee; const r = CM.bidForPlayer(O.pid, O.fee, { plan: O.plan, sellOn: O.sellOn, addon: Math.round(O.fee * O.addonPct), swap: O.swap });
    O.msg = res(r);
    autosave(); render(); if (r.status === 'accepted') contractModal(O.pid, null, null, res(r));
  },
  ofcounter: d => { S.of.fee = +d.v; ACT.ofsend(); },
  ofacceptc: () => { const O = S.of; const r = CM.acceptSellerCounter(O.pid); O.msg = res(r); if (r.status === 'accepted') O.fee = r.fee; autosave(); render(); if (r.status === 'accepted') contractModal(O.pid, null, null, res(r)); },
  ofclause: () => { const r = CM.payClause(S.of.pid); S.of.msg = res(r); render(); if (r.status === 'accepted') contractModal(S.of.pid, null, null, res(r)); },
  lfstep: d => { S.of.lfee = Math.max(0, S.of.lfee + (+d.d) * stepAmt(Math.max(S.of.lfee, 1e5))); render(); },
  lshare: d => { S.of.share = +d.v; render(); },
  lopt: d => { S.of.optMult = +d.v; render(); },
  lsend: () => {
    const O = S.of; const p = G().players[O.pid]; const r = CM.loanIn(O.pid, { fee: O.lfee, share: O.share, option: O.optMult ? Math.round(CM.valueOf(p) * O.optMult) : 0 });
    if (r.status === 'signed') { S.of = null; toast(r.msg); autosave(); go('player', { id: p.id }, { replace: true }); return; }
    if (r.status === 'counter' && r.fee != null) O.lfee = r.fee;
    O.msg = res(r) + (r.status === 'counter' && r.fee != null ? '<div class="tiny mut">İstenen bedel forma yazıldı; tekrar gönderebilirsiniz.</div>' : ''); render();
  },
  option: d => { const r = CM.exerciseOption(+d.p); toast(r.msg); autosave(); render(); },
  loanlist: d => { CM.loanListToggle(+d.p); const p = G().players[+d.p]; toast(p.loanListed ? 'Kiralık listesine kondu; transfer döneminde teklif gelebilir.' : 'Kiralık listesinden çıkarıldı.'); render(); },
  ctbonus: d => { S.ct.terms.bonus = +d.v; contractModal(S.ct.pid, S.ct.wage, S.ct.years); },
  ctclause: d => { S.ct.terms.clause = +d.v; contractModal(S.ct.pid, S.ct.wage, S.ct.years); },
  ctrole: d => { S.ct.terms.role = d.v || null; contractModal(S.ct.pid, S.ct.wage, S.ct.years); },
  contract: d => contractModal(+d.p),
  renew: d => contractModal(+d.p),
  wstep: d => { const c = S.ct; c.wage = Math.max(100, c.wage + (+d.d) * (c.wage >= 50000 ? 2500 : c.wage >= 10000 ? 1000 : c.wage >= 2000 ? 250 : 50)); $('#wv').textContent = M(c.wage); },
  yset: d => { S.ct.years = +d.y; document.querySelectorAll('[data-act="yset"]').forEach(b => b.classList.toggle('on', b.dataset.y === d.y)); },
  ctsend: () => {
    const c = S.ct; const r = CM.offerContract(c.pid, c.wage, c.years, c.terms);
    if (r.status === 'signed') { closeModal(); toast(r.msg); S.ct = null; S.of = null; autosave(); if (S.screen === 'offer') go('player', { id: c.pid }, { replace: true }); else render(); return; }
    let extra = res(r);
    if (r.status === 'counter') extra += `<button class="btn block" data-act="ctaccept" data-w="${r.wage}" data-y="${r.years}">Talebi kabul et (${M(r.wage)} · ${r.years} yıl)</button>`;
    contractModal(c.pid, c.wage, c.years, extra);
  },
  ctaccept: d => { S.ct.wage = +d.w; S.ct.years = +d.y; ACT.ctsend(); },
  list: d => { const p = G().players[+d.p]; p.listed = !p.listed; if (p.listed) p.loanListed = false; toast(p.listed ? 'Oyuncu satış listesine kondu.' : 'Oyuncu satış listesinden çıkarıldı.'); render(); },
  release: d => openModal(`<div class="hd"><h3 class="grow">Serbest bırak</h3><button class="iconbtn" data-act="close" aria-label="Kapat">✕</button></div><p>${esc(CM.pname(G().players[+d.p]))} ile sözleşme feshedilecek. Tazminat transfer bütçesinden ödenir: <b>${M(CM.releaseCost(G().players[+d.p]))}</b>.</p><div class="btns"><button class="btn" data-act="close">Vazgeç</button><button class="btn dng" data-act="release2" data-p="${d.p}">Onayla</button></div>`),
  release2: d => { const r = CM.releasePlayer(+d.p); closeModal(); toast(r.msg); if (r.status === 'released') back(); else render(); },
  offer: d => { const r = CM.sellToOffer(+d.id, d.y === '1'); S.co = null; toast(r.msg); autosave(); render(); },
  coopen: d => { const o = G().inbox.find(m => m.id === +d.id); if (!o) return; S.co = { id: o.id, ask: CM.roundMoney(o.fee * 1.2) }; render(); },
  coclose: () => { S.co = null; render(); },
  coset: d => { if (S.co) S.co.ask = +d.v; render(); },
  costep: d => { if (!S.co) return; const st = S.co.ask >= 1e7 ? 5e5 : S.co.ask >= 1e6 ? 1e5 : 1e4; S.co.ask = Math.max(st, S.co.ask + st * (+d.d)); render(); },
  cosend: () => { if (!S.co) return; const r = CM.counterOffer(S.co.id, S.co.ask); toast(r.msg); if (r.status !== 'error') S.co = null; autosave(); render(); },
  lgfx: d => { S.lg = d.l; render(); },
  fxmode: d => { S.params = { mode: d.m }; S.fxWeek = Math.min(CM.SEASON_WEEKS - 1, G().week); render(); },
  fxw: d => { S.fxWeek = Math.max(0, Math.min(CM.SEASON_WEEKS - 1, S.fxWeek + (+d.d))); render(); },
  lgtab: d => { S.lg = d.l; render(); },
  ttabl: d => { S.tableTab = d.k; render(); },
  talk: d => { const r = CM.talkTo(+d.p, d.k); toast(r.msg); autosave(); render(); },
  training: d => { CM.setTraining(d.k); autosave(); render(); toast('Antrenman: ' + CM.TRAINING[d.k].name); },
  budget: d => { const r = CM.budgetTransfer(+d.w); toast(r.msg); if (r.ok) { autosave(); render(); } },
  academy: d => { const r = CM.upgradeAcademy(d.k); toast(r.msg); if (r.ok) { autosave(); render(); } },
  vacgo: d => { const r = CM.vacation(+d.w); S.vacRep = r; autosave(); S.fxWeek = null; if (r.ended) { CM.endSeason(); autosave(); S.job = null; go('seasonend', {}, { reset: true }); } else { go('vacation', {}, { replace: true }); toast('Tatil bitti.'); } },
  scoutord: d => { const r = CM.orderScout(+d.p, +d.lv); toast(r.msg); autosave(); render(); },
  skipweek: () => {
    const w0 = G().week; CM.playWeek(null); autosave(); S.fxWeek = null;
    if (G().week >= CM.SEASON_WEEKS) { CM.endSeason(); autosave(); S.job = null; go('seasonend', {}, { reset: true }); }
    else { go('hub', {}, { reset: true }); toast(w0 < CM.PRESEASON ? 'Hazırlık haftası tamamlandı.' : 'Hafta geçildi.'); }
  },
  quick: () => {
    const t = userTeam(); if (CM.validateLineup(t).length) CM.autoSelect(t, true);
    const m = CM.prepareUserMatch(); m.opts.userAutoSubs = true; m.runToEnd(); finishWeek(m);
  },
  kickoff: () => {
    const t = userTeam(); if (CM.validateLineup(t).length) { toast('Önce kadro sorunlarını düzeltin.'); return; }
    S.match = CM.prepareUserMatch(); S.match.opts.userAutoSubs = !!G().autoSubs; S.paused = false; drawLive.n = 0; S.subOut = null;
    go('live', {}, { replace: true });
  },
  speed: d => { S.speed = +d.x; document.querySelectorAll('[data-act="speed"]').forEach(b => b.classList.toggle('on', b.dataset.x === d.x)); if (!S.paused) startTimer(); },
  pause: () => { S.paused = !S.paused; $('#pbtn').textContent = S.paused ? 'Devam' : 'Duraklat'; if (S.paused) stopTimer(); else startTimer(); },
  sfxtoggle: () => { store.set('sfx', $('#sfxon').checked ? '1' : '0'); if ($('#sfxon').checked) sfx.play('whistle'); },
  autosubs: () => { const v = $('#autosubs').checked; G().autoSubs = v; if (S.match) S.match.opts.userAutoSubs = v; },
  lsub: () => { if (S.match && !S.match.done) liveSubModal(); },
  lform: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; S.match.setTactics(k, d.f, null); liveSubModal(); drawLive(false); },
  lment: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; S.match.setTactics(k, null, d.m); liveSubModal(); drawLive(false); },
  subout: d => { S.subOut = +d.p; liveSubModal(); },
  subin: d => { const k = S.match.h.team.id === G().userTeam ? 'h' : 'a'; if (S.match.userSub(k, S.subOut, +d.p)) { S.subOut = null; toast('Değişiklik yapıldı.'); } liveSubModal(); drawLive(false); },
  skip: () => { stopTimer(); S.match.runToEnd(); drawLive(false); },
  fulltime: () => { const m = S.match; S.match = null; finishWeek(m); },
  afterresult: () => { if (G().week >= CM.SEASON_WEEKS) { if (G().phase !== 'summary') CM.endSeason(); autosave(); S.job = null; go('seasonend', {}, { reset: true }); } else go('hub', {}, { reset: true }); },
  ltab: d => { S.ltab = d.k; document.querySelectorAll('.ltabs .chip').forEach(c => c.classList.toggle('on', c.dataset.k === d.k)); const v = $('#view'); if (v) v.dataset.ltab = d.k; drawLive(true); },
  msgs: () => go('alerts'),
  cont: () => { const g = G(); if (S.screen === 'live') return toast('Maç devam ediyor.'); if (g.phase === 'seasonEnd' || g.phase === 'summary') return ACT.seasonend(); if (CM.userFixture()) return go('prematch'); ACT.skipweek(); },
  seasonend: () => { if (G().phase !== 'summary') CM.endSeason(); autosave(); S.job = null; go('seasonend', {}, { reset: true }); },
  job: d => { S.job = d.t; render(); },
  newseason: () => {
    const s = G().lastSummary; const out = s.user.sacked !== undefined ? s.user.sacked : s.user.relegated; const newT = out ? S.job : null;
    if (out && !newT) { toast('Önce yeni kulübünüzü seçin.'); return; }
    $('#view').innerHTML = '<div class="card">Yeni sezon hazırlanıyor…</div>';
    setTimeout(() => { CM.startNewSeason(newT); S.job = null; S.lg = null; S.fxWeek = null; autosave(); go('hub', {}, { reset: true }); toast(CM.seasonLabel(G().season) + ' sezonu başladı!'); }, 30);
  },
  saveslot: d => { saveTo(d.k); render(); },
  loadslot: d => { if (loadFrom(d.k)) afterLoad(); },
  delslot: d => { store.del(d.k); const m = meta(); delete m[d.k]; store.set('meta', JSON.stringify(m)); render(); },
};
function afterLoad() {
  S.lg = null; S.fxWeek = null; S.filters = null; S.match = null;
  const g = G();
  if (!g.userTeam) go('select', {}, { reset: true });
  else if (g.phase === 'summary') go('seasonend', {}, { reset: true });
  else go('hub', {}, { reset: true });
  toast('Kariyer yüklendi.');
}
function finishWeek(m) {
  stopTimer();
  S.postMsg = null;
  CM.playWeek(m);
  autosave(); S.fxWeek = null;
  go('result', {}, { reset: true, force: true });
}

// ------------------------------------------------------------ olaylar
document.addEventListener('change', e => { if (e.target.id === 'packfile') ACT.packimp(); });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.tagName === 'INPUT') { if (ACT[el.dataset.act]) ACT[el.dataset.act](el.dataset); return; }
  const a = ACT[el.dataset.act]; if (!a) return;
  e.preventDefault(); a(el.dataset);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); if (e.key === 'Enter' && e.target.matches('[data-f]')) ACT.fapply(); });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
window.addEventListener('pagehide', () => { if (G() && G().userTeam && !S.match) autosave(); });

window.SM = { S, go, ACT, render };
render();
})();
