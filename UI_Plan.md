## Part 2 — UI / Visual Design

Goal: match Figma's native panel look. Current UI uses a teal primary (`#0887A0`) rather than Figma's blue (`#18A0FB`) — keeping teal is a deliberate brand choice; everything below assumes that and focuses on layout/hierarchy/native feel.

### 2.1 What already matches native Figma

- Dark-mode palette variables in [ui.template.html:2-33](plugin/ui.template.html:2) — bg/text/border tokens mirror Figma's.
- 11/12px Inter type scale, 4/8/12/16 spacing grid — correct.
- Slider styling (`figma-custom-row`) with 28px height, 6px track, round thumb — close to native.
- Section labels in 11px bold with secondary labels in 11px normal — native pattern.

### 2.2 Gaps — apply before Auto-redaction menu ships

**Theme tokens.** `figma.showUI` is called with `themeColors: true` ([code.ts:8](plugin/code.ts:8)), but `:root` hardcodes dark values. Switching to light theme will break. Move palette to Figma-provided CSS variables:

```css
:root {
  --figma-color-bg: var(--figma-color-bg, #2c2c2c);
  --figma-color-text: var(--figma-color-text, #fff);
  /* ...etc */
}
```

Figma injects `--figma-color-*` automatically when `themeColors: true`. Fallbacks keep current dark look if those vars aren't present.

**Primary button.** `button#redactBtn` is styled; `button#autoApplyBtn` isn't — it falls through to the generic `button { ... }` base at [ui.template.html:561](plugin/ui.template.html:561). Auto tab's primary action should get the same teal treatment. Extract a `.btn-primary` class and apply to both.

**Secondary buttons.** Auto tab has a grid of unstyled buttons: `Scan`, `Select all`, `High conf only`, `Deselect all`, `Manage`, `Add rule`, `Export`, `Import`. They render as default-browser buttons inside figma's native panel. Add:

```
.btn-secondary {
  height: 28px;
  padding: 0 10px;
  background: transparent;
  border: 1px solid var(--figma-color-border);
  border-radius: 2px;
  color: var(--figma-color-text);
  font-size: 11px;
}
.btn-secondary:hover { border-color: var(--figma-color-border-hover); }
```

Apply to all 8 ad-hoc buttons. `Scan` at [ui.template.html:1253](plugin/ui.template.html:1253) should also lose its default styling.

**Segmented control for Core Behavior.** The Redact/Highlight + Digital/Organic pair uses two 32px toggle buttons side by side. Native Figma uses a segmented control (single bordered container, internal divider, pressed-state on active segment). Replace the two buttons per pair with:

```
[ Redact | Highlight ]   [ Digital | Organic ]
```

Single border, no gap between halves, active half filled with `#3C606D` (matches current `.is-active` teal). Reduces visual weight and matches Figma's property-panel idiom.

**Auto tab section dividers.** Sections are separated by margin only. Native Figma uses 1px `--figma-color-border` lines between major sections in right-panel idioms. Add `<div class="section-divider"></div>` helper and insert between Scope / Detectors / Custom Rules / Review Matches.

**True Redaction toggle styling.** The destructive-action checkbox ([ui.template.html:1230-1235](plugin/ui.template.html:1230) and [1358-1363](plugin/ui.template.html:1358)) uses `accent-color: #c44;` but stays as a browser checkbox. Native Figma has no pattern for destructive toggles — design decision to make:
- Option 1: leave as checkbox, add a small warning icon + red label text to reinforce "destructive".
- Option 2: convert to the same `.dynamic-toggle-btn` pattern with a red `.is-active` state (e.g. `#8B2E1C` background when on).
- Option 3 (recommended): replace with a native Figma-style switch (pill, 28×16px, grey off / red on).

Both Manual and Auto tabs should share whichever component is chosen — currently they duplicate markup.

**Icon consistency.** The eye icon (`.visibility-toggle`) at [ui.template.html:1109](plugin/ui.template.html:1109) and [1144](plugin/ui.template.html:1144) is duplicated inline with raw SVG paths. Extract to a single reusable `<svg>` symbol or a sprite, to keep icon rendering consistent once the Auto-redaction menu grows.

### 2.3 Auto-redaction specific (future work, captured here so it's not forgotten)

These don't need doing now but should land together when you design the Auto panel properly.

**Detector list ([ui.template.html:1258](plugin/ui.template.html:1258)).** Currently a flat list of rows with name + category badge on the right. Native Figma would group by category (Identity, Finance, Infra, Custom) with collapsible headers using the disclosure-triangle pattern (`▸` → `▾`).

**Match review ([ui.template.html:1353](plugin/ui.template.html:1353)).** `.auto-match-list` renders flat with per-node group headers. Looks close but:
- Node group header is 10px tertiary text — bump to 11px secondary for scannability.
- The confidence value (`.conf`) on the right should be a small pill (same style as `.badge`) rather than plain text, for visual alignment.
- "Snippet" hit-highlight (`.hit`) uses solid primary teal — hard to read. Use teal with 30% opacity background + full-opacity text, like Figma's search-highlight style.

**Rule editor ([ui.template.html:1267](plugin/ui.template.html:1267)).** Currently opens inline inside the Auto tab — pushes everything down. Native Figma would open this as a secondary panel (slide in from the side) or a modal. Scope for the Auto-menu redesign pass.

**Scope control ([ui.template.html:1249](plugin/ui.template.html:1249)).** `<select>` + `<button>` side by side with mismatched heights. Make the select full-width, move "Scan" into the button group at the bottom of the panel alongside "Apply N redactions" (or promote Scan to match the primary style of Apply, since it's the main CTA before any matches exist).

**Low-confidence toggle ([ui.template.html:1350](plugin/ui.template.html:1350)).** Plain checkbox with inline label; move to the secondary-button styling above and add a `(N hidden)` count so users know what they're filtering out.

### 2.4 Quick wins (small, do anytime)

- Collapse inline `style="..."` attrs in `ui.template.html` into the stylesheet. Lots of one-offs at [1021](plugin/ui.template.html:1021), [1026](plugin/ui.template.html:1026), [1107](plugin/ui.template.html:1107), [1230](plugin/ui.template.html:1230), [1263](plugin/ui.template.html:1263), [1308](plugin/ui.template.html:1308), [1335](plugin/ui.template.html:1335), [1344](plugin/ui.template.html:1344), [1349](plugin/ui.template.html:1349), [1356](plugin/ui.template.html:1356) — makes the template hard to audit visually.
- Corner-radius on buttons is inconsistent: global `button` = 6px, `.color-picker-save-btn` / cancel = 2px, inputs = 2px. Pick one (2px matches native Figma) and apply uniformly.
- Tab bar at [ui.template.html:1012](plugin/ui.template.html:1012) uses a 2px underline for active. Native uses underline too — this is fine. But `:hover` has no state — add subtle `color: var(--figma-color-text)` on hover.

---

## Execution order

1. Part 1.1 + 1.2 + 1.3 together (they share the layout-computation surface). Land behind manual verification against the benchmark fixture.
2. Part 1.4 (cleanup) once 1.1 is confirmed stable.
3. Part 1.5 one-off cleanups, confirm each with owner.
4. Part 2.2 (theme tokens, primary/secondary button styles, segmented control, section dividers) before designing Auto-redaction properly.
5. Part 2.3 alongside the Auto-redaction UI redesign pass.
6. Part 2.4 opportunistically.
