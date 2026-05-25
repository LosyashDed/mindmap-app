import type { MindMap, MindMapEdge, MindMapNode } from '@/types';
import { generateId } from '@/utils/generateId';

/** Результат проверки корректности импортируемого JSON. */
export interface ImportResult {
  ok: boolean;
  map?: MindMap;
  error?: string;
}

const isMindMapNode = (value: unknown): value is MindMapNode => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'string') return false;
  if (typeof candidate.position !== 'object' || candidate.position === null) return false;
  const position = candidate.position as Record<string, unknown>;
  if (typeof position.x !== 'number' || typeof position.y !== 'number') return false;
  if (typeof candidate.data !== 'object' || candidate.data === null) return false;
  const data = candidate.data as Record<string, unknown>;
  return typeof data.label === 'string';
};

const isMindMapEdge = (value: unknown): value is MindMapEdge => {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.source === 'string' &&
    typeof candidate.target === 'string'
  );
};

/**
 * Валидирует распарсенный JSON и преобразует его в полноценный объект MindMap.
 * Назначает новый `id`, обновляет `createdAt`/`updatedAt`,
 * заполняет недостающие поля разумными умолчаниями.
 *
 * @param raw — произвольное значение, полученное из JSON.parse
 * @returns ImportResult с ok=true и map, либо ok=false и error
 */
export const validateAndNormalizeImport = (raw: unknown): ImportResult => {
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'Файл не содержит корректный JSON-объект' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.title !== 'string') {
    return { ok: false, error: 'В файле отсутствует поле title' };
  }
  if (!Array.isArray(obj.nodes)) {
    return { ok: false, error: 'В файле отсутствует массив nodes' };
  }
  if (!Array.isArray(obj.edges)) {
    return { ok: false, error: 'В файле отсутствует массив edges' };
  }

  const nodes: MindMapNode[] = [];
  for (const node of obj.nodes) {
    if (!isMindMapNode(node)) {
      return { ok: false, error: 'Найден узел с некорректной структурой' };
    }
    nodes.push({
      id: node.id,
      type: 'custom',
      position: node.position,
      data: {
        label: node.data.label,
        shape: node.data.shape ?? 'rounded',
        color: node.data.color ?? 'default',
      },
    });
  }

  const edges: MindMapEdge[] = [];
  for (const edge of obj.edges) {
    if (!isMindMapEdge(edge)) {
      return { ok: false, error: 'Найдена связь с некорректной структурой' };
    }
    edges.push({ id: edge.id, source: edge.source, target: edge.target });
  }

  const now = Date.now();
  const map: MindMap = {
    id: generateId(),
    title: obj.title,
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
    updatedAt: now,
    nodes,
    edges,
  };
  return { ok: true, map };
};

/**
 * Читает файл, выбранный пользователем, и парсит его как карту знаний.
 */
export const importMapFromFile = async (file: File): Promise<ImportResult> => {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    return validateAndNormalizeImport(parsed);
  } catch (error) {
    return { ok: false, error: `Не удалось прочитать файл: ${(error as Error).message}` };
  }
};
