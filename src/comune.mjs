// Regole condivise da browser e funzioni
export const PERCORSI = { smarg: 'Porto Santa Margherita', cinq: 'La Cinquanta', lido: 'Lido di Venezia', torre: 'Torre', ott: 'La Ottanta', duec: 'La Duecento', cinquec: 'La Cinquecento', bast: 'Bastone', bastb: 'Bastone corto' };
export const BARCHE = { elan: 'Elan 333', comet: 'Comet 910 Plus', ac: 'Coppa America 1992' };
// 3-20 caratteri: lettere, cifre, spazio, punto, trattino. Nessun simbolo che possa diventare codice in una pagina
export const nickOk = s => typeof s === 'string' && !RISERVATI.has(chiave(s)) && /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,18}[\p{L}\p{N}]$/u.test(s);
export const pulisci = s => String(s ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
// "Mario Rossi", "mario_rossi" e "MARIO.ROSSI" contano come lo stesso nickname
export const chiave = s => pulisci(s).toLocaleLowerCase('it').replace(/[ ._-]/g, '');
// nomi degli avversari e parole che creerebbero confusione
const RISERVATI = new Set(['tu', 'fantasma', 'admin', 'amministratore', 'zenzero', 'garbin', 'veciabora', 'sardón', 'sardon', 'refolo', 'calandra', 'moleca']);
