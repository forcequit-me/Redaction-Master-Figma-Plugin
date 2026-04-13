import { getTextNodes, applyRedaction, getPartialRedactionLayout } from './utils/redaction';
import { RedactionPreset, RedactionStyle } from './utils/presets';
import { ORGANIC_BRUSHES } from './utils/organic';

figma.showUI(__html__, { width: 300, height: 500, themeColors: true });

async function loadAllFontsForTextNode(textNode: TextNode): Promise<void> {
  if (typeof textNode.fontName !== 'symbol') {
    await figma.loadFontAsync(textNode.fontName);
    return;
  }
  const seen = new Set<string>();
  const segments = textNode.getStyledTextSegments(['fontName']);
  for (const segment of segments) {
    const key = `${segment.fontName.family}__${segment.fontName.style}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await figma.loadFontAsync(segment.fontName);
  }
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

async function applyFullTrueRedaction(
  textNode: TextNode,
  redactionShapes: SceneNode[],
  preset: RedactionPreset
): Promise<void> {
  const parent = textNode.parent;
  if (!parent) return;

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

async function applyPartialTrueRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  start: number,
  end: number
): Promise<void> {
  const parent = textNode.parent;
  if (!parent) return;

  await loadAllFontsForTextNode(textNode);

  const sourceIndex = parent.children.indexOf(textNode);
  if (sourceIndex === -1) return;

  const layout = getPartialRedactionLayout(textNode, start, end);
  const { survivingFragments } = layout;

  const createdTextFragments: TextNode[] = [];
  const createdShapes: SceneNode[] = [];

  try {
    // Build surviving text fragment clones
    for (const fragment of survivingFragments) {
      if (fragment.start >= fragment.end) continue;

      const clone = textNode.clone();

      // Trim to fragment range (delete end first to preserve indices)
      if (fragment.end < clone.characters.length) {
        clone.deleteCharacters(fragment.end, clone.characters.length);
      }
      if (fragment.start > 0) {
        clone.deleteCharacters(0, fragment.start);
      }

      clone.textAutoResize = 'WIDTH_AND_HEIGHT';
      clone.x = fragment.x;
      clone.y = fragment.y;

      createdTextFragments.push(clone);
    }

    // Create redaction shapes via existing geometry path (auto-inserts into parent)
    const redactionShapes = applyRedaction(textNode, preset, { start, end });
    createdShapes.push(...redactionShapes);

    // Insert text fragments into parent
    let insertIndex = sourceIndex;
    for (const fragmentNode of createdTextFragments) {
      parent.insertChild(insertIndex, fragmentNode);
      insertIndex++;
    }

    // Remove original text node
    textNode.remove();

    // Group all created nodes with correct stacking order
    const groupItems = preset.placement === 'under'
      ? [...createdShapes, ...createdTextFragments]
      : [...createdTextFragments, ...createdShapes];

    if (groupItems.length > 1) {
      const group = figma.group(groupItems, parent);
      group.name = 'True Redaction';
    } else if (groupItems.length === 1) {
      groupItems[0].name = 'True Redaction';
    }
  } catch (error) {
    // Cleanup on failure
    for (const node of [...createdShapes, ...createdTextFragments]) {
      if (!node.removed) node.remove();
    }
    throw error;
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

        await loadAllFontsForTextNode(node);

        const isPartialTrue = trueRedaction && (start > 0 || end < node.characters.length);

        if (isPartialTrue) {
          await applyPartialTrueRedaction(node, preset, start, end);
        } else {
          const redactionShapes = applyRedaction(node, preset, { start, end });

          if (trueRedaction && redactionShapes.length > 0) {
            await applyFullTrueRedaction(node, redactionShapes, preset);
          }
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
          await loadAllFontsForTextNode(textNode);

          const redactionShapes = applyRedaction(textNode, preset);

          if (trueRedaction && redactionShapes.length > 0) {
            await applyFullTrueRedaction(textNode, redactionShapes, preset);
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


