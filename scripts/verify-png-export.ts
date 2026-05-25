/**
 * Скрипт верификации PNG-экспорта.
 *
 * Открывает приложение в Playwright, нажимает «Экспорт → PNG», ловит
 * скачивание, сохраняет его в docs/screenshots/exported_demo.png и
 * подтверждает, что файл создан и непустой.
 *
 * Запуск: tsx scripts/verify-png-export.ts
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const PREVIEW_PORT = 4173 + Math.floor(Math.random() * 1000);
const BASE_URL = `http://localhost:${PREVIEW_PORT}/mindmap-app/`;
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/screenshots');

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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
  const mkNode = (id: string, label: string, x: number, y: number, color: string) => ({
    id,
    type: 'custom',
    position: { x, y },
    data: { label, shape: 'rounded', color },
  });
  return {
    maps: [
      {
        id: 'm-png',
        title: 'PNG-проверка',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        nodes: [
          mkNode('root', 'Корень', 400, 200, 'blue'),
          mkNode('a', 'Ветка A', 100, 80, 'green'),
          mkNode('b', 'Ветка B', 700, 80, 'orange'),
          mkNode('c', 'Ветка C', 100, 320, 'red'),
          mkNode('d', 'Ветка D', 700, 320, 'purple'),
        ],
        edges: [
          { id: 'e1', source: 'root', target: 'a' },
          { id: 'e2', source: 'root', target: 'b' },
          { id: 'e3', source: 'root', target: 'c' },
          { id: 'e4', source: 'root', target: 'd' },
        ],
      },
    ],
    activeMapId: 'm-png',
  };
};

const main = async (): Promise<void> => {
  await mkdir(SCREENSHOTS_DIR, { recursive: true });
  console.log('[start] preview server');
  const server = await startPreviewServer();
  console.log('[start] launching chromium');
  const browser = await chromium.launch();

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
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
    await wait(1500);

    // даём React Flow измерить узлы
    await page.waitForFunction(
      () => {
        const first = document.querySelector('.react-flow__node .custom-node') as HTMLElement | null;
        return !first || getComputedStyle(first).visibility === 'visible';
      },
      { timeout: 5000 },
    );

    // открываем меню экспорта
    await page.click('.topbar__btn:has-text("Экспорт")');
    await page.waitForSelector('.topbar__menu');

    // ждём download и кликаем
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }),
      page.click('.topbar__menu-action:has-text("Экспорт PNG")'),
    ]);

    const targetPath = path.join(SCREENSHOTS_DIR, '11_exported_png_with_edges.png');
    await download.saveAs(targetPath);
    const fileStat = await stat(targetPath);
    console.log(`[ok] PNG сохранён: ${targetPath}, размер ${fileStat.size} байт`);
    if (fileStat.size < 5000) {
      throw new Error(`PNG слишком маленький (${fileStat.size} байт) — вероятно, пустой`);
    }

    await ctx.close();
  } finally {
    await browser.close();
    killTree(server.pid);
  }
};

main().then(
  () => {
    console.log('[done] PNG-экспорт работает');
    process.exit(0);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
