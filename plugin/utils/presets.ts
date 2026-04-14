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
  strokeOpacity?: number;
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
  placement: 'over' | 'under';
  shapeType: 'geometric' | 'organic';
  style: RedactionStyle;
  brushStyle?: string;   // key into ORGANIC_BRUSHES registry
  brushAngled?: boolean; // use angled variant svg
}
