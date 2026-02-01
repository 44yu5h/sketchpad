export type SVGElementType =
  | 'line'
  | 'circle'
  | 'rect'
  | 'path'
  | 'ellipse'
  | 'polygon'
  | 'polyline'
  | 'text'
  | 'g';

// Basic SVG element
export interface SVGElement {
  type: SVGElementType;
  attrs: Record<string, string | number>;
  children?: SVGElement[];
}

// Canvas element with position info
export interface CanvasElement {
  id: string;
  name: string; // Name/label for this element
  description: string; // Description of what this element represents
  position: {
    x: number; // x position (0-100)
    y: number; // y position (0-100)
    width: number; // width (0-100)
    height: number; // height (0-100)
  };
  elements: SVGElement[]; // SVG elements for this canvas element
}

export interface DrawingResponse {
  elements: SVGElement[];
  viewBox?: string;
  fragments?: Record<string, string>; // Fragment names and descriptions
}

export interface SketchpadProps {
  canvasElements: CanvasElement[];
  onClear: () => void;
}
