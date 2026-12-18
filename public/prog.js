/* Halaman Program Kerja & Pengujian (sheet 2–4 DASHBOARD ASDIG) */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('id-ID');
  const ST = {}; // filter per halaman
  let pmap = null;
  function cls(v) {
    if (v == null) return 'na';
    if (/^(selesai|sudah|done|ok|ya|terlaksana|✓|true|v)\b/i.test(v)) return 'done';
    if (/^(belum|tidak|false|x|batal)\b/i.test(v)) return 'todo';
    return 'other';
  }
  const LB = { done: 'Selesai', todo: 'Belum', na: '—', other: '' };
  const short = (gi) => String(gi || '').replace(/^(GITET|GIS|GI)\s*\d+\s*KV\s*/i, '');

  function ring(pct, color, big) {
    const c = 2 * Math.PI * 34, d = (pct || 0) / 100 * c;
    return `<svg viewBox="0 0 80 80" class="${big ? 'gauge' : 'p-ring'}" aria-hidden="true"><circle cx="40" cy="40" r="34" style="stroke:var(--line);stroke-width:9;fill:none"/><circle cx="40" cy="40" r="34" style="stroke:${color};stroke-width:9;fill:none;stroke-linecap:round;${big ? '' : 'transform:rotate(-90deg);transform-origin:center'}" stroke-dasharray="${d} ${c}" ${d ? '' : 'visibility="hidden"'}/></svg>`;
  }

  window.renderProg = function (key, progs, el) {
    const P = (progs || []).find((p) => p.key === key);
    if (!P) { el.innerHTML = '<div class="card empty">Data tidak ditemukan.</div>'; return; }
    const f = ST[key] || (ST[key] = { ultg: '', gi: '', only: false, q: '' });
    // kolom yang benar-benar terisi
    const used = P.items.map((_, i) => P.rows.some((r) => r.st[i] != null));
    const items = P.items.map((n, i) => ({ n, i })).filter((it) => used[it.i]);
    const empty = P.items.filter((_, i) => !used[i]);
    let rows = P.rows.filter((r) => (!f.ultg || r.ultg === f.ultg) && (!f.gi || r.gi === f.gi));
    if (f.only) rows = rows.filter((r) => items.some((it) => cls(r.st[it.i]) !== 'done'));
    if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter((r) => [r.gi, r.bay, r.ultg, r.ket].join(' ').toLowerCase().includes(q)); }
    const base = P.rows.filter((r) => (!f.ultg || r.ultg === f.ultg) && (!f.gi || r.gi === f.gi));
    const cells = base.flatMap((r) => items.map((it) => cls(r.st[it.i])));
    const done = cells.filter((c) => c === 'done').length, todo = cells.filter((c) => c === 'todo').length;
    const pct = cells.length ? done / cells.length * 100 : 0;
    const ultgs = [...new Set(P.rows.map((r) => r.ultg).filter(Boolean))].sort();
    const gis = [...new Set(P.rows.filter((r) => !f.ultg || r.ultg === f.ultg).map((r) => r.gi))].sort();
    const col = (p) => (p >= 100 ? 'var(--c2)' : p >= 50 ? 'var(--c3)' : 'var(--c5)');

    // per item
    const itemCards = items.map((it) => {
      const v = base.map((r) => cls(r.st[it.i])); const d = v.filter((c) => c === 'done').length, t = v.filter((c) => c !== 'na').length || v.length;
      const p = t ? d / t * 100 : 0;
      return `<div class="card p-item">${ring(p, col(p))}<div><small class="eyebrow muted">${esc(it.n)}</small><div class="big" style="color:${col(p)}">${Math.round(p)}%</div>
        <p class="sub"><b>${nf.format(d)}</b> selesai · <b class="c5">${nf.format(v.filter((c) => c === 'todo').length)}</b> belum dari ${nf.format(v.length)} bay</p></div></div>`;
    }).join('');

    // per GI
    const byGi = new Map();
    base.forEach((r) => { const g = byGi.get(r.gi) || { gi: r.gi, ultg: r.ultg, d: 0, n: 0, bay: 0 }; g.bay++; items.forEach((it) => { const c = cls(r.st[it.i]); g.n++; if (c === 'done') g.d++; }); byGi.set(r.gi, g); });
    const giList = [...byGi.values()].sort((a, b) => a.d / a.n - b.d / b.n || a.gi.localeCompare(b.gi));
    const giHtml = giList.map((g) => {
      const p = g.n ? g.d / g.n * 100 : 0;
      return `<button class="p-gi${f.gi === g.gi ? ' on' : ''}" data-gi="${esc(g.gi)}"><div class="l"><span>${esc(short(g.gi))} <small>${esc(g.ultg || '')} · ${g.bay} bay</small></span><b style="color:${col(p)}">${Math.round(p)}%</b></div>
        <div class="bar"><i style="width:${p}%;background:${col(p)}"></i></div></button>`;
    }).join('');

    // per ULTG
    const ultgHtml = ultgs.map((u) => {
      const rs = P.rows.filter((r) => r.ultg === u); const c = rs.flatMap((r) => items.map((it) => cls(r.st[it.i])));
      const d = c.filter((x) => x === 'done').length, p = c.length ? d / c.length * 100 : 0;
      return `<button class="p-ultg${f.ultg === u ? ' on' : ''}" data-u="${esc(u)}"><small>ULTG ${esc(u)}</small><b style="color:${col(p)}">${Math.round(p)}%</b><span>${nf.format(d)} / ${nf.format(c.length)} pekerjaan · ${new Set(rs.map((r) => r.gi)).size} GI</span></button>`;
    }).join('');

    const pill = (v, plan) => { const c = cls(v); return `<span class="st ${c}" ${plan ? `title="Rencana: ${esc(plan)}"` : ''}>${esc(c === 'other' ? v : LB[c])}</span>`; };
    const tbl = rows.map((r) => `<tr><td>${esc(r.ultg || '—')}</td><td>${esc(r.gi)}</td><td>${esc(r.bay || '—')}</td>${items.map((it) => `<td class="c">${pill(r.st[it.i], r.plan[it.i])}</td>`).join('')}<td class="w">${esc(r.ket || '')}</td></tr>`).join('');

    el.innerHTML = `
      <section class="kpi-band">
        <div class="card gauge-card">
          <div class="gauge-wrap">${ring(pct, col(pct), true)}<div class="gauge-txt"><b style="color:${col(pct)}">${cells.length ? Math.round(pct) + '%' : '—'}</b><small>REALISASI</small></div></div>
          <div class="gauge-side"><small class="eyebrow">PROGRAM KERJA 2027</small><h2>${esc(P.judul)}</h2>
            <p>${nf.format(base.length)} bay · ${new Set(base.map((r) => r.gi)).size} gardu induk · ${items.length} jenis pekerjaan</p>
            <p class="sub">${nf.format(done)} selesai · ${nf.format(todo)} belum dari ${nf.format(cells.length)} pekerjaan${f.ultg || f.gi ? ' (sesuai filter)' : ''}</p></div>
        </div>
        <div class="stats p-ultgs">${ultgHtml}</div>
      </section>
      <section class="p-items">${itemCards || '<div class="card empty">Belum ada kolom status yang terisi.</div>'}</section>
      ${empty.length ? `<p class="sub p-note">Kolom belum diisi di sheet: ${empty.map(esc).join(', ')}.</p>` : ''}
      <section class="card"><div class="sec-h"><h2>🗺 Peta Progres per Gardu Induk</h2><small>Warna = % realisasi · label = cuaca saat ini · klik titik untuk detail, klik 2x untuk filter</small></div>
        <div class="map-leg"><span><i style="background:var(--c2)"></i>100%</span><span><i style="background:var(--c3)"></i>50–99%</span><span><i style="background:var(--c5)"></i>&lt; 50%</span></div>
        <div id="p-map" class="p-map"></div></section>
      <section class="grid2 p-grid">
        <div class="card"><div class="sec-h"><h2>Progres per Gardu Induk</h2><small>Terendah di atas · klik untuk filter</small></div><div class="p-gis">${giHtml}</div></div>
        <div class="card"><div class="sec-h"><h2>Daftar Bay</h2>
          <div class="p-tools"><select id="p-ultg"><option value="">SEMUA ULTG</option>${ultgs.map((u) => `<option ${u === f.ultg ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>
          <select id="p-gi"><option value="">SEMUA GI</option>${gis.map((g) => `<option value="${esc(g)}" ${g === f.gi ? 'selected' : ''}>${esc(short(g))}</option>`).join('')}</select>
          <input id="p-q" type="search" placeholder="Cari bay…" value="${esc(f.q)}">
          <label class="tog"><input type="checkbox" id="p-only" ${f.only ? 'checked' : ''}> Hanya yang belum selesai</label>
          <button class="btn" id="p-csv">⇩ CSV</button></div></div>
          <div class="tablewrap"><table class="tbl p-tbl"><thead><tr><th>ULTG</th><th>Gardu Induk</th><th>Bay</th>${items.map((it) => `<th class="c">${esc(it.n)}</th>`).join('')}<th>Keterangan</th></tr></thead>
          <tbody>${tbl || `<tr><td colspan="${items.length + 4}" class="empty">Tidak ada bay untuk filter ini.</td></tr>`}</tbody></table></div>
          <p class="sub" style="margin-top:8px">${nf.format(rows.length)} baris · sumber sheet "${esc(P.sheet)}"</p></div>
      </section>`;
    const di = document.getElementById('data-info'); if (di) di.textContent = `${P.live ? 'Live Google Sheets' : 'Data cadangan'} · ${P.judul} · ${base.length} bay · realisasi ${cells.length ? Math.round(pct) : 0}%`;
    const rer = () => window.renderProg(key, progs, el);
    // peta
    if (pmap) { pmap.remove(); pmap = null; }
    const mel = el.querySelector('#p-map');
    if (!window.L) mel.innerHTML = '<div class="empty">Peta tidak dapat dimuat (tidak ada koneksi ke server peta).</div>';
    else {
      const dark = document.documentElement.dataset.theme !== 'light';
      pmap = L.map(mel, { scrollWheelZoom: false });
      window.addBaseLayers(pmap);
      const C2 = window.GI_COORDS || {}, pts = [], css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
      giList.forEach((g) => {
        const c = C2[g.gi]; if (!c) return;
        const p = g.n ? g.d / g.n * 100 : 0, cl = css(p >= 100 ? '--c2' : p >= 50 ? '--c3' : '--c5');
        const m = L.circleMarker(c, { radius: 7 + Math.sqrt(g.bay) * 2, color: cl, fillColor: cl, fillOpacity: .8, weight: f.gi === g.gi ? 4 : 2 }).addTo(pmap);
        const X = window.ASDIG_WX, w = X && X.WX.byGi[g.gi];
        if (w) { const ri = X.wxRisk(w); m.bindTooltip(`${X.wxInfo(w.code)[0]} ${Math.round(w.temp)}°${ri >= 2 ? ' ⚠' : ''}`, { permanent: true, direction: 'top', offset: [0, -8], className: 'wx-tip' + (ri >= 2 ? ' risk' : '') }); }
        m.bindPopup(`<b>${esc(g.gi)}</b><br>Realisasi ${Math.round(p)}% (${g.d}/${g.n} pekerjaan, ${g.bay} bay)${w ? `<br>${window.ASDIG_WX.wxInfo(w.code)[0]} ${esc(window.ASDIG_WX.wxInfo(w.code)[1])} · ${Math.round(w.temp)}°C · angin ${Math.round(w.wind)} km/j · hujan ${w.pop6 ?? 0}%` : ''}`);
        m.on('dblclick', () => { f.gi = f.gi === g.gi ? '' : g.gi; rer(); });
        pts.push(c);
      });
      if (pts.length) pmap.fitBounds(pts, { padding: [30, 30], maxZoom: 12 });
      setTimeout(() => pmap && pmap.invalidateSize(), 60);
    }
    el.querySelectorAll('.p-gi').forEach((b) => b.onclick = () => { f.gi = f.gi === b.dataset.gi ? '' : b.dataset.gi; rer(); });
    el.querySelectorAll('.p-ultg').forEach((b) => b.onclick = () => { f.ultg = f.ultg === b.dataset.u ? '' : b.dataset.u; f.gi = ''; rer(); });
    el.querySelector('#p-ultg').onchange = (e) => { f.ultg = e.target.value; f.gi = ''; rer(); };
    el.querySelector('#p-gi').onchange = (e) => { f.gi = e.target.value; rer(); };
    el.querySelector('#p-only').onchange = (e) => { f.only = e.target.checked; rer(); };
    const qi = el.querySelector('#p-q'); qi.oninput = () => { clearTimeout(qi._t); qi._t = setTimeout(() => { f.q = qi.value; rer(); const n = el.querySelector('#p-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
    el.querySelector('#p-csv').onclick = () => {
      const q = (v) => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const lines = [['ULTG', 'GARDU INDUK', 'BAY', ...items.map((it) => it.n), 'KETERANGAN'].map(q).join(',')]
        .concat(rows.map((r) => [r.ultg, r.gi, r.bay, ...items.map((it) => r.st[it.i]), r.ket].map(q).join(',')));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv' }));
      a.download = `${P.judul.replace(/\W+/g, '_')}.csv`; a.click(); URL.revokeObjectURL(a.href);
    };
  };
})();
