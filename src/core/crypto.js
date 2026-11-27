function bytesToHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function makeSalt() {
  const bytes = new Uint8Array(12);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export async function hashPassword(password, salt) {
  const subtle = window.crypto && window.crypto.subtle;
  if (subtle) {
    const enc = new TextEncoder();
    const key = await subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const saltBytes = Uint8Array.from(
      salt.match(/../g) || [],
      (hex) => parseInt(hex, 16)
    );
    const bits = await subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 50000,
        hash: 'SHA-256',
      },
      key,
      256
    );
    return `pbkdf2:${bytesToHex(bits)}`;
  }

  let h1 = 2166136261;
  let h2 = 2246822519;
  const input = `${salt}|${password}`;
  for (let r = 0; r < 3000; r += 1) {
    for (let i = 0; i < input.length; i += 1) {
      const c = input.charCodeAt(i) + r;
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ c, 2246822519);
    }
  }
  return `local:${[h1, h2]
    .map((v) => (v >>> 0).toString(16).padStart(8, '0'))
    .join('')}`;
}

export async function verifyPassword(password, salt, expectedHash) {
  const candidate = await hashPassword(password, salt);
  if (candidate.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}
