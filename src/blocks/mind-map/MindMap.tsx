import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFlow, {
  Background,
  BackgroundVariant,
  ControlButton,
  Controls,
  MiniMap,
  useEdgesState,
  useNodesState,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Plus } from 'lucide-react';
import { useMapsStore, selectActiveMap } from '@/store/mapsStore';
import type { MindMap as MindMapModel, MindMapEdge, MindMapNode, MindMapNodeData } from '@/types';
import { generateId } from '@/utils/generateId';
import { toggleEdge } from '@/utils/toggleEdge';
import { CustomNode } from './CustomNode';
import { NodeEditor } from '@/blocks/node-editor/NodeEditor';
import { EmptyState } from '@/blocks/empty-state/EmptyState';
import './mind-map.css';

interface MindMapInnerProps {
  map: MindMapModel;
  highlightedNodeIds: Set<string>;
  centerOnNodeId: string | null;
  onCenteredOnNode: () => void;
  onCanvasRefChange: (ref: HTMLDivElement | null) => void;
}

const nodeTypes = { custom: CustomNode };

type FlowNode = Node<MindMapNodeData & { highlighted?: boolean }>;

/** Конвертация доменного узла в формат React Flow. */
const toFlowNode = (n: MindMapNode, highlighted: boolean): FlowNode => ({
  id: n.id,
  type: 'custom',
  position: n.position,
  data: { ...n.data, highlighted },
});

const toFlowEdge = (e: MindMapEdge): Edge => ({
  id: e.id,
  source: e.source,
  target: e.target,
  animated: false,
});

const MindMapInner = ({
  map,
  highlightedNodeIds,
  centerOnNodeId,
  onCenteredOnNode,
  onCanvasRefChange,
}: MindMapInnerProps) => {
  const setMapGraph = useMapsStore((s) => s.setMapGraph);
  const addNodeStore = useMapsStore((s) => s.addNode);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const [editorNodeId, setEditorNodeId] = useState<string | null>(null);
  const rf = useReactFlow();

  // Внутренний state React Flow с локальным управлением nodes/edges.
  // Это критично: иначе каждое dimensions-change провоцирует пересоздание
  // массива nodes из стора и React Flow заново ставит visibility: hidden.
  const [nodes, setNodes, onNodesChange] = useNodesState<MindMapNodeData & { highlighted?: boolean }>(
    map.nodes.map((n) => toFlowNode(n, highlightedNodeIds.has(n.id))),
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(map.edges.map(toFlowEdge));

  const lastMapIdRef = useRef(map.id);

  // При смене активной карты — полностью перезаливаем узлы и связи.
  useEffect(() => {
    if (lastMapIdRef.current !== map.id) {
      setNodes(map.nodes.map((n) => toFlowNode(n, highlightedNodeIds.has(n.id))));
      setEdges(map.edges.map(toFlowEdge));
      lastMapIdRef.current = map.id;
    }
  }, [map.id, map.nodes, map.edges, highlightedNodeIds, setNodes, setEdges]);

  // Обновление highlighted-флагов без сброса измерений.
  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, highlighted: highlightedNodeIds.has(n.id) },
      })),
    );
  }, [highlightedNodeIds, setNodes]);

  // Подтягиваем внешние правки из стора (например, NodeEditor поменял label).
  useEffect(() => {
    setNodes((nds) => {
      let changed = false;
      const next = nds.map((rfNode) => {
        const storeNode = map.nodes.find((m) => m.id === rfNode.id);
        if (!storeNode) {
          changed = true;
          return null;
        }
        if (
          storeNode.data.label !== rfNode.data.label ||
          storeNode.data.shape !== rfNode.data.shape ||
          storeNode.data.color !== rfNode.data.color
        ) {
          changed = true;
          return {
            ...rfNode,
            data: { ...rfNode.data, ...storeNode.data, highlighted: rfNode.data.highlighted },
          };
        }
        return rfNode;
      });
      const existingIds = new Set(nds.map((n) => n.id));
      for (const sn of map.nodes) {
        if (!existingIds.has(sn.id)) {
          changed = true;
          next.push(toFlowNode(sn, highlightedNodeIds.has(sn.id)));
        }
      }
      return changed ? (next.filter(Boolean) as FlowNode[]) : nds;
    });
    setEdges((eds) => {
      const storeIds = new Set(map.edges.map((e) => e.id));
      const filtered = eds.filter((e) => storeIds.has(e.id));
      const existingIds = new Set(filtered.map((e) => e.id));
      const additions = map.edges.filter((e) => !existingIds.has(e.id)).map(toFlowEdge);
      if (filtered.length === eds.length && additions.length === 0) return eds;
      return [...filtered, ...additions];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.nodes, map.edges]);

  useEffect(() => {
    onCanvasRefChange(containerRef.current);
    return () => onCanvasRefChange(null);
  }, [onCanvasRefChange]);

  /** Центрирование на конкретном узле (используется при поиске). */
  useEffect(() => {
    if (!centerOnNodeId || !rfInstance) return;
    const node = map.nodes.find((n) => n.id === centerOnNodeId);
    if (!node) return;
    rfInstance.setCenter(node.position.x + 60, node.position.y + 30, { zoom: 1.4, duration: 400 });
    onCenteredOnNode();
  }, [centerOnNodeId, rfInstance, map.nodes, onCenteredOnNode]);

  /** Преобразует текущие RF-узлы в доменные. */
  const collectDomainNodes = useCallback(
    (overrideMap?: Map<string, { position?: { x: number; y: number } }>) => {
      return nodes.map<MindMapNode>((rfNode) => {
        const override = overrideMap?.get(rfNode.id);
        return {
          id: rfNode.id,
          type: 'custom',
          position: override?.position ?? rfNode.position,
          data: {
            label: rfNode.data.label,
            shape: rfNode.data.shape,
            color: rfNode.data.color,
          },
        };
      });
    },
    [nodes],
  );

  const collectDomainEdges = useCallback(
    (sourceEdges: Edge[] = edges): MindMapEdge[] =>
      sourceEdges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
    [edges],
  );

  // Синхронизация позиций узлов в стор (только когда дрэг закончен).
  const onNodeDragStop = useCallback(
    (_e: React.MouseEvent, node: Node) => {
      const override = new Map([[node.id, { position: node.position }]]);
      setMapGraph(map.id, collectDomainNodes(override), collectDomainEdges());
    },
    [collectDomainNodes, collectDomainEdges, map.id, setMapGraph],
  );

  // Удаление выделенных узлов/связей синхронизируется со стором.
  const onNodesDelete = useCallback(
    (deleted: Node[]) => {
      const deletedIds = new Set(deleted.map((d) => d.id));
      const remainingNodes = collectDomainNodes().filter((n) => !deletedIds.has(n.id));
      const remainingEdges = collectDomainEdges().filter(
        (e) => !deletedIds.has(e.source) && !deletedIds.has(e.target),
      );
      setMapGraph(map.id, remainingNodes, remainingEdges);
    },
    [collectDomainNodes, collectDomainEdges, map.id, setMapGraph],
  );

  const onEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      const deletedIds = new Set(deleted.map((d) => d.id));
      const remainingEdges = collectDomainEdges().filter((e) => !deletedIds.has(e.id));
      setMapGraph(map.id, collectDomainNodes(), remainingEdges);
    },
    [collectDomainNodes, collectDomainEdges, map.id, setMapGraph],
  );

  /**
   * Соединение узлов: если связь уже существует (в любом направлении) —
   * удаляет её (toggle). Если нет — создаёт новую.
   * Логика вынесена в чистую функцию `toggleEdge` для тестируемости.
   */
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const domainEdges: MindMapEdge[] = edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
      }));
      const { edges: nextDomainEdges, action } = toggleEdge(
        domainEdges,
        connection.source,
        connection.target,
        generateId,
      );
      if (action === 'noop') return;
      setEdges(nextDomainEdges.map(toFlowEdge));
      setMapGraph(map.id, collectDomainNodes(), nextDomainEdges);
    },
    [edges, setEdges, collectDomainNodes, map.id, setMapGraph],
  );

  /**
   * Создаёт новый узел в указанной точке flow-координат.
   * Используется и для двойного клика, и для кнопки «+».
   */
  const createNodeAt = useCallback(
    (position: { x: number; y: number }) => {
      const node: MindMapNode = {
        id: generateId(),
        type: 'custom',
        position,
        data: { label: 'Новый узел', shape: 'rounded', color: 'default' },
      };
      addNodeStore(map.id, node);
    },
    [addNodeStore, map.id],
  );

  /**
   * Двойной клик по холсту → новый узел.
   * ВАЖНО: проверяем, что клик был именно по пустой области (.react-flow__pane),
   * а не по узлу — иначе при двойном клике по узлу одновременно открывался бы
   * редактор и создавался новый узел в координатах клика.
   */
  const onPaneDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      // если клик пришёлся на узел, ребро или панель контролов — игнорируем
      if (
        target.closest('.react-flow__node') ||
        target.closest('.react-flow__edge') ||
        target.closest('.react-flow__panel') ||
        target.closest('.react-flow__controls') ||
        target.closest('.react-flow__minimap')
      ) {
        return;
      }
      const position = rf.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      createNodeAt(position);
    },
    [rf, createNodeAt],
  );

  /** Кнопка «+» в Controls: создаёт узел в центре текущего viewport. */
  const onAddNodeFromControl = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const centerScreen = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const position = rf.screenToFlowPosition(centerScreen);
    createNodeAt(position);
  }, [rf, createNodeAt]);

  const onNodeDoubleClick = useCallback((_e: React.MouseEvent, node: Node) => {
    setEditorNodeId(node.id);
  }, []);

  const memoizedNodes = useMemo(() => nodes, [nodes]);
  const memoizedEdges = useMemo(() => edges, [edges]);

  return (
    <div className="mind-map" ref={containerRef} data-testid="mindmap-canvas">
      <ReactFlow
        nodes={memoizedNodes}
        edges={memoizedEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onNodesDelete={onNodesDelete}
        onEdgesDelete={onEdgesDelete}
        onConnect={onConnect}
        onPaneContextMenu={(e) => e.preventDefault()}
        onDoubleClick={onPaneDoubleClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onInit={setRfInstance}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        deleteKeyCode={['Delete', 'Backspace']}
        proOptions={{ hideAttribution: true }}
        edgesFocusable
        elementsSelectable
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />
        <Controls className="mind-map__controls">
          <ControlButton
            onClick={onAddNodeFromControl}
            title="Добавить узел в центр холста"
            aria-label="Добавить узел"
          >
            <Plus size={14} />
          </ControlButton>
        </Controls>
        <MiniMap
          className="mind-map__minimap"
          nodeStrokeWidth={3}
          pannable
          zoomable
          ariaLabel="Миникарта"
        />
      </ReactFlow>
      <div className="mind-map__hint" role="note">
        Двойной клик по холсту — новый узел. Перетащите от точки к точке — связь.
      </div>
      {editorNodeId && (
        <NodeEditor mapId={map.id} nodeId={editorNodeId} onClose={() => setEditorNodeId(null)} />
      )}
    </div>
  );
};

interface MindMapProps {
  highlightedNodeIds: Set<string>;
  centerOnNodeId: string | null;
  onCenteredOnNode: () => void;
  onCanvasRefChange: (ref: HTMLDivElement | null) => void;
  onCreateFirstMap: () => void;
}

/**
 * Верхний компонент-обёртка для холста карт знаний.
 * Поднимает React Flow Provider, чтобы хук useReactFlow работал в потомках.
 * Если у пользователя нет карт — рендерит EmptyState.
 */
export const MindMap = ({
  highlightedNodeIds,
  centerOnNodeId,
  onCenteredOnNode,
  onCanvasRefChange,
  onCreateFirstMap,
}: MindMapProps) => {
  const map = useMapsStore(selectActiveMap);

  if (!map) {
    return <EmptyState onCreateMap={onCreateFirstMap} />;
  }

  return (
    <ReactFlowProvider>
      <MindMapInner
        key={map.id}
        map={map}
        highlightedNodeIds={highlightedNodeIds}
        centerOnNodeId={centerOnNodeId}
        onCenteredOnNode={onCenteredOnNode}
        onCanvasRefChange={onCanvasRefChange}
      />
    </ReactFlowProvider>
  );
};
