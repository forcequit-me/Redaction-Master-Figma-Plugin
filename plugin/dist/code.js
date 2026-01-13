"use strict";
(() => {
  // utils/redaction.ts
  function applyRedaction(textNode, preset, textRange) {
    const { textMode, style } = preset;
    if (textRange) {
      applyPartialRedaction(textNode, preset, textRange);
    } else {
      switch (textMode) {
        case "hidden":
          applyHiddenMode(textNode, style);
          break;
        case "visible":
          applyVisibleMode(textNode, style);
          break;
        case "negative":
          applyNegativeMode(textNode, style);
          break;
        case "outline":
          applyOutlineMode(textNode, style);
          break;
      }
    }
  }
  function applyPartialRedaction(textNode, preset, textRange) {
    const { style } = preset;
    const bbox = getTextRangeBoundingBox(textNode, textRange.start, textRange.end);
    if (!bbox) {
      applyHiddenMode(textNode, style);
      return;
    }
    const rect = figma.createRectangle();
    const { padding } = style;
    rect.resize(bbox.width + padding.left + padding.right, bbox.height + padding.top + padding.bottom);
    rect.x = bbox.x - padding.left;
    rect.y = bbox.y - padding.top;
    rect.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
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
      rect.strokes = [{ type: "SOLID", color: style.strokeColor, opacity: 1 }];
      rect.strokeWeight = style.strokeWeight;
    }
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
  function getTextRangeBoundingBox(textNode, start, end) {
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
  function getCharacterBoundingBox(textNode, charIndex) {
    const parent = textNode.parent;
    if (!parent)
      return null;
    try {
      const tempNode = textNode.clone();
      const textBefore = textNode.characters.substring(0, charIndex);
      const textAt = textNode.characters.substring(0, charIndex + 1);
      tempNode.characters = textBefore;
      const startX = tempNode.width;
      tempNode.characters = textAt;
      const endX = tempNode.width;
      const charWidth = endX - startX;
      const fontSize = tempNode.fontSize;
      const charHeight = typeof fontSize === "number" ? fontSize : 12;
      const segments = textNode.getStyledTextSegments(["lineHeight"]);
      let lineHeight = charHeight * 1.2;
      if (segments.length > 0 && segments[0].lineHeight) {
        const lh = segments[0].lineHeight;
        if (typeof lh === "number") {
          lineHeight = lh;
        }
        if (lh && typeof lh === "object" && lh.unit === "AUTO") {
          lineHeight = charHeight * 1.2;
        } else if (lh && typeof lh === "object" && lh.unit === "PIXELS") {
          lineHeight = lh.value;
        } else if (lh && typeof lh === "object" && lh.unit === "PERCENT") {
          lineHeight = charHeight * (lh.value / 100);
        }
      }
      tempNode.remove();
      const estimatedLine = 0;
      return {
        x: startX,
        y: 0,
        // Simplified for MVP to avoid complex line wrapping math issues
        width: charWidth,
        height: charHeight
      };
    } catch (error) {
      console.warn("Failed to calculate bbox for char", error);
      return null;
    }
  }
  function applyHiddenMode(textNode, style) {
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
  function applyVisibleMode(textNode, style) {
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
  function applyNegativeMode(textNode, style) {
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
        textNode.fills = [{ type: "SOLID", color: style.textColor, opacity: style.textOpacity || 1 }];
      }
    }
  }
  function applyOutlineMode(textNode, style) {
    textNode.textDecoration = figma.mixed;
  }
  function createRedactionRect(textNode, style) {
    const { x, y, width, height } = textNode;
    const { padding } = style;
    const rect = figma.createRectangle();
    rect.resize(width + padding.left + padding.right, height + padding.top + padding.bottom);
    rect.x = x - padding.left;
    rect.y = y - padding.top;
    rect.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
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
      rect.strokes = [{ type: "SOLID", color: style.strokeColor, opacity: 1 }];
      rect.strokeWeight = style.strokeWeight;
    }
    return rect;
  }
  function getTextNodes(selection) {
    const textNodes = [];
    function traverse(node) {
      if (node.type === "TEXT") {
        textNodes.push(node);
      } else if ("children" in node) {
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

  // utils/presets.ts
  var PRESETS = [
    {
      id: "marker-black",
      name: "Marker Redaction",
      category: "human",
      textMode: "hidden",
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
      id: "pdf-bar",
      name: "PDF Black Bar",
      category: "digital",
      textMode: "hidden",
      style: {
        fillColor: { r: 0, g: 0, b: 0 },
        fillOpacity: 1,
        cornerRadius: 0,
        padding: { top: 1, right: 0, bottom: 3, left: 0 }
      }
    },
    {
      id: "label-negative",
      name: "Label Block (Negative)",
      category: "digital",
      textMode: "negative",
      style: {
        fillColor: { r: 0.1, g: 0.1, b: 0.1 },
        fillOpacity: 1,
        textColor: { r: 1, g: 1, b: 1 },
        textOpacity: 1,
        cornerRadius: 4,
        padding: { top: 2, right: 1, bottom: 2, left: 1 }
        // Reduced horizontal padding
      }
    }
  ];

  // code.ts
  figma.showUI(__html__, { width: 300, height: 320 });
  function updateUI() {
    const selection = figma.currentPage.selection;
    if (selection.length === 0) {
      figma.ui.postMessage({ type: "update-info", text: "No selection. Select text nodes to redact.", canRedact: false });
    } else {
      const textNodes = getTextNodes(selection);
      if (textNodes.length === 0) {
        figma.ui.postMessage({ type: "update-info", text: "No text nodes selected.", canRedact: false });
      } else {
        const totalChars = textNodes.reduce((sum, node) => sum + node.characters.length, 0);
        figma.ui.postMessage({
          type: "update-info",
          text: `${textNodes.length} text node(s) selected (${totalChars} characters).`,
          canRedact: true
        });
      }
    }
  }
  figma.on("run", updateUI);
  figma.on("selectionchange", updateUI);
  figma.ui.onmessage = async (msg) => {
    if (msg.type === "redact") {
      const { presetId, options } = msg;
      const originalPreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
      const preset = JSON.parse(JSON.stringify(originalPreset));
      if (options) {
        if (options.color) {
          preset.style.fillColor = options.color;
        }
        if (options.opacity !== void 0) {
          preset.style.fillOpacity = options.opacity;
        }
      }
      const selection = figma.currentPage.selection;
      const selectedTextRange = figma.currentPage.selectedTextRange;
      let successCount = 0;
      let failureCount = 0;
      const errors = [];
      if (selectedTextRange) {
        try {
          const { node, start, end } = selectedTextRange;
          await figma.loadFontAsync(node.fontName);
          applyRedaction(node, preset, { start, end });
          successCount++;
          figma.notify("Redaction applied to selection");
        } catch (error) {
          failureCount++;
          console.error(error);
          figma.notify("Failed to redact selection", { error: true });
        }
      } else if (selection.length > 0) {
        const textNodes = getTextNodes(selection);
        for (const textNode of textNodes) {
          try {
            if (typeof textNode.fontName !== "symbol") {
              await figma.loadFontAsync(textNode.fontName);
            } else {
              const segments = textNode.getStyledTextSegments(["fontName"]);
              for (const segment of segments) {
                await figma.loadFontAsync(segment.fontName);
              }
            }
            applyRedaction(textNode, preset);
            successCount++;
          } catch (error) {
            failureCount++;
            errors.push(`Failed to redact ${textNode.name}: ${error}`);
          }
        }
        if (failureCount > 0) {
          figma.notify(`Redacted ${successCount} nodes. ${failureCount} failed.`);
        } else {
          figma.notify(`Redacted ${successCount} nodes.`);
        }
      } else {
        figma.notify("Select text to redact");
      }
    }
    if (msg.type === "close-plugin") {
      figma.closePlugin();
    }
  };
})();
