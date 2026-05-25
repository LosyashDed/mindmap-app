/**
 * Тесты для src/services/storage.ts
 *
 * Проверяют корректность сериализации/десериализации состояния
 * приложения и темы, а также устойчивость к повреждённым данным.
 */
import {
  STORAGE_KEY,
  THEME_KEY,
  clearState,
  loadState,
  loadTheme,
  saveState,
  saveTheme,
} from '@/services/storage';
import type { AppState } from '@/types';

const sampleState: AppState = {
  activeMapId: 'map-1',
  maps: [
    {
      id: 'map-1',
      title: 'Карта по Python',
      createdAt: 1700000000,
      updatedAt: 1700000100,
      nodes: [
        {
          id: 'n1',
          type: 'custom',
          position: { x: 0, y: 0 },
          data: { label: 'Python', shape: 'rounded', color: 'blue' },
        },
      ],
      edges: [],
    },
  ],
};

describe('storage', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    localStorage.clear();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('saveState сериализует состояние и кладёт в localStorage под нужным ключом', () => {
    saveState(sampleState);
    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as AppState;
    expect(parsed.activeMapId).toBe('map-1');
    expect(parsed.maps).toHaveLength(1);
    expect(parsed.maps[0].title).toBe('Карта по Python');
  });

  it('loadState возвращает ранее сохранённое состояние', () => {
    saveState(sampleState);
    const loaded = loadState();
    expect(loaded).not.toBeNull();
    expect(loaded?.activeMapId).toBe('map-1');
    expect(loaded?.maps[0].nodes).toHaveLength(1);
  });

  it('loadState возвращает null, если в хранилище ничего нет', () => {
    expect(loadState()).toBeNull();
  });

  it('loadState возвращает null при повреждённом JSON', () => {
    localStorage.setItem(STORAGE_KEY, '{ invalid json');
    expect(loadState()).toBeNull();
  });

  it('loadState возвращает null, если структура не соответствует AppState', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ foo: 'bar' }));
    expect(loadState()).toBeNull();
  });

  it('clearState удаляет запись из localStorage', () => {
    saveState(sampleState);
    expect(loadState()).not.toBeNull();
    clearState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('saveTheme и loadTheme работают для обоих значений темы', () => {
    saveTheme('dark');
    expect(loadTheme()).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');

    saveTheme('light');
    expect(loadTheme()).toBe('light');
  });

  it('loadTheme возвращает null для несуществующего/некорректного значения', () => {
    expect(loadTheme()).toBeNull();
    localStorage.setItem(THEME_KEY, 'magenta');
    expect(loadTheme()).toBeNull();
  });
});
