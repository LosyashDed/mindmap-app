import { useEffect, useState } from 'react';

/**
 * Хук дебаунса значения. Возвращает значение, обновляющееся
 * не чаще, чем раз в `delay` миллисекунд после последнего изменения входа.
 *
 * @param value — исходное значение
 * @param delay — задержка в миллисекундах
 */
export const useDebounce = <T>(value: T, delay: number): T => {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [value, delay]);

  return debounced;
};
