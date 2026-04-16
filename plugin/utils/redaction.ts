import { RedactionPreset, RedactionStyle } from './presets';
import { createOrganicMarker } from './organic';

// --- Perf instrumentation ---
let _mcrwCalls = 0;
let _mcrwTime = 0;
export function resetPerfCounters() { _mcrwCalls = 0; _mcrwTime = 0; }
export function getPerfSummary() { return { measureCleanRangeWidth: { calls: _mcrwCalls, ms: +_mcrwTime.toFixed(1) } }; }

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

export interface TextFragment {
  start: number;
  end: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ApplyRedactionOptions {
  /** Expand organic-shape coverage horizontally to compensate for brush stroke asymmetry.
   *  Non-true redaction only — in true-redaction paths the union/replacement guarantees coverage. */
  extendCoverage?: boolean;
}

export function applyRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  textRange?: { start: number; end: number },
  opts?: ApplyRedactionOptions
): SceneNode[] {
  const start = textRange ? textRange.start : 0;
  const end = textRange ? textRange.end : textNode.characters.length;

  return applyPartialRedaction(textNode, preset, start, end, opts);
}

function applyPartialRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  start: number,
  end: number,
  opts?: ApplyRedactionOptions
): SceneNode[] {
  const { style, placement } = preset;
  const boxes = getTextRangeBoundingBoxes(textNode, start, end);
  
  if (!boxes || boxes.length === 0) {
    return [];
  }

  const parent = textNode.parent;
  if (!parent) return [];

  const nodeIndex = parent.children.indexOf(textNode);
  if (nodeIndex === -1) return [];

  const rects: SceneNode[] = [];
  const { padding } = style;

  for (const bbox of boxes) {
    const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
    const clampedHeight = Math.max(0.01, bbox.height + padding.top + padding.bottom);

    if (preset.shapeType === 'organic') {
      // Organic brushes have asymmetric coverage (angled variant's top-right is wider
      // than bottom-right). Extend +1px left, +1px right (+2px right when angled) to
      // guarantee full coverage in non-true redaction. True redaction paths skip this
      // since union/fragment replacement guarantees coverage structurally.
      const extendLeft = opts && opts.extendCoverage ? 1 : 0;
      const extendRight = opts && opts.extendCoverage ? (preset.brushAngled ? 2 : 1) : 0;

      const marker = createOrganicMarker(
        {
          x: bbox.x - padding.left - extendLeft,
          y: bbox.y - padding.top,
          width: clampedWidth + extendLeft + extendRight,
          height: clampedHeight
        },
        style,
        preset.brushStyle,
        preset.brushAngled
      );
      rects.push(marker);
    } else if (style.randomness && style.randomness > 0) {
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
        vector.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: style.strokeOpacity !== undefined ? style.strokeOpacity : 1 }];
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
        rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: style.strokeOpacity !== undefined ? style.strokeOpacity : 1 }];
        rect.strokeWeight = style.strokeWeight;
        rect.strokeAlign = style.strokeAlign || 'CENTER';
        if (style.strokeJoin) rect.strokeJoin = style.strokeJoin;
        if (style.strokeCap) rect.strokeCap = style.strokeCap;
        if (style.dashPattern) rect.dashPattern = style.dashPattern;
      }

      rects.push(rect);
    }
  }

  if (placement === 'under') {
    for (const r of rects) {
      parent.insertChild(nodeIndex, r);
    }
    const autoTextColor = style.textColor || { r: 1, g: 1, b: 1 };
    textNode.setRangeFills(start, end, [{
      type: 'SOLID',
      color: autoTextColor,
      opacity: style.textOpacity || 1
    }]);
  } else {
    for (const r of rects) {
      parent.insertChild(nodeIndex + 1, r);
    }
  }

  return rects;
}

interface LineYBound {
  yTop: number;
  yBottom: number;
  lh: number;
}

function getLineStarts(textNode: TextNode): number[] {
  const _t0 = Date.now();
  const fullText = textNode.characters;
  if (!fullText || fullText.length === 0) return [0];

  const isAutoWidth = textNode.textAutoResize === 'WIDTH_AND_HEIGHT';

  const paragraphs: { start: number; end: number }[] = [];
  let pStart = 0;
  for (let i = 0; i < fullText.length; i++) {
    if (fullText[i] === '\n') {
      paragraphs.push({ start: pStart, end: i });
      pStart = i + 1;
    }
  }
  paragraphs.push({ start: pStart, end: fullText.length });

  let lineStarts: number[] = [];

  for (const para of paragraphs) {
    if (para.start >= para.end && para.end >= fullText.length) continue;

    if (lineStarts.length === 0 || para.start > lineStarts[lineStarts.length - 1]) {
      lineStarts.push(para.start);
    }

    if (para.start >= para.end) continue;

    let spaces: number[] = [];
    for (let i = 0; i < para.end - para.start; i++) {
      if (fullText[para.start + i].match(/[\s\-]/)) spaces.push(para.start + i + 1);
    }
    if (spaces.length === 0 || spaces[spaces.length - 1] !== para.end) {
      spaces.push(para.end);
    }

    let breakPoints: number[] = [];
    let lastB = para.start;
    for (const b of spaces) {
      if (b - lastB > 15) {
        for (let j = lastB + 1; j < b; j++) breakPoints.push(j);
      }
      breakPoints.push(b);
      lastB = b;
    }

    // Measure paragraph single-line height (max font line-height).
    // Used as floor for baseHeight on first iteration — prevents false-positive
    // wrap detection when mixed fonts cause height jumps within a single line.
    let paraSingleLineH = 0;
    {
      const slClone = textNode.clone();
      try {
        slClone.visible = false;
        figma.currentPage.appendChild(slClone);
        if (para.end < fullText.length) slClone.deleteCharacters(para.end, fullText.length);
        if (para.start > 0) slClone.deleteCharacters(0, para.start);
        if (slClone.characters.endsWith('\n')) {
          slClone.deleteCharacters(slClone.characters.length - 1, slClone.characters.length);
        }
        if (slClone.characters.length === 0) slClone.characters = ' ';
        slClone.textAutoResize = 'WIDTH_AND_HEIGHT';
        paraSingleLineH = slClone.height;
      } catch(e) {} finally { if (!slClone.removed) slClone.remove(); }
    }

    let currentLineStart = para.start;
    while (currentLineStart < para.end) {
      let startBpi = breakPoints.findIndex(b => b > currentLineStart);
      if (startBpi === -1) break;

      let low = startBpi;
      let high = breakPoints.length - 1;
      let jumpBpi = -1;

      const getH = (idx: number) => {
        const clone = textNode.clone();
        try {
          clone.visible = false;
          figma.currentPage.appendChild(clone);
          clone.x = textNode.absoluteTransform[0][2];
          clone.y = textNode.absoluteTransform[1][2];
          if (idx < fullText.length) {
            clone.deleteCharacters(idx, fullText.length);
          }
          clone.textAutoResize = isAutoWidth ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
          if (!isAutoWidth) clone.resize(textNode.width, clone.height);
          const h = clone.height;
          clone.remove();
          return h;
        } catch (e) {
          if (clone && !clone.removed) clone.remove();
          return 0;
        }
      };

      const rawBase = getH(breakPoints[startBpi]);
      const isFirstIter = (currentLineStart === para.start);
      const baseHeight = isFirstIter ? Math.max(rawBase, paraSingleLineH) : rawBase;

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const h = getH(breakPoints[mid]);
        if (h > baseHeight + 0.5) {
          jumpBpi = mid;
          high = mid - 1;
        } else {
          low = mid + 1;
        }
      }

      if (jumpBpi !== -1) {
        currentLineStart = breakPoints[jumpBpi - 1];
        if (currentLineStart > lineStarts[lineStarts.length - 1]) {
          lineStarts.push(currentLineStart);
        } else {
          break;
        }
      } else {
        break;
      }
    }
  }

  if (lineStarts.length === 0 || lineStarts[lineStarts.length - 1] < fullText.length) {
    lineStarts.push(fullText.length);
  }

  console.log(`[perf] getLineStarts: ${(Date.now() - _t0).toFixed(1)}ms (${lineStarts.length - 1} lines)`);
  return lineStarts;
}

function getLineYBounds(
  textNode: TextNode,
  lineStarts: number[]
): { bounds: LineYBound[]; verticalShift: number } {
  const _t0 = Date.now();
  const fullText = textNode.characters;
  const isAutoWidth = textNode.textAutoResize === 'WIDTH_AND_HEIGHT';

  let verifiedH: number[] = [0];
  let previousH = 0;
  for (let l = 1; l < lineStarts.length; l++) {
    const lineEnd = lineStarts[l];
    const clone = textNode.clone();
    clone.visible = false;
    let h = previousH;
    try {
      figma.currentPage.appendChild(clone);
      clone.x = textNode.absoluteTransform[0][2];
      clone.y = textNode.absoluteTransform[1][2];
      if (lineEnd < fullText.length) clone.deleteCharacters(lineEnd, fullText.length);
      if (clone.characters.endsWith('\n')) {
        clone.deleteCharacters(clone.characters.length - 1, clone.characters.length);
      }
      clone.textAutoResize = isAutoWidth ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
      if (!isAutoWidth) clone.resize(textNode.width, clone.height);
      h = clone.height;
    } catch(e) {} finally { clone.remove(); }
    verifiedH.push(h);
    previousH = h;
  }

  const bounds: LineYBound[] = [];
  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];
    if (lineStart >= lineEnd) continue;

    const h = verifiedH[l + 1];
    const lineClone = textNode.clone();
    lineClone.visible = false;
    let lh = 0;
    try {
      figma.currentPage.appendChild(lineClone);
      lineClone.x = textNode.absoluteTransform[0][2];
      lineClone.y = textNode.absoluteTransform[1][2];
      if (lineEnd < fullText.length) lineClone.deleteCharacters(lineEnd, fullText.length);
      if (lineStart > 0) lineClone.deleteCharacters(0, lineStart);
      if (lineClone.characters.endsWith('\n')) {
        lineClone.deleteCharacters(lineClone.characters.length - 1, lineClone.characters.length);
      }
      lineClone.textAutoResize = isAutoWidth ? 'WIDTH_AND_HEIGHT' : 'HEIGHT';
      if (!isAutoWidth) lineClone.resize(textNode.width, lineClone.height);
      if (lineClone.characters.length === 0) lineClone.characters = ' ';
      lh = lineClone.height;
    } catch(e) {} finally { lineClone.remove(); }

    bounds.push({ yTop: h - lh, yBottom: h, lh });
  }

  const totalTextLayoutHeight = bounds.length > 0 ? bounds[bounds.length - 1].yBottom : 0;
  let verticalShift = 0;
  if (textNode.textAutoResize === 'NONE' || textNode.textAutoResize === 'WIDTH_AND_HEIGHT') {
    const valign = textNode.textAlignVertical;
    if (valign === 'CENTER') {
      verticalShift = (textNode.height - totalTextLayoutHeight) / 2;
    } else if (valign === 'BOTTOM') {
      verticalShift = textNode.height - totalTextLayoutHeight;
    }
  }

  console.log(`[perf] getLineYBounds: ${(Date.now() - _t0).toFixed(1)}ms (${lineStarts.length - 1} lines)`);
  return { bounds, verticalShift };
}

function measureCleanRangeWidth(
  textNode: TextNode,
  rangeStart: number,
  rangeEnd: number
): number {
  const _t0 = Date.now();
  const fullText = textNode.characters;
  const clone = textNode.clone();
  let width = 0;
  try {
    clone.visible = false;
    figma.currentPage.appendChild(clone);
    clone.x = textNode.absoluteTransform[0][2];
    clone.y = textNode.absoluteTransform[1][2];

    if (rangeEnd < fullText.length) clone.deleteCharacters(rangeEnd, fullText.length);
    if (rangeStart > 0) clone.deleteCharacters(0, rangeStart);

    let len = clone.characters.length;
    while (len > 0 && clone.characters[len - 1].match(/[\s\-]/)) len--;
    if (len < clone.characters.length) clone.deleteCharacters(len, clone.characters.length);

    clone.textAutoResize = 'NONE';
    clone.resize(10000, clone.height);
    clone.textAutoResize = 'WIDTH_AND_HEIGHT';
    if (clone.characters.length === 0) clone.characters = ' ';

    try {
      const vector = figma.flatten([clone]);
      width = vector.width;
      vector.remove();
    } catch(e) { width = clone.width; }
  } catch(e) {} finally { if (!clone.removed) clone.remove(); }
  _mcrwCalls++; _mcrwTime += Date.now() - _t0;
  return width;
}

export function getTextRangeBoundingBoxes(
  textNode: TextNode,
  start: number,
  end: number
): BoundingBox[] {
  const _t0 = Date.now();
  resetPerfCounters();
  const fullText = textNode.characters;
  if (start >= end || !fullText || fullText.length === 0) return [];

  const parent = textNode.parent;
  if (!parent) return [];

  const lineStarts = getLineStarts(textNode);
  const { bounds: lineYBounds, verticalShift } = getLineYBounds(textNode, lineStarts);

  // Assemble rendering blocks efficiently
  const lineBoxes: BoundingBox[] = [];
  const halign = textNode.textAlignHorizontal;

  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];
    const isLastLineOfParagraph = (l === lineStarts.length - 2) || (fullText[lineEnd - 1] === '\n');

    if (lineStart >= lineEnd) continue;

    const intersectStart = Math.max(start, lineStart);
    const intersectEnd = Math.min(end, lineEnd);

    if (intersectStart < intersectEnd) {
      let lineWidth = 0;
      let xStartOffset = 0;
      let xSelectionWidth = 0;
      let cleanLen = 0;

      const lineClone = textNode.clone();
      try {
        lineClone.visible = false;
        figma.currentPage.appendChild(lineClone);
        lineClone.x = textNode.absoluteTransform[0][2];
        lineClone.y = textNode.absoluteTransform[1][2];

        if (lineEnd < fullText.length) lineClone.deleteCharacters(lineEnd, fullText.length);
        if (lineStart > 0) lineClone.deleteCharacters(0, lineStart);

        cleanLen = lineClone.characters.length;
        while (cleanLen > 0 && lineClone.characters[cleanLen - 1].match(/[\s\-]/)) cleanLen--;
        if (cleanLen < lineClone.characters.length) lineClone.deleteCharacters(cleanLen, lineClone.characters.length);

        lineClone.textAutoResize = 'NONE';
        lineClone.resize(10000, lineClone.height);
        lineClone.textAutoResize = 'WIDTH_AND_HEIGHT';
        if (lineClone.characters.length === 0) lineClone.characters = ' '; 

        try {
          const vectorLine = figma.flatten([lineClone]);
          lineWidth = vectorLine.width;
          vectorLine.remove();
        } catch(e) { lineWidth = lineClone.width; }
      } catch(e) {} finally { if (!lineClone.removed) lineClone.remove(); }

      let halignShift = 0;
      if (halign === 'CENTER') halignShift = (textNode.width - lineWidth) / 2;
      else if (halign === 'RIGHT') halignShift = textNode.width - lineWidth;

      if (intersectStart > lineStart) {
        const postClone = textNode.clone();
        try {
          postClone.visible = false;
          figma.currentPage.appendChild(postClone);
          postClone.x = textNode.absoluteTransform[0][2];
          postClone.y = textNode.absoluteTransform[1][2];

          postClone.deleteCharacters(lineEnd, fullText.length);
          postClone.deleteCharacters(0, intersectStart);

          let pLen = postClone.characters.length;
          while (pLen > 0 && postClone.characters[pLen - 1].match(/[\s\-]/)) pLen--;
          if (pLen < postClone.characters.length) postClone.deleteCharacters(pLen, postClone.characters.length);

          postClone.textAutoResize = 'NONE';
          postClone.resize(10000, postClone.height);
          postClone.textAutoResize = 'WIDTH_AND_HEIGHT';
          if (postClone.characters.length === 0) postClone.characters = ' ';
          
          let postWidth = 0;
          try {
             const postVector = figma.flatten([postClone]);
             postWidth = postVector.width;
             postVector.remove();
          } catch(e) { postWidth = postClone.width; }

          xStartOffset = Math.max(0, lineWidth - postWidth);
        } finally { if (!postClone.removed) postClone.remove(); }
      }

      if (intersectStart === lineStart && intersectEnd === lineEnd && cleanLen >= 0) {
        xSelectionWidth = lineWidth; 
      } else {
        const selClone = textNode.clone();
        try {
          selClone.visible = false;
          figma.currentPage.appendChild(selClone);
          selClone.x = textNode.absoluteTransform[0][2];
          selClone.y = textNode.absoluteTransform[1][2];

          selClone.deleteCharacters(intersectEnd, fullText.length);
          selClone.deleteCharacters(0, intersectStart);

          let sLen = selClone.characters.length;
          while (sLen > 0 && selClone.characters[sLen - 1].match(/[\s\-]/)) sLen--;
          if (sLen < selClone.characters.length) selClone.deleteCharacters(sLen, selClone.characters.length);

          selClone.textAutoResize = 'NONE';
          selClone.resize(10000, selClone.height);
          selClone.textAutoResize = 'WIDTH_AND_HEIGHT';
          if (selClone.characters.length === 0) selClone.characters = ' ';

          try {
             const selVector = figma.flatten([selClone]);
             xSelectionWidth = selVector.width;
             selVector.remove();
          } catch(e) { xSelectionWidth = selClone.width; }
        } finally { if (!selClone.removed) selClone.remove(); }
      }

      // Precise Typographic Justification Space-Slack Distribution
      if (halign === 'JUSTIFIED' && !isLastLineOfParagraph) {
         if (xSelectionWidth > 0 && cleanLen > 0) {
            const slack = textNode.width - lineWidth;
            if (slack > 0) {
               const fullLineText = fullText.substring(lineStart, lineEnd).replace(/[ \u00A0]+$/, '');
               const preText = fullText.substring(lineStart, intersectStart);
               const selText = fullText.substring(intersectStart, intersectEnd).replace(/[ \u00A0]+$/, '');

               const spacesTotal = (fullLineText.match(/[ \u00A0]/g) || []).length;
               if (spacesTotal > 0) {
                  const spaceSlack = slack / spacesTotal;
                  const spacesPre = (preText.match(/[ \u00A0]/g) || []).length;
                  const spacesSel = (selText.match(/[ \u00A0]/g) || []).length;

                  xStartOffset += (spacesPre * spaceSlack);
                  xSelectionWidth += (spacesSel * spaceSlack);
               }
               lineWidth = textNode.width;
               halignShift = 0;
            }
         }
      }

      if (xSelectionWidth > 0) {
        const bounds = lineYBounds[l];
        lineBoxes.push({
          x: textNode.x + halignShift + xStartOffset,
          y: textNode.y + verticalShift + bounds.yTop,
          width: xSelectionWidth,
          height: bounds.lh,
          lineHeight: bounds.lh
        });
      }
    }
  }

  const _perf = getPerfSummary();
  console.log(`[perf] getTextRangeBoundingBoxes: ${(Date.now() - _t0).toFixed(1)}ms | measureCleanRangeWidth: ${_perf.measureCleanRangeWidth.calls} calls, ${_perf.measureCleanRangeWidth.ms}ms`);
  return lineBoxes;
}

export function getPartialRedactionLayout(
  textNode: TextNode,
  start: number,
  end: number
): { redactionBoxes: BoundingBox[]; survivingFragments: TextFragment[] } {
  const _t0 = Date.now();
  resetPerfCounters();
  const empty = { redactionBoxes: [] as BoundingBox[], survivingFragments: [] as TextFragment[] };
  const fullText = textNode.characters;
  if (start >= end || !fullText || fullText.length === 0) return empty;
  if (!textNode.parent) return empty;

  const lineStarts = getLineStarts(textNode);
  const { bounds: lineYBounds, verticalShift } = getLineYBounds(textNode, lineStarts);
  const halign = textNode.textAlignHorizontal;

  const redactionBoxes: BoundingBox[] = [];
  const survivingFragments: TextFragment[] = [];

  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];
    if (lineStart >= lineEnd) continue;
    if (l >= lineYBounds.length) continue;

    const bounds = lineYBounds[l];
    const isLastLineOfParagraph = (l === lineStarts.length - 2) || (fullText[lineEnd - 1] === '\n');
    const lineWidth = measureCleanRangeWidth(textNode, lineStart, lineEnd);

    let halignShift = 0;
    if (halign === 'CENTER') halignShift = (textNode.width - lineWidth) / 2;
    else if (halign === 'RIGHT') halignShift = textNode.width - lineWidth;

    const intersectStart = Math.max(start, lineStart);
    const intersectEnd = Math.min(end, lineEnd);

    if (intersectStart >= intersectEnd) {
      // Entire line is surviving
      survivingFragments.push({
        start: lineStart,
        end: lineEnd,
        x: textNode.x + halignShift,
        y: textNode.y + verticalShift + bounds.yTop,
        width: lineWidth,
        height: bounds.lh,
      });
      continue;
    }

    // Line overlaps with selection — compute offsets
    let xStartOffset = 0;
    let xSelectionWidth = 0;
    let effectiveLineWidth = lineWidth;
    let effectiveHalignShift = halignShift;

    if (intersectStart > lineStart) {
      const postWidth = measureCleanRangeWidth(textNode, intersectStart, lineEnd);
      xStartOffset = Math.max(0, lineWidth - postWidth);
    }

    if (intersectStart === lineStart && intersectEnd === lineEnd) {
      xSelectionWidth = lineWidth;
    } else {
      xSelectionWidth = measureCleanRangeWidth(textNode, intersectStart, intersectEnd);
    }

    // Justification handling
    if (halign === 'JUSTIFIED' && !isLastLineOfParagraph && xSelectionWidth > 0) {
      const slack = textNode.width - lineWidth;
      if (slack > 0) {
        const fullLineText = fullText.substring(lineStart, lineEnd).replace(/[ \u00A0]+$/, '');
        const spacesTotal = (fullLineText.match(/[ \u00A0]/g) || []).length;
        if (spacesTotal > 0) {
          const spaceSlack = slack / spacesTotal;
          const preText = fullText.substring(lineStart, intersectStart);
          const selText = fullText.substring(intersectStart, intersectEnd).replace(/[ \u00A0]+$/, '');
          const spacesPre = (preText.match(/[ \u00A0]/g) || []).length;
          const spacesSel = (selText.match(/[ \u00A0]/g) || []).length;
          xStartOffset += spacesPre * spaceSlack;
          xSelectionWidth += spacesSel * spaceSlack;
          effectiveLineWidth = textNode.width;
          effectiveHalignShift = 0;
        }
      }
    }

    // Redaction box
    if (xSelectionWidth > 0) {
      redactionBoxes.push({
        x: textNode.x + effectiveHalignShift + xStartOffset,
        y: textNode.y + verticalShift + bounds.yTop,
        width: xSelectionWidth,
        height: bounds.lh,
        lineHeight: bounds.lh,
      });
    }

    // Surviving fragment before selection on this line
    if (intersectStart > lineStart && xStartOffset > 0) {
      survivingFragments.push({
        start: lineStart,
        end: intersectStart,
        x: textNode.x + effectiveHalignShift,
        y: textNode.y + verticalShift + bounds.yTop,
        width: xStartOffset,
        height: bounds.lh,
      });
    }

    // Surviving fragment after selection on this line.
    // Compute x from the right side to avoid trim-mismatch when selection
    // ends on whitespace (xSelectionWidth trims trailing ws, causing drift).
    if (intersectEnd < lineEnd) {
      const postFragWidth = measureCleanRangeWidth(textNode, intersectEnd, lineEnd);
      if (postFragWidth > 0) {
        const postX = textNode.x + effectiveHalignShift + (effectiveLineWidth - postFragWidth);
        survivingFragments.push({
          start: intersectEnd,
          end: lineEnd,
          x: postX,
          y: textNode.y + verticalShift + bounds.yTop,
          width: postFragWidth,
          height: bounds.lh,
        });
      }
    }
  }

  const _perf = getPerfSummary();
  console.log(`[perf] getPartialRedactionLayout: ${(Date.now() - _t0).toFixed(1)}ms | measureCleanRangeWidth: ${_perf.measureCleanRangeWidth.calls} calls, ${_perf.measureCleanRangeWidth.ms}ms`);
  return { redactionBoxes, survivingFragments };
}

export function getMultiPartialRedactionLayout(
  textNode: TextNode,
  ranges: Array<{ start: number; end: number }>
): { redactionBoxes: BoundingBox[]; survivingFragments: TextFragment[] } {
  const _t0 = Date.now();
  resetPerfCounters();
  const empty = { redactionBoxes: [] as BoundingBox[], survivingFragments: [] as TextFragment[] };
  const fullText = textNode.characters;
  if (!fullText || fullText.length === 0) return empty;
  if (!textNode.parent) return empty;

  const sorted = ranges
    .filter((r) => r.start < r.end)
    .map((r) => ({ start: Math.max(0, r.start), end: Math.min(fullText.length, r.end) }))
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ start: r.start, end: r.end });
  }
  if (merged.length === 0) return empty;

  const lineStarts = getLineStarts(textNode);
  const { bounds: lineYBounds, verticalShift } = getLineYBounds(textNode, lineStarts);
  const halign = textNode.textAlignHorizontal;

  const redactionBoxes: BoundingBox[] = [];
  const survivingFragments: TextFragment[] = [];

  for (let l = 0; l < lineStarts.length - 1; l++) {
    const lineStart = lineStarts[l];
    const lineEnd = lineStarts[l + 1];
    if (lineStart >= lineEnd) continue;
    if (l >= lineYBounds.length) continue;

    const bounds = lineYBounds[l];
    const isLastLineOfParagraph = (l === lineStarts.length - 2) || (fullText[lineEnd - 1] === '\n');
    const lineWidth = measureCleanRangeWidth(textNode, lineStart, lineEnd);

    let halignShift = 0;
    if (halign === 'CENTER') halignShift = (textNode.width - lineWidth) / 2;
    else if (halign === 'RIGHT') halignShift = textNode.width - lineWidth;

    const lineRanges = merged
      .map((r) => ({ start: Math.max(r.start, lineStart), end: Math.min(r.end, lineEnd) }))
      .filter((r) => r.start < r.end);

    let effectiveLineWidth = lineWidth;
    let effectiveHalignShift = halignShift;
    let spaceSlack = 0;
    if (halign === 'JUSTIFIED' && !isLastLineOfParagraph && lineRanges.length > 0) {
      const slack = textNode.width - lineWidth;
      if (slack > 0) {
        const fullLineText = fullText.substring(lineStart, lineEnd).replace(/[ \u00A0]+$/, '');
        const spacesTotal = (fullLineText.match(/[ \u00A0]/g) || []).length;
        if (spacesTotal > 0) {
          spaceSlack = slack / spacesTotal;
          effectiveLineWidth = textNode.width;
          effectiveHalignShift = 0;
        }
      }
    }

    const xAt = (pos: number): number => {
      if (pos <= lineStart) return 0;
      if (pos >= lineEnd) return effectiveLineWidth;
      const postWidth = measureCleanRangeWidth(textNode, pos, lineEnd);
      let x = Math.max(0, lineWidth - postWidth);
      if (spaceSlack > 0) {
        const preText = fullText.substring(lineStart, pos);
        const spacesPre = (preText.match(/[ \u00A0]/g) || []).length;
        x += spacesPre * spaceSlack;
      }
      return x;
    };

    const y = textNode.y + verticalShift + bounds.yTop;
    const baseX = textNode.x + effectiveHalignShift;

    if (lineRanges.length === 0) {
      survivingFragments.push({
        start: lineStart,
        end: lineEnd,
        x: textNode.x + halignShift,
        y,
        width: lineWidth,
        height: bounds.lh,
      });
      continue;
    }

    let cursor = lineStart;
    for (const r of lineRanges) {
      if (r.start > cursor) {
        const x1 = xAt(cursor);
        const x2 = xAt(r.start);
        const w = x2 - x1;
        if (w > 0) {
          survivingFragments.push({
            start: cursor,
            end: r.start,
            x: baseX + x1,
            y,
            width: w,
            height: bounds.lh,
          });
        }
      }
      const rx1 = xAt(r.start);
      const rx2 = xAt(r.end);
      const rw = rx2 - rx1;
      if (rw > 0) {
        redactionBoxes.push({
          x: baseX + rx1,
          y,
          width: rw,
          height: bounds.lh,
          lineHeight: bounds.lh,
        });
      }
      cursor = r.end;
    }
    if (cursor < lineEnd) {
      const x1 = xAt(cursor);
      const x2 = xAt(lineEnd);
      const w = x2 - x1;
      if (w > 0) {
        survivingFragments.push({
          start: cursor,
          end: lineEnd,
          x: baseX + x1,
          y,
          width: w,
          height: bounds.lh,
        });
      }
    }
  }

  const _perf = getPerfSummary();
  console.log(`[perf] getMultiPartialRedactionLayout: ${(Date.now() - _t0).toFixed(1)}ms | measureCleanRangeWidth: ${_perf.measureCleanRangeWidth.calls} calls, ${_perf.measureCleanRangeWidth.ms}ms`);
  return { redactionBoxes, survivingFragments };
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
