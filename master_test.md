# Redaction Master — Master Test Plan

Plain-English test scenarios covering every feature plus edge cases the plugin may not currently handle. Run each section top-to-bottom.

**How to mark:** put `X` inside a box. `[x] PASS` for success, `[x] FAIL` for failure. Leave both empty if untested. Add notes under the test line if useful.

**How to log a failure:** note the test ID (e.g. `M-03`), what you did, what you expected, what happened, and whether the console showed an error (Figma desktop: `Plugins → Development → Open Console`).

**Test file prep:** create one Figma file named `Redaction QA`. Make a frame per test section so results are reproducible.

---

## 1. Selection Feedback (F-##)

- [X] PASS  [ ] FAIL  **F-01** — Open plugin with nothing selected → info bar says "No selection. Select text nodes to redact." Redact button disabled.
- [X] PASS  [ ] FAIL  **F-02** — Select a non-text node (rectangle) → info says "No text nodes selected." Redact disabled.
- [X] PASS  [ ] FAIL  **F-03** — Select one text node → info shows "1 text node(s) selected (N characters)." Redact enabled.
- [X] PASS  [ ] FAIL  **F-04** — Select 5 text nodes → count + total char count accurate.
- [X] PASS  [ ] FAIL  **F-05** — Select a frame containing 3 nested text nodes → reports 3 text nodes.
- [X] PASS  [ ] FAIL  **F-06** — Select a text node then deselect → UI updates live without re-opening plugin.
- [X] PASS  [ ] FAIL  **F-07** — Switch pages while plugin open → selection info updates.

---

## 2. Manual Redaction — Whole Node (M-##)

Default preset (PDF Black Bar) unless stated.

- [X] PASS  [ ] FAIL  **M-01** — Select one single-line text node → click Redact → black bar covers the text.
- [X] PASS  [ ] FAIL  **M-02** — Select multi-line text node (3+ lines) → one bar per line, aligned to each line's baseline.
- [X] PASS  [ ] FAIL  **M-03** — Multi-line text with descenders (g, y, p, j, q) → bars cover descenders.
- [X] PASS  [ ] FAIL  **M-04** — Select 5 text nodes at once → all 5 redacted in one action.
- [X] PASS  [ ] FAIL  **M-05** — Mixed selection (text + shape + frame) → only text nodes redacted; shapes untouched.
- [X] PASS  [ ] FAIL  **M-06** — Redact same text twice → second pass stacks on top (does not crash).
- [X] PASS  [ ] FAIL  **M-07** — Undo (Ctrl/Cmd+Z) after redact → redaction shapes removed, original text restored.
- [X] PASS  [ ] FAIL  **M-08** — Redo → redaction re-applied.
- [X] PASS  [X] FAIL **M-09** — Found inconsistent wrapping behavior seems like it depends how far something is wrapped for it to either pass or fail especially if a line is wrapping a space or not I had a slightly wider wrap and a more narrow wrap and one passed one failed so it seems to fail on narrow wraps idk. See Wrapping Bugs @wrappingbugs.png (interesting because of P-07 test [passing]).

---

## 3. Manual Redaction — Partial Text (P-##)

Enter text-edit mode in Figma and select a character range, then click Redact.

- [X] PASS  [ ] FAIL  **P-01** — Select middle of a single-line word ("he**llo** world") → only that slice covered.
- [X] PASS  [ ] FAIL  **P-02** — Select from char 0 to mid-line → redaction starts at line origin.
- [X] PASS  [ ] FAIL  **P-03** — Selection spans two lines → both lines get their correct sub-ranges covered.
- [X] PASS  [ ] FAIL  **P-04** — Selection spans three+ lines → full middle lines fully covered, partial head/tail lines correctly sliced.
- [X] PASS  [ ] FAIL  **P-05** — Zero-width selection (caret only) → nothing redacted, no crash.
- [X] PASS  [ ] FAIL  **P-06** — Select all characters (Ctrl+A) → falls back to full-node redaction.
- [X] PASS  [X] FAIL  **P-07** — Select across a line-wrap → slicing respects visual wrap, not just char indices. seems like if I nudge one pixel to the left on the bounding box it doesnt work but if I go a lot further than that it does which is weird. Its like there's a specific threshhold it has to cross for it to work which might involve spaces.

---

## 4. True Redaction (destructive) (T-##)

Toggle **True Redaction** ON before clicking Redact.

- [X] PASS  [ ] FAIL  **T-01** — Single-line, whole-node true redaction → original text gone; single flattened vector named "True Redaction".
- [X] PASS  [ ] FAIL  **T-02** — Multi-line, whole-node true redaction → one union'd flattened vector across all lines.
- [X] PASS  [ ] FAIL  **T-03** — Copy/export the result → no text layer present (cannot be copied back to text).
- [X] PASS  [ ] FAIL  **T-04** — Partial true redaction (middle of line) → surviving head/tail fragments remain editable text; redacted slice is flattened vector.
- [X] PASS  [ ] FAIL  **T-05** — Partial true redaction spanning multiple lines → unaffected middle lines preserved as one editable block (width = original).
- [ ] PASS  [X] FAIL  **T-06** — Partial true redaction at start of line (0→N) → no surviving head fragment leftover. RESULT: DELETES ENTIRE TEXT NODE 100% FAILED. Solution? Maybe dont apply the redaction unless it covers at least one character?
- [ ] PASS  [X] FAIL  **T-07** — Partial true redaction at end of line (N→end) → no surviving tail fragment. RESULT: DELETES ENTIRE TEXT NODE 100% FAILED. Solution? Maybe dont apply the redaction unless it covers at least one character?
- [X] PASS  [ ] FAIL  **T-08** — Multiple disjoint partial ranges on one node (via Auto tab approval) → handled in single destructive pass, no stale-index crashes.
- [X] PASS  [ ] FAIL  **T-09** — Undo true redaction → original text node fully restored, fragments removed.
- [X] PASS  [ ] FAIL  **T-10** — Group name of output is "True Redaction" when multiple items; otherwise node name is "True Redaction".

---

## 5. Shape Types & Brushes (B-##)

### Geometric
- [X] PASS  [ ] FAIL  **B-01** — Geometric mode → redaction shape is a rectangle.
- [X] PASS  [ ] FAIL  **B-02** — Corner radius slider 0–50 → rectangle corners round smoothly.
- [X] PASS  [ ] FAIL  **B-03** — Padding positive (+10) → bar extends past text bounds.
- [X] PASS  [ ] FAIL  **B-04** — Padding negative (−5) → bar sits inside text bounds.

### Organic brushes
- [X] PASS  [ ] FAIL  **B-05** — Switch to Organic → brush picker opens, shows all brushes (biopic, blockbuster, bubblegum, do-wop, drone, epic, grindhouse, hardboiled, heist, honky-tonk, melodrama, new-wave, noir, oil, propaganda, rom-com, screamo, screwball, shoegaze, slasher, …).
- [X] PASS  [ ] FAIL  **B-06** — Click each brush → preview updates; redaction uses that brush SVG.
- [X] PASS  [ ] FAIL  **B-07** — Toggle Angled variant → result visibly uses the angled asset.
- [X] PASS  [ ] FAIL  **B-08** — Brushes on multi-line → one stroke per line, not one squashed across all lines.
- [X] PASS  [ ] FAIL  **B-09** — Randomness 0 → identical strokes; higher → varied offset/rotation.
- [X] PASS  [ ] FAIL  **B-10** — Chaos low (~10) vs high (~90) → high = more extreme variation, low = tight.
- [X] PASS  [ ] FAIL  **B-11** — Brush on very short text (1–2 chars) → stroke still renders (not zero-width).

---

## 6. Appearance Controls (A-##)

- [X] PASS  [ ] FAIL  **A-01** — Color picker (iro.js wheel) → pick red → bar red.
- [X] PASS  [ ] FAIL  **A-02** — Hex input → paste `#00FF00` → color updates.
- [X] PASS  [ ] FAIL  **A-03** — Opacity 100 / 50 / 0 → fill opacity matches; at 0 bar invisible but still present.
- [X] PASS  [ ] FAIL  **A-04** — Placement Over vs Under → Under puts shape behind text z-order; Over puts in front.
- [ ] PASS  [X] FAIL  **A-05** — Theme follows Figma dark/light mode changes live.

---

## 7. Stroke Controls (K-##)

Enable the Stroke toggle first.

- [X] PASS  [ ] FAIL  **K-01** — Enable stroke, pick color → bar has colored outline.
- [ ] PASS  [X] FAIL  **K-02** — Stroke width 0 → no visible stroke even with toggle on. Width 20 → thick stroke. FAIL STROKE CANNOT BE 0 But stroke can be disabled at least.
- [X] PASS  [ ] FAIL  **K-03** — Alignment Inside / Center / Outside → visible difference, matches Figma's stroke alignment.
- [X] PASS  [ ] FAIL  **K-04** — Join type Miter / Bevel / Round → corner style visibly changes.
- [X] PASS  [ ] FAIL  **K-05** — Cap type on dashed strokes → dash ends render correctly (None / Round / Square / Arrow variants).
- [X] PASS  [ ] FAIL  **K-06** — Dash pattern `10, 5` → dashed. Pattern `5, 5, 1, 5` → complex dash.
- [X] PASS  [ ] FAIL  **K-07** — Invalid dash pattern (`abc`) → stroke still renders, no crash.
- [X] PASS  [ ] FAIL  **K-08** — Stroke opacity 50% → outline semi-transparent.
- [X] PASS  [ ] FAIL  **K-09** — Disable stroke toggle → outline removed, fill remains.

---

## 8. Auto Tab — Built-in Detectors (D-##)

Switch to the **Auto** tab. Prep a text node with a valid sample + an invalid look-alike, run **Scan selection**. For each: valid sample matches, invalid does not, confidence tier shown.

- [ ] PASS  [ ] FAIL  **D-01** — Email → matches `a@b.co`, `test.user+tag@domain.io`; rejects `a@b`, `@nodomain.com`.
- [ ] PASS  [ ] FAIL  **D-02** — Phone (US) → matches `(555) 123-4567`, `555-123-4567`, `5551234567`; rejects `12345`.
- [ ] PASS  [ ] FAIL  **D-03** — SSN → matches `123-45-6789`; rejects `000-00-0000`, `12-345-6789`.
- [ ] PASS  [ ] FAIL  **D-04** — Credit Card → matches `4242 4242 4242 4242` (Luhn valid); rejects `1234 5678 9012 3456` (Luhn invalid).
- [ ] PASS  [ ] FAIL  **D-05** — IBAN → matches `GB82 WEST 1234 5698 7654 32`; rejects `GB00 ABC`.
- [ ] PASS  [ ] FAIL  **D-06** — IPv4 → matches `192.168.1.1`, `10.0.0.255`; rejects `999.999.999.999`, `300.1.1.1`.
- [ ] PASS  [ ] FAIL  **D-07** — URL → matches `https://example.com/path?x=1`, `http://a.co`; rejects plain `example`.
- [ ] PASS  [ ] FAIL  **D-08** — AWS Key → matches `AKIAIOSFODNN7EXAMPLE`; rejects wrong-length uppercase string.
- [ ] PASS  [ ] FAIL  **D-09** — API Key (prefixed) → matches `sk-test_abc123XYZ…`, `pk_live_…`; rejects `apikey`.
- [ ] PASS  [ ] FAIL  **D-10** — Bearer Token → matches `Bearer eyJ…`; rejects `bearer abc` without token body.
- [ ] PASS  [ ] FAIL  **D-11** — JWT → matches real-looking 3-segment dotted token; rejects 2-segment `abc.def`.
- [ ] PASS  [ ] FAIL  **D-12** — API Key (generic) → matches high-entropy 32+ char string; rejects low-entropy `aaaaaaaaaaaa…`.
- [ ] PASS  [ ] FAIL  **D-13** — Date / DOB → matches `01/02/1990`, `1990-01-02`, `Jan 2 1990`; rejects `99/99/9999`.
- [ ] PASS  [ ] FAIL  **D-14** — Toggle individual detectors off → those categories no longer appear in results.
- [ ] PASS  [ ] FAIL  **D-15** — Scope Page vs Selection → results differ accordingly.
- [ ] PASS  [ ] FAIL  **D-16** — Scan empty page → "No matches" state, no crash.
- [ ] PASS  [ ] FAIL  **D-17** — Click a match in results → viewport scrolls + zooms to that text node, node selected.
- [ ] PASS  [ ] FAIL  **D-18** — Overlapping matches (email containing URL-like substring) → merge rules avoid double-highlighting same chars.

---

## 9. Custom Rules (C-##)

Open **Auto → Custom Rules → Manage**.

- [ ] PASS  [ ] FAIL  **C-01** — Mode Exact word, pattern `confidential` → matches "confidential", not "confidentially".
- [ ] PASS  [ ] FAIL  **C-02** — Mode Contains text, `internal only` → matches "…marked internal only."
- [ ] PASS  [ ] FAIL  **C-03** — Mode Starts with, `ACME-` → matches `ACME-123`, not `FOO-ACME-1`.
- [ ] PASS  [ ] FAIL  **C-04** — Mode Single regex, `PRJ-\d+` → matches `PRJ-42`, `PRJ-9999`.
- [ ] PASS  [ ] FAIL  **C-05** — Mode Any of, two lines (`cat` / `dog`) → matches either.
- [ ] PASS  [ ] FAIL  **C-06** — Invalid regex (`[unclosed`) → rule flagged invalid in UI, scan does not crash.
- [ ] PASS  [ ] FAIL  **C-07** — Regex with `g` or `i` flags → flags honored (case-insensitive works).
- [ ] PASS  [ ] FAIL  **C-08** — Disable a rule → its matches disappear from next scan.
- [ ] PASS  [ ] FAIL  **C-09** — Delete a rule → gone from list.
- [ ] PASS  [ ] FAIL  **C-10** — Edit an existing rule → changes persist across tab switches.
- [ ] PASS  [ ] FAIL  **C-11** — 50+ rules → UI remains responsive.

---

## 10. Rule Packs & Persistence (R-##)

- [ ] PASS  [ ] FAIL  **R-01** — Create pack "Client A" with 3 rules → close plugin → reopen → pack still there.
- [ ] PASS  [ ] FAIL  **R-02** — Close and restart Figma entirely → packs persist (via `figma.clientStorage`).
- [ ] PASS  [ ] FAIL  **R-03** — Multiple packs → each shown separately in UI.
- [ ] PASS  [ ] FAIL  **R-04** — Toggle pack on/off → rules inside activate/deactivate as a group.
- [ ] PASS  [ ] FAIL  **R-05** — Export/import packs → JSON round-trip preserves rules.
- [ ] PASS  [ ] FAIL  **R-06** — Empty pack (no rules) → scan still works, no null errors.
- [ ] PASS  [ ] FAIL  **R-07** — Pack with 200 rules → loads within a couple seconds.

---

## 11. Auto-Apply Workflow (AA-##)

- [ ] PASS  [ ] FAIL  **AA-01** — Scan → approve 3 matches across 2 nodes → Apply → all 3 redacted, toast shows correct count.
- [ ] PASS  [ ] FAIL  **AA-02** — Approve 0 matches → Apply is no-op or disabled.
- [ ] PASS  [ ] FAIL  **AA-03** — Approve matches then delete source text node before applying → failure count increments, no crash.
- [ ] PASS  [ ] FAIL  **AA-04** — Auto-Apply with True Redaction ON + multiple ranges on same node → single-pass destructive path, no stale-index errors.
- [ ] PASS  [ ] FAIL  **AA-05** — Auto-Apply with True Redaction ON, approved range covers entire node → uses full-node true path, not partial.
- [ ] PASS  [ ] FAIL  **AA-06** — Approved range indices out of bounds (text shortened after scan) → normalized/clipped, no crash.

---

## 12. Edge Cases the Plugin May Not Account For (E-##)

### Text configuration
- [ ] PASS  [ ] FAIL  **E-01** — Right-aligned text → bars may be horizontally shifted. Log how bad.
- [ ] PASS  [ ] FAIL  **E-02** — Center-aligned text → same.
- [ ] PASS  [ ] FAIL  **E-03** — Justified text → uneven inter-word spacing may mis-align bars.
- [ ] PASS  [ ] FAIL  **E-04** — Vertical align center/bottom inside auto-layout frame → vertical offset error.
- [ ] PASS  [ ] FAIL  **E-05** — Mixed fonts within one text node (bold + italic segments) → all fonts load; bars cover whole line correctly.
- [ ] PASS  [ ] FAIL  **E-06** — Mixed font sizes within one node → per-line bar heights match.
- [ ] PASS  [ ] FAIL  **E-07** — Custom line height (200%) → bars sized correctly.
- [ ] PASS  [ ] FAIL  **E-08** — Custom letter spacing (positive/negative) → bar width reflects spacing.
- [ ] PASS  [ ] FAIL  **E-09** — Vertical writing / CJK text → verify or document as unsupported.
- [ ] PASS  [ ] FAIL  **E-10** — Text with emoji (🎉 👨‍👩‍👧) → surrogate-pair indices don't desync selection ranges.
- [ ] PASS  [ ] FAIL  **E-11** — RTL text (Arabic/Hebrew) → partial range selection covers correct visual glyphs.
- [ ] PASS  [ ] FAIL  **E-12** — Bidi text (mixed LTR + RTL) → visual vs logical order of ranges.
- [ ] PASS  [ ] FAIL  **E-13** — Empty text node (0 chars) → redact skipped cleanly.
- [ ] PASS  [ ] FAIL  **E-14** — Single-char text node → bar renders, not zero-width.
- [ ] PASS  [ ] FAIL  **E-15** — Extremely long single line (1000+ chars, no wrap) → perf acceptable, bar covers entire width.
- [ ] PASS  [ ] FAIL  **E-16** — textAutoResize WIDTH_AND_HEIGHT / HEIGHT / NONE — all three redact correctly.
- [ ] PASS  [ ] FAIL  **E-17** — Text with soft hyphens or zero-width joiners → indices consistent.

### Node tree / hierarchy
- [ ] PASS  [ ] FAIL  **E-18** — Text inside locked layer → redact skipped OR temporarily unlocks. Non-destructive.
- [ ] PASS  [ ] FAIL  **E-19** — Text inside hidden layer → skipped cleanly.
- [ ] PASS  [ ] FAIL  **E-20** — Text inside Component / Instance → overrides? Component source untouched?
- [ ] PASS  [ ] FAIL  **E-21** — Text inside Variant → redact does not alter variant structure.
- [ ] PASS  [ ] FAIL  **E-22** — Text inside Auto Layout frame → inserted shapes don't break auto-layout flow.
- [ ] PASS  [ ] FAIL  **E-23** — Text rotated (45°) → bars rotate with text or land wrong? Log.
- [ ] PASS  [ ] FAIL  **E-24** — Text with transform/skew → document behavior.
- [ ] PASS  [ ] FAIL  **E-25** — Text inside group inside frame inside page → recursion finds it.
- [ ] PASS  [ ] FAIL  **E-26** — Deeply nested structure (10+ levels) → no stack overflow, finds all text.
- [ ] PASS  [ ] FAIL  **E-27** — Text node whose parent is the Page (no frame) → redact succeeds.

### Figma-specific
- [ ] PASS  [ ] FAIL  **E-28** — Missing / unloaded fonts → plugin loads async before operating; no "font not loaded" throw.
- [ ] PASS  [ ] FAIL  **E-29** — Custom fonts not installed → error surfaces gracefully, no silent wrong geometry.
- [ ] PASS  [ ] FAIL  **E-30** — Read-only file (viewer permission) → redact fails gracefully with clear toast.
- [ ] PASS  [ ] FAIL  **E-31** — Very large file (10k+ nodes, 1k+ text) → Auto-Scan Page completes in reasonable time; UI responsive.
- [ ] PASS  [ ] FAIL  **E-32** — Multiplayer: second user edits same node mid-scan → no crash, stale match fails to apply.
- [ ] PASS  [ ] FAIL  **E-33** — Switch pages mid-scan → scan completes or cancels cleanly.
- [ ] PASS  [ ] FAIL  **E-34** — Close plugin mid-operation → no dangling orphan shapes.

### Input validation
- [ ] PASS  [ ] FAIL  **E-35** — Color hex garbage (`#ZZZ`) → rejects or falls back to black.
- [ ] PASS  [ ] FAIL  **E-36** — Opacity > 1 or < 0 → clamped.
- [ ] PASS  [ ] FAIL  **E-37** — Corner radius negative → clamped to 0.
- [ ] PASS  [ ] FAIL  **E-38** — Stroke width 0 with stroke enabled → no visible stroke, no error.
- [ ] PASS  [ ] FAIL  **E-39** — Dash pattern single number → single dash length, no error.
- [ ] PASS  [ ] FAIL  **E-40** — Dash pattern trailing comma (`10, 5,`) → parsed gracefully.
- [ ] PASS  [ ] FAIL  **E-41** — Padding huge value (10000) → bar extends massively but no crash.
- [ ] PASS  [ ] FAIL  **E-42** — Randomness/Chaos sliders at extremes (0 and 100) → both work.

### UI
- [ ] PASS  [ ] FAIL  **E-43** — Resize plugin window (drag corner) → controls reflow, no overlap.
- [ ] PASS  [ ] FAIL  **E-44** — Manual → Auto → back → Manual tab state (color, preset) preserved.
- [ ] PASS  [ ] FAIL  **E-45** — Keyboard: Tab logical order; Enter submits; Esc closes popovers (brush panel, rule editor).
- [ ] PASS  [ ] FAIL  **E-46** — Click outside brush panel → panel closes.
- [ ] PASS  [ ] FAIL  **E-47** — Rapid-click Redact 10× → no duplicate runs / race condition.
- [ ] PASS  [ ] FAIL  **E-48** — Paste multi-line text into rule pattern field → handled (newlines only meaningful in Any of).

### Destructive / recovery
- [ ] PASS  [ ] FAIL  **E-49** — True redact → Ctrl+Z → original text (formatting, fills, effects) fully restored.
- [ ] PASS  [ ] FAIL  **E-50** — True redact a component Instance's text → Instance relationship preserved or cleanly detached?
- [ ] PASS  [ ] FAIL  **E-51** — Partial true redact twice on same node → second pass works or fails with clear message.
- [ ] PASS  [ ] FAIL  **E-52** — Partial true redact then undo → all fragments/shapes removed, original single text node returned.

---

## 13. Performance (Pf-##)

- [ ] PASS  [ ] FAIL  **Pf-01** — Redact 100 text nodes at once → finishes in <5 s on modern machine.
- [ ] PASS  [ ] FAIL  **Pf-02** — Auto-Scan page with 1000 text nodes → completes <10 s, no UI freeze.
- [ ] PASS  [ ] FAIL  **Pf-03** — Auto-Apply 500 matches across 200 nodes → no dropped frames on canvas.
- [ ] PASS  [ ] FAIL  **Pf-04** — Layout cache working: redact same node twice in one action → second call noticeably faster.
- [ ] PASS  [ ] FAIL  **Pf-05** — Open plugin on blank file → UI appears within 500 ms.

---

## 14. Regression Watchlist (W-##)

From `.TODO` and past bugfixes.

- [ ] PASS  [ ] FAIL  **W-01** — Extreme text wrapping (recent "extreme wrapping bugfix"): very narrow frame forcing 1 char per line still redacts correctly.
- [ ] PASS  [ ] FAIL  **W-02** — Vertical-letters / ultra-wrapped text → redaction doesn't miss lines or over-cover.
- [ ] PASS  [ ] FAIL  **W-03** — Descender handling — characters with descenders at end of line still covered.
- [ ] PASS  [ ] FAIL  **W-04** — Partial Text Selection True Redaction (see screenshot in repo): selection in middle of line, true redaction — head/tail fragments land in correct positions.
- [ ] PASS  [ ] FAIL  **W-05** — Topological Paragraph Isolation: multi-paragraph node with partial range in one paragraph only — other paragraphs unaffected.

