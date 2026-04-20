# Installing the Dev Plugin — For Testers

How to get an in-development copy of **Redaction Master** running in your Figma so you can help test and improve the UI.

Figma does not let dev plugins be "installed from a link." Every tester needs the source code on their machine, a one-time build, and a manifest import. It takes ~10 minutes the first time.

---

## What you need

1. **Figma Desktop App** — *required*. Dev plugins cannot be imported in the browser version.
   Download: https://www.figma.com/downloads/
2. **Node.js 18+** (includes `npm`).
   Download: https://nodejs.org/ (pick LTS).
3. **Git** (optional but recommended).
   Download: https://git-scm.com/downloads
4. A Figma account. Free tier is fine.

Check everything is installed, open a terminal (Windows: PowerShell or Git Bash; macOS: Terminal):

```bash
node --version   # should print v18.x or higher
npm --version    # any recent version
git --version    # only if you chose git install
```

---

## What to send

Only the `plugin/` folder is needed. Everything else in the repo (`Research/`, root-level PNGs, `.TODO`, `graphify-out/`, old handoff docs, etc.) is dev-side material and can stay behind.

### Minimum files for a rebuild-from-source share (options 1, 2, 3)

```
plugin/
├── manifest.json          ← what Figma imports
├── package.json           ← dependency list
├── package-lock.json      ← pins exact versions (keep for reproducible builds)
├── tsconfig.json          ← TypeScript config
├── build_ui.js            ← bundles ui.template.html + iro.js + brush SVGs → ui.html
├── code.ts                ← plugin entry
├── svg.d.ts               ← lets TS import .svg as text
├── ui.template.html       ← UI source (gets bundled into ui.html)
├── figma_styles.css       ← UI theming
├── utils/                 ← all .ts files in here (redaction, detectors, autoScan, presets, organic, rulePacks)
├── lib/
│   └── iro.js             ← third-party color picker (bundled at build time)
└── assets/                ← all brush-*.svg files (~42 files, bundled at build time)
```

**Exclude** (auto-generated or huge):
- `plugin/node_modules/` — tester runs `npm install` to regenerate (~hundreds of MB).
- `plugin/dist/` — rebuilt by `npm run build`.
- `plugin/ui.html` — rebuilt by `npm run build` from `ui.template.html`.
- `plugin/graphify-out/` — dev tooling output, unrelated.
- `plugin/CUSTOM_RULES.md` — doc, optional (can include if you want tester to have the regex guide).

### Minimum files for a pre-built share (option 4 — tester skips the build)

You build once on your machine, then send only:

```
plugin/
├── manifest.json
├── dist/
│   └── code.js            ← compiled output
└── ui.html                ← bundled output
```

Three files total. Tester just runs **Import plugin from manifest…** on `manifest.json`. No Node, no npm, no build. Downside: you re-send after every code change.

### Quickest way to produce a clean share zip (PowerShell, Windows)

```powershell
# rebuild first
cd plugin; npm run build; cd ..

# full-source zip (option 1-3)
Compress-Archive -Path plugin\manifest.json,plugin\package.json,plugin\package-lock.json,plugin\tsconfig.json,plugin\build_ui.js,plugin\code.ts,plugin\svg.d.ts,plugin\ui.template.html,plugin\figma_styles.css,plugin\utils,plugin\lib,plugin\assets -DestinationPath redaction-master-source.zip

# pre-built zip (option 4)
Compress-Archive -Path plugin\manifest.json,plugin\dist\code.js,plugin\ui.html -DestinationPath redaction-master-prebuilt.zip
```

On macOS/Linux replace with `zip -r redaction-master-source.zip plugin/ -x 'plugin/node_modules/*' 'plugin/dist/*' 'plugin/ui.html' 'plugin/graphify-out/*'`.

---

## Step 1 — Get the source

### Option A: Git clone (recommended — lets you pull updates easily)

```bash
git clone <REPO_URL> redaction-master
cd redaction-master
```

Replace `<REPO_URL>` with the GitHub/GitLab URL the maintainer sends you.

### Option B: Zip download

Maintainer sends a `.zip`. Unzip it anywhere. Note the folder path.

---

## Step 2 — Build the plugin

From the project root:

```bash
cd plugin
npm install
npm run build
```

`npm install` pulls dependencies (~30 s first time). `npm run build` compiles TypeScript to `plugin/dist/code.js` and bundles the UI (iro.js color picker + brush SVGs) into `plugin/ui.html`.

You should now see:

```
plugin/dist/code.js       ← compiled plugin logic
plugin/ui.html            ← bundled UI
plugin/manifest.json      ← what Figma loads
```

If `npm run build` errors, paste the full output to the maintainer.

---

## Step 3 — Import into Figma

1. Open **Figma Desktop**.
2. Open any file (or create a new one).
3. Top menu: `Plugins` → `Development` → `Import plugin from manifest…`
4. Navigate to the project folder, select `plugin/manifest.json`, click Open.
5. Plugin now appears under `Plugins → Development → Redaction Master`.

Run it once to confirm: menu `Plugins → Development → Redaction Master`. UI window should open (300×500, dark-mode aware).

---

## Step 4 — Daily use while testing

- **Run plugin:** `Plugins → Development → Redaction Master` (or right-click canvas → Plugins → Development).
- **After the maintainer pushes changes:**
  ```bash
  cd redaction-master
  git pull
  cd plugin
  npm run build
  ```
  Then in Figma: `Plugins → Development → Redaction Master` — it picks up the new build automatically. No re-import needed.
- **Hot-reload during UI tweaks** (optional): `npm run watch` in `plugin/` rebuilds `code.js` on save. You still need to re-run the plugin in Figma after each rebuild to see changes.
- **Open the plugin console** for errors: menu `Plugins → Development → Open Console` (this is where you'll see any red errors when testing).

---

## Step 5 — Reporting bugs

When a test fails, file it with:

- Test ID from `master_test.md` (e.g. `E-23`)
- What you did / expected / got
- Console output (screenshot of the dev console)
- Commit hash: run `git rev-parse --short HEAD` in the repo root
- OS + Figma version (Figma menu → About)

GitHub Issues, a shared doc, or direct messages — whatever the maintainer prefers.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `Import plugin from manifest…` greyed out | You're in the browser, not the desktop app. |
| `npm install` fails with `EACCES` / permission error | Don't run as admin. Reinstall Node via nvm, or fix npm's global prefix. |
| Build succeeds but Figma says "Plugin failed to load" | Check `plugin/dist/code.js` exists. If not, re-run `npm run build`. |
| UI window opens blank | `plugin/ui.html` missing or empty. Re-run `npm run build` (the `build_ui.js` step bundles it). |
| Plugin works but changes don't show | You forgot to re-run `npm run build` after pulling, OR Figma cached the old UI — close the plugin window and re-open it from the Plugins menu. |
| "Cannot find module" during build | Run `npm install` again inside `plugin/`. |
| Plugin appears twice in Development list | You imported the manifest from two different copies of the repo. Remove one: `Plugins → Manage plugins → Development → …`. |

---

## Sharing options the maintainer can choose from

For reference — this is how to get the plugin to testers:

1. **Public GitHub repo** — testers clone + build. Simplest, but source is public.
2. **Private GitHub repo + collaborator invite** — same flow, source stays private. Best for a small trusted tester group.
3. **Zip of the repo** — email/Drive/Dropbox. No version history, testers must re-download on every update.
4. **Pre-built zip** (include `plugin/dist/code.js` and `plugin/ui.html`) — tester skips `npm install` / `npm run build` and just imports the manifest. Fastest for non-technical testers; maintainer must rebuild and re-send each iteration.
5. **Figma org / team plugin (private publish)** — requires a paid Figma Organization plan. Once there, the plugin is installable like any public plugin but only visible to the org. Overkill for a small tester group.

For a single friend helping on UI, **option 2 (private repo)** or **option 4 (pre-built zip)** is usually the right trade-off.
