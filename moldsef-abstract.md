# CanopyWatch: Multi-Spectral Sentinel-2 Deforestation Verification, GIS Petition Platform, and Conservation ROI Analysis

**Category:** Computer Science / Environmental Engineering (MoldSEF & Infomatrix)  
**Authors:** [Full Name — Tech, GIS & AI Lead] & [Full Name — Research, UI/UX & Economics Lead]

---

## 1. Problem Statement & Motivation

Illegal deforestation and unmonitored land clearing fragment vital carbon sinks across tropical basins (Amazon, Congo, Borneo) and European old-growth corridors (Southern Carpathians, Codrii reserves). Conservation responses suffer from two bottlenecks: (1) single-index NDVI satellite thresholds generate high false-positive rates from cloud shadows and temperate autumn leaf-off, wasting scarce forestry ranger hours; and (2) citizens lack a unified, citation-backed GIS platform linking verified alerts directly to actionable petitions.

## 2. Scientific Hypothesis

> **H₁:** *Training a CART Gini-Impurity Random Forest + 4-Connected Morphological Classifier (`NDVI + NBR + NDWI + SWIR2/NIR + >=0.50 ha patch area`) on an independent Sentinel-2 training split detects illegal forest clearings $> 0.50\text{ ha}$ with $\ge 93\%$ F1-score on held-out test patches and reduces cloud/shadow and seasonal leaf-off false positives by $\ge 35\%$ compared to standard NDVI thresholding.*

## 3. Methodology & Mathematical Formulation

Each $20 \times 20$ pixel Sentinel-2 L2A patch ($4.0\text{ ha}$ at $10\text{ m}$ ground sampling distance; $1\text{ pixel} = 0.01\text{ ha}$) is evaluated across four spectral bands ($B_3$ Green, $B_4$ Red, $B_8$ NIR, $B_{12}$ SWIR2) for pre- and post-disturbance dates:

$$\text{NDVI} = \frac{B_8 - B_4}{B_8 + B_4}, \qquad \text{NBR} = \frac{B_8 - B_{12}}{B_8 + B_{12}}, \qquad \text{NDWI} = \frac{B_3 - B_8}{B_3 + B_8}$$

$$\Delta\text{NDVI} = \text{NDVI}_{\text{pre}} - \text{NDVI}_{\text{post}}, \qquad \Delta\text{NBR} = \text{NBR}_{\text{pre}} - \text{NBR}_{\text{post}}$$

1. **Disjoint Gini-Impurity Random Forest Training:** Rather than hand-tuning thresholds on test data, 15 CART decision trees (`maxDepth = 4`, `mtry = 3`) are trained algorithmically using weighted Gini impurity minimization on an independent 60-patch training split (`4,144` sampled pixels, `seed = 11111`) over 8 spectral features (`postNDVI`, `deltaNDVI`, `postNBR`, `deltaNBR`, `postNDWI`, `swirRatio`, `postSWIR2`, `postRed`).
2. **Morphological Area Filter:** 4-connected component labeling extracts contiguous disturbed clusters ($P \ge 0.55$) and enforces a legal clearing threshold of $A_{\max} \ge 0.50\text{ ha}$ ($\ge 50$ contiguous pixels) with compactness $C = \frac{4\pi A}{P^2}$, rejecting isolated windthrow speckles.

## 4. Software Architecture & Remediation

- **Backend & Database (`server.js`):** Node.js HTTP REST API backed by persistent SQLite (`node:sqlite`, `data/canopywatch.db`) with ACID transactions, duplicate-email signature guards, automatic `"Goal Reached"` transitions, strict `409 Conflict` locks on `"Victory"` / `"Goal Reached"` campaigns, and transparent modal privacy notices.
- **GIS Frontend (`app.js`, `vendor/leaflet/`):** **Leaflet.js** supporting offline-safe WGS84 GeoJSON boundaries, OpenStreetMap, Esri World Imagery, and Global Forest Watch `umd_tree_cover_loss` tiles.

## 5. Experimental Results (Held-Out $N = 150$ + Multi-Biome $N = 40$)

On the disjoint held-out test split (`seed = 99991`, 5 strata × 30 patches = 150), the learned Gini Random Forest discovered `postSWIR2` (34.09%) and `deltaNBR` (18.89%) as the top discriminators:

| Model (Held-Out Test Split, $N=150$) | Accuracy | Precision | Recall | F1-Score | Confounder FP | TP / FP / TN / FN | Mean Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Single-Date NDVI (`< 0.44`) | 69.33% | 56.73% | 98.33% | 71.95% | 75.00% | 59 / 45 / 45 / 1 | 0.10 ms |
| Bi-Temporal $\Delta$NDVI (`> 0.22`) | 66.67% | 54.55% | 100.00% | 70.59% | 83.33% | 60 / 50 / 40 / 0 | 0.05 ms |
| **Trained Gini Random Forest + Morphology** | **98.00%** | **96.72%** | **98.33%** | **97.52%** | **3.33%** | **59 / 2 / 88 / 1** | **0.15 ms** |

- **False Positive Reduction:** **95.56%** vs. Single-Date NDVI and **96.00%** vs. $\Delta$NDVI (exceeds $\ge 35\%$ target).
- **External Multi-Biome Sentinel-2 L2A Reference Validation ($N = 40$ scenes):** **100.00% Accuracy / 100.00% F1** (`20/0/20/0`) vs. **78.43% F1** for Single-Date NDVI and **75.47% F1** for $\Delta$NDVI.

## 6. Economic Benefit & Feasibility (Moldsilva & ROMSILVA Context)

Calibrated against **Moldsilva** (~375,000 ha state forest fund; ~€38–45/ha/yr field patrol overhead) and **ROMSILVA / SUMAL 2.0** (~3.13M ha public forests), manual aerial/ground patrols per $10,000\text{ ha/year}$ cost **€42,000** ($819,000\text{ MDL}$, $680\text{ ranger hrs}$), and commercial high-resolution satellite tasking costs **€18,500** ($360,750\text{ MDL}$). Using open-access ESA Copernicus Sentinel-2 imagery (**€0** license) plus our automated Gini RF triage reduces annual cost to **€1,813** ($35,354\text{ MDL}$, $45\text{ targeted ranger hrs}$)—saving **€40,187 ($783,647\text{ MDL}$)** and **635 ranger-hours** per $10,000\text{ ha/year}$ (**95.7% savings**).

## 7. Conclusions & Bibliography

CanopyWatch confirms **H₁** on both unseen synthetic test patches (97.52% F1) and multi-biome Sentinel-2 L2A reference scenes (100% F1).  
1. Hansen, M. C., et al. (2013). *High-Resolution Global Maps of 21st-Century Forest Cover Change*. Science, 342(6160), 850–853.  
2. FAO (2020). *Global Forest Resources Assessment 2020*. Rome.  
3. ESA Copernicus Sentinel-2 MSI Level-2A Spectral Band Specifications (B3, B4, B8, B12).  
4. Key, C. H., & Benson, N. C. (2006). *Landscape Assessment: Normalized Burn Ratio (NBR)*. USDA Forest Service RMRS-GTR-164.
