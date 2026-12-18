/* Dashboard AHI UPT Bogor — vanilla JS, data dari data.js (window.AHI_DATA) */
(function () {
  'use strict';
  const D = window.AHI_DATA;
  if (!D) { document.body.innerHTML = '<p style="padding:40px">data.js tidak ditemukan.</p>'; return; }
  const ALL = D.assets;
  const CFG = window.AHI_CONFIG || {};
  const PKAT = window.AHI_PEMICU_KAT || (() => []);
  const M_ = D.months || [], LAST = M_.length - 1;
  const CL = { cur: M_[LAST] || 'Bln ini', prev: M_[LAST - 1] || 'Bln lalu', prev2: M_[LAST - 2] || '2 bln lalu' };
  D.periode = (D.monthsFull || [])[LAST] || D.periode || '';
  const BASIS = 'evaluasi'; // angka utama HANYA dari kolom AHI SETELAH EVALUASI
  const val = (h) => (!h ? null : h[1]);
  function applyBasis() {
    ALL.forEach((r) => {
      r.ahi = val(r.h[LAST]); r.okt = LAST >= 1 ? val(r.h[LAST - 1]) : null; r.sep = LAST >= 2 ? val(r.h[LAST - 2]) : null;
      const d = (r.det && r.det[LAST]) || {};
      r.pemicu = BASIS === 'evaluasi' ? (d.pemEval || d.pemSys) : d.pemSys;
      r.pk = PKAT(r.pemicu); r.rencana = d.rencana; r.target = d.target; r.tinjut = d.tinjut;
    });
  }
  applyBasis();
  const LBL = { 5: 'Critical', 4: 'Poor', 3: 'Fair', 2: 'Good', 1: 'Very Good', 0: 'Tanpa AHI' };
  const COLOR = (lv) => `var(--c${lv || 0})`;
  const nf = new Intl.NumberFormat('id-ID');
  const pf = (v) => (v == null || isNaN(v) ? '—' : v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);
  const today = new Date().toISOString().slice(0, 10);
  const MTU_ORDER = ['TRAFO', 'PMT', 'PMS', 'CT', 'CVT', 'LA', 'NGR', 'REAKTOR', 'CAPACITOR', 'KABEL POWER'];
  const MTU_NAME = { TRAFO: 'Trafo', PMT: 'PMT', PMS: 'PMS', CT: 'CT', CVT: 'CVT / PT', LA: 'LA', NGR: 'NGR', REAKTOR: 'Reaktor', CAPACITOR: 'Kapasitor', 'KABEL POWER': 'Kabel Power' };
  const TREND_KEY = { TRAFO: 'TRAFO', PMT: 'PMT', PMS: 'PMS', CT: 'CT', CVT: 'CVT/PT', LA: 'LA', NGR: 'NGR', REAKTOR: 'REAKTOR', CAPACITOR: 'KAPASITOR' };
  const TIER_TAG = { 'Tier-1': 'Backbone', 'Tier-2': 'Kunci', 'Tier-3': 'T-3', 'Tier-4': 'T-4', 'Tier-5': 'T-5', 'Tier-6': 'T-6' };

  const FILTERS = [
    ['ultg', 'ULTG', (r) => r.ultg], ['gi', 'GARDU INDUK', (r) => r.gi], ['tier', 'TIER GI', (r) => r.tier],
    ['sub', 'SUB SISTEM', (r) => r.sub], ['bay', 'BAY', (r) => r.bay], ['mtu', 'MTU', (r) => r.mtu],
    ['fasa', 'FASA', (r) => r.fasa], ['hartrans', 'HARTRANS', (r) => r.hartrans], ['tierBay', 'TIER BAY', (r) => r.tierBay], ['kritikal', 'GI KRITIKAL', (r) => r.kritikal], ['usia', 'KATEGORI USIA', (r) => r.usiak], ['ahi', 'KATEGORI AHI', (r) => LBL[r.ahi || 0]],
    ['tinjut', 'KATEGORI TINJUT', (r) => r.tinjut || (r.ahi >= 4 ? 'Belum ada kategori' : null)],
    ['pemicu', 'KATEGORI PEMICU', (r) => r.pk]
  ];
  const S = { wxOn: localStorage.getItem('asdig-wxmap') !== '0', page: 'ALL', f: {}, quick: null, showAll: false, sort: { k: 'ahi', asc: false }, pg: 0, trendC: new Set(['5', '4']) };

  // ---------- filtering ----------
  function pass(r, skip) {
    if (S.page !== 'ALL' && !S.page.startsWith('PROG:') && r.mtu !== S.page) return false;
    for (const [k, , get] of FILTERS) {
      if (k === skip || !S.f[k]) continue;
      const v = get(r);
      if (Array.isArray(v) ? !v.includes(S.f[k]) : v !== S.f[k]) return false;
    }
    const q = S.quick, lv = r.ahi || 0;
    if (q === 'kp' && lv < 4) return false;
    if (q === 'crit' && lv !== 5) return false;
    if (q === 'vital' && !(r.tier === 'Tier-1' && lv >= 4)) return false;
    if (q === 'tua' && !(r.usiak === 'SANGAT TUA' && lv >= 4)) return false;
    if (q === 'lewat' && !(lv >= 4 && r.target && /^\d{4}-\d{2}-\d{2}$/.test(r.target) && r.target < today)) return false;
    return true;
  }
  const rows = () => ALL.filter((r) => pass(r));
  function count(rs) {
    const c = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    rs.forEach((r) => c[r.ahi || 0]++);
    return c;
  }
  function setF(k, v) { if (!v || S.f[k] === v) delete S.f[k]; else S.f[k] = v; S.pg = 0; render(); }

  // ---------- menu ----------
  function renderMenu() {
    const m = $('#menu'); m.innerHTML = '';
    const present = MTU_ORDER.filter((k) => ALL.some((r) => r.mtu === k));
    [['ALL', 'Semua Peralatan']].concat(present.map((k) => [k, MTU_NAME[k]])).forEach(([k, name]) => {
      const rs = k === 'ALL' ? ALL : ALL.filter((r) => r.mtu === k);
      const crit = rs.filter((r) => r.ahi === 5).length;
      const b = document.createElement('button');
      b.className = S.page === k ? 'on' : '';
      b.innerHTML = `<span>${esc(name)}</span><span class="n ${crit ? 'bad' : ''}" title="${crit} Critical dari ${rs.length} aset">${crit ? crit + ' ⚠' : nf.format(rs.length)}</span>`;
      b.onclick = () => { S.page = k; sessionStorage.setItem('asdig-page', k); sessionStorage.setItem('asdig-mtu', k); delete S.f.mtu; S.pg = 0; render(); };
      m.append(b);
    });
    const sh = $('#sheets'); sh.innerHTML = '';
    const isP = S.page.startsWith('PROG:');
    const mk = (no, name, sub, on, click) => { const b = document.createElement('button'); b.className = on ? 'on' : ''; b.innerHTML = `<i>${no}</i><span><b>${esc(name)}</b><small>${sub}</small></span>`; b.onclick = click; sh.append(b); };
    const critAll = ALL.filter((r) => r.ahi === 5).length;
    mk(1, 'AHI MTU', `${nf.format(ALL.length)} aset · ${critAll} Critical`, !isP, () => { if (isP) { S.page = sessionStorage.getItem('asdig-mtu') || 'ALL'; sessionStorage.setItem('asdig-page', S.page); render(); } });
    (D.prog || []).forEach((p, k) => {
      const st = p.rows.flatMap((r) => r.st).filter(Boolean); const done = st.filter((v) => /^(selesai|sudah|done|ok|✓|true)/i.test(v)).length;
      mk(k + 2, p.judul, `${p.rows.length} bay · ${st.length ? Math.round(done / st.length * 100) : 0}% selesai`, S.page === 'PROG:' + p.key,
        () => { S.page = 'PROG:' + p.key; sessionStorage.setItem('asdig-page', S.page); render(); scrollTo({ top: 0 }); });
    });
  }

  // ---------- filters ----------
  function renderFilters() {
    const g = $('#fgrid'); g.innerHTML = '';
    FILTERS.forEach(([k, label, get]) => {
      if (k === 'mtu' && S.page !== 'ALL') return;
      const base = ALL.filter((r) => pass(r, k));
      const set = new Set();
      base.forEach((r) => { const v = get(r); (Array.isArray(v) ? v : [v]).forEach((x) => x && set.add(x)); });
      let opts = [...set];
      if (k === 'ahi') opts.sort((a, b) => Object.values(LBL).indexOf(a) - Object.values(LBL).indexOf(b)); else opts.sort();
      if (S.f[k] && !set.has(S.f[k])) opts.unshift(S.f[k]);
      const lab = document.createElement('label'); lab.textContent = label;
      const sel = document.createElement('select'); sel.className = S.f[k] ? 'set' : '';
      sel.append(new Option('SEMUA', ''));
      opts.forEach((o) => sel.append(new Option(o, o)));
      sel.value = S.f[k] || '';
      sel.onchange = () => { if (sel.value) S.f[k] = sel.value; else delete S.f[k]; S.pg = 0; render(); };
      lab.append(sel); g.append(lab);
    });
    document.querySelectorAll('.chip[data-quick]').forEach((b) => b.classList.toggle('on', b.dataset.quick === S.quick));
    const af = $('#active-f'); af.innerHTML = '';
    const names = Object.fromEntries(FILTERS.map(([k, l]) => [k, l]));
    Object.entries(S.f).forEach(([k, v]) => {
      const b = document.createElement('button'); b.title = 'Hapus filter ini';
      b.innerHTML = `<b>${esc(names[k] || k)}</b>${esc(v)} ✕`; b.onclick = () => setF(k, null); af.append(b);
    });
    const n = Object.keys(S.f).length; $('#f-count').hidden = !n; $('#f-count').textContent = n;
  }

  // ---------- KPI ----------
  function renderKpi(rs) {
    const c = count(rs), n = rs.length;
    $('#page-title').textContent = S.page === 'ALL' ? 'AHI Gardu Induk' : 'AHI ' + MTU_NAME[S.page];
    $('#page-sub').textContent = S.page === 'ALL'
      ? `${new Set(ALL.map((r) => r.mtu)).size} MTU peralatan primer · ${new Set(ALL.map((r) => r.gi)).size} gardu induk ${D.upt}`
      : `${nf.format(ALL.filter((r) => r.mtu === S.page).length)} aset ${MTU_NAME[S.page]} di ${D.upt}`;
    $('#k-jml').textContent = nf.format(n);
    $('#k-poor').textContent = nf.format(c[4]); $('#k-fair').textContent = nf.format(c[3]);
    $('#k-crit').textContent = nf.format(c[5]);
    $('#k-pcrit').textContent = n ? pf(c[5] / n * 100) : '—';
    $('#k-good').textContent = nf.format(c[2] + c[1]);
    const pct = n ? (n - c[5]) / n * 100 : null;
    $('#k-pct').textContent = pf(pct); $('#k-ring').setAttribute('stroke-dasharray', `${(pct || 0) / 100 * 314.16} 314.16`);
    $('#k-ring').style.stroke = c[5] ? 'var(--c4)' : 'var(--c2)';
    $('#n-crit').textContent = ALL.filter((r) => (S.page === 'ALL' || r.mtu === S.page) && r.ahi === 5).length;
  }

  // ---------- tiers ----------
  function renderTiers(rs) {
    const el = $('#tiers'); el.innerHTML = '';
    const tiers = [...new Set(ALL.map((r) => r.tier).filter(Boolean))].sort();
    tiers.forEach((t) => {
      const tr = rs.filter((r) => r.tier === t), c = count(tr), n = tr.length;
      const pct = n ? (n - c[5]) / n * 100 : 100;
      const b = document.createElement('button'); b.className = 'tier' + (c[5] ? ' warn' : '') + (S.f.tier === t ? ' on' : '');
      b.innerHTML = `<div class="th">${esc(t)} <span class="tag">${esc(TIER_TAG[t] || t)}</span></div>
        <div class="pct" style="color:${c[5] ? 'var(--c4)' : 'var(--c2)'}">${n ? pf(pct) : '—'}</div>
        <div class="bar"><i style="width:${pct}%;background:${c[5] ? 'var(--c4)' : 'var(--c2)'}"></i></div>
        <div class="tf" style="margin-top:8px"><span>Total <b style="color:var(--fg)">${nf.format(n)}</b></span><span class="badge ${c[5] ? 'bad' : 'ok'}">${c[5] ? '⚠ ' : '✓ '}${c[5]} Kritis</span></div>
        <div class="tf"><span>${c[4]} Poor · ${c[3]} Fair</span></div>`;
      b.onclick = () => setF('tier', t);
      el.append(b);
    });
  }

  // ---------- donut ----------
  function renderDonut(rs) {
    const c = count(rs), n = rs.length || 1, svg = $('#donut'), leg = $('#donut-leg');
    svg.innerHTML = ''; leg.innerHTML = '';
    let a0 = -Math.PI / 2; const R = 90, r0 = 58;
    [5, 4, 3, 2, 1, 0].forEach((lv) => {
      const v = c[lv]; if (v) {
        const a1 = a0 + v / n * Math.PI * 2 - (v === n ? 0.0001 : 0);
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = (a, r) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
        const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, r0), [x3, y3] = p(a0, r0);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${x0},${y0} A${R},${R} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3}Z`);
        path.setAttribute('fill', COLOR(lv)); path.style.cursor = 'pointer';
        path.addEventListener('mousemove', (e) => tip(e, `${LBL[lv]}: ${nf.format(v)} aset (${pf(v / n * 100)})`));
        path.addEventListener('mouseleave', hideTip);
        path.onclick = () => setF('ahi', LBL[lv]);
        svg.append(path); a0 = a1;
      }
      if (lv === 0 && !v) return;
      const d = document.createElement('div');
      d.innerHTML = `<span><i style="background:${COLOR(lv)}"></i>${LBL[lv]}</span><span><b>${nf.format(v)}</b> <small style="color:var(--muted)">${pf(v / n * 100)}</small></span>`;
      d.onclick = () => setF('ahi', LBL[lv]);
      leg.append(d);
    });
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', 100); t.setAttribute('y', 98); t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', 26); t.setAttribute('font-weight', 800); t.setAttribute('fill', 'var(--fg)');
    t.textContent = nf.format(rs.length); svg.append(t);
    const t2 = t.cloneNode(); t2.setAttribute('y', 120); t2.setAttribute('font-size', 12); t2.setAttribute('font-weight', 400); t2.setAttribute('fill', 'var(--muted)'); t2.textContent = 'aset'; svg.append(t2);
  }

  // ---------- heatmap usia x AHI ----------
  function renderHeat(rs) {
    const el = $('#heat'); const us = ['MUDA', 'TUA', 'SANGAT TUA']; const lvs = [5, 4, 3, 2, 1];
    const max = Math.max(1, ...us.flatMap((u) => lvs.filter((l) => l >= 3).map((l) => rs.filter((r) => r.usiak === u && r.ahi === l).length)));
    let h = '<div class="heat"><div class="h"></div>' + lvs.map((l) => `<div class="h">${LBL[l]}</div>`).join('');
    us.forEach((u) => {
      h += `<div class="r">${u}</div>`;
      lvs.forEach((l) => {
        const v = rs.filter((r) => r.usiak === u && r.ahi === l).length;
        const a = l >= 3 ? Math.min(0.85, 0.12 + v / max * 0.73) : 0.10;
        h += `<div class="cell" data-u="${u}" data-l="${l}" style="background:color-mix(in srgb, ${COLOR(l)} ${Math.round(a * 100)}%, transparent)">${nf.format(v)}</div>`;
      });
    });
    el.innerHTML = h + '</div><p class="sub" style="margin-top:10px">Muda, Tua, Sangat Tua sesuai kolom Kategori Usia di data. Klik sel untuk memfilter.</p>';
    el.querySelectorAll('.cell').forEach((c) => c.onclick = () => { S.f.usia = c.dataset.u; S.f.ahi = LBL[c.dataset.l]; S.pg = 0; render(); });
  }

  // ---------- horizontal stacked bars ----------
  function hbars(el, groups, onClick, cur, nameFn) {
    el.innerHTML = '';
    if (!groups.length) { el.innerHTML = '<div class="empty">Tidak ada aset Fair, Poor, atau Critical untuk filter ini.</div>'; return; }
    const max = Math.max(...groups.map((g) => g.c5 + g.c4 + g.c3), 1);
    groups.forEach((g) => {
      const bad = g.c5 + g.c4 + g.c3;
      const d = document.createElement('div'); d.className = 'hb' + (cur === g.k ? ' on' : '');
      d.innerHTML = `<div class="l"><span>${esc(nameFn ? nameFn(g.k) : g.k)}</span><span>${g.c5 ? `<b class="c5">${g.c5}</b> · ` : ''}${nf.format(bad)}${g.n != null ? ' / ' + nf.format(g.n) : ''}</span></div>
        <div class="t" style="width:${Math.max(4, bad / max * 100)}%">${[5, 4, 3].map((l) => g['c' + l] ? `<i style="width:${g['c' + l] / bad * 100}%;background:${COLOR(l)}"></i>` : '').join('')}</div>`;
      d.addEventListener('mousemove', (e) => tip(e, `${nameFn ? nameFn(g.k) : g.k}: ${g.c5} Critical · ${g.c4} Poor · ${g.c3} Fair${g.n != null ? ' · ' + nf.format(g.n) + ' aset' : ''}`));
      d.addEventListener('mouseleave', hideTip);
      d.onclick = () => { hideTip(); onClick(g.k); };
      el.append(d);
    });
  }
  function groupBy(rs, keyFn) {
    const m = new Map();
    rs.forEach((r) => {
      const ks = keyFn(r); (Array.isArray(ks) ? ks : [ks]).forEach((k) => {
        if (!k) return;
        const g = m.get(k) || { k, n: 0, c5: 0, c4: 0, c3: 0 };
        g.n++; if (r.ahi >= 3) g['c' + r.ahi]++; m.set(k, g);
      });
    });
    return [...m.values()];
  }
  const sortBad = (a, b) => b.c5 - a.c5 || b.c4 - a.c4 || b.c3 - a.c3 || b.n - a.n;

  function renderBars(rs) {
    if (S.page === 'ALL') {
      $('#h-by').textContent = 'Fair / Poor / Critical per Jenis Peralatan';
      hbars($('#by-mtu'), groupBy(rs, (r) => r.mtu).sort(sortBad), (k) => setF('mtu', k), S.f.mtu, (k) => MTU_NAME[k] || k);
    } else {
      $('#h-by').textContent = 'Fair / Poor / Critical per Merk ' + MTU_NAME[S.page];
      hbars($('#by-mtu'), groupBy(rs, (r) => r.merk || '(tanpa merk)').filter((g) => g.c5 + g.c4 + g.c3).sort(sortBad).slice(0, 10), (k) => { $('#q').value = k; doSearch(); }, null);
    }
    hbars($('#by-gi'), groupBy(rs, (r) => r.gi).filter((g) => g.c5 + g.c4 + g.c3).sort(sortBad).slice(0, 10), (k) => setF('gi', k), S.f.gi);
    const pem = groupBy(rs.filter((r) => r.ahi >= 3), (r) => r.pk).map((g) => ({ ...g, n: null })).sort(sortBad);
    hbars($('#by-pemicu'), pem, (k) => setF('pemicu', k), S.f.pemicu);
  }

  // ---------- trend ----------
  function renderTrend() {
    const el = $('#trend'); el.innerHTML = '';
    const M = D.months || [];
    $('#trend-note').textContent = `${D.monthsFull ? D.monthsFull[0] : M[0]} – ${D.periode} · ${BASIS === 'evaluasi' ? 'AHI setelah evaluasi' : 'AHI sistem'} · mengikuti filter`;
    if (M.length < 2) { el.innerHTML = '<div class="empty">Data tren butuh minimal 2 bulan.</div>'; return; }
    const cats = [...S.trendC].map(Number).sort((a, b) => b - a);
    if (!cats.length) { el.innerHTML = '<div class="empty">Pilih minimal satu kategori.</div>'; return; }
    const rs = rows();
    const series = cats.map((c) => ({ c, v: M.map((_, i) => rs.reduce((n, r) => n + (val(r.h[i]) === c ? 1 : 0), 0)) }));
    const W = Math.max(300, el.clientWidth), H = 240, ml = 36, mr = 12, mt = 14, mb = 26;
    const max = Math.max(1, ...series.flatMap((s) => s.v));
    const x = (i) => ml + i * (W - ml - mr) / (M.length - 1), y = (v) => mt + (H - mt - mb) * (1 - v / max);
    let s = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Tren jumlah aset per kategori AHI per bulan">`;
    for (let t = 0; t <= 4; t++) { const v = Math.round(max * t / 4); s += `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${ml - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
    M.forEach((m, i) => { s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${m}</text>`; });
    series.forEach((se) => {
      s += `<polyline fill="none" stroke="${COLOR(se.c)}" stroke-width="2.5" points="${se.v.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>`;
      se.v.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${COLOR(se.c)}" data-t="${LBL[se.c]} ${M[i]}: ${v} aset"/>`; });
      s += `<text x="${x(M.length - 1)}" y="${y(se.v[M.length - 1]) - 8}" text-anchor="end" style="fill:${COLOR(se.c)};font-weight:700">${se.v[M.length - 1]}</text>`;
    });
    el.innerHTML = s + '</svg>';
    el.querySelectorAll('circle').forEach((c) => { c.addEventListener('mousemove', (e) => tip(e, c.dataset.t)); c.addEventListener('mouseleave', hideTip); });
  }

  // ---------- map ----------
  let map, layer, tiles;
  function tileUrl() { return document.documentElement.dataset.theme === 'light' ? 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png' : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'; }
  function renderMap(rs) {
    if (!window.L) { $('#map').innerHTML = '<div class="empty">Peta tidak dapat dimuat (tidak ada koneksi ke server peta).</div>'; return; }
    if (!map) {
      map = L.map('map', { scrollWheelZoom: false });
      tiles = window.addBaseLayers(map);
      layer = L.layerGroup().addTo(map);
    }
    layer.clearLayers();
    const g = new Map();
    const LOK = new Map((D.lokasi || []).map((o) => [o.gi, o]));
    const C2 = window.GI_COORDS || {};
    // semua GI yang punya koordinat (sheet LOKASI GARDU INDUK), dibatasi filter ULTG/GI bila ada
    const allGi = new Set([...Object.keys(C2), ...ALL.map((r) => r.gi)]);
    allGi.forEach((gi) => {
      const c = C2[gi]; if (!c) return;
      const lk = LOK.get(gi) || {}; const ultg = lk.ultg || (ALL.find((r) => r.gi === gi) || {}).ultg;
      if (S.f.gi && S.f.gi !== gi) return; if (S.f.ultg && ultg && S.f.ultg !== ultg) return;
      g.set(gi, { gi, lat: c[0], lon: c[1], n: 0, c: count([]), lk });
    });
    rs.forEach((r) => { const o = g.get(r.gi); if (!o) return; o.n++; o.c[r.ahi || 0]++; });
    const pts = [];
    const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
    g.forEach((o) => {
      const worst = o.n ? [5, 4, 3, 2, 1, 0].find((l) => o.c[l]) : 0;
      const col = css('--c' + (worst === 1 ? 2 : worst));
      const m = L.circleMarker([o.lat, o.lon], { radius: o.n ? 7 + Math.sqrt(o.n) / 1.6 : 6, color: col, fillColor: col, fillOpacity: o.n ? .8 : .35, weight: 2 });
      const lk = o.lk, w = WX.byGi[o.gi];
      const loc = [lk.desa, lk.kec, lk.kab].filter(Boolean).join(', ');
      if (w && S.wxOn) {
        const ri = wxRisk(w);
        m.bindTooltip(`${wxInfo(w.code)[0]} ${Math.round(w.temp)}°${ri >= 2 ? ' ⚠' : ''}`, { permanent: true, direction: 'top', offset: [0, -8], className: 'wx-tip' + (ri >= 2 ? ' risk' : '') });
      } else m.bindTooltip(`${esc(o.gi)}${o.c[5] ? ' · ' + o.c[5] + ' Critical' : ''}`, { direction: 'top' });
      m.bindPopup(`<b>${esc(o.gi)}</b><br><small>${esc([lk.jenis, lk.teg, lk.ultg ? 'ULTG ' + lk.ultg : null, lk.status].filter(Boolean).join(' · '))}</small>
        ${loc ? `<br>📍 ${esc(loc)}` : ''}${lk.tgl ? `<br>Operasi sejak ${esc(lk.tgl)}` : ''}<br><small>${o.lat.toFixed(5)}, ${o.lon.toFixed(5)}</small>
        ${w ? `<br>${wxInfo(w.code)[0]} ${wxInfo(w.code)[1]} · ${Math.round(w.temp)}°C · angin ${Math.round(w.wind)} km/j` : ''}
        <hr style="border:0;border-top:1px solid #8884;margin:6px 0">${o.n ? `${nf.format(o.n)} aset · <span style="color:${css('--c5')}">${o.c[5]} Critical</span> · ${o.c[4]} Poor · ${o.c[3]} Fair<br><a href="#" data-gi="${esc(o.gi)}">Filter GI ini</a>` : 'Tidak ada aset sesuai filter'}
        <br><a href="https://www.google.com/maps?q=${o.lat},${o.lon}" target="_blank" rel="noopener">Buka di Google Maps ↗</a>`);
      m.on('popupopen', (e) => { const a = e.popup.getElement().querySelector('a[data-gi]'); if (a) a.onclick = (ev) => { ev.preventDefault(); setF('gi', a.dataset.gi); }; });
      m.addTo(layer); pts.push([o.lat, o.lon]);
    });
    $('#map-note').textContent = `${g.size} gardu induk · warna = kondisi aset terburuk · ukuran = jumlah aset`;
    const wb = $('#wx-toggle'); if (wb) { wb.checked = S.wxOn; wb.onchange = () => { S.wxOn = wb.checked; localStorage.setItem('asdig-wxmap', S.wxOn ? '1' : '0'); renderMap(rows()); }; }
    if (pts.length) map.fitBounds(pts, { padding: [30, 30], maxZoom: 12 });
    setTimeout(() => map.invalidateSize(), 50);
  }

  // ---------- change Okt -> Nov ----------
  function renderChange(rs) {
    $('#h-chg').textContent = `Perubahan AHI ${CL.prev} → ${CL.cur}`;
    const ch = rs.filter((r) => r.ahi && r.okt && r.ahi !== r.okt);
    const worse = ch.filter((r) => r.ahi > r.okt), better = ch.filter((r) => r.ahi < r.okt);
    $('#chg').innerHTML = `<div><b class="c5">${nf.format(worse.length)}</b><small>Memburuk</small></div><div><b class="c2">${nf.format(better.length)}</b><small>Membaik</small></div><div><b>${nf.format(rs.filter((r) => r.ahi && r.okt && r.ahi === r.okt).length)}</b><small>Tetap</small></div>`;
    const tb = $('#chg-tbl tbody'); tb.innerHTML = '';
    worse.concat(better).sort((a, b) => (b.ahi - b.okt) - (a.ahi - a.okt) || b.ahi - a.ahi).slice(0, 100).forEach((r) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${esc(r.mtu)} · ${esc(r.bay || '')} ${esc(r.fasa || '')}</td><td>${esc(r.gi)}</td><td><span class="pill p${r.okt}">${LBL[r.okt]}</span></td><td><span class="pill p${r.ahi}">${LBL[r.ahi]}</span> ${r.ahi > r.okt ? '<span class="c5">▲</span>' : '<span class="c2">▼</span>'}</td>`;
      tr.onclick = () => openModal(r); tb.append(tr);
    });
    if (!ch.length) tb.innerHTML = '<tr><td colspan="4" class="empty">Tidak ada perubahan kategori.</td></tr>';
  }

  // ---------- tinjut + table ----------
  let tableRows = [];
  function renderTable(rs) {
    const bad = rs.filter((r) => r.ahi >= 3);
    const cats = ['Penggantian Aset', 'Treatment / Perbaikan', 'Uji Ulang', 'Pemantauan IL1 & IL2 (Trending)', 'Belum ada kategori'];
    const CAT_LBL = { 'Belum ada kategori': 'Poor/Critical belum ada kategori' };
    const tj = $('#tinjut'); tj.innerHTML = '';
    cats.forEach((c) => {
      const n = c === 'Belum ada kategori' ? bad.filter((r) => !r.tinjut && r.ahi >= 4).length : bad.filter((r) => r.tinjut === c).length;
      const b = document.createElement('button'); b.className = S.f.tinjut === c ? 'on' : '';
      b.innerHTML = `<b>${nf.format(n)}</b><small>${esc(CAT_LBL[c] || c)}</small>`; b.onclick = () => setF('tinjut', c); tj.append(b);
    });
    tableRows = (S.showAll ? rs : bad).slice();
    const k = S.sort.k, dir = S.sort.asc ? 1 : -1;
    tableRows.sort((a, b) => {
      let x = a[k], y = b[k];
      if (k === 'ahi') { x = x || 0; y = y || 0; }
      if (x == null || x === '') return 1; if (y == null || y === '') return -1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true });
      return c * dir || (b.ahi || 0) - (a.ahi || 0) || String(a.gi).localeCompare(String(b.gi));
    });
    document.querySelectorAll('#tbl th').forEach((th) => { th.classList.toggle('sorted', th.dataset.k === k); th.classList.toggle('asc', th.dataset.k === k && S.sort.asc); });
    const per = 50, pages = Math.max(1, Math.ceil(tableRows.length / per)); S.pg = Math.min(S.pg, pages - 1);
    const tb = $('#tbl tbody'); tb.innerHTML = '';
    tableRows.slice(S.pg * per, S.pg * per + per).forEach((r) => {
      const late = r.ahi >= 4 && r.target && /^\d{4}-\d{2}-\d{2}$/.test(r.target) && r.target < today;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td><span class="pill p${r.ahi || 0}">${LBL[r.ahi || 0]}</span></td><td>${esc(r.gi)}</td><td>${esc(r.bay || '—')}</td><td>${esc(MTU_NAME[r.mtu] || r.mtu)}</td><td>${esc(r.fasa || '—')}</td><td>${esc(r.merk || '—')}</td><td>${r.usia ?? '—'}</td><td>${esc(r.tier || '—')}</td><td class="w"><div class="clamp" title="${esc(r.pemicu || '')}">${esc(r.pemicu || '—')}</div></td><td class="w"><div class="clamp" title="${esc(r.rencana || '')}">${esc(r.rencana || '—')}</div></td><td>${esc(r.tinjut || '—')}</td><td class="${late ? 'late' : ''}" style="white-space:nowrap">${esc(r.target || '—')}${late ? ' ⏰' : ''}</td>`;
      tr.onclick = () => openModal(r); tb.append(tr);
    });
    if (!tableRows.length) tb.innerHTML = '<tr><td colspan="12" class="empty">Tidak ada aset untuk filter ini.</td></tr>';
    const pg = $('#pager');
    pg.innerHTML = `<span>${nf.format(tableRows.length)} aset · halaman ${S.pg + 1} / ${pages}</span>`;
    const prev = document.createElement('button'); prev.className = 'btn'; prev.textContent = '‹ Sebelumnya'; prev.disabled = S.pg === 0; prev.onclick = () => { S.pg--; renderTable(rows()); };
    const next = document.createElement('button'); next.className = 'btn'; next.textContent = 'Berikutnya ›'; next.disabled = S.pg >= pages - 1; next.onclick = () => { S.pg++; renderTable(rows()); };
    pg.append(prev, next);
  }

  // ---------- modal ----------
  function openModal(r) {
    const f = [['TECHIDENTNO', r.id], ['Peralatan (MTU)', MTU_NAME[r.mtu] || r.mtu], ['ULTG', r.ultg], ['Gardu induk', r.gi], ['Bay', r.bay], ['Fasa', r.fasa], ['Tegangan (kV)', r.teg], ['Merk / Tipe', [r.merk, r.tipe].filter(Boolean).join(' / ')], ['Tahun buat / Usia', `${r.tahun ?? '—'} / ${r.usia ?? '—'} tahun (${r.usiak || '—'})`], ['Tier GI / Tier bay', [r.tier, r.tierBay].filter(Boolean).join(' / ')], ['GI kritikal', r.kritikal], ['Hartrans', r.hartrans], ['Subsistem', r.sub], ['Parameter pemicu (sistem)', r.det && r.det[LAST] ? r.det[LAST].pemSys : null], ['Parameter pemicu', r.pemicu], ['Rencana tindak lanjut', r.rencana], ['Kategori tindak lanjut', r.tinjut], ['Target penyelesaian', r.target]];
    $('#modal-body').innerHTML = `<small class="eyebrow">${esc(MTU_NAME[r.mtu] || r.mtu)} · ${esc(r.gi)}</small><h2 style="margin:4px 0 12px">${esc(r.bay || r.id)} ${esc(r.fasa || '')}</h2>
      <p style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 16px">Riwayat AHI (${BASIS === 'evaluasi' ? 'setelah evaluasi' : 'sistem'}): ${M_.map((m, i) => { const v = val(r.h[i]); return `<span>${m} <span class="pill p${v || 0}">${LBL[v || 0]}</span></span>`; }).join(' → ')}</p>
      <p class="sub" style="margin:-8px 0 14px">${D.periode}: AHI sistem <b>${LBL[r.h[LAST][0] || 0]}</b> · setelah evaluasi <b>${LBL[r.h[LAST][1] || 0]}</b>${r.det && r.det[LAST] && r.det[LAST].kual ? ' · kualitas data ' + esc(r.det[LAST].kual) : ''}</p>
      <dl class="kv">${f.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v == null || v === '' ? '—' : v)}</dd>`).join('')}</dl>`;
    $('#modal').hidden = false;
  }
  $('#modal-x').onclick = () => { $('#modal').hidden = true; };
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').hidden = true; };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#modal').hidden = true; if (e.key === 'Escape') openDrawerSafe(false); if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); $('#q').focus(); } });

  // ---------- tooltip ----------
  function openDrawerSafe(o) { const d = $('#drawer'); d.classList.toggle('open', o); $('#drawer-bg').hidden = !o; }
  function tip(e, t) { const el = $('#tip'); el.textContent = t; el.hidden = false; el.style.left = Math.min(e.clientX + 14, innerWidth - el.offsetWidth - 8) + 'px'; el.style.top = (e.clientY + 14) + 'px'; }
  function hideTip() { $('#tip').hidden = true; }

  // ---------- search ----------
  function doSearch() {
    const q = $('#q').value.trim().toLowerCase(), box = $('#search-res');
    if (q.length < 2) { box.hidden = true; return; }
    const res = ALL.filter((r) => [r.id, r.bay, r.gi, r.merk, r.tipe, r.mtu].some((v) => v && String(v).toLowerCase().includes(q))).slice(0, 30);
    box.innerHTML = res.length ? '' : '<div>Tidak ditemukan.</div>';
    res.forEach((r) => { const d = document.createElement('div'); d.innerHTML = `<span class="pill p${r.ahi || 0}">${LBL[r.ahi || 0]}</span> ${esc(MTU_NAME[r.mtu] || r.mtu)} · ${esc(r.bay || '')} ${esc(r.fasa || '')}<small>${esc(r.gi)} · ${esc(r.merk || '')} · ${esc(r.id)}</small>`; d.onclick = () => { box.hidden = true; openModal(r); }; box.append(d); });
    box.hidden = false;
  }
  $('#q').addEventListener('input', doSearch);
  $('#q').addEventListener('focus', doSearch);
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) $('#search-res').hidden = true; });

  // ---------- export ----------
  $('#btn-export').onclick = () => {
    const cols = [['id', 'TECHIDENTNO'], ['mtu', 'MTU'], ['ultg', 'ULTG'], ['gi', 'GARDU INDUK'], ['bay', 'BAY'], ['fasa', 'FASA'], ['teg', 'TEG'], ['merk', 'MERK'], ['tipe', 'TIPE'], ['tahun', 'TAHUN BUAT'], ['usia', 'USIA'], ['usiak', 'KATEGORI USIA'], ['ahi', 'AHI ' + D.periode + (BASIS === 'evaluasi' ? ' (SETELAH EVALUASI)' : ' (SISTEM)')], ['okt', 'AHI ' + CL.prev.toUpperCase()], ['sep', 'AHI ' + CL.prev2.toUpperCase()], ['pemicu', 'PARAMETER PEMICU'], ['rencana', 'RENCANA TINDAK LANJUT'], ['tinjut', 'KATEGORI TINJUT'], ['target', 'TARGET'], ['tier', 'TIER GI'], ['tierBay', 'TIER BAY'], ['hartrans', 'HARTRANS'], ['sub', 'SUBSISTEM']];
    const q = (v) => { v = v == null ? '' : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const lines = [cols.map((c) => c[1]).join(',')].concat(tableRows.map((r) => cols.map(([k]) => q(['ahi', 'okt', 'sep'].includes(k) ? (r[k] ? r[k] + ' - ' + LBL[r[k]] : '') : r[k])).join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `AHI_${D.upt.replace(/\s+/g, '_')}_${today}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#btn-print').onclick = () => window.print();

  // ---------- theme / reset / misc ----------
  function setTheme(t) {
    document.documentElement.dataset.theme = t; localStorage.setItem('ahi-theme', t);
    $('#btn-theme').textContent = t === 'dark' ? '☀ Light' : '☾ Dark';
    // peta dasar dipilih lewat tombol lapisan di pojok kanan atas peta
  }
  $('#btn-theme').onclick = () => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); render(); };
  $('#btn-reset').onclick = () => { S.f = {}; S.quick = null; S.pg = 0; render(); };
  const drawer = $('#drawer'), dbg = $('#drawer-bg');
  const openDrawer = (o) => { drawer.classList.toggle('open', o); dbg.hidden = !o; };
  $('#btn-filter').onclick = () => openDrawer(true);
  $('#drawer-x').onclick = () => openDrawer(false);
  dbg.onclick = () => openDrawer(false);
  $('#btn-reset2').onclick = () => { S.f = {}; S.quick = null; S.pg = 0; render(); };
  document.querySelectorAll('.chip[data-quick]').forEach((b) => b.onclick = () => { S.quick = S.quick === b.dataset.quick ? null : b.dataset.quick; S.pg = 0; render(); });
  $('#show-all').onchange = (e) => { S.showAll = e.target.checked; S.pg = 0; renderTable(rows()); };
  document.querySelectorAll('#tbl th').forEach((th) => th.onclick = () => { const k = th.dataset.k; S.sort = { k, asc: S.sort.k === k ? !S.sort.asc : k !== 'ahi' }; renderTable(rows()); });
  document.querySelectorAll('#trend-seg button').forEach((b) => b.onclick = () => { const c = b.dataset.c; S.trendC.has(c) ? S.trendC.delete(c) : S.trendC.add(c); b.classList.toggle('on'); renderTrend(); });
  function tick() {
    const now = new Date();
    $('#clock-t').innerHTML = now.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false }) + ' <small style="color:var(--accent)">WIB</small>';
    $('#clock-d').textContent = now.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  }
  setInterval(tick, 1000); tick();
  { const m = document.cookie.match(/(?:^|; )ahi_user=([^;]+)/); if (m) $('#who').textContent = decodeURIComponent(m[1]) + ' · Keluar'; }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(renderTrend, 150); });

  // ---------- cuaca realtime (Open-Meteo) ----------
  const WX = { byGi: {}, at: null, err: null };
  function wxInfo(code) {
    if (code == null) return ['·', '—', 0];
    if (code >= 95) return ['⛈', 'Badai petir', 3];
    if ([65, 67, 82, 86].includes(code)) return ['🌧', 'Hujan lebat', 2];
    if ([63, 81, 66, 57].includes(code)) return ['🌧', 'Hujan sedang', 1];
    if ([51, 53, 55, 56, 61, 80].includes(code)) return ['🌦', 'Hujan ringan', 0];
    if ([45, 48].includes(code)) return ['🌫', 'Berkabut', 0];
    if (code === 3) return ['☁', 'Berawan', 0];
    if (code === 1 || code === 2) return ['⛅', 'Cerah berawan', 0];
    if (code === 0) return ['☀', 'Cerah', 0];
    return ['☁', 'Kode ' + code, 0];
  }
  function wxRisk(w) {
    let r = wxInfo(w.code)[2];
    if (w.gust >= 50) r = Math.max(r, 2);
    if (w.thunder6 && r < 2) r = 2;
    return r;
  }
  const GI_LIST = (() => {
    const m = new Map(); const C2 = window.GI_COORDS || {}; const LOK = new Map((D.lokasi || []).map((o) => [o.gi, o]));
    Object.entries(C2).forEach(([gi, c]) => m.set(gi, { gi, ultg: (LOK.get(gi) || {}).ultg || (ALL.find((r) => r.gi === gi) || {}).ultg, lat: c[0], lon: c[1] }));
    ALL.forEach((r) => { if (r.lat != null && !m.has(r.gi)) m.set(r.gi, { gi: r.gi, ultg: r.ultg, lat: r.lat, lon: r.lon }); });
    return [...m.values()];
  })();
  async function loadWx() {
    if (!GI_LIST.length) return;
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + GI_LIST.map((g) => g.lat.toFixed(4)).join(',') +
      '&longitude=' + GI_LIST.map((g) => g.lon.toFixed(4)).join(',') +
      '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m' +
      '&hourly=weather_code,precipitation_probability&forecast_hours=6&timezone=Asia%2FJakarta';
    try {
      const res = await fetch(url); if (!res.ok) throw new Error('HTTP ' + res.status);
      let js = await res.json(); if (!Array.isArray(js)) js = [js];
      js.forEach((d, i) => {
        const g = GI_LIST[i], c = d.current || {}, h = d.hourly || {};
        WX.byGi[g.gi] = { ...g, temp: c.temperature_2m, rh: c.relative_humidity_2m, rain: c.precipitation, code: c.weather_code,
          wind: c.wind_speed_10m, gust: c.wind_gusts_10m, thunder6: (h.weather_code || []).some((x) => x >= 95),
          pop6: Math.max(0, ...(h.precipitation_probability || [0])) };
      });
      WX.at = new Date(); WX.err = null;
    } catch (e) { WX.err = e.message || String(e); }
    window.ASDIG_WX = { WX, wxInfo, wxRisk };
    renderWx(); if (S.page.startsWith('PROG:')) render(); else if (map) renderMap(rows());
  }
  function renderWx() {
    const list = $('#wx-list'), sum = $('#wx-sum'), al = $('#wx-alert'), mini = $('#wx-mini');
    if (WX.err && !WX.at) { list.innerHTML = `<div class="empty">Data cuaca tidak dapat dimuat (${esc(WX.err)}).</div>`; mini.textContent = '☁ Cuaca tidak tersedia'; return; }
    if (!WX.at) return;
    $('#wx-upd').textContent = 'Update ' + WX.at.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB';
    const ws = Object.values(WX.byGi);
    const home = WX.byGi['GI 150KV BOGOR BARU'] || ws[0];
    if (home) { const i = wxInfo(home.code); mini.textContent = `${i[0]} ${Math.round(home.temp)}°C · ${i[1]} · Bogor`; }
    sum.innerHTML = '';
    [...new Set(ws.map((w) => w.ultg))].sort().forEach((u) => {
      const g = ws.filter((w) => w.ultg === u); if (!g.length) return;
      const avg = g.reduce((a, w) => a + (w.temp || 0), 0) / g.length;
      const worst = g.reduce((a, w) => (wxRisk(w) > wxRisk(a) ? w : a), g[0]); const i = wxInfo(worst.code);
      const d = document.createElement('div');
      d.innerHTML = `<small>ULTG ${esc(u)}</small><div class="t">${i[0]} ${avg.toFixed(1).replace('.', ',')}°C</div><div class="d">${esc(i[1])} · ${g.length} GI</div>`;
      sum.append(d);
    });
    const rs = rows(); const bad = new Map();
    rs.forEach((r) => { if (r.ahi >= 4) bad.set(r.gi, (bad.get(r.gi) || 0) + 1); });
    const risky = ws.filter((w) => wxRisk(w) >= 2 && bad.get(w.gi));
    al.innerHTML = risky.length
      ? `<div class="wx-alert bad">⚠ <b>${risky.length} GI</b> dengan aset Critical/Poor sedang/akan mengalami cuaca berisiko: ${risky.map((w) => esc(w.gi.replace(/^GI[ST]?[ET]*\s*\d+KV\s*/i, ''))).join(', ')}.</div>`
      : `<div class="wx-alert ok">✓ Tidak ada GI dengan aset Critical/Poor yang terpapar cuaca berisiko saat ini.</div>`;
    list.innerHTML = '';
    ws.sort((a, b) => wxRisk(b) - wxRisk(a) || (bad.get(b.gi) || 0) - (bad.get(a.gi) || 0) || a.gi.localeCompare(b.gi)).forEach((w) => {
      const i = wxInfo(w.code), r = wxRisk(w), nb = bad.get(w.gi) || 0;
      const d = document.createElement('div'); d.className = 'wx-row' + (r >= 2 && nb ? ' risk' : '');
      d.innerHTML = `<span class="ic">${i[0]}</span><span class="nm">${r >= 2 && nb ? '⚠ ' : ''}${esc(w.gi)}<small>${esc(i[1])}${w.thunder6 && w.code < 95 ? ' · potensi petir 6 jam' : ''} · hujan ${w.pop6 ?? 0}%${nb ? ` · ${nb} aset C/P` : ''}</small></span><span class="v">${Math.round(w.temp)}°C<br><small style="color:var(--muted)">💨 ${Math.round(w.wind)} km/j</small></span>`;
      d.onclick = () => setF('gi', w.gi);
      list.append(d);
    });
  }
  loadWx(); setInterval(loadWx, 15 * 60 * 1000);


  function render() {
    const isProg = S.page.startsWith('PROG:');
    document.body.classList.toggle('prog-mode', isProg);
    if (isProg) { renderMenu(); window.renderProg && window.renderProg(S.page.slice(5), D.prog, $('#prog')); return; }
    const rs = rows();
    renderMenu(); renderFilters(); renderKpi(rs); renderTiers(rs); renderDonut(rs); renderHeat(rs);
    renderBars(rs); renderTrend(); renderMap(rs); renderChange(rs); renderTable(rs); renderWx();
    const nf_ = Object.keys(S.f).length + (S.quick ? 1 : 0);
    const kosong = ALL.filter((r) => r.h[LAST][0] && !r.h[LAST][1]).length;
    $('#data-info').textContent = `${D.live ? 'Live Google Sheets · ' : 'Data cadangan · '}AHI setelah evaluasi ${D.periode} · ${nf.format(rs.length)} dari ${nf.format(ALL.length)} aset${nf_ ? ` · ${nf_} filter aktif` : ''}${kosong ? ` · ⚠ ${nf.format(kosong)} aset kolom AHI SETELAH EVALUASI-nya terbaca kosong${D.mode === 'gviz' ? ' (isi pubId di config.js)' : ''}` : ''}`;
  }
  $('#foot').textContent = `Sumber: ${D.sumber} · AHI ${D.periode} · diperbarui ${D.dibuat} · Persentase AHI = aset bukan Critical ÷ jumlah aset`;
  const sp = sessionStorage.getItem('asdig-page');
  if (sp && (sp === 'ALL' || ALL.some((r) => r.mtu === sp) || (D.prog || []).some((p) => 'PROG:' + p.key === sp))) S.page = sp;
  setTheme(localStorage.getItem('ahi-theme') || 'dark');
  render();
})();
