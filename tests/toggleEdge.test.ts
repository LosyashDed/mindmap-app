/**
 * Тесты для src/utils/toggleEdge.ts — функции toggle-связей.
 *
 * Покрывают баг #2 из user-feedback: повторное соединение тех же узлов
 * должно разрывать связь, а не игнорироваться.
 */
import { toggleEdge } from '@/utils/toggleEdge';
import type { MindMapEdge } from '@/types';

let counter = 0;
const fixedId = (): string => {
  counter += 1;
  return `gen-${counter}`;
};

beforeEach(() => {
  counter = 0;
});

describe('toggleEdge', () => {
  it('добавляет связь, если её ещё нет', () => {
    const result = toggleEdge([], 'a', 'b', fixedId);
    expect(result.action).toBe('added');
    expect(result.edges).toHaveLength(1);
    expect(result.edges[0]).toEqual({ id: 'gen-1', source: 'a', target: 'b' });
  });

  it('удаляет существующую связь при повторном соединении (toggle)', () => {
    const edges: MindMapEdge[] = [{ id: 'e1', source: 'a', target: 'b' }];
    const result = toggleEdge(edges, 'a', 'b', fixedId);
    expect(result.action).toBe('removed');
    expect(result.edges).toHaveLength(0);
  });

  it('удаляет связь даже если направление обратное (a→b ↔ b→a считаются одной)', () => {
    const edges: MindMapEdge[] = [{ id: 'e1', source: 'a', target: 'b' }];
    const result = toggleEdge(edges, 'b', 'a', fixedId);
    expect(result.action).toBe('removed');
    expect(result.edges).toHaveLength(0);
  });

  it('не модифицирует исходный массив (иммутабельность)', () => {
    const edges: MindMapEdge[] = [{ id: 'e1', source: 'a', target: 'b' }];
    const snapshot = JSON.stringify(edges);
    toggleEdge(edges, 'a', 'b', fixedId);
    expect(JSON.stringify(edges)).toBe(snapshot);
  });

  it('запрещает самосоединения (source === target → noop)', () => {
    const edges: MindMapEdge[] = [{ id: 'e1', source: 'a', target: 'b' }];
    const result = toggleEdge(edges, 'a', 'a', fixedId);
    expect(result.action).toBe('noop');
    expect(result.edges).toBe(edges);
  });

  it('не задевает другие связи при удалении', () => {
    const edges: MindMapEdge[] = [
      { id: 'e1', source: 'a', target: 'b' },
      { id: 'e2', source: 'c', target: 'd' },
    ];
    const result = toggleEdge(edges, 'a', 'b', fixedId);
    expect(result.action).toBe('removed');
    expect(result.edges).toEqual([{ id: 'e2', source: 'c', target: 'd' }]);
  });

  it('последовательность add → remove → add возвращает к add', () => {
    let edges: MindMapEdge[] = [];
    edges = toggleEdge(edges, 'a', 'b', fixedId).edges;
    expect(edges).toHaveLength(1);
    edges = toggleEdge(edges, 'a', 'b', fixedId).edges;
    expect(edges).toHaveLength(0);
    edges = toggleEdge(edges, 'a', 'b', fixedId).edges;
    expect(edges).toHaveLength(1);
  });
});
