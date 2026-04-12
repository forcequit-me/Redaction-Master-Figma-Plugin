# UI Update Overhaul: Consolidated Redaction Modes

## Overview
This document serves as an implementation plan for consolidating the core redaction modes of the Redaction Master Figma Plugin. The current three distinct presets (PDF Black Bar, Marker Redaction, Highlighter) are being abstracted into modular behavior toggles to allow greater versatility.

## Proposed UI Architecture
The UI should be thoroughly updated to match the following vertical flow. 
- **Important**: The *Core Behavior* toggles have been correctly prioritized at the absolute top of the plugin, right before the color palette.
- **Color Swatches**: A new quick-color swatch row is proposed just below the manual picker.lets not add in the color swatches right away

```text
╭────────────────────────────────────────────────────────╮
│                                                        │
│  ────────── Core Behavior ──────────                   │
│                                                        │
│  Placement[🔘 Over (Conceal)]  [⚪ Under (Highlight)] │
│                                                        │
│  Shape Type[🔘 Geometric]      [⚪ Organic Brush]     │
│  ↳ Brush Style:   [ Marker Style A  ▼ ]  *(Auto-hides)*|
│                                                        │
│  ────────── Color ──────────────────                   │
│                                                        │
│  [■] Color Picker & Mode Toggle          [HEX ▼]       │
│  [■][■][■][■][■] ... (Color swatches)                  │  lets not add in the color swatches right away
│                                                        │
│  ────────── Shape Settings ─────────                   │
│                                                        │
│  Corner Radius:   [==O─────────────] [  4]             │
│                                                        │
│  Padding:         [====O───────────] [ 10]             │
│                                                        │
│  ────────── Randomization ──────────                   │
│                                                        │
│  Human Error:  [ On 🎚️ ]                               │
│  ↳ Random:        [====O───────────] [ 25]             │
│  ↳ Variation:     [=======O────────] [ 50]             │
│                                                        │
│  ────────── Stroke (Toggle) ─────────                  │
│                                                        │
│  Stroke:       [ Off 🎚️ ]                              │
│                                                        │
│ ────────────────────────────────────────────────────── │
│                                                        │
│            [ REDACT SELECTION ]                        │
│                                                        │
╰────────────────────────────────────────────────────────╯
```

## Redundant Code Refactoring (`presets.ts` & `code.ts`)

### Current Issue
Currently, `plugin/utils/presets.ts` contains hardcoded styling logic for the 3 modes. For example, `marker-black` defines `fillOpacity: 0.85` and `cornerRadius: 2`. 
However, in the live execution, when the "Redact Selection" button is pressed, the UI global sliders unconditionally override these preset settings (`fillColor.alpha/100` and `cornerRadiusSlider.value` are passed directly via the postMessage payload). 

**As a result, the backend preset values for opacity, corner radius, and padding are currently redundant and overwritten.** The lines between the predefined modes have already been blurred.

### Required Implementation Details (For The Next AI)
To execute this overhaul cleanly, follow these architectural guidelines:

1. **Deprecate Legacy Presets**: Remove the 3 discrete presets (`pdf-bar`, `marker-black`, `highlighter`) from the backend and frontend constraints. 
2. **Intercept Placement Toggle**: The backend `code.ts` needs to interpret the `Placement` status from the updated UI payload.
   - If **Over (Conceal)**: Stack the generated blocks above the text (hiding it).
   - If **Under (Highlight)**: Stack the generated blocks behind the text and apply the negative-text auto-coloring logic that was previously isolated to the "Highlighter" preset.
3. **Handle Shape Type / Vector Conversion**:
   - If **Geometric**: Continue generating a standard Figma `<RectangleNode>`, respecting the Corner Radius and Padding settings.
   - If **Organic Brush**: Transition to generating a `<VectorNode>`, utilizing the custom SVG shape strings (linked to the Brush Style dropdown). I do not have these svg files ready yet but will soon.
4. **Decouple Randomness**: Ensure the `Random` and `Variation` factors apply mathematically to the nodes *independent* of the selected Shape Type, so a user can create a chaotically rotated and height-varied Geometric Rectangle.


ORGANIC BRUSH NOTES:
Sides of marker rectangles to more accurately simulate hand-drawn markers -- this could have multiple customized presets just like figma natively does already. The only method to do this is make actual vector graphics with the stroke styling to make it look more like an actual marker that isn't just a perfect rectangle I would need to generate a bunch of different ones based on all of the available options in figma since these stylings are not exposed to the figma API at all we would then need to manually add them and position them and stretch them to fit over the relevant content 