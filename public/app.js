// Installazione come app: pulsante dove il browser lo permette, istruzioni su iPhone e iPad
const $ = i => document.getElementById(i), dentro = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, box = $('appi'), btn = $('appb'), txt = $('appt'); let invito = null;
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => { }));
if (box) {
  box.hidden = dentro; btn.hidden = true;
  txt.textContent = ios ? 'Su iPhone e iPad: premi Condividi, poi “Aggiungi alla schermata Home”.' : 'Dal menu del browser scegli “Installa app” o “Aggiungi a schermata Home”.';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invito = e; btn.hidden = false; txt.textContent = 'Si apre a tutto schermo dalla sua icona e, per le regate da solo, funziona anche senza rete.'; });
  btn.onclick = async () => { if (!invito) return; invito.prompt(); const { outcome } = await invito.userChoice; invito = null; btn.hidden = true; if (outcome === 'accepted') txt.textContent = 'App installata.'; };
  addEventListener('appinstalled', () => { box.hidden = true; });
}
