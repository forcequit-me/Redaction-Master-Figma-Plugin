import { getTextNodes, applyRedaction } from './utils/redaction';
import { RedactionPreset, RedactionStyle } from './utils/presets';
import { ORGANIC_BRUSHES } from './utils/organic';

figma.showUI(__html__, { width: 300, height: 500, themeColors: true });

function replaceWithFiller(textNode: TextNode, start: number, end: number): void {
  const original = textNode.characters.substring(start, end);
  const filler = original.split('').map(c => {
    if (c === ' ') return ' ';
    if (c >= 'A' && c <= 'Z') return 'X';
    return 'x';
  }).join('');
  textNode.deleteCharacters(start, end);
  textNode.insertCharacters(start, filler);
  textNode.setRangeFills(start, start + filler.length, [{
    type: 'SOLID',
    color: { r: 0, g: 0, b: 0 },
    opacity: 0
  }]);
}

function applyStyleToFlattened(node: VectorNode, style: RedactionStyle): void {
  node.fills = [{ type: 'SOLID', color: style.fillColor, opacity: style.fillOpacity }];

  if (style.strokeWeight && style.strokeColor) {
    node.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: 1 }];
    node.strokeWeight = style.strokeWeight;
    node.strokeAlign = style.strokeAlign || 'CENTER';
    if (style.strokeJoin) node.strokeJoin = style.strokeJoin;
    if (style.strokeCap) node.strokeCap = style.strokeCap;
    if (style.dashPattern) node.dashPattern = style.dashPattern;
  }
}

async function applyTrueRedaction(
  textNode: TextNode,
  redactionShapes: SceneNode[],
  preset: RedactionPreset
): Promise<void> {
  const parent = textNode.parent;
  if (!parent) return;

  // Full text: outline entire text → union with redaction shapes → flatten
  const outlinedText = figma.flatten([textNode]);
  const allNodes: SceneNode[] = [outlinedText, ...redactionShapes];

  if (allNodes.length >= 2) {
    const union = figma.union(allNodes, parent);
    const flattened = figma.flatten([union]);
    flattened.name = 'True Redaction';
    applyStyleToFlattened(flattened, preset.style);
  } else {
    const flattened = figma.flatten(allNodes, parent);
    flattened.name = 'True Redaction';
    applyStyleToFlattened(flattened, preset.style);
  }
}

function updateUI() {

  const selection = figma.currentPage.selection;
  
  if (selection.length === 0) {
    figma.ui.postMessage({ type: 'update-info', text: 'No selection. Select text nodes to redact.', canRedact: false });
  } else {
    const textNodes = getTextNodes(selection);
    if (textNodes.length === 0) {
      figma.ui.postMessage({ type: 'update-info', text: 'No text nodes selected.', canRedact: false });
    } else {
      const totalChars = textNodes.reduce((sum, node) => sum + node.characters.length, 0);
      figma.ui.postMessage({ 
        type: 'update-info', 
        text: `${textNodes.length} text node(s) selected (${totalChars} characters).`, 
        canRedact: true 
      });
    }
  }
}

figma.on('run', updateUI);
figma.on('selectionchange', updateUI);

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'redact') {
    const { placement, shapeType, brushStyle, brushAngled, trueRedaction, options } = msg;

    const opts = options || {};

    const preset: RedactionPreset = {
      placement: placement || 'over',
      shapeType: shapeType || 'geometric',
      brushStyle: brushStyle || 'new-wave',
      brushAngled: brushAngled === true,
      style: {
        fillColor: opts.color || { r: 0, g: 0, b: 0 },
        fillOpacity: opts.opacity !== undefined ? opts.opacity : 1,
        cornerRadius: opts.cornerRadius || 0,
        padding: opts.padding !== undefined
          ? { top: opts.padding, right: opts.padding, bottom: opts.padding, left: opts.padding }
          : { top: 0, right: 0, bottom: 0, left: 0 },
        randomness: opts.randomness || 0,
        chaos: opts.chaos || 50,
      }
    };

    // Apply stroke options
    if (opts.stroke && opts.stroke.enabled) {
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
        const dashes = options.stroke.dashes.split(',')
          .map((s: string) => parseFloat(s.trim()))
          .filter((n: number) => !isNaN(n));
        if (dashes.length > 0) {
          preset.style.dashPattern = dashes;
        }
      }
    }

    const selection = figma.currentPage.selection;
    const selectedTextRange = figma.currentPage.selectedTextRange;
    
    let successCount = 0;
    let failureCount = 0;
    const errors: string[] = [];

    // Case 1: Text Range Selection (Editing Mode)
    if (selectedTextRange) {
      try {
        let { node, start, end } = selectedTextRange;

        // Ensure font is loaded before any operation
        await figma.loadFontAsync(node.fontName as FontName);

        // For partial true redaction: replace chars BEFORE measuring bounding boxes
        const isPartialTrue = trueRedaction && (start > 0 || end < node.characters.length);
        if (isPartialTrue) {
          replaceWithFiller(node, start, end);
        }

        const redactionShapes = applyRedaction(node, preset, { start, end });

        // Full true redaction: outline + union + flatten
        if (trueRedaction && !isPartialTrue && redactionShapes.length > 0) {
          await applyTrueRedaction(node, redactionShapes, preset);
        }

        successCount++;
        figma.notify(trueRedaction ? 'True redaction applied (destructive)' : 'Redaction applied to selection');
      } catch (error) {
        failureCount++;
        console.error(error);
        figma.notify('Failed to redact selection', { error: true });
      }
    }
    // Case 2: Object Selection
    else if (selection.length > 0) {
      const textNodes = getTextNodes(selection);

      for (const textNode of textNodes) {
        try {
           // Ensure font is loaded
           if (typeof textNode.fontName !== 'symbol') {
             await figma.loadFontAsync(textNode.fontName);
           } else {
             // Handle mixed fonts: load all fonts used in the node
             const segments = textNode.getStyledTextSegments(['fontName']);
             for (const segment of segments) {
               await figma.loadFontAsync(segment.fontName);
             }
           }

          const redactionShapes = applyRedaction(textNode, preset);

          if (trueRedaction && redactionShapes.length > 0) {
            await applyTrueRedaction(textNode, redactionShapes, preset);
          }

          successCount++;
        } catch (error) {
          failureCount++;
          errors.push(`Failed to redact ${textNode.name}: ${error}`);
        }
      }

      const label = trueRedaction ? 'True-redacted' : 'Redacted';
      if (failureCount > 0) {
        figma.notify(`${label} ${successCount} nodes. ${failureCount} failed.`);
      } else {
        figma.notify(`${label} ${successCount} nodes.`);
      }
    } else {
      figma.notify('Select text to redact');
    }
  }
  
  if (msg.type === 'close-plugin') {
    figma.closePlugin();
  }
  
  if (msg.type === 'get-brush-svgs') {
    const brushes = Object.entries(ORGANIC_BRUSHES).map(([id, entry]) => ({
      id,
      label: entry.label,
      svg: entry.svg,
    }));
    figma.ui.postMessage({ type: 'brush-svgs', brushes });
  }

  if (msg.type === 'resize') {
    figma.ui.resize(300, msg.height);
  }
};


