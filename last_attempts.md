# Last Attempts: Center-Aligned Text X-Offset Fix

## Status of the \n Fix (WORKING)

The paragraph-scoped binary search is **done and working**. Line detection correctly splits text at `\n` boundaries and finds wrap points within each paragraph. Heights, Y positions, and line boundaries are all verified correct via debug logging.

The remaining bug is a **left X-offset on center-aligned text** that wraps via bounding box width. This is likely a pre-existing issue with center alignment, not caused by the `\n` fix.

## The Problem

For center-aligned text, the redaction box is shifted LEFT of where it should be. Debug data from a known failing case:

```
textNode.width=488, lineWidth=416, halignShift=36
xStartOffset=196, xSelectionWidth=60
halign=CENTER, line 11 of 19
```

The math is internally consistent but produces a box shifted left of the visual text.

## Attempt 1: Replace `figma.flatten()` with `clone.width` (confidence: ~70%)

### Theory

The code uses `figma.flatten([clone])` to measure line widths. This gives the **vector outline width** (tight bounding box of rendered glyph paths). But Figma centers text using the **advance/layout width** (includes inter-glyph spacing and trailing advance). The flatten width is systematically smaller than the layout width, making `halignShift = (nodeWidth - lineWidth) / 2` too large, shifting the box left.

For left-aligned text this doesn't matter (halignShift=0). For center-aligned text, the error is `(layoutWidth - flattenWidth) / 2` pixels.

### Implementation

In Section 4 of `getTextRangeBoundingBoxes()`, there are 3 places that use flatten to measure width (lineWidth, postWidth, selectionWidth). Replace each:

```typescript
// BEFORE (flatten approach)
try {
  const vectorLine = figma.flatten([lineClone]);
  lineWidth = vectorLine.width;
  vectorLine.remove();
} catch(e) { lineWidth = lineClone.width; }

// AFTER (layout width approach)
lineWidth = lineClone.width;
```

Do this for all 3 measurements: lineWidth (~line 443), postWidth (~line 475), and xSelectionWidth (~line 507).

### Why it might work
- `clone.width` after `WIDTH_AND_HEIGHT` auto-resize gives the text layout width
- This is what Figma uses internally for alignment calculations
- Both lineWidth and postWidth would use the same metric, so xStartOffset subtraction stays accurate

### Why it might not
- `.width` after auto-resize might include internal padding/margin that flatten doesn't
- Could over-correct (shift right instead of left)

---

## Attempt 2: Empirical halignShift measurement (confidence: ~90%)

### Theory

Instead of computing `halignShift = (nodeWidth - lineWidth) / 2`, measure it directly by observing where Figma places the text.

### Implementation

Replace the halignShift calculation with a direct measurement:

```typescript
// Clone the text node, isolate the line, keep original width and NONE auto-resize
const alignClone = textNode.clone();
alignClone.visible = false;
figma.currentPage.appendChild(alignClone);

// Delete text outside the line
if (lineEnd < fullText.length) alignClone.deleteCharacters(lineEnd, fullText.length);
if (lineStart > 0) alignClone.deleteCharacters(0, lineStart);

// Trim trailing whitespace
let aLen = alignClone.characters.length;
while (aLen > 0 && alignClone.characters[aLen - 1].match(/[\s\-]/)) aLen--;
if (aLen < alignClone.characters.length) alignClone.deleteCharacters(aLen, alignClone.characters.length);
if (alignClone.characters.length === 0) alignClone.characters = ' ';

// Keep NONE auto-resize at original width - Figma will center the text internally
// Flatten to vector - the vector's X position relative to the clone reveals halignShift
const alignVector = figma.flatten([alignClone]);
halignShift = alignVector.x - textNode.absoluteTransform[0][2];
alignVector.remove();
```

The key insight: when you flatten a center-aligned text node that has `textAutoResize=NONE` and a fixed width, the resulting vector's X position reflects where Figma actually placed the text. The difference between the vector's X and the text node's X IS the halignShift.

### Why it might work
- Directly observes Figma's alignment behavior instead of replicating it
- No assumptions about what width metric Figma uses
- The flatten X position is precise (even if the width isn't)

### Why it might not
- `flatten()` might position the vector at the text node's origin, not at the text's visual origin
- May need to use `absoluteRenderBounds` instead

### Fallback variant
If flatten doesn't expose the offset, use `absoluteRenderBounds`:

```typescript
// After isolating line text in clone with NONE auto-resize at original width:
const renderBounds = alignClone.absoluteRenderBounds;
if (renderBounds) {
  halignShift = renderBounds.x - alignClone.absoluteTransform[0][2];
}
```

---

## Order of Operations

1. Try Attempt 1 first (simpler, less code change)
2. If still off, try Attempt 2 (more robust, slightly more complex)
3. If both fail, the issue is deeper in Figma's text metrics and we accept the offset for center-aligned wrapping text

## Files to Modify

- `plugin/utils/redaction.ts` — Section 4 of `getTextRangeBoundingBoxes()` only
- No changes needed to Sections 1-3 (line detection, heights, Y bounds — all verified correct)
