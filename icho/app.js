// IChO o'rganish va mock sahifasi (Spektr). Build talab qilmaydi: ma'lumot data/<kod>.json dan, holat brauzer xotirasida.
// Yo'llar: #/ — bosh sahifa · #o/26n/3 — o'rganish (3-masala) · #m/26n — mock · #t — takrorlash.
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const ILOVA = document.getElementById('ilova');
const TUR_NOMI = { nazariy: 'Nazariy tur', amaliy: 'Amaliy tur' };
const TAKROR = [1, 3, 7, 21]; // kunlar
const KUN = 864e5;
const KUNLIK_TAKROR = 10;
const MOCK_DAQ = 300;
const OQISH_DAQ = 15;

// ── Saqlash ──
const XOTIRA = 'icho.v1';
let X = (() => { try { return JSON.parse(localStorage.getItem(XOTIRA)) || {}; } catch { return {}; } })();
X.p = X.p || {}; X.m = X.m || {}; X.sessiya = { yechimKetma: 0 };
function saqla() { try { const { sessiya, ...q } = X; localStorage.setItem(XOTIRA, JSON.stringify(q)); } catch { /* xotira yopiq */ } }
const P = (kod) => (X.p[kod] = X.p[kod] || { u: 0, i: 0, j: {}, n: {} });

// ── Ma'lumot ──
const KESH = {};
async function yukla(kod) {
  if (!KESH[kod]) KESH[kod] = fetch(`data/${kod}.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return KESH[kod];
}
let INDEKS = null;
async function indeks() { if (!INDEKS) INDEKS = await fetch('data/index.json', { cache: 'no-cache' }).then((r) => r.json()); return INDEKS; }
function punktlar(d) { return d.masalalar.flatMap((m) => m.punktlar.map((p) => ({ ...p, masala: m }))); }
function topPunkt(d, kod) { for (const m of d.masalalar) for (const p of m.punktlar) if (p.kod === kod) return { p, m }; return null; }
const jamiUlush = (d) => d.masalalar.reduce((s, m) => s + (m.ulush || 0), 0) || 60;
function kutilganDaq(d, m, p) { return MOCK_DAQ * ((m.ulush || 0) / jamiUlush(d)) * (p.ball / (m.jami_ball || 1)); }

// ── Yordamchilar ──
const birlikHtml = (b) => esc(b).replace(/\^\(?([−-]?\d+)\)?/g, (_, d) => `<sup>${d.replace('-', '−')}</sup>`);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const yaxlit = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const sonUz = (x) => String(yaxlit(x, 1)).replace('.', ',');
function daqiqa(ms) { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60; return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; }

const USTKI = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
/** O'quvchi yozgan sonni o'qiydi: 1.2e-3, 1,2·10^-3, 1.2×10⁻³, −5 */
function sonOqi(s) {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]/g, (c) => USTKI[c]).replace(/[−–]/g, '-').replace(/\s+/g, '').replace(',', '.');
  t = t.replace(/[×xX*·]/g, 'x');
  let m = t.match(/^([+-]?\d*\.?\d+)(?:x10\^?\(?([+-]?\d+)\)?)?$/);
  if (m) return Number(m[1]) * (m[2] ? 10 ** Number(m[2]) : 1);
  m = t.match(/^([+-]?\d*\.?\d+)e([+-]?\d+)$/i);
  if (m) return Number(m[1]) * 10 ** Number(m[2]);
  m = t.match(/^10\^?([+-]?\d+)$/);
  if (m) return 10 ** Number(m[1]);
  return NaN;
}
/** Chegara (%): rasmiy javob oxirgi raqamining yarmi (nisbiy) + 1%, kamida 2%, ko'pi 10%. */
function chegara(f) {
  if (f.chegara_foiz) return f.chegara_foiz;
  const v = Number(f.qiymat); if (!v) return 2;
  const s = String(Math.abs(v)).toLowerCase();
  let man = s, eks = 0;
  if (s.includes('e')) [man, eks] = [s.split('e')[0], Number(s.split('e')[1])];
  const kasr = (man.split('.')[1] || '').length;
  const birlik = 10 ** (eks - kasr);
  return Math.min(10, Math.max(2, (0.5 * birlik / Math.abs(v)) * 100 + 1));
}
const yaqin = (x, v, tol) => v !== 0 && Math.abs(x / v - 1) * 100 <= tol;

/** Son maydon tashxisi: {ok, xabar} */
function sonTashxis(x, f, tipik) {
  const v = Number(f.qiymat), tol = chegara(f);
  if (yaqin(x, v, tol)) return { ok: true };
  for (const t of tipik.filter((t) => t.maydon === f.id)) if (yaqin(x, Number(t.qiymat), tol)) return { ok: false, xabar: t.izoh, tipik: true };
  if (yaqin(-x, v, tol)) return { ok: false, xabar: '<p>Ishorani tekshiring (masalan, ΔG, ΔH yoki E° ishorasi).</p>' };
  for (const k of [2, 3, 4, 1 / 2, 1 / 3, 1 / 4]) if (yaqin(x, v * k, tol)) return { ok: false, xabar: '<p>Stexiometrik koeffitsientni tekshiring: javob to\'g\'ri tartibda, lekin biror koeffitsient hisobga olinmagan ko\'rinadi.</p>' };
  const lg = Math.log10(Math.abs(x / v));
  if (Number.isFinite(lg) && Math.abs(lg - Math.round(lg)) < 0.01 && Math.round(lg) !== 0) return { ok: false, xabar: '<p>Birliklarni tekshiring: javob o\'nning darajasiga farq qiladi (mmol va mol, kJ va J, nm va m).</p>' };
  if (Math.abs(x / v - 1) * 100 <= tol * 3) return { ok: false, xabar: '<p>Deyarli to\'g\'ri. Oraliq natijalarni erta yaxlitlamang.</p>' };
  return { ok: false, xabar: '' };
}

const avtoMi = (f) => f.tur === 'son' || f.tur === 'tanlov';
function tanlovTogri(f, qiymat) { const a = new Set(qiymat || []), b = new Set((f.togri || []).map(String)); return a.size === b.size && [...a].every((x) => b.has(x)); }

// ── Holat va takrorlash ──
function holatYoz(s, tur) {
  s.s = tur; s.t = Date.now();
  if (tur === 'm1') { s.k = null; s.b = 4; } else {
    const kun = { m: 7, i: 3, y: 1, mock: 1 }[tur] || 1;
    s.b = { m: 2, i: 1, y: 0, mock: 0 }[tur] ?? 0; s.k = Date.now() + kun * KUN;
  }
  if (tur === 'y') X.sessiya.yechimKetma++; else X.sessiya.yechimKetma = 0;
}
const HOLAT = { m1: ['Mustaqil', 'y'], m: ['Mustaqil', 'y'], i: ['Ishora bilan', 's'], y: ['Yechimdan keyin', 'o'], mock: ['Mockda xato', 'q'], ozl: ["O'zlashtirildi", 'y'] };
function holatBelgi(s) {
  if (s.s && HOLAT[s.s]) { const [n, c] = HOLAT[s.s]; return `<span class="holat holat--${c}">${n}</span>`; }
  if (s.u) return `<span class="holat holat--q">Urinish: ${s.u}</span>`;
  return '';
}

// ── Claude'ga savol (o'quvchining o'z Claude hisobida, prompt yozilgan holda) ──
function claudeHavola(p, s) {
  const jav = (p.maydonlar || []).map((f) => {
    const v = s.j[f.id];
    const t = f.tur === 'tanlov' ? (v || []).join(', ') : v;
    return `${f.nomi || f.id}: ${t ? t : '(yozmadim)'}${f.birlik ? ' ' + f.birlik : ''}`;
  }).join('; ');
  const holat = s.s ? HOLAT[s.s][0] : s.u ? `${s.u} marta urindim` : 'hali urinmadim';
  const q = `IChO ${p.kod} punktini tushunmadim (o'zbekcha tarjima).\n\nShart: ${p.shart_md}\n\nMening javobim: ${jav}\nHolat: ${holat}\nRasmiy javob: ${p.javob_md}\n${s.x ? `Mening xulosam: ${s.x}\n` : ''}\nIltimos, o'zbek tilida bitta javobda tushuntir: 1) xato qayerda; 2) tushunchaning chizmasi yoki sxemasi; 3) qadamba-qadam yechim mening sonlarim bilan; 4) bitta qisqa nazorat savoli.`;
  return 'https://claude.ai/new?q=' + encodeURIComponent(q.slice(0, 6000));
}

// ── Panel ──
function panel(faol, qoshimcha = '') {
  return `<header class="panel"><div class="panel__ichki">
    <a class="panel__nom" href="#/">IChO <span>· UZ</span></a><span class="panel__bosh"></span>
    <a class="havola ${faol === 'bosh' ? 'faol' : ''}" href="#/">Bosh sahifa</a>
    <a class="havola ${faol === 't' ? 'faol' : ''}" href="#t">Takrorlash${takrorSoni() ? ` (${takrorSoni()})` : ''}</a>
    <a class="havola" href="../">Spektr</a>${qoshimcha}</div></header>`;
}
function takrorNavbat() {
  const now = Date.now();
  return Object.entries(X.p).filter(([, s]) => s.k && s.k <= now).sort((a, b) => (a[1].k - b[1].k)).map(([k]) => k);
}
const takrorSoni = () => Math.min(KUNLIK_TAKROR, takrorNavbat().length);

// ── Bosh sahifa ──
async function bosh() {
  const ind = await indeks();
  const kartalar = ind.map((y) => {
    const hamma = (y.punktlar || []).map((p) => p[0]);
    const yechilgan = hamma.filter((k) => X.p[k]?.s).length;
    const mustaqil = hamma.filter((k) => ['m', 'm1', 'ozl'].includes(X.p[k]?.s)).length;
    const mk = X.m[y.kod];
    const mockHolat = mk ? (mk.tugadi ? `Mock topshirilgan: ${mk.natija != null ? sonUz(mk.natija) + '%' : 'baholanmoqda'}` : 'Mock davom etmoqda') : '';
    return `<div class="karta yil"><div><h2>IChO ${y.yil} · ${TUR_NOMI[y.tur]}</h2>
      <div class="statlar"><span>${y.masala} masala · ${y.punkt} punkt</span><span>Yechilgan: ${yechilgan}/${y.punkt}</span><span>Mustaqil: ${mustaqil}</span>${mockHolat ? `<span>${mockHolat}</span>` : ''}</div></div>
      <div class="qator"><a class="btn" href="#o/${y.kod}/1">O'rganish</a><a class="btn btn--ikk" href="#m/${y.kod}">Mock · 5 soat</a></div></div>`;
  }).join('');
  // Mavzu xaritasi
  const teglar = {};
  ind.forEach((y) => (y.punktlar || []).forEach(([kod, tt]) => (tt || []).forEach((t) => { (teglar[t] = teglar[t] || []).push(kod); })));
  const xarita = Object.entries(teglar).sort().map(([t, kodlar]) => {
    const urinilgan = kodlar.map((k) => X.p[k]).filter((s) => s && s.s).sort((a, b) => b.t - a.t).slice(0, 10);
    if (urinilgan.length < 5) return `<div class="teg teg--k"><b>${esc(t)}</b>${urinilgan.length}/${kodlar.length} punkt</div>`;
    const ul = urinilgan.filter((s) => ['m', 'm1', 'ozl'].includes(s.s)).length / urinilgan.length;
    const c = ul >= 0.7 ? 'y' : ul >= 0.4 ? 's' : 'q';
    return `<div class="teg teg--${c}"><b>${esc(t)}</b>${Math.round(ul * 100)}% mustaqil</div>`;
  }).join('');
  ILOVA.innerHTML = panel('bosh') + `<main>
    <h1>IChO masalalari o'zbek tilida</h1>
    <p class="osti">O'rganish rejimida har punktdan keyin javob tekshiriladi va kerak bo'lsa ishora beriladi. Mock rejimi haqiqiy imtihon kabi: 5 soat, tekshiruv faqat oxirida.</p>
    ${takrorSoni() ? `<div class="karta xabar--i"><b>Bugun takrorlash uchun ${takrorSoni()} ta punkt bor.</b> <a href="#t">Takrorlashni boshlash →</a></div>` : ''}
    <div class="yillar">${kartalar}</div>
    <h2 style="margin-top:24px">Mavzu xaritasi</h2>
    <p class="osti">Har mavzudagi oxirgi 10 ta punktdan mustaqil yechilganlari ulushi. 5 tadan kam punkt yechilgan mavzu kulrang.</p>
    <div class="xarita">${xarita || '<p class="osti">Hali punkt yechilmagan.</p>'}</div>
  </main>`;
}

// ── Maydon kiritish (o'rganish va mock uchun umumiy) ──
function maydonHtml(p, f, qiymat, rejim, natija) {
  const nom = f.nomi_html || esc(f.nomi || '');
  const id = `${p.kod}__${f.id}`;
  let ichi = '';
  if (f.tur === 'son') {
    const cls = natija === true ? 'togri' : natija === false ? 'xato' : '';
    ichi = `<div class="kirit"><input type="text" inputmode="decimal" autocomplete="off" data-maydon="${esc(id)}" value="${esc(qiymat ?? '')}" class="${cls}" placeholder="masalan 1.2e-3" ${rejim === 'qulf' ? 'disabled' : ''}>${f.birlik ? `<span class="birlik">${birlikHtml(f.birlik)}</span>` : ''}</div>`;
  } else if (f.tur === 'tanlov') {
    const tanlangan = new Set(qiymat || []);
    ichi = `<div class="variantlar">${(f.variantlar || []).map((v, i) => `<button type="button" class="variant ${tanlangan.has(String(v)) ? 'tanlangan' : ''} ${natija != null && rejim !== 'mock' && (f.togri || []).map(String).includes(String(v)) && natija === true ? 'togri-belgi' : ''}" data-variant="${esc(id)}" data-qiymat="${esc(v)}" data-kop="${f.kop ? 1 : 0}" ${rejim === 'qulf' ? 'disabled' : ''}>${(f.variantlar_html || [])[i] || esc(v)}</button>`).join('')}</div>${f.kop ? '<span class="izoh-mayda">Bir nechta variant tanlash mumkin.</span>' : ''}`;
  } else {
    ichi = `<textarea data-maydon="${esc(id)}" placeholder="Javobingizni shu yerga yozing yoki daftarda yeching" ${rejim === 'qulf' ? 'disabled' : ''}>${esc(qiymat ?? '')}</textarea>`;
  }
  return `<div class="maydon"><div class="maydon__nom">${nom}${f.tur === 'matn' ? ' <span class="izoh-mayda">· rasmiy javob bilan o\'zingiz solishtirasiz</span>' : ''} <span class="izoh-mayda">· ${sonUz(f.ball)} ball</span></div>${ichi}</div>`;
}

// ── O'rganish rejimi ──
let JORIY = null; // {d, kod, m}
async function organish(kod, n, fokus) {
  const d = await yukla(kod);
  const m = d.masalalar.find((x) => x.n === Number(n)) || d.masalalar[0];
  JORIY = { d, kod, m };
  const nav = d.masalalar.map((x) => {
    const tayyor = x.punktlar.every((p) => X.p[p.kod]?.s);
    return `<a href="#o/${kod}/${x.n}" class="${x.n === m.n ? 'faol' : ''}">${x.n}<span class="nuqta ${tayyor ? 'tayyor' : ''}"></span></a>`;
  }).join('');
  ILOVA.innerHTML = panel('o') + `<main>
    <div class="osti" style="margin:0"><a href="#/">← Bosh sahifa</a> · IChO ${d.yil} · ${TUR_NOMI[d.tur]} · O'rganish</div>
    <h1>${m.n}-masala. ${esc(m.nom)}</h1>
    <p class="osti">${sonUz(m.jami_ball)} ball · imtihonning ${sonUz(m.ulush)}% i · imtihonda taxminan ${Math.round(MOCK_DAQ * m.ulush / jamiUlush(d))} daqiqa · kod <b>${m.kod}</b></p>
    <nav class="masalalar" aria-label="Masalalar">${nav}</nav>
    ${d.malumot ? `<details class="karta batafsil"><summary>Doimiylar, tenglamalar va davriy jadval</summary><div class="matn">${d.malumot}</div></details>` : ''}
    <div id="banner"></div>
    ${d.manba ? `<div class="xabar xabar--i matn">${d.manba}</div>` : ''}
    <section class="karta matn">${m.kirish}</section>
    ${m.punktlar.map((p) => `<article class="karta punkt" id="p-${p.kod}" data-punkt="${p.kod}"></article>`).join('')}
    <div class="qator" style="justify-content:space-between">
      ${m.n > 1 ? `<a class="btn btn--ikk" href="#o/${kod}/${m.n - 1}">← ${m.n - 1}-masala</a>` : '<span></span>'}
      ${m.n < d.masalalar.length ? `<a class="btn" href="#o/${kod}/${m.n + 1}">${m.n + 1}-masala →</a>` : '<a class="btn" href="#/">Bosh sahifa</a>'}
    </div></main>`;
  m.punktlar.forEach((p) => punktChiz(p));
  banner();
  NUDGE.boshlandi = Date.now(); NUDGE.korsatildi = new Set();
  if (fokus) setTimeout(() => document.getElementById('p-' + fokus)?.scrollIntoView({ block: 'start' }), 50); else scrollTo(0, 0);
}

function banner() {
  const b = $('#banner'); if (!b) return;
  b.innerHTML = X.sessiya.yechimKetma >= 3 && !X.sessiya.bannerYopildi ? `<div class="karta xabar--o banner"><b>To'xtab olaylik.</b> Ketma-ket uchta punktda yechimni ko'rdingiz. 10 daqiqa tanaffus qiling, oldingi masalaga qayting yoki shu mavzuni qisqa takrorlang. <button class="btn btn--kichik btn--ikk" data-amal="banner-yop">Davom etaman</button></div>` : '';
}

// Punktdan oldingi shart matni (yangi ma'lumotlar) kartochka ichida, savol tepasida ko'rsatiladi.
function kontekstHtml(p) {
  return p.kontekst ? `<div class="kontekst matn"><span class="kontekst__sar">Shart</span>${p.kontekst}</div>` : '';
}

function punktChiz(p) {
  const el = document.getElementById('p-' + p.kod); if (!el) return;
  const s = P(p.kod);
  const { d, m } = JORIY;
  const avto = p.maydonlar.filter(avtoMi), matnli = p.maydonlar.some((f) => f.tur === 'matn');
  const tugadi = !!s.s && s.s !== 'mock';
  const yechimOchiq = s.y || (tugadi && s.s !== 'mock');
  el.className = 'karta punkt ' + (s.s === 'y' ? 'punkt--yechim' : tugadi ? 'punkt--togri' : s.u ? 'punkt--xato' : '');
  const fokusSet = s.fx || {};
  const ishoralar = p.ishora.slice(0, s.i);
  const xabarlar = (s.xabar || []).filter(Boolean);
  const ozbahoKerak = s.oz === 'kutish';
  el.innerHTML = `
    <div class="punkt__bosh"><span class="kod">${p.kod}</span><span class="belgi">${sonUz(p.ball)} ball · ~${Math.max(1, Math.round(kutilganDaq(d, m, p)))} daq${p.asl_bet?.masala ? ` · asl manba ${p.asl_bet.masala}-bet` : ''}</span>${holatBelgi(s)}</div>
    ${kontekstHtml(p)}<div class="matn">${p.shart}</div>
    <div class="maydonlar">${p.maydonlar.map((f) => maydonHtml(p, f, s.j[f.id], tugadi ? 'qulf' : '', s.n[f.id])).join('')}</div>
    <div data-format class="format-xato"></div>
    ${xabarlar.map((x) => `<div class="xabar xabar--q matn">${x}</div>`).join('')}
    ${ishoralar.map((h, k) => `<div class="xabar xabar--i matn"><b class="sar">${k + 1}-ishora</b>${h}</div>`).join('')}
    ${s.nudge && !s.u ? `<div class="xabar xabar--i">Ancha vaqt o'tdi. Ishora kerakmi? <button class="btn btn--kichik btn--yumshoq" data-amal="bilmayman" data-kod="${p.kod}">1-ishorani ko'rsat</button></div>` : ''}
    ${s.s && s.s !== 'y' && s.s !== 'mock' ? `<div class="xabar xabar--y"><b>To'g'ri!</b>${s.s === 'i' ? ' Ishora yordamida yechildi; punkt 3 kundan keyin takrorlashga chiqadi.' : ''}</div>` : ''}
    ${!tugadi && s.u >= 3 && !s.y ? `<div class="xabar xabar--o">Uchta urinish bo'ldi. Yechimni ko'rib, keyin punktni takrorlashda qayta yechishingiz mumkin.</div>` : ''}
    ${ozbahoKerak ? ozbahoHtml(p) : ''}
    <div class="qator" style="margin-top:10px">
      ${!tugadi && !ozbahoKerak ? `<button class="btn" data-amal="tekshir" data-kod="${p.kod}">${avto.length ? 'Tekshirish' : 'Rasmiy javob bilan solishtirish'}</button>
        <button class="btn btn--ikk" data-amal="bilmayman" data-kod="${p.kod}">Bilmayman</button>
        ${s.i < p.ishora.length && s.u ? `<button class="btn btn--yumshoq" data-amal="ishora" data-kod="${p.kod}">Yana ishora</button>` : ''}
        ${s.u >= 1 && !s.y ? `<button class="btn ${s.u >= 3 ? '' : 'btn--ikk'}" data-amal="yechim" data-kod="${p.kod}">Yechimni ko'rsat</button>` : ''}` : ''}
    </div>
    ${yechimOchiq && !ozbahoKerak ? yechimHtml(p, s, matnli) : ''}`;
  void fokusSet;
}

function ozbahoHtml(p) {
  return `<div class="yechim"><h3>Rasmiy javob</h3>
    <div class="matn">${p.javob}</div>
    ${p.maydonlar.filter((f) => f.tur === 'matn' && f.kutilgan).map((f) => `<div class="matn"><b>${f.nomi_html || ''}:</b> ${f.kutilgan}</div>`).join('')}
    ${zanjirHtml(p)}
    ${rubrikaHtml(p)}
    <p><b>Javobingiz rasmiy javobga qanchalik mos?</b></p>
    <div class="qator"><button class="btn" data-amal="oz" data-v="t" data-kod="${p.kod}">To'liq mos</button><button class="btn btn--ikk" data-amal="oz" data-v="q" data-kod="${p.kod}">Qisman</button><button class="btn btn--ikk" data-amal="oz" data-v="x" data-kod="${p.kod}">Mos emas</button></div></div>`;
}
function zanjirHtml(p) {
  const z = p.zanjir;
  if (!z || !z.qadamlar || !z.qadamlar.length) return '';
  return `<details class="batafsil zanjir" open><summary>Fikrlash zanjiri \u2014 bunga qanday yetib kelinadi</summary>
    <ol class="zanjir-q">${z.qadamlar.map((q) => `<li class="matn">${q}</li>`).join('')}</ol>
    ${z.tekshiruv ? `<div class="xabar xabar--i matn"><b class="sar">Tekshiruv</b>${z.tekshiruv}</div>` : ''}</details>`;
}
function rubrikaHtml(p) {
  if (!p.rubrika?.length) return '';
  return `<details class="batafsil"><summary>Baholash sxemasi${p.rubrika_taklif ? ' <span class="taklif">(rasmiy emas, taklif)</span>' : ''}</summary><ul class="rubrika">${p.rubrika.map((r) => `<li><span class="ball">+${sonUz(r.ball)}</span> <span class="matn">${r.matn}</span></li>`).join('')}</ul></details>`;
}
function yechimHtml(p, s, matnli) {
  return `<div class="yechim">
    <h3>Rasmiy javob</h3><div class="matn">${p.javob}</div>
    ${matnli ? p.maydonlar.filter((f) => f.tur === 'matn' && f.kutilgan).map((f) => `<div class="matn"><b>${f.nomi_html || ''}:</b> ${f.kutilgan}</div>`).join('') : ''}
    ${zanjirHtml(p)}
    <details class="batafsil" ${s.s === 'y' ? 'open' : ''}><summary>Shu punktning to'liq yechimi</summary><div class="matn">${p.yechim || '<p>Yechim matni yo\'q.</p>'}</div>${p.asl_bet?.yechim ? `<p class="izoh-mayda">Asl yechim: ${p.asl_bet.yechim}-bet</p>` : ''}</details>
    ${rubrikaHtml(p)}
    <div class="kirit" style="margin-top:8px"><input type="text" style="flex:1;min-width:200px" data-xulosa="${p.kod}" value="${esc(s.x || '')}" placeholder="Bir qator xulosa (ixtiyoriy): asosiy g'oya nima edi?"></div>
    <div class="qator" style="margin-top:10px"><a class="btn btn--claude" target="_blank" rel="noopener" href="${esc(claudeHavola(p, s))}">Hali tushunmadim — Claude'dan so'rash</a></div>
    <p class="izoh-mayda">Claude'da yangi chat ochiladi, savol yozib qo'yilgan bo'ladi: yuborish tugmasini bosing.</p>
  </div>`;
}

function maydonlarniOqi(p, ildiz) {
  const j = {};
  for (const f of p.maydonlar) {
    const id = `${p.kod}__${f.id}`;
    if (f.tur === 'tanlov') j[f.id] = [...ildiz.querySelectorAll(`[data-variant="${CSS.escape(id)}"].tanlangan`)].map((b) => b.dataset.qiymat);
    else j[f.id] = ildiz.querySelector(`[data-maydon="${CSS.escape(id)}"]`)?.value ?? '';
  }
  return j;
}

function tekshir(kod) {
  const { p } = topPunkt(JORIY.d, kod);
  const el = document.getElementById('p-' + kod), s = P(kod);
  s.j = maydonlarniOqi(p, el);
  // Format tekshiruvi — urinish sanalmaydi
  const fx = [];
  for (const f of p.maydonlar) {
    if (f.tur === 'son') { const v = s.j[f.id]; if (!String(v).trim()) fx.push(`«${f.nomi}» uchun son kiriting.`); else if (Number.isNaN(sonOqi(v))) fx.push(`«${f.nomi}»: son o'qilmadi. 1.2e-3 yoki 1.2·10^-3 ko'rinishida yozing.`); }
    if (f.tur === 'tanlov' && !(s.j[f.id] || []).length) fx.push(`«${f.nomi}» uchun variantni tanlang.`);
  }
  if (fx.length) { $('[data-format]', el).innerHTML = fx.map(esc).join('<br>'); saqla(); return; }
  const avto = p.maydonlar.filter(avtoMi);
  s.xabar = []; let hammasi = true;
  for (const f of avto) {
    if (f.tur === 'son') { const t = sonTashxis(sonOqi(s.j[f.id]), f, p.tipik || []); s.n[f.id] = t.ok; if (!t.ok) { hammasi = false; if (t.xabar) s.xabar.push(`<b>${esc(f.nomi)}:</b> ${t.xabar.replace(/^<p>/, '').replace(/<\/p>$/, '')}`); } }
    else { const ok = tanlovTogri(f, s.j[f.id]); s.n[f.id] = ok; if (!ok) hammasi = false; }
  }
  s.u++;
  if (!hammasi) {
    const togriSoni = avto.filter((f) => s.n[f.id]).length;
    s.xabar.unshift(togriSoni ? `<b>Qisman to'g'ri:</b> ${togriSoni}/${avto.length} ta maydon to'g'ri, noto'g'rilari qizil bilan belgilangan.` : '<b>Noto\'g\'ri.</b>');
    s.i = Math.max(s.i, Math.min(s.u, p.ishora.length));
    // Tipik xato topilsa, uning izohi eng aniq yordam — ishora o'rniga ham yetadi
  } else if (p.maydonlar.some((f) => f.tur === 'matn')) {
    s.oz = 'kutish'; s.y = true;
  } else {
    holatYoz(s, s.i ? 'i' : s.u === 1 ? 'm1' : 'm'); s.y = true;
  }
  saqla(); punktChiz(p); banner();
}

function hodisalar() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-amal],[data-variant]'); if (!b) return;
    if (b.dataset.variant) {
      const kop = b.dataset.kop === '1';
      if (!kop) b.parentElement.querySelectorAll('.variant').forEach((x) => x !== b && x.classList.remove('tanlangan'));
      b.classList.toggle('tanlangan');
      if (MOCK_HOLAT) mockSaqla();
      return;
    }
    const amal = b.dataset.amal, kod = b.dataset.kod;
    if (amal === 'banner-yop') { X.sessiya.bannerYopildi = true; banner(); return; }
    if (amal?.startsWith('mock-')) return mockAmal(amal, b);
    if (amal === 'takror') return takrorJavob(b);
    if (!JORIY || !kod) return;
    const { p } = topPunkt(JORIY.d, kod), s = P(kod);
    if (amal === 'tekshir') return tekshir(kod);
    if (amal === 'bilmayman') { s.j = maydonlarniOqi(p, document.getElementById('p-' + kod)); s.u++; s.i = Math.max(s.i, Math.min(1, p.ishora.length)); s.nudge = false; s.xabar = []; }
    if (amal === 'ishora') s.i = Math.min(p.ishora.length, s.i + 1);
    if (amal === 'yechim') { s.j = maydonlarniOqi(p, document.getElementById('p-' + kod)); s.y = true; holatYoz(s, 'y'); s.oz = null; }
    if (amal === 'oz') { const v = b.dataset.v; s.oz = v; holatYoz(s, v === 't' ? (s.i ? 'i' : s.u === 1 ? 'm1' : 'm') : v === 'q' ? 'i' : 'y'); }
    saqla(); punktChiz(p); banner();
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.xulosa) { P(t.dataset.xulosa).x = t.value.slice(0, 300); saqla(); }
    if (MOCK_HOLAT && t.dataset.maydon) mockSaqla();
  });
  document.addEventListener('input', (e) => { if (MOCK_HOLAT && e.target.dataset.maydon) mockSaqla(); });
}

// Uzoq vaqt javobsiz turgan punktga bitta yumshoq taklif (2 × kutilgan vaqt)
const NUDGE = { boshlandi: 0, korsatildi: new Set() };
setInterval(() => {
  if (!JORIY || MOCK_HOLAT) return;
  const { d, m } = JORIY;
  for (const p of m.punktlar) {
    const s = X.p[p.kod];
    if ((s && (s.u || s.s)) || NUDGE.korsatildi.has(p.kod)) continue;
    const el = document.getElementById('p-' + p.kod); if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top > innerHeight || r.bottom < 0) continue;
    if (Date.now() - NUDGE.boshlandi > 2 * kutilganDaq(d, m, p) * 60e3) { NUDGE.korsatildi.add(p.kod); P(p.kod).nudge = true; punktChiz(p); }
    break;
  }
}, 30e3);

// ── Takrorlash ──
async function takrorlash() {
  const navbat = takrorNavbat().slice(0, KUNLIK_TAKROR);
  const kartalar = [];
  for (const kod of navbat) {
    const yk = kod.match(/^(\d\d[a-z]+)/)[1];
    let d; try { d = await yukla(yk); } catch { continue; }
    const t = topPunkt(d, kod); if (!t) continue;
    const kq = t.p.kalit_qadam;
    kartalar.push(`<div class="karta" data-tkod="${kod}"><div class="punkt__bosh"><span class="kod">${kod}</span><span class="belgi">${esc(t.m.nom)}</span>${holatBelgi(X.p[kod])}</div>
      ${kq ? `<div class="matn">${kq.savol}</div><div class="variantlar" style="flex-direction:column;align-items:stretch">${kq.variantlar.map((v, i) => `<button class="variant matn" style="text-align:left" data-amal="takror" data-kod="${kod}" data-i="${i}" data-togri="${kq.togri}">${v}</button>`).join('')}</div>`
        : `<p>Bu punktni qayta yechib ko'ring.</p>`}
      <div data-natija></div><p style="margin:8px 0 0"><a href="#o/${yk}/${t.m.n}/${kod}">Punktni to'liq ochish →</a></p></div>`);
  }
  ILOVA.innerHTML = panel('t') + `<main><h1>Takrorlash</h1>
    <p class="osti">Avval xato qilingan yoki ishora bilan yechilgan punktlar 1, 3, 7 va 21 kundan keyin qaytadi. Kuniga ko'pi bilan ${KUNLIK_TAKROR} ta. Raqam emas, yechim yo'li so'raladi.</p>
    ${kartalar.join('') || '<div class="karta">Bugun takrorlash uchun punkt yo\'q. Yangi punktlarni o\'rganishda davom eting.</div>'}</main>`;
}
function takrorJavob(b) {
  const kod = b.dataset.kod, ok = Number(b.dataset.i) === Number(b.dataset.togri), s = P(kod);
  const karta = b.closest('[data-tkod]');
  karta.querySelectorAll('[data-amal="takror"]').forEach((x) => { x.disabled = true; if (Number(x.dataset.i) === Number(x.dataset.togri)) x.classList.add('togri-belgi'); });
  b.classList.add('tanlangan');
  if (ok) { s.b = (s.b || 0) + 1; if (s.b >= TAKROR.length) { s.k = null; s.s = 'ozl'; } else s.k = Date.now() + TAKROR[s.b] * KUN; }
  else { s.b = 0; s.k = Date.now() + KUN; }
  saqla();
  $('[data-natija]', karta).innerHTML = ok ? `<div class="xabar xabar--y">To'g'ri. ${s.s === 'ozl' ? "Punkt o'zlashtirildi." : `Keyingi takrorlash ${TAKROR[s.b]} kundan keyin.`}</div>` : `<div class="xabar xabar--q">Noto'g'ri. Punktni to'liq ochib qayta yeching; u ertaga yana chiqadi.</div>`;
}

// ── Mock ──
let MOCK_HOLAT = null; // {kod, d}
let TAYMER = null;
function mockSaqla() {
  if (!MOCK_HOLAT) return;
  const mk = X.m[MOCK_HOLAT.kod]; if (!mk || mk.tugadi) return;
  const ild = $('main'); if (!ild) return;
  for (const p of punktlar(MOCK_HOLAT.d)) if (ild.querySelector(`[data-mp="${CSS.escape(p.kod)}"]`)) mk.j[p.kod] = maydonlarniOqi(p, ild);
  saqla();
}
async function mock(kod, n) {
  const d = await yukla(kod);
  MOCK_HOLAT = { kod, d };
  clearInterval(TAYMER);
  const mk = X.m[kod];
  if (!mk) return mockBoshlash(d);
  if (!mk.tugadi && Date.now() >= mk.tugash) { mk.tugadi = mk.tugash; saqla(); }
  if (!mk.tugadi) return mockImtihon(d, mk, Number(n) || 1);
  if (mk.natija == null) return mockOzbaho(d, mk);
  return mockNatija(d, mk);
}
function mockBoshlash(d) {
  ILOVA.innerHTML = panel('m') + `<main><div class="osti" style="margin:0"><a href="#/">← Bosh sahifa</a></div>
    <h1>Mock: IChO ${d.yil} · ${TUR_NOMI[d.tur]}</h1>
    <div class="karta"><h2>Qoidalar</h2><ul class="mock-qoidalar">
      <li>${d.masalalar.length} ta masala, vaqt <b>5 soat</b>. Masalalar orasida erkin o'tish mumkin.</li>
      <li>Javoblar faqat oxirida tekshiriladi. Ishoralar, yechimlar va Claude yordami o'chiq.</li>
      <li>Doimiylar, tenglamalar va davriy jadval har sahifa tepasida ochiladigan bo'limda turadi. Oddiy kalkulyator mumkin.</li>
      <li>Qog'ozda yechsangiz ham, yakuniy javoblarni shu yerga kiriting. Matnli javoblar (struktura, tenglama) uchun daftarda ishlang: oxirida ularni rasmiy javob bilan o'zingiz solishtirasiz.</li>
      <li>Javoblar avtomatik saqlanadi. Tugashiga 30 daqiqa qolganda ogohlantirish chiqadi, vaqt tugaganda javoblar qulflanadi. To'xtatib turish (pauza) yo'q.</li>
    </ul>
    <div class="qator"><button class="btn" data-amal="mock-boshla" data-oqish="1">15 daqiqa o'qish vaqti bilan boshlash</button><button class="btn btn--ikk" data-amal="mock-boshla" data-oqish="0">Darhol boshlash</button></div></div></main>`;
}
function mockAmal(amal, b) {
  const { kod, d } = MOCK_HOLAT || {};
  if (!kod) return;
  if (amal === 'mock-boshla') {
    const oq = b.dataset.oqish === '1', now = Date.now();
    X.m[kod] = { bosh: now, oqishTugash: oq ? now + OQISH_DAQ * 60e3 : now, tugash: now + (oq ? OQISH_DAQ : 0) * 60e3 + MOCK_DAQ * 60e3, j: {}, bayroq: {}, oz: {} };
    saqla(); return mock(kod, 1);
  }
  const mk = X.m[kod];
  if (amal === 'mock-bayroq') { mockSaqla(); mk.bayroq[b.dataset.kod] = !mk.bayroq[b.dataset.kod]; saqla(); b.classList.toggle('faol'); return; }
  if (amal === 'mock-tugat') { if (!confirm('Mockni tugatasizmi? Shundan keyin javoblarni o\'zgartirib bo\'lmaydi.')) return; mockSaqla(); mk.tugadi = Date.now(); saqla(); return mock(kod); }
  if (amal === 'mock-oz') { mk.oz[b.dataset.kod + '__' + b.dataset.f] = Number(b.dataset.v); saqla(); b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('tanlangan', x === b)); return; }
  if (amal === 'mock-baholash') { mockHisobla(d, mk); saqla(); return mock(kod); }
  if (amal === 'mock-qayta') { if (!confirm('Bu mock natijasi o\'chadi va yangidan boshlanadi. Davom etasizmi?')) return; delete X.m[kod]; saqla(); return mock(kod); }
}
function mockImtihon(d, mk, n) {
  const m = d.masalalar.find((x) => x.n === n) || d.masalalar[0];
  const oqish = Date.now() < mk.oqishTugash;
  const nav = d.masalalar.map((x) => `<a href="#m/${d.kod}/${x.n}" class="${x.n === m.n ? 'faol' : ''}">${x.n}${x.punktlar.some((p) => mk.bayroq[p.kod]) ? ' ⚑' : ''}</a>`).join('');
  ILOVA.innerHTML = panel('m', '<span class="taymer" id="taymer">…</span>') + `<main>
    <div id="mock-xabar"></div>
    <h1>${m.n}-masala. ${esc(m.nom)}</h1><p class="osti">${sonUz(m.jami_ball)} ball · ${sonUz(m.ulush)}%</p>
    <nav class="masalalar">${nav}</nav>
    ${d.malumot ? `<details class="karta batafsil"><summary>Doimiylar, tenglamalar va davriy jadval</summary><div class="matn">${d.malumot}</div></details>` : ''}
    <section class="karta matn">${m.kirish}</section>
    ${m.punktlar.map((p) => `<article class="karta punkt" data-mp="${p.kod}">
      <div class="punkt__bosh"><span class="kod">${p.kod}</span><span class="belgi">${sonUz(p.ball)} ball</span><button class="btn btn--kichik btn--ikk bayroq ${mk.bayroq[p.kod] ? 'faol' : ''}" style="margin-left:auto" data-amal="mock-bayroq" data-kod="${p.kod}">⚑ Keyin qaytaman</button></div>
      ${kontekstHtml(p)}<div class="matn">${p.shart}</div>
      <div class="maydonlar">${p.maydonlar.map((f) => maydonHtml(p, f, mk.j[p.kod]?.[f.id], oqish ? 'qulf' : 'mock')).join('')}</div></article>`).join('')}
    <div class="qator" style="justify-content:space-between">
      ${m.n > 1 ? `<a class="btn btn--ikk" href="#m/${d.kod}/${m.n - 1}">← ${m.n - 1}-masala</a>` : '<span></span>'}
      ${m.n < d.masalalar.length ? `<a class="btn" href="#m/${d.kod}/${m.n + 1}">${m.n + 1}-masala →</a>` : '<span></span>'}
    </div>
    <div class="karta" style="margin-top:20px"><button class="btn" data-amal="mock-tugat">Mockni tugatish</button></div></main>`;
  scrollTo(0, 0);
  const yangila = () => {
    const now = Date.now(), t = $('#taymer'), xb = $('#mock-xabar'); if (!t) return clearInterval(TAYMER);
    if (now < mk.oqishTugash) { t.textContent = 'O\'qish: ' + daqiqa(mk.oqishTugash - now); xb.innerHTML = '<div class="karta xabar--i">O\'qish vaqti: masalalarni o\'qing, javob maydonlari hozircha yopiq.</div>'; return; }
    if (oqish) return mock(d.kod, n); // o'qish tugadi — maydonlarni ochish
    const qoldi = mk.tugash - now;
    t.textContent = daqiqa(qoldi); t.classList.toggle('kam', qoldi < 30 * 60e3);
    xb.innerHTML = qoldi < 30 * 60e3 ? '<div class="karta xabar--o">Tugashiga 30 daqiqadan kam vaqt qoldi.</div>' : '';
    if (qoldi <= 0) { mockSaqla(); mk.tugadi = mk.tugash; saqla(); clearInterval(TAYMER); mock(d.kod); }
  };
  yangila(); TAYMER = setInterval(yangila, 1000);
}
function mockOzbaho(d, mk) {
  const matnlar = punktlar(d).filter((p) => p.maydonlar.some((f) => f.tur === 'matn'));
  ILOVA.innerHTML = panel('m') + `<main><h1>Mock tugadi</h1>
    <p class="osti">Son va tanlov javoblari avtomatik tekshirildi. Matnli javoblarni (struktura, tenglama, tushuntirish) rasmiy javob bilan solishtirib, har biriga ball bering. Belgilanmagani 0 ball hisoblanadi.</p>
    ${matnlar.map((p) => `<div class="karta"><div class="punkt__bosh"><span class="kod">${p.kod}</span><span class="belgi">${esc(p.masala.nom)}</span></div>
      ${p.maydonlar.filter((f) => f.tur === 'matn').map((f) => { const jav = mk.j[p.kod]?.[f.id]; const tan = mk.oz[p.kod + '__' + f.id];
        return `<div class="maydon" style="margin:8px 0 14px"><div class="maydon__nom">${f.nomi_html || ''} · ${sonUz(f.ball)} ball</div>
        ${jav ? `<div class="izoh-mayda">Siz yozgansiz: ${esc(jav)}</div>` : ''}
        <div class="xabar xabar--i matn"><b class="sar">Rasmiy javob</b>${f.kutilgan || p.javob}</div>
        <div class="variantlar">${[[f.ball, "To'liq"], [f.ball / 2, 'Yarmi'], [0, '0']].map(([v, n]) => `<button class="variant ${tan === v ? 'tanlangan' : ''}" data-amal="mock-oz" data-kod="${p.kod}" data-f="${f.id}" data-v="${v}">${n} (${sonUz(v)})</button>`).join('')}</div></div>`; }).join('')}</div>`).join('')}
    <div class="karta"><button class="btn" data-amal="mock-baholash">Natijani hisoblash</button></div></main>`;
  scrollTo(0, 0);
}
function mockHisobla(d, mk) {
  const masala = {}; const yoqotish = [];
  for (const m of d.masalalar) {
    let ol = 0;
    for (const p of m.punktlar) {
      let pb = 0;
      for (const f of p.maydonlar) {
        const v = mk.j[p.kod]?.[f.id];
        if (f.tur === 'son') pb += !Number.isNaN(sonOqi(v)) && sonTashxis(sonOqi(v), f, []).ok ? f.ball : 0;
        else if (f.tur === 'tanlov') pb += tanlovTogri(f, v) ? f.ball : 0;
        else pb += mk.oz[p.kod + '__' + f.id] || 0;
      }
      ol += pb;
      const yoq = p.ball - pb;
      if (yoq > 0.001) yoqotish.push({ kod: p.kod, n: m.n, yoq, vazn: yoq / m.jami_ball * (m.ulush || 0), bosh: !p.maydonlar.some((f) => { const v = mk.j[p.kod]?.[f.id]; return Array.isArray(v) ? v.length : String(v ?? '').trim(); }) });
    }
    masala[m.n] = { ol, foiz: ol / m.jami_ball * (m.ulush || 0) };
  }
  mk.masala = masala;
  mk.natija = Object.values(masala).reduce((s, x) => s + x.foiz, 0) / jamiUlush(d) * 100;
  yoqotish.sort((a, b) => b.vazn - a.vazn);
  mk.top = yoqotish.slice(0, 5);
  // Qolgan xatolar takrorlash navbatiga (kuniga ko'pi bilan 10 tadan chiqadi)
  for (const y of yoqotish) { const s = P(y.kod); if (!s.s || s.s === 'mock') { s.s = 'mock'; s.t = Date.now(); s.b = 0; s.k = Date.now() + KUN; } }
  mk.yoqotish = yoqotish.length;
}
function mockNatija(d, mk) {
  const sarf = Math.min(mk.tugadi, mk.tugash) - mk.oqishTugash;
  ILOVA.innerHTML = panel('m') + `<main><div class="osti" style="margin:0"><a href="#/">← Bosh sahifa</a></div>
    <h1>Mock natijasi · IChO ${d.yil}</h1>
    <div class="karta"><div class="natija-katta">${sonUz(mk.natija)}%</div><p class="osti" style="margin:6px 0 0">IChO shkalasida (nazariy tur ${sonUz(jamiUlush(d))}% ning ichida: ${sonUz(mk.natija * jamiUlush(d) / 100)}%). Sarflangan vaqt: ${daqiqa(sarf)}.</p></div>
    <div class="karta"><h2>Masalalar bo'yicha</h2><div class="jadval"><table class="natija-jadval"><thead><tr><th>Masala</th><th>Ball</th><th>Ulush</th><th></th></tr></thead><tbody>
      ${d.masalalar.map((m) => { const r = mk.masala[m.n]; return `<tr><td>${m.n}. ${esc(m.nom)}</td><td>${sonUz(r.ol)} / ${sonUz(m.jami_ball)}</td><td>${sonUz(r.foiz)} / ${sonUz(m.ulush)}%</td><td><div class="chiziq"><i style="width:${Math.round(r.ol / m.jami_ball * 100)}%"></i></div></td></tr>`; }).join('')}
    </tbody></table></div></div>
    <div class="karta"><h2>Birinchi navbatda ko'rib chiqing</h2><p class="osti">Eng ko'p ball yo'qotilgan 5 ta punkt. Qolgan ${Math.max(0, mk.yoqotish - mk.top.length)} tasi takrorlash navbatiga qo'shildi (kuniga ko'pi bilan ${KUNLIK_TAKROR} tadan chiqadi).</p>
      <div style="display:grid;gap:8px">${mk.top.map((t) => `<div class="qator"><span class="kod">${t.kod}</span><span>−${sonUz(t.yoq)} ball${t.bosh ? ' · yechilmagan' : ''}</span><a class="btn btn--kichik btn--yumshoq" href="#o/${d.kod}/${t.n}/${t.kod}">O'rganish rejimida ochish</a></div>`).join('') || '<p>Hamma punkt to\'g\'ri.</p>'}</div></div>
    <div class="karta"><p class="osti">Bir yilni 30 kundan oldin qayta topshirish tavsiya etilmaydi: javoblar yodda qoladi. Boshqa yil qo'shilganda shuni tanlang.</p><button class="btn btn--ikk" data-amal="mock-qayta">Natijani o'chirib qayta boshlash</button></div></main>`;
  scrollTo(0, 0);
}

// ── Yo'naltirish ──
async function yonaltir() {
  clearInterval(TAYMER); MOCK_HOLAT = null; JORIY = null;
  const h = location.hash.replace(/^#\/?/, '').split('/');
  try {
    if (h[0] === 'o' && h[1]) return await organish(h[1], h[2] || 1, h[3]);
    if (h[0] === 'm' && h[1]) return await mock(h[1], h[2]);
    if (h[0] === 't') return await takrorlash();
    return await bosh();
  } catch (e) {
    ILOVA.innerHTML = panel('') + `<main><div class="karta xabar--q">Ma'lumot yuklanmadi (${esc(e.message)}). Internetni tekshirib, sahifani yangilang.</div></main>`;
  }
}
hodisalar();
addEventListener('hashchange', yonaltir);
yonaltir();
