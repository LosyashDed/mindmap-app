import { ChevronUp, ChevronDown, Search as SearchIcon, X } from 'lucide-react';
import './search.css';

interface SearchProps {
  query: string;
  totalMatches: number;
  matchedCount: number;
  onQueryChange: (q: string) => void;
  onNext: () => void;
  onPrev: () => void;
  disabled?: boolean;
}

/**
 * Поисковая строка для активной карты.
 * Управляется снаружи — родитель хранит запрос, агрегированные результаты и индексы навигации.
 */
export const Search = ({
  query,
  totalMatches,
  matchedCount,
  onQueryChange,
  onNext,
  onPrev,
  disabled,
}: SearchProps) => {
  return (
    <div className={`search ${disabled ? 'search--disabled' : ''}`} role="search">
      <SearchIcon className="search__icon" size={16} />
      <input
        type="text"
        className="search__input"
        placeholder="Поиск по узлам…"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        disabled={disabled}
        aria-label="Поиск по узлам активной карты"
      />
      {query.length > 0 && (
        <>
          <span className="search__count">
            {matchedCount > 0
              ? `${totalMatches > 0 ? Math.min(totalMatches, matchedCount) : matchedCount} совп.`
              : 'нет совпадений'}
          </span>
          <button
            type="button"
            className="search__nav"
            onClick={onPrev}
            disabled={matchedCount === 0}
            aria-label="Предыдущее совпадение"
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            className="search__nav"
            onClick={onNext}
            disabled={matchedCount === 0}
            aria-label="Следующее совпадение"
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="search__clear"
            onClick={() => onQueryChange('')}
            aria-label="Очистить поиск"
          >
            <X size={14} />
          </button>
        </>
      )}
    </div>
  );
};
