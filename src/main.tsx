import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

/**
 * Точка входа приложения.
 * Монтирует корневой компонент в #root и оборачивает в StrictMode
 * для раннего обнаружения побочных эффектов в режиме разработки.
 */
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Корневой элемент #root не найден в index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
