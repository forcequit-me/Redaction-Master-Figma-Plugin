export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface RedactionStyle {
  fillColor: RGB;
  fillOpacity: number;
  textColor?: RGB;
  textOpacity?: number;
  cornerRadius: number;
  padding: Padding;
  strokeWeight?: number;
  strokeColor?: RGB;
  strokeAlign?: 'INSIDE' | 'OUTSIDE' | 'CENTER';
  strokeJoin?: 'MITER' | 'BEVEL' | 'ROUND';
  strokeCap?: 'NONE' | 'ROUND' | 'SQUARE' | 'ARROW_LINES' | 'ARROW_EQUILATERAL';
  dashPattern?: ReadonlyArray<number>;
  randomness?: number;
  chaos?: number;
  effects?: Effect[];
  rotationVariance?: number;
  heightVariance?: number;
}

export interface RedactionPreset {
  id: string;
  name: string;
  category: 'human' | 'digital';
  textMode: 'visible' | 'negative' | 'hidden' | 'outline';
  style: RedactionStyle;
}

export const PRESETS: RedactionPreset[] = [
  {
    id: 'pdf-bar',
    name: 'PDF Black Bar',
    category: 'digital',
    textMode: 'hidden',
    style: {
      fillColor: { r: 0, g: 0, b: 0 },
      fillOpacity: 1,
      cornerRadius: 0,
      padding: { top: 1, right: 0, bottom: 3, left: 0 }
    }
  },
  {
    id: 'marker-black',
    name: 'Marker Redaction',
    category: 'human',
    textMode: 'hidden',
    style: {
      fillColor: { r: 0, g: 0, b: 0 },
      fillOpacity: 0.85,
      cornerRadius: 2,
      // Zero padding for tight fit without overlap
      padding: { top: 1, right: 0, bottom: 4, left: 0 }, 
      rotationVariance: 1, 
      heightVariance: 1.5
    }
  },
  {
    id: 'label-negative',
    name: 'Label Block (Negative)',
    category: 'digital',
    textMode: 'negative',
    style: {
      fillColor: { r: 0.1, g: 0.1, b: 0.1 },
      fillOpacity: 1,
      textColor: { r: 1, g: 1, b: 1 },
      textOpacity: 1,
      cornerRadius: 4,
      padding: { top: 2, right: 1, bottom: 2, left: 1 } // Reduced horizontal padding
    }
  }
];
