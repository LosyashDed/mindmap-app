/**
 * Типы предметной области для приложения карт знаний.
 *
 * Структура данных намеренно совместима с типами `Node` / `Edge`
 * библиотеки React Flow, чтобы исключить промежуточные преобразования.
 */

/** Форма узла карты знаний. */
export type NodeShape = 'rectangle' | 'rounded' | 'ellipse' | 'diamond';

/** Цветовая схема узла. Конкретные значения цвета задаются через CSS-переменные. */
export type NodeColor = 'default' | 'blue' | 'green' | 'orange' | 'red' | 'purple' | 'gray';

/** Данные пользовательского узла, передаваемые в React Flow. */
export interface MindMapNodeData {
  /** Подпись узла (до 200 символов). */
  label: string;
  /** Форма узла. */
  shape: NodeShape;
  /** Цветовая схема узла. */
  color: NodeColor;
}

/** Узел карты знаний. */
export interface MindMapNode {
  /** Уникальный идентификатор узла внутри карты. */
  id: string;
  /** Позиция узла на холсте в координатах React Flow. */
  position: { x: number; y: number };
  /** Тип ноды для React Flow. Всегда 'custom' — рендерится через CustomNode. */
  type?: string;
  /** Данные узла. */
  data: MindMapNodeData;
}

/** Связь между двумя узлами карты. */
export interface MindMapEdge {
  /** Уникальный идентификатор связи. */
  id: string;
  /** id узла-источника. */
  source: string;
  /** id узла-получателя. */
  target: string;
}

/** Карта знаний (mind map) — отдельный документ. */
export interface MindMap {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

/** Корневое состояние приложения, сохраняемое в localStorage. */
export interface AppState {
  maps: MindMap[];
  activeMapId: string | null;
}

/** Тема оформления. */
export type Theme = 'light' | 'dark';

/** Описание варианта цвета для UI-палитры. */
export interface ColorOption {
  value: NodeColor;
  label: string;
  /** Hex-значение для отображения превью кнопки. */
  preview: string;
}

/** Описание варианта формы для UI-палитры. */
export interface ShapeOption {
  value: NodeShape;
  label: string;
}
