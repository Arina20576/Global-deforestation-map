# CanopyWatch — 1-Page Graphical Annex

## A. System Architecture & Data Flow

```mermaid
flowchart LR
  User["Citizen / Ranger / Jury"] --> UI["Leaflet GIS + Petitions + AI Lab + ROI"]
  UI -->|"POST /api/reports"| API["Node.js REST API (server.js)"]
  API -->|"Auto Spectral Pre-Screen"| RF["Trained Gini RF (15 CART Trees) + Morphology"]
  API <-->|"ACID SQLite Storage"| DB[("canopywatch.db")]
  RF -->|"97.52% F1 (N=150) | 100% (N=40)"| UI
```

## B. Disjoint Held-Out Test Split ($N = 150$ Patches) & Multi-Biome Validation ($N = 40$)

| Metric | Single-Date NDVI | Bi-Temporal $\Delta$NDVI | Trained Gini RF + Morphology (Ours) |
| :--- | :---: | :---: | :---: |
| Held-Out TP / FP / TN / FN ($N=150$) | 59 / 45 / 45 / 1 | 60 / 50 / 40 / 0 | **59 / 2 / 88 / 1** |
| **Held-Out F1-Score ($N=150$)** | **71.95%** | **70.59%** | **97.52%** |
| Cloud / Leaf-Off Confounder FP ($N=150$) | 75.00% | 83.33% | **3.33%** (**-95.56% FP**) |
| **Multi-Biome Reference F1 ($N=40$)** | **78.43%** | **75.47%** | **100.00%** (`20/0/20/0`) |

## C. Top Learned Gini Feature Importances

```text
postSWIR2  | ██████████████████████████████████ 34.09%
deltaNBR   | ███████████████████ 18.89%
swirRatio  | ██████████████ 13.91%
postNBR    | █████████████ 13.42%
postNDVI   | ████████████ 12.30%
```

## D. Annual Monitoring Cost Comparison (10,000 ha — Moldsilva / ROMSILVA Context)

```text
Manual Aerial & Ground Patrols  | ████████████████████████████████████████ €42,000 (819,000 MDL)
Commercial Satellite Tasking    | ██████████████████ €18,500 (360,750 MDL)
CanopyWatch (Sentinel-2 + AI)   | ██ €1,813 (35,354 MDL)  [-95.7% Cost | 635 Ranger Hrs Saved]
```
