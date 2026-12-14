import { Injectable } from '@angular/core';

/** How long a successful response stays fresh. */
export const CACHE_TTL_MS = 5 * 60 * 1000;

const STORAGE_PREFIX = 'openalex-cache:';

interface Entry<T> {
  expiresAt: number;
  value: T;
}

/**
 * Short-lived cache for API results. Entries live in sessionStorage, so they survive
 * a page reload in the same tab. If storage is not available, an in-memory map is used.
 */
@Injectable({ providedIn: 'root' })
export class ResponseCache {
  private readonly memory = new Map<string, Entry<unknown>>();

  get<T>(key: string, now = Date.now()): T | undefined {
    const entry = this.read<T>(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= now) {
      this.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set<T>(key: string, value: T, ttlMs = CACHE_TTL_MS, now = Date.now()): void {
    const entry: Entry<T> = { expiresAt: now + ttlMs, value };
    this.memory.set(key, entry);
    try {
      sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      // Storage full or blocked: the in-memory copy is enough.
    }
  }

  clear(): void {
    this.memory.clear();
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith(STORAGE_PREFIX)) {
          sessionStorage.removeItem(key);
        }
      }
    } catch {
      // Storage not available.
    }
  }

  private read<T>(key: string): Entry<T> | undefined {
    const inMemory = this.memory.get(key) as Entry<T> | undefined;
    if (inMemory) {
      return inMemory;
    }
    try {
      const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
      const entry = raw ? (JSON.parse(raw) as Entry<T>) : undefined;
      if (entry && typeof entry.expiresAt === 'number') {
        this.memory.set(key, entry);
        return entry;
      }
    } catch {
      // Storage not available or entry corrupted: treat as a miss.
    }
    return undefined;
  }

  private delete(key: string): void {
    this.memory.delete(key);
    try {
      sessionStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // Storage not available.
    }
  }
}
