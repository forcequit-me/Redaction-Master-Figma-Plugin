# Partial True Redaction Handoff

Last updated: 2026-04-13

## Goal

Fix the partial-selection "true redaction" path so it is actually destructive **without** replacing the selected text with `X`/`x` filler characters.

The new behavior should:

- preserve the original layout of the surrounding text
- avoid placeholder glyph width drift
- remove the redacted text from the final result
- keep the implementation localized to the plugin code (no UI redesign needed)

## Problem Summary

Right now, partial true redaction works by replacing the selected range with invisible `X`/`x` characters before drawing the redaction block. That does destroy the original text, but it also changes text metrics and causes visible layout drift when the replacement glyphs are wider than the original letters.

This is the bug the next AI should fix.

## Important Correction To The First Draft

The first version of this handoff leaned too hard toward "outline the whole node and cut the selected range out of vectors."

That approach **does** avoid the specific "wrong word gets covered after deletion" bug, because the geometry is measured before destruction and the layout is frozen.

But it also introduces two tradeoffs that may be unacceptable for this plugin:

- the surviving non-redacted text is no longer editable text
- if implemented carelessly, the redaction fill can get applied to the entire flattened result

So the next AI should choose between two paths deliberately:

### Path A: frozen vector output

- best for strict destructive behavior
- preserves visual layout perfectly
- loses editability/copyability of the remaining text as text

### Path B: split-node reconstruction

- better if the surviving text must remain editable/copyable
- avoids width drift because no placeholder glyphs are used
- more complex because the original paragraph has to be rebuilt from fragments

For this codebase, **Path B should be the primary recommendation** unless you decide that true-redaction mode is allowed to convert the whole node to vectors.

## Current Code Anchors

These line numbers are current as of 2026-04-13 and are only meant as starting anchors.

- `plugin/code.ts:7`
  `replaceWithFiller(textNode, start, end)` replaces the selected range with `X`/`x` and sets the filler opacity to 0.
- `plugin/code.ts:36`
  `applyTrueRedaction(...)` is the current full-node destructive path. It outlines the text, unions it with redaction shapes, and flattens the result.
- `plugin/code.ts:131`
  `const selectedTextRange = figma.currentPage.selectedTextRange;`
- `plugin/code.ts:138`
  Start of the text-range-selection branch.
- `plugin/code.ts:146`
  `isPartialTrue` detects the partial true-redaction case.
- `plugin/code.ts:147`
  Current partial true-redaction branch calls `replaceWithFiller(...)`.
- `plugin/code.ts:151`
  `applyRedaction(node, preset, { start, end })` already draws the visible redaction shapes for the selected range.
- `plugin/code.ts:154`
  Full true redaction is only applied for non-partial selections.

- `plugin/utils/redaction.ts:58`
  `applyRedaction(...)` is the public geometry entry point.
- `plugin/utils/redaction.ts:69`
  `applyPartialRedaction(...)` inserts the geometric/organic shapes over or under the selected range.
- `plugin/utils/redaction.ts:189`
  `getTextRangeBoundingBoxes(...)` already measures the selected range and is the main geometry helper you should reuse.
- `plugin/utils/redaction.ts:48`
  `BoundingBox` interface used by the measurement code.

- `plugin/ui.html:3603`
  Redact button handler posts the message payload.
- `plugin/ui.html:3624`
  `trueRedaction: trueRedactionToggle.checked`

- `README.md:52`
  Known limitations section for non-standard text settings.
- `README.md:57`
  Best-practice note for left-aligned, top-aligned text.

## Important Constraint

Do **not** spend time trying to find a "better placeholder glyph" (`@`, `M`, `W`, custom width buckets, etc.). That is the wrong fix for this codebase.

The correct direction is:

- use the existing bounding-box measurement on the original text
- build destructive geometry from the original text
- stop mutating the selected text into filler characters

## Recommended Implementation

### High-level idea

For partial true redaction, do **not** delete the selected characters from the live node and then try to place the block afterward. That recreates the exact bug shown in the screenshots because the text reflows.

Instead:

1. Measure the selected range on the original text node.
2. Measure the surviving text fragments on the original layout.
3. Build new nodes for the surviving text fragments.
4. Place those fragments back at the measured original coordinates.
5. Draw the visible redaction shapes for the selected range.
6. Remove the original source node only after the replacement fragments and shapes are in place.

This avoids glyph-substitution width drift because the text is never replaced with alternate placeholder characters.

### Why this is the primary recommendation

It addresses the specific bugs already discovered:

- it does **not** rely on deleting characters and letting text reflow
- it does **not** require `X`/`x` width matching
- it does **not** apply the redaction fill to the whole text
- it keeps the surviving text as text nodes rather than flattening everything

### Hard limitation

Even with split-node reconstruction, the result will probably no longer be a **single** editable paragraph node.

That means:

- remaining text can stay editable as text fragments
- remaining text can stay copyable as text fragments
- but the original "one continuous text box" editing experience will not survive destructive partial redaction

If preserving one single editable paragraph node is a hard requirement, then true destructive partial redaction is not realistically compatible with that requirement in this Figma-plugin architecture.

## Proposed Code Changes

### 1. Remove the filler-based partial path

In `plugin/code.ts`:

- delete `replaceWithFiller(...)`
- stop calling it from the partial true-redaction branch

The selected-text branch should no longer mutate `node.characters` in order to achieve destruction.

### 2. Add a dedicated partial true-redaction helper

Add a new helper in `plugin/code.ts`, something like:

```ts
async function applyPartialTrueRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  start: number,
  end: number
): Promise<void>
```

This helper should own the partial destructive flow end-to-end.

### 3. Refactor the geometry helper so it can return text fragments, not just redaction boxes

`plugin/utils/redaction.ts:189` currently exposes `getTextRangeBoundingBoxes(...)`, which is already doing the heavy line-analysis work.

The next AI should reuse or refactor that logic so it can also return surviving text fragments around the redacted range.

Suggested new shape:

```ts
interface TextFragment {
  start: number;
  end: number;
  x: number;
  y: number;
  width: number;
  height: number;
  lineHeight: number;
}
```

Suggested new helper:

```ts
export function getPartialRedactionLayout(
  textNode: TextNode,
  start: number,
  end: number
): {
  redactionBoxes: BoundingBox[];
  survivingFragments: TextFragment[];
}
```

The important part is to compute everything from the **original** node before any destructive changes happen.

### 4. Rebuild the surviving text from clones of the original node

Inside `applyPartialTrueRedaction(...)`:

1. Call the new layout helper on the original node.
2. For each surviving fragment:
   - clone the original node
   - delete all characters outside that fragment's `[start, end)` range
   - set the clone to a sizing mode that makes placement predictable
   - place the clone at the measured `x`/`y`
3. Build the visible redaction shapes from `redactionBoxes`
4. Insert all replacement nodes into the same parent
5. Remove the original text node only after the replacement is fully built

Why clones:

- cloning preserves font/style data better than constructing new text nodes from scratch
- deleting outside the fragment range preserves styled ranges within the kept fragment
- surviving text keeps its original fill instead of inheriting the redaction fill

### 5. Build one fragment per visible segment, not one prefix node and one suffix node

This matters for wrapped text.

Do **not** assume the output can be rebuilt as:

- one prefix node
- one suffix node
- one redaction block

That only works for simple single-line cases.

Instead, create one fragment per surviving visible segment after line splitting. For example, a multiline selection may require:

- text before selection on line 1
- text after selection on line 1
- fully unaffected line 2
- text before selection on line 3
- text after selection on line 3

### 6. Keep redaction shapes separate from text fragments

This part stays important.

- visible redaction bars keep `preset.style`
- text fragments keep the original text styling from the clone
- do not union them together
- do not flatten them together
- optionally group them after creation for easier selection

This is the main reason this path avoids the "whole text turns red/black" bug.

### 7. Use the existing redaction-box path only for the visible block

The existing call:

```ts
const redactionShapes = applyRedaction(node, preset, { start, end });
```

already gives you the visible shapes using the current geometry system.

That should still happen, but it must happen against the original layout data before the source node is removed.

### Concrete pseudocode skeleton

This is not meant to be copy-paste ready, but it should be close enough that the next AI can implement the flow without rethinking the architecture.

```ts
async function applyPartialTrueRedaction(
  textNode: TextNode,
  preset: RedactionPreset,
  start: number,
  end: number
): Promise<void> {
  const parent = textNode.parent;
  if (!parent) return;

  await loadAllFontsForTextNode(textNode);

  const sourceIndex = parent.children.indexOf(textNode);
  if (sourceIndex === -1) return;

  const layout = getPartialRedactionLayout(textNode, start, end);
  const { redactionBoxes, survivingFragments } = layout;

  if (redactionBoxes.length === 0) return;

  const createdTextFragments: TextNode[] = [];
  const createdShapes: SceneNode[] = [];

  try {
    for (const fragment of survivingFragments) {
      if (fragment.start >= fragment.end) continue;

      const clone = textNode.clone();

      // Keep only the fragment text, preserving per-range styling.
      if (fragment.end < clone.characters.length) {
        clone.deleteCharacters(fragment.end, clone.characters.length);
      }
      if (fragment.start > 0) {
        clone.deleteCharacters(0, fragment.start);
      }

      // Normalize sizing before placement.
      clone.textAutoResize = 'WIDTH_AND_HEIGHT';
      clone.x = fragment.x;
      clone.y = fragment.y;

      createdTextFragments.push(clone);
    }

    // Use the existing box-generation path for visible redaction geometry.
    // If applyRedaction() inserts immediately, keep it after fragment insertion
    // or refactor it to return nodes without inserting them yet.
    const redactionShapes = applyRedaction(textNode, preset, { start, end });
    createdShapes.push(...redactionShapes);

    // Insert rebuilt text first, preserving reading order as much as possible.
    let insertIndex = sourceIndex;
    for (const fragmentNode of createdTextFragments) {
      parent.insertChild(insertIndex, fragmentNode);
      insertIndex++;
    }

    // If true-redaction placement is 'over', shapes should sit above text fragments.
    // If placement is 'under', shapes should sit below text fragments.
    // It may be cleaner to refactor applyRedaction() so insertion order is explicit.

    textNode.remove();

    const groupItems =
      preset.placement === 'under'
        ? [...createdShapes, ...createdTextFragments]
        : [...createdTextFragments, ...createdShapes];

    if (groupItems.length > 1) {
      const group = figma.group(groupItems, parent);
      group.name = 'True Redaction';
    }
  } catch (error) {
    for (const node of [...createdShapes, ...createdTextFragments]) {
      if (!node.removed) node.remove();
    }
    throw error;
  }
}
```

### Notes on the pseudocode

- The likely cleanest implementation is to refactor `applyRedaction()` so it can either:
  - return shape nodes without inserting them, or
  - accept an option controlling whether insertion is immediate

- If `applyRedaction()` keeps auto-inserting into the parent, the next AI must be careful not to duplicate insertion or produce the wrong stacking order.

- `fragment.start` and `fragment.end` in the pseudocode are still expressed in original-node character indices. If the clone-trimming logic gets awkward, convert them to fragment-local indices before trimming.

- The fragment helper should preferably provide enough geometry that the clone can be positioned directly without depending on text reflow after insertion.

- Cleanup on failure matters. Partial destructive operations are easy to leave in a half-applied state otherwise.

### Suggested helper pseudocode

```ts
function trimCloneToRange(
  sourceNode: TextNode,
  start: number,
  end: number
): TextNode {
  const clone = sourceNode.clone();

  if (end < clone.characters.length) {
    clone.deleteCharacters(end, clone.characters.length);
  }
  if (start > 0) {
    clone.deleteCharacters(0, start);
  }

  return clone;
}
```

```ts
async function loadAllFontsForTextNode(textNode: TextNode): Promise<void> {
  if (typeof textNode.fontName !== 'symbol') {
    await figma.loadFontAsync(textNode.fontName);
    return;
  }

  const seen = new Set<string>();
  const segments = textNode.getStyledTextSegments(['fontName']);

  for (const segment of segments) {
    const key = `${segment.fontName.family}__${segment.fontName.style}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await figma.loadFontAsync(segment.fontName);
  }
}
```

### 8. Factor font loading into a shared helper

There is a hidden bug risk in the current selected-text branch:

- `plugin/code.ts:143` does `await figma.loadFontAsync(node.fontName as FontName);`
- this can fail or be incomplete for mixed-font text nodes

The object-selection branch already handles mixed fonts by iterating `getStyledTextSegments(['fontName'])` at `plugin/code.ts:173-180`.

Refactor that logic into one helper, for example:

```ts
async function loadAllFontsForTextNode(textNode: TextNode): Promise<void>
```

Then use it in both:

- the selected-text branch
- the object-selection branch

This will save the next AI from debugging mixed-font failures after the main feature is implemented.

### 9. Keep the full-node true-redaction path separate

Do not rewrite the full-node destructive path unless necessary.

Recommended structure:

- rename current `applyTrueRedaction(...)` to something clearer like `applyFullTrueRedaction(...)`
- add `applyPartialTrueRedaction(...)`
- branch explicitly based on whether the selection is partial

That keeps the diff easier to reason about.

## Suggested Function Breakdown

This is a suggested split, not a hard requirement.

In `plugin/code.ts`:

- `loadAllFontsForTextNode(textNode)`
- `applyFullTrueRedaction(textNode, redactionShapes, preset)` or keep current name
- `applyPartialTrueRedaction(textNode, preset, start, end)`

In `plugin/utils/redaction.ts`:

- keep `applyRedaction(...)` as the visible-shape source of truth
- reuse/refactor `getTextRangeBoundingBoxes(...)` into a richer partial-layout helper
- only move code there if the new helper becomes too large

## Guardrails / Product Decisions

### Treat true redaction as destructive

The plugin already communicates this:

- `plugin/code.ts:159` notifies `"True redaction applied (destructive)"`

That means it is acceptable if the original source node is destroyed and replaced.

### Preserve editability of surviving text if possible

The surviving text should preferably remain editable as text fragments, not vectors.

But do not promise that the result will stay one continuous editable paragraph node.

### UI changes are probably unnecessary

The existing UI already sends:

- `placement`
- `shapeType`
- `brushStyle`
- `brushAngled`
- `trueRedaction`
- style options

from `plugin/ui.html:3619-3632`.

Unless the implementation reveals a true-redaction-specific setting that is absolutely required, keep the UI unchanged.

## Risks And What To Watch

### 1. Boolean subtraction may over-cut if mask padding is too large

This only applies if the next AI falls back to the vector-cut path.

### 2. Fragment clones may render slightly differently at cut boundaries

Because kerning/ligatures can depend on neighboring characters, the edge glyphs of a fragment may render slightly differently once isolated from the original paragraph.

This is still usually a better tradeoff than width drift from placeholder glyphs, but it should be tested.

### 3. Existing README limitations still apply

The geometry code already documents limitations for:

- center/right alignment
- vertical alignment
- unusual spacing/layout settings

See `README.md:52-57`.

Do not promise pixel-perfect behavior outside those constraints unless the implementation actually fixes them.

### 4. Multi-line partial selections must be tested

The new fragment-building code must honor all affected lines, not just the first one.

### 5. Mixed fonts are easy to miss

Refactor font loading before or during the feature work.

## Manual QA Checklist

Run these manually in Figma after building.

### Core

- Partial true redaction of a middle word in a paragraph does not shift the following text horizontally.
- Partial true redaction of the first word in a line works.
- Partial true redaction of the last word in a line works.
- Partial true redaction across multiple wrapped lines works.
- Full-node true redaction still works exactly as before.
- Normal non-true redaction still works exactly as before.

### Styling

- Geometric redaction still works.
- Organic redaction still works visually.
- Stroke options still work.
- Corner radius still works for visible shapes.

### Text/layout edge cases

- Mixed-font text node does not throw a font-loading error.
- Uppercase/lowercase content no longer matters because there is no filler logic.
- Left/top aligned text remains the primary accuracy target.
- Center/right aligned text is no worse than before.

### Security / destruction

- Copy/paste from the resulting redacted object does not reveal the original redacted text.
- Exported output does not contain the original selected characters in editable form.
- The original text node is gone or no longer contains the redacted content in the partial true-redaction path.
- The surviving visible text still exists as text nodes rather than one flattened vector, unless the fallback vector path was intentionally chosen.

## Acceptance Criteria

The task is done when all of the following are true:

- no partial true-redaction path uses `X`, `x`, `@`, `M`, `W`, or any other placeholder glyph substitution
- partial true redaction no longer causes obvious layout drift in surrounding text
- the resulting redacted output is destructive for the selected content
- the surviving visible text does not inherit the redaction fill
- the full-node true-redaction path still works
- no UI changes were needed unless a real blocker was discovered

## Nice-To-Have But Not Required

If the implementation is stable and there is time left:

- add a short note to `README.md` clarifying that true redaction vectorizes content and may reduce editability
- add a code comment near the partial true-redaction branch explaining why filler glyphs were intentionally removed

## Fallback Option If Split-Node Reconstruction Proves Too Fragile

If the fragment-based plan becomes unworkable because of Figma text-layout edge cases, the fallback is the original vector-cut approach:

1. measure everything on the original node
2. outline the original node
3. remove the selected range from vector geometry
4. keep the visible redaction shapes separate
5. do **not** recolor the surviving text geometry with the redaction fill

Use this only if you explicitly accept the tradeoff that the surviving text is no longer editable text.

## What Not To Do

- Do not build a symbol-width lookup system.
- Do not add a custom placeholder font.
- Do not spend time tuning `M`/`W`/`@` heuristics.
- Do not rewrite the whole redaction geometry engine unless blocked.
- Do not redesign the UI before proving a backend blocker exists.

## Build Command

From `plugin/package.json`:

```bash
cd plugin
npm run build
```

There are no automated tests in the repo right now, so expect manual QA in Figma.
