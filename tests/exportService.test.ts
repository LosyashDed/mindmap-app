/**
 * Тесты для src/services/exportService.ts
 *
 * Покрывают сериализацию карты в JSON: проверяется,
 * что результат — валидный JSON, содержит все ключевые поля
 * и не содержит внутреннего идентификатора `id` карты.
 */
import { serializeMapToJson } from '@/services/exportService';
import type { MindMap } from '@/types';

const sampleMap: MindMap = {
  id: 'internal-id-should-not-leak',
  title: 'Стек разработчика',
  createdAt: 1700000000,
  updatedAt: 1700000100,
  nodes: [
    {
      id: 'root',
      type: 'custom',
      position: { x: 100, y: 200 },
      data: { label: 'Frontend', shape: 'rounded', color: 'blue' },
    },
    {
      id: 'leaf',
      type: 'custom',
      position: { x: 300, y: 200 },
      data: { label: 'React', shape: 'ellipse', color: 'green' },
    },
  ],
  edges: [{ id: 'e1', source: 'root', target: 'leaf' }],
};

describe('exportService.serializeMapToJson', () => {
  it('возвращает валидный JSON', () => {
    const json = serializeMapToJson(sampleMap);
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('не включает внутренний id карты (портативный экспорт)', () => {
    const json = serializeMapToJson(sampleMap);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed).not.toHaveProperty('id');
  });

  it('сохраняет все поля title/createdAt/nodes/edges', () => {
    const json = serializeMapToJson(sampleMap);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    expect(parsed.title).toBe(sampleMap.title);
    expect(parsed.createdAt).toBe(sampleMap.createdAt);
    expect(Array.isArray(parsed.nodes)).toBe(true);
    expect(Array.isArray(parsed.edges)).toBe(true);
  });

  it('полностью сохраняет данные узлов и связей', () => {
    const json = serializeMapToJson(sampleMap);
    const parsed = JSON.parse(json) as MindMap;
    expect(parsed.nodes).toHaveLength(2);
    expect(parsed.nodes[0].data.label).toBe('Frontend');
    expect(parsed.nodes[1].data.color).toBe('green');
    expect(parsed.edges[0]).toEqual({ id: 'e1', source: 'root', target: 'leaf' });
  });

  it('форматирует JSON с отступами для удобства чтения', () => {
    const json = serializeMapToJson(sampleMap);
    expect(json).toContain('\n');
    expect(json).toContain('  '); // двойной пробел = отступ
  });
});
