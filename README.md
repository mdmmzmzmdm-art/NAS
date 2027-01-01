# Simulatore di vela Alto Adriatico

Simulatore 3D nel browser, con regate in compagnia, registrazione tramite nickname e classifica dei tempi. Funziona su Netlify; il codice sta su GitHub.

## Metterlo online

1. **GitHub:** crea un repository nuovo (New repository) e carica il contenuto di questa cartella con "Add file > Upload files". `netlify.toml` e `package.json` devono stare al primo livello, non dentro una sottocartella. Non caricare `node_modules`.
2. **Netlify:** scegli di importare un progetto esistente, collega GitHub e seleziona il repository. Le impostazioni le legge da `netlify.toml`: lascia i campi come sono e avvia la pubblicazione.
3. **Registrazione:** nel progetto Netlify apri **Identity** e premi **Enable Identity**. Controlla che la registrazione sia aperta a tutti e lascia attiva la conferma per email.
4. **Prova:** apri il sito, premi "Entra o registrati", conferma l'email e finisci una regata breve. Il tempo deve comparire in "Tempi".

Da quel momento ogni modifica caricata su GitHub aggiorna il sito da sola.

## Prima di aprire le registrazioni

- Completa le parti evidenziate in `public/privacy.html` e falla controllare: raccogli indirizzi email, quindi vale il GDPR.
- I messaggi di conferma partono da Netlify e di norma sono in inglese.

## Come è fatto

| Cartella | Contenuto |
| --- | --- |
| `public/` | Il sito: simulatore (`sim.js`), manuale come pagina e in PDF (`manuale-simulatore-vela.pdf`), privacy, caratteri |
| `public/app.webmanifest`, `public/app.js`, `public/sw.js`, `public/icone/` | Installazione come app e uso senza rete |
| `src/account.mjs` | Finestre di accesso, nickname e tempi. Dopo una modifica: `npm run build` |
| `src/comune.mjs` | Regole sui nickname, elenco di percorsi e barche |
| `netlify/functions/` | Salvataggio di nickname e tempi, eliminazione dell'account |
| `netlify/functions/regate.mjs` | Regate in compagnia: posizioni delle barche, conservate per pochi secondi nell'archivio `regate` |
| `test/server.mjs` | Prova locale con un finto servizio di accesso |

Email e password stanno in Netlify Identity. Nickname e tempi stanno in Netlify Blobs, nell'archivio `vela`.

Per provarlo sul tuo computer serve Node 22: `npm install`, poi `npm test` per i controlli oppure `node test/server.mjs` per aprirlo su http://localhost:8899. Lì le email non partono davvero e l'account si attiva subito.

## Limiti

- I tempi li calcola il browser di chi gioca. Il server scarta quelli impossibili, ma chi sa programmare può inviarne di falsi.
- La classifica legge al massimo 300 giocatori per ogni percorso e barca.
- **Regate in compagnia:** fino a 8 persone insieme, senza account. Ogni dispositivo chiama il server circa ogni secondo e mezzo mentre corre, quindi consuma crediti Netlify: controlla l'uso nel tuo pannello se le regate sono tante. I tempi di queste regate non entrano nella classifica.

## Fonti e licenze

- Simulatore, testi e grafica: © 2026 MdM, tutti i diritti riservati.
- Costa dell'Istria a sud di Parenzo e isole: © OpenStreetMap contributors, licenza ODbL.
- three.js: licenza MIT. Barlow: SIL Open Font License (`public/font/LICENSE-Barlow.txt`).
- Polari e dati delle barche: da certificati ORC pubblici.
- Progetto amatoriale, non collegato a circoli velici, organizzatori di regate o cantieri.
- Non usarlo per navigare davvero.
