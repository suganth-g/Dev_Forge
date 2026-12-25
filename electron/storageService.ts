import { app, safeStorage } from 'electron';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';

interface EncryptedSecretStore {
  encrypted: Record<string, string>;
}

const sessionFallbackSecrets = new Map<string, string>();

function getDataDir(): string {
  const dir = path.join(app.getPath('userData'), 'devforge-data');
  if (!fsSync.existsSync(dir)) {
    fsSync.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getDataFilePath(filename: string): string {
  return path.join(getDataDir(), filename);
}

export async function readJsonFile<T>(
  filename: string,
  fallback: T
): Promise<T> {
  const filePath = getDataFilePath(filename);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const fileLockChains = new Map<string, Promise<void>>();
const fileWriteChains = new Map<string, Promise<void>>();
let tempWriteSeq = 0;

function enqueueKeyedTask<T>(
  chains: Map<string, Promise<void>>,
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  const settled = run.then(
    () => undefined,
    () => undefined
  );
  chains.set(key, settled);
  return run.finally(() => {
    if (chains.get(key) === settled) {
      chains.delete(key);
    }
  });
}

/** Serialize read-modify-write sequences per JSON filename without blocking writes inside the lock. */
export async function withJsonFileLock<T>(
  filename: string,
  fn: () => Promise<T>
): Promise<T> {
  const key = path.resolve(getDataFilePath(filename));
  return enqueueKeyedTask(fileLockChains, key, fn);
}

async function renameWithRetry(tmpPath: string, filePath: string): Promise<void> {
  const retryCodes = new Set(['EPERM', 'EBUSY', 'EACCES']);
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      await fs.rename(tmpPath, filePath);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (attempt < 4 && code && retryCodes.has(code)) {
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
        continue;
      }
      throw err;
    }
  }
}

export async function writeJsonFile<T>(
  filename: string,
  data: T
): Promise<void> {
  const filePath = path.resolve(getDataFilePath(filename));
  const payload = JSON.stringify(data, null, 2);
  await enqueueKeyedTask(fileWriteChains, filePath, async () => {
    const tmpPath = `${filePath}.${process.pid}.${++tempWriteSeq}.tmp`;
    try {
      await fs.writeFile(tmpPath, payload, 'utf8');
      await renameWithRetry(tmpPath, filePath);
    } catch (err) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw err;
    }
  });
}

const SECRETS_FILE = 'secrets.json';

async function loadSecretStore(): Promise<EncryptedSecretStore> {
  return readJsonFile<EncryptedSecretStore>(SECRETS_FILE, { encrypted: {} });
}

async function saveSecretStore(store: EncryptedSecretStore): Promise<void> {
  await writeJsonFile(SECRETS_FILE, store);
}

export function maskSecret(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

export async function setStoredSecret(
  secretKey: string,
  secretValue: string
): Promise<string> {
  const trimmed = secretValue.trim();
  if (!trimmed) {
    await deleteStoredSecret(secretKey);
    return '';
  }

  return withJsonFileLock(SECRETS_FILE, async () => {
    sessionFallbackSecrets.set(secretKey, trimmed);
    const store = await loadSecretStore();

    if (safeStorage.isEncryptionAvailable()) {
      const cipherBuf = safeStorage.encryptString(trimmed);
      store.encrypted[secretKey] = cipherBuf.toString('base64');
      await saveSecretStore(store);
    }
    return maskSecret(trimmed);
  });
}

export async function getStoredSecret(
  secretKey: string
): Promise<string | null> {
  const inMemory = sessionFallbackSecrets.get(secretKey);
  if (inMemory) return inMemory;

  const store = await loadSecretStore();
  const encoded = store.encrypted[secretKey];
  if (!encoded) return null;

  if (!safeStorage.isEncryptionAvailable()) {
    return null;
  }

  try {
    const decrypted = safeStorage.decryptString(Buffer.from(encoded, 'base64'));
    sessionFallbackSecrets.set(secretKey, decrypted);
    return decrypted;
  } catch {
    return null;
  }
}

export async function deleteStoredSecret(secretKey: string): Promise<void> {
  return withJsonFileLock(SECRETS_FILE, async () => {
    sessionFallbackSecrets.delete(secretKey);
    const store = await loadSecretStore();
    if (Object.prototype.hasOwnProperty.call(store.encrypted, secretKey)) {
      delete store.encrypted[secretKey];
      await saveSecretStore(store);
    }
  });
}

export async function getSecretInfo(secretKey: string): Promise<{
  hasSecret: boolean;
  mask: string | null;
}> {
  const val = await getStoredSecret(secretKey);
  if (!val) {
    return { hasSecret: false, mask: null };
  }
  return { hasSecret: true, mask: maskSecret(val) };
}

export function resolveEnvSecret(envVarName?: string): {
  value: string | null;
  isSet: boolean;
} {
  const name = envVarName?.trim();
  if (!name || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    return { value: null, isSet: false };
  }
  const value = process.env[name];
  if (typeof value === 'string' && value.trim().length > 0) {
    return { value: value.trim(), isSet: true };
  }
  return { value: null, isSet: false };
}

export async function resolveAuthCredential(options: {
  authMode?: 'env' | 'token' | 'local';
  envVarName?: string;
  secretKey?: string;
  inlineOverride?: string;
}): Promise<string | null> {
  if (options.inlineOverride && options.inlineOverride.trim().length > 0) {
    return options.inlineOverride.trim();
  }
  if (options.authMode === 'env' || (!options.secretKey && options.envVarName)) {
    return resolveEnvSecret(options.envVarName).value;
  }
  if (options.secretKey) {
    const stored = await getStoredSecret(options.secretKey);
    if (stored) return stored;
  }
  if (options.envVarName) {
    return resolveEnvSecret(options.envVarName).value;
  }
  return null;
}

export function getSafeStorageStatus(): {
  encryptionAvailable: boolean;
  dataDirectory: string;
} {
  return {
    encryptionAvailable: safeStorage.isEncryptionAvailable(),
    dataDirectory: getDataDir(),
  };
}
