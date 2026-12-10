# CanopyWatch v2.0 — AI-Verified Global Deforestation GIS, Petitions & ROI Platform

**CanopyWatch** is a full-stack geospatial monitoring, multi-spectral deforestation verification, economic ROI analysis, and global anti-logging petition platform built for **MoldSEF & Infomatrix** competition standards.

---

## 1. Scientific Hypothesis & R&D Core

> **Hypothesis:** Applying a **Hybrid Spectral-Spatial Random Forest + Morphological Classifier** (`NDVI + NBR + NDWI + SWIR2/NIR + 0.50 ha connected-component compactness`) on 10 m Sentinel-2 multi-spectral bands detects illegal forest clearings $> 0.50\text{ ha}$ with $\ge 93\%$ F1-score and reduces cloud/shadow & seasonal leaf-off false positives by $\ge 35\%$ compared to single-band NDVI thresholding.

### Experimental Benchmark Results ($N = 150$ Stratified Patches)

Run live via `npm run benchmark` or inside the **AI Science Lab** tab:

| Algorithm | Accuracy | Precision | Recall | F1-Score | Overall FPR | Cloud/Leaf FP | TP / FP / TN / FN | Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Single-Date NDVI Threshold (`NDVI < 0.44`) | 70.00% | 57.28% | 98.33% | 72.39% | 48.89% | 73.33% | `59 / 44 / 46 / 1` | 0.21 ms/patch |
| Bi-Temporal $\Delta$NDVI (`ΔNDVI > 0.22`) | 67.33% | 55.05% | 100.00% | 71.01% | 54.44% | 81.67% | `60 / 49 / 41 / 0` | 0.12 ms/patch |
| **Hybrid Spectral RF + Morphology (Proposed)** | **97.33%** | **95.16%** | **98.33%** | **96.72%** | **3.33%** | **5.00%** | **`59 / 3 / 87 / 1`** | **0.12 ms/patch** |

- **False Positive Reduction vs. Single-Date NDVI:** **93.18%** (target $\ge 35\%$)
- **False Positive Reduction vs. Bi-Temporal $\Delta$NDVI:** **93.88%** (target $\ge 35\%$)
- **Hypothesis Verdict:** **CONFIRMED (PASS)**

---

## 2. System Architecture

```mermaid
flowchart TD
  UI["Frontend Web App (Leaflet GIS + Petitions + AI Lab + ROI Calculator)"]
  API["Node.js HTTP REST API (server.js)"]
  DB[("SQLite Database (node:sqlite)\ndata/canopywatch.db")]
  AI["Sentinel-2 Spectral Engine\n(engine/spectral_classifier.js)"]
  GIS["GIS Layers\n(WGS84 GeoJSON + OSM + Esri + GFW Tree Loss)"]

  UI <-->|"/api/state, /api/reports, /api/petitions/:id/sign"| API
  UI <-->|"/api/gis/world-geojson + Tiles"| GIS
  API <-->|"ACID Transactions & Persistence"| DB
  API <-->|"/api/verify-patch, /api/benchmark/run"| AI
```

---

## 3. Team Role Division

| Member | Role | Owned Modules & Deliverables |
| :--- | :--- | :--- |
| **Student A** | **Tech, GIS & AI Engineering Lead** | `server.js` (Node.js + `node:sqlite` REST API), `engine/spectral_classifier.js` (NDVI/NBR/NDWI + 5-tree Random Forest + 4-connected morphology), `engine/run_benchmark.js`, Leaflet GIS layer switching, and `tests/app.test.js`. |
| **Student B** | **Research, UI/UX & Economics Lead** | `data/seed.js` (FAO/GFW/INPE/SUMAL citations), `index.html` & `styles.css` (white/green/yellow/black accessible UI), Economic ROI & MDL/EUR financial model, `docs/moldsef-abstract.md`, `docs/laboratory-logbook.md`, and `docs/a0-poster-plan.md`. |

---

## 4. Economic Benefit & ROI Summary (per 10,000 ha / year)

| Monitoring Approach | Imagery / Survey Cost | Ranger Field Hours | Detection Lag | Annual Total (EUR) | Annual Total (MDL @ 19.5) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Manual Aerial Patrols & Ground Sweeps | €24,000 | 680 hrs | 14–30 days | **€42,000** | **819,000 MDL** |
| Commercial High-Res Satellite Tasking | €14,500 | 140 hrs | 5–10 days | **€18,500** | **360,750 MDL** |
| **CanopyWatch (Open Sentinel-2 + AI)** | **€0** (ESA Copernicus) | **45 hrs** | **2–5 days** | **€1,813** | **35,354 MDL** |

- **Net Annual Savings vs. Manual Patrols:** **€40,187 / 783,647 MDL per 10,000 ha** (**95.7% reduction**), freeing **635 ranger-hours/year** for targeted enforcement.

---

## 5. Quickstart & Commands

Requires **Node.js v22.5+** (tested on **Node.js v24.1.0** with built-in `node:sqlite`).

```zsh
# 1. Start the SQLite backend & web server (http://127.0.0.1:8765)
npm start

# 2. Run the N=150 Sentinel-2 spectral benchmark in terminal
npm run benchmark

# 3. Run automated unit + SQLite REST API tests
npm test
```

---

## 6. Data Citations & Responsible AI Compliance

1. **Global Forest Watch (Hansen et al., UMD):** Tree cover loss baselines and dynamic raster tile layer (`umd_tree_cover_loss`).
2. **FAO Global Forest Resources Assessment (FRA 2020):** Regional forest area and deforestation driver classifications.
3. **ESA Copernicus Sentinel-2 MSI L2A:** Spectral band physics for Band 3 (Green), Band 4 (Red), Band 8 (NIR), and Band 12 (SWIR2).
4. **Regional Registries:** INPE PRODES / DETER (Brazil), NASA FIRMS (Fire Information for Resource Management System), and SUMAL 2.0 (Romania timber traceability context).
5. **Responsible AI & Transparency:** The $N=150$ benchmark uses deterministic, physics-calibrated synthetic Sentinel-2 multi-spectral patches so experiments are 100% reproducible offline without API keys. AI clearing verdicts serve as **human-in-the-loop decision support** prior to field or legal enforcement. AI coding assistants were used to accelerate UI scaffolding and unit test authoring; all formulas, thresholds, citations, and experimental logs were verified by the team.

---

## 7. Competition Documentation

- [MoldSEF 2-Page Scientific Abstract](docs/moldsef-abstract.md)
- [Laboratory Logbook / Jurnalul de Evidență](docs/laboratory-logbook.md)
- [1-Page Graphical Annex](docs/graphical-annex.md)
- [A0 Poster Layout & Bilingual Pitch](docs/a0-poster-plan.md)
- [Incremental Git Commit Guide](docs/git-commit-guide.md)
