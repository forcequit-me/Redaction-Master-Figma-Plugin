"use strict";
(() => {
  // utils/redaction.ts
  var randomHistory = [];
  function getSpacedRandom(chaosLevel = 50) {
    let r = 0;
    let isValid = false;
    let attempts = 0;
    const chaosFactor = chaosLevel / 100;
    let initialSpacing = (0.2 + Math.random() * 0.3) * chaosFactor;
    let requiredSpacing = initialSpacing;
    while (!isValid && attempts < 100) {
      r = Math.random();
      attempts++;
      isValid = true;
      if (attempts > 20)
        requiredSpacing = initialSpacing * 0.5;
      if (attempts > 40)
        requiredSpacing = 0;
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
    if (randomHistory.length > 3) {
      randomHistory.shift();
    }
    return r;
  }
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
    const { style, textMode } = preset;
    const bbox = getTextRangeBoundingBox(textNode, textRange.start, textRange.end);
    if (!bbox) {
      applyHiddenMode(textNode, style);
      return;
    }
    const rect = figma.createRectangle();
    const { padding } = style;
    let fontSize = 12;
    let lineHeight = 14;
    if (textNode.fontSize !== figma.mixed) {
      fontSize = textNode.fontSize;
    }
    if (textNode.textAutoResize === "WIDTH_AND_HEIGHT" && !textNode.characters.includes("\n")) {
      lineHeight = textNode.height;
    } else if (textNode.lineHeight !== figma.mixed) {
      const lh = textNode.lineHeight;
      if (lh.unit === "PIXELS") {
        lineHeight = lh.value;
      } else if (lh.unit === "PERCENT") {
        lineHeight = fontSize * (lh.value / 100);
      } else {
        lineHeight = fontSize * 1.2;
      }
    } else {
      const startCharIndex = textRange.start;
      const segments = textNode.getStyledTextSegments(["fontSize", "lineHeight"], startCharIndex, startCharIndex + 1);
      if (segments.length > 0) {
        const s = segments[0];
        if (typeof s.fontSize === "number") {
          fontSize = s.fontSize;
        }
        if (s.lineHeight && typeof s.lineHeight === "object" && s.lineHeight.unit !== "AUTO") {
          if (s.lineHeight.unit === "PIXELS") {
            lineHeight = s.lineHeight.value;
          } else if (s.lineHeight.unit === "PERCENT") {
            lineHeight = fontSize * (s.lineHeight.value / 100);
          }
        } else {
          lineHeight = fontSize * 1.2;
        }
      }
    }
    const contentHeight = Math.max(bbox.height, lineHeight);
    const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
    const clampedHeight = Math.max(0.01, contentHeight + padding.top + padding.bottom);
    rect.resize(clampedWidth, clampedHeight);
    rect.x = bbox.x - padding.left;
    const verticalCorrection = (contentHeight - bbox.height) / 2;
    rect.y = bbox.y - padding.top - verticalCorrection;
    rect.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
    rect.cornerRadius = style.cornerRadius;
    if (style.rotationVariance) {
      const rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
      rect.rotation = rotation;
    }
    if (style.heightVariance) {
      const heightVariation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
      const newHeight = rect.height + heightVariation;
      rect.resize(rect.width, newHeight);
    }
    if (style.effects) {
      rect.effects = style.effects;
    }
    if (style.strokeWeight && style.strokeColor) {
      rect.strokes = [{ type: "SOLID", color: style.strokeColor, opacity: 1 }];
      rect.strokeWeight = style.strokeWeight;
      rect.strokeAlign = style.strokeAlign || "CENTER";
      if (style.strokeJoin)
        rect.strokeJoin = style.strokeJoin;
      if (style.strokeCap)
        rect.strokeCap = style.strokeCap;
      if (style.dashPattern)
        rect.dashPattern = style.dashPattern;
    }
    const parent = textNode.parent;
    if (parent) {
      const index = parent.children.indexOf(textNode);
      if (index !== -1) {
        if (textMode === "negative") {
          parent.insertChild(index, rect);
          if (style.textColor) {
            textNode.setRangeFills(textRange.start, textRange.end, [{
              type: "SOLID",
              color: style.textColor,
              opacity: style.textOpacity || 1
            }]);
          }
        } else {
          parent.insertChild(index + 1, rect);
        }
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
    const textAlign = textNode.textAlignHorizontal;
    const nodeWidth = textNode.width;
    const fullText = textNode.characters;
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
    const measureNode = textNode.clone();
    measureNode.visible = false;
    measureNode.textAutoResize = "WIDTH_AND_HEIGHT";
    measureNode.textAlignHorizontal = "LEFT";
    if (parent) {
      try {
        parent.appendChild(measureNode);
      } catch (err) {
      }
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    try {
      tempNode.characters = fullText;
      const simHeight = tempNode.height;
      const realHeight = textNode.height;
      let widthBuffer = 1;
      if (simHeight > realHeight + 2) {
        widthBuffer = 15;
      }
      const lineStarts = [0];
      let prevHeight = 0;
      let lastWordStart = 0;
      for (let i = 0; i < fullText.length; i++) {
        const char = fullText[i];
        if (i > 0) {
          const prevChar = fullText[i - 1];
          if (prevChar === " " || prevChar === "-") {
            lastWordStart = i;
          }
        }
        tempNode.characters = fullText.substring(0, i + 1);
        const h = tempNode.height;
        if (char === "\n") {
          if (i + 1 < fullText.length) {
            lineStarts.push(i + 1);
            lastWordStart = i + 1;
          }
          prevHeight = h;
          continue;
        }
        const isAutoWidth = textNode.textAutoResize === "WIDTH_AND_HEIGHT";
        if (!isAutoWidth && i > 0 && h > prevHeight + 0.1 && fullText[i - 1] !== "\n") {
          let potentialLineStart = i;
          const currentLineStart = lineStarts[lineStarts.length - 1];
          if (lastWordStart > currentLineStart && i > lastWordStart) {
            potentialLineStart = lastWordStart;
          }
          const lineTextToCheck = fullText.substring(currentLineStart, i + 1);
          measureNode.characters = lineTextToCheck;
          let localBuffer = widthBuffer;
          if (i + 1 >= fullText.length || fullText[i + 1] === "\n") {
            if (simHeight > realHeight + 2) {
              localBuffer = Math.max(localBuffer, nodeWidth * 0.25 + 50);
            }
          }
          if (measureNode.width <= nodeWidth + localBuffer) {
          } else {
            lineStarts.push(potentialLineStart);
          }
        }
        prevHeight = h;
      }
      const getLineForChar = (charIndex) => {
        for (let l = lineStarts.length - 1; l >= 0; l--) {
          if (charIndex >= lineStarts[l]) {
            const lineStart = lineStarts[l];
            const lineEnd = l + 1 < lineStarts.length ? lineStarts[l + 1] : fullText.length;
            return { lineIndex: l, lineStart, lineEnd };
          }
        }
        return { lineIndex: 0, lineStart: 0, lineEnd: fullText.length };
      };
      const getLineText = (lineStart, lineEnd) => {
        let text = fullText.substring(lineStart, lineEnd);
        if (text.endsWith("\n")) {
          text = text.slice(0, -1);
        }
        return text;
      };
      const getAlignmentOffset = (lineText) => {
        if (textAlign === "LEFT")
          return 0;
        const visualText = lineText.replace(/\s+$/, "");
        measureNode.characters = visualText;
        const lineWidth = measureNode.width;
        if (textAlign === "CENTER") {
          return (nodeWidth - lineWidth) / 2;
        } else if (textAlign === "RIGHT") {
          return nodeWidth - lineWidth;
        }
        return 0;
      };
      const lineHeights = [];
      let currentY = 0;
      const paragraphSpacing = textNode.paragraphSpacing !== figma.mixed ? textNode.paragraphSpacing : 0;
      for (let l = 0; l < lineStarts.length; l++) {
        const lineStart = lineStarts[l];
        const lineEnd = l + 1 < lineStarts.length ? lineStarts[l + 1] : fullText.length;
        let lineText = fullText.substring(lineStart, lineEnd);
        if (lineText.endsWith("\n")) {
          lineText = lineText.slice(0, -1);
        }
        measureNode.characters = lineText || " ";
        const h = measureNode.height;
        currentY += h;
        if (fullText.substring(lineStart, lineEnd).endsWith("\n")) {
          currentY += paragraphSpacing;
        }
        lineHeights.push(currentY);
      }
      for (let i = start; i < end; i++) {
        const char = fullText[i];
        if (char === "\n")
          continue;
        const { lineIndex, lineStart, lineEnd } = getLineForChar(i);
        const lineText = getLineText(lineStart, lineEnd);
        const alignOffset = getAlignmentOffset(lineText);
        const textBeforeChar = fullText.substring(lineStart, i);
        const textIncludingChar = fullText.substring(lineStart, i + 1);
        measureNode.characters = textBeforeChar;
        const xStart = alignOffset + measureNode.width;
        measureNode.characters = textIncludingChar;
        const xEnd = alignOffset + measureNode.width;
        const yBottom = lineHeights[lineIndex];
        measureNode.characters = lineText || "X";
        const lineHeight = measureNode.height;
        const yTop = yBottom - lineHeight;
        if (xEnd >= xStart) {
          if (minX > xStart)
            minX = xStart;
          if (maxX < xEnd)
            maxX = xEnd;
          if (minY > yTop)
            minY = yTop;
          if (maxY < yBottom)
            maxY = yBottom;
        }
      }
    } catch (error) {
      console.warn("Error calculating multiline bbox", error);
    } finally {
      tempNode.remove();
      measureNode.remove();
    }
    if (minX === Infinity)
      return null;
    return {
      x: textNode.x + minX,
      y: textNode.y + minY,
      width: maxX - minX,
      height: maxY - minY
    };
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
    const clampedWidth = Math.max(0.01, width + padding.left + padding.right);
    const clampedHeight = Math.max(0.01, height + padding.top + padding.bottom);
    if (style.randomness && style.randomness > 0) {
      const vector = figma.createVector();
      const variance = (val) => (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * val * (style.randomness / 100);
      const maxJitter = Math.min(clampedWidth, clampedHeight) * 0.1;
      const p1 = { x: 0 + variance(maxJitter), y: 0 + variance(maxJitter) };
      const p2 = { x: clampedWidth + variance(maxJitter), y: 0 + variance(maxJitter) };
      const p3 = { x: clampedWidth + variance(maxJitter), y: clampedHeight + variance(maxJitter) };
      const p4 = { x: 0 + variance(maxJitter), y: clampedHeight + variance(maxJitter) };
      const pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;
      vector.vectorPaths = [{
        windingRule: "NONZERO",
        data: pathData
      }];
      vector.x = x - padding.left;
      vector.y = y - padding.top;
      vector.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
      if (style.cornerRadius) {
        vector.cornerRadius = style.cornerRadius;
      }
      if (style.strokeWeight && style.strokeColor) {
        vector.strokes = [{ type: "SOLID", color: style.strokeColor, opacity: 1 }];
        vector.strokeWeight = style.strokeWeight;
        vector.strokeAlign = style.strokeAlign || "CENTER";
        if (style.strokeJoin)
          vector.strokeJoin = style.strokeJoin;
        if (style.strokeCap)
          vector.strokeCap = style.strokeCap;
        if (style.dashPattern)
          vector.dashPattern = style.dashPattern;
      }
      if (style.randomness) {
        vector.rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * (style.randomness / 2);
      }
      return vector;
    }
    const rect = figma.createRectangle();
    rect.resize(clampedWidth, clampedHeight);
    rect.x = x - padding.left;
    rect.y = y - padding.top;
    rect.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
    rect.cornerRadius = style.cornerRadius;
    if (style.rotationVariance) {
      const rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
      rect.rotation = rotation;
    }
    if (style.randomness) {
      rect.rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * (style.randomness / 2);
    }
    if (style.heightVariance) {
      const heightVariation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
      const newHeight = rect.height + heightVariation;
      rect.resize(rect.width, newHeight);
    }
    if (style.effects) {
      rect.effects = style.effects;
    }
    if (style.strokeWeight && style.strokeColor) {
      rect.strokes = [{ type: "SOLID", color: style.strokeColor, opacity: 1 }];
      rect.strokeWeight = style.strokeWeight;
      rect.strokeAlign = style.strokeAlign || "CENTER";
      if (style.strokeJoin)
        rect.strokeJoin = style.strokeJoin;
      if (style.strokeCap)
        rect.strokeCap = style.strokeCap;
      if (style.dashPattern)
        rect.dashPattern = style.dashPattern;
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
  figma.showUI(__html__, { width: 300, height: 500, themeColors: true });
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
        if (options.cornerRadius !== void 0) {
          preset.style.cornerRadius = options.cornerRadius;
        }
        if (options.padding !== void 0) {
          const p = options.padding;
          preset.style.padding = { top: p, right: p, bottom: p, left: p };
        }
        if (options.stroke && options.stroke.enabled) {
          const hex = options.stroke.color;
          const r = parseInt(hex.substr(1, 2), 16) / 255;
          const g = parseInt(hex.substr(3, 2), 16) / 255;
          const b = parseInt(hex.substr(5, 2), 16) / 255;
          preset.style.strokeColor = { r, g, b };
          preset.style.strokeWeight = options.stroke.width;
          preset.style.strokeAlign = options.stroke.align;
          preset.style.strokeJoin = options.stroke.join;
          preset.style.strokeCap = options.stroke.cap;
          if (options.stroke.dashes) {
            const dashes = options.stroke.dashes.split(",").map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n));
            if (dashes.length > 0) {
              preset.style.dashPattern = dashes;
            }
          }
        } else {
          if (options.stroke && options.stroke.enabled === false) {
            delete preset.style.strokeWeight;
            delete preset.style.strokeColor;
          }
        }
        if (options.randomness !== void 0) {
          preset.style.randomness = options.randomness;
        }
        if (options.chaos !== void 0) {
          preset.style.chaos = options.chaos;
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
    if (msg.type === "resize") {
      figma.ui.resize(300, msg.height);
    }
  };
})();
