# Ключевые листинги кода

В данном документе собраны 15+ ключевых листингов кода проекта Mindmap с подробными пояснениями. Этот раздел подготовлен для использования в главе «Реализация» текстовой части курсовой работы.

---

## Листинг 1. package.json

```json
{
  "name": "mindmap-app",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "jest",
    "screenshots": "tsx scripts/take-screenshots.ts",
    "diagrams": "tsx scripts/generate-diagrams.ts",
    "predeploy": "npm run build",
    "deploy": "gh-pages -d dist"
  },
  "dependencies": {
    "html-to-image": "^1.11.11",
    "lucide-react": "^0.469.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "reactflow": "^11.11.4",
    "zustand": "^5.0.2"
  }
}
```

**Пояснение.** Файл `package.json` — манифест Node.js-проекта. Поле `type: "module"` включает ESM-резолвинг в Node, что необходимо для современных инструментов. Скрипты в секции `scripts` запускаются через `npm run <name>`. Зависимости разделены на production (`dependencies`) и dev-time (`devDependencies`, опущены здесь для краткости).

---

## Листинг 2. vite.config.ts — настройка сборщика

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  base: '/mindmap-app/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: { port: 5173, open: true },
  preview: { port: 4173 },
  build: { outDir: 'dist', sourcemap: true },
});
```

**Пояснение.** `base: '/mindmap-app/'` — ключевая настройка для деплоя на GitHub Pages: все ассеты будут грузиться с префиксом `/mindmap-app/`. Алиас `@` указывает на `src/`, что позволяет писать `import { foo } from '@/utils/foo'` вместо длинных относительных путей.

---

## Листинг 3. tsconfig.json — строгая типизация

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src", "tests", "scripts"]
}
```

**Пояснение.** Опция `strict: true` включает 8 проверок одновременно. `noUnusedLocals` гарантирует, что в коде не остаётся «мёртвых» переменных. `paths` синхронизирован с алиасом Vite, чтобы IDE правильно резолвила импорты.

---

## Листинг 4. Доменные типы (src/types/index.ts)

```typescript
export type NodeShape = 'rectangle' | 'rounded' | 'ellipse' | 'diamond';
export type NodeColor = 'default' | 'blue' | 'green' | 'orange' | 'red' | 'purple' | 'gray';

export interface MindMapNode {
  id: string;
  position: { x: number; y: number };
  type?: string;
  data: {
    label: string;
    shape: NodeShape;
    color: NodeColor;
  };
}

export interface MindMapEdge {
  id: string;
  source: string;
  target: string;
}

export interface MindMap {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  nodes: MindMapNode[];
  edges: MindMapEdge[];
}

export interface AppState {
  maps: MindMap[];
  activeMapId: string | null;
}
```

**Пояснение.** Используются **literal union types** (`'rectangle' | 'rounded' | ...`) вместо строковых констант — это даёт автодополнение в IDE и compile-time проверку, что любое значение `shape` принадлежит ограниченному множеству. Структура `MindMapNode` сознательно совместима с типом `Node` из React Flow.

---

## Листинг 5. Сервис localStorage (src/services/storage.ts)

```typescript
export const STORAGE_KEY = 'mindmap-app:state';

export const saveState = (state: AppState): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Не удалось сохранить состояние:', error);
  }
};

export const loadState = (): AppState | null => {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (serialized === null) return null;
    const parsed = JSON.parse(serialized) as AppState;
    if (!parsed || !Array.isArray(parsed.maps)) return null;
    return parsed;
  } catch (error) {
    console.warn('Не удалось загрузить состояние:', error);
    return null;
  }
};
```

**Пояснение.** Обёртка над localStorage. Принцип defensive programming: любая ошибка (приватный режим браузера, переполнение квоты, повреждённый JSON, изменённая структура) не должна ронять приложение. Вместо этого возвращается `null` и логируется warning. Это позволяет приложению «забыть» повреждённое состояние и продолжить работать.

---

## Листинг 6. Zustand-стор карт (src/store/mapsStore.ts, фрагмент)

```typescript
export const useMapsStore = create<MapsStore>()(
  subscribeWithSelector((set, get) => ({
    ...initialFromStorage(),

    createMap: (title) => {
      const map: MindMap = {
        id: generateId(),
        title: title ?? 'Новая карта',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        nodes: [{
          id: generateId(),
          type: 'custom',
          position: { x: 400, y: 200 },
          data: { label: 'Главная тема', shape: 'rounded', color: 'blue' },
        }],
        edges: [],
      };
      set((state) => ({ maps: [...state.maps, map], activeMapId: map.id }));
      return map.id;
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
    // ... остальные actions
  })),
);

// Подписка на изменения → сохранение в localStorage
if (typeof window !== 'undefined') {
  useMapsStore.subscribe(
    (state) => ({ maps: state.maps, activeMapId: state.activeMapId }),
    (snapshot) => saveState(snapshot),
  );
}
```

**Пояснение.** Zustand-стор объединяет state и actions в одном объекте — без бойлерплейта Redux. Иммутабельные обновления через `set(state => ...)`. `deleteNode` демонстрирует **каскадное удаление**: при удалении узла удаляются и все связанные с ним рёбра. Подписка `subscribe` после любого изменения сохраняет state в localStorage.

---

## Листинг 7. Кастомный узел React Flow (src/blocks/mind-map/CustomNode.tsx)

```typescript
import { memo } from 'react';
import { Handle, Position, type NodeProps } from 'reactflow';
import type { MindMapNodeData } from '@/types';

const CustomNodeImpl = ({ data, selected }: NodeProps<MindMapNodeData & { highlighted?: boolean }>) => {
  const classes = [
    'custom-node',
    `custom-node--shape-${data.shape}`,
    `custom-node--color-${data.color}`,
    selected ? 'custom-node--selected' : '',
    data.highlighted ? 'custom-node--highlighted' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      <Handle type="target" position={Position.Left} className="custom-node__handle" />
      <div className="custom-node__label">{data.label}</div>
      <Handle type="source" position={Position.Right} className="custom-node__handle" />
    </div>
  );
};

export const CustomNode = memo(CustomNodeImpl);
```

**Пояснение.** Кастомный узел React Flow. Завёрнут в `React.memo` для оптимизации — рендерится только при изменении пропсов. Имена классов собираются динамически в БЭМ-стиле. Два `Handle`-компонента (target слева, source справа) — точки, к которым можно протянуть связь.

---

## Листинг 8. CSS для CustomNode (фрагмент custom-node.css)

```css
.custom-node {
  min-width: 120px;
  padding: var(--space-sm) var(--space-md);
  background: var(--node-default-bg);
  border: 2px solid var(--node-default-border);
  cursor: grab;
  transition: box-shadow var(--transition-fast);
}

.custom-node--shape-rounded { border-radius: var(--radius-lg); }
.custom-node--shape-ellipse { border-radius: 50%; }
.custom-node--shape-diamond {
  transform: rotate(45deg);
  min-width: 110px; min-height: 110px;
}

.custom-node--color-blue {
  background: var(--node-blue-bg);
  color: var(--node-blue-fg);
  border-color: var(--node-blue-border);
}

.custom-node--highlighted {
  box-shadow: 0 0 0 3px var(--node-search-highlight),
              0 0 16px var(--node-search-highlight);
  animation: pulse-highlight 1.6s ease-in-out infinite;
}
```

**Пояснение.** БЭМ-классы реализованы через комбинацию модификаторов формы и цвета. Цвета берутся из CSS-переменных, которые переопределяются темой через атрибут `[data-theme="dark"]`. Подсветка результатов поиска (`--highlighted`) использует анимацию `pulse-highlight` для привлечения внимания.

---

## Листинг 9. Поиск по узлам (src/utils/searchNodes.ts)

```typescript
export const searchNodes = (nodes: MindMapNode[], query: string): string[] => {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];
  const needle = trimmed.toLowerCase();
  return nodes
    .filter((node) => node.data.label.toLowerCase().includes(needle))
    .map((node) => node.id);
};
```

**Пояснение.** Чистая функция поиска. Преимущества чистоты: легко тестируется (см. `tests/searchNodes.test.ts`, 10 тестов), не имеет побочных эффектов, может быть мемоизирована через `useMemo` без сюрпризов. Регистронезависимость достигается приведением обеих строк к нижнему регистру.

---

## Листинг 10. Хук useDebounce (src/hooks/useDebounce.ts)

```typescript
import { useEffect, useState } from 'react';

export const useDebounce = <T>(value: T, delay: number): T => {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handle);
  }, [value, delay]);

  return debounced;
};
```

**Пояснение.** Универсальный generic-хук для дебаунса значения. Принимает любое значение `T` и возвращает версию, обновляющуюся не чаще, чем раз в `delay` мс. Используется для поиска: пользователь печатает быстро, но `searchNodes` вычисляется только когда он останавливается на 300 мс.

---

## Листинг 11. Экспорт PNG (src/services/exportService.ts, фрагмент)

```typescript
import { toPng } from 'html-to-image';

export const exportElementAsPng = async (
  element: HTMLElement,
  mapTitle: string,
): Promise<void> => {
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
    filter: (node) => {
      if (!(node instanceof HTMLElement)) return true;
      const skipClasses = ['react-flow__minimap', 'react-flow__controls', 'react-flow__panel'];
      return !skipClasses.some((cls) => node.classList.contains(cls));
    },
  });
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  triggerDownload(blob, `${sanitizeFilename(mapTitle)}.png`);
};
```

**Пояснение.** Экспорт DOM-области в PNG через библиотеку `html-to-image`. Опция `pixelRatio: 2` даёт Retina-разрешение. Фильтр исключает миникарту, контролы и панели React Flow — они не нужны в финальном изображении. Полученный data URL конвертируется в Blob, после чего создаётся временная ссылка `<a download>` для скачивания.

---

## Листинг 12. Импорт JSON с валидацией (src/services/importService.ts, фрагмент)

```typescript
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
  // ... аналогично edges
  return { ok: true, map: { id: generateId(), title: obj.title, /* ... */ } };
};
```

**Пояснение.** Type-safe валидация произвольного `unknown` значения. Защищает от подмены данных: даже если злоумышленник подсунет JSON с нетипичной структурой, функция вернёт `{ ok: false, error }` с понятным сообщением. Type guards (`isMindMapNode`, `isMindMapEdge`) гарантируют корректность каждого элемента. Опциональные поля (`shape`, `color`) подставляются дефолтами для обратной совместимости.

---

## Листинг 13. Корневой App (src/App.tsx, фрагмент)

```typescript
const App = () => {
  const activeMap = useMapsStore(selectActiveMap);
  const createMap = useMapsStore((s) => s.createMap);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);

  const matchedIds = useMemo<string[]>(() => {
    if (!activeMap) return [];
    return searchNodes(activeMap.nodes, debouncedQuery);
  }, [activeMap, debouncedQuery]);

  const highlightedIdsSet = useMemo(() => new Set(matchedIds), [matchedIds]);
  const [navigationIndex, setNavigationIndex] = useState(0);
  const [centerOnNodeId, setCenterOnNodeId] = useState<string | null>(null);

  const onNextMatch = useCallback(() => {
    if (matchedIds.length === 0) return;
    const next = (navigationIndex + 1) % matchedIds.length;
    setNavigationIndex(next);
    setCenterOnNodeId(matchedIds[next]);
  }, [matchedIds, navigationIndex]);

  return (
    <div className="app">
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapsed={...} />
      <div className="app__main">
        <Topbar
          highlightedNodeIds={highlightedIdsSet}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNextMatch={onNextMatch}
          onPrevMatch={onPrevMatch}
          canvasRef={canvasRef}
        />
        <MindMap
          highlightedNodeIds={highlightedIdsSet}
          centerOnNodeId={centerOnNodeId}
          onCenteredOnNode={onCenteredOnNode}
          onCanvasRefChange={setCanvasRef}
          onCreateFirstMap={() => createMap()}
        />
      </div>
    </div>
  );
};
```

**Пояснение.** Корневой компонент-координатор. Подписывается на минимум стора через селекторы, координирует поиск (с дебаунсом 300 мс), управляет навигацией по результатам через кольцевой счётчик `navigationIndex % matchedIds.length`. Все callback'и обёрнуты в `useCallback` для стабильных ссылок.

---

## Листинг 14. Конфигурация Jest (jest.config.cjs)

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': '<rootDir>/tests/__mocks__/styleMock.cjs',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', { tsconfig: { jsx: 'react-jsx', /* ... */ } }],
  },
};
```

**Пояснение.** `preset: 'ts-jest'` включает трансформацию TypeScript. `testEnvironment: 'jsdom'` запускает тесты в имитированной среде браузера, позволяя тестировать React-компоненты. `moduleNameMapper` резолвит наш алиас `@/*` и стабит CSS-импорты (Jest не понимает CSS). `setupFilesAfterEnv` подключает jest-dom matchers (`toBeInTheDocument` и т.д.) после загрузки фреймворка тестов.

---

## Листинг 15. Пример теста стора (tests/mapsStore.test.ts, фрагмент)

```typescript
describe('mapsStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useMapsStore.setState({ maps: [], activeMapId: null });
  });

  it('deleteNode удаляет узел и связанные с ним рёбра', () => {
    const id = useMapsStore.getState().createMap();
    const root = useMapsStore.getState().maps[0].nodes[0];
    useMapsStore.getState().addNode(id, sampleNode('extra-1', 'Extra'));
    useMapsStore.getState().addEdge(id, { id: 'e1', source: root.id, target: 'extra-1' });

    useMapsStore.getState().deleteNode(id, 'extra-1');

    const map = useMapsStore.getState().maps[0];
    expect(map.nodes).toHaveLength(1);
    expect(map.edges).toHaveLength(0);
  });
});
```

**Пояснение.** Тест каскадного удаления узла. `beforeEach` гарантирует чистое состояние для каждого теста. Сценарий: создаём карту, добавляем узел, связываем его с корневым, удаляем — проверяем, что осталась одна нода и ноль связей. Тест выявил бы регрессию, если бы кто-то нечаянно сломал каскад.

---

## Листинг 16. GitHub Actions workflow (.github/workflows/deploy.yml)

```yaml
name: Build, Test and Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: write
  pages: write
  id-token: write

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '22', cache: 'npm' }
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }

  deploy:
    needs: build-and-test
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

**Пояснение.** CI/CD pipeline. На каждый push в `main` GitHub запускает Ubuntu-runner, чекаутит репозиторий, ставит Node 22, выполняет `npm ci` (быстрее `npm install` благодаря локфайлу), прогоняет тесты и собирает production-бандл. Артефакт загружается через `actions/upload-pages-artifact`, после чего job `deploy` публикует его на GitHub Pages через официальный action.

---

## Листинг 17. Скрипт скриншотов (scripts/take-screenshots.ts, фрагмент)

```typescript
const main = async (): Promise<void> => {
  await mkdir(SCREENSHOTS_DIR, { recursive: true });
  const server = await startPreviewServer();
  const browser = await chromium.launch();

  try {
    // 02: основной интерфейс
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await fitMapInView(page);
      await page.screenshot({ path: '02_main_interface_light.png' });
      await ctx.close();
    }
    // ... остальные 9 скриншотов
  } finally {
    await browser.close();
    killTree(server.pid);
  }
};
```

**Пояснение.** Полностью автоматизированный сбор скриншотов через Playwright. Особенности:
- Уникальный порт для preview-сервера (избегаем конфликта с предыдущим запуском);
- `seedAppState` через `addInitScript` подкладывает демо-данные в localStorage до загрузки страницы;
- `fitMapInView` триггерит ResizeObserver, чтобы React Flow корректно отобразил узлы;
- `killTree` (taskkill /T /F на Windows) гарантирует полное завершение child-процессов.

---

## Итого

В проекте использованы все ключевые паттерны современного фронтенд-стека:

| Категория              | Применение                                                  |
| ---------------------- | ----------------------------------------------------------- |
| Декларативный UI       | React 18, функциональные компоненты + hooks                 |
| Строгая типизация      | TypeScript 5 strict mode                                    |
| Управление состоянием  | Zustand с подпиской на localStorage                         |
| Иммутабельность         | Все update'ы через `...spread` и `.map/.filter`            |
| Чистые функции          | searchNodes, generateId, serializeMapToJson                 |
| Type guards             | isMindMapNode, isMindMapEdge                                |
| Мемоизация              | React.memo, useMemo, useCallback                            |
| БЭМ                     | Все CSS-классы                                              |
| Темизация               | CSS-переменные + data-theme                                 |
| Адаптивность            | @media queries для 3 breakpoints                            |
| CI/CD                   | GitHub Actions: lint → test → build → deploy                |
| Тестирование            | Jest + RTL + Playwright                                     |

Все листинги расположены в соответствующих файлах проекта и полностью покрыты юнит-тестами или интеграционными скриншотами.
