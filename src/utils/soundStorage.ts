import { ColorKey, SoundButton } from '../types';

const DB_NAME = 'chuh_tiger_soundboard_v1';
const STORE_NAME = 'clips';

interface StoredSoundClip {
  id: string;
  label: string;
  emoji: string;
  colorKey: ColorKey;
  mimeType: string;
  blob: Blob;
  order: number;
  createdAtMs: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open sound storage'));
  });
}

export async function saveLocalSoundClip(params: {
  label: string;
  emoji: string;
  colorKey: ColorKey;
  file: File;
  order: number;
}): Promise<SoundButton> {
  const db = await openDb();
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const record: StoredSoundClip = {
    id,
    label: params.label.trim().slice(0, 50) || 'Audio Clip',
    emoji: params.emoji.trim().slice(0, 16) || '🔊',
    colorKey: params.colorKey,
    mimeType: params.file.type || 'audio/mpeg',
    blob: params.file,
    order: params.order,
    createdAtMs: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save sound clip'));
  });

  return {
    id: record.id,
    label: record.label,
    emoji: record.emoji,
    colorKey: record.colorKey,
    kind: 'local_file',
    source: record.id,
    order: record.order,
    updatedByEmail: 'local-browser',
  };
}

export async function listLocalSoundClips(): Promise<SoundButton[]> {
  try {
    const db = await openDb();
    const records = await new Promise<StoredSoundClip[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredSoundClip[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read local clips'));
    });

    return records
      .sort((a, b) => a.order - b.order || a.createdAtMs - b.createdAtMs)
      .map((r) => ({
        id: r.id,
        label: r.label,
        emoji: r.emoji,
        colorKey: r.colorKey,
        kind: 'local_file',
        source: r.id,
        order: r.order,
        updatedByEmail: 'local-browser',
      }));
  } catch {
    return [];
  }
}

export async function getLocalSoundObjectUrl(id: string): Promise<string | null> {
  try {
    const db = await openDb();
    const record = await new Promise<StoredSoundClip | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredSoundClip | undefined);
      req.onerror = () => reject(req.error || new Error('Failed to read sound clip'));
    });
    if (!record || !record.blob) return null;
    return URL.createObjectURL(record.blob);
  } catch {
    return null;
  }
}

export async function deleteLocalSoundClip(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete sound clip'));
    });
  } catch {
    // Ignore cleanup errors
  }
}
