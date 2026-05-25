import { Plus } from 'lucide-react';
import './empty-state.css';

interface EmptyStateProps {
  onCreateMap: () => void;
}

/**
 * Пустое состояние — показывается, когда у пользователя нет ни одной карты.
 * Содержит дружелюбную иллюстрацию и primary-кнопку для создания карты.
 */
export const EmptyState = ({ onCreateMap }: EmptyStateProps) => {
  return (
    <div className="empty-state" role="status">
      <div className="empty-state__illustration" aria-hidden="true">
        <svg viewBox="0 0 200 160" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="es-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          <rect x="10" y="10" width="180" height="140" rx="12" fill="url(#es-grad)" />
          <circle cx="100" cy="60" r="18" fill="var(--color-accent)" />
          <circle cx="50" cy="115" r="14" fill="var(--color-accent)" opacity="0.65" />
          <circle cx="100" cy="115" r="14" fill="var(--color-accent)" opacity="0.65" />
          <circle cx="150" cy="115" r="14" fill="var(--color-accent)" opacity="0.65" />
          <path
            d="M100 78 L50 101 M100 78 L100 101 M100 78 L150 101"
            stroke="var(--color-accent)"
            strokeWidth="2"
            strokeOpacity="0.55"
            fill="none"
          />
        </svg>
      </div>
      <h2 className="empty-state__title">Здесь пока пусто</h2>
      <p className="empty-state__description">
        Создайте свою первую карту знаний — структурируйте идеи,
        свяжите понятия линиями и поделитесь результатом.
      </p>
      <button type="button" className="empty-state__action" onClick={onCreateMap}>
        <Plus size={18} />
        Создать первую карту
      </button>
    </div>
  );
};
