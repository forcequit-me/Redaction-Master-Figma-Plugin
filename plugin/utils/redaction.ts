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
  // Use lineHeight as base height to ensure descenders are covered and match full selection behavior
  const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
  const clampedHeight = Math.max(0.01, lineHeight + padding.top + padding.bottom);

  rect.resize(clampedWidth, clampedHeight);
  rect.x = bbox.x - padding.left;
  
  // Align to top of text node (bbox.y) minus padding, matching createRedactionRect behavior
  // This coupled with height = lineHeight + padding ensures centered coverage of the line
  rect.y = bbox.y - padding.top;
  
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
  
  let minX = textNode.width;
  let minY = textNode.height;
  let maxX = 0;
  let maxY = 0;
  
  for (let i = start; i < end; i++) {
    const charBbox = getCharacterBoundingBox(textNode, i);
    
    if (charBbox) {
      minX = Math.min(minX, charBbox.x);
      minY = Math.min(minY, charBbox.y);
      maxX = Math.max(maxX, charBbox.x + charBbox.width);
      maxY = Math.max(maxY, charBbox.y + charBbox.height);
    }
  }
  
  if (minX > maxX || minY > maxY) {
    return null;
  }
  
  return {
    x: textNode.x + minX,
    y: textNode.y + minY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function getCharacterBoundingBox(
  textNode: TextNode,
  charIndex: number
): { x: number; y: number; width: number; height: number } | null {
  const parent = textNode.parent;
  if (!parent) return null;
  
  try {
    const tempNode = textNode.clone();
    // clone() creates a new node but fonts might need to be loaded for it too if we were to modify it heavily
    // But since we pre-loaded fonts in code.ts for the source node, the clone should inherit them safely in most cases
    
    const textBefore = textNode.characters.substring(0, charIndex);
    const textAt = textNode.characters.substring(0, charIndex + 1);
    
    // Note: Mutating characters requires font to be loaded. 
    // code.ts ensures this, but if it fails, this will throw.
    tempNode.characters = textBefore;
    const startX = tempNode.width;
    
    tempNode.characters = textAt;
    const endX = tempNode.width;
    
    const charWidth = endX - startX;
    const fontSize = tempNode.fontSize;
    const charHeight = typeof fontSize === 'number' ? fontSize : 12;
    
    const segments = textNode.getStyledTextSegments(['lineHeight']);
    let lineHeight = charHeight * 1.2;
    
    if (segments.length > 0 && segments[0].lineHeight) {
      const lh = segments[0].lineHeight;
      if (typeof lh === 'number') {
        lineHeight = lh;
      }
      // Handle Auto unit
      if (lh && typeof lh === 'object' && lh.unit === 'AUTO') {
         // Auto is usually around 1.2x
         lineHeight = charHeight * 1.2;
      } else if (lh && typeof lh === 'object' && lh.unit === 'PIXELS') {
         lineHeight = lh.value;
      } else if (lh && typeof lh === 'object' && lh.unit === 'PERCENT') {
         lineHeight = charHeight * (lh.value / 100);
      }
    }
    
    tempNode.remove();
    
    // Simple line estimation (this is a naive implementation, multi-line support requires simpler logic for MVP)
    // For single line texts:
    const estimatedLine = 0; 
    
    return {
      x: startX,
      y: 0, // Simplified for MVP to avoid complex line wrapping math issues
      width: charWidth,
      height: charHeight
    };
  } catch (error) {
    console.warn("Failed to calculate bbox for char", error);
    return null;
  }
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
