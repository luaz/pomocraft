import { useSyncExternalStore } from 'react';

export interface Stored<T> {
  get(): T;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

/** A value kept in localStorage and shared between tabs. */
export function stored<T>(key: string, parse: (saved: unknown) => T): Stored<T> {
  const listeners = new Set<() => void>();
  const read = (): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? 'null'));
    } catch {
      return parse(null);
    }
  };
  let value = read();
  window.addEventListener('storage', (e) => {
    if (e.key !== key && e.key !== null) return;
    value = read();
    listeners.forEach((l) => l());
  });
  return {
    get: () => value,
    set(next) {
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage can be full or blocked; the value still works until the page closes.
      }
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const useStored = <T>(store: Stored<T>): T =>
  useSyncExternalStore(store.subscribe, store.get);
