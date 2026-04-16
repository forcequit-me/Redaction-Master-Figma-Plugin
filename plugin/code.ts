import { getTextNodes, applyRedaction, getPartialRedactionLayout, getMultiPartialRedactionLayout } from './utils/redaction';
import { RedactionPreset, RedactionStyle } from './utils/presets';
import { ORGANIC_BRUSHES } from './utils/organic';
import { BUILTIN_DETECTORS, UserRule, RulePack } from './utils/detectors';
import { runAutoScan } from './utils/autoScan';
import { loadRulePacks, saveRulePacks } from './utils/rulePacks';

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
    node.strokes = [{ type: 'SOLID', color: style.strokeColor, opacity: style.strokeOpacity !== undefined ? style.strokeOpacity : 1 }];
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

async function applyMultiPartialTrueRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  ranges: Array<{ start: number; end: number }>
): Promise<void> {
  const parent = textNode.parent;
  if (!parent) return;

  await loadAllFontsForTextNode(textNode);

  const sourceIndex = parent.children.indexOf(textNode);
  if (sourceIndex === -1) return;

  const layout = getMultiPartialRedactionLayout(textNode, ranges);
  const { survivingFragments } = layout;

  const createdTextFragments: TextNode[] = [];
  const createdShapes: SceneNode[] = [];

  try {
    // Surviving text clones
    for (const fragment of survivingFragments) {
      if (fragment.start >= fragment.end) continue;
      const clone = textNode.clone();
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

    // Create redaction shapes per range (applyRedaction auto-inserts into parent).
    for (const r of ranges) {
      const shapes = applyRedaction(textNode, preset, { start: r.start, end: r.end });
      createdShapes.push(...shapes);
    }

    // Insert text fragments into parent
    let insertIndex = sourceIndex;
    for (const fragmentNode of createdTextFragments) {
      parent.insertChild(insertIndex, fragmentNode);
      insertIndex++;
    }

    // Remove original
    textNode.remove();

    // Group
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
    for (const node of [...createdShapes, ...createdTextFragments]) {
      if (!node.removed) node.remove();
    }
    throw error;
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

function buildPresetFromMsg(msg: any): RedactionPreset {
  const { placement, shapeType, brushStyle, brushAngled, options } = msg;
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

  if (opts.stroke && opts.stroke.enabled) {
    const hex = opts.stroke.color;
    const r = parseInt(hex.substr(1, 2), 16) / 255;
    const g = parseInt(hex.substr(3, 2), 16) / 255;
    const b = parseInt(hex.substr(5, 2), 16) / 255;

    preset.style.strokeColor = { r, g, b };
    preset.style.strokeOpacity = opts.stroke.opacity !== undefined ? opts.stroke.opacity : 1;
    preset.style.strokeWeight = opts.stroke.width;
    preset.style.strokeAlign = opts.stroke.align;
    preset.style.strokeJoin = opts.stroke.join;
    preset.style.strokeCap = opts.stroke.cap;

    if (opts.stroke.dashes) {
      const dashes = opts.stroke.dashes.split(',')
        .map((s: string) => parseFloat(s.trim()))
        .filter((n: number) => !isNaN(n));
      if (dashes.length > 0) {
        preset.style.dashPattern = dashes;
      }
    }
  }
  return preset;
}

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'redact') {
    const _t0 = Date.now();
    const { trueRedaction } = msg;
    const preset = buildPresetFromMsg(msg);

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
          const redactionShapes = applyRedaction(node, preset, { start, end }, { extendCoverage: !trueRedaction });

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

          const redactionShapes = applyRedaction(textNode, preset, undefined, { extendCoverage: !trueRedaction });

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
    console.log(`[perf] redact (total): ${(Date.now() - _t0).toFixed(1)}ms`);
  }

  if (msg.type === 'auto-list-detectors') {
    figma.ui.postMessage({
      type: 'auto-detectors',
      builtins: BUILTIN_DETECTORS.map((d) => ({
        id: d.id,
        label: d.label,
        category: d.category,
        confidence: d.confidence,
        defaultEnabled: d.defaultEnabled,
      })),
    });
  }

  if (msg.type === 'auto-scan') {
    const _t0 = Date.now();
    const userRules: UserRule[] = [];
    const packs = await loadRulePacks();
    for (const pack of packs) {
      for (const r of pack.rules) if (r.enabled) userRules.push(r);
    }
    const result = runAutoScan({
      scope: msg.scope || 'selection',
      enabledBuiltinIds: msg.enabledBuiltinIds || [],
      userRules,
    });
    console.log(`[perf] auto-scan (total): ${(Date.now() - _t0).toFixed(1)}ms`);
    figma.ui.postMessage({ type: 'auto-scan-result', result });
  }

  if (msg.type === 'auto-focus-match') {
    const node = await figma.getNodeByIdAsync(msg.nodeId);
    if (node && node.type === 'TEXT') {
      figma.currentPage.selection = [node];
      figma.viewport.scrollAndZoomIntoView([node]);
    }
  }

  if (msg.type === 'auto-apply') {
    const _t0 = Date.now();
    const preset = buildPresetFromMsg(msg);
    const trueRedaction = msg.trueRedaction === true;
    const approved: Array<{ nodeId: string; start: number; end: number }> = msg.approvedMatches || [];

    // Group by nodeId, sort ranges descending by start to avoid index shift.
    const byNode = new Map<string, Array<{ start: number; end: number }>>();
    for (const m of approved) {
      if (!byNode.has(m.nodeId)) byNode.set(m.nodeId, []);
      byNode.get(m.nodeId)!.push({ start: m.start, end: m.end });
    }

    let successCount = 0;
    let failureCount = 0;

    for (const [nodeId, rangesRaw] of byNode) {
      const node = await figma.getNodeByIdAsync(nodeId);
      if (!node || node.type !== 'TEXT') { failureCount += rangesRaw.length; continue; }
      const textNode = node as TextNode;

      try {
        await loadAllFontsForTextNode(textNode);
        const charLen = textNode.characters.length;

        // Normalize + dedupe + sort ascending
        const ranges = rangesRaw
          .map((r) => ({ start: Math.max(0, r.start), end: Math.min(charLen, r.end) }))
          .filter((r) => r.start < r.end)
          .sort((a, b) => a.start - b.start);
        if (ranges.length === 0) continue;

        const coversAll = ranges.length === 1 && ranges[0].start === 0 && ranges[0].end === charLen;

        if (trueRedaction) {
          if (coversAll) {
            const shapes = applyRedaction(textNode, preset, { start: 0, end: charLen });
            if (shapes.length > 0) await applyFullTrueRedaction(textNode, shapes, preset);
            successCount++;
          } else {
            // Multi-range partial-true in single pass (avoids node-replacement stale indices).
            await applyMultiPartialTrueRedaction(textNode, preset, ranges);
            successCount += ranges.length;
          }
        } else {
          // Non-destructive: apply each range (descending by start to avoid any index shift).
          const descRanges = [...ranges].sort((a, b) => b.start - a.start);
          for (const r of descRanges) {
            applyRedaction(textNode, preset, { start: r.start, end: r.end }, { extendCoverage: true });
            successCount++;
          }
        }
      } catch (e) {
        failureCount += rangesRaw.length;
        console.error(e);
      }
    }

    const label = trueRedaction ? 'True-redacted' : 'Redacted';
    if (failureCount > 0) {
      figma.notify(`${label} ${successCount} match(es). ${failureCount} failed.`);
    } else {
      figma.notify(`${label} ${successCount} match(es).`);
    }
    console.log(`[perf] auto-apply (total): ${(Date.now() - _t0).toFixed(1)}ms (${successCount} success, ${failureCount} fail)`);
    figma.ui.postMessage({ type: 'auto-apply-done', successCount, failureCount });
  }

  if (msg.type === 'rule-packs-get') {
    const packs = await loadRulePacks();
    figma.ui.postMessage({ type: 'rule-packs', packs });
  }

  if (msg.type === 'rule-packs-set') {
    const packs: RulePack[] = msg.packs || [];
    await saveRulePacks(packs);
    figma.ui.postMessage({ type: 'rule-packs', packs });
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


