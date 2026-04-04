import { getTextNodes, applyRedaction } from './utils/redaction';
import { PRESETS } from './utils/presets';
import { RedactionPreset } from './utils/presets';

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
    const { presetId, options } = msg; 
    const originalPreset = PRESETS.find(p => p.id === presetId) || PRESETS[0];
    
    // Create a deep copy of the preset to avoid mutating the global constant
    // and to ensure we have a fresh object to modify
    const preset = JSON.parse(JSON.stringify(originalPreset));

    // Override preset style with custom options
    if (options) {
      if (options.color) {
        preset.style.fillColor = options.color;
      }
      
      if (options.opacity !== undefined) {
        preset.style.fillOpacity = options.opacity;
      }

      if (options.cornerRadius !== undefined) {
        preset.style.cornerRadius = options.cornerRadius;
      }

      if (options.padding !== undefined) {
        // Apply uniform padding override
        const p = options.padding;
        preset.style.padding = { top: p, right: p, bottom: p, left: p };
      }

      if (options.stroke && options.stroke.enabled) {
        // Parse hex color from UI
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

      } else {
        // explicitly remove stroke if not enabled/overridden? 
        // Or just let preset default (if any) apply? 
        // User probably expects "Stroke" checkbox OFF means NO stroke.
        // But presets might have stroke? None of the current presets do.
        // But if I want to strictly follow the UI:
        if (options.stroke && options.stroke.enabled === false) {
           delete preset.style.strokeWeight;
           delete preset.style.strokeColor;
        }
      }

      // Apply randomness and chaos to all styles if specified
      if (options.randomness !== undefined) {
        preset.style.randomness = options.randomness;
      }

      if (options.chaos !== undefined) {
        preset.style.chaos = options.chaos;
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

        // Ensure fonts are loaded before any operation to prevent setRangeFills from throwing
        if (typeof node.fontName !== 'symbol') {
          await figma.loadFontAsync(node.fontName);
        } else {
          const segments = node.getRangeAllFontNames(start, end);
          for (const font of segments) {
            await figma.loadFontAsync(font);
          }
        }
        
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
  
  if (msg.type === 'resize') {
    figma.ui.resize(300, msg.height);
  }
};


