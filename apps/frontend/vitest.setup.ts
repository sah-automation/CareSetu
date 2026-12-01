import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Mock HTMLCanvasElement.getContext for axe-core (jsdom doesn't implement canvas)
if (typeof HTMLCanvasElement !== "undefined") {
  const mockContext = {
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    putImageData: vi.fn(),
    createImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    translate: vi.fn(),
    transform: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    measureText: vi.fn(() => ({ width: 0 })),
    fillText: vi.fn(),
    strokeText: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    canvas: {} as HTMLCanvasElement,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    isPointInPath: vi.fn(),
    isPointInStroke: vi.fn(),
    shadowBlur: 0,
    shadowColor: "rgba(0,0,0,0)",
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    strokeStyle: "#000000",
    fillStyle: "#000000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    miterLimit: 10,
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    direction: "inherit",
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low",
    filter: "none",
  };

  // Use type assertion to satisfy the overloaded getContext signature
  HTMLCanvasElement.prototype.getContext = vi.fn((contextType: string) => {
    if (contextType === "2d") {
      return mockContext as unknown as CanvasRenderingContext2D;
    }
    return null;
  }) as typeof HTMLCanvasElement.prototype.getContext;
}

// Mock window.location for navigation tests (jsdom only)
if (typeof window !== "undefined") {
  Object.defineProperty(window, "location", {
    value: {
      href: "http://localhost:3000",
      origin: "http://localhost:3000",
      pathname: "/",
      search: "",
      hash: "",
      assign: vi.fn(),
      replace: vi.fn(),
      reload: vi.fn(),
    },
    writable: true,
  });
}

// Mock window.getComputedStyle for pseudo-elements (jsdom doesn't implement this)
// axe-core and other libs call getComputedStyle(el, pseudoElt) which throws in jsdom
if (typeof window !== "undefined") {
  const originalGetComputedStyle = window.getComputedStyle;
  window.getComputedStyle = vi.fn(
    (element: Element, pseudoElt?: string | null) => {
      if (pseudoElt) {
        // Return a minimal CSSStyleDeclaration-like object for pseudo-elements
        return {
          getPropertyValue: () => "",
          getPropertyPriority: () => "",
          item: () => null,
          removeProperty: () => {},
          setProperty: () => {},
          length: 0,
          parentRule: null,
          cssText: "",
        } as unknown as CSSStyleDeclaration;
      }
      return originalGetComputedStyle.call(window, element, pseudoElt);
    },
  ) as typeof window.getComputedStyle;
}
