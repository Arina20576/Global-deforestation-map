(function () {
  "use strict";

  const STORAGE_KEY = "canopywatch_v1_state";
  const MAP_W = 1000;
  const MAP_H = 500;

  // ==================== STATE ====================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.hotspots) && Array.isArray(parsed.petitions)) {
          return {
            hotspots: parsed.hotspots,
            petitions: parsed.petitions,
            signedIds: Array.isArray(parsed.signedIds) ? parsed.signedIds : []
          };
        }
      }
    } catch (_err) {
      // Fall back to defaults if storage is unavailable or malformed
    }
    return {
      hotspots: structuredClone(window.INITIAL_HOTSPOTS),
      petitions: structuredClone(window.INITIAL_PETITIONS),
      signedIds: []
    };
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hotspots: state.hotspots,
          petitions: state.petitions,
          signedIds: state.signedIds
        })
      );
    } catch (_err) {
      // Ignore storage quota errors in restricted modes
    }
  }

  const state = loadState();

  const ui = {
    activeView: "home",
    selectedHotspotId: state.hotspots[0]?.id || null,
    mapRegion: "All",
    mapSearch: "",
    petitionStatus: "All",
    petitionSearch: "",
    projectCategory: "All",
    pickMode: false,
    viewBox: { x: 0, y: 0, w: MAP_W, h: MAP_H },
    isDragging: false,
    dragMoved: false,
    dragStart: { clientX: 0, clientY: 0, vbX: 0, vbY: 0 }
  };

  // ==================== HELPERS ====================
  function projectLonLat(lon, lat) {
    const x = ((lon + 180) / 360) * MAP_W;
    const y = ((90 - lat) / 180) * MAP_H;
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  }

  function unprojectSvgPoint(svgX, svgY) {
    const lon = (svgX / MAP_W) * 360 - 180;
    const lat = 90 - (svgY / MAP_H) * 180;
    return {
      lat: Number(Math.max(-85, Math.min(85, lat)).toFixed(2)),
      lon: Number(Math.max(-180, Math.min(180, lon)).toFixed(2))
    };
  }

  function inferRegionFromCoords(lat, lon) {
    if (lon < -30) {
      return lat >= 12 ? "North America" : "South America";
    }
    if (lon >= -30 && lon <= 55) {
      return lat >= 35 ? "Europe" : "Africa";
    }
    if (lat < -10 && lon > 110) {
      return "Oceania";
    }
    return "Asia";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatNumber(num) {
    return Number(num || 0).toLocaleString("en-US");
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
    }, 3600);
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
    const valid = ["home", "projects", "help", "about"];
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

    if (scrollTargetId) {
      requestAnimationFrame(() => {
        const target = document.getElementById(scrollTargetId);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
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

        // If on desktop and already open or clicking directly to view tab, allow toggling or switching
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

  // ==================== STATS & SUMMARY ====================
  function renderStats() {
    const totalSignatures = state.petitions.reduce((sum, p) => sum + Number(p.signatures || 0), 0);
    const totalHotspots = state.hotspots.length;
    const totalPetitions = state.petitions.length;
    const signedCount = state.signedIds.length;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText("stat-signatures", formatNumber(totalSignatures));
    setText("stat-hotspots", formatNumber(totalHotspots));
    setText("stat-petitions", formatNumber(totalPetitions));
    setText("stat-signed-by-you", formatNumber(signedCount));
    setText("banner-hotspot-count", formatNumber(totalHotspots));
    setText("banner-petition-count", formatNumber(totalPetitions));
    setText("about-total-petitions", formatNumber(totalPetitions));
  }

  // ==================== WORLD MAP RENDERING & INTERACTION ====================
  function renderMapBase() {
    const gridGroup = document.getElementById("map-grid");
    const landGroup = document.getElementById("map-continents");
    if (!gridGroup || !landGroup) return;

    const gridLines = [];
    for (let lon = -150; lon <= 150; lon += 30) {
      const [x] = projectLonLat(lon, 0);
      gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${MAP_H}" class="grid-line" />`);
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      const [, y] = projectLonLat(0, lat);
      const cls = lat === 0 ? "equator-line" : "grid-line";
      gridLines.push(`<line x1="0" y1="${y}" x2="${MAP_W}" y2="${y}" class="${cls}" />`);
    }
    gridGroup.innerHTML = gridLines.join("");

    const landPaths = (window.WORLD_LANDMASSES || []).map((poly) => {
      const d = poly.coords
        .map(([lon, lat], idx) => {
          const [x, y] = projectLonLat(lon, lat);
          return `${idx === 0 ? "M" : "L"}${x} ${y}`;
        })
        .join(" ") + " Z";
      return `<path d="${d}" class="land-shape"><title>${escapeHtml(poly.name)}</title></path>`;
    });
    landGroup.innerHTML = landPaths.join("");
  }

  function getFilteredHotspots() {
    const q = ui.mapSearch.trim().toLowerCase();
    return state.hotspots.filter((hs) => {
      const matchesRegion = ui.mapRegion === "All" || hs.region === ui.mapRegion;
      if (!matchesRegion) return false;
      if (!q) return true;
      const haystack = `${hs.name} ${hs.country} ${hs.region} ${hs.driver} ${hs.summary}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  function getMarkerColor(hs) {
    if (hs.status === "Protected" || hs.severity === "Protected") return "#16a34a";
    if (hs.isCommunity) return "#4ade80";
    if (hs.severity === "Critical") return "#facc15";
    return "#fef08a";
  }

  function applyViewBox() {
    const svg = document.getElementById("world-map-svg");
    if (!svg) return;
    const { x, y, w, h } = ui.viewBox;
    svg.setAttribute("viewBox", `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }

  function clampViewBox(vb) {
    const minW = 240;
    const maxW = MAP_W;
    const w = Math.max(minW, Math.min(maxW, vb.w));
    const h = w * (MAP_H / MAP_W);
    const x = Math.max(0, Math.min(MAP_W - w, vb.x));
    const y = Math.max(0, Math.min(MAP_H - h, vb.y));
    return { x, y, w, h };
  }

  function zoomMap(factor, centerX = ui.viewBox.x + ui.viewBox.w / 2, centerY = ui.viewBox.y + ui.viewBox.h / 2) {
    const newW = ui.viewBox.w * factor;
    const newH = newW * (MAP_H / MAP_W);
    const ratioX = (centerX - ui.viewBox.x) / ui.viewBox.w;
    const ratioY = (centerY - ui.viewBox.y) / ui.viewBox.h;
    ui.viewBox = clampViewBox({
      x: centerX - ratioX * newW,
      y: centerY - ratioY * newH,
      w: newW,
      h: newH
    });
    applyViewBox();
  }

  function renderMapMarkers() {
    const markersGroup = document.getElementById("map-markers");
    const countLabel = document.getElementById("visible-hotspot-count");
    if (!markersGroup) return;

    const visible = getFilteredHotspots();
    if (countLabel) {
      countLabel.textContent = `Showing ${visible.length} of ${state.hotspots.length} hotspots`;
    }

    if (visible.length > 0 && !visible.some((h) => h.id === ui.selectedHotspotId)) {
      ui.selectedHotspotId = visible[0].id;
    }

    const scale = ui.viewBox.w / MAP_W;
    const baseR = Math.max(4.5, 7.5 * scale);

    markersGroup.innerHTML = visible
      .map((hs) => {
        const [cx, cy] = projectLonLat(hs.lon, hs.lat);
        const selected = hs.id === ui.selectedHotspotId;
        const fill = getMarkerColor(hs);
        return `
          <g
            class="map-pin ${selected ? "is-selected" : ""}"
            data-hotspot-id="${escapeHtml(hs.id)}"
            tabindex="0"
            role="button"
            aria-label="${escapeHtml(hs.name)}, ${escapeHtml(hs.country)}"
          >
            ${
              selected
                ? `<circle cx="${cx}" cy="${cy}" r="${(baseR * 1.9).toFixed(1)}" fill="none" stroke="#111111" stroke-width="${(1.8 * scale).toFixed(2)}" stroke-dasharray="${(3 * scale).toFixed(1)} ${(2 * scale).toFixed(1)}" />`
                : ""
            }
            <circle
              class="pin-core"
              cx="${cx}"
              cy="${cy}"
              r="${baseR.toFixed(1)}"
              fill="${fill}"
              stroke="#111111"
              stroke-width="${(1.8 * scale).toFixed(2)}"
            />
          </g>
        `;
      })
      .join("");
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

      <p class="inspector-summary">${escapeHtml(hs.summary)}</p>

      <div class="inspector-petitions">
        <h4>Active Petitions for This Area (${linkedPetitions.length})</h4>
        ${
          linkedPetitions.length
            ? linkedPetitions
                .map((pet) => {
                  const pct = Math.min(100, Math.round((pet.signatures / pet.goal) * 100));
                  const signed = state.signedIds.includes(pet.id);
                  return `
                    <div class="mini-petition">
                      <strong>${escapeHtml(pet.title)}</strong>
                      <div class="mini-petition-meta">
                        <span>${formatNumber(pet.signatures)} / ${formatNumber(pet.goal)}</span>
                        <span>${pct}%</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${pct}%"></div>
                      </div>
                      <button
                        type="button"
                        class="btn btn-sm ${signed ? "btn-signed" : "btn-green"}"
                        data-sign-petition="${escapeHtml(pet.id)}"
                        ${signed ? "disabled" : ""}
                      >
                        ${signed ? "Signed by You" : "Sign Petition"}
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
    const wrapper = document.getElementById("svg-map-wrapper");
    if (banner) banner.hidden = !enabled;
    if (wrapper) wrapper.classList.toggle("is-picking", enabled);
  }

  function setupMapInteractions() {
    const svg = document.getElementById("world-map-svg");
    const wrapper = document.getElementById("svg-map-wrapper");
    const tooltip = document.getElementById("map-tooltip");
    if (!svg || !wrapper) return;

    function clientToSvg(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const relX = (clientX - rect.left) / rect.width;
      const relY = (clientY - rect.top) / rect.height;
      return {
        x: ui.viewBox.x + relX * ui.viewBox.w,
        y: ui.viewBox.y + relY * ui.viewBox.h
      };
    }

    svg.addEventListener("click", (e) => {
      if (ui.dragMoved) {
        ui.dragMoved = false;
        return;
      }

      if (ui.pickMode) {
        const pt = clientToSvg(e.clientX, e.clientY);
        const coords = unprojectSvgPoint(pt.x, pt.y);
        setPickMode(false);
        openReportModalWithCoords(coords.lat, coords.lon);
        showToast(`Pinned coordinates (${coords.lat}°, ${coords.lon}°). Complete your report.`);
        return;
      }

      const target = e.target instanceof Element ? e.target.closest(".map-pin") : null;
      if (target) {
        const id = target.getAttribute("data-hotspot-id");
        if (id) {
          ui.selectedHotspotId = id;
          renderMapMarkers();
          renderHotspotInspector();
        }
      }
    });

    svg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const target = e.target instanceof Element ? e.target.closest(".map-pin") : null;
        if (target) {
          e.preventDefault();
          ui.selectedHotspotId = target.getAttribute("data-hotspot-id");
          renderMapMarkers();
          renderHotspotInspector();
        }
      }
    });

    // Tooltip on hover
    svg.addEventListener("mousemove", (e) => {
      if (ui.isDragging) {
        const rect = svg.getBoundingClientRect();
        const dx = ((e.clientX - ui.dragStart.clientX) / rect.width) * ui.viewBox.w;
        const dy = ((e.clientY - ui.dragStart.clientY) / rect.height) * ui.viewBox.h;
        if (Math.abs(e.clientX - ui.dragStart.clientX) > 4 || Math.abs(e.clientY - ui.dragStart.clientY) > 4) {
          ui.dragMoved = true;
        }
        ui.viewBox = clampViewBox({
          x: ui.dragStart.vbX - dx,
          y: ui.dragStart.vbY - dy,
          w: ui.viewBox.w,
          h: ui.viewBox.h
        });
        applyViewBox();
        return;
      }

      const pin = e.target instanceof Element ? e.target.closest(".map-pin") : null;
      if (pin && tooltip && !ui.pickMode) {
        const id = pin.getAttribute("data-hotspot-id");
        const hs = state.hotspots.find((h) => h.id === id);
        if (hs) {
          const wrapRect = wrapper.getBoundingClientRect();
          tooltip.innerHTML = `${escapeHtml(hs.name)}<br><small>${escapeHtml(hs.country)} &bull; ${escapeHtml(hs.severity)}</small>`;
          tooltip.style.left = `${Math.min(wrapRect.width - 180, Math.max(8, e.clientX - wrapRect.left + 12))}px`;
          tooltip.style.top = `${Math.max(8, e.clientY - wrapRect.top - 42)}px`;
          tooltip.hidden = false;
          return;
        }
      }
      if (tooltip) tooltip.hidden = true;
    });

    svg.addEventListener("mouseleave", () => {
      if (tooltip) tooltip.hidden = true;
      ui.isDragging = false;
      wrapper.classList.remove("is-dragging");
    });

    svg.addEventListener("mousedown", (e) => {
      if (ui.pickMode) return;
      ui.isDragging = true;
      ui.dragMoved = false;
      ui.dragStart = {
        clientX: e.clientX,
        clientY: e.clientY,
        vbX: ui.viewBox.x,
        vbY: ui.viewBox.y
      };
      wrapper.classList.add("is-dragging");
    });

    window.addEventListener("mouseup", () => {
      if (ui.isDragging) {
        ui.isDragging = false;
        wrapper.classList.remove("is-dragging");
      }
    });

    svg.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const pt = clientToSvg(e.clientX, e.clientY);
        zoomMap(e.deltaY > 0 ? 1.18 : 0.85, pt.x, pt.y);
        renderMapMarkers();
      },
      { passive: false }
    );

    document.getElementById("zoom-in")?.addEventListener("click", () => {
      zoomMap(0.78);
      renderMapMarkers();
    });
    document.getElementById("zoom-out")?.addEventListener("click", () => {
      zoomMap(1.28);
      renderMapMarkers();
    });
    document.getElementById("zoom-reset")?.addEventListener("click", () => {
      ui.viewBox = { x: 0, y: 0, w: MAP_W, h: MAP_H };
      applyViewBox();
      renderMapMarkers();
    });

    document.getElementById("toggle-pick-mode")?.addEventListener("click", () => {
      setPickMode(!ui.pickMode);
    });
    document.getElementById("cancel-pick-mode")?.addEventListener("click", () => {
      setPickMode(false);
    });

    // Search & region pills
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
      const haystack = `${pet.title} ${pet.country} ${pet.region} ${pet.target} ${pet.description}`.toLowerCase();
      return haystack.includes(q);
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
        const isVictory = pet.status === "Victory";
        const statusClass = isVictory ? "tag-green" : "tag-yellow";

        return `
          <article class="petition-card ${isVictory ? "is-victory" : ""}">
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
                class="btn btn-sm ${signed ? "btn-signed" : "btn-green"}"
                data-sign-petition="${escapeHtml(pet.id)}"
                ${signed ? "disabled" : ""}
              >
                ${signed ? "Signed by You" : isVictory ? "Victory Reached" : "Sign Petition"}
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
    const [cx, cy] = projectLonLat(hs.lon, hs.lat);
    ui.viewBox = clampViewBox({
      x: cx - 220,
      y: cy - 110,
      w: 440,
      h: 220
    });
    applyViewBox();
    renderMapMarkers();
    renderHotspotInspector();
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

    const projects = (window.CURRENT_PROJECTS || []).filter(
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
      btn.addEventListener("click", () => {
        closeModal(btn.getAttribute("data-close-modal"));
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      let pressedOnBackdrop = false;
      backdrop.addEventListener("mousedown", (e) => {
        pressedOnBackdrop = e.target === backdrop;
      });
      backdrop.addEventListener("click", (e) => {
        if (pressedOnBackdrop && e.target === backdrop) {
          backdrop.hidden = true;
        }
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

    // Handle Sign Petition Submit
    document.getElementById("sign-petition-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const petId = document.getElementById("sign-petition-id").value;
      const pet = state.petitions.find((p) => p.id === petId);
      if (!pet) return;

      if (!state.signedIds.includes(pet.id)) {
        pet.signatures += 1;
        state.signedIds.push(pet.id);
        if (pet.signatures >= pet.goal && pet.status !== "Victory") {
          pet.status = "Near Goal";
        }
        saveState();
      }

      e.target.reset();
      closeModal("sign-modal");
      renderStats();
      renderHotspotInspector();
      renderPetitions();
      showToast(`Thank you! Your signature was added to "${pet.title}".`);
    });

    // Handle Report Deforestation Issue Submit
    document.getElementById("report-issue-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = document.getElementById("report-title").value.trim();
      const country = document.getElementById("report-country").value.trim();
      const region = document.getElementById("report-region").value;
      const lat = parseFloat(document.getElementById("report-lat").value);
      const lon = parseFloat(document.getElementById("report-lon").value);
      const driver = document.getElementById("report-driver").value;
      const severity = document.getElementById("report-severity").value;
      const summary = document.getElementById("report-summary").value.trim();
      const petTitle = document.getElementById("report-petition-title").value.trim();
      const petTarget = document.getElementById("report-petition-target").value.trim();
      const petGoal = Math.max(100, parseInt(document.getElementById("report-petition-goal").value, 10) || 10000);

      if (!title || !country || Number.isNaN(lat) || Number.isNaN(lon) || !summary || !petTitle || !petTarget) {
        return;
      }

      const idSuffix = Date.now().toString(36);
      const newHotspot = {
        id: `hs-comm-${idSuffix}`,
        name: title,
        country,
        region,
        lat,
        lon,
        severity,
        annualLoss: "Community Alert",
        driver,
        status: "Active Threat",
        summary,
        isCommunity: true
      };

      const newPetition = {
        id: `pet-comm-${idSuffix}`,
        hotspotId: newHotspot.id,
        title: petTitle,
        region,
        country,
        target: petTarget,
        signatures: 1,
        goal: petGoal,
        status: severity === "Critical" ? "Urgent" : "Trending",
        description: summary,
        isCommunity: true
      };

      state.hotspots.unshift(newHotspot);
      state.petitions.unshift(newPetition);
      state.signedIds.push(newPetition.id);
      saveState();

      e.target.reset();
      closeModal("report-modal");

      renderStats();
      renderPetitions();
      focusHotspotOnMap(newHotspot.id);
      showToast(`Published "${title}" on the global map and launched your petition!`);
    });
  }

  // ==================== INIT ====================
  function init() {
    renderMapBase();
    setupNavigation();
    setupMapInteractions();
    setupPetitionsInteractions();
    setupProjectFilters();
    setupModals();

    renderStats();
    renderMapMarkers();
    renderHotspotInspector();
    renderPetitions();
    renderProjects();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
