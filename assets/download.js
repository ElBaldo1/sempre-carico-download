import { fromBase64, deriveKey, decrypt } from './crypto.mjs';

const form = document.querySelector('#download-form');
const password = document.querySelector('#password');
const button = document.querySelector('#download-button');
const buttonLabel = document.querySelector('#button-label');
const status = document.querySelector('#download-status');
const progress = document.querySelector('#download-progress');
const saveAgain = document.querySelector('#save-again');
const toggle = document.querySelector('#toggle-password');
let manifest;
let downloadUrl;
let busy = false;

function setStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}

toggle.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  toggle.textContent = visible ? 'Nascondi' : 'Mostra';
  toggle.setAttribute('aria-label', visible ? 'Nascondi password' : 'Mostra password');
  toggle.setAttribute('aria-pressed', String(visible));
});

password.addEventListener('input', () => {
  password.removeAttribute('aria-invalid');
  if (!busy && manifest) setStatus('');
});

async function initialize() {
  try {
    if (!crypto.subtle) throw new Error('Apri questa pagina in HTTPS con un browser aggiornato, ad esempio Chrome.');
    const response = await fetch('assets/release.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Il download non è disponibile. Ricarica la pagina tra poco.');
    manifest = await response.json();
    if (manifest.version !== 1) throw new Error('Ricarica la pagina per ottenere l’ultima versione.');
    document.querySelector('#file-size').textContent = `APK · ${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(manifest.bytes / 1e6)} MB`;
    button.disabled = false;
    setStatus('');
  } catch (error) {
    setStatus(error.message, true);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !manifest || !password.value) return;
  busy = true;
  button.disabled = true;
  password.readOnly = true;
  form.setAttribute('aria-busy', 'true');
  password.removeAttribute('aria-invalid');
  saveAgain.hidden = true;
  if (downloadUrl) {
    URL.revokeObjectURL(downloadUrl);
    downloadUrl = undefined;
    saveAgain.removeAttribute('href');
  }
  try {
    buttonLabel.textContent = 'Verifica in corso…';
    setStatus('Verifica della password…');
    const key = await deriveKey(password.value, fromBase64(manifest.salt), manifest.iterations);
    try {
      await decrypt(key, fromBase64(manifest.check.iv), fromBase64(manifest.check.data));
    } catch (error) {
      if (error.name !== 'OperationError') throw error;
      password.setAttribute('aria-invalid', 'true');
      throw new Error('Password non corretta. Controllala e riprova.');
    }

    buttonLabel.textContent = 'Download in corso…';
    progress.value = 0;
    progress.hidden = false;
    setStatus('Download in corso… Mantieni aperta questa pagina.');
    const response = await fetch(manifest.file);
    if (!response.ok) throw new Error('Download non riuscito. Controlla la connessione e riprova.');
    const expectedBytes = manifest.bytes + 16;
    const encrypted = new Uint8Array(expectedBytes);
    const reader = response.body.getReader();
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.length > encrypted.length) {
        await reader.cancel();
        throw new Error('Il file è stato aggiornato. Ricarica la pagina e riprova.');
      }
      encrypted.set(value, received);
      received += value.length;
      const percent = Math.min(100, Math.round(received / expectedBytes * 100));
      progress.value = percent;
      setStatus(`Download in corso… ${percent}%`);
    }
    if (received !== expectedBytes) throw new Error('Download incompleto. Controlla la connessione e riprova.');

    buttonLabel.textContent = 'Preparazione APK…';
    setStatus('Preparazione del file APK…');
    let apk;
    try {
      apk = await decrypt(key, fromBase64(manifest.iv), encrypted);
    } catch (error) {
      if (error.name !== 'OperationError') throw error;
      throw new Error('Il file non è valido o è stato aggiornato. Ricarica la pagina e riprova.');
    }
    downloadUrl = URL.createObjectURL(new Blob([apk], { type: 'application/vnd.android.package-archive' }));
    saveAgain.href = downloadUrl;
    saveAgain.download = manifest.filename;
    saveAgain.hidden = false;
    saveAgain.click();
    password.value = '';
    setStatus('APK pronto. Apri il file dalla cartella Download per installare l’app. Se il salvataggio non parte, usa il link qui sotto.');
  } catch (error) {
    setStatus(error instanceof TypeError ? 'Connessione interrotta. Controlla la rete e riprova.' : error.message, true);
    if (password.hasAttribute('aria-invalid')) password.focus();
  } finally {
    progress.hidden = true;
    buttonLabel.textContent = 'Scarica app';
    button.disabled = false;
    password.readOnly = false;
    form.setAttribute('aria-busy', 'false');
    busy = false;
  }
});

initialize();
