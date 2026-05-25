/**
 * Скрипт скриншотов для приложения mindmap-app.
 *
 * Запускает превью-сервер (npm run preview), открывает приложение
 * в Playwright Chromium, сидит демо-данные напрямую в localStorage,
 * затем последовательно делает скриншоты ключевых экранов и сохраняет
 * их в docs/screenshots/.
 *
 * Запуск: npm run screenshots
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Page } from '@playwright/test';

const PREVIEW_PORT = 4173 + Math.floor(Math.random() * 1000);
const BASE_URL = `http://localhost:${PREVIEW_PORT}/mindmap-app/`;
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/screenshots');
const VIEWPORT_DESKTOP = { width: 1440, height: 900 };
const VIEWPORT_MOBILE = { width: 375, height: 667 };

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Убивает процесс и всё его дерево потомков (на Windows иначе vite-сервер,
 * запущенный через cmd-обёртку spawn(shell:true), переживает kill).
 */
const killTree = (pid: number | undefined): void => {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      /* уже мёртвый */
    }
  }
};

/** Запускает Vite preview-сервер в фоне и ждёт его готовности. */
const startPreviewServer = async (): Promise<ChildProcess> => {
  const child = spawn(
    'npx',
    ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'],
    {
      cwd: process.cwd(),
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  child.stdout?.on('data', (chunk: Buffer) => process.stdout.write(`[preview] ${chunk}`));
  child.stderr?.on('data', (chunk: Buffer) => process.stderr.write(`[preview] ${chunk}`));

  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const res = await fetch(BASE_URL);
      if (res.ok) return child;
    } catch {
      /* preview-сервер ещё не запущен */
    }
    await wait(500);
  }
  killTree(child.pid);
  throw new Error('Не удалось дождаться запуска preview-сервера');
};

/**
 * Демо-карта по теме «Python», ~15 узлов.
 * Кладётся в localStorage до открытия React-приложения,
 * чтобы при загрузке оно увидело готовый стейт.
 */
const buildDemoState = () => {
  const now = Date.now();
  const mkNode = (
    id: string,
    label: string,
    x: number,
    y: number,
    color: string,
    shape = 'rounded',
  ) => ({
    id,
    type: 'custom',
    position: { x, y },
    data: { label, shape, color },
  });

  const map1 = {
    id: 'm-python',
    title: 'Python — карта знаний',
    createdAt: now,
    updatedAt: now,
    nodes: [
      mkNode('p-root', 'Python', 500, 320, 'blue', 'ellipse'),
      mkNode('p-syntax', 'Синтаксис', 130, 80, 'green'),
      mkNode('p-oop', 'ООП', 130, 280, 'orange'),
      mkNode('p-stdlib', 'Стандартная библиотека', 130, 480, 'purple'),
      mkNode('p-web', 'Веб-фреймворки', 900, 80, 'red'),
      mkNode('p-data', 'Data Science', 900, 280, 'gray'),
      mkNode('p-test', 'Тестирование', 900, 480, 'default'),
      mkNode('p-django', 'Django', 1180, 0, 'red'),
      mkNode('p-flask', 'Flask', 1180, 100, 'red'),
      mkNode('p-fastapi', 'FastAPI', 1180, 200, 'red'),
      mkNode('p-numpy', 'NumPy', 1180, 280, 'gray'),
      mkNode('p-pandas', 'Pandas', 1180, 360, 'gray'),
      mkNode('p-pytest', 'pytest', 1180, 480, 'default'),
      mkNode('p-unittest', 'unittest', 1180, 560, 'default'),
      mkNode('p-classes', 'Классы и объекты', -150, 240, 'orange', 'rounded'),
      mkNode('p-decorators', 'Декораторы', -150, 320, 'orange', 'diamond'),
    ],
    edges: [
      { id: 'e1', source: 'p-root', target: 'p-syntax' },
      { id: 'e2', source: 'p-root', target: 'p-oop' },
      { id: 'e3', source: 'p-root', target: 'p-stdlib' },
      { id: 'e4', source: 'p-root', target: 'p-web' },
      { id: 'e5', source: 'p-root', target: 'p-data' },
      { id: 'e6', source: 'p-root', target: 'p-test' },
      { id: 'e7', source: 'p-web', target: 'p-django' },
      { id: 'e8', source: 'p-web', target: 'p-flask' },
      { id: 'e9', source: 'p-web', target: 'p-fastapi' },
      { id: 'e10', source: 'p-data', target: 'p-numpy' },
      { id: 'e11', source: 'p-data', target: 'p-pandas' },
      { id: 'e12', source: 'p-test', target: 'p-pytest' },
      { id: 'e13', source: 'p-test', target: 'p-unittest' },
      { id: 'e14', source: 'p-oop', target: 'p-classes' },
      { id: 'e15', source: 'p-oop', target: 'p-decorators' },
    ],
  };

  const map2 = {
    id: 'm-frontend',
    title: 'Frontend стек',
    createdAt: now - 86400000,
    updatedAt: now - 86400000,
    nodes: [
      mkNode('f-root', 'Frontend', 400, 200, 'blue'),
      mkNode('f-react', 'React', 100, 100, 'green'),
      mkNode('f-vue', 'Vue', 100, 300, 'green'),
      mkNode('f-ts', 'TypeScript', 700, 200, 'purple'),
    ],
    edges: [
      { id: 'fe1', source: 'f-root', target: 'f-react' },
      { id: 'fe2', source: 'f-root', target: 'f-vue' },
      { id: 'fe3', source: 'f-root', target: 'f-ts' },
    ],
  };

  const map3 = {
    id: 'm-algo',
    title: 'Алгоритмы и структуры',
    createdAt: now - 172800000,
    updatedAt: now - 172800000,
    nodes: [
      mkNode('a-root', 'Алгоритмы', 400, 200, 'orange'),
      mkNode('a-sort', 'Сортировки', 700, 100, 'default'),
      mkNode('a-graph', 'Графы', 700, 300, 'default'),
    ],
    edges: [
      { id: 'ae1', source: 'a-root', target: 'a-sort' },
      { id: 'ae2', source: 'a-root', target: 'a-graph' },
    ],
  };

  return { maps: [map1, map2, map3], activeMapId: 'm-python' };
};

const seedAppState = async (page: Page, theme: 'light' | 'dark'): Promise<void> => {
  await page.addInitScript(
    ({ state, theme }: { state: ReturnType<typeof buildDemoState>; theme: string }) => {
      window.localStorage.setItem('mindmap-app:state', JSON.stringify(state));
      window.localStorage.setItem('mindmap-app:theme', theme);
    },
    { state: buildDemoState(), theme },
  );
};

const seedEmptyState = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'mindmap-app:state',
      JSON.stringify({ maps: [], activeMapId: null }),
    );
    window.localStorage.setItem('mindmap-app:theme', 'light');
  });
};

const screenshot = async (page: Page, filename: string): Promise<void> => {
  const target = path.join(SCREENSHOTS_DIR, filename);
  await page.screenshot({ path: target, fullPage: false });
  console.log(`[ok] ${filename}`);
};

/**
 * Дожидается, пока React Flow измерит размеры узлов и снимет с них
 * visibility: hidden, затем кликает по кнопке fit-view для центрирования.
 *
 * Трюк: первый ресайз вынуждает ResizeObserver посчитать размеры,
 * после чего React Flow проставляет width/height и снимает visibility.
 */
const fitMapInView = async (page: Page): Promise<void> => {
  await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  await wait(200);
  // ждём, пока React Flow снимет visibility: hidden с первого узла
  try {
    await page.waitForFunction(
      () => {
        const first = document.querySelector('.react-flow__node .custom-node') as HTMLElement | null;
        if (!first) return true;
        return getComputedStyle(first).visibility === 'visible';
      },
      { timeout: 5000 },
    );
  } catch {
    /* всё равно пробуем кликнуть fit */
  }
  const btn = page.locator('.react-flow__controls-fitview');
  if ((await btn.count()) > 0) {
    try {
      await btn.click({ force: true, timeout: 3000 });
      await wait(500);
    } catch {
      /* кнопка перекрыта — пропускаем */
    }
  }
  await wait(300);
};

const main = async (): Promise<void> => {
  await mkdir(SCREENSHOTS_DIR, { recursive: true });
  console.log('[start] preview server');
  const server = await startPreviewServer();
  console.log('[start] launching chromium');
  const browser = await chromium.launch();

  try {
    // 01: пустое состояние
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedEmptyState(page);
      await page.goto(BASE_URL);
      await page.waitForSelector('.empty-state');
      await wait(400);
      await screenshot(page, '01_empty_state.png');
      await ctx.close();
    }

    // 02: основной интерфейс, светлая тема
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(800);
      await fitMapInView(page);
      await wait(400);
      await screenshot(page, '02_main_interface_light.png');
      await ctx.close();
    }

    // 03: тёмная тема
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'dark');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(800);
      await fitMapInView(page);
      await wait(400);
      await screenshot(page, '03_main_interface_dark.png');
      await ctx.close();
    }

    // 04: редактор узла — открываем через прямой dispatch dblclick события
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(800);
      await fitMapInView(page);
      await wait(400);
      await page.evaluate(() => {
        const rfNode = document.querySelector('.react-flow__node');
        if (!rfNode) return;
        const event = new MouseEvent('dblclick', {
          bubbles: true,
          cancelable: true,
          view: window,
          button: 0,
        });
        rfNode.dispatchEvent(event);
      });
      await page.waitForSelector('.node-editor', { timeout: 5000 });
      await wait(400);
      await screenshot(page, '04_node_editor.png');
      await ctx.close();
    }

    // 05: несколько карт в боковой панели
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.sidebar__list');
      await wait(600);
      await fitMapInView(page);
      await wait(400);
      await screenshot(page, '05_sidebar_with_multiple_maps.png');
      await ctx.close();
    }

    // 06: разные формы и цвета — показываем фрагмент карты со всеми формами
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(800);
      await fitMapInView(page);
      await wait(400);
      // приблизим карту чтобы лучше показать формы
      await page.click('.react-flow__controls-zoomin');
      await wait(200);
      await screenshot(page, '06_node_shapes_demo.png');
      await ctx.close();
    }

    // 07: поиск в действии
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(600);
      await fitMapInView(page);
      await wait(300);
      await page.fill('.search__input', 'веб');
      await wait(700);
      await screenshot(page, '07_search_in_action.png');
      await ctx.close();
    }

    // 08: миникарта и зум
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(600);
      await fitMapInView(page);
      await page.click('.react-flow__controls-zoomin');
      await wait(200);
      await page.click('.react-flow__controls-zoomin');
      await wait(400);
      await screenshot(page, '08_minimap_and_zoom.png');
      await ctx.close();
    }

    // 09: меню экспорта
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_DESKTOP });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(600);
      await fitMapInView(page);
      await wait(300);
      await page.click('.topbar__btn:has-text("Экспорт")');
      await page.waitForSelector('.topbar__menu');
      await wait(300);
      await screenshot(page, '09_export_menu.png');
      await ctx.close();
    }

    // 10: мобильное представление
    {
      const ctx = await browser.newContext({ viewport: VIEWPORT_MOBILE });
      const page = await ctx.newPage();
      await seedAppState(page, 'light');
      await page.goto(BASE_URL);
      await page.waitForSelector('.mind-map');
      await wait(800);
      await fitMapInView(page);
      await wait(300);
      await screenshot(page, '10_mobile_view.png');
      await ctx.close();
    }
  } finally {
    await browser.close();
    killTree(server.pid);
  }
};

main().then(
  () => {
    console.log('[done] все скриншоты сохранены в docs/screenshots/');
    process.exit(0);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
