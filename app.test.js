"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { EventEmitter } = require("node:events");
const { createAppServer } = require("../server");
const { runFullBenchmark, verifyLocationPatch } = require("../engine/spectral_classifier");

function invokeServer(server, method, url, bodyObj = null) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.headers = { "content-type": "application/json" };

    let statusCode = 200;
    const chunks = [];
    const res = {
      writeHead(code) {
        statusCode = code;
      },
      end(chunk) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const raw = Buffer.concat(chunks).toString("utf8");
        try {
          resolve({ status: statusCode, json: raw ? JSON.parse(raw) : {} });
        } catch (err) {
          reject(err);
        }
      }
    };

    server.emit("request", req, res);
    process.nextTick(() => {
      if (bodyObj !== null) {
        req.emit("data", JSON.stringify(bodyObj));
      }
      req.emit("end");
    });
  });
}

test("Spectral classifier N=150 held-out + N=40 external validation passes hypothesis targets", () => {
  const report = runFullBenchmark(150);
  assert.equal(report.patchCount, 150);
  assert.equal(report.models.length, 3);
  assert.equal(report.trainingSummary.numTrees, 15);
  assert.ok(report.trainingSummary.featureImportances.length >= 6);
  assert.equal(report.externalValidation.sampleCount, 40);
  assert.ok(report.externalValidation.models[2].f1Score >= 95.0);
  assert.ok(
    report.hypothesis.observedF1Pct >= 93.0,
    `Expected F1 >= 93%, got ${report.hypothesis.observedF1Pct}%`
  );
  assert.ok(
    report.hypothesis.observedFpReductionVsSinglePct >= 35.0,
    `Expected FP reduction >= 35%, got ${report.hypothesis.observedFpReductionVsSinglePct}%`
  );
  assert.equal(report.hypothesis.passed, true);
});

test("verifyLocationPatch distinguishes clear-cuts from cloud shadows", () => {
  const clearcut = verifyLocationPatch({
    lat: -6.2,
    lon: -54.8,
    stratum: "clearcut",
    biome: "Amazon"
  });
  const cloud = verifyLocationPatch({
    lat: 0.4,
    lon: 21.8,
    stratum: "cloud_shadow",
    biome: "Congo"
  });

  assert.equal(clearcut.verdicts.hybridSpectralRF.detectedClearing, true);
  assert.ok(clearcut.verdicts.hybridSpectralRF.maxConnectedClearingHa >= 0.5);
  assert.equal(cloud.verdicts.hybridSpectralRF.detectedClearing, false);
});

test("SQLite REST API enforces Victory lock, Goal Reached transition, and AI-screened reports", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "canopywatch-test-"));
  const dbPath = path.join(tmpDir, "test.db");
  const server = createAppServer({ dbPath });

  t.after(() => {
    server.db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. State endpoint returns cited hotspots, petitions, benchmark
  const stateRes = await invokeServer(server, "GET", "/api/state");
  assert.equal(stateRes.status, 200);
  const stateData = stateRes.json;
  assert.equal(stateData.serverMode, "sqlite");
  assert.ok(stateData.hotspots.every((h) => typeof h.sourceCitation === "string" && h.sourceCitation.length > 0));

  // 2. Victory petition cannot be signed (Bug #1 fix)
  const victoryRes = await invokeServer(server, "POST", "/api/petitions/pet-mau-recovery/sign", {
    name: "Tester",
    email: "t1@example.com",
    country: "Moldova"
  });
  assert.equal(victoryRes.status, 409);

  // 3. Signing a petition increments count & prevents duplicate email
  const signRes = await invokeServer(server, "POST", "/api/petitions/pet-amazon-zero/sign", {
    name: "Elena Popa",
    email: "elena@example.com",
    country: "Romania"
  });
  assert.equal(signRes.status, 200);
  assert.equal(signRes.json.petition.signatures, 184251);

  const dupRes = await invokeServer(server, "POST", "/api/petitions/pet-amazon-zero/sign", {
    name: "Elena Popa",
    email: "elena@example.com",
    country: "Romania"
  });
  assert.equal(dupRes.status, 409);

  // 4. Reaching goal sets status to "Goal Reached" (Bug #2 fix) and locks further signs
  server.db
    .prepare("UPDATE petitions SET signatures = 99999, goal = 100000, status = 'Near Goal' WHERE id = 'pet-chaco-stop'")
    .run();
  const goalRes = await invokeServer(server, "POST", "/api/petitions/pet-chaco-stop/sign", {
    name: "Ion Rusu",
    email: "ion@example.com",
    country: "Moldova"
  });
  assert.equal(goalRes.status, 200);
  assert.equal(goalRes.json.petition.signatures, 100000);
  assert.equal(goalRes.json.petition.status, "Goal Reached");

  const postGoalRes = await invokeServer(server, "POST", "/api/petitions/pet-chaco-stop/sign", {
    name: "Ana",
    email: "ana@example.com",
    country: "Moldova"
  });
  assert.equal(postGoalRes.status, 409);

  // 5. Creating a community report persists hotspot + petition + AI spectral verification
  const reportRes = await invokeServer(server, "POST", "/api/reports", {
    title: "Codrii Reserve Edge",
    country: "Moldova",
    region: "Europe",
    lat: 47.1,
    lon: 28.4,
    driver: "Illegal Logging & Timber",
    severity: "Critical",
    summary: "Unpermitted oak clearing detected along forest road.",
    petitionTitle: "Protect Codrii Reserve Edge",
    petitionTarget: "Moldsilva & Environmental Protection Inspectorate",
    petitionGoal: 5000
  });
  assert.equal(reportRes.status, 201);
  assert.equal(reportRes.json.hotspot.isCommunity, true);
  assert.ok(reportRes.json.hotspot.aiVerified.confidence > 0.7);
  assert.equal(reportRes.json.petition.signatures, 1);
});
