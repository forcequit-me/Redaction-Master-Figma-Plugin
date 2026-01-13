<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

# I am thinking about making a plugin for figma to do the type of things as seen in the photos. What do I need to know?

To build a Figma plugin that redacts text into blocks and toggles text styles like in your screenshots, you need to be comfortable with the Figma Plugin API, basic web tech (HTML/CSS/JS or TS), and how to work with TextNodes and selections.[^1][^2]

## Understand Figma’s plugin model

- Figma plugins are just HTML/CSS/JS (or TypeScript) that run in a sandboxed iframe and talk to the Figma document via the Plugin API.[^3][^1]
- You configure the plugin in a `manifest.json` (name, menu commands, permissions, what UI file to load).[^1][^3]


## Core APIs you’ll use

- **Selection \& traversal**: `figma.currentPage.selection` and walking the node tree to find `TEXT` nodes that you want to redact or style.[^2][^3]
- **TextNode**: read and modify `characters`, and text properties like `fills`, `fontSize`, `fontName`, `textDecoration`, etc., often via `getStyledTextSegments` when ranges differ.[^4][^2]


## Implementing redaction-like effects

- You can emulate the black stripes by replacing text with placeholder characters, using a redacted-style font, or drawing rectangles over the text, similar to existing “Redact”/“Redacted” approaches.[^5][^6][^7]
- For more control, create rect layers on top of text frames that match width/height and apply a solid fill; your plugin would generate these for all selected text nodes.


## Implementing style toggles (underline, etc.)

- Mirror what your JS example does with `classList` by toggling text properties on nodes: e.g., check if a TextNode already has `textDecoration === "UNDERLINE"` and then switch between `"NONE"` and `"UNDERLINE"`.[^2]
- For other styles, toggle `fontName.style` (e.g., Regular/Bold), `textCase`, or `fills`, using batch updates over the selection to keep it fast.[^4][^2]


## Practical setup and learning path

- Set up a basic plugin using Figma’s starter template and typings, then add a minimal UI with buttons like “Redact selection” and “Toggle underline”.[^3][^1]
- Work through one focused tutorial on a text‑review or text‑search plugin; these show end‑to‑end wiring from UI to modifying text nodes, which is almost the same pattern you’ll use.[^8][^1]

If you want, next step can be: outline the exact feature list you want, and a starter project structure (files + sample TypeScript code) can be drafted around that.
<span style="display:none">[^10][^11][^12][^9]</span>

<div align="center">⁂</div>

[^1]: https://dev.to/geekygeeky/how-we-built-a-figma-plugin-in-300-lines-of-code-4l24

[^2]: https://developers.figma.com/docs/plugins/api/TextNode/

[^3]: https://figscreen.com/how-to-develop-a-figma-plugin/

[^4]: https://codingmall.com/knowledge-base/25-global/1718-how-do-i-use-the-figma-rest-api-to-fetch-and-manipulate-text-node-properties

[^5]: https://www.figma.com/community/plugin/1443097911086563610/redact

[^6]: https://www.figma.com/fonts/redacted/

[^7]: https://www.smashingmagazine.com/2020/10/speed-up-workflow-figma-plugins/

[^8]: https://www.youtube.com/watch?v=fUpGui_3ltI

[^9]: 696561d0eb97360000000221.jpg

[^10]: 69656240eb97360000000233.jpg

[^11]: https://www.figma.com/fonts/redacted-script/

[^12]: https://www.linkedin.com/posts/florian-goertzen_how-to-easily-redact-text-in-figma-1-activity-7282652348630380544-wiUC

