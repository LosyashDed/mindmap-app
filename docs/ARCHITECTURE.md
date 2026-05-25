# Архитектура приложения Mindmap

В этом документе описана архитектура приложения с разделением ответственности между слоями, потоком данных и применёнными паттернами проектирования.

## 1. Архитектурный стиль

Приложение реализовано в стиле **компонентно-ориентированной SPA-архитектуры** с **однонаправленным потоком данных** (unidirectional data flow), близким к парадигме Flux:

```
User Event → Action → Store → State → UI rerender
```

В отличие от классического Flux/Redux, в качестве менеджера состояния используется Zustand, который не требует action-объектов и редьюсеров. Действия — это методы стора, изменяющие state через `set()`.

## 2. Структурное разделение на слои

Кодовая база разделена на следующие логические слои:

| Слой              | Папка             | Ответственность                                  |
| ----------------- | ----------------- | ------------------------------------------------ |
| **Презентация**   | `src/blocks/`     | UI-компоненты по методологии БЭМ                 |
| **Состояние**     | `src/store/`      | Zustand-сторы (mapsStore, themeStore)           |
| **Сервисы**       | `src/services/`   | Бизнес-логика: storage, export, import           |
| **Типы**          | `src/types/`      | Доменные типы TypeScript                         |
| **Утилиты**       | `src/utils/`      | Чистые функции (generateId, searchNodes)         |
| **Хуки**          | `src/hooks/`      | Переиспользуемые React-хуки                      |
| **Корень**        | `src/`            | App.tsx, main.tsx, глобальный CSS               |

Каждый слой имеет чётко очерченные обязанности и зависит **только сверху вниз** (компоненты используют сторы, сторы — сервисы, сервисы — утилиты и типы), что исключает циклические импорты.

## 3. Структура файлов и БЭМ

В рамках БЭМ-методологии каждый блок UI размещён в собственной папке:

```
src/blocks/sidebar/
├── Sidebar.tsx
└── sidebar.css

src/blocks/topbar/
├── Topbar.tsx
└── topbar.css

src/blocks/mind-map/
├── MindMap.tsx
├── mind-map.css
├── CustomNode.tsx
└── custom-node.css
...
```

Имена CSS-классов следуют паттерну `<block>__<element>--<modifier>`:

```css
.sidebar { /* блок */ }
.sidebar__list { /* элемент */ }
.sidebar__item--active { /* модификатор состояния */ }

.custom-node { /* блок */ }
.custom-node--shape-rounded { /* модификатор формы */ }
.custom-node--color-blue { /* модификатор цвета */ }
.custom-node--highlighted { /* модификатор состояния поиска */ }
```

Это позволяет:
- Однозначно определить, к какому блоку относится класс;
- Избежать конфликтов имён без CSS-in-JS;
- Удобно стилизовать состояния через комбинации модификаторов.

## 4. Описание ключевых блоков

### 4.1. App (`src/App.tsx`)

Корневой компонент-координатор. Не содержит сложной бизнес-логики, выполняет три задачи:

1. **Раскладка**: рендерит Sidebar (левая часть) и `app__main` (правая часть, содержащая Topbar и MindMap).
2. **Координация поиска**: хранит `searchQuery`, считает `matchedIds` через `searchNodes`, управляет навигацией по результатам (`navigationIndex`, `centerOnNodeId`).
3. **Адаптивность**: следит за `window.innerWidth`, автоматически сворачивает Sidebar на узких экранах.

### 4.2. Sidebar (`src/blocks/sidebar/Sidebar.tsx`)

Боковая панель со списком карт. Использует селекторы Zustand (`useMapsStore((s) => s.maps)`) для подписки на минимально необходимые поля стора (избегая лишних перерисовок).

Каждый элемент списка — это вложенный компонент `SidebarItem`, отвечающий за рендер карточки карты и её контекстного меню (через локальное состояние `menuOpen`).

### 4.3. Topbar (`src/blocks/topbar/Topbar.tsx`)

Верхняя панель. Координирует:
- Инлайн-редактирование названия активной карты (state `editingTitle`, `titleDraft`).
- Поисковую строку (передаёт props в компонент `Search`).
- Меню экспорта (PNG/JSON) и импорта (file input).
- Подтверждение очистки карты.
- Тост-уведомления о результате импорта.

Получает ссылку `canvasRef` от родителя для экспорта PNG.

### 4.4. MindMap (`src/blocks/mind-map/MindMap.tsx`)

Самый сложный блок — холст карты знаний. Структура двухуровневая:
- `MindMap` — оборачивает в `ReactFlowProvider`, обрабатывает случай отсутствия активной карты (рендер `EmptyState`).
- `MindMapInner` — основная логика: useNodesState/useEdgesState (внутренний state React Flow), синхронизация со стором, обработчики событий drag/drop/connect/delete.

**Ключевое решение архитектуры**: вместо передачи `nodes` напрямую из стора в React Flow используется внутренний state через `useNodesState`. Это критично — иначе каждое dimensions-change-событие провоцирует пересоздание массива и сбрасывает измерения React Flow, что оставляет узлы в `visibility: hidden`. Синхронизация со стором происходит только при дискретных действиях: `onNodeDragStop`, `onNodesDelete`, `onEdgesDelete`, `onConnect`.

### 4.5. CustomNode (`src/blocks/mind-map/CustomNode.tsx`)

Кастомный рендер узла React Flow. Завёрнут в `React.memo`, потому что рендерится много раз. Принимает `data: { label, shape, color, highlighted }` и собирает className из БЭМ-модификаторов. Содержит два React Flow Handle (target слева, source справа).

### 4.6. NodeEditor (`src/blocks/node-editor/NodeEditor.tsx`)

Модальное окно редактирования узла. Локальное состояние для form: `label`, `shape`, `color`. При «Сохранить» вызывает `updateNode` из стора. Закрывается по Escape, клику по backdrop'у и кнопке X. Удаление узла идёт через двухступенчатое подтверждение (без alert).

### 4.7. Search (`src/blocks/search/Search.tsx`)

Глупый презентационный компонент — всё состояние снаружи (управляется через props). Содержит поле ввода, счётчик совпадений, кнопки навигации.

### 4.8. ThemeToggle (`src/blocks/theme-toggle/ThemeToggle.tsx`)

Маленькая кнопка-переключатель. Привязана к `themeStore.toggleTheme`. Меняет иконку (Moon/Sun) в зависимости от текущей темы.

### 4.9. EmptyState (`src/blocks/empty-state/EmptyState.tsx`)

Дружелюбное пустое состояние с SVG-иллюстрацией и CTA-кнопкой. Используется когда `activeMap === null`.

## 5. Состояние и Zustand

### 5.1. mapsStore (`src/store/mapsStore.ts`)

Главный стор, содержащий:
- `maps: MindMap[]` — все карты пользователя;
- `activeMapId: string | null` — id активной карты;
- Действия: `createMap`, `deleteMap`, `renameMap`, `setActiveMap`, `importMap`, `setMapGraph`, `addNode`, `updateNode`, `deleteNode`, `addEdge`, `deleteEdge`, `clearMap`.

Все действия иммутабельны: они создают новые массивы и объекты, не мутируя существующие. Метод `touch()` гарантирует обновление `updatedAt` при каждой модификации карты.

При создании стора (`initialFromStorage`) выполняется попытка загрузить состояние из localStorage. Три случая:
1. Состояние найдено и непустое → используется.
2. Состояние найдено, но пустое (пользователь явно очистил всё) → пустое состояние, показывается EmptyState.
3. Состояние не найдено (первый запуск) → создаётся демо-карта.

### 5.2. themeStore (`src/store/themeStore.ts`)

Маленький стор с одним полем `theme: 'light' | 'dark'` и двумя действиями (`toggleTheme`, `setTheme`). При создании читает тему из localStorage или системы (`prefers-color-scheme`). Подписка применяет `data-theme` атрибут к `<html>`.

### 5.3. Селекторы

Для оптимизации подписок используются селекторные функции:

```typescript
// Подписка только на изменение activeMap, а не всего state
const map = useMapsStore(selectActiveMap);

// Подписка только на массив maps
const maps = useMapsStore((s) => s.maps);
```

Это позволяет React не перерисовывать компоненты при изменении невязанных полей.

## 6. Сервисы

### 6.1. storage.ts

Тонкая обёртка над localStorage:
- `saveState(state)` / `loadState()` для `AppState`;
- `saveTheme(theme)` / `loadTheme()` для темы;
- `clearState()` для полной очистки.

Все операции обернуты в `try/catch` — приватный режим браузера, переполнение квоты или повреждённые данные не должны ломать приложение.

### 6.2. exportService.ts

- `serializeMapToJson(map)` — чистая функция сериализации.
- `exportMapAsJson(map)` — создаёт Blob и инициирует скачивание через временный `<a>`.
- `exportElementAsPng(element, mapTitle)` — асинхронная функция, использует `html-to-image` для конвертации DOM в Data URL, затем создаёт Blob и скачивает.

### 6.3. importService.ts

- `validateAndNormalizeImport(raw)` — чистая функция валидации произвольного значения. Проверяет наличие обязательных полей (`title`, `nodes[]`, `edges[]`), валидирует структуру каждого узла и связи через type guards. Возвращает `{ ok: true, map }` или `{ ok: false, error }`.
- `importMapFromFile(file)` — асинхронная обёртка: читает файл, парсит JSON, вызывает валидацию.

## 7. Поток данных при типичных сценариях

### 7.1. Создание узла двойным кликом

```
User: dblclick на холсте
  → MindMapInner.onPaneDoubleClick
    → rf.screenToFlowPosition(event coords)
    → создание MindMapNode с уникальным id
    → useMapsStore.addNode(mapId, node)
      → mapsStore: set(state => ...)
        → подписка: saveState(state) → localStorage.setItem
        → подписка: useEffect в MindMapInner синхронизирует store → useNodesState
          → setNodes([...nodes, newNode])
            → React Flow перерисовывает
              → DOM обновляется
```

### 7.2. Перетаскивание узла

```
User: drag node
  → React Flow обрабатывает drag (внутренне)
    → onNodesChange (тип 'position') → useNodesState обновляется
      → визуальное перемещение
  User: отпускает кнопку мыши
    → React Flow → MindMapInner.onNodeDragStop(event, node)
      → собирается актуальный массив nodes
      → useMapsStore.setMapGraph(mapId, nodes, edges)
        → mapsStore: set(state => ...)
          → подписка: saveState → localStorage
```

### 7.3. Поиск

```
User: вводит текст в поле поиска
  → Search.onChange → App.setSearchQuery
    → useDebounce(query, 300ms) → debouncedQuery
      → useMemo: searchNodes(activeMap.nodes, debouncedQuery)
        → matchedIds: string[]
          → highlightedIdsSet: Set<string>
            → передаётся в MindMap
              → useEffect: setNodes (обновляет data.highlighted)
                → CustomNode рендерит с custom-node--highlighted
            → useEffect: при изменении matchedIds setCenterOnNodeId(matchedIds[0])
              → useEffect в MindMapInner: rfInstance.setCenter(...)
                → плавная анимация холста к найденному узлу
```

### 7.4. Экспорт PNG

```
User: клик «Экспорт» → «Экспорт PNG»
  → Topbar.onExportPng
    → canvasRef.querySelector('.react-flow')
    → exportElementAsPng(reactFlowEl, mapTitle)
      → toPng(element, options)
        → html-to-image: snapshot of DOM → SVG → canvas → PNG dataUrl
      → fetch(dataUrl).blob()
      → triggerDownload(blob, '<title>.png')
        → создаётся <a download="..."> → click() → download
```

## 8. Принцип единого источника истины

Все доменные данные хранятся в `mapsStore`. Локальное состояние компонентов (state хуки) допустимо только для UI-аспектов, не относящихся к доменной модели:
- Открыто ли модальное окно;
- Текст черновика при редактировании названия;
- Свёрнут ли Sidebar;
- Запрос поиска (он живёт только в App, потому что нужен только для UI).

Это упрощает рассуждения о коде: чтобы узнать состояние данных, достаточно посмотреть в Zustand-стор; чтобы понять состояние UI — в локальные хуки компонента.

## 9. Применённые паттерны

| Паттерн                  | Где используется                                                |
| ------------------------ | --------------------------------------------------------------- |
| **Composition**          | App склеивает Sidebar/Topbar/MindMap                            |
| **Container / Presenter**| MindMap (container, состояние) и Search (presenter, без состояния) |
| **Custom Hook**          | useDebounce, useLocalStorage                                    |
| **Selector**             | `selectActiveMap`, инлайн-селекторы Zustand                     |
| **Memoization**          | useMemo, useCallback, React.memo                                |
| **Module pattern**       | Сервисы как наборы чистых функций                              |
| **Observer (subscribe)** | Zustand-подписка → saveState                                    |
| **Type Guards**          | `isMindMapNode`, `isMindMapEdge` в importService               |
| **Strategy**             | nodeTypes mapping для React Flow                                |

## 10. Производительность

### 10.1. Рендеринг

- `React.memo` для CustomNode исключает лишние перерисовки при изменении других узлов.
- `useMemo` для `flowNodes`, `flowEdges`, `highlightedIdsSet` — массивы не пересоздаются без причины.
- `useCallback` для всех обработчиков, передаваемых в props (стабильные ссылки → ниже перерисовки).
- Подписки на Zustand с селекторами — компонент перерисуется только при изменении нужного поля.

### 10.2. Сетевой

- Vite-сборка с production-режимом: minification (esbuild), tree-shaking, code splitting (отдельный chunk для reactflow при необходимости).
- Финальный bundle ~111 КБ gzip. Source maps генерируются отдельно для отладки.
- Все ассеты статичны — могут кешироваться CDN GitHub Pages навсегда (с hash в имени).

### 10.3. Хранилище

- Подписка `saveState` срабатывает только при реальном изменении state (equalityFn).
- localStorage I/O синхронный, но размер AppState типично не превышает 10–50 КБ — это miliseconds на запись.

## 11. Безопасность и приватность

- Все данные хранятся **только в браузере пользователя** (localStorage). Серверной части нет.
- Импорт JSON валидируется перед использованием (см. `validateAndNormalizeImport`) — невозможно подсунуть вредоносную структуру.
- Отсутствие eval, innerHTML, dangerouslySetInnerHTML в коде.
- Все user input (label узла, title карты) отображаются как текст (React-эскейп), не как HTML.

## 12. Расширяемость

Архитектура позволяет легко добавлять новые функции:
- Новый тип узла (например, изображение) → расширить `MindMapNodeData`, добавить рендер-ветку в `CustomNode`.
- Новый формат экспорта (Markdown, SVG) → добавить функцию в `exportService.ts` и кнопку в `Topbar`.
- Совместная работа в реальном времени → внедрить WebSocket-слой в `services/realtime.ts`, подписаться на изменения `mapsStore` и транслировать их.

Это иллюстрирует принцип **открытости/закрытости** (Open-Closed Principle): код открыт для расширения и закрыт для изменения существующих частей.

## Диаграммы

См. `docs/diagrams/`:
- `architecture.mermaid/png/svg` — общая архитектура компонентов и сервисов;
- `component-tree.mermaid/png/svg` — иерархия React-компонентов;
- `data-flow.mermaid/png/svg` — последовательность шагов от user action до сохранения.
