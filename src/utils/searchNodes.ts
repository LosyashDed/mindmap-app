import type { MindMapNode } from '@/types';

/**
 * Возвращает идентификаторы узлов, чьи подписи содержат искомую подстроку.
 *
 * Поиск регистронезависимый, по полному вхождению подстроки.
 * Пустой или состоящий только из пробелов запрос возвращает пустой массив.
 *
 * @param nodes — массив узлов карты для поиска
 * @param query — искомая строка
 * @returns массив id найденных узлов в исходном порядке
 */
export const searchNodes = (nodes: MindMapNode[], query: string): string[] => {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return [];
  }
  const needle = trimmed.toLowerCase();
  return nodes
    .filter((node) => node.data.label.toLowerCase().includes(needle))
    .map((node) => node.id);
};
