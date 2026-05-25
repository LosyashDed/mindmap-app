import { useCallback, useEffect, useState } from 'react';

/**
 * Хук синхронизации значения с localStorage.
 *
 * При первом рендере читает значение из хранилища (или использует initial).
 * При каждом изменении значения через setValue — сериализует и сохраняет.
 *
 * @param key — ключ в localStorage
 * @param initial — начальное значение, если в хранилище пусто
 */
export const useLocalStorage = <T>(
  key: string,
  initial: T,
): [T, (value: T | ((prev: T) => T)) => void] => {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored !== null ? (JSON.parse(stored) as T) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* игнорируем — переполнение/приватный режим */
    }
  }, [key, value]);

  const update = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => (typeof next === 'function' ? (next as (p: T) => T)(prev) : next));
  }, []);

  return [value, update];
};
