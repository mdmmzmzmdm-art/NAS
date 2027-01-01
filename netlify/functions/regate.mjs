import { createHash } from 'node:crypto';
import { verifyRequestOrigin } from '@netlify/identity';
import { posti, errore, corpo } from '../../src/server.mjs';
import { pulisci, PERCORSI, BARCHE } from '../../src/comune.mjs';
// Regate in compagnia: una sola chiamata scrive la propria posizione e legge quella degli altri. Non serve un account.
// I dati durano pochi secondi: "l/" chi aspetta o cerca una regata, "g/<codice>/" chi sta correndo
export const config = { path: '/api/regate', method: ['POST'], rateLimit: { windowLimit: 400, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
const VIVO = 15e3, VECCHIO = 60e3, cod = s => typeof s === 'string' && /^[a-z0-9]{4,12}$/.test(s) ? s : null, num = x => typeof x === 'number' && Number.isFinite(x) ? x : null, ID = /^[0-9a-f]{16}$/;
// tiene solo i campi previsti; il controllo dei valori lo ripete chi riceve
function filtra(o) {
  if (!o || typeof o !== 'object' || o.v !== 1) return null; const nick = pulisci(o.nick).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 16); if (!nick) return null;
  const sp = o.sp && typeof o.sp === 'object' && Object.hasOwn(PERCORSI, o.sp.id) ? { id: o.sp.id, ...Object.fromEntries(['tws', 'twd', 'gust', 'sea', 'cur', 'th', 'sm'].map(k => [k, num(o.sp[k])])) } : null;
  return { v: 1, ve: typeof o.ve === 'string' && /^\d{1,3}\.\d{1,3}$/.test(o.ve) ? o.ve : null, nick, boat: Object.hasOwn(BARCHE, o.boat) ? o.boat : 'elan', g: cod(o.g), host: o.host === true, sp, gr: Array.isArray(o.gr) ? o.gr.filter(x => typeof x === 'string' && ID.test(x)).slice(0, 8) : null, rt: num(o.rt), s: Array.isArray(o.s) && o.s.length === 9 ? o.s.map(num) : null };
}
export default async req => {
  try { verifyRequestOrigin(req); } catch { return errore(403, 'Richiesta non ammessa.'); }
  const d = await corpo(req); if (!d || typeof d.k !== 'string' || !/^[0-9a-f]{32}$/.test(d.k)) return errore(400, 'Dati non validi.');
  // il codice segreto resta a chi lo ha creato: agli altri arriva solo la sua impronta, cosi' nessuno puo' scrivere al posto tuo
  const st = posti(), io = createHash('sha256').update(d.k).digest('hex').slice(0, 16), ora = Date.now();
  if (d.via) { await st.delete('l/' + io); return Response.json({ io, qui: [] }); }
  const o = filtra(d.o), corre = !!(o && o.g && o.s), scrivi = [], M = new Map(), prendi = (id, q) => { if (!q || id === io) return; const eta = Math.max(0, ora - q.t); if (eta <= VIVO && (!M.has(id) || M.get(id).eta > eta)) M.set(id, { id, eta, o: q.o }); };
  // chi corre scrive nella sua regata e, ogni tanto, anche dove guarda chi cerca: cosi' si puo' entrare o rientrare a regata in corso
  if (corre) scrivi.push(st.setJSON(`g/${o.g}/${io}`, { t: ora, o })); if (o && (!corre || d.av)) scrivi.push(st.setJSON('l/' + io, { t: ora, o }));
  const esce = cod(d.esce); if (esce && !(corre && o.g === esce)) scrivi.push(st.setJSON(`g/${esce}/${io}`, { t: ora, o: { v: 1, nick: o ? o.nick : 'Marinaio', g: null } })); await Promise.all(scrivi);
  // i compagni gia' noti si leggono per nome, con lettura sempre aggiornata; l'elenco serve solo a scoprire i nuovi e puo' essere in ritardo
  const base = corre ? `g/${o.g}/` : 'l/', noti = corre && Array.isArray(d.chi) ? [...new Set(d.chi.filter(x => typeof x === 'string' && ID.test(x) && x !== io))].slice(0, 12) : [];
  const elenco = async () => { const { blobs } = await st.list({ prefix: base }); await Promise.all(blobs.slice(0, 80).map(async b => { const id = b.key.slice(base.length); if (id === io || !ID.test(id) || noti.includes(id)) return; const q = await st.get(b.key, { type: 'json' }); if (q && ora - q.t > VECCHIO) return st.delete(b.key); prendi(id, q); })); };
  await Promise.all([...noti.map(async id => prendi(id, await st.get(base + id, { type: 'json' }))), elenco()]);
  // ogni tanto toglie quello che resta delle regate finite
  if (Math.random() < .01) { const { blobs } = await st.list({ prefix: 'g/' }); await Promise.all(blobs.slice(0, 100).map(async b => { const q = await st.get(b.key, { type: 'json' }); if (q && ora - q.t > VECCHIO) await st.delete(b.key); })); }
  return Response.json({ io, qui: [...M.values()] }, { headers: { 'cache-control': 'no-store' } });
};
