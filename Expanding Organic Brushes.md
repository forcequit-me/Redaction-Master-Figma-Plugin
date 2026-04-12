# Expanding Organic Brushes

## How It Works Now

- A single SVG (`plugin/assets/rectangle.svg`) is baked into the JS bundle at build time via esbuild's `--loader:.svg=text` flag
- `plugin/utils/organic.ts` imports the SVG string, calls `figma.createNodeFromSvg()`, flattens it, resizes it to fit the target bounding box, and applies fill/stroke styles
- When `shapeType === 'organic'` in the redaction flow, it routes to `createOrganicMarker()` instead of creating a rectangle

## Adding New SVG Variations

1. **Create SVGs in Figma** using the marker/pen stroke styles you want (these stylings aren't exposed via the Figma API, so they must be designed manually and exported as SVG)
2. **Drop them into `plugin/assets/`** with descriptive filenames (e.g. `chisel-tip.svg`, `round-tip.svg`, `felt-pen.svg` — or match Figma's native brush names)
3. **Import each one** in `plugin/utils/organic.ts`:
   ```ts
   import chiselTipSvg from '../assets/chisel-tip.svg';
   import roundTipSvg from '../assets/round-tip.svg';
   ```
4. **Create a registry/map** of brush styles:
   ```ts
   export const ORGANIC_BRUSHES: Record<string, { label: string; svg: string }> = {
     'chisel-tip': { label: 'Chisel Tip', svg: chiselTipSvg },
     'round-tip':  { label: 'Round Tip',  svg: roundTipSvg },
   };
   ```
5. **Update `createOrganicMarker()`** to accept a brush ID and look up the corresponding SVG from the registry instead of always using the single hardcoded one
6. **No changes needed to the build** — esbuild's `--loader:.svg=text` already handles any `.svg` file imported from `assets/`

## UI: Brush Style Selector

There's already a hidden `#brushStyleGroup` dropdown in the UI (`ui.template.html` around line 624) that shows when organic mode is selected. Currently it's a disabled `<select>` with placeholder text. To expand it:

- **Option A — Simple dropdown with text labels**: Populate the `<select>` with option names matching the registry keys. The selected value gets sent to `code.ts` as part of the message payload (e.g. `msg.brushStyle`), which passes it to `createOrganicMarker()`
- **Option B — Dropdown with SVG previews**: Use a custom dropdown (not native `<select>`) where each option renders the SVG inline at a small preview size. Each SVG is already a string in the bundle, so you can inject them as `innerHTML` in the dropdown items
- **Option C — Name them after Figma's brush names**: If the SVGs are exported from Figma's native brush/marker styles, name them to match (e.g. "Marker", "Highlighter", "Felt Pen", "Paint Brush"). Users familiar with Figma will recognize them immediately

## Data Flow

```
UI (brush style dropdown)
  → postMessage({ type: 'redact', shapeType: 'organic', brushStyle: 'chisel-tip', ... })
    → code.ts passes brushStyle into preset
      → redaction.ts passes brushStyle to createOrganicMarker()
        → organic.ts looks up SVG from ORGANIC_BRUSHES[brushStyle]
          → figma.createNodeFromSvg(svg) → flatten → resize → position → style
```

## Things to Keep in Mind

- Each SVG adds to the bundle size (~80-100KB per detailed marker SVG). If there are many, consider simplifying paths in Figma before export (Object > Path > Simplify)
- The current implementation flattens all sub-paths into one vector. Some brush SVGs may have disconnected shapes (ink splatters, edge artifacts) — flattening preserves those
- The SVG viewBox dimensions are used to calculate the scale ratio, so make sure exported SVGs have a clean viewBox
- `svg.d.ts` already declares the module type for `*.svg` imports, so new SVGs just need the import line
