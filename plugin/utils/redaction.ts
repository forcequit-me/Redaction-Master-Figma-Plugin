import { RedactionPreset, RedactionStyle } from './presets';

export interface TextRange {
  node: TextNode;
  start: number;
  end: number;
}

export function applyRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  textRange?: { start: number; end: number }
): void {
  const { textMode, style } = preset;

  if (textRange) {
    applyPartialRedaction(textNode, preset, textRange);
  } else {
    switch (textMode) {
      case 'hidden':
        applyHiddenMode(textNode, style);
        break;
      case 'visible':
        applyVisibleMode(textNode, style);
        break;
      case 'negative':
        applyNegativeMode(textNode, style);
        break;
      case 'outline':
        applyOutlineMode(textNode, style);
        break;
    }
  }
}

function applyPartialRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  textRange: { start: number; end: number }
): void {
  const { style, textMode } = preset;
  const bbox = getTextRangeBoundingBox(textNode, textRange.start, textRange.end);
  
  if (!bbox) {
    applyHiddenMode(textNode, style);
    return;
  }
  
  const rect = figma.createRectangle();
  const { padding } = style;
  
  // Get font size and line height for vertical centering
  let fontSize = 12; // Default
  let lineHeight = 14; // Default
  
  // Try to use node-level metrics first for consistency across the whole node
  if (textNode.fontSize !== figma.mixed) {
      fontSize = textNode.fontSize;
  }
  
  // Improved calculation: Use textNode.height as authoritative source for single lines
  // This avoids "Auto" line height estimation errors (1.2x) that cause descender clipping
  // 'WIDTH_AND_HEIGHT' means it grows with text (no wrapping), so checks for newlines to ensure single line
  if (textNode.textAutoResize === 'WIDTH_AND_HEIGHT' && !textNode.characters.includes('\n')) {
      lineHeight = textNode.height;
  } 
  else if (textNode.lineHeight !== figma.mixed) {
      const lh = textNode.lineHeight;
       if (lh.unit === 'PIXELS') {
         lineHeight = lh.value;
       } else if (lh.unit === 'PERCENT') {
         lineHeight = fontSize * (lh.value / 100);
       } else {
         // Auto
         lineHeight = fontSize * 1.2;
       }
  } else {
      // Fallback to segment lookup if mixed
      const startCharIndex = textRange.start;
      const segments = textNode.getStyledTextSegments(['fontSize', 'lineHeight'], startCharIndex, startCharIndex + 1);
      
      if (segments.length > 0) {
        const s = segments[0];
        if (typeof s.fontSize === 'number') {
          fontSize = s.fontSize;
        }
        
        if (s.lineHeight && typeof s.lineHeight === 'object' && s.lineHeight.unit !== 'AUTO') {
           if (s.lineHeight.unit === 'PIXELS') {
             lineHeight = s.lineHeight.value;
           } else if (s.lineHeight.unit === 'PERCENT') {
             lineHeight = fontSize * (s.lineHeight.value / 100);
           }
        } else {
           // Auto line height is roughly 1.2 * fontSize
           lineHeight = fontSize * 1.2;
        }
      }
  }

  // Calculate dimensions and position
  // Calculate dimensions and position
  // Use the larger of the layout height (bbox.height) or the visual/calculated line height (lineHeight)
  // This ensures that if the layout is tight (e.g. 100% LH), we still have room for descenders via the visual height (1.2x).
  const contentHeight = Math.max(bbox.height, lineHeight);
  
  const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
  const clampedHeight = Math.max(0.01, contentHeight + padding.top + padding.bottom);

  rect.resize(clampedWidth, clampedHeight);
  rect.x = bbox.x - padding.left;
  
  // Center alignment: correct for the difference between the potentially larger contentHeight and the actual layout bbox
  const verticalCorrection = (contentHeight - bbox.height) / 2;
  rect.y = bbox.y - padding.top - verticalCorrection;
  
  rect.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
  rect.cornerRadius = style.cornerRadius;
  
  if (style.rotationVariance) {
    const rotation = (Math.random() - 0.5) * 2 * style.rotationVariance;
    rect.rotation = rotation;
  }
  
  if (style.heightVariance) {
    const heightVariation = (Math.random() - 0.5) * 2 * style.heightVariance;
    const newHeight = rect.height + heightVariation;
    rect.resize(rect.width, newHeight);
  }
  
  if (style.effects) {
    rect.effects = style.effects;
  }
  
  if (style.strokeWeight && style.strokeColor) {
    rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
    rect.strokeWeight = style.strokeWeight;
    rect.strokeAlign = style.strokeAlign || 'CENTER';
    if (style.strokeJoin) rect.strokeJoin = style.strokeJoin;
    if (style.strokeCap) rect.strokeCap = style.strokeCap;
    if (style.dashPattern) rect.dashPattern = style.dashPattern;
  }
  
  const parent = textNode.parent;
  if (parent) {
    const index = parent.children.indexOf(textNode);
    if (index !== -1) {
      if (textMode === 'negative') {
        // For negative mode, place behind text (at current index)
        parent.insertChild(index, rect);
        
        // And change text color to white (or specified textColor)
        if (style.textColor) {
          textNode.setRangeFills(textRange.start, textRange.end, [{
            type: 'SOLID',
            color: style.textColor,
            opacity: style.textOpacity || 1
          }]);
        }
      } else {
        // For hidden/visible mode, place in front (index + 1)
        parent.insertChild(index + 1, rect);
      }
    } else {
      parent.appendChild(rect);
    }
  }
}

function getTextRangeBoundingBox(
  textNode: TextNode,
  start: number,
  end: number
): { x: number; y: number; width: number; height: number } | null {
  const selectedText = textNode.characters.substring(start, end);

  if (selectedText.length === 0) {
    return null;
  }

  // Clone to effectively "simulate" layout for line breaking
  const tempNode = textNode.clone();
  tempNode.visible = false; // Hide it
  // Ensure it's in the tree to get proper measurement (required by some Figma APIs)
  const parent = textNode.parent;
  if(parent) {
      try {
        parent.appendChild(tempNode);
      } catch (err) {
        console.warn("Could not append temp node for measurement", err);
      }
  }

  // Measure node for width calculations (always Auto Width)
  const measureNode = textNode.clone();
  measureNode.visible = false;
  measureNode.textAutoResize = 'WIDTH_AND_HEIGHT'; // No wrapping, grows with text
  if(parent) {
      try {
        parent.appendChild(measureNode);
      } catch (err) { /* ignore */ }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  try {
    const fullText = textNode.characters;
    
    // 1. Initial State Check (Before Selection)
    // We need to know where the line started for the beginning of our selection
    
    // Backtrack to find line start index
    let lineStartIndex = 0;
    
    // We also need the current accumulated height at the start of the selection to set our baseline Y
    // Use substring(0, start) to establish state
    tempNode.characters = fullText.substring(0, start);
    let currentHeight = tempNode.height;
    
    if (start === 0 || tempNode.characters.length === 0) {
        if (start === 0 && fullText.length > 0) {
             // If we are at the very start, height is 0 (empty) -> first char will jump height
             // But actually we want the 'baseline' Y for line 0 to be 0.
             currentHeight = 0;
        } else {
             // start=0, empty string case
             currentHeight = 0;
        }
    }

    // Optimization: Find lineStartIndex by backtracking
    if (start > 0) {
        // Fallback: Scan backwards for \n or height jump
        // Height jump check is expensive, so check for \n first which is cheap and common for code
        const scanLimit = Math.max(0, start - 500); // Look back 500 chars
        const hAtStart = tempNode.height;
        
        // First, check if the character just BEFORE start is a newline.
        // If fullText[start-1] is \n, then 'start' is the first char of a new line.
        if (fullText[start - 1] === '\n') {
            lineStartIndex = start;
        } else {
             // Otherwise, scan back
             for (let i = start - 1; i >= scanLimit; i--) {
                const char = fullText[i];
                if (char === '\n') {
                    lineStartIndex = i + 1;
                    break;
                }
                
                // If not newline, check for soft wrap (height change)
                // This is O(N) layout ops, so heavier.
                // Optimally we'd do binary search but linear scan of last ~100 chars is ok.
                tempNode.characters = fullText.substring(0, i);
                if (tempNode.height < hAtStart - 0.1) {
                    // Height dropped. So i was the last char of prev line?
                    // if substring(0, i) (excludes i) is shorter height, then char i caused the wrap.
                    lineStartIndex = i;
                    break;
                }
            }
        }
    }

    // Double check: If lineStartIndex computation was skipped or defaulted to 0, 
    // and we are far into text, height check at 0 should confirm.
    
    // 2. Iterate through selection
    for (let i = start; i < end; i++) {
        const char = fullText[i];
        
        // Check for Explicit Newline
        if (char === '\n') {
            // Newline character itself has 0 width usually.
            // But we must register that the CURRENT line has ended.
            // The bounds of `\n`... usually we don't redact the newline character itself visually?
            // But if we do (e.g. block mode), we might want to cover to the end of the line?
            // For now, treat `\n` as invisible zero-width point.
            
            // However, critically, we must update the state for the NEXT char.
            // When we hit \n:
            // 1. End current line.
            // 2. `currentHeight` should update to the bottom of this line?
            // Actually `currentHeight` tracks the bottom of the active line.
            // The `\n` pushes us to the *next* line.
            
            // To properly track Y, we need to know the height of the text including this newline + next char?
            // Or just verify height of `substring(0, i+1)`.
            // Note: Figma often ignores trailing \n in height. `textNode.characters="A\n"` height == `"A"` height.
            // So we might not see height jump yet.
            
            // We force a line reset.
            lineStartIndex = i + 1; // Next char starts measurement from here
            
            // We need to update currentHeight for the next loop?
            // If height hasn't jumped yet, we rely on the next char loop to calculate proper Y top
            // But wait, Y calculation relies on `currentHeight` (Bottom) - LineHeight.
            // If we are at `\n`, we are at end of Line A.
            // Next loop (i+1) is Char B on Line B.
            // We want `currentHeight` to be Bottom of Line B.
            // So we MUST re-measure height at i+1.
            
            continue; 
        }

        // Check for Line Break (Soft Wrap) based on height
        const textUpToNext = fullText.substring(0, i + 1);
        tempNode.characters = textUpToNext;
        const newHeight = tempNode.height;
        
        if (newHeight > currentHeight + 0.1) {
             // Height increased. We wrapped!
             // BUT, if we just came from a `\n` (soft or hard reset logic above), `currentHeight` might be old.
             // If i was start of line (lineStartIndex == i), then yes, height MUST be 'newHeight'.
             
             if (lineStartIndex === i) {
                 // We expected a new line here anyway (e.g. first char of selection, or just after \n).
                 currentHeight = newHeight;
             } else {
                 // We detected a wrap we didn't expect via \n?
                 // That means SOFT WRAP.
                 lineStartIndex = i;
                 currentHeight = newHeight;
             }
        } else {
             // Height didn't increase.
             // If we are at start of selection and start==0, currentHeight might be 0.
             if (currentHeight === 0) currentHeight = newHeight;
        }
        
        
        // 3. Measure X Position
        // Text on this line before current char
        const textOnLineBefore = fullText.substring(lineStartIndex, i);
        // Text including current char
        const textOnLineInclusive = fullText.substring(lineStartIndex, i + 1);
        
        measureNode.characters = textOnLineBefore;
        const xStart = measureNode.width;
        
        measureNode.characters = textOnLineInclusive;
        const xEnd = measureNode.width;
        
        // 4. Measure Y Position
        // We assume `currentHeight` is the Y-Bottom of the current line.
        // We use `measureNode.height` (height of single line) to back-calculate Y-Top.
        const loopLineHeight = measureNode.height;
        const yBottom = currentHeight;
        const yTop = yBottom - loopLineHeight;
        
        // 5. Update Bounds
        // Only update if dimensions are sensible
        if (xEnd >= xStart) {
            if (minX > xStart) minX = xStart;
            if (maxX < xEnd) maxX = xEnd;
            if (minY > yTop) minY = yTop;
            if (maxY < yBottom) maxY = yBottom;
        }
    }

  } catch (error) {
    console.warn("Error calculating multiline bbox", error);
  } finally {
    tempNode.remove();
    measureNode.remove();
  }
  
  if (minX === Infinity) return null;

  return {
    x: textNode.x + minX,
    y: textNode.y + minY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function applyHiddenMode(textNode: TextNode, style: RedactionStyle): void {
  const rect = createRedactionRect(textNode, style);
  const parent = textNode.parent;
  if (parent) {
    const index = parent.children.indexOf(textNode);
    if (index !== -1) {
      parent.insertChild(index + 1, rect);
    } else {
      parent.appendChild(rect);
    }
  }
}

function applyVisibleMode(textNode: TextNode, style: RedactionStyle): void {
  const rect = createRedactionRect(textNode, style);
  const parent = textNode.parent;
  
  if (parent) {
    const textIndex = parent.children.indexOf(textNode);
    if (textIndex !== -1) {
      parent.insertChild(textIndex, rect);
    } else {
      parent.appendChild(rect);
    }
  }
}

function applyNegativeMode(textNode: TextNode, style: RedactionStyle): void {
  const rect = createRedactionRect(textNode, style);
  const parent = textNode.parent;
  
  if (parent) {
    const textIndex = parent.children.indexOf(textNode);
    if (textIndex !== -1) {
      parent.insertChild(textIndex, rect);
    } else {
      parent.appendChild(rect);
    }
    
    if (style.textColor) {
      textNode.fills = [{ type: 'SOLID', color: style.textColor, opacity: style.textOpacity || 1 }];
    }
  }
}

function applyOutlineMode(textNode: TextNode, style: RedactionStyle): void {
  textNode.textDecoration = figma.mixed;
}

function createRedactionRect(textNode: TextNode, style: RedactionStyle): SceneNode {
  const { x, y, width, height } = textNode;
  const { padding } = style;
  
  const clampedWidth = Math.max(0.01, width + padding.left + padding.right);
  const clampedHeight = Math.max(0.01, height + padding.top + padding.bottom);
  
  // If randomness is significant, we create an irregular polygon via Vector
  if (style.randomness && style.randomness > 0) {
    const vector = figma.createVector();
    
    // Base coordinates relative to 0,0 (we will set x,y later)
    // Actually for Vector paths it is cleaner to build path data then set x,y.
    // But SVG path data is just string.
    
    // Let's define the 4 corners of the box
    const variance = (val: number) => (Math.random() - 0.5) * val * (style.randomness! / 100);
    const maxJitter = Math.min(clampedWidth, clampedHeight) * 0.1; // Max jitter 10% of size or based on randomness
    
    // Corner points
    const p1 = { x: 0 + variance(maxJitter), y: 0 + variance(maxJitter) }; // Top-Left
    const p2 = { x: clampedWidth + variance(maxJitter), y: 0 + variance(maxJitter) }; // Top-Right
    const p3 = { x: clampedWidth + variance(maxJitter), y: clampedHeight + variance(maxJitter) }; // Bottom-Right
    const p4 = { x: 0 + variance(maxJitter), y: clampedHeight + variance(maxJitter) }; // Bottom-Left
    
    // Close path
    const pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;
    
    vector.vectorPaths = [{
        windingRule: "NONZERO",
        data: pathData
    }];

    vector.x = x - padding.left;
    vector.y = y - padding.top;
    
    vector.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
    
    // Apply corner radius to vector
    if (style.cornerRadius) {
        vector.cornerRadius = style.cornerRadius;
    }
    
    // Vector nodes don't support cornerRadius on the node itself the same way Recs do if we have custom path
    // But strokes work
    if (style.strokeWeight && style.strokeColor) {
        vector.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
        vector.strokeWeight = style.strokeWeight;
        vector.strokeAlign = style.strokeAlign || 'CENTER';
        if (style.strokeJoin) vector.strokeJoin = style.strokeJoin;
        if (style.strokeCap) vector.strokeCap = style.strokeCap;
        if (style.dashPattern) vector.dashPattern = style.dashPattern;
    }
    
    // Rotation
    if (style.randomness) {
       // Apply random rotation to the node itself for extra messiness
       vector.rotation = (Math.random() - 0.5) * (style.randomness / 2); 
    }

    return vector;
  }
  
  // Standard Rectangle
  const rect = figma.createRectangle();
  // Ensure we can actually read these properties
  
  rect.resize(clampedWidth, clampedHeight);
  
  // Transform handling logic would go here if needed to match text node rotation/transform
  rect.x = x - padding.left;
  rect.y = y - padding.top;
  
  rect.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
  rect.cornerRadius = style.cornerRadius;
  
  if (style.rotationVariance) {
    const rotation = (Math.random() - 0.5) * 2 * style.rotationVariance;
    rect.rotation = rotation;
  }
  
  // Also apply generic randomness rotation to rects if set
  if (style.randomness) {
      rect.rotation = (Math.random() - 0.5) * (style.randomness / 2);
  }
  
  if (style.heightVariance) {
    const heightVariation = (Math.random() - 0.5) * 2 * style.heightVariance;
    const newHeight = rect.height + heightVariation;
    rect.resize(rect.width, newHeight);
  }
  
  if (style.effects) {
    rect.effects = style.effects;
  }
  
  if (style.strokeWeight && style.strokeColor) {
    rect.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
    rect.strokeWeight = style.strokeWeight;
    rect.strokeAlign = style.strokeAlign || 'CENTER';
    // TS signature for RecNode includes these but need to be sure API version supports them (it does)
    if (style.strokeJoin) rect.strokeJoin = style.strokeJoin;
    if (style.strokeCap) rect.strokeCap = style.strokeCap;
    if (style.dashPattern) rect.dashPattern = style.dashPattern;
  }
  
  return rect;
}

function createRedactionFrame(textNode: TextNode, style: RedactionStyle): FrameNode {
  const { x, y, width, height } = textNode;
  const { padding } = style;
  
  const frame = figma.createFrame();
  const clampedWidth = Math.max(0.01, width + padding.left + padding.right);
  const clampedHeight = Math.max(0.01, height + padding.top + padding.bottom);
  
  frame.resize(clampedWidth, clampedHeight);
  frame.x = x - padding.left;
  frame.y = y - padding.top;
  frame.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];
  frame.cornerRadius = style.cornerRadius;
  frame.layoutMode = 'NONE';
  
  if (style.effects) {
    frame.effects = style.effects;
  }
  
  if (style.strokeWeight && style.strokeColor) {
    frame.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
    frame.strokeWeight = style.strokeWeight;
    frame.strokeAlign = style.strokeAlign || 'CENTER';
    if (style.strokeJoin) frame.strokeJoin = style.strokeJoin;
    if (style.strokeCap) frame.strokeCap = style.strokeCap;
    if (style.dashPattern) frame.dashPattern = style.dashPattern;
  }
  
  return frame;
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
