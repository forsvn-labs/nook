interface StorageLike {
  readonly length: number;
  getItem(key: string): string | null;
  key(index: number): string | null;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

const KEY_SUFFIXES = [
  "lastBoardId",
  "guest_notes",
  "guest_archive",
  "upgrade_dismissed_at",
  "guest_banner_dismissed",
];

function migrateNamespace(
  storage: StorageLike,
  from: string,
  to: string,
  flag: string,
) {
  if (storage.getItem(flag)) return;

  for (const suffix of KEY_SUFFIXES) {
    const oldKey = `${from}_${suffix}`;
    const newKey = `${to}_${suffix}`;
    const value = storage.getItem(oldKey);
    if (value !== null && storage.getItem(newKey) === null) {
      storage.setItem(newKey, value);
      storage.removeItem(oldKey);
    }
  }

  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(`${from}_canvas_`)) continue;

    const newKey = key.replace(`${from}_canvas_`, `${to}_canvas_`);
    if (storage.getItem(newKey) === null) {
      storage.setItem(newKey, storage.getItem(key)!);
      storage.removeItem(key);
      index--;
    }
  }

  storage.setItem(flag, "1");
}

export function migrateStorageKeys(storage?: StorageLike) {
  try {
    const target = storage ?? globalThis.localStorage;
    migrateNamespace(
      target,
      "rumpere",
      "conquis",
      "conquis_keys_migrated",
    );
    migrateNamespace(target, "conquis", "nook", "nook_keys_migrated");
  } catch {
    // localStorage may be unavailable.
  }
}

migrateStorageKeys();
