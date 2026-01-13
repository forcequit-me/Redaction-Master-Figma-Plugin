# Figma Redaction Plugin: Implementation Review & Critique

**Date**: 2026-01-13
**Version Reviewed**: 0.1.0 (Alpha)
**Reviewer**: Antigravity (Architect/Critic Persona)

## 🚨 Critical Architectural Findings

### 1. Imprecise Character Positioning Logic (Blocker)
**Severity**: 🔴 Critical
**File**: `plugin/utils/redaction.ts` (Lines 154-158)

The current implementation relies on a heuristic for character width estimation:
```typescript
const avgCharWidth = fontSize * 0.6;
```
**Critique**: This is fundamentally flawed for variable-width fonts (which is 99% of use cases).
- **Consequence**: Partial redactions will not align with the actual text. A "W" is much wider than an "i", but this code treats them as roughly equal.
- **Result**: Redaction blocks will appear offset, either exposing sensitive text or covering the wrong characters.
- **Recommendation**: Since Figma's API doesn't expose individual character bounds directly, you must use a different approach.
    - **Option A (Robust)**: Render the text into a hidden SVG or canvas element (if possible in UI) to measure, though difficult in sandbox.
    - **Option B (Figma Native)**: Duplicate the text node, truncate it to the desired length to measure width, then headers. This is SLOW but accurate.
    - **Option C (Simplification)**: Abandon "Partial Redaction" for MVP if accuracy cannot be guaranteed, or strictly limit it to monospaced fonts (which is too restrictive).

### 2. Destructive Hierarchy Manipulation
**Severity**: 🟠 High
**File**: `plugin/utils/redaction.ts` (Lines 165-178)

For `visible` and `negative` modes, the code re-parents the `TextNode` into a new `FrameNode`:
```typescript
frame.appendChild(textNode);
```
**Critique**:
- **Consequence**: This breaks Auto Layout structures, constraints, and potentially disconnects the node from component instances (if not handled carefully). If the user has a complex layout, your plugin destroys it by moving nodes into new frames.
- **Recommendation**:
    - **Non-Destructive Approach**: Instead of parenting the text *inside* a container, create a `RectangleNode` placed *behind* the text (for background) and group them if necessary, OR just group them in the current parent.
    - Do not move the original text node out of its current container unless absolutely necessary.

### 3. Premature Plugin Termination
**Severity**: 🟡 Medium
**File**: `plugin/code.ts` (Line 62)

The plugin calls `figma.closePlugin()` immediately after a single redaction operation.
**Critique**:
- **Consequence**: Users often want to redact multiple different parts of a document in sequence. Closing the plugin forces them to re-open it constantly.
- **Recommendation**: Remove `figma.closePlugin()` or make it an optional setting. Allow the user to keep the tool open as a floating palette.

## ⚠️ Code Quality & Maintenance

### 1. Placeholder Manifest ID
**Severity**: 🟡 Medium
**File**: `plugin/manifest.json`
ID is `1234567890123456789`.
- **Action**: Must be generated from Figma Design properties console before publishing or serious testing to avoid collisions.

### 2. Error Handling Absence
**Severity**: 🟡 Medium
**File**: `plugin/code.ts`
There is no `try/catch` block around the main execution loop.
- **Consequence**: If one node fails (e.g., locked layer, missing font), the entire plugin crashes silently or stops processing subsequent nodes.
- **Recommendation**: Wrap individual node processing in try/catch blocks and report errors to the UI (e.g., "Redacted 4 nodes, 1 failed").

## 🎨 Feature Implementation Status vs. Plan

| Feature | Plan Status | Implementation Status | Notes |
| :--- | :--- | :--- | :--- |
| **Human Redaction** | Planned | ✅ Implemented | `marker-black` preset exists with rotation/height variance logic. |
| **Digital Redaction** | Planned | ✅ Implemented | `pdf-bar` preset exists. |
| **Partial Redaction** | Planned | ⚠️ Flawed | implemented but logic is mathematically unsound. |
| **Regex Redaction** | Planned | ✅ Implemented | Logic exists in `code.ts`. |
| **Batch Operations** | Planned | ✅ Implemented | Loops through selection. |

## 💡 Recommendations for Next Steps

1.  **Refactor Measurement**: Replace `estimateTextWidth` with a text-cloning measurement strategy (create temp text node, set characters to substring, read `width`, remove temp node). This is the standard way to measure text in Figma plugins.
2.  **Fix Hierarchy**: Modify `applyVisibleMode` and `applyNegativeMode` to place a background rectangle *behind* the text within the *same parent*, rather than creating a new parent frame. Using `figma.group([bg, text], parent)` is safer than reparenting into a new frame if preserving layout isn't guaranteed.
3.  **UI Persistence**: Remove auto-close to enable "Redaction Mode" workflow.
4.  **Async/Await**: The cloning strategy for measurement might be slow for hundreds of nodes. Consider making `applyRedaction` async to yield to UI loop if needed (though Figma plugin API is synchronous for scene graph).

---
**Verdict**: The "Vibe" and presets are good, but the "Engineering" of the partial redaction engine needs a rewrite before shipping.
