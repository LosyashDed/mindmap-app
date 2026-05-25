# Модель данных Mindmap

В этом документе описана доменная модель приложения, её формальная JSON-схема и приведён пример сериализованной карты знаний.

## 1. Состав модели

Модель состоит из шести типов TypeScript:

| Тип               | Назначение                                              |
| ----------------- | ------------------------------------------------------- |
| `AppState`        | Корневое состояние приложения                          |
| `MindMap`         | Отдельная карта знаний                                 |
| `MindMapNode`     | Узел карты                                             |
| `MindMapNodeData` | Содержимое узла (label, форма, цвет)                   |
| `MindMapEdge`     | Связь между двумя узлами                               |
| `NodeShape`       | Перечисление форм: rectangle / rounded / ellipse / diamond |
| `NodeColor`       | Перечисление цветов: default / blue / green / orange / red / purple / gray |

Все типы определены в [src/types/index.ts](../src/types/index.ts).

## 2. Диаграмма классов

См. `docs/diagrams/data-model.png` или исходник `docs/diagrams/data-model.mermaid`.

## 3. JSON-схема (JSON Schema Draft 7)

Ниже приведена формальная схема, которой соответствует экспортированная карта (без поля `id`, так как оно генерируется при импорте).

```json
{
  "$schema": "https://json-schema.org/draft-07/schema#",
  "title": "MindMapExport",
  "type": "object",
  "required": ["title", "nodes", "edges"],
  "additionalProperties": false,
  "properties": {
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200,
      "description": "Название карты"
    },
    "createdAt": {
      "type": "number",
      "description": "Timestamp (мс) создания карты"
    },
    "updatedAt": {
      "type": "number",
      "description": "Timestamp (мс) последнего изменения"
    },
    "nodes": {
      "type": "array",
      "items": { "$ref": "#/definitions/MindMapNode" }
    },
    "edges": {
      "type": "array",
      "items": { "$ref": "#/definitions/MindMapEdge" }
    }
  },
  "definitions": {
    "MindMapNode": {
      "type": "object",
      "required": ["id", "position", "data"],
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "type": { "type": "string", "default": "custom" },
        "position": {
          "type": "object",
          "required": ["x", "y"],
          "properties": {
            "x": { "type": "number" },
            "y": { "type": "number" }
          }
        },
        "data": {
          "type": "object",
          "required": ["label"],
          "properties": {
            "label": { "type": "string", "maxLength": 200 },
            "shape": {
              "type": "string",
              "enum": ["rectangle", "rounded", "ellipse", "diamond"],
              "default": "rounded"
            },
            "color": {
              "type": "string",
              "enum": ["default", "blue", "green", "orange", "red", "purple", "gray"],
              "default": "default"
            }
          }
        }
      }
    },
    "MindMapEdge": {
      "type": "object",
      "required": ["id", "source", "target"],
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "source": { "type": "string", "description": "ID узла-источника" },
        "target": { "type": "string", "description": "ID узла-получателя" }
      }
    }
  }
}
```

## 4. Пример сериализованной карты

Ниже — фактический формат экспорта на примере небольшой карты по теме «Python»:

```json
{
  "title": "Python — карта знаний",
  "createdAt": 1748134800000,
  "updatedAt": 1748135100000,
  "nodes": [
    {
      "id": "p-root",
      "type": "custom",
      "position": { "x": 500, "y": 320 },
      "data": {
        "label": "Python",
        "shape": "ellipse",
        "color": "blue"
      }
    },
    {
      "id": "p-syntax",
      "type": "custom",
      "position": { "x": 130, "y": 80 },
      "data": {
        "label": "Синтаксис",
        "shape": "rounded",
        "color": "green"
      }
    },
    {
      "id": "p-oop",
      "type": "custom",
      "position": { "x": 130, "y": 280 },
      "data": {
        "label": "ООП",
        "shape": "rounded",
        "color": "orange"
      }
    },
    {
      "id": "p-web",
      "type": "custom",
      "position": { "x": 900, "y": 80 },
      "data": {
        "label": "Веб-фреймворки",
        "shape": "rounded",
        "color": "red"
      }
    },
    {
      "id": "p-django",
      "type": "custom",
      "position": { "x": 1180, "y": 0 },
      "data": {
        "label": "Django",
        "shape": "rounded",
        "color": "red"
      }
    },
    {
      "id": "p-flask",
      "type": "custom",
      "position": { "x": 1180, "y": 100 },
      "data": {
        "label": "Flask",
        "shape": "rounded",
        "color": "red"
      }
    }
  ],
  "edges": [
    { "id": "e1", "source": "p-root", "target": "p-syntax" },
    { "id": "e2", "source": "p-root", "target": "p-oop" },
    { "id": "e3", "source": "p-root", "target": "p-web" },
    { "id": "e4", "source": "p-web", "target": "p-django" },
    { "id": "e5", "source": "p-web", "target": "p-flask" }
  ]
}
```

## 5. Обоснование выбора структуры

### 5.1. Совместимость с React Flow

Структура `MindMapNode` сознательно повторяет интерфейс `Node` библиотеки React Flow: те же поля `id`, `position`, `type`, `data`. Это позволяет передавать узлы из стора в React Flow без преобразований, что повышает производительность и упрощает код.

### 5.2. Минимализм

В модели нет лишних полей. Например, не сохраняется ширина/высота узла — она определяется автоматически на основе текста и формы. Это уменьшает размер сериализованной карты в 2–3 раза и упрощает импорт.

### 5.3. Расширяемость

Поле `data` каждого узла — это объект, который можно расширять без поломки старых карт:
- Добавление поля `icon: string` для иконки узла;
- Добавление `meta: Record<string, unknown>` для произвольных метаданных;
- Добавление `description: string` для длинного описания (всплывающая подсказка).

Старый JSON без этих полей корректно валидируется (поля опциональные → подставляются дефолты в `validateAndNormalizeImport`).

### 5.4. Уникальные id

Идентификаторы узлов и связей — строки, сгенерированные через `crypto.randomUUID()` (или fallback). UUID v4 имеет 122 бита энтропии, что исключает коллизии даже на тысячах карт. Использование UUID, а не инкрементного счётчика, упрощает мерж карт из разных источников.

### 5.5. Хранение позиций

Координаты узлов хранятся в системе координат React Flow (внутренняя координатная сетка), а не в pixel-координатах относительно экрана. Это позволяет:
- Восстанавливать карту с тем же расположением на любом устройстве.
- Перетаскивать карту и зумить без изменения позиций.

### 5.6. Хранение temporales (createdAt, updatedAt)

Timestamp в миллисекундах (`Date.now()`) — стандарт UNIX, легко конвертируется в `Date`, сортируется, форматируется. Хранятся для:
- Сортировки карт в Sidebar по дате изменения.
- Отображения даты последнего обновления в Sidebar.
- В будущем — для синхронизации с облаком (last-write-wins).

### 5.7. Связи как отдельный массив

В отличие от подхода «у узла есть массив id-детей», связи хранятся в отдельном массиве `edges`. Это даёт:
- Поддержку **произвольных графов**, не только деревьев (узел может иметь несколько входящих связей).
- Симметрию: добавление/удаление связи — это одна операция над одним массивом.
- Совместимость с любыми layout-алгоритмами графовой теории.

## 6. Жизненный цикл данных

### 6.1. Создание

```
createMap() → новый MindMap с id (UUID), createdAt = now, updatedAt = now
  → set state: maps = [...maps, newMap], activeMapId = newMap.id
    → подписка → localStorage
```

### 6.2. Модификация

Любая модификация (addNode, updateNode, deleteNode, addEdge, deleteEdge, renameMap, clearMap, setMapGraph) проходит через метод `touch()`, который обновляет `updatedAt`.

### 6.3. Сериализация для экспорта

`serializeMapToJson(map)` исключает поле `id` (через rest-деструктуризацию):

```typescript
const { id: _id, ...portable } = map;
return JSON.stringify(portable, null, 2);
```

Это делает JSON «портативным»: при импорте на другом устройстве/в другой инсталляции назначается новый `id`, конфликтов не возникает.

### 6.4. Десериализация при импорте

`validateAndNormalizeImport(raw)`:
1. Проверяет, что raw — объект.
2. Проверяет наличие обязательных полей.
3. Проходит по `nodes` и `edges`, валидирует структуру каждого через type guards.
4. Подставляет дефолты для опциональных полей (`shape`, `color`, `type`).
5. Назначает новый UUID-id.
6. Возвращает `{ ok: true, map }` или `{ ok: false, error }`.

### 6.5. Удаление

```
deleteMap(id) → maps = maps.filter(m => m.id !== id)
  → если удалена активная: activeMapId = first remaining || null
    → подписка → localStorage
      → если localStorage пуст → при следующей загрузке EmptyState
```

## 7. Ограничения и решения

| Ограничение                          | Решение                                                  |
| ------------------------------------ | -------------------------------------------------------- |
| Размер localStorage (~5 МБ на origin)| ~50 КБ на типичную карту → можно хранить сотни карт      |
| Нет атомарных транзакций             | Все обновления через `set()` иммутабельны                 |
| Один пользователь на один браузер    | Privacy by design; для multi-user нужен бэкенд           |
| Нет undo/redo                        | За скоупом курсовой; реализация — отдельный «история» стор |
| Дубликаты id при импорте             | При импорте генерируется новый id карты; узлы сохраняют id (они уникальны в пределах одной карты) |

## 8. Тип `AppState`

`AppState` — это корневое состояние, сохраняемое в localStorage целиком:

```typescript
interface AppState {
  maps: MindMap[];      // Все карты пользователя
  activeMapId: string | null;  // Какая карта сейчас открыта
}
```

Это позволяет за одну операцию `JSON.stringify(state)` сохранить всё состояние и за одну `JSON.parse` — восстановить.

Тема оформления (`'light' | 'dark'`) хранится **отдельно** под ключом `mindmap-app:theme`, потому что она:
- Меняется крайне редко;
- Влияет только на стили, не на доменные данные;
- Должна применяться до первого рендера, чтобы не было «мигания» (FOUC).

## 9. Что **не** хранится

Намеренно не сохраняется в state и localStorage:
- Текущий зум/панорама холста — каждый раз вписывается через `fitView`.
- Раскрытость Sidebar — определяется размером экрана при загрузке.
- Запрос поиска — это эпhемерное UI-состояние.
- Выделение узлов/связей — управляется React Flow.

Это сознательное решение: пользователь получает «чистый» вход в приложение, а данные — единственное, что должно перезагружаться.
