/* Champions Manager TR 26-27 — oyun çekirdeği (DOM bağımsız) */
(function (root) {
'use strict';
const CM = {};
let G = null;          // aktif oyun durumu
let _seed = 12345;

// ---------------------------------------------------------------- RNG
function rnd() {
  let s = G ? G.rng : _seed;
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  if (G) G.rng = s; else _seed = s;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const rf = (a, b) => a + rnd() * (b - a);
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.577; // ~N(0,1)
function wpick(items, wf) {
  let tot = 0; const w = items.map(i => { const x = Math.max(0, wf(i)); tot += x; return x; });
  if (tot <= 0) return items[0];
  let r = rnd() * tot;
  for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------------------------------------------------------------- SABİTLER
const POS = ['GK', 'DR', 'DC', 'DL', 'DM', 'MR', 'MC', 'ML', 'AMR', 'AMC', 'AML', 'ST'];
const POS_TR = { GK: 'KL', DR: 'SĞB', DC: 'STP', DL: 'SLB', DM: 'DOS', MR: 'SĞO', MC: 'MO', ML: 'SLO', AMR: 'SĞK', AMC: 'OOS', AML: 'SLK', ST: 'FV' };
const POS_GROUP = { GK: 'K', DR: 'D', DC: 'D', DL: 'D', DM: 'O', MR: 'O', MC: 'O', ML: 'O', AMR: 'F', AMC: 'F', AML: 'F', ST: 'F' };
const ATTRS = {
  technical: ['finishing', 'passing', 'dribbling', 'crossing', 'tackling', 'heading', 'technique'],
  physical: ['pace', 'stamina', 'strength', 'agility'],
  mental: ['positioning', 'vision', 'composure', 'workrate', 'decisions'],
  goalkeeping: ['handling', 'reflexes', 'oneOnOne'],
};
const ALL_ATTRS = [].concat(ATTRS.technical, ATTRS.physical, ATTRS.mental, ATTRS.goalkeeping);
const ATTR_TR = {
  finishing: 'Bitiricilik', passing: 'Pas', dribbling: 'Top sürme', crossing: 'Orta', tackling: 'Top kapma', heading: 'Kafa', technique: 'Teknik',
  pace: 'Hız', stamina: 'Dayanıklılık', strength: 'Güç', agility: 'Çeviklik',
  positioning: 'Pozisyon alma', vision: 'Vizyon', composure: 'Soğukkanlılık', workrate: 'Çalışkanlık', decisions: 'Karar verme',
  handling: 'Elle kontrol', reflexes: 'Refleks', oneOnOne: 'Birebir',
};
const ROLE_W = {
  GK: { handling: 3, reflexes: 3, oneOnOne: 2, positioning: 2, agility: 1.5, composure: 1, decisions: 1 },
  DC: { tackling: 3, heading: 2.5, positioning: 3, strength: 2, pace: 1, composure: 1, decisions: 1.5 },
  DR: { tackling: 2.5, pace: 2.5, crossing: 1.5, positioning: 2, stamina: 1.5, passing: 1, workrate: 1 },
  DM: { tackling: 2.5, positioning: 2.5, passing: 2, stamina: 1.5, workrate: 1.5, decisions: 1.5, strength: 1 },
  MC: { passing: 3, vision: 2, technique: 1.5, stamina: 1.5, decisions: 2, workrate: 1, tackling: 1 },
  MR: { crossing: 2.5, pace: 2, dribbling: 2, stamina: 1.5, passing: 1.5, workrate: 1, technique: 1 },
  AMC: { passing: 2, vision: 2.5, technique: 2, dribbling: 2, finishing: 1.5, composure: 1.5, decisions: 1 },
  AMR: { dribbling: 2.5, pace: 2.5, crossing: 2, technique: 1.5, finishing: 1.5, agility: 1 },
  ST: { finishing: 3, composure: 2, heading: 1.5, pace: 1.5, dribbling: 1, strength: 1, positioning: 1.5 },
};
ROLE_W.DL = ROLE_W.DR; ROLE_W.ML = ROLE_W.MR; ROLE_W.AML = ROLE_W.AMR;

// Pozisyon uyumu (doğal pozisyon -> oynatılan pozisyon)
const FAM = {
  DC: { DM: .85, DR: .75, DL: .75 },
  DR: { DL: .85, DC: .8, MR: .85, AMR: .7, DM: .7 },
  DL: { DR: .85, DC: .8, ML: .85, AML: .7, DM: .7 },
  DM: { MC: .9, DC: .82, DR: .7, DL: .7 },
  MC: { DM: .9, AMC: .88, MR: .78, ML: .78 },
  MR: { ML: .85, AMR: .9, DR: .75, MC: .78 },
  ML: { MR: .85, AML: .9, DL: .75, MC: .78 },
  AMR: { MR: .9, AML: .85, ST: .78, AMC: .82 },
  AML: { ML: .9, AMR: .85, ST: .78, AMC: .82 },
  AMC: { MC: .88, ST: .82, AMR: .82, AML: .82 },
  ST: { AMC: .82, AMR: .78, AML: .78 },
};
function familiarity(nat, slot) {
  if (nat === slot) return 1;
  if (nat === 'GK' || slot === 'GK') return 0.25;
  return (FAM[nat] && FAM[nat][slot]) || 0.6;
}

// Pozisyon katkıları: savunma, orta saha, hücum
const CONTRIB = {
  GK: [0, 0, 0], DR: [.85, .15, .15], DL: [.85, .15, .15], DC: [1, .05, .05], DM: [.5, .8, .1],
  MR: [.25, .65, .4], ML: [.25, .65, .4], MC: [.2, 1, .3], AMC: [.05, .6, .7],
  AMR: [.05, .4, .8], AML: [.05, .4, .8], ST: [0, .15, 1],
};
const FORMATIONS = {
  '4-4-2': { slots: ['GK', 'DR', 'DC', 'DC', 'DL', 'MR', 'MC', 'MC', 'ML', 'ST', 'ST'], mod: { att: 1, mid: 1, def: 1 }, width: 1.1, flankWeak: 1.0,
    desc: 'Dengeli. Kanatlardan orta ve iki forvetle ceza sahası varlığı güçlü; merkezde sayıca az kalabilir.' },
  '4-3-3': { slots: ['GK', 'DR', 'DC', 'DC', 'DL', 'DM', 'MC', 'MC', 'AMR', 'AML', 'ST'], mod: { att: 1.06, mid: 1, def: .96 }, width: 1.12, flankWeak: 1.04,
    desc: 'Hücum ağırlıklı. Kanat forvetleriyle çok pozisyon üretir; bek arkası boşluk bırakır.' },
  '3-5-2': { slots: ['GK', 'DC', 'DC', 'DC', 'MR', 'DM', 'MC', 'MC', 'ML', 'ST', 'ST'], mod: { att: 1, mid: 1.06, def: .96 }, width: 1.0, flankWeak: 1.1,
    desc: 'Orta saha hakimiyeti. Topa sahip olma yüksek; üçlü savunma kanat ataklarına açık.' },
  '4-2-3-1': { slots: ['GK', 'DR', 'DC', 'DC', 'DL', 'DM', 'DM', 'AMR', 'AMC', 'AML', 'ST'], mod: { att: .98, mid: 1.03, def: 1.03 }, width: 1.02, flankWeak: 1.0,
    desc: 'Modern ve dengeli. Çift ön libero savunmayı korur; tek forvet gol yükünü taşır.' },
  '5-3-2': { slots: ['GK', 'DR', 'DC', 'DC', 'DC', 'DL', 'MC', 'MC', 'MC', 'ST', 'ST'], mod: { att: .93, mid: .97, def: 1.08 }, width: .9, flankWeak: .95,
    desc: 'Savunma bloğu. Gol yemek zor; topa daha az sahip olur, hücumda sayıca az kalır.' },
};
const FORMATION_KEYS = Object.keys(FORMATIONS);
// Topsuz diziliş (WIBWOB): rakip atak yaparken oyuncuların savunma fazındaki mevkisi. Bedelleri: yer değiştiren oyuncular %15 fazla yorulur,
// geçiş cezası (yer değiştiren başına hücum gücünde -%2, en çok -%10) ve oyuncunun karar/pozisyon alma becerisine bağlı disiplin kaybı; taktik karmaşıklığı artar.
const WOB = {
  comp: { name: 'Kompakt blok', map: { AMR: 'MR', AML: 'ML', AMC: 'MC' }, mid: 0.99, att: 0.99, q: 1, desc: 'Kanat ve on numara orta saha hattına iner; ortada sayı üstünlüğü, geçişte yorgunluk.' },
  back5: { name: "5'li blok", map: { AMR: 'MR', AML: 'ML', AMC: 'MC', DM: 'DC' }, mid: 0.97, att: 0.98, q: 0.9, desc: 'Ön libero stoper hattına iner, hücum hattı orta sahaya çekilir; savunma çok sağlam, kontra gücü düşer.' },
  press: { name: 'Yüksek baskı', map: { DM: 'MC', MR: 'AMR', ML: 'AML' }, mid: 1.03, att: 1.04, q: 1.6, desc: 'Orta saha ve kanatlar öne çıkar; top kazanımı artar, arkada boşluk ve yorgunluk.' },
};
const outPos = (slot, w) => (w && WOB[w] && WOB[w].map[slot]) || slot;
const MENTALITY = {
  def: { name: 'Savunma', att: .9, mid: .98, def: 1.08 },
  bal: { name: 'Dengeli', att: 1, mid: 1, def: 1 },
  att: { name: 'Hücum', att: 1.1, mid: 1.02, def: .92 },
};
const REF = (() => { const r = [0, 0, 0]; FORMATIONS['4-4-2'].slots.forEach(s => CONTRIB[s].forEach((v, i) => r[i] += v)); return r; })();

// ---------------------------------------------------------------- İSİM HAVUZLARI
// Gerçek veri: src/data/*.js dosyaları globalThis.REAL_DATA dizisine lig ekler (düzenlenebilir).
const REAL_DATA = (() => {
  if (typeof module !== 'undefined' && module.exports && typeof require === 'function' && !globalThis.REAL_DATA) {
    for (const f of ['ENG', 'ESP', 'ITA', 'GER', 'TUR', 'STAFF']) require('./data/' + f + '.js');
  }
  return globalThis.REAL_DATA || [];
})();
// Teknik kadrolar (src/data/STAFF.js): c teknik direktör, a yardımcı, g kaleci ant., f kondisyoner, n analist
const REAL_STAFF = globalThis.REAL_STAFF || {};
const STAFF_ROLES = [['a', 'Yardımcı antrenör'], ['g', 'Kaleci antrenörü'], ['f', 'Kondisyoner'], ['n', 'Analist']];
function staffOf(t) {
  if (!t.staff) { const r = REAL_STAFF[t.name]; t.staff = r ? JSON.parse(JSON.stringify(r)) : { c: null }; }
  return t.staff;
}
function coachName(t) { const s = staffOf(t); return t.id === G.userTeam ? G.manager : s.c; }
// Kullanıcı kulübü devralınca eski teknik direktör ayrılır; kulüp değiştirirse eski kulübüne yeni kulübün eski hocası geçer
function takeOverCoach(newId, oldId) {
  const nt = G.teams[newId]; const ns = staffOf(nt); const prev = ns.c;
  if (oldId && G.teams[oldId]) { const os = staffOf(G.teams[oldId]); os.c = prev || null; if (prev) pushNews(prev + ', ' + G.teams[oldId].name + ' teknik direktörlüğüne getirildi.'); }
  if (prev) pushNews(prev + ' ' + nt.name + ' teknik direktörlüğünden ayrıldı; görevi ' + G.manager + ' devraldı.');
  ns.c = null; ns.prev = prev || ns.prev || null;
}
const LEAGUES = REAL_DATA.map(d => ({ id: d.id, name: d.name, country: d.country, nat: d.nat, strength: d.strength, money: d.money || 1, repBase: d.repBase }));
const START_SEASON = 2026;
const PRESEASON = 2;     // 0-1. haftalar: hazırlık dönemi (lig maçı yok; 0. hafta Süper Kupa)
const SEASON_WEEKS = 41; // 2 hazırlık + 38/34 lig haftası + kupa / milli ara haftaları
const NAMES = {
  ENG: [['James', 'Oliver', 'Harry', 'Jack', 'George', 'Thomas', 'William', 'Daniel', 'Callum', 'Ryan', 'Lewis', 'Jordan', 'Connor', 'Luke', 'Adam', 'Joe', 'Ben', 'Sam', 'Nathan', 'Kieran', 'Jamie', 'Mark', 'Lee', 'Aaron', 'Danny', 'Scott', 'Matt', 'Owen', 'Josh', 'Reece'],
    ['Ashworth', 'Bradley', 'Carter', 'Doyle', 'Ellison', 'Fletcher', 'Granger', 'Hartley', 'Ingram', 'Jennings', 'Kerr', 'Lambert', 'Marsh', 'Newell', 'Osborne', 'Parkes', 'Quinn', 'Rowley', 'Shaw', 'Thornton', 'Underwood', 'Vaughan', 'Whitfield', 'Yates', 'Barlow', 'Collins', 'Dawson', 'Hughes', 'Mitchell', 'Pearce', 'Holt', 'Gibbs', 'Royle', 'Stokes', 'Turner']],
  ESP: [['Alejandro', 'Sergio', 'Pablo', 'Javier', 'Carlos', 'Diego', 'Álvaro', 'Raúl', 'Iker', 'Adrián', 'Marcos', 'Rubén', 'Jorge', 'Hugo', 'Daniel', 'Fernando', 'Miguel', 'Andrés', 'Íñigo', 'Víctor', 'Gonzalo', 'Luis', 'Mario', 'Óscar', 'Unai'],
    ['García', 'Martínez', 'López', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Serrano', 'Molina', 'Ortega', 'Delgado', 'Castro', 'Rubio', 'Medina', 'Iglesias', 'Cortés', 'Garrido', 'Herrera', 'Marín', 'Peña', 'Vidal', 'Soler', 'Fuentes', 'Arroyo', 'Bravo', 'Lozano']],
  ITA: [['Alessandro', 'Marco', 'Luca', 'Matteo', 'Giuseppe', 'Francesco', 'Andrea', 'Davide', 'Simone', 'Federico', 'Lorenzo', 'Riccardo', 'Stefano', 'Paolo', 'Fabio', 'Daniele', 'Gianluca', 'Emanuele', 'Nicola', 'Roberto', 'Claudio', 'Salvatore', 'Antonio', 'Pietro', 'Filippo'],
    ['Rossi', 'Bianchi', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa', 'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Ferrara', 'Galli', 'Martini', 'Leone', 'Longo', 'Gentile', 'Vitale']],
  GER: [['Lukas', 'Jonas', 'Leon', 'Felix', 'Maximilian', 'Tim', 'Jan', 'Niklas', 'Florian', 'Tobias', 'Sebastian', 'Kevin', 'Dennis', 'Marco', 'Stefan', 'Christian', 'Matthias', 'Julian', 'Moritz', 'Philipp', 'Benedikt', 'Fabian', 'Dominik', 'Kai', 'Sven'],
    ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hartmann', 'Lange', 'Werner', 'Krause', 'Lehmann', 'Köhler', 'Maier', 'Herrmann', 'König', 'Walter']],
  TUR: [['Emre', 'Burak', 'Mehmet', 'Ahmet', 'Mustafa', 'Can', 'Oğuz', 'Serkan', 'Hakan', 'Volkan', 'Kerem', 'Arda', 'Ozan', 'Tolga', 'Murat', 'Gökhan', 'Selçuk', 'Onur', 'Cenk', 'Barış', 'Umut', 'Yusuf', 'Eren', 'Kaan', 'Furkan', 'Sinan', 'Tuncay', 'Uğur', 'Berk', 'Alper'],
    ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Korkmaz', 'Erdem', 'Aksoy', 'Güneş', 'Tekin', 'Bulut', 'Ünal', 'Karaca', 'Uysal']],
  FOR: [['Rodrigo', 'Thiago', 'Felipe', 'Lucas', 'Mateus', 'Kofi', 'Moussa', 'Ibrahima', 'Sekou', 'Yaw', 'Nikola', 'Marko', 'Luka', 'Ivan', 'Dusan', 'Pieter', 'Joris', 'Lars', 'Mikkel', 'Andrei', 'Bogdan', 'Tomasz', 'Jakub', 'Sami', 'Juan', 'Facundo', 'Nicolás'],
    ['Silva', 'Souza', 'Oliveira', 'Pereira', 'Mensah', 'Diallo', 'Traoré', 'Koné', 'Asante', 'Petrović', 'Jovanović', 'Horvat', 'Novak', 'De Vries', 'Janssen', 'Andersen', 'Nielsen', 'Popescu', 'Ionescu', 'Kowalski', 'Nowak', 'Virtanen', 'Fernández', 'Acosta', 'Benítez', 'Sosa']],
};
const NAT_TR = { GNB: 'Gine-Bissau', UAE: 'BAE', JOR: 'Ürdün', LBR: 'Liberya', CUW: 'Curaçao', AZE: 'Azerbaycan', MAD: 'Madagaskar', SYR: 'Suriye', COM: 'Komorlar', ENG: 'İngiltere', ESP: 'İspanya', ITA: 'İtalya', GER: 'Almanya', TUR: 'Türkiye', FOR: 'Yabancı',
  ALB: 'Arnavutluk', ALG: 'Cezayir', ANG: 'Angola', ARG: 'Arjantin', ARM: 'Ermenistan', AUS: 'Avustralya', AUT: 'Avusturya', BEL: 'Belçika', BEN: 'Benin', BFA: 'Burkina Faso',
  BIH: 'Bosna-Hersek', BRA: 'Brezilya', BUL: 'Bulgaristan', CAN: 'Kanada', CHA: 'Çad', CHI: 'Şili', CIV: 'Fildişi Sahili', CMR: 'Kamerun', COD: 'DR Kongo', CGO: 'Kongo',
  COL: 'Kolombiya', CPV: 'Yeşil Burun', CRO: 'Hırvatistan', CTA: 'Orta Afrika', CZE: 'Çekya', DEN: 'Danimarka', DOM: 'Dominik C.', ECU: 'Ekvador', EGY: 'Mısır', EQG: 'Ekvator Ginesi',
  FIN: 'Finlandiya', FRA: 'Fransa', GAB: 'Gabon', GAM: 'Gambiya', GEO: 'Gürcistan', GHA: 'Gana', GRE: 'Yunanistan', GUI: 'Gine', HON: 'Honduras', HUN: 'Macaristan',
  IDN: 'Endonezya', IRL: 'İrlanda', ISL: 'İzlanda', ISR: 'İsrail', JAM: 'Jamaika', JPN: 'Japonya', KOR: 'G. Kore', KOS: 'Kosova', LBY: 'Libya', LTU: 'Litvanya',
  MAR: 'Fas', MEX: 'Meksika', MKD: 'K. Makedonya', MLI: 'Mali', MNE: 'Karadağ', MOZ: 'Mozambik', NED: 'Hollanda', NGA: 'Nijerya', NIR: 'K. İrlanda', NOR: 'Norveç',
  NZL: 'Yeni Zelanda', PAN: 'Panama', PAR: 'Paraguay', POL: 'Polonya', POR: 'Portekiz', ROU: 'Romanya', RUS: 'Rusya', SCO: 'İskoçya', SEN: 'Senegal', SRB: 'Sırbistan',
  SUI: 'İsviçre', SUR: 'Surinam', SVK: 'Slovakya', SVN: 'Slovenya', SWE: 'İsveç', TAN: 'Tanzanya', TOG: 'Togo', TUN: 'Tunus', UKR: 'Ukrayna', URU: 'Uruguay',
  USA: 'ABD', UZB: 'Özbekistan', VEN: 'Venezuela', WAL: 'Galler', ZAM: 'Zambiya', ZIM: 'Zimbabve' };
const COLORS = ['#c8102e', '#1d4ed8', '#f5c518', '#0f7b3f', '#ffffff', '#111111', '#7c2d92', '#ea580c', '#0ea5e9', '#7f1d1d', '#94a3b8', '#065f46'];

// ---------------------------------------------------------------- OYUNCU
function posRating(p, pos) {
  const w = ROLE_W[pos]; let s = 0, t = 0;
  for (const k in w) { s += p.a[k] * w[k]; t += w[k]; }
  return Math.round(s / t * 5);
}
function slotRating(p, slot) { return posRating(p, slot) * familiarity(p.pos, slot); }
function ability(p) { return posRating(p, p.pos); }

function genAttrs(pos, target) {
  const base = target / 5; const a = {}; const w = ROLE_W[pos];
  for (const k of ALL_ATTRS) {
    let v;
    if (ATTRS.goalkeeping.includes(k)) v = pos === 'GK' ? base + gauss() * 1.4 : rf(1, 4);
    else if (w[k]) v = base + 0.6 + gauss() * 1.5;
    else v = base - (pos === 'GK' ? 5 : 2.5) + gauss() * 2.2;
    a[k] = v;
  }
  // hedefe kalibre et
  for (let i = 0; i < 3; i++) {
    const tmp = { a: a }; const cur = posRating({ a: Object.fromEntries(Object.entries(a).map(([k, v]) => [k, clamp(v, 1, 20)])) }, pos);
    const d = (target - cur) / 5;
    for (const k of ALL_ATTRS) if (!(ATTRS.goalkeeping.includes(k) && pos !== 'GK')) a[k] += d;
    void tmp;
  }
  for (const k of ALL_ATTRS) a[k] = clamp(Math.round(a[k]), 1, 20);
  return a;
}

function newPlayer(pos, target, age, nat) {
  const nm = NAMES[nat] || NAMES.FOR;
  const p = {
    id: G.nextPid++, first: pick(nm[0]), last: pick(nm[1]), nat, age, pos,
    a: genAttrs(pos, clamp(target, 25, 95)),
    pot: 0, cond: 100, morale: 70, form: 6.5, ratings: [],
    value: 0, wage: 0, contract: ri(1, 4), team: null, listed: false,
    inj: 0, ban: 0, ycCount: 0,
    st: emptyStats(), career: { apps: 0, goals: 0, seasons: 0 },
  };
  const ab = ability(p);
  if (age <= 20) p.pot = clamp(ab + ri(8, 28), ab, 96);
  else if (age <= 23) p.pot = clamp(ab + ri(3, 16), ab, 95);
  else if (age <= 26) p.pot = clamp(ab + ri(0, 6), ab, 94);
  else p.pot = ab;
  return p;
}
function emptyStats() { return { apps: 0, goals: 0, assists: 0, yc: 0, rc: 0, rSum: 0, rN: 0, motm: 0 }; }
function avgRating(p) { return p.st.rN ? p.st.rSum / p.st.rN : 0; }

function valueOf(p) {
  const ab = ability(p);
  let v = 300000 * Math.exp(0.15 * (ab - 50));
  const gap = Math.max(0, p.pot - ab);
  if (p.age <= 21) v *= 1 + gap / 35;
  else if (p.age <= 27) v *= 1 + gap / 80;
  else if (p.age <= 30) v *= 0.85;
  else if (p.age <= 32) v *= 0.6;
  else v *= 0.35;
  if (p.contract <= 1) v *= 0.75; else if (p.contract === 2) v *= 0.92;
  if (p.st && p.st.rN >= 5) v *= clamp(1 + (p.st.rSum / p.st.rN - 6.8) * 0.15, 0.85, 1.2); // sezon performansı
  return roundMoney(v);
}
function ceilMoney(v) { const st = v >= 1e6 ? 50000 : v >= 1e5 ? 5000 : 1000; return Math.max(0, Math.ceil(v / st) * st); }
function roundMoney(v) { if (v >= 1e6) return Math.round(v / 50000) * 50000; if (v >= 1e5) return Math.round(v / 5000) * 5000; return Math.max(1000, Math.round(v / 1000) * 1000); }
function baseWage(p, rep) { return Math.round((400 + valueOf(p) * 0.0016) * (0.7 + (rep || 60) / 150) / 50) * 50; }
function fmtMoney(v) {
  const s = v < 0 ? '-' : ''; v = Math.abs(v);
  if (v >= 1e6) return s + '€' + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
  if (v >= 1e3) return s + '€' + Math.round(v / 1e3) + 'K';
  return s + '€' + Math.round(v);
}
function pname(p) { return p ? (p.first ? p.first + ' ' + p.last : p.last) : '-'; }
function sname(p) { return p ? (p.first ? p.first[0] + '. ' + p.last : p.last) : '-'; }

// ---------------------------------------------------------------- DÜNYA OLUŞTURMA
const SQUAD_BASE = ['GK', 'GK', 'DC', 'DC', 'DC', 'DR', 'DL', 'DM', 'DM', 'MC', 'MC', 'MC', 'MR', 'ML', 'AMC', 'AMR', 'AML', 'ST', 'ST', 'ST'];
const SQUAD_EXTRA = ['GK', 'DC', 'DR', 'DL', 'MC', 'ST', 'AMC', 'DM', 'MR', 'ML'];
function genAge() { return clamp(Math.round(25.5 + gauss() * 4), 17, 35); }

function teamQuality(rep, league) { return clamp(league.strength * (48 + rep * 0.36) + 1, 40, 90); }

function makeTeam(name, league, rep, tier, opt) {
  opt = opt || {};
  const id = 'T' + (G.nextTid++);
  const t = {
    id, name, short: opt.short || shortName(name), league: league.id, tier, rep: Math.round(rep),
    colors: opt.colors ? opt.colors.slice() : [pick(COLORS), pick(COLORS)], crest: ri(0, 3),
    formation: pick(FORMATION_KEYS), mentality: 'bal',
    players: [], lineup: [], bench: [],
    transferBudget: 0, wageBudget: 0, history: [],
  };
  if (t.colors[0].toLowerCase() === t.colors[1].toLowerCase()) t.colors[1] = t.colors[0].toLowerCase() === '#ffffff' ? '#111111' : '#ffffff';
  const real = opt.roster || [];
  // 1) gerçek oyuncular
  for (const r of real) {
    const p = newPlayer(r.pos, r.ab, r.age, r.nat);
    const sp = r.name.indexOf(' ');
    p.first = sp < 0 ? '' : r.name.slice(0, sp); p.last = sp < 0 ? r.name : r.name.slice(sp + 1); p.real = 1;
    addPlayer(p, t);
  }
  // 2) eksik mevkileri üretilmiş (kurgusal) oyuncularla tamamla
  let q = teamQuality(rep, league);
  if (real.length >= 11) { const top = real.map(r => r.ab).sort((x, y) => y - x).slice(0, 11); q = top.reduce((x, y) => x + y, 0) / 11; }
  else if (real.length) q = Math.min(q, real.reduce((x, r) => x + r.ab, 0) / real.length + 2);
  const need = SQUAD_BASE.concat(['DC', 'MC']);
  for (const r of real) {
    let i = need.indexOf(r.pos); if (i < 0) i = need.findIndex(x => POS_GROUP[x] === POS_GROUP[r.pos]);
    if (i >= 0) need.splice(i, 1);
  }
  const prio = { K: 0, D: 1, F: 2, O: 3 };
  need.sort((x, y) => prio[POS_GROUP[x]] - prio[POS_GROUP[y]]);
  const goal = real.length ? Math.max(22, real.length) : (tier === 1 ? ri(22, 24) : 20 + ri(1, 5));
  const fill = [];
  while (t.players.length + fill.length < goal) fill.push(need.length ? need.shift() : pick(SQUAD_EXTRA));
  fill.forEach((pos, i) => {
    const age = genAge();
    let target;
    if (real.length >= 11) target = q - 6 + gauss() * 3 - (age < 21 ? (21 - age) * 1.5 : 0);
    else {
      const starter = t.players.length < 11 || rnd() < 0.55;
      target = q + gauss() * 4.5 - (starter ? 0 : 6) - (age < 21 ? (21 - age) * 2.2 : 0) - (age > 32 ? (age - 32) * 1.5 : 0);
      if (i < 3 && !real.length) target = q + gauss() * 3 + 2; // omurga
    }
    const nat = rnd() < (league.id === 'ENG' || league.id === 'ESP' ? 0.25 : 0.18) ? 'FOR' : league.nat;
    addPlayer(newPlayer(pos, target, age, nat), t);
  });
  t.players.forEach(pid => { const p = G.players[pid]; p.value = valueOf(p); p.wage = baseWage(p, t.rep); });
  t.transferBudget = roundMoney(Math.pow(rep, 4) * (league.money || 1) * 0.8 * rf(0.75, 1.2));
  t.wageBudget = Math.round(wageBill(t) * rf(1.08, 1.22) / 100) * 100;
  if (opt.cap) t.fac = { train: clamp(Math.round((t.rep - 45) / 12), 1, 4), cap: opt.cap }; // gerçek stadyum kapasitesi (veri dosyasında 7. alan)
  t.formation = bestFormation(t);
  t.mentality = rep > 75 ? 'att' : rep < 55 ? (rnd() < .5 ? 'def' : 'bal') : 'bal';
  G.teams[id] = t;
  autoSelect(t);
  return t;
}
function parseRoster(str) {
  if (!str || !str.trim()) return [];
  return str.split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const [name, pos, age, ab, nat] = x.split(',').map(y => y.trim());
    if (!POS.includes(pos)) throw new Error('Bilinmeyen mevki: ' + x);
    return { name, pos, age: +age, ab: +ab, nat: nat || 'FOR' };
  });
}
function shortName(n) {
  const parts = n.split(' ').filter(w => !/^(FC|CF|CD|UD|SD|AC|AS|US|SV|SC|VfB|VfL|VfR|TSV|FSV|TuS|SK|FK|1\.)$/.test(w));
  const s = parts[0] || n; return s.length > 11 ? s.slice(0, 10) + '.' : s;
}
function addPlayer(p, t) { G.players[p.id] = p; p.team = t ? t.id : null; if (t) t.players.push(p.id); }
function wageBill(t) {
  let s = t.players.reduce((s, id) => { const p = G.players[id]; return s + (p.loan && p.loan.from !== t.id ? p.wage * p.loan.share : p.wage); }, 0);
  for (const id of (G.loans || [])) { const p = G.players[id]; if (p && p.loan && p.loan.from === t.id) s += p.wage * (1 - p.loan.share); }
  return Math.round(s + staffWageBill(t));
}

function newGame(managerName, seed) {
  _seed = seed || (Date.now() & 0x7fffffff);
  G = null;
  const g = {
    version: 1, rng: _seed, manager: managerName || 'Menajer', season: START_SEASON, week: 0,
    userTeam: null, players: {}, teams: {}, leagues: [], pools: {}, freeAgents: [],
    nextPid: 1, nextTid: 1, history: [], news: [], inbox: [], negotiations: {}, nextMsg: 1,
    loans: [], payables: [], shortlist: [],
    phase: 'select',
  };
  G = g;
  for (const D of REAL_DATA) {
    const L = LEAGUES.find(l => l.id === D.id);
    const league = { id: L.id, name: L.name, country: L.country, teams: [], fixtures: [], table: {} };
    for (const [name, short, c1, c2, rep, roster, cap] of D.teams) league.teams.push(makeTeam(name, L, rep, 1, { short, colors: [c1, c2], roster: parseRoster(roster), cap }).id);
    // alt lig havuzu: son sezon küme düşen gerçek kulüpler + alt lig adayları (kadroları üretilir)
    G.pools[L.id] = [];
    for (const [name, short, c1, c2, rep] of D.pool) G.pools[L.id].push(makeTeam(name, L, rep, 2, { short, colors: [c1, c2] }).id);
    g.leagues.push(league);
  }
  // serbest oyuncular
  for (let i = 0; i < 70; i++) {
    const nat = rnd() < .5 ? 'FOR' : pick(LEAGUES).nat;
    const p = newPlayer(pick(POS.concat(['DC', 'MC', 'ST'])), ri(42, 72), ri(19, 34), nat);
    p.value = valueOf(p); p.wage = baseWage(p, 55); p.contract = 0;
    addPlayer(p, null); g.freeAgents.push(p.id);
  }
  for (const L of g.leagues) { L.fixtures = makeFixtures(L.teams); resetTable(L); }
  // İspanya'da her sözleşmede serbest kalma maddesi zorunludur
  const esp = g.leagues.find(l => l.id === 'ESP');
  if (esp) for (const tid of esp.teams) for (const id of g.teams[tid].players) { const p = g.players[id]; p.clause = roundMoney(valueOf(p) * rf(2.5, 5)); }
  setupCups(null); setupEuro(null);
  return g;
}
function setUserTeam(tid) {
  takeOverCoach(tid, null); G.userTeam = tid; G.phase = 'season';
  G.board = { miss: 0, conf: 60 }; setBoardTarget(); setupSponsor(G.teams[tid]);
  pushNews('Yönetim kurulu ' + G.manager + ' ile anlaştı. Hedef: ' + G.board.target + ' (en kötü ' + G.board.pos + '. sıra).');
}
// Yönetim hedefi: sezon başında sabitlenir; üst üste 2 sezon tutmazsa (veya küme düşülürse) teknik direktör kovulur.
const BOARD_MAX_MISS = 2;
function targetPos(target, n) {
  return { 'Şampiyonluk': 2, 'İlk 4': 4, 'İlk yarı': Math.floor(n / 2), 'Orta sıralar': n - 5, 'Ligde kalmak': n - 3 }[target] || n - 3;
}
function setBoardTarget() {
  const t = G.teams[G.userTeam]; const n = leagueOf(t.id).teams.length;
  G.board = G.board || { miss: 0 };
  G.board.target = boardTarget(t); G.board.pos = targetPos(G.board.target, n); G.board.season = G.season;
  if (G.board.conf == null) G.board.conf = 60; G.board.cmp = { res: 0, fin: 0, fan: 0, cup: 0 };
}
function board() { if (!G.board || G.board.season !== G.season) setBoardTarget(); return G.board; }
function boardTarget(t) {
  const lg = leagueOf(t.id); const rank = lg.teams.slice().sort((a, b) => G.teams[b].rep - G.teams[a].rep).indexOf(t.id) + 1;
  if (rank <= 2) return 'Şampiyonluk'; if (rank <= 5) return 'İlk 4'; if (rank <= 10) return 'İlk yarı'; if (rank <= 15) return 'Orta sıralar'; return 'Ligde kalmak';
}

// ---------------------------------------------------------------- FİKSTÜR
function makeFixtures(teamIds) {
  const ids = shuffle(teamIds.slice()); const n = ids.length; const arr = ids.slice();
  const first = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i], b = arr[n - 1 - i];
      const homeFirst = i === 0 ? r % 2 === 0 : (i + r) % 2 === 0;
      pairs.push(homeFirst ? [a, b] : [b, a]);
    }
    first.push(pairs);
    arr.splice(1, 0, arr.pop());
  }
  const weeks = first.map(r => r.map(([h, a]) => ({ h, a, hg: null, ag: null })));
  first.forEach(r => weeks.push(r.map(([h, a]) => ({ h: a, a: h, hg: null, ag: null }))));
  // Hazırlık haftaları herkes için boştur (0. hafta Süper Kupa); kalan boş haftalar eşit aralıklı dağıtılır (kupa / milli ara)
  const extra = SEASON_WEEKS - PRESEASON - weeks.length; if (extra < 0) return weeks;
  const idle = new Set(); for (let w = 0; w < PRESEASON; w++) idle.add(w);
  for (let k = 1; k <= extra; k++) idle.add(PRESEASON - 1 + Math.round(k * (SEASON_WEEKS - PRESEASON) / (extra + 1)));
  const out = []; let j = 0; for (let w = 0; w < SEASON_WEEKS; w++) out.push(idle.has(w) || j >= weeks.length ? [] : weeks[j++]);
  return out;
}
function resetTable(L) { L.table = {}; L.teams.forEach(id => L.table[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }); }
function sortedTable(L) {
  return Object.values(L.table).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || G.teams[x.id].name.localeCompare(G.teams[y.id].name));
}
function leagueOf(tid) { return G.leagues.find(L => L.teams.includes(tid)); }
function userFixture(week) {
  const L = leagueOf(G.userTeam); const w = L.fixtures[week === undefined ? G.week : week];
  const lf = w && w.find(m => m.h === G.userTeam || m.a === G.userTeam);
  const eu = week === undefined || week === G.week ? euroUserTie(week === undefined ? G.week : week) : null; if (eu) return eu;
  if (lf) return lf;
  return weekTies(week === undefined ? G.week : week).find(m => m.h === G.userTeam || m.a === G.userTeam) || null;
}

// ---------------------------------------------------------------- KADRO / TAKTİK
function available(p) { return p && p.inj <= 0 && p.ban <= 0; }
function autoSelect(t, keepFormation) {
  if (!keepFormation && t.id !== (G && G.userTeam)) t.formation = bestFormation(t);
  const slots = FORMATIONS[t.formation].slots;
  const pool = t.players.map(id => G.players[id]).filter(available);
  const pairs = [];
  slots.forEach((s, si) => pool.forEach(p => pairs.push([si, p, slotRating(p, s) * (0.6 + 0.4 * p.cond / 100)])));
  pairs.sort((x, y) => y[2] - x[2]);
  const lineup = new Array(slots.length).fill(null); const used = new Set();
  for (const [si, p] of pairs) { if (lineup[si] !== null || used.has(p.id)) continue; lineup[si] = p.id; used.add(p.id); }
  t.lineup = lineup;
  // yedekler: kaleci + en iyi 4
  const rest = pool.filter(p => !used.has(p.id)).sort((a, b) => ability(b) - ability(a));
  const bench = []; const gk = rest.find(p => p.pos === 'GK'); if (gk) bench.push(gk.id);
  for (const p of rest) { if (bench.length >= 5) break; if (!bench.includes(p.id)) bench.push(p.id); }
  t.bench = bench;
}
function bestFormation(t) {
  let best = t.formation, bv = -1;
  for (const f of FORMATION_KEYS) {
    const tmp = { players: t.players, formation: f };
    const slots = FORMATIONS[f].slots; const pool = t.players.map(id => G.players[id]);
    const used = new Set(); let sum = 0;
    const pairs = []; slots.forEach((s, si) => pool.forEach(p => pairs.push([si, p, slotRating(p, s)])));
    pairs.sort((x, y) => y[2] - x[2]); const filled = new Set();
    for (const [si, p, v] of pairs) { if (filled.has(si) || used.has(p.id)) continue; filled.add(si); used.add(p.id); sum += v; }
    sum *= 1 + rf(-0.01, 0.01); void tmp;
    if (sum > bv) { bv = sum; best = f; }
  }
  return best;
}
function validateLineup(t) {
  const issues = [];
  const slots = FORMATIONS[t.formation].slots;
  if (!t.lineup || t.lineup.length !== slots.length) return ['Diziliş eksik'];
  const seen = new Set();
  t.lineup.forEach((pid, i) => {
    const p = G.players[pid];
    if (!p || p.team !== t.id) issues.push((i + 1) + '. mevki boş');
    else if (!available(p)) issues.push(pname(p) + (p.inj > 0 ? ' sakat' : ' cezalı'));
    else if (seen.has(pid)) issues.push(pname(p) + ' iki kez seçilmiş');
    seen.add(pid);
  });
  t.bench = (t.bench || []).filter(id => G.players[id] && G.players[id].team === t.id && available(G.players[id]) && !seen.has(id));
  return issues;
}
function teamStrength(t) {
  // maç öncesi tahmini güç (0-100)
  const slots = FORMATIONS[t.formation].slots; const v = [0, 0, 0]; let gk = 0;
  t.lineup.forEach((pid, i) => {
    const p = G.players[pid]; if (!p) return; const e = slotRating(p, slots[i]);
    if (slots[i] === 'GK') gk = e; CONTRIB[slots[i]].forEach((c, k) => v[k] += c * e);
  });
  const fm = FORMATIONS[t.formation].mod, mm = MENTALITY[t.mentality];
  return {
    def: Math.round(v[0] / REF[0] * fm.def * mm.def), mid: Math.round(v[1] / REF[1] * fm.mid * mm.mid),
    att: Math.round(v[2] / REF[2] * fm.att * mm.att), gk: Math.round(gk),
  };
}
function teamAvgAbility(t, n) {
  const arr = t.players.map(id => ability(G.players[id])).sort((a, b) => b - a).slice(0, n || 16);
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

// ---------------------------------------------------------------- TAKTİK: TALİMATLAR VE ROLLER
// Talimatlar -1/0/1. Her seçimin bir kazancı ve bedeli var (bkz. desc).
const INSTR = {
  press: { name: 'Pres', opts: ['Düşük', 'Orta', 'Yüksek'], desc: ['Blok geride bekler; yorgunluk az, rakip topu rahat dolaştırır.', 'Dengeli baskı.', 'Rakibi kendi yarısında sıkıştırır: top kapma ve kontra artar; yorgunluk, faul ve arkada boşluk artar.'] },
  tempo: { name: 'Tempo', opts: ['Yavaş', 'Normal', 'Hızlı'], desc: ['Sabırlı pas oyunu: topa sahip olma ve pozisyon kalitesi artar, atak sayısı azalır.', 'Dengeli.', 'Dikine oyun: daha çok atak, ama aceleci şutlar ve top kaybı; daha çok yorar.'] },
  width: { name: 'Genişlik', opts: ['Dar', 'Normal', 'Geniş'], desc: ['Merkezden oynar, savunmada kompakt kalır; kanat oyuncuları etkisizleşir.', 'Dengeli.', 'Kanatları kullanır, orta sayısı artar; savunmada aralar açılır.'] },
  line: { name: 'Savunma çizgisi', opts: ['Derin', 'Normal', 'Önde'], desc: ['Arkaya alan bırakmaz; orta saha ile savunma arası açılır.', 'Dengeli.', 'Orta sahayı sıkıştırır; hızlı rakip forvetlere karşı arkası risklidir.'] },
  runs: { name: 'Kanat koşuları', opts: ['Ayağa', 'Karışık', 'Arkaya'], desc: ['Kanatlar topu ayağına ister: orta saha ve topa sahip olma ↑; arkaya tehdit ve orta etkinliği ↓.', 'Dengeli.', 'Kanatlar savunma arkasına ve arka direğe koşar: önde savunan rakibe karşı çok etkili, ortalarda arka direk tehlikesi; ofsayt riski ve yorgunluk ↑ (kanat hızı önemli).'] },
  shoot: { name: 'Uzaktan şut', opts: ['Az', 'Normal', 'Sık'], desc: ['Ceza sahasına kadar sabır: uzaktan şut neredeyse yok, top kaybı azalır.', 'Fırsat çıkınca dener.', 'Ceza sahası dışından sık dener: şut, korner ve dönen top ↑; isabet ve gol beklentisi düşük. Derin blok kuran rakibe karşı işe yarar; bazı iyi atakları erken şutla harcar.'] },
};
const INSTR_KEYS = Object.keys(INSTR);
function insOf(t) { return Object.assign({ press: 0, tempo: 0, width: 0, line: 0, runs: 0, shoot: 0 }, t && t.ins); }
// Roller: c = [savunma, orta saha, hücum] katkı çarpanı, sh = şut, cr = pas/yaratıcılık, cx = orta, hd = kafa, dr = yorgunluk, key = uygun nitelikler
const ROLES = {
  GK: [{ k: 'gk', name: 'Kaleci', c: [1, 1, 1], desc: 'Çizgisinde kalır.', key: ['reflexes', 'handling', 'positioning'] },
    { k: 'sk', name: 'Libero kaleci', c: [1, 1.02, 1], line: 0.06, desc: 'Önde savunma çizgisinin arkasını süpürür; ileri çizgide risk azalır.', key: ['oneOnOne', 'pace', 'decisions'] }],
  DC: [{ k: 'cb', name: 'Stoper', c: [1, 1, 1], desc: 'Önce savunma.', key: ['tackling', 'heading', 'positioning'] },
    { k: 'bpd', name: 'Oyun kurucu stoper', c: [0.95, 1.4, 1], cr: 1.6, desc: 'Geriden pasla oyun kurar; savunmada biraz zayıflar.', key: ['passing', 'composure', 'decisions'] }],
  DR: [{ k: 'fb', name: 'Bek', c: [1, 1, 1], desc: 'Dengeli bek.', key: ['tackling', 'positioning', 'stamina'] },
    { k: 'wb', name: 'Hücum beki', c: [0.88, 1.15, 1.7], cx: 1.8, dr: 1.15, desc: 'Kanattan bindirir, orta yapar; arkasında boşluk bırakır, çok yorulur.', key: ['crossing', 'pace', 'stamina'] }],
  DM: [{ k: 'dm', name: 'Ön libero', c: [1, 1, 1], desc: 'Savunmanın önünde denge.', key: ['tackling', 'positioning', 'workrate'] },
    { k: 'dlp', name: 'Derin oyun kurucu', c: [0.85, 1.15, 1.2], cr: 1.8, desc: 'Oyunu geriden yönlendirir; savunma katkısı azalır.', key: ['passing', 'vision', 'composure'] }],
  MC: [{ k: 'bbm', name: 'Box-to-box', c: [1, 1, 1], desc: 'Her iki yönde koşar.', key: ['stamina', 'workrate', 'passing'] },
    { k: 'ap', name: 'Oyun kurucu', c: [0.8, 1.12, 1.25], cr: 1.8, desc: 'Ara pası ve yaratıcılık; savunmaya az yardım eder.', key: ['passing', 'vision', 'technique'] },
    { k: 'bwm', name: 'Top kesici', c: [1.6, 0.98, 0.6], sh: 0.6, dr: 1.08, desc: 'Agresif top kapar, savunmayı korur; hücuma katkısı azdır.', key: ['tackling', 'workrate', 'strength'] }],
  MR: [{ k: 'wm', name: 'Kanat', c: [1, 1, 1], cx: 1.2, desc: 'Çizgide kalır, orta yapar.', key: ['crossing', 'pace', 'dribbling'] },
    { k: 'iw', name: 'İçe kat eden kanat', c: [0.85, 1.05, 1.3], sh: 1.6, cx: 0.6, desc: 'Ters ayakla içe kat eder ve şut arar.', key: ['dribbling', 'finishing', 'technique'] }],
  AMR: [{ k: 'if', name: 'Kanat forvet', c: [1, 1, 1], sh: 1.2, desc: 'Ceza sahasına koşar, gol arar.', key: ['finishing', 'pace', 'dribbling'] },
    { k: 'w', name: 'Klasik kanat', c: [1, 1.08, 0.9], sh: 0.6, cx: 1.8, desc: 'Çizgiye iner, asist yapar.', key: ['crossing', 'pace', 'dribbling'] }],
  AMC: [{ k: 'am', name: 'On numara', c: [1, 1, 1], cr: 1.4, desc: 'Yaratıcı merkez oyuncu.', key: ['vision', 'passing', 'technique'] },
    { k: 'ss', name: 'Gölge forvet', c: [0.9, 0.85, 1.25], sh: 1.7, cr: 0.7, desc: 'Forvetin arkasından ceza sahasına koşar.', key: ['finishing', 'positioning', 'pace'] }],
  ST: [{ k: 'af', name: 'Golcü', c: [1, 1, 1], sh: 1.1, desc: 'Gol odaklı bitirici.', key: ['finishing', 'composure', 'positioning'] },
    { k: 'tf', name: 'Hedef santrfor', c: [1, 1.2, 0.95], hd: 1.7, cr: 1.2, desc: 'Topu saklar, kafa toplarında güçlü; ortalarla etkili.', key: ['heading', 'strength', 'composure'] },
    { k: 'pf', name: 'Pres forveti', c: [1.6, 1.05, 0.88], sh: 0.9, dr: 1.1, press: 0.04, desc: 'Önden baskı yapar, top kaptırır; daha az gol atar.', key: ['workrate', 'stamina', 'tackling'] }],
};
ROLES.DL = ROLES.DR; ROLES.ML = ROLES.MR; ROLES.AML = ROLES.AMR;
function rolesFor(pos) { return ROLES[pos] || [{ k: 'x', name: '-', c: [1, 1, 1], key: [] }]; }
function roleOf(pos, k) { const rs = rolesFor(pos); return rs.find(r => r.k === k) || rs[0]; }
// Uygunluk 0-1: rolün anahtar niteliklerinin ortalaması (1-20 ölçeği)
function roleFit(p, role) { if (!p || !role.key.length) return 0.5; const v = role.key.reduce((s, k) => s + (p.a[k] || 10), 0) / role.key.length; return clamp((v - 6) / 12, 0, 1); }
function roleFitLabel(f) { return f >= 0.75 ? 'Çok uygun' : f >= 0.55 ? 'Uygun' : f >= 0.4 ? 'Vasat' : 'Uygun değil'; }
// Rol etkisi, oyuncunun role uygunluğuyla ölçeklenir (uygun değilse kazanç azalır, bedel kalır)
function roleMod(role, fit, key) {
  const base = key === 'c' ? null : role[key] == null ? 1 : role[key];
  const f = 0.55 + 0.6 * fit; // 0.55..1.15
  if (key === 'c') return role.c.map(x => x >= 1 ? 1 + (x - 1) * f : x);
  return base >= 1 ? 1 + (base - 1) * f : base;
}
function teamRoles(t) {
  const slots = FORMATIONS[t.formation].slots; t.roles = t.roles || {};
  return slots.map((s, i) => { const r = roleOf(s, t.roles[i]); return r.k; });
}
function setRole(i, k) {
  const t = G.teams[G.userTeam]; const s = FORMATIONS[t.formation].slots[i]; if (!s || !rolesFor(s).some(r => r.k === k)) return false;
  t.roles = t.roles || {}; t.roles[i] = k; return true;
}
function setWob(k) { const t = G.teams[G.userTeam]; if (k && !WOB[k]) return false; if (k) t.wob = k; else delete t.wob; return true; }
function setInstr(key, v) { const t = G.teams[G.userTeam]; if (!INSTR[key] || ![-1, 0, 1].includes(v)) return false; t.ins = insOf(t); t.ins[key] = v; return true; }
// Taktik profili: arayüzdeki "beklenen etki" çubukları (-1..+1)
function tacticProfile(t) {
  const i = insOf(t); const m = t.mentality === 'att' ? 1 : t.mentality === 'def' ? -1 : 0;
  const rs = teamRoles(t).map((k, idx) => roleOf(FORMATIONS[t.formation].slots[idx], k));
  const rc = rs.reduce((a, r) => [a[0] + r.c[0] - 1, a[1] + r.c[1] - 1, a[2] + r.c[2] - 1], [0, 0, 0]);
  const drain = rs.reduce((a, r) => a + ((r.dr || 1) - 1), 0);
  const c = x => clamp(Math.round(x * 100) / 100, -1, 1);
  return {
    poss: c(-0.45 * i.tempo + 0.3 * i.press + 0.15 * i.line + rc[1] * 0.4 - 0.2 * i.runs - 0.15 * i.shoot),
    attacks: c(0.5 * i.tempo + 0.35 * i.press + 0.4 * m + rc[2] * 0.25 + 0.2 * i.shoot),
    quality: c(-0.5 * i.tempo + rc[2] * 0.15 - 0.35 * i.shoot + 0.1 * i.runs),
    wide: c(0.7 * i.width + rs.reduce((a, r) => a + ((r.cx || 1) - 1), 0) * 0.25 + 0.25 * i.runs),
    fatigue: c(0.5 * i.press + 0.3 * i.tempo + 0.25 * m + drain * 1.5 + 0.15 * i.runs),
    risk: c(0.35 * i.press + 0.45 * i.line + 0.25 * i.width + 0.4 * m - rc[0] * 0.25 + 0.1 * i.runs),
  };
}
// Yapay zekâ talimatları: favori baskı yapar, zayıf taraf geride bekler
const AI_WOB_P = { comp: 0.1, back5: 0, press: 0.4 }; // aiWob ile çarpılan seçim olasılıkları (dengeli kullanım için ayrı kalibre edilir)
function aiInstructions(s, o) {
  const r = (s.str.mid + s.str.att) / Math.max(1, o.str.mid + o.str.def);
  s.ins = r > 1.08 ? { press: 1, tempo: 0, width: rnd() < .5 ? 1 : 0, line: 1, runs: 0, shoot: rnd() < .3 ? 1 : 0 } : r < 0.92 ? { press: -1, tempo: rnd() < .5 ? 1 : 0, width: 0, line: -1, runs: rnd() < .4 ? 1 : 0, shoot: 0 } : { press: 0, tempo: 0, width: 0, line: 0, runs: 0, shoot: 0 };
  const pw = CAL.aiWob == null ? 0.25 : CAL.aiWob; 
  if (pw > 0) { const q = rnd(), W = CAL.aiWobP || AI_WOB_P; if (r < 0.92) s.wob = q < W.comp * pw ? 'comp' : q < (W.comp + W.back5) * pw ? 'back5' : null; else if (r > 1.08) s.wob = q < W.press * pw ? 'press' : null; }
}

// ---------------------------------------------------------------- MAÇ MOTORU
const TXT = {
  build: ['{T} orta sahada sabırla pas yapıyor.', 'Orta sahada top kapma mücadelesi.', '{T} oyunu rakip yarı sahaya yıktı.', '{P} topu ayağında tutuyor, pas arıyor.', 'Tempo düştü, iki takım da temkinli.', '{T} geriden oyun kurmaya çalışıyor.'],
  attackL: ['{T} sol kanattan tehlikeli geldi.', '{P} sol çizgide adamını geçti.'],
  attackR: ['{T} sağ kanattan tehlikeli geldi.', '{P} sağ kanatta hızlandı.'],
  offside: ['{P} savunma arkasına koştu ama ofsayt bayrağı kalktı.', '{P} erken çıktı: ofsayt.', 'Yan hakem bayrağı kaldırdı, {P} ofsayt.'],
  farPost: [' {P} arka direğe sızmıştı!', ' Arka direkte {P}!'],
  long: ['{P} ceza sahası dışından şansını denedi.', '{P} uzaktan sert vurdu.', '{P} 25 metreden şutunu çekti.'],
  attackC: ['{P} merkezden ara pası denedi.', '{T} kısa paslarla ceza sahasına yaklaştı.'],
  stop: ['{D} araya girip atağı kesti.', 'Savunma zamanında müdahale etti.', '{D} topu uzaklaştırdı.'],
  shotMiss: ['{P} şutunu çekti, top auta gitti.', '{P} ceza sahası dışından denedi, az farkla dışarıda.', '{P} vurdu, top üst direğin üzerinden auta.', '{P} kafayı vurdu ama isabet sağlayamadı.'],
  shotBlock: ['{P} şut çekti, savunmadan döndü.', '{P} vurdu, top barikata çarptı.'],
  save: ['{P} sert vurdu, {K} gole izin vermedi!', '{P} vurdu, {K} köşeden çıkardı!', '{P} kaleyi buldu ama {K} yerinde.', '{K} müthiş bir refleksle gole engel oldu!'],
  post: ['{P} vurdu... direk! Top oyun alanına döndü.'],
  goal: ['GOL! {P} ceza sahasında topu ağlara gönderdi!', 'GOL! {P} kaleciyi çaresiz bıraktı!', 'GOL! {P} köşeye yerleştirdi!', 'GOL! {P} kafayla filelere gönderdi!', 'GOL! {P} plaseyle skoru değiştirdi!'],
  assist: [' Asist: {A}.'],
  corner: ['{T} korner kazandı.', 'Top kornere çıktı, {T} kullanacak.'],
  foul: ['{D} faul yaptı, hakem düdüğü çaldı.', '{D} rakibini sert durdurdu.', 'Hakem {D} için faul kararı verdi.'],
  yellow: ['Sarı kart! {D} hakemin defterine yazıldı.', '{D} sert müdahale sonrası sarı kart gördü.'],
  red: ['KIRMIZI KART! {D} oyundan atıldı!'],
  second: ['İkinci sarıdan KIRMIZI! {D} soyunma odasına gidiyor.'],
  fk: ['{P} serbest vuruşu doğrudan kaleye gönderdi.'],
  pen: ['PENALTI! {T} lehine penaltı kararı!'],
  penGoal: ['GOL! {P} penaltıyı gole çevirdi!'],
  penMiss: ['{P} penaltıyı kullandı, {K} kurtardı!', '{P} penaltıyı auta attı!'],
  inj: ['{P} yerde kaldı, sağlık ekibi oyuna girdi.', '{P} sakatlandı, oyuna devam edemeyecek gibi.'],
  goalCtx: [
    { text: ' Beraberlik geldi, tribünler ayakta!', tags: ['equalizer'] }, { text: ' Skor eşitlendi, maç yeniden başlıyor!', tags: ['equalizer'] },
    { text: ' Son dakikalarda inanılmaz bir beraberlik golü!', tags: ['equalizer', 'late'] }, { text: ' Maçın son bölümünde skoru eşitledi, sahada deprem!', tags: ['equalizer', 'late'] },
    { text: ' Maçta ilk gol! Tribünler coştu.', tags: ['opener'] }, { text: ' Skoru açan isim o oldu.', tags: ['opener'] },
    { text: ' Öne geçtiler!', tags: ['lead'] }, { text: ' Önde bitirmek için yeterli olur mu?', tags: ['lead', 'late'] },
    { text: ' Bu gol galibiyeti getirebilir! Bitiş düdüğüne az kaldı.', tags: ['winner', 'late'] }, { text: ' Maçı koparan gol olabilir!', tags: ['winner', 'late'] },
    { text: ' HAT-TRICK! Maç topunu eve götürüyor!', tags: ['hattrick'] }, { text: ' Üçüncü golünü attı: hat-trick tamam!', tags: ['hattrick'] },
    { text: ' Geç gelen gol!', tags: ['late'] },
  ],
  pressure: ['{T} beraberlik için baskı kuruyor.', '{T} sonuca gitmek için yüklenmeye başladı.', '{T} skoru korumak için geriye çekildi.'],
};
// Spiker havuzu: kayıtlar düz metin ya da { text, tags }; bağlam etiketleriyle (late, equalizer, lead, winner, opener, hattrick) eşleşen
// şablonlar önce denenir; son 12 olayda kullanılan metin tekrarlanmaz. Havuz dışarıdan genişletilebilir (setCommentary).
let RECENT = [];
function tpl(key, o, tags) {
  const all = TXT[key] || []; const norm = c => typeof c === 'string' ? { text: c, tags: [] } : c; const act = new Set(tags || []);
  let cand = all.map(norm); const tg = cand.filter(c => c.tags && c.tags.length && c.tags.every(x => act.has(x)));
  if (tg.length) { const mx = Math.max(...tg.map(c => c.tags.length)); cand = tg.filter(c => c.tags.length === mx); } else cand = cand.filter(c => !(c.tags && c.tags.length));
  if (!cand.length) { pick([0]); return ''; }
  const fresh = cand.filter(c => !RECENT.includes(c.text)); const ch = pick(fresh.length ? fresh : cand);
  RECENT.push(ch.text); if (RECENT.length > 12) RECENT.shift();
  let s = ch.text; for (const k in o) s = s.split('{' + k + '}').join(o[k]); return s;
}
function setCommentary(pool) { for (const k in pool) if (Array.isArray(pool[k])) TXT[k] = pool[k]; }

function makeSide(t, isHome) {
  if (t.id !== G.userTeam || validateLineup(t).length) autoSelect(t, t.id === G.userTeam);
  const slots = FORMATIONS[t.formation].slots; const rk = teamRoles(t);
  const on = t.lineup.map((pid, i) => mkMP(G.players[pid], slots[i], t.id === G.userTeam ? rk[i] : null));
  if (t.id === G.userTeam) { const mv = movesOf(t); on.forEach((x, i) => { x.mv = mv[i] || null; }); }
  return {
    team: t, home: isHome, formation: t.formation, mentality: t.mentality, ins: insOf(t.id === G.userTeam ? t : null),
    on, bench: t.bench.slice(), used: [], subs: 0,
    stats: { poss: 0, shots: 0, sot: 0, corners: 0, fouls: 0, yc: 0, rc: 0, saves: 0, xg: 0, rec: 0, att: 0, zL: 0, zC: 0, zR: 0 },
    goals: 0, str: null, wob: t.id === G.userTeam && WOB[t.wob] ? t.wob : null,
  };
}
// Tutarlılık (1-20, gizli): maç günü formu F ~ N(1, 0.12·(1-(K-1)/25)), [0.82,1.18]. Kayıtta yoksa özelliklerden türetilir.
function consOf(p) { if (p.cons == null) { const h = ((p.id * 2654435761) >>> 0) % 1000 / 1000; p.cons = clamp(Math.round((p.a.composure * 0.35 + p.a.decisions * 0.25 + p.a.workrate * 0.2 + 5 * 0.2) * 0.9 + 1.5 + (h - 0.5) * 8), 1, 20); } return p.cons; }
function dayForm(p) { const sd = 0.12 * (1 - (consOf(p) - 1) / 25) * (CAL.dayF == null ? 1 : CAL.dayF); let z = 0; for (let i = 0; i < 6; i++) z += rnd(); z = (z - 3) * Math.SQRT2; return clamp(1 + sd * z, 0.82, 1.18); }
function mkMP(p, pos, role) { const r = roleOf(pos, role); return { p, pos, role: r.k, df: dayForm(p), fit: roleFit(p, r), cond: p.cond, yc: 0, off: false, inj: false, rating: 6.3, goals: 0, assists: 0, start: true, minIn: 0 }; }
function mpRole(x) { return roleOf(x.pos, x.role); }
function mpMod(x, key) { return roleMod(mpRole(x), x.fit, key); }

const PRI = { goal: 2, pen: 2, red: 2, yellow: 1, save: 1, injury: 1, var: 2 };
function Match(home, away, opts) {
  RECENT = [];
  this.opts = opts || {};
  { const lh = leagueOf(home.id), la = leagueOf(away.id); this.lgf = lh && lh === la ? (CAL.lg[lh.id] || 1) : 1; }
  this.h = makeSide(home, true); this.a = makeSide(away, false);
  if (this.opts.neutral) { this.h.neutral = true; this.a.neutral = true; }
  this.minute = 0; this.half = 1; this.events = []; this.done = false;
  this.ext1 = ri(0, 3); this.ext2 = ri(1, 5); this.scorers = [];
  this.tl = []; this.marks = []; this.shots = [];
  this.h.mul = sideMul(home, away); this.a.mul = sideMul(away, home);
  this.calc(this.h); this.calc(this.a);
  for (const [s, o] of [[this.h, this.a], [this.a, this.h]]) if (s.team.id !== G.userTeam) { aiInstructions(s, o); }
  this.calc(this.h); this.calc(this.a);
  this.log(0, 'info', null, 'Maç başladı! ' + home.name + ' - ' + away.name + ' (' + home.formation + ' / ' + away.formation + ')');
}
Match.prototype.log = function (min, type, side, text, extra) {
  const e = { min, type, side: side ? (side.home ? 'h' : 'a') : null, text, score: this.h.goals + '-' + this.a.goals };
  const pri = PRI[type]; if (pri) e.pri = pri; // 2 = kritik (gol, penaltı, kırmızı), 1 = vurgu
  if (extra) Object.assign(e, extra);
  this.events.push(e); return e;
};
Match.prototype.active = function (s) { return s.on.filter(m => !m.off); };
Match.prototype.calc = function (s) {
  const v = [0, 0, 0], vo = [0, 0, 0]; let gk = 6, shifted = 0, ww = 0, wc = 0, ww0 = 0, wc0 = 0;
  for (const m of this.active(s)) {
    const p = m.p;
    let e = slotRating(p, m.pos) * (0.72 + 0.28 * m.cond / 100) * (0.94 + 0.12 * p.morale / 100) * (0.97 + 0.06 * clamp((p.form - 5.5) / 2.5, 0, 1));
    if (m.inj) e *= 0.5; e *= m.df || 1;
    if (m.pos === 'GK') gk = e;
    const cm = mpMod(m, 'c'); let mvm = m.mv ? moveMul(p, m.mv) : null, mvo = mvm;
    if (mvm) { const gm = gridMul(m.pos, m.mv, s.wob), G = CAL.gridK; // ok → hücre kayması → bölge çarpanı (ızgara)
      mvo = mvm.slice(); mvm = mvm.map((x, k) => x * Math.pow(gm.inn[k], G)); mvo[0] = mvo[0] * Math.pow(gm.out0, G); }
    CONTRIB[m.pos].forEach((c, k) => v[k] += c * e * cm[k] * (mvm ? mvm[k] : 1));
    { const wd = GRID[m.pos][0] % 4 === 0, base = CONTRIB[m.pos][2] * e * cm[2], ak = m.mv === 'w' ? 1.3 : m.mv === 'i' ? 0.55 : 1;
      if (wd) { ww0 += base; ww += base * ak; wc += base * (1 - ak > 0 ? 1 - ak : 0); } else { wc0 += base; wc += base; } if (wd) wc0 += 0; }
    const op = s.wob ? outPos(m.pos, s.wob) : m.pos; let eo = e;
    if (op !== m.pos) { shifted++; eo = e * slotRating(p, op) / Math.max(1, slotRating(p, m.pos)) * (0.9 + 0.1 * clamp((p.a.decisions + p.a.positioning) / 40, 0, 1)); }
    CONTRIB[op].forEach((c, k) => vo[k] += c * eo * cm[k] * (mvo ? mvo[k] : 1));
  }
  const fm = FORMATIONS[s.formation].mod, mm = MENTALITY[s.mentality]; const ha = s.home && !s.neutral ? CAL.home : 1;
  const I = s.ins || { press: 0, tempo: 0, width: 0, line: 0 };
  const sweeper = this.active(s).some(m => m.pos === 'GK' && m.role === 'sk') && I.line > 0 ? 0.02 : 0;
  const im = { mid: 1 + 0.035 * I.press - 0.03 * I.tempo + 0.02 * I.line - 0.02 * (I.runs || 0) * ((I.runs || 0) < 0 ? 1 : 0.5), def: 1 - 0.02 * I.press - 0.025 * I.line + 0.015 * -I.width + sweeper - (I.line < 0 ? -0.02 : 0), att: 1 + 0.02 * I.tempo + 0.01 * I.width };
  const sm = s.mul || 1; const gu = s.gkUp ? [0.85, 1.03, 1.1] : [1, 1, 1];
  s.str = { def: v[0] / REF[0] * fm.def * mm.def * ha * im.def * sm * gu[0], mid: v[1] / REF[1] * fm.mid * mm.mid * ha * im.mid * sm * gu[1], att: v[2] / REF[2] * fm.att * mm.att * ha * im.att * sm * gu[2], gk };
  s.str.od = s.wob ? s.str.def * Math.pow(Math.max(0.5, vo[0] / Math.max(1e-6, v[0])), CAL.wobK) : s.str.def; // topsuz savunma gücü (WIBWOB)
  if (shifted) s.str.att *= 1 - Math.min(0.06, 0.015 * shifted); // geçiş cezası
  if (s.wob) { s.str.mid *= WOB[s.wob].mid; s.str.att *= WOB[s.wob].att; }
  s.wideF = ww0 > 0 && (ww !== ww0 || wc !== wc0 + 0) ? clamp(Math.pow((ww / Math.max(1e-6, ww + wc)) / (ww0 / (ww0 + wc0)), 0.8), 0.85, 1.15) : 1; // oklara bağlı kanat/merkez eğilimi
  s.pressQ = (s.wob ? WOB[s.wob].q : 1) * (this.active(s).reduce((a, m) => a + (m.pos === 'GK' ? 0 : (m.p.a.workrate + m.p.a.stamina) / 2 + (mpRole(m).press || 0) * 100), 0) / 10) / 12;
};
Match.prototype.label = function (min) {
  if (this.half === 1 && min > 45) return '45+' + (min - 45);
  if (this.half === 2 && min > 90) return '90+' + (min - 90);
  return String(min);
};
Match.prototype.pickPlayer = function (s, wf) { const a = this.active(s).filter(m => !m.inj); return a.length ? wpick(a, wf) : this.active(s)[0]; };
Match.prototype.gk = function (s) { return this.active(s).find(m => m.pos === 'GK') || this.active(s)[0]; };

const SHOOT_W = { ST: 3.4, AMC: 3, AMR: 3, AML: 3, MC: 1.4, MR: 1.6, ML: 1.6, DM: .7, DR: .4, DL: .4, DC: .5, GK: 0 };
Match.prototype.step = function () {
  if (this.done) return [];
  const start = this.events.length;
  if (this._var && --this._var.n < 0) this.resolveVar();
  this.minute++;
  const m = this.minute; const lab = this.label(m);
  const H = this.h, A = this.a;
  // yorgunluk
  for (const s of [H, A]) for (const x of this.active(s)) {
    const I = s.ins || {};
    const drain = (0.13 + (20 - x.p.a.stamina) * 0.012) * (s.mentality === 'att' ? 1.1 : 1) * (x.pos === 'GK' ? 0.3 : 1) * (1 + 0.12 * (I.press || 0) + 0.06 * (I.tempo || 0)) * mpMod(x, 'dr') * (x.mv && MOVES[x.mv] ? MOVES[x.mv].dr : 1) * ((I.runs || 0) > 0 && (WINGS.test(x.pos) || x.pos === 'DR' || x.pos === 'DL') ? 1.07 : 1);
    x.cond = Math.max(20, x.cond - drain * (s.wob && outPos(x.pos, s.wob) !== x.pos ? 1.15 : 1));
  }
  if (m % 5 === 0) { this.calc(H); this.calc(A); }
  // topa sahip olma
  const k = CAL.possK; const ph = clamp(Math.pow(H.str.mid, k) / (Math.pow(H.str.mid, k) + Math.pow(A.str.mid, k)), 0.28, 0.72);
  let att = rnd() < ph ? H : A; let def = att === H ? A : H; let counter = false;
  // önde baskı: top kapma ve hızlı hücum
  const pq = (0.03 * (1 + (def.ins.press || 0)) + this.active(def).reduce((a, x) => a + (mpRole(x).press || 0), 0) * 0.5) * clamp(def.pressQ || 1, 0.7, 1.3);
  if (pq > 0 && rnd() < pq) { def.stats.rec++; [att, def] = [def, att]; counter = true; }
  att.stats.poss++; this.vis = { s: (att.home ? 'h' : 'a'), z: 'C', k: 'pos', min: this.minute }; // 2D maç görünümü için (rastgelelik tüketmez)
  const bk = Math.min(19, Math.floor((this.half === 1 ? Math.min(m, 45) - 1 : 45 + Math.min(m - 45, 45) - 1) / 5));
  const T = this.tl[bk] || (this.tl[bk] = { hp: 0, ap: 0, hx: 0, ax: 0 }); T[att === H ? 'hp' : 'ap']++;
  this._bk = T;
  const r = rnd(); const pa = 0.40 + 0.05 * (att.ins.tempo || 0) + (counter ? 0.25 : 0);
  if (r < pa) this.attack(att, def, lab, counter);
  else if (r < pa + 0.22 * CAL.foul * (1 + 0.3 * (def.ins.press || 0))) this.foul(def, att, lab);
  else if (this.opts.commentary && rnd() < 0.10) {
    const pl = this.pickPlayer(att, x => CONTRIB[x.pos][1] + .1);
    this.log(lab, 'flow', att, tpl('build', { T: att.team.name, P: sname(pl.p) }));
  }
  // sakatlık
  for (const s of [H, A]) if (rnd() < 0.0011 * trainingOf(s.team).inj) {
    const x = this.pickPlayer(s, x => 1 + (100 - x.cond) / 40);
    if (x && !x.inj) { x.inj = true; this.log(lab, 'injury', s, tpl('inj', { P: pname(x.p) }), { pid: x.p.id }); }
  }
  // geç dakika baskısı
  if (this.opts.commentary && m >= 75 && m % 7 === 0 && H.goals !== A.goals && rnd() < 0.6) {
    const losing = H.goals < A.goals ? H : A; this.log(lab, 'flow', losing, tpl('pressure', { T: losing.team.name }).replace(/skoru korumak.*/, 'beraberlik için baskı kuruyor.'));
  }
  // değişiklikler
  for (const s of [H, A]) this.aiSubs(s, lab);
  // devre / bitiş
  if (this.half === 1 && m >= 45 + this.ext1) {
    this.log(lab, 'half', null, 'İlk yarı sona erdi. Skor ' + H.goals + '-' + A.goals + '.');
    this.half = 2; this.minute = 45;
    for (const s of [H, A]) for (const x of this.active(s)) x.cond = Math.min(100, x.cond + 6);
    this.calc(H); this.calc(A);
  } else if (this.half === 2 && m >= 90 + this.ext2) {
    this.log(lab, 'end', null, 'Maç sona erdi. ' + H.team.name + ' ' + H.goals + '-' + A.goals + ' ' + A.team.name);
    this.done = true; this.finish();
  }
  return this.events.slice(start);
};
Match.prototype.attack = function (att, def, lab, counter) {
  let ratio = att.str.att / Math.max(10, def.str.od != null ? def.str.od : def.str.def);
  const AI = att.ins || {}, DI = def.ins || {};
  const wideW = this.active(att).reduce((a, x) => a + (mpMod(x, 'cx') - 1), 0) * 0.06;
  const fl = rnd(); const wide = fl < 0.42 * FORMATIONS[att.formation].width * (1 + 0.3 * (AI.width || 0) + wideW) * (att.wideF || 1);
  if (wide) ratio *= FORMATIONS[def.formation].flankWeak * FORMATIONS[att.formation].width * (1 + 0.03 * (DI.width || 0) + 0.03 * (AI.width || 0));
  else ratio *= 1 + 0.04 * (DI.width || 0);
  if (DI.line > 0) { // önde savunma: hızlı forvetlere karşı risk
    const fw = this.active(att).filter(x => /^(ST|AMR|AML|AMC)$/.test(x.pos)); const pace = fw.length ? fw.reduce((a, x) => a + x.p.a.pace, 0) / fw.length : 12;
    const sk = this.active(def).some(x => x.pos === 'GK' && x.role === 'sk') ? 0.06 : 0;
    ratio *= 1 + clamp((pace - 12) * 0.025, -0.05, 0.15) - sk;
  } else if (DI.line < 0) ratio *= 0.96;
  if (counter) ratio *= 1.15;
  const runs = AI.runs || 0; const wings = runs ? this.wideRunners(att) : [];
  if (runs > 0 && wings.length) {
    const wp = wings.reduce((a, x) => a + x.p.a.pace * (0.75 + 0.25 * x.cond / 100), 0) / wings.length;
    if (!wide) ratio *= 1 + clamp((wp - 11) * RUNS.k, -0.03, RUNS.cap) * (DI.line > 0 ? RUNS.high : DI.line < 0 ? 0.3 : 1);
    else ratio *= 1.03;
    const wd = wings.reduce((a, x) => a + x.p.a.decisions, 0) / wings.length;
    if (!wide && rnd() < clamp(RUNS.off - (wd - 10) * 0.004, 0.015, 0.08) * (DI.line > 0 ? 1.4 : 1)) { // ofsayt
      att.stats.att++; att.stats.off = (att.stats.off || 0) + 1; if (this.vis) this.vis.k = 'off';
      if (this.opts.commentary) this.log(lab, 'flow', att, tpl('offside', { P: sname(pick(wings).p) }));
      return;
    }
  } else if (runs < 0 && wide) ratio *= 0.94;
  att.stats.att++;
  const gs = att.goals < def.goals ? CAL.trail : att.goals > def.goals ? CAL.lead : 1; // skor etkisi: geride kalan açılır, önde olan çekilir
  const lateLevel = this.minute >= 78 && this.half === 2 && att.goals === def.goals ? (att.goals ? CAL.late : (1 + CAL.late) / 2) : 1; // eşitlikte son dakikalarda risk alınmaz
  const pChance = clamp(CAL.chance * lateLevel * gs * 0.42 * Math.pow(ratio, CAL.ratioExp) * (AI.tempo > 0 ? 0.9 : AI.tempo < 0 ? 1.08 : 1) * ((AI.shoot || 0) < 0 ? LONG.patience : 1), 0.1, 0.8);
  const creator = this.pickPlayer(att, x => wide ? (x.pos.match(/^(MR|ML|AMR|AML|DR|DL)$/) ? 3 : .4) * x.p.a.crossing * mpMod(x, 'cx') : (CONTRIB[x.pos][1] * x.p.a.passing + .1) * mpMod(x, 'cr'));
  if (wide) { if (creator && creator.pos.endsWith('L')) att.stats.zL++; else att.stats.zR++; } else att.stats.zC++;
  this.vis = { s: (att.home ? 'h' : 'a'), z: wide ? (creator && creator.pos.endsWith('L') ? 'L' : 'R') : 'C', k: 'att', min: this.minute };
  if (this.opts.commentary && rnd() < 0.35) {
    const side = wide ? (creator.pos.endsWith('L') ? 'attackL' : 'attackR') : 'attackC';
    this.log(lab, 'chance', att, tpl(side, { T: att.team.name, P: sname(creator.p) }));
  }
  if (rnd() < pChance) {
    if (rnd() < 0.0175) return this.penalty(att, def, lab);
    if (!wide && (AI.shoot || 0) > 0 && rnd() < LONG.early * (DI.line < 0 ? 0.4 : 1)) return this.shot(att, def, lab, creator, 'long'); // aceleci şut
    this.shot(att, def, lab, creator, wide ? 'cross' : 'open');
  } else {
    const ls = LONG.base * (AI.shoot > 0 ? LONG.hi * (DI.line < 0 ? LONG.deep : 1) : AI.shoot < 0 ? LONG.lo : 1) * (DI.line < 0 ? 1.3 : 1) * (att.mentality === 'att' ? 1.15 : 1);
    if (rnd() < ls) return this.shot(att, def, lab, creator, 'long');
    if (rnd() < 0.16 * CAL.cor) this.corner(att, def, lab);
    else if (this.opts.commentary && rnd() < 0.12) {
      const d = this.pickPlayer(def, x => CONTRIB[x.pos][0] + .05);
      this.log(lab, 'flow', def, tpl('stop', { D: sname(d.p) }));
    }
  }
};
const WINGS = /^(MR|ML|AMR|AML)$/;
// Uzaktan şut katsayıları (denge testiyle ayarlandı): base = başarısız atakta deneme olasılığı
const RUNS = { k: 0.025, cap: 0.14, high: 2.4, off: 0.04 };
const LONG = { base: 0.22, hi: 1.5, deep: 1.5, patience: 1.1, lo: 0.25, early: 0.12, on: [0.14, 0.014, 0.42], goal: 0.2, blk: 0.3 };
const HOME_ADV = 1.07; // bkz. CAL.home
// Gerçek veri kalibrasyonu (football-data.co.uk, 2021-22…2025-26, 5 lig × 5 sezon; Opta uzaktan şut payı): bkz. REAL_STATS
const CAL = { gridK: 0.3, wobK: 1.6, dayF: 0.6, home: HOME_ADV, possK: 1.85, trail: 1.12, lead: 0.95, ratioExp: 0.97, yel2: 0.26, corSh: 0.2, chance: 0.715, on: 0.93, goal: 1.58, cor: 1.47, yel: 1.52, red: 0.45, foul: 1.15, late: 0.88, lg: { ENG: 0.855, ESP: 0.855, ITA: 0.91, GER: 1.115, TUR: 1.07 } };
const LONG_W = { ST: 1.4, AMC: 3, AMR: 2.2, AML: 2.2, MC: 2.6, MR: 1.6, ML: 1.6, DM: 1.5, DR: .5, DL: .5, DC: .35, GK: 0 };
Match.prototype.shooterSkill = function (x, kind) {
  const a = x.p.a; const base = kind === 'header' ? a.heading * .6 + a.strength * .2 + a.positioning * .2 : kind === 'long' ? a.technique * .45 + a.finishing * .35 + a.composure * .2 : a.finishing * .55 + a.composure * .25 + a.technique * .2;
  return base * familiarity(x.p.pos, x.pos) * (0.75 + 0.25 * x.cond / 100);
};
Match.prototype.gkSkill = function (s) { const g = this.gk(s); if (!g) return 5; const a = g.p.a; return (g.pos === 'GK' ? (a.handling + a.reflexes + a.oneOnOne) / 3 : 4) * (0.85 + 0.15 * g.cond / 100) * (0.97 + staffR(s.team).g * 0.003) * (s.gkUp ? 0.85 : 1); };
Match.prototype.shot = function (att, def, lab, creator, kind) {
  if (kind === 'long') return this.longShot(att, def, lab, creator);
  const header = kind === 'cross' && rnd() < 0.45 || kind === 'corner';
  // arka direk: ortada karşı kanattaki oyuncu (arkaya koşu talimatıyla) öne çıkar
  const far = kind === 'cross' && (att.ins.runs || 0) > 0 && creator ? (creator.pos.endsWith('L') ? 'R' : 'L') : null;
  const shooter = this.pickPlayer(att, x => (kind === 'corner' ? (x.pos === 'DC' ? 3 : SHOOT_W[x.pos]) : SHOOT_W[x.pos]) * Math.sqrt(header ? x.p.a.heading : x.p.a.finishing) * (x === creator ? .3 : 1) * mpMod(x, header ? 'hd' : 'sh') * (far && WINGS.test(x.pos) && x.pos.endsWith(far) ? 2.6 : 1));
  if (!shooter) return;
  const isFar = !!(far && WINGS.test(shooter.pos) && shooter.pos.endsWith(far));
  if (isFar && this.opts.commentary && rnd() < 0.5) this.log(lab, 'chance', att, tpl('farPost', { P: sname(shooter.p) }).trim());
  if (this.vis) this.vis.k = 'shot';
  this._kind = isFar ? 'farpost' : kind === 'corner' ? 'corner' : header ? 'header' : kind || 'open';
  if (G._bal) G._bal.cur.shots[this._kind] = (G._bal.cur.shots[this._kind] || 0) + 1;
  att.stats.shots++;
  const sk = this.shooterSkill(shooter, header ? 'header' : 'shot');
  if (rnd() < 0.17) { // blok
    this.addXg(att, 0.03); this.rec(att, shooter, this._kind, 'block', 0.03);
    if (this.opts.commentary) this.log(lab, 'shot', att, tpl('shotBlock', { P: sname(shooter.p) }));
    if (rnd() < 0.4 * CAL.cor) this.corner(att, def, lab);
    return;
  }
  const pOn = clamp(0.2 + 0.022 * sk, 0.2, 0.68) * CAL.on;
  const gs = this.gkSkill(def);
  const pGoal = clamp(0.27 * Math.pow(sk / Math.max(3, gs), 0.8) * (header ? 0.9 : 1) * CAL.goal * this.lgf, 0.08, 0.7);
  const xgv = 0.98 * pOn * pGoal; this.addXg(att, xgv); // dönen top/korner devamı payıyla
  if (rnd() < pOn) {
    att.stats.sot++;
    if (rnd() < pGoal) {
      this.rec(att, shooter, this._kind, 'goal', xgv);
      const assister = creator && creator !== shooter && rnd() < 0.75 ? creator : null;
      this.goal(att, def, lab, shooter, assister, header ? 'GOL! {P} kafayla filelere gönderdi!' : null);
    } else {
      this.rec(att, shooter, this._kind, 'save', xgv);
      def.stats.saves++; const g = this.gk(def); if (g) g.rating += 0.25; if (this.vis) this.vis.k = 'save';
      this.log(lab, 'save', att, tpl('save', { P: sname(shooter.p), K: sname(g && g.p) }));
      shooter.rating += 0.05;
      if (rnd() < 0.3 * CAL.cor) this.corner(att, def, lab);
    }
  } else {
    this.rec(att, shooter, this._kind, 'miss', xgv);
    if (rnd() < 0.05) this.log(lab, 'shot', att, tpl('post', { P: sname(shooter.p) }));
    else this.log(lab, 'shot', att, tpl('shotMiss', { P: sname(shooter.p) }));
  }
};
// Kanat koşucuları: kanat oyuncuları; yoksa (5'li savunma) kanat bekleri
Match.prototype.wideRunners = function (s) { const w = this.active(s).filter(x => WINGS.test(x.pos)); return w.length ? w : this.active(s).filter(x => x.pos === 'DR' || x.pos === 'DL'); };
Match.prototype.longShot = function (att, def, lab, creator) {
  const shooter = this.pickPlayer(att, x => LONG_W[x.pos] * Math.sqrt(x.p.a.technique * x.p.a.finishing) / 10 * (x === creator ? .6 : 1));
  if (!shooter) return; att.stats.shots++; att.stats.long = (att.stats.long || 0) + 1; this._kind = 'long'; this.vis = { s: (att.home ? 'h' : 'a'), z: 'C', k: 'long', min: this.minute };
  if (G._bal) G._bal.cur.shots.long = (G._bal.cur.shots.long || 0) + 1;
  const sk = this.shooterSkill(shooter, 'long');
  if (rnd() < LONG.blk) { this.addXg(att, 0.008); this.rec(att, shooter, 'long', 'block', 0.008); if (this.opts.commentary) this.log(lab, 'shot', att, tpl('shotBlock', { P: sname(shooter.p) })); if (rnd() < 0.45 * CAL.cor) this.corner(att, def, lab); return; }
  const pOn = clamp(LONG.on[0] + LONG.on[1] * sk, LONG.on[0], LONG.on[2]);
  const pGoal = clamp(LONG.goal * Math.pow(sk / Math.max(3, this.gkSkill(def)), 1.1) * this.lgf, 0.03, 0.25);
  this.addXg(att, pOn * pGoal);
  if (this.opts.commentary) this.log(lab, 'shot', att, tpl('long', { P: sname(shooter.p) }));
  if (rnd() < pOn) {
    att.stats.sot++;
    if (rnd() < pGoal) { this.rec(att, shooter, 'long', 'goal', pOn * pGoal); att.stats.longG = (att.stats.longG || 0) + 1; return this.goal(att, def, lab, shooter, null, 'GOL! {P} ceza sahası dışından muhteşem bir vuruş!'); }
    this.rec(att, shooter, 'long', 'save', pOn * pGoal);
    def.stats.saves++; const g = this.gk(def); if (g) g.rating += 0.15;
    if (rnd() < 0.35 * CAL.cor) this.corner(att, def, lab);
  } else this.rec(att, shooter, 'long', 'miss', pOn * pGoal);
};
Match.prototype.rec = function (att, who, kind, res, xg) { this.shots.push({ s: att.home ? 'h' : 'a', m: this.minute, k: kind, r: res, x: Math.round(xg * 1000) / 1000, p: sname(who.p), i: who.p.id }); }; // yalnızca görsel kayıt: rastgelelik tüketmez
Match.prototype.addXg = function (s, v) { s.stats.xg += v; if (this._bk) this._bk[s === this.h ? 'hx' : 'ax'] += v; };
Match.prototype.snap = function () { const f = s => ({ poss: s.stats.poss, xg: s.stats.xg, shots: s.stats.shots, att: s.stats.att }); return { h: f(this.h), a: f(this.a) }; };
Match.prototype.mark = function (s, type, text) { this.marks.push({ min: this.label(this.minute), m: this.minute + (this.half === 2 ? 0 : 0), half: this.half, side: s ? (s.home ? 'h' : 'a') : null, type, text, snap: this.snap() }); };
Match.prototype.goal = function (att, def, lab, shooter, assister, txt) {
  this.vis = Object.assign(this.vis || { z: 'C' }, { s: (att.home ? 'h' : 'a'), k: 'goal', min: this.minute });
  att.goals++; shooter.goals++; shooter.rating += 1.0;
  if (assister) { assister.assists++; assister.rating += 0.5; }
  const g = this.gk(def); if (g) g.rating -= 0.3;
  for (const x of this.active(def)) if (POS_GROUP[x.pos] === 'D') x.rating -= 0.12;
  let t = txt ? txt.replace('{P}', pname(shooter.p)) : tpl('goal', { P: pname(shooter.p) });
  { const gd = att.goals - def.goals, tg = []; if (att.goals + def.goals === 1) tg.push('opener'); if (gd === 0) tg.push('equalizer'); if (gd === 1 && att.goals - 1 === def.goals && att.goals + def.goals > 1) tg.push('lead'); if (gd === 1 && this.minute >= 85) tg.push('winner'); if (shooter.goals === 3) tg.push('hattrick'); if (this.minute > 80) tg.push('late');
    if (tg.length) t += tpl('goalCtx', {}, tg); }
  if (assister) t += tpl('assist', { A: sname(assister.p) });
  this.scorers.push({ side: att.home ? 'h' : 'a', pid: shooter.p.id, name: sname(shooter.p), min: lab });
  this.mark(att, 'goal', sname(shooter.p));
  this.log(lab, 'goal', att, t, { pid: shooter.p.id });
  if (G._bal) { const k = this._kind || 'open'; G._bal.cur.goals[k] = (G._bal.cur.goals[k] || 0) + 1; }
  if (!this._var && rnd() < 0.035) this._var = { att, def, shooter, assister, n: 1 };
};
Match.prototype.resolveVar = function () {
  const v = this._var; this._var = null; if (!v) return;
  const { att, def, shooter, assister } = v; att.goals--; shooter.goals--; shooter.rating -= 1.0; if (assister) { assister.assists--; assister.rating -= 0.5; }
  const g = this.gk(def); if (g) g.rating += 0.3; for (const x of this.active(def)) if (POS_GROUP[x.pos] === 'D') x.rating += 0.12;
  for (let i = this.scorers.length - 1; i >= 0; i--) if (this.scorers[i].pid === shooter.p.id) { this.scorers.splice(i, 1); break; }
  for (let i = this.marks.length - 1; i >= 0; i--) if (this.marks[i].type === 'goal') { this.marks.splice(i, 1); break; }
  if (G._bal) G._bal.cur.vars++;
  this.log(this.label(this.minute), 'var', att, 'VAR incelemesi: gol ' + pick(['ofsayt', 'faul', 'elle oynama']) + ' gerekçesiyle iptal edildi (' + sname(shooter.p) + ')! Skor ' + this.h.goals + '-' + this.a.goals + '.');
};
Match.prototype.corner = function (att, def, lab) {
  this.vis = { s: (att.home ? 'h' : 'a'), z: this.vis && this.vis.z !== 'C' ? this.vis.z : (this.minute % 2 ? 'L' : 'R'), k: 'cor', min: this.minute };
  att.stats.corners++;
  if (this.opts.commentary && rnd() < .7) this.log(lab, 'corner', att, tpl('corner', { T: att.team.name }));
  if (rnd() < CAL.corSh) this.shot(att, def, lab, this.pickPlayer(att, x => x.p.a.crossing), 'corner');
};
Match.prototype.penalty = function (att, def, lab) { this._kind = 'pen'; if (G._bal) G._bal.cur.shots.pen = (G._bal.cur.shots.pen || 0) + 1;
  this.log(lab, 'pen', att, tpl('pen', { T: att.team.name }));
  att.stats.shots++;
  const taker = this.active(att).filter(x => x.pos !== 'GK' && !x.inj).sort((a, b) => (b.p.a.finishing + b.p.a.composure) - (a.p.a.finishing + a.p.a.composure))[0];
  if (!taker) return;
  this.addXg(att, 0.76);
  if (rnd() < 0.66 + taker.p.a.composure * 0.006) { att.stats.sot++; this.rec(att, taker, 'pen', 'goal', 0.76); this.goal(att, def, lab, taker, null, 'GOL! {P} penaltıyı gole çevirdi!'); }
  else { this.rec(att, taker, 'pen', 'save', 0.76); const g = this.gk(def); if (rnd() < .6) { att.stats.sot++; def.stats.saves++; if (g) g.rating += .6; } this.log(lab, 'save', att, tpl('penMiss', { P: sname(taker.p), K: sname(g && g.p) })); }
};
Match.prototype.foul = function (def, att, lab) {
  this.vis = { s: (att.home ? 'h' : 'a'), z: 'C', k: 'foul', min: this.minute };
  const d = this.pickPlayer(def, x => CONTRIB[x.pos][0] + .2 + (x.p.a.tackling < 10 ? .3 : 0));
  if (!d) return;
  def.stats.fouls++;
  const r = rnd();
  if (r < 0.003 * CAL.red) { this.sendOff(def, d, lab, false); }
  else if (r < 0.003 * CAL.red + 0.127 * CAL.yel * (d.yc ? CAL.yel2 : 1)) { // sarısı olan oyuncu temkinli oynar
    d.yc++; def.stats.yc++; d.rating -= 0.3;
    if (d.yc >= 2) this.sendOff(def, d, lab, true);
    else this.log(lab, 'yellow', def, tpl('yellow', { D: pname(d.p) }), { pid: d.p.id });
  } else if (this.opts.commentary && rnd() < 0.3) this.log(lab, 'foul', def, tpl('foul', { D: sname(d.p) }));
  if (!d.off && rnd() < 0.09) { // tehlikeli serbest vuruş
    const tk = this.active(att).filter(x => x.pos !== 'GK').sort((a, b) => (b.p.a.technique + b.p.a.finishing) - (a.p.a.technique + a.p.a.finishing))[0];
    if (!tk) return;
    att.stats.shots++; const fxg = 0.38 * (0.18 + tk.p.a.technique * 0.004); this.addXg(att, fxg);
    if (rnd() < 0.38) {
      att.stats.sot++;
      if (rnd() < 0.18 + tk.p.a.technique * 0.004) { this.rec(att, tk, 'long', 'goal', fxg); this.goal(att, def, lab, tk, null, 'GOL! {P} serbest vuruştan muhteşem bir gol attı!'); }
      else { this.rec(att, tk, 'long', 'save', fxg); def.stats.saves++; const g = this.gk(def); this.log(lab, 'save', att, tpl('save', { P: sname(tk.p), K: sname(g && g.p) })); }
    } else this.log(lab, 'shot', att, tpl('fk', { P: sname(tk.p) }) + ' Top auta gitti.'), this.rec(att, tk, 'long', 'miss', fxg);
  }
};
Match.prototype.sendOff = function (s, x, lab, second) {
  x.off = true; x.red = true; s.stats.rc++; x.rating -= 1.5;
  this.log(lab, 'red', s, tpl(second ? 'second' : 'red', { D: pname(x.p) }), { pid: x.p.id });
  if (x.pos === 'GK') { // sahadaki bir oyuncu kaleye geçer veya yedek kaleci girer
    const bgk = s.bench.map(id => G.players[id]).find(p => p && p.pos === 'GK');
    if (bgk && s.subs < 3) {
      const out = this.active(s).filter(m => m.pos !== 'GK').sort((a, b) => a.rating - b.rating)[0];
      if (out) this.doSub(s, out, bgk, lab, 'GK');
    } else { const m = this.active(s).sort((a, b) => a.rating - b.rating)[0]; if (m) m.pos = 'GK'; }
  }
  this.calc(s);
};
Match.prototype.doSub = function (s, out, inP, lab, pos) {
  if (s.subs >= 3 || !inP) return false;
  const idx = s.bench.indexOf(inP.id); if (idx < 0) return false;
  s.bench.splice(idx, 1); s.subs++;
  out.off = true; out.subbed = true; s.used.push(out);
  const nm = mkMP(inP, pos || out.pos, pos && pos !== out.pos ? null : out.role); nm.start = false; nm.minIn = this.minute; nm.mv = pos && pos !== out.pos ? null : out.mv || null;
  if (s.team.id === G.userTeam) this.mark(s, 'sub', sname(inP) + ' ↔ ' + sname(out.p));
  s.on.push(nm);
  this.log(lab, 'sub', s, s.team.name + ' oyuncu değişikliğine gitti: ' + sname(inP) + ' oyuna girdi, ' + sname(out.p) + ' çıktı.');
  this.calc(s); return true;
};
Match.prototype.aiSubs = function (s, lab) {
  const isUser = s.team.id === G.userTeam;
  if (s.subs >= 3) return;
  const bench = s.bench.map(id => G.players[id]).filter(Boolean);
  if (!bench.length) return;
  const best = (pos) => bench.slice().sort((a, b) => slotRating(b, pos) - slotRating(a, pos))[0];
  // sakatlar (kullanıcı için de asistan yapar)
  const inj = this.active(s).find(x => x.inj);
  if (inj) { const pos = inj.pos; const b = pos === 'GK' ? bench.find(p => p.pos === 'GK') || best(pos) : best(pos); this.doSub(s, inj, b, lab, pos); return; }
  if (!isUser && this.half === 2 && !s.reacted) {
    const o = s === this.h ? this.a : this.h; const m = this.minute;
    if (m >= 68 && s.goals < o.goals) { s.reacted = true; this.setTactics(s.home ? 'h' : 'a', null, 'att', { press: 1, tempo: 1, width: 1, line: 1 }); }
    else if (m >= 80 && s.goals === o.goals + 1) { s.reacted = true; this.setTactics(s.home ? 'h' : 'a', null, 'def', { press: -1, tempo: -1, width: -1, line: -1 }); }
  }
  if (isUser && this.half === 2 && !s.planDone) {
    const pl = matchPlanOf(s.team); const o = s === this.h ? this.a : this.h; const m = this.minute;
    if (pl.trail && s.goals < o.goals && m >= (pl.trail === 2 ? 50 : 65)) { s.planDone = true; this.setTactics(s.home ? 'h' : 'a', null, 'att', { press: 1, tempo: 1, width: 1, line: 1 }); this.log(lab, 'flow', s, 'Maç planı devrede: ' + s.team.name + ' hücuma yükleniyor.'); }
    else if (pl.lead && s.goals > o.goals && m >= (pl.lead === 2 ? 60 : 75)) { s.planDone = true; this.setTactics(s.home ? 'h' : 'a', null, 'def', { press: -1, tempo: -1, width: -1, line: -1 }); this.log(lab, 'flow', s, 'Maç planı devrede: ' + s.team.name + ' skoru korumaya geçti.'); }
  }
  if (isUser && !this.opts.userAutoSubs) return;
  const m = this.minute;
  if (this.half === 2 && (m === 60 || m === 70 || m === 80)) {
    const tired = this.active(s).filter(x => x.pos !== 'GK').sort((a, b) => (a.cond + a.rating * 6) - (b.cond + b.rating * 6))[0];
    if (tired && (tired.cond < 72 || tired.rating < 6.0)) { const b = best(tired.pos); if (b && slotRating(b, tired.pos) > slotRating(tired.p, tired.pos) * 0.82) this.doSub(s, tired, b, lab); }
  }
};
Match.prototype.setTactics = function (side, formation, mentality, ins, wob) {
  const s = side === 'h' ? this.h : this.a;
  if (wob !== undefined) s.wob = WOB[wob] ? wob : null;
  if (ins) s.ins = Object.assign({}, s.ins, ins);
  if (formation && formation !== s.formation) {
    s.formation = formation;
    const slots = FORMATIONS[formation].slots.slice(); const act = this.active(s);
    // mevcut oyuncuları yeni slotlara en iyi şekilde dağıt
    const pairs = []; slots.forEach((sl, si) => act.forEach(x => pairs.push([si, x, slotRating(x.p, sl) + (x.pos === 'GK' && sl === 'GK' ? 999 : 0)])));
    pairs.sort((a, b) => b[2] - a[2]); const fs = new Set(), fx = new Set();
    for (const [si, x] of pairs) { if (fs.has(si) || fx.has(x)) continue; fs.add(si); fx.add(x); x.pos = slots[si]; x.mv = null; }
  }
  if (mentality) s.mentality = mentality;
  this.calc(s);
  const I = s.ins || {}; const it = INSTR_KEYS.filter(k => I[k]).map(k => INSTR[k].name + ' ' + INSTR[k].opts[I[k] + 1].toLocaleLowerCase('tr')).join(', ');
  const txt = s.formation + ', ' + MENTALITY[s.mentality].name + (it ? ' · ' + it : '');
  this.log(this.label(this.minute), 'info', s, s.team.name + ' taktik değiştirdi: ' + txt + '.');
  const last = this.marks[this.marks.length - 1];
  if (last && last.type === 'tac' && last.side === (s.home ? 'h' : 'a') && last.m === this.minute && last.half === this.half) this.marks.pop();
  this.mark(s, 'tac', txt);
};
Match.prototype.userSub = function (side, outPid, inPid) {
  const s = side === 'h' ? this.h : this.a;
  const out = this.active(s).find(x => x.p.id === outPid); const inP = G.players[inPid];
  if (!out || !inP) return false;
  return this.doSub(s, out, inP, this.label(this.minute));
};
Match.prototype.runToEnd = function () { while (!this.done) this.step(); return this; };
Match.prototype.allMP = function (s) { return s.on.concat(s.used.filter(u => !s.on.includes(u))); };
Match.prototype.finish = function () {
  if (this._var) this.resolveVar();
  if (G._bal) balMatch(this);
  const H = this.h, A = this.a; const tot = H.stats.poss + A.stats.poss || 1;
  H.stats.possPct = Math.round(H.stats.poss / tot * 100); A.stats.possPct = 100 - H.stats.possPct;
  for (const [s, o] of [[H, A], [A, H]]) {
    const res = s.goals > o.goals ? 1 : s.goals < o.goals ? -1 : 0;
    for (const x of this.allMP(s)) {
      x.rating += res * 0.3 + gauss() * 0.35 + (slotRating(x.p, x.pos) - 65) / 45;
      if (o.goals === 0 && (x.pos === 'GK' || POS_GROUP[x.pos] === 'D')) x.rating += 0.4;
      x.rating = clamp(Math.round(x.rating * 10) / 10, 3, 10);
    }
  }
  const all = this.allMP(H).concat(this.allMP(A));
  this.motm = all.slice().sort((a, b) => b.rating - a.rating)[0];
  this.result = { hg: H.goals, ag: A.goals };
};

// Sonuçları oyuncu/takım verisine işle
function applyMatch(mt, fixture) {
  fixture.hg = mt.h.goals; fixture.ag = mt.a.goals;
  const cs = x => [x.possPct, x.shots, x.sot, x.corners, x.fouls, x.yc, x.rc];
  fixture.s = [cs(mt.h.stats), cs(mt.a.stats)];
  fixture.sc = mt.scorers.map(x => [x.side, x.name, x.min]);
  const L = leagueOf(mt.h.team.id);
  updTable(L, mt.h.team.id, mt.h.goals, mt.a.goals); updTable(L, mt.a.team.id, mt.a.goals, mt.h.goals);
  applyPlayers(mt, true);
}
// Oyuncu güncellemeleri; kupa maçlarında lig istatistikleri (maç, gol, sarı kart birikimi) işlenmez
function applyPlayers(mt, league) {
  const pend = G._pending || (G._pending = []);
  for (const s of [mt.h, mt.a]) {
    const res = s.goals > (s === mt.h ? mt.a : mt.h).goals ? 1 : s.goals === (s === mt.h ? mt.a : mt.h).goals ? 0 : -1;
    const playedIds = new Set();
    for (const x of mt.allMP(s)) {
      const p = x.p; playedIds.add(p.id);
      pushPT(p, x.start ? 1 : 0.5);
      p.career.apps++; p.career.goals += x.goals;
      if (league) { p.lastR = { s: G.season, w: G.week, r: x.rating }; p.st.apps++; p.st.goals += x.goals; p.st.assists += x.assists; p.st.rSum += x.rating; p.st.rN++; }
      else { p.st.cupApps = (p.st.cupApps || 0) + 1; p.st.cupGoals = (p.st.cupGoals || 0) + x.goals; }
      p.ratings.push(x.rating); if (p.ratings.length > 5) p.ratings.shift();
      p.form = p.ratings.reduce((a, b) => a + b, 0) / p.ratings.length;
      p.cond = Math.round(x.cond);
      p.morale = clamp(p.morale + res * 4 + (x.rating - 6.5) * 3, 5, 100);
      if (x.yc && !x.red && league) { p.st.yc++; p.ycCount++; if (p.ycCount >= 5) { pend.push({ pid: p.id, ban: 1 }); p.ycCount = 0; } }
      if (x.red) { p.st.rc++; pend.push({ pid: p.id, ban: x.yc >= 2 ? 1 : ri(2, 3) }); }
      if (x.inj) pend.push({ pid: p.id, inj: wpick([1, 1, 2, 2, 3, 4, 6, 9], () => 1) });
      if (mt.motm === x && league) p.st.motm++;
    }
    for (const pid of s.team.players) if (!playedIds.has(pid)) { const p = G.players[pid]; if (available(p)) pushPT(p, 0); }
  }
}
function updTable(L, id, gf, ga) {
  const r = L.table[id]; r.p++; r.gf += gf; r.ga += ga;
  if (gf > ga) { r.w++; r.pts += 3; r.form.push('G'); } else if (gf === ga) { r.d++; r.pts++; r.form.push('B'); } else { r.l++; r.form.push('M'); }
  if (r.form.length > 5) r.form.shift();
}

// ---------------------------------------------------------------- HAFTA DÖNGÜSÜ
function prepareUserMatch() {
  const f = userFixture(); if (!f) return null;
  return new Match(G.teams[f.h], G.teams[f.a], { commentary: true, userAutoSubs: !!G.autoSubs, neutral: !!f.neutral, cup: f.cup ? f.cupName : null, euro: !!f.euro });
}
function playWeek(userMatch) {
  if (G.week >= SEASON_WEEKS) return null;
  const w = G.week; const results = {};
  // hafta içi: Avrupa maçları (kullanıcının Avrupa maçıysa yalnız hafta içi oynanır, hafta sonu lig maçı ayrıca hazırlanır)
  if (!euroDone(w)) { const mid = !!(userMatch && userMatch.opts.euro); playEuroWeek(w, mid ? userMatch : null); if (mid) return { midweek: true }; }
  G._pending = [];
  for (const L of G.leagues) {
    results[L.id] = [];
    for (const f of (L.fixtures[w] || [])) {
      let mt;
      if (userMatch && (f.h === G.userTeam || f.a === G.userTeam)) { mt = userMatch; if (!mt.done) mt.runToEnd(); }
      else mt = new Match(G.teams[f.h], G.teams[f.a], { commentary: f.h === G.userTeam || f.a === G.userTeam }).runToEnd();
      applyMatch(mt, f);
      results[L.id].push(f);
      if (f.h === G.userTeam || f.a === G.userTeam) userResult(mt);
    }
  }
  playCupWeek(w, userMatch);
  weeklyEconomy(w);
  if (G.userTeam) mediaWeekly(w);
  // haftalık güncellemeler: önce mevcut ceza/sakatlık sayaçlarını düşür, sonra yenileri uygula
  for (const id in G.players) {
    const p = G.players[id];
    if (p.ban > 0) p.ban--;
    if (p.inj > 0) { p.inj--; if (p.inj === 0) recoverFromInjury(p); }
    const tr = p.team && G.teams[p.team] ? trainingOf(G.teams[p.team]) : TRAINING.normal;
    p.cond = Math.min(100, p.cond + 28 + (p.a.stamina - 10) * 0.6 + tr.rec + (p.team && G.teams[p.team] ? (staffR(G.teams[p.team]).f - 10) * 0.5 : 0));
    p.morale += (70 - p.morale) * 0.05;
    if (p.team && p.age <= 23) { p.trA = (p.trA || 0) + tr.dev; p.trN = (p.trN || 0) + 1; }
  }
  for (const e of G._pending) {
    const p = G.players[e.pid];
    if (e.ban) { p.ban += e.ban; if (p.team === G.userTeam) pushNews(pname(p) + ' ' + e.ban + ' maç cezalı.'); }
    if (e.inj) { const len = Math.round(e.inj * (p.team && G.teams[p.team] ? trainingOf(G.teams[p.team]).injLen * trainFacEffect(G.teams[p.team]).injLen * (1.1 - staffR(G.teams[p.team]).f * 0.01) : 1)) || 1; p.inj = Math.max(p.inj, len); p.injLen = Math.max(p.injLen || 0, len); if (p.team === G.userTeam) pushNews(pname(p) + ' sakatlandı (' + len + ' hafta).'); }
  }
  delete G._pending;
  if (G.userTeam) { teWeekly(); storyWeekly(w); }
  weeklyMorale();
  if (w === MID_SEASON_DEV) for (const id in G.players) develop(G.players[id], 0.5);
  G.week++; if (G.userTeam) scoutWeekly();
  weeklyTransfers(); aiPreContracts(); if (G.userTeam) agentWeekly();
  // değerler
  if (G.week % 4 === 0) for (const id in G.players) { const p = G.players[id]; p.value = valueOf(p); }
  for (const id in G.teams) if (id !== G.userTeam) autoSelect(G.teams[id]);
  if (G.week >= SEASON_WEEKS) G.phase = 'seasonEnd';
  return results;
}
// Tatil: yardımcı antrenör haftaları yönetir (kadro seçimi, otomatik değişiklik); teklifler cevapsız kalır, transfer yapılmaz. Kötü seri veya sakatlık krizinde geri çağırır.
function vacation(weeks) {
  const t = G.teams[G.userTeam]; if (!t || G.week >= SEASON_WEEKS || G.phase === 'seasonEnd') return { ok: false, msg: 'Tatile çıkılamaz.', weeks: [] };
  weeks = clamp(Math.round(weeks) || 1, 1, SEASON_WEEKS); const out = []; let losses = 0, stop = '';
  G.vac = true;
  try {
    for (let i = 0; i < weeks; i++) {
      if (G.week >= SEASON_WEEKS) break;
      autoSelect(t, true); const w = G.week; let m = userFixture() ? prepareUserMatch() : null; if (m) m.opts.userAutoSubs = true;
      let r = playWeek(m); if (r && r.midweek) { autoSelect(t, true); m = userFixture() ? prepareUserMatch() : null; if (m) m.opts.userAutoSubs = true; r = playWeek(m); }
      if (m && m.done) { const us = m.h.team.id === G.userTeam ? m.h : m.a, th = us === m.h ? m.a : m.h; const res = us.goals > th.goals ? 'G' : us.goals < th.goals ? 'M' : 'B'; losses = res === 'M' ? losses + 1 : 0; out.push({ w, opp: th.team.name, gf: us.goals, ga: th.goals, res, home: us === m.h }); } else out.push({ w, opp: null });
      if (G.week >= SEASON_WEEKS) { stop = 'Sezon bitti.'; break; }
      if (losses >= 3) { stop = 'Yardımcı antrenör: üst üste 3 yenilgi, sizi geri çağırdı.'; break; }
      const inj = t.players.filter(id => G.players[id] && G.players[id].inj > 0).length; if (inj >= 5) { stop = 'Yardımcı antrenör: ' + inj + ' sakat oyuncu var, sizi geri çağırdı.'; break; }
    }
  } finally { delete G.vac; }
  const pts = out.reduce((a, x) => a + (x.res === 'G' ? 3 : x.res === 'B' ? 1 : 0), 0), n = out.filter(x => x.res).length;
  pushNews('Tatil bitti: yardımcı antrenör ' + n + ' maçta ' + pts + ' puan topladı.' + (stop ? ' ' + stop : ''));
  return { ok: true, weeks: out, pts, n, stop, ended: G.week >= SEASON_WEEKS };
}
function summarizeMatch(mt) {
  const side = s => ({
    id: s.team.id, name: s.team.name, goals: s.goals, stats: Object.assign({}, s.stats, { xg: Math.round(s.stats.xg * 100) / 100 }), formation: s.formation, ins: s.ins,
    players: mt.allMP(s).map(x => ({ pid: x.p.id, name: sname(x.p), pos: x.pos, rating: x.rating, goals: x.goals, assists: x.assists, start: x.start, red: !!x.red, yc: x.yc, inj: x.inj })),
  });
  const tie = mt.tie;
  return { tl: mt.tl.map(b => b ? [b.hp, b.ap, Math.round(b.hx * 100) / 100, Math.round(b.ax * 100) / 100] : [0, 0, 0, 0]), marks: mt.marks.map(x => ({ min: x.min, half: x.half, side: x.side, type: x.type, text: x.text, snap: x.snap })), end: mt.snap(),
    h: side(mt.h), a: side(mt.a), events: mt.events.filter(e => e.type !== 'flow').slice(-80), shots: mt.shots, scorers: mt.scorers, motm: mt.motm ? { name: pname(mt.motm.p), rating: mt.motm.rating } : null, week: G.week + 1, season: G.season,
    cup: tie ? { name: tie.cupName, round: tie.round, pen: tie.pen || null, win: tie.win, euro: tie.euro || null, g: tie.g != null ? tie.g : null, leg: tie.leg, agg: tie.agg || null, w: tie.w } : null };
}

// ---------------------------------------------------------------- TRANSFER
const WIN_SUMMER_END = PRESEASON + 2, WIN_WINTER = [19, 22];
function windowOpen() { return G.week <= WIN_SUMMER_END || (G.week >= WIN_WINTER[0] && G.week <= WIN_WINTER[1]); }
function windowName() { return G.week <= WIN_SUMMER_END ? (G.week < PRESEASON ? 'Hazırlık dönemi · yaz transferleri' : 'Yaz transfer dönemi') : (G.week >= WIN_WINTER[0] && G.week <= WIN_WINTER[1]) ? 'Ara transfer dönemi' : null; }
function nextWindowWeek() { return G.week < WIN_WINTER[0] ? WIN_WINTER[0] : null; } // null: gelecek sezon başı
function squadOf(t) { return t.players.map(id => G.players[id]); }
function isKeyPlayer(p) {
  const t = G.teams[p.team]; if (!t) return false;
  const top = squadOf(t).sort((a, b) => ability(b) - ability(a)).slice(0, 4).map(x => x.id);
  return top.includes(p.id);
}
function askingPrice(p, ai) {
  const t = G.teams[p.team]; const v = valueOf(p); if (!t) return 0;
  let f = isKeyPlayer(p) ? 1.45 : 1.12;
  const rf = ai ? 1 : 1 + (clamp((0.55 + 0.008 * t.rep) / 1.07, 0.82, 1.2) - 1) * (CAL.repAsk == null ? 1 : CAL.repAsk); // kulüp itibarı: alt ligdeki küçük kulüp aynı oyuncuyu daha ucuz satar (gizli cevher avı)
  f *= rf;
  if (p.listed) f = 0.9 * (1 + (rf - 1) * 0.5);
  if (p.wantsOut) f *= 0.85; // transfer talep eden oyuncu
  if (p.contract <= 1) f *= 0.85;
  if (p.sellOn && p.sellOn.to !== G.userTeam) f *= 1 + p.sellOn.pct * 0.6; // satıştan pay borcu: kulüp zarar etmemek için daha çok ister
  return roundMoney(v * f);
}
function negKey(pid) { return G.season + ':' + (G.week <= WIN_SUMMER_END ? 'S' : 'W') + ':' + pid; }
const BID_TRIES = 3, CT_TRIES = 4;
// Pazarlık durumu: kalan normal deneme, son teklif hakkı, kapandı mı
function negInfo(pid, kind) {
  const p = G.players[pid]; const renewing = p && p.team === G.userTeam;
  const k = kind === 'ct' ? 'C:' + negKey(pid) : negKey(pid); const n = G.negotiations[k] || { attempts: 0 };
  const max = kind === 'ct' ? CT_TRIES : BID_TRIES; void renewing;
  return { left: Math.max(0, max - n.attempts), final: n.attempts >= max && !n.closed, closed: !!n.closed };
}
// Teklif yapısı: toplam bonservis + ödeme planı + satıştan pay + koşullu ek ödeme
const PAY_PLANS = { full: { name: 'Peşin', up: 1, parts: 0 }, half: { name: '%50 peşin + 1 yıl', up: 0.5, parts: 1 }, thirds: { name: '3 taksit (3 yıl)', up: 0.34, parts: 2 } };
const SELL_ON = [0, 0.1, 0.2, 0.3];
function normDeal(fee, o) {
  o = o || {}; const plan = PAY_PLANS[o.plan] ? o.plan : 'full';
  const q = o.swap && G.players[o.swap]; const swap = q && q.team === G.userTeam && !q.loan && !q.pre ? q.id : null;
  return { fee: Math.max(0, Math.round(fee)), plan, sellOn: SELL_ON.includes(o.sellOn) ? o.sellOn : 0, addon: Math.max(0, Math.round(o.addon || 0)), swap };
}
function dealUpfront(d) { return roundMoney(d.fee * PAY_PLANS[d.plan].up); }
// Satan kulübün gözündeki değer: taksit iskontolu, ek ödeme olasılıkla çarpılmış, satıştan pay gençlerde daha değerli
function dealWorth(p, d) {
  const up = PAY_PLANS[d.plan].up;
  return d.fee * (up + (1 - up) * 0.9) + d.addon * 0.6 + d.fee * d.sellOn * (p.age <= 23 ? 0.6 : p.age <= 27 ? 0.35 : 0.15) + (d.swap ? swapWorth(G.teams[p.team], G.players[d.swap]) : 0);
}
// Takasa konan oyuncunun karşı kulüpteki değeri: ihtiyaç duyulan mevki ve kadroya katkı
function swapWorth(s, q) {
  if (!s || !q) return 0;
  let v = valueOf(q) * (aiNeedPos(s) === POS_GROUP[q.pos] ? 1 : 0.75);
  if (ability(q) < teamAvgAbility(s, 11) - 8) v *= 0.3;
  if (q.age >= 31) v *= 0.7;
  return v;
}
function negLog(n, txt, cls) { (n.log || (n.log = [])).push({ w: G.week, txt, cls: cls || '' }); if (n.log.length > 12) n.log.shift(); }
function bidForPlayer(pid, fee, opts) {
  const p = G.players[pid]; const buyer = G.teams[G.userTeam]; const seller = G.teams[p.team];
  if (!seller) return { status: 'error', msg: 'Oyuncu serbest; doğrudan sözleşme görüşmesi yapın.' };
  if (seller.id === buyer.id) return { status: 'error', msg: 'Bu oyuncu zaten sizin.' };
  if (p.loan) return { status: 'error', msg: pname(p) + ' kiralık oynuyor; sezon sonunda kulübüne dönecek.' };
  if (!windowOpen()) return { status: 'error', msg: 'Transfer dönemi kapalı. Açık dönemler: hazırlık ve sezon başı (1-' + (WIN_SUMMER_END + 1) + '. hafta) ve ara dönem (' + (WIN_WINTER[0] + 1) + '-' + (WIN_WINTER[1] + 1) + '. hafta).' };
  const d = normDeal(fee, opts); const up = dealUpfront(d);
  if (up > buyer.transferBudget) return { status: 'error', msg: 'Peşinat için transfer bütçeniz yetersiz (' + fmtMoney(buyer.transferBudget) + ').' };
  if (buyer.players.length >= 30) return { status: 'error', msg: 'Kadronuz dolu (en fazla 30 oyuncu).' };
  const k = negKey(pid); const n = G.negotiations[k] || (G.negotiations[k] = { attempts: 0, agreedFee: null });
  if (n.agreedFee) return { status: 'accepted', fee: n.agreedFee, msg: 'Kulüp ' + fmtMoney(n.agreedFee) + ' bedeli zaten kabul etti.' };
  if (n.closed) return { status: 'rejected', msg: seller.name + ' bu dönem başka teklif dinlemek istemiyor.' };
  if (d.swap && !willingToJoin(G.players[d.swap], seller)) return { status: 'error', msg: pname(G.players[d.swap]) + ' ' + seller.name + "'a gitmeye razı değil; takas yapılamaz." };
  const desc = fmtMoney(d.fee) + (d.swap ? ' + takas: ' + pname(G.players[d.swap]) : '') + (d.plan !== 'full' ? ' (' + PAY_PLANS[d.plan].name + ')' : '') + (d.sellOn ? ' + satıştan %' + Math.round(d.sellOn * 100) : '') + (d.addon ? ' + ' + fmtMoney(d.addon) + ' bonus' : '');
  if (seller.players.length <= 18) { n.attempts++; negLog(n, 'Teklif: ' + desc + ' → kadro dar, satış yok', 'bad'); return { status: 'rejected', msg: seller.name + ': "Kadromuz çok dar, oyuncu satamayız."' }; }
  const ask = askingPrice(p); const worth = dealWorth(p, d);
  // Satıcının gizli tabanı (istenen bedelin oranı): satışa açık / mutsuz oyuncuda düşük, kilit oyuncuda yüksek
  if (n.floorF == null) n.floorF = p.wantsOut || p.listed ? rf(0.84, 0.9) : isKeyPlayer(p) ? rf(0.95, 0.99) : rf(0.9, 0.95);
  const target = n.counterAsk != null ? n.counterAsk : ask; // satıcının güncel talebi (değer cinsinden)
  const accept = () => { n.agreedFee = d.fee; n.deal = d; n.counterFee = null; negLog(n, 'Teklif: ' + desc + ' → kabul', 'good'); return { status: 'accepted', fee: d.fee, deal: d, msg: seller.name + ' teklifinizi (' + desc + ') kabul etti. Şimdi oyuncuyla sözleşme görüşmesi yapın.' }; };
  if (n.attempts >= BID_TRIES) { // son teklif hakkı: biraz daha esnek, ama sonuç kesin
    n.closed = true;
    if (worth >= Math.min(target, ask * Math.max(n.floorF - 0.02, 0.88))) return accept();
    negLog(n, 'Son teklif: ' + desc + ' → ret, görüşme kapandı', 'bad');
    return { status: 'rejected', msg: seller.name + ' son teklifinizi de reddetti; görüşmeler bu dönem için kapandı.' };
  }
  n.attempts++;
  if (worth >= target) return accept();
  // pazarlık sürüyorsa (satıcı daha önce karşı teklif verdi) ve teklif tabanı geçiyorsa satıcı razı olur
  if (n.counterAsk != null && worth >= ask * n.floorF) return accept();
  const left = n.attempts >= BID_TRIES ? ' Deneme hakkınız bitti; son teklifinizi revize edebilirsiniz.' : ' (Kalan deneme: ' + (BID_TRIES - n.attempts) + ')';
  if (worth >= ask * 0.75) {
    // satıcının karşı teklifi: ilk turda istenen bedel; pazarlıkta talep, teklifinize doğru (tabanın altına inmeden) iner
    const haggle = n.counterAsk != null;
    const newAsk = haggle ? Math.max(ask * n.floorF, target - (target - worth) * rf(0.25, 0.45)) : ask;
    const per = worth / Math.max(1, d.fee); const need = ceilMoney(d.fee + (newAsk - worth) / Math.max(0.5, per));
    const moved = haggle && newAsk < target - 1;
    n.counterAsk = newAsk; n.counterFee = need; n.counterOpts = { plan: d.plan, sellOn: d.sellOn, addon: d.addon, swap: d.swap, addonPct: d.fee ? d.addon / d.fee : 0 };
    negLog(n, 'Teklif: ' + desc + ' → karşı teklif ' + fmtMoney(need), 'warn');
    return { status: 'counter', fee: need, msg: seller.name + (moved ? ' talebini düşürdü; aynı ödeme koşullarıyla artık ' : ' teklifi reddetti; aynı ödeme koşullarıyla ') + fmtMoney(need) + ' istiyor.' + (haggle && !moved ? ' Daha aşağı inmeyeceklerini söylüyorlar.' : '') + left };
  }
  negLog(n, 'Teklif: ' + desc + ' → ciddi bulunmadı', 'bad');
  return { status: 'rejected', msg: seller.name + ': "Teklif ciddi değil."' + left };
}
// Satıcının son karşı teklifini aynen kabul etmek (deneme hakkı harcamaz)
function acceptSellerCounter(pid) {
  const p = G.players[pid]; const u = G.teams[G.userTeam]; const seller = p && G.teams[p.team];
  const n = G.negotiations[negKey(pid)];
  if (!p || !seller || !n || !n.counterFee || n.closed || n.agreedFee) return { status: 'error', msg: 'Geçerli bir karşı teklif yok.' };
  if (!windowOpen()) return { status: 'error', msg: 'Transfer dönemi kapalı.' };
  const o = n.counterOpts || {}; const d = normDeal(n.counterFee, { plan: o.plan, sellOn: o.sellOn, addon: Math.round(n.counterFee * (o.addonPct || 0)), swap: o.swap });
  if (dealUpfront(d) > u.transferBudget) return { status: 'error', msg: 'Peşinat için transfer bütçeniz yetersiz (' + fmtMoney(u.transferBudget) + ').' };
  n.agreedFee = d.fee; n.deal = d; n.counterFee = null; negLog(n, 'Karşı teklif kabul edildi: ' + fmtMoney(d.fee), 'good');
  return { status: 'accepted', fee: d.fee, deal: d, msg: seller.name + "'ın " + fmtMoney(d.fee) + ' talebini kabul ettiniz. Şimdi oyuncuyla sözleşme görüşmesi yapın.' };
}
function sellerCounter(pid) { const n = G.negotiations[negKey(pid)]; return n && n.counterFee && !n.closed && !n.agreedFee ? { fee: n.counterFee, opts: n.counterOpts } : null; }
// Serbest kalma bedelini ödemek: kulüp onayı gerekmez, oyuncuyla doğrudan görüşülür
function payClause(pid) {
  const p = G.players[pid]; const u = G.teams[G.userTeam];
  if (!p || !p.clause || !p.team || p.team === u.id) return { status: 'error', msg: 'Bu oyuncunun serbest kalma maddesi yok.' };
  if (p.loan) return { status: 'error', msg: 'Kiralık oyuncu için madde kullanılamaz.' };
  if (!windowOpen()) return { status: 'error', msg: 'Transfer dönemi kapalı.' };
  if (p.clause > u.transferBudget) return { status: 'error', msg: 'Serbest kalma bedeli (' + fmtMoney(p.clause) + ') bütçenizi aşıyor.' };
  const k = negKey(pid); const n = G.negotiations[k] || (G.negotiations[k] = { attempts: 0 });
  n.agreedFee = p.clause; n.deal = normDeal(p.clause); n.closed = false; negLog(n, 'Serbest kalma bedeli (' + fmtMoney(p.clause) + ') yatırıldı', 'good');
  return { status: 'accepted', fee: p.clause, msg: 'Serbest kalma bedeli ödenmeye hazır. ' + pname(p) + ' ile sözleşme görüşmesi yapın.' };
}
// Oyuncunun sizin kadronuzda göreceği rol ve kulübünüze ilgisi
const ROLE_ORDER = ['Yedek', 'Genç', 'Rotasyon', 'İlk 11', 'Yıldız'];
function naturalRole(p, t) {
  if (t.players.includes(p.id)) return squadRoles(t)[p.id];
  t.players.push(p.id); try { return squadRoles(t)[p.id]; } finally { t.players.pop(); }
}
function roleRank(r) { return r === 'Genç' ? 1 : ROLE_ORDER.indexOf(r); }
function interestOf(p, t) {
  const role = naturalRole(p, t); const cur = p.team && p.team !== t.id ? G.teams[p.team] : null;
  let v = 60 + (t.rep - (cur ? cur.rep : 50)) * 1.2 + (roleRank(role) - 2) * 10;
  if (p.wantsOut) v += 20; if (p.role === 'Yedek' || p.role === 'Rotasyon') v += 8;
  if (cur && leagueOf(cur.id) && leagueOf(t.id) && leagueOf(t.id).id !== leagueOf(cur.id).id) { const a = LEAGUES.find(l => l.id === leagueOf(t.id).id), b = LEAGUES.find(l => l.id === leagueOf(cur.id).id); v += ((a.strength || 1) - (b.strength || 1)) * 40; }
  v = clamp(Math.round(v), 0, 100);
  return { v, role, label: v >= 75 ? 'Çok istekli' : v >= 55 ? 'İstekli' : v >= 35 ? 'Kararsız' : 'İlgisiz', willing: willingToJoin(p, t) };
}
function toggleShortlist(pid) {
  const s = G.shortlist || (G.shortlist = []); const i = s.indexOf(pid);
  if (i >= 0) s.splice(i, 1); else s.unshift(pid);
  return i < 0;
}
function contractDemand(p, t) {
  const curRep = p.team ? G.teams[p.team].rep : 50;
  let w = baseWage(p, t.rep) * (1 + Math.max(0, curRep - t.rep) / 80);
  if (p.team && p.team !== t.id) w = Math.max(w, p.wage * 1.1);
  if (p.team === t.id) w = Math.max(w, p.wage * (1.0 + (ability(p) > teamAvgAbility(t, 11) ? 0.15 : 0.05)));
  if (p.age <= 23 && p.team !== t.id) { const rr = roleRank(naturalRole(p, t)); w *= rr <= 1 ? 1.25 : rr === 2 ? 1.08 : 0.94; } // gençler süre ister
  if (p.age <= 19) w *= 0.85;
  w = Math.round(w * (0.95 + ((p.id * 7919) % 100) / 500) / 50) * 50;
  const years = p.age >= 32 ? 1 : p.age >= 29 ? 2 : p.age <= 23 ? 4 : 3;
  return { wage: w, years };
}
function willingToJoin(p, t) {
  const ab = ability(p); const tq = teamAvgAbility(t, 11);
  if (p.team && G.teams[p.team].rep - t.rep > 22 && ab > tq + 6) return false;
  if (ab > tq + 18 && t.rep < 75) return false;
  if (p.age <= 23 && p.team && p.team !== t.id && ab >= tq - 2 && roleRank(naturalRole(p, t)) <= 0 && ['İlk 11', 'Yıldız'].includes(p.role)) return false; // genç: süre bulamayacağı yere gitmez
  return true;
}
// Sözleşme maddeleri: imza parası, serbest kalma bedeli, rol vaadi
const CLAUSE_MULT = [0, 3, 2, 1.5];
const CLAUSE_EFFECT = { 0: 1, 3: 0.98, 2: 0.95, 1.5: 0.92 };
function normTerms(o) { o = o || {}; return { bonus: Math.max(0, Math.round(o.bonus || 0)), clause: CLAUSE_MULT.includes(o.clause) ? o.clause : 0, role: ROLE_ORDER.includes(o.role) && o.role !== 'Genç' && o.role !== 'Yedek' ? o.role : null }; }
// Oyuncunun teklifi değerlendirirken kullandığı "eşdeğer haftalık maaş"
function contractWorth(p, t, wage, years, terms) {
  const tm = normTerms(terms); let w = wage + tm.bonus * 0.8 / (Math.max(1, years) * 38);
  w /= CLAUSE_EFFECT[tm.clause];
  if (tm.role) { const nat = naturalRole(p, t); const up = clamp(roleRank(tm.role) - roleRank(nat), 0, 2); w /= Math.pow(0.95, up); }
  return w;
}
// Ön sözleşme: sözleşmesinin son yılındaki oyuncu ara transfer döneminden (WIN_WINTER) itibaren bonservissiz anlaşabilir, sezon sonunda katılır
function preEligible(p) { return !!(p && p.team && p.team !== G.userTeam && p.contract === 1 && G.week >= WIN_WINTER[0] && !p.pre && !p.loan); }
function offerContract(pid, wage, years, terms) {
  const p = G.players[pid]; const t = G.teams[G.userTeam];
  const renewing = p.team === t.id; const tm = normTerms(terms);
  if (renewing && p.pre) return { status: 'error', msg: pname(p) + ', ' + G.teams[p.pre.to].name + ' ile ön sözleşme imzaladı; sezon sonunda ayrılacak.' };
  if (renewing && p.loan) return { status: 'error', msg: 'Kiralık oyuncunun sözleşmesi ana kulübündedir.' };
  const k = 'C:' + negKey(pid); const n = G.negotiations[k] || (G.negotiations[k] = { attempts: 0 });
  const bk = G.negotiations[negKey(pid)] || {};
  const pre = !renewing && !bk.agreedFee && preEligible(p);
  if (!renewing) {
    if (p.team && !bk.agreedFee && !pre) return { status: 'error', msg: 'Önce kulübüyle bonservis konusunda anlaşmalısınız.' };
    if (!willingToJoin(p, t)) return { status: 'rejected', msg: pname(p) + ' kulübünüzü kariyeri için yeterince büyük bulmuyor.' };
    if (t.players.length >= 30) return { status: 'error', msg: 'Kadronuz dolu (en fazla 30 oyuncu).' };
    if (!windowOpen() && p.team && !pre) return { status: 'error', msg: 'Transfer dönemi kapalı.' };
    const nat = naturalRole(p, t); const best = tm.role && roleRank(tm.role) > roleRank(nat) ? tm.role : nat;
    if (best === 'Yedek' && ability(p) >= 58 && p.age >= 21 && p.age <= 31) return { status: 'rejected', msg: pname(p) + ': "Burada forma şansım yok." En az rotasyon rolü vaat etmelisiniz.' };
  }
  if (n.closed) return { status: 'rejected', msg: pname(p) + ' görüşmeleri kesti.' };
  const final = n.attempts >= CT_TRIES;
  const curWages = wageBill(t) - (renewing ? p.wage : 0);
  if (curWages + wage > t.wageBudget) return { status: 'error', msg: 'Maaş bütçesi yetersiz. Haftalık bütçe ' + fmtMoney(t.wageBudget) + ', mevcut ' + fmtMoney(curWages) + '.' };
  const deal = renewing ? null : bk.deal || (bk.agreedFee ? normDeal(bk.agreedFee) : null);
  const upfront = deal ? dealUpfront(deal) : 0;
  if (upfront + tm.bonus > t.transferBudget) return { status: 'error', msg: 'Transfer bütçesi peşinat ve imza parasına yetmiyor (' + fmtMoney(t.transferBudget) + ').' };
  n.attempts++;
  const d = contractDemand(p, t); if (pre) d.wage = Math.round(d.wage * 1.1 / 50) * 50; // bonservis yok: oyuncu daha yüksek maaş ister
  const yearsOk = Math.abs(years - d.years) <= 1;
  if (final) n.closed = true;
  const worth = contractWorth(p, t, wage, years, tm);
  if (worth >= d.wage * (final ? 0.93 : 0.97) && yearsOk) {
    t.transferBudget -= tm.bonus;
    const seal = () => { p.clause = tm.clause ? roundMoney(valueOf(p) * tm.clause) : (leagueOf(t.id) && leagueOf(t.id).id === 'ESP' ? roundMoney(valueOf(p) * 3) : null); p.promisedRole = tm.role && roleRank(tm.role) > roleRank(naturalRole(p, t)) ? { role: tm.role, until: G.season + (G.week >= 18 ? 1 : 0) } : null; };
    if (pre) {
      p.pre = { to: t.id, wage, years, clause: tm.clause, role: tm.role }; delete G.negotiations[k];
      pushNews(pname(p) + ' ile ön sözleşme imzalandı: sezon sonunda bonservissiz katılacak (' + fmtMoney(wage) + '/hf, ' + years + ' yıl).');
      return { status: 'signed', msg: pname(p) + ' ön sözleşmeyi imzaladı; sezon sonunda ' + t.name + "'a katılacak." };
    }
    if (renewing) { p.wage = wage; p.contract = years + 1; /* yeni sözleşme içinde bulunulan sezondan sonra başlar */ p.morale = clamp(p.morale + 10, 0, 100); seal(); delete G.negotiations[k]; pushNews(pname(p) + ' sözleşmesini ' + years + ' yıl uzattı (Haziran ' + (G.season + p.contract) + "'e kadar)."); return { status: 'signed', msg: pname(p) + ' yeni sözleşmeyi imzaladı.' }; }
    const seller = p.team ? G.teams[p.team] : null;
    doTransfer(p, t, upfront, wage, years, deal);
    seal(); delete G.negotiations[k]; delete G.negotiations[negKey(pid)];
    return { status: 'signed', msg: pname(p) + ' ' + (deal && deal.fee ? fmtMoney(deal.fee) + ' bonservisle ' : 'serbest olarak ') + t.name + ' ile sözleşme imzaladı!' + (seller && deal && deal.plan !== 'full' ? ' Kalan ' + fmtMoney(deal.fee - upfront) + ' taksitle ödenecek.' : '') };
  }
  if (final) return { status: 'rejected', msg: pname(p) + ' son teklifinizi de reddetti ve görüşmeleri kesti.' };
  const left = n.attempts >= CT_TRIES ? ' Deneme hakkınız bitti; son teklifinizi revize edebilirsiniz.' : ' (Kalan deneme: ' + (CT_TRIES - n.attempts) + ')';
  // karşı teklif: mevcut maddelerle birlikte istenen haftalık maaş
  const B = tm.bonus * 0.8 / (Math.max(1, years) * 38); const need = Math.round((d.wage * (wage + B) / Math.max(1, worth) - B) / 50) * 50;
  if (worth >= d.wage * 0.8 || !yearsOk) return { status: 'counter', wage: Math.max(need, 100), years: d.years, msg: pname(p) + ' bu maddelerle haftalık ' + fmtMoney(Math.max(need, 100)) + ' ve ' + d.years + ' yıllık sözleşme istiyor.' + left };
  return { status: 'rejected', msg: pname(p) + ' teklifi hakaret olarak gördü.' + left };
}
function doTransfer(p, buyer, fee, wage, years, deal) {
  const seller = p.team ? G.teams[p.team] : null;
  if (p.loan) returnLoan(p);
  if (seller && seller.id === G.userTeam && p.pressKeep === G.season) { fanAdd(seller, -6); if (G.media) headline('"Satılık değil" denen ' + pname(p) + ' satıldı! Taraftar tepkili'); }
  const total = deal ? deal.fee : fee;
  if (seller) { seller.players = seller.players.filter(id => id !== p.id); seller.lineup = seller.lineup.map(id => id === p.id ? null : id); seller.bench = seller.bench.filter(id => id !== p.id); seller.transferBudget += fee; }
  else G.freeAgents = G.freeAgents.filter(id => id !== p.id);
  buyer.players.push(p.id); buyer.transferBudget -= fee; p.team = buyer.id;
  // eski kulübün satıştan payı (kâr üzerinden)
  if (seller && p.sellOn && p.sellOn.to !== buyer.id && G.teams[p.sellOn.to]) {
    const cut = roundMoney(Math.max(0, total - p.sellOn.base) * p.sellOn.pct);
    if (cut > 1000) { seller.transferBudget -= cut; G.teams[p.sellOn.to].transferBudget += cut; if ([seller.id, p.sellOn.to].includes(G.userTeam)) pushNews('Satıştan pay: ' + G.teams[p.sellOn.to].name + ', ' + pname(p) + ' satışından ' + fmtMoney(cut) + ' aldı.'); }
  }
  p.sellOn = null; p.addon = null; p.clause = null; p.promisedRole = null;
  if (seller && deal) {
    const plan = PAY_PLANS[deal.plan]; const rest = deal.fee - fee;
    for (let i = 1; i <= plan.parts; i++) (G.payables || (G.payables = [])).push({ from: buyer.id, to: seller.id, amount: roundMoney(rest / plan.parts), due: G.season + i, name: pname(p) });
    if (deal.sellOn) p.sellOn = { to: seller.id, pct: deal.sellOn, base: deal.fee };
    if (deal.addon) p.addon = { from: buyer.id, to: seller.id, amount: deal.addon, apps: 20, until: G.season + 2 };
  }
  const swapQ = seller && deal && deal.swap ? G.players[deal.swap] : null;
  if (buyer.id === G.userTeam) { finAdd('tOut', -fee); if (total >= finBase(buyer) * 0.12) buyer.fans = clamp(fansOf(buyer) + 5, 0, 100); }
  if (seller && seller.id === G.userTeam) { finAdd('tIn', fee); if (total >= finBase(seller) * 0.15 || ability(p) >= teamAvgAbility(seller, 11) + 4) seller.fans = clamp(fansOf(seller) - 6, 0, 100); }
  p.pre = null;
  p.wage = wage; p.contract = years; p.listed = false; p.loanListed = false; p.morale = 75; p.value = valueOf(p); p.role = null;
  if (buyer.id !== G.userTeam && buyer.league === 'ESP') p.clause = roundMoney(p.value * rf(2.5, 4)); // İspanya: madde zorunlu
  p.pt = []; p.unhappy = 0; p.complaint = false; p.wantsOut = false; p.promise = null;
  if (seller && seller.id !== G.userTeam) autoSelect(seller);
  if (buyer.id !== G.userTeam) autoSelect(buyer);
  else if (seller) autoSelect(seller);
  if (seller && seller.id === G.userTeam) { const u = G.teams[G.userTeam]; u.lineup = u.lineup.map(id => G.players[id] && G.players[id].team === u.id ? id : null); }
  const msg = pname(p) + ' → ' + buyer.name + (seller ? ' (' + seller.name + ', ' + fmtMoney(total) + ')' : ' (serbest)');
  logTransfer(p, seller ? seller.name : 'Serbest', buyer.name, total);
  if (buyer.id === G.userTeam || (seller && seller.id === G.userTeam) || total >= 15e6) pushNews('Transfer: ' + msg);
  if (swapQ && swapQ.team === buyer.id) { const d = contractDemand(swapQ, seller); doTransfer(swapQ, seller, 0, d.wage, d.years); G.transfers[0].kind = 'Takas'; }
}
function sellToOffer(msgId, accept) {
  const m = G.inbox.find(x => x.id === msgId); if (!m) return { status: 'error', msg: 'Teklif bulunamadı.' };
  G.inbox = G.inbox.filter(x => x.id !== msgId);
  if (!accept) return { status: 'rejected', msg: 'Teklif reddedildi.' };
  const p = G.players[m.pid]; const buyer = G.teams[m.from]; const u = G.teams[G.userTeam];
  if (!p || p.team !== u.id || p.loan) return { status: 'error', msg: 'Oyuncu artık kadronuzda değil.' };
  if (u.players.length <= 16) return { status: 'error', msg: 'Kadronuz 16 oyuncunun altına düşemez.' };
  if (p.pendingSale) return { status: 'error', msg: pname(p) + ' için zaten bir kulüple anlaşıldı.' };
  if (m.type === 'loan') { loanOut(p, buyer, m.share, m.fee, m.option); pushNews(pname(p) + ' sezon sonuna kadar ' + buyer.name + "'a kiralandı."); return { status: 'sold', msg: pname(p) + ' ' + buyer.name + "'a kiralandı." }; }
  if (!windowOpen()) {
    (G.pendingSales = G.pendingSales || []).push({ pid: p.id, buyer: buyer.id, seller: u.id, fee: m.fee, season: G.season, week: G.week });
    p.pendingSale = buyer.id; p.listed = false;
    const when = nextWindowWeek() != null ? (nextWindowWeek() + 1) + '. haftada (ara transfer dönemi)' : 'yeni sezonun başında';
    pushNews(pname(p) + ' için ' + buyer.name + ' ile ' + fmtMoney(m.fee) + ' bedelde anlaşıldı; transfer ' + when + ' gerçekleşecek.');
    return { status: 'agreed', msg: buyer.name + ' ile ' + fmtMoney(m.fee) + ' bedelde anlaşıldı. ' + pname(p) + ' transfer dönemi açılınca (' + when + ') ayrılacak.' };
  }
  doTransfer(p, buyer, m.fee, contractDemand(p, buyer).wage, contractDemand(p, buyer).years);
  return { status: 'sold', msg: pname(p) + ' ' + fmtMoney(m.fee) + ' karşılığında ' + buyer.name + ' kulübüne satıldı.' };
}
// Gelen teklife karşı teklif: alıcının gizli üst sınırı (max) var; en fazla COUNTER_MAX tur.
// Talep ≤ max → kabul ve satış; aşırı talep / son tur → kulüp çekilebilir; aksi halde teklif revize edilir.
const COUNTER_MAX = 3;
function counterLeft(m) { return COUNTER_MAX - ((m && m.rounds) || 0); }
function counterOffer(msgId, ask) {
  const m = G.inbox.find(x => x.id === msgId && x.type === 'offer'); if (!m) return { status: 'error', msg: 'Teklif bulunamadı.' };
  const p = G.players[m.pid]; const buyer = G.teams[m.from]; const u = G.teams[G.userTeam];
  if (!p || p.team !== u.id || p.loan) { G.inbox = G.inbox.filter(x => x.id !== msgId); return { status: 'error', msg: 'Oyuncu artık kadronuzda değil.' }; }
  if (counterLeft(m) <= 0) return { status: 'error', msg: 'Karşı teklif hakkınız kalmadı; teklifi kabul edin ya da reddedin.' };
  ask = roundMoney(ask || 0);
  if (ask <= m.fee) return { status: 'error', msg: 'Karşı teklif mevcut tekliften (' + fmtMoney(m.fee) + ') yüksek olmalı. Bu bedele razıysanız teklifi kabul edin.' };
  if (m.max == null) m.max = roundMoney(Math.min(buyer.transferBudget, m.fee * 1.15));
  m.max = Math.min(m.max, buyer.transferBudget);
  m.rounds = (m.rounds || 0) + 1;
  if (ask <= m.max) {
    m.fee = ask; const r = sellToOffer(msgId, true);
    if (r.status === 'sold' || r.status === 'agreed') return { status: 'accepted', pending: r.status === 'agreed', fee: ask, msg: buyer.name + ' karşı teklifinizi kabul etti. ' + r.msg };
    return r;
  }
  const greed = ask / Math.max(1, m.max);
  if (greed > 1.6 || rnd() < (greed - 1) * (counterLeft(m) <= 0 ? 1.2 : 0.6)) {
    G.inbox = G.inbox.filter(x => x.id !== msgId);
    pushNews(buyer.name + ', ' + pname(p) + ' için görüşmelerden çekildi.');
    return { status: 'withdrawn', msg: buyer.name + ' ' + fmtMoney(ask) + ' talebinizi fazla buldu ve görüşmelerden çekildi.' };
  }
  let nf = roundMoney(m.fee + (m.max - m.fee) * rf(0.4, 0.7));
  if (nf <= m.fee) nf = Math.min(m.max, ceilMoney(m.fee * 1.03));
  if (counterLeft(m) <= 0) nf = Math.max(m.fee, m.max); // son tur: üst sınır son teklif olarak masada kalır
  const last = nf >= m.max * 0.97 || counterLeft(m) <= 0;
  m.fee = nf; m.week = G.week; m.last = last;
  m.text = buyer.name + ', ' + pname(p) + ' için teklifini ' + fmtMoney(nf) + "'ye yükseltti" + (last ? ' (son teklif).' : '.');
  return { status: 'revised', fee: nf, last, msg: buyer.name + ' ' + fmtMoney(ask) + ' talebinizi kabul etmedi; teklifini ' + fmtMoney(nf) + "'ye yükseltti." + (last ? ' Bunun son teklifleri olduğunu söylüyorlar.' : '') + ' (Kalan karşı teklif hakkı: ' + counterLeft(m) + ')' };
}
// Kapalı dönemde anlaşılan satışlar, dönem açılınca gerçekleşir
function processPendingSales() {
  const list = G.pendingSales || []; if (!list.length) return; G.pendingSales = [];
  for (const d of list) {
    const p = G.players[d.pid]; const b = G.teams[d.buyer]; if (p) p.pendingSale = null;
    if (!p || !b || p.team !== d.seller || p.loan) { if (p) pushNews(pname(p) + ' transferi gerçekleşmedi (oyuncunun durumu değişti).'); continue; }
    const dm = contractDemand(p, b); doTransfer(p, b, d.fee, dm.wage, dm.years);
    pushNews('Anlaşmalı transfer tamamlandı: ' + pname(p) + ' → ' + b.name + ' (' + fmtMoney(d.fee) + ').');
  }
}
function releasePlayer(pid) {
  const p = G.players[pid]; const t = G.teams[G.userTeam];
  if (p.team !== t.id) return { status: 'error', msg: 'Oyuncu sizin değil.' };
  if (p.pendingSale) return { status: 'error', msg: pname(p) + ' için satış anlaşması var; transfer dönemi açılınca ayrılacak.' };
  if (p.loan) return { status: 'error', msg: 'Kiralık oyuncu serbest bırakılamaz.' };
  if (p.pre) return { status: 'error', msg: pname(p) + ' ön sözleşmeyle zaten ayrılıyor.' };
  if (t.players.length <= 16) return { status: 'error', msg: 'Kadronuz 16 oyuncunun altına düşemez.' };
  const cost = releaseCost(p);
  if (cost > t.transferBudget) return { status: 'error', msg: 'Tazminat (' + fmtMoney(cost) + ') için bütçe yetersiz.' };
  t.transferBudget -= cost; t.players = t.players.filter(id => id !== pid);
  t.lineup = t.lineup.map(id => id === pid ? null : id); t.bench = t.bench.filter(id => id !== pid);
  p.team = null; p.contract = 0; p.listed = false; G.freeAgents.push(pid);
  pushNews(pname(p) + ' ile yollar ayrıldı. Tazminat: ' + fmtMoney(cost) + '.');
  return { status: 'released', msg: pname(p) + ' serbest bırakıldı.' };
}
function releaseCost(p) { return Math.round(p.wage * 38 * Math.max(1, p.contract) * 0.5 / 1000) * 1000; }

function weeklyTransfers() {
  const open = windowOpen();
  G.inbox = G.inbox.filter(m => (m.type !== 'offer' && m.type !== 'loan') || m.week >= G.week - 1);
  if (open) processPendingSales();
  const teams = Object.values(G.teams).filter(t => t.tier === 1 && t.id !== G.userTeam);
  if (open) {
    const dl = deadlineDay(); if (dl && G.userTeam) pushNews('Transfer kapanış günü! Son saatlerde teklifler ve temsilci önerileri artıyor.');
    for (const t of teams) { if (rnd() > (dl ? 0.3 : 0.14)) continue; aiBuy(t); }
    for (const t of teams) if (t.players.length < 20) aiSignFree(t);
  }
  // kullanıcıya teklifler
  const u = G.teams[G.userTeam]; if (!u) return;
  for (const pid of u.players.slice()) {
    const p = G.players[pid]; if (p.loan || p.pendingSale) continue;
    if (G.inbox.some(m => m.pid === pid && (m.type === 'offer' || m.type === 'loan'))) continue;
    if (open && p.clause && clauseTrigger(p, u, teams)) continue;
    if (p.loanListed) { if (open && rnd() < 0.35) loanOfferFor(p, u, teams); continue; }
    // kapalı dönemde de teklif gelir (daha seyrek); kabul edilirse dönem açılınca gerçekleşir
    const pr = (p.listed ? 0.4 : p.wantsOut ? 0.25 : (isKeyPlayer(p) ? 0.03 : 0.015)) * (open ? (deadlineDay() ? 2 : 1) : 0.5);
    if (rnd() < pr) {
      const v = valueOf(p);
      const buyers = teams.filter(t => t.rep >= u.rep - 15 && t.transferBudget > v * 0.9 && t.players.length < 28);
      if (!buyers.length) continue;
      const b = pick(buyers); const fee = roundMoney(v * (p.listed || p.wantsOut ? rf(0.75, 1.05) : rf(1.05, 1.4)));
      if (fee > b.transferBudget) continue;
      const max = roundMoney(Math.min(b.transferBudget, fee * (p.listed || p.wantsOut ? rf(1.03, 1.15) : rf(1.08, 1.35))));
      G.inbox.unshift({ id: G.nextMsg++, type: 'offer', pid, from: b.id, fee, max: Math.max(fee, max), rounds: 0, week: G.week, text: b.name + ', ' + pname(p) + ' için ' + fmtMoney(fee) + ' teklif etti.' });
    }
  }
}
// Rakip kulüp serbest kalma bedelini öderse oyuncu (isterse) gider
function clauseTrigger(p, u, teams) {
  const v = valueOf(p); const r = p.clause / Math.max(1, v);
  const pr = r <= 1.6 ? 0.1 : r <= 2.2 ? 0.035 : r <= 3.2 ? 0.008 : 0;
  if (!pr || rnd() > pr) return false;
  const bs = teams.filter(t => t.transferBudget >= p.clause && t.rep >= u.rep - 4 && t.players.length < 28 && ability(p) >= teamAvgAbility(t, 11) - 3);
  if (!bs.length) return false;
  const b = bs.sort((x, y) => y.rep - x.rep)[0];
  if (b.rep < u.rep && !p.wantsOut && rnd() < 0.6) { pushNews(b.name + ', ' + pname(p) + ' için serbest kalma bedelini (' + fmtMoney(p.clause) + ') ödemeye hazırdı ama oyuncu kalmayı seçti.'); p.clause = null; return true; }
  const fee = p.clause; const d = contractDemand(p, b);
  pushNews('⚠ ' + b.name + ', ' + pname(p) + ' için serbest kalma bedelini (' + fmtMoney(fee) + ') ödedi. Oyuncu ayrıldı.');
  doTransfer(p, b, fee, d.wage, d.years);
  return true;
}
function loanOfferFor(p, u, teams) {
  // birinci lig veya alt lig kulüpleri: oyuncunun forma bulabileceği takımlar
  const ab = ability(p); void teams;
  const bs = Object.values(G.teams).filter(t => t.id !== u.id && t.players.length < 27 && t.rep <= u.rep + 8 && ab >= teamAvgAbility(t, 11) - 5 && ab <= teamAvgAbility(t, 11) + 10 && wageBill(t) + p.wage * 0.5 <= t.wageBudget * 1.1);
  if (!bs.length) return;
  const b = pick(bs); const share = pick([0.5, 0.75, 1, 1]); const fee = roundMoney(valueOf(p) * rf(0, 0.05));
  const option = rnd() < 0.3 ? roundMoney(valueOf(p) * rf(1.05, 1.35)) : null;
  if (fee > b.transferBudget) return;
  G.inbox.unshift({ id: G.nextMsg++, type: 'loan', pid: p.id, from: b.id, fee, share, option, week: G.week,
    text: b.name + ', ' + pname(p) + ' için kiralık teklif etti: ' + fmtMoney(fee) + ' bedel, maaşın %' + Math.round(share * 100) + "'ini ödeyecek" + (option ? ', satın alma opsiyonu ' + fmtMoney(option) : '') + '.' });
}
function aiNeedPos(t) {
  const sq = squadOf(t); const cnt = { K: 0, D: 0, O: 0, F: 0 }; sq.forEach(p => cnt[POS_GROUP[p.pos]]++);
  const want = { K: 2, D: 7, O: 7, F: 4 };
  let worst = null, wv = 0; for (const g in want) { const d = want[g] - cnt[g]; if (d > wv) { wv = d; worst = g; } }
  if (worst) return worst;
  // en zayıf grup
  const avg = g => { const a = sq.filter(p => POS_GROUP[p.pos] === g).map(ability).sort((x, y) => y - x).slice(0, g === 'K' ? 1 : 3); return a.reduce((s, x) => s + x, 0) / (a.length || 1); };
  return ['K', 'D', 'O', 'F'].sort((a, b) => avg(a) - avg(b))[0];
}
function aiBuy(t) {
  if (t.players.length >= 28) aiTrim(t);
  const g = aiNeedPos(t); const tq = teamAvgAbility(t, 11);
  const cands = [];
  for (const id in G.players) {
    const p = G.players[id];
    if (POS_GROUP[p.pos] !== g || p.team === t.id || p.team === G.userTeam || p.loan) continue;
    const ab = ability(p); if (ab < tq - 2 || ab > tq + 9) continue;
    if (p.age > 31) continue;
    if (p.team) {
      const s = G.teams[p.team]; if (s.tier !== 1 || s.rep > t.rep + 6 || s.players.length <= 19 || isKeyPlayer(p) || (p.pos === 'GK' && gkCount(s) <= 2)) continue;
      const fee = askingPrice(p, true); if (fee > t.transferBudget * 0.7) continue;
      cands.push([p, fee]);
    } else cands.push([p, 0]);
  }
  if (!cands.length) return;
  cands.sort((a, b) => ability(b[0]) - ability(a[0]));
  const [p, fee] = pick(cands.slice(0, 6));
  const d = contractDemand(p, t);
  if (wageBill(t) + d.wage > t.wageBudget * 1.05) { if (!aiTrim(t)) return; }
  doTransfer(p, t, fee, d.wage, d.years);
}
function aiSignFree(t) {
  const fa = G.freeAgents.map(id => G.players[id]).filter(p => p.age < 33).sort((a, b) => ability(b) - ability(a));
  const tq = teamAvgAbility(t, 11);
  const p = fa.find(p => ability(p) <= tq + 3) || fa[0]; if (!p) return;
  const d = contractDemand(p, t); doTransfer(p, t, 0, d.wage, Math.min(d.years, 2));
}
function gkCount(t) { return t.players.reduce((a, id) => a + (G.players[id] && G.players[id].pos === 'GK' ? 1 : 0), 0); }
function aiTrim(t) {
  if (t.players.length <= 20) return false;
  const worst = squadOf(t).filter(p => !p.loan && !(p.pos === 'GK' && gkCount(t) <= 2)).sort((a, b) => (ability(a) - a.age * .3) - (ability(b) - b.age * .3))[0];
  t.players = t.players.filter(id => id !== worst.id); worst.team = null; worst.contract = 0; G.freeAgents.push(worst.id);
  return true;
}

// ---------------------------------------------------------------- KİRALIK
const LOAN_SHARES = [0.25, 0.5, 0.75, 1];
function weeksLeft() { return Math.max(1, SEASON_WEEKS - G.week); }
function moveTo(p, from, to) {
  if (from) { from.players = from.players.filter(id => id !== p.id); from.lineup = from.lineup.map(id => id === p.id ? null : id); from.bench = from.bench.filter(id => id !== p.id); }
  to.players.push(p.id); p.team = to.id; p.listed = false; p.loanListed = false; p.role = null;
  p.pt = []; p.unhappy = 0; p.complaint = false; p.promise = null;
  for (const t of [from, to]) if (t) { if (t.id !== G.userTeam) autoSelect(t); else t.lineup = t.lineup.map(id => G.players[id] && G.players[id].team === t.id ? id : null); }
}
function loanAsk(p) { return roundMoney(valueOf(p) * 0.03); }
// Kulübün kiralık teklifine yaklaşımı: oyuncunun rolü, maaş katkısı, kiralama bedeli, opsiyon
function loanEval(p, o) {
  const fee = Math.max(0, o.fee || 0), share = LOAN_SHARES.includes(o.share) ? o.share : 1, option = Math.max(0, o.option || 0);
  const s = G.teams[p.team]; const roles = squadRoles(s); const role = roles[p.id];
  if (isKeyPlayer(p) || role === 'Yıldız') return { ok: false, msg: s.name + ': "' + pname(p) + ' kilit oyuncumuz, kiralık vermeyiz."' };
  if (role === 'İlk 11' && p.age > 21) return { ok: false, msg: s.name + ': "' + pname(p) + ' ilk 11 oyuncumuz; kiralık düşünmüyoruz. Kalıcı teklif yapabilirsiniz."' };
  if (s.players.length <= 20) return { ok: false, msg: s.name + ': "Kadromuz dar, oyuncu kiralayamayız."' };
  if (option && option < askingPrice(p) * 1.05) return { ok: false, counter: true, option: ceilMoney(askingPrice(p) * 1.05), msg: s.name + ' satın alma opsiyonu için en az ' + fmtMoney(ceilMoney(askingPrice(p) * 1.05)) + ' istiyor.' };
  const worth = fee + (share - 0.75) * p.wage * weeksLeft();
  const need = loanAsk(p) * (p.age <= 21 ? 0.5 : 1);
  if (worth >= need) return { ok: true };
  const needFee = ceilMoney(need - (share - 0.75) * p.wage * weeksLeft());
  return { ok: false, counter: true, fee: needFee, msg: s.name + ' bu maaş katkısıyla ' + fmtMoney(needFee) + ' kiralama bedeli istiyor.' };
}
function loanIn(pid, o) {
  const p = G.players[pid]; const u = G.teams[G.userTeam]; const s = p && G.teams[p.team];
  if (!s || s.id === u.id) return { status: 'error', msg: 'Bu oyuncu kiralanamaz.' };
  if (p.loan) return { status: 'error', msg: pname(p) + ' zaten kiralık oynuyor.' };
  if (!windowOpen()) return { status: 'error', msg: 'Transfer dönemi kapalı.' };
  if (u.players.length >= 30) return { status: 'error', msg: 'Kadronuz dolu (en fazla 30 oyuncu).' };
  const share = LOAN_SHARES.includes(o.share) ? o.share : 1, fee = Math.max(0, Math.round(o.fee || 0)), option = Math.max(0, Math.round(o.option || 0));
  if (fee > u.transferBudget) return { status: 'error', msg: 'Kiralama bedeli bütçenizi aşıyor.' };
  if (wageBill(u) + p.wage * share > u.wageBudget) return { status: 'error', msg: 'Maaş bütçesi yetersiz: oyuncunun maaşının %' + Math.round(share * 100) + "'i (" + fmtMoney(Math.round(p.wage * share)) + '/hf) bütçeye sığmıyor.' };
  const k = 'L:' + negKey(pid); const n = G.negotiations[k] || (G.negotiations[k] = { attempts: 0 });
  if (n.closed) return { status: 'rejected', msg: s.name + ' bu dönem kiralık görüşmesi yapmak istemiyor.' };
  n.attempts++;
  const desc = 'Kiralık: ' + fmtMoney(fee) + ', maaşın %' + Math.round(share * 100) + "'i" + (option ? ', opsiyon ' + fmtMoney(option) : '');
  const ev = loanEval(p, { fee, share, option });
  if (!ev.ok) {
    if (n.attempts >= BID_TRIES + 1) n.closed = true;
    negLog(G.negotiations[negKey(pid)] || (G.negotiations[negKey(pid)] = { attempts: 0 }), desc + ' → ' + (ev.counter ? 'karşı teklif' : 'ret'), ev.counter ? 'warn' : 'bad');
    return { status: ev.counter ? 'counter' : 'rejected', fee: ev.fee, option: ev.option, msg: ev.msg + (n.closed ? ' Görüşmeler kapandı.' : ' (Kalan deneme: ' + (BID_TRIES + 1 - n.attempts) + ')') };
  }
  const it = interestOf(p, u);
  if (roleRank(it.role) < 2 && p.age > 20) return { status: 'rejected', msg: pname(p) + ': "Kiralık gideceksem oynamak isterim; sizde forma şansım yok." (Beklenen rol: ' + it.role + ')' };
  if (s.rep - u.rep > 25 && it.v < 40) return { status: 'rejected', msg: pname(p) + ' kulübünüze kiralık gitmek istemiyor.' };
  u.transferBudget -= fee; s.transferBudget += fee;
  moveTo(p, s, u);
  p.loan = { from: s.id, to: u.id, share, option: option || null, fee, season: G.season };
  (G.loans || (G.loans = [])).push(pid);
  logTransfer(p, s.name, u.name, fee, 'Kiralık');
  pushNews(pname(p) + ' sezon sonuna kadar kiralık olarak ' + u.name + "'a katıldı (maaşın %" + Math.round(share * 100) + "'i bizden).");
  delete G.negotiations[k];
  return { status: 'signed', msg: pname(p) + ' kiralık olarak kadronuzda!' };
}
function loanOut(p, to, share, fee, option) {
  const from = G.teams[p.team];
  from.transferBudget += fee; to.transferBudget -= fee;
  moveTo(p, from, to);
  p.loan = { from: from.id, to: to.id, share, option: option || null, fee, season: G.season };
  (G.loans || (G.loans = [])).push(p.id);
  logTransfer(p, from.name, to.name, fee, 'Kiralık');
}
function returnLoan(p) {
  const L = p.loan; if (!L) return;
  const from = G.teams[L.from], cur = G.teams[p.team];
  G.loans = (G.loans || []).filter(id => id !== p.id); p.loan = null;
  if (from && cur && cur.id !== from.id) moveTo(p, cur, from);
}
function exerciseOption(pid) {
  const p = G.players[pid]; const u = G.teams[G.userTeam];
  if (!p || !p.loan || p.loan.to !== u.id || !p.loan.option) return { status: 'error', msg: 'Kullanılabilir satın alma opsiyonu yok.' };
  const price = p.loan.option;
  if (price > u.transferBudget) return { status: 'error', msg: 'Opsiyon bedeli (' + fmtMoney(price) + ') bütçenizi aşıyor.' };
  const wage = p.wage, years = contractDemand(p, u).years;
  returnLoan(p); doTransfer(p, u, price, wage, years);
  return { status: 'signed', msg: pname(p) + ' için ' + fmtMoney(price) + ' satın alma opsiyonu kullanıldı; ' + years + ' yıllık sözleşme.' };
}
function loanListToggle(pid) {
  const p = G.players[pid]; if (!p || p.team !== G.userTeam || p.loan) return false;
  p.loanListed = !p.loanListed; if (p.loanListed) p.listed = false; return true;
}
// Sezon sonu: kiralıklar döner; yapay zekâ performansa göre opsiyonu kullanabilir
function settleLoans() {
  for (const id of (G.loans || []).slice()) {
    const p = G.players[id]; if (!p || !p.loan) { G.loans = G.loans.filter(x => x !== id); continue; }
    const L = p.loan; const cur = G.teams[p.team];
    if (cur && cur.id !== G.userTeam && L.option && cur.transferBudget >= L.option && p.st.apps >= 12 && avgRating(p) >= 6.85) {
      const price = L.option; returnLoan(p); const d = contractDemand(p, cur); doTransfer(p, cur, price, d.wage, d.years);
      continue;
    }
    if (L.to === G.userTeam) pushNews(pname(p) + ' kiralık süresi bitti, ' + (G.teams[L.from] ? G.teams[L.from].name : 'kulübüne') + "'a döndü.");
    else if (L.from === G.userTeam) pushNews(pname(p) + ' kiralıktan döndü (' + p.st.apps + ' maç).');
    returnLoan(p);
  }
}
// Taksitler ve koşullu ödemeler
function settlePayables() {
  const keep = [];
  for (const x of (G.payables || [])) {
    if (x.due > G.season) { keep.push(x); continue; }
    const a = G.teams[x.from], b = G.teams[x.to]; if (!a || !b) continue;
    a.transferBudget -= x.amount; b.transferBudget += x.amount;
    if (a.id === G.userTeam) pushNews('Taksit ödendi: ' + b.name + "'a " + fmtMoney(x.amount) + ' (' + x.name + ').');
    if (b.id === G.userTeam) pushNews('Taksit alındı: ' + a.name + "'dan " + fmtMoney(x.amount) + ' (' + x.name + ').');
  }
  G.payables = keep;
}
function settleAddons() {
  for (const id in G.players) {
    const p = G.players[id]; const ad = p.addon; if (!ad) continue;
    if (p.team === ad.from && p.st.apps >= ad.apps) {
      const a = G.teams[ad.from], b = G.teams[ad.to];
      if (a && b) { a.transferBudget -= ad.amount; b.transferBudget += ad.amount; if (a.id === G.userTeam || b.id === G.userTeam) pushNews('Bonus maddesi işledi: ' + pname(p) + ' ' + ad.apps + ' maçı geçti, ' + fmtMoney(ad.amount) + ' ödendi.'); }
      p.addon = null;
    } else if (p.team !== ad.from || G.season >= ad.until) p.addon = null;
  }
}
function logTransfer(p, from, to, fee, kind) {
  (G.transfers || (G.transfers = [])).unshift({ season: G.season, week: G.week, pid: p.id, name: pname(p), from, to, fee, kind: kind || null });
  if (G.transfers.length > 60) G.transfers.length = 60;
  if (G.userTeam && from !== G.userTeam && to !== G.userTeam && (fee >= 20e6 || (G.teams[to] && G.teams[to].rep >= 85 && fee >= 8e6))) worldNews(pname(p) + ' ' + (from && G.teams[from] ? G.teams[from].name : 'serbest') + ' → ' + (G.teams[to] ? G.teams[to].name : '?') + (fee ? ' (' + fmtMoney(fee) + ')' : '') + '.', 'tr');
  if (G.userTeam && to === G.userTeam && kind !== 'loanret') { const pc = prosCons(p); const fitTxt = pc.pros.concat(pc.cons).find(x => x.startsWith('Taktik uyum')); if (fitTxt) pushNews('Basın: ' + pname(p) + ' sisteme uyum sağlayabilecek mi? ' + fitTxt + '.'); }
}

function settlePreContracts() {
  for (const id in G.players) {
    const p = G.players[id]; if (!p.pre) continue;
    const b = G.teams[p.pre.to]; const pr = p.pre; p.pre = null;
    if (!b || p.team === b.id) continue;
    const from = p.team ? G.teams[p.team] : null;
    doTransfer(p, b, 0, pr.wage, pr.years + 1); G.transfers[0].kind = 'Ön sözleşme'; // +1: sezon geçişinde bir yıl düşülecek
    if (b.id === G.userTeam) { p.clause = pr.clause ? roundMoney(valueOf(p) * pr.clause) : null; p.promisedRole = pr.role ? { role: pr.role, until: G.season + 1 } : null; }
    if (from && from.id === G.userTeam) pushNews(pname(p) + ' ön sözleşme gereği ' + b.name + "'a gitti.");
  }
}
// Rakipler, sözleşmesi biten oyuncularınızla ön sözleşme yapabilir
function aiPreContracts() {
  if (G.week < WIN_WINTER[0] || G.week > 35) return;
  const u = G.teams[G.userTeam]; if (!u) return;
  const teams = Object.values(G.teams).filter(t => t.tier === 1 && t.id !== u.id);
  for (const id of u.players) {
    const p = G.players[id]; if (p.contract !== 1 || p.pre || p.loan || p.age >= 33) continue;
    let pr = 0.012 * (isKeyPlayer(p) ? 1.5 : 1) * (p.wantsOut || p.morale < 55 ? 3 : 1);
    if (ability(p) < teamAvgAbility(u, 11) - 6) pr *= 0.4;
    if (rnd() > pr) continue;
    const bs = teams.filter(t => t.rep >= u.rep - 8 && ability(p) >= teamAvgAbility(t, 11) - 4 && willingToJoin(p, t));
    if (!bs.length) continue;
    const b = pick(bs); const d = contractDemand(p, b);
    p.pre = { to: b.id, wage: Math.round(d.wage * 1.1 / 50) * 50, years: d.years };
    pushNews('⚠ ' + pname(p) + ', ' + b.name + ' ile ön sözleşme imzaladı; sezon sonunda bonservissiz ayrılacak. Sözleşmesi bitmek üzere olan oyuncularınızı zamanında yenileyin.');
  }
}
// ---------------------------------------------------------------- EKONOMİ VE YÖNETİM
// Ölçek: kulübün "gelir tabanı" (itibar ve lig zenginliği); tüm gelir/gider kalemleri buna orantılı
function finBase(t) { const L = LEAGUES.find(l => l.id === t.league) || { money: 1 }; return Math.pow(t.rep, 4) * (L.money || 1) * 0.8; }
const TICKET = { low: { name: 'Düşük', price: 0.8, fill: 0.1, fan: 0.4 }, normal: { name: 'Normal', price: 1, fill: 0, fan: 0 }, high: { name: 'Yüksek', price: 1.3, fill: -0.12, fan: -0.5 } };
const FACILITY_MAX = 5;
function facilitiesOf(t) {
  if (!t.fac) { const l = clamp(Math.round((t.rep - 45) / 12), 1, 4); t.fac = { train: l, cap: Math.round(clamp(6000 + (t.rep - 55) * 1450, 8000, 80000) / 500) * 500 }; }
  return t.fac;
}
function ticketPrice(t) { const L = LEAGUES.find(l => l.id === t.league) || { money: 1 }; return Math.round(10 * (L.money || 1) * TICKET[t.ticket || 'normal'].price * 10) / 10; }
function fansOf(t) { if (t.fans == null) t.fans = 60; return t.fans; }
// Doluluk: itibar, son 5 maç formu, taraftar memnuniyeti, bilet fiyatı
function attendanceRate(t) {
  const L = leagueOf(t.id); const row = L && L.table[t.id]; const f = row ? row.form.slice(-5) : [];
  const formPts = f.length ? f.reduce((s, x) => s + (x === 'G' ? 3 : x === 'B' ? 1 : 0), 0) / f.length : 1.4;
  return clamp(0.45 + (t.rep - 50) * 0.008 + (formPts - 1.4) * 0.08 + (fansOf(t) - 60) * 0.004 + TICKET[t.ticket || 'normal'].fill, 0.25, 1);
}
function gateIncome(t, mult) { const fc = facilitiesOf(t); const att = Math.round(fc.cap * attendanceRate(t)); return { att, money: Math.round(att * ticketPrice(t) * (mult || 1)) }; }
// Haftalık tesis gideri (sezonluk toplamın 1/40'ı): antrenman tesisi, altyapı tesisi, gözlemcilik, stadyum bakımı
function upkeepSeason(t) {
  const fc = facilitiesOf(t), ac = academyOf(t);
  return Math.round(finBase(t) * (0.022 * fc.train + 0.022 * ac.fac + 0.013 * ac.scout) + fc.cap * 40 * ((LEAGUES.find(l => l.id === t.league) || {}).money || 1));
}
// Yayın + ticari gelir (sezonluk): itibarla artan pay + ligin eşit dağıtılan havuzu
function leagueMeanBase(lid) { const L = G.leagues.find(l => l.id === lid); if (!L) return 0; return L.teams.reduce((s, id) => s + finBase(G.teams[id]), 0) / L.teams.length; }
function tvIncome(t, mB) { return Math.round(finBase(t) * (0.2 + 0.7 * Math.max(0, (t.rep - 60) / 35)) + (mB == null ? leagueMeanBase(t.league) : mB) * 0.1); }
// Tahmini haftalık nakit akışı (iç saha maçı haftaların yarısı varsayımıyla)
function weeklyCashFlow(t) {
  const inc = Math.round(gateIncome(t).money * 0.5 + (t.sponsor ? t.sponsor.base : (t.sponsorOffers && t.sponsorOffers[0] ? t.sponsorOffers[0].base : 0)) / SEASON_WEEKS + tvIncome(t) / SEASON_WEEKS);
  const out = wageBill(t) + Math.round(upkeepSeason(t) / SEASON_WEEKS);
  return { inc, out, net: inc - out };
}
function trainFacilityCost(t) { const fc = facilitiesOf(t); if (fc.train >= FACILITY_MAX) return null; const L = LEAGUES.find(l => l.id === t.league); return roundMoney(1.2e6 * Math.pow(fc.train + 1, 2) * (L.money || 1)); }
function stadiumCost(t) { const fc = facilitiesOf(t); if (fc.cap >= 90000) return null; const L = LEAGUES.find(l => l.id === t.league); return roundMoney(Math.round(fc.cap * 0.1) * 2500 * (L.money || 1)); }
function upgradeFacility(kind) {
  const t = G.teams[G.userTeam]; const fc = facilitiesOf(t); const b = board();
  const cost = kind === 'train' ? trainFacilityCost(t) : stadiumCost(t);
  if (cost == null) return { ok: false, msg: 'En üst seviye.' };
  if (kind === 'stadium' && b.conf < 55) return { ok: false, msg: 'Yönetim stadyum genişletmeyi onaylamadı (güven en az 55 olmalı, şu an ' + Math.round(b.conf) + ').' };
  if (cost > t.transferBudget) return { ok: false, msg: 'Transfer bütçesi yetersiz (' + fmtMoney(cost) + ').' };
  t.transferBudget -= cost; finAdd('invest', -cost);
  if (kind === 'train') { fc.train++; pushNews('Antrenman tesisleri ' + fc.train + '. seviyeye yükseltildi (' + fmtMoney(cost) + ').'); }
  else { const add = Math.round(fc.cap * 0.1 / 500) * 500; fc.cap += add; t.fans = clamp(fansOf(t) + 4, 0, 100); pushNews('Stadyuma ' + add.toLocaleString('tr-TR') + ' koltuk eklendi (' + fmtMoney(cost) + ').'); }
  return { ok: true, msg: kind === 'train' ? 'Antrenman tesisi ' + fc.train + '. seviye.' : 'Kapasite ' + fc.cap.toLocaleString('tr-TR') + '.' };
}
// antrenman tesisi: gelişim ve sakatlık süresi
function trainFacEffect(t) { const l = t ? facilitiesOf(t).train : 3; return { dev: 0.91 + 0.03 * l, injLen: 1.09 - 0.03 * l }; }
function setTicket(k) { if (!TICKET[k]) return false; const t = G.teams[G.userTeam]; t.ticket = k; pushNews('Bilet fiyatları: ' + TICKET[k].name + ' (' + fmtMoney(ticketPrice(t)) + ').'); return true; }

// Sponsorluk: sezon başında 3 teklif; seçilmezse 2. haftada garantili olan otomatik imzalanır
const SPONSOR_NAMES = ['Anadolu Enerji', 'Boğaziçi Telekom', 'Kuzey Lojistik', 'Ege Gıda', 'Atlas Sigorta', 'Marmara Yapı', 'Delta Bank', 'Zirve Otomotiv', 'Vega Teknoloji', 'Pusula Seyahat', 'Mavi Hava Yolları', 'Toros Çimento'];
function sponsorOffers(t) {
  const B = finBase(t); const nm = SPONSOR_NAMES.slice(); const take = () => nm.splice(ri(0, nm.length - 1), 1)[0];
  const k = 0.85 + (fansOf(t) - 60) * 0.004;
  return [
    { name: take(), kind: 'fixed', base: roundMoney(B * 0.15 * k), winBonus: 0, targetBonus: 0, years: 1, desc: 'Garantili ödeme, risk yok.' },
    { name: take(), kind: 'perf', base: roundMoney(B * 0.09 * k), winBonus: roundMoney(B * 0.0045 * k), targetBonus: roundMoney(B * 0.05 * k), years: 1, desc: 'Düşük taban + galibiyet ve hedef primi.' },
    { name: take(), kind: 'long', base: roundMoney(B * 0.165 * k), winBonus: 0, targetBonus: 0, years: 3, desc: '3 sezon sabit; itibar artsa da yükselmez.' },
  ];
}
function setupSponsor(t) {
  if (t.sponsor && t.sponsor.until >= G.season) return;
  if (t.id === G.userTeam) { t.sponsorOffers = sponsorOffers(t); t.sponsor = null; return; }
  const o = sponsorOffers(t)[0]; t.sponsor = Object.assign({}, o, { until: G.season });
}
function chooseSponsor(i) {
  const t = G.teams[G.userTeam]; const o = (t.sponsorOffers || [])[i]; if (!o) return { ok: false, msg: 'Teklif yok.' };
  t.sponsor = Object.assign({}, o, { until: G.season + o.years - 1, since: G.season }); t.sponsorOffers = null;
  pushNews('Forma sponsoru: ' + o.name + ' (' + fmtMoney(o.base) + '/sezon' + (o.years > 1 ? ', ' + o.years + ' sezon' : '') + ').');
  return { ok: true, msg: o.name + ' ile anlaşıldı.' };
}

// Sezon muhasebesi (kullanıcı)
function finAdd(k, v) {
  if (!G.fin || G.fin.season !== G.season) { if (G.fin) G.finPrev = G.fin; G.fin = { season: G.season, gate: 0, sponsor: 0, tv: 0, bonus: 0, wages: 0, upkeep: 0, prize: 0, tIn: 0, tOut: 0, invest: 0, att: 0, games: 0 }; }
  G.fin[k] = (G.fin[k] || 0) + v;
}
function weeklyEconomy(w) {
  const done = new Set();
  const pay = (t, k, v) => { t.transferBudget += v; if (t.id === G.userTeam) finAdd(k, v); };
  for (const L of G.leagues) for (const f of (L.fixtures[w] || [])) {
    const h = G.teams[f.h]; const gi = gateIncome(h); pay(h, 'gate', gi.money);
    if (h.id === G.userTeam) { finAdd('att', gi.att); finAdd('games', 1); }
  }
  for (const tie of weekTies(w)) {
    if (tie.hg == null) continue; const h = G.teams[tie.h], a = G.teams[tie.a]; if (!h || !a) continue;
    const gi = gateIncome(h, tie.neutral ? 1.5 : 1); const half = Math.round(gi.money / 2); pay(h, 'gate', half); pay(a, 'gate', half);
  }
  for (const L of G.leagues) { const mB = leagueMeanBase(L.id); for (const id of L.teams) {
    const t = G.teams[id]; if (done.has(id)) continue; done.add(id);
    if (t.id !== G.userTeam && !t.sponsor) setupSponsor(t);
    if (t.id === G.userTeam && !t.sponsor && G.week >= PRESEASON + 1 && t.sponsorOffers) chooseSponsor(0);
    if (t.sponsor) pay(t, 'sponsor', Math.round(t.sponsor.base / SEASON_WEEKS));
    pay(t, 'upkeep', -Math.round(upkeepSeason(t) / SEASON_WEEKS));
    pay(t, 'tv', Math.round(tvIncome(t, mB) / SEASON_WEEKS));
    pay(t, 'wages', -wageBill(t));
    // galibiyet primi + taraftar memnuniyeti
    const row = L.table[id]; const last = row.form.length && row.p > 0 && (L.fixtures[w] || []).some(f => f.h === id || f.a === id) ? row.form[row.form.length - 1] : null;
    if (last === 'G' && t.sponsor && t.sponsor.winBonus) pay(t, 'bonus', t.sponsor.winBonus);
    let fd = last === 'G' ? 2 : last === 'M' ? -2 : 0;
    fd += TICKET[t.ticket || 'normal'].fan + (60 - fansOf(t)) * 0.1;
    t.fans = clamp(fansOf(t) + fd, 0, 100);
  } }
  if (G.userTeam) boardWeekly(w);
}

// Yönetimin güveni (0-100): sonuçlar, finansal sağlık, taraftar memnuniyeti
function confAdd(k, v, why) {
  const b = G.board; if (!b) return;
  b.conf = clamp((b.conf == null ? 60 : b.conf) + v, 0, 100);
  b.cmp = b.cmp || { res: 0, fin: 0, fan: 0, cup: 0, med: 0 }; b.cmp[k] = (b.cmp[k] || 0) + v;
  if (why) { (b.log || (b.log = [])).unshift({ s: G.season, w: G.week, v: Math.round(v * 10) / 10, why }); if (b.log.length > 10) b.log.length = 10; }
}
function boardWeekly(w) {
  const b = board(); const t = G.teams[G.userTeam]; const L = leagueOf(t.id);
  if (b.conf == null) b.conf = 60;
  const before = b.conf;
  if (w >= 8) {
    const pos = sortedTable(L).findIndex(r => r.id === t.id) + 1;
    confAdd('res', pos <= b.pos ? 0.3 : -clamp((pos - b.pos) * 0.12, 0, 1.2));
  }
  if (t.transferBudget < 0) confAdd('fin', -1.5, w % 4 === 0 ? 'Transfer bütçesi ekside' : null);
  else if (wageBill(t) > t.wageBudget) confAdd('fin', -0.5, w % 4 === 0 ? 'Maaşlar bütçeyi aşıyor' : null);
  else confAdd('fin', 0.1);
  confAdd('fan', (fansOf(t) - 55) * 0.012);
  if (before >= 25 && b.conf < 25) pushNews('⚠ Yönetim kurulu gidişattan endişeli. Güven ' + Math.round(b.conf) + '; sezon sonunda 25 altında kalırsa görevinize son verilecek.');
}
// Yönetimden talepler: ek bütçe (sezonda bir kez)
function boardRequest(kind) {
  const b = board(); const t = G.teams[G.userTeam];
  if (kind === 'budget') {
    if (b.reqS === G.season) return { ok: false, msg: 'Bu sezon zaten ek bütçe istediniz.' };
    b.reqS = G.season;
    if (b.conf >= 65) { const amt = roundMoney(finBase(t) * 0.1); t.transferBudget += amt; finAdd('prize', amt); confAdd('fin', -6, 'Ek bütçe talebi'); return { ok: true, msg: 'Yönetim ' + fmtMoney(amt) + ' ek transfer bütçesi verdi.' }; }
    confAdd('fin', -3, 'Reddedilen bütçe talebi'); return { ok: false, msg: 'Yönetim talebi reddetti (güven en az 65 olmalı).' };
  }
  return { ok: false, msg: 'Bilinmeyen talep.' };
}

// ---------------------------------------------------------------- SEZON SONU
function seasonLabel(y) { return y + '-' + String((y + 1) % 100).padStart(2, '0'); }
function endSeason() {
  const summary = { season: seasonLabel(G.season), leagues: [], user: null };
  for (const L of G.leagues) {
    const tab = sortedTable(L);
    const pl = L.teams.flatMap(id => G.teams[id].players.map(pid => G.players[pid]));
    const top = pl.slice().sort((a, b) => b.st.goals - a.st.goals || b.st.assists - a.st.assists)[0];
    const best = pl.filter(p => p.st.apps >= 18).sort((a, b) => score(b) - score(a))[0] || top;
    const rec = {
      id: L.id, name: L.name,
      champion: tab[0].id, second: tab[1].id, third: tab[2].id,
      relegated: tab.slice(tab.length - 3).map(r => r.id),
      topScorer: top ? { pid: top.id, name: pname(top), team: G.teams[top.team] ? G.teams[top.team].name : '-', goals: top.st.goals } : null,
      bestPlayer: best ? { pid: best.id, name: pname(best), team: G.teams[best.team] ? G.teams[best.team].name : '-', rating: +avgRating(best).toFixed(2), goals: best.st.goals } : null,
      table: tab.map(r => ({ id: r.id, name: G.teams[r.id].name, p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts })),
    };
    summary.leagues.push(rec);
    tab.forEach((r, i) => G.teams[r.id].history.push({ season: summary.season, pos: i + 1, pts: r.pts, league: L.id }));
  }
  summary.cups = (G.cups || []).filter(c => c.winner).map(c => ({ id: c.id, name: c.name, winner: c.winner, runnerUp: c.runnerUp }));
  summary.euro = (G.euro || []).filter(c => c.winner).map(c => ({ id: c.id, name: c.name, winner: c.winner, runnerUp: c.runnerUp }));
  if (G.superCup && G.superCup.winner) summary.cups.unshift({ id: 'TSK', name: G.superCup.name, winner: G.superCup.winner, runnerUp: G.superCup.ties[0].win === G.superCup.ties[0].h ? G.superCup.ties[0].a : G.superCup.ties[0].h });
  const ul = leagueOf(G.userTeam); const urec = summary.leagues.find(l => l.id === ul.id);
  const upos = urec.table.findIndex(r => r.id === G.userTeam) + 1;
  const b = board(); const relegated = upos > urec.table.length - 3; const met = upos <= b.pos;
  b.miss = met ? 0 : b.miss + 1;
  const ut = G.teams[G.userTeam];
  if (met && ut.sponsor && ut.sponsor.targetBonus) { ut.transferBudget += ut.sponsor.targetBonus; finAdd('bonus', ut.sponsor.targetBonus); }
  confAdd('res', met ? 15 + Math.min(10, (b.pos - upos) * 2) : -12 - Math.min(18, (upos - b.pos) * 3), met ? 'Sezon hedefi tutturuldu' : 'Sezon hedefi tutmadı');
  const lowConf = b.conf < 25;
  const sacked = relegated || b.miss >= BOARD_MAX_MISS || lowConf;
  summary.user = { team: G.userTeam, teamName: G.teams[G.userTeam].name, pos: upos, league: ul.id, relegated, champion: upos === 1,
    target: b.target, targetPos: b.pos, met, miss: b.miss, sacked, reason: relegated ? 'relegated' : b.miss >= BOARD_MAX_MISS ? 'target' : lowConf ? 'confidence' : null, conf: Math.round(b.conf), fin: G.fin ? Object.assign({}, G.fin) : null };
  G.history.push(summary);
  G.lastSummary = summary;
  G.phase = 'summary';
  return summary;
}
function score(p) { return avgRating(p) * 10 + p.st.goals * 0.5 + p.st.assists * 0.3 + p.st.motm * 0.4; }

function startNewSeason(newTeamId) {
  const sum = G.lastSummary;
  processPendingSales(); // yaz dönemi açılır: kapalı dönemde anlaşılan satışlar

  // 1) Lig ödülleri ve itibar
  for (const rec of sum.leagues) {
    const n = rec.table.length; const LD = LEAGUES.find(l => l.id === rec.id); const mB = leagueMeanBase(rec.id);
    rec.table.forEach((r, i) => {
      const t = G.teams[r.id];
      // sıralama ödülü: ligin ortalama gelir tabanına orantılı (şampiyon ≈ %55, son ≈ %3)
      const prize = roundMoney(mB * 0.4 * (n - i) / n + (i === 0 ? mB * 0.15 : 0));
      t.transferBudget += prize; if (t.id === G.userTeam) finAdd('prize', prize);
      const exp = 92 + LD.repBase - i * 2.35 * 19 / (n - 1); t.rep = clamp(Math.round(t.rep + (exp - t.rep) * 0.12 + (i < 3 ? 1 : 0)), 30, 96);
    });
  }
  // 2) Küme düşme / yükselme
  for (const rec of sum.leagues) {
    const L = G.leagues.find(l => l.id === rec.id); const pool = G.pools[L.id];
    const promoted = pool.slice().sort((a, b) => (teamAvgAbility(G.teams[b]) + rf(0, 6)) - (teamAvgAbility(G.teams[a]) + rf(0, 6))).slice(0, 3);
    for (const id of rec.relegated) { L.teams = L.teams.filter(x => x !== id); G.teams[id].tier = 2; G.teams[id].rep = clamp(G.teams[id].rep - 5, 30, 90); pool.push(id); }
    for (const id of promoted) { G.pools[L.id] = G.pools[L.id].filter(x => x !== id); L.teams.push(id); G.teams[id].tier = 1; G.teams[id].rep = clamp(G.teams[id].rep + 3, 30, 90); }
    G.pools[L.id] = pool.filter(x => !promoted.includes(x));
    rec.promoted = promoted;
  }
  // 2b) Kiralıklar döner, bonus maddeleri işler, ön sözleşmeler devreye girer
  settleAddons(); settleLoans(); settlePreContracts();
  // 3) Oyuncu gelişimi, yaşlanma, emeklilik, sözleşmeler
  const retire = [];
  for (const id in G.players) {
    const p = G.players[id];
    p.career.seasons++;
    develop(p, 0.5); p.trA = 0; p.trN = 0;
    p.age++;
    { const ra = p.pos === 'GK' ? 3 : 0; if (p.age >= 34 + ra && (rnd() < (p.age - 32 - ra) * 0.22 || p.age >= 38 + ra)) { retire.push(p); continue; } } // kaleciler daha geç bırakır
    if (p.team) {
      p.contract--;
      if (p.contract <= 0) {
        const t = G.teams[p.team];
        const keep = t.id !== G.userTeam && rnd() < (p.age >= 32 ? 0.4 : 0.8) && t.players.length <= 26;
        if (keep) { const d = contractDemand(p, t); p.contract = d.years; p.wage = d.wage; }
        else { t.players = t.players.filter(x => x !== p.id); if (t.id === G.userTeam) pushNews(pname(p) + ' sözleşmesi bittiği için kulüpten ayrıldı.'); p.team = null; p.contract = 0; G.freeAgents.push(p.id); }
      }
    }
    p.st = emptyStats(); p.ratings = []; p.form = 6.5; p.cond = 100; p.inj = 0; p.ban = 0; p.ycCount = 0; p.listed = false; p.loanListed = false;
    p.morale = p.wantsOut ? 45 : 70; p.pt = []; p.promise = null; if (!p.wantsOut) { p.unhappy = 0; p.complaint = false; }
    p.value = valueOf(p);
  }
  for (const p of retire) {
    if (p.team) { const t = G.teams[p.team]; t.players = t.players.filter(x => x !== p.id); if (t.id === G.userTeam) pushNews(pname(p) + ' (' + p.age + ') futbolu bıraktı.'); }
    G.freeAgents = G.freeAgents.filter(x => x !== p.id);
    if (G.shortlist) G.shortlist = G.shortlist.filter(x => x !== p.id);
    delete G.players[p.id];
  }
  // serbest oyuncu havuzunu sınırla
  G.freeAgents = G.freeAgents.filter(id => G.players[id]);
  if (G.freeAgents.length > 160) {
    const s = G.freeAgents.map(id => G.players[id]).sort((a, b) => (ability(b) - b.age) - (ability(a) - a.age));
    s.slice(160).forEach(p => delete G.players[p.id]); G.freeAgents = s.slice(0, 160).map(p => p.id);
  }
  // 4) Altyapı + kadro tamamlama
  for (const tid in G.teams) {
    const t = G.teams[tid]; const L = LEAGUES.find(l => l.id === t.league);
    const q = teamQuality(t.rep, L);
    const ac = academyOf(t);
    const n = ri(2, 3) + (ac.scout >= 3 ? 1 : 0) + (ac.scout >= 5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const star = rnd() < 0.02 + 0.03 * (ac.scout - 1) + 0.015 * (ac.fac - 1);
      const pos = pick(SQUAD_BASE); const p = newPlayer(pos, q - ri(14, 24) + (ac.fac - 3) * 2 + (star ? 6 : 0), ri(16, 18), L.nat);
      p.pot = star ? clamp(ri(86, 94), ability(p) + 10, 96) : clamp(Math.round(q + ri(-8, 12) + (ac.fac - 3) * 3 + (ac.scout - 3) * 2), ability(p) + 5, 95);
      p.contract = 3; p.yth = t.id;
      addPlayer(p, t); p.value = valueOf(p); p.wage = Math.round(baseWage(p, t.rep) * 0.5 / 50) * 50;
      if (t.id === G.userTeam) pushNews('Altyapıdan A takıma: ' + pname(p) + ' (' + POS_TR[pos] + ', ' + p.age + ')' + (star ? ' — büyük yetenek!' : ''));
    }
    while (t.players.length < 20) {
      const need = aiNeedPos(t); const pos = pick(POS.filter(x => POS_GROUP[x] === need));
      const p = newPlayer(pos, q - ri(4, 10), ri(20, 29), rnd() < .3 ? 'FOR' : L.nat); addPlayer(p, t); p.value = valueOf(p); p.wage = baseWage(p, t.rep); p.contract = ri(1, 3);
    }
    if (t.id !== G.userTeam) {
      while (gkCount(t) < 2) { const best = squadOf(t).filter(p => p.pos === 'GK').map(ability).sort((a, b) => b - a)[0]; const tq = teamAvgAbility(t, 11);
        const p = newPlayer('GK', best == null || best < tq - 4 ? q - ri(0, 4) : q - ri(6, 12), ri(22, 31), rnd() < .3 ? 'FOR' : L.nat); addPlayer(p, t); p.value = valueOf(p); p.wage = baseWage(p, t.rep); p.contract = ri(2, 3); }
      while (t.players.length > 26) aiTrim(t);
    } else if (!gkCount(t)) { const p = newPlayer('GK', q - ri(10, 16), ri(18, 21), L.nat); p.contract = 2; p.yth = t.id; addPlayer(p, t); p.value = valueOf(p); p.wage = Math.round(baseWage(p, t.rep) * 0.5 / 50) * 50; pushNews('Kadroda kaleci kalmadı; altyapıdan ' + pname(p) + ' A takıma alındı.'); }
    t.wageBudget = Math.max(t.wageBudget, Math.round(wageBill(t) * 1.12 / 100) * 100);
    t.wageBudget = Math.round(t.wageBudget * (0.95 + t.rep / 600) / 100) * 100;
  }
  // 5) İş değişikliği (küme düşme / kovulma)
  if (newTeamId) { takeOverCoach(newTeamId, G.userTeam); G.userTeam = newTeamId; G.board = { miss: 0 }; pushNews(G.manager + ' yeni kulübü ' + G.teams[newTeamId].name + ' ile anlaştı.'); }
  // 6) Yeni fikstür
  { const ut = G.teams[G.userTeam]; if (ut && ut.te) { ut.te.fam *= 0.85; ut.te.streak = 0; } } G.drawShow = null; G.agents = []; G.rumors = [];
  G.season++; G.week = 0; G.negotiations = {}; G.inbox = []; G.lastUserMatch = null;
  settlePayables();
  // yapay zekâ kulüpleri: ekside kalan kasayı sahip/kredi kapatır (iflas sarmalını önler)
  for (const tid in G.teams) { const t = G.teams[tid]; if (tid !== G.userTeam && t.transferBudget < 0) t.transferBudget = roundMoney(finBase(t) * 0.05); }
  for (const tid in G.teams) setupSponsor(G.teams[tid]);
  if (G.board && G.board.conf != null) {
    const ut = G.teams[G.userTeam];
    if (!newTeamId && G.board.conf >= 75) { const amt = roundMoney(finBase(ut) * 0.08); ut.transferBudget += amt; finAdd('prize', amt); pushNews('Yönetim güven primi: ' + fmtMoney(amt) + ' ek transfer bütçesi.'); }
    G.board.conf = Math.round(50 + (G.board.conf - 50) * 0.6); G.board.log = [];
  }
  if (G.shortlist) G.shortlist = G.shortlist.filter(id => G.players[id]);
  if (G.media) { const m = G.media; m.press = {}; m.promise = null; m.post = null; m.bold = null; m.pressure = newTeamId ? 30 : Math.round(30 + (m.pressure - 30) * 0.5); if (newTeamId) m.rel = Math.round(60 + (m.rel - 60) * 0.5); }
  for (const L of G.leagues) { L.fixtures = makeFixtures(L.teams); resetTable(L); }
  const trk = (sum.cups || []).find(c => c.id === 'TRK'); const tur = sum.leagues.find(l => l.id === 'TUR');
  setupCups(tur ? { league: tur, cupWinner: trk ? trk.winner : null } : null);
  setupEuro(sum);
  for (const tid in G.teams) autoSelect(G.teams[tid], tid === G.userTeam);
  G.phase = 'season';
  const b = board();
  pushNews(seasonLabel(G.season) + ' sezonu başladı. Hedef: ' + b.target + ' (en kötü ' + b.pos + '. sıra).' + (b.miss ? ' Yönetim uyarıyor: hedef bu sezon da tutmazsa yollar ayrılacak.' : ''));
}
// Sezon performansı endeksi: maç puanı ve gol+asist/maç, mevki grubunun medyanı (0) ile ilk %10'u (1) arasında ölçeklenir.
// Eşikler simülasyonla ölçüldü (bir sezon, 15+ maç oynayan oyuncular). Düzenli oynamayana (maçların %40'ından az) endeks yok.
const PERF_REF = { GK: [7.0, 7.42, 0, 0.04], D: [6.39, 6.78, 0.08, 0.19], M: [6.55, 6.9, 0.15, 0.29], W: [6.84, 7.37, 0.37, 0.71], S: [6.8, 7.37, 0.32, 0.63] };
const PERF_GRP = { GK: 'GK', DR: 'D', DC: 'D', DL: 'D', DM: 'M', MC: 'M', MR: 'W', ML: 'W', AMR: 'W', AML: 'W', AMC: 'W', ST: 'S' };
function perfIndex(p) {
  if (!p || !p.st || p.st.apps < 5 || !p.st.rN) return null;
  const L = p.team ? leagueOf(p.team) : null; const played = L && L.table[p.team] ? L.table[p.team].p : 0;
  if (played && p.st.apps < played * 0.4) return null;
  const R = PERF_REF[PERF_GRP[p.pos] || 'M'];
  const zr = (avgRating(p) - R[0]) / (R[1] - R[0]);
  if (p.pos === 'GK') return clamp(zr, -1, 2);
  const zg = ((p.st.goals + p.st.assists) / p.st.apps - R[2]) / (R[3] - R[2]);
  return clamp(0.6 * zr + 0.4 * zg, -1, 2);
}
function perfLabel(v) { return v == null ? null : v >= 1.2 ? 'Olağanüstü' : v >= 0.6 ? 'Çok iyi' : v >= 0.2 ? 'İyi' : v >= -0.4 ? 'Ortalama' : 'Zayıf'; }
// Gelişim katkısı (yetenek puanı): yalnız iyi performans ödüllendirilir. Sezon sonunda iki yarıda da iyi olana istikrar çarpanı.
function perfBonus(p, seasonEnd) {
  const v = perfIndex(p); if (v == null) { if (!seasonEnd) p.perfH = null; return 0; }
  let b = Math.max(0, v - 0.4) * (p.age <= 23 ? 1.8 : p.age <= 30 ? 1.3 : 1.1) + Math.min(0, v + 0.2) * 1.5; // düzenli oynayıp zayıf kalan için hafif fren (lig geneli enflasyonu dengeler)
  if (!seasonEnd) { p.perfH = v; return b * 0.5; }
  const steady = p.perfH != null && p.perfH >= 0.6 && v >= 0.6; if (steady) b *= 1.5;
  p.perfLast = { v: Math.round(v * 100) / 100, bonus: Math.round(b * 10) / 10, steady, season: G.season }; p.perfH = null;
  if (steady && p.team === G.userTeam) pushNews(pname(p) + ' sezon boyu süren performansıyla gelişimini hızlandırdı (+' + (Math.round(b * 10) / 10) + ' yetenek).');
  return b;
}
function develop(p, frac) {
  frac = frac || 1;
  const ab = ability(p); let d = 0;
  const L = p.team ? leagueOf(p.team) : null; const played = L && L.table[p.team] ? L.table[p.team].p : G.week * 0.9;
  let playFactor = clamp(p.st.apps / Math.max(4, played * 0.65), 0.3, 1.2);
  if (p.trN) playFactor *= p.trA / p.trN; // antrenman yoğunluğu (sezon ortalaması)
  if (p.age <= 21 && p.team && G.teams[p.team]) playFactor *= 0.85 + 0.075 * academyOf(G.teams[p.team]).fac;
  if (p.age <= 23 && p.team && G.teams[p.team]) playFactor *= trainFacEffect(G.teams[p.team]).dev;
  if (p.age <= 23) d = (p.pot - ab) * rf(0.15, 0.4) * playFactor;
  else if (p.age <= 28) d = (p.pot - ab) * rf(0.05, 0.3) + rf(-1, 1);
  else if (p.age <= (p.pos === 'GK' ? 33 : 30)) d = p.pos === 'GK' && p.age <= 31 ? rf(-1, 1) : rf(-2, 0.5); // kaleciler daha geç zirve yapar
  else d = -rf(1.5, 3.5) - (p.age - (p.pos === 'GK' ? 34 : 31)) * 0.8;
  d *= frac;
  d *= philoMul(p, d);
  if (p.pos === 'GK' && d > 0 && p.team && G.teams[p.team]) d *= 0.8 + staffR(G.teams[p.team]).g * 0.025;
  const seasonEnd = G.week >= SEASON_WEEKS; const pb = perfBonus(p, seasonEnd); d += pb;
  if (pb > 0 && seasonEnd && perfIndex(p) >= 1 && ab >= p.pot - 3) p.pot = Math.min(99, p.pot + Math.round(pb * 0.6)); // tavanı da yükselir
  const steps = d / 5; // ölçek 1-20
  const w = ROLE_W[p.pos];
  for (const k of ALL_ATTRS) {
    if (ATTRS.goalkeeping.includes(k) && p.pos !== 'GK') continue;
    let delta = steps * (w[k] ? 1.2 : 0.6) + gauss() * 0.35;
    if (d < 0 && ATTRS.physical.includes(k)) delta *= 1.5;
    if (d < 0 && ATTRS.mental.includes(k)) delta *= 0.4;
    p.a[k] = clamp(p.a[k] + delta, 1, 20);
  }
  for (const k of ALL_ATTRS) p.a[k] = Math.round(p.a[k] * 10) / 10;
  if (ability(p) > p.pot) p.pot = ability(p);
}
function jobOffers() {
  const cur = G.teams[G.userTeam];
  const all = G.leagues.flatMap(L => L.teams).map(id => G.teams[id]);
  const down = new Set(G.lastSummary && G.phase === 'summary' ? G.lastSummary.leagues.flatMap(l => l.relegated) : []);
  return all.filter(t => t.id !== cur.id && !down.has(t.id) && t.rep <= cur.rep + 6).sort((a, b) => b.rep - a.rep).slice(0, 8);
}

// ---------------------------------------------------------------- MORAL, OYNAMA SÜRESİ, ANTRENMAN
const TRAINING = {
  light: { name: 'Hafif', dev: 0.85, inj: 0.75, injLen: 0.9, rec: 6, desc: 'Daha hızlı toparlanma, daha az sakatlık; gençler daha yavaş gelişir.' },
  normal: { name: 'Normal', dev: 1, inj: 1, injLen: 1, rec: 0, desc: 'Dengeli program.' },
  heavy: { name: 'Yoğun', dev: 1.2, inj: 1.4, injLen: 1.15, rec: -6, desc: 'Gençler daha hızlı gelişir; yorgunluk ve sakatlık riski artar.' },
  tactic: { name: 'Taktik ağırlıklı', dev: 0.92, inj: 0.9, injLen: 1, rec: 2, tac: 1.7, desc: 'Taktik anlama hızla artar (Taktiksel Etkinlik ↑); gençlerin bireysel gelişimi biraz yavaşlar.' },
};
function trainingOf(t) { return TRAINING[(t && t.training) || 'normal']; }
function setTraining(k) { if (!TRAINING[k]) return false; G.teams[G.userTeam].training = k; pushNews('Antrenman programı: ' + TRAINING[k].name + '.'); return true; }
const MID_SEASON_DEV = 21;
const ROLE_EXPECT = { 'Yıldız': 0.8, 'İlk 11': 0.6, 'Rotasyon': 0.3, 'Yedek': 0.08, 'Genç': 0.1 };
function squadRoles(t) {
  // Oyuncunun kendini gördüğü rol: mevkiye göre en iyi ilk 11 (sakatlar dahil), en iyi 3'ü yıldız; sonraki 5 rotasyon
  const tmp = { id: '_roles', players: t.players, formation: bestFormation(t), lineup: [], bench: [] };
  const saveInj = t.players.map(id => [id, G.players[id].inj, G.players[id].ban]);
  saveInj.forEach(([id]) => { G.players[id].inj = 0; G.players[id].ban = 0; });
  autoSelect(tmp, true);
  saveInj.forEach(([id, i, bn]) => { G.players[id].inj = i; G.players[id].ban = bn; });
  const xi = tmp.lineup.filter(Boolean); const out = {};
  const stars = xi.slice().sort((x, y) => ability(G.players[y]) - ability(G.players[x])).slice(0, 3);
  xi.forEach(id => out[id] = stars.includes(id) ? 'Yıldız' : 'İlk 11');
  tmp.bench.forEach(id => { if (!out[id]) out[id] = G.players[id].age <= 20 ? 'Genç' : 'Rotasyon'; });
  t.players.forEach(id => { const p = G.players[id]; if (!out[id] || (p.pos === 'GK' && !xi.includes(id))) out[id] = p.age <= 20 ? 'Genç' : 'Yedek'; });
  return out;
}
function pushPT(p, v) { (p.pt || (p.pt = [])).push(v); if (p.pt.length > 8) p.pt.shift(); }
function ptRatio(p) { return p.pt && p.pt.length ? p.pt.reduce((a, b) => a + b, 0) / p.pt.length : null; }
function moraleLabel(m) { return m >= 80 ? 'Çok iyi' : m >= 65 ? 'İyi' : m >= 50 ? 'Normal' : m >= 35 ? 'Düşük' : 'Çok düşük'; }
function weeklyMorale() {
  for (const tid in G.teams) {
    const t = G.teams[tid]; const user = tid === G.userTeam;
    if (G.week % 4 === 0 || t.players.some(id => !G.players[id].role)) { const roles = squadRoles(t); t.players.forEach(id => G.players[id].role = roles[id]); }
    const outN = t.players.filter(id => G.players[id].wantsOut).length;
    for (const id of t.players) {
      const p = G.players[id];
      const r = ptRatio(p); if (r == null || p.pt.length < 3) continue;
      const pr = p.promisedRole && p.promisedRole.until >= G.season ? p.promisedRole.role : null;
      const gap = r - Math.max(ROLE_EXPECT[p.role], pr ? ROLE_EXPECT[pr] : 0);
      p.morale = clamp(p.morale + (gap < 0 ? gap * 5 : gap * 2) - (p.wantsOut ? 0 : outN * 0.3), 5, 100);
      if (p.wantsOut) p.morale = Math.min(p.morale, 45);
      // şikâyet zinciri: mutsuz (4 hf) -> şikâyet -> transfer talebi (10 hf)
      if (gap < -0.25 && p.morale < 45 && !p.promise) p.unhappy = (p.unhappy || 0) + (pr ? 2 : 1); // sözleşmedeki rol vaadi tutulmazsa daha hızlı bozulur
      else if (gap >= -0.05) p.unhappy = Math.max(0, (p.unhappy || 0) - 2);
      if (p.unhappy >= 4 && !p.complaint) { p.complaint = true; if (user) pushNews(pname(p) + ' (' + p.role + ') forma şansı bulamadığı için mutsuz; sizinle görüşmek istiyor.'); }
      if (p.unhappy >= 10 && !p.wantsOut) { p.wantsOut = true; if (user) pushNews(pname(p) + ' transfer talebinde bulundu! Kulüpler teklif yapmaya başlayabilir.'); }
      if (p.unhappy === 0 && p.complaint && !p.wantsOut) { p.complaint = false; if (user) pushNews(pname(p) + ' oynama süresinden yeniden memnun.'); }
      // verilen söz
      if (p.promise && G.week + 1 >= p.promise.until) {
        const ok = ptRatio(p) >= p.promise.need - 0.1;
        if (ok) { p.morale = clamp(p.morale + 10, 5, 100); p.unhappy = 0; p.complaint = false; p.wantsOut = false; if (user) pushNews(pname(p) + ': "Hocam sözünüzü tuttunuz."'); }
        else { p.morale = clamp(p.morale - 25, 5, 100); p.wantsOut = true; p.complaint = true; p.promiseBroken = G.season; if (user) pushNews(pname(p) + ' verdiğiniz sözün tutulmadığını söyledi ve transfer talep etti!'); }
        p.promise = null;
      }
    }
  }
}
// Oyuncuyla görüşme: forma sözü / övgü / eleştiri (oyuncu başına 4 haftada bir)
function talkTo(pid, kind) {
  const p = G.players[pid]; if (!p || p.team !== G.userTeam) return { ok: false, msg: 'Yalnızca kendi oyuncularınızla görüşebilirsiniz.' };
  if (p.talkW != null && G.week - p.talkW < 4 && p.talkS === G.season) return { ok: false, msg: pname(p) + ' ile yakın zamanda görüştünüz (' + (4 - (G.week - p.talkW)) + ' hafta sonra).' };
  p.talkW = G.week; p.talkS = G.season;
  if (kind === 'promise') {
    if (!p.complaint) { p.talkW = null; return { ok: false, msg: pname(p) + ' şu an oynama süresinden şikâyetçi değil.' }; }
    if (p.promiseBroken === G.season) { p.morale = clamp(p.morale - 5, 5, 100); return { ok: false, msg: pname(p) + ': "Bu sezon bir kez söz verdiniz ve tutmadınız."' }; }
    const need = Math.min(0.7, ROLE_EXPECT[p.role || 'İlk 11'] + 0.05);
    p.promise = { until: G.week + 6, need }; p.morale = clamp(p.morale + 15, 5, 100); p.unhappy = Math.floor((p.unhappy || 0) / 2);
    return { ok: true, msg: pname(p) + ' sözünüze güveniyor. 6 hafta içinde maçların en az %' + Math.round(need * 100) + "'inde oynamalı." };
  }
  if (kind === 'praise') {
    if (p.form >= 6.9) { p.morale = clamp(p.morale + 8, 5, 100); return { ok: true, msg: pname(p) + ' övgünüzden memnun kaldı. (Moral +8)' }; }
    p.morale = clamp(p.morale - 2, 5, 100); return { ok: false, msg: pname(p) + ' övgünüzü samimi bulmadı; formunun iyi olmadığını biliyor.' };
  }
  if (kind === 'criticize') {
    const strong = (p.a.workrate + p.a.composure) / 2 >= 12.5; // çalışkanlık + soğukkanlılık
    if (p.form < 6.4 && strong) { p.morale = clamp(p.morale + 4, 5, 100); p.form = Math.min(8, p.form + 0.3); return { ok: true, msg: pname(p) + ' eleştiriyi kabul etti ve daha çok çalışacağını söyledi.' }; }
    p.morale = clamp(p.morale - 10, 5, 100); return { ok: false, msg: pname(p) + ' eleştirinize tepki gösterdi. (Moral −10)' };
  }
  return { ok: false, msg: '?' };
}
function recoverFromInjury(p) {
  const len = p.injLen || 0; p.injLen = 0;
  if (len >= 3) p.cond = Math.min(p.cond, 55 + ri(0, 10)); // maç kondisyonu düşük döner
  if (len >= 6 && p.age >= 29 && rnd() < 0.35) { for (const k of ['pace', 'agility', 'stamina']) p.a[k] = clamp(p.a[k] - rf(0.3, 0.8), 1, 20); if (p.team === G.userTeam) pushNews(pname(p) + ' uzun sakatlık sonrası eski hızına kavuşamayabilir.'); }
  else if (len >= 3 && p.team === G.userTeam) pushNews(pname(p) + ' sakatlıktan döndü; maç kondisyonu düşük.');
}
function teamHarmony(t) {
  const sq = t.players.map(id => G.players[id]); if (!sq.length) return { v: 60, label: 'Normal' };
  const v = sq.reduce((a, p) => a + p.morale, 0) / sq.length - sq.filter(p => p.wantsOut).length * 2;
  return { v: Math.round(v), label: v >= 72 ? 'Mükemmel' : v >= 62 ? 'İyi' : v >= 50 ? 'Normal' : v >= 40 ? 'Gergin' : 'Kriz', unhappy: sq.filter(p => p.complaint || p.wantsOut).length };
}

// ---------------------------------------------------------------- KUPALAR (Türkiye Kupası, Türkiye Süper Kupası)
const CUP_ROUND_NAMES = ['1. tur', 'Son 16', 'Çeyrek final', 'Yarı final', 'Final'];
function cupWeeks(L) { const out = []; L.fixtures.forEach((w, i) => { if (i >= PRESEASON && !w.length) out.push(i); }); return out; }
function setupCups(prev) {
  G.cups = []; G.superCup = null;
  const TL = G.leagues.find(l => l.id === 'TUR'); if (!TL) return;
  const weeks = cupWeeks(TL);
  const entrants = TL.teams.concat(G.pools.TUR || []);
  const size = Math.pow(2, Math.ceil(Math.log2(entrants.length)));
  const byRep = entrants.slice().sort((a, b) => G.teams[b].rep - G.teams[a].rep);
  const byes = byRep.slice(0, size - entrants.length);
  const nRounds = Math.log2(size); const names = CUP_ROUND_NAMES.slice(-nRounds);
  const cup = { id: 'TRK', name: 'Türkiye Kupası', rounds: names.map((n, i) => ({ name: n, w: weeks[weeks.length - nRounds + i], ties: [] })), alive: entrants.slice(), byes, winner: null, runnerUp: null };
  if (cup.rounds.some(r => r.w == null)) return; // takvimde yer yoksa kupa oynanmaz
  G.cups.push(cup); drawRound(cup, 0);
  // Süper Kupa: lig şampiyonu - kupa galibi (aynı takımsa ya da kupa galibi ligde değilse lig ikincisi); ilk sezon veri dosyasındaki eşleşme
  let pair = null;
  if (prev) { const c = prev.league.champion; const w = prev.cupWinner && prev.cupWinner !== c && TL.teams.includes(prev.cupWinner) ? prev.cupWinner : prev.league.second; pair = [c, w]; }
  else { const D = REAL_DATA.find(d => d.id === 'TUR'); const nm = (D && D.superCup) || []; pair = nm.map(n => Object.keys(G.teams).find(id => G.teams[id].name === n)); }
  if (pair && pair[0] && pair[1] && TL.teams.includes(pair[0]) && TL.teams.includes(pair[1]))
    G.superCup = { id: 'TSK', name: 'Türkiye Süper Kupası', w: 0, ties: [mkTie(pair[0], pair[1], 'Türkiye Süper Kupası', 'Final', true)], winner: null };
}
function mkTie(h, a, cupName, round, neutral) { return { h, a, hg: null, ag: null, pen: null, win: null, cup: true, cupName, round, neutral: !!neutral }; }
function drawRound(cup, ri) {
  const r = cup.rounds[ri]; let pool = cup.alive.slice();
  if (ri === 0 && cup.byes.length) pool = pool.filter(id => !cup.byes.includes(id));
  pool = shuffle(pool);
  for (let i = 0; i + 1 < pool.length; i += 2) {
    let [h, a] = [pool[i], pool[i + 1]];
    if (G.teams[h].tier === 1 && G.teams[a].tier === 2) [h, a] = [a, h]; // alt lig takımı ev sahibi
    r.ties.push(mkTie(h, a, cup.name, r.name, r.name === 'Final'));
  }
  if (G.userTeam && r.ties.some(x => x.h === G.userTeam || x.a === G.userTeam)) G.drawShow = { cup: cup.name, round: r.name, ties: r.ties.map(x => [x.h, x.a]), week: G.week };
}
function weekTies(w) {
  const out = [];
  if (G.superCup && G.superCup.w === w) out.push(...G.superCup.ties);
  for (const c of (G.cups || [])) for (const r of c.rounds) if (r.w === w) out.push(...r.ties);
  return out;
}
function shootout(mt) {
  // 5'er penaltı, eşitlikte seri; bitiricilik isabeti etkiler
  const prob = side => { const fin = mt.active(side).map(x => x.p.a.finishing).sort((x, y) => y - x).slice(0, 5); const f = fin.reduce((x, y) => x + y, 0) / Math.max(1, fin.length); return clamp(0.62 + f * 0.012, 0.6, 0.86); };
  const ph = prob(mt.h), pa = prob(mt.a); let h = 0, a = 0;
  for (let i = 0; i < 5; i++) { if (rnd() < ph) h++; if (rnd() < pa) a++; const left = 4 - i; if (h > a + left || a > h + left) break; }
  let guard = 0; while (h === a && guard++ < 30) { h += rnd() < ph ? 1 : 0; a += rnd() < pa ? 1 : 0; }
  if (h === a) h++;
  return [h, a];
}
function playTie(tie, userMatch) {
  const isUser = tie.h === G.userTeam || tie.a === G.userTeam;
  let mt;
  if (userMatch && isUser) { mt = userMatch; if (!mt.done) mt.runToEnd(); }
  else mt = new Match(G.teams[tie.h], G.teams[tie.a], { commentary: isUser, neutral: tie.neutral, cup: tie.cupName }).runToEnd();
  tie.hg = mt.h.goals; tie.ag = mt.a.goals; tie.sc = mt.scorers.map(x => [x.side, x.name, x.min]);
  if (tie.hg === tie.ag) { tie.pen = shootout(mt); mt.log(120, 'end', null, 'Penaltılar: ' + G.teams[tie.h].name + ' ' + tie.pen[0] + '-' + tie.pen[1] + ' ' + G.teams[tie.a].name); }
  tie.win = tie.hg > tie.ag || (tie.pen && tie.pen[0] > tie.pen[1]) ? tie.h : tie.a;
  mt.tie = tie;
  applyPlayers(mt, false);
  if (isUser) userResult(mt);
  return mt;
}
function playCupWeek(w, userMatch) {
  if (G.superCup && G.superCup.w === w && !G.superCup.winner) {
    const t = G.superCup.ties[0]; playTie(t, userMatch); G.superCup.winner = t.win;
    if (t.win === G.userTeam) confAdd('cup', 4, 'Süper Kupa');
    const wt = G.teams[t.win]; wt.transferBudget += roundMoney(2e6 * cupMoney()); wt.trophies = (wt.trophies || 0) + 1;
    pushNews('Türkiye Süper Kupası ' + wt.name + ' müzesine gitti! ' + scoreLine(t));
  }
  for (const c of (G.cups || [])) c.rounds.forEach((r, i) => {
    if (r.w !== w || r.done) return;
    for (const t of r.ties) playTie(t, userMatch);
    const losers = r.ties.map(t => t.win === t.h ? t.a : t.h);
    c.alive = c.alive.filter(id => !losers.includes(id)); r.done = true;
    const ut = r.ties.find(t => t.h === G.userTeam || t.a === G.userTeam);
    if (ut) pushNews(c.name + ' ' + r.name + ': ' + scoreLine(ut) + (ut.win === G.userTeam ? (r.name === 'Final' ? ' — KUPA BİZİM!' : ' — tur atladık!') : ' — kupaya veda ettik.'));
    if (i + 1 < c.rounds.length) drawRound(c, i + 1);
    else {
      const t = r.ties[0]; c.winner = t.win; c.runnerUp = t.win === t.h ? t.a : t.h;
      const wt = G.teams[c.winner]; wt.transferBudget += roundMoney(6e6 * cupMoney()); if (c.winner === G.userTeam) { confAdd('cup', 10, c.name); finAdd('prize', roundMoney(6e6 * cupMoney())); wt.fans = clamp(fansOf(wt) + 10, 0, 100); } wt.rep = clamp(wt.rep + 1, 30, 96); wt.trophies = (wt.trophies || 0) + 1;
      pushNews(c.name + ' şampiyonu ' + wt.name + '! Finalde ' + scoreLine(t));
    }
  });
}
function cupMoney() { const L = LEAGUES.find(l => l.id === 'TUR'); return (L && L.money) || 1; }
function scoreLine(t) { return G.teams[t.h].name + ' ' + t.hg + '-' + t.ag + ' ' + G.teams[t.a].name + (t.pen ? ' (pen. ' + t.pen[0] + '-' + t.pen[1] + ')' : ''); }
function cupStatus(tid) {
  // kullanıcı için: kupada hangi turda / elendi / şampiyon
  const c = (G.cups || [])[0]; if (!c || !c.alive) return null;
  if (!G.teams[tid] || G.teams[tid].league !== 'TUR') return null;
  if (c.winner) return c.winner === tid ? 'Şampiyon' : null;
  if (c.alive.includes(tid)) { const r = c.rounds.find(x => !x.done); return r ? r.name : null; }
  return 'Elendi';
}

// ---------------------------------------------------------------- AVRUPA KUPALARI (hafta içi maçları)
// 16'şar takım: 4 grup (çift devre, 6 maç) → çeyrek final ve yarı final iki ayaklı → tarafsız sahada tek maç final.
// Avrupa maçı haftanın lig/kupa maçından ÖNCE (hafta içi) oynanır; aynı hafta iki maç = kondisyon ve rotasyon yönetimi.
const EURO_WEEKS = { group: [6, 8, 10, 12, 14, 16], qf: [25, 26], sf: [30, 31], final: [38] };
const EURO_DEF = [
  { id: 'UCL', name: 'Şampiyonlar Ligi', short: 'ŞL', slots: { ENG: [1, 4], ESP: [1, 4], ITA: [1, 3], GER: [1, 3], TUR: [1, 2] }, gate: 1.4, rep: 2,
    money: { part: 15e6, win: 2.1e6, draw: 0.7e6, qf: 10e6, sf: 12.5e6, final: 15e6, champ: 10e6 } },
  { id: 'UEL', name: 'Avrupa Ligi', short: 'AL', slots: { ENG: [5, 7], ESP: [5, 7], ITA: [4, 6], GER: [4, 6], TUR: [3, 6] }, gate: 1.2, rep: 1,
    money: { part: 4.3e6, win: 0.45e6, draw: 0.15e6, qf: 1.75e6, sf: 2.8e6, final: 4.6e6, champ: 6e6 } },
];
const EURO_GROUP_RR = [[[0, 1], [2, 3]], [[2, 0], [3, 1]], [[0, 3], [1, 2]]];
function euroDefOf(c) { return EURO_DEF.find(d => d.id === c.id); }
// prev: geçen sezon özeti (lig sıralamaları); ilk sezon: itibar sırası
function setupEuro(prev) {
  G.euro = []; G.euroPlayed = {};
  const order = lid => {
    const rec = prev && prev.leagues.find(l => l.id === lid); const L = G.leagues.find(l => l.id === lid); if (!L) return [];
    const ids = rec ? rec.table.map(r => r.id) : L.teams.slice().sort((a, b) => G.teams[b].rep - G.teams[a].rep || G.teams[a].name.localeCompare(G.teams[b].name));
    return ids.filter(id => L.teams.includes(id));
  };
  for (const D of EURO_DEF) {
    let ids = [];
    for (const lid in D.slots) { const [a, b] = D.slots[lid]; ids = ids.concat(order(lid).slice(a - 1, b)); }
    if (ids.length !== 16) continue;
    const c = { id: D.id, name: D.name, short: D.short, teams: ids, groups: [], ko: [
      { name: 'Çeyrek final', w: EURO_WEEKS.qf, pairs: [] }, { name: 'Yarı final', w: EURO_WEEKS.sf, pairs: [] }, { name: 'Final', w: EURO_WEEKS.final, pairs: [] }], winner: null, runnerUp: null };
    // kura: itibara göre 4 torba, aynı ülkeden takımlar mümkünse ayrı gruplarda
    const pots = [0, 1, 2, 3].map(i => ids.slice().sort((a, b) => G.teams[b].rep - G.teams[a].rep).slice(i * 4, i * 4 + 4));
    let groups = null;
    for (let tries = 0; tries < 60 && !groups; tries++) {
      const gs = [[], [], [], []]; let ok = true;
      for (const pot of pots) { const p = shuffle(pot.slice()); for (let gi = 0; gi < 4; gi++) gs[gi].push(p[gi]); }
      for (const g of gs) { const lg = g.map(id => G.teams[id].league); if (new Set(lg).size < (tries < 40 ? 4 : 3)) ok = false; }
      if (ok || tries === 59) groups = gs;
    }
    groups.forEach((g, gi) => {
      const grp = { name: 'ABCD'[gi], ids: g, table: {}, ties: [] };
      g.forEach(id => grp.table[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
      const rounds = EURO_GROUP_RR.concat(EURO_GROUP_RR.map(r => r.map(([x, y]) => [y, x])));
      rounds.forEach((r, md) => r.forEach(([x, y]) => grp.ties.push(Object.assign(mkTie(g[x], g[y], D.name, 'Grup ' + grp.name + ' · ' + (md + 1) + '. maç', false), { euro: D.id, g: gi, w: EURO_WEEKS.group[md] }))));
      c.groups.push(grp);
    });
    G.euro.push(c);
  }
}
function euroGroupTable(grp) { return Object.values(grp.table).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || G.teams[y.id].rep - G.teams[x.id].rep); }
function euroTiesOf(c, w) {
  const out = [];
  for (const g of c.groups) for (const t of g.ties) if (t.w === w) out.push(t);
  for (const r of c.ko) for (const p of r.pairs) for (const t of p.legs) if (t.w === w) out.push(t);
  return out;
}
function euroWeekTies(w) { return (G.euro || []).flatMap(c => euroTiesOf(c, w)); }
function euroDone(w) { return !!(G.euroPlayed && G.euroPlayed[G.season + ':' + w]); }
function euroUserTie(w) { if (euroDone(w)) return null; return euroWeekTies(w).find(t => t.h === G.userTeam || t.a === G.userTeam) || null; }
function euroPay(tid, v, k) { const t = G.teams[tid]; if (!t || !v) return; v = roundMoney(v); t.transferBudget += v; if (tid === G.userTeam) finAdd(k || 'euro', v); }
function mkPair(a, b, c, round, weeks) {
  // a: avantajlı taraf (rövanşı evinde oynar)
  const legs = weeks.length > 1
    ? [Object.assign(mkTie(b, a, c.name, round + ' · 1. maç', false), { euro: c.id, w: weeks[0], leg: 1 }), Object.assign(mkTie(a, b, c.name, round + ' · rövanş', false), { euro: c.id, w: weeks[1], leg: 2 })]
    : [Object.assign(mkTie(a, b, c.name, round, true), { euro: c.id, w: weeks[0], leg: 0 })];
  return { a, b, legs, win: null };
}
function euroDrawQF(c) {
  const win = c.groups.map(g => euroGroupTable(g)[0].id), run = c.groups.map(g => euroGroupTable(g)[1].id);
  let best = null;
  for (let tries = 0; tries < 80; tries++) {
    const perm = shuffle([0, 1, 2, 3]); if (perm.some((j, i) => j === i)) continue; // aynı gruptan eşleşme yok
    const sameNat = perm.filter((j, i) => G.teams[win[i]].league === G.teams[run[j]].league).length;
    if (!best || sameNat < best.s) best = { perm, s: sameNat }; if (!sameNat) break;
  }
  const perm = best ? best.perm : [1, 0, 3, 2];
  c.ko[0].pairs = win.map((a, i) => mkPair(a, run[perm[i]], c, 'Çeyrek final', c.ko[0].w));
}
function euroDrawNext(c, ri) {
  const ids = shuffle(c.ko[ri - 1].pairs.map(p => p.win)); const r = c.ko[ri];
  for (let i = 0; i + 1 < ids.length; i += 2) {
    const [x, y] = G.teams[ids[i]].rep >= G.teams[ids[i + 1]].rep ? [ids[i], ids[i + 1]] : [ids[i + 1], ids[i]];
    r.pairs.push(mkPair(x, y, c, r.name, r.w));
  }
}
function playEuroWeek(w, userMatch) {
  if (!G.euro || !G.euro.length || euroDone(w)) return;
  (G.euroPlayed || (G.euroPlayed = {}))[G.season + ':' + w] = 1;
  const prevPend = G._pending; G._pending = [];
  const played = new Set();
  for (const c of G.euro) {
    const D = euroDefOf(c); const ties = euroTiesOf(c, w); if (!ties.length) continue;
    if (w === EURO_WEEKS.group[0]) for (const id of c.teams) euroPay(id, D.money.part);
    for (const tie of ties) {
      if (tie.hg != null) continue;
      const isUser = tie.h === G.userTeam || tie.a === G.userTeam;
      let mt;
      if (userMatch && isUser) { mt = userMatch; if (!mt.done) mt.runToEnd(); }
      else mt = new Match(G.teams[tie.h], G.teams[tie.a], { commentary: isUser, neutral: tie.neutral, cup: c.name, euro: true }).runToEnd();
      tie.hg = mt.h.goals; tie.ag = mt.a.goals; tie.sc = mt.scorers.map(x => [x.side, x.name, x.min]);
      played.add(tie.h); played.add(tie.a);
      // maç günü geliri (Avrupa gecesi): ev sahibine; final tarafsız sahada paylaşılır
      if (tie.neutral) { const gi = gateIncome(G.teams[tie.h], D.gate * 1.5); euroPay(tie.h, gi.money / 2, 'gate'); euroPay(tie.a, gi.money / 2, 'gate'); }
      else { const gi = gateIncome(G.teams[tie.h], D.gate); euroPay(tie.h, gi.money, 'gate'); }
      if (tie.g != null) {
        const tb = c.groups[tie.g].table; const H = tb[tie.h], A = tb[tie.a];
        for (const [r, gf, ga] of [[H, tie.hg, tie.ag], [A, tie.ag, tie.hg]]) { r.p++; r.gf += gf; r.ga += ga; if (gf > ga) { r.w++; r.pts += 3; } else if (gf === ga) { r.d++; r.pts++; } else r.l++; }
        if (tie.hg > tie.ag) euroPay(tie.h, D.money.win); else if (tie.hg < tie.ag) euroPay(tie.a, D.money.win); else { euroPay(tie.h, D.money.draw); euroPay(tie.a, D.money.draw); }
      } else if (tie.leg !== 1) {
        const pair = c.ko.flatMap(r => r.pairs).find(p => p.legs.includes(tie));
        let ah, bh; // a ve b'nin toplam golleri
        if (tie.leg === 2) { const l1 = pair.legs[0]; ah = l1.ag + tie.hg; bh = l1.hg + tie.ag; tie.agg = [ah, bh]; } else { ah = tie.hg; bh = tie.ag; }
        if (ah === bh) { tie.pen = shootout(mt); mt.log(120, 'end', null, 'Penaltılar: ' + G.teams[tie.h].name + ' ' + tie.pen[0] + '-' + tie.pen[1] + ' ' + G.teams[tie.a].name); }
        const aWins = ah > bh || (ah === bh && tie.pen[0] > tie.pen[1]); // rövanş ve finalde ev sahibi = a
        pair.win = aWins ? pair.a : pair.b; tie.win = pair.win;
      }
      mt.tie = tie;
      applyPlayers(mt, false);
      if (isUser) userResult(mt);
    }
    // aşama geçişleri
    if (w === EURO_WEEKS.group[EURO_WEEKS.group.length - 1]) {
      euroDrawQF(c);
      for (const p of c.ko[0].pairs) for (const id of [p.a, p.b]) { euroPay(id, D.money.qf); if (id === G.userTeam) { confAdd('cup', 4, c.name + ' çeyrek finali'); G.teams[id].fans = clamp(fansOf(G.teams[id]) + 4, 0, 100); } }
      const ug = c.groups.find(g => g.ids.includes(G.userTeam));
      if (ug) { const pos = euroGroupTable(ug).findIndex(r => r.id === G.userTeam) + 1; pushNews(c.name + ' Grup ' + ug.name + ': ' + pos + '. sıra — ' + (pos <= 2 ? 'çeyrek finaldeyiz!' : 'Avrupa macerası sona erdi.')); }
    }
    c.ko.forEach((r, ri) => {
      if (r.w[r.w.length - 1] !== w || !r.pairs.length || r.pairs.some(p => !p.win)) return;
      const up = r.pairs.find(p => p.a === G.userTeam || p.b === G.userTeam);
      if (up) pushNews(c.name + ' ' + r.name + ': ' + (up.win === G.userTeam ? (r.name === 'Final' ? 'KUPA BİZİM! Avrupa şampiyonuyuz!' : 'tur atladık!') : 'elendik.'));
      if (ri + 1 < c.ko.length) {
        euroDrawNext(c, ri + 1); const k = ri === 0 ? 'sf' : 'final';
        for (const p of c.ko[ri + 1].pairs) for (const id of [p.a, p.b]) { euroPay(id, D.money[k]); if (id === G.userTeam) confAdd('cup', 4, c.name + ' ' + c.ko[ri + 1].name.toLowerCase()); }
      } else {
        const p = r.pairs[0]; c.winner = p.win; c.runnerUp = p.win === p.a ? p.b : p.a;
        const wt = G.teams[c.winner]; euroPay(c.winner, D.money.champ); wt.trophies = (wt.trophies || 0) + 1; wt.rep = clamp(wt.rep + D.rep, 30, 96);
        if (c.winner === G.userTeam) { confAdd('cup', 10, c.name); wt.fans = clamp(fansOf(wt) + 10, 0, 100); }
        pushNews(c.name + ' şampiyonu ' + wt.name + '! Finalde ' + scoreLine(p.legs[0]));
      }
    });
  }
  // hafta içi maçın sakatlıkları hemen işlenir; Avrupa'daki kart cezaları lige taşınmaz
  for (const e of G._pending) if (e.inj) { const p = G.players[e.pid]; const len = Math.round(e.inj * (p.team && G.teams[p.team] ? trainingOf(G.teams[p.team]).injLen * trainFacEffect(G.teams[p.team]).injLen : 1)) || 1; p.inj = Math.max(p.inj, len); p.injLen = Math.max(p.injLen || 0, len); if (p.team === G.userTeam) pushNews(pname(p) + ' Avrupa maçında sakatlandı (' + len + ' hafta).'); }
  G._pending = prevPend;
  // hafta içi ile hafta sonu arası kısmi toparlanma; yapay zekâ rotasyon yapar
  for (const tid of played) { const t = G.teams[tid]; const tr = trainingOf(t); for (const pid of t.players) { const p = G.players[pid]; p.cond = Math.min(100, p.cond + 12 + (p.a.stamina - 10) * 0.4 + tr.rec / 2); } if (tid !== G.userTeam) autoSelect(t); }
}
// kullanıcı için durum satırı
function euroStatus(tid) {
  for (const c of (G.euro || [])) {
    if (!c.teams.includes(tid)) continue;
    if (c.winner) return { c, text: c.winner === tid ? 'Şampiyon' : 'Elendi' };
    const live = c.ko.slice().reverse().find(r => r.pairs.length);
    if (live) { const p = live.pairs.find(x => x.a === tid || x.b === tid); if (!p) return { c, text: 'Elendi' }; return { c, text: p.win ? (p.win === tid ? live.name + ' (geçti)' : 'Elendi') : live.name }; }
    const g = c.groups.find(x => x.ids.includes(tid)); const tb = euroGroupTable(g); const pos = tb.findIndex(r => r.id === tid) + 1;
    return { c, text: 'Grup ' + g.name + (tb.some(r => r.p) ? ' · ' + pos + '. sıra' : ' · ilk maç ' + (EURO_WEEKS.group[0] + 1) + '. haftada') };
  }
  return null;
}

// ---------------------------------------------------------------- BASIN VE MEDYA
// Medya baskısı (0-100): sonuçlar, hedefin gerisinde kalma ve iddialı sözlerle artar; yüksek baskı moral ve yönetim güvenini aşındırır.
// Basınla ilişki (0-100): toplantılara katılım ve üslup; baskının ne kadar hızlı biriktiğini belirler.
const DERBIES = [['Galatasaray', 'Fenerbahçe'], ['Galatasaray', 'Beşiktaş'], ['Fenerbahçe', 'Beşiktaş'], ['Fenerbahçe', 'Trabzonspor'], ['Arsenal', 'Tottenham Hotspur'], ['Liverpool', 'Everton'], ['Liverpool', 'Manchester United'], ['Manchester City', 'Manchester United'], ['Arsenal', 'Chelsea'],
  ['Real Madrid', 'FC Barcelona'], ['Real Madrid', 'Atlético de Madrid'], ['Sevilla FC', 'Real Betis'], ['Athletic Club', 'Real Sociedad'], ['Inter', 'AC Milan'], ['AS Roma', 'SS Lazio'], ['Juventus', 'Inter'], ['Borussia Dortmund', 'FC Schalke 04'], ['FC Bayern München', 'Borussia Dortmund'], ['Hamburger SV', 'SV Werder Bremen']];
const PAPERS = ['Spor Manşet', 'Tribün Gazetesi', 'Gece Postası', 'Futbol Saati', 'Saha Kenarı'];
function isDerby(a, b) { const x = G.teams[a].name, y = G.teams[b].name; return DERBIES.some(([p, q]) => (p === x && q === y) || (p === y && q === x)); }
function mediaOf() { if (!G.media) G.media = { pressure: 30, rel: 60, heads: [], press: {}, promise: null, post: null, bold: null }; return G.media; }
function headline(text) { const m = mediaOf(); m.heads.unshift({ s: G.season, w: G.week, paper: pick(PAPERS), text }); if (m.heads.length > 8) m.heads.length = 8; }
function teamMorale(t, d, filter) { for (const id of t.players) { const p = G.players[id]; if (!filter || filter(p)) p.morale = clamp(p.morale + d, 5, 100); } }
function fanAdd(t, d) { t.fans = clamp(fansOf(t) + d, 0, 100); }
function pressAdd(d) { const m = mediaOf(); m.pressure = clamp(m.pressure + d, 0, 100); }
function relAdd(d) { const m = mediaOf(); m.rel = clamp(m.rel + d, 0, 100); }
function pressKey(f) { return G.season + ':' + G.week + ':' + f.h + '-' + f.a; }
function last5(t) { const L = leagueOf(t.id); const f = L && L.table[t.id] ? L.table[t.id].form.slice(-5) : []; return { n: f.length, ppg: f.length ? f.reduce((s, x) => s + (x === 'G' ? 3 : x === 'B' ? 1 : 0), 0) / f.length : 1.4 }; }
// Maç öncesi soruları (haftaya/maça göre sabitlenir)
function pressConference() {
  const f = userFixture(); if (!f) return null;
  const m = mediaOf(); const key = pressKey(f);
  if (m.press.key === key) return m.press;
  const t = G.teams[G.userTeam]; const oppId = f.h === t.id ? f.a : f.h; const opp = G.teams[oppId];
  const sU = teamStrength(t), sO = teamStrength(opp); const tot = x => x.def + x.mid + x.att + x.gk;
  const ratio = tot(sU) / tot(sO) * (f.neutral ? 1 : f.h === t.id ? 1.04 : 0.96); const derby = isDerby(t.id, oppId);
  const qs = [];
  const frame = derby ? 'derby' : ratio > 1.08 ? 'fav' : ratio < 0.93 ? 'under' : 'even';
  qs.push({ id: 'match', frame, opp: oppId, q: derby ? opp.name + ' derbisi öncesi taraftarlara mesajınız?' : frame === 'fav' ? 'Bu maçta açık favorisiniz. Kolay bir maç mı?' : frame === 'under' ? opp.name + ' kâğıt üzerinde daha güçlü. Şansınızı nasıl görüyorsunuz?' : opp.name + ' maçı için beklentiniz?',
    opts: [{ k: 'confident', label: 'Üç puan bizim olacak', hint: 'Moral +, söz verirsiniz' }, { k: 'respect', label: 'Rakibe saygı duyuyoruz, zor maç', hint: 'Güvenli' }, { k: 'provoke', label: 'Rakip bizden korksun', hint: 'Moral ++, rakip de motive olur, baskı artar' }] });
  const fm = last5(t);
  if (fm.n >= 3 && fm.ppg <= 1.0) qs.push({ id: 'form', kind: 'bad', q: 'Son maçlarda işler iyi gitmiyor. Kriz var mı?',
    opts: [{ k: 'backing', label: 'Oyuncularıma sonuna kadar güveniyorum', hint: 'Takım morali +' }, { k: 'demand', label: 'Herkes daha fazlasını vermeli', hint: 'Formsuzlara mesaj: karakterliler toparlanır, diğerleri bozulur' }, { k: 'blame', label: 'Sorumluluk bende', hint: 'Baskı −, yönetim dürüstlüğü takdir eder' }] });
  else if (fm.n >= 3 && fm.ppg >= 2.2) qs.push({ id: 'form', kind: 'good', q: 'Harika bir seri yakaladınız. Hedefi büyütüyor musunuz?',
    opts: [{ k: 'bold', label: 'Evet, hedefimiz zirve', hint: 'Moral +, taraftar +, baskı artar; sonuçlar gelmezse geri döner' }, { k: 'humble', label: 'Maç maç bakıyoruz', hint: 'Baskı −' }] });
  // gündemdeki oyuncu
  const sq = t.players.map(id => G.players[id]);
  const out = sq.filter(p => p.wantsOut || p.complaint).sort((a, b) => valueOf(b) - valueOf(a))[0];
  const hot = sq.filter(p => p.form >= 7.2 && p.ratings.length >= 3).sort((a, b) => b.form - a.form)[0];
  const cold = sq.filter(p => p.form < 6.2 && p.ratings.length >= 3 && isKeyPlayer(p)).sort((a, b) => a.form - b.form)[0];
  if (out) qs.push({ id: 'player', kind: 'out', pid: out.id, q: pname(out) + (out.wantsOut ? ' ayrılmak istiyor mu?' : ' süre almaktan memnun değil gibi. Ne diyeceksiniz?'),
    opts: [{ k: 'keep', label: 'Satılık değil, burada kalacak', hint: 'Taraftar +, oyuncu −; sezon içinde satarsanız taraftar tepki gösterir' }, { k: 'open', label: 'Doğru teklif gelirse konuşuruz', hint: 'Oyuncu +, taraftar −' }, { k: 'nocomment', label: 'Yorum yok', hint: 'Basınla ilişki −' }] });
  else if (hot) qs.push({ id: 'player', kind: 'hot', pid: hot.id, q: pname(hot) + ' son haftaların yıldızı. Onun için ne söylersiniz?',
    opts: [{ k: 'praise', label: 'Dünya çapında bir oyuncu', hint: 'Oyuncu ++; genç ve soğukkanlı değilse rehavet riski' }, { k: 'calm', label: 'Ayakları yere bassın, daha iyisini yapabilir', hint: 'Oyuncu −, genç oyuncuda gelişim +' }, { k: 'team', label: 'Takımın başarısı', hint: 'Takım morali +' }] });
  else if (cold) qs.push({ id: 'player', kind: 'cold', pid: cold.id, q: pname(cold) + ' formsuz. Kulübeye çekecek misiniz?',
    opts: [{ k: 'back', label: 'Ona güvenim tam', hint: 'Oyuncu +' }, { k: 'warn', label: 'Forma garantisi kimsede yok', hint: 'Karakterliyse toparlanır, değilse moral −' }] });
  { const te = tacEffect(t); if (te.v < 45 || te.v >= 80) qs.push({ id: 'tac', kind: te.v < 45 ? 'bad' : 'good', q: te.v < 45 ? 'Takım sahada ne yapacağını bilmiyor gibi. Planınız oturmadı mı?' : 'Takımınız sistemi ezberlemiş görünüyor. Sır ne?',
    opts: te.v < 45 ? [{ k: 'time', label: 'Zaman gerekiyor, sabırlı olun', hint: 'Baskı −, yönetim güveni hafif −' }, { k: 'simplify', label: 'Planı sadeleştireceğiz', hint: 'Taktik anlama +5' }] : [{ k: 'work', label: 'Antrenmanda çok çalıştık', hint: 'Takım morali +' }, { k: 'staff', label: 'Teknik ekibimin eseri', hint: 'Basınla ilişki +, yönetim +' }] }); }
  m.press = { key, w: G.week, s: G.season, opp: oppId, derby, qs, ans: {}, done: false };
  return m.press;
}
function pressAnswer(qid, k) {
  const pc = pressConference(); if (!pc) return { ok: false, msg: 'Bu hafta maç yok.' };
  if (pc.ans[qid]) return { ok: false, msg: 'Bu soruyu yanıtladınız.' };
  const q = pc.qs.find(x => x.id === qid); if (!q || !q.opts.some(o => o.k === k)) return { ok: false, msg: '?' };
  pc.ans[qid] = k; const t = G.teams[G.userTeam]; const m = mediaOf(); const opp = G.teams[pc.opp]; let msg = '';
  if (Object.keys(pc.ans).length === 1) relAdd(2);
  if (qid === 'tac') {
    const st = teState(t);
    if (k === 'time') { pressAdd(-3); confAdd('med', -1, 'Taktik sabır çağrısı'); msg = 'Basın şimdilik sabırlı; ama sonuçlar gelmezse soru tekrar gelir.'; }
    else if (k === 'simplify') { st.fam = Math.min(100, st.fam + 5); msg = 'Sade plan mesajı: oyuncular rahatladı (anlama +5).'; }
    else if (k === 'work') { teamMorale(t, 3); msg = 'Oyuncular emeklerinin görülmesinden memnun (moral +3).'; }
    else { relAdd(3); confAdd('med', 1, 'Teknik ekibe övgü'); msg = 'Teknik ekibe övgü basında olumlu karşılandı.'; }
  } else if (qid === 'match') {
    const mult = pc.derby ? 1.5 : 1;
    if (k === 'confident') { teamMorale(t, 3); m.promise = { key: pc.key, opp: pc.opp, stake: mult }; msg = 'Oyuncular özgüvenli mesajı sevdi (moral +3). Kazanırsanız taraftar coşacak; kaybederseniz sözünüz hatırlatılacak.'; }
    else if (k === 'respect') { teamMorale(t, 1); m.promise = { key: pc.key, opp: pc.opp, stake: 0, humble: true }; msg = 'Dengeli bir açıklama. Sürpriz sonuç taraftarı sevindirir.'; }
    else { teamMorale(t, 5); teamMorale(opp, 4); fanAdd(t, 3); pressAdd(4); relAdd(1); m.promise = { key: pc.key, opp: pc.opp, stake: 2 * mult }; headline(t.name + ' hocasından ' + opp.name + "'a gözdağı!"); msg = 'Manşetlik açıklama! Takımınız ateşlendi (moral +5) ama ' + opp.name + ' de motive oldu.'; }
  } else if (qid === 'form') {
    if (k === 'backing') { teamMorale(t, 4); msg = 'Oyuncular arkalarında olduğunuzu hissetti (moral +4).'; }
    else if (k === 'demand') {
      let up = 0, down = 0;
      for (const id of t.players) { const p = G.players[id]; if (p.form >= 6.5) { p.morale = clamp(p.morale + 1, 5, 100); continue; }
        if ((p.a.workrate + p.a.composure) / 2 >= 12.5) { p.morale = clamp(p.morale + 2, 5, 100); p.form = Math.min(8, p.form + 0.2); up++; } else { p.morale = clamp(p.morale - 6, 5, 100); down++; } }
      msg = up + ' oyuncu mesajı aldı ve hırslandı, ' + down + ' oyuncu tepki gösterdi.';
    } else { teamMorale(t, 3); pressAdd(-4); confAdd('med', 1, 'Basında sorumluluk aldı'); fanAdd(t, 1); msg = 'Sorumluluğu üstlendiniz: baskı azaldı, yönetim dürüstlüğü takdir etti.'; }
    if (q.kind === 'good') { if (k === 'bold') { teamMorale(t, 3); fanAdd(t, 3); pressAdd(6); m.bold = { s: G.season, w: G.week }; headline(t.name + ' zirveye oynuyor!'); msg = 'İddialı mesaj! Taraftar heyecanlandı; artık beklenti yüksek.'; } else { pressAdd(-3); teamMorale(t, 1); msg = 'Ayaklar yere basıyor, baskı azaldı.'; } }
  } else if (qid === 'player') {
    const p = G.players[q.pid]; const nm = pname(p);
    if (q.kind === 'out') {
      if (k === 'keep') { p.morale = clamp(p.morale - (p.wantsOut ? 5 : 2), 5, 100); fanAdd(t, 2); p.pressKeep = G.season; msg = 'Taraftar mesajınızı alkışladı. ' + nm + ' ise memnun değil.'; }
      else if (k === 'open') { p.morale = clamp(p.morale + 6, 5, 100); fanAdd(t, -2); msg = nm + ' kapının açık olmasından memnun; taraftar ise tedirgin.'; }
      else { relAdd(-2); msg = 'Gazeteciler yanıttan memnun kalmadı.'; }
    } else if (q.kind === 'hot') {
      if (k === 'praise') { p.morale = clamp(p.morale + 6, 5, 100); if (p.age <= 22 && p.a.composure < 12) { p.form = Math.max(5, p.form - 0.2); msg = nm + ' göklere çıkarıldı (moral +6); genç oyuncuda rehavet riski var.'; } else msg = nm + ' övgüden çok memnun (moral +6).'; headline(nm + ' için "dünya çapında" yorumu'); }
      else if (k === 'calm') { p.morale = clamp(p.morale - 2, 5, 100); if (p.age <= 23) { p.trA = (p.trA || 0) + 0.6; p.trN = (p.trN || 0) + 1; } msg = nm + ' mesajı aldı; ' + (p.age <= 23 ? 'gelişimine katkı sağlayabilir.' : 'biraz bozuldu.'); }
      else { teamMorale(t, 1); msg = 'Takım ruhu vurgusu soyunma odasında karşılık buldu.'; }
    } else {
      if (k === 'back') { p.morale = clamp(p.morale + 6, 5, 100); msg = nm + ' güveninizi hissetti (moral +6).'; }
      else if ((p.a.workrate + p.a.composure) / 2 >= 12.5) { p.morale = clamp(p.morale + 2, 5, 100); p.form = Math.min(8, p.form + 0.3); msg = nm + ' eleştiriden güç aldı.'; }
      else { p.morale = clamp(p.morale - 8, 5, 100); msg = nm + ' açıklamanıza kırıldı (moral −8).'; }
    }
  }
  if (Object.keys(pc.ans).length === pc.qs.length) pc.done = true;
  return { ok: true, msg };
}
// Kullanıcının her maçından sonra: söz kontrolü, baskı, manşet, maç sonu sorusu
function userResult(mt) {
  G.lastUserMatch = summarizeMatch(mt);
  const r = G.lastUserMatch; const me = r.h.id === G.userTeam ? r.h : r.a, op = me === r.h ? r.a : r.h;
  const t = G.teams[G.userTeam]; const m = mediaOf();
  let res = me.goals > op.goals ? 1 : me.goals < op.goals ? -1 : 0;
  if (r.cup && r.cup.pen && r.cup.win) res = r.cup.win === G.userTeam ? 1 : -1;
  const derby = isDerby(me.id, op.id); const big = t.rep >= 78;
  const relK = 1.3 - m.rel / 200;
  pressAdd((res < 0 ? 5 * (big ? 1.4 : 1) * (derby ? 1.5 : 1) : res > 0 ? -4 : 1) * (res < 0 ? relK : 1));
  const pr = m.promise; m.promise = null;
  if (pr && pr.opp === op.id) {
    if (pr.humble) { if (res >= 0 && G.teams[op.id].rep > t.rep + 4) fanAdd(t, 2); }
    else if (res > 0) { fanAdd(t, 2 * pr.stake); pressAdd(-3 * pr.stake); }
    else { fanAdd(t, -3 * pr.stake); pressAdd(5 * pr.stake); headline(t.name + ' hocasının sözleri boşa çıktı'); }
  }
  // manşetler
  const row = leagueOf(t.id).table[t.id]; const f = row ? row.form : [];
  if (derby) headline(res > 0 ? 'Derbinin galibi ' + t.name + '!' : res < 0 ? t.name + ' derbide yıkıldı' : 'Derbide kazanan yok');
  else if (res > 0 && me.goals - op.goals >= 3) headline(t.name + ' farka koştu: ' + me.goals + '-' + op.goals);
  else if (res < 0 && f.length >= 3 && f.slice(-3).every(x => x === 'M')) { let n = 0; for (let i = f.length - 1; i >= 0 && f[i] === 'M'; i--) n++; headline(t.name + "'da kriz kapıda: üst üste " + n + ' yenilgi'); }
  else if (r.cup && r.cup.euro && res > 0) headline(t.name + " Avrupa'da güldü");
  // maç sonu sorusu
  let post = null;
  if (me.stats.rc > 0 && res <= 0) post = { kind: 'ref', q: 'Kırmızı kart maçı belirledi mi? Hakem hakkında ne düşünüyorsunuz?', opts: [{ k: 'ref', label: 'Hakem maçın önüne geçti', hint: 'Taraftar +, ceza riski' }, { k: 'self', label: 'Önce kendimize bakmalıyız', hint: 'Moral +, yönetim +' }, { k: 'nocomment', label: 'Yorum yok', hint: '' }] };
  else if (res < 0) post = { kind: 'loss', q: 'Mağlubiyetin sebebi neydi?', opts: [{ k: 'self', label: 'Benim hatam, sorumluluk bende', hint: 'Baskı −, moral +' }, { k: 'players', label: 'Oyuncular gereğini yapmadı', hint: 'Baskı oyunculara geçer, moral −' }, { k: 'luck', label: 'Şanssızdık, oyunumuz iyiydi', hint: 'Basınla ilişki −' }] };
  else if (res > 0 && (derby || me.goals - op.goals >= 3 || (r.cup && r.cup.win === G.userTeam))) post = { kind: 'win', q: 'Büyük galibiyet! Kime armağan ediyorsunuz?', opts: [{ k: 'fans', label: 'Taraftarımıza', hint: 'Taraftar +' }, { k: 'players', label: 'Oyuncularıma', hint: 'Moral +' }, { k: 'humble', label: 'Daha yolun başındayız', hint: 'Baskı −' }] };
  m.post = post ? Object.assign(post, { s: G.season, w: G.week, opp: op.id }) : null;
}
function postAnswer(k) {
  const m = mediaOf(); const p = m.post; if (!p) return { ok: false, msg: 'Soru yok.' };
  const t = G.teams[G.userTeam]; m.post = null; relAdd(1);
  if (p.kind === 'ref') {
    if (k === 'ref') { fanAdd(t, 2); relAdd(-2); if (rnd() < 0.4) { const L = LEAGUES.find(l => l.id === t.league); const fine = roundMoney(60000 * ((L && L.money) || 1)); t.transferBudget -= fine; finAdd('fine', -fine); confAdd('med', -2, 'Hakem açıklamasına para cezası'); headline('Federasyondan ' + t.name + ' hocasına ceza'); return { ok: true, msg: 'Federasyon ' + fmtMoney(fine) + ' para cezası verdi; yönetim rahatsız.' }; } return { ok: true, msg: 'Taraftar arkanızda; bu sefer ceza çıkmadı.' }; }
    if (k === 'self') { teamMorale(t, 2); confAdd('med', 0.5); return { ok: true, msg: 'Olgun açıklama: oyuncular ve yönetim memnun.' }; }
    return { ok: true, msg: 'Kısa kestiniz.' };
  }
  if (p.kind === 'loss') {
    if (k === 'self') { pressAdd(-4); teamMorale(t, 2); return { ok: true, msg: 'Yükü üstlendiniz; baskı azaldı.' }; }
    if (k === 'players') { pressAdd(-2); teamMorale(t, -4); return { ok: true, msg: 'Soyunma odasında rahatsızlık var (moral −4).' }; }
    relAdd(-3); return { ok: true, msg: 'Gazeteciler açıklamanızı inandırıcı bulmadı.' };
  }
  if (k === 'fans') { fanAdd(t, 3); return { ok: true, msg: 'Tribünler adınızı haykırıyor (taraftar +3).' }; }
  if (k === 'players') { teamMorale(t, 3); return { ok: true, msg: 'Oyuncular jesti sevdi (moral +3).' }; }
  pressAdd(-3); return { ok: true, msg: 'Mütevazı mesaj; beklenti dengelendi.' };
}
// Haftalık: baskının etkileri ve geri çekilmesi, toplantı kaçırma, iddialı söz kontrolü
function mediaWeekly(w) {
  const m = mediaOf(); const t = G.teams[G.userTeam]; if (!t) return;
  const hadMatch = G.lastUserMatch && G.lastUserMatch.season === G.season && G.lastUserMatch.week === w + 1;
  if (hadMatch && (!m.press || m.press.w !== w || m.press.s !== G.season || !Object.keys(m.press.ans).length)) relAdd(-1.5);
  if (m.post && (m.post.w !== w || m.post.s !== G.season)) m.post = null;
  const b = board(); const L = leagueOf(t.id); const pos = sortedTable(L).findIndex(r => r.id === t.id) + 1;
  if (w >= 6 && pos > b.pos) pressAdd(1 * (1.3 - m.rel / 200));
  if (m.bold && m.bold.s === G.season && pos > 3 && w >= 8) pressAdd(0.8);
  m.pressure = clamp(m.pressure + (30 - m.pressure) * 0.06, 0, 100);
  if (m.pressure >= 70) { teamMorale(t, -1, p => p.a.composure < 12); confAdd('med', -0.2, w % 4 === 0 ? 'Medya baskısı' : null); }
  m.rel = clamp(m.rel + (60 - m.rel) * 0.03, 0, 100);
}
function mediaLabel(v) { return v >= 75 ? 'Çok yüksek' : v >= 55 ? 'Yüksek' : v >= 35 ? 'Normal' : 'Düşük'; }

// ---------------------------------------------------------------- RAKİP ANALİZİ VE MAÇ PLANI
// Öneriler yalnızca maç motorunda gerçekten etkisi olan faktörlere dayanır (güç dengesi, rakibin beklenen talimatları, dizilişin kanat zaafı, forvet hızı, kondisyon, pres kalitesi).
function lineupPlayers(t) { const slots = FORMATIONS[t.formation].slots; return t.lineup.map((pid, i) => ({ p: G.players[pid], pos: slots[i] })).filter(x => x.p); }
function avgAttr(xs, k) { return xs.length ? xs.reduce((a, x) => a + x.p.a[k], 0) / xs.length : 10; }
function scoutReport(oppId) {
  const t = G.teams[G.userTeam]; const o = G.teams[oppId]; if (!t || !o) return null;
  autoSelect(o);
  const sU = teamStrength(t), sO = teamStrength(o);
  // rakibin beklenen talimatları (yapay zekânın kuralı: (orta+hücum) / (rakip orta+savunma))
  const rO = (sO.mid + sO.att) / Math.max(1, sU.mid + sU.def);
  const pred = rO > 1.08 ? { press: 1, line: 1, label: 'Önde basar, savunma çizgisi yüksek' } : rO < 0.92 ? { press: -1, line: -1, label: 'Derin blok, kontra arar' } : { press: 0, line: 0, label: 'Dengeli oynar' };
  const lu = lineupPlayers(t), lo = lineupPlayers(o);
  const fwd = x => /^(ST|AMR|AML|AMC)$/.test(x.pos);
  const ourPace = avgAttr(lu.filter(fwd), 'pace'), theirDefPace = avgAttr(lo.filter(x => /^(DC|DR|DL)$/.test(x.pos)), 'pace');
  const ourCond = lu.length ? lu.reduce((a, x) => a + x.p.cond, 0) / lu.length : 100;
  const theirCond = lo.length ? lo.reduce((a, x) => a + x.p.cond, 0) / lo.length : 100;
  const pressQ = lu.filter(x => x.pos !== 'GK').reduce((a, x) => a + (x.p.a.workrate + x.p.a.stamina) / 2, 0) / Math.max(1, lu.length - 1);
  const F = FORMATIONS[o.formation];
  const keys = lo.map(x => ({ pid: x.p.id, name: sname(x.p), pos: x.pos, r: Math.round(slotRating(x.p, x.pos)), form: x.p.form })).sort((a, b) => b.r + b.form * 2 - a.r - a.form * 2).slice(0, 3);
  const out = o.players.map(id => G.players[id]).filter(p => !available(p)).map(p => ({ name: sname(p), why: p.inj > 0 ? 'sakat' : 'cezalı', key: isKeyPlayer(p) }));
  const row = leagueOf(o.id) && leagueOf(o.id).table[o.id]; const form = row ? row.form.slice(-5) : [];
  const recs = []; const add = (k, v, why) => recs.push({ k, v, why });
  const ratio = (sU.mid + sU.att) / Math.max(1, sO.mid + sO.def);
  // kurallar motor simülasyonlarıyla kalibre edildi (README: Rakip analizi)
  if (ratio >= 1.05) { add('line', 1, 'Üstünsünüz: çizgiyi öne alıp rakibi kendi yarısına hapsedin.'); add('press', 1, 'Önde baskı top kazandırır ve kontra yaratır.'); if (F.flankWeak > 1.02) add('width', 1, o.formation + ' dizilişinin kanatları zayıf: oyunu genişletin.'); }
  else if (ratio < 0.95) { add('line', -1, 'Rakip daha güçlü: derin çizgi arkaya alan bırakmaz, onların atak verimini düşürür.'); add('width', -1, 'Dar ve kompakt kalın: aralar kapanır, savunma güçlenir.'); }
  else if (pressQ >= 12.5) add('press', 1, 'Denk maç: oyuncularınızın çalışkanlığı pres için yeterli, top kazanma avantajı sağlar.');
  if (sO.att > sU.def * 1.1 && ratio >= 0.95) add('line', -1, 'Rakibin hücumu savunmanızdan belirgin güçlü: çizgiyi geri çekin.');
  if (ourCond < 80) { recs.filter(r => r.k === 'press' && r.v > 0).forEach(r => { r.v = 0; r.why += ' (Kondisyon düşük, bu yüzden pres önerilmiyor.)'; }); add('press', 0, 'Kadronun kondisyonu düşük (%' + Math.round(ourCond) + '): yoğun pres sonraki maçlara yorgunluk taşır.'); }
  const notes = [];
  if (pred.line > 0 && ourPace >= 13) notes.push('Rakip çizgiyi önde tutacak; forvetleriniz hızlı (' + ourPace.toFixed(1) + '): hızlı forvetleri ilk 11\'de tutun, arkaya koşular tehlike yaratır.');
  if (pred.line > 0 && ourPace < 11) notes.push('Rakip önde basacak ve forvetleriniz yavaş: arkaya oyun etkisiz kalabilir.');
  if (theirCond < 85) notes.push('Rakip yorgun (kondisyon %' + Math.round(theirCond) + '); ikinci yarıda düşebilirler.');
  if (out.some(x => x.key)) notes.push('Rakibin kilit oyuncu eksiği var: ' + out.filter(x => x.key).map(x => x.name).join(', ') + '.');
  // öneri olmayan talimatta mevcut ayar korunur
  const plan = insOf(t);
  for (const k in plan) { const rs = recs.filter(r => r.k === k); if (!rs.length) continue; const s = rs.reduce((a, r) => a + r.v, 0); plan[k] = s > 0 ? 1 : s < 0 ? -1 : (rs.some(r => r.v === 0) ? Math.min(0, plan[k]) : 0); }
  const mentality = ratio > 1.15 ? 'att' : ratio < 0.85 ? 'def' : t.mentality;
  G.scouted = G.season + ':' + G.week; { const te = tacEffect(t); notes.push('Taktiksel Etkinlik ' + te.v + ': ' + te.label + '.' + (te.cx.over > 0 ? ' Plan bu kadro için fazla karmaşık (' + te.cx.cx + '/' + te.cx.cap + ').' : '')); if (te.streak >= 10) notes.push('Uzun süredir aynı dizilişi oynuyorsunuz (' + te.streak + ' hafta): rakip analistler tarzınızı çözmeye başladı.'); if (staffR(t).n < 9) notes.push('Analistiniz zayıf (' + staffR(t).n + '/20): rapordaki tahminler daha az isabetli.'); }
  return { opp: oppId, formation: o.formation, mentality: o.mentality, sU, sO, ratio, pred, ourPace, theirDefPace, ourCond, theirCond, keys, out, form, recs, notes, plan, planMentality: mentality, flankWeak: F.flankWeak };
}
function applyScoutPlan(oppId, withMentality) {
  const r = scoutReport(oppId); if (!r) return { ok: false, msg: 'Rakip yok.' };
  const t = G.teams[G.userTeam]; t.ins = Object.assign({}, r.plan); if (withMentality) t.mentality = r.planMentality;
  return { ok: true, msg: 'Maç planı uygulandı: ' + INSTR_KEYS.map(k => INSTR[k].name + ' ' + INSTR[k].opts[r.plan[k] + 1]).join(', ') + (withMentality ? ' · ' + MENTALITY[t.mentality].name : '') };
}
// Maç içi otomatik plan (kullanıcı): öndeyken koru / gerideyken yüklen
const MATCH_PLAN = { lead: { min: 75, name: 'Öndeyken skoru koru', opts: ['Kapalı', '75\'ten sonra', '60\'tan sonra'] }, trail: { min: 65, name: 'Gerideyken yüklen', opts: ['Kapalı', '65\'ten sonra', '50\'den sonra'] } };
function matchPlanOf(t) { return Object.assign({ lead: 0, trail: 0 }, t && t.plan); }
function setMatchPlan(k, v) { const t = G.teams[G.userTeam]; if (!MATCH_PLAN[k] || ![0, 1, 2].includes(v)) return false; t.plan = matchPlanOf(t); t.plan[k] = v; return true; }

// ---------------------------------------------------------------- BÜTÇE AKTARIMI
// Haftalık maaş bütçesi kalıcıdır, transfer bütçesi tek seferliktir; bu yüzden oranlar asimetrik (gidip gelerek para üretilemez).
const BUDGET_RATE = { toWage: 20, toTransfer: 10 };
function budgetTransfer(weekly) {
  const t = G.teams[G.userTeam]; weekly = Math.round(weekly);
  if (!weekly) return { ok: false, msg: 'Tutar girin.' };
  if (weekly > 0) {
    const cost = weekly * BUDGET_RATE.toWage;
    if (cost > t.transferBudget) return { ok: false, msg: 'Transfer bütçesi yetersiz (' + fmtMoney(cost) + ' gerekli).' };
    t.transferBudget -= cost; t.wageBudget += weekly;
    pushNews('Transfer bütçesinden ' + fmtMoney(cost) + ' maaş bütçesine aktarıldı (+' + fmtMoney(weekly) + '/hf).');
    return { ok: true, msg: 'Maaş bütçesi ' + fmtMoney(weekly) + '/hf arttı.' };
  }
  const w = -weekly; const free = t.wageBudget - wageBill(t);
  if (w > free) return { ok: false, msg: 'Kullanılmayan maaş bütçesi yalnızca ' + fmtMoney(Math.max(0, free)) + '/hf.' };
  const gain = w * BUDGET_RATE.toTransfer;
  t.wageBudget -= w; t.transferBudget += gain;
  pushNews('Maaş bütçesinden ' + fmtMoney(w) + '/hf transfer bütçesine aktarıldı (+' + fmtMoney(gain) + ').');
  return { ok: true, msg: 'Transfer bütçesi ' + fmtMoney(gain) + ' arttı.' };
}

// ---------------------------------------------------------------- ALTYAPI
// fac: tesis (gençlerin kalitesi ve gelişim hızı), scout: gençlik scoutu (aday sayısı ve büyük yetenek şansı). Seviye 1-5.
const ACADEMY_MAX = 5;
function academyOf(t) {
  if (!t.academy) { const l = clamp(Math.round((t.rep - 45) / 12), 1, 4); t.academy = { fac: l, scout: l }; }
  return t.academy;
}
function academyCost(t, kind) {
  const ac = academyOf(t); const lv = ac[kind]; if (lv >= ACADEMY_MAX) return null;
  const L = LEAGUES.find(l => l.id === t.league); const next = lv + 1;
  return roundMoney(1e6 * next * next * (L.money || 1) * (kind === 'fac' ? 1 : 0.6));
}
function upgradeAcademy(kind) {
  const t = G.teams[G.userTeam]; const cost = academyCost(t, kind);
  if (cost == null) return { ok: false, msg: 'Zaten en üst seviye.' };
  if (cost > t.transferBudget) return { ok: false, msg: 'Transfer bütçesi yetersiz (' + fmtMoney(cost) + ' gerekli).' };
  t.transferBudget -= cost; academyOf(t)[kind]++;
  const name = kind === 'fac' ? 'Altyapı tesisleri' : 'Gençlik scout ağı';
  pushNews(name + ' ' + academyOf(t)[kind] + '. seviyeye yükseltildi (' + fmtMoney(cost) + ').');
  return { ok: true, msg: name + ' yükseltildi.' };
}
function academyOutlook(t) {
  const ac = academyOf(t);
  return {
    perYear: [2, 3].map(x => x + (ac.scout >= 3 ? 1 : 0) + (ac.scout >= 5 ? 1 : 0)),
    starChance: Math.round((0.02 + 0.03 * (ac.scout - 1) + 0.015 * (ac.fac - 1)) * 100),
    growth: Math.round((0.85 + 0.075 * ac.fac - 1) * 100),
  };
}

// ---------------------------------------------------------------- HABERLER
function pushNews(text) { if (!G) return; G.news.unshift({ s: G.season, w: G.week, text, cat: 'me' }); if (G.news.length > 90) G.news.length = 90; }

// ---------------------------------------------------------------- TEKNİK KADRO (puanlar, piyasa, etkiler)
const STAFF_ALL = [['c', 'Teknik direktör'], ['a', 'Yardımcı antrenör'], ['g', 'Kaleci antrenörü'], ['f', 'Kondisyoner'], ['n', 'Analist']];
const STAFF_EFFECT = {
  a: 'Taktik anlama hızı, maç içi tavsiye isabeti, otomatik değişiklikler',
  g: 'Kalecilerin gelişimi ve maçtaki kurtarış gücü (±%3)',
  f: 'Haftalık kondisyon toparlanması, sakatlık süresi',
  n: 'Rakip analizi (Taktiksel Etkinlik), gözlemci raporu isabeti',
  c: 'Takım gücü (yapay zekâ kulüplerinde ±%2)',
};
function staffR(t) {
  if (!t.staffR) { const b = clamp((t.rep - 30) / 4, 4, 16); const r = () => clamp(Math.round(b + gauss() * 1.8), 3, 20); t.staffR = { c: r(), a: r(), g: r(), f: r(), n: r() }; }
  return t.staffR;
}
function staffWord(v) { return v >= 17 ? 'Olağanüstü' : v >= 14 ? 'Çok iyi' : v >= 11 ? 'İyi' : v >= 8 ? 'Orta' : 'Zayıf'; }
function staffWage(t, r) { return roundMoney(Math.max(1000, finBase(t) * 0.0003 * Math.pow(r / 10, 2))); }
function staffList(t) {
  const s = staffOf(t); const R = staffR(t);
  return STAFF_ALL.map(([k, l]) => ({ k, label: l, names: k === 'c' ? (coachName(t) ? [coachName(t)] : []) : (s[k] || []), r: k === 'c' && t.id === G.userTeam ? null : R[k], wage: t.staffWage && t.staffWage[k] || null, eff: STAFF_EFFECT[k] }));
}
function staffMarket(role) {
  const t = G.teams[G.userTeam]; if (!t || !STAFF_EFFECT[role] || role === 'c') return [];
  const key = G.season + ':' + Math.floor(G.week / 6);
  G.staffMkt = G.staffMkt && G.staffMkt.key === key ? G.staffMkt : { key, r: {} };
  if (!G.staffMkt.r[role]) {
    const L = LEAGUES.find(l => l.id === t.league) || LEAGUES[0]; const cur = staffR(t)[role];
    G.staffMkt.r[role] = [0, 1, 2, 3].map(i => { const nat = rnd() < 0.6 ? L.nat : pick(LEAGUES).nat; const nm = NAMES[nat] || NAMES.FOR;
      const r = clamp(Math.round(cur - 3 + i * 2 + gauss() * 1.5), 4, 20); return { name: pick(nm[0]) + ' ' + pick(nm[1]), nat, r, wage: staffWage(t, r) }; });
  }
  return G.staffMkt.r[role];
}
function hireStaff(role, i) {
  const t = G.teams[G.userTeam]; const c = staffMarket(role)[i]; if (!c) return { ok: false, msg: 'Aday yok.' };
  const R = staffR(t); const old = (staffOf(t)[role] || [])[0]; const oldW = (t.staffWage && t.staffWage[role]) || staffWage(t, R[role]);
  const comp = roundMoney(oldW * 8);
  if (t.transferBudget < comp) return { ok: false, msg: 'Eski personelin tazminatı (' + fmtMoney(comp) + ') için bütçe yetersiz.' };
  t.transferBudget -= comp; finAdd('staff', -comp);
  staffOf(t)[role] = [c.name]; R[role] = c.r; (t.staffWage || (t.staffWage = {}))[role] = c.wage;
  G.staffMkt.r[role].splice(i, 1);
  pushNews(c.name + ' ' + STAFF_ALL.find(x => x[0] === role)[1].toLocaleLowerCase('tr') + ' olarak göreve başladı (' + c.r + '/20).' + (old ? ' ' + old + ' ile yollar ayrıldı.' : '') + (comp ? ' Tazminat ' + fmtMoney(comp) + '.' : ''));
  return { ok: true, msg: c.name + ' imzaladı. Haftalık maaş ' + fmtMoney(c.wage) + ', tazminat ' + fmtMoney(comp) + '.' };
}
function staffWageBill(t) { return t.staffWage ? Object.values(t.staffWage).reduce((a, b) => a + b, 0) : 0; }

// ---------------------------------------------------------------- OYUNCU HAREKETLERİ (taktik tahtasında oklar)
// c: [savunma, orta saha, hücum] katkı çarpanı; at: hareketi besleyen nitelikler; dr: yorgunluk
const MOVES = {
  f: { name: 'İleri koşu', short: 'İleri', c: [0.9, 1, 1.12], at: ['pace', 'workrate'], dr: 1.12, desc: 'Savunma arkasına koşar; hücuma katkı ↑, geride boşluk bırakır.' },
  r: { name: 'Serbest dolaş', short: 'Serbest', c: [0.92, 1.06, 1.08], at: ['vision', 'decisions'], dr: 1.08, desc: 'Boş alan arar; yaratıcılık ↑, pozisyon disiplini ↓.' },
  i: { name: 'İçe kat', short: 'İçe', c: [0.97, 1.07, 1.05], at: ['dribbling', 'vision'], dr: 1.04, desc: 'Kanattan merkeze kat eder; orta saha ve şut ↑, genişlik ↓.' },
  w: { name: 'Çizgiye aç', short: 'Çizgi', c: [0.96, 0.98, 1.07], at: ['crossing', 'pace'], dr: 1.06, desc: 'Kenar çizgisine açılır; orta ve genişlik ↑.' },
  b: { name: 'Geriye düş', short: 'Geri', c: [1.1, 1.05, 0.88], at: ['positioning', 'passing'], dr: 0.96, desc: 'Topu karşılamak için geriye gelir; savunma ve oyun kurma ↑, hücum ↓.' },
};
function movesFor(slot) {
  if (slot === 'GK') return [];
  const wide = ['DR', 'DL', 'MR', 'ML', 'AMR', 'AML'].includes(slot);
  return Object.keys(MOVES).filter(k => wide || (k !== 'i' && k !== 'w'));
}
function moveMul(p, mv) {
  const M = MOVES[mv]; if (!M || !p) return null;
  const q = clamp(M.at.reduce((a, k) => a + p.a[k], 0) / M.at.length / 13, 0.7, 1.2);
  return M.c.map(c => c >= 1 ? 1 + (c - 1) * q : c);
}
function setMove(i, mv) {
  const t = G.teams[G.userTeam]; const slot = FORMATIONS[t.formation].slots[i]; if (!slot) return false;
  t.moves = t.moves && t.moves.f === t.formation ? t.moves : { f: t.formation, m: {} };
  if (!mv || !movesFor(slot).includes(mv)) delete t.moves.m[i]; else t.moves.m[i] = mv;
  return true;
}
// 5x5 sanal ızgara: satır 0 = rakip kale (hücum), 4 = kendi kale; sütun 0 = sol, 4 = sağ
const GRID = { GK: [2, 4], DL: [0, 4], DC: [2, 4], DR: [4, 4], DM: [2, 3], ML: [0, 2], MC: [2, 2], MR: [4, 2], AML: [0, 1], AMC: [2, 1], AMR: [4, 1], ST: [2, 0] };
const ROWP = [[0.05, 0.35, 1], [0.15, 0.7, 0.9], [0.45, 1, 0.55], [0.8, 0.8, 0.25], [1, 0.3, 0.05]]; // satırın bölge profili [sav, orta, hücum]
const MV_CELL = { f: { dr: -1, out: -0.75 }, r: { dr: -0.5, out: -0.5 }, i: { dr: -0.25, out: 0 }, w: { dr: -0.5, out: -0.25 }, b: { dr: 1, out: 0.25 } };
function rowProf(r) { r = clamp(r, 0, 4); const a = Math.floor(r), b = Math.min(4, a + 1), f = r - a; return ROWP[a].map((v, k) => v + (ROWP[b][k] - v) * f); }
// Oyuncunun hücresi: topla (in) ve topsuz (out) fazda. Ok satırı kaydırır, 'içe kat' sütunu merkeze, topsuz diziliş satırı kaydırır
function cellOf(slot, mv, wob) {
  const g = GRID[slot] || [2, 2]; const M = MV_CELL[mv] || { dr: 0, out: 0 };
  const inC = [mv === 'i' ? (g[0] === 0 ? 1 : g[0] === 4 ? 3 : g[0]) : g[0], clamp(g[1] + M.dr, 0, 4)];
  const op = outPos(slot, wob); const go = GRID[op] || g;
  const outC = [mv === 'i' ? (go[0] === 0 ? 1 : go[0] === 4 ? 3 : go[0]) : go[0], clamp(go[1] + M.out, 0, 4)];
  return { base: g, inn: inC, out: outC, op };
}
// Oka bağlı bölge çarpanı: hücre satırı değiştikçe profil oranı (default ok yoksa 1)
function gridMul(slot, mv, wob) {
  if (!mv) return null; const c = cellOf(slot, mv, wob); const p0 = rowProf(GRID[slot][1]), p1 = rowProf(c.inn[1]);
  const q0 = rowProf(GRID[c.op][1]), q1 = rowProf(c.out[1]);
  return { inn: p0.map((v, k) => (p1[k] + 0.25) / (v + 0.25)), out0: (q1[0] + 0.25) / (q0[0] + 0.25) };
}
function movesOf(t) { return t.moves && t.moves.f === t.formation ? t.moves.m : {}; }

// ---------------------------------------------------------------- TAKTİKSEL ETKİNLİK
// 4 gösterge: Anlama (taktiğe aşinalık), Yeterlilik (rol uyumu), Benimseme (soyunma odası), Rakip analizi
function teState(t) { if (!t.te) t.te = { fam: 55, sig: t.formation + '|' + t.mentality, isig: '', streak: 0, hist: [] }; return t.te; }
function tacSig(t) { return JSON.stringify([insOf(t), t.roles || {}, movesOf(t)]); }
function tacComplexity(t) {
  const I = insOf(t); const rk = teamRoles(t); const slots = FORMATIONS[t.formation].slots;
  const nIns = INSTR_KEYS.filter(k => I[k]).length;
  const nRoles = rk.filter((k, i) => k !== rolesFor(slots[i])[0].k).length;
  const nMv = Object.keys(movesOf(t)).length; const pl = matchPlanOf(t); const nPl = Object.values(pl).filter(v => v).length;
  const cx = nIns + nRoles * 0.5 + nMv * 0.6 + nPl * 0.5 + (WOB[t.wob] ? 1.5 : 0);
  const xs = t.lineup.map(id => G.players[id]).filter(Boolean);
  const ment = xs.length ? xs.reduce((a, p) => a + (p.a.decisions + p.a.positioning + p.a.vision) / 3, 0) / xs.length : 10;
  const cap = Math.round((1.5 + ment / 2.6) * 10) / 10;
  return { cx: Math.round(cx * 10) / 10, cap, over: Math.max(0, cx - cap) };
}
function tacEffect(t) {
  const st = teState(t); const R = staffR(t);
  const slots = FORMATIONS[t.formation].slots; const rk = teamRoles(t);
  const fits = t.lineup.map((id, i) => { const p = G.players[id]; return p ? roleFit(p, roleOf(slots[i], rk[i])) * familiarity(p.pos, slots[i]) : 0.3; });
  const fam = Math.round(st.fam);
  const fit = Math.round(clamp(fits.reduce((a, b) => a + b, 0) / Math.max(1, fits.length) * 125, 0, 100));
  const buy = Math.round(clamp(teamHarmony(t).v * 1.15, 0, 100));
  const scouted = G.scouted === G.season + ':' + G.week;
  const ana = Math.round(clamp(25 + R.n * 2.6 + (scouted ? 22 : 0), 0, 100));
  const cx = tacComplexity(t);
  const v = Math.round(clamp(0.35 * fam + 0.25 * fit + 0.2 * buy + 0.2 * ana - cx.over * 7, 0, 100));
  const h = st.hist; const prev = h.length >= 4 ? h[h.length - 4] : h[0];
  return { v, fam, fit, buy, ana, cx, scouted, trend: prev == null ? 0 : Math.sign(Math.round(v - prev)), prev, label: teLabel(v), mul: 1 + (v - 60) * TE_K, streak: st.streak };
}
const TE_K = 0.002; // Taktiksel Etkinlik → takım gücü (denge testi)
function teLabel(v) { return v >= 85 ? 'Taktik sistem kusursuz işliyor' : v >= 70 ? 'Oyuncular planı iyi anlıyor' : v >= 55 ? 'Plan oturmaya başladı' : v >= 40 ? 'Oyuncuların kafası karışık' : 'Takım sahada kaybolmuş durumda'; }
function teProjected(t, trainKey) {
  const st = teState(t); const R = staffR(t); const tr = TRAINING[trainKey || t.training || 'normal'];
  return Math.round((100 - st.fam) * (0.08 + R.a * 0.005) * (tr.tac || 1) * (G.week < PRESEASON ? 1.5 : 1) * 10) / 10;
}
function teWeekly() {
  const t = G.teams[G.userTeam]; if (!t) return; const st = teState(t);
  const sig = t.formation + '|' + t.mentality; const isig = tacSig(t);
  if (sig !== st.sig) { const fd = st.sig.split('|')[0] !== t.formation; st.fam *= fd ? 0.62 : 0.85; st.streak = 0; if (fd) pushNews('Diziliş değişikliği: oyuncuların taktik anlaması düştü (' + Math.round(st.fam) + ').'); }
  else if (isig !== st.isig && st.isig) st.fam = Math.max(20, st.fam - 4);
  st.fam = Math.min(100, st.fam + teProjected(t)); st.streak++;
  st.sig = sig; st.isig = isig;
  st.hist.push(tacEffect(t).v); if (st.hist.length > 12) st.hist.shift();
}
// Rakip uyumu: aynı dizilişte uzun seri → rakip analistleri çözümler
function adaptBonus(opp, user) {
  if (!user || user.id !== G.userTeam) return 0; const st = teState(user); if (st.streak < 10) return 0;
  return Math.min(0.025, (st.streak - 10) * 0.0025) * staffR(opp).n / 12;
}
function sideMul(t, opp) {
  if (t.id === G.userTeam) return tacEffect(t).mul * (G.vac ? 0.955 + 0.0025 * staffR(t).a : 1); // tatildeyken yardımcı antrenör: taktik uyumu ve canlı müdahale yok
  return (1 + (staffR(t).c - 11) * 0.0035) * (1 + adaptBonus(t, opp));
}

// ---------------------------------------------------------------- MAÇ İÇİ TAVSİYE ve TAKTİKSEL DOKUNUŞLAR
const TOUCHES = [
  { k: 'tempo', name: 'Tempoyu artır', ins: { tempo: 1 } }, { k: 'calm', name: 'Oyunu yavaşlat', ins: { tempo: -1 } },
  { k: 'press', name: 'Önde bas', ins: { press: 1 } }, { k: 'drop', name: 'Presi düşür', ins: { press: -1 } },
  { k: 'wide', name: 'Kanatları kullan', ins: { width: 1 } }, { k: 'narrow', name: 'İçeriden oyna', ins: { width: -1 } },
  { k: 'high', name: 'Çizgiyi yükselt', ins: { line: 1 } }, { k: 'deep', name: 'Çizgiyi geri çek', ins: { line: -1 } },
  { k: 'long', name: 'Uzaktan dene', ins: { shoot: 1 } }, { k: 'behind', name: 'Kanatlar arkaya', ins: { runs: 1 } }, { k: 'feet', name: 'Kanatlar ayağa', ins: { runs: -1 } },
  { k: 'gkup', name: 'Kaleciyi öne gönder', gk: true },
];
function applyTouch(m, sideK, k) {
  const s = m[sideK]; const T = TOUCHES.find(x => x.k === k); if (!T) return false;
  if (T.gk) { if (m.minute < 85 && m.half === 2 || m.half === 1) return false; s.gkUp = true; m.calc(s); m.log(m.label(m.minute), 'info', s, s.team.name + ' kalecisini de hücuma gönderdi!'); return true; }
  m.setTactics(sideK, null, null, T.ins); return true;
}
function liveAdvice(m, sideK) {
  const s = m[sideK], o = m[sideK === 'h' ? 'a' : 'h']; const t = s.team; const a = staffR(t).a; const out = [];
  const diff = s.goals - o.goals; const min = m.half === 1 ? Math.min(m.minute, 45) : m.minute; const I = s.ins || {};
  const ok = () => rnd() < 0.55 + a * 0.022; // zayıf yardımcı bazen yanlış/eksik görür
  if (diff < 0 && min >= 60) { if ((I.tempo || 0) < 1 && ok()) out.push({ k: 'tempo', why: 'Gerideyiz; daha hızlı oynamalıyız.' }); if (s.mentality !== 'att' && ok()) out.push({ ment: 'att', why: 'Zihniyeti hücuma çevirelim.' }); }
  if (diff < 0 && min >= 85 && !s.gkUp) out.push({ k: 'gkup', why: 'Son dakikalar: kaleciyi de öne gönderelim.' });
  if (diff > 0 && min >= 70) { if ((I.press || 0) > -1 && ok()) out.push({ k: 'drop', why: 'Öndeyiz; presi düşürüp enerji koruyalım.' }); if ((I.line || 0) > -1 && ok()) out.push({ k: 'deep', why: 'Arkaya top atılmasın; çizgiyi geri çekelim.' }); }
  const tired = m.active(s).filter(x => x.cond < 62 && x.pos !== 'GK').length;
  if (tired >= 3 && (I.press || 0) > 0 && ok()) out.push({ k: 'drop', why: tired + ' oyuncu yoruldu; yoğun pres sürdürülemez.' });
  const tp = s.stats.poss + o.stats.poss; if (tp > 25 && s.stats.poss / tp > 0.6 && s.stats.xg < 0.4 * min / 45 && (I.width || 0) < 1 && ok()) out.push({ k: 'wide', why: 'Topa sahibiz ama pozisyon yok; kanatları açalım.' });
  if (o.stats.xg > s.stats.xg + 0.8 && (I.line || 0) > 0 && ok()) out.push({ k: 'deep', why: 'Rakip arkamıza sarkıyor; çizgiyi geri çekelim.' });
  const wg = m.active(s).filter(x => WINGS.test(x.pos)); const wpace = wg.length ? wg.reduce((a2, x) => a2 + x.p.a.pace, 0) / wg.length : 0;
  if ((o.ins.line || 0) > 0 && wpace >= 13 && (I.runs || 0) < 1 && ok()) out.push({ k: 'behind', why: 'Rakip çizgisi önde ve kanatlarımız hızlı (' + wpace.toFixed(1) + '); arkaya koşalım.' });
  if (tp > 25 && s.stats.poss / tp > 0.58 && (o.ins.line || 0) < 0 && s.stats.xg < 0.35 * min / 45 && (I.shoot || 0) < 1 && ok()) out.push({ k: 'long', why: 'Rakip ceza sahasına kapandı; uzaktan şutları serbest bırakalım.' });
  if ((s.stats.off || 0) >= 4 && (I.runs || 0) > 0 && ok()) out.push({ k: 'feet', why: s.stats.off + ' kez ofsayta düştük; kanatlar topu ayağına istesin.' });
  const seen = new Set(); return out.filter(x => { const id = x.k || x.ment; if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 3);
}

// ---------------------------------------------------------------- MENAJER KİMLİĞİ (gelişim önceliği)
const PHILO = {
  den: { name: 'Dengeli', desc: 'Tüm mevkiler eşit gelişir.', mul: {} },
  att: { name: 'Hücum futbolu', desc: 'Kanat ve forvetler %15 hızlı, savunmacılar %8 yavaş gelişir.', mul: { W: 1.15, S: 1.15, D: 0.92 } },
  def: { name: 'Savunma disiplini', desc: 'Savunmacılar ve kaleciler %15 hızlı, forvetler %8 yavaş gelişir.', mul: { D: 1.15, GK: 1.15, S: 0.92 } },
  you: { name: 'Gençlik projesi', desc: '21 yaş ve altı %18 hızlı, 27 yaş üstü %10 daha hızlı düşüş.', mul: {} },
};
function philoOf() { return G.philo || 'den'; }
function setPhilo(k) { if (!PHILO[k]) return { ok: false }; if (G.philoS === G.season && G.philo) return { ok: false, msg: 'Menajer kimliği sezonda bir kez değiştirilebilir.' }; G.philo = k; G.philoS = G.season; pushNews(G.manager + ' oyun kimliğini "' + PHILO[k].name + '" olarak belirledi.'); return { ok: true }; }
function philoMul(p, d) {
  if (!p.team || p.team !== G.userTeam) return 1; const k = philoOf(); const P = PHILO[k];
  if (k === 'you') return d >= 0 ? (p.age <= 21 ? 1.18 : 1) : (p.age > 27 ? 1.1 : 1);
  if (d < 0) return 1; return P.mul[PERF_GRP[p.pos]] || 1;
}

// ---------------------------------------------------------------- HABERLER (Senin için / Dünya / Transfer)
function worldNews(text, cat) { if (!G) return; const fl = G.flow || 'den'; if (fl === 'sim' && cat !== 'tr') return; G.news.unshift({ s: G.season, w: G.week, text, cat: cat || 'world' }); if (G.news.length > 90) G.news.length = 90; }
function newsOf(cat) { return G.news.filter(n => (n.cat || 'me') === cat); }
function setFlow(k) { if (!['sim', 'den', 'wide'].includes(k)) return false; G.flow = k; return true; }
function expectedRank(L) { return L.teams.slice().sort((a, b) => teamAvgAbility(G.teams[b], 11) + G.teams[b].rep * 0.1 - teamAvgAbility(G.teams[a], 11) - G.teams[a].rep * 0.1); }
function storyWeekly(w) {
  const fl = G.flow || 'den'; const wide = fl === 'wide'; const u = G.teams[G.userTeam];
  if (w === 0) for (const L of G.leagues) {
    const ex = expectedRank(L); worldNews(L.name + ' sezon önü: favoriler ' + ex.slice(0, 3).map(id => G.teams[id].name).join(', ') + '. Küme düşme adayı: ' + ex.slice(-2).map(id => G.teams[id].name).join(', ') + '.');
    if (u && L.teams.includes(u.id)) pushNews('Basının sezon önü tahmini: ' + u.name + ' ' + (ex.indexOf(u.id) + 1) + '. sıra. Taktiksel Etkinlik ' + tacEffect(u).v + ' (' + teLabel(tacEffect(u).v).toLocaleLowerCase('tr') + ').');
  }
  const lw = SEASON_WEEKS - 1;
  for (const L of G.leagues) {
    const tab = sortedTable(L); if (!tab.length || !tab[0].p) continue; const left = Math.max(0, (L.teams.length - 1) * 2 - tab[0].p);
    if (w === MID_SEASON_DEV) {
      const sc = L.teams.flatMap(id => G.teams[id].players.map(pid => G.players[pid])).sort((a, b) => b.st.goals - a.st.goals)[0];
      worldNews(L.name + ' sezon ortası: lider ' + G.teams[tab[0].id].name + ' (' + tab[0].pts + 'p), ' + G.teams[tab[1].id].name + ' ' + (tab[0].pts - tab[1].pts) + ' puan geride.' + (sc ? ' Gol krallığında ' + pname(sc) + ' (' + sc.st.goals + ').' : ''));
      if (u && L.teams.includes(u.id)) { const pos = tab.findIndex(r => r.id === u.id) + 1; const b = board(); pushNews('Sezon ortası karnesi: ' + pos + '. sıra, hedef en kötü ' + b.pos + '. · ' + (pos <= b.pos ? 'Yönetim memnun.' : 'Yönetim ikinci yarıdan reaksiyon bekliyor.')); }
    }
    if (left > 0 && left <= 18 && w % 2 === 0) {
      const gap = tab[0].pts - tab[1].pts; if (gap <= 3 * Math.max(1, left / 6) && (wide || left <= 9)) worldNews(L.name + ' şampiyonluk yarışı: ' + G.teams[tab[0].id].name + ' ile ' + G.teams[tab[1].id].name + ' arasında ' + gap + ' puan, ' + Math.ceil(left) + ' maç kaldı.');
      const n = tab.length; const safe = tab[n - 4], drop = tab[n - 3]; if (safe && drop && safe.pts - drop.pts <= 3 && (wide || left <= 9)) worldNews(L.name + ' düşme hattı: ' + G.teams[drop.id].name + ' ile güvenli bölgedeki ' + G.teams[safe.id].name + ' arasında ' + (safe.pts - drop.pts) + ' puan.');
    }
  }
  // iş spekülasyonları
  if (u && G.phase === 'season' && w >= 6) {
    const b = board(); const L = leagueOf(u.id); const pos = sortedTable(L).findIndex(r => r.id === u.id) + 1;
    if ((b.conf == null ? 60 : b.conf) < 35 && w % 3 === 0) pushNews('Kulis: ' + u.name + ' yönetiminin ' + G.manager + ' için alternatif isimleri araştırdığı konuşuluyor.');
    else if (pos <= Math.max(1, b.pos - 3) && w % 7 === 0) { const big = Object.values(G.teams).filter(t => t.tier === 1 && t.rep > u.rep + 6 && t.id !== u.id); if (big.length) pushNews('Spekülasyon: ' + pick(big).name + ' yönetimi, menajer ' + G.manager + ' ile ilgileniyor.'); }
  }
  aiCoachChanges(w);
}
// Yapay zekâ kulüplerinde hoca değişimleri
function aiCoachChanges(w) {
  if (w < 10 || w > SEASON_WEEKS - 3) return; G.sacked = G.sacked && G.sacked.s === G.season ? G.sacked : { s: G.season, ids: [] };
  if (G.sacked.ids.length >= 8 || rnd() > 0.35) return;
  const cands = [];
  for (const L of G.leagues) { const ex = expectedRank(L); const tab = sortedTable(L);
    tab.forEach((r, i) => { const t = G.teams[r.id]; if (t.id === G.userTeam || G.sacked.ids.includes(t.id)) return; const d = i - ex.indexOf(t.id); if (d >= 6) cands.push([t, d]); }); }
  if (!cands.length) return; const [t] = wpick(cands, c => c[1] - 5);
  if (rnd() > 0.45) { if (G.flow === 'wide' || rnd() < 0.5) worldNews('Kulis: ' + t.name + ' teknik direktörü ' + (staffOf(t).c || '') + ' için koltuk sallanıyor.'); return; }
  const s = staffOf(t); const old = s.c; G.coachPool = G.coachPool || [];
  const pool = G.coachPool.filter(c => c.from !== t.id); const nw = pool.length && rnd() < 0.7 ? pool.splice(pool.indexOf(pick(pool)), 1)[0] : null;
  if (nw) G.coachPool.splice(G.coachPool.indexOf(nw), 1);
  if (old) G.coachPool.push({ name: old, from: t.id, r: staffR(t).c });
  s.c = nw ? nw.name : ((s.a && s.a[0]) || null); staffR(t).c = nw ? nw.r : clamp(staffR(t).a - 1, 4, 18);
  G.sacked.ids.push(t.id);
  worldNews(t.name + ' teknik direktörü ' + (old || 'teknik direktör') + ' ile yollarını ayırdı. ' + (nw ? 'Yeni hoca: ' + nw.name + '.' : 'Takımı geçici olarak ' + (s.c ? s.c : 'yardımcı antrenör') + ' çalıştıracak.'));
}

// ---------------------------------------------------------------- KAPANIŞ GÜNÜ, TEMSİLCİ TEKLİFLERİ, SÖYLENTİLER
function deadlineDay() { return G.week === WIN_SUMMER_END || G.week === WIN_WINTER[1]; }
function agentWeekly() {
  if (!windowOpen()) { G.agents = []; return; }
  const u = G.teams[G.userTeam]; if (!u) return; const avg = teamAvgAbility(u, 11);
  G.agents = (G.agents || []).filter(a => a.week >= G.week - 2 && G.players[a.pid] && G.players[a.pid].team !== u.id);
  const n = deadlineDay() ? 5 : 2;
  const pool = Object.values(G.players).filter(p => p.team !== u.id && (!p.team || p.listed || p.wantsOut || (p.contract <= 1 && rnd() < 0.2)) && Math.abs(ability(p) - avg) <= 7 && valueOf(p) <= Math.max(u.transferBudget * 1.3, 2e6) && !G.agents.some(a => a.pid === p.id));
  for (let i = 0; i < n && pool.length; i++) { const p = pool.splice(ri(0, pool.length - 1), 1)[0];
    const fee = p.team ? roundMoney(askingPrice(p) * rf(0.88, 1.02)) : 0;
    G.agents.unshift({ pid: p.id, fee, week: G.week, text: (p.team ? 'Temsilci önerisi: ' + pname(p) + ' (' + G.teams[p.team].name + '). Kulübü ~' + fmtMoney(fee) + ' bedelle bırakmaya hazır.' : 'Temsilci önerisi: serbest oyuncu ' + pname(p) + ' kulübünüzle görüşmek istiyor.') + (deadlineDay() ? ' (Kapanış günü!)' : '') });
  }
  G.agents.length = Math.min(G.agents.length, 10);
  // söylentiler
  if (G.flow !== 'sim') { const big = Object.values(G.teams).filter(t => t.tier === 1 && t.rep >= 78); G.rumors = (G.rumors || []).filter(r => r.w >= G.week - 3);
    const stars = Object.values(G.players).filter(p => p.team && p.team !== G.userTeam && (p.wantsOut || p.listed || valueOf(p) > 30e6) && rnd() < 0.05).slice(0, deadlineDay() ? 4 : 2);
    for (const p of stars) { const to = pick(big.filter(t => t.id !== p.team)); if (to) G.rumors.unshift({ w: G.week, pid: p.id, to: to.id, text: to.name + ', ' + pname(p) + ' (' + G.teams[p.team].name + ') için harekete geçti iddiası.' }); }
    G.rumors.length = Math.min(G.rumors.length, 8); }
}

// ---------------------------------------------------------------- KUPA KURASI TÖRENİ
// Bildirimler: teklif/kura (işlem bekler, çözülene dek kalır) + sakatlık, sözleşme bitişi, hazır gözlem raporu (görülünce silinir)
function userAlerts() {
  if (!G || !G.userTeam) return []; const t = G.teams[G.userTeam]; const seen = G.alertSeen = G.alertSeen || {}; const out = [];
  for (const m of G.inbox) if (m.type === 'offer' || m.type === 'loan') { const p = G.players[m.pid]; out.push({ k: 'o' + m.id, kind: 'offer', text: (m.type === 'loan' ? 'Kiralık teklifi: ' : 'Satın alma teklifi: ') + (p ? pname(p) : '?'), act: 'hub', pend: true }); }
  if (G.drawShow) out.push({ k: 'draw', kind: 'draw', text: 'Kura çekimi sonucu hazır', act: 'hub', pend: true });
  for (const id of t.players) { const p = G.players[id]; if (!p) continue;
    if (p.inj > 0) out.push({ k: 'i' + id + ':' + (G.week + p.inj), kind: 'inj', text: pname(p) + ' sakatlandı (' + p.inj + ' hafta)', act: 'player', pid: id });
    if (G.week >= 28 && p.contract === 1 && !p.loan) out.push({ k: 'c' + id + ':' + G.season, kind: 'contract', text: pname(p) + ': sözleşme sezon sonunda bitiyor', act: 'player', pid: id }); }
  for (const id in (G.scouts || {})) { const r = G.scouts[id]; if (r.ready <= G.week && G.players[id]) out.push({ k: 's' + id + ':' + r.ready, kind: 'scout', text: 'Gözlem raporu hazır: ' + pname(G.players[id]), act: 'player', pid: +id }); }
  return out.filter(a => a.pend || !seen[a.k]);
}
function ackAlerts() { const seen = G.alertSeen = G.alertSeen || {}; for (const a of userAlerts()) if (!a.pend) seen[a.k] = 1 }
function drawPending() { return G.drawShow || null; }
function drawDone() { G.drawShow = null; }

// ---------------------------------------------------------------- KULÜP ve TURNUVA BİLGİLERİ
function clubInfo(tid) {
  const t = G.teams[tid]; if (!t) return null; const sq = t.players.map(id => G.players[id]);
  const L = leagueOf(tid); const pos = L ? sortedTable(L).findIndex(r => r.id === tid) + 1 : null;
  const scorers = sq.filter(p => p.st.goals).sort((a, b) => b.st.goals - a.st.goals).slice(0, 3);
  const perf = sq.filter(p => p.st.rN >= 3).sort((a, b) => avgRating(b) - avgRating(a)).slice(0, 3);
  const tr = (G.transfers || []).filter(x => x.to === tid || x.from === tid).slice(0, 6);
  const news = G.news.filter(n => n.text.includes(t.name)).slice(0, 5);
  return { t, L, pos, coach: coachName(t), scorers, perf, tr, news, value: sq.reduce((a, p) => a + valueOf(p), 0), avgAge: sq.reduce((a, p) => a + p.age, 0) / Math.max(1, sq.length) };
}
function statLeaders(L) {
  const ps = L.teams.flatMap(id => G.teams[id].players.map(pid => G.players[pid]));
  const minApps = Math.max(3, Math.floor((L.table[L.teams[0]] || { p: 0 }).p * 0.4));
  return {
    goals: ps.filter(p => p.st.goals).sort((a, b) => b.st.goals - a.st.goals).slice(0, 5),
    assists: ps.filter(p => p.st.assists).sort((a, b) => b.st.assists - a.st.assists).slice(0, 5),
    rating: ps.filter(p => p.st.rN >= minApps).sort((a, b) => avgRating(b) - avgRating(a)).slice(0, 5),
    motm: ps.filter(p => p.st.motm).sort((a, b) => b.st.motm - a.st.motm).slice(0, 5),
  };
}
function teamOfWeek(L) {
  const wk = Math.max(...L.teams.flatMap(id => G.teams[id].players.map(pid => (G.players[pid].lastR || { w: -1 }).w)));
  if (wk < 0) return null;
  const ps = L.teams.flatMap(id => G.teams[id].players.map(pid => G.players[pid])).filter(p => p.lastR && p.lastR.w === wk && p.lastR.s === G.season);
  const need = { GK: 1, D: 4, M: 3, A: 3 }; const grp = p => p.pos === 'GK' ? 'GK' : POS_GROUP[p.pos] === 'D' ? 'D' : ['DM', 'MC', 'MR', 'ML'].includes(p.pos) ? 'M' : 'A';
  const out = []; for (const g in need) out.push(...ps.filter(p => grp(p) === g).sort((a, b) => b.lastR.r - a.lastR.r).slice(0, need[g]));
  return { week: wk, xi: out };
}

// ---------------------------------------------------------------- GÖZLEMCİ ARTI/EKSİ
function prosCons(p) {
  const u = G.teams[G.userTeam]; const pros = [], cons = []; if (!u || !p) return { pros, cons };
  const slots = FORMATIONS[u.formation].slots; let best = null;
  slots.forEach((s, i) => { const r = roleOf(s, teamRoles(u)[i]); const f = roleFit(p, r) * familiarity(p.pos, s); if (!best || f > best.f) best = { f, s, r }; });
  if (best) (best.f >= 0.6 ? pros : best.f < 0.42 ? cons : pros).push('Taktik uyum: ' + POS_TR[best.s] + ' / ' + best.r.name + ' — ' + roleFitLabel(best.f).toLocaleLowerCase('tr') + (best.f < 0.42 ? ' (Taktiksel Etkinlik düşer)' : ''));
  if (p.age <= 21 && p.pot - ability(p) >= 8) pros.push('Gelişime açık (potansiyel ' + p.pot + ')');
  if (p.age >= 31) cons.push('Yaş ' + p.age + ': düşüş başlayabilir');
  if (p.team && p.contract <= 1) pros.push('Sözleşmesi bitiyor: bedel düşük / ön sözleşme şansı');
  if (p.sellOn && p.team !== G.userTeam) cons.push('Eski kulübüne satıştan %' + Math.round(p.sellOn.pct * 100) + ' pay borcu var: kulübü daha yüksek bedel ister');
  if (p.injLen >= 6) cons.push('Yakın zamanda uzun sakatlık geçirdi');
  if ((p.a.workrate + p.a.decisions) / 2 >= 14) pros.push('Taktik zekâsı yüksek: karmaşık planları kaldırır');
  if ((p.a.workrate + p.a.decisions) / 2 <= 8) cons.push('Taktik disiplini zayıf: karmaşık planlarda zorlanır');
  if (p.wantsOut) pros.push('Kulübünden ayrılmak istiyor');
  return { pros, cons };
}


// ---------------------------------------------------------------- DENGE TESTİ (sezonları otomatik oynatır, ölçer)
function spearman(a, b) { const n = a.length; if (n < 3) return 0; const ra = {}, rb = {}; a.forEach((x, i) => { ra[x] = i; }); b.forEach((x, i) => { rb[x] = i; }); let d = 0; for (const x of a) d += Math.pow(ra[x] - rb[x], 2); return 1 - 6 * d / (n * (n * n - 1)); }
function corr(xs, ys) { const n = xs.length; if (n < 3) return 0; const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sx += Math.pow(xs[i] - mx, 2); sy += Math.pow(ys[i] - my, 2); } return sx && sy ? sxy / Math.sqrt(sx * sy) : 0; }
// Denge testi: lig maçlarının maç istatistikleri (gerçek veriyle aynı tanımlar)
function balMatch(m) {
  const lh = leagueOf(m.h.team.id), la = leagueOf(m.a.team.id); if (!lh || lh !== la) return;
  const ms = G._bal.cur.ms; const x = ms[lh.id] = ms[lh.id] || { n: 0, shots: 0, sot: 0, cor: 0, yel: 0, red: 0, foul: 0 };
  x.n++; for (const s of [m.h.stats, m.a.stats]) { x.shots += s.shots; x.sot += s.sot; x.cor += s.corners; x.yel += s.yc; x.red += s.rc; x.foul += s.fouls; }
}
function balNewRow() {
  const exp = {}, top = {}; for (const L of G.leagues) { exp[L.id] = expectedRank(L); top[L.id] = L.teams.reduce((a, id) => a + teamAvgAbility(G.teams[id], 11), 0) / L.teams.length; }
  const u = G.teams[G.userTeam]; const L = leagueOf(u.id);
  return { season: G.season, exp, top, ms: {}, lg: {}, shots: {}, goals: {}, vars: 0, te: [], userTeam: u.name, userExp: L ? exp[L.id].indexOf(u.id) + 1 : null };
}
// opts: { seasons, seed, team, tactic: 'fixed'|'rotate', moves: true|false }
function balanceStart(opts) {
  opts = opts || {}; const backup = G && G.userTeam ? serialize() : null; const keepTeam = opts.team || (G && G.userTeam ? G.teams[G.userTeam].name : null);
  newGame('Denge testi', opts.seed || 20261210);
  const id = Object.keys(G.teams).find(k => G.teams[k].name === keepTeam) || G.leagues.find(l => l.id === 'TUR').teams[6];
  setUserTeam(id); G.flow = 'sim';
  const u = G.teams[id]; autoSelect(u);
  if (opts.moves) { const sl = FORMATIONS[u.formation].slots; sl.forEach((x, i) => { const m = movesFor(x); if (/^(AMR|AML|MR|ML)$/.test(x)) setMove(i, 'f'); else if (x === 'ST') setMove(i, 'f'); void m; }); }
  if (opts.ins) u.ins = Object.assign(insOf(u), opts.ins);
  G._bal = { opts, seasons: opts.seasons || 3, done: 0, rows: [], cur: balNewRow(), backup, t0: Date.now() };
  return G._bal;
}
function balanceStep() {
  const B = G._bal; if (!B) return null;
  const u = G.teams[G.userTeam];
  if (G.phase === 'seasonEnd' || G.week >= SEASON_WEEKS) {
    const row = B.cur; let gl = 0, n = 0, hw = 0, dr = 0; row.rho = {};
    for (const L of G.leagues) {
      for (const wk of L.fixtures) for (const f of wk) if (f.hg != null) { n++; gl += f.hg + f.ag; if (f.hg > f.ag) hw++; else if (f.hg === f.ag) dr++; }
      row.rho[L.id] = Math.round(spearman(row.exp[L.id], sortedTable(L).map(r => r.id)) * 100) / 100;
      const tab = sortedTable(L); const gp = 2 * (L.teams.length - 1); const pts = tab.map(r => r.pts); const mu = pts.reduce((a, b) => a + b, 0) / pts.length;
      let n2 = 0, g2 = 0, h2 = 0, d2 = 0, z2 = 0; for (const wk of L.fixtures) for (const f of wk) if (f.hg != null) { n2++; g2 += f.hg + f.ag; if (f.hg > f.ag) h2++; else if (f.hg === f.ag) { d2++; if (!f.hg) z2++; } }
      const ms = row.ms[L.id] || { n: 1 }; const prev = B.prevRank && B.prevRank[L.id];
      let rp = null; if (prev) { const ids = new Set(tab.map(r => r.id)); const a = prev.filter(id => ids.has(id)); const set = new Set(a); const b = tab.map(r => r.id).filter(id => set.has(id)); rp = spearman(a, b); }
      row.lg[L.id] = { n: n2, gpm: g2 / n2, home: h2 / n2, draw: d2 / n2, nil: z2 / n2, spm: ms.shots / ms.n, sot: ms.sot / ms.n, conv: g2 / Math.max(1, ms.shots * n2 / ms.n), cor: ms.cor / ms.n, yel: ms.yel / ms.n, red: ms.red / ms.n, foul: ms.foul / ms.n,
        champ: tab[0].pts / gp, ptsd: Math.sqrt(pts.reduce((a, p) => a + (p - mu) * (p - mu), 0) / pts.length) / gp, rho: row.rho[L.id], rhoPrev: rp };
    }
    B.prevRank = {}; for (const L of G.leagues) B.prevRank[L.id] = sortedTable(L).map(r => r.id);
    row.matches = n; row.gpm = gl / n; row.home = hw / n; row.draw = dr / n;
    const cs = [], res = [];
    for (const L of G.leagues) { const tab = sortedTable(L).map(r => r.id); for (const id of L.teams) { if (id === G.userTeam) continue; cs.push(staffR(G.teams[id]).c - clamp((G.teams[id].rep - 30) / 4, 4, 16)); res.push(row.exp[L.id].indexOf(id) - tab.indexOf(id)); } }
    row.coachCorr = Math.round(corr(cs, res) * 100) / 100;
    const L = leagueOf(u.id); row.userPos = sortedTable(L).findIndex(r => r.id === u.id) + 1; row.userPts = L.table[u.id].pts;
    row.teAvg = row.te.length ? Math.round(row.te.reduce((a, b) => a + b, 0) / row.te.length) : null; delete row.te;
    B.rows.push(row); B.done++;
    const avg11 = teamAvgAbility(u, 11); for (const pid of u.players) { const p = G.players[pid]; if (p.contract <= 1 && !p.loan && ability(p) >= avg11 - 6 && p.age <= 32) p.contract += 2; } // otomatik pilot: kilit oyuncuların sözleşmesini uzat
    const s = endSeason(); if (B.done >= B.seasons) return { done: true, progress: 1 };
    startNewSeason(s.user.sacked || s.user.relegated ? (jobOffers()[0] || {}).id || null : null);
    if (B.opts.tactic === 'rotate') u.formation = pick(FORMATION_KEYS);
    B.cur = balNewRow(); return { done: false, progress: B.done / B.seasons };
  }
  if (B.opts.tactic === 'rotate' && G.week % 3 === 0) { u.formation = pick(FORMATION_KEYS); }
  autoSelect(u, true); playWeek(null); B.cur.te.push(tacEffect(u).v);
  return { done: false, progress: (B.done + G.week / SEASON_WEEKS) / B.seasons };
}
// Gerçek lig istatistikleri: football-data.co.uk maç verisi, 2021-22 … 2025-26, Premier League, LaLiga, Serie A, Bundesliga, Süper Lig
// (25 lig-sezon). mean/sd/min/max lig-sezon değerleri üzerinden; lg = lig bazlı 5 sezon ortalaması. rhoOdds: bahis oranlarından beklenen puan
// sıralaması ↔ gerçek sıralama (üst sınır, sezon içi bilgi içerir); rhoPrev: önceki sezon sırası ↔ bu sezon (alt sınır).
// Uzaktan şut/gol payı: Opta (Premier League 2024-25: şutların %31,7'si, gollerin %11,5'i ceza sahası dışından). VAR: ESPN, Premier League
// 2020-21…2022-23 sezonda 42-55 gol iptali (100 maçta ~11-14,5).
const REAL_STATS = {"mean":{"gpm":2.83,"home":0.44,"draw":0.254,"nil":0.063,"spm":25.234,"sot":8.789,"cor":9.663,"yel":4.214,"red":0.188,"foul":24.021,"champ":2.37,"ptsd":0.462,"rhoOdds":0.877,"conv":0.112,"rhoPrev":0.667},"min":{"gpm":2.426,"home":0.386,"draw":0.213,"nil":0.029,"spm":23.459,"sot":7.955,"cor":8.821,"yel":3.397,"red":0.074,"foul":20.213,"champ":2.088,"ptsd":0.385,"rhoOdds":0.689,"conv":0.098,"rhoPrev":0.294},"max":{"gpm":3.279,"home":0.489,"draw":0.295,"nil":0.113,"spm":27.584,"sot":9.902,"cor":10.837,"yel":5.142,"red":0.355,"foul":27.127,"champ":2.684,"ptsd":0.536,"rhoOdds":0.973,"conv":0.13,"rhoPrev":0.897},"sd":{"gpm":0.251,"home":0.031,"draw":0.023,"nil":0.019,"spm":0.984,"sot":0.557,"cor":0.427,"yel":0.459,"red":0.061,"foul":1.921,"champ":0.16,"ptsd":0.043,"rhoOdds":0.069,"conv":0.008,"rhoPrev":0.151},"lg":{"ENG":{"gpm":2.927,"home":0.442,"draw":0.239,"nil":0.052,"spm":25.869,"sot":8.993,"cor":10.333,"yel":3.791,"red":0.115,"foul":21.508,"champ":2.326,"ptsd":0.473,"rhoOdds":0.858,"conv":0.113,"rhoPrev":0.605},"ESP":{"gpm":2.595,"home":0.457,"draw":0.262,"nil":0.072,"spm":24.262,"sot":8.355,"cor":9.502,"yel":4.765,"red":0.258,"foul":25.616,"champ":2.374,"ptsd":0.439,"rhoOdds":0.866,"conv":0.107,"rhoPrev":0.714},"ITA":{"gpm":2.605,"home":0.404,"draw":0.272,"nil":0.072,"spm":25.105,"sot":8.301,"cor":9.349,"yel":4.212,"red":0.193,"foul":25.11,"champ":2.311,"ptsd":0.476,"rhoOdds":0.929,"conv":0.104,"rhoPrev":0.804},"GER":{"gpm":3.176,"home":0.441,"draw":0.249,"nil":0.051,"spm":26.081,"sot":9.545,"cor":9.729,"yel":3.889,"red":0.15,"foul":22.421,"champ":2.406,"ptsd":0.459,"rhoOdds":0.873,"conv":0.122,"rhoPrev":0.603},"TUR":{"gpm":2.847,"home":0.457,"draw":0.248,"nil":0.069,"spm":24.853,"sot":8.752,"cor":9.405,"yel":4.413,"red":0.223,"foul":25.449,"champ":2.433,"ptsd":0.463,"rhoOdds":0.858,"conv":0.115,"rhoPrev":0.612}}};
const REAL_EXT = { longSh: [0.317, 0.28, 0.38], longG: [0.115, 0.09, 0.16], varC: [12.7, 8, 16] };
function balanceReport(B) {
  B = B || G._bal; const rows = B.rows; const avg = f => rows.length ? rows.reduce((a, r) => a + f(r), 0) / rows.length : 0;
  const sum = k => rows.reduce((a, r) => { for (const x in r[k]) a[x] = (a[x] || 0) + r[k][x]; return a; }, {});
  const shots = sum('shots'), goals = sum('goals'); const tg = Object.values(goals).reduce((a, b) => a + b, 0) || 1; const ts = Object.values(shots).reduce((a, b) => a + b, 0) || 1;
  const rho = {}; for (const L of LEAGUES) rho[L.id] = Math.round(avg(r => r.rho[L.id] || 0) * 100) / 100;
  const inflation = {}; for (const L of LEAGUES) inflation[L.id] = rows.length ? [Math.round(rows[0].top[L.id] * 10) / 10, Math.round(rows[rows.length - 1].top[L.id] * 10) / 10] : null;
  const matches = rows.reduce((a, r) => a + r.matches, 0) || 1;
  // lig-sezon ortalamaları (sim) ve lig bazlı karşılaştırma
  const ls = []; for (const r of rows) for (const id in r.lg) ls.push(r.lg[id]);
  const m = k => { const v = ls.map(x => x[k]).filter(x => x != null && isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const nk = k => ls.filter(x => x[k] != null && isFinite(x[k])).length || 1;
  const band = (k, rk) => { rk = rk || k; const mu = REAL_STATS.mean[rk], sd = REAL_STATS.sd[rk], w = 2 * sd / Math.sqrt(nk(k)); return [mu - w, mu + w, mu]; };
  const real = (label, k, mul, d, rk) => { const v = m(k); if (v == null) return null; const [lo, hi, mu] = band(k, rk); return [label, v * mul, lo * mul, hi * mul, d, mu * mul, '']; };
  const r2 = (x, d) => Math.round(x * Math.pow(10, d)) / Math.pow(10, d);
  const checks = [
    real('Gol/maç', 'gpm', 1, 2), real('Ev sahibi galibiyeti %', 'home', 100, 0), real('Beraberlik %', 'draw', 100, 0), real('0-0 %', 'nil', 100, 1),
    real('Şut/maç', 'spm', 1, 1), real('İsabetli şut/maç', 'sot', 1, 1), real('Gol/şut %', 'conv', 100, 1), real('Korner/maç', 'cor', 1, 1),
    real('Sarı kart/maç', 'yel', 1, 2), real('Kırmızı kart/maç', 'red', 1, 2), real('Faul/maç', 'foul', 1, 1),
    real('Şampiyon puan/maç', 'champ', 1, 2), real('Puan dağılımı (SS/maç)', 'ptsd', 1, 3),
    rows.length > 1 ? real('Sıra kalıcılığı (önceki sezon ↔ bu sezon)', 'rhoPrev', 1, 2) : null,
    ['Güç sıralaması ↔ gerçek sıra (Spearman)', m('rho'), REAL_STATS.mean.rhoPrev, REAL_STATS.mean.rhoOdds, 2, null, 'gerçek: önceki sıra alt, bahis oranı üst sınır'],
    ['Uzaktan şut payı %', (shots.long || 0) / ts * 100, REAL_EXT.longSh[1] * 100, REAL_EXT.longSh[2] * 100, 0, REAL_EXT.longSh[0] * 100, 'Opta, Premier League'],
    ['Uzaktan gol payı %', (goals.long || 0) / tg * 100, REAL_EXT.longG[1] * 100, REAL_EXT.longG[2] * 100, 0, REAL_EXT.longG[0] * 100, 'Opta, Premier League'],
    ['VAR gol iptali / 100 maç', rows.reduce((a, r) => a + r.vars, 0) / matches * 100, REAL_EXT.varC[1], REAL_EXT.varC[2], 1, REAL_EXT.varC[0], 'ESPN, Premier League'],
    ['Hoca puanı ↔ beklenti üstü (r)', avg(r => r.coachCorr), 0, 0.35, 2, null, 'model içi (gerçek veri yok)'],
  ].filter(x => x && x[1] != null && isFinite(x[1])).map(([l, v, lo, hi, d, mu, src]) => ({ label: l, v: r2(v, d), lo: r2(lo, d), hi: r2(hi, d), real: mu == null ? null : r2(mu, d), src, ok: v >= lo && v <= hi }));
  const byLg = {}; for (const L of LEAGUES) { const xs = rows.map(r => r.lg[L.id]).filter(Boolean); if (!xs.length) continue; const a = k => xs.reduce((s, x) => s + (x[k] || 0), 0) / xs.length;
    byLg[L.id] = { name: L.name, sim: { gpm: r2(a('gpm'), 2), home: r2(a('home') * 100, 0), draw: r2(a('draw') * 100, 0), spm: r2(a('spm'), 1) }, real: { gpm: REAL_STATS.lg[L.id].gpm, home: r2(REAL_STATS.lg[L.id].home * 100, 0), draw: r2(REAL_STATS.lg[L.id].draw * 100, 0), spm: r2(REAL_STATS.lg[L.id].spm, 1) } }; }
  return { rows, checks, rho, inflation, shots, goals, byLg, secs: Math.round((Date.now() - B.t0) / 1000), opts: B.opts };
}
function balanceEnd() { const B = G._bal; const rep = balanceReport(B); const bk = B.backup; G._bal = null; if (bk) load(bk); return rep; }
function balanceRun(opts) { balanceStart(opts); let r; do { r = balanceStep(); } while (!r.done); return balanceEnd(); }

// ---------------------------------------------------------------- KAYIT
function serialize() {
  // oyuncu özelliklerini sıkıştır (nesne -> dizi)
  return JSON.stringify(G, function (k, v) {
    if (k === 'a' && v && typeof v === 'object' && !Array.isArray(v) && 'finishing' in v) return ALL_ATTRS.map(x => Math.round(v[x] * 10) / 10);
    return v;
  });
}
function load(json) {
  const g = typeof json === 'string' ? JSON.parse(json) : json;
  if (!g || g.version !== 1 || !g.leagues) throw new Error('Geçersiz kayıt');
  for (const id in g.players) { const p = g.players[id]; if (Array.isArray(p.a)) { const o = {}; ALL_ATTRS.forEach((x, i) => o[x] = p.a[i]); p.a = o; } }
  g.loans = g.loans || []; g.payables = g.payables || []; g.shortlist = g.shortlist || [];
  G = g; return G;
}

// ---------------------------------------------------------------- DIŞA AKTAR
Object.defineProperty(CM, 'G', { get: () => G });
// ---------------------------------------------------------------- PRATİK ARAÇLAR (not, ameliyat)
// ---------------------------------------------------------------- MOD PAKETİ (açık veri: JSON dışa/içe aktarım)
// Biçim: { meta, clubs:[{id,name,short,rep,colors,formation,transferBudget,wageBudget}], players:[{id,club_id,name:{first,last},nationality,age,position,
//   contract:{value,weekly_wage,end_year|years}, attrs:{<tüm özellikler 1-20>}, hidden:{pa,con}, note}] }. İçe aktarım mevcut dünyada id eşleştirerek günceller.
function exportPack(name) {
  const clubs = Object.values(G.teams).map(t => ({ id: t.id, league: (leagueOf(t.id) || {}).id, name: t.name, short: t.short, rep: t.rep, colors: t.colors, formation: t.formation, transferBudget: t.transferBudget, wageBudget: t.wageBudget }));
  const players = Object.values(G.players).filter(p => p.team).map(p => ({ id: p.id, club_id: p.team, name: { first: p.first, last: p.last }, nationality: p.nat, age: p.age, position: p.pos,
    contract: { value: p.value, weekly_wage: p.wage, years: p.contract }, attrs: Object.fromEntries(ALL_ATTRS.map(k => [k, Math.round(p.a[k])])), hidden: { pa: Math.round(p.pot), con: consOf(p) } }));
  return { meta: { pack_name: name || 'Dışa aktarım', version: '1.0', game: 'Champions Manager TR', season: G.season, exported_players: players.length }, clubs, players };
}
function applyPack(pack) {
  const rep = { clubs: 0, players: 0, skipped: 0, errors: [] }; if (!pack || typeof pack !== 'object') return { ok: false, msg: 'Geçersiz paket.', ...rep };
  const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : null;
  for (const c of pack.clubs || []) { const t = G.teams[c.id]; if (!t) { rep.skipped++; continue; }
    if (typeof c.name === 'string' && c.name.trim()) t.name = c.name.trim().slice(0, 40); if (typeof c.short === 'string' && c.short.trim()) t.short = c.short.trim().slice(0, 11);
    if (Array.isArray(c.colors) && c.colors.length === 2 && c.colors.every(x => /^#[0-9a-f]{6}$/i.test(x))) t.colors = c.colors;
    const r = num(c.rep, 1, 100); if (r != null) t.rep = r; const tb = num(c.transferBudget, 0, 5e9); if (tb != null) t.transferBudget = tb; const wb = num(c.wageBudget, 0, 5e8); if (wb != null) t.wageBudget = wb;
    if (FORMATIONS[c.formation]) t.formation = c.formation; rep.clubs++; }
  for (const e of pack.players || []) { const p = G.players[e.id]; if (!p) { rep.skipped++; continue; }
    if (e.name && typeof e.name.first === 'string') p.first = e.name.first.slice(0, 24); if (e.name && typeof e.name.last === 'string') p.last = e.name.last.slice(0, 24);
    const age = num(e.age, 15, 45); if (age != null) p.age = Math.round(age); if (typeof e.nationality === 'string') p.nat = e.nationality.slice(0, 4);
    if (e.position && POS.includes(e.position)) p.pos = e.position;
    for (const k in (e.attrs || {})) if (ALL_ATTRS.includes(k)) { const v = num(e.attrs[k], 1, 20); if (v != null) p.a[k] = Math.round(v); }
    if (e.hidden) { const pa = num(e.hidden.pa, 20, 100); if (pa != null) p.pot = Math.max(Math.round(pa), Math.round(ability(p))); const cn = num(e.hidden.con, 1, 20); if (cn != null) p.cons = Math.round(cn); }
    if (e.contract) { const v = num(e.contract.value, 0, 5e9), w = num(e.contract.weekly_wage, 0, 5e7), y = num(e.contract.years, 0, 6); if (v != null) p.value = v; if (w != null) p.wage = w; if (y != null) p.contract = Math.round(y); }
    if (e.club_id && G.teams[e.club_id] && e.club_id !== p.team) { const from = G.teams[p.team]; if (from) from.players = from.players.filter(x => x !== p.id); p.team = e.club_id; G.teams[e.club_id].players.push(p.id); rep.errors.push(pname(p) + ' kulüp değişti'); }
    rep.players++; }
  for (const id in G.teams) if (id !== G.userTeam) autoSelect(G.teams[id]);
  return { ok: true, msg: rep.clubs + ' kulüp, ' + rep.players + ' oyuncu güncellendi' + (rep.skipped ? ', ' + rep.skipped + ' kayıt eşleşmedi (atlandı)' : '') + '.', ...rep };
}
// Özellik maskeleme (Fog of War): kendi kulüp, kendi lig, kiralık ve takip listesindeki oyuncular tam görünür; diğerleri aralık olarak
function knowledge(p) {
  if (!p || !G.userTeam) return 2; if (p.team === G.userTeam || (p.loan && p.loan.from === G.userTeam)) return 2;
  const L = leagueOf(G.userTeam); if (L && p.team && L.teams.includes(p.team)) return 2;
  const r = (G.scouts || {})[p.id]; if (r && r.ready <= G.week) return r.lvl >= 2 ? 2 : 1.5; // 3-5 gün: dar aralık; 14 gün: kesin
  if ((G.shortlist || []).includes(p.id)) return 1.5; return 1;
}
// Gözlemci raporları: kısa gözlem (3–5 gün ≈ 1 hafta, aralık yarıya iner) ve tam rapor (14 gün ≈ 2 hafta, kesin değerler)
const SCOUT_LV = { 1: { name: 'Kısa gözlem (3–5 gün)', weeks: 1, cost: 20000 }, 2: { name: 'Tam rapor (14 gün)', weeks: 2, cost: 70000 } };
function scoutSlots() { return 1 + Math.floor(scoutSkill() / 6); }
function scoutInfo(p) { const r = (G.scouts || {})[p.id]; return r ? { lvl: r.lvl, ready: r.ready, left: Math.max(0, r.ready - G.week), done: r.ready <= G.week } : null; }
function orderScout(pid, lvl) {
  const p = G.players[pid], t = G.teams[G.userTeam], L = SCOUT_LV[lvl]; if (!p || !L) return { ok: false, msg: 'Geçersiz.' };
  if (knowledge(p) >= (lvl >= 2 ? 2 : 1.5)) return { ok: false, msg: 'Bu oyuncu için bu seviye bilgi zaten var.' };
  G.scouts = G.scouts || {}; const act = Object.values(G.scouts).filter(r => r.ready > G.week).length;
  if (act >= scoutSlots()) return { ok: false, msg: 'Gözlemci kapasitesi dolu (' + scoutSlots() + ' eşzamanlı rapor). Analist kalitesi kapasiteyi artırır.' };
  const cost = roundMoney(L.cost * (1 + (p.pos === 'GK' ? 0 : 0))); if (t.transferBudget < cost) return { ok: false, msg: 'Bütçe yetersiz.' };
  const wk = Math.max(1, L.weeks - (scoutSkill() >= 15 && lvl >= 2 ? 1 : 0)); t.transferBudget -= cost; G.scouts[pid] = { lvl, ready: G.week + wk, cost };
  return { ok: true, msg: pname(p) + ': ' + L.name + ' istendi (' + wk + ' hafta, ' + fmtMoney(cost) + ').' };
}
function scoutWeekly() { for (const id in (G.scouts || {})) { const r = G.scouts[id]; if (r.ready === G.week && G.players[id]) pushNews('Gözlem raporu hazır: ' + pname(G.players[id]) + ' (' + (r.lvl >= 2 ? 'tam rapor' : 'kısa gözlem') + ').'); if (r.ready < G.week - 30) delete G.scouts[id]; } }
// Aralık genişliği gözlemci becerisine (Analist) göre daralır: Δ = max(1, ⌊(24 − beceri)/4⌋); aralık oyuncu+özellik+beceriden türetilir, ekran yenilense de titremez
function scoutSkill() { const t = G.teams[G.userTeam]; return t ? staffR(t).n : 8; }
function maskRange(p, v, key) { v = Math.round(v); const sk = scoutSkill(); let w = Math.max(1, Math.floor((24 - sk) / 4)); if (knowledge(p) === 1.5) w = Math.max(1, Math.floor(w / 2)); let hs = (p.id * 2654435761 + sk * 97) >>> 0; for (const c of String(key || '')) hs = Math.imul(hs ^ c.charCodeAt(0), 16777619) >>> 0; const off = hs % (w + 1); const lo = clamp(v - off, 1, Math.max(1, 20 - w)); return [lo, Math.min(20, lo + w)]; }
function setNote(pid, txt) { const p = G.players[pid]; if (!p) return false; txt = String(txt || '').trim().slice(0, 240); if (txt) p.note = txt; else delete p.note; return true; }
// Ciddi sakatlık (≥8 hf): ameliyat süreyi kısaltır ama maliyetlidir ve küçük komplikasyon riski taşır
function surgeryInfo(p) {
  if (!p || p.team !== G.userTeam || p.inj < 8 || p.opDone) return null;
  const cost = roundMoney(Math.max(80000, valueOf(p) * 0.012)); const wk = Math.max(3, Math.round(p.inj * 0.6));
  return { cost, weeks: wk, risk: 0.12, can: G.teams[G.userTeam].transferBudget >= cost };
}
function surgery(pid) {
  const p = G.players[pid]; const i = surgeryInfo(p); if (!i) return { ok: false, msg: 'Ameliyat uygun değil.' };
  if (!i.can) return { ok: false, msg: 'Bütçe yetersiz.' };
  G.teams[G.userTeam].transferBudget -= i.cost; p.opDone = true; const before = p.inj;
  if (rnd() < i.risk) { p.inj = i.weeks + 3; const k = rnd() < 0.5 ? 'pace' : 'agility'; p.a[k] = Math.max(1, p.a[k] - 1); return { ok: true, bad: true, msg: pname(p) + ': komplikasyon çıktı; dönüş ' + p.inj + ' hafta, ' + (ATTR_TR[k] || k) + ' -1.' }; }
  p.inj = i.weeks; return { ok: true, msg: pname(p) + ' ameliyat edildi: ' + before + ' → ' + p.inj + ' hafta.' };
}
Object.assign(CM, { userAlerts, ackAlerts, vacation, SCOUT_LV, scoutSlots, scoutInfo, orderScout, AI_WOB_P, GRID, ROWP, rowProf, cellOf, gridMul,
  setState: g => { G = g; },
  INSTR, INSTR_KEYS, insOf, ROLES, rolesFor, roleOf, roleFit, roleFitLabel, teamRoles, setRole, setInstr, tacticProfile,
  POS, POS_TR, POS_GROUP, ATTRS, ATTR_TR, FORMATIONS, FORMATION_KEYS, MENTALITY, LEAGUES, NAT_TR, SEASON_WEEKS, PRESEASON, START_SEASON, nextWindowWeek, parseRoster,
  rnd, ri, newGame, setUserTeam, makeFixtures, sortedTable, leagueOf, userFixture, autoSelect, validateLineup,
  teamStrength, teamAvgAbility, posRating, slotRating, familiarity, ability, valueOf, avgRating, fmtMoney, pname, sname,
  Match, develop, prepareUserMatch, playWeek, applyMatch, windowOpen, windowName, askingPrice, bidForPlayer, contractDemand,
  balanceStart, balanceStep, balanceReport, balanceEnd, balanceRun, spearman, LONG, WINGS, CAL, REAL_STATS,
  STAFF_ALL, STAFF_EFFECT, staffR, staffWord, staffList, staffMarket, hireStaff, staffWageBill, MOVES, movesFor, moveMul, setMove, movesOf, teState, tacComplexity, tacEffect, teLabel, teProjected, teWeekly, adaptBonus, TOUCHES, applyTouch, liveAdvice, PHILO, philoOf, setPhilo, worldNews, newsOf, setFlow, storyWeekly, deadlineDay, agentWeekly, drawPending, drawDone, clubInfo, statLeaders, teamOfWeek, prosCons,
  offerContract, sellToOffer, staffOf, coachName, takeOverCoach, negKey, STAFF_ROLES, acceptSellerCounter, sellerCounter, processPendingSales, perfIndex, perfLabel, counterOffer, counterLeft, COUNTER_MAX, roundMoney, finBase, TICKET, FACILITY_MAX, facilitiesOf, ticketPrice, fansOf, attendanceRate, gateIncome, upkeepSeason, tvIncome, weeklyCashFlow, scoutReport, applyScoutPlan, MATCH_PLAN, matchPlanOf, setMatchPlan, mediaOf, pressConference, pressAnswer, postAnswer, mediaLabel, isDerby, DERBIES, EURO_WEEKS, EURO_DEF, setupEuro, euroWeekTies, euroGroupTable, euroStatus, euroUserTie, euroDone, playEuroWeek, trainFacilityCost, stadiumCost, upgradeFacility, trainFacEffect, setTicket, sponsorOffers, setupSponsor, chooseSponsor, boardRequest, confAdd, weeklyEconomy,
  willingToJoin, preEligible, settlePreContracts, aiPreContracts, swapWorth, PAY_PLANS, SELL_ON, normDeal, dealUpfront, dealWorth, payClause, naturalRole, interestOf, toggleShortlist, ROLE_ORDER,
  CLAUSE_MULT, normTerms, contractWorth, LOAN_SHARES, loanAsk, loanEval, loanIn, loanOut, returnLoan, exerciseOption, loanListToggle, settleLoans, weeklyTransfers, ceilMoney, settlePayables, weeksLeft, releasePlayer, releaseCost, endSeason, startNewSeason, jobOffers, seasonLabel,
  WOB, outPos, setWob, exportPack, applyPack, knowledge, maskRange, setCommentary, consOf, setNote, surgeryInfo, surgery, serialize, load, isKeyPlayer, wageBill, boardTarget, available, pushNews,
  board, BOARD_MAX_MISS, negInfo, weekTies, cupStatus,
  TRAINING, trainingOf, setTraining, squadRoles, ROLE_EXPECT, ptRatio, moraleLabel, talkTo, teamHarmony, MID_SEASON_DEV, BUDGET_RATE, budgetTransfer, academyOf, academyCost, upgradeAcademy, academyOutlook, ACADEMY_MAX,
});
if (typeof module !== 'undefined' && module.exports) module.exports = CM; else root.CM = CM;
})(typeof window !== 'undefined' ? window : globalThis);
