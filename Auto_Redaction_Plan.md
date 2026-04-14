# Auto Redaction — Implementation Plan

Plan derived from `Auto Redaction Research.md`. Target: Figma plugin scans selected/page text nodes, detects PII/secrets, applies existing redaction pipeline.

## Scope

v1 = deterministic regex detectors + user rule packs + preview/confirm UI. No ML/NER in v1 (defer to v2).

## Architecture

```
UI (Auto tab)
  → code.ts msg "auto-scan"
    → detectors.ts (run built-in + user rules on text nodes)
    → returns DetectionResult[] { nodeId, start, end, category, confidence, ruleId }
  → UI preview list (checkbox per match)
  → code.ts msg "auto-apply" with approved matches
    → reuse applyRedaction / applyPartialTrueRedaction per match
```

Reuse existing `applyRedaction`, `applyPartialTrueRedaction`, `getPartialRedactionLayout`. No redaction-geometry changes needed.

## New Files

- `plugin/utils/detectors.ts` — regex registry + scanner.
- `plugin/utils/rulePacks.ts` — storage + schema for user rule packs (JSON).
- `plugin/utils/autoScan.ts` — traverse nodes, run detectors, merge spans.

## Built-in Detectors (v1)

Each = `{ id, category, regex, validator?, confidence, defaultEnabled }`.

| id | category | pattern source |
|----|----------|----------------|
| email | contact | `\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b` /i |
| phone-us | contact | `(?:\+?1[\s.-]?)?(?:\(\d{3}\)\|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}` |
| ssn | gov-id | `\b\d{3}-\d{2}-\d{4}\b` |
| credit-card | financial | 13–19 digit groups + Luhn validator |
| iban | financial | ISO 13616 regex |
| ipv4 | network | standard octet regex |
| url | network | `https?://\S+` |
| api-key-generic | secret | high-entropy 32+ char alnum, entropy ≥4.0 |
| aws-key | secret | `AKIA[0-9A-Z]{16}` |
| bearer-token | secret | `(?i)bearer\s+[A-Za-z0-9\-._~+/]+=*` |
| jwt | secret | `eyJ[\w-]+\.[\w-]+\.[\w-]+` |
| date-dob | personal | `\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b` (low conf) |

Luhn + entropy helpers in `detectors.ts`.

## User Rule Packs

Schema:

```ts
interface UserRule {
  id: string;
  name: string;
  mode: 'regex' | 'exact' | 'contains' | 'startsWith';
  pattern: string;
  flags?: string;
  category: string;
  confidence: number; // 0-1
  enabled: boolean;
}
interface RulePack {
  id: string;
  name: string;
  rules: UserRule[];
}
```

Persist via `figma.clientStorage` (per-user) + optional `root.setPluginData('autoRedactionPacks', json)` for file-scoped. Export/import JSON from UI.

## Scan Pipeline

1. Collect text nodes: `getTextNodes(selection)` or whole-page if selection empty.
2. For each node: read `characters`, run each enabled detector → raw matches.
3. Merge overlapping spans per node (keep highest confidence, prefer built-in over user on tie).
4. Apply allowlist (drop `lorem`, `example.com`, `test@…`, `555-0100` NANP reserved, etc).
5. Return `DetectionResult[]` grouped by node.

## Confidence Tiers

- ≥ 0.9: auto-select in preview.
- 0.6–0.9: shown, unchecked by default.
- < 0.6: hidden unless "show low confidence" toggle on.

## UI Changes (`ui.template.html`)

New "Auto" tab next to existing manual controls. Two-step flow: **Scan → Review → Apply**.

### Step 1: Scan config
- Scope selector: Selection / Page / All Pages.
- Preset selector: Strict / Balanced / Custom.
- Category checkboxes (built-ins + enabled user packs).
- "Scan" button → sends `auto-scan`.

### Step 2: Review panel (mandatory gate before apply)
Shown after scan. No redaction applied yet — purely preview.

- Header: total match count, grouped by category (e.g. "3 emails, 2 SSNs, 1 API key").
- "Select all" / "Deselect all" / "Select high-confidence only" buttons.
- Filter: category dropdown + confidence slider + search box.
- Toggle: "Show low-confidence matches" (default off).
- Match list, grouped by node (collapsible):
  - Per-match row: checkbox, category badge, confidence %, snippet with matched span highlighted (`...name: █████@domain.com ...`).
  - Hover/click row → Figma `figma.viewport.scrollAndZoomIntoView([node])` + temporary selection highlight so user sees match in canvas.
  - Right-click row: "Ignore this match", "Add to allowlist", "Never flag this text" (persist per-file).
- Live redaction preview: on row hover, overlay a faint preview shape on canvas at the match's geometry (reuse `getPartialRedactionLayout` bounds). Non-destructive — removed on unhover.
- Count footer: "N of M matches selected".
- Buttons: "Back to config", "Apply N redactions", "Cancel".

### Step 3: Apply
Confirmation toast → runs apply flow on approved matches only. Undo in single history step (wrap in `figma.commitUndo()` boundaries).

### Rule pack editor (separate modal)
List / add / edit / delete / import / export / test-against-sample-text.

## Messages (code.ts ↔ ui)

- `auto-scan` { scope, enabledDetectors, userPackIds } → `auto-scan-result` { matches[] }.
- `auto-focus-match` { nodeId, start, end } → scrolls viewport + highlights (review hover).
- `auto-preview-match` { nodeId, start, end } / `auto-preview-clear` → non-destructive canvas overlay.
- `auto-apply` { approvedMatches, preset }.
- `auto-ignore` { nodeId, text } → add to per-file ignore list.
- `rule-packs-get/set/import/export`.

## Apply Flow

For each approved match sorted **descending by `start`** per node (avoid index shift):

```
await loadAllFontsForTextNode(node);
if (match.start === 0 && match.end === node.characters.length) {
  applyRedaction(node, preset);
  if (trueRedaction) applyFullTrueRedaction(node, shapes, preset);
} else if (trueRedaction) {
  await applyPartialTrueRedaction(node, preset, match.start, match.end);
} else {
  applyRedaction(node, preset, { start: match.start, end: match.end });
}
```

Caveat: partial-true redaction replaces node → subsequent matches on same node become stale. Strategy: when trueRedaction + multiple matches on one node, process all at once by extending `applyPartialTrueRedaction` to accept an array of ranges, or apply non-destructive overlays for multi-match cases in v1 and document trade-off.

## Allowlist

Static list in `detectors.ts`: `lorem ipsum`, `example.com`, `test.com`, `noreply@`, reserved phone blocks (`555-01xx`), `0000-0000-0000-0000`, etc. User-editable in rule pack UI.

## Testing

- Unit: Luhn, entropy, each regex against positive/negative fixtures (`plugin/utils/__tests__/detectors.test.ts` if test harness exists — check `package.json`; else manual fixtures file).
- Manual: Figma file with synthetic PII text nodes covering each category.
- Edge: multi-line text, styled segments, emoji, CJK, RTL.

## Phased Delivery

**Phase 1** — detectors.ts + built-in regex + Luhn/entropy + allowlist + unit tests.
**Phase 2** — autoScan.ts + scan msg + minimal UI list (no apply yet).
**Phase 3** — apply flow reusing existing redaction (non-destructive first).
**Phase 4** — true-redaction multi-range support.
**Phase 5** — user rule packs UI + clientStorage persistence + JSON import/export.
**Phase 6** — presets (Strict/Balanced/Custom) + allowlist editor.
**Phase 7 (v2)** — optional NER via external API for names/addresses, behind user-supplied key.

## Open Questions

1. External NER call allowed by plugin's privacy posture? (affects v2)
2. Whole-file / all-pages scope needed in v1 or Selection/Page sufficient?
3. Should user rule packs be file-scoped, user-scoped, or both?
4. Partial-true redaction w/ multiple ranges per node — extend API or fallback to overlay?
