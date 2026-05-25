import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileJson, FileImage, Upload, Eraser, ChevronDown } from 'lucide-react';
import { useMapsStore, selectActiveMap } from '@/store/mapsStore';
import { Search } from '@/blocks/search/Search';
import { ThemeToggle } from '@/blocks/theme-toggle/ThemeToggle';
import { exportMindMapAsPng, exportMapAsJson } from '@/services/exportService';
import { importMapFromFile } from '@/services/importService';
import './topbar.css';

interface TopbarProps {
  highlightedNodeIds: Set<string>;
  totalMatches: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNextMatch: () => void;
  onPrevMatch: () => void;
  canvasRef: HTMLDivElement | null;
}

/**
 * Верхняя панель приложения с заголовком активной карты,
 * поиском, переключателем темы и кнопками экспорта/импорта/очистки.
 */
export const Topbar = ({
  highlightedNodeIds,
  totalMatches,
  searchQuery,
  onSearchChange,
  onNextMatch,
  onPrevMatch,
  canvasRef,
}: TopbarProps) => {
  const map = useMapsStore(selectActiveMap);
  const renameMap = useMapsStore((s) => s.renameMap);
  const clearMap = useMapsStore((s) => s.clearMap);
  const importMap = useMapsStore((s) => s.importMap);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(map?.title ?? '');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitleDraft(map?.title ?? '');
  }, [map?.title]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handler = (e: MouseEvent): void => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [exportMenuOpen]);

  useEffect(() => {
    if (editingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [editingTitle]);

  useEffect(() => {
    if (!importMessage) return;
    const id = window.setTimeout(() => setImportMessage(null), 4000);
    return () => window.clearTimeout(id);
  }, [importMessage]);

  const onTitleSave = useCallback(() => {
    if (!map) return;
    const trimmed = titleDraft.trim();
    if (trimmed.length > 0 && trimmed !== map.title) {
      renameMap(map.id, trimmed);
    } else {
      setTitleDraft(map.title);
    }
    setEditingTitle(false);
  }, [map, renameMap, titleDraft]);

  const onExportJson = useCallback(() => {
    if (!map) return;
    exportMapAsJson(map);
    setExportMenuOpen(false);
  }, [map]);

  const onExportPng = useCallback(async () => {
    if (!map || !canvasRef) return;
    if (map.nodes.length === 0) {
      setImportMessage('Карта пуста — нечего экспортировать в PNG');
      setExportMenuOpen(false);
      return;
    }
    try {
      await exportMindMapAsPng(canvasRef, map);
    } catch (error) {
      console.warn('Не удалось экспортировать PNG:', error);
      setImportMessage(`Ошибка экспорта PNG: ${(error as Error).message}`);
    }
    setExportMenuOpen(false);
  }, [map, canvasRef]);

  const onImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFileSelected = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      const result = await importMapFromFile(file);
      if (result.ok && result.map) {
        importMap(result.map);
        setImportMessage(`Карта «${result.map.title}» импортирована`);
      } else {
        setImportMessage(`Ошибка импорта: ${result.error ?? 'неизвестная'}`);
      }
    },
    [importMap],
  );

  const onConfirmClear = useCallback(() => {
    if (!map) return;
    clearMap(map.id);
    setConfirmClear(false);
  }, [map, clearMap]);

  return (
    <header className="topbar" role="banner">
      <div className="topbar__title-wrapper">
        {map ? (
          editingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              className="topbar__title-input"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={onTitleSave}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onTitleSave();
                if (e.key === 'Escape') {
                  setTitleDraft(map.title);
                  setEditingTitle(false);
                }
              }}
            />
          ) : (
            <h1
              className="topbar__title"
              onDoubleClick={() => setEditingTitle(true)}
              title="Двойной клик для переименования"
            >
              {map.title}
            </h1>
          )
        ) : (
          <h1 className="topbar__title topbar__title--muted">Нет активной карты</h1>
        )}
      </div>

      <Search
        query={searchQuery}
        totalMatches={totalMatches}
        matchedCount={highlightedNodeIds.size}
        onQueryChange={onSearchChange}
        onNext={onNextMatch}
        onPrev={onPrevMatch}
        disabled={!map}
      />

      <div className="topbar__actions">
        <ThemeToggle />

        <div className="topbar__menu-wrapper" ref={exportMenuRef}>
          <button
            type="button"
            className="topbar__btn topbar__btn--ghost"
            onClick={() => setExportMenuOpen((v) => !v)}
            disabled={!map}
            aria-haspopup="true"
            aria-expanded={exportMenuOpen}
          >
            <Download size={16} />
            <span className="topbar__btn-label">Экспорт</span>
            <ChevronDown size={14} />
          </button>
          {exportMenuOpen && (
            <div className="topbar__menu" role="menu">
              <button
                type="button"
                className="topbar__menu-action"
                onClick={onExportPng}
                role="menuitem"
              >
                <FileImage size={16} />
                Экспорт PNG
              </button>
              <button
                type="button"
                className="topbar__menu-action"
                onClick={onExportJson}
                role="menuitem"
              >
                <FileJson size={16} />
                Экспорт JSON
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="topbar__btn topbar__btn--ghost"
          onClick={onImportClick}
          title="Импортировать карту из JSON"
        >
          <Upload size={16} />
          <span className="topbar__btn-label">Импорт</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="topbar__file-input"
          onChange={onFileSelected}
          aria-hidden="true"
        />

        <button
          type="button"
          className="topbar__btn topbar__btn--ghost topbar__btn--danger"
          onClick={() => setConfirmClear(true)}
          disabled={!map}
          title="Очистить карту"
        >
          <Eraser size={16} />
          <span className="topbar__btn-label">Очистить</span>
        </button>
      </div>

      {importMessage && (
        <div className="topbar__toast" role="status">
          {importMessage}
        </div>
      )}

      {confirmClear && map && (
        <div className="topbar__confirm-backdrop" role="presentation">
          <div className="topbar__confirm" role="dialog" aria-modal="true">
            <p className="topbar__confirm-text">
              Удалить все узлы и связи карты «{map.title}»?
            </p>
            <div className="topbar__confirm-actions">
              <button
                type="button"
                className="topbar__btn topbar__btn--secondary"
                onClick={() => setConfirmClear(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="topbar__btn topbar__btn--solid-danger"
                onClick={onConfirmClear}
              >
                Очистить
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
