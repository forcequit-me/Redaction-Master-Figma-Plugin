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

function getTextRangeBoundingBoxes(
  textNode: TextNode,
  start: number,
  end: number
): BoundingBox[] {
  const fullText = textNode.characters;
  if (start >= end || !fullText || fullText.length === 0) return [];

  const parent = textNode.parent;
  if (!parent) return [];

  const lineBoxes: BoundingBox[] = [];
  const isAutoWidth = textNode.textAutoResize === 'WIDTH_AND_HEIGHT';

  const lineStarts = [0];
  let currentHeight = -1;

  for (let i = 1; i <= fullText.length; i++) {
    const prevChar = fullText[i - 1];

    if (i === fullText.length || prevChar === '\n' || prevChar === ' ' || prevChar === '-') {
      const cloneForHeight = textNode.clone();
      cloneForHeight.visible = false;

      if (i < fullText.length) {
        cloneForHeight.deleteCharacters(i, fullText.length);
      }

      cloneForHeight.textAutoResize = isAutoWidth ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
      if (!isAutoWidth) cloneForHeight.resize(textNode.width, cloneForHeight.height);

      let h = currentHeight;
      try {
        parent.appendChild(cloneForHeight);
        h = cloneForHeight.height;
      } catch (e) {
      } finally {
        cloneForHeight.remove();
      }

      if (currentHeight === -1) {
        currentHeight = h;
      } else if (h > currentHeight + 0.5) {
        if (prevChar === '\n') {
          lineStarts.push(i);
        } else if (!isAutoWidth) {
          let wrapPoint = i;
          for (let j = i - 1; j >= lineStarts[lineStarts.length - 1]; j--) {
            if (fullText[j] === ' ' || fullText[j] === '-') {
              wrapPoint = j + 1;
              break;
            }
          }
          if (wrapPoint > lineStarts[lineStarts.length - 1]) {
            lineStarts.push(wrapPoint);
          } else {
            lineStarts.push(i);
          }
        }
        currentHeight = h;
      }
    }
  }
  lineStarts.push(fullText.length);

  const lineMetrics: { start: number; end: number; width: number; height: number; textWidth: number }[] = [];
  let totalTextLayoutHeight = 0;

  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];

    if (lineStart >= lineEnd) continue;

    const lineClone = textNode.clone();
    lineClone.visible = false;

    if (lineEnd < fullText.length) {
      lineClone.deleteCharacters(lineEnd, fullText.length);
    }
    if (lineStart > 0) {
      lineClone.deleteCharacters(0, lineStart);
    }

    let currentLineEnd = lineEnd - lineStart;
    if (currentLineEnd > 0 && lineClone.characters[currentLineEnd - 1] === '\n') {
      lineClone.deleteCharacters(currentLineEnd - 1, currentLineEnd);
    }

    lineClone.textAutoResize = 'WIDTH_AND_HEIGHT';
    
    let w = 0;
    let h = 0;
    
    if (lineClone.characters.length === 0) {
      lineClone.characters = ' ';
    }
    
    try {
      parent.appendChild(lineClone);
      w = lineClone.width;
      h = lineClone.height;
    } catch(e) { } finally {
      lineClone.remove();
    }

    lineMetrics.push({ start: lineStart, end: lineEnd, width: textNode.width, height: h, textWidth: w });
    totalTextLayoutHeight += h;

    if (lineEnd < fullText.length && fullText[lineEnd - 1] === '\n') {
      const paragraphSpacing = ((textNode.paragraphSpacing as unknown) !== figma.mixed) ? (textNode.paragraphSpacing as number) : 0;
      totalTextLayoutHeight += paragraphSpacing;
    }
  }

  let verticalShift = 0;
  if (textNode.textAutoResize === 'NONE' || textNode.textAutoResize === 'WIDTH_AND_HEIGHT') {
    const valign = textNode.textAlignVertical;
    if (valign === 'CENTER') {
      verticalShift = (textNode.height - totalTextLayoutHeight) / 2;
    } else if (valign === 'BOTTOM') {
      verticalShift = textNode.height - totalTextLayoutHeight;
    }
  }

  let currentY = verticalShift;
  const halign = textNode.textAlignHorizontal;

  for (let l = 0; l < lineMetrics.length; l++) {
    const { start: lineStart, end: lineEnd, height: h, textWidth } = lineMetrics[l];

    const intersectStart = Math.max(start, lineStart);
    const intersectEnd = Math.min(end, lineEnd);

    if (intersectStart < intersectEnd) {
      let halignShift = 0;
      if (halign === 'CENTER') {
        halignShift = (textNode.width - textWidth) / 2;
      } else if (halign === 'RIGHT') {
        halignShift = textNode.width - textWidth;
      }

      let xStartOffset = 0;
      if (intersectStart > lineStart) {
        const preClone = textNode.clone();
        preClone.visible = false;
        preClone.deleteCharacters(intersectStart, fullText.length);
        preClone.deleteCharacters(0, lineStart);
        
        preClone.textAutoResize = 'WIDTH_AND_HEIGHT';
        if (preClone.characters.length === 0) { preClone.characters = ' '; }
        
        try {
          parent.appendChild(preClone);
          xStartOffset = preClone.width;
        } finally {
          preClone.remove();
        }
      }

      let xSelectionWidth = 0;
      const selClone = textNode.clone();
      selClone.visible = false;
      selClone.deleteCharacters(intersectEnd, fullText.length);
      selClone.deleteCharacters(0, intersectStart);

      if (selClone.characters.endsWith('\n')) {
        selClone.deleteCharacters(selClone.characters.length - 1, selClone.characters.length);
      }

      selClone.textAutoResize = 'WIDTH_AND_HEIGHT';
      if (selClone.characters.length === 0) { selClone.characters = ' '; }

      try {
        parent.appendChild(selClone);
        xSelectionWidth = selClone.width;
      } finally {
        selClone.remove();
      }

      if (xSelectionWidth > 0) {
        lineBoxes.push({
          x: textNode.x + halignShift + xStartOffset,
          y: textNode.y + currentY,
          width: xSelectionWidth,
          height: h,
          lineHeight: h
        });
      }
    }

    currentY += h;
    if (lineEnd < fullText.length && fullText[lineEnd - 1] === '\n') {
      const paragraphSpacing = ((textNode.paragraphSpacing as unknown) !== figma.mixed) ? (textNode.paragraphSpacing as number) : 0;
      currentY += paragraphSpacing;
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
