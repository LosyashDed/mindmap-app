import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { AppState, MindMap, MindMapEdge, MindMapNode, NodeColor, NodeShape } from '@/types';
import { generateId } from '@/utils/generateId';
import { loadState, saveState } from '@/services/storage';

/**
 * Создаёт демо-карту знаний "Python", показываемую при первом запуске.
 * Помогает пользователю сразу понять, что умеет приложение.
 */
const createDemoMap = (): MindMap => {
  const now = Date.now();
  const root: MindMapNode = {
    id: 'demo-root',
    type: 'custom',
    position: { x: 400, y: 200 },
    data: { label: 'Python', shape: 'rounded', color: 'blue' },
  };
  const branches: MindMapNode[] = [
    {
      id: 'demo-1',
      type: 'custom',
      position: { x: 100, y: 60 },
      data: { label: 'Синтаксис', shape: 'rounded', color: 'green' },
    },
    {
      id: 'demo-2',
      type: 'custom',
      position: { x: 100, y: 330 },
      data: { label: 'ООП', shape: 'rounded', color: 'orange' },
    },
    {
      id: 'demo-3',
      type: 'custom',
      position: { x: 720, y: 60 },
      data: { label: 'Стандартная библиотека', shape: 'rounded', color: 'purple' },
    },
    {
      id: 'demo-4',
      type: 'custom',
      position: { x: 720, y: 330 },
      data: { label: 'Веб-фреймворки', shape: 'rounded', color: 'red' },
    },
  ];
  const edges: MindMapEdge[] = branches.map((b) => ({
    id: `demo-e-${b.id}`,
    source: root.id,
    target: b.id,
  }));
  return {
    id: generateId(),
    title: 'Демо: карта по Python',
    createdAt: now,
    updatedAt: now,
    nodes: [root, ...branches],
    edges,
  };
};

/**
 * Описывает действия Zustand-стора карт.
 * Состояние = AppState (maps + activeMapId).
 * Сторонние эффекты (persist в localStorage) подключены через middleware-подписку.
 */
export interface MapsStoreActions {
  /** Создать новую карту с одним корневым узлом и сделать её активной. */
  createMap: (title?: string) => string;
  /** Удалить карту по id. Если удаляется активная — переключиться на первую доступную. */
  deleteMap: (id: string) => void;
  /** Переименовать карту. */
  renameMap: (id: string, title: string) => void;
  /** Установить активную карту. */
  setActiveMap: (id: string) => void;
  /** Импортировать готовую карту в стор. */
  importMap: (map: MindMap) => void;
  /** Полностью заменить узлы и связи активной карты. */
  setMapGraph: (mapId: string, nodes: MindMapNode[], edges: MindMapEdge[]) => void;
  /** Добавить узел в активную карту. */
  addNode: (mapId: string, node: MindMapNode) => void;
  /** Обновить узел (label / shape / color / position). */
  updateNode: (
    mapId: string,
    nodeId: string,
    patch: Partial<{
      label: string;
      shape: NodeShape;
      color: NodeColor;
      position: { x: number; y: number };
    }>,
  ) => void;
  /** Удалить узел и все связанные с ним рёбра. */
  deleteNode: (mapId: string, nodeId: string) => void;
  /** Добавить связь. */
  addEdge: (mapId: string, edge: MindMapEdge) => void;
  /** Удалить связь. */
  deleteEdge: (mapId: string, edgeId: string) => void;
  /** Очистить все узлы и связи активной карты (но сохранить саму карту). */
  clearMap: (mapId: string) => void;
}

export type MapsStore = AppState & MapsStoreActions;

const touch = (map: MindMap): MindMap => ({ ...map, updatedAt: Date.now() });

const initialFromStorage = (): AppState => {
  if (typeof window === 'undefined') {
    return { maps: [], activeMapId: null };
  }
  const loaded = loadState();
  if (loaded) {
    if (loaded.maps.length === 0) {
      return { maps: [], activeMapId: null };
    }
    const activeExists = loaded.maps.some((m) => m.id === loaded.activeMapId);
    return {
      maps: loaded.maps,
      activeMapId: activeExists ? loaded.activeMapId : loaded.maps[0].id,
    };
  }
  const demo = createDemoMap();
  return { maps: [demo], activeMapId: demo.id };
};

/**
 * Основной стор приложения. Использует subscribeWithSelector,
 * чтобы можно было подписаться на изменения отдельных полей и пишет
 * в localStorage при каждом изменении (см. подписку в конце файла).
 */
export const useMapsStore = create<MapsStore>()(
  subscribeWithSelector((set, get) => ({
    ...initialFromStorage(),

    createMap: (title) => {
      const now = Date.now();
      const rootId = generateId();
      const map: MindMap = {
        id: generateId(),
        title: title ?? 'Новая карта',
        createdAt: now,
        updatedAt: now,
        nodes: [
          {
            id: rootId,
            type: 'custom',
            position: { x: 400, y: 200 },
            data: { label: 'Главная тема', shape: 'rounded', color: 'blue' },
          },
        ],
        edges: [],
      };
      set((state) => ({ maps: [...state.maps, map], activeMapId: map.id }));
      return map.id;
    },

    deleteMap: (id) => {
      set((state) => {
        const maps = state.maps.filter((m) => m.id !== id);
        let activeMapId = state.activeMapId;
        if (activeMapId === id) {
          activeMapId = maps.length > 0 ? maps[0].id : null;
        }
        return { maps, activeMapId };
      });
    },

    renameMap: (id, title) => {
      set((state) => ({
        maps: state.maps.map((m) => (m.id === id ? touch({ ...m, title }) : m)),
      }));
    },

    setActiveMap: (id) => {
      if (get().maps.some((m) => m.id === id)) {
        set({ activeMapId: id });
      }
    },

    importMap: (map) => {
      set((state) => ({ maps: [...state.maps, map], activeMapId: map.id }));
    },

    setMapGraph: (mapId, nodes, edges) => {
      set((state) => ({
        maps: state.maps.map((m) => (m.id === mapId ? touch({ ...m, nodes, edges }) : m)),
      }));
    },

    addNode: (mapId, node) => {
      set((state) => ({
        maps: state.maps.map((m) =>
          m.id === mapId ? touch({ ...m, nodes: [...m.nodes, node] }) : m,
        ),
      }));
    },

    updateNode: (mapId, nodeId, patch) => {
      set((state) => ({
        maps: state.maps.map((m) => {
          if (m.id !== mapId) return m;
          const nodes = m.nodes.map((n) => {
            if (n.id !== nodeId) return n;
            return {
              ...n,
              position: patch.position ?? n.position,
              data: {
                ...n.data,
                label: patch.label ?? n.data.label,
                shape: patch.shape ?? n.data.shape,
                color: patch.color ?? n.data.color,
              },
            };
          });
          return touch({ ...m, nodes });
        }),
      }));
    },

    deleteNode: (mapId, nodeId) => {
      set((state) => ({
        maps: state.maps.map((m) => {
          if (m.id !== mapId) return m;
          return touch({
            ...m,
            nodes: m.nodes.filter((n) => n.id !== nodeId),
            edges: m.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
          });
        }),
      }));
    },

    addEdge: (mapId, edge) => {
      set((state) => ({
        maps: state.maps.map((m) => {
          if (m.id !== mapId) return m;
          if (m.edges.some((e) => e.source === edge.source && e.target === edge.target)) {
            return m;
          }
          return touch({ ...m, edges: [...m.edges, edge] });
        }),
      }));
    },

    deleteEdge: (mapId, edgeId) => {
      set((state) => ({
        maps: state.maps.map((m) =>
          m.id === mapId ? touch({ ...m, edges: m.edges.filter((e) => e.id !== edgeId) }) : m,
        ),
      }));
    },

    clearMap: (mapId) => {
      set((state) => ({
        maps: state.maps.map((m) => (m.id === mapId ? touch({ ...m, nodes: [], edges: [] }) : m)),
      }));
    },
  })),
);

/**
 * Подписка на любое изменение стора → сохранение в localStorage.
 * Регистрируется только в браузерной среде, чтобы не мешать тестам.
 */
if (typeof window !== 'undefined') {
  useMapsStore.subscribe(
    (state) => ({ maps: state.maps, activeMapId: state.activeMapId }),
    (snapshot) => saveState(snapshot),
    {
      equalityFn: (a, b) => a.maps === b.maps && a.activeMapId === b.activeMapId,
    },
  );
}

/** Селектор активной карты. */
export const selectActiveMap = (state: MapsStore): MindMap | null => {
  if (state.activeMapId === null) return null;
  return state.maps.find((m) => m.id === state.activeMapId) ?? null;
};
