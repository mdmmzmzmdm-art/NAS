import { createHash } from 'node:crypto';
import { verifyRequestOrigin } from '@netlify/identity';
import { posti, errore, corpo } from '../../src/server.mjs';
import { pulisci, PERCORSI } from '../../src/comune.mjs';
// Regate in compagnia: una sola chiamata scrive la propria posizione e legge quella degli altri. Non serve un account.
// I dati durano pochi secondi: "l/" chi aspetta o cerca una regata, "g/<codice>/" chi sta correndo
export const config = { path: '/api/regate', method: ['POST'], rateLimit: { windowLimit: 400, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
const VIVO = 10e3, VECCHIO = 60e3, cod = s => typeof s === 'string' && /^[a-z0-9]{4,12}$/.test(s) ? s : null, num = x => typeof x === 'number' && Number.isFinite(x) ? x : null, ID = /^[0-9a-f]{16}$/;
// tiene solo i campi previsti; il controllo dei valori lo ripete chi riceve
function filtra(o) {
  if (!o || typeof o !== 'object' || o.v !== 1) return null; const nick = pulisci(o.nick).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 16); if (!nick) return null;
  const sp = o.sp && typeof o.sp === 'object' && Object.hasOwn(PERCORSI, o.sp.id) ? { id: o.sp.id, ...Object.fromEntries(['tws', 'twd', 'gust', 'sea', 'cur', 'th', 'sm'].map(k => [k, num(o.sp[k])])) } : null;
  return { v: 1, nick, boat: o.boat === 'comet' ? 'comet' : 'elan', g: cod(o.g), host: o.host === true, sp, gr: Array.isArray(o.gr) ? o.gr.filter(x => typeof x === 'string' && ID.test(x)).slice(0, 8) : null, rt: num(o.rt), s: Array.isArray(o.s) && o.s.length === 9 ? o.s.map(num) : null };
}
export default async req => {
  try { verifyRequestOrigin(req); } catch { return errore(403, 'Richiesta non ammessa.'); }
  const d = await corpo(req); if (!d || typeof d.k !== 'string' || !/^[0-9a-f]{32}$/.test(d.k)) return errore(400, 'Dati non validi.');
  // il codice segreto resta a chi lo ha creato: agli altri arriva solo la sua impronta, cosi' nessuno puo' scrivere al posto tuo
  const st = posti(), io = createHash('sha256').update(d.k).digest('hex').slice(0, 16), ora = Date.now();
  if (d.via) { const g = cod(d.g); await Promise.all([st.delete('l/' + io), g && st.delete(`g/${g}/${io}`)]); return Response.json({ io, qui: [] }); }
  const o = filtra(d.o), corre = !!(o && o.g && o.s), inizio = corre && (o.s[0] ?? 0) < 45, scrivi = [];
  if (corre) scrivi.push(st.setJSON(`g/${o.g}/${io}`, { t: ora, o })); if (o && (!corre || inizio && o.host)) scrivi.push(st.setJSON('l/' + io, { t: ora, o })); await Promise.all(scrivi);
  const dove = corre ? inizio ? [`g/${o.g}/`, 'l/'] : [`g/${o.g}/`] : ['l/'], M = new Map();
  await Promise.all(dove.map(async prefix => { const { blobs } = await st.list({ prefix }); await Promise.all(blobs.slice(0, 80).map(async b => { const id = b.key.slice(prefix.length); if (id === io || !ID.test(id)) return; const q = await st.get(b.key, { type: 'json' }); if (!q) return; const eta = ora - q.t; if (eta > VECCHIO) return st.delete(b.key); if (eta > VIVO) return; if (!M.has(id) || M.get(id).eta > eta) M.set(id, { id, eta: Math.max(0, eta), o: q.o }); })); }));
  // ogni tanto toglie quello che resta delle regate finite
  if (Math.random() < .01) { const { blobs } = await st.list({ prefix: 'g/' }); await Promise.all(blobs.slice(0, 100).map(async b => { const q = await st.get(b.key, { type: 'json' }); if (q && ora - q.t > VECCHIO) await st.delete(b.key); })); }
  return Response.json({ io, qui: [...M.values()] }, { headers: { 'cache-control': 'no-store' } });
};
