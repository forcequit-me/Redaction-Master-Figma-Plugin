"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };

  // utils/redaction.ts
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
    if (randomHistory.length > 3)
      randomHistory.shift();
    return r;
  }
  function applyRedaction(textNode, preset, textRange) {
    const { textMode, style } = preset;
    if (textMode === "outline") {
      textNode.textDecoration = figma.mixed;
      return;
    }
    const start = textRange ? textRange.start : 0;
    const end = textRange ? textRange.end : textNode.characters.length;
    applyPartialRedaction(textNode, preset, start, end);
  }
  function applyPartialRedaction(textNode, preset, start, end) {
    const { style, textMode } = preset;
    const boxes = getTextRangeBoundingBoxes(textNode, start, end);
    if (!boxes || boxes.length === 0) {
      return;
    }
    const parent = textNode.parent;
    if (!parent)
      return;
    const nodeIndex = parent.children.indexOf(textNode);
    if (nodeIndex === -1)
      return;
    const rects = [];
    const { padding } = style;
    for (const bbox of boxes) {
      const clampedWidth = Math.max(0.01, bbox.width + padding.left + padding.right);
      const clampedHeight = Math.max(0.01, bbox.height + padding.top + padding.bottom);
      if (style.randomness && style.randomness > 0) {
        const vector = figma.createVector();
        const variance = (val) => (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * val * (style.randomness / 100);
        const maxJitter = Math.min(clampedWidth, clampedHeight) * 0.1;
        const p1 = { x: 0 + variance(maxJitter), y: 0 + variance(maxJitter) };
        const p2 = { x: clampedWidth + variance(maxJitter), y: 0 + variance(maxJitter) };
        const p3 = { x: clampedWidth + variance(maxJitter), y: clampedHeight + variance(maxJitter) };
        const p4 = { x: 0 + variance(maxJitter), y: clampedHeight + variance(maxJitter) };
        const pathData = `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`;
        vector.vectorPaths = [{ windingRule: "NONZERO", data: pathData }];
        vector.x = bbox.x - padding.left;
        vector.y = bbox.y - padding.top;
        vector.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
        if (style.cornerRadius)
          vector.cornerRadius = style.cornerRadius;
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
        vector.rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * (style.randomness / 2);
        rects.push(vector);
      } else {
        const rect = figma.createRectangle();
        rect.resize(clampedWidth, clampedHeight);
        rect.x = bbox.x - padding.left;
        rect.y = bbox.y - padding.top;
        rect.fills = [{ type: "SOLID", color: style.fillColor, opacity: style.fillOpacity }];
        if (style.cornerRadius)
          rect.cornerRadius = style.cornerRadius;
        if (style.rotationVariance) {
          rect.rotation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.rotationVariance;
        }
        if (style.heightVariance) {
          const heightVariation = (getSpacedRandom(style.chaos !== void 0 ? style.chaos : 50) - 0.5) * 2 * style.heightVariance;
          rect.resize(rect.width, rect.height + heightVariation);
        }
        if (style.effects)
          rect.effects = style.effects;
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
        rects.push(rect);
      }
    }
    if (textMode === "negative") {
      for (const r of rects) {
        parent.insertChild(nodeIndex, r);
      }
      if (style.textColor) {
        textNode.setRangeFills(start, end, [{
          type: "SOLID",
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
  function getTextRangeBoundingBoxes(textNode, start, end) {
    const fullText = textNode.characters;
    if (start >= end || !fullText || fullText.length === 0)
      return [];
    const parent = textNode.parent;
    if (!parent)
      return [];
    const isAutoWidth = textNode.textAutoResize === "WIDTH_AND_HEIGHT";
    const paragraphs = [];
    let pStart = 0;
    for (let i = 0; i < fullText.length; i++) {
      if (fullText[i] === "\n") {
        paragraphs.push({ start: pStart, end: i });
        pStart = i + 1;
      }
    }
    paragraphs.push({ start: pStart, end: fullText.length });
    let lineStarts = [];
    for (const para of paragraphs) {
      if (para.start >= para.end && para.end >= fullText.length)
        continue;
      if (lineStarts.length === 0 || para.start > lineStarts[lineStarts.length - 1]) {
        lineStarts.push(para.start);
      }
      if (para.start >= para.end)
        continue;
      let spaces = [];
      for (let i = 0; i < para.end - para.start; i++) {
        if (fullText[para.start + i].match(/[\s\-]/))
          spaces.push(para.start + i + 1);
      }
      if (spaces.length === 0 || spaces[spaces.length - 1] !== para.end) {
        spaces.push(para.end);
      }
      let breakPoints = [];
      let lastB = para.start;
      for (const b of spaces) {
        if (b - lastB > 15) {
          for (let j = lastB + 1; j < b; j++)
            breakPoints.push(j);
        }
        breakPoints.push(b);
        lastB = b;
      }
      let currentLineStart = para.start;
      while (currentLineStart < para.end) {
        let startBpi = breakPoints.findIndex((b) => b > currentLineStart);
        if (startBpi === -1)
          break;
        let low = startBpi;
        let high = breakPoints.length - 1;
        let jumpBpi = -1;
        const getH = (idx) => {
          const clone = textNode.clone();
          try {
            clone.visible = false;
            figma.currentPage.appendChild(clone);
            clone.x = textNode.absoluteTransform[0][2];
            clone.y = textNode.absoluteTransform[1][2];
            if (idx < fullText.length) {
              clone.deleteCharacters(idx, fullText.length);
            }
            clone.textAutoResize = isAutoWidth ? "WIDTH_AND_HEIGHT" : "HEIGHT";
            if (!isAutoWidth)
              clone.resize(textNode.width, clone.height);
            const h = clone.height;
            clone.remove();
            return h;
          } catch (e) {
            if (clone && !clone.removed)
              clone.remove();
            return 0;
          }
        };
        const baseHeight = getH(breakPoints[startBpi]);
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
    let verifiedH = [0];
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
        if (lineEnd < fullText.length)
          clone.deleteCharacters(lineEnd, fullText.length);
        if (clone.characters.endsWith("\n")) {
          clone.deleteCharacters(clone.characters.length - 1, clone.characters.length);
        }
        clone.textAutoResize = isAutoWidth ? "WIDTH_AND_HEIGHT" : "HEIGHT";
        if (!isAutoWidth)
          clone.resize(textNode.width, clone.height);
        h = clone.height;
      } catch (e) {
      } finally {
        clone.remove();
      }
      verifiedH.push(h);
      previousH = h;
    }
    const lineYBounds = [];
    for (let l = 0; l < lineStarts.length - 1; l++) {
      const lineStart = lineStarts[l];
      const lineEnd = lineStarts[l + 1];
      if (lineStart >= lineEnd)
        continue;
      const h = verifiedH[l + 1];
      const lineClone = textNode.clone();
      lineClone.visible = false;
      let lh = 0;
      try {
        figma.currentPage.appendChild(lineClone);
        lineClone.x = textNode.absoluteTransform[0][2];
        lineClone.y = textNode.absoluteTransform[1][2];
        if (lineEnd < fullText.length)
          lineClone.deleteCharacters(lineEnd, fullText.length);
        if (lineStart > 0)
          lineClone.deleteCharacters(0, lineStart);
        if (lineClone.characters.endsWith("\n")) {
          lineClone.deleteCharacters(lineClone.characters.length - 1, lineClone.characters.length);
        }
        lineClone.textAutoResize = isAutoWidth ? "WIDTH_AND_HEIGHT" : "HEIGHT";
        if (!isAutoWidth)
          lineClone.resize(textNode.width, lineClone.height);
        if (lineClone.characters.length === 0)
          lineClone.characters = " ";
        lh = lineClone.height;
      } catch (e) {
      } finally {
        lineClone.remove();
      }
      lineYBounds.push({ yTop: h - lh, yBottom: h, lh });
    }
    const totalTextLayoutHeight = lineYBounds.length > 0 ? lineYBounds[lineYBounds.length - 1].yBottom : 0;
    let verticalShift = 0;
    if (textNode.textAutoResize === "NONE" || textNode.textAutoResize === "WIDTH_AND_HEIGHT") {
      const valign = textNode.textAlignVertical;
      if (valign === "CENTER") {
        verticalShift = (textNode.height - totalTextLayoutHeight) / 2;
      } else if (valign === "BOTTOM") {
        verticalShift = textNode.height - totalTextLayoutHeight;
      }
    }
    const lineBoxes = [];
    const halign = textNode.textAlignHorizontal;
    for (let l = 0; l < lineStarts.length - 1; l++) {
      const lineStart = lineStarts[l];
      const lineEnd = lineStarts[l + 1];
      const isLastLineOfParagraph = l === lineStarts.length - 2 || fullText[lineEnd - 1] === "\n";
      if (lineStart >= lineEnd)
        continue;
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
          if (lineEnd < fullText.length)
            lineClone.deleteCharacters(lineEnd, fullText.length);
          if (lineStart > 0)
            lineClone.deleteCharacters(0, lineStart);
          cleanLen = lineClone.characters.length;
          while (cleanLen > 0 && lineClone.characters[cleanLen - 1].match(/[\s\-]/))
            cleanLen--;
          if (cleanLen < lineClone.characters.length)
            lineClone.deleteCharacters(cleanLen, lineClone.characters.length);
          lineClone.textAutoResize = "NONE";
          lineClone.resize(1e4, lineClone.height);
          lineClone.textAutoResize = "WIDTH_AND_HEIGHT";
          if (lineClone.characters.length === 0)
            lineClone.characters = " ";
          try {
            const vectorLine = figma.flatten([lineClone]);
            lineWidth = vectorLine.width;
            vectorLine.remove();
          } catch (e) {
            lineWidth = lineClone.width;
          }
        } catch (e) {
        } finally {
          if (!lineClone.removed)
            lineClone.remove();
        }
        let halignShift = 0;
        if (halign === "CENTER")
          halignShift = (textNode.width - lineWidth) / 2;
        else if (halign === "RIGHT")
          halignShift = textNode.width - lineWidth;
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
            while (pLen > 0 && postClone.characters[pLen - 1].match(/[\s\-]/))
              pLen--;
            if (pLen < postClone.characters.length)
              postClone.deleteCharacters(pLen, postClone.characters.length);
            postClone.textAutoResize = "NONE";
            postClone.resize(1e4, postClone.height);
            postClone.textAutoResize = "WIDTH_AND_HEIGHT";
            if (postClone.characters.length === 0)
              postClone.characters = " ";
            let postWidth = 0;
            try {
              const postVector = figma.flatten([postClone]);
              postWidth = postVector.width;
              postVector.remove();
            } catch (e) {
              postWidth = postClone.width;
            }
            xStartOffset = Math.max(0, lineWidth - postWidth);
          } finally {
            if (!postClone.removed)
              postClone.remove();
          }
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
            while (sLen > 0 && selClone.characters[sLen - 1].match(/[\s\-]/))
              sLen--;
            if (sLen < selClone.characters.length)
              selClone.deleteCharacters(sLen, selClone.characters.length);
            selClone.textAutoResize = "NONE";
            selClone.resize(1e4, selClone.height);
            selClone.textAutoResize = "WIDTH_AND_HEIGHT";
            if (selClone.characters.length === 0)
              selClone.characters = " ";
            try {
              const selVector = figma.flatten([selClone]);
              xSelectionWidth = selVector.width;
              selVector.remove();
            } catch (e) {
              xSelectionWidth = selClone.width;
            }
          } finally {
            if (!selClone.removed)
              selClone.remove();
          }
        }
        if (halign === "JUSTIFIED" && !isLastLineOfParagraph) {
          if (xSelectionWidth > 0 && cleanLen > 0) {
            const slack = textNode.width - lineWidth;
            if (slack > 0) {
              const fullLineText = fullText.substring(lineStart, lineEnd).replace(/[ \u00A0]+$/, "");
              const preText = fullText.substring(lineStart, intersectStart);
              const selText = fullText.substring(intersectStart, intersectEnd).replace(/[ \u00A0]+$/, "");
              const spacesTotal = (fullLineText.match(/[ \u00A0]/g) || []).length;
              if (spacesTotal > 0) {
                const spaceSlack = slack / spacesTotal;
                const spacesPre = (preText.match(/[ \u00A0]/g) || []).length;
                const spacesSel = (selText.match(/[ \u00A0]/g) || []).length;
                xStartOffset += spacesPre * spaceSlack;
                xSelectionWidth += spacesSel * spaceSlack;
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
    return lineBoxes;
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
  var randomHistory;
  var init_redaction = __esm({
    "utils/redaction.ts"() {
      "use strict";
      randomHistory = [];
    }
  });

  // utils/presets.ts
  var PRESETS;
  var init_presets = __esm({
    "utils/presets.ts"() {
      "use strict";
      PRESETS = [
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
          id: "highlighter",
          name: "Highlighter",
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
    }
  });

  // code.ts
  var require_code = __commonJS({
    "code.ts"(exports) {
      init_redaction();
      init_presets();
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
      figma.ui.onmessage = (msg) => __async(exports, null, function* () {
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
              let { node, start, end } = selectedTextRange;
              yield figma.loadFontAsync(node.fontName);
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
                  yield figma.loadFontAsync(textNode.fontName);
                } else {
                  const segments = textNode.getStyledTextSegments(["fontName"]);
                  for (const segment of segments) {
                    yield figma.loadFontAsync(segment.fontName);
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
      });
    }
  });
  require_code();
})();
