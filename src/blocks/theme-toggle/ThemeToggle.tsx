import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import './theme-toggle.css';

/**
 * Переключатель темы оформления. Применяет атрибут data-theme к <html>
 * и сохраняет выбор в localStorage через подписку в themeStore.
 */
export const ThemeToggle = () => {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      title={isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
      aria-label={isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
      aria-pressed={isDark}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
};
