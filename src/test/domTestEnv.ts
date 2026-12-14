import { JSDOM } from 'jsdom';

let initialized = false;

function defineGlobal(key: string, value: unknown) {
  Object.defineProperty(globalThis, key, {
    value,
    configurable: true,
    writable: true,
  });
}

export function ensureDomTestEnv(): void {
  if (initialized) return;
  initialized = true;

  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost:3000/',
  });

  const { window } = dom;
  defineGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  defineGlobal('window', window);
  defineGlobal('document', window.document);
  defineGlobal('navigator', window.navigator);
  defineGlobal('localStorage', window.localStorage);
  defineGlobal('HTMLElement', window.HTMLElement);
  defineGlobal('HTMLInputElement', window.HTMLInputElement);
  defineGlobal('HTMLSelectElement', window.HTMLSelectElement);
  defineGlobal('HTMLTextAreaElement', window.HTMLTextAreaElement);
  defineGlobal('HTMLCanvasElement', window.HTMLCanvasElement);
  defineGlobal('SVGElement', window.SVGElement);
  defineGlobal('Element', window.Element);
  defineGlobal('Node', window.Node);
  defineGlobal('DocumentFragment', window.DocumentFragment);
  defineGlobal('Text', window.Text);
  defineGlobal('Event', window.Event);
  defineGlobal('CustomEvent', window.CustomEvent);
  defineGlobal('KeyboardEvent', window.KeyboardEvent);
  defineGlobal('MouseEvent', window.MouseEvent);
  defineGlobal('FocusEvent', window.FocusEvent);
  defineGlobal('PointerEvent', (window as unknown as Record<string, unknown>).PointerEvent ?? window.MouseEvent);
  defineGlobal('getComputedStyle', window.getComputedStyle.bind(window));
  const raf = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number;
  const caf = (id: number) => clearTimeout(id);
  if (typeof (window as unknown as Record<string, unknown>).requestAnimationFrame !== 'function') {
    (window as unknown as Record<string, unknown>).requestAnimationFrame = raf;
  }
  if (typeof (window as unknown as Record<string, unknown>).cancelAnimationFrame !== 'function') {
    (window as unknown as Record<string, unknown>).cancelAnimationFrame = caf;
  }
  defineGlobal('requestAnimationFrame', (window as unknown as Record<string, unknown>).requestAnimationFrame);
  defineGlobal('cancelAnimationFrame', (window as unknown as Record<string, unknown>).cancelAnimationFrame);
  defineGlobal(
    'matchMedia',
    window.matchMedia ??
      ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }))
  );
  if (typeof globalThis.ResizeObserver === 'undefined') {
    class MockResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    defineGlobal('ResizeObserver', MockResizeObserver);
    (window as unknown as Record<string, unknown>).ResizeObserver = MockResizeObserver;
  }
  if (!window.HTMLElement.prototype.scrollIntoView) {
    window.HTMLElement.prototype.scrollIntoView = () => {};
  }
}

ensureDomTestEnv();
