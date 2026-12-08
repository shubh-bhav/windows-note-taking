import { useCallback, useEffect, useRef, useState } from 'react';
import { Notebook } from '../types/notebook';
import {
  PageViewportRect,
  collectNearPageIds,
  findCenteredPageId,
} from '../utils/scrollPageTracker';

interface UseViewportWindowingOptions {
  isLoaded: boolean;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  pageRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  activeNotebook: Notebook | undefined;
  activeNotebookRef: React.MutableRefObject<Notebook | undefined>;
  activePageIdRef: React.MutableRefObject<string>;
  setActivePageId: (pageId: string) => void;
  isUserDrawingRef: React.MutableRefObject<boolean>;
  zoom: number;
  layoutKey?: string;
}

export function useViewportWindowing({
  isLoaded,
  viewportRef,
  pageRefs,
  activeNotebook,
  activeNotebookRef,
  activePageIdRef,
  setActivePageId,
  isUserDrawingRef,
  zoom,
  layoutKey = '',
}: UseViewportWindowingOptions) {
  const [nearPageIds, setNearPageIds] = useState<Set<string>>(() => new Set());
  const [settledZoom, setSettledZoom] = useState<number>(zoom);
  const [isZoomSettling, setIsZoomSettling] = useState<boolean>(false);
  const zoomSettlingRef = useRef<boolean>(false);
  const programmaticScrollUntilRef = useRef<number>(0);

  useEffect(() => {
    if (zoom === settledZoom) {
      if (zoomSettlingRef.current) {
        zoomSettlingRef.current = false;
        setIsZoomSettling(false);
      }
      return;
    }
    if (!zoomSettlingRef.current) {
      zoomSettlingRef.current = true;
      setIsZoomSettling(true);
    }
    const timerId = window.setTimeout(() => {
      zoomSettlingRef.current = false;
      setIsZoomSettling(false);
      setSettledZoom(zoom);
    }, 145);
    return () => window.clearTimeout(timerId);
  }, [zoom, settledZoom]);

  const activeNotebookId = activeNotebook?.id ?? '';
  const pagesOrderKey = activeNotebook?.pages.map((p) => p.id).join('|') ?? '';

  useEffect(() => {
    const root = viewportRef.current;
    const nb = activeNotebookRef.current;
    if (!isLoaded || !root || !nb) return;

    const vpRect = root.getBoundingClientRect();
    const initialRects: PageViewportRect[] = [];
    for (let i = 0; i < nb.pages.length; i++) {
      const p = nb.pages[i];
      const el = pageRefs.current[p.id];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      initialRects.push({ pageId: p.id, top: r.top, bottom: r.bottom });
    }
    if (initialRects.length > 0) {
      setNearPageIds(collectNearPageIds(initialRects, vpRect.top, vpRect.bottom, 1200));
    }

    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        setNearPageIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            const pid = (entry.target as HTMLElement).dataset.pageId;
            if (!pid) continue;
            if (entry.isIntersecting) {
              if (!next.has(pid)) {
                next.add(pid);
                changed = true;
              }
            } else if (next.has(pid)) {
              next.delete(pid);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      },
      {
        root,
        rootMargin: '1200px 0px',
        threshold: 0,
      }
    );

    const pageEls = root.querySelectorAll<HTMLElement>('[data-page-wrapper]');
    pageEls.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, [isLoaded, activeNotebookId, pagesOrderKey, layoutKey, viewportRef, pageRefs, activeNotebookRef]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!isLoaded || !vp) return;
    let rafId: number | null = null;
    let trailingTimerId: number | null = null;

    const clearTrailing = () => {
      if (trailingTimerId !== null) {
        window.clearTimeout(trailingTimerId);
        trailingTimerId = null;
      }
    };

    const syncActivePageFromScroll = () => {
      rafId = null;
      if (isUserDrawingRef.current) return;
      const now = performance.now();
      const remaining = programmaticScrollUntilRef.current - now;
      if (remaining > 0) {
        clearTrailing();
        trailingTimerId = window.setTimeout(() => {
          trailingTimerId = null;
          syncActivePageFromScroll();
        }, remaining + 20);
        return;
      }
      const nb = activeNotebookRef.current;
      if (!nb || nb.pages.length <= 1) return;

      const vpRect = vp.getBoundingClientRect();
      const rects: PageViewportRect[] = [];
      for (let i = 0; i < nb.pages.length; i++) {
        const p = nb.pages[i];
        const el = pageRefs.current[p.id];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        rects.push({ pageId: p.id, top: r.top, bottom: r.bottom });
      }
      const mid = (vpRect.top + vpRect.bottom) * 0.5;
      const activeRect = rects.find((r) => r.pageId === activePageIdRef.current);
      if (activeRect && activeRect.top <= mid && activeRect.bottom >= mid) {
        return;
      }
      const centeredId = findCenteredPageId(rects, vpRect.top, vpRect.bottom);
      if (centeredId && centeredId !== activePageIdRef.current) {
        setActivePageId(centeredId);
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncActivePageFromScroll);
    };

    const cancelProgrammaticSuppression = () => {
      if (programmaticScrollUntilRef.current > 0) {
        programmaticScrollUntilRef.current = 0;
      }
    };

    vp.addEventListener('scroll', onScroll, { passive: true });
    vp.addEventListener('wheel', cancelProgrammaticSuppression, { passive: true });
    vp.addEventListener('touchstart', cancelProgrammaticSuppression, { passive: true });
    return () => {
      vp.removeEventListener('scroll', onScroll);
      vp.removeEventListener('wheel', cancelProgrammaticSuppression);
      vp.removeEventListener('touchstart', cancelProgrammaticSuppression);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearTrailing();
    };
  }, [isLoaded, activeNotebookId, viewportRef, pageRefs, activeNotebookRef, activePageIdRef, setActivePageId, isUserDrawingRef]);

  const scrollPageIntoView = useCallback(
    (pageId: string, delayMs = 0) => {
      programmaticScrollUntilRef.current = performance.now() + 650;
      const run = () => {
        const firstPageId = activeNotebookRef.current?.pages[0]?.id;
        if (firstPageId && pageId === firstPageId && viewportRef.current) {
          viewportRef.current.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        pageRefs.current[pageId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      if (delayMs > 0) {
        window.setTimeout(run, delayMs);
      } else {
        run();
      }
    },
    [activeNotebookRef, pageRefs, viewportRef]
  );

  const suppressScrollTracking = useCallback((durationMs = 650) => {
    programmaticScrollUntilRef.current = performance.now() + durationMs;
  }, []);

  return {
    nearPageIds,
    settledZoom,
    isZoomSettling,
    zoomSettlingRef,
    scrollPageIntoView,
    suppressScrollTracking,
  };
}
