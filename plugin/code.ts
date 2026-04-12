import { getTextNodes, applyRedaction } from './utils/redaction';
import { RedactionPreset } from './utils/presets';
import { ORGANIC_BRUSHES } from './utils/organic';

figma.showUI(__html__, { width: 300, height: 500, themeColors: true });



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
        
        applyRedaction(node, preset, { start, end });
        successCount++;
        figma.notify('Redaction applied to selection');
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


