# Redaction Master Figma Plugin

A premium Figma plugin for applying professional-grade redactions to text nodes. Features both human-style (organic) and digital-style (precise) redactions with advanced customization.

## Features

- **Built-in Presets**: Quick-access buttons for standard redaction workflows:
  - **PDF Black Bar**: The classic digital redaction look.
  - **Marker Redaction**: Organic, human-style strokes with adjustable randomness.
  - **Label Block (Negative)**: Secure blocks that sit behind text, preserving readability while masking content.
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
│   └── README.md             # Plugin-specific README
├── .TODO                      # Development roadmap
└── Release_Guide.md           # Instructions for publishing
```

## Quick Start

1. Navigate to the `plugin/` directory.
2. Run `npm install` to install dependencies.
3. Run `npm run build` to compile the plugin using TypeScript.
4. In Figma: **Plugins** → **Development** → **Import plugin from manifest...**
5. Select `plugin/manifest.json`.

## Development

Detailed development notes and build scripts can be found in [plugin/README.md](file:///c:/Users/plagi/Desktop/Redaction%20Master%20Figma%20Plugin/plugin/README.md).

## Documentation

- [Release_Guide.md](file:///c:/Users/plagi/Desktop/Redaction%20Master%20Figma%20Plugin/Release_Guide.md) - Publishing requirements and checklist.
- [Research/](file:///c:/Users/plagi/Desktop/Redaction%20Master%20Figma%20Plugin/Research/) - Reference materials and initial studies.
