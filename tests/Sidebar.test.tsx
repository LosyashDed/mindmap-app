/**
 * Тесты для src/blocks/sidebar/Sidebar.tsx
 *
 * Используют React Testing Library для проверки:
 *  - рендера списка карт
 *  - переключения активной карты по клику
 *  - создания новой карты по нажатию "+ Новая карта"
 */
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Sidebar } from '@/blocks/sidebar/Sidebar';
import { useMapsStore } from '@/store/mapsStore';

const resetStore = (): void => {
  useMapsStore.setState({ maps: [], activeMapId: null });
};

describe('Sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
    resetStore();
  });

  it('рендерит сообщение о пустом списке, если карт нет', () => {
    render(<Sidebar collapsed={false} onToggleCollapsed={() => undefined} />);
    expect(screen.getByText('Пока нет карт')).toBeInTheDocument();
  });

  it('рендерит список существующих карт', () => {
    useMapsStore.getState().createMap('Алгоритмы');
    useMapsStore.getState().createMap('Структуры данных');
    render(<Sidebar collapsed={false} onToggleCollapsed={() => undefined} />);
    expect(screen.getByText('Алгоритмы')).toBeInTheDocument();
    expect(screen.getByText('Структуры данных')).toBeInTheDocument();
  });

  it('клик по пункту делает соответствующую карту активной', () => {
    const idA = useMapsStore.getState().createMap('A');
    const idB = useMapsStore.getState().createMap('B');
    expect(useMapsStore.getState().activeMapId).toBe(idB);

    render(<Sidebar collapsed={false} onToggleCollapsed={() => undefined} />);
    const list = screen.getByTestId('sidebar-list');
    const itemA = within(list).getByText('A');
    fireEvent.click(itemA);
    expect(useMapsStore.getState().activeMapId).toBe(idA);
  });

  it('клик по кнопке "Новая карта" создаёт новую карту', () => {
    render(<Sidebar collapsed={false} onToggleCollapsed={() => undefined} />);
    const before = useMapsStore.getState().maps.length;
    const button = screen.getByRole('button', { name: /Создать новую карту/i });
    fireEvent.click(button);
    expect(useMapsStore.getState().maps.length).toBe(before + 1);
  });

  it('активная карта получает модификатор sidebar__item--active', () => {
    const idA = useMapsStore.getState().createMap('Активная');
    useMapsStore.getState().setActiveMap(idA);
    render(<Sidebar collapsed={false} onToggleCollapsed={() => undefined} />);
    const item = screen.getByText('Активная').closest('.sidebar__item');
    expect(item).toHaveClass('sidebar__item--active');
  });

  it('в свёрнутом режиме скрывает список и заголовок Mindmap', () => {
    useMapsStore.getState().createMap('Hidden');
    render(<Sidebar collapsed={true} onToggleCollapsed={() => undefined} />);
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument();
    expect(screen.queryByText('Mindmap')).not.toBeInTheDocument();
  });

  it('кнопка toggle вызывает onToggleCollapsed', () => {
    const onToggle = jest.fn();
    render(<Sidebar collapsed={false} onToggleCollapsed={onToggle} />);
    fireEvent.click(screen.getByRole('button', { name: /Свернуть панель/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
