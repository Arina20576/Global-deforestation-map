"use strict";

const { runFullBenchmark } = require("./spectral_classifier");

const report = runFullBenchmark(150);

console.log("=== CanopyWatch Spectral Deforestation Benchmark (N = " + report.patchCount + " patches) ===");
console.log("Hypothesis:", report.hypothesis.statement);
console.log("");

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

console.log(
  `FP Reduction vs Single-Date NDVI: ${report.hypothesis.observedFpReductionVsSinglePct}% (target >= ${report.hypothesis.fpReductionTargetPct}%)`
);
console.log(
  `FP Reduction vs Bi-Temporal Delta-NDVI: ${report.hypothesis.observedFpReductionVsDeltaPct}% (target >= ${report.hypothesis.fpReductionTargetPct}%)`
);
console.log(`Hypothesis Verification Result: ${report.hypothesis.passed ? "CONFIRMED (PASS)" : "FAILED"}`);
