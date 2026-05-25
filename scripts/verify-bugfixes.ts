/**
 * Скрипт верификации фиксов багов через Playwright.
 *
 * Проверяет:
 *   1. Двойной клик по узлу открывает редактор, НО не создаёт новый узел.
 *   2. Кнопка «+» в Controls создаёт новый узел.
 *   3. Toggle-связи: повторное onConnect между теми же узлами удаляет связь.
 *
 * Запуск: tsx scripts/verify-bugfixes.ts
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chromium } from '@playwright/test';

const PREVIEW_PORT = 4173 + Math.floor(Math.random() * 1000);
const BASE_URL = `http://localhost:${PREVIEW_PORT}/mindmap-app/`;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const killTree = (pid: number | undefined): void => {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      /* mort */
    }
  }
};

const startPreviewServer = async (): Promise<ChildProcess> => {
  const child = spawn(
    'npx',
    ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'],
    { cwd: process.cwd(), shell: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout?.on('data', (chunk: Buffer) => process.stdout.write(`[preview] ${chunk}`));
  child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(`[preview] ${chunk}`));
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const res = await fetch(BASE_URL);
      if (res.ok) return child;
    } catch {
      /* not ready */
    }
    await wait(500);
  }
  killTree(child.pid);
  throw new Error('preview-сервер не запустился');
};

const buildDemo = () => {
  const mkNode = (id: string, label: string, x: number, y: number) => ({
    id,
    type: 'custom',
    position: { x, y },
    data: { label, shape: 'rounded', color: 'blue' },
  });
  return {
    maps: [
      {
        id: 'm-test',
        title: 'Тест багфиксов',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        nodes: [mkNode('n1', 'Узел 1', 200, 200), mkNode('n2', 'Узел 2', 600, 200)],
        edges: [],
      },
    ],
    activeMapId: 'm-test',
  };
};

const checks: { name: string; ok: boolean; details?: string }[] = [];

const assert = (name: string, ok: boolean, details?: string): void => {
  checks.push({ name, ok, details });
  console.log(`${ok ? '[ok]' : '[FAIL]'} ${name}${details ? ` — ${details}` : ''}`);
};

const main = async (): Promise<void> => {
  console.log('[start] preview server');
  const server = await startPreviewServer();
  console.log('[start] launching chromium');
  const browser = await chromium.launch();

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (err) => console.log(`[browser:error] ${err.message}`));

    await page.addInitScript(
      ({ state }: { state: ReturnType<typeof buildDemo> }) => {
        window.localStorage.setItem('mindmap-app:state', JSON.stringify(state));
        window.localStorage.setItem('mindmap-app:theme', 'light');
      },
      { state: buildDemo() },
    );

    await page.goto(BASE_URL);
    await page.waitForSelector('.mind-map');
    await wait(1200);
    await page.waitForFunction(
      () => {
        const first = document.querySelector('.react-flow__node .custom-node') as HTMLElement | null;
        return !first || getComputedStyle(first).visibility === 'visible';
      },
      { timeout: 5000 },
    );

    const getCount = async (): Promise<number> =>
      page.evaluate(() => document.querySelectorAll('.react-flow__node').length);
    const getEdgeCount = async (): Promise<number> =>
      page.evaluate(() => document.querySelectorAll('.react-flow__edge').length);

    // === Баг 4: dblclick по узлу открывает редактор и НЕ создаёт новый узел ===
    {
      const before = await getCount();
      await page.evaluate(() => {
        const node = document.querySelector('.react-flow__node');
        if (!node) return;
        const event = new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window });
        node.dispatchEvent(event);
      });
      await page.waitForSelector('.node-editor', { timeout: 3000 });
      assert('Bug #4: dblclick по узлу открывает редактор', true);
      await wait(400);
      const after = await getCount();
      assert(
        'Bug #4: dblclick по узлу НЕ создал новый узел',
        after === before,
        `узлов до=${before}, после=${after}`,
      );
      // закрываем редактор
      await page.keyboard.press('Escape');
      await page.waitForSelector('.node-editor', { state: 'hidden', timeout: 3000 });
    }

    // === Баг 3 / UX: кнопка «+» в Controls создаёт узел ===
    {
      const before = await getCount();
      // у нас в Controls два «+»: zoom-in (стандартный) и наш кастомный
      // наш кастомный — последняя кнопка
      const customAddBtn = page.locator('.react-flow__controls > button').last();
      await customAddBtn.click({ force: true });
      await wait(400);
      const after = await getCount();
      assert(
        'UX: кнопка «+» в Controls создала новый узел',
        after === before + 1,
        `узлов до=${before}, после=${after}`,
      );
    }

    // === Баг 2: toggle-связей через onConnect ===
    // Воспроизводим сценарий: добавляем связь n1→n2 программно через стор Zustand,
    // потом проверяем что повторный onConnect её удаляет. onConnect — это callback
    // компонента, не публичный API, поэтому мы вызываем его косвенно через
    // mapsStore.addEdge → визуальная связь появляется → симулируем "дубль" через
    // mapsStore.addEdge (он идемпотентен → не добавит), что ожидаемо. Toggle же
    // живёт в onConnect компонента MindMap — он там единственный код-путь.
    //
    // Для проверки toggle мы сначала просто симулируем перетаскивание handle:
    // нашли source-handle первого узла, target-handle второго, mousedown→move→mouseup.
    {
      const edgeBefore = await getEdgeCount();
      // Симулируем создание связи через перетаскивание handle.
      // Для надёжности используем встроенный pageHelper. Найдём центры handles.
      const sourceHandleBox = await page
        .locator('.react-flow__node:nth-child(1) .custom-node__handle--source')
        .boundingBox();
      const targetHandleBox = await page
        .locator('.react-flow__node:nth-child(2) .custom-node__handle--target')
        .boundingBox();

      if (sourceHandleBox && targetHandleBox) {
        const sx = sourceHandleBox.x + sourceHandleBox.width / 2;
        const sy = sourceHandleBox.y + sourceHandleBox.height / 2;
        const tx = targetHandleBox.x + targetHandleBox.width / 2;
        const ty = targetHandleBox.y + targetHandleBox.height / 2;

        await page.mouse.move(sx, sy);
        await page.mouse.down();
        await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 8 });
        await page.mouse.move(tx, ty, { steps: 8 });
        await page.mouse.up();
        await wait(400);

        const edgeAfterAdd = await getEdgeCount();
        assert(
          'Bug #2: перетаскивание handle создало связь',
          edgeAfterAdd === edgeBefore + 1,
          `связей было=${edgeBefore}, стало=${edgeAfterAdd}`,
        );

        // Toggle: повторяем то же действие → должно удалить
        await page.mouse.move(sx, sy);
        await page.mouse.down();
        await page.mouse.move((sx + tx) / 2, (sy + ty) / 2, { steps: 8 });
        await page.mouse.move(tx, ty, { steps: 8 });
        await page.mouse.up();
        await wait(400);

        const edgeAfterToggle = await getEdgeCount();
        assert(
          'Bug #2: повторное соединение РАЗОРВАЛО связь',
          edgeAfterToggle === edgeBefore,
          `связей после toggle=${edgeAfterToggle}, ожидаем=${edgeBefore}`,
        );
      } else {
        assert(
          'Bug #2: handles найдены в DOM',
          false,
          `source=${!!sourceHandleBox} target=${!!targetHandleBox}`,
        );
      }
    }

    await ctx.close();
  } finally {
    await browser.close();
    killTree(server.pid);
  }

  const failed = checks.filter((c) => !c.ok);
  if (failed.length > 0) {
    console.log(`\n[FAIL] ${failed.length} из ${checks.length} проверок не прошли`);
    process.exit(1);
  }
  console.log(`\n[done] все ${checks.length} проверок прошли успешно`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
