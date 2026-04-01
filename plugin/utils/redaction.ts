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

  let lineStarts = [0];
  let currentLineStart = 0;

  // 1. Binary Search for physical wrap boundaries using non-destructive fill isolation
  while (currentLineStart < fullText.length) {
    let low = currentLineStart + 1;
    let high = fullText.length;
    let jumpIndex = -1;

    const getH = (idx: number) => {
      const clone = textNode.clone();
      try {
        clone.visible = true; // Must be true for flatten
        figma.currentPage.appendChild(clone);
        clone.x = textNode.absoluteTransform[0][2];
        clone.y = textNode.absoluteTransform[1][2];

        // Isolate bounds safely
        clone.fills = [];
        if (idx > 0) {
           clone.setRangeFills(0, idx, [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]);
        }
        
        const vector = figma.flatten([clone]);
        const h = vector.height;
        vector.remove();
        return h;
      } catch (e) {
        if (clone && !clone.removed) clone.remove();
        return 0;
      }
    };

    const baseHeight = getH(currentLineStart + 1);

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const h = getH(mid);
      if (h > baseHeight + 0.5) {
        jumpIndex = mid;
        high = mid - 1; 
      } else {
        low = mid + 1;
      }
    }

    if (jumpIndex !== -1) {
      const charThatWrappedPos = jumpIndex - 1;
      currentLineStart = charThatWrappedPos;
      lineStarts.push(currentLineStart);
    } else {
      break; 
    }
  }
  lineStarts.push(fullText.length);

  // 2. Extract perfectly bounded geometries per line intersection
  const lineBoxes: BoundingBox[] = [];

  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];

    if (lineStart >= lineEnd) continue;

    const intersectStart = Math.max(start, lineStart);
    const intersectEnd = Math.min(end, lineEnd);

    if (intersectStart < intersectEnd) {
      let xSelectionWidth = 0;
      const clone = textNode.clone();
      
      try {
        clone.visible = true;
        figma.currentPage.appendChild(clone);
        clone.x = textNode.absoluteTransform[0][2];
        clone.y = textNode.absoluteTransform[1][2];

        // Strip everything but the target highlight chunk for this specific line
        clone.fills = [];

        // Ignore trailing newlines/spaces on the isolated highlighted chunk to prevent bounding box stretching
        let cleanEnd = intersectEnd;
        while (cleanEnd > intersectStart && fullText[cleanEnd - 1].match(/[\s\-]/)) {
           cleanEnd--;
        }

        if (cleanEnd > intersectStart) {
          clone.setRangeFills(intersectStart, cleanEnd, [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]);
          const vector = figma.flatten([clone]);
          
          if (vector.width > 0 && vector.height > 0) {
            const relX = vector.x - textNode.absoluteTransform[0][2] + textNode.x;
            const relY = vector.y - textNode.absoluteTransform[1][2] + textNode.y;

            lineBoxes.push({
              x: relX,
              y: relY,
              width: vector.width,
              height: vector.height,
              lineHeight: vector.height
            });
          }
          vector.remove();
        }
      } catch (e) {
      } finally {
        if (!clone.removed) clone.remove();
      }
    }
  }

  return lineBoxes;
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
