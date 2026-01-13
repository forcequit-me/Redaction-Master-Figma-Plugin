# Redaction Master

A Figma plugin for applying various redaction styles to text nodes with support for full text blocks, partial text selection, and pattern-based redaction.

## Installation

1. Open Figma
2. Go to **Plugins > Development > Import plugin from manifest...**
3. Select the `manifest.json` file in this directory
4. The plugin will now be available in the Plugins menu

## Usage

### Full Text Block Redaction
1. Select one or more text nodes in your Figma document
2. Run the plugin (Plugins > Redaction Master)
3. Choose "Full Text Block" as the redaction mode
4. Select a redaction style from the dropdown:
   - **Marker Redaction**: Human-style redaction with slight organic variation
   - **PDF Black Bar**: Clean, digital-style redaction block
   - **Label Block (Negative)**: Dark background with light text (inverse colors)
5. Click "Redact Selection" to apply

### Partial Text Redaction (Character Range)
1. Select a text node containing the text you want to partially redact
2. Run the plugin
3. Choose "Partial (Character Range)" as the redaction mode
4. Enter the start and end character positions (0-indexed)
   - Example: To redact characters 5-15, set Start: 5, End: 15
5. Choose your redaction style and click "Redact Selection"

### Pattern-Based Redaction
1. Select text nodes that contain sensitive information
2. Run the plugin
3. Choose "Pattern (Email, Phone, SSN)" as the redaction mode
4. Check the patterns you want to redact:
   - **Email addresses**: Finds and redacts email formats
   - **Phone numbers**: Finds and redacts phone number formats
   - **SSN / ID numbers**: Finds and redacts SSN-style numbers
5. Click "Redact Selection" to apply

## Features

- **Three redaction modes**: Full text block, partial character range, and pattern-based
- **Three built-in redaction presets**: Marker, PDF bar, and label block
- **Support for multiple text modes**: hidden, visible, negative
- **Batch redaction**: Apply to multiple text nodes at once
- **Smart pattern detection**: Automatically identify and redact emails, phones, SSNs
- **Extensible preset system**: Easy to add custom redaction styles
- **Persistent UI**: Plugin stays open after redaction for sequential operations
- **Error handling**: Graceful error handling with logging for failed operations
- **Accurate text measurement**: Uses text-cloning strategy for precise character positioning

## Development

### Build

```bash
npm install
npm run build
```

### Watch mode

```bash
npm run watch
```

## File Structure

- `manifest.json` - Plugin configuration
- `code.ts` - Main plugin logic (compiled to `dist/code.js`)
- `ui.html` - Plugin UI interface
- `ui.js` - UI logic (bundled to `dist/ui.js`)
- `utils/presets.ts` - Redaction preset configurations
- `utils/redaction.ts` - Core redaction logic with partial text support

## License

MIT
