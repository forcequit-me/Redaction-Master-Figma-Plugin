# Figma Redaction Plugin: Complete Project Plan

## 🎯 Project Overview

A Figma plugin that applies various redaction styles to text nodes, supporting human-style redactions (marker-like, organic), digital redactions (clean, precise), and different block styles with both visible and negative (inverse) text options.

---

## 📋 Feature List

### Core Features (MVP)

#### 1. **Redaction Modes**
- **Human Style Redactions**
  - Marker stroke effect (slightly uneven, organic)
  - Tape/label effect (soft edges, subtle rotation)
  - Hand-drawn black bar simulation
  - Slight variation in width/height for realism
  - Optional blur/soft edges
  
- **Digital Style Redactions**
  - Clean, pixel-perfect black bars
  - Consistent corner radius
  - Tight, uniform spacing
  - PDF-style redaction blocks
  - Wireframe/UI kit aesthetics

#### 2. **Text Treatment Options**
- **Visible Text Mode**: Text remains readable with background blocks
- **Negative Text Mode**: Dark background with light text (inverted)
- **Hidden Text Mode**: Text replaced with placeholder characters or fully covered
- **Outline Text Mode**: Convert text to outlines for more graphic control

#### 3. **Block Style Presets**
- Marker redaction (irregular, organic)
- PDF black bar (clean, uniform)
- Label block with negative text
- Highlight block (semi-transparent)
- Censored bar (opaque, tight-fitting)
- Privacy redaction (rounded, soft)

#### 4. **Customization Options**
- Color picker for redaction fill
- Opacity control (0-100%)
- Corner radius adjustment
- Padding/margin controls
- Rotation variance (for human style)
- Text color override

### Enhanced Features (Phase 2)

- **Batch Operations**: Apply to multiple text nodes at once
- **Style Saving**: Save custom redaction presets
- **Smart Detection**: Auto-detect PII (emails, phone numbers, SSN)
- **Undo/Redo Stack**: Easily revert redactions
- **Export Options**: Export just redacted elements
- **Animation Support**: Subtle reveal/hide animations
- **Pattern Support**: Diagonal lines, dots, custom patterns

### Advanced Features (Phase 3)

- **Variable Integration**: Use Figma variables for redaction colors
- **Component Variants**: Create redaction component sets
- **Style Syncing**: Sync with team libraries
- **Keyboard Shortcuts**: Quick apply common redactions
- **Selection Memory**: Remember last used settings
- **Context Menu Integration**: Right-click to redact

---

## 🏗️ Technical Architecture

### File Structure
```
figma-redaction-plugin/
├── manifest.json              # Plugin configuration
├── ui.html                    # Plugin UI interface
├── ui.js                      # UI logic and interactions
├── code.ts                    # Main plugin logic (TypeScript)
├── styles.css                 # UI styling
├── types/
│   └── figma.d.ts            # Figma API type definitions
├── utils/
│   ├── redaction.ts          # Redaction logic
│   ├── textProcessing.ts     # Text manipulation utilities
│   └── presets.ts            # Style preset configurations
└── assets/
    └── icons/                # UI icons
```

### Key API Endpoints to Use

#### Text Node APIs
```typescript
// Core text manipulation
figma.currentPage.selection
node.characters
node.fills
node.fontSize
node.fontName
node.textDecoration

// IMPORTANT: For handling text with mixed styles (different fonts, sizes, colors)
// Use getStyledTextSegments() to get ranges with consistent styling
node.getStyledTextSegments(['fontName', 'fontSize', 'fills', 'textDecoration'])
// Returns array of segments with start, end, and requested properties

// Node creation
figma.createRectangle()
figma.group()
```

#### Style Properties
```typescript
// Fill and appearance
node.fills = [{ type: 'SOLID', color: { r, g, b }, opacity }]
node.strokes
node.strokeWeight
node.cornerRadius
node.effects // for shadows, blur

// Layout
node.x, node.y
node.width, node.height
node.rotation
```

---

## 🎨 Preset Configuration System

### Preset Data Structure
```typescript
interface RedactionPreset {
  id: string;
  name: string;
  category: 'human' | 'digital';
  textMode: 'visible' | 'negative' | 'hidden' | 'outline';
  style: {
    fillColor: RGB;
    fillOpacity: number;
    textColor?: RGB;
    textOpacity?: number;
    cornerRadius: number;
    padding: { top: number; right: number; bottom: number; left: number };
    strokeWeight?: number;
    strokeColor?: RGB;
    effects?: Effect[];
    rotationVariance?: number; // for human style
    heightVariance?: number;   // for human style
  };
}
```

### Example Presets
```typescript
const PRESETS: RedactionPreset[] = [
  {
    id: 'marker-black',
    name: 'Marker Redaction',
    category: 'human',
    textMode: 'hidden',
    style: {
      fillColor: { r: 0, g: 0, b: 0 },
      fillOpacity: 0.85,
      cornerRadius: 2,
      padding: { top: 2, right: 4, bottom: 2, left: 4 },
      rotationVariance: 2,
      heightVariance: 3,
      effects: [{ type: 'DROP_SHADOW', blur: 1 }]
    }
  },
  {
    id: 'pdf-bar',
    name: 'PDF Black Bar',
    category: 'digital',
    textMode: 'hidden',
    style: {
      fillColor: { r: 0, g: 0, b: 0 },
      fillOpacity: 1,
      cornerRadius: 0,
      padding: { top: 0, right: 0, bottom: 0, left: 0 }
    }
  },
  {
    id: 'label-negative',
    name: 'Label Block (Negative)',
    category: 'digital',
    textMode: 'negative',
    style: {
      fillColor: { r: 0.1, g: 0.1, b: 0.1 },
      fillOpacity: 1,
      textColor: { r: 1, g: 1, b: 1 },
      textOpacity: 1,
      cornerRadius: 4,
      padding: { top: 4, right: 8, bottom: 4, left: 8 }
    }
  }
];
```

---

## 🔨 Implementation Plan

### Phase 1: Foundation (Week 1)
**Goal**: Get basic plugin working with simple redactions

1. **Setup Development Environment**
   - Install Figma Desktop app
   - Set up TypeScript project with Figma typings
   - Create basic manifest.json
   - Build minimal UI with one button

2. **Implement Core Selection Logic**
   - Detect selected text nodes
   - Traverse node tree to find all TEXT nodes
   - Handle empty selections gracefully
   
3. **Build Basic Rectangle Overlay**
   - Create rectangle node over text
   - Match text node dimensions
   - Apply solid black fill
   - Group rectangle with text

4. **Create Simple UI**
   - "Redact Selection" button
   - Show count of selected text nodes
   - Basic error handling and feedback

### Phase 2: Style System (Week 2)
**Goal**: Add multiple redaction styles and presets

1. **Build Preset System**
   - Create preset data structure
   - Implement preset loader
   - Add 3-5 initial presets (marker, PDF, label)
   
2. **Implement Text Modes**
   - Visible text (background only)
   - Negative text (inverse colors)
   - Hidden text (full coverage)
   
3. **Add Human-Style Variations**
   - Random rotation within bounds
   - Height/width variance
   - Multiple overlapping rectangles
   - Soft edges with blur effects

4. **Enhance UI**
   - Preset selector dropdown
   - Preview thumbnails
   - Category filters (human/digital)

### Phase 3: Customization (Week 3)
**Goal**: Allow user customization and fine-tuning

1. **Add Customization Controls**
   - Color picker for fill
   - Opacity slider
   - Corner radius control
   - Padding adjustments
   
2. **Implement Custom Presets**
   - Save custom configurations
   - Load saved presets
   - Delete custom presets
   - Export/import preset JSON

3. **Batch Operations**
   - Apply to all selected nodes at once
   - Apply to entire page/frame
   - Selective application with filters

4. **Polish UI/UX**
   - Better visual feedback
   - Loading states
   - Success/error messages
   - Keyboard shortcuts

### Phase 4: Advanced Features (Week 4)
**Goal**: Professional-grade features

1. **Smart Detection** (Optional)
   - Email pattern matching
   - Phone number detection
   - SSN/ID number patterns
   - Credit card number detection

2. **Performance Optimization**
   - Batch updates to reduce redraws
   - Efficient node traversal
   - Memory management for large files

3. **Testing & Debugging**
   - Test with various text styles
   - Test with nested groups
   - Test with components
   - Edge case handling

4. **Documentation & Polish**
   - Write user guide
   - Add inline help/tooltips
   - Create demo file
   - Record tutorial video

---

## 🛠️ Development Setup

### Prerequisites
```bash
# Install Node.js 16+
# Install Figma Desktop app (latest version)

# Initialize project
npm init -y
npm install --save-dev typescript @figma/plugin-typings
npm install --save-dev esbuild

# Initialize TypeScript
npx tsc --init
```

### manifest.json
```json
{
  "name": "Redaction Master",
  "id": "your-plugin-id",
  "api": "1.0.0",
  "main": "code.js",
  "ui": "ui.html",
  "editorType": ["figma"],
  "capabilities": [],
  "permissions": [],
  "networkAccess": {
    "allowedDomains": []
  }
}
```

### Build Script (package.json)
```json
{
  "scripts": {
    "build": "tsc && esbuild ui.js --bundle --outfile=dist/ui.js",
    "watch": "tsc --watch & esbuild ui.js --bundle --outfile=dist/ui.js --watch"
  }
}
```

---

## 🔗 Useful Resources

### Official Documentation
- **Figma Plugin API**: https://developers.figma.com/docs/plugins/
- **API Reference**: https://www.figma.com/plugin-docs/api/figma/
- **TextNode API**: https://developers.figma.com/docs/plugins/api/TextNode/
- **Plugin Updates 2025**: https://developers.figma.com/docs/plugins/updates/

### Tutorials & Guides
- **Plugin Development Guide**: https://figscreen.com/how-to-develop-a-figma-plugin/
- **Build a Plugin in 300 Lines**: https://dev.to/geekygeeky/how-we-built-a-figma-plugin-in-300-lines-of-code-4l24
- **Figma Text Guide**: https://help.figma.com/hc/en-us/articles/360039956434-Guide-to-text-in-Figma-Design
- **Styles in Figma**: https://help.figma.com/hc/en-us/articles/360039238753-Styles-in-Figma-Design
- **Figma Plugin Tutorial (Video)**: https://www.youtube.com/watch?v=fUpGui_3ltI
- **Text Tools & Effects (Video)**: https://www.youtube.com/watch?v=5i-ebNTjad8
- **Text Styling Tutorial (Video)**: https://www.youtube.com/watch?v=yWz0aFNnvLc
- **What is Vibe Coding?**: https://www.figma.com/resource-library/what-is-vibe-coding/
- **Vibe Coding with Figma & Make**: https://www.leadwithai.co/article/vibe-coding-with-figma-make

### Reference Plugins
- **Redact Plugin**: https://www.figma.com/community/plugin/1443097911086563610/redact
- **Text Block Plugin**: https://www.figma.com/community/plugin/1444454639004214601/text-block
- **Animate Text Plugin**: https://www.figma.com/community/plugin/1227318898690817659/animate-text (study for preset structures)
- **Redacted Font**: https://www.figma.com/fonts/redacted/
- **Redacted Script Font**: https://www.figma.com/fonts/redacted-script/

### Newsletters & Community Content
- **Figma Plugin Weekly**: https://figmapluginweekly.substack.com/ (weekly plugin inspiration)
- **LinkedIn: Easy Redact Text Tutorial**: https://www.linkedin.com/posts/florian-goertzen_how-to-easily-redact-text-in-figma-1-activity-7282652348630380544-wiUC

### MCP Server Resources (For AI-Assisted Development)
- **Figma MCP Server Docs**: https://developers.figma.com/docs/figma-mcp-server/
- **Desktop MCP Setup**: https://developers.figma.com/docs/figma-mcp-server/local-server-installation/
- **Remote MCP Server**: https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/
- **MCP Overview Blog**: https://www.figma.com/blog/introducing-figma-mcp-server/

### Community & Support
- **Figma Plugin Discord**: https://discord.gg/figma
- **Plugin Developer Community**: https://forum.figma.com/c/plugin-api/

---

## 🤖 Using MCP/AI Tools for Development

### Recommended Workflow with Figma MCP Server

1. **Setup MCP Connection**
   - Install Figma Desktop app (latest version)
   - Configure MCP server in your IDE (Cursor, VS Code, Windsurf)
   - Authenticate with Figma

2. **Development with AI Assistance**
   ```
   # In your AI IDE (Cursor/VS Code)
   
   # Start by selecting a reference design in Figma
   1. Open Figma and select an example redaction style you've mocked up
   2. In IDE: "Use the Figma MCP server to get the design context 
      of my current selection"
   3. Ask AI: "Generate TypeScript code to create a rectangle with 
      these exact styling properties"
   
   # Iterate with real Figma data
   - "Get the text properties from the selected node"
   - "Create a function that applies these styles to any TextNode"
   - "Generate UI HTML that matches Figma's design system"
   ```

3. **Use Figma MCP Tools**
   - `get_design_context`: Get full design info for selected node
   - `get_screenshot`: Visual reference for the design
   - `get_metadata`: Structure overview of your design
   - `get_variable_defs`: If using Figma variables

4. **Vibe Coding Approach**
   - Design your redaction presets visually in Figma first
   - Use MCP to extract the exact properties
   - Let AI translate those properties into plugin code
   - Test in plugin sandbox, iterate quickly

### Example MCP-Assisted Prompts

**For Initial Setup:**
```
"Using the Figma MCP server, help me set up a basic plugin that:
1. Reads selected text nodes
2. Creates a rectangle overlay
3. Applies the styling from my current Figma selection"
```

**For Preset Creation:**
```
"I've designed 3 different redaction styles in Figma on layers 
named 'Marker', 'PDF Bar', and 'Label'. Use MCP to get their 
properties and generate a TypeScript preset configuration object."
```

**For UI Development:**
```
"Get the design context from my plugin UI mockup in Figma and 
generate the HTML/CSS with matching spacing, colors, and typography."
```

---

## 🎯 Success Metrics

### MVP Success Criteria
- ✅ Plugin successfully detects and processes text nodes
- ✅ At least 3 redaction presets working (marker, PDF, label)
- ✅ Both visible and negative text modes implemented
- ✅ Batch operations work on multiple selections
- ✅ UI is intuitive and responsive

### Quality Benchmarks
- Response time <100ms for single node redaction
- Handles 100+ text nodes in batch without freezing
- Works with all standard Figma fonts
- Maintains layer hierarchy and organization
- Properly handles undo/redo

### User Experience Goals
- Users can redact text in <10 seconds
- Presets are discoverable and well-labeled
- Visual feedback is immediate and clear
- Error messages are helpful and actionable

---

## 📝 Next Steps

### Immediate Actions (Day 1)
1. ✅ Review this project plan
2. Set up development environment
3. Create manifest.json and basic file structure
4. Build "Hello World" plugin to test setup
5. Design 2-3 redaction style examples in Figma

### Week 1 Goals
- Complete Phase 1 (Foundation)
- Have working basic redaction
- Test with real text in Figma files

### Questions to Answer
- What's your primary use case? (privacy, presentations, mockups)
- Which redaction styles are most important?
- Will this be shared publicly or kept private?
- Do you need multi-language support?

### Optional Enhancements to Consider
- Plugin parameters for API-like usage
- Team library integration
- Design system alignment
- Accessibility features (alt text for redacted content)

---

## 💡 Tips for Vibe Coding This Project

1. **Design First**: Create your ideal redactions visually in Figma before coding
2. **Start Minimal**: Get one redaction style working perfectly before adding variety
3. **Use MCP**: Let AI extract exact properties from your designs
4. **Iterate Quickly**: Test in plugin sandbox constantly, adjust visually
5. **Copy Reference Code**: Study existing text/annotation plugins
6. **Keep It Simple**: Don't over-engineer early—polish comes after it works
7. **Visual Debug**: Add console.log with actual dimensions/colors to verify
8. **Test Edge Cases**: Try with various fonts, sizes, special characters early

Good luck building! 🚀