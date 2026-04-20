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
  - Full beginner guide: see [Custom Rules — Beginner Guide](#custom-rules--beginner-guide) below.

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


---

# Custom Rules — Beginner Guide

Custom rules let the Auto-Redaction scanner catch things the built-in detectors miss: project codes, internal IDs, unusual phone formats, company secrets, and so on.

**No regex knowledge needed.** Most rules can be built with the simple modes below.

## How to open the editor

1. Open the plugin in Figma.
2. Click the **Auto** tab.
3. Scroll to **Custom Rules** → click **Manage**.

## Pick a match mode

Start with the simplest one that does the job. The top three modes need **no special characters** — just type the word or phrase.

| Mode | Use when you want to match… | Example | Matches |
|---|---|---|---|
| **Exact word** ⭐ | A whole word | `confidential` | "confidential" (not "confidentially") |
| **Contains text** ⭐ | Any phrase, anywhere | `internal only` | any text containing "internal only" |
| **Starts with** ⭐ | A prefix | `ACME-` | "ACME-123", "ACME-foo" |
| Any of | Several patterns at once | `cat` / `dog` | "cat" or "dog" |
| Single regex | A custom pattern | `PRJ-\d+` | "PRJ-2048", "PRJ-77" |

⭐ = beginner-friendly. Pick these first.

## Your first rule (30 seconds)

Goal: flag the word **Confidential** in any casing.

1. **Name**: `Confidential marker`
2. **Match mode**: `Exact word`
3. **Patterns**: `Confidential`
4. **Flags**: `i`  *(makes it case-insensitive)*
5. **Confidence**: `0.9`
6. Click **Add rule** → re-run **Scan**.

Done. That's a working rule.

## More examples

### Project codes like `PRJ-2048`

Use the built-in template: **Start from template → Project code (PRJ-1234)**. Fields auto-fill. Click **Add rule**.

### Employee IDs like `ACME-E-12345`

1. **Match mode**: `Starts with`
2. **Patterns**: `ACME-E-`
3. **Category**: `gov-id`
4. **Confidence**: `0.95` → **Add rule**.

### A list of secret labels

1. **Match mode**: `Any of these patterns (one per line)`
2. **Patterns**:
   ```
   api key
   secret token
   private key
   ```
3. **Flags**: `i` → **Add rule**.

## The fields, explained

- **Name** — label shown in the list. Free text.
- **Match mode** — see table above.
- **Patterns** — the text to match. In *Any of* mode, one per line.
- **Category** — groups rules in the scan results. Pick any: `contact`, `secret`, `financial`, `gov-id`, `personal`, `custom`.
- **Flags** — regex options. Most common: `i` (case-insensitive). You can skip this field unless you need it.
- **Confidence** — how sure you are (0 to 1):
  - `≥ 0.9` → auto-checked in results
  - `0.6 – 0.89` → shown, unchecked
  - `< 0.6` → hidden (toggle **Show low-confidence** to see)

## Test it live

The **Test against sample text** box highlights matches as you type your pattern. Use it to:

- Confirm your rule catches what you want (blue highlights).
- Catch over-matching (fires on innocent text → tighten).
- Catch under-matching (misses variants → add more lines in *Any of*).

If you see **"Invalid pattern"**, your regex has a typo. Switch to a simpler mode if you don't need regex.

## Only if you need regex

Skip this section unless **Exact word / Contains / Starts with / Any of** can't do the job.

Regex is a mini-language for patterns. The essentials:

| Symbol | Meaning | Example matches |
|---|---|---|
| `\d` | any digit | `\d\d\d` → "123" |
| `\w` | letter, digit, or underscore | `\w+` → "hello" |
| `.` | any character | `a.c` → "abc", "a-c" |
| `+` | one or more | `\d+` → "5", "999" |
| `{n}` | exactly n | `\d{4}` → "2025" |
| `\b` | word boundary | `\bcat\b` → "cat" (not "category") |
| `[a-z]` | any lowercase letter | — |
| `a\|b` | a or b | `cat\|dog` |

**Tip:** prefer *Any of* with several simple lines over one giant regex. Easier to read, easier to fix.

**Handy patterns:**

| Want | Pattern |
|---|---|
| Digits only | `\d+` |
| UUID | `\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b` |
| Email-like | `\b[\w.-]+@[\w.-]+\.\w{2,}\b` |
| URL | `https?://\S+` |
| US postal code | `\b\d{5}(?:-\d{4})?\b` |

## Let AI write the rule for you

Don't want to think about patterns? Ask ChatGPT, Claude, or any AI to build the rule. Paste its answer into the editor's **Test against sample text** box to verify before adding.

**Prompt template:**

> I'm using a Figma redaction plugin with custom rules. Give me a **match mode** (Exact word / Contains text / Starts with / Any of / Single regex), a **pattern**, and optional **flags** to match: *[describe what you want to catch]*. Also give me 3 sample strings that should match and 2 that shouldn't. Prefer the simplest mode that works.

**Example prompts:**

- *"Match our internal ticket IDs — they look like `OPS-` followed by 4 to 6 digits."*
- *"Catch any mention of our project codenames: Falcon, Mercury, or Orion — case-insensitive, whole word only."*
- *"Match AWS access keys — they start with `AKIA` followed by 16 uppercase letters or digits."*
- *"Catch UK postcodes like `SW1A 1AA` or `M1 1AE`."*
- *"Flag any line containing `TODO:` or `FIXME:` followed by text."*

**After pasting the AI's answer:**

1. Drop the pattern into the **Test** box with a few real examples.
2. Check that matches highlight where expected — and *don't* highlight where they shouldn't.
3. If it over- or under-matches, tell the AI what went wrong and ask it to adjust.

## Export & import

- **Export** copies your rule set as JSON to the clipboard.
- **Import** pastes a JSON rule set (replaces current rules).

JSON shape:

```json
{
  "id": "user-default",
  "name": "User rules",
  "rules": [
    {
      "id": "r_1700000000_123",
      "name": "Project code",
      "mode": "regex",
      "pattern": "\\bPRJ-\\d+\\b",
      "flags": "",
      "category": "custom",
      "confidence": 0.9,
      "enabled": true
    }
  ]
}
```

*In JSON, double every backslash: `\\d` not `\d`.*

## Troubleshooting custom rules

| Problem | Fix |
|---|---|
| Nothing highlights | Pattern too strict. Try a simpler mode or start from a template. |
| Highlights too much | Add `\b` around your regex, or switch to *Exact word*. |
| "Invalid pattern" | Regex typo. Check for unmatched `(`, `[`, or stray `\`. |
| Works in test, not in scan | Confidence below 0.6. Raise it, or enable *Show low-confidence*. |
| Want to turn off without deleting | Uncheck the rule's checkbox. |

---

## Documentation

- [Release_Guide.md](Release_Guide.md) — Publishing requirements and checklist.
- [install_instructions.md](install_instructions.md) — Share dev build with testers.
- [master_test.md](master_test.md) — Full test plan.
- [graphify-out/GRAPH_REPORT.md](graphify-out/GRAPH_REPORT.md) — Code knowledge graph: 140 nodes, 17 communities, god-node index.
- [graphify-out/graph.html](graphify-out/graph.html) — Interactive graph viewer.
- [Research/](Research/) — Reference materials and initial studies.
