# CanopyWatch — Laboratory Logbook (*Jurnalul de Evidență*)

**Project:** CanopyWatch v3.0 (AI-Verified Deforestation GIS & Petition Hub)  
**Team:** [Full Name — Student A] & [Full Name — Student B]

---

### Entry 1 — Problem Formulation & Baseline Prototype (Dec 3, 2026)
- **Objective:** Consolidate fragmented global deforestation alerts and anti-logging petitions into a single accessible web application using high-contrast white/green/yellow/black styling.
- **Actions:** Built initial prototype with top-down navigation (`Current Projects`, `Help`, `About Us`), 14 hotspots, and 16 petitions.
- **Limitations Identified:** `localStorage`-only persistence, coarse SVG polygons, no backend database, and two petition status bugs.

### Entry 2 — Backend Migration, Leaflet GIS & Initial Benchmark (Dec 10, 2026)
- **Actions:** Built Node.js + `node:sqlite` backend (`server.js`), integrated `leaflet` (`vendor/leaflet/`) with WGS84 GeoJSON + OSM + Esri + GFW Tree Loss layers, fixed Victory lock & `"Goal Reached"` status bugs, and added Economic ROI calculator.
- **Submission #2 Audit Findings:**
  1. GitHub web drag-and-drop flattened directory hierarchy and omitted `package.json`, `vendor/leaflet/leaflet.css`, updated `styles.css`, and `docs/`.
  2. `scorePixelRF` used hand-coded `if`-thresholds rather than an algorithmically fitted model on a disjoint train/test split.
  3. Needed Moldsilva/ROMSILVA economic references and explicit modal privacy notice.

### Entry 3 — Algorithmic Gini Random Forest & Multi-Biome Validation (Dec 17, 2026)
- **Scientific Upgrade:** Replaced hand-coded `if`-thresholds in `engine/spectral_classifier.js` with a **15-tree CART Gini-Impurity Random Forest trainer** (`trainRandomForest`) fitted on 60 independent training patches (`4,144` pixels, `seed = 11111`) and evaluated on **150 disjoint held-out test patches** (`seed = 99991`) plus **40 multi-biome Sentinel-2 L2A reference scenes** (`data/sentinel2_validation_samples.json`).
- **Verified Output (`npm run benchmark`):**
  - **Learned Feature Importances:** `postSWIR2` (34.09%), `deltaNBR` (18.89%), `swirRatio` (13.91%), `postNBR` (13.42%), `postNDVI` (12.30%).
  - **Held-Out Test Split ($N=150$):** Trained Gini RF achieved **98.00% Accuracy**, **97.52% F1-Score**, **3.33% Confounder FP** (`59/2/88/1`), reducing false positives by **95.56%** vs. Single-Date NDVI (`71.95% F1`) and **96.00%** vs. $\Delta$NDVI (`70.59% F1`).
  - **Multi-Biome Reference Suite ($N=40$):** **100.00% Accuracy / 100.00% F1** (`20/0/20/0`) vs. Single-Date NDVI (`78.43% F1`) and $\Delta$NDVI (`75.47% F1`).
- **Compliance & UX Polish:** Added Moldsilva/ROMSILVA regional cost cards & presets to Economic ROI, added Privacy & SQLite Storage notices inside both modals, and verified `npm test` (3/3 suites passing).
