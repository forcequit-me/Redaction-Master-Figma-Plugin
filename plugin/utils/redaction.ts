import { RedactionPreset, RedactionStyle } from './presets';

let randomHistory: number[] = [];
export function getSpacedRandom(chaosLevel: number = 50): number {
  let r = 0;
  let isValid = false;
  let attempts = 0;
  const chaosFactor = chaosLevel / 100;
  let initialSpacing = (0.20 + (Math.random() * 0.30)) * chaosFactor;
  let requiredSpacing = initialSpacing;
  
  while (!isValid && attempts < 100) {
    r = Math.random();
    attempts++;
    isValid = true;
    if (attempts > 20) requiredSpacing = initialSpacing * 0.5;
    if (attempts > 40) requiredSpacing = 0;
    
    for (const pastVal of randomHistory) {
      if (Math.abs(r - pastVal) < requiredSpacing) {
        isValid = false;
        break;
      }
    }
    
    if (isValid && randomHistory.length >= 2) {
      const isLeft = r < 0.5;
      const historyLeft1 = randomHistory[randomHistory.length - 2] < 0.5;
      const historyLeft2 = randomHistory[randomHistory.length - 1] < 0.5;
      if (historyLeft1 === historyLeft2 && isLeft === historyLeft1) {
        isValid = false; 
      }
    }
  }
  
  randomHistory.push(r);
  if (randomHistory.length > 3) randomHistory.shift();
  return r;
}

export interface TextRange {
  node: TextNode;
  start: number;
  end: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  lineHeight: number;
  text?: string;
  debugWidth?: number;
}

export function applyRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  textRange?: { start: number; end: number }
): void {
  const { textMode, style } = preset;

  if (textMode === 'outline') {
    textNode.textDecoration = figma.mixed;
    return;
  }

  const start = textRange ? textRange.start : 0;
  const end = textRange ? textRange.end : textNode.characters.length;

  applyPartialRedaction(textNode, preset, start, end);
}

function applyPartialRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  start: number,
  end: number
): void {
  const { style, textMode } = preset;
  const boxes = getTextRangeBoundingBoxes(textNode, start, end);
  
  if (!boxes || boxes.length === 0) {
    return;
  }
  
  const parent = textNode.parent;
  if (!parent) return;

  const nodeIndex = parent.children.indexOf(textNode);
  if (nodeIndex === -1) return;

  const rects: SceneNode[] = [];
  const { padding } = style;

  for (const bbox of boxes) {
    const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
    const clampedHeight = Math.max(0.01, bbox.height + padding.top + padding.bottom);

    if (style.randomness && style.randomness > 0) {
      const vector = figma.createVector();
      const variance = (val: number) => (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * val * (style.randomness! / 100);
      const maxJitter = Math.min(clampedWidth, clampedHeight) * 0.1;

      const p1 = { x: 0 + variance(maxJitter), y: 0 + variance(maxJitter) };
      const p2 = { x: clampedWidth + variance(maxJitter), y: 0 + variance(maxJitter) };
      const p3 = { x: clampedWidth + variance(maxJitter), y: clampedHeight + variance(maxJitter) };
      const p4 = { x: 0 + variance(maxJitter), y: clampedHeight + variance(maxJitter) };

      const pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;

      vector.vectorPaths = [{ windingRule: "NONZERO", data: pathData }];
      vector.x = bbox.x - padding.left;
      vector.y = bbox.y - padding.top;

      vector.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
      if (style.cornerRadius) vector.cornerRadius = style.cornerRadius;

      if (style.strokeWeight && style.strokeColor) {
        vector.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        vector.strokeWeight = style.strokeWeight;
        vector.strokeAlign = style.strokeAlign || 'CENTER';
        if (style.strokeJoin) vector.strokeJoin = style.strokeJoin;
        if (style.strokeCap) vector.strokeCap = style.strokeCap;
        if (style.dashPattern) vector.dashPattern = style.dashPattern;
      }

      vector.rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * (style.randomness / 2);
      rects.push(vector);
    } else {
      const rect = figma.createRectangle();
      rect.resize(clampedWidth, clampedHeight);
      rect.x = bbox.x - padding.left;
      rect.y = bbox.y - padding.top;

      rect.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
      if (style.cornerRadius) rect.cornerRadius = style.cornerRadius;

      if (style.rotationVariance) {
        rect.rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
      }
      if (style.heightVariance) {
        const heightVariation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
        rect.resize(rect.width, rect.height + heightVariation);
      }

      if (style.effects) rect.effects = style.effects;

      if (style.strokeWeight && style.strokeColor) {
        rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        rect.strokeWeight = style.strokeWeight;
        rect.strokeAlign = style.strokeAlign || 'CENTER';
        if (style.strokeJoin) rect.strokeJoin = style.strokeJoin;
        if (style.strokeCap) rect.strokeCap = style.strokeCap;
        if (style.dashPattern) rect.dashPattern = style.dashPattern;
      }

      rects.push(rect);
    }
  }

  if (textMode === 'negative') {
    for (const r of rects) {
      parent.insertChild(nodeIndex, r);
    }
    if (style.textColor) {
      textNode.setRangeFills(start, end, [{
        type: 'SOLID',
        color: style.textColor,
        opacity: style.textOpacity || 1
      }]);
    }
  } else {
    for (const r of rects) {
      parent.insertChild(nodeIndex + 1, r);
    }
  }
}

export function getTextRangeBoundingBoxes(
  textNode: TextNode,
  start: number,
  end: number
): BoundingBox[] {
  const fullText = textNode.characters;
  if (start >= end || !fullText || fullText.length === 0) return [];

  const parent = textNode.parent;
  if (!parent) return [];

  const isAutoWidth = textNode.textAutoResize === 'WIDTH_AND_HEIGHT';
  // Native Coordinate Flattening Engine
  // We bypass math simulations entirely by extracting the pixel-perfect layout data dynamically rendered by Figma.

  const tokens: {start: number, end: number}[] = [];
  let currentWordStart = start;
  for (let i = start; i < end; i++) {
     if (fullText[i].match(/[\s\-]/)) {
        if (i > currentWordStart) {
           tokens.push({ start: currentWordStart, end: i });
        }
        currentWordStart = i + 1;
     }
  }
  if (currentWordStart < end) {
      tokens.push({ start: currentWordStart, end: end });
  }

  const clonePieces: { yCenter: number, box: BoundingBox }[] = [];
  let rootClone: TextNode | null = null;
  
  try {
     rootClone = textNode.clone();
     rootClone.visible = true; // Must be true for Figma to compute vector bounds
     figma.currentPage.appendChild(rootClone);
     rootClone.x = textNode.absoluteTransform[0][2];
     rootClone.y = textNode.absoluteTransform[1][2];

     // Clear all native text colors to collapse their vector paths
     rootClone.setRangeFills(0, fullText.length, []);

     for (const token of tokens) {
         // Temporarily color just this word black so the vector outline exclusively maps to it
         rootClone.setRangeFills(token.start, token.end, [{type: 'SOLID', color: {r:0,g:0,b:0}}]);
         
         // Flatten a copy of the root clone to obtain the absolute geometric bounding box of the token
         const isolateClone = rootClone.clone();
         figma.currentPage.appendChild(isolateClone);
         
         const v = figma.flatten([isolateClone]);

         // Convert the Absolute Page Coordinates retrieved from the Vector back to Local Parent Relative Constraints
         const relX = textNode.x + (v.x - textNode.absoluteTransform[0][2]);
         const relY = textNode.y + (v.y - textNode.absoluteTransform[1][2]);

         clonePieces.push({
             yCenter: relY + v.height / 2, 
             box: {
                 x: relX, 
                 y: relY, 
                 width: v.width, 
                 height: v.height,
                 lineHeight: v.height
             }
         });
         v.remove();

         // Revert the token to empty fills for the next iteration
         rootClone.setRangeFills(token.start, token.end, []);
     }
  } catch (e) {
     console.error('Redaction Flatten Error:', e);
  } finally {
     if (rootClone && !rootClone.removed) rootClone.remove();
  }

  const lineBoxes: BoundingBox[] = [];
  if (clonePieces.length === 0) return [];

  // Re-assemble the isolated tokens into sequential line blocks
  let currentLine = Object.assign({}, clonePieces[0].box);
  let currentYCenter = clonePieces[0].yCenter;

  for (let i = 1; i < clonePieces.length; i++) {
     const next = clonePieces[i];
     // If tokens are mathematically rendered on the same line (allowing 5px layout variance)
     if (Math.abs(next.yCenter - currentYCenter) < 5) {
         // Merge Horizontally
         const rightEdge = next.box.x + next.box.width;
         currentLine.width = rightEdge - currentLine.x;
         
         // Merge Vertically explicitly absorbing any character glyph overhangs
         const yMax = Math.max(currentLine.y + currentLine.height, next.box.y + next.box.height);
         currentLine.y = Math.min(currentLine.y, next.box.y);
         currentLine.height = yMax - currentLine.y;
         currentLine.lineHeight = currentLine.height;
     } else {
         lineBoxes.push(currentLine);
         currentLine = Object.assign({}, next.box);
         currentYCenter = next.yCenter;
     }
  }
  lineBoxes.push(currentLine);

  // Safely intercept blank bounding box outliers before returning
  const sanitizedBoxes = lineBoxes.filter(b => b.width > 0 && b.height > 0);
  return sanitizedBoxes;
}






export function getTextNodes(selection: readonly SceneNode[]): TextNode[] {
  const textNodes: TextNode[] = [];
  function traverse(node: SceneNode) {
    if (node.type === 'TEXT') {
      textNodes.push(node);
    } else if ('children' in node) {
      for (const child of node.children) {
        traverse(child);
      }
    }
  }
  for (const node of selection) {
    traverse(node);
  }
  return textNodes;
}
