import {
  BACKUP_FORMAT,
  BACKUP_ITERATIONS,
  BACKUP_VERSION,
  BackupError,
  parseBackupData,
  type BackupData,
  type BackupFile,
} from '@evo/core';

/** Cifra do arquivo de backup no navegador (ADR 0031): AES-GCM 256 com chave por PBKDF2-SHA-256. */
const enc = new TextEncoder();

function toB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromB64 = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptBackup(
  json: string,
  password: string,
  companyName: string,
): Promise<BackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(password, salt, BACKUP_ITERATIONS);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(json));
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    companyName,
    encrypted: true,
    salt: toB64(salt),
    iv: toB64(iv),
    iterations: BACKUP_ITERATIONS,
    payload: toB64(new Uint8Array(cipher)),
  };
}

export async function openBackup(file: BackupFile, password: string): Promise<BackupData> {
  let json: string;
  try {
    const key = await keyFrom(password, fromB64(file.salt), file.iterations || BACKUP_ITERATIONS);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(file.iv) },
      key,
      fromB64(file.payload),
    );
    json = new TextDecoder().decode(plain);
  } catch {
    throw new BackupError('Senha errada ou arquivo danificado.');
  }
  return parseBackupData(json);
}

export function downloadText(name: string, text: string, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
