import { store, errore, utente, corpo } from '../../src/server.mjs';
import { PERCORSI, BARCHE } from '../../src/comune.mjs';
export const config = { path: '/api/tempi', method: ['GET', 'POST'], rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
const num = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
export default async req => {
  const st = store();
  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams, p = q.get('percorso'), b = q.get('barca'); if (!Object.hasOwn(PERCORSI, p) || !Object.hasOwn(BARCHE, b)) return errore(400, 'Percorso o barca sconosciuti.');
    const { blobs } = await st.list({ prefix: `tempi/${p}/${b}/` }), r = (await Promise.all(blobs.slice(0, 300).map(o => st.get(o.key, { type: 'json' })))).filter(Boolean).sort((x, y) => x.indice - y.indice).slice(0, 50);
    return Response.json({ tempi: r }, { headers: { 'cache-control': 'public, max-age=30' } });
  }
  const [u, no] = await utente(req); if (no) return no;
  const mio = await st.get('utente/' + u.id, { type: 'json' }); if (!mio) return errore(409, 'Scegli prima un nickname.');
  const d = await corpo(req);
  // i dati arrivano dal browser: qui si scartano i valori impossibili, ma un baro abile puo' comunque inventarne di credibili
  if (!d || !Object.hasOwn(PERCORSI, d.percorso) || !Object.hasOwn(BARCHE, d.barca) || !num(d.tempo, 300, 6e5) || !num(d.previsto, 300, 6e5) || !num(d.vento, 2, 40) || !num(d.direzione, 0, 360) || !num(d.automatico, 0, 1)) return errore(400, 'Dati della regata non validi.');
  const indice = d.tempo / d.previsto; if (indice < .93) return errore(400, 'Tempo non credibile per queste condizioni.');
  const c = `tempi/${d.percorso}/${d.barca}/${u.id}`, prima = await st.get(c, { type: 'json' }); if (prima && prima.indice <= indice) return Response.json({ salvato: false, migliore: prima });
  const t = { nickname: mio.nickname, tempo: Math.round(d.tempo), indice: Math.round(indice * 1e4) / 1e4, vento: Math.round(d.vento), direzione: Math.round(d.direzione), automatico: Math.round(d.automatico * 100), data: new Date().toISOString().slice(0, 10) };
  await st.setJSON(c, t); return Response.json({ salvato: true, migliore: t });
};
