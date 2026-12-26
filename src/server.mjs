import { getStore } from '@netlify/blobs';
import { getUser, verifyRequestOrigin } from '@netlify/identity';
export const store = () => getStore({ name: 'vela', consistency: 'strong' });
export const posti = () => getStore({ name: 'regate', consistency: 'strong' });
export const errore = (stato, testo) => Response.json({ errore: testo }, { status: stato });
export async function utente(req) { // chi scrive deve avere fatto l'accesso e arrivare da questo sito
  if (req.method !== 'GET') { try { verifyRequestOrigin(req); } catch { return [null, errore(403, 'Richiesta non ammessa.')]; } }
  const u = await getUser(); return u ? [u, null] : [null, errore(401, 'Devi entrare con il tuo account.')];
}
export async function corpo(req) { const t = await req.text(); if (t.length > 2000) return null; try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch { return null; } }
