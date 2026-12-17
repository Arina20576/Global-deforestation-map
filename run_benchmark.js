"use strict";

const { runFullBenchmark } = require("./spectral_classifier");

const report = runFullBenchmark(150);

console.log("=== CanopyWatch Spectral Deforestation Benchmark (Disjoint Train/Test Split) ===");
console.log("Hypothesis:", report.hypothesis.statement);
console.log(
  `Training: ${report.trainingSummary.numTrees} CART trees (${report.trainingSummary.splitCriterion}), ` +
    `${report.trainingSummary.trainPatches} train patches (${report.trainingSummary.trainPixelSamples} pixels)`
);
console.log("");

console.log("--- 1. Held-Out Test Split (N = " + report.patchCount + " patches) ---");
console.table(
  report.models.map((m) => ({
    Model: m.model,
    "Acc (%)": m.accuracy,
    "Prec (%)": m.precision,
    "Rec (%)": m.recall,
    "F1 (%)": m.f1Score,
    "FPR (%)": m.fpr,
    "Cloud/Leaf FP (%)": m.confounderFpr,
    "TP/FP/TN/FN": `${m.tp}/${m.fp}/${m.tn}/${m.fn}`,
    "ms/patch": m.meanLatencyMs
  }))
);

console.log("--- 2. Learned Gini Feature Importances ---");
console.table(report.trainingSummary.featureImportances);

console.log(
  `--- 3. Multi-Biome Sentinel-2 L2A Reference Validation (N = ${report.externalValidation.sampleCount} scenes) ---`
);
console.table(
  report.externalValidation.models.map((m) => ({
    Model: m.model,
    "Acc (%)": m.accuracy,
    "Prec (%)": m.precision,
    "Rec (%)": m.recall,
    "F1 (%)": m.f1Score,
    "TP/FP/TN/FN": `${m.tp}/${m.fp}/${m.tn}/${m.fn}`
  }))
);

console.log(
  `FP Reduction vs Single-Date NDVI: ${report.hypothesis.observedFpReductionVsSinglePct}% (target >= ${report.hypothesis.fpReductionTargetPct}%)`
);
console.log(
  `FP Reduction vs Bi-Temporal Delta-NDVI: ${report.hypothesis.observedFpReductionVsDeltaPct}% (target >= ${report.hypothesis.fpReductionTargetPct}%)`
);
console.log(`Hypothesis Verification Result: ${report.hypothesis.passed ? "CONFIRMED (PASS)" : "FAILED"}`);
