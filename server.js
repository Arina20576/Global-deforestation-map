"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { INITIAL_HOTSPOTS, INITIAL_PETITIONS, CURRENT_PROJECTS } = require("./data/seed");
const { WORLD_GEOJSON } = require("./data/world-geojson");
const { runFullBenchmark, verifyLocationPatch } = require("./engine/spectral_classifier");

const ROOT_DIR = __dirname;
const DEFAULT_DB_PATH = path.join(ROOT_DIR, "data", "canopywatch.db");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".md": "text/markdown; charset=utf-8"
};

function initDatabase(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS hotspots (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      region TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      severity TEXT NOT NULL,
      annual_loss TEXT NOT NULL,
      driver TEXT NOT NULL,
      status TEXT NOT NULL,
      biome TEXT NOT NULL,
      default_stratum TEXT NOT NULL,
      source_citation TEXT NOT NULL,
      summary TEXT NOT NULL,
      is_community INTEGER NOT NULL DEFAULT 0,
      ai_verified_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS petitions (
      id TEXT PRIMARY KEY,
      hotspot_id TEXT NOT NULL,
      title TEXT NOT NULL,
      region TEXT NOT NULL,
      country TEXT NOT NULL,
      target TEXT NOT NULL,
      signatures INTEGER NOT NULL,
      goal INTEGER NOT NULL,
      status TEXT NOT NULL,
      description TEXT NOT NULL,
      is_community INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (hotspot_id) REFERENCES hotspots(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS signatures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      petition_id TEXT NOT NULL,
      signer_name TEXT NOT NULL,
      signer_email TEXT NOT NULL,
      signer_country TEXT NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(petition_id, signer_email),
      FOREIGN KEY (petition_id) REFERENCES petitions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      region TEXT NOT NULL,
      location TEXT NOT NULL,
      metric TEXT NOT NULL,
      partner TEXT NOT NULL,
      description TEXT NOT NULL,
      hotspot_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS benchmark_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patch_count INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS spectral_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hotspot_id TEXT,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      stratum TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const countHotspots = db.prepare("SELECT COUNT(*) AS cnt FROM hotspots").get().cnt;
  if (countHotspots === 0) {
    const insertHs = db.prepare(`
      INSERT INTO hotspots (
        id, name, country, region, lat, lon, severity, annual_loss, driver,
        status, biome, default_stratum, source_citation, summary, is_community, ai_verified_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const hs of INITIAL_HOTSPOTS) {
      const verification = verifyLocationPatch({
        lat: hs.lat,
        lon: hs.lon,
        stratum: hs.defaultStratum,
        biome: hs.biome
      });
      const aiSummary = {
        detectedClearing: verification.verdicts.hybridSpectralRF.detectedClearing,
        confidence: verification.verdicts.hybridSpectralRF.confidence,
        maxConnectedClearingHa: verification.verdicts.hybridSpectralRF.maxConnectedClearingHa,
        meanDeltaNBR: verification.indices.meanDeltaNBR
      };
      insertHs.run(
        hs.id,
        hs.name,
        hs.country,
        hs.region,
        hs.lat,
        hs.lon,
        hs.severity,
        hs.annualLoss,
        hs.driver,
        hs.status,
        hs.biome,
        hs.defaultStratum,
        hs.sourceCitation,
        hs.summary,
        hs.isCommunity ? 1 : 0,
        JSON.stringify(aiSummary)
      );
    }
  }

  const countPetitions = db.prepare("SELECT COUNT(*) AS cnt FROM petitions").get().cnt;
  if (countPetitions === 0) {
    const insertPet = db.prepare(`
      INSERT INTO petitions (
        id, hotspot_id, title, region, country, target, signatures, goal, status, description, is_community
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of INITIAL_PETITIONS) {
      insertPet.run(
        p.id,
        p.hotspotId,
        p.title,
        p.region,
        p.country,
        p.target,
        p.signatures,
        p.goal,
        p.status,
        p.description,
        p.isCommunity ? 1 : 0
      );
    }
  }

  const countProjects = db.prepare("SELECT COUNT(*) AS cnt FROM projects").get().cnt;
  if (countProjects === 0) {
    const insertProj = db.prepare(`
      INSERT INTO projects (
        id, title, category, region, location, metric, partner, description, hotspot_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const pr of CURRENT_PROJECTS) {
      insertProj.run(
        pr.id,
        pr.title,
        pr.category,
        pr.region,
        pr.location,
        pr.metric,
        pr.partner,
        pr.description,
        pr.hotspotId
      );
    }
  }

  const latestBench = db
    .prepare("SELECT payload_json FROM benchmark_runs ORDER BY id DESC LIMIT 1")
    .get();
  let needsFreshBench = !latestBench;
  if (latestBench) {
    try {
      const parsed = JSON.parse(latestBench.payload_json);
      if (!parsed.trainingSummary || !parsed.externalValidation) {
        needsFreshBench = true;
      }
    } catch (_err) {
      needsFreshBench = true;
    }
  }
  if (needsFreshBench) {
    const bench = runFullBenchmark(150);
    db.prepare("INSERT INTO benchmark_runs (patch_count, payload_json) VALUES (?, ?)").run(
      bench.patchCount,
      JSON.stringify(bench)
    );
  }

  return db;
}

function mapHotspotRow(row) {
  return {
    id: row.id,
    name: row.name,
    country: row.country,
    region: row.region,
    lat: row.lat,
    lon: row.lon,
    severity: row.severity,
    annualLoss: row.annual_loss,
    driver: row.driver,
    status: row.status,
    biome: row.biome,
    defaultStratum: row.default_stratum,
    sourceCitation: row.source_citation,
    summary: row.summary,
    isCommunity: Boolean(row.is_community),
    aiVerified: row.ai_verified_json ? JSON.parse(row.ai_verified_json) : null
  };
}

function mapPetitionRow(row) {
  return {
    id: row.id,
    hotspotId: row.hotspot_id,
    title: row.title,
    region: row.region,
    country: row.country,
    target: row.target,
    signatures: row.signatures,
    goal: row.goal,
    status: row.status,
    description: row.description,
    isCommunity: Boolean(row.is_community)
  };
}

function mapProjectRow(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    region: row.region,
    location: row.location,
    metric: row.metric,
    partner: row.partner,
    description: row.description,
    hotspotId: row.hotspot_id
  };
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function getFullState(db) {
  const hotspots = db
    .prepare("SELECT * FROM hotspots ORDER BY is_community DESC, rowid ASC")
    .all()
    .map(mapHotspotRow);
  const petitions = db
    .prepare("SELECT * FROM petitions ORDER BY is_community DESC, rowid ASC")
    .all()
    .map(mapPetitionRow);
  const projects = db.prepare("SELECT * FROM projects ORDER BY rowid ASC").all().map(mapProjectRow);
  const latestBench = db
    .prepare("SELECT payload_json FROM benchmark_runs ORDER BY id DESC LIMIT 1")
    .get();
  const verificationCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM spectral_verifications")
    .get().cnt;

  return {
    serverMode: "sqlite",
    dbEngine: "SQLite (node:sqlite)",
    hotspots,
    petitions,
    projects,
    benchmark: latestBench ? JSON.parse(latestBench.payload_json) : null,
    verificationCount
  };
}

function createAppServer(options = {}) {
  const dbPath = options.dbPath || DEFAULT_DB_PATH;
  const db = initDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = reqUrl.pathname;
    const method = req.method || "GET";

    try {
      // ==================== API ROUTES ====================
      if (method === "GET" && pathname === "/api/health") {
        const hsCnt = db.prepare("SELECT COUNT(*) AS cnt FROM hotspots").get().cnt;
        const petCnt = db.prepare("SELECT COUNT(*) AS cnt FROM petitions").get().cnt;
        const sigSum = db.prepare("SELECT COALESCE(SUM(signatures), 0) AS total FROM petitions").get().total;
        return sendJson(res, 200, {
          status: "ok",
          database: "sqlite",
          engine: "CanopyWatch Spectral RF v2.0",
          hotspotCount: hsCnt,
          petitionCount: petCnt,
          totalSignatures: sigSum
        });
      }

      if (method === "GET" && pathname === "/api/state") {
        return sendJson(res, 200, getFullState(db));
      }

      if (method === "GET" && pathname === "/api/gis/world-geojson") {
        return sendJson(res, 200, WORLD_GEOJSON);
      }

      if (method === "POST" && pathname === "/api/benchmark/run") {
        const body = await readJsonBody(req);
        const count = Math.max(30, Math.min(300, parseInt(body.patchCount, 10) || 150));
        const bench = runFullBenchmark(count);
        db.prepare("INSERT INTO benchmark_runs (patch_count, payload_json) VALUES (?, ?)").run(
          bench.patchCount,
          JSON.stringify(bench)
        );
        return sendJson(res, 200, bench);
      }

      if (method === "POST" && pathname === "/api/verify-patch") {
        const body = await readJsonBody(req);
        const lat = Number(body.lat);
        const lon = Number(body.lon);
        const stratum = String(body.stratum || "clearcut");
        const biome = String(body.biome || "Global Forest Basin");
        const hotspotId = body.hotspotId ? String(body.hotspotId) : null;

        if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
          return sendJson(res, 400, { error: "Invalid latitude or longitude coordinates." });
        }

        const allowedStrata = new Set([
          "clearcut",
          "selective_road",
          "cloud_shadow",
          "seasonal_leafoff",
          "subthreshold_gap"
        ]);
        const safeStratum = allowedStrata.has(stratum) ? stratum : "clearcut";
        const result = verifyLocationPatch({ lat, lon, stratum: safeStratum, biome });

        db.prepare(
          "INSERT INTO spectral_verifications (hotspot_id, lat, lon, stratum, payload_json) VALUES (?, ?, ?, ?, ?)"
        ).run(hotspotId, lat, lon, safeStratum, JSON.stringify(result));

        return sendJson(res, 200, result);
      }

      const signMatch = pathname.match(/^\/api\/petitions\/([^/]+)\/sign$/);
      if (method === "POST" && signMatch) {
        const petitionId = decodeURIComponent(signMatch[1]);
        const body = await readJsonBody(req);
        const signerName = String(body.name || "").trim();
        const signerEmail = String(body.email || "").trim().toLowerCase();
        const signerCountry = String(body.country || "").trim();
        const comment = String(body.comment || "").trim();

        if (!signerName || !signerEmail || !signerCountry) {
          return sendJson(res, 400, { error: "Name, email, and country are required to sign." });
        }

        const pet = db.prepare("SELECT * FROM petitions WHERE id = ?").get(petitionId);
        if (!pet) {
          return sendJson(res, 404, { error: "Petition not found." });
        }

        if (pet.status === "Victory" || pet.status === "Goal Reached") {
          return sendJson(res, 409, {
            error: `Petition is closed because its status is "${pet.status}".`
          });
        }

        const existing = db
          .prepare("SELECT id FROM signatures WHERE petition_id = ? AND signer_email = ?")
          .get(petitionId, signerEmail);
        if (existing) {
          return sendJson(res, 409, { error: "This email address has already signed this petition." });
        }

        const newSignatures = pet.signatures + 1;
        let nextStatus = pet.status;
        if (newSignatures >= pet.goal) {
          nextStatus = "Goal Reached";
        } else if (newSignatures / pet.goal >= 0.8 && pet.status !== "Urgent") {
          nextStatus = "Near Goal";
        }

        db.exec("BEGIN");
        try {
          db.prepare(
            "INSERT INTO signatures (petition_id, signer_name, signer_email, signer_country, comment) VALUES (?, ?, ?, ?, ?)"
          ).run(petitionId, signerName, signerEmail, signerCountry, comment);
          db.prepare("UPDATE petitions SET signatures = ?, status = ? WHERE id = ?").run(
            newSignatures,
            nextStatus,
            petitionId
          );
          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }

        const updated = mapPetitionRow(
          db.prepare("SELECT * FROM petitions WHERE id = ?").get(petitionId)
        );
        return sendJson(res, 200, { petition: updated });
      }

      if (method === "POST" && pathname === "/api/reports") {
        const body = await readJsonBody(req);
        const title = String(body.title || "").trim();
        const country = String(body.country || "").trim();
        const region = String(body.region || "").trim();
        const lat = Number(body.lat);
        const lon = Number(body.lon);
        const driver = String(body.driver || "").trim();
        const severity = String(body.severity || "High").trim();
        const summary = String(body.summary || "").trim();
        const petTitle = String(body.petitionTitle || "").trim();
        const petTarget = String(body.petitionTarget || "").trim();
        const petGoal = Math.max(100, parseInt(body.petitionGoal, 10) || 10000);
        const reporterEmail = String(body.reporterEmail || "community@canopywatch.local")
          .trim()
          .toLowerCase();

        if (
          !title ||
          !country ||
          !region ||
          Number.isNaN(lat) ||
          Number.isNaN(lon) ||
          !driver ||
          !summary ||
          !petTitle ||
          !petTarget
        ) {
          return sendJson(res, 400, { error: "All required report and petition fields must be filled." });
        }

        const idSuffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        const hotspotId = `hs-comm-${idSuffix}`;
        const petitionId = `pet-comm-${idSuffix}`;
        const stratum = severity === "Critical" ? "clearcut" : "selective_road";
        const biome = `${region} Community Alert Zone`;

        const verification = verifyLocationPatch({ lat, lon, stratum, biome });
        const aiSummary = {
          detectedClearing: verification.verdicts.hybridSpectralRF.detectedClearing,
          confidence: verification.verdicts.hybridSpectralRF.confidence,
          maxConnectedClearingHa: verification.verdicts.hybridSpectralRF.maxConnectedClearingHa,
          meanDeltaNBR: verification.indices.meanDeltaNBR
        };

        db.exec("BEGIN");
        try {
          db.prepare(`
            INSERT INTO hotspots (
              id, name, country, region, lat, lon, severity, annual_loss, driver,
              status, biome, default_stratum, source_citation, summary, is_community, ai_verified_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
          `).run(
            hotspotId,
            title,
            country,
            region,
            lat,
            lon,
            severity,
            "Community Alert (AI Screened)",
            driver,
            "Active Threat",
            biome,
            stratum,
            `Community Report (${new Date().toISOString().slice(0, 10)}) + Sentinel-2 Spectral Pre-Screen`,
            summary,
            JSON.stringify(aiSummary)
          );

          db.prepare(`
            INSERT INTO petitions (
              id, hotspot_id, title, region, country, target, signatures, goal, status, description, is_community
            ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, 1)
          `).run(
            petitionId,
            hotspotId,
            petTitle,
            region,
            country,
            petTarget,
            petGoal,
            severity === "Critical" ? "Urgent" : "Trending",
            summary
          );

          db.prepare(
            "INSERT INTO signatures (petition_id, signer_name, signer_email, signer_country, comment) VALUES (?, ?, ?, ?, ?)"
          ).run(petitionId, "Issue Reporter", reporterEmail, country, "Initial community report submission");

          db.exec("COMMIT");
        } catch (err) {
          db.exec("ROLLBACK");
          throw err;
        }

        const newHotspot = mapHotspotRow(db.prepare("SELECT * FROM hotspots WHERE id = ?").get(hotspotId));
        const newPetition = mapPetitionRow(db.prepare("SELECT * FROM petitions WHERE id = ?").get(petitionId));

        return sendJson(res, 201, {
          hotspot: newHotspot,
          petition: newPetition,
          verification
        });
      }

      // ==================== STATIC FILE SERVING ====================
      const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const safePath = path.normalize(path.join(ROOT_DIR, relPath));
      if (!safePath.startsWith(ROOT_DIR)) {
        res.writeHead(403);
        return res.end("Forbidden");
      }

      // Prevent leaking database binary via HTTP
      if (safePath.endsWith(".db") || safePath.endsWith(".db-wal") || safePath.endsWith(".db-shm")) {
        res.writeHead(403);
        return res.end("Forbidden");
      }

      fs.readFile(safePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          return res.end("Not found");
        }
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        res.end(data);
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || "Internal server error" });
    }
  });

  server.db = db;
  return server;
}

if (require.main === module) {
  const port = parseInt(process.env.PORT, 10) || 8765;
  const host = process.env.HOST || "127.0.0.1";
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`CanopyWatch SQLite server running at http://${host}:${port}`);
  });
}

module.exports = { createAppServer, initDatabase };
