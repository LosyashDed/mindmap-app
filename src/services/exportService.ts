import type { MindMap, NodeColor, NodeShape } from '@/types';

/* ====================================================================== */
/*  Внутренние утилиты                                                     */
/* ====================================================================== */

/**
 * Преобразует имя карты в безопасное имя файла без запрещённых символов.
 */
const sanitizeFilename = (title: string): string => {
  const cleaned = title
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');
  return cleaned.length > 0 ? cleaned : 'mindmap';
};

/**
 * Создаёт ссылку и инициирует скачивание Blob в браузере.
 */
const triggerDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
};

/* ====================================================================== */
/*  JSON экспорт                                                           */
/* ====================================================================== */

/**
 * Сериализует карту в JSON (без поля `id`, чтобы экспорт был портативным).
 */
export const serializeMapToJson = (map: MindMap): string => {
  const { id: _id, ...portable } = map;
  return JSON.stringify(portable, null, 2);
};

/**
 * Экспорт карты в JSON-файл — инициирует скачивание через браузер.
 */
export const exportMapAsJson = (map: MindMap): void => {
  const json = serializeMapToJson(map);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(map.title)}.json`);
};

/* ====================================================================== */
/*  PNG экспорт через canvas                                              */
/* ====================================================================== */

/**
 * Цветовая палитра узлов, синхронизированная с CSS-переменными.
 * Чтение из CSS-переменных вживую (см. resolveColorPalette) делает
 * экспорт чувствительным к текущей теме (светлая/тёмная).
 */
interface NodePaletteEntry {
  bg: string;
  border: string;
  fg: string;
}

const COLOR_KEYS: readonly NodeColor[] = [
  'default',
  'blue',
  'green',
  'orange',
  'red',
  'purple',
  'gray',
];

const resolveColorPalette = (): Record<NodeColor, NodePaletteEntry> => {
  const styles = getComputedStyle(document.body);
  const palette = {} as Record<NodeColor, NodePaletteEntry>;
  for (const key of COLOR_KEYS) {
    palette[key] = {
      bg: styles.getPropertyValue(`--node-${key}-bg`).trim() || '#ffffff',
      border: styles.getPropertyValue(`--node-${key}-border`).trim() || '#d1d9e0',
      fg: styles.getPropertyValue(`--node-${key}-fg`).trim() || '#1f2328',
    };
  }
  return palette;
};

interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Считывает реальные размеры всех узлов из DOM React Flow.
 * Это даёт точные ширины/высоты с учётом фактического текста, формы и шрифта.
 */
const readNodeRectsFromDom = (container: HTMLElement, map: MindMap): NodeRect[] => {
  const elements = Array.from(
    container.querySelectorAll<HTMLElement>('.react-flow__node'),
  );
  const sizeMap = new Map<string, { width: number; height: number }>();
  for (const el of elements) {
    const id = el.dataset.id;
    if (!id) continue;
    sizeMap.set(id, { width: el.offsetWidth, height: el.offsetHeight });
  }

  return map.nodes.map((node) => {
    const measured = sizeMap.get(node.id);
    const width = measured?.width ?? 140;
    const height = measured?.height ?? 40;
    return {
      id: node.id,
      x: node.position.x,
      y: node.position.y,
      width,
      height,
    };
  });
};

interface CanvasRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const computeBounds = (rects: NodeRect[], padding: number): CanvasRect => {
  if (rects.length === 0) {
    return { left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400 };
  }
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const r of rects) {
    if (r.x < left) left = r.x;
    if (r.y < top) top = r.y;
    if (r.x + r.width > right) right = r.x + r.width;
    if (r.y + r.height > bottom) bottom = r.y + r.height;
  }
  return {
    left: left - padding,
    top: top - padding,
    right: right + padding,
    bottom: bottom + padding,
    width: right - left + padding * 2,
    height: bottom - top + padding * 2,
  };
};

/** Рисует прямоугольник со скруглёнными углами. */
const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void => {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

/** Рисует ромб в заданном bounding box. */
const drawDiamond = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void => {
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x + w / 2, y + h);
  ctx.lineTo(x, y + h / 2);
  ctx.closePath();
};

/**
 * Рисует узел согласно его форме и цветовой схеме.
 */
const drawNode = (
  ctx: CanvasRenderingContext2D,
  rect: NodeRect,
  shape: NodeShape,
  palette: NodePaletteEntry,
  label: string,
): void => {
  ctx.fillStyle = palette.bg;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;

  switch (shape) {
    case 'rectangle':
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
      break;
    case 'rounded':
      drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 10);
      ctx.fill();
      ctx.stroke();
      break;
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width / 2,
        rect.height / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
      break;
    case 'diamond':
      drawDiamond(ctx, rect.x, rect.y, rect.width, rect.height);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.fillStyle = palette.fg;
  ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxWidth = rect.width - 16;
  // короткое многострочное wrapping для длинных подписей
  const lines = wrapText(ctx, label, maxWidth);
  const lineHeight = 18;
  const totalH = lines.length * lineHeight;
  const startY = rect.y + rect.height / 2 - totalH / 2 + lineHeight / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, rect.x + rect.width / 2, startY + i * lineHeight);
  });
};

/** Простое слово-by-слово wrapping текста по максимальной ширине. */
const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current.length === 0 ? word : `${current} ${word}`;
    if (ctx.measureText(test).width <= maxWidth || current.length === 0) {
      current = test;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines.slice(0, 3); // максимум 3 строки на узел
};

/**
 * Рисует связь между двумя узлами в виде кубической Безье-кривой.
 *
 * Стороны handles выбираются по взаимному положению узлов: если target
 * расположен слева от source — выходим слева source и входим справа
 * target. Это даёт визуально естественные кривые независимо от того,
 * с какой стороны узел был перетащен пользователем.
 */
const drawEdge = (
  ctx: CanvasRenderingContext2D,
  source: NodeRect,
  target: NodeRect,
  strokeStyle: string,
): void => {
  const sourceCenter = source.x + source.width / 2;
  const targetCenter = target.x + target.width / 2;
  const targetIsLeft = targetCenter < sourceCenter;

  const sx = targetIsLeft ? source.x : source.x + source.width;
  const sy = source.y + source.height / 2;
  const tx = targetIsLeft ? target.x + target.width : target.x;
  const ty = target.y + target.height / 2;
  const dx = Math.max(80, Math.abs(tx - sx) * 0.5);
  const sourceCp = targetIsLeft ? sx - dx : sx + dx;
  const targetCp = targetIsLeft ? tx + dx : tx - dx;

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.bezierCurveTo(sourceCp, sy, targetCp, ty, tx, ty);
  ctx.stroke();
};

interface ExportPngOptions {
  /** Отступ вокруг bounding box в пикселях. По умолчанию 60. */
  padding?: number;
  /** Множитель плотности пикселей (Retina). По умолчанию 2. */
  pixelRatio?: number;
}

/**
 * Экспорт карты знаний в PNG.
 *
 * В отличие от подхода через html-to-image (который не захватывает SVG-edges
 * React Flow), здесь карта целиком рендерится на HTML5 canvas:
 *  1. Из DOM `.react-flow__node` считываются реальные размеры узлов.
 *  2. Вычисляется bounding box, создаётся canvas нужного размера.
 *  3. Поверх фона рисуются все связи (Безье-кривые).
 *  4. Сверху отрисовываются узлы с учётом формы, цвета и текста (wrap).
 *  5. Canvas конвертируется в PNG-Blob и инициируется скачивание.
 *
 * Преимущества:
 *  - Связи гарантированно попадают в финальный PNG.
 *  - Не зависит от внешних библиотек (html-to-image, html2canvas).
 *  - Уважает текущую тему: цвета читаются из CSS-переменных вживую.
 *  - Поддерживает Retina через pixelRatio.
 *
 * @param container — DOM-элемент `.mind-map`, содержащий React Flow
 * @param map — карта знаний для экспорта
 * @param options — переопределения отступа и плотности пикселей
 */
export const exportMindMapAsPng = async (
  container: HTMLElement,
  map: MindMap,
  options: ExportPngOptions = {},
): Promise<void> => {
  if (map.nodes.length === 0) {
    throw new Error('Карта пуста — нечего экспортировать');
  }
  const padding = options.padding ?? 60;
  const pixelRatio = options.pixelRatio ?? 2;

  const rects = readNodeRectsFromDom(container, map);
  const bounds = computeBounds(rects, padding);

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(bounds.width * pixelRatio);
  canvas.height = Math.ceil(bounds.height * pixelRatio);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Не удалось получить 2D-контекст canvas');
  }
  ctx.scale(pixelRatio, pixelRatio);

  // Фон
  const styles = getComputedStyle(document.body);
  const backgroundColor =
    styles.getPropertyValue('--color-bg-canvas').trim() ||
    styles.backgroundColor ||
    '#ffffff';
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, bounds.width, bounds.height);

  // Сдвигаем координаты так, чтобы (bounds.left, bounds.top) → (0, 0)
  ctx.save();
  ctx.translate(-bounds.left, -bounds.top);

  const palette = resolveColorPalette();
  const edgeColor =
    styles.getPropertyValue('--color-border-strong').trim() || '#afb8c1';

  const rectById = new Map(rects.map((r) => [r.id, r]));

  // 1) рисуем связи под узлами
  for (const edge of map.edges) {
    const source = rectById.get(edge.source);
    const target = rectById.get(edge.target);
    if (!source || !target) continue;
    drawEdge(ctx, source, target, edgeColor);
  }

  // 2) рисуем узлы поверх связей
  for (const node of map.nodes) {
    const rect = rectById.get(node.id);
    if (!rect) continue;
    drawNode(ctx, rect, node.data.shape, palette[node.data.color] ?? palette.default, node.data.label);
  }

  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('canvas.toBlob вернул null'));
    }, 'image/png');
  });
  triggerDownload(blob, `${sanitizeFilename(map.title)}.png`);
};
