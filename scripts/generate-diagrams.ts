/**
 * Скрипт генерации PNG/SVG из Mermaid-диаграмм.
 *
 * Проходит по всем *.mermaid в docs/diagrams/ и для каждого
 * вызывает mmdc (mermaid-cli), сохраняя результат рядом
 * с тем же именем, но с расширением .png и .svg.
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIAGRAMS_DIR = path.resolve(process.cwd(), 'docs/diagrams');

const run = async (): Promise<void> => {
  const entries = await readdir(DIAGRAMS_DIR);
  const sources = entries.filter((f) => f.endsWith('.mermaid'));
  if (sources.length === 0) {
    console.log('Нет файлов .mermaid в docs/diagrams/');
    return;
  }
  for (const src of sources) {
    const input = path.join(DIAGRAMS_DIR, src);
    const base = src.replace(/\.mermaid$/, '');
    const png = path.join(DIAGRAMS_DIR, `${base}.png`);
    const svg = path.join(DIAGRAMS_DIR, `${base}.svg`);
    console.log(`[mmdc] ${src} → ${base}.png, ${base}.svg`);

    const resultPng = spawnSync(
      'npx',
      ['mmdc', '-i', input, '-o', png, '-b', 'white', '-w', '1600'],
      { stdio: 'inherit', shell: true },
    );
    if (resultPng.status !== 0) {
      console.error(`mmdc для ${src} (PNG) завершился с кодом ${resultPng.status}`);
    }
    const resultSvg = spawnSync('npx', ['mmdc', '-i', input, '-o', svg, '-b', 'white'], {
      stdio: 'inherit',
      shell: true,
    });
    if (resultSvg.status !== 0) {
      console.error(`mmdc для ${src} (SVG) завершился с кодом ${resultSvg.status}`);
    }
  }
};

run().then(
  () => {
    console.log('[done] все диаграммы сгенерированы');
    process.exit(0);
  },
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
