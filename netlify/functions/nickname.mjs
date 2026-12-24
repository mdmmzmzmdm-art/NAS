import { store, errore, utente, corpo } from '../../src/server.mjs';
import { nickOk, pulisci, chiave, PERCORSI, BARCHE } from '../../src/comune.mjs';
export const config = { path: '/api/nickname', method: ['GET', 'POST'], rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
export default async req => {
  const st = store(), q = new URL(req.url).searchParams.get('libero');
  if (req.method === 'GET' && q !== null) { const n = pulisci(q); return Response.json({ libero: nickOk(n) && !await st.get('nick/' + encodeURIComponent(chiave(n))) }); }
  const [u, no] = await utente(req); if (no) return no;
  const mio = await st.get('utente/' + u.id, { type: 'json' });
  if (req.method === 'GET') return Response.json({ nickname: mio?.nickname || null });
  const n = pulisci((await corpo(req))?.nickname); if (!nickOk(n)) return errore(400, 'Il nickname deve avere da 3 a 20 caratteri: lettere, cifre, spazi, punti o trattini. I nomi delle barche avversarie sono riservati.');
  const k = 'nick/' + encodeURIComponent(chiave(n)), vecchio = mio && 'nick/' + encodeURIComponent(chiave(mio.nickname));
  // onlyIfNew: se due persone scelgono lo stesso nome nello stesso momento, ne passa una sola
  if (k !== vecchio) { const { modified } = await st.setJSON(k, { id: u.id }, { onlyIfNew: true }); if (!modified) { const chi = await st.get(k, { type: 'json' }); if (chi?.id !== u.id) return errore(409, 'Questo nickname è già in uso.'); } }
  await st.setJSON('utente/' + u.id, { nickname: n });
  if (vecchio && vecchio !== k) await st.delete(vecchio);
  if (mio && mio.nickname !== n) for (const p in PERCORSI) for (const b in BARCHE) { const c = `tempi/${p}/${b}/${u.id}`, t = await st.get(c, { type: 'json' }); if (t) await st.setJSON(c, { ...t, nickname: n }); }
  return Response.json({ nickname: n });
};
