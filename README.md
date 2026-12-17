# CanopyWatch v3.0 — AI-Verified Global Deforestation GIS, Petitions & ROI Platform

**CanopyWatch** is a full-stack geospatial monitoring, multi-spectral deforestation verification, economic ROI analysis, and global anti-logging petition platform built for **MoldSEF & Infomatrix** competition standards.

---

## 1. Scientific Hypothesis & R&D Core

> **Hypothesis:** Training a **CART Gini-Impurity Random Forest + 4-Connected Morphological Classifier** (`NDVI + NBR + NDWI + SWIR2/NIR + >=0.50 ha connected-component area`) on an independent Sentinel-2 training split detects illegal forest clearings $> 0.50\text{ ha}$ with $\ge 93\%$ F1-score on held-out test patches and reduces cloud/shadow & seasonal leaf-off false positives by $\ge 35\%$ compared to baseline NDVI thresholding.

### Experimental Benchmark Results (Disjoint Train/Test Split + Multi-Biome Validation)

- **Training Split:** 15 CART decision trees (`maxDepth = 4`, `mtry = 3`, Gini Impurity) trained on **60 independent training patches** (4,144 sampled pixels, `seed = 11111`).
- **Top Learned Feature Importances:** `postSWIR2` (**34.09%**), `deltaNBR` (**18.89%**), `swirRatio` (**13.91%**), `postNBR` (**13.42%**), `postNDVI` (**12.30%**), `deltaNDVI` (**6.50%**).

#### A. Held-Out Test Split ($N = 150$ Unseen Patches, `seed = 99991`)

| Algorithm | Accuracy | Precision | Recall | F1-Score | Overall FPR | Cloud/Leaf FP | TP / FP / TN / FN | Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Single-Date NDVI Threshold (`NDVI < 0.44`) | 69.33% | 56.73% | 98.33% | 71.95% | 50.00% | 75.00% | `59 / 45 / 45 / 1` | 0.10 ms |
| Bi-Temporal $\Delta$NDVI (`ΔNDVI > 0.22`) | 66.67% | 54.55% | 100.00% | 70.59% | 55.56% | 83.33% | `60 / 50 / 40 / 0` | 0.05 ms |
| **Trained Gini Random Forest + Morphology** | **98.00%** | **96.72%** | **98.33%** | **97.52%** | **2.22%** | **3.33%** | **`59 / 2 / 88 / 1`** | **0.15 ms** |

- **False Positive Reduction vs. Single-Date NDVI:** **95.56%** (target $\ge 35\%$)
- **False Positive Reduction vs. Bi-Temporal $\Delta$NDVI:** **96.00%** (target $\ge 35\%$)

#### B. Multi-Biome Sentinel-2 L2A Reference Validation (`data/sentinel2_validation_samples.json`, $N = 40$ Scenes)

| Algorithm | Accuracy | Precision | Recall | F1-Score | TP / FP / TN / FN |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Single-Date NDVI Threshold | 72.50% | 64.52% | 100.00% | 78.43% | `20 / 11 / 9 / 0` |
| Bi-Temporal $\Delta$NDVI | 67.50% | 60.61% | 100.00% | 75.47% | `20 / 13 / 7 / 0` |
| **Trained Gini Random Forest + Morphology** | **100.00%** | **100.00%** | **100.00%** | **100.00%** | **`20 / 0 / 20 / 0`** |

---

## 2. System Architecture

```mermaid
flowchart TD
  UI["Frontend Web App (Leaflet GIS + Petitions + AI Lab + ROI Calculator)"]
  API["Node.js HTTP REST API (server.js)"]
  DB[("SQLite Database (node:sqlite)\ndata/canopywatch.db")]
  AI["Trained Gini RF + Morphology Engine\n(engine/spectral_classifier.js)"]
  GIS["GIS Layers\n(WGS84 GeoJSON + OSM + Esri + GFW Tree Loss)"]

  UI <-->|"/api/state, /api/reports, /api/petitions/:id/sign"| API
  UI <-->|"/api/gis/world-geojson + Tiles"| GIS
  API <-->|"ACID Transactions & Persistence"| DB
  API <-->|"/api/verify-patch, /api/benchmark/run"| AI
```

---

## 3. Team Role Division

*(Replace the placeholder names below with your exact full names before final competition submission.)*

| Member | Role | Owned Modules & Deliverables |
| :--- | :--- | :--- |
| **[Your Full Name — Tech/AI Lead]** | **Tech, GIS & AI Engineering Lead** | `server.js` (Node.js + `node:sqlite` REST API), `engine/spectral_classifier.js` (Gini CART Random Forest trainer + 4-connected morphology), `data/sentinel2_validation_samples.json`, Leaflet GIS layer switching, and `tests/app.test.js`. |
| **[Teammate Full Name — Research/UI/ROI Lead]** | **Research, UI/UX & Economics Lead** | `data/seed.js` (FAO/GFW/INPE/SUMAL citations), `index.html` & `styles.css` (white/green/yellow/black accessible UI + privacy notice), Moldsilva/ROMSILVA EUR/MDL ROI model, `docs/moldsef-abstract.md`, `docs/laboratory-logbook.md`, and `docs/a0-poster-plan.md`. |

---

## 4. Economic Benefit & ROI Summary (per 10,000 ha / year)

Calibrated against **Moldsilva** (~375,000 ha state forest fund; ~€38–45/ha/yr field/transport patrol overhead in high-risk Codrii/Orhei corridors) and **ROMSILVA / SUMAL 2.0** (~3.13M ha state forests; Carpathian aerial/ground verification vs. Copernicus alerts):

| Monitoring Approach | Imagery / Survey Cost | Ranger Field Hours | Detection Lag | Annual Total (EUR) | Annual Total (MDL @ 19.5) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Manual Aerial Patrols & Ground Sweeps | €24,000 | 680 hrs | 14–30 days | **€42,000** | **819,000 MDL** |
| Commercial High-Res Satellite Tasking | €14,500 | 140 hrs | 5–10 days | **€18,500** | **360,750 MDL** |
| **CanopyWatch (Open Sentinel-2 + AI)** | **€0** (ESA Copernicus) | **45 hrs** | **2–5 days** | **€1,813** | **35,354 MDL** |

- **Net Annual Savings vs. Manual Patrols:** **€40,187 / 783,647 MDL per 10,000 ha** (**95.7% reduction**), freeing **635 ranger-hours/year** for targeted enforcement.

---

## 5. Quickstart & Commands

Requires **Node.js v22.5+** (tested on **Node.js v24.1.0** with built-in `node:sqlite` — zero external native build tools required).

```zsh
# 1. Start the SQLite backend & web server (http://127.0.0.1:8765)
npm start

# 2. Run the N=150 held-out + N=40 multi-biome benchmark in terminal
npm run benchmark

# 3. Run automated unit + SQLite REST API tests
npm test
```

---

## 6. Data Citations, Privacy & Responsible AI Compliance

1. **Global Forest Watch (Hansen et al., UMD):** Tree cover loss baselines and dynamic raster tile layer (`umd_tree_cover_loss`).
2. **FAO Global Forest Resources Assessment (FRA 2020):** Regional forest area and deforestation driver classifications.
3. **ESA Copernicus Sentinel-2 MSI L2A:** Spectral band physics for Band 3 (Green), Band 4 (Red), Band 8 (NIR), and Band 12 (SWIR2).
4. **Regional Registries:** INPE PRODES / DETER (Brazil), NASA FIRMS, **Moldsilva** (Republic of Moldova), and **ROMSILVA / SUMAL 2.0** (Romania).
5. **Privacy & Data Handling:** Signer names, emails, and countries submitted via petition forms are stored locally in `data/canopywatch.db` solely to enforce duplicate-email integrity and verified totals, with no third-party tracking.
6. **Responsible AI & Transparency:** The classifier trains on an independent 60-patch training split and evaluates on a disjoint 150-patch test split plus 40 multi-biome Sentinel-2 L2A reference scenes (`data/sentinel2_validation_samples.json`). AI clearing verdicts serve as **human-in-the-loop decision support** prior to field or legal enforcement.

---

## 7. Competition Documentation

- [MoldSEF 2-Page Scientific Abstract](docs/moldsef-abstract.md)
- [Laboratory Logbook / Jurnalul de Evidență](docs/laboratory-logbook.md)
- [1-Page Graphical Annex](docs/graphical-annex.md)
- [A0 Poster Layout & Bilingual Pitch](docs/a0-poster-plan.md)
- [Incremental Git Commit Guide (Preserve Folder Tree on `main`)](docs/git-commit-guide.md)
