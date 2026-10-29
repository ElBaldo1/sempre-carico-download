export function fromBase64(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

export async function deriveKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export function decrypt(key, iv, ciphertext) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
}
