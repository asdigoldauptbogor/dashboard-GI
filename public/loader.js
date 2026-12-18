/* Pemuat data Dashboard ASDIG: membaca Google Sheets "DASHBOARD ASDIG" (CSV),
   jika gagal memakai data cadangan data.js + prog-data.js */
(function () {
  'use strict';
  const C = window.AHI_CONFIG || {};
  const UPT = C.upt || 'UPT BOGOR';
  const MONTHS = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const ALIAS = { AGS: 7, AGST: 7, AGU: 7, AGT: 7, SEPT: 8, SEP: 8, OKT: 9, OCT: 9, NOV: 10, DES: 11, DEC: 11, JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7 };

  function parseCSV(t) {
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  const norm = (h) => String(h == null ? '' : h).replace(/\s+/g, ' ').trim().toUpperCase();
  const s = (v) => { v = String(v == null ? '' : v).replace(/\r/g, '').trim(); return ['', '-', '#N/A', 'NONE', '#REF!', '#VALUE!', '#DIV/0!', 'N/A'].includes(v.toUpperCase()) ? null : v; };
  const lv = (v) => { const m = /^\s*([1-5])\s*[-–]/.exec(v || '') || /^\s*([1-5])\s*$/.exec(v || ''); return m ? +m[1] : null; };
  const num = (v) => { v = s(v); if (v == null) return null; const n = Number(v.replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; };
  function tinjut(v) {
    v = s(v); if (!v) return null; const l = v.toLowerCase();
    if (l.includes('pemant')) return 'Pemantauan IL1 & IL2 (Trending)';
    if (l.includes('ganti')) return 'Penggantian Aset';
    if (l.includes('treat') || l.includes('perbaik')) return 'Treatment / Perbaikan';
    if (l.includes('uji')) return 'Uji Ulang';
    return v;
  }
  function target(v) {
    v = s(v); if (!v) return null;
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v); if (m) return m[0];
    return v;
  }
  const PEMICU = [['DGA', /dga/], ['Tahanan isolasi', /tahanan isolasi|index polarisasi/], ['Tahanan kontak', /tahanan kontak/], ['Gas SF6', /sf6/],
    ['Thermovisi', /thermovisi/], ['Tan delta', /tan delta|tangen delta|tandelta/], ['Karakteristik minyak', /karakteristik minyak|tegangan antar muka|kadar air|keasaman|tegangan tembus/],
    ['Kondisi fisik', /kondisi fisik|pemeriksaan|level minyak|rod|korosi|retak/], ['Kerja mekanik', /closing|opening|keserempakan|waktu/]];
  function pk(t) { if (!t) return []; const l = t.toLowerCase(); const k = PEMICU.filter(([, p]) => p.test(l)).map(([n]) => n); return k.length ? k : ['Lainnya']; }
  window.AHI_PEMICU_KAT = pk;

  function monthOf(text) {
    const u = norm(text); const m = /^([A-Z]+)\.?\s*'?(\d{2,4})?$/.exec(u); if (!m) return null;
    let i = MONTHS.indexOf(m[1]); if (i < 0 && ALIAS[m[1]] != null) i = ALIAS[m[1]]; if (i < 0) return null;
    let y = m[2] ? +m[2] : null; if (y != null && y < 100) y += 2000;
    return { m: i, y };
  }

  const coord = (gi) => { const c = (window.GI_COORDS || {})[gi]; return c ? { lat: c[0], lon: c[1] } : { lat: null, lon: null }; };

  /* ---------- sheet 1. AHI MTU ---------- */
  const BLOCK = { 'AHI': 'sys', 'JUMLAH PARAMETER PEMICU': 'jml', 'PARAMETER PEMICU': 'pemSys', 'JUMLAH SUB SISTEM PEMICU': 'jmlSub', 'KUALITAS DATA': 'kual',
    'PARAMETER PEMICU (EVALUASI)': 'pemEval', 'RENCANA TINDAK LANJUT POWER INSPECT': 'rencana', 'RENCANA TINDAK LANJUT': 'rencana', 'TARGET PENYELESAIN': 'target',
    'TARGET PENYELESAIAN': 'target', 'AHI SETELAH EVALUASI': 'eval', 'KATEGORI TINJUT': 'tinjut' };
  function buildAset(rows) {
    const hi = rows.findIndex((r) => r.some((c) => norm(c) === 'TECHIDENTNO'));
    if (hi < 0) throw new Error('Kolom TECHIDENTNO tidak ditemukan di sheet 1. AHI MTU');
    const H = rows[hi].map(norm);
    // baris label bulan (di atas header)
    let starts = [];
    for (let r = 0; r < hi && !starts.length; r++) rows[r].forEach((c, i) => { const mo = monthOf(c); if (mo) starts.push({ i, ...mo }); });
    if (!starts.length) throw new Error('Label bulan (mis. "November 2026") tidak ditemukan di atas header');
    starts.sort((a, b) => a.i - b.i);
    const blocks = starts.map((st, k) => {
      const end = k + 1 < starts.length ? starts[k + 1].i : H.length;
      const col = {};
      for (let i = st.i; i < end; i++) { const key = BLOCK[H[i]]; if (!key) { if (k + 1 === starts.length) break; continue; } if (col[key] == null) col[key] = i; }
      return { ...st, end: Math.max(...Object.values(col)) + 1, col };
    });
    // tahun yang kosong: ikut blok sebelumnya / tahun berjalan
    blocks.forEach((b, k) => { if (b.y == null) b.y = k ? blocks[k - 1].y + (b.m < blocks[k - 1].m ? 1 : 0) : new Date().getFullYear(); });
    blocks.sort((a, b) => a.y * 12 + a.m - (b.y * 12 + b.m));
    const inBlock = (i) => blocks.some((b) => i >= b.i && i < b.end);
    const find = (...cands) => { for (const c of cands) { const i = H.findIndex((h, j) => h === c && !inBlock(j)); if (i >= 0) return i; } return -1; };
    const I = {
      id: find('TECHIDENTNO'), mtu: find('MTU'), ultg: find('ULTG'), upt: find('NAMAUPT', 'UPT'), gi: find('NAMAGI', 'GARDU INDUK'), bay: find('BAY/PENGHANTAR', 'BAY', 'BAY_PENGHANTAR'),
      fasa: find('PHASA', 'FASA'), teg: find('TEG_OPRS', 'TEG'), merk: find('MERK'), tipe: find('TIPE'), tgl: find('TGL_OPRS'), tahun: find('THN BUAT', 'TAHUN BUAT', 'THN_BUAT'),
      buatan: find('BUATAN'), usia: find('USIA'), ahiBA: find('AHI UNTUK BA'), kritikal: find('GI KRITIKAL'), tierBay: find('TIER BAY'), tier: find('TIER GI'),
      sub: find('SUBSISTEM', 'SUB SISTEM'), usiak: find('STATUS USIA', 'KATEGORI USIA'), hartrans: find('HARTRANS')
    };
    const g = (r, k) => (I[k] >= 0 ? r[I[k]] : null);
    const assets = [];
    for (const r of rows.slice(hi + 1)) {
      if (!s(g(r, 'id'))) continue;
      if (I.upt >= 0 && s(g(r, 'upt')) && s(g(r, 'upt')) !== UPT) continue;
      const gi = s(g(r, 'gi'));
      const h = blocks.map((b) => [lv(r[b.col.sys]), lv(r[b.col.eval])]);
      const det = blocks.map((b) => ({ pemSys: s(r[b.col.pemSys]), pemEval: s(r[b.col.pemEval]), rencana: s(r[b.col.rencana]), target: target(r[b.col.target]),
        tinjut: tinjut(r[b.col.tinjut]), kual: s(r[b.col.kual]), jml: num(r[b.col.jml]) }));
      assets.push({ id: s(g(r, 'id')), mtu: s(g(r, 'mtu')), ultg: s(g(r, 'ultg')), gi, bay: s(g(r, 'bay')), fasa: s(g(r, 'fasa')), teg: num(g(r, 'teg')),
        merk: s(g(r, 'merk')), tipe: s(g(r, 'tipe')), tgl: s(g(r, 'tgl')), tahun: num(g(r, 'tahun')), buatan: s(g(r, 'buatan')), usia: num(g(r, 'usia')),
        usiak: s(g(r, 'usiak')), tier: s(g(r, 'tier')), tierBay: s(g(r, 'tierBay')), sub: s(g(r, 'sub')), hartrans: s(g(r, 'hartrans')),
        kritikal: s(g(r, 'kritikal')), ahiBA: lv(g(r, 'ahiBA')), h, det, ...coord(gi) });
    }
    if (!assets.length) throw new Error(`Tidak ada baris ${UPT} di sheet 1. AHI MTU`);
    // bulan terakhir yang benar-benar berisi data
    let last = blocks.length - 1;
    while (last > 0 && !assets.some((a) => a.h[last][0] || a.h[last][1])) last--;
    const keep = last + 1;
    assets.forEach((a) => { a.h = a.h.slice(0, keep); a.det = a.det.slice(0, keep); });
    const bl = blocks.slice(0, keep);
    return { assets, months: bl.map((b) => SHORT[b.m]), monthsFull: bl.map((b) => MONTHS[b.m].charAt(0) + MONTHS[b.m].slice(1).toLowerCase() + ' ' + b.y) };
  }

  /* ---------- sheet LOKASI GARDU INDUK ---------- */
  function buildLokasi(rows) {
    const hi = rows.findIndex((r) => r.some((c) => norm(c) === 'LATITUDE'));
    if (hi < 0) throw new Error('Kolom Latitude tidak ditemukan di sheet LOKASI GARDU INDUK');
    const H = rows[hi].map(norm), H2 = (rows[hi + 1] || []).map(norm);
    const f = (re) => H.findIndex((h) => re.test(h));
    const I = { gi: f(/^NAMA GI/), ultg: f(/^ULTG$/), jenis: f(/^JENIS/), teg: f(/^TEGANGAN/), tgl: f(/^TANGGAL OPERASI/), status: f(/^STATUS OPERASI/),
      milik: f(/^STATUS KEPEMILIKAN/), lat: f(/^LATITUDE/), lon: f(/^LONGITUDE/) };
    const sub = (re) => H2.findIndex((h) => re.test(h));
    const J = { desa: sub(/DESA|KEL/), kec: sub(/^KEC/), kab: sub(/^KAB|KOTA/), prov: sub(/^PROV/) };
    const start = H2.some(Boolean) ? hi + 2 : hi + 1;
    const out = [];
    rows.slice(start).forEach((r) => {
      const gi = s(r[I.gi]); const lat = num(r[I.lat]), lon = num(r[I.lon]); if (!gi) return;
      const o = { gi, lat, lon }; ['ultg', 'jenis', 'teg', 'tgl', 'status', 'milik'].forEach((k) => { o[k] = I[k] >= 0 ? s(r[I[k]]) : null; });
      Object.entries(J).forEach(([k, i]) => { o[k] = i >= 0 ? s(r[i]) : null; });
      out.push(o);
    });
    return out;
  }
  function applyLokasi(list) {
    const C2 = window.GI_COORDS = window.GI_COORDS || {};
    (list || []).forEach((o) => { if (o.lat != null && o.lon != null && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180) C2[o.gi] = [o.lat, o.lon]; });
  }

  /* ---------- sheet program kerja / pengujian ---------- */
  function buildProg(rows, meta) {
    const hi = rows.findIndex((r) => r.some((c) => norm(c) === 'GARDU INDUK' || norm(c) === 'NAMAGI'));
    if (hi < 0) throw new Error('Kolom GARDU INDUK tidak ditemukan di sheet ' + meta.nama);
    const H = rows[hi].map(norm), raw = rows[hi].map((h) => String(h || '').replace(/\s+/g, ' ').trim());
    const fix = { ULTG: 'ultg', 'GARDU INDUK': 'gi', NAMAGI: 'gi', BAY: 'bay', 'BAY/PENGHANTAR': 'bay', KETERANGAN: 'ket' };
    const F = {}; H.forEach((h, i) => { if (fix[h] && F[fix[h]] == null) F[fix[h]] = i; });
    const data = rows.slice(hi + 1).filter((r) => s(r[F.gi]));
    const cols = H.map((h, i) => ({ h, i, name: raw[i] })).filter((c) => c.h && !fix[c.h]);
    // pasangan Rencana X / Realisasi X
    const items = [];
    cols.forEach((c) => {
      if (/^RENCANA\b/.test(c.h)) return;
      const base = c.h.replace(/^REALISASI\s*/, '');
      const plan = cols.find((p) => /^RENCANA\b/.test(p.h) && p.h.replace(/^RENCANA\s*/, '') === base);
      const name = c.name.replace(/^Realisasi\s*/i, '').replace(/^SEMETER/i, 'SEMESTER');
      items.push({ name: name.charAt(0).toUpperCase() + name.slice(1), i: c.i, plan: plan ? plan.i : null });
    });
    const out = data.map((r) => ({ ultg: s(r[F.ultg]), gi: s(r[F.gi]), bay: s(r[F.bay]), ket: F.ket != null ? s(r[F.ket]) : null,
      st: items.map((it) => s(r[it.i])), plan: items.map((it) => (it.plan != null ? s(r[it.plan]) : null)) }));
    return { key: meta.key, judul: meta.judul || meta.nama, sheet: meta.nama, items: items.map((it) => it.name), rows: out };
  }

  /* ---------- pengambilan data ---------- */
  function urlFor(sh) {
    if (C.pubId) return `https://docs.google.com/spreadsheets/d/e/${C.pubId}/pub?gid=${sh.gid}&single=true&output=csv`;
    if (C.spreadsheetId) return `https://docs.google.com/spreadsheets/d/${C.spreadsheetId}/gviz/tq?tqx=out:csv&headers=0&gid=${sh.gid}`;
    return null;
  }
  const fetchText = async (url) => {
    const u = url + (url.includes('?') ? '&' : '?') + '_=' + Date.now();
    const res = await fetch(u, { cache: 'no-store' }); if (!res.ok) throw new Error('HTTP ' + res.status);
    const t = await res.text(); if (/^\s*<(!doctype|html)/i.test(t)) throw new Error('sheet belum dipublikasikan / tidak publik'); return t;
  };
  const loadScript = (src) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => no(new Error('Gagal memuat ' + src)); document.body.append(e); });
  const hash = (t) => { let h = 0; for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) | 0; return h + ':' + t.length; };

  async function start() {
    const SH = C.sheets || {}; let data = null, prog = null, lastHash = null; const errs = [], hashes = {};
    let lokasi = null;
    if (SH.lokasi && urlFor(SH.lokasi)) {
      try { const t = await fetchText(urlFor(SH.lokasi)); hashes.lokasi = hash(t); lokasi = buildLokasi(parseCSV(t)); lokasi.live = true; }
      catch (e) { console.warn('Sheet lokasi gagal:', e); errs.push('Lokasi: ' + e.message); }
    }
    if (!lokasi) { await loadScript('lokasi-data.js').catch(() => null); lokasi = window.LOKASI_RAW ? buildLokasi(window.LOKASI_RAW) : []; }
    applyLokasi(lokasi);
    const asetUrl = SH.aset && urlFor(SH.aset);
    if (asetUrl) {
      try {
        const t = await fetchText(asetUrl); const A = buildAset(parseCSV(t)); lastHash = hash(t);
        data = { upt: UPT, months: A.months, monthsFull: A.monthsFull, assets: A.assets, live: true,
          dibuat: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB', sumber: 'Google Sheets DASHBOARD ASDIG (live, ' + (C.pubId ? 'CSV publikasi' : 'link biasa') + ')', mode: C.pubId ? 'pub' : 'gviz' };
      } catch (e) { console.warn('Sheet AHI gagal:', e); errs.push('AHI: ' + e.message); }
      prog = await Promise.all((SH.program || []).map(async (m) => {
        try { const t = await fetchText(urlFor(m)); hashes[m.key] = hash(t); const p = buildProg(parseCSV(t), m); p.live = true; return p; }
        catch (e) { console.warn('Sheet program gagal:', m.nama, e); errs.push(m.judul + ': ' + e.message); return null; }
      }));
    }
    if (!data) { await loadScript('data.js'); data = window.AHI_DATA; if (data && errs.length) data.sumber += ' · ⚠ ' + errs.join('; '); }
    if (!prog || prog.some((p) => !p)) {
      await loadScript('prog-data.js').catch(() => null);
      const fb = (window.PROG_RAW || []).map((p) => buildProg(p.rows, p));
      prog = (SH.program || fb).map((m, i) => (prog && prog[i]) || fb.find((p) => p.key === m.key)).filter(Boolean);
    }
    data.prog = prog;
    data.lokasi = lokasi;
    if (!data.live) data.assets.forEach((r) => { const c = (window.GI_COORDS || {})[r.gi]; if (c) { r.lat = c[0]; r.lon = c[1]; } });
    window.AHI_DATA = data;
    await loadScript('app.js');
    // pantau perubahan semua sheet; bila ada yang berubah, muat ulang dengan tetap di tab yang sama
    if ((lastHash || Object.keys(hashes).length) && C.refreshMenit) {
      setInterval(async () => {
        try {
          if (lastHash && hash(await fetchText(asetUrl)) !== lastHash) return location.reload();
          if (hashes.lokasi && hash(await fetchText(urlFor(SH.lokasi))) !== hashes.lokasi) return location.reload();
          for (const m of SH.program || []) { if (hashes[m.key] && hash(await fetchText(urlFor(m))) !== hashes[m.key]) return location.reload(); }
        } catch (e) { /* coba lagi nanti */ }
      }, C.refreshMenit * 60000);
    }
  }
  window.ASDIG_PARSE = { parseCSV, buildAset, buildProg, buildLokasi };
  if (!window.ASDIG_NO_START) start().catch((e) => { document.getElementById('data-info').textContent = 'Gagal memuat data: ' + e.message; });
})();
