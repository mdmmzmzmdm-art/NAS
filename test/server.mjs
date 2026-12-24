// Prova locale senza Netlify: finto servizio Identity + vere funzioni e vera libreria di accesso + archivio su disco.
// "npm test" esegue i controlli; "node test/server.mjs" lascia il sito aperto su http://localhost:8899
import http from 'node:http'; import { readFile, mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join, extname, normalize } from 'node:path'; import { AsyncLocalStorage } from 'node:async_hooks'; import { randomUUID, randomBytes } from 'node:crypto';
import { BlobsServer } from '@netlify/blobs/server'; import { setEnvironmentContext } from '@netlify/blobs';
const PORT = 8899, SITO = `http://localhost:${PORT}`, radice = new URL('../public/', import.meta.url).pathname, blob = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), 'vela-')), token: 'prova' }), { port } = await blob.start();
setEnvironmentContext({ edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: 'prova', siteID: 'prova' });
const als = new AsyncLocalStorage(); Object.defineProperty(globalThis, 'Netlify', { get: () => als.getStore() }); globalThis.netlifyIdentityContext = undefined;
const F = await Promise.all(['nickname', 'tempi', 'account'].map(n => import(`../netlify/functions/${n}.mjs`)));
const U = new Map(), T = new Map(); let auto = process.env.AUTO !== '0';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), pub = u => ({ id: u.id, email: u.email, user_metadata: u.meta, app_metadata: { provider: 'email' }, created_at: u.nato, confirmed_at: u.ok ? u.nato : null }), token = u => { const t = `${b64({ alg: 'none' })}.${b64({ sub: u.id, email: u.email, exp: Date.now() / 1000 + 3600 | 0, user_metadata: u.meta, app_metadata: {} })}.${randomBytes(6).toString('hex')}`; T.set(t, u); return { access_token: t, token_type: 'bearer', expires_in: 3600, refresh_token: randomUUID() }; };
async function identity(req, via) {
  if (via === '/ultimo') return new Response([...U.values()].at(-1)?.id || ''); const j = (o, s = 200) => Response.json(o, { status: s }), testo = req.method === 'GET' ? '' : await req.text(), chi = T.get((req.headers.get('authorization') || '').replace('Bearer ', ''));
  if (via === '/settings') return j({ external: { email: true }, autoconfirm: auto, disable_signup: false });
  if (via === '/signup') { const d = JSON.parse(testo); if (U.has(d.email)) return j({ code: 400, msg: 'A user with this email address has already been registered' }, 400); const u = { id: randomUUID(), email: d.email, pw: d.password, meta: d.data || {}, ok: auto, nato: new Date().toISOString() }; U.set(u.email, u); return j(pub(u)); }
  if (via === '/token') { const q = new URLSearchParams(testo || new URL(req.url).search), u = U.get(q.get('username')); if (!u || u.pw !== q.get('password')) return j({ error: 'invalid_grant', error_description: 'No user found with that email, or password invalid.' }, 400); if (!u.ok) return j({ error: 'invalid_grant', error_description: 'Email not confirmed' }, 400); return j(token(u)); }
  if (via === '/verify') { const d = JSON.parse(testo), u = [...U.values()].find(x => 'conf-' + x.id === d.token); if (!u) return j({ msg: 'invalid token' }, 404); u.ok = true; return j(token(u)); }
  if (via === '/user') return chi ? j(pub(chi)) : j({ msg: 'no' }, 401);
  if (via === '/logout') return new Response(null, { status: 204 });
  if (via.startsWith('/admin/users/') && req.method === 'DELETE') { for (const [k, u] of U) if (u.id === via.slice(13)) U.delete(k); return j({}); }
  return j({ msg: 'non previsto ' + via }, 404);
}
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain', '.pdf': 'application/pdf' }, csp = (await readFile(new URL('../netlify.toml', import.meta.url), 'utf8')).match(/Content-Security-Policy = "(.+)"/)[1];
async function rispondi(req) {
  const url = new URL(req.url), p = url.pathname; if (p.startsWith('/.netlify/identity')) return identity(req, p.slice(18));
  const f = F.find(m => m.config.path === p && m.config.method.includes(req.method));
  if (f) { const ck = Object.fromEntries((req.headers.get('cookie') || '').split('; ').filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; })), cookies = { get: n => ck[n], set() {}, delete() {} }; return als.run({ context: { url: SITO, cookies } }, async () => { globalThis.netlifyIdentityContext = p === '/api/account' ? { url: SITO + '/.netlify/identity', token: ck.nf_jwt } : undefined; try { return await f.default(req, { url, cookies }); } catch (e) { console.error(e); return new Response('errore interno', { status: 500 }); } }); }
  try { const n = normalize(p === '/' ? '/index.html' : p); return new Response(await readFile(join(radice, n)), { headers: { 'content-type': TIPI[extname(n)] || 'application/octet-stream', 'content-security-policy': csp } }); } catch { return new Response('Non trovato', { status: 404 }); }
}
http.createServer(async (q, r) => { const c = []; for await (const x of q) c.push(x); const a = await rispondi(new Request(SITO + q.url, { method: q.method, headers: Object.entries(q.headers).filter(([k]) => k !== 'connection').flatMap(([k, v]) => Array.isArray(v) ? v.map(x => [k, x]) : [[k, v]]), body: c.length ? Buffer.concat(c) : undefined })); r.writeHead(a.status, Object.fromEntries(a.headers)); r.end(Buffer.from(await a.arrayBuffer())); }).listen(PORT);
if (process.argv[2] === 'prova') {
  let ko = 0; const dico = (t, ok, x = '') => { console.log(ok ? 'ok ' : 'NO ', t, ok ? '' : x); if (!ok) ko++; };
  const nuovo = async (e, meta) => { await fetch(SITO + '/.netlify/identity/signup', { method: 'POST', body: JSON.stringify({ email: e, password: 'password-lunga', data: meta }) }); return (await (await fetch(SITO + '/.netlify/identity/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'password', username: e, password: 'password-lunga' }) })).json()).access_token; };
  const api = async (via, m, d, t, origin = SITO) => { const r = await fetch(SITO + '/api/' + via, { method: m, headers: { ...(t ? { cookie: 'nf_jwt=' + t } : {}), ...(origin ? { origin } : {}) }, body: d && JSON.stringify(d) }); return { s: r.status, j: await r.json().catch(() => null) }; };
  const a = await nuovo('a@prova.it'), b = await nuovo('b@prova.it'), G = { percorso: 'smarg', barca: 'elan', tempo: 3400, previsto: 3100, vento: 12, direzione: 60, automatico: .2 }; let r;
  r = await api('nickname', 'POST', { nickname: 'Bora' }); dico('senza accesso: rifiutato', r.s === 401, r.s);
  r = await api('nickname', 'POST', { nickname: 'Bora' }, a, 'https://altro.example'); dico('da un altro sito: rifiutato', r.s === 403, r.s);
  r = await api('nickname', 'POST', { nickname: '<b>x</b>' }, a); dico('nickname con codice: rifiutato', r.s === 400, r.s); r = await api('nickname', 'POST', { nickname: 'Vecia Bora' }, a); dico('nome di un avversario: rifiutato', r.s === 400, r.s);
  r = await api('tempi', 'POST', G, a); dico('tempo senza nickname: rifiutato', r.s === 409, r.s);
  r = [await api('nickname', 'POST', { nickname: 'Mario Vela' }, a), await api('nickname', 'POST', { nickname: 'mario_vela' }, b)]; dico('nickname già preso, scritto in modo diverso: rifiutato', r.map(x => x.s).sort().join() === '200,409', JSON.stringify(r)); const [t1, t2] = r[0].s === 200 ? [a, b] : [b, a];
  r = await api('nickname?libero=MARIO.VELA', 'GET'); dico('occupato', r.j.libero === false); r = await api('nickname', 'POST', { nickname: 'Lupo 7' }, t2); dico('secondo utente registrato', r.s === 200);
  r = await api('tempi', 'POST', G, t1); dico('tempo salvato', r.j?.salvato, JSON.stringify(r)); r = await api('tempi', 'POST', { ...G, tempo: 3600 }, t1); dico('tempo peggiore non sostituisce', r.j?.salvato === false); r = await api('tempi', 'POST', { ...G, tempo: 1000 }, t2); dico('tempo impossibile: rifiutato', r.s === 400); r = await api('tempi', 'POST', { ...G, percorso: '__proto__' }, t2); dico('percorso falso: rifiutato', r.s === 400); await api('tempi', 'POST', { ...G, tempo: 3300 }, t2);
  r = await api('tempi?percorso=smarg&barca=elan', 'GET'); dico('classifica in ordine', r.j.tempi.map(x => x.nickname)[0] === 'Lupo 7' && r.j.tempi.length === 2, JSON.stringify(r.j)); dico('nessuna email in classifica', !JSON.stringify(r.j).includes('@'));
  await api('nickname', 'POST', { nickname: 'Lupo Nove' }, t2); r = await api('tempi?percorso=smarg&barca=elan', 'GET'); dico('nickname cambiato anche in classifica', r.j.tempi[0].nickname === 'Lupo Nove'); r = await api('nickname?libero=Lupo%207', 'GET'); dico('vecchio nickname di nuovo libero', r.j.libero === true);
  r = await api('account', 'DELETE', undefined, t2); dico('account eliminato', r.s === 200, JSON.stringify(r)); r = await api('tempi?percorso=smarg&barca=elan', 'GET'); dico('tempi eliminati', r.j.tempi.length === 1); r = await api('nickname?libero=Lupo%20Nove', 'GET'); dico('nickname liberato', r.j.libero === true);
  console.log(ko ? ko + ' controlli falliti' : 'Tutto a posto'); process.exit(ko ? 1 : 0);
} else console.log('Sito di prova su ' + SITO);
