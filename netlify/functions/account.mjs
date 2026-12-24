import { admin } from '@netlify/identity';
import { store, errore, utente } from '../../src/server.mjs';
import { chiave, PERCORSI, BARCHE } from '../../src/comune.mjs';
export const config = { path: '/api/account', method: ['DELETE'], rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
export default async req => {
  const [u, no] = await utente(req); if (no) return no; const st = store(), mio = await st.get('utente/' + u.id, { type: 'json' });
  for (const p in PERCORSI) for (const b in BARCHE) await st.delete(`tempi/${p}/${b}/${u.id}`);
  try { await admin.deleteUser(u.id); } catch { return errore(502, 'Tempi eliminati, ma non sono riuscito a eliminare l’account. Riprova tra poco.'); }
  if (mio) await st.delete('nick/' + encodeURIComponent(chiave(mio.nickname))); await st.delete('utente/' + u.id);
  return Response.json({ eliminato: true });
};
