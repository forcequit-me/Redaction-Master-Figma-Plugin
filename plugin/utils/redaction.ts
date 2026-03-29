import { RedactionPreset, RedactionStyle } from './presets';

let randomHistory: number[] = [];
export function getSpacedRandom(chaosLevel: number = 50): number {
  let r = 0;
  let isValid = false;
  let attempts = 0;
  
  // Scale the variance requirement based on the Chaos UI slider (0-100)
  // At 50 (default), this evaluates to 10-25% spacing
  const chaosFactor = chaosLevel / 100;
  let initialSpacing = (0.20 + (Math.random() * 0.30)) * chaosFactor;
  let requiredSpacing = initialSpacing;
  
  while (!isValid && attempts < 100) {
    r = Math.random();
    attempts++;
    isValid = true;
    
    // Reduce spacing requirement if we're struggling. 
    if (attempts > 20) requiredSpacing = initialSpacing * 0.5; // Halve it
    if (attempts > 40) requiredSpacing = 0; // Drop spacing constraint entirely
    
    // Constraint 1: Must be at least requiredSpacing away from ALL tracked past values
    for (const pastVal of randomHistory) {
      if (Math.abs(r - pastVal) < requiredSpacing) {
        isValid = false;
        break;
      }
    }
    
    // Constraint 2: No more than two values on the same side (left vs right rotation)
    if (isValid && randomHistory.length >= 2) {
      const isLeft = r < 0.5;
      const historyLeft1 = randomHistory[randomHistory.length - 2] < 0.5;
      const historyLeft2 = randomHistory[randomHistory.length - 1] < 0.5;
      
      if (historyLeft1 === historyLeft2 && isLeft === historyLeft1) {
        isValid = false; 
      }
    }
  }
  
  // Maintain history of the last THREE values to prevent A-B-A oscillation
  randomHistory.push(r);
  if (randomHistory.length > 3) {
    randomHistory.shift();
  }
  
  return r;
}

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
    const rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
    rect.rotation = rotation;
  }
  
  if (style.heightVariance) {
    const heightVariation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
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

  const textAlign = textNode.textAlignHorizontal;
  const nodeWidth = textNode.width;
  const fullText = textNode.characters;

  // Clone for layout simulation (keeps original wrapping behavior)
  const tempNode = textNode.clone();
  tempNode.visible = false;
  const parent = textNode.parent;
  if (parent) {
    try {
      parent.appendChild(tempNode);
    } catch (err) {
      console.warn("Could not append temp node for measurement", err);
    }
  }

  // Measure node (auto-width, left aligned for consistent width measurements)
  const measureNode = textNode.clone();
  measureNode.visible = false;
  measureNode.textAutoResize = 'WIDTH_AND_HEIGHT';
  measureNode.textAlignHorizontal = 'LEFT';
  if (parent) {
    try {
      parent.appendChild(measureNode);
    } catch (err) { /* ignore */ }
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  try {
    // Step 0: Check simulation fidelity
    // Measure full text in simulation node to see if it matches real node height
    tempNode.characters = fullText;
    const simHeight = tempNode.height;
    const realHeight = textNode.height;
    
    // If simulation thinks text is taller than reality, it's wrapping too aggressively.
    // We need a larger buffer to suppress these false wraps.
    let widthBuffer = 1.0;
    if (simHeight > realHeight + 2.0) {
        widthBuffer = 15.0; // Generous buffer to handle layout engine discrepancies
    }

    // Step 1: Pre-compute line boundaries (start indices of each visual line)
    const lineStarts: number[] = [0]; // First line starts at 0
    let prevHeight = 0;
    let lastWordStart = 0;
    
    for (let i = 0; i < fullText.length; i++) {
      const char = fullText[i];
      
      // Update word start pointer (simplified: usually strictly space/hyphen/newline based)
      // If previous char was separator, this is start of new word/token
      if (i > 0) {
          const prevChar = fullText[i-1];
          if (prevChar === ' ' || prevChar === '-') {
              lastWordStart = i;
          }
      }

      // Quick-measure height up to and including this character
      tempNode.characters = fullText.substring(0, i + 1);
      const h = tempNode.height;
      
      if (char === '\n') {
        // Hard newline - next char starts new line
        if (i + 1 < fullText.length) {
          lineStarts.push(i + 1);
          lastWordStart = i + 1; // Reset word start on new line
        }
        prevHeight = h;
        continue;
      }
      
      // Check for soft wrap (only if NOT Auto Width 'WIDTH_AND_HEIGHT')
      const isAutoWidth = textNode.textAutoResize === 'WIDTH_AND_HEIGHT';
      
      if (!isAutoWidth && i > 0 && h > prevHeight + 0.1 && fullText[i - 1] !== '\n') {
        // Height Jump detected! Potential soft wrap.
        
        // Determine legitimate start of this line (backtrack to word start)
        let potentialLineStart = i;
        const currentLineStart = lineStarts[lineStarts.length - 1];
        
        if (lastWordStart > currentLineStart && i > lastWordStart) {
             // Whole word moved
             potentialLineStart = lastWordStart;
        }
        
        // VERIFICATION: Does this line *actually* wrap? 
        // Sometimes simulation wraps when real text doesn't (sub-pixel diffs).
        // Check if the text on this "new" line actually fits within the node width.
        
        // precise width check
        const lineTextToCheck = fullText.substring(currentLineStart, i + 1);
        measureNode.characters = lineTextToCheck;
        
        // SPECIAL CASE: Last word before newline?
        // If this word is followed by a newline (or end of text), be EXTRA permissive.
        // False positives here (wrapping when we shouldn't) are worse than false negatives (not wrapping).
        // If "Force" is pushed to next line but User sees it on Line 1, we must keep it on Line 1.
        let localBuffer = widthBuffer;
        
        // Check if next char is newline or EOF
        if (i + 1 >= fullText.length || fullText[i+1] === '\n') {
             // EXTREME Permissive Mode:
             // If it's the last word, and it "sort of" fits (even with 25% overflow), keep it on the line.
             // This solves the persistent "Force" bug where simulation is wildly different from reality.
             
             // CRITICAL FIX: Only apply this if we KNOW the simulation is wrong (simHeight > realHeight).
             // If they match, it's a valid wrap, so don't suppress it!
             if (simHeight > realHeight + 2.0) {
                 localBuffer = Math.max(localBuffer, nodeWidth * 0.25 + 50.0);
             }
        }

        // If it fits within the node width (plus buffer), invalid wrap -> IGNORE IT.
        if (measureNode.width <= nodeWidth + localBuffer) {
            // It fits! Don't push a new line.
        } else {
            // It genuinely doesn't fit. Push the new line start.
            lineStarts.push(potentialLineStart);
        }
      }
      prevHeight = h;
    }
    
    // Step 2: Build a function to find which line a character belongs to
    const getLineForChar = (charIndex: number): { lineIndex: number; lineStart: number; lineEnd: number } => {
      for (let l = lineStarts.length - 1; l >= 0; l--) {
        if (charIndex >= lineStarts[l]) {
          const lineStart = lineStarts[l];
          const lineEnd = l + 1 < lineStarts.length ? lineStarts[l + 1] : fullText.length;
          return { lineIndex: l, lineStart, lineEnd };
        }
      }
      return { lineIndex: 0, lineStart: 0, lineEnd: fullText.length };
    };
    
    // Step 3: Get line text (excluding trailing newlines for width calculation)
    const getLineText = (lineStart: number, lineEnd: number): string => {
      let text = fullText.substring(lineStart, lineEnd);
      // Remove trailing newline if present
      if (text.endsWith('\n')) {
        text = text.slice(0, -1);
      }
      return text;
    };
    
    // Step 4: Calculate alignment offset for a line
    const getAlignmentOffset = (lineText: string): number => {
      if (textAlign === 'LEFT') return 0;
      
      // Trim trailing whitespace for accurate visual centering/right-align
      const visualText = lineText.replace(/\s+$/, '');
      
      measureNode.characters = visualText;
      const lineWidth = measureNode.width;
      
      if (textAlign === 'CENTER') {
        return (nodeWidth - lineWidth) / 2;
      } else if (textAlign === 'RIGHT') {
        return nodeWidth - lineWidth;
      }
      return 0; 
    };
    
    // Step 5: Calculate cumulative height for each line (Y positioning)
    // We must manually stack the lines because `tempNode` height might be inaccurate
    // (e.g. it might wrap "Force" when we decided to suppress it).
    // By measuring each line individually with Auto Width, we respect our `lineStarts` decision.
    const lineHeights: number[] = [];
    let currentY = 0;
    const paragraphSpacing = ((textNode.paragraphSpacing as unknown) !== figma.mixed) ? textNode.paragraphSpacing : 0;
    
    for (let l = 0; l < lineStarts.length; l++) {
      const lineStart = lineStarts[l];
      const lineEnd = l + 1 < lineStarts.length ? lineStarts[l + 1] : fullText.length;
      
      // Get pure text content for height measurement (no newlines)
      let lineText = fullText.substring(lineStart, lineEnd);
      if (lineText.endsWith('\n')) {
        lineText = lineText.slice(0, -1);
      }
      
      // Measure this specific line's height
      measureNode.characters = lineText || ' ';
      const h = measureNode.height;
      
      currentY += h;
      
      // Add paragraph spacing if this was a hard break
      if (fullText.substring(lineStart, lineEnd).endsWith('\n')) {
        currentY += paragraphSpacing;
      }
      
      lineHeights.push(currentY);
    }
    
    // Step 6: Iterate through selection and calculate bounds
    for (let i = start; i < end; i++) {
      const char = fullText[i];
      
      // Skip newlines (they have no visual width)
      if (char === '\n') continue;
      
      // Find which line this character belongs to
      const { lineIndex, lineStart, lineEnd } = getLineForChar(i);
      const lineText = getLineText(lineStart, lineEnd);
      const alignOffset = getAlignmentOffset(lineText);
      
      // Calculate X position within line
      const textBeforeChar = fullText.substring(lineStart, i);
      const textIncludingChar = fullText.substring(lineStart, i + 1);
      
      measureNode.characters = textBeforeChar;
      const xStart = alignOffset + measureNode.width;
      
      measureNode.characters = textIncludingChar;
      const xEnd = alignOffset + measureNode.width;
      
      // Calculate Y position
      const yBottom = lineHeights[lineIndex];
      measureNode.characters = lineText || 'X'; // Fallback for empty line
      const lineHeight = measureNode.height;
      const yTop = yBottom - lineHeight;
      
      // Update bounds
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
    const variance = (val: number) => (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * val * (style.randomness! / 100);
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
       vector.rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * (style.randomness / 2); 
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
    const rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
    rect.rotation = rotation;
  }
  
  // Also apply generic randomness rotation to rects if set
  if (style.randomness) {
      rect.rotation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * (style.randomness / 2);
  }
  
  if (style.heightVariance) {
    const heightVariation = (getSpacedRandom(style.chaos !== undefined ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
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
