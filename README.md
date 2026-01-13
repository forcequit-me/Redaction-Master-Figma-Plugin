# Figma Redaction Plugin

A Figma plugin for applying various redaction styles to text nodes with human-style (organic) and digital-style (precise) redactions.

## Project Structure

```
.
├── Research/                  # Research and reference materials
│   ├── Initial Research.md
│   ├── Additional Research.md
│   └── [reference images]
├── plugin/                    # Main plugin implementation
│   ├── manifest.json         # Plugin configuration
│   ├── package.json          # Dependencies and build scripts
│   ├── tsconfig.json         # TypeScript configuration
│   ├── code.ts               # Main plugin logic
│   ├── ui.html               # Plugin UI
│   ├── ui.js                 # UI logic
│   ├── utils/                # Utility modules
│   │   ├── presets.ts        # Redaction preset configurations
│   │   └── redaction.ts      # Core redaction logic
│   ├── dist/                 # Compiled output
│   └── README.md             # Plugin-specific README
└── figma_redaction_plugin_plan.md  # Complete project plan
```

## Quick Start

1. Navigate to the `plugin/` directory
2. Run `npm install` to install dependencies
3. Run `npm run build` to compile the plugin
4. In Figma: Plugins → Development → Import plugin from manifest...
5. Select `plugin/manifest.json`

## Features

- **Human-style redactions**: Marker-like, organic variations
- **Digital-style redactions**: Clean, precise blocks
- **Multiple text modes**: Visible, negative, hidden
- **3 built-in presets**: Marker Redaction, PDF Black Bar, Label Block
- **Batch operations**: Apply to multiple text nodes at once

## Development

See `plugin/README.md` for detailed development instructions.

## Documentation

- `figma_redaction_plugin_plan.md` - Complete feature specification and implementation roadmap
- `Research/` - Research materials and reference documentation
