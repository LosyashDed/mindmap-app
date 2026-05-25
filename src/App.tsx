import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from '@/blocks/sidebar/Sidebar';
import { Topbar } from '@/blocks/topbar/Topbar';
import { MindMap } from '@/blocks/mind-map/MindMap';
import { useMapsStore, selectActiveMap } from '@/store/mapsStore';
import { useDebounce } from '@/hooks/useDebounce';
import { searchNodes } from '@/utils/searchNodes';
import { useThemeStore } from '@/store/themeStore';
import './App.css';

/**
 * Корневой компонент приложения.
 *
 * Координирует:
 *  - Sidebar (список карт)
 *  - Topbar (заголовок + поиск + экспорт)
 *  - MindMap (холст)
 *  - Глобальный поиск с дебаунсом
 *  - Свёрнутое состояние сайдбара (с автосвёрткой на узких экранах)
 */
const App = () => {
  const activeMap = useMapsStore(selectActiveMap);
  const createMap = useMapsStore((s) => s.createMap);

  // Применяем тему сразу при первом рендере (страховка к подписке themeStore)
  const theme = useThemeStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.innerWidth < 1024);

  useEffect(() => {
    const handler = (): void => {
      if (window.innerWidth < 768) setSidebarCollapsed(true);
    };
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);

  const matchedIds = useMemo<string[]>(() => {
    if (!activeMap) return [];
    return searchNodes(activeMap.nodes, debouncedQuery);
  }, [activeMap, debouncedQuery]);

  const highlightedIdsSet = useMemo(() => new Set(matchedIds), [matchedIds]);
  const [navigationIndex, setNavigationIndex] = useState(0);
  const [centerOnNodeId, setCenterOnNodeId] = useState<string | null>(null);

  useEffect(() => {
    setNavigationIndex(0);
    if (matchedIds.length > 0) {
      setCenterOnNodeId(matchedIds[0]);
    }
  }, [matchedIds]);

  const onNextMatch = useCallback(() => {
    if (matchedIds.length === 0) return;
    const next = (navigationIndex + 1) % matchedIds.length;
    setNavigationIndex(next);
    setCenterOnNodeId(matchedIds[next]);
  }, [matchedIds, navigationIndex]);

  const onPrevMatch = useCallback(() => {
    if (matchedIds.length === 0) return;
    const next = (navigationIndex - 1 + matchedIds.length) % matchedIds.length;
    setNavigationIndex(next);
    setCenterOnNodeId(matchedIds[next]);
  }, [matchedIds, navigationIndex]);

  const onCenteredOnNode = useCallback(() => setCenterOnNodeId(null), []);

  const [canvasRef, setCanvasRef] = useState<HTMLDivElement | null>(null);

  const onCreateFirstMap = useCallback(() => {
    createMap();
  }, [createMap]);

  return (
    <div className="app">
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapsed={() => setSidebarCollapsed((v) => !v)} />
      <div className="app__main">
        <Topbar
          highlightedNodeIds={highlightedIdsSet}
          totalMatches={matchedIds.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNextMatch={onNextMatch}
          onPrevMatch={onPrevMatch}
          canvasRef={canvasRef}
        />
        <MindMap
          highlightedNodeIds={highlightedIdsSet}
          centerOnNodeId={centerOnNodeId}
          onCenteredOnNode={onCenteredOnNode}
          onCanvasRefChange={setCanvasRef}
          onCreateFirstMap={onCreateFirstMap}
        />
      </div>
    </div>
  );
};

export default App;
