/*
 * Login untuk Dashboard AHI (Vercel Routing Middleware).
 * Semua halaman & file data hanya bisa dibuka setelah login.
 *
 * Atur di Vercel → Project → Settings → Environment Variables:
 *   DASH_USERS  = "admin:PasswordKuat123, ultgbogor:Rahasia456"   (pisahkan dengan koma, format user:password)
 *   DASH_SECRET = teks acak panjang (mis. 40 karakter) untuk menandatangani sesi
 * Lalu Redeploy.
 */
export const config = { matcher: '/:path*' };

const COOKIE = 'ahi_session';
const HOURS = 12;
const PUBLIC_PATHS = new Set(['/switchyard.svg', '/favicon.ico']);
const enc = new TextEncoder();

function users() {
  const map = new Map();
  String(process.env.DASH_USERS || '').split(',').forEach((pair) => {
    const i = pair.indexOf(':');
    if (i > 0) map.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  });
  return map;
}
async function sign(text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(process.env.DASH_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function getCookie(req, name) {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}
async function validSession(req) {
  const v = getCookie(req, COOKIE); if (!v) return null;
  const [user, exp, sig] = v.split('.');
  if (!user || !exp || !sig || Date.now() > Number(exp)) return null;
  if (!users().has(user)) return null;
  return safeEqual(sig, await sign(`${user}.${exp}`)) ? user : null;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loginPage(msg, next, status = 401) {
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Login · AHI UPT Bogor</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230b1a36'/><path d='M18 3 7 18h8l-2 11 12-16h-9l2-10z' fill='%23facc15'/></svg>">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.5 "Segoe UI",system-ui,sans-serif;color:#e8eefc;
background:linear-gradient(180deg,rgba(5,10,22,.55),rgba(5,10,22,.35)),url("/switchyard.svg") center bottom/cover no-repeat,#050a16;padding:16px}
.box{width:100%;max-width:380px;background:rgba(13,22,42,.78);backdrop-filter:blur(10px);border:1px solid rgba(91,143,240,.45);border-radius:16px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.5)}
.logo{width:56px;height:56px;border-radius:14px;background:linear-gradient(135deg,#1e6bff,#0b1a36);color:#facc15;display:grid;place-items:center;margin:0 auto 12px;box-shadow:0 0 22px rgba(250,204,21,.4)}
h1{font-size:20px;text-align:center;margin:0}p.s{text-align:center;color:#93a3c2;margin:4px 0 22px;font-size:13px}
label{display:block;font-size:12px;font-weight:700;letter-spacing:.06em;color:#93a3c2;margin:12px 0 6px}
input{width:100%;padding:11px 12px;border-radius:10px;border:1px solid rgba(80,105,160,.5);background:rgba(5,10,22,.6);color:#fff;font:inherit}
input:focus{outline:2px solid #1e6bff;border-color:transparent}
button{width:100%;margin-top:20px;padding:12px;border:0;border-radius:10px;background:#1e6bff;color:#fff;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 0 16px rgba(30,107,255,.5)}
.err{background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.5);color:#fecaca;padding:9px 12px;border-radius:10px;font-size:13px;margin-bottom:6px}
.f{text-align:center;color:#6b7a99;font-size:11.5px;margin-top:18px}
</style></head><body>
<form class="box" method="post" action="/login">
<div class="logo"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" fill="currentColor"/></svg></div>
<h1>Dashboard AHI Gardu Induk</h1><p class="s">PT PLN (Persero) · UPT Bogor</p>
${msg ? `<div class="err">${esc(msg)}</div>` : ''}
<input type="hidden" name="next" value="${esc(next || '/')}">
<label for="u">USERNAME</label><input id="u" name="username" autocomplete="username" required autofocus>
<label for="p">PASSWORD</label><input id="p" name="password" type="password" autocomplete="current-password" required>
<button type="submit">⚡ Masuk</button>
<div class="f">Akses terbatas untuk pegawai UPT Bogor</div>
</form></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (PUBLIC_PATHS.has(path)) return; // lanjut tanpa login

  if (!process.env.DASH_SECRET || users().size === 0) {
    return loginPage('Login belum diatur: isi DASH_USERS dan DASH_SECRET di Environment Variables Vercel, lalu Redeploy.', '/', 503);
  }

  if (path === '/logout') {
    return new Response(null, { status: 302, headers: { location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (path === '/login' && request.method === 'POST') {
    const form = await request.formData();
    const u = String(form.get('username') || '').trim(), p = String(form.get('password') || '');
    let next = String(form.get('next') || '/'); if (!next.startsWith('/') || next.startsWith('//')) next = '/';
    const want = users().get(u);
    if (!want || !safeEqual(p, want)) {
      await new Promise((r) => setTimeout(r, 600)); // perlambat tebak-tebakan password
      return loginPage('Username atau password salah.', next);
    }
    const exp = Date.now() + HOURS * 3600 * 1000;
    const token = `${u}.${exp}.${await sign(`${u}.${exp}`)}`;
    const headers = new Headers({ location: next, 'cache-control': 'no-store' });
    headers.append('set-cookie', `${COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${HOURS * 3600}; HttpOnly; Secure; SameSite=Lax`);
    headers.append('set-cookie', `ahi_user=${encodeURIComponent(u)}; Path=/; Max-Age=${HOURS * 3600}; Secure; SameSite=Lax`);
    return new Response(null, { status: 303, headers });
  }

  const user = await validSession(request);
  if (user) return; // sudah login → lanjut ke file yang diminta

  const isPage = path === '/' || path.endsWith('.html') || !path.includes('.');
  if (isPage) return loginPage('', path + url.search);
  return new Response('Perlu login', { status: 401, headers: { 'cache-control': 'no-store' } });
}
