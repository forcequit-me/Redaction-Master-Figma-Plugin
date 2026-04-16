# Redaction Master Figma Plugin

A premium Figma plugin for applying professional-grade redactions to text nodes. Features both human-style (organic) and digital-style (precise) redactions with advanced customization.

## Features

- **Built-in Presets**: Quick-access buttons for standard redaction workflows:
  - **PDF Black Bar**: The classic digital redaction look.
  - **Marker Redaction**: Organic, human-style strokes with adjustable randomness.
  - **Highlighter**: Secure blocks that sit behind text, preserving readability while masking content.
- **Advanced Appearance Controls**:
  - **Color & Opacity**: Full hex and transparency control for all redaction types.
  - **Corner Radius**: Smooth out blocks for a modern appearance.
  - **Padding**: Adjust the coverage area relative to the text bounds (supports negative padding).
  - **Organic Randomness**: Simulation of human hand-drawn strokes for the Marker style.
- **Professional Stroke Controls**:
  - Toggleable strokes for any redaction block.
  - Custom stroke width, alignment (Inside, Outside, Center).
  - Advanced styling: Join/Cap types and Dash pattern support (e.g., `10, 5`).
- **Premium User Experience**:
  - **Figma-Native Dark Mode**: Seamlessly integrates with your Figma workspace.
  - **Responsive Layout**: UI adapts gracefully to expanded control panels.
  - **Precise Geometry**: Perfect placement for multiline text and characters with descenders (y, g, p, etc.).

## Project Structure

```
.
├── Research/                  # Research and reference materials
├── plugin/                    # Main plugin implementation
│   ├── manifest.json         # Plugin configuration
│   ├── package.json          # Dependencies and build scripts
│   ├── code.ts               # Core plugin logic
│   ├── ui.html               # Premium Dark Mode UI
│   ├── utils/                
│   │   ├── presets.ts        # Redaction preset configurations
│   │   └── redaction.ts      # Geometry and redaction logic
├── .TODO                      # Development roadmap
└── Release_Guide.md           # Instructions for publishing
```

## Quick Start

1. Navigate to the `plugin/` directory.
2. Run `npm install` to install dependencies.
3. Run `npm run build` to compile the plugin using TypeScript.
4. In Figma: **Plugins** → **Development** → **Import plugin from manifest...**
5. Select `plugin/manifest.json`.

## Known Limitations

- **Non-standard text settings**: This plugin works best with standard left-aligned, top-aligned text. Non-default text settings may cause redaction boxes to be slightly misaligned:
  - **Center/Right alignment**: Redaction boxes may appear horizontally shifted from the visual text. Figma's Plugin API does not fully expose the internal layout metrics used for alignment positioning, so the plugin cannot precisely determine where each line is placed.
  - **Vertical alignment** (center/bottom): Custom vertical text alignment within a frame may cause redaction boxes to be offset vertically, since the API does not reliably report the vertical offset applied by Figma.
  - **Other non-standard settings**: Features like letter spacing, line height overrides, auto-width/auto-height resize modes, and unusual font configurations may introduce small positioning inaccuracies.
  
  **Best practice**: For the most accurate redaction placement, use **left-aligned, top-aligned** text with default spacing settings. The further your text configuration deviates from these defaults, the more likely you are to see minor positioning offsets.

## Development

This section is under construction.


## Additional Notes Revise later
  - Auto Scan/Redact only one page at a time to review and approve redactions, processing more than one page at a time is computationally expensive and time consuming.
  - 


## Documentation

- [Release_Guide.md](file:///c:/Users/plagi/Desktop/Redaction%20Master%20Figma%20Plugin/Release_Guide.md) - Publishing requirements and checklist.
- [Research/](file:///c:/Users/plagi/Desktop/Redaction%20Master%20Figma%20Plugin/Research/) - Reference materials and initial studies.
