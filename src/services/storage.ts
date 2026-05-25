import type { AppState, Theme } from '@/types';

/** Ключ localStorage для хранения состояния приложения. */
export const STORAGE_KEY = 'mindmap-app:state';
/** Ключ localStorage для хранения выбранной темы. */
export const THEME_KEY = 'mindmap-app:theme';

/**
 * Сохраняет состояние приложения в localStorage.
 * Ошибки сериализации/доступа подавляются и логируются в console.warn,
 * чтобы поломка хранилища не уронила приложение.
 */
export const saveState = (state: AppState): void => {
  try {
    const serialized = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (error) {
    console.warn('Не удалось сохранить состояние в localStorage:', error);
  }
};

/**
 * Загружает состояние приложения из localStorage.
 * @returns AppState или null, если данных нет или они повреждены
 */
export const loadState = (): AppState | null => {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (serialized === null) {
      return null;
    }
    const parsed = JSON.parse(serialized) as AppState;
    if (!parsed || !Array.isArray(parsed.maps)) {
      return null;
    }
    return parsed;
  } catch (error) {
    console.warn('Не удалось загрузить состояние из localStorage:', error);
    return null;
  }
};

/** Полностью очищает сохранённое состояние приложения. */
export const clearState = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn('Не удалось очистить состояние localStorage:', error);
  }
};

/** Сохраняет выбранную пользователем тему оформления. */
export const saveTheme = (theme: Theme): void => {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn('Не удалось сохранить тему:', error);
  }
};

/** Возвращает сохранённую тему или null, если она не задана. */
export const loadTheme = (): Theme | null => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === 'light' || value === 'dark') {
      return value;
    }
    return null;
  } catch (error) {
    console.warn('Не удалось загрузить тему:', error);
    return null;
  }
};
