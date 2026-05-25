/**
 * Генерация уникального идентификатора.
 *
 * Использует crypto.randomUUID() при наличии (современные браузеры),
 * иначе откатывается на алгоритм на основе Math.random.
 *
 * @returns Уникальная строка-идентификатор
 */
export const generateId = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${timestamp}-${random}`;
};
