import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { getPdfPageProxy } from '../utils/pdfService';

interface PdfTextSelectionLayerProps {
  pdfAssetId: string;
  pageIndex: number;
  pageWidth: number;
  zoom: number;
  scaledW: number;
  scaledH: number;
  isNearViewport: boolean;
}

export const PdfTextSelectionLayer: React.FC<PdfTextSelectionLayerProps> = React.memo(
  ({ pdfAssetId, pageIndex, pageWidth, zoom, scaledW, scaledH, isNearViewport }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const layerInstanceRef = useRef<pdfjsLib.TextLayer | null>(null);
    const pdfPageRef = useRef<pdfjsLib.PDFPageProxy | null>(null);
    const baseWidthRef = useRef<number>(pageWidth);
    const [isSelecting, setIsSelecting] = useState(false);

    useEffect(() => {
      const container = containerRef.current;
      if (!container || !isNearViewport) return;

      let disposed = false;
      container.innerHTML = '';
      layerInstanceRef.current = null;
      pdfPageRef.current = null;

      void (async () => {
        try {
          const pdfPage = await getPdfPageProxy(pdfAssetId, pageIndex);
          if (disposed || !containerRef.current) return;

          const baseViewport = pdfPage.getViewport({ scale: 1 });
          baseWidthRef.current = baseViewport.width || pageWidth;
          pdfPageRef.current = pdfPage;

          const totalScaleFactor = (pageWidth / baseWidthRef.current) * zoom;
          const viewport = pdfPage.getViewport({ scale: totalScaleFactor });
          container.style.setProperty('--total-scale-factor', String(totalScaleFactor));

          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: pdfPage.streamTextContent(),
            container,
            viewport,
          });
          layerInstanceRef.current = textLayer;
          await textLayer.render();
        } catch {
          // Ignore transient cancellation or missing asset errors
        }
      })();

      return () => {
        disposed = true;
        if (layerInstanceRef.current) {
          try {
            layerInstanceRef.current.cancel();
          } catch {
            // ignore cancellation errors
          }
          layerInstanceRef.current = null;
        }
        if (containerRef.current) {
          containerRef.current.innerHTML = '';
        }
      };
    }, [pdfAssetId, pageIndex, pageWidth, isNearViewport]);

    useEffect(() => {
      const container = containerRef.current;
      const layer = layerInstanceRef.current;
      const pdfPage = pdfPageRef.current;
      if (!container || !layer || !pdfPage || !isNearViewport) return;

      const totalScaleFactor = (pageWidth / baseWidthRef.current) * zoom;
      container.style.setProperty('--total-scale-factor', String(totalScaleFactor));
      try {
        layer.update({
          viewport: pdfPage.getViewport({ scale: totalScaleFactor }),
        });
      } catch {
        // Ignore if layer was not yet finalized
      }
    }, [pageWidth, zoom, isNearViewport]);

    useEffect(() => {
      if (!isSelecting) return;
      const stop = () => setIsSelecting(false);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      return () => {
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
      };
    }, [isSelecting]);

    if (!isNearViewport) return null;

    return (
      <div
        ref={containerRef}
        data-testid={`pdf-text-layer-${pageIndex}`}
        onPointerDown={() => setIsSelecting(true)}
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
        className={`lekhan-pdf-text-layer z-20 pointer-events-auto select-text ${
          isSelecting ? 'selecting' : ''
        }`}
      />
    );
  }
);
