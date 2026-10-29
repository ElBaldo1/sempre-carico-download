# SempreCarico · Download Android

Pagina statica per distribuire la prima release ai tester, con logo e colori dell’app ufficiale.

## Download protetto

L’APK originale rimane locale ed è escluso da Git. Su GitHub viene pubblicata soltanto una copia cifrata con AES-256-GCM; la chiave viene derivata dalla password con PBKDF2-SHA-256, salt casuale e 600.000 iterazioni. La password non viene salvata nel sito, nei sorgenti o nel repository, né inviata a un server.

Il browser verifica prima la password su un piccolo messaggio cifrato, poi scarica e decifra l’APK. Una password errata non avvia il trasferimento del file grande. HTTPS è necessario (localhost funziona per le prove).

Il sito è pubblico e il file cifrato è scaricabile da chiunque; per ottenere l’APK installabile serve la password. Chi conosce la password può condividere il file decifrato. Non è un sistema con account, revoche individuali o limitazione dei tentativi: usa questa soluzione per il gruppo di tester e condividi la password separatamente dal link.

## Aggiornare l’APK o la password

1. Sostituisci il file locale `sempre-carico.apk`.
2. Esegui `node scripts/encrypt-release.mjs` con Node.js 22 o successivo e inserisci la password al prompt nascosto. Non passarla come argomento della shell.
3. Verifica il nuovo file, poi pubblica i nuovi `assets/release.json` e `assets/sempre-carico-*.enc` con un commit e push.

Il nome cifrato cambia a ogni generazione per evitare cache obsolete. Non includere mai un APK in chiaro nei commit o negli allegati delle release. Cambiare password protegge la nuova copia, ma non revoca quelle già scaricate o presenti nella cronologia Git.

## Anteprima locale

Esegui `python3 -m http.server 4173 --directory .local/site` dopo aver copiato in `.local/site` **solo** `index.html` e `assets/`. Non servire la cartella del progetto, che contiene l’APK originale.

## GitHub Pages

In **Settings → Pages → Build and deployment**, scegli **Deploy from a branch**, branch **main**, cartella **/ (root)** e salva. Il file `.nojekyll` abilita la pubblicazione statica senza Jekyll.

Indirizzo previsto: https://elbaldo1.github.io/sempre-carico-download/

Prima di pubblicare verifica con `git ls-files '*.apk'` che non ci siano APK in chiaro tracciati: il comando non deve restituire file.
