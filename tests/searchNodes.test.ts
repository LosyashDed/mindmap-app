/**
 * Тесты для src/utils/searchNodes.ts
 *
 * Покрывают: пустой/пробельный запрос, регистронезависимость,
 * частичное совпадение и отсутствие совпадений.
 */
import { searchNodes } from '@/utils/searchNodes';
import type { MindMapNode } from '@/types';

const makeNode = (id: string, label: string): MindMapNode => ({
  id,
  type: 'custom',
  position: { x: 0, y: 0 },
  data: { label, shape: 'rounded', color: 'default' },
});

const nodes: MindMapNode[] = [
  makeNode('n1', 'Python'),
  makeNode('n2', 'JavaScript'),
  makeNode('n3', 'TypeScript'),
  makeNode('n4', 'Веб-фреймворки'),
  makeNode('n5', 'Стандартная библиотека'),
];

describe('searchNodes', () => {
  it('пустой запрос возвращает пустой массив', () => {
    expect(searchNodes(nodes, '')).toEqual([]);
  });

  it('запрос только из пробелов возвращает пустой массив', () => {
    expect(searchNodes(nodes, '   ')).toEqual([]);
  });

  it('находит узел по точному совпадению', () => {
    expect(searchNodes(nodes, 'Python')).toEqual(['n1']);
  });

  it('регистронезависимый поиск', () => {
    expect(searchNodes(nodes, 'python')).toEqual(['n1']);
    expect(searchNodes(nodes, 'PYTHON')).toEqual(['n1']);
    expect(searchNodes(nodes, 'PyThOn')).toEqual(['n1']);
  });

  it('частичное совпадение по подстроке', () => {
    expect(searchNodes(nodes, 'script')).toEqual(['n2', 'n3']);
  });

  it('сохраняет порядок входного массива', () => {
    expect(searchNodes(nodes, 'script')).toEqual(['n2', 'n3']);
  });

  it('возвращает пустой массив при отсутствии совпадений', () => {
    expect(searchNodes(nodes, 'rust')).toEqual([]);
  });

  it('корректно работает с кириллицей', () => {
    expect(searchNodes(nodes, 'веб')).toEqual(['n4']);
    expect(searchNodes(nodes, 'библиотека')).toEqual(['n5']);
  });

  it('игнорирует ведущие/завершающие пробелы в запросе', () => {
    expect(searchNodes(nodes, '   python   ')).toEqual(['n1']);
  });

  it('пустой массив узлов всегда даёт пустой результат', () => {
    expect(searchNodes([], 'python')).toEqual([]);
  });
});
