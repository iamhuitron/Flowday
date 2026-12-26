import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

import { platformStorage } from '../src/utils/storage';

describe('platformStorage (web adapter)', () => {
  const backing = new Map<string, string>();

  beforeEach(() => {
    backing.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => backing.get(k) ?? null,
        setItem: (k: string, v: string) => {
          backing.set(k, v);
        },
        removeItem: (k: string) => {
          backing.delete(k);
        },
      },
    });
  });

  it('persists, reads, and removes JSON values', async () => {
    const storage = platformStorage!;
    expect(await storage.getItem('flowday-test')).toBeNull();
    await storage.setItem('flowday-test', { state: { streak: 3 }, version: 0 });
    expect(await storage.getItem('flowday-test')).toEqual({ state: { streak: 3 }, version: 0 });
    await storage.removeItem('flowday-test');
    expect(await storage.getItem('flowday-test')).toBeNull();
  });

  it('fails gracefully when localStorage throws', async () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('quota exceeded');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    });
    const storage = platformStorage!;
    expect(await storage.getItem('flowday-test')).toBeNull();
    await expect(storage.setItem('flowday-test', { state: {}, version: 0 })).resolves.toBeUndefined();
    await expect(storage.removeItem('flowday-test')).resolves.toBeUndefined();
  });
});
