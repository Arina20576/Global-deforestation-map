(function () {
  "use strict";

  const SESSION_SIGNED_KEY = "canopywatch_session_signed_ids";

  const state = {
    serverMode: "connecting",
    hotspots: [],
    petitions: [],
    projects: [],
    benchmark: null,
    worldGeoJson: null,
    signedIds: loadSessionSignedIds()
  };

  const ui = {
    activeView: "home",
    selectedHotspotId: null,
    mapRegion: "All",
    mapSearch: "",
    activeLayer: "vector",
    petitionStatus: "All",
    petitionSearch: "",
    projectCategory: "All",
    pickMode: false,
    leafletMap: null,
    markersLayer: null,
    vectorGeoLayer: null,
    osmLayer: null,
    satLayer: null,
    gfwLossLayer: null
  };

  function loadSessionSignedIds() {
    try {
      const raw = sessionStorage.getItem(SESSION_SIGNED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_err) {
      return [];
    }
  }

  function saveSessionSignedIds() {
    try {
      sessionStorage.setItem(SESSION_SIGNED_KEY, JSON.stringify(state.signedIds));
    } catch (_err) {
      // Ignore storage failures
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatNumber(num) {
    return Number(num || 0).toLocaleString("en-US");
  }

  function inferRegionFromCoords(lat, lon) {
    if (lon < -30) return lat >= 12 ? "North America" : "South America";
    if (lon >= -30 && lon <= 55) return lat >= 35 ? "Europe" : "Africa";
    if (lat < -10 && lon > 110) return "Oceania";
    return "Asia";
  }

  function isCampaignClosed(pet) {
    return pet.status === "Victory" || pet.status === "Goal Reached";
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3800);
  }

  async function apiJson(url, options = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  // ==================== NAVIGATION & TOP-DOWN MENUS ====================
  function closeAllDropdowns() {
    document.querySelectorAll(".has-dropdown.is-open").forEach((el) => {
      el.classList.remove("is-open");
      const btn = el.querySelector(".nav-dropdown-trigger");
      if (btn) btn.setAttribute("aria-expanded", "false");
    });
  }

  function switchView(viewName, scrollTargetId) {
    const valid = ["home", "projects", "science", "economics", "help", "about"];
    const nextView = valid.includes(viewName) ? viewName : "home";
    ui.activeView = nextView;

    valid.forEach((name) => {
      const el = document.getElementById(`view-${name}`);
      if (el) {
        const active = name === nextView;
        el.hidden = !active;
        el.classList.toggle("is-active", active);
      }
    });

    document.querySelectorAll("[data-nav-view]").forEach((el) => {
      if (el.classList.contains("nav-link")) {
        el.classList.toggle("is-active", el.getAttribute("data-nav-view") === nextView);
      }
    });

    const nav = document.getElementById("primary-nav");
    const mobileToggle = document.getElementById("mobile-menu-toggle");
    if (nav && nav.classList.contains("is-open")) {
      nav.classList.remove("is-open");
      if (mobileToggle) mobileToggle.setAttribute("aria-expanded", "false");
    }
    closeAllDropdowns();

    if (nextView === "home" && ui.leafletMap) {
      requestAnimationFrame(() => ui.leafletMap.invalidateSize());
    }

    if (scrollTargetId) {
      requestAnimationFrame(() => {
        const target = document.getElementById(scrollTargetId);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function setupNavigation() {
    const mobileToggle = document.getElementById("mobile-menu-toggle");
    const primaryNav = document.getElementById("primary-nav");

    if (mobileToggle && primaryNav) {
      mobileToggle.addEventListener("click", () => {
        const open = primaryNav.classList.toggle("is-open");
        mobileToggle.setAttribute("aria-expanded", String(open));
      });
    }

    document.querySelectorAll(".nav-dropdown-trigger").forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        const parent = trigger.closest(".has-dropdown");
        if (!parent) return;
        const wasOpen = parent.classList.contains("is-open");
        closeAllDropdowns();
        if (!wasOpen) {
          parent.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
        }
        const targetView = trigger.getAttribute("data-nav-view");
        if (targetView && window.innerWidth > 900) {
          switchView(targetView);
        }
        e.stopPropagation();
      });
    });

    document.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      const navTrigger = target.closest("[data-nav-view]");
      if (navTrigger && !navTrigger.classList.contains("nav-dropdown-trigger")) {
        e.preventDefault();
        const view = navTrigger.getAttribute("data-nav-view");
        const scrollTarget = navTrigger.getAttribute("data-scroll-target");
        const projectFilter = navTrigger.getAttribute("data-project-filter");

        if (projectFilter) {
          ui.projectCategory = projectFilter === "all" ? "All" : projectFilter;
          renderProjects();
          syncProjectFilterPills();
        }
        switchView(view, scrollTarget);
        return;
      }

      if (!target.closest(".has-dropdown")) {
        closeAllDropdowns();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllDropdowns();
        closeModal("sign-modal");
        closeModal("report-modal");
        if (ui.pickMode) setPickMode(false);
      }
    });
  }

  // ==================== TELEMETRY & STATS ====================
  function renderStats() {
    const totalSignatures = state.petitions.reduce((sum, p) => sum + Number(p.signatures || 0), 0);
    const totalHotspots = state.hotspots.length;
    const totalPetitions = state.petitions.length;
    const signedCount = state.signedIds.length;
    const proposedModel = state.benchmark?.models?.[2];

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText("stat-signatures", formatNumber(totalSignatures));
    setText("stat-hotspots", formatNumber(totalHotspots));
    setText("stat-f1-score", proposedModel ? `${proposedModel.f1Score}%` : "96.7%");
    setText("stat-signed-by-you", formatNumber(signedCount));
    setText("banner-hotspot-count", formatNumber(totalHotspots));
    setText("banner-petition-count", formatNumber(totalPetitions));
    setText("about-total-petitions", formatNumber(totalPetitions));
    if (proposedModel) {
      setText("about-f1-metric", `${proposedModel.f1Score}% F1`);
    }

    const statusPill = document.getElementById("backend-status-pill");
    const dbBadge = document.getElementById("db-mode-badge");
    if (state.serverMode === "sqlite") {
      if (statusPill) statusPill.textContent = "SQLITE BACKEND ACTIVE";
      if (dbBadge) dbBadge.textContent = "SQLite DB";
    } else {
      if (statusPill) statusPill.textContent = "OFFLINE FALLBACK";
      if (dbBadge) dbBadge.textContent = "Offline";
    }
  }

  // ==================== LEAFLET GIS MAP ====================
  function getFilteredHotspots() {
    const q = ui.mapSearch.trim().toLowerCase();
    return state.hotspots.filter((hs) => {
      const matchesRegion = ui.mapRegion === "All" || hs.region === ui.mapRegion;
      if (!matchesRegion) return false;
      if (!q) return true;
      const hay = `${hs.name} ${hs.country} ${hs.region} ${hs.driver} ${hs.biome} ${hs.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function getMarkerColor(hs) {
    if (hs.status === "Protected" || hs.severity === "Protected") return "#16a34a";
    if (hs.isCommunity) return "#4ade80";
    if (hs.severity === "Critical") return "#facc15";
    return "#fef08a";
  }

  function initLeafletMap() {
    const mapEl = document.getElementById("leaflet-map");
    if (!mapEl || typeof window.L === "undefined") return;

    const map = L.map(mapEl, {
      center: [12, 12],
      zoom: 2,
      minZoom: 2,
      maxZoom: 13,
      worldCopyJump: true
    });

    // Offline-safe Vector GIS layer from /api/gis/world-geojson
    const vectorGroup = L.layerGroup();
    if (state.worldGeoJson) {
      L.geoJSON(state.worldGeoJson, {
        style: {
          color: "#16a34a",
          weight: 1.3,
          fillColor: "#dcfce7",
          fillOpacity: 0.92
        }
      }).addTo(vectorGroup);
    }

    // Add clean WGS84 graticule lines for spatial context
    for (let lat = -60; lat <= 60; lat += 30) {
      L.polyline(
        [
          [lat, -180],
          [lat, 180]
        ],
        { color: lat === 0 ? "#cbe4d0" : "#e5efe7", weight: lat === 0 ? 1.2 : 0.8, dashArray: "4 4", interactive: false }
      ).addTo(vectorGroup);
    }
    for (let lon = -150; lon <= 150; lon += 30) {
      L.polyline(
        [
          [-85, lon],
          [85, lon]
        ],
        { color: "#e5efe7", weight: 0.8, dashArray: "4 4", interactive: false }
      ).addTo(vectorGroup);
    }

    const osmLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18
    });

    const satLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri &mdash; World Imagery",
        maxZoom: 18
      }
    );

    const gfwLossLayer = L.tileLayer(
      "https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png",
      {
        attribution: "Tree Cover Loss &copy; Global Forest Watch / UMD",
        opacity: 0.78,
        maxZoom: 12
      }
    );

    // Always mount vector base underneath so offline/sandboxed mode never shows blank tiles
    vectorGroup.addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      if (!ui.pickMode) return;
      const lat = Number(Math.max(-85, Math.min(85, e.latlng.lat)).toFixed(2));
      const lon = Number(Math.max(-180, Math.min(180, e.latlng.lng)).toFixed(2));
      setPickMode(false);
      openReportModalWithCoords(lat, lon);
      showToast(`Pinned Leaflet coordinates (${lat}°, ${lon}°). Complete your report.`);
    });

    ui.leafletMap = map;
    ui.markersLayer = markersLayer;
    ui.vectorGeoLayer = vectorGroup;
    ui.osmLayer = osmLayer;
    ui.satLayer = satLayer;
    ui.gfwLossLayer = gfwLossLayer;
  }

  function setMapLayer(layerName) {
    ui.activeLayer = layerName;
    if (!ui.leafletMap) return;

    [ui.osmLayer, ui.satLayer, ui.gfwLossLayer].forEach((layer) => {
      if (layer && ui.leafletMap.hasLayer(layer)) {
        ui.leafletMap.removeLayer(layer);
      }
    });

    if (layerName === "osm" && ui.osmLayer) {
      ui.osmLayer.addTo(ui.leafletMap);
    } else if (layerName === "satellite") {
      if (ui.satLayer) ui.satLayer.addTo(ui.leafletMap);
      if (ui.gfwLossLayer) ui.gfwLossLayer.addTo(ui.leafletMap);
    }

    document.querySelectorAll("#map-layer-switcher [data-map-layer]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-map-layer") === layerName);
    });
  }

  function renderMapMarkers() {
    const countLabel = document.getElementById("visible-hotspot-count");
    const visible = getFilteredHotspots();

    if (countLabel) {
      countLabel.textContent = `Showing ${visible.length} of ${state.hotspots.length} hotspots`;
    }
    if (visible.length > 0 && !visible.some((h) => h.id === ui.selectedHotspotId)) {
      ui.selectedHotspotId = visible[0].id;
    }

    if (!ui.markersLayer || typeof window.L === "undefined") return;
    ui.markersLayer.clearLayers();

    visible.forEach((hs) => {
      const selected = hs.id === ui.selectedHotspotId;
      const marker = L.circleMarker([hs.lat, hs.lon], {
        radius: selected ? 10 : 7.5,
        color: "#111111",
        weight: selected ? 3 : 2,
        fillColor: getMarkerColor(hs),
        fillOpacity: 0.95
      });

      marker.bindTooltip(
        `<strong>${escapeHtml(hs.name)}</strong><br>${escapeHtml(hs.country)} &bull; ${escapeHtml(hs.severity)}`,
        { direction: "top", offset: [0, -6] }
      );

      marker.on("click", () => {
        if (ui.pickMode) return;
        ui.selectedHotspotId = hs.id;
        renderMapMarkers();
        renderHotspotInspector();
      });

      marker.addTo(ui.markersLayer);
    });
  }

  function renderHotspotInspector() {
    const panel = document.getElementById("hotspot-inspector");
    if (!panel) return;

    const hs = state.hotspots.find((h) => h.id === ui.selectedHotspotId);
    if (!hs) {
      panel.innerHTML = `
        <div class="empty-state">
          <h3>No matching hotspots</h3>
          <p>Try clearing your region filter or search query, or add a new deforestation issue.</p>
          <button type="button" class="btn btn-yellow btn-sm" data-open-report>+ Report an Issue</button>
        </div>
      `;
      return;
    }

    const linkedPetitions = state.petitions.filter((p) => p.hotspotId === hs.id);
    const severityTagClass = hs.status === "Protected" ? "tag-green" : "tag-yellow";
    const ai = hs.aiVerified;

    panel.innerHTML = `
      <div class="inspector-header">
        <div class="inspector-badges">
          <span class="tag ${severityTagClass}">${escapeHtml(hs.severity)} Alert</span>
          <span class="tag tag-white">${escapeHtml(hs.region)}</span>
          ${hs.isCommunity ? '<span class="tag tag-green">Community Reported</span>' : ""}
        </div>
        <h3>${escapeHtml(hs.name)}</h3>
        <div class="inspector-location">${escapeHtml(hs.country)} &bull; ${hs.lat}&deg;, ${hs.lon}&deg;</div>
      </div>

      <div class="inspector-metrics">
        <div class="metric-chip">
          <small>Estimated Loss</small>
          <strong>${escapeHtml(hs.annualLoss || "Under Review")}</strong>
        </div>
        <div class="metric-chip metric-chip-yellow">
          <small>Primary Driver</small>
          <strong>${escapeHtml(hs.driver)}</strong>
        </div>
      </div>

      ${
        ai
          ? `<div class="ai-badge-box">
              <div>
                <strong>Sentinel-2 Spectral RF Check:</strong>
                ${ai.detectedClearing ? "Clearing &ge;0.5 ha Confirmed" : "Sub-Threshold / Protected"}
                (${Math.round(ai.confidence * 100)}% conf. &bull; ${ai.maxConnectedClearingHa} ha &bull; &Delta;NBR ${ai.meanDeltaNBR})
              </div>
              <div>
                <button type="button" class="btn btn-sm btn-outline" data-inspect-science="${escapeHtml(hs.id)}">
                  Inspect Patch in AI Lab
                </button>
              </div>
            </div>`
          : ""
      }

      <p class="inspector-summary">${escapeHtml(hs.summary)}</p>

      <div class="citation-box">
        <strong>Source Citation:</strong> ${escapeHtml(hs.sourceCitation || "CanopyWatch Reference Registry")}
      </div>

      <div class="inspector-petitions">
        <h4>Linked Petitions (${linkedPetitions.length})</h4>
        ${
          linkedPetitions.length
            ? linkedPetitions
                .map((pet) => {
                  const pct = Math.min(100, Math.round((pet.signatures / pet.goal) * 100));
                  const signed = state.signedIds.includes(pet.id);
                  const closed = isCampaignClosed(pet);
                  const isDisabled = signed || closed;
                  const btnLabel = closed
                    ? pet.status === "Victory"
                      ? "Victory Reached"
                      : "Goal Reached"
                    : signed
                      ? "Signed by You"
                      : "Sign Petition";

                  return `
                    <div class="mini-petition">
                      <strong>${escapeHtml(pet.title)}</strong>
                      <div class="mini-petition-meta">
                        <span>${formatNumber(pet.signatures)} / ${formatNumber(pet.goal)}</span>
                        <span>${escapeHtml(pet.status)} (${pct}%)</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${pct}%"></div>
                      </div>
                      <button
                        type="button"
                        class="btn btn-sm ${isDisabled ? "btn-signed" : "btn-green"}"
                        data-sign-petition="${escapeHtml(pet.id)}"
                        ${isDisabled ? "disabled" : ""}
                      >
                        ${btnLabel}
                      </button>
                    </div>
                  `;
                })
                .join("")
            : `<p>No petition linked yet. Add one using the report tool.</p>`
        }
      </div>
    `;
  }

  function setPickMode(enabled) {
    ui.pickMode = enabled;
    const banner = document.getElementById("pick-banner");
    const wrapper = document.getElementById("leaflet-map-wrapper");
    if (banner) banner.hidden = !enabled;
    if (wrapper) wrapper.classList.toggle("is-picking", enabled);
  }

  function setupMapInteractions() {
    document.getElementById("toggle-pick-mode")?.addEventListener("click", () => {
      setPickMode(!ui.pickMode);
    });
    document.getElementById("cancel-pick-mode")?.addEventListener("click", () => {
      setPickMode(false);
    });

    document.getElementById("map-layer-switcher")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-map-layer]") : null;
      if (!btn) return;
      const layer = btn.getAttribute("data-map-layer");
      if (layer) setMapLayer(layer);
    });

    document.getElementById("map-search")?.addEventListener("input", (e) => {
      ui.mapSearch = e.target.value;
      renderMapMarkers();
      renderHotspotInspector();
    });

    document.getElementById("region-filters")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-region]") : null;
      if (!btn) return;
      ui.mapRegion = btn.getAttribute("data-region") || "All";
      document.querySelectorAll("#region-filters .pill").forEach((p) => {
        p.classList.toggle("is-active", p === btn);
      });
      renderMapMarkers();
      renderHotspotInspector();
    });
  }

  // ==================== PETITIONS DIRECTORY ====================
  function getFilteredPetitions() {
    const q = ui.petitionSearch.trim().toLowerCase();
    return state.petitions.filter((pet) => {
      if (ui.petitionStatus === "Signed") {
        if (!state.signedIds.includes(pet.id)) return false;
      } else if (ui.petitionStatus !== "All" && pet.status !== ui.petitionStatus) {
        return false;
      }

      if (!q) return true;
      const hay = `${pet.title} ${pet.country} ${pet.region} ${pet.target} ${pet.description}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function renderPetitions() {
    const grid = document.getElementById("petitions-grid");
    if (!grid) return;

    const list = getFilteredPetitions();
    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No petitions match your filter</h3>
          <p>Try another keyword, switch status filters, or launch a new petition for a forest near you.</p>
          <button type="button" class="btn btn-green btn-sm" data-open-report>+ Start a Petition</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = list
      .map((pet) => {
        const pct = Math.min(100, Math.round((pet.signatures / pet.goal) * 100));
        const signed = state.signedIds.includes(pet.id);
        const closed = isCampaignClosed(pet);
        const isDisabled = signed || closed;
        const statusClass = closed ? "tag-green" : "tag-yellow";
        const btnLabel = closed
          ? pet.status === "Victory"
            ? "Victory Reached"
            : "Goal Reached"
          : signed
            ? "Signed by You"
            : "Sign Petition";

        return `
          <article class="petition-card ${closed ? "is-victory" : ""}">
            <div class="petition-card-top">
              <span class="tag ${statusClass}">${escapeHtml(pet.status)}</span>
              <span class="tag tag-white">${escapeHtml(pet.country)} &bull; ${escapeHtml(pet.region)}</span>
            </div>
            <h3>${escapeHtml(pet.title)}</h3>
            <div class="petition-target">Target: ${escapeHtml(pet.target)}</div>
            <p class="petition-desc">${escapeHtml(pet.description)}</p>
            <div class="progress-block">
              <div class="progress-meta">
                <span>${formatNumber(pet.signatures)} signatures</span>
                <span>Goal: ${formatNumber(pet.goal)} (${pct}%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="petition-actions">
              <button
                type="button"
                class="locate-btn"
                data-locate-hotspot="${escapeHtml(pet.hotspotId)}"
              >
                Show on Map
              </button>
              <button
                type="button"
                class="btn btn-sm ${isDisabled ? "btn-signed" : "btn-green"}"
                data-sign-petition="${escapeHtml(pet.id)}"
                ${isDisabled ? "disabled" : ""}
              >
                ${btnLabel}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function focusHotspotOnMap(hotspotId) {
    const hs = state.hotspots.find((h) => h.id === hotspotId);
    if (!hs) return;
    switchView("home", "map-explorer");
    ui.mapRegion = "All";
    ui.mapSearch = "";
    const mapSearch = document.getElementById("map-search");
    if (mapSearch) mapSearch.value = "";
    document.querySelectorAll("#region-filters .pill").forEach((p) => {
      p.classList.toggle("is-active", p.getAttribute("data-region") === "All");
    });

    ui.selectedHotspotId = hs.id;
    renderMapMarkers();
    renderHotspotInspector();

    if (ui.leafletMap) {
      setTimeout(() => {
        ui.leafletMap.invalidateSize();
        ui.leafletMap.setView([hs.lat, hs.lon], 5, { animate: true });
      }, 80);
    }
  }

  function setupPetitionsInteractions() {
    document.getElementById("petition-search")?.addEventListener("input", (e) => {
      ui.petitionSearch = e.target.value;
      renderPetitions();
    });

    document.getElementById("petition-status-filters")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-status]") : null;
      if (!btn) return;
      ui.petitionStatus = btn.getAttribute("data-status") || "All";
      document.querySelectorAll("#petition-status-filters .pill").forEach((p) => {
        p.classList.toggle("is-active", p === btn);
      });
      renderPetitions();
    });

    document.addEventListener("click", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      const signBtn = target.closest("[data-sign-petition]");
      if (signBtn) {
        const petId = signBtn.getAttribute("data-sign-petition");
        if (petId) openSignModal(petId);
        return;
      }

      const locateBtn = target.closest("[data-locate-hotspot]");
      if (locateBtn) {
        const hsId = locateBtn.getAttribute("data-locate-hotspot");
        if (hsId) focusHotspotOnMap(hsId);
        return;
      }

      const scienceBtn = target.closest("[data-inspect-science]");
      if (scienceBtn) {
        const hsId = scienceBtn.getAttribute("data-inspect-science");
        if (hsId) openScienceForHotspot(hsId);
      }
    });
  }

  // ==================== CURRENT PROJECTS VIEW ====================
  function syncProjectFilterPills() {
    document.querySelectorAll("#project-category-filters .pill").forEach((p) => {
      p.classList.toggle("is-active", p.getAttribute("data-project-cat") === ui.projectCategory);
    });
  }

  function renderProjects() {
    const grid = document.getElementById("projects-grid");
    if (!grid) return;

    const projects = state.projects.filter(
      (p) => ui.projectCategory === "All" || p.category === ui.projectCategory
    );

    grid.innerHTML = projects
      .map(
        (proj) => `
          <article class="project-card">
            <div class="project-card-head">
              <span class="tag tag-green">${escapeHtml(proj.category)}</span>
              <span class="tag tag-yellow">${escapeHtml(proj.region)}</span>
            </div>
            <h3>${escapeHtml(proj.title)}</h3>
            <div class="project-meta-row">
              <span>${escapeHtml(proj.location)}</span>
              <span>&bull;</span>
              <span>${escapeHtml(proj.metric)}</span>
            </div>
            <p>${escapeHtml(proj.description)}</p>
            <small><strong>Partner:</strong> ${escapeHtml(proj.partner)}</small>
            <div>
              <button
                type="button"
                class="btn btn-yellow btn-sm"
                data-locate-hotspot="${escapeHtml(proj.hotspotId)}"
              >
                Inspect Region on Map
              </button>
            </div>
          </article>
        `
      )
      .join("");
  }

  function setupProjectFilters() {
    document.getElementById("project-category-filters")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-project-cat]") : null;
      if (!btn) return;
      ui.projectCategory = btn.getAttribute("data-project-cat") || "All";
      syncProjectFilterPills();
      renderProjects();
    });
  }

  // ==================== AI SCIENCE LAB ====================
  function renderBenchmark() {
    const bench = state.benchmark;
    if (!bench) return;

    const hypTag = document.getElementById("hypothesis-status-tag");
    const hypText = document.getElementById("hypothesis-text");
    const hypKpis = document.getElementById("hypothesis-kpis");
    const tbody = document.getElementById("benchmark-tbody");
    const charts = document.getElementById("benchmark-charts");

    if (hypTag) {
      hypTag.textContent = bench.hypothesis.passed ? "HYPOTHESIS CONFIRMED (PASS)" : "REVIEW NEEDED";
    }
    if (hypText) {
      hypText.textContent = bench.hypothesis.statement;
    }
    if (hypKpis) {
      hypKpis.innerHTML = `
        <div class="kpi-pill-box">
          <small>Proposed F1-Score</small>
          <strong>${bench.hypothesis.observedF1Pct}%</strong>
        </div>
        <div class="kpi-pill-box">
          <small>FP Cut vs Single NDVI</small>
          <strong>&minus;${bench.hypothesis.observedFpReductionVsSinglePct}%</strong>
        </div>
        <div class="kpi-pill-box">
          <small>FP Cut vs &Delta;NDVI</small>
          <strong>&minus;${bench.hypothesis.observedFpReductionVsDeltaPct}%</strong>
        </div>
      `;
    }

    if (tbody) {
      tbody.innerHTML = bench.models
        .map((m, idx) => {
          const isProposed = idx === bench.models.length - 1;
          return `
            <tr class="${isProposed ? "row-highlight-green" : ""}">
              <td><strong>${escapeHtml(m.model)}</strong></td>
              <td>${m.accuracy}%</td>
              <td>${m.precision}%</td>
              <td>${m.recall}%</td>
              <td><strong>${m.f1Score}%</strong></td>
              <td>${m.fpr}%</td>
              <td>${m.confounderFpr}%</td>
              <td>${m.tp} / ${m.fp} / ${m.tn} / ${m.fn}</td>
              <td>${m.meanLatencyMs} ms</td>
            </tr>
          `;
        })
        .join("");
    }

    if (charts) {
      charts.innerHTML = `
        <div class="chart-card">
          <h3>F1-Score Comparison Across N = ${bench.patchCount} Patches</h3>
          ${bench.models
            .map(
              (m) => `
              <div class="bar-row">
                <div class="bar-label-line">
                  <span>${escapeHtml(m.model)}</span>
                  <strong>${m.f1Score}%</strong>
                </div>
                <div class="bar-track">
                  <div class="bar-fill-green" style="width:${m.f1Score}%"></div>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
        <div class="chart-card">
          <h3>Cloud-Shadow &amp; Leaf-Off False Positive Rate (Lower is Better)</h3>
          ${bench.models
            .map(
              (m) => `
              <div class="bar-row">
                <div class="bar-label-line">
                  <span>${escapeHtml(m.model)}</span>
                  <strong>${m.confounderFpr}%</strong>
                </div>
                <div class="bar-track">
                  <div class="bar-fill-yellow" style="width:${Math.max(3, m.confounderFpr)}%"></div>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      `;
    }

    const featContainer = document.getElementById("feature-importance-bars");
    if (featContainer && bench.trainingSummary?.featureImportances) {
      featContainer.innerHTML = bench.trainingSummary.featureImportances
        .slice(0, 6)
        .map(
          (f) => `
          <div class="bar-row">
            <div class="bar-label-line">
              <span><code>${escapeHtml(f.feature)}</code></span>
              <strong>${f.importancePct}%</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill-green" style="width:${Math.max(4, f.importancePct)}%"></div>
            </div>
          </div>
        `
        )
        .join("");
    }

    const extCitation = document.getElementById("ext-val-citation");
    const extTbody = document.getElementById("external-val-tbody");
    if (bench.externalValidation) {
      if (extCitation) extCitation.textContent = bench.externalValidation.citation || "";
      if (extTbody) {
        extTbody.innerHTML = bench.externalValidation.models
          .map((m, idx) => {
            const isProposed = idx === bench.externalValidation.models.length - 1;
            return `
              <tr class="${isProposed ? "row-highlight-green" : ""}">
                <td><strong>${escapeHtml(m.model)}</strong></td>
                <td>${m.accuracy}%</td>
                <td>${m.precision}%</td>
                <td>${m.recall}%</td>
                <td><strong>${m.f1Score}%</strong></td>
                <td>${m.tp}/${m.fp}/${m.tn}/${m.fn}</td>
              </tr>
            `;
          })
          .join("");
      }
    }
  }

  function populateVerifierHotspots() {
    const select = document.getElementById("verify-hotspot-select");
    if (!select) return;
    select.innerHTML = state.hotspots
      .map(
        (hs) =>
          `<option value="${escapeHtml(hs.id)}">${escapeHtml(hs.name)} (${escapeHtml(hs.country)})</option>`
      )
      .join("");
  }

  function drawPatchCanvases(result) {
    const ndviCanvas = document.getElementById("canvas-ndvi");
    const hybridCanvas = document.getElementById("canvas-hybrid");
    if (!ndviCanvas || !hybridCanvas) return;

    const ctxN = ndviCanvas.getContext("2d");
    const ctxH = hybridCanvas.getContext("2d");
    const cell = ndviCanvas.width / result.size;

    for (const px of result.gridPixels) {
      const x = px.c * cell;
      const y = px.r * cell;

      // NDVI palette: yellow (#facc15) for low NDVI -> bright green (#22c55e) for dense canopy
      const t = Math.max(0, Math.min(1, (px.postNDVI - 0.1) / 0.72));
      const rCol = Math.round(250 + (34 - 250) * t);
      const gCol = Math.round(204 + (197 - 204) * t);
      const bCol = Math.round(21 + (94 - 21) * t);
      ctxN.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctxN.fillRect(x, y, cell, cell);

      // Hybrid mask: yellow (#facc15) for confirmed >=0.5ha clearing pixels, soft green (#dcfce7) otherwise
      ctxH.fillStyle = px.hybridFlag ? "#facc15" : "#dcfce7";
      ctxH.fillRect(x, y, cell, cell);
      if (px.hybridFlag) {
        ctxH.strokeStyle = "#111111";
        ctxH.lineWidth = 0.5;
        ctxH.strokeRect(x, y, cell, cell);
      }
    }
  }

  async function runPatchVerification(hotspotId, stratumOverride) {
    const hs = state.hotspots.find((h) => h.id === hotspotId) || state.hotspots[0];
    if (!hs) return;

    const stratum = stratumOverride || hs.defaultStratum || "clearcut";
    const box = document.getElementById("verifier-verdict-box");

    try {
      const result = await apiJson("/api/verify-patch", {
        method: "POST",
        body: JSON.stringify({
          hotspotId: hs.id,
          lat: hs.lat,
          lon: hs.lon,
          stratum,
          biome: hs.biome || hs.region
        })
      });

      drawPatchCanvases(result);
      const hv = result.verdicts.hybridSpectralRF;
      const bv = result.verdicts.baselineNDVI;
      const dv = result.verdicts.deltaNDVI;

      if (box) {
        box.innerHTML = `
          <div><strong>Coordinates:</strong> ${result.coordinates.lat}&deg;, ${result.coordinates.lon}&deg; &bull; ${escapeHtml(result.biome)}</div>
          <div><strong>Spectral Means:</strong> Pre-NDVI ${result.indices.meanPreNDVI} &rarr; Post-NDVI ${result.indices.meanPostNDVI} | &Delta;NBR ${result.indices.meanDeltaNBR} | NDWI ${result.indices.meanPostNDWI}</div>
          <div><strong>Baseline Single-Date NDVI:</strong> ${bv.detectedClearing ? "Flagged Clearing" : "No Alert"} (${bv.flaggedHa} ha)</div>
          <div><strong>Baseline &Delta;NDVI:</strong> ${dv.detectedClearing ? "Flagged Clearing" : "No Alert"} (${dv.flaggedHa} ha)</div>
          <div><strong>Hybrid Spectral RF (Proposed):</strong> <strong>${hv.detectedClearing ? "CONFIRMED CLEARING (>=0.5 ha)" : "NEGATIVE / REJECTED"}</strong> &bull; Max Component: ${hv.maxConnectedClearingHa} ha &bull; Confidence: ${Math.round(hv.confidence * 100)}%</div>
        `;
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  function openScienceForHotspot(hotspotId) {
    const hs = state.hotspots.find((h) => h.id === hotspotId);
    switchView("science", "science-verifier");
    if (hs) {
      const hsSel = document.getElementById("verify-hotspot-select");
      const stSel = document.getElementById("verify-stratum-select");
      if (hsSel) hsSel.value = hs.id;
      if (stSel) stSel.value = hs.defaultStratum || "clearcut";
      runPatchVerification(hs.id, hs.defaultStratum || "clearcut");
    }
  }

  function setupScienceLab() {
    document.getElementById("rerun-benchmark-btn")?.addEventListener("click", async () => {
      try {
        const fresh = await apiJson("/api/benchmark/run", {
          method: "POST",
          body: JSON.stringify({ patchCount: 150 })
        });
        state.benchmark = fresh;
        renderBenchmark();
        renderStats();
        showToast(`Re-ran N=${fresh.patchCount} spectral benchmark: Hybrid RF achieved ${fresh.hypothesis.observedF1Pct}% F1.`);
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("patch-verifier-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const hsId = document.getElementById("verify-hotspot-select")?.value;
      const stratum = document.getElementById("verify-stratum-select")?.value;
      runPatchVerification(hsId, stratum);
    });
  }

  // ==================== ECONOMIC ROI CALCULATOR ====================
  function renderRoiCalculator() {
    const ha = Math.max(100, Number(document.getElementById("roi-hectares")?.value) || 10000);
    const wage = Math.max(5, Number(document.getElementById("roi-wage")?.value) || 26);
    const fx = Math.max(1, Number(document.getElementById("roi-fx")?.value) || 19.5);

    const scale = ha / 10000;
    const manualHours = Math.round(680 * scale);
    const manualFlights = Math.round(24000 * scale);
    const manualTotalEur = manualFlights + manualHours * wage;

    const commercialTotalEur = Math.round(14500 * scale + 140 * scale * (wage * 1.1));

    const canopyHours = Math.round(45 * scale);
    const canopyServerEur = Math.round(620 + 180 * Math.max(0, scale - 1));
    const canopyTotalEur = canopyServerEur + canopyHours * wage;

    const savingsVsManualEur = Math.max(0, manualTotalEur - canopyTotalEur);
    const savingsVsManualMdl = Math.round(savingsVsManualEur * fx);
    const hoursSaved = Math.max(0, manualHours - canopyHours);
    const pctSaved = manualTotalEur > 0 ? ((savingsVsManualEur / manualTotalEur) * 100).toFixed(1) : "0";

    const grid = document.getElementById("roi-results-grid");
    if (!grid) return;

    grid.innerHTML = `
      <div class="roi-result-card is-green">
        <small>CanopyWatch Annual Cost</small>
        <strong>&euro;${formatNumber(canopyTotalEur)}</strong>
        <span>${formatNumber(Math.round(canopyTotalEur * fx))} MDL</span>
      </div>
      <div class="roi-result-card is-yellow">
        <small>Savings vs. Manual Patrols</small>
        <strong>&euro;${formatNumber(savingsVsManualEur)}</strong>
        <span>${formatNumber(savingsVsManualMdl)} MDL (${pctSaved}% saved)</span>
      </div>
      <div class="roi-result-card">
        <small>Savings vs. Commercial Satellites</small>
        <strong>&euro;${formatNumber(Math.max(0, commercialTotalEur - canopyTotalEur))}</strong>
        <span>Open Sentinel-2 data (&euro;0 license)</span>
      </div>
      <div class="roi-result-card is-green">
        <small>Ranger Hours Freed</small>
        <strong>${formatNumber(hoursSaved)} hrs/yr</strong>
        <span>Targeted field dispatch only</span>
      </div>
    `;
  }

  function setupRoiCalculator() {
    ["roi-hectares", "roi-wage", "roi-fx"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", renderRoiCalculator);
    });

    const presets = {
      moldsilva: { ha: 10000, wage: 14, fx: 19.5 },
      romsilva: { ha: 50000, wage: 22, fx: 19.5 },
      amazon: { ha: 100000, wage: 26, fx: 19.5 }
    };

    document.getElementById("roi-presets")?.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-roi-preset]") : null;
      if (!btn) return;
      const key = btn.getAttribute("data-roi-preset");
      const cfg = presets[key];
      if (!cfg) return;

      document.getElementById("roi-hectares").value = cfg.ha;
      document.getElementById("roi-wage").value = cfg.wage;
      document.getElementById("roi-fx").value = cfg.fx;

      document.querySelectorAll("#roi-presets .pill").forEach((p) => {
        p.classList.toggle("is-active", p === btn);
      });
      renderRoiCalculator();
    });

    renderRoiCalculator();
  }

  // ==================== MODALS: SIGN & REPORT ====================
  function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.hidden = false;
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.hidden = true;
  }

  function openSignModal(petitionId) {
    const pet = state.petitions.find((p) => p.id === petitionId);
    if (!pet) return;

    if (isCampaignClosed(pet)) {
      showToast(`This campaign is already "${pet.status}" and closed to new signatures.`);
      return;
    }
    if (state.signedIds.includes(pet.id)) {
      showToast("You have already signed this petition.");
      return;
    }

    const pct = Math.min(100, Math.round((pet.signatures / pet.goal) * 100));
    document.getElementById("sign-petition-id").value = pet.id;
    document.getElementById("sign-modal-region").textContent = `${pet.country} • ${pet.region}`;
    document.getElementById("sign-modal-title").textContent = pet.title;
    document.getElementById("sign-modal-target").textContent = `Addressed to: ${pet.target}`;
    document.getElementById("sign-modal-desc").textContent = pet.description;
    document.getElementById("sign-modal-count").textContent = `${formatNumber(pet.signatures)} signatures`;
    document.getElementById("sign-modal-goal").textContent = `Goal: ${formatNumber(pet.goal)}`;
    document.getElementById("sign-modal-bar").style.width = `${pct}%`;

    openModal("sign-modal");
  }

  function openReportModalWithCoords(lat, lon) {
    if (typeof lat === "number" && typeof lon === "number") {
      document.getElementById("report-lat").value = lat;
      document.getElementById("report-lon").value = lon;
      document.getElementById("report-region").value = inferRegionFromCoords(lat, lon);
    }
    openModal("report-modal");
  }

  function setupModals() {
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      let pressedOnBackdrop = false;
      backdrop.addEventListener("mousedown", (e) => {
        pressedOnBackdrop = e.target === backdrop;
      });
      backdrop.addEventListener("click", (e) => {
        if (pressedOnBackdrop && e.target === backdrop) backdrop.hidden = true;
        pressedOnBackdrop = false;
      });
    });

    document.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-open-report]") : null;
      if (btn) {
        closeAllDropdowns();
        openModal("report-modal");
      }
    });

    document.getElementById("modal-pick-on-map")?.addEventListener("click", () => {
      closeModal("report-modal");
      switchView("home", "map-explorer");
      setPickMode(true);
    });

    document.getElementById("sign-petition-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const petId = document.getElementById("sign-petition-id").value;
      const name = document.getElementById("signer-name").value.trim();
      const email = document.getElementById("signer-email").value.trim();
      const country = document.getElementById("signer-country").value.trim();
      const comment = document.getElementById("signer-comment").value.trim();

      try {
        const res = await apiJson(`/api/petitions/${encodeURIComponent(petId)}/sign`, {
          method: "POST",
          body: JSON.stringify({ name, email, country, comment })
        });
        const updated = res.petition;
        const idx = state.petitions.findIndex((p) => p.id === updated.id);
        if (idx >= 0) state.petitions[idx] = updated;
        if (!state.signedIds.includes(updated.id)) {
          state.signedIds.push(updated.id);
          saveSessionSignedIds();
        }

        e.target.reset();
        closeModal("sign-modal");
        renderStats();
        renderHotspotInspector();
        renderPetitions();
        showToast(`Signature saved to SQLite! "${updated.title}" now has ${formatNumber(updated.signatures)} signatures.`);
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("report-issue-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        title: document.getElementById("report-title").value.trim(),
        country: document.getElementById("report-country").value.trim(),
        region: document.getElementById("report-region").value,
        lat: parseFloat(document.getElementById("report-lat").value),
        lon: parseFloat(document.getElementById("report-lon").value),
        driver: document.getElementById("report-driver").value,
        severity: document.getElementById("report-severity").value,
        summary: document.getElementById("report-summary").value.trim(),
        petitionTitle: document.getElementById("report-petition-title").value.trim(),
        petitionTarget: document.getElementById("report-petition-target").value.trim(),
        petitionGoal: parseInt(document.getElementById("report-petition-goal").value, 10) || 10000
      };

      try {
        const res = await apiJson("/api/reports", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        state.hotspots.unshift(res.hotspot);
        state.petitions.unshift(res.petition);
        state.signedIds.push(res.petition.id);
        saveSessionSignedIds();

        e.target.reset();
        closeModal("report-modal");
        populateVerifierHotspots();
        renderStats();
        renderPetitions();
        focusHotspotOnMap(res.hotspot.id);
        showToast(
          `Saved "${res.hotspot.name}" to SQLite & AI-screened (${res.hotspot.aiVerified?.maxConnectedClearingHa} ha clearing).`
        );
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  // ==================== BOOTSTRAP ====================
  async function init() {
    setupNavigation();
    setupMapInteractions();
    setupPetitionsInteractions();
    setupProjectFilters();
    setupScienceLab();
    setupRoiCalculator();
    setupModals();

    try {
      const [appState, geoJson] = await Promise.all([
        apiJson("/api/state"),
        apiJson("/api/gis/world-geojson")
      ]);
      state.serverMode = appState.serverMode || "sqlite";
      state.hotspots = appState.hotspots || [];
      state.petitions = appState.petitions || [];
      state.projects = appState.projects || [];
      state.benchmark = appState.benchmark || null;
      state.worldGeoJson = geoJson;
      ui.selectedHotspotId = state.hotspots[0]?.id || null;
    } catch (err) {
      state.serverMode = "offline";
      showToast("Backend API unavailable — start with `npm start` for full SQLite & AI features.");
    }

    initLeafletMap();
    renderStats();
    renderMapMarkers();
    renderHotspotInspector();
    renderPetitions();
    renderProjects();
    renderBenchmark();
    populateVerifierHotspots();

    if (state.hotspots.length > 0) {
      runPatchVerification(state.hotspots[0].id, state.hotspots[0].defaultStratum);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
