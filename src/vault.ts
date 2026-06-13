import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const VAULT_DIR = join(homedir(), '.shh');
const VAULT_PATH = join(VAULT_DIR, 'vault');
const VERSION = 1;
const KEY_LEN = 32;
const SALT_LEN = 16;
const IV_LEN = 12;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

export interface VaultData {
  version: number;
  salt: string;
  iv: string;
  authTag: string;
  ciphertext: string;
}

export interface SecretEntry {
  value: string;
  description?: string;
}

export type Secrets = Record<string, SecretEntry>;

function ensureVaultDir() {
  if (!existsSync(VAULT_DIR)) {
    mkdirSync(VAULT_DIR, { recursive: true });
  }
}

export function vaultExists(): boolean {
  return existsSync(VAULT_PATH);
}

export function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
}

export function encryptVault(secrets: Secrets, passphrase: string): VaultData {
  const salt = randomBytes(SALT_LEN);
  const iv = randomBytes(IV_LEN);
  const key = deriveKey(passphrase, salt);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(secrets), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    version: VERSION,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

export function decryptVault(vault: VaultData, passphrase: string): Secrets {
  if (vault.version !== VERSION) {
    throw new Error(`Unsupported vault version: ${vault.version}`);
  }
  const salt = Buffer.from(vault.salt, 'base64');
  const iv = Buffer.from(vault.iv, 'base64');
  const authTag = Buffer.from(vault.authTag, 'base64');
  const ciphertext = Buffer.from(vault.ciphertext, 'base64');
  const key = deriveKey(passphrase, salt);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plaintext.toString('utf8'));
}

export function saveVault(vault: VaultData): void {
  ensureVaultDir();
  writeFileSync(VAULT_PATH, JSON.stringify(vault, null, 2), { mode: 0o600 });
}

export function loadVault(): VaultData {
  if (!vaultExists()) {
    throw new Error('Vault not found. Run `shh init` first.');
  }
  const raw = readFileSync(VAULT_PATH, 'utf8');
  return JSON.parse(raw) as VaultData;
}

export function getVaultPath(): string {
  return VAULT_PATH;
}
