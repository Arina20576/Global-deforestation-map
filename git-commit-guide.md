# Git CLI Push Guide — Preserve Exact Folder Structure on `main`

**IMPORTANT:** Do **NOT** use GitHub's web `"Add files via upload"` drag-and-drop, because it flattens subdirectories (`data/`, `engine/`, `vendor/leaflet/`, `tests/`, `docs/`) and causes `MODULE_NOT_FOUND` crashes.

### Step 1: Insert Your Real Full Names
Before committing, replace the `[Full Name ...]` placeholders in:
- `README.md`
- `docs/moldsef-abstract.md`
- `docs/laboratory-logbook.md`

### Step 2: Install Git (if not already installed)
```zsh
xcode-select --install
```

### Step 3: Push Clean Incremental Commits Directly to `main`
```zsh
cd /Users/vladabularu/.gemini/antigravity/scratch/canopy-watch
git init
git branch -M main

# Commit 1 (Research/UI/Economics Lead)
git config user.name "YOUR_TEAMMATE_FULL_NAME"
git config user.email "teammate@example.com"
git add .gitignore package.json package-lock.json data/seed.js index.html styles.css
git commit -m "feat(ui,data): add cited dataset, Moldsilva/ROMSILVA ROI UI, and modal privacy notice"

# Commit 2 (Tech/GIS/AI Lead)
git config user.name "YOUR_FULL_NAME"
git config user.email "you@example.com"
git add engine/ data/sentinel2_validation_samples.json
git commit -m "feat(ai): implement CART Gini Random Forest trainer and N=150 + N=40 validation"

# Commit 3 (Tech/GIS/AI Lead)
git add server.js data/world-geojson.js vendor/ app.js tests/
git commit -m "feat(backend,gis): add node:sqlite API, bundled Leaflet CSS/JS, and integration tests"

# Commit 4 (Research/UI/Economics Lead)
git config user.name "YOUR_TEAMMATE_FULL_NAME"
git config user.email "teammate@example.com"
git add README.md docs/
git commit -m "docs(moldsef): add updated abstract, laboratory logbook, graphical annex, and poster plan"

# Push to GitHub main branch (replace with your repo URL)
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main --force
```

### Step 4: Verify Clean Clone Locally
```zsh
cd /tmp && git clone https://github.com/<your-username>/<your-repo>.git canopy-verify
cd canopy-verify && npm test && npm run benchmark && npm start
```
