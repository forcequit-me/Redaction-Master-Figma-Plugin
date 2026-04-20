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
- **Auto-Redaction with Custom Rules**:
  - Built-in detectors for PII, secrets, financial, contact, and network data (see `plugin/utils/detectors.ts`).
  - User-defined rules via the **Auto** tab → **Custom Rules** → **Manage**.
  - 5 match modes: Any-of, Single regex, Exact word, Contains text, Starts with.
  - Category + confidence tiers: `≥0.9` auto-checked, `0.6–0.89` shown, `<0.6` hidden.
  - Live test box, JSON export/import, per-rule enable toggle.
  - Full beginner guide: [CUSTOM_RULES.md](CUSTOM_RULES.md).

## Project Structure

```
.
├── Research/                  # Research and reference materials
├── graphify-out/              # Knowledge graph (GRAPH_REPORT.md, graph.html) — use for fast code nav
├── plugin/                    # Main plugin implementation
│   ├── manifest.json         # Plugin configuration
│   ├── package.json          # Dependencies and build scripts
│   ├── code.ts               # Core plugin logic + onmessage dispatcher (god node)
│   ├── ui.html               # Premium Dark Mode UI (bundled via build_ui.js)
│   ├── utils/
│   │   ├── presets.ts        # Redaction preset configurations
│   │   ├── redaction.ts      # Geometry + layout engine (paragraph-isolated binary search)
│   │   ├── detectors.ts      # BUILTIN_DETECTORS catalog
│   │   ├── autoScan.ts       # runAutoScan — text node traversal + detector dispatch
│   │   └── rulePacks.ts      # User rule compile + persistence
├── CUSTOM_RULES.md            # Beginner guide for user-defined Auto-Redaction rules
├── .TODO                      # Development roadmap
└── Release_Guide.md           # Instructions for publishing
```

> Code map: `graphify-out/GRAPH_REPORT.md` lists god nodes, communities, and cross-community bridges. Open `graphify-out/graph.html` for an interactive view. Key hubs: **Redaction Core Semantics**, **AutoScan + Rule Engine**, **Detector Catalog**.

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

- [CUSTOM_RULES.md](CUSTOM_RULES.md) — Beginner guide to custom Auto-Redaction rules (regex crash course, 4 worked examples, JSON shape, troubleshooting).
- [Release_Guide.md](Release_Guide.md) — Publishing requirements and checklist.
- [graphify-out/GRAPH_REPORT.md](graphify-out/GRAPH_REPORT.md) — Code knowledge graph: 140 nodes, 17 communities, god-node index.
- [graphify-out/graph.html](graphify-out/graph.html) — Interactive graph viewer.
- [Research/](Research/) — Reference materials and initial studies.
