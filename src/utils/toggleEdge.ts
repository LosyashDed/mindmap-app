import type { MindMapEdge } from '@/types';

/**
 * Результат toggle-операции над массивом связей.
 */
export interface ToggleEdgeResult {
  /** Новый массив связей после toggle. */
  edges: MindMapEdge[];
  /** Что произошло: связь добавлена ('added'), удалена ('removed') или ничего ('noop'). */
  action: 'added' | 'removed' | 'noop';
}

/**
 * Toggle-операция над связью.
 *
 * Если в массиве уже есть связь между этими двумя узлами
 * (в любом направлении) — удаляет её. Иначе добавляет новую.
 *
 * Самосоединения (source === target) запрещены — возвращает noop.
 *
 * @param edges — текущий массив связей
 * @param source — id узла-источника новой связи
 * @param target — id узла-получателя новой связи
 * @param makeId — генератор id для новой связи
 */
export const toggleEdge = (
  edges: MindMapEdge[],
  source: string,
  target: string,
  makeId: () => string,
): ToggleEdgeResult => {
  if (source === target) {
    return { edges, action: 'noop' };
  }
  const existing = edges.find(
    (e) =>
      (e.source === source && e.target === target) ||
      (e.source === target && e.target === source),
  );
  if (existing) {
    return { edges: edges.filter((e) => e.id !== existing.id), action: 'removed' };
  }
  return { edges: [...edges, { id: makeId(), source, target }], action: 'added' };
};
