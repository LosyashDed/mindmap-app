/**
 * Тесты для src/store/mapsStore.ts
 *
 * Проверяют действия Zustand-стора карт знаний. Перед каждым
 * тестом стор сбрасывается к чистому состоянию (без карт).
 */
import { useMapsStore } from '@/store/mapsStore';
import type { MindMapEdge, MindMapNode } from '@/types';

const resetStore = (): void => {
  useMapsStore.setState({ maps: [], activeMapId: null });
};

const sampleNode = (id: string, label = 'Узел'): MindMapNode => ({
  id,
  type: 'custom',
  position: { x: 0, y: 0 },
  data: { label, shape: 'rounded', color: 'default' },
});

describe('mapsStore', () => {
  beforeEach(() => {
    localStorage.clear();
    resetStore();
  });

  it('createMap создаёт карту с корневым узлом и делает её активной', () => {
    const id = useMapsStore.getState().createMap('Первая');
    const state = useMapsStore.getState();
    expect(state.maps).toHaveLength(1);
    expect(state.maps[0].id).toBe(id);
    expect(state.activeMapId).toBe(id);
    expect(state.maps[0].title).toBe('Первая');
    expect(state.maps[0].nodes).toHaveLength(1);
    expect(state.maps[0].nodes[0].data.label).toBe('Главная тема');
  });

  it('createMap без аргумента подставляет "Новая карта"', () => {
    useMapsStore.getState().createMap();
    expect(useMapsStore.getState().maps[0].title).toBe('Новая карта');
  });

  it('deleteMap удаляет карту; activeMapId переключается на оставшуюся', () => {
    const a = useMapsStore.getState().createMap('A');
    const b = useMapsStore.getState().createMap('B');
    expect(useMapsStore.getState().activeMapId).toBe(b);
    useMapsStore.getState().deleteMap(b);
    const state = useMapsStore.getState();
    expect(state.maps).toHaveLength(1);
    expect(state.maps[0].id).toBe(a);
    expect(state.activeMapId).toBe(a);
  });

  it('deleteMap последней карты делает activeMapId = null', () => {
    const id = useMapsStore.getState().createMap();
    useMapsStore.getState().deleteMap(id);
    const state = useMapsStore.getState();
    expect(state.maps).toHaveLength(0);
    expect(state.activeMapId).toBeNull();
  });

  it('renameMap меняет название и обновляет updatedAt', () => {
    const id = useMapsStore.getState().createMap('Старое');
    const before = useMapsStore.getState().maps[0].updatedAt;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        useMapsStore.getState().renameMap(id, 'Новое');
        const map = useMapsStore.getState().maps[0];
        expect(map.title).toBe('Новое');
        expect(map.updatedAt).toBeGreaterThanOrEqual(before);
        resolve();
      }, 2);
    });
  });

  it('addNode добавляет узел в указанную карту', () => {
    const id = useMapsStore.getState().createMap();
    useMapsStore.getState().addNode(id, sampleNode('extra-1', 'Extra'));
    const map = useMapsStore.getState().maps[0];
    expect(map.nodes).toHaveLength(2);
    expect(map.nodes[1].data.label).toBe('Extra');
  });

  it('updateNode меняет label/shape/color', () => {
    const id = useMapsStore.getState().createMap();
    const root = useMapsStore.getState().maps[0].nodes[0];
    useMapsStore
      .getState()
      .updateNode(id, root.id, { label: 'Обновлённый', shape: 'ellipse', color: 'red' });
    const node = useMapsStore.getState().maps[0].nodes[0];
    expect(node.data.label).toBe('Обновлённый');
    expect(node.data.shape).toBe('ellipse');
    expect(node.data.color).toBe('red');
  });

  it('deleteNode удаляет узел и связанные с ним рёбра', () => {
    const id = useMapsStore.getState().createMap();
    const root = useMapsStore.getState().maps[0].nodes[0];
    useMapsStore.getState().addNode(id, sampleNode('extra-1', 'Extra'));
    const edge: MindMapEdge = { id: 'e1', source: root.id, target: 'extra-1' };
    useMapsStore.getState().addEdge(id, edge);
    expect(useMapsStore.getState().maps[0].edges).toHaveLength(1);

    useMapsStore.getState().deleteNode(id, 'extra-1');
    const map = useMapsStore.getState().maps[0];
    expect(map.nodes).toHaveLength(1);
    expect(map.edges).toHaveLength(0);
  });

  it('addEdge игнорирует дубликаты (по паре source/target)', () => {
    const id = useMapsStore.getState().createMap();
    useMapsStore.getState().addNode(id, sampleNode('a'));
    useMapsStore.getState().addNode(id, sampleNode('b'));
    useMapsStore.getState().addEdge(id, { id: 'e1', source: 'a', target: 'b' });
    useMapsStore.getState().addEdge(id, { id: 'e2', source: 'a', target: 'b' });
    expect(useMapsStore.getState().maps[0].edges).toHaveLength(1);
  });

  it('clearMap очищает узлы и связи, но сохраняет карту', () => {
    const id = useMapsStore.getState().createMap();
    useMapsStore.getState().addNode(id, sampleNode('a'));
    useMapsStore.getState().clearMap(id);
    const map = useMapsStore.getState().maps[0];
    expect(map.nodes).toHaveLength(0);
    expect(map.edges).toHaveLength(0);
    expect(useMapsStore.getState().maps).toHaveLength(1);
  });

  it('setActiveMap переключает активную карту, если такой id существует', () => {
    const a = useMapsStore.getState().createMap('A');
    const b = useMapsStore.getState().createMap('B');
    useMapsStore.getState().setActiveMap(a);
    expect(useMapsStore.getState().activeMapId).toBe(a);
    useMapsStore.getState().setActiveMap('does-not-exist');
    expect(useMapsStore.getState().activeMapId).toBe(a);
    useMapsStore.getState().setActiveMap(b);
    expect(useMapsStore.getState().activeMapId).toBe(b);
  });
});
