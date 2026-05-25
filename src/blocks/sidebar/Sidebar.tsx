import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, MoreVertical, Pencil, Trash2, Menu, X } from 'lucide-react';
import { useMapsStore } from '@/store/mapsStore';
import type { MindMap } from '@/types';
import './sidebar.css';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const formatDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
};

interface SidebarItemProps {
  map: MindMap;
  active: boolean;
  onActivate: (id: string) => void;
  onRename: (id: string) => void;
  onDelete: (id: string) => void;
}

const SidebarItem = ({ map, active, onActivate, onRename, onDelete }: SidebarItemProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  return (
    <li
      className={`sidebar__item ${active ? 'sidebar__item--active' : ''}`}
      onClick={() => onActivate(map.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate(map.id);
        }
      }}
    >
      <div className="sidebar__item-info">
        <div className="sidebar__item-title">{map.title}</div>
        <div className="sidebar__item-meta">
          {map.nodes.length} узлов · {formatDate(map.updatedAt)}
        </div>
      </div>
      <div className="sidebar__item-menu-wrapper" ref={menuRef}>
        <button
          type="button"
          className="sidebar__item-menu-btn"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          aria-label="Меню карты"
          aria-haspopup="true"
          aria-expanded={menuOpen}
        >
          <MoreVertical size={16} />
        </button>
        {menuOpen && (
          <div className="sidebar__item-menu" role="menu">
            <button
              type="button"
              className="sidebar__item-menu-action"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                onRename(map.id);
              }}
              role="menuitem"
            >
              <Pencil size={14} />
              Переименовать
            </button>
            <button
              type="button"
              className="sidebar__item-menu-action sidebar__item-menu-action--danger"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                onDelete(map.id);
              }}
              role="menuitem"
            >
              <Trash2 size={14} />
              Удалить
            </button>
          </div>
        )}
      </div>
    </li>
  );
};

/**
 * Боковая панель со списком карт пользователя.
 * Поддерживает создание новой карты, активацию, переименование и удаление.
 * Сворачивается в узкую полоску по кнопке-гамбургеру.
 */
export const Sidebar = ({ collapsed, onToggleCollapsed }: SidebarProps) => {
  const maps = useMapsStore((s) => s.maps);
  const activeMapId = useMapsStore((s) => s.activeMapId);
  const createMap = useMapsStore((s) => s.createMap);
  const renameMap = useMapsStore((s) => s.renameMap);
  const deleteMap = useMapsStore((s) => s.deleteMap);
  const setActiveMap = useMapsStore((s) => s.setActiveMap);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const onCreate = useCallback(() => {
    createMap();
  }, [createMap]);

  const onRename = useCallback(
    (id: string) => {
      const current = maps.find((m) => m.id === id);
      const newTitle = window.prompt('Новое название карты:', current?.title ?? '');
      if (newTitle && newTitle.trim().length > 0) {
        renameMap(id, newTitle.trim());
      }
    },
    [maps, renameMap],
  );

  const onConfirmDelete = useCallback(() => {
    if (pendingDeleteId) {
      deleteMap(pendingDeleteId);
      setPendingDeleteId(null);
    }
  }, [pendingDeleteId, deleteMap]);

  return (
    <aside
      className={`sidebar ${collapsed ? 'sidebar--collapsed' : ''}`}
      aria-label="Список карт"
    >
      <div className="sidebar__header">
        <button
          type="button"
          className="sidebar__toggle"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
          title={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
        >
          {collapsed ? <Menu size={18} /> : <X size={18} />}
        </button>
        {!collapsed && <span className="sidebar__brand">Mindmap</span>}
      </div>

      <button
        type="button"
        className={`sidebar__new-btn ${collapsed ? 'sidebar__new-btn--collapsed' : ''}`}
        onClick={onCreate}
        title="Создать новую карту"
        aria-label="Создать новую карту"
      >
        <Plus size={18} />
        {!collapsed && <span>Новая карта</span>}
      </button>

      {!collapsed && (
        <>
          <div className="sidebar__section-title">Мои карты</div>
          {maps.length === 0 ? (
            <div className="sidebar__empty">Пока нет карт</div>
          ) : (
            <ul className="sidebar__list" data-testid="sidebar-list">
              {maps.map((m) => (
                <SidebarItem
                  key={m.id}
                  map={m}
                  active={m.id === activeMapId}
                  onActivate={setActiveMap}
                  onRename={onRename}
                  onDelete={(id) => setPendingDeleteId(id)}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {pendingDeleteId && (
        <div className="sidebar__confirm-backdrop" role="presentation">
          <div className="sidebar__confirm" role="dialog" aria-modal="true">
            <p className="sidebar__confirm-text">
              Удалить карту «{maps.find((m) => m.id === pendingDeleteId)?.title}»?
              <br />
              Это действие необратимо.
            </p>
            <div className="sidebar__confirm-actions">
              <button
                type="button"
                className="sidebar__btn sidebar__btn--secondary"
                onClick={() => setPendingDeleteId(null)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="sidebar__btn sidebar__btn--danger"
                onClick={onConfirmDelete}
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
