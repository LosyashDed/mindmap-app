import { create } from 'zustand';
import type { Theme } from '@/types';
import { loadTheme, saveTheme } from '@/services/storage';

interface ThemeStore {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const detectSystemTheme = (): Theme => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const initialTheme = (): Theme => {
  const stored = typeof window === 'undefined' ? null : loadTheme();
  return stored ?? detectSystemTheme();
};

/**
 * Стор темы оформления. При изменении автоматически
 * применяет data-theme на <html> и сохраняет выбор в localStorage.
 */
export const useThemeStore = create<ThemeStore>((set, get) => ({
  theme: initialTheme(),

  toggleTheme: () => {
    const next: Theme = get().theme === 'light' ? 'dark' : 'light';
    set({ theme: next });
  },

  setTheme: (theme) => set({ theme }),
}));

if (typeof document !== 'undefined') {
  const apply = (theme: Theme): void => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  };
  apply(useThemeStore.getState().theme);
  useThemeStore.subscribe((state) => apply(state.theme));
}
