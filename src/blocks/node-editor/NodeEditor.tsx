import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trash2, X, Square, Circle, Triangle, Diamond } from 'lucide-react';
import { useMapsStore } from '@/store/mapsStore';
import type { ColorOption, NodeColor, NodeShape, ShapeOption } from '@/types';
import './node-editor.css';

interface NodeEditorProps {
  mapId: string;
  nodeId: string;
  onClose: () => void;
}

const SHAPE_OPTIONS: ShapeOption[] = [
  { value: 'rectangle', label: 'Прямоугольник' },
  { value: 'rounded', label: 'Скруглённый' },
  { value: 'ellipse', label: 'Овал' },
  { value: 'diamond', label: 'Ромб' },
];

const COLOR_OPTIONS: ColorOption[] = [
  { value: 'default', label: 'По умолчанию', preview: '#ffffff' },
  { value: 'blue', label: 'Синий', preview: '#54aeff' },
  { value: 'green', label: 'Зелёный', preview: '#4ac26b' },
  { value: 'orange', label: 'Оранжевый', preview: '#fdb777' },
  { value: 'red', label: 'Красный', preview: '#ff8182' },
  { value: 'purple', label: 'Фиолетовый', preview: '#c297ff' },
  { value: 'gray', label: 'Серый', preview: '#afb8c1' },
];

const MAX_LABEL_LENGTH = 200;

const renderShapeIcon = (shape: NodeShape): JSX.Element => {
  switch (shape) {
    case 'rectangle':
      return <Square size={20} />;
    case 'rounded':
      return <Square size={20} style={{ borderRadius: 6 }} />;
    case 'ellipse':
      return <Circle size={20} />;
    case 'diamond':
      return <Diamond size={20} />;
    default:
      return <Triangle size={20} />;
  }
};

/**
 * Модальное окно редактирования узла.
 *
 * - Закрывается по Escape и по клику вне окна.
 * - Поддерживает удаление узла с подтверждением.
 * - Подписывается на стор и автоматически закрывается, если узел был удалён извне.
 */
export const NodeEditor = ({ mapId, nodeId, onClose }: NodeEditorProps) => {
  const map = useMapsStore((s) => s.maps.find((m) => m.id === mapId));
  const node = useMemo(() => map?.nodes.find((n) => n.id === nodeId) ?? null, [map, nodeId]);
  const updateNode = useMapsStore((s) => s.updateNode);
  const deleteNode = useMapsStore((s) => s.deleteNode);

  const [label, setLabel] = useState(node?.data.label ?? '');
  const [shape, setShape] = useState<NodeShape>(node?.data.shape ?? 'rounded');
  const [color, setColor] = useState<NodeColor>(node?.data.color ?? 'default');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  useEffect(() => {
    if (!node) {
      onClose();
    }
  }, [node, onClose]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const onSave = useCallback(() => {
    updateNode(mapId, nodeId, { label: label.slice(0, MAX_LABEL_LENGTH), shape, color });
    onClose();
  }, [updateNode, mapId, nodeId, label, shape, color, onClose]);

  const onDelete = useCallback(() => {
    deleteNode(mapId, nodeId);
    onClose();
  }, [deleteNode, mapId, nodeId, onClose]);

  const onBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  if (!node) return null;

  return (
    <div className="node-editor__backdrop" onClick={onBackdropClick} role="presentation">
      <div
        className="node-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="node-editor-title"
      >
        <header className="node-editor__header">
          <h2 className="node-editor__title" id="node-editor-title">
            Редактирование узла
          </h2>
          <button
            type="button"
            className="node-editor__close"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <X size={18} />
          </button>
        </header>

        <div className="node-editor__body">
          <label className="node-editor__field">
            <span className="node-editor__field-label">
              Текст узла
              <span className="node-editor__hint">
                {label.length} / {MAX_LABEL_LENGTH}
              </span>
            </span>
            <textarea
              ref={textareaRef}
              className="node-editor__textarea"
              value={label}
              maxLength={MAX_LABEL_LENGTH}
              onChange={(e) => setLabel(e.target.value)}
              rows={3}
            />
          </label>

          <div className="node-editor__field">
            <span className="node-editor__field-label">Форма</span>
            <div className="node-editor__shapes">
              {SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`node-editor__shape-btn ${
                    shape === opt.value ? 'node-editor__shape-btn--active' : ''
                  }`}
                  onClick={() => setShape(opt.value)}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={shape === opt.value}
                >
                  {renderShapeIcon(opt.value)}
                </button>
              ))}
            </div>
          </div>

          <div className="node-editor__field">
            <span className="node-editor__field-label">Цвет</span>
            <div className="node-editor__colors">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`node-editor__color-btn node-editor__color-btn--${opt.value} ${
                    color === opt.value ? 'node-editor__color-btn--active' : ''
                  }`}
                  onClick={() => setColor(opt.value)}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={color === opt.value}
                />
              ))}
            </div>
          </div>
        </div>

        <footer className="node-editor__footer">
          {confirmDelete ? (
            <div className="node-editor__confirm">
              <span className="node-editor__confirm-text">Точно удалить узел?</span>
              <button
                type="button"
                className="node-editor__btn node-editor__btn--secondary"
                onClick={() => setConfirmDelete(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="node-editor__btn node-editor__btn--danger"
                onClick={onDelete}
              >
                Удалить
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="node-editor__btn node-editor__btn--danger-ghost"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={16} />
                <span>Удалить узел</span>
              </button>
              <div className="node-editor__actions">
                <button
                  type="button"
                  className="node-editor__btn node-editor__btn--secondary"
                  onClick={onClose}
                >
                  Отмена
                </button>
                <button
                  type="button"
                  className="node-editor__btn node-editor__btn--primary"
                  onClick={onSave}
                >
                  Сохранить
                </button>
              </div>
            </>
          )}
        </footer>
      </div>
    </div>
  );
};
