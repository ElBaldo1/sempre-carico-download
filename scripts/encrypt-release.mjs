import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { deriveKey } from '../assets/crypto.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const input = resolve(process.argv[2] ?? `${root}/sempre-carico.apk`);
let password;

if (process.stdin.isTTY) {
  process.stdout.write('Password per proteggere l’APK (input nascosto): ');
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.resume();
  password = await new Promise((resolvePassword, reject) => {
    let value = '';
    const onData = chunk => {
      for (const character of chunk) {
        if (character === '\u0003') {
          process.stdin.off('data', onData);
          reject(new Error('Operazione annullata.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          process.stdin.off('data', onData);
          resolvePassword(value);
          return;
        }
        if (character === '\u007f' || character === '\b') value = value.slice(0, -1);
        else value += character;
      }
    };
    process.stdin.on('data', onData);
  }).finally(() => {
    process.stdin.setRawMode(false);
    process.stdin.pause();
    process.stdout.write('\n');
  });
} else {
  const lines = createInterface({ input: process.stdin });
  for await (const line of lines) { password = line; break; }
  lines.close();
}

if (!password || password.length < 16) throw new Error('Usa una password di almeno 16 caratteri.');
const apk = await readFile(input);
if (apk[0] !== 0x50 || apk[1] !== 0x4b) throw new Error('Il file non è un archivio APK valido.');
if (apk.length + 16 >= 100 * 1024 * 1024) throw new Error('Il file supera il limite GitHub di 100 MiB.');
const salt = randomBytes(16);
const iv = randomBytes(12);
const checkIv = randomBytes(12);
const iterations = 600_000;
const key = await deriveKey(password, salt, iterations);
password = undefined;
const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, apk);
const check = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: checkIv }, key, randomBytes(32));
const sha256 = createHash('sha256').update(apk).digest('hex');
const encryptedHash = createHash('sha256').update(Buffer.from(encrypted)).digest('hex');
const filename = `sempre-carico-${encryptedHash.slice(0, 16)}.enc`;
const manifest = {
  version: 1,
  file: `assets/${filename}`,
  filename: 'sempre-carico.apk',
  bytes: apk.length,
  sha256,
  iterations,
  salt: salt.toString('base64'),
  iv: iv.toString('base64'),
  check: { iv: checkIv.toString('base64'), data: Buffer.from(check).toString('base64') },
};
await mkdir(`${root}/assets`, { recursive: true });
await writeFile(`${root}/assets/${filename}`, Buffer.from(encrypted));
await writeFile(`${root}/assets/release.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`APK cifrato: assets/${filename}\nSHA-256 originale: ${sha256}`);
