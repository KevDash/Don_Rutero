/* =========================================================
   DON RUTERO — Lógica Principal de la Vista de Usuario
   ========================================================= */

let allRoutes = [];
let currentFilter = 'all';
let currentSearch = '';
let mobileSheetState = 'half'; // 'peek' | 'half' | 'full'

function tUi(key, vars, fallback) {
    if (window.DonRuteroI18n && typeof window.DonRuteroI18n.t === 'function') {
        return window.DonRuteroI18n.t(key, vars);
    }
    return fallback !== undefined ? fallback : key;
}

function isMobileViewport() {
    return window.innerWidth <= 768;
}

function setMobileSheetState(state) {
    const sidebar = document.getElementById('sidebar');
    const labelEl = document.getElementById('mobile-sheet-label');
    if (!sidebar) return;

    sidebar.classList.remove('sheet-peek', 'sheet-full');
    if (!isMobileViewport()) {
        mobileSheetState = 'half';
        document.body.classList.remove('mobile-sheet-full');
        return;
    }

    mobileSheetState = state;
    document.body.classList.toggle('mobile-sheet-full', state === 'full');
    if (state === 'peek') {
        sidebar.classList.add('sheet-peek');
        if (labelEl) labelEl.textContent = tUi('sheet_routes', null, 'Ver rutas');
    } else if (state === 'full') {
        sidebar.classList.add('sheet-full');
        if (labelEl) labelEl.textContent = tUi('sheet_map', null, 'Ver mapa');
    } else {
        if (labelEl) labelEl.textContent = tUi('sheet_expand', null, 'Expandir');
    }
}

function setupMobileBottomSheet() {
    const handle = document.getElementById('mobile-sheet-handle');
    const sidebar = document.getElementById('sidebar');
    if (!handle || !sidebar) return;

    let isDragging = false;
    let hasMoved = false;
    let suppressClick = false;
    let activePointerId = null;
    let startY = 0;
    let startHeight = 0;
    let lastY = 0;

    const getDetents = () => {
        const vh = window.innerHeight;
        return {
            peek: 132,
            half: Math.round(vh * 0.41),
            full: Math.round(vh * 0.78),
            min: 112,
            max: Math.round(vh * 0.85)
        };
    };

    const finishDrag = (endY) => {
        if (!isDragging) return;
        isDragging = false;

        const detents = getDetents();
        const dy = endY - startY;
        const currentHeight = sidebar.getBoundingClientRect().height;

        sidebar.classList.remove('dragging');

        if (!hasMoved) {
            sidebar.style.height = '';
            return;
        }

        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 120);

        // Elegir el punto más cercano considerando dirección del arrastre
        let targetState = 'half';
        const bias = dy < -24 ? 55 : (dy > 24 ? -55 : 0);
        const projected = currentHeight + bias;

        const distPeek = Math.abs(projected - detents.peek);
        const distHalf = Math.abs(projected - detents.half);
        const distFull = Math.abs(projected - detents.full);

        if (distPeek <= distHalf && distPeek <= distFull) {
            targetState = 'peek';
        } else if (distFull <= distHalf && distFull <= distPeek) {
            targetState = 'full';
        } else {
            targetState = 'half';
        }

        // Mantener altura actual un frame antes de quitar inline height para animar suave desde donde soltó el usuario
        sidebar.style.height = `${Math.round(currentHeight)}px`;
        void sidebar.offsetHeight;
        sidebar.style.height = '';
        setMobileSheetState(targetState);
    };

    handle.addEventListener('pointerdown', (e) => {
        if (!isMobileViewport()) return;
        if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

        isDragging = true;
        hasMoved = false;
        activePointerId = e.pointerId;
        startY = e.clientY;
        lastY = e.clientY;
        startHeight = sidebar.getBoundingClientRect().height;

        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    });

    handle.addEventListener('pointermove', (e) => {
        if (!isDragging || e.pointerId !== activePointerId) return;
        lastY = e.clientY;
        const dy = e.clientY - startY;

        if (!hasMoved && Math.abs(dy) > 5) {
            hasMoved = true;
            sidebar.classList.add('dragging');
        }
        if (!hasMoved) return;

        const detents = getDetents();
        const nextHeight = Math.max(detents.min, Math.min(detents.max, startHeight - dy));
        sidebar.style.height = `${Math.round(nextHeight)}px`;
    });

    const onPointerEnd = (e) => {
        if (!isDragging || e.pointerId !== activePointerId) return;
        try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
        activePointerId = null;
        finishDrag(e.clientY || lastY);
    };

    handle.addEventListener('pointerup', onPointerEnd);
    handle.addEventListener('pointercancel', onPointerEnd);

    handle.addEventListener('click', () => {
        if (!isMobileViewport() || suppressClick) return;
        const next = mobileSheetState === 'half' ? 'full' : (mobileSheetState === 'full' ? 'peek' : 'half');
        setMobileSheetState(next);
    });

    window.addEventListener('resize', () => {
        if (!isMobileViewport()) {
            sidebar.classList.remove('dragging');
            sidebar.style.height = '';
            setMobileSheetState('half');
        }
    });
}

let fareMode = 'normal'; // 'normal' | 'student'
let favoriteRouteIds = new Set();

function loadFavoriteRoutes() {
    try {
        const raw = localStorage.getItem('donRuteroFavorites');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                favoriteRouteIds = new Set(parsed.map(id => Number(id)));
            }
        }
    } catch (_) {}
}

function isFavoriteRoute(routeId) {
    return favoriteRouteIds.has(Number(routeId));
}

function toggleFavoriteRoute(routeId) {
    const numId = Number(routeId);
    const added = !favoriteRouteIds.has(numId);
    if (added) favoriteRouteIds.add(numId);
    else favoriteRouteIds.delete(numId);

    try {
        localStorage.setItem('donRuteroFavorites', JSON.stringify(Array.from(favoriteRouteIds)));
    } catch (_) {}

    const detailFavBtn = document.getElementById('detail-fav-btn');
    if (detailFavBtn && Number(detailFavBtn.dataset.routeId) === numId) {
        detailFavBtn.classList.toggle('is-fav', added);
        detailFavBtn.title = added ? 'Quitar de favoritas' : 'Guardar en favoritas';
    }

    if (typeof updateRouteDisplay === 'function' && allRoutes.length > 0) {
        updateRouteDisplay();
    }
    showToast(added ? 'Ruta guardada en favoritas' : 'Ruta quitada de favoritas');
}

function getStarSvg(size = 15) {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
}

function getRouteNormalPrice(route) {
    return route && typeof route.price === 'number' && !isNaN(route.price) ? route.price : 13;
}

function getRouteStudentPrice(route) {
    return route && typeof route.studentPrice === 'number' && !isNaN(route.studentPrice) ? route.studentPrice : 3.5;
}

function getActiveRoutePrice(route) {
    return fareMode === 'student' ? getRouteStudentPrice(route) : getRouteNormalPrice(route);
}

function formatCompactFare(amount) {
    return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function setFareMode(mode, { refreshTrips = true } = {}) {
    fareMode = mode === 'student' ? 'student' : 'normal';
    try {
        localStorage.setItem('donRuteroFareMode', fareMode);
    } catch (_) {}

    document.querySelectorAll('.fare-toggle-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.fareMode === fareMode);
    });

    if (typeof updateRouteDisplay === 'function' && allRoutes.length > 0) {
        updateRouteDisplay();
    }
    if (refreshTrips && selectedOrigin && selectedDestination && window._tripComputedOptions && window._tripComputedOptions.length > 0) {
        calculateTripRoute();
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    loadFavoriteRoutes();
    try {
        const savedFare = localStorage.getItem('donRuteroFareMode');
        if (savedFare === 'student') fareMode = 'student';
    } catch (_) {}

    document.querySelectorAll('.fare-toggle-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.fareMode === fareMode);
        btn.addEventListener('click', () => setFareMode(btn.dataset.fareMode));
    });

    initLeafletMap('map');
    setupMobileBottomSheet();
    // Verificar sesión en segundo plano para que un despertar lento del servidor nunca frene la carga inicial
    const authPromise = Auth.init().catch((err) => {
        console.warn('Auth init en segundo plano:', err);
    });
    await loadBootstrapData();
    dismissAppSplash();
    setupEventListeners();
    handleDeepLinkParams();
    await authPromise;
});

// ----------------------------------------------------------
// CARGA Y RENDERIZADO DE RUTAS
// ----------------------------------------------------------

const BOOTSTRAP_SNAPSHOT_KEY = 'donRuteroBootstrapSnapshot_v1';
const BOOTSTRAP_DATA_CACHE_NAME = 'donrutero-data-v1.2.1';

function dismissAppSplash() {
    const splash = document.getElementById('app-splash');
    if (!splash || splash.dataset.dismissed === '1') return;
    splash.dataset.dismissed = '1';
    splash.classList.add('is-hidden');
    setTimeout(() => {
        if (splash.parentNode) splash.style.display = 'none';
    }, 320);
}

function getBootstrapFingerprint(data) {
    const routes = Array.isArray(data?.routes) ? data.routes : [];
    const stops = Array.isArray(data?.stops) ? data.stops : [];
    const coordsByRoute = data?.coordsByRoute || {};
    const stopIdsByRoute = data?.stopIdsByRoute || {};
    const routeSig = routes
        .map(r => `${r.id}:${r.name || ''}:${(coordsByRoute[String(r.id)] || []).length}:${(stopIdsByRoute[String(r.id)] || []).length}`)
        .join('|');
    return `${routes.length}#${stops.length}#${routeSig}`;
}

async function readCachedBootstrapSnapshot() {
    if (typeof window !== 'undefined' && 'caches' in window && typeof API_BASE_URL === 'string') {
        try {
            const cacheUrl = `${API_BASE_URL}/routes/bootstrap`;
            const cachedResp = await caches.match(cacheUrl);
            if (cachedResp && cachedResp.ok) {
                const json = await cachedResp.json();
                if (json && Array.isArray(json.routes) && json.routes.length > 0) {
                    return json;
                }
            }
        } catch (_) {}
    }

    try {
        const raw = localStorage.getItem(BOOTSTRAP_SNAPSHOT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const data = parsed && parsed.data ? parsed.data : parsed;
        if (data && Array.isArray(data.routes) && data.routes.length > 0) {
            return data;
        }
    } catch (_) {}
    return null;
}

async function saveBootstrapSnapshot(data) {
    if (!data || !Array.isArray(data.routes) || data.routes.length === 0) return;

    if (typeof window !== 'undefined' && 'caches' in window && typeof API_BASE_URL === 'string') {
        try {
            const cache = await caches.open(BOOTSTRAP_DATA_CACHE_NAME);
            const payload = JSON.stringify(data);
            await cache.put(
                `${API_BASE_URL}/routes/bootstrap`,
                new Response(payload, { headers: { 'Content-Type': 'application/json' } })
            );
        } catch (_) {}
    }

    try {
        const serialized = JSON.stringify({ savedAt: Date.now(), data });
        if (serialized.length < 2400000) {
            localStorage.setItem(BOOTSTRAP_SNAPSHOT_KEY, serialized);
        }
    } catch (_) {}
}

function updateDynamicCatalogStats(routeCount, stopCount) {
    const rCount = Number.isFinite(routeCount) && routeCount > 0 ? routeCount : (Array.isArray(allRoutes) && allRoutes.length > 0 ? allRoutes.length : 38);
    const sCount = Number.isFinite(stopCount) && stopCount > 0 ? stopCount : (window._totalCatalogStops || 545);
    window._totalCatalogRoutes = rCount;
    window._totalCatalogStops = sCount;
    const noticeTitle = document.getElementById('notice-catalog-count-title');
    if (noticeTitle) {
        noticeTitle.textContent = tUi('catalog_count_title', { r: rCount, s: sCount }, `${rCount} rutas y ${sCount} paradas en Mazatlán`);
    }
}

function compareRoutesAlphabetically(a, b) {
    const nameA = String(a?.name || '').trim();
    const nameB = String(b?.name || '').trim();
    const byName = nameA.localeCompare(nameB, 'es', { sensitivity: 'base', numeric: true });
    if (byName !== 0) return byName;
    return Number(a?.id || 0) - Number(b?.id || 0);
}

function sortRoutesAlphabetically(routes) {
    return Array.isArray(routes) ? routes.slice().sort(compareRoutesAlphabetically) : [];
}

function hydrateRoutesFromBootstrap(data, options = {}) {
    const routes = sortRoutesAlphabetically(Array.isArray(data?.routes) ? data.routes : []);
    const stops = Array.isArray(data?.stops) ? data.stops : [];
    const coordsByRoute = data?.coordsByRoute || {};
    const stopIdsByRoute = data?.stopIdsByRoute || {};
    const stopById = new Map(stops.map(s => [s.id, s]));

    routes.forEach((route) => {
        const rawCoords = coordsByRoute[String(route.id)] || [];
        route.coordinatesList = rawCoords.map(pair => ({
            latitude: pair[0],
            longitude: pair[1]
        }));

        const stopIds = stopIdsByRoute[String(route.id)] || [];
        route.stopsList = stopIds
            .map((stopId, idx) => {
                const stop = stopById.get(stopId);
                return stop ? { stopOrder: idx + 1, stop } : null;
            })
            .filter(Boolean);
    });

    allRoutes = routes;
    if (typeof syncRoutingWorkerCatalog === 'function') {
        syncRoutingWorkerCatalog(allRoutes);
    }
    invalidateSearchCaches();
    scheduleSearchIndexWarmup();
    updateDynamicCatalogStats(routes.length, stops.length);
    if (options.preserveFilters) {
        updateRouteDisplay();
    } else {
        renderRoutes(allRoutes);
    }
    dismissAppSplash();
    return stops;
}

function refreshBootstrapInBackground(previousFingerprint) {
    Api.getBootstrap({ fresh: true })
        .then(async (freshData) => {
            if (!freshData || !Array.isArray(freshData.routes)) return;
            await saveBootstrapSnapshot(freshData);
            const nextFingerprint = getBootstrapFingerprint(freshData);
            if (nextFingerprint !== previousFingerprint) {
                const freshStops = hydrateRoutesFromBootstrap(freshData, { preserveFilters: true });
                await loadAllPhysicalStopsOnMap(freshStops);
            }
        })
        .catch(() => {
            // Silencioso si el pasajero va sin red o el servidor sigue despertando
        });
}

async function loadBootstrapData() {
    try {
        const cachedData = await readCachedBootstrapSnapshot();
        if (cachedData) {
            const cachedStops = hydrateRoutesFromBootstrap(cachedData);
            await loadAllPhysicalStopsOnMap(cachedStops);
            refreshBootstrapInBackground(getBootstrapFingerprint(cachedData));
            return;
        }

        const data = await Api.getBootstrap({ fresh: true });
        saveBootstrapSnapshot(data).catch(() => {});
        const stops = hydrateRoutesFromBootstrap(data);
        await loadAllPhysicalStopsOnMap(stops);
    } catch (bootstrapErr) {
        console.warn('Bootstrap fallback a carga tradicional:', bootstrapErr);
        await Promise.all([
            loadRoutesList(),
            loadAllPhysicalStopsOnMap()
        ]);
        dismissAppSplash();
    }
}

async function loadRoutesList() {
    try {
        allRoutes = sortRoutesAlphabetically(await Api.getRoutes());
        // Cargar paradas y recorridos en paralelo para arranque rápido
        await Promise.all(allRoutes.map(async (route) => {
            try {
                const [stops, coords] = await Promise.all([
                    Api.getRouteStops(route.id),
                    Api.getRouteCoordinates(route.id)
                ]);
                route.stopsList = stops;
                route.coordinatesList = coords;
            } catch (e) {
                route.stopsList = [];
                route.coordinatesList = [];
            }
        }));
        const uniqueStopIds = new Set();
        allRoutes.forEach(r => (r.stopsList || []).forEach(rs => { if (rs?.stop?.id) uniqueStopIds.add(rs.stop.id); }));
        if (typeof syncRoutingWorkerCatalog === 'function') {
            syncRoutingWorkerCatalog(allRoutes);
        }
        invalidateSearchCaches();
        scheduleSearchIndexWarmup();
        updateDynamicCatalogStats(allRoutes.length, uniqueStopIds.size || undefined);
        renderRoutes(allRoutes);
    } catch (err) {
        showToast('Error al conectar con el servidor', 'error');
        console.error(err);
    }
}

function escapeUserHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

let compareModeActive = false;
let comparedRouteIds = [];

function toggleCompareMode(forceState) {
    compareModeActive = forceState !== undefined ? Boolean(forceState) : !compareModeActive;
    const toggleBtn = document.getElementById('btn-toggle-compare-mode');
    const bar = document.getElementById('compare-routes-bar');

    if (toggleBtn) toggleBtn.classList.toggle('active', compareModeActive);
    if (bar) bar.style.display = compareModeActive ? 'flex' : 'none';

    if (!compareModeActive) {
        comparedRouteIds = [];
        renderCompareRoutesBar();
        if (typeof clearMapDrawings === 'function' && mapInstance) {
            const detailPanel = document.getElementById('detail-panel');
            if (!detailPanel || !detailPanel.classList.contains('visible')) {
                clearMapDrawings();
                if (window.currentSearchLocation) {
                    const loc = window.currentSearchLocation;
                    renderSearchedLocationPin(loc.displayName || loc.name, loc.lat, loc.lng);
                }
                if (typeof renderPulseMarkers === 'function' && typeof PulseState !== 'undefined') {
                    renderPulseMarkers(PulseState);
                }
            }
        }
    } else {
        const detailPanel = document.getElementById('detail-panel');
        if (detailPanel && detailPanel.classList.contains('visible')) {
            closeDetailPanel();
        }
        renderCompareRoutesBar();
        if (comparedRouteIds.length > 0) {
            drawActiveComparedRoutes();
        } else {
            showToast('Toca 2 o 3 rutas de la lista para comparar dónde se cruzan');
        }
    }
    updateRouteDisplay();
}

function toggleCompareRoute(routeId) {
    const id = Number(routeId);
    if (!Number.isFinite(id)) return;
    const idx = comparedRouteIds.indexOf(id);
    if (idx >= 0) {
        comparedRouteIds.splice(idx, 1);
    } else {
        if (comparedRouteIds.length >= 3) {
            showToast('Puedes comparar hasta 3 rutas a la vez', 'error');
            return;
        }
        comparedRouteIds.push(id);
    }
    renderCompareRoutesBar();
    drawActiveComparedRoutes();
    updateRouteDisplay();
}

function clearComparedRoutes() {
    comparedRouteIds = [];
    renderCompareRoutesBar();
    drawActiveComparedRoutes();
    updateRouteDisplay();
}

function renderCompareRoutesBar() {
    const chipsEl = document.getElementById('compare-selected-chips');
    const titleEl = document.getElementById('compare-bar-title');
    if (titleEl) {
        titleEl.textContent = comparedRouteIds.length >= 2
            ? tUi('compare_title_active', { n: comparedRouteIds.length }, `Comparando ${comparedRouteIds.length} rutas en el mapa`)
            : tUi('compare_title_empty', { n: comparedRouteIds.length }, `Selecciona hasta 3 rutas para comparar cruces (${comparedRouteIds.length}/3)`);
    }
    if (!chipsEl) return;
    if (comparedRouteIds.length === 0) {
        chipsEl.innerHTML = '';
        return;
    }
    chipsEl.innerHTML = comparedRouteIds.map((id) => {
        const route = allRoutes.find(r => Number(r.id) === id);
        if (!route) return '';
        return `<button type="button" class="compare-chip-pill" onclick="toggleCompareRoute(${Number(route.id)})" title="Quitar de comparación">
            <span style="width:9px;height:9px;border-radius:50%;background:${safeUserColor(route.color, '#E63E21')};display:inline-block;"></span>
            <span>${escapeUserHtml(route.name)}</span>
            <span aria-hidden="true" style="opacity:0.65;">&times;</span>
        </button>`;
    }).join('');
}

function drawActiveComparedRoutes() {
    const selectedRoutes = comparedRouteIds
        .map(id => allRoutes.find(r => Number(r.id) === id))
        .filter(Boolean);

    if (selectedRoutes.length === 0) {
        if (typeof clearMapDrawings === 'function' && mapInstance) {
            clearMapDrawings();
        }
        return;
    }

    const intersections = [];
    for (let i = 0; i < selectedRoutes.length; i++) {
        for (let j = i + 1; j < selectedRoutes.length; j++) {
            const rA = selectedRoutes[i];
            const rB = selectedRoutes[j];
            const crossings = findCandidateTransferPoints(rA, rB, 3).filter(pt => pt.walkDist <= 85);
            for (const pt of crossings) {
                if (intersections.length >= 4) break;
                const tooClose = intersections.some(existing =>
                    calculateDistanceMeters(existing.lat, existing.lng, pt.midLat, pt.midLng) < 380
                );
                if (tooClose) continue;
                const stopHint =
                    findNearestStopLabel(rA, pt.midLat, pt.midLng) ||
                    findNearestStopLabel(rB, pt.midLat, pt.midLng) ||
                    'Cruce cercano';
                intersections.push({
                    lat: pt.midLat,
                    lng: pt.midLng,
                    label: stopHint,
                    detail: `${rA.name} ⇄ ${rB.name}${pt.walkDist > 20 ? ` (${Math.round(pt.walkDist)} m)` : ' (misma calle)'}`
                });
            }
        }
    }

    if (typeof drawComparedRoutesOverlay === 'function') {
        drawComparedRoutesOverlay(selectedRoutes, intersections);
    }
}

function formatLocalizedRouteDescription(desc) {
    const raw = typeof desc === 'string' ? desc : '';
    if (!raw) return '';
    if (window.DonRuteroI18n && typeof window.DonRuteroI18n.translateRouteDescription === 'function') {
        return window.DonRuteroI18n.translateRouteDescription(raw);
    }
    return raw;
}

function renderRoutes(routes, options = {}) {
    const list = document.getElementById('route-list');
    list.innerHTML = '';

    if (options.banner) {
        const banner = document.createElement('div');
        banner.className = `location-status-banner${options.banner.isWarning ? ' warning' : ''}`;
        banner.innerHTML = `
            <div>${options.banner.html}</div>
            <button type="button" class="location-status-clear" onclick="clearSearchedLocation()">Ver todas</button>
        `;
        list.appendChild(banner);
    }

    if (routes.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.style.cssText = 'text-align:center; color:var(--text-muted); font-size:0.86rem; padding:24px 14px; line-height:1.5;';
        emptyMsg.textContent = currentFilter === 'favoritas'
            ? tUi('card_empty_favs')
            : tUi('card_empty');
        list.appendChild(emptyMsg);
        return;
    }

    routes.forEach(route => {
        const card = document.createElement('div');
        const isCompared = compareModeActive && comparedRouteIds.includes(Number(route.id));
        const safeRouteColor = safeUserColor(route.color, '#E63E21');
        card.className = `route-card${isCompared ? ' is-compared' : ''}`;
        card.style.setProperty('--card-accent', safeRouteColor);
        card.dataset.id = route.id;

        const isAguilas = (route.name && route.name.toLowerCase().includes('aguila')) ||
                          (route.description && route.description.toLowerCase().includes('aguila')) ||
                          route.concesionario === 'aguilas';
        const concesionarioLabel = isAguilas ? 'Águilas del Pacífico' : 'Alianza';
        const normalPrice = getRouteNormalPrice(route);
        const studentPrice = getRouteStudentPrice(route);
        const normalWord = tUi('fare_normal');
        const stuShort = tUi('fare_student_short');
        const fareHtml = fareMode === 'student'
            ? `<div class="route-fare-group"><span class="route-fare student-active">${formatCompactFare(studentPrice)}</span><span style="font-size:0.65rem;color:var(--text-muted);">${normalWord} ${formatCompactFare(normalPrice)}</span></div>`
            : `<div class="route-fare-group"><span class="route-fare">${formatCompactFare(normalPrice)}</span><span class="route-fare-student">${stuShort} ${formatCompactFare(studentPrice)}</span></div>`;
        const freqText = route.frequencyMinutes ? tUi('card_every_min', { m: route.frequencyMinutes }) : '';
        const isFav = isFavoriteRoute(route.id);
        const sighting = (typeof PulseState !== 'undefined' && PulseState.sightings)
            ? PulseState.sightings[String(route.id)]
            : null;
        const minsAgoVal = sighting ? (Number(sighting.minutesAgo) <= 0 ? '<1' : Number(sighting.minutesAgo)) : '';
        const sightingBadgeHtml = sighting
            ? `<span class="route-pulse-badge" title="Reportado por pasajero de Don Rutero">${escapeUserHtml(tUi('card_passed_ago', { m: minsAgoVal }))}</span>`
            : '';
        const comparePillHtml = compareModeActive
            ? `<span class="compare-card-pill">${escapeUserHtml(isCompared ? tUi('compare_chip_added') : tUi('compare_chip_add'))}</span>`
            : '';

        let distanceBadgeHtml = '';
        if (typeof route._distanceMeters === 'number' && isFinite(route._distanceMeters)) {
            const distTier = route._distanceMeters <= 350 ? 'close' : (route._distanceMeters <= 800 ? 'medium' : 'far');
            distanceBadgeHtml = `<span class="distance-badge ${distTier}" style="margin-left:auto;">${escapeUserHtml(tUi('card_distance', { d: formatDistanceInfo(route._distanceMeters) }))}</span>`;
        }

        card.innerHTML = `
            <div class="route-indicator" style="background-color:${safeRouteColor}; color:${safeRouteColor};"></div>
            <div class="route-info">
                <div class="route-card-top">
                    <div class="route-name">${escapeUserHtml(route.name)}</div>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                        ${comparePillHtml}
                        ${fareHtml}
                        <button type="button" class="fav-route-btn ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}" aria-label="Favorita">
                            ${getStarSvg(15)}
                        </button>
                    </div>
                </div>
                <div class="route-submeta">
                    <span class="concesionario-dot ${isAguilas ? 'aguilas' : 'alianza'}"></span>
                    <span>${concesionarioLabel}${freqText}</span>
                    ${sightingBadgeHtml}
                    ${distanceBadgeHtml}
                </div>
                <div class="route-desc">${escapeUserHtml(formatLocalizedRouteDescription(route.description || ''))}</div>
            </div>
        `;

        const favBtn = card.querySelector('.fav-route-btn');
        if (favBtn) {
            favBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleFavoriteRoute(route.id);
            });
        }
        card.addEventListener('click', () => {
            if (compareModeActive) {
                toggleCompareRoute(route.id);
                return;
            }
            selectRoute(route.id, card);
        });
        list.appendChild(card);
    });
}

// ----------------------------------------------------------
// SELECCIÓN DE RUTA Y PANEL DE DETALLES
// ----------------------------------------------------------

async function selectRoute(routeId, cardElement) {
    if (typeof confirmStoppingActiveOnboardTrip === 'function' && !confirmStoppingActiveOnboardTrip('cambiar de ruta')) {
        return;
    }
    document.querySelectorAll('.route-card').forEach(c => c.classList.remove('active'));
    if (cardElement) cardElement.classList.add('active');

    try {
        if (typeof stopOnboardTrip === 'function') stopOnboardTrip({ silent: true });
        clearMapDrawings();
        if (typeof setPhysicalStopsVisible === 'function') setPhysicalStopsVisible(false);
        const route = allRoutes.find(r => r.id === routeId) || await Api.getRouteDetails(routeId);
        const coords = (route.coordinatesList && route.coordinatesList.length > 0)
            ? route.coordinatesList
            : await Api.getRouteCoordinates(routeId);
        const routeStops = Array.isArray(route.stopsList) && route.stopsList.length > 0
            ? route.stopsList
            : await Api.getRouteStops(routeId);
        const polyline = drawRouteLine(coords, route.color);
        drawRouteStops(routeStops, route.color);

        let proximityInfo = null;
        if (window.currentSearchLocation && mapInstance && typeof L !== 'undefined') {
            const loc = window.currentSearchLocation;
            renderSearchedLocationPin(loc.displayName || loc.name, loc.lat, loc.lng);

            const closest = findClosestPointOnRoute({ coordinatesList: coords, stopsList: routeStops }, loc.lat, loc.lng);
            if (closest && closest.lat != null && closest.lng != null && isFinite(closest.dist)) {
                proximityInfo = { placeName: loc.name, dist: closest.dist };

                if (closest.dist >= 15) {
                    const walkLine = L.polyline([[closest.lat, closest.lng], [loc.lat, loc.lng]], {
                        color: '#1D3557',
                        weight: 3.5,
                        opacity: 0.9,
                        dashArray: '7, 8'
                    }).addTo(mapInstance);
                    activePolylines.push(walkLine);
                }

                const distLabel = closest.dist < 25 ? 'Pasa justo aquí' : `Más cercano · ${formatDistanceInfo(closest.dist)}`;
                const nearestDot = L.marker([closest.lat, closest.lng], {
                    zIndexOffset: 1100,
                    icon: L.divIcon({
                        className: 'custom-nearest-point',
                        html: `<div style="display:flex;align-items:center;gap:6px;transform:translate(-8px,-50%);pointer-events:auto;">
                                 <span style="width:13px;height:13px;border-radius:50%;background:#10B981;border:2.5px solid white;box-shadow:0 2px 6px rgba(15,23,42,0.35);flex-shrink:0;"></span>
                                 <span style="background:rgba(255,255,255,0.96);color:#0F172A;border:1px solid #10B981;padding:2px 7px;border-radius:6px;font-size:0.71rem;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(15,23,42,0.16);">${escapeUserHtml(distLabel)}</span>
                               </div>`,
                        iconSize: null
                    })
                }).addTo(mapInstance).bindPopup(
                    `<div style="font-family:inherit;font-size:0.82rem;"><b>Punto más cercano de ${escapeUserHtml(route.name)}</b><br>A ${escapeUserHtml(formatDistanceInfo(closest.dist))} caminando de ${escapeUserHtml(loc.name)}.</div>`
                );
                activeMarkers.push(nearestDot);

                if (closest.dist <= 2500) {
                    const focusBounds = L.latLngBounds([[loc.lat, loc.lng], [closest.lat, closest.lng]]);
                    const opts = typeof getResponsiveFitBoundsOptions === 'function'
                        ? getResponsiveFitBoundsOptions(110, { maxZoom: 15 })
                        : { padding: [110, 110], maxZoom: 15 };
                    mapInstance.fitBounds(focusBounds, opts);
                } else if (polyline) {
                    const extended = polyline.getBounds().extend([loc.lat, loc.lng]);
                    const opts = typeof getResponsiveFitBoundsOptions === 'function'
                        ? getResponsiveFitBoundsOptions(55)
                        : { padding: [55, 55] };
                    mapInstance.fitBounds(extended, opts);
                }
            }
        }

        if (isMobileViewport()) setMobileSheetState('half');
        window._activeDetailRouteId = Number(route.id);
        showDetailPanel(route, routeStops, proximityInfo, coords);
        if (typeof renderPulseMarkers === 'function' && typeof PulseState !== 'undefined') {
            renderPulseMarkers(PulseState);
        }
    } catch (err) {
        showToast('Error al cargar la ruta', 'error');
        console.error(err);
    }
}

function resetSidebarScrollTop(topPx = 0) {
    const sc = document.querySelector('.sidebar-content');
    if (!sc) return;
    sc.scrollTop = topPx;
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
            sc.scrollTop = topPx;
        });
    }
}

function showDetailPanel(route, routeStops, proximityInfo = null, coords = null) {
    const detailPanel = document.getElementById('detail-panel');
    const mainList = document.getElementById('main-list-section');
    const sc = document.querySelector('.sidebar-content');
    if (sc && mainList && mainList.style.display !== 'none') {
        window._savedRouteListScrollTop = sc.scrollTop;
    }
    mainList.style.display = 'none';

    const title = document.getElementById('detail-title');
    const safeDetailColor = safeUserColor(route.color, '#E63E21');
    title.textContent = route.name;
    title.style.borderLeft = `4px solid ${safeDetailColor}`;
    title.style.paddingLeft = '10px';

    const detailFavBtn = document.getElementById('detail-fav-btn');
    if (detailFavBtn) {
        const isFav = isFavoriteRoute(route.id);
        detailFavBtn.dataset.routeId = String(route.id);
        detailFavBtn.classList.toggle('is-fav', isFav);
        detailFavBtn.title = isFav ? 'Quitar de favoritas' : 'Guardar en favoritas';
        detailFavBtn.onclick = () => toggleFavoriteRoute(route.id);
    }

    const detailQrBtn = document.getElementById('detail-qr-btn');
    if (detailQrBtn) {
        detailQrBtn.onclick = () => openQrModalForRoute(route.id);
    }

    document.getElementById('detail-desc').textContent = formatLocalizedRouteDescription(route.description || '');
    const detailDescEl = document.getElementById('detail-desc');
    let detailNightEl = document.getElementById('detail-schedule-alert');
    if (!detailNightEl && detailDescEl && detailDescEl.parentNode) {
        detailNightEl = document.createElement('div');
        detailNightEl.id = 'detail-schedule-alert';
        detailDescEl.parentNode.insertBefore(detailNightEl, detailDescEl.nextSibling);
    }
    if (detailNightEl) {
        const nightHtml = formatNightScheduleBannerHtml(getMazatlanServiceScheduleNotice());
        detailNightEl.innerHTML = nightHtml;
        detailNightEl.style.display = nightHtml ? 'block' : 'none';
    }
    const routeCoords = Array.isArray(coords) ? coords : (route.coordinatesList || []);
    updateDetailPulseActions(route, routeStops, routeCoords);

    // Meta tags with SVG icons
    const metaContainer = document.getElementById('detail-meta');
    metaContainer.innerHTML = '';
    if (proximityInfo) {
        const tagText = proximityInfo.dist < 25
            ? `Pasa justo por ${proximityInfo.placeName}`
            : `A ${formatDistanceInfo(proximityInfo.dist)} de ${proximityInfo.placeName}`;
        metaContainer.innerHTML += `<span class="route-meta-tag" style="background:#ECFDF5; color:#047857; border-color:#A7F3D0;">${escapeUserHtml(tagText)}</span>`;
    }
    const normalPrice = getRouteNormalPrice(route);
    const studentPrice = getRouteStudentPrice(route);
    metaContainer.innerHTML += `<span class="route-meta-tag price"><img src="assets/icons/ui_moneda.svg" alt="" width="14" height="14" class="tag-icon">${escapeUserHtml(tUi('fare_normal'))} $${normalPrice.toFixed(2)}</span>`;
    metaContainer.innerHTML += `<span class="route-meta-tag" style="background:#ECFDF5; color:#047857; border-color:#A7F3D0;">${escapeUserHtml(tUi('fare_student'))} $${studentPrice.toFixed(2)}</span>`;
    if (route.frequencyMinutes) {
        metaContainer.innerHTML += `<span class="route-meta-tag"><img src="assets/icons/ui_reloj.svg" alt="" width="14" height="14" class="tag-icon">${escapeUserHtml(tUi('detail_every_min', { m: route.frequencyMinutes }))}</span>`;
    }
    metaContainer.innerHTML += `<span class="route-meta-tag"><img src="assets/icons/ui_reloj.svg" alt="" width="14" height="14" class="tag-icon">${escapeUserHtml(tUi('detail_hours'))}</span>`;
    if (routeStops.length > 0) {
        metaContainer.innerHTML += `<span class="route-meta-tag"><img src="assets/icons/pin_parada.svg" alt="" width="14" height="14" class="tag-icon">${escapeUserHtml(tUi('detail_stops_count', { n: routeStops.length }))}</span>`;
    }
    if (routeCoords.length > 0) {
        metaContainer.innerHTML += `<span class="route-meta-tag verified-badge" title="${escapeUserHtml(tUi('detail_verified_title'))}"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="margin-right:3px;vertical-align:-1px;"><polyline points="20 6 9 17 4 12"></polyline></svg>${escapeUserHtml(tUi('detail_verified_badge'))}</span>`;
    }
    let detailScheduleNote = document.getElementById('detail-schedule-footnote');
    if (!detailScheduleNote && metaContainer && metaContainer.parentNode) {
        detailScheduleNote = document.createElement('p');
        detailScheduleNote.id = 'detail-schedule-footnote';
        detailScheduleNote.className = 'detail-schedule-note';
        metaContainer.parentNode.insertBefore(detailScheduleNote, metaContainer.nextSibling);
    }
    if (detailScheduleNote) {
        detailScheduleNote.textContent = tUi('detail_schedule_note');
    }

    // Timeline
    const timeline = document.getElementById('detail-stops-timeline');
    timeline.innerHTML = '';

    if (routeStops.length === 0) {
        timeline.innerHTML = `<div style="color:var(--text-muted); font-size:0.88rem;">${escapeUserHtml(tUi('detail_no_stops'))}</div>`;
    } else {
        routeStops.forEach(rs => {
            const item = document.createElement('div');
            item.className = 'timeline-item';
            item.style.cursor = 'pointer';
            item.title = 'Ver parada en el mapa';
            item.innerHTML = `
                <div class="timeline-dot" style="border-color:${safeDetailColor}"></div>
                <div>
                    <div class="timeline-title">${escapeUserHtml(rs.stop.name)}</div>
                    <div style="font-size:0.75rem; color:var(--text-muted);">${escapeUserHtml(tUi('detail_stop_order', { n: rs.stopOrder }))}</div>
                </div>
            `;
            item.addEventListener('click', () => {
                if (rs.stop && rs.stop.latitude != null && rs.stop.longitude != null) {
                    window._lastFocusedRouteStop = {
                        routeId: Number(route.id),
                        name: rs.stop.name,
                        lat: rs.stop.latitude,
                        lng: rs.stop.longitude
                    };
                    if (typeof window._refreshActiveSightingStatus === 'function') {
                        window._refreshActiveSightingStatus();
                    }
                }
                if (typeof focusRouteStopOnMap === 'function') {
                    focusRouteStopOnMap(rs.stop.id);
                }
            });
            timeline.appendChild(item);
        });
    }

    detailPanel.classList.add('visible');
    resetSidebarScrollTop(0);
}

function closeDetailPanel() {
    window._activeDetailRouteId = null;
    window._refreshActiveSightingStatus = null;
    document.getElementById('detail-panel').classList.remove('visible');
    document.getElementById('main-list-section').style.display = 'flex';
    const restoreScroll = Number.isFinite(window._savedRouteListScrollTop) ? window._savedRouteListScrollTop : 0;
    window._savedRouteListScrollTop = null;
    resetSidebarScrollTop(restoreScroll);
    document.querySelectorAll('.route-card').forEach(c => c.classList.remove('active'));
    clearMapDrawings();
    if (typeof renderPulseMarkers === 'function' && typeof PulseState !== 'undefined') {
        renderPulseMarkers(PulseState);
    }
}

// ----------------------------------------------------------
// BÚSQUEDA Y FILTROS
// ----------------------------------------------------------
window.currentSearchLocation = null;

// Helper de distancia GPS (Haversine) en metros
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 999999;
    const R = 6371e3; // Radio de la tierra en metros
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function closestPointOnSegment(pLat, pLng, aLat, aLng, bLat, bLng) {
    const rad = Math.PI / 180;
    const cosLat = Math.cos(pLat * rad);
    const kx = 111320 * cosLat;
    const ky = 110540;

    const ax = (aLng - pLng) * kx;
    const ay = (aLat - pLat) * ky;
    const bx = (bLng - pLng) * kx;
    const by = (bLat - pLat) * ky;

    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 0) {
        t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
    }
    const closestX = ax + t * dx;
    const closestY = ay + t * dy;
    return {
        lat: aLat + t * (bLat - aLat),
        lng: aLng + t * (bLng - aLng),
        dist: Math.sqrt(closestX * closestX + closestY * closestY),
        t
    };
}

function pointToSegmentDistanceMeters(pLat, pLng, aLat, aLng, bLat, bLng) {
    return closestPointOnSegment(pLat, pLng, aLat, aLng, bLat, bLng).dist;
}

function findClosestPointOnRoute(route, lat, lng) {
    let best = { lat: null, lng: null, dist: Infinity, segIdx: -1, t: 0 };

    // Cuando la ruta tiene trazado de calles, calcular cercanía estrictamente sobre la línea real del camión
    const coords = route.coordinatesList;
    if (Array.isArray(coords) && coords.length > 0) {
        if (coords.length === 1 && coords[0].latitude != null && coords[0].longitude != null) {
            const d = calculateDistanceMeters(lat, lng, coords[0].latitude, coords[0].longitude);
            if (d < best.dist) best = { lat: coords[0].latitude, lng: coords[0].longitude, dist: d, segIdx: 0, t: 0 };
        }
        for (let i = 0; i < coords.length - 1; i++) {
            const c1 = coords[i];
            const c2 = coords[i + 1];
            if (c1.latitude == null || c1.longitude == null || c2.latitude == null || c2.longitude == null) continue;
            const proj = closestPointOnSegment(lat, lng, c1.latitude, c1.longitude, c2.latitude, c2.longitude);
            if (proj.dist < best.dist) {
                best = { lat: proj.lat, lng: proj.lng, dist: proj.dist, segIdx: i, t: proj.t };
            }
        }
        return best;
    }

    // Solo usar paradas si la ruta aún no tiene coordenadas trazadas
    if (Array.isArray(route.stopsList)) {
        for (const rs of route.stopsList) {
            const s = rs.stop || rs;
            if (s && s.latitude != null && s.longitude != null) {
                const d = calculateDistanceMeters(lat, lng, s.latitude, s.longitude);
                if (d < best.dist) best = { lat: s.latitude, lng: s.longitude, dist: d, segIdx: -1, t: 0 };
            }
        }
    }

    return best;
}

function getMinDistanceToRouteMeters(route, lat, lng) {
    return findClosestPointOnRoute(route, lat, lng).dist;
}

function isRouteClosedLoop(coords) {
    if (!Array.isArray(coords) || coords.length < 3) return false;
    const first = coords[0];
    const last = coords[coords.length - 1];
    return calculateDistanceMeters(first.latitude, first.longitude, last.latitude, last.longitude) <= 450;
}

// Encuentra todos los puntos candidatos donde una ruta pasa cerca (ej. carril de ida y carril de regreso)
function findRouteCandidates(route, lat, lng, maxDist = 1100) {
    const coords = route.coordinatesList;
    if (!Array.isArray(coords) || coords.length < 2) return [];

    const cosLat = Math.cos(lat * Math.PI / 180);
    const buckets = [];
    let current = null;

    for (let i = 0; i < coords.length - 1; i++) {
        const c1 = coords[i];
        const c2 = coords[i + 1];
        if (c1.latitude == null || c1.longitude == null || c2.latitude == null || c2.longitude == null) continue;
        const proj = closestPointOnSegment(lat, lng, c1.latitude, c1.longitude, c2.latitude, c2.longitude);
        if (proj.dist <= maxDist) {
            const vx = (c2.longitude - c1.longitude) * 111320 * cosLat;
            const vy = (c2.latitude - c1.latitude) * 110540;
            const vLen = Math.hypot(vx, vy);
            const dir = vLen > 0.5 ? { vx: vx / vLen, vy: vy / vLen } : null;
            const cand = { lat: proj.lat, lng: proj.lng, dist: proj.dist, segIdx: i, t: proj.t };

            const dirChanged = current && current.dir && dir && (current.dir.vx * dir.vx + current.dir.vy * dir.vy) < 0.15;
            if (!current || i - current.lastIdx > 10 || dirChanged) {
                if (current) buckets.push(current.best);
                current = { best: cand, lastIdx: i, dir };
            } else {
                current.lastIdx = i;
                if (cand.dist < current.best.dist) {
                    current.best = cand;
                    if (dir) current.dir = dir;
                }
            }
        }
    }
    if (current) buckets.push(current.best);

    return buckets.sort((a, b) => a.dist - b.dist).slice(0, 10);
}

// Calcula la distancia real siguiendo el sentido de las flechas de la ruta y extrae el tramo recorrido
function getForwardLoopMetrics(coords, fromInfo, toInfo) {
    if (!Array.isArray(coords) || coords.length < 2 || fromInfo.segIdx < 0 || toInfo.segIdx < 0) {
        return { forwardDist: Infinity, segmentCoords: null };
    }

    const totalSegs = coords.length - 1;
    const closedLoop = isRouteClosedLoop(coords);

    if (fromInfo.segIdx === toInfo.segIdx && toInfo.t >= fromInfo.t) {
        const d = calculateDistanceMeters(fromInfo.lat, fromInfo.lng, toInfo.lat, toInfo.lng);
        return {
            forwardDist: d,
            segmentCoords: [
                { latitude: fromInfo.lat, longitude: fromInfo.lng },
                { latitude: toInfo.lat, longitude: toInfo.lng }
            ]
        };
    }

    if (!closedLoop && (fromInfo.segIdx > toInfo.segIdx || (fromInfo.segIdx === toInfo.segIdx && toInfo.t < fromInfo.t))) {
        return { forwardDist: Infinity, segmentCoords: null };
    }

    const pts = [{ latitude: fromInfo.lat, longitude: fromInfo.lng }];
    let segCount = 0;
    let idx = fromInfo.segIdx;

    while (segCount <= totalSegs) {
        const nextVertexIdx = idx + 1;
        if (nextVertexIdx < coords.length) {
            pts.push({ latitude: coords[nextVertexIdx].latitude, longitude: coords[nextVertexIdx].longitude });
        }
        idx = (idx + 1) % totalSegs;
        segCount++;
        if (idx === toInfo.segIdx) break;
    }

    pts.push({ latitude: toInfo.lat, longitude: toInfo.lng });

    let forwardDist = 0;
    for (let k = 0; k < pts.length - 1; k++) {
        forwardDist += calculateDistanceMeters(pts[k].latitude, pts[k].longitude, pts[k + 1].latitude, pts[k + 1].longitude);
    }

    return { forwardDist, segmentCoords: pts };
}

function getRouteDirectionVector(coords, segIdx, refLat) {
    if (!Array.isArray(coords) || coords.length < 2 || segIdx < 0) return null;
    const totalPts = coords.length;
    const closedLoop = isRouteClosedLoop(coords);
    const wrap = (idx) => closedLoop ? ((idx % (totalPts - 1)) + (totalPts - 1)) % (totalPts - 1) : Math.max(0, Math.min(totalPts - 1, idx));

    const p0 = coords[wrap(segIdx - 1)];
    const p1 = coords[wrap(segIdx + 3)];
    if (!p0 || !p1 || p0.latitude == null || p1.latitude == null) return null;

    const cosLat = Math.cos((refLat || p0.latitude) * Math.PI / 180);
    let vx = (p1.longitude - p0.longitude) * 111320 * cosLat;
    let vy = (p1.latitude - p0.latitude) * 110540;
    let len = Math.hypot(vx, vy);

    if (len < 1) {
        const a = coords[segIdx];
        const b = coords[Math.min(totalPts - 1, segIdx + 1)];
        vx = (b.longitude - a.longitude) * 111320 * cosLat;
        vy = (b.latitude - a.latitude) * 110540;
        len = Math.hypot(vx, vy);
    }
    if (len < 0.5) return null;
    return { vx: vx / len, vy: vy / len };
}

function getCompassDirection(vx, vy) {
    const deg = (Math.atan2(vx, vy) * 180 / Math.PI + 360) % 360;
    const dirs = ['Norte', 'Noreste', 'Este', 'Sureste', 'Sur', 'Suroeste', 'Oeste', 'Noroeste'];
    return dirs[Math.round(deg / 45) % 8];
}

function findNextDownstreamStop(route, boardInfo) {
    if (!route || !Array.isArray(route.stopsList) || !Array.isArray(route.coordinatesList) || boardInfo.segIdx < 0) {
        return null;
    }
    let bestName = null;
    let bestDist = Infinity;
    for (const rs of route.stopsList) {
        const s = rs.stop || rs;
        if (!s || s.latitude == null || s.longitude == null) continue;
        const stopProj = findClosestPointOnRoute({ coordinatesList: route.coordinatesList }, s.latitude, s.longitude);
        if (stopProj.segIdx < 0) continue;
        const { forwardDist } = getForwardLoopMetrics(route.coordinatesList, boardInfo, stopProj);
        if (forwardDist >= 120 && forwardDist <= 2800 && forwardDist < bestDist) {
            bestDist = forwardDist;
            bestName = s.name;
        }
    }
    return bestName;
}

function computeCurbSideMetrics(route, ptInfo, targetLat, targetLng, maxSideDist = 160) {
    const coords = route && route.coordinatesList;
    if (!ptInfo || ptInfo.segIdx == null || ptInfo.segIdx < 0) return null;
    const vec = getRouteDirectionVector(coords, ptInfo.segIdx, ptInfo.lat);
    if (!vec) return null;

    const compass = getCompassDirection(vec.vx, vec.vy);
    const angleDeg = Math.atan2(vec.vx, vec.vy) * (180 / Math.PI);
    const cosLat = Math.cos(ptInfo.lat * Math.PI / 180);
    const ux = (targetLng - ptInfo.lng) * 111320 * cosLat;
    const uy = (targetLat - ptInfo.lat) * 110540;
    const uLen = Math.hypot(ux, uy);
    const rightX = vec.vy;
    const rightY = -vec.vx;
    const sideDot = uLen > 0 ? (ux * rightX + uy * rightY) / uLen : 0;

    return {
        coords,
        vec,
        compass,
        angleDeg,
        uLen,
        sideDot,
        withinSideRange: uLen >= 10 && uLen <= maxSideDist
    };
}

function getBoardingDirectionInfo(route, boardInfo, userLat, userLng, allCandidates = []) {
    const curb = computeCurbSideMetrics(route, boardInfo, userLat, userLng, 160);
    if (!curb) return null;

    const { coords, vec, compass, angleDeg, withinSideRange, sideDot } = curb;
    const nextStop = findNextDownstreamStop(route, boardInfo);

    // Verificar si la ruta pasa en sentido contrario cerca del origen (ej. camellón / doble sentido)
    let oppositeCloser = false;
    for (const cand of allCandidates) {
        if (cand.segIdx === boardInfo.segIdx) continue;
        if (cand.dist > 150) continue;
        const candVec = getRouteDirectionVector(coords, cand.segIdx, cand.lat);
        if (candVec && (candVec.vx * vec.vx + candVec.vy * vec.vy) < -0.35 && cand.dist + 3 < boardInfo.dist) {
            oppositeCloser = true;
            break;
        }
    }

    let crossAction = 'check'; // 'cross' | 'same' | 'check'
    let crossLabel = 'Sigue las flechas del mapa';
    if (oppositeCloser || (withinSideRange && sideDot <= -0.35)) {
        crossAction = 'cross';
        crossLabel = 'Cruza al otro lado de la calle';
    } else if (withinSideRange && sideDot >= 0.35) {
        crossAction = 'same';
        crossLabel = 'De tu lado de la acera';
    }

    return { compass, angleDeg, nextStop, crossAction, crossLabel };
}

function getAlightingDirectionInfo(route, destInfo, destLat, destLng) {
    if (destLat == null || destLng == null) return null;
    const curb = computeCurbSideMetrics(route, destInfo, destLat, destLng, 350);
    if (!curb) return null;

    const { compass, angleDeg, withinSideRange, sideDot } = curb;
    let crossAction = null; // 'cross' | 'same' | null
    let crossLabel = '';
    if (withinSideRange && sideDot <= -0.35) {
        crossAction = 'cross';
        crossLabel = 'Al bajar cruza al otro lado';
    } else if (withinSideRange && sideDot >= 0.35) {
        crossAction = 'same';
        crossLabel = 'Te deja del mismo lado (sin cruzar)';
    }
    return { compass, angleDeg, crossAction, crossLabel };
}

function formatAlightingGuidanceHtml(opt) {
    if (!opt) return '';
    const alightDir = opt.alightDirInfo;
    let pillHtml = '';
    if (alightDir && (alightDir.crossAction === 'cross' || alightDir.crossAction === 'same')) {
        const isCross = alightDir.crossAction === 'cross';
        const pillStyle = isCross
            ? 'background:rgba(217,119,6,0.14); color:#B45309; border:1px solid rgba(217,119,6,0.35);'
            : 'background:#ECFDF5; color:#047857; border:1px solid #A7F3D0;';
        const text = isCross
            ? tUi('alight_cross', null, alightDir.crossLabel)
            : tUi('alight_same', null, alightDir.crossLabel);
        pillHtml = `<span style="display:inline-block; align-self:flex-start; font-size:0.69rem; font-weight:700; padding:2px 7px; border-radius:9999px; ${pillStyle}">${escapeUserHtml(text)}</span>`;
    }

    let loopHintHtml = '';
    if (opt.isCloserWalkVariant) {
        loopHintHtml = `<span style="display:inline-block; align-self:flex-start; font-size:0.69rem; font-weight:700; padding:2px 7px; border-radius:9999px; background:#EFF6FF; color:#1D4ED8; border:1px solid #BFDBFE;">${escapeUserHtml(tUi('alight_closer_active', null, 'Bajada más cercana (siguiendo la vuelta)'))}</span>`;
    } else if (opt.minWalkVariant) {
        const closerDist = formatDistanceInfo(opt.minWalkVariant.destInfo.dist);
        const extraMin = Math.max(1, Number(opt.minWalkVariant.extraBusMin || 1));
        loopHintHtml = `
            <div class="trip-alight-loop-hint">
                <span>${escapeUserHtml(tUi('alight_closer_loop_hint', { d: closerDist, min: extraMin }))}</span>
                <button type="button" class="trip-alight-switch-btn" onclick="event.stopPropagation(); setTripSortMode('walk')">${escapeUserHtml(tUi('alight_switch_less_walk', null, 'Ver en Menos caminata'))}</button>
            </div>
        `;
    }

    if (!pillHtml && !loopHintHtml) return '';
    return `<div style="margin-top:4px; display:flex; flex-direction:column; gap:3px;">${pillHtml}${loopHintHtml}</div>`;
}

function formatBoardingGuidanceHtml(dirInfo) {
    if (!dirInfo) return '';
    const pillStyle = dirInfo.crossAction === 'cross'
        ? 'background:rgba(217,119,6,0.14); color:#B45309; border:1px solid rgba(217,119,6,0.35);'
        : (dirInfo.crossAction === 'same'
            ? 'background:#ECFDF5; color:#047857; border:1px solid #A7F3D0;'
            : 'background:var(--navy-light); color:var(--navy); border:1px solid rgba(29,53,87,0.2);');
    const crossText = dirInfo.crossAction === 'cross'
        ? tUi('dir_cross', null, dirInfo.crossLabel)
        : (dirInfo.crossAction === 'same' ? tUi('dir_same', null, dirInfo.crossLabel) : tUi('dir_default', null, dirInfo.crossLabel));
    const compassLabel = (window.DonRuteroI18n && typeof window.DonRuteroI18n.translateCompass === 'function')
        ? window.DonRuteroI18n.translateCompass(dirInfo.compass)
        : dirInfo.compass;
    const headingText = dirInfo.nextStop
        ? tUi('dir_heading_to', { compass: compassLabel, stop: dirInfo.nextStop })
        : tUi('dir_heading', { compass: compassLabel });

    return `
        <div style="margin-top:4px; display:flex; flex-direction:column; gap:3px;">
            <span style="display:inline-block; align-self:flex-start; font-size:0.69rem; font-weight:700; padding:2px 7px; border-radius:9999px; ${pillStyle}">${escapeUserHtml(crossText)}</span>
            <span style="font-size:0.72rem; color:var(--text-secondary);">${escapeUserHtml(headingText)}</span>
        </div>
    `;
}

function formatDistanceInfo(meters) {
    if (!isFinite(meters)) return 'sin datos';
    const walkMin = Math.max(1, Math.round(meters / 80));
    if (meters < 1000) {
        return `${Math.round(meters)} m (~${walkMin} min)`;
    }
    return `${(meters / 1000).toFixed(1)} km (~${walkMin} min)`;
}

function updateClearSearchBtn() {
    const searchInput = document.getElementById('search-input');
    const clearBtn = document.getElementById('btn-clear-search');
    if (!clearBtn) return;
    const hasContent = Boolean((searchInput && searchInput.value.trim().length > 0) || window.currentSearchLocation);
    clearBtn.style.display = hasContent ? 'inline-flex' : 'none';
}

window.nearbySearchRadiusMeters = 800;

function formatNearbyRadiusChipsHtml(activeRadius) {
    const options = [300, 500, 800, 1000];
    return `<div class="nearby-radius-inline" aria-label="Radio de búsqueda cercano">
        <span style="font-size:0.68rem; font-weight:700; color:var(--text-muted); margin-right:2px;">Radio:</span>
        ${options.map(m => {
            const label = m >= 1000 ? `${m / 1000} km` : `${m} m`;
            return `<button type="button" class="nearby-radius-chip ${Number(activeRadius) === m ? 'active' : ''}" onclick="setNearbySearchRadius(${m})">${label}</button>`;
        }).join('')}
    </div>`;
}

function setNearbySearchRadius(meters) {
    window.nearbySearchRadiusMeters = Math.max(300, Math.min(1500, Number(meters) || 800));
    if (window.currentSearchLocation && typeof drawSearchRadiusCircle === 'function') {
        drawSearchRadiusCircle(window.currentSearchLocation.lat, window.currentSearchLocation.lng, window.nearbySearchRadiusMeters);
    }
    updateRouteDisplay();
}

function clearSearchedLocation() {
    window.currentSearchLocation = null;
    currentSearch = '';
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    const dropdown = document.getElementById('search-suggestions');
    if (dropdown) dropdown.style.display = 'none';
    if (window._tempColoniaMarker && mapInstance) {
        mapInstance.removeLayer(window._tempColoniaMarker);
        window._tempColoniaMarker = null;
    }
    if (typeof clearSearchRadiusCircle === 'function') {
        clearSearchRadiusCircle();
    }
    const detailPanel = document.getElementById('detail-panel');
    if (!detailPanel || !detailPanel.classList.contains('visible')) {
        clearMapDrawings();
    }
    updateClearSearchBtn();
    updateRouteDisplay();
}

function resetCategoryFilterToAll() {
    currentFilter = 'all';
    document.querySelectorAll('.pill').forEach(p => {
        p.classList.toggle('active', (p.dataset.filter || 'all') === 'all');
    });
}

function matchesCategoryFilter(r) {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'favoritas') return isFavoriteRoute(r.id);
    const nameDesc = (r.name + ' ' + (r.description || '')).toLowerCase();

    if (currentFilter === 'turistico') {
        const turisticoKeywords = ['turístic', 'turistic', 'playa', 'costera', 'malecón', 'malecon', 'dorada', 'faro', 'cerritos', 'acuario', 'hotel', 'olas altas'];
        return turisticoKeywords.some(kw => nameDesc.includes(kw));
    }
    if (currentFilter === 'centro') {
        const centroKeywords = ['centro', 'mercado', 'suárez', 'suarez', 'catedral', 'pino suárez', 'ololas', 'olas altas', 'juarez', 'juárez'];
        return centroKeywords.some(kw => nameDesc.includes(kw));
    }
    if (currentFilter === 'frecuente') {
        return r.frequencyMinutes && r.frequencyMinutes <= 12;
    }
    return true;
}

function updateRouteDisplay() {
    if (currentFilter === 'guias') {
        renderTouristGuidesList();
        return;
    }
    const q = currentSearch.toLowerCase().trim();
    const categoryRoutes = allRoutes.filter(matchesCategoryFilter);

    // Modo ubicación buscada: ordenar por cercanía real y avisar si está lejos
    if (window.currentSearchLocation) {
        const loc = window.currentSearchLocation;
        const NEARBY_LIMIT = window.nearbySearchRadiusMeters || 800;
        const FAR_WARNING_LIMIT = 1500;
        const radiusChipsHtml = formatNearbyRadiusChipsHtml(NEARBY_LIMIT);

        const scored = categoryRoutes
            .map(r => {
                const dist = getMinDistanceToRouteMeters(r, loc.lat, loc.lng);
                return Object.assign({}, r, { _distanceMeters: dist });
            })
            .sort((a, b) => (a._distanceMeters - b._distanceMeters) || compareRoutesAlphabetically(a, b));

        const nearby = scored.filter(r => r._distanceMeters <= NEARBY_LIMIT);
        if (nearby.length > 0) {
            renderRoutes(nearby, {
                banner: {
                    isWarning: false,
                    html: `<strong>${nearby.length}</strong> ${nearby.length === 1 ? 'ruta cercana' : 'rutas cercanas'} a <strong>${escapeUserHtml(loc.name)}</strong> (dentro de ${formatDistanceInfo(NEARBY_LIMIT)}).${radiusChipsHtml}`
                }
            });
            return;
        }

        const closest = scored.filter(r => isFinite(r._distanceMeters)).slice(0, 3);
        if (closest.length > 0) {
            const minDist = closest[0]._distanceMeters;
            const farMsg = minDist > FAR_WARNING_LIMIT
                ? `<strong>${escapeUserHtml(loc.name)}</strong> está lejos de las rutas registradas (la más cercana pasa a ${formatDistanceInfo(minDist)}). Opciones más próximas:${radiusChipsHtml}`
                : `No hay rutas a menos de ${formatDistanceInfo(NEARBY_LIMIT)} de <strong>${escapeUserHtml(loc.name)}</strong>. Las más cercanas pasan desde ${formatDistanceInfo(minDist)}:${radiusChipsHtml}`;

            renderRoutes(closest, {
                banner: {
                    isWarning: true,
                    html: farMsg
                }
            });
            return;
        }

        renderRoutes([], {
            banner: {
                isWarning: true,
                html: `No encontramos rutas registradas cerca de <strong>${escapeUserHtml(loc.name)}</strong>.${radiusChipsHtml}`
            }
        });
        return;
    }

    // Búsqueda inteligente por texto normalizado, tokens y sinónimos (usando índice precalculado)
    let filtered = categoryRoutes;
    if (q) {
        const querySpec = prepareSearchQuerySpec(currentSearch);
        const routeEntriesById = new Map(ensureRouteSearchIndex().map(entry => [Number(entry.route.id), entry]));
        filtered = categoryRoutes
            .map(r => {
                const indexed = routeEntriesById.get(Number(r.id));
                const matchScore = indexed
                    ? scoreTextMatch(querySpec, null, null, indexed.withStops)
                    : scoreTextMatch(querySpec, r.name, r.description || '');
                return { route: r, score: matchScore };
            })
            .filter(item => item.score > 0)
            .sort((a, b) => (b.score - a.score) || compareRoutesAlphabetically(a.route, b.route))
            .map(item => item.route);
    }

    renderRoutes(filtered);
}

function filterRoutes(searchText) {
    currentSearch = searchText;
    updateRouteDisplay();
    renderSearchSuggestions(searchText);
}

// ----------------------------------------------------------
// MOTOR DE BÚSQUEDA INTELIGENTE (SINÓNIMOS, TOKENS Y TOLERANCIA A ERRORES)
// ----------------------------------------------------------
const SEARCH_STOP_WORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'y', 'con', 'al', 'para', 'por', 'un', 'una']);

const SEARCH_SYNONYM_GROUPS = [
    ['imss', 'seguro', 'seguro social', 'hgzmf', 'clinica 3', 'hector gonzalez', 'hospital general'],
    ['hospital', 'clinica', 'medico', 'salud', 'urgencias', 'cruz roja'],
    ['farmacia', 'farmacias', 'medicina', 'medicinas', 'moderna', 'guadalajara', 'similares', 'benavides'],
    ['marina', 'marina mazatlan', 'cid marina', 'convenciones', 'international center'],
    ['malecon', 'av del mar', 'avenida del mar', 'costera', 'playa norte', 'olas altas', 'mujer mazatleca', 'casa del marino'],
    ['zona dorada', 'dorada', 'camaron sabalo', 'gaviotas', 'zona hotelera'],
    ['centro', 'centro historico', 'mercado pino suarez', 'pino suarez', 'plazuela machado', 'machado', 'catedral', 'plaza republica', 'ayuntamiento', 'azueta'],
    ['central', 'central camionera', 'camionera', 'terminal', 'autobuses'],
    ['acuario', 'gran acuario', 'parque central'],
    ['embarcadero', 'isla de la piedra', 'lancha', 'ferry', 'transbordador', 'puerto'],
    ['universidad', 'uni', 'facultad', 'campus', 'politecnica', 'upsin', 'uas', 'itmaz', 'tec', 'tecnologico', 'tecmilenio', 'ico', 'icatsin'],
    ['escuela', 'colegio', 'instituto', 'prepa', 'preparatoria', 'conalep', 'cbtis', 'cetmar', 'secundaria'],
    ['super', 'supermercado', 'mandado', 'walmart', 'soriana', 'ley', 'bodega aurrera', 'aurrera', 'sams', 'mega', 'abastos'],
    ['cafe', 'cafeteria', 'coffee', 'caffe', 'starbucks', 'caffenio', 'hunters', 'panama'],
    ['pasteleria', 'panaderia', 'postres', 'panama', 'dairy queen'],
    ['comida', 'restaurante', 'mariscos', 'taqueria', 'tacos', 'sushi', 'pizza', 'hamburguesa', 'alitas', 'cenaduria'],
    ['hamburguesa', 'hamburguesas', 'carls', 'carls jr', 'mcdonalds', 'burger'],
    ['pizza', 'pizzeria', 'little caesars', 'rin rin', 'la beba'],
    ['cine', 'peliculas', 'cinemex', 'cinepolis', 'multicinemas'],
    ['banco', 'cajero', 'bbva', 'bancomer', 'banorte', 'santander', 'banamex', 'citibanamex', 'scotiabank', 'hsbc'],
    ['gym', 'gimnasio', 'ejercicio', 'pesas', 'fitness', 'smart fit', 'lionfit', 'roca boxing', 'cancha', 'deportivo'],
    ['refacciones', 'refaccionaria', 'autopartes', 'autozone', 'oreilly', 'pina', 'pro one'],
    ['tienda', 'abarrotes', 'oxxo', 'kiosko', 'conveniencia'],
    ['gas', 'gasolina', 'gasolinera', 'pemex', 'redpetroil', 'indian gas'],
    ['plaza', 'centro comercial', 'mall', 'galerias', 'acaya', 'sendero', 'gran plaza', 'isla tres', 'san joaquin'],
    ['hotel', 'resort', 'suites', 'posada', 'hospedaje'],
    ['iglesia', 'templo', 'parroquia', 'catedral', 'capilla', 'san judas'],
    ['panteon', 'cementerio'],
    ['carretera', 'internacional', 'mex 15', 'libramiento'],
    ['naval', 'marina armada', 'region naval', 'zona naval', 'hospital naval']
];

const SEARCH_SYNONYM_MAP = (() => {
    const map = new Map();
    SEARCH_SYNONYM_GROUPS.forEach((group, groupIdx) => {
        group.forEach(term => {
            if (!map.has(term)) map.set(term, new Set());
            map.get(term).add(groupIdx);
            term.split(' ').forEach(w => {
                if (w.length >= 3) {
                    if (!map.has(w)) map.set(w, new Set());
                    map.get(w).add(groupIdx);
                }
            });
        });
    });
    return map;
})();

function normalizeSearchText(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function tokenizeSearchQuery(normStr) {
    const rawTokens = normStr ? normStr.split(' ').filter(Boolean) : [];
    const meaningful = rawTokens.filter(t => !SEARCH_STOP_WORDS.has(t));
    return meaningful.length > 0 ? meaningful : rawTokens;
}

function levenshteinWithin(a, b, maxDist) {
    if (Math.abs(a.length - b.length) > maxDist) return false;
    if (a === b) return true;
    const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        let cur = [i];
        let rowMin = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            const val = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
            cur.push(val);
            if (val < rowMin) rowMin = val;
        }
        if (rowMin > maxDist) return false;
        for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length] <= maxDist;
}

function getSynonymsForQuery(normQuery, queryTokens) {
    const groupIds = new Set();
    if (SEARCH_SYNONYM_MAP.has(normQuery)) {
        SEARCH_SYNONYM_MAP.get(normQuery).forEach(id => groupIds.add(id));
    }
    queryTokens.forEach(tok => {
        if (SEARCH_SYNONYM_MAP.has(tok)) {
            SEARCH_SYNONYM_MAP.get(tok).forEach(id => groupIds.add(id));
        }
    });
    return Array.from(groupIds).flatMap(id => SEARCH_SYNONYM_GROUPS[id]);
}

function prepareSearchQuerySpec(queryRaw) {
    if (queryRaw && typeof queryRaw === 'object' && queryRaw.__isQuerySpec) {
        return queryRaw;
    }
    const nQuery = normalizeSearchText(queryRaw);
    const qTokens = tokenizeSearchQuery(nQuery);
    const phraseSyns = SEARCH_SYNONYM_MAP.has(nQuery)
        ? Array.from(SEARCH_SYNONYM_MAP.get(nQuery)).flatMap(id => SEARCH_SYNONYM_GROUPS[id])
        : null;
    const tokenSynsMap = new Map();
    qTokens.forEach(qt => {
        if (SEARCH_SYNONYM_MAP.has(qt)) {
            tokenSynsMap.set(qt, Array.from(SEARCH_SYNONYM_MAP.get(qt)).flatMap(id => SEARCH_SYNONYM_GROUPS[id]));
        }
    });
    return { __isQuerySpec: true, nQuery, qTokens, phraseSyns, tokenSynsMap };
}

const _routeSearchIndexCache = { routesRef: null, routesLen: -1, lang: '', entries: [] };
const _stopSearchMetaCache = { stopsRef: null, stopsLen: -1, entries: [] };
const _stopPassingCacheState = { routesRef: null, routesLen: -1, stopsRef: null, stopsLen: -1, map: new Map() };
let _searchWarmupTimer = null;

function invalidateSearchCaches() {
    _routeSearchIndexCache.routesRef = null;
    _routeSearchIndexCache.routesLen = -1;
    _stopSearchMetaCache.stopsRef = null;
    _stopSearchMetaCache.stopsLen = -1;
    _stopPassingCacheState.map.clear();
    _stopPassingCacheState.routesRef = null;
    _stopPassingCacheState.stopsRef = null;
    if (_searchWarmupTimer) {
        clearTimeout(_searchWarmupTimer);
        _searchWarmupTimer = null;
    }
}

function buildPrecomputedSearchEntry(titleText, extraText) {
    const nTitle = normalizeSearchText(titleText);
    const nExtra = normalizeSearchText(extraText);
    const nCombined = nExtra ? `${nTitle} ${nExtra}` : nTitle;
    return {
        nTitle,
        titleWords: nTitle ? nTitle.split(' ') : [],
        nCombined,
        combinedWords: nCombined ? nCombined.split(' ') : []
    };
}

function computeRouteSearchBBox(coords) {
    if (!Array.isArray(coords) || coords.length === 0) return null;
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (let i = 0; i < coords.length; i++) {
        const c = coords[i];
        if (!c || c.latitude == null || c.longitude == null) continue;
        const lat = Number(c.latitude);
        const lng = Number(c.longitude);
        if (!isFinite(lat) || !isFinite(lng)) continue;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
    }
    if (!isFinite(minLat)) return null;
    // Margen ~165 m en lat / ~180 m en lng para no descartar paradas dentro del umbral de 90 m
    return {
        minLat: minLat - 0.0015,
        maxLat: maxLat + 0.0015,
        minLng: minLng - 0.0018,
        maxLng: maxLng + 0.0018
    };
}

function ensureRouteSearchIndex() {
    const lang = (window.DonRuteroI18n && typeof window.DonRuteroI18n.isEn === 'function' && window.DonRuteroI18n.isEn()) ? 'en' : 'es';
    const routesArr = Array.isArray(allRoutes) ? allRoutes : [];
    if (_routeSearchIndexCache.routesRef === routesArr &&
        _routeSearchIndexCache.routesLen === routesArr.length &&
        _routeSearchIndexCache.lang === lang) {
        return _routeSearchIndexCache.entries;
    }

    const entries = routesArr.map(r => {
        const linkedStopIds = new Set();
        const linkedStopNames = new Set();
        const stopTexts = [];
        if (Array.isArray(r.stopsList)) {
            for (let i = 0; i < r.stopsList.length; i++) {
                const rs = r.stopsList[i];
                const s = rs.stop || rs;
                if (!s) continue;
                if (s.id != null) linkedStopIds.add(Number(s.id));
                const lowerName = String(s.name || '').trim().toLowerCase();
                if (lowerName) linkedStopNames.add(lowerName);
                stopTexts.push(`${s.name || ''} ${s.address || ''} ${s.type || ''}`);
            }
        }
        const localizedDesc = formatLocalizedRouteDescription(r.description || '');
        const baseDesc = `${r.description || ''} ${localizedDesc}`;
        const withStops = buildPrecomputedSearchEntry(r.name, `${baseDesc} ${stopTexts.join(' ')}`);
        const mainOnly = buildPrecomputedSearchEntry(r.name, baseDesc);
        return {
            route: r,
            localizedDesc,
            bbox: computeRouteSearchBBox(r.coordinatesList),
            linkedStopIds,
            linkedStopNames,
            withStops,
            mainOnly
        };
    });

    _routeSearchIndexCache.routesRef = routesArr;
    _routeSearchIndexCache.routesLen = routesArr.length;
    _routeSearchIndexCache.lang = lang;
    _routeSearchIndexCache.entries = entries;
    return entries;
}

function ensureStopSearchMeta() {
    const stopsArr = (typeof allPhysicalStopsList !== 'undefined' && Array.isArray(allPhysicalStopsList)) ? allPhysicalStopsList : [];
    if (_stopSearchMetaCache.stopsRef === stopsArr &&
        _stopSearchMetaCache.stopsLen === stopsArr.length) {
        return _stopSearchMetaCache.entries;
    }

    const entries = stopsArr.map(stop => {
        const config = (typeof getStopIconConfig === 'function')
            ? getStopIconConfig(stop.name, stop.type)
            : { iconKey: 'parada', iconUrl: 'assets/icons/pin_parada.svg', bgColor: '#475569', category: 'Destino' };
        const baseEntry = buildPrecomputedSearchEntry(
            stop.name,
            `${stop.address || ''} ${stop.type || ''} ${config.category || ''}`
        );
        return {
            stop,
            config,
            baseEntry,
            withRoutesEntry: null,
            routesSig: ''
        };
    });

    _stopSearchMetaCache.stopsRef = stopsArr;
    _stopSearchMetaCache.stopsLen = stopsArr.length;
    _stopSearchMetaCache.entries = entries;
    return entries;
}

function ensureStopPassingCacheFresh() {
    const routesArr = Array.isArray(allRoutes) ? allRoutes : [];
    const stopsArr = (typeof allPhysicalStopsList !== 'undefined' && Array.isArray(allPhysicalStopsList)) ? allPhysicalStopsList : [];
    if (_stopPassingCacheState.routesRef !== routesArr ||
        _stopPassingCacheState.routesLen !== routesArr.length ||
        _stopPassingCacheState.stopsRef !== stopsArr ||
        _stopPassingCacheState.stopsLen !== stopsArr.length) {
        _stopPassingCacheState.map.clear();
        _stopPassingCacheState.routesRef = routesArr;
        _stopPassingCacheState.routesLen = routesArr.length;
        _stopPassingCacheState.stopsRef = stopsArr;
        _stopPassingCacheState.stopsLen = stopsArr.length;
    }
}

function scheduleSearchIndexWarmup() {
    if (_searchWarmupTimer) clearTimeout(_searchWarmupTimer);
    _searchWarmupTimer = setTimeout(() => {
        _searchWarmupTimer = null;
        if (!Array.isArray(allRoutes) || allRoutes.length === 0) return;
        ensureRouteSearchIndex();
        const stopMetaList = ensureStopSearchMeta();
        if (stopMetaList.length === 0) return;

        let idx = 0;
        const CHUNK_SIZE = 70;
        function processChunk() {
            const end = Math.min(idx + CHUNK_SIZE, stopMetaList.length);
            for (; idx < end; idx++) {
                getRoutesPassingStop(stopMetaList[idx].stop, 12);
            }
            if (idx < stopMetaList.length) {
                _searchWarmupTimer = setTimeout(processChunk, 16);
            } else {
                _searchWarmupTimer = null;
            }
        }
        processChunk();
    }, 550);
}

function scoreTextMatch(queryRaw, titleText, extraText = '', precomputed = null) {
    const spec = prepareSearchQuerySpec(queryRaw);
    const nQuery = spec.nQuery;
    if (!nQuery) return 1;

    const target = precomputed || buildPrecomputedSearchEntry(titleText, extraText);
    const nTitle = target.nTitle;
    const nCombined = target.nCombined;

    let score = 0;
    if (nTitle === nQuery) score += 160;
    else if (nTitle.startsWith(nQuery)) score += 120;
    else if (nTitle.includes(nQuery)) score += 90;
    else if (nCombined.includes(nQuery)) score += 55;

    const qTokens = spec.qTokens;
    if (qTokens.length === 0) return score;

    const titleWords = target.titleWords;
    const combinedWords = target.combinedWords;

    let tokenScoreSum = 0;
    for (const qt of qTokens) {
        let bestTok = 0;
        if (titleWords.some(w => w === qt)) {
            bestTok = 42;
        } else if (titleWords.some(w => w.startsWith(qt))) {
            bestTok = 34;
        } else if (nTitle.includes(qt)) {
            bestTok = 26;
        } else if (combinedWords.some(w => w === qt || w.startsWith(qt))) {
            bestTok = 18;
        } else if (nCombined.includes(qt)) {
            bestTok = 14;
        } else if (qt.length >= 4) {
            const maxEdit = qt.length >= 7 ? 2 : 1;
            if (titleWords.some(w => w.length >= 3 && levenshteinWithin(qt, w, maxEdit))) {
                bestTok = 16;
            } else if (combinedWords.some(w => w.length >= 4 && levenshteinWithin(qt, w, 1))) {
                bestTok = 10;
            }
        }

        if (bestTok === 0) {
            const syns = spec.tokenSynsMap.get(qt) || [];
            if (syns.some(s => nTitle.includes(s))) bestTok = 15;
            else if (syns.some(s => nCombined.includes(s))) bestTok = 11;
        }

        if (bestTok === 0) {
            if (spec.phraseSyns && spec.phraseSyns.some(s => nCombined.includes(s))) {
                return score + 38;
            }
            return 0;
        }
        tokenScoreSum += bestTok;
    }

    return score + tokenScoreSum;
}

// ----------------------------------------------------------
// BUSCADOR PREDICTIVO Y AUTOCOMPLETADO DE COLONIAS Y DESTINOS
// ----------------------------------------------------------
// Registro seguro de callbacks para sugerencias (evita inyección o rotura por comillas en onclick)
const _suggestionActions = new Map();
let _suggestionSeq = 0;

function registerSuggestionAction(handler) {
    if (_suggestionActions.size > 400) _suggestionActions.clear();
    const id = ++_suggestionSeq;
    _suggestionActions.set(id, handler);
    return id;
}

window.triggerSuggestionAction = function (id) {
    const fn = _suggestionActions.get(Number(id));
    if (typeof fn === 'function') fn();
};

function safeUserColor(color, fallback = '#475569') {
    const val = String(color || '').trim();
    return /^#[0-9a-fA-F]{3,8}$/.test(val) ? val : fallback;
}

function inferOsmStopType(osmClass, osmType) {
    const cls = (osmClass || '').toLowerCase();
    const t = (osmType || '').toLowerCase();
    if (cls === 'amenity') {
        if (t === 'hospital' || t === 'clinic' || t === 'doctors') return 'hospital';
        if (t === 'pharmacy') return 'farmacia';
        if (t === 'school' || t === 'university' || t === 'college' || t === 'kindergarten') return 'escuela';
        if (t === 'restaurant' || t === 'cafe' || t === 'fast_food' || t === 'bar' || t === 'ice_cream') return 'restaurante';
        if (t === 'bank' || t === 'atm') return 'banco';
        if (t === 'fuel') return 'gasolinera';
        if (t === 'bus_station' || t === 'ferry_terminal') return 'transporte';
        if (t === 'place_of_worship') return 'iglesia';
        if (t === 'townhall' || t === 'police' || t === 'courthouse' || t === 'library' || t === 'post_office') return 'gobierno';
        return 'comercio';
    }
    if (cls === 'healthcare') return 'hospital';
    if (cls === 'shop') {
        if (t === 'car_repair' || t === 'car_parts' || t === 'hardware') return 'refaccionaria';
        if (t === 'chemist' || t === 'pharmacy') return 'farmacia';
        return 'comercio';
    }
    if (cls === 'tourism') {
        if (t === 'hotel' || t === 'hostel' || t === 'resort' || t === 'motel' || t === 'guest_house') return 'hotel';
        return 'turistico';
    }
    if (cls === 'leisure') {
        if (t === 'park' || t === 'garden' || t === 'playground') return 'parque';
        if (t === 'fitness_centre' || t === 'sports_centre' || t === 'stadium' || t === 'pitch') return 'deportivo';
        if (t === 'beach_resort') return 'hotel';
        return 'turistico';
    }
    if (cls === 'natural' && (t === 'beach' || t === 'coastline')) return 'hotel';
    if (cls === 'place' || t === 'residential' || t === 'suburb' || t === 'neighbourhood' || t === 'quarter') return 'colonia';
    if (cls === 'highway') return 'calle';
    if (cls === 'building' && (t === 'church' || t === 'cathedral')) return 'iglesia';
    return 'lugar';
}

const MAZATLAN_OSM_VIEWBOX = '-106.54,23.38,-106.28,23.13';
const OSM_QUERY_REWRITES = [
    [/^(?:col|colonia|fracc|fraccionamiento)\.?\s+/i, ''],
    [/^(?:av|ave|avda|calz|blvd)\.?\s+/i, 'Avenida '],
    [/\blibramiento\s*(?:iii|3)\b/i, 'Avenida Oscar Perez Escobosa'],
    [/\blibramiento\s*(?:ii|2)\b/i, 'Avenida Munich'],
    [/\bmexico\s*15\b/i, 'Carretera Internacional'],
    [/\bmalecon\b/i, 'Avenida del Mar'],
    [/\bcamaron\s*sabalo\b/i, 'Avenida Camaron Sabalo'],
    [/\bcolosio\b/i, 'Luis Donaldo Colosio'],
    [/\bejer(?:cito)?\s*mex(?:icano)?\b/i, 'Avenida Ejercito Mexicano']
];

function expandOsmQuery(rawQuery) {
    if (window.DonRuteroOsmSearch && typeof window.DonRuteroOsmSearch.expandOsmQuery === 'function') {
        return window.DonRuteroOsmSearch.expandOsmQuery(rawQuery);
    }
    let q = String(rawQuery || '').trim();
    for (const [pattern, replacement] of OSM_QUERY_REWRITES) {
        if (pattern.test(q)) {
            q = q.replace(pattern, replacement).trim();
        }
    }
    return q || String(rawQuery || '').trim();
}

function formatOsmSubtitle(item) {
    if (window.DonRuteroOsmSearch && typeof window.DonRuteroOsmSearch.formatOsmSubtitle === 'function') {
        return window.DonRuteroOsmSearch.formatOsmSubtitle(item);
    }
    const addr = item && item.address ? item.address : {};
    const zone = addr.neighbourhood || addr.suburb || addr.quarter || addr.residential || '';
    const road = addr.road || '';
    const titleFirst = (item.display_name || '').split(',')[0].trim();
    const parts = [];
    if (road && normalizeSearchText(road) !== normalizeSearchText(titleFirst)) parts.push(road);
    if (zone && normalizeSearchText(zone) !== normalizeSearchText(titleFirst)) parts.push(zone);
    if (parts.length > 0) return `${parts.join(' · ')} · Mazatlán`;
    const cleanFull = (item.display_name || '').replace(/,\s*Sinaloa.*$/i, '').trim();
    return cleanFull || 'Mazatlán, Sinaloa';
}

function attachDebouncedInputListener(inputEl, { onImmediate, onEmpty, onDebounced, delayMs = 90 }) {
    if (!inputEl) return;
    let timer = null;
    inputEl.addEventListener('input', (e) => {
        const val = e.target.value;
        if (typeof onImmediate === 'function') onImmediate(val, e);
        if (timer) clearTimeout(timer);
        if (!val.trim()) {
            if (typeof onEmpty === 'function') onEmpty();
            return;
        }
        timer = setTimeout(() => {
            timer = null;
            if ((inputEl.value || '') !== val) return;
            onDebounced(val);
        }, delayMs);
    });
}

const _osmTimers = new Map();
const _osmRequests = new Map();
const _osmRawPlacesCache = new Map();

function getMinAnyRouteDistMeters(lat, lng) {
    if (!Array.isArray(allRoutes) || allRoutes.length === 0) return Infinity;
    let best = Infinity;
    for (let i = 0; i < allRoutes.length; i++) {
        const d = getMinDistanceToRouteMeters(allRoutes[i], lat, lng);
        if (d < best) {
            best = d;
            if (best <= 120) break;
        }
    }
    return best;
}

function renderOsmSuggestionsFromData(data, query, dropdownId, type, options = {}) {
    const isFinal = options.isFinal !== false;
    const dropdown = document.getElementById(dropdownId);
    if (!dropdown || dropdown.style.display === 'none') return;
    if (dropdown.dataset.lastQuery && dropdown.dataset.lastQuery !== query) return;

    const osmHelper = window.DonRuteroOsmSearch;
    const rankedList = osmHelper && typeof osmHelper.rankAndDeduplicateOsmResults === 'function'
        ? osmHelper.rankAndDeduplicateOsmResults(data, query, {
            limit: 6,
            physicalStops: Array.isArray(allPhysicalStopsList) ? allPhysicalStopsList : [],
            getMinRouteDistMeters: getMinAnyRouteDistMeters
        })
        : (Array.isArray(data) ? data : []).slice(0, 6);

    const newSig = `${query}|` + rankedList.map(it => `${it.place_id || it.name || ''}:${it.lat}:${it.lon}`).join(',');
    if (dropdown.dataset.osmSig === newSig && (rankedList.length > 0 || !isFinal)) {
        return;
    }

    let html = '';

    rankedList.forEach(item => {
        const fullName = item.display_name || '';
        const shortName = fullName.split(',')[0].trim();
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        if (isNaN(lat) || isNaN(lng)) return;

        // Filtro extra por área urbana de Mazatlán
        if (lat < 23.13 || lat > 23.38 || lng < -106.54 || lng > -106.28) return;

        const title = (item.name && item.name.trim())
            ? item.name.trim()
            : (isNaN(shortName) ? shortName : (fullName.split(',')[1]?.trim() || shortName));
        if (!normalizeSearchText(title)) return;

        const inferredType = inferOsmStopType(item.class || item.category, item.type);
        const config = (typeof getStopIconConfig === 'function')
            ? getStopIconConfig(title, inferredType)
            : { iconKey: 'parada', bgColor: '#2563eb', category: 'OpenStreetMap' };
        const color = safeUserColor(config.bgColor, '#2563eb');
        const badgeText = osmHelper && typeof osmHelper.getOsmKindBadge === 'function'
            ? osmHelper.getOsmKindBadge(item, config.category)
            : (config.category && config.category !== 'Parada Oficial del Sistema'
                ? `${config.category} · OSM`
                : 'OpenStreetMap');
        const iconMarkup = (typeof renderStopCategorySvg === 'function')
            ? renderStopCategorySvg(config.iconKey, 15)
            : `<img src="assets/icons/ui_ubicacion.svg" alt="" style="filter: brightness(0) invert(1); width: 14px; height: 14px;">`;
        const subtitle = formatOsmSubtitle(item);

        const pointObj = { name: title, lat: lat, lng: lng };
        const actionId = registerSuggestionAction(() => {
            const encoded = encodeURIComponent(JSON.stringify(pointObj));
            if (type === 'main') selectColoniaSuggestion(encoded);
            else selectTripPoint(encoded, type);
        });

        html += `
            <div class="search-suggestion-item" data-osm-suggestion="true" onclick="triggerSuggestionAction(${actionId})">
                <div class="suggestion-icon" style="background: ${color};">
                    ${iconMarkup}
                </div>
                <div class="suggestion-content">
                    <div class="suggestion-title">${escapeUserHtml(title)}</div>
                    <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                        <span class="suggestion-badge" style="background: ${color}15; color: ${color};">${escapeUserHtml(badgeText)}</span>
                        <span class="suggestion-subtitle" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; display: block;">${escapeUserHtml(subtitle)}</span>
                    </div>
                </div>
            </div>
        `;
    });

    const placeholder = dropdown.querySelector('[data-empty-placeholder="true"]');
    if (html !== '') {
        dropdown.dataset.osmSig = newSig;
        if (placeholder) placeholder.remove();
        dropdown.querySelectorAll('.search-suggestion-item[data-osm-suggestion="true"]').forEach(el => el.remove());
        dropdown.insertAdjacentHTML('beforeend', html);
    } else if (isFinal && placeholder) {
        if (type === 'main') {
            dropdown.style.display = 'none';
            dropdown.innerHTML = '';
        } else {
            placeholder.innerHTML = `No se encontraron colonias, calles ni destinos en Mazatlán para "<b>${escapeUserHtml(query)}</b>"`;
        }
    }
}

async function fetchOSMPlaces(query, dropdownId, type) {
    if (query.length < 3) return;
    const osmHelper = window.DonRuteroOsmSearch;
    const expanded = expandOsmQuery(query);
    const cacheKey = normalizeSearchText(expanded);

    const prev = _osmRequests.get(dropdownId);
    if (prev && prev.controller) {
        try { prev.controller.abort(); } catch (_) {}
    }

    if (!(osmHelper && typeof osmHelper.fetchRawMazatlanPlaces === 'function') && cacheKey && _osmRawPlacesCache.has(cacheKey)) {
        renderOsmSuggestionsFromData(_osmRawPlacesCache.get(cacheKey), query, dropdownId, type, { isFinal: true });
        return;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const seq = (prev ? prev.seq : 0) + 1;
    _osmRequests.set(dropdownId, { seq, controller });
    const timeoutId = controller ? setTimeout(() => {
        try { controller.abort('timeout'); } catch (_) {}
    }, 5500) : null;

    try {
        if (osmHelper && typeof osmHelper.fetchRawMazatlanPlaces === 'function') {
            await osmHelper.fetchRawMazatlanPlaces(
                query,
                controller ? controller.signal : undefined,
                (partialData, isFinal) => {
                    const currentReq = _osmRequests.get(dropdownId);
                    if (currentReq && currentReq.seq !== seq) return;
                    renderOsmSuggestionsFromData(partialData, query, dropdownId, type, { isFinal });
                }
            );
            if (timeoutId) clearTimeout(timeoutId);
        } else {
            const params = new URLSearchParams({
                q: `${expanded}, Mazatlán, Sinaloa, México`,
                format: 'jsonv2',
                limit: '7',
                addressdetails: '1',
                viewbox: MAZATLAN_OSM_VIEWBOX,
                bounded: '1',
                countrycodes: 'mx',
                'accept-language': 'es'
            });
            const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
            const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
            if (timeoutId) clearTimeout(timeoutId);
            const data = await response.json();
            if (cacheKey && Array.isArray(data)) {
                if (_osmRawPlacesCache.size >= 60) {
                    const oldestKey = _osmRawPlacesCache.keys().next().value;
                    _osmRawPlacesCache.delete(oldestKey);
                }
                _osmRawPlacesCache.set(cacheKey, data);
            }
            const currentReq = _osmRequests.get(dropdownId);
            if (currentReq && currentReq.seq !== seq) return;
            renderOsmSuggestionsFromData(data, query, dropdownId, type, { isFinal: true });
        }
    } catch (e) {
        if (timeoutId) clearTimeout(timeoutId);
        const aborted = e && e.name === 'AbortError';
        if (aborted && controller && controller.signal && controller.signal.reason !== 'timeout') return;
        if (!aborted) console.error("OSM Geocoding Error:", e);
        const dropdown = document.getElementById(dropdownId);
        const placeholder = dropdown ? dropdown.querySelector('[data-empty-placeholder="true"]') : null;
        if (placeholder) {
            if (type === 'main' && dropdown) {
                dropdown.style.display = 'none';
                dropdown.innerHTML = '';
            } else {
                placeholder.innerHTML = `Sin resultados locales para "<b>${escapeUserHtml(query)}</b>"`;
            }
        }
    }
}

function scheduleOsmPlaceLookup(query, dropdownId, type) {
    if (query.length < 3) return;
    const prevTimer = _osmTimers.get(dropdownId);
    if (prevTimer) clearTimeout(prevTimer);

    const dropdown = document.getElementById(dropdownId);
    if (dropdown) delete dropdown.dataset.osmSig;

    const osmHelper = window.DonRuteroOsmSearch;
    const cacheKey = normalizeSearchText(expandOsmQuery(query));
    const isCached = (osmHelper && typeof osmHelper.hasCachedQuery === 'function' && osmHelper.hasCachedQuery(query))
        || (cacheKey && _osmRawPlacesCache.has(cacheKey));

    if (isCached) {
        fetchOSMPlaces(query, dropdownId, type);
        return;
    }

    if (osmHelper && typeof osmHelper.getInstantCuratedCandidates === 'function') {
        const instant = osmHelper.getInstantCuratedCandidates(query);
        if (instant.length > 0) {
            renderOsmSuggestionsFromData(instant, query, dropdownId, type, { isFinal: false });
        }
    }

    const timer = setTimeout(() => {
        _osmTimers.delete(dropdownId);
        fetchOSMPlaces(query, dropdownId, type);
    }, 200);
    _osmTimers.set(dropdownId, timer);
}
function getRoutesPassingStop(stop, limit = 8) {
    if (!stop || !Array.isArray(allRoutes)) return [];
    ensureStopPassingCacheFresh();

    const normalizedStopName = String(stop.name || '').trim().toLowerCase();
    const hasCoords = stop.latitude != null && stop.longitude != null;
    const sLat = hasCoords ? Number(stop.latitude) : NaN;
    const sLng = hasCoords ? Number(stop.longitude) : NaN;
    const validCoords = hasCoords && Number.isFinite(sLat) && Number.isFinite(sLng);
    const stopIdNum = stop.id != null ? Number(stop.id) : null;
    const cacheKey = `${stopIdNum != null && Number.isFinite(stopIdNum) ? stopIdNum : 'x'}|${normalizedStopName}|${validCoords ? sLat.toFixed(5) : ''}|${validCoords ? sLng.toFixed(5) : ''}`;

    const cached = _stopPassingCacheState.map.get(cacheKey);
    if (cached) {
        return cached.slice(0, limit);
    }

    const routeEntries = ensureRouteSearchIndex();
    const matched = [];
    const seenIds = new Set();

    for (let i = 0; i < routeEntries.length; i++) {
        const entry = routeEntries[i];
        const r = entry.route;
        if (!r || r.id == null) continue;
        const rId = Number(r.id);
        if (seenIds.has(rId)) continue;

        const linked =
            (stopIdNum != null && Number.isFinite(stopIdNum) && entry.linkedStopIds.has(stopIdNum)) ||
            (normalizedStopName && entry.linkedStopNames.has(normalizedStopName));

        let nearTrace = false;
        if (!linked && validCoords && Array.isArray(r.coordinatesList) && r.coordinatesList.length > 1) {
            const b = entry.bbox;
            if (!b || (sLat >= b.minLat && sLat <= b.maxLat && sLng >= b.minLng && sLng <= b.maxLng)) {
                nearTrace = getMinDistanceToRouteMeters(r, sLat, sLng) <= 90;
            }
        }
        if (linked || nearTrace) {
            seenIds.add(rId);
            matched.push({
                id: rId,
                name: String(r.name || '').trim(),
                color: safeUserColor(r.color, '#E63E21'),
                priority: linked ? 0 : 1
            });
        }
    }

    matched.sort((a, b) => (a.priority - b.priority) || compareRoutesAlphabetically(a, b));
    _stopPassingCacheState.map.set(cacheKey, matched);
    return matched.slice(0, limit);
}

function getPassingRouteNamesForStop(stop) {
    return getRoutesPassingStop(stop, 12).map(r => r.name);
}

function selectRouteFromStopPopup(routeId) {
    const id = Number(routeId);
    if (!Number.isFinite(id)) return;
    if (mapInstance && typeof mapInstance.closePopup === 'function') mapInstance.closePopup();
    if (typeof currentFilter !== 'undefined' && currentFilter === 'guias') {
        currentFilter = 'all';
        document.querySelectorAll('#filter-pills-list .pill').forEach(p => {
            p.classList.toggle('active', p.dataset.filter === 'all');
        });
    }
    switchSidebarMode('rutas');
    selectRoute(id);
}

function setTripPointFromStop(stopId, role, lat, lng, fallbackName) {
    let stopObj = null;
    if (stopId != null && Array.isArray(allPhysicalStopsList)) {
        stopObj = allPhysicalStopsList.find(s => Number(s.id) === Number(stopId)) || null;
    }
    const point = {
        lat: Number(stopObj ? stopObj.latitude : lat),
        lng: Number(stopObj ? stopObj.longitude : lng),
        name: (stopObj && stopObj.name) ? stopObj.name : (fallbackName || 'Parada seleccionada')
    };
    if (!isFinite(point.lat) || !isFinite(point.lng)) return;

    if (mapInstance && typeof mapInstance.closePopup === 'function') mapInstance.closePopup();
    switchSidebarMode('planificador');

    if (role === 'origin') {
        selectedOrigin = point;
        const oIn = document.getElementById('origin-input');
        if (oIn) oIn.value = point.name;
        const oSug = document.getElementById('origin-suggestions');
        if (oSug) oSug.style.display = 'none';
    } else {
        selectedDestination = point;
        const dIn = document.getElementById('destination-input');
        if (dIn) dIn.value = point.name;
        const dSug = document.getElementById('destination-suggestions');
        if (dSug) dSug.style.display = 'none';
    }

    if (selectedOrigin && selectedDestination) {
        calculateTripRoute({ autoSelectFirst: true });
    } else {
        if (mapInstance) mapInstance.setView([point.lat, point.lng], 15, { animate: true });
        const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
        showToast(role === 'origin'
            ? (isEn ? `Origin set: ${point.name}` : `Origen fijado: ${point.name}`)
            : (isEn ? `Destination set: ${point.name}` : `Destino fijado: ${point.name}`));
    }
}

async function findNearbyRoutesFromGps() {
    const btn = document.getElementById('btn-routes-nearby-gps');
    if (btn && btn.dataset.loading === '1') return;
    const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());

    if (!navigator.geolocation) {
        showToast(isEn ? 'Your browser does not support GPS geolocation.' : 'Tu navegador no soporta ubicación GPS.', 'error');
        return;
    }

    if (btn) {
        btn.dataset.loading = '1';
        btn.style.opacity = '0.55';
    }
    showToast(isEn ? 'Getting your GPS location...' : 'Obteniendo tu ubicación GPS...');

    try {
        const pos = await getReliableCurrentPosition();
        const { latitude, longitude } = pos.coords;

        if (currentFilter === 'guias') {
            currentFilter = 'all';
            document.querySelectorAll('#filter-pills-list .pill').forEach(p => {
                p.classList.toggle('active', p.dataset.filter === 'all');
            });
        }
        currentSearch = '';
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.value = '';
        const clearBtn = document.getElementById('btn-clear-search');
        if (clearBtn) clearBtn.style.display = 'none';

        window.nearbySearchRadiusMeters = 500;
        window.currentSearchLocation = {
            lat: latitude,
            lng: longitude,
            name: isEn ? 'your GPS location' : 'tu ubicación GPS'
        };

        if (mapInstance) {
            if (window._tempColoniaMarker) mapInstance.removeLayer(window._tempColoniaMarker);
            window._tempColoniaMarker = L.marker([latitude, longitude], {
                zIndexOffset: 1120,
                icon: createTeardropPinIcon('#1D3557', 'Tú')
            }).addTo(mapInstance)
              .bindPopup(`<b>${isEn ? 'Your GPS location' : 'Tu ubicación actual'}</b>`);
            drawSearchRadiusCircle(latitude, longitude, 500);
            mapInstance.setView([latitude, longitude], 15, { animate: true });
        }

        updateRouteDisplay();
        if (isMobileViewport()) setMobileSheetState('half');
    } catch (err) {
        const denied = err && err.code === 1;
        showToast(denied
            ? (isEn ? 'Location permission denied. Enable GPS to filter nearby routes.' : 'Permiso de ubicación denegado. Activa el GPS para ver rutas cercanas.')
            : (isEn ? 'Could not get a GPS fix right now.' : 'No se pudo obtener tu ubicación GPS en este momento.'), 'error');
    } finally {
        if (btn) {
            btn.dataset.loading = '0';
            btn.style.opacity = '';
        }
    }
}

window.getRoutesPassingStop = getRoutesPassingStop;
window.selectRouteFromStopPopup = selectRouteFromStopPopup;
window.setTripPointFromStop = setTripPointFromStop;
window.findNearbyRoutesFromGps = findNearbyRoutesFromGps;

function getRankedStopSuggestions(query, limit = 8, options = {}) {
    const includePassingRoutes = options.includePassingRoutes !== false;
    const stopMetas = ensureStopSearchMeta();
    if (stopMetas.length === 0) return [];

    const querySpec = prepareSearchQuerySpec(query);
    if (!querySpec.nQuery) return [];

    const routesVer = `${Array.isArray(allRoutes) ? allRoutes.length : 0}`;
    const results = [];

    for (let i = 0; i < stopMetas.length; i++) {
        const meta = stopMetas[i];
        const stop = meta.stop;
        let passingRoutes = [];
        let precomputed = meta.baseEntry;

        if (includePassingRoutes) {
            passingRoutes = getPassingRouteNamesForStop(stop);
            if (passingRoutes.length > 0) {
                if (!meta.withRoutesEntry || meta.routesSig !== routesVer) {
                    meta.withRoutesEntry = buildPrecomputedSearchEntry(
                        stop.name,
                        `${stop.address || ''} ${stop.type || ''} ${meta.config.category || ''} ${passingRoutes.join(' ')}`
                    );
                    meta.routesSig = routesVer;
                }
                precomputed = meta.withRoutesEntry;
            }
        }

        let score = scoreTextMatch(querySpec, null, null, precomputed);
        if (score > 0) {
            if (passingRoutes.length > 0) score += 6;
            results.push({ stop, config: meta.config, passingRoutes, score });
        }
    }
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
}

function renderSearchSuggestions(q) {
    const dropdown = document.getElementById('search-suggestions');
    if (!dropdown) return;
    
    const query = (q || '').trim();
    if (query.length < 1) {
        dropdown.style.display = 'none';
        return;
    }
    
    let html = '';
    let matchesCount = 0;
    const querySpec = prepareSearchQuerySpec(query);
    const routeEntries = ensureRouteSearchIndex();
    const isEnMode = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    const badgeText = isEnMode ? 'Route' : 'Ruta';
    
    // 1. Buscar y rankear Rutas + Paradas combinadas por relevancia
    const combinedEntries = [];

    routeEntries.forEach(entry => {
        const r = entry.route;
        const s = scoreTextMatch(querySpec, null, null, entry.mainOnly);
        if (s > 0) {
            const safeColor = safeUserColor(r.color, '#E63E21');
            combinedEntries.push({
                score: s + 8,
                sortName: String(r.name || '').trim(),
                html: `
                    <div class="search-suggestion-item" onclick="selectRouteSuggestion(${Number(r.id)})">
                        <div class="suggestion-icon" style="background: ${safeColor};">
                            <img src="assets/icons/ui_camion.svg" alt="">
                        </div>
                        <div class="suggestion-content">
                            <div class="suggestion-title">${escapeUserHtml(r.name)}</div>
                            <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                                <span class="suggestion-badge" style="background: ${safeColor}15; color: ${safeColor};">${badgeText}</span>
                                <span class="suggestion-subtitle">${escapeUserHtml(entry.localizedDesc || 'Ruta de autobús urbano en Mazatlán')}</span>
                            </div>
                        </div>
                    </div>
                `
            });
        }
    });

    const rankedStops = getRankedStopSuggestions(querySpec, 8, { includePassingRoutes: true });
    rankedStops.forEach(({ stop, config, passingRoutes, score }) => {
        const safeBg = safeUserColor(config.bgColor);
        const subtitleText = passingRoutes.length > 0
            ? `${stop.address || 'Mazatlán'} — Pasa: ${passingRoutes.slice(0, 4).join(', ')}${passingRoutes.length > 4 ? ` (+${passingRoutes.length - 4})` : ''}`
            : `${stop.address || 'Mazatlán, Sinaloa'}`;
        const iconMarkup = (typeof renderStopCategorySvg === 'function')
            ? renderStopCategorySvg(config.iconKey, 16)
            : `<img src="${config.iconUrl}" alt="">`;
        
        const actionId = registerSuggestionAction(() => {
            selectStopSuggestion(encodeURIComponent(JSON.stringify(stop)));
        });
        combinedEntries.push({
            score,
            sortName: String(stop.name || '').trim(),
            html: `
                <div class="search-suggestion-item" onclick="triggerSuggestionAction(${actionId})">
                    <div class="suggestion-icon" style="background: ${safeBg};">
                        ${iconMarkup}
                    </div>
                    <div class="suggestion-content">
                        <div class="suggestion-title">${escapeUserHtml(stop.name)}</div>
                        <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                            <span class="suggestion-badge" style="background: ${safeBg}15; color: ${safeBg};">${escapeUserHtml(config.category || 'Destino')}</span>
                            <span class="suggestion-subtitle">${escapeUserHtml(subtitleText)}</span>
                        </div>
                    </div>
                </div>
            `
        });
    });

    combinedEntries.sort((a, b) => (b.score - a.score) || String(a.sortName || '').localeCompare(String(b.sortName || ''), 'es', { sensitivity: 'base', numeric: true }));
    const topEntries = combinedEntries.slice(0, 10);
    matchesCount = topEntries.length;
    html = topEntries.map(e => e.html).join('');
    
    if (matchesCount === 0) {
        if (query.length < 3) {
            dropdown.innerHTML = '';
            dropdown.style.display = 'none';
            return;
        }
        html = `
            <div data-empty-placeholder="true" style="padding: 10px 12px; text-align: center; color: var(--text-muted); font-size: 0.8rem;">
                Buscando en el mapa lugares para "<b>${escapeUserHtml(q)}</b>"...
            </div>
        `;
    }
    
    dropdown.dataset.lastQuery = query;
    dropdown.innerHTML = html;
    dropdown.style.display = 'block';

    // Disparar búsqueda asíncrona a OpenStreetMap (con caché instantánea o debounce)
    scheduleOsmPlaceLookup(query, 'search-suggestions', 'main');
}

function selectRouteSuggestion(routeId) {
    const dropdown = document.getElementById('search-suggestions');
    if (dropdown) dropdown.style.display = 'none';
    
    const route = allRoutes.find(r => r.id === routeId);
    if (route) {
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.value = route.name;
        updateClearSearchBtn();
        filterRoutes(route.name);
        
        const card = document.querySelector(`.route-card[data-id="${routeId}"]`);
        if (card) card.click();
        else {
            drawRoutePolyline(routeId, route.color);
            showDetailPanel(route, route.stopsList || []);
        }
    }
}

function notifyProximityResult(placeName, lat, lng) {
    let minDist = Infinity;
    for (const r of allRoutes) {
        const d = getMinDistanceToRouteMeters(r, lat, lng);
        if (d < minDist) minDist = d;
    }
    if (!isFinite(minDist)) return;

    if (minDist > 1500) {
        showToast(`Aviso: ${placeName} está lejos de las rutas (la más cercana pasa a ${formatDistanceInfo(minDist)}).`, 'error');
    } else if (minDist > 800) {
        showToast(`Sin rutas a menos de 800 m de ${placeName}. Mostrando la más cercana (${formatDistanceInfo(minDist)}).`);
    } else {
        showToast(`Mostrando rutas cercanas a ${placeName}.`);
    }
}

function createTeardropPinIcon(fillColor, labelText = '') {
    const svg = `<svg viewBox="0 0 32 42" width="30" height="39" style="display:block;filter:drop-shadow(0 3px 6px rgba(15,23,42,0.32));">
        <path d="M16 1C7.7 1 1 7.7 1 16c0 10.6 15 24.5 15 24.5S31 26.6 31 16C31 7.7 24.3 1 16 1z" fill="${fillColor}" stroke="#ffffff" stroke-width="2.2"/>
        ${labelText
            ? `<text x="16" y="20.5" text-anchor="middle" fill="#ffffff" font-family="Space Grotesk, Inter, sans-serif" font-size="13" font-weight="800">${escapeUserHtml(labelText)}</text>`
            : `<circle cx="16" cy="16" r="5" fill="#ffffff"/>`}
    </svg>`;
    return L.divIcon({
        className: 'custom-teardrop-pin',
        html: svg,
        iconSize: [30, 39],
        iconAnchor: [15, 39],
        popupAnchor: [0, -34],
        tooltipAnchor: [0, -34]
    });
}

function renderSearchedLocationPin(label, lat, lng) {
    if (!mapInstance || typeof L === 'undefined' || lat == null || lng == null) return;
    if (window._tempColoniaMarker) {
        mapInstance.removeLayer(window._tempColoniaMarker);
        window._tempColoniaMarker = null;
    }
    window._tempColoniaMarker = L.marker([lat, lng], {
        zIndexOffset: 1200,
        icon: createTeardropPinIcon('#1D3557', '')
    }).addTo(mapInstance)
      .bindTooltip(escapeUserHtml(label), {
          permanent: true,
          direction: 'top',
          className: 'rutero-map-label',
          offset: [0, -2]
      });
    if (typeof drawSearchRadiusCircle === 'function') {
        drawSearchRadiusCircle(lat, lng, window.nearbySearchRadiusMeters || 800);
    }
}

function selectStopSuggestion(stopJsonStr) {
    const dropdown = document.getElementById('search-suggestions');
    if (dropdown) dropdown.style.display = 'none';
    
    try {
        const stop = JSON.parse(decodeURIComponent(stopJsonStr));
        const searchInput = document.getElementById('search-input');
        
        if (searchInput) searchInput.value = stop.name;
        resetCategoryFilterToAll();
        window.currentSearchLocation = { lat: stop.latitude, lng: stop.longitude, name: stop.name, displayName: stop.name };
        currentSearch = stop.name;
        updateClearSearchBtn();
        updateRouteDisplay();
        notifyProximityResult(stop.name, stop.latitude, stop.longitude);
        renderSearchedLocationPin(stop.name, stop.latitude, stop.longitude);
        if (isMobileViewport()) setMobileSheetState('half');
        
        if (mapInstance && typeof L !== 'undefined') {
            if (typeof setPhysicalStopsVisible === 'function') setPhysicalStopsVisible(true);
            const targetMarker = (typeof allStopsMarkers !== 'undefined') ? allStopsMarkers.find(m => {
                const latlng = m.getLatLng();
                return Math.abs(latlng.lat - stop.latitude) < 0.0001 && Math.abs(latlng.lng - stop.longitude) < 0.0001;
            }) : null;

            if (targetMarker && typeof allStopsClusterGroup !== 'undefined' && allStopsClusterGroup && allStopsClusterGroup._map) {
                allStopsClusterGroup.zoomToShowLayer(targetMarker, () => {
                    mapInstance.flyTo([stop.latitude, stop.longitude], 16, { duration: 0.9 });
                    setTimeout(() => targetMarker.openPopup(), 500);
                });
            } else {
                mapInstance.flyTo([stop.latitude, stop.longitude], 16, { duration: 1.2 });
                if (targetMarker) {
                    setTimeout(() => targetMarker.openPopup(), 1200);
                }
            }
        }
    } catch (e) {
        console.error("Error al seleccionar destino:", e);
    }
}

function selectColoniaSuggestion(colJsonStr) {
    try {
        const col = JSON.parse(decodeURIComponent(colJsonStr));
        const searchInput = document.getElementById('search-input');
        const cpText = col.cp ? ` (C.P. ${col.cp})` : '';
        const displayName = `${col.name}${cpText}`;
        
        if (searchInput) searchInput.value = col.name;
        resetCategoryFilterToAll();
        window.currentSearchLocation = { lat: col.lat, lng: col.lng, name: col.name, displayName };
        currentSearch = col.name;
        updateClearSearchBtn();
        updateRouteDisplay();
        
        const dropdown = document.getElementById('search-suggestions');
        if (dropdown) dropdown.style.display = 'none';
        
        if (mapInstance && typeof L !== 'undefined') {
            mapInstance.flyTo([col.lat, col.lng], 15, { duration: 1.2 });
            renderSearchedLocationPin(displayName, col.lat, col.lng);
            notifyProximityResult(displayName, col.lat, col.lng);
            if (isMobileViewport()) setMobileSheetState('half');
        }
    } catch (e) {
        console.error("Error al seleccionar colonia:", e);
    }
}

// ==========================================================
// PLANIFICADOR DE VIAJES ("¿CÓMO LLEGO?" ORIGEN ➔ DESTINO)
// ==========================================================
let selectedOrigin = null;
let selectedDestination = null;
let tripMaxWalkMeters = 1000;
let tripSortMode = 'recommended';

// Destinos turísticos icónicos de Mazatlán (solo atractivos clave para visitantes)
const TOURIST_SPOTLIGHT_DESTINATIONS = [
    { id: 'acuario', label: 'Gran Acuario', fullName: 'Gran Acuario Mazatlán', lat: 23.228906, lng: -106.427609 },
    { id: 'zona-dorada', label: 'Zona Dorada', fullName: 'Zona Dorada (Av. Camarón Sábalo)', lat: 23.244428, lng: -106.452477 },
    { id: 'malecon', label: 'Malecón / Valentinos', fullName: 'Malecón y Letras de Mazatlán (Valentinos)', lat: 23.238356, lng: -106.445794 },
    { id: 'machado', label: 'Plazuela Machado', fullName: 'Plazuela Machado (Centro Histórico)', lat: 23.198354, lng: -106.423209 },
    { id: 'faro', label: 'Faro / Mirador', fullName: 'Faro de Mazatlán (Cerro del Crestón)', lat: 23.181188, lng: -106.425404 },
    { id: 'olas-altas', label: 'Playa Olas Altas', fullName: 'Playa Olas Altas', lat: 23.196363, lng: -106.426693 },
    { id: 'cerritos', label: 'Playa Cerritos', fullName: 'Playa Cerritos', lat: 23.272556, lng: -106.466542 },
    { id: 'brujas', label: 'Playa Brujas', fullName: 'Playa Brujas', lat: 23.302280, lng: -106.489240 },
    { id: 'pino-suarez', label: 'Mercado Pino Suárez', fullName: 'Mercado Pino Suárez', lat: 23.202240, lng: -106.421078 },
    { id: 'isla-piedra', label: 'Isla de la Piedra', fullName: 'Embarcadero Isla de la Piedra', lat: 23.205267, lng: -106.410597 },
    { id: 'cruceros', label: 'Terminal Cruceros', fullName: 'Terminal de Cruceros Mazatlán', lat: 23.194836, lng: -106.414468 },
    { id: 'munba', label: 'Observatorio / MUNBA', fullName: 'Observatorio 1873 y Museo de la Ballena', lat: 23.189687, lng: -106.425063 },
    { id: 'playa-norte', label: 'Playa Norte', fullName: 'Playa Norte (Monumento al Pescador)', lat: 23.211570, lng: -106.421550 }
];

function updateActiveTouristChip(activeId) {
    const container = document.getElementById('tourist-quick-chips');
    if (!container) return;
    container.querySelectorAll('.tourist-chip').forEach((btn) => {
        const isActive = activeId && btn.dataset.spotId === activeId;
        btn.classList.toggle('active', Boolean(isActive));
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
}

function renderTouristQuickChips() {
    const container = document.getElementById('tourist-quick-chips');
    if (!container) return;
    container.innerHTML = TOURIST_SPOTLIGHT_DESTINATIONS.map((spot) => `
        <button type="button"
                class="tourist-chip"
                data-spot-id="${spot.id}"
                aria-pressed="false"
                title="Fijar ${spot.fullName} como destino"
                onclick="selectTouristDestination('${spot.id}')">${spot.label}</button>
    `).join('');
}

function selectTouristDestination(spotId) {
    const spot = TOURIST_SPOTLIGHT_DESTINATIONS.find((s) => s.id === spotId);
    if (!spot) return;

    cancelTripMapPickMode();
    selectedDestination = { name: spot.fullName, lat: spot.lat, lng: spot.lng };

    const destInput = document.getElementById('destination-input');
    const destSug = document.getElementById('destination-suggestions');
    if (destInput) destInput.value = spot.fullName;
    if (destSug) destSug.style.display = 'none';

    updateActiveTouristChip(spot.id);

    if (mapInstance && typeof L !== 'undefined') {
        if (window._tripDestMarker) mapInstance.removeLayer(window._tripDestMarker);
        window._tripDestMarker = L.marker([spot.lat, spot.lng], {
            zIndexOffset: 1100,
            icon: createTeardropPinIcon('#E63E21', 'B')
        })
            .addTo(mapInstance)
            .bindPopup(`<b style="font-family:Inter,sans-serif;">Destino: ${escapeUserHtml(spot.fullName)}</b>`);
    }

    if (selectedOrigin) {
        calculateTripRoute();
        return;
    }

    if (mapInstance) {
        mapInstance.flyTo([spot.lat, spot.lng], 15, { duration: 0.9 });
    }
    if (isMobileViewport() && mobileSheetState === 'peek') {
        setMobileSheetState('half');
    }
    const origInput = document.getElementById('origin-input');
    if (origInput && !isMobileViewport()) origInput.focus();
    showToast(`Destino fijado: ${spot.label}. Ahora indica tu Origen`);
}

function clearTripMapMarkers({ clearLocationMarker = false } = {}) {
    if (!mapInstance) return;
    if (window._tripOrigMarker) { mapInstance.removeLayer(window._tripOrigMarker); window._tripOrigMarker = null; }
    if (window._tripDestMarker) { mapInstance.removeLayer(window._tripDestMarker); window._tripDestMarker = null; }
    if (clearLocationMarker && window._userLocationMarker) {
        mapInstance.removeLayer(window._userLocationMarker);
        window._userLocationMarker = null;
    }
}

function clearTripPlanner({ silent = false, clearLocationMarker = true } = {}) {
    cancelTripMapPickMode();
    selectedOrigin = null;
    selectedDestination = null;
    window._tripComputedOptions = [];
    window._tripRawCandidates = [];
    window._tripMeta = null;

    const origInput = document.getElementById('origin-input');
    const destInput = document.getElementById('destination-input');
    const origSug = document.getElementById('origin-suggestions');
    const destSug = document.getElementById('destination-suggestions');
    const resultsContainer = document.getElementById('trip-results-container');
    const sortTabs = document.getElementById('trip-sort-tabs');

    if (origInput) origInput.value = '';
    if (destInput) destInput.value = '';
    if (origSug) origSug.style.display = 'none';
    if (destSug) destSug.style.display = 'none';
    if (resultsContainer) resultsContainer.innerHTML = '';
    if (sortTabs) sortTabs.style.display = 'none';

    clearTripMapMarkers({ clearLocationMarker });
    clearMapDrawings();
    updateActiveTouristChip(null);
    if (typeof stopOnboardTrip === 'function') stopOnboardTrip({ silent: true });

    if (!silent) {
        showToast('Búsqueda de viaje limpiada');
    }
}

function refreshTripEndpointPins() {
    if (!mapInstance || typeof L === 'undefined') return;
    clearTripMapMarkers({ clearLocationMarker: true });
    if (selectedOrigin && selectedOrigin.lat != null && selectedOrigin.lng != null) {
        window._tripOrigMarker = L.marker([selectedOrigin.lat, selectedOrigin.lng], {
            zIndexOffset: 1100,
            icon: createTeardropPinIcon('#10B981', 'A')
        })
            .addTo(mapInstance)
            .bindPopup(`<b>Origen</b><br>${escapeUserHtml(selectedOrigin.name || '')}`);
    }
    if (selectedDestination && selectedDestination.lat != null && selectedDestination.lng != null) {
        window._tripDestMarker = L.marker([selectedDestination.lat, selectedDestination.lng], {
            zIndexOffset: 1100,
            icon: createTeardropPinIcon('#E63E21', 'B')
        })
            .addTo(mapInstance)
            .bindPopup(`<b>Destino</b><br>${escapeUserHtml(selectedDestination.name || '')}`);
    }
}

function swapTripOriginDestination() {
    cancelTripMapPickMode();
    if (typeof stopOnboardTrip === 'function') stopOnboardTrip({ silent: true });
    const origInput = document.getElementById('origin-input');
    const destInput = document.getElementById('destination-input');

    const prevOrig = selectedOrigin;
    const prevDest = selectedDestination;
    selectedOrigin = prevDest;
    selectedDestination = prevOrig;

    if (origInput && destInput) {
        const tmpVal = origInput.value;
        origInput.value = destInput.value;
        destInput.value = tmpVal;
    }

    const origSug = document.getElementById('origin-suggestions');
    const destSug = document.getElementById('destination-suggestions');
    if (origSug) origSug.style.display = 'none';
    if (destSug) destSug.style.display = 'none';
    updateActiveTouristChip(null);
    clearMapDrawings();
    refreshTripEndpointPins();

    if (selectedOrigin && selectedDestination) {
        calculateTripRoute();
    } else {
        showToast('Origen y destino invertidos');
    }
}

function switchSidebarMode(mode) {
    const tabRutas = document.getElementById('tab-rutas');
    const tabPlan = document.getElementById('tab-planificador');
    const secRutas = document.getElementById('main-list-section');
    const secPlan = document.getElementById('trip-planner-section');
    const detailPanel = document.getElementById('detail-panel');
    
    if (mode === 'rutas') {
        if (typeof confirmStoppingActiveOnboardTrip === 'function' && !confirmStoppingActiveOnboardTrip('explorar otras rutas')) {
            return;
        }
        cancelTripMapPickMode();
        if (typeof stopOnboardTrip === 'function') stopOnboardTrip({ silent: true });
        if (tabRutas) tabRutas.classList.add('active');
        if (tabPlan) tabPlan.classList.remove('active');
        if (secRutas) secRutas.style.display = 'flex';
        if (secPlan) secPlan.style.display = 'none';

        // Al volver a Ver Rutas sin un detalle abierto, limpiar búsqueda, trazado y pines del planificador previo
        if (!detailPanel || !detailPanel.classList.contains('visible')) {
            clearTripPlanner({ silent: true, clearLocationMarker: false });
            resetSidebarScrollTop(0);
        }
    } else {
        if (compareModeActive) toggleCompareMode(false);
        if (tabPlan) tabPlan.classList.add('active');
        if (tabRutas) tabRutas.classList.remove('active');
        if (secPlan) secPlan.style.display = 'flex';
        if (secRutas) secRutas.style.display = 'none';
        if (detailPanel) detailPanel.classList.remove('visible');
        resetSidebarScrollTop(0);
        if (isMobileViewport() && mobileSheetState === 'peek') {
            setMobileSheetState('half');
        }
    }
}

let tripMapPickMode = null; // 'origin' | 'destination' | null

function cancelTripMapPickMode() {
    tripMapPickMode = null;
    if (mapInstance && mapInstance.getContainer()) {
        mapInstance.getContainer().style.cursor = '';
    }
    const origPickBtn = document.getElementById('btn-pick-origin-map');
    const destPickBtn = document.getElementById('btn-pick-dest-map');
    if (origPickBtn) origPickBtn.textContent = 'Elegir en mapa';
    if (destPickBtn) destPickBtn.textContent = 'Elegir en mapa';
    const origInput = document.getElementById('origin-input');
    const destInput = document.getElementById('destination-input');
    if (origInput) origInput.placeholder = 'Col. Juárez, 82180, UAS...';
    if (destInput) destInput.placeholder = 'Gran Acuario, Cerritos, 82110...';
}

function enableTripMapPickMode(mode, { silent = false } = {}) {
    if (tripMapPickMode === mode) {
        cancelTripMapPickMode();
        return;
    }
    cancelTripMapPickMode();
    tripMapPickMode = mode;
    if (mapInstance && mapInstance.getContainer()) {
        mapInstance.getContainer().style.cursor = 'crosshair';
    }
    const activeBtn = document.getElementById(mode === 'origin' ? 'btn-pick-origin-map' : 'btn-pick-dest-map');
    if (activeBtn) activeBtn.textContent = 'Cancelar clic en mapa';
    const targetInput = document.getElementById(mode === 'origin' ? 'origin-input' : 'destination-input');
    if (targetInput) {
        targetInput.placeholder = `Haz clic en el mapa para fijar ${mode === 'origin' ? 'Origen' : 'Destino'}...`;
    }
    if (isMobileViewport()) {
        setMobileSheetState('peek');
    }
    if (!silent) {
        const label = mode === 'origin' ? 'Origen' : 'Destino';
        showToast(`Haz clic en el mapa para fijar tu ${label}`);
    }
}

function setTripWalkRadius(meters) {
    const parsed = Number(meters);
    tripMaxWalkMeters = (parsed === 300 || parsed === 500 || parsed === 1000) ? parsed : 1000;
    document.querySelectorAll('.trip-radius-pill').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.walkRadius) === tripMaxWalkMeters);
    });
    if (selectedOrigin && selectedDestination) {
        calculateTripRoute();
    }
}

function widenTripWalkAndRetry() {
    setTripWalkRadius(1000);
}

function setTripSortMode(mode) {
    const wasExpanded = Boolean(document.querySelector('#trip-results-container .trip-card.active'));
    tripSortMode = (mode === 'walk' || mode === 'fastest') ? mode : 'recommended';
    document.querySelectorAll('.trip-sort-tab').forEach((tab) => {
        const isActive = tab.dataset.sortMode === tripSortMode;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    if (Array.isArray(window._tripRawCandidates) && window._tripRawCandidates.length > 0) {
        renderCalculatedTripResults({ autoSelectFirst: wasExpanded });
    }
}

function setupTripPlannerListeners() {
    renderTouristQuickChips();
    document.querySelectorAll('.trip-radius-pill').forEach((btn) => {
        btn.classList.toggle('active', Number(btn.dataset.walkRadius) === tripMaxWalkMeters);
        btn.addEventListener('click', () => setTripWalkRadius(btn.dataset.walkRadius));
    });
    document.querySelectorAll('.trip-sort-tab').forEach((tab) => {
        const isActive = tab.dataset.sortMode === tripSortMode;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tab.addEventListener('click', () => setTripSortMode(tab.dataset.sortMode));
    });
    const origInput = document.getElementById('origin-input');
    const destInput = document.getElementById('destination-input');
    const btnMyLocation = document.getElementById('btn-use-mylocation');
    const btnPickOriginMap = document.getElementById('btn-pick-origin-map');
    const btnPickDestMap = document.getElementById('btn-pick-dest-map');
    
    if (origInput) {
        attachDebouncedInputListener(origInput, {
            onImmediate: () => { selectedOrigin = null; },
            onEmpty: () => renderTripSuggestions('', 'origin-suggestions', 'origin'),
            onDebounced: (val) => renderTripSuggestions(val, 'origin-suggestions', 'origin')
        });
        origInput.addEventListener('focus', () => {
            if (isMobileViewport()) setMobileSheetState('full');
            if (origInput.value.trim().length >= 1) renderTripSuggestions(origInput.value, 'origin-suggestions', 'origin');
        });
    }
    if (destInput) {
        attachDebouncedInputListener(destInput, {
            onImmediate: () => {
                selectedDestination = null;
                updateActiveTouristChip(null);
            },
            onEmpty: () => renderTripSuggestions('', 'destination-suggestions', 'destination'),
            onDebounced: (val) => renderTripSuggestions(val, 'destination-suggestions', 'destination')
        });
        destInput.addEventListener('focus', () => {
            if (isMobileViewport()) setMobileSheetState('full');
            if (destInput.value.trim().length >= 1) renderTripSuggestions(destInput.value, 'destination-suggestions', 'destination');
        });
    }
    if (btnPickOriginMap) {
        btnPickOriginMap.addEventListener('click', () => enableTripMapPickMode('origin'));
    }
    if (btnPickDestMap) {
        btnPickDestMap.addEventListener('click', () => enableTripMapPickMode('destination'));
    }
    if (btnMyLocation) {
        btnMyLocation.addEventListener('click', async () => {
            if (btnMyLocation.dataset.loading === '1') return;
            if (!navigator.geolocation) {
                enableTripMapPickMode('origin', { silent: true });
                showToast('Tu navegador no tiene GPS. Haz clic directo en el mapa para fijar tu Origen.', 'error');
                return;
            }
            cancelTripMapPickMode();

            const prevPlaceholder = origInput ? origInput.placeholder : '';
            btnMyLocation.dataset.loading = '1';
            btnMyLocation.style.opacity = '0.45';
            if (origInput) origInput.placeholder = 'Obteniendo ubicación GPS...';
            showToast('Obteniendo tu ubicación GPS...');

            try {
                const pos = await getReliableCurrentPosition();
                const { latitude, longitude } = pos.coords;
                const distFromMazatlan = calculateDistanceMeters(latitude, longitude, 23.2329, -106.4062);

                if (distFromMazatlan > 60000) {
                    enableTripMapPickMode('origin', { silent: true });
                    if (mapInstance && typeof MAP_CENTER !== 'undefined') {
                        mapInstance.setView(MAP_CENTER, typeof DEFAULT_ZOOM !== 'undefined' ? DEFAULT_ZOOM : 13);
                    }
                    showToast('Tu navegador/Windows ubicó otro punto fuera de Mazatlán. Toca el mapa para fijar tu Origen.', 'error');
                    return;
                }

                selectedOrigin = { name: 'Mi ubicación actual', lat: latitude, lng: longitude };
                if (origInput) origInput.value = 'Mi ubicación actual';

                const d1 = document.getElementById('origin-suggestions');
                if (d1) d1.style.display = 'none';

                setUserLocationMarker(latitude, longitude, 'Tu ubicación actual (Origen)');
                if (mapInstance) mapInstance.flyTo([latitude, longitude], 16);
                showToast('Origen fijado en tu ubicación GPS');
            } catch (err) {
                enableTripMapPickMode('origin', { silent: true });
                const reason = getGeolocationErrorMessage(err);
                showToast(`${reason} Toca el mapa para fijar tu Origen.`, 'error');
            } finally {
                btnMyLocation.dataset.loading = '0';
                btnMyLocation.style.opacity = '1';
                if (origInput && tripMapPickMode !== 'origin') {
                    origInput.placeholder = prevPlaceholder || 'Col. Juárez, 82180, UAS...';
                }
            }
        });
    }

    if (mapInstance) {
        mapInstance.on('click', async (e) => {
            if (!tripMapPickMode) return;
            const mode = tripMapPickMode;
            const { lat, lng } = e.latlng;
            cancelTripMapPickMode();

            const fallbackLabel = mode === 'origin'
                ? `Origen en mapa (${lat.toFixed(4)}, ${lng.toFixed(4)})`
                : `Destino en mapa (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

            if (mode === 'origin') {
                selectedOrigin = { name: fallbackLabel, lat, lng };
                if (origInput) origInput.value = fallbackLabel;
                const d1 = document.getElementById('origin-suggestions');
                if (d1) d1.style.display = 'none';
                setUserLocationMarker(lat, lng, 'Origen seleccionado');
                showToast('Origen fijado en el mapa');
            } else {
                selectedDestination = { name: fallbackLabel, lat, lng };
                updateActiveTouristChip(null);
                if (destInput) destInput.value = fallbackLabel;
                const d2 = document.getElementById('destination-suggestions');
                if (d2) d2.style.display = 'none';
                if (window._tripDestMarker) mapInstance.removeLayer(window._tripDestMarker);
                window._tripDestMarker = L.marker([lat, lng], {
                    zIndexOffset: 1100,
                    icon: createTeardropPinIcon('#E63E21', 'B')
                })
                    .addTo(mapInstance)
                    .bindPopup('<b style="font-family:Inter,sans-serif;">Destino seleccionado</b>');
                showToast('Destino fijado en el mapa');
            }
            if (isMobileViewport()) setMobileSheetState('half');

            // Intentar obtener nombre legible de la calle con Nominatim sin bloquear la interacción
            try {
                const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es`);
                if (resp.ok) {
                    const data = await resp.json();
                    const road = data.address && (data.address.road || data.address.neighbourhood || data.address.suburb);
                    const suburb = data.address && (data.address.neighbourhood || data.address.suburb);
                    if (road) {
                        const niceLabel = (suburb && suburb !== road) ? `${road}, ${suburb}` : road;
                        if (mode === 'origin' && selectedOrigin && selectedOrigin.lat === lat && selectedOrigin.lng === lng) {
                            selectedOrigin.name = niceLabel;
                            if (origInput) origInput.value = niceLabel;
                        } else if (mode === 'destination' && selectedDestination && selectedDestination.lat === lat && selectedDestination.lng === lng) {
                            selectedDestination.name = niceLabel;
                            if (destInput) destInput.value = niceLabel;
                        }
                    }
                }
            } catch (_) {}
        });
    }
    
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#trip-planner-section')) {
            const d1 = document.getElementById('origin-suggestions');
            const d2 = document.getElementById('destination-suggestions');
            if (d1) d1.style.display = 'none';
            if (d2) d2.style.display = 'none';
        }
    });
}

function renderTripSuggestions(q, dropdownId, type) {
    const dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;
    const query = (q || '').trim();
    if (query.length < 1) { dropdown.style.display = 'none'; return; }
    
    let html = '';
    const rankedStops = getRankedStopSuggestions(query, 6, { includePassingRoutes: false });
    rankedStops.forEach(({ stop, config }) => {
        const safeBg = safeUserColor(config.bgColor);
        const pointObj = { name: stop.name, lat: stop.latitude, lng: stop.longitude };
        const iconMarkup = (typeof renderStopCategorySvg === 'function')
            ? renderStopCategorySvg(config.iconKey, 16)
            : `<img src="${config.iconUrl}" alt="">`;
        const actionId = registerSuggestionAction(() => {
            selectTripPoint(encodeURIComponent(JSON.stringify(pointObj)), type);
        });
        html += `
            <div class="search-suggestion-item" onclick="triggerSuggestionAction(${actionId})">
                <div class="suggestion-icon" style="background: ${safeBg};">${iconMarkup}</div>
                <div class="suggestion-content">
                    <div class="suggestion-title">${escapeUserHtml(stop.name)}</div>
                    <div style="display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap;">
                        <span class="suggestion-badge" style="background: ${safeBg}15; color: ${safeBg};">${escapeUserHtml(config.category || 'Destino')}</span>
                        <span class="suggestion-subtitle">${escapeUserHtml(stop.address || 'Mazatlán')}</span>
                    </div>
                </div>
            </div>
        `;
    });
    
    if (rankedStops.length === 0) {
        html = `<div data-empty-placeholder="true" style="padding: 12px; text-align: center; color: var(--text-muted); font-size: 0.8rem;">Buscando en lugares cercanos de Mazatlán para "${escapeUserHtml(q)}"...</div>`;
    }
    dropdown.dataset.lastQuery = query;
    dropdown.innerHTML = html;
    dropdown.style.display = 'block';

    // Disparar búsqueda asíncrona a OpenStreetMap (con caché instantánea o debounce)
    scheduleOsmPlaceLookup(query, dropdownId, type);
}

function selectTripPoint(objStr, type) {
    try {
        const point = JSON.parse(decodeURIComponent(objStr));
        if (type === 'origin') {
            selectedOrigin = point;
            const inp = document.getElementById('origin-input');
            if (inp) inp.value = point.name;
            const d = document.getElementById('origin-suggestions');
            if (d) d.style.display = 'none';
        } else {
            selectedDestination = point;
            const inp = document.getElementById('destination-input');
            if (inp) inp.value = point.name;
            const d = document.getElementById('destination-suggestions');
            if (d) d.style.display = 'none';
        }
    } catch (e) {
        console.error("Error en selectTripPoint:", e);
    }
}

function findNearestStopLabel(route, lat, lng) {
    if (lat == null || lng == null) return null;
    let bestName = null;
    let bestDist = Infinity;

    if (route && Array.isArray(route.stopsList)) {
        for (const rs of route.stopsList) {
            const s = rs.stop || rs;
            if (s && s.latitude != null && s.longitude != null) {
                const d = calculateDistanceMeters(lat, lng, s.latitude, s.longitude);
                if (d <= 250 && d < bestDist) {
                    bestDist = d;
                    bestName = s.name;
                }
            }
        }
    }

    if (!bestName && typeof allPhysicalStopsList !== 'undefined' && Array.isArray(allPhysicalStopsList)) {
        for (const s of allPhysicalStopsList) {
            if (s && s.latitude != null && s.longitude != null) {
                const d = calculateDistanceMeters(lat, lng, s.latitude, s.longitude);
                if (d <= 160 && d < bestDist) {
                    bestDist = d;
                    bestName = s.name;
                }
            }
        }
    }

    return bestName;
}

function getRouteBoundingBox(coords) {
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const c of coords) {
        if (c.latitude == null || c.longitude == null) continue;
        if (c.latitude < minLat) minLat = c.latitude;
        if (c.latitude > maxLat) maxLat = c.latitude;
        if (c.longitude < minLng) minLng = c.longitude;
        if (c.longitude > maxLng) maxLng = c.longitude;
    }
    return { minLat, maxLat, minLng, maxLng };
}

function findCandidateTransferPoints(routeA, routeB, maxCandidates = 6) {
    const coordsA = routeA.coordinatesList || [];
    const coordsB = routeB.coordinatesList || [];
    if (coordsA.length === 0 || coordsB.length === 0) return [];

    // Descarte rápido por bounding box (+ ~500m de margen)
    const pad = 0.005;
    const boxA = getRouteBoundingBox(coordsA);
    const boxB = getRouteBoundingBox(coordsB);
    if (boxA.maxLat + pad < boxB.minLat || boxB.maxLat + pad < boxA.minLat ||
        boxA.maxLng + pad < boxB.minLng || boxB.maxLng + pad < boxA.minLng) {
        return [];
    }

    const buckets = new Map();
    const recordCandidate = (cand) => {
        if (cand.walkDist > 400) return;
        const key = `${Math.round(cand.midLat / 0.004)}_${Math.round(cand.midLng / 0.004)}`;
        const prev = buckets.get(key);
        if (!prev || cand.walkDist < prev.walkDist) {
            buckets.set(key, cand);
        }
    };

    const checkVerticesAgainstSegments = (pts, segs, swapped) => {
        for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (p.latitude == null || p.longitude == null) continue;
            for (let j = 0; j < segs.length - 1; j++) {
                const s1 = segs[j];
                const s2 = segs[j + 1];
                if (s1.latitude == null || s1.longitude == null || s2.latitude == null || s2.longitude == null) continue;
                const proj = closestPointOnSegment(p.latitude, p.longitude, s1.latitude, s1.longitude, s2.latitude, s2.longitude);
                if (proj.dist <= 400) {
                    const latA = swapped ? proj.lat : p.latitude;
                    const lngA = swapped ? proj.lng : p.longitude;
                    const latB = swapped ? p.latitude : proj.lat;
                    const lngB = swapped ? p.longitude : proj.lng;
                    const segA = swapped ? j : Math.min(i, coordsA.length - 2);
                    const tA = swapped ? proj.t : 0;
                    const segB = swapped ? Math.min(i, coordsB.length - 2) : j;
                    const tB = swapped ? 0 : proj.t;
                    recordCandidate({
                        latA, lngA, latB, lngB,
                        segA, tA, segB, tB,
                        midLat: (latA + latB) / 2,
                        midLng: (lngA + lngB) / 2,
                        walkDist: proj.dist
                    });
                }
            }
        }
    };

    checkVerticesAgainstSegments(coordsA, coordsB, false);
    checkVerticesAgainstSegments(coordsB, coordsA, true);

    return Array.from(buckets.values())
        .sort((a, b) => a.walkDist - b.walkDist)
        .slice(0, maxCandidates);
}

function findBestTransferPoint(routeA, routeB) {
    return findCandidateTransferPoints(routeA, routeB, 1)[0] || null;
}

function estimateTripMinutes(walkMeters, busMeters, transferCount = 0, trafficMetrics = null) {
    const walkMin = walkMeters > 0 ? Math.max(1, Math.round(walkMeters / 80)) : 0;
    const busKmh = (trafficMetrics && trafficMetrics.effectiveSpeedKmh) ? trafficMetrics.effectiveSpeedKmh : 21.9;
    const metersPerMin = (busKmh * 1000) / 60;
    const dwellMin = (busMeters && isFinite(busMeters) && busMeters > 300)
        ? Math.round((busMeters / 450) * 0.22)
        : 0;
    const incidentMin = (trafficMetrics && trafficMetrics.incidentDelayMin) ? trafficMetrics.incidentDelayMin : 0;
    const busMin = (busMeters && isFinite(busMeters)) ? Math.max(2, Math.round(busMeters / metersPerMin) + dwellMin + incidentMin) : 8;
    const transferMin = transferCount * 4;
    return walkMin + busMin + transferMin;
}

window._tripComputedOptions = [];

let _routingWorker = null;
let _routingWorkerFailed = false;
let _routingWorkerSeq = 0;
let _routingWorkerPending = new Map();
let _routingWorkerCatalogSignature = '';
let _latestTripCalcSeq = 0;

function syncRoutingWorkerCatalog(routes) {
    if (!Array.isArray(routes) || routes.length === 0) return;
    const worker = getRoutingWorker();
    if (!worker) return;

    const sig = routes.map(r => `${r.id}:${r.coordinatesList?.length || 0}`).join(',');
    if (sig === _routingWorkerCatalogSignature) return;
    _routingWorkerCatalogSignature = sig;

    const compact = routes
        .filter(r => Array.isArray(r.coordinatesList) && r.coordinatesList.length > 0)
        .map(r => ({
            id: r.id,
            coords: r.coordinatesList.map(c => [c.latitude, c.longitude])
        }));
    try {
        worker.postMessage({ type: 'SET_CATALOG', routes: compact });
    } catch (_) {
        _routingWorkerFailed = true;
    }
}

function getRoutingWorker() {
    if (_routingWorkerFailed || typeof Worker === 'undefined' || window.location.protocol === 'file:') {
        return null;
    }
    if (_routingWorker) return _routingWorker;

    try {
        const w = new Worker('js/routing-worker.js');
        w.addEventListener('message', (e) => {
            const msg = e.data || {};
            if (msg.type !== 'TRIP_RESULT') return;
            const pending = _routingWorkerPending.get(msg.requestId);
            if (!pending) return;
            _routingWorkerPending.delete(msg.requestId);
            clearTimeout(pending.timer);
            if (msg.ok) {
                pending.resolve(msg.payload);
            } else {
                pending.reject(new Error(msg.error || 'Worker error'));
            }
        });
        w.addEventListener('error', (err) => {
            _routingWorkerFailed = true;
            for (const pending of _routingWorkerPending.values()) {
                clearTimeout(pending.timer);
                pending.reject(err);
            }
            _routingWorkerPending.clear();
            try { w.terminate(); } catch (_) {}
            _routingWorker = null;
        });
        _routingWorker = w;
        if (Array.isArray(allRoutes) && allRoutes.length > 0) {
            syncRoutingWorkerCatalog(allRoutes);
        }
        return _routingWorker;
    } catch (_) {
        _routingWorkerFailed = true;
        return null;
    }
}

function computeTripCandidatesSync(origin, destination, maxBoardWalk) {
    const directWalkDist = calculateDistanceMeters(origin.lat, origin.lng, destination.lat, destination.lng);
    const MAX_BOARD_WALK = maxBoardWalk || 1000;

    const routeMetrics = allRoutes
        .filter(r => Array.isArray(r.coordinatesList) && r.coordinatesList.length > 0)
        .map(r => {
            const origInfo = findClosestPointOnRoute(r, origin.lat, origin.lng);
            const destInfo = findClosestPointOnRoute(r, destination.lat, destination.lng);
            const origCandidates = origInfo.dist <= MAX_BOARD_WALK
                ? findRouteCandidates(r, origin.lat, origin.lng, MAX_BOARD_WALK)
                : [];
            const destCandidates = destInfo.dist <= MAX_BOARD_WALK
                ? findRouteCandidates(r, destination.lat, destination.lng, MAX_BOARD_WALK)
                : [];
            return { route: r, origInfo, destInfo, origCandidates, destCandidates };
        });

    const directCandidates = routeMetrics
        .filter(m => m.origInfo.dist <= MAX_BOARD_WALK && m.destInfo.dist <= MAX_BOARD_WALK)
        .map(m => {
            const coords = m.route.coordinatesList;
            const oCands = m.origCandidates.length > 0 ? m.origCandidates : [m.origInfo];
            const dCands = m.destCandidates.length > 0 ? m.destCandidates : [m.destInfo];

            let bestPair = {
                origInfo: m.origInfo,
                destInfo: m.destInfo,
                forwardDist: Infinity,
                segmentCoords: null,
                pairCost: Infinity
            };
            let minWalkPair = {
                origInfo: m.origInfo,
                destInfo: m.destInfo,
                forwardDist: Infinity,
                segmentCoords: null,
                walkDist: Infinity,
                walkScore: Infinity
            };

            for (const oc of oCands) {
                for (const dc of dCands) {
                    const loopInfo = getForwardLoopMetrics(coords, oc, dc);
                    const walkDist = oc.dist + dc.dist;
                    const rideCost = isFinite(loopInfo.forwardDist) ? loopInfo.forwardDist * 0.28 : 999999;
                    const cost = walkDist * 2.2 + rideCost;
                    if (cost < bestPair.pairCost) {
                        bestPair = {
                            origInfo: oc,
                            destInfo: dc,
                            forwardDist: loopInfo.forwardDist,
                            segmentCoords: loopInfo.segmentCoords,
                            pairCost: cost
                        };
                    }
                    // Prioriza menor caminata sin aceptar rodeos absurdos de >10 km por ahorrar unos pocos metros al subir
                    const walkScore = walkDist * 5.0 + rideCost;
                    if (isFinite(loopInfo.forwardDist) && walkScore < minWalkPair.walkScore) {
                        minWalkPair = {
                            origInfo: oc,
                            destInfo: dc,
                            forwardDist: loopInfo.forwardDist,
                            segmentCoords: loopInfo.segmentCoords,
                            walkDist,
                            walkScore
                        };
                    }
                }
            }

            const totalWalk = bestPair.origInfo.dist + bestPair.destInfo.dist;
            const hasCloserReturnAlt = isFinite(minWalkPair.forwardDist) &&
                (totalWalk - minWalkPair.walkDist) >= 35 &&
                (minWalkPair.destInfo.dist + 25) < bestPair.destInfo.dist;

            return {
                routeId: m.route.id,
                origInfo: bestPair.origInfo,
                destInfo: bestPair.destInfo,
                oCands,
                travelCoords: bestPair.segmentCoords,
                onBusDist: bestPair.forwardDist,
                totalWalk,
                minWalkAlt: hasCloserReturnAlt ? {
                    origInfo: minWalkPair.origInfo,
                    destInfo: minWalkPair.destInfo,
                    travelCoords: minWalkPair.segmentCoords,
                    onBusDist: minWalkPair.forwardDist,
                    totalWalk: minWalkPair.walkDist
                } : null,
                score: totalWalk + (isFinite(bestPair.forwardDist) ? bestPair.forwardDist * 0.08 : 50000)
            };
        })
        .sort((a, b) => a.score - b.score);

    const bestDirect = directCandidates[0] || null;
    const bestDirectWalk = bestDirect ? bestDirect.totalWalk : Infinity;
    const bestDirectBusDist = (bestDirect && isFinite(bestDirect.onBusDist)) ? bestDirect.onBusDist : Infinity;
    const needTransfers = directCandidates.length === 0 || bestDirectWalk > Math.min(800, MAX_BOARD_WALK);
    const transferCandidates = [];

    if (needTransfers) {
        const TRANSFER_PENALTY = 1800;
        const origRoutes = routeMetrics.filter(m => m.origInfo.dist <= MAX_BOARD_WALK);
        const destRoutes = routeMetrics.filter(m => m.destInfo.dist <= MAX_BOARD_WALK);

        for (const candA of origRoutes) {
            for (const candB of destRoutes) {
                if (candA.route.id === candB.route.id) continue;
                const candidateTransfers = findCandidateTransferPoints(candA.route, candB.route, 6);
                if (candidateTransfers.length === 0) continue;

                const oCandsA = candA.origCandidates.length > 0 ? candA.origCandidates : [candA.origInfo];
                const dCandsB = candB.destCandidates.length > 0 ? candB.destCandidates : [candB.destInfo];
                let bestPairOption = null;

                for (const transfer of candidateTransfers) {
                    const transferPtA = { lat: transfer.latA, lng: transfer.lngA, segIdx: transfer.segA, t: transfer.tA };
                    const transferPtB = { lat: transfer.latB, lng: transfer.lngB, segIdx: transfer.segB, t: transfer.tB };

                    let bestOrigA = candA.origInfo;
                    let bestSegA = null;
                    let bestDistA = Infinity;
                    let bestCostA = Infinity;
                    for (const oc of oCandsA) {
                        const loopA = getForwardLoopMetrics(candA.route.coordinatesList, oc, transferPtA);
                        const rideA = isFinite(loopA.forwardDist) ? loopA.forwardDist * 0.28 : 999999;
                        const costA = oc.dist * 2.2 + rideA;
                        if (costA < bestCostA) {
                            bestCostA = costA;
                            bestOrigA = oc;
                            bestSegA = loopA.segmentCoords;
                            bestDistA = loopA.forwardDist;
                        }
                    }

                    let bestDestB = candB.destInfo;
                    let bestSegB = null;
                    let bestDistB = Infinity;
                    let bestCostB = Infinity;
                    for (const dc of dCandsB) {
                        const loopB = getForwardLoopMetrics(candB.route.coordinatesList, transferPtB, dc);
                        const rideB = isFinite(loopB.forwardDist) ? loopB.forwardDist * 0.28 : 999999;
                        const costB = dc.dist * 2.2 + rideB;
                        if (costB < bestCostB) {
                            bestCostB = costB;
                            bestDestB = dc;
                            bestSegB = loopB.segmentCoords;
                            bestDistB = loopB.forwardDist;
                        }
                    }

                    if (!isFinite(bestDistA) || !isFinite(bestDistB)) continue;

                    const totalBusDist = bestDistA + bestDistB;
                    const totalWalk = bestOrigA.dist + transfer.walkDist + bestDestB.dist;
                    const candidateScore = bestOrigA.dist + transfer.walkDist * 1.5 + bestDestB.dist + totalBusDist * 0.08 + TRANSFER_PENALTY;

                    if (!bestPairOption || candidateScore < bestPairOption.score) {
                        bestPairOption = {
                            transfer,
                            transferPtB,
                            bestOrigA,
                            bestDestB,
                            bestSegA,
                            bestSegB,
                            totalBusDist,
                            totalWalk,
                            score: candidateScore
                        };
                    }
                }

                if (!bestPairOption) continue;

                if (bestDirect) {
                    const walkSaved = bestDirectWalk - bestPairOption.totalWalk;
                    if (walkSaved < 350) continue;
                    if (isFinite(bestDirectBusDist) && bestPairOption.totalBusDist > bestDirectBusDist * 1.65 + 4000) continue;
                }

                transferCandidates.push({
                    routeIdA: candA.route.id,
                    routeIdB: candB.route.id,
                    transfer: bestPairOption.transfer,
                    transferPtB: bestPairOption.transferPtB,
                    origInfo: bestPairOption.bestOrigA,
                    destInfo: bestPairOption.bestDestB,
                    oCandsA,
                    travelCoordsA: bestPairOption.bestSegA,
                    travelCoordsB: bestPairOption.bestSegB,
                    onBusDist: bestPairOption.totalBusDist,
                    totalWalk: bestPairOption.totalWalk,
                    score: bestPairOption.score
                });
            }
        }
        transferCandidates.sort((a, b) => a.score - b.score);
    }

    return {
        directWalkDist,
        maxWalk: MAX_BOARD_WALK,
        nearestSummary: routeMetrics.map(m => ({ routeId: m.route.id, origDist: m.origInfo.dist, destDist: m.destInfo.dist })),
        directCandidates: directCandidates.slice(0, 6),
        transferCandidates: transferCandidates.slice(0, 5)
    };
}

async function computeTripCandidatesAsync(origin, destination, maxBoardWalk) {
    const worker = getRoutingWorker();
    if (!worker || !_routingWorkerCatalogSignature) {
        return computeTripCandidatesSync(origin, destination, maxBoardWalk);
    }

    try {
        syncRoutingWorkerCatalog(allRoutes);
        return await new Promise((resolve, reject) => {
            const requestId = ++_routingWorkerSeq;
            const timer = setTimeout(() => {
                _routingWorkerPending.delete(requestId);
                reject(new Error('Worker timeout'));
            }, 3500);
            _routingWorkerPending.set(requestId, { resolve, reject, timer });
            worker.postMessage({
                type: 'CALCULATE_TRIP',
                requestId,
                origLat: origin.lat,
                origLng: origin.lng,
                destLat: destination.lat,
                destLng: destination.lng,
                maxBoardWalk
            });
        });
    } catch (err) {
        console.warn('Web Worker de ruteo usó fallback síncrono:', err);
        return computeTripCandidatesSync(origin, destination, maxBoardWalk);
    }
}

function buildEnrichedDirectOption(route, legData, oCands, origin, destination, score, flags = {}) {
    const onBusDist = Number.isFinite(legData.onBusDist) ? legData.onBusDist : Infinity;
    const dirInfo = getBoardingDirectionInfo(route, legData.origInfo, origin.lat, origin.lng, oCands || []);
    const alightDirInfo = destination
        ? getAlightingDirectionInfo(route, legData.destInfo, destination.lat, destination.lng)
        : null;
    const trafficInfo = computeRouteTrafficMetrics(legData.travelCoords, onBusDist);
    const estimatedMin = estimateTripMinutes(legData.totalWalk, onBusDist, 0, trafficInfo);

    return {
        type: 'direct',
        routeA: route,
        origInfo: legData.origInfo,
        destInfo: legData.destInfo,
        travelCoords: legData.travelCoords,
        onBusDist,
        totalWalk: legData.totalWalk,
        estimatedMin,
        trafficInfo,
        dirInfo,
        alightDirInfo,
        boardLabel: findNearestStopLabel(route, legData.origInfo.lat, legData.origInfo.lng),
        alightLabel: findNearestStopLabel(route, legData.destInfo.lat, legData.destInfo.lng),
        normalPrice: getRouteNormalPrice(route),
        studentPrice: getRouteStudentPrice(route),
        totalPrice: getActiveRoutePrice(route),
        score,
        isCloserWalkVariant: Boolean(flags.isCloserWalkVariant),
        extraBusMin: flags.extraBusMin || 0
    };
}

function enrichRawTripResults(rawPayload, origin, destination) {
    const routeById = new Map(allRoutes.map(r => [Number(r.id), r]));

    const directOptions = (rawPayload.directCandidates || []).map(cand => {
        const route = routeById.get(Number(cand.routeId));
        if (!route) return null;
        const primaryOpt = buildEnrichedDirectOption(route, cand, cand.oCands, origin, destination, cand.score);
        if (cand.minWalkAlt && cand.minWalkAlt.destInfo) {
            const altVariant = buildEnrichedDirectOption(route, cand.minWalkAlt, cand.oCands, origin, destination, cand.score, {
                isCloserWalkVariant: true
            });
            altVariant.extraBusMin = Math.max(1, (altVariant.estimatedMin || 0) - (primaryOpt.estimatedMin || 0));
            primaryOpt.minWalkVariant = altVariant;
        }
        return primaryOpt;
    }).filter(Boolean);

    const transferOptions = (rawPayload.transferCandidates || []).map(cand => {
        const routeA = routeById.get(Number(cand.routeIdA));
        const routeB = routeById.get(Number(cand.routeIdB));
        if (!routeA || !routeB) return null;

        const onBusDist = Number.isFinite(cand.onBusDist) ? cand.onBusDist : Infinity;
        const transfer = cand.transfer;
        const transferLabel =
            findNearestStopLabel(routeA, transfer.midLat, transfer.midLng) ||
            findNearestStopLabel(routeB, transfer.midLat, transfer.midLng);
        const dirInfoA = getBoardingDirectionInfo(routeA, cand.origInfo, origin.lat, origin.lng, cand.oCandsA || []);
        const dirInfoB = getBoardingDirectionInfo(routeB, cand.transferPtB, transfer.latA, transfer.lngA, []);
        const alightDirInfo = destination
            ? getAlightingDirectionInfo(routeB, cand.destInfo, destination.lat, destination.lng)
            : null;
        const combinedLegCoords = [...(cand.travelCoordsA || []), ...(cand.travelCoordsB || [])];
        const trafficInfo = computeRouteTrafficMetrics(combinedLegCoords, onBusDist);
        const estimatedMin = estimateTripMinutes(cand.totalWalk, onBusDist > 0 ? onBusDist : Infinity, 1, trafficInfo);

        return {
            type: 'transfer',
            routeA,
            routeB,
            origInfo: cand.origInfo,
            destInfo: cand.destInfo,
            travelCoordsA: cand.travelCoordsA,
            travelCoordsB: cand.travelCoordsB,
            onBusDist,
            totalWalk: cand.totalWalk,
            estimatedMin,
            trafficInfo,
            dirInfo: dirInfoA,
            dirInfoB,
            alightDirInfo,
            transfer,
            boardLabel: findNearestStopLabel(routeA, cand.origInfo.lat, cand.origInfo.lng),
            transferLabel,
            alightLabel: findNearestStopLabel(routeB, cand.destInfo.lat, cand.destInfo.lng),
            normalPrice: getRouteNormalPrice(routeA) + getRouteNormalPrice(routeB),
            studentPrice: getRouteStudentPrice(routeA) + getRouteStudentPrice(routeB),
            totalPrice: getActiveRoutePrice(routeA) + getActiveRoutePrice(routeB),
            score: cand.score
        };
    }).filter(Boolean);

    const routeMetrics = (rawPayload.nearestSummary || [])
        .map(item => {
            const route = routeById.get(Number(item.routeId));
            return route ? { route, origInfo: { dist: item.origDist }, destInfo: { dist: item.destDist } } : null;
        })
        .filter(Boolean);

    return {
        candidates: [...directOptions, ...transferOptions],
        meta: {
            directWalkDist: rawPayload.directWalkDist,
            routeMetrics,
            maxWalk: rawPayload.maxWalk
        }
    };
}

async function calculateTripRoute(options = {}) {
    const container = document.getElementById('trip-results-container');
    if (!container) return;

    if (!selectedOrigin || !selectedDestination) {
        showToast('Selecciona un Origen y Destino de las sugerencias o usa tu GPS.', 'error');
        return;
    }

    const reqSeq = ++_latestTripCalcSeq;
    window._forceShowBusOnShortTrip = false;
    if (typeof clearMapDrawings === 'function') clearMapDrawings();
    const originSnap = Object.assign({}, selectedOrigin);
    const destSnap = Object.assign({}, selectedDestination);
    const maxWalkSnap = tripMaxWalkMeters || 1000;

    const sortTabs = document.getElementById('trip-sort-tabs');
    if (sortTabs) sortTabs.style.display = 'none';
    container.innerHTML = `<div style="text-align: center; padding: 20px; color: var(--text-muted); font-size: 0.86rem;">${escapeUserHtml(tUi('trip_calculating'))}</div>`;

    await new Promise(r => setTimeout(r, 20));
    if (reqSeq !== _latestTripCalcSeq) return;

    const rawPayload = await computeTripCandidatesAsync(originSnap, destSnap, maxWalkSnap);
    if (reqSeq !== _latestTripCalcSeq) return;

    const enriched = enrichRawTripResults(rawPayload, originSnap, destSnap);
    window._tripRawCandidates = enriched.candidates;
    window._tripMeta = enriched.meta;
    renderCalculatedTripResults({ autoSelectFirst: Boolean(options.autoSelectFirst) });
}

function getSortedTripOptions(candidates, sortMode) {
    const arr = Array.isArray(candidates) ? [...candidates] : [];
    if (sortMode === 'walk') {
        return arr.sort((a, b) => {
            const wa = isFinite(a.totalWalk) ? a.totalWalk : Infinity;
            const wb = isFinite(b.totalWalk) ? b.totalWalk : Infinity;
            if (Math.abs(wa - wb) > 15) return wa - wb;
            return (a.score || 0) - (b.score || 0);
        });
    }
    if (sortMode === 'fastest') {
        return arr.sort((a, b) => {
            const ta = isFinite(a.estimatedMin) ? a.estimatedMin : 999;
            const tb = isFinite(b.estimatedMin) ? b.estimatedMin : 999;
            if (ta !== tb) return ta - tb;
            return (a.totalWalk || 0) - (b.totalWalk || 0);
        });
    }
    return arr.sort((a, b) => (a.score || 0) - (b.score || 0));
}

function renderCalculatedTripResults(options = {}) {
    const container = document.getElementById('trip-results-container');
    if (!container) return;

    const candidates = Array.isArray(window._tripRawCandidates) ? window._tripRawCandidates : [];
    const meta = window._tripMeta || { directWalkDist: Infinity, routeMetrics: [], maxWalk: tripMaxWalkMeters || 1000 };
    const sortTabs = document.getElementById('trip-sort-tabs');

    const effectiveCandidates = (tripSortMode === 'walk')
        ? candidates.map(opt => (opt && opt.minWalkVariant) ? opt.minWalkVariant : opt)
        : candidates;
    const sorted = getSortedTripOptions(effectiveCandidates, tripSortMode).slice(0, 4);
    window._tripComputedOptions = sorted;
    const isVeryShortWalk = isFinite(meta.directWalkDist) && meta.directWalkDist <= 120;
    const hideBusesForWalk = isVeryShortWalk && !window._forceShowBusOnShortTrip;
    if (sortTabs) sortTabs.style.display = (!hideBusesForWalk && sorted.length > 0) ? 'grid' : 'none';

    let html = '';
    html += formatNightScheduleBannerHtml(getMazatlanServiceScheduleNotice());
    html += formatTripTrafficSummaryHtml();
    if (meta.directWalkDist <= 350) {
        const walkMinsEst = Math.max(1, Math.round(meta.directWalkDist / 80));
        html += `
            <div class="location-status-banner" style="margin-bottom: 4px; flex-direction: column; align-items: flex-start; gap: 8px;">
                <div>${escapeUserHtml(tUi('trip_walkable_hint', { m: Math.round(meta.directWalkDist), min: walkMinsEst }))}</div>
                ${(hideBusesForWalk && sorted.length > 0) ? `<button type="button" class="btn btn-secondary" style="padding: 5px 10px; font-size: 0.75rem;" onclick="window._forceShowBusOnShortTrip = true; renderCalculatedTripResults();">${escapeUserHtml(tUi('trip_show_buses_anyway'))}</button>` : ''}
            </div>
        `;
    }

    if (hideBusesForWalk) {
        container.innerHTML = html;
        return;
    }

    if (sorted.length === 0) {
        const routeMetrics = meta.routeMetrics || [];
        const bestOrig = [...routeMetrics].sort((a, b) => a.origInfo.dist - b.origInfo.dist)[0];
        const bestDest = [...routeMetrics].sort((a, b) => a.destInfo.dist - b.destInfo.dist)[0];
        const origHint = bestOrig ? escapeUserHtml(tUi('trip_near_origin', { name: bestOrig.route.name, d: formatDistanceInfo(bestOrig.origInfo.dist) })) : '';
        const destHint = bestDest ? escapeUserHtml(tUi('trip_near_dest', { name: bestDest.route.name, d: formatDistanceInfo(bestDest.destInfo.dist) })) : '';
        const widenBtnHtml = meta.maxWalk < 1000
            ? `<button type="button" class="btn btn-secondary" style="align-self:flex-start; padding:6px 12px; font-size:0.76rem; margin-top:2px;" onclick="widenTripWalkAndRetry()">${escapeUserHtml(tUi('trip_widen_btn'))}</button>`
            : '';

        html += `
            <div class="location-status-banner warning" style="flex-direction:column; gap:6px;">
                <div style="font-weight:700;">${escapeUserHtml(tUi('trip_no_routes_title', { d: formatDistanceInfo(meta.maxWalk) }))}</div>
                <div style="font-size:0.78rem; line-height:1.45;">
                    ${escapeUserHtml(tUi('trip_no_routes_desc', { d: formatDistanceInfo(meta.maxWalk) }))}<br>
                    ${origHint}<br>${destHint}
                </div>
                ${widenBtnHtml}
            </div>
        `;
        container.innerHTML = html;
        return;
    }

    const bestLabelPrefix = tripSortMode === 'walk'
        ? tUi('trip_best_walk')
        : (tripSortMode === 'fastest' ? tUi('trip_best_fastest') : tUi('trip_best_recommended'));

    html += `<div style="font-size:0.8rem; font-weight:700; color:var(--text-secondary); margin:2px 0 4px 0;">${escapeUserHtml(tUi('trip_options_found', { n: sorted.length }))}</div>`;

    sorted.forEach((opt, idx) => {
        const isBest = idx === 0;
        const timeLabel = opt.estimatedMin ? `~${opt.estimatedMin} min` : '';
        const walkLabel = isFinite(opt.totalWalk) ? tUi('trip_walk_unit', { d: formatDistanceInfo(opt.totalWalk) }) : '';
        const kmText = (opt.onBusDist && isFinite(opt.onBusDist)) ? tUi('trip_bus_km', { km: (opt.onBusDist / 1000).toFixed(1) }) : '';
        const trafficBadgeHtml = formatOptionTrafficBadgeHtml(opt.trafficInfo);
        const normalWord = tUi('fare_normal');
        const stuShort = tUi('fare_student_short');
        const tripFareHtml = fareMode === 'student'
            ? `<div class="route-fare-group"><span class="route-fare student-active">$${opt.studentPrice.toFixed(2)}</span><span style="font-size:0.65rem;color:var(--text-muted);">${escapeUserHtml(normalWord)} $${opt.normalPrice.toFixed(2)}</span></div>`
            : `<div class="route-fare-group"><span class="route-fare">$${opt.normalPrice.toFixed(2)}</span><span class="route-fare-student">${escapeUserHtml(stuShort)} $${opt.studentPrice.toFixed(2)}</span></div>`;

        if (opt.type === 'direct') {
            const r = opt.routeA;
            const safeColorR = safeUserColor(r.color, '#E63E21');
            const directWord = tUi('trip_direct');
            const badgeText = isBest ? `${bestLabelPrefix} · ${directWord}` : directWord;
            const boardPlace = opt.boardLabel ? escapeUserHtml(tUi('trip_near_stop', { name: opt.boardLabel })) : escapeUserHtml(tUi('trip_nearest_point'));
            const alightPlace = opt.alightLabel ? escapeUserHtml(tUi('trip_near_stop', { name: opt.alightLabel })) : escapeUserHtml(tUi('trip_nearest_point'));

            html += `
                <div class="route-card trip-card" style="border-left: 4px solid ${safeColorR}; flex-direction: column; gap: 0;" onclick="toggleTripCard(this, ${idx})">
                    <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 8px;">
                        <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                            <div style="background: ${safeColorR}; width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0;"></div>
                            <div>
                                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                    <span style="background: ${safeColorR}15; color: ${safeColorR}; font-weight: 700; font-size: 0.68rem; padding: 2px 7px; border-radius: 9999px; text-transform: uppercase;">${escapeUserHtml(badgeText)}</span>
                                    ${timeLabel ? `<span style="font-size: 0.72rem; font-weight: 700; color: var(--text-secondary);">${timeLabel}${kmText ? ` · ${escapeUserHtml(kmText)}` : ''}</span>` : ''}
                                    ${walkLabel ? `<span style="font-size: 0.71rem; color: var(--text-muted);">${escapeUserHtml(walkLabel)}</span>` : ''}
                                    ${trafficBadgeHtml}
                                </div>
                                <h4 style="margin: 4px 0 0 0; font-size: 0.98rem; font-weight: 700; color: var(--text-primary);">${escapeUserHtml(r.name)}</h4>
                            </div>
                        </div>
                        ${tripFareHtml}
                    </div>

                    <div class="trip-card-details" style="display: none; margin-top: 12px; border-top: 1px solid var(--border); padding-top: 12px; width: 100%;">
                        <p style="margin: 0 0 10px 0; font-size: 0.78rem; color: var(--text-secondary); line-height: 1.4;">
                            ${escapeUserHtml(formatLocalizedRouteDescription(r.description || 'Autobús urbano en Mazatlán'))} · ${escapeUserHtml(tUi('detail_every_min', { m: r.frequencyMinutes || 10 }))}
                        </p>
                        <div style="background: var(--bg-surface); border-radius: var(--radius-sm); padding: 10px 12px; font-size: 0.8rem; border: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px;">
                            <div style="display: flex; align-items: flex-start; gap: 8px;">
                                <span class="planner-dot origin" style="margin-top: 5px;"></span>
                                <div>
                                    <div><strong style="color: var(--success);">${escapeUserHtml(tUi('trip_board'))}</strong> ${boardPlace}</div>
                                    <div style="color: var(--text-muted); font-size: 0.74rem;">${escapeUserHtml(tUi('trip_from_origin', { d: formatDistanceInfo(opt.origInfo.dist) }))}</div>
                                    ${formatBoardingGuidanceHtml(opt.dirInfo)}
                                </div>
                            </div>
                            <div style="display: flex; align-items: flex-start; gap: 8px;">
                                <span class="planner-dot destination" style="margin-top: 5px;"></span>
                                <div>
                                    <div><strong style="color: var(--danger);">${escapeUserHtml(tUi('trip_alight'))}</strong> ${alightPlace}</div>
                                    <div style="color: var(--text-muted); font-size: 0.74rem;">${escapeUserHtml(tUi('trip_from_dest', { d: formatDistanceInfo(opt.destInfo.dist) }))}</div>
                                    ${formatAlightingGuidanceHtml(opt)}
                                </div>
                            </div>
                        </div>
                        <div class="trip-action-row">
                            <button type="button" class="btn-onboard-start" style="margin-top:0;flex:1;" onclick="event.stopPropagation(); startOnboardTrip(${idx})">
                                <img src="assets/icons/ui_camion.svg" alt="" style="width:15px;height:15px;filter:brightness(0) invert(1);"> ${escapeUserHtml(tUi('trip_onboard_btn'))}
                            </button>
                            <button type="button" class="btn-trip-share" onclick="event.stopPropagation(); shareTripOption(${idx})" title="WhatsApp">
                                ${escapeUserHtml(tUi('trip_share_btn'))}
                            </button>
                        </div>
                        ${formatTripSavingsHtml(opt)}
                    </div>
                </div>
            `;
        } else {
            const rA = opt.routeA;
            const rB = opt.routeB;
            const safeColorA = safeUserColor(rA.color, '#E63E21');
            const safeColorB = safeUserColor(rB.color, '#E63E21');
            const transferWord = tUi('trip_transfer');
            const badgeText = isBest ? `${bestLabelPrefix} · ${transferWord}` : transferWord;
            const boardPlace = opt.boardLabel ? escapeUserHtml(tUi('trip_near_stop', { name: opt.boardLabel })) : escapeUserHtml(tUi('trip_nearest_point'));
            const transferPlace = opt.transferLabel ? escapeUserHtml(tUi('trip_near_stop', { name: opt.transferLabel })) : escapeUserHtml(tUi('trip_transfer_cross'));
            const transferWalk = opt.transfer.walkDist <= 25 ? tUi('trip_transfer_same') : tUi('trip_transfer_walk', { m: Math.round(opt.transfer.walkDist) });
            const alightPlace = opt.alightLabel ? escapeUserHtml(tUi('trip_near_stop', { name: opt.alightLabel })) : escapeUserHtml(tUi('trip_nearest_point'));

            html += `
                <div class="route-card trip-card" style="border-left: 4px solid var(--primary); flex-direction: column; gap: 0;" onclick="toggleTripCard(this, ${idx})">
                    <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 8px;">
                        <div style="min-width: 0;">
                            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                                <span style="background: var(--primary-light); color: var(--primary); font-weight: 700; font-size: 0.68rem; padding: 2px 7px; border-radius: 9999px; text-transform: uppercase;">${escapeUserHtml(badgeText)}</span>
                                ${timeLabel ? `<span style="font-size: 0.72rem; font-weight: 700; color: var(--text-secondary);">${timeLabel}${kmText ? ` · ${escapeUserHtml(kmText)}` : ''}</span>` : ''}
                                ${walkLabel ? `<span style="font-size: 0.71rem; color: var(--text-muted);">${escapeUserHtml(walkLabel)}</span>` : ''}
                                ${trafficBadgeHtml}
                            </div>
                            <h4 style="margin: 4px 0 0 0; font-size: 0.92rem; font-weight: 700; color: var(--text-primary); line-height: 1.3;">
                                <span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:${safeColorA}; margin-right:4px;"></span>${escapeUserHtml(rA.name)}
                                <span style="color:var(--text-muted); font-weight:500;"> → </span>
                                <span style="display:inline-block; width:9px; height:9px; border-radius:50%; background:${safeColorB}; margin-right:4px;"></span>${escapeUserHtml(rB.name)}
                            </h4>
                        </div>
                        ${tripFareHtml}
                    </div>

                    <div class="trip-card-details" style="display: none; margin-top: 12px; border-top: 1px solid var(--border); padding-top: 12px; width: 100%;">
                        <div style="background: var(--bg-surface); border-radius: var(--radius-sm); padding: 10px 12px; font-size: 0.8rem; border: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px;">
                            <div style="display: flex; align-items: flex-start; gap: 8px;">
                                <span class="planner-dot origin" style="margin-top: 5px;"></span>
                                <div>
                                    <div><strong>${escapeUserHtml(tUi('trip_step1_take', { name: rA.name }))}</strong> (${boardPlace})</div>
                                    <div style="color: var(--text-muted); font-size: 0.74rem;">${escapeUserHtml(tUi('trip_from_origin', { d: formatDistanceInfo(opt.origInfo.dist) }))}</div>
                                    ${formatBoardingGuidanceHtml(opt.dirInfo)}
                                </div>
                            </div>
                            <div style="display: flex; align-items: flex-start; gap: 8px;">
                                <span style="width:8px; height:8px; border-radius:50%; background:var(--warning); flex-shrink:0; margin-top:5px;"></span>
                                <div>
                                    <div><strong style="color: #B45309;">${escapeUserHtml(tUi('trip_step2_transfer', { name: rB.name }))}</strong> (${transferPlace})</div>
                                    <div style="color: var(--text-muted); font-size: 0.74rem;">${escapeUserHtml(transferWalk)}</div>
                                    ${formatBoardingGuidanceHtml(opt.dirInfoB)}
                                </div>
                            </div>
                            <div style="display: flex; align-items: flex-start; gap: 8px;">
                                <span class="planner-dot destination" style="margin-top: 5px;"></span>
                                <div>
                                    <div><strong style="color: var(--danger);">${escapeUserHtml(tUi('trip_step3_alight'))}</strong> ${alightPlace}</div>
                                    <div style="color: var(--text-muted); font-size: 0.74rem;">${escapeUserHtml(tUi('trip_from_dest', { d: formatDistanceInfo(opt.destInfo.dist) }))}</div>
                                    ${formatAlightingGuidanceHtml(opt)}
                                </div>
                            </div>
                        </div>
                        <div class="trip-action-row">
                            <button type="button" class="btn-onboard-start" style="margin-top:0;flex:1;" onclick="event.stopPropagation(); startOnboardTrip(${idx})">
                                <img src="assets/icons/ui_camion.svg" alt="" style="width:15px;height:15px;filter:brightness(0) invert(1);"> ${escapeUserHtml(tUi('trip_onboard_btn'))}
                            </button>
                            <button type="button" class="btn-trip-share" onclick="event.stopPropagation(); shareTripOption(${idx})" title="WhatsApp">
                                ${escapeUserHtml(tUi('trip_share_btn'))}
                            </button>
                        </div>
                        ${formatTripSavingsHtml(opt)}
                    </div>
                </div>
            `;
        }
    });

    container.innerHTML = html;

    if (options.autoSelectFirst && !hideBusesForWalk && sorted.length > 0) {
        const firstCard = container.querySelector('.trip-card');
        if (firstCard) {
            toggleTripCard(firstCard, 0);
        }
    }
}

function toggleTripCard(cardEl, optionIdx) {
    const details = cardEl.querySelector('.trip-card-details');
    const isExpanded = details && details.style.display === 'block';
    
    document.querySelectorAll('.trip-card').forEach(c => {
        const d = c.querySelector('.trip-card-details');
        if (d) d.style.display = 'none';
        c.classList.remove('active');
    });
    
    if (!isExpanded && details) {
        details.style.display = 'block';
        cardEl.classList.add('active');
        const opt = window._tripComputedOptions[optionIdx];
        if (opt) viewTripOptionOnMap(opt);
        setTimeout(() => cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
    } else {
        clearMapDrawings();
    }
}

function addTripWalkLine(lat1, lng1, lat2, lng2) {
    if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return;
    if (calculateDistanceMeters(lat1, lng1, lat2, lng2) < 15) return;
    const walkLine = L.polyline([[lat1, lng1], [lat2, lng2]], {
        color: '#475569',
        weight: 3,
        dashArray: '6, 8',
        opacity: 0.85
    }).addTo(mapInstance);
    activePolylines.push(walkLine);
}

function addTripPin(lat, lng, bgColor, label, shortLetter = '') {
    const marker = L.marker([lat, lng], {
        zIndexOffset: 1150,
        icon: createTeardropPinIcon(bgColor, shortLetter)
    }).addTo(mapInstance)
      .bindPopup(`<div style="font-family:inherit;font-size:0.82rem;font-weight:600;">${escapeUserHtml(label)}</div>`)
      .bindTooltip(escapeUserHtml(label), {
          direction: 'top',
          className: 'rutero-map-label',
          offset: [0, -2]
      });
    activeMarkers.push(marker);
    return marker;
}

function addTripBoardMarker(lat, lng, dirInfo, routeName) {
    const isCross = dirInfo.crossAction === 'cross';
    const bg = isCross ? '#D97706' : '#1D3557';
    const angle = typeof dirInfo.angleDeg === 'number' ? dirInfo.angleDeg : 0;
    const crossTag = isCross
        ? `<span style="margin-left:5px;background:#FFFBEB;color:#B45309;border:1px solid #F59E0B;border-radius:5px;padding:1px 6px;font-size:0.68rem;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.18);">Cruza</span>`
        : '';

    const marker = L.marker([lat, lng], {
        zIndexOffset: 1120,
        icon: L.divIcon({
            className: 'custom-board-node',
            html: `<div style="display:inline-flex;align-items:center;">
                     <div style="width:24px;height:24px;border-radius:50%;background:${bg};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                       <svg viewBox="0 0 24 24" width="13" height="13" style="transform:rotate(${angle}deg);fill:#ffffff;">
                         <path d="M12 2L19 20L12 16L5 20Z"/>
                       </svg>
                     </div>
                     ${crossTag}
                   </div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
        })
    }).addTo(mapInstance)
      .bindPopup(`<div style="font-family:inherit;font-size:0.82rem;"><b>${escapeUserHtml(isCross ? 'Cruza al otro lado de la calle' : 'Punto de subida')}</b><br>${escapeUserHtml(routeName)} · Sentido ${escapeUserHtml(dirInfo.compass)}${dirInfo.nextStop ? `<br>Rumbo a ${escapeUserHtml(dirInfo.nextStop)}` : ''}</div>`)
      .bindTooltip(`${isCross ? 'Cruza · ' : 'Sube · '}Sentido ${escapeUserHtml(dirInfo.compass)}`, {
          direction: 'top',
          className: 'rutero-map-label',
          offset: [0, -10]
      });
    activeMarkers.push(marker);
    return marker;
}

function addTripAlightMarker(lat, lng, alightDirInfo, routeName) {
    const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    const isCross = Boolean(alightDirInfo && alightDirInfo.crossAction === 'cross');
    const isSame = Boolean(alightDirInfo && alightDirInfo.crossAction === 'same');
    const bg = isCross ? '#D97706' : '#DC2626';
    const badgeTag = isCross
        ? `<span style="margin-left:5px;background:#FFFBEB;color:#B45309;border:1px solid #F59E0B;border-radius:5px;padding:1px 6px;font-size:0.68rem;font-weight:700;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.18);">${isEn ? 'Cross' : 'Cruza'}</span>`
        : '';
    const subMsg = isCross
        ? tUi('alight_cross', null, 'Al bajar cruza al otro lado')
        : (isSame ? tUi('alight_same', null, 'Te deja del mismo lado (sin cruzar)') : (isEn ? 'Get off here' : 'Punto de bajada'));
    const tipMsg = isCross
        ? (isEn ? 'Get off · Cross street' : 'Baja · Cruza al otro lado')
        : (isSame ? (isEn ? 'Get off · Same side' : 'Baja · Mismo lado') : (isEn ? 'Get off here' : 'Baja aquí'));
    const marker = L.marker([lat, lng], {
        zIndexOffset: 1125,
        icon: L.divIcon({
            className: 'custom-board-node',
            html: `<div style="display:inline-flex;align-items:center;">
                     <div style="width:18px;height:18px;border-radius:50%;background:${bg};border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.35);flex-shrink:0;"></div>
                     ${badgeTag}
                   </div>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9]
        })
    }).addTo(mapInstance)
      .bindPopup(`<div style="font-family:inherit;font-size:0.82rem;"><b>${escapeUserHtml(subMsg)}</b><br>${escapeUserHtml(routeName || '')}</div>`)
      .bindTooltip(tipMsg, {
          direction: 'top',
          className: 'rutero-map-label',
          offset: [0, -8]
      });
    activeMarkers.push(marker);
    return marker;
}

function addTripTransferMarker(lat, lng, titleText) {
    const marker = L.marker([lat, lng], {
        zIndexOffset: 1140,
        icon: L.divIcon({
            className: 'custom-transfer-node',
            html: `<div style="width:26px;height:26px;border-radius:7px;background:#D97706;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;">
                     <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                       <polyline points="17 1 21 5 17 9"></polyline>
                       <path d="M3 11V9a4 4 0 0 1 4-4h14"></path>
                       <polyline points="7 23 3 19 7 15"></polyline>
                       <path d="M21 13v2a4 4 0 0 1-4 4H3"></path>
                     </svg>
                   </div>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13]
        })
    }).addTo(mapInstance)
      .bindPopup(`<div style="font-family:inherit;font-size:0.82rem;font-weight:600;">${escapeUserHtml(titleText)}</div>`)
      .bindTooltip(escapeUserHtml(titleText), {
          direction: 'top',
          className: 'rutero-map-label',
          offset: [0, -12]
      });
    activeMarkers.push(marker);
    return marker;
}

function collectStopsForTripOption(opt) {
    const tripStops = [];
    const seenIds = new Set();
    const appendLegStops = (route, rawCoords) => {
        if (!route || !Array.isArray(route.stopsList) || route.stopsList.length === 0) return;
        const coords = (Array.isArray(rawCoords) && rawCoords.length >= 2)
            ? rawCoords.map(normalizeLatLngPoint).filter(Boolean)
            : (Array.isArray(route.coordinatesList) ? route.coordinatesList.map(normalizeLatLngPoint).filter(Boolean) : []);
        if (coords.length === 0) {
            route.stopsList.forEach(rs => {
                const st = rs && rs.stop;
                if (st && st.id != null && !seenIds.has(st.id)) {
                    seenIds.add(st.id);
                    tripStops.push({ stop: st, stopOrder: rs.stopOrder, color: route.color });
                }
            });
            return;
        }
        const matched = [];
        route.stopsList.forEach(rs => {
            const st = rs && rs.stop;
            if (!st || st.latitude == null || st.longitude == null || seenIds.has(st.id)) return;
            let bestDist = Infinity;
            let bestIdx = 0;
            for (let i = 0; i < coords.length; i++) {
                const d = calculateDistanceMeters(st.latitude, st.longitude, coords[i][0], coords[i][1]);
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            if (bestDist <= 300) {
                seenIds.add(st.id);
                matched.push({ bestIdx, entry: { stop: st, stopOrder: rs.stopOrder, color: route.color } });
            }
        });
        matched.sort((a, b) => a.bestIdx - b.bestIdx);
        matched.forEach(m => tripStops.push(m.entry));
    };

    if (opt.type === 'transfer') {
        appendLegStops(opt.routeA, opt.travelCoordsA);
        appendLegStops(opt.routeB, opt.travelCoordsB);
    } else {
        appendLegStops(opt.routeA, opt.travelCoords);
    }
    return tripStops;
}

function viewTripOptionOnMap(opt) {
    if (!opt || !mapInstance) return;
    clearMapDrawings();
    if (typeof setPhysicalStopsVisible === 'function') setPhysicalStopsVisible(false);

    if (window._tempColoniaMarker) { mapInstance.removeLayer(window._tempColoniaMarker); window._tempColoniaMarker = null; }
    if (typeof clearSearchRadiusCircle === 'function') clearSearchRadiusCircle();
    if (window._tripOrigMarker) { mapInstance.removeLayer(window._tripOrigMarker); window._tripOrigMarker = null; }
    if (window._tripDestMarker) { mapInstance.removeLayer(window._tripDestMarker); window._tripDestMarker = null; }

    // Dibujar recorrido completo tenue y resaltar con flechas únicamente el tramo real en el sentido correcto
    if (opt.routeA && opt.routeA.coordinatesList) {
        if (opt.type === 'direct' && opt.travelCoords && opt.travelCoords.length >= 2) {
            drawRouteLine(opt.routeA.coordinatesList, opt.routeA.color, { weight: 3.5, opacity: 0.24, showArrows: false, fitBounds: false });
            drawRouteLine(opt.travelCoords, opt.routeA.color, { weight: 6, opacity: 0.96, showArrows: true, fitBounds: false });
        } else if (opt.type === 'transfer' && opt.travelCoordsA && opt.travelCoordsA.length >= 2) {
            drawRouteLine(opt.routeA.coordinatesList, opt.routeA.color, { weight: 3.5, opacity: 0.22, showArrows: false, fitBounds: false });
            drawRouteLine(opt.travelCoordsA, opt.routeA.color, { weight: 6, opacity: 0.96, showArrows: true, fitBounds: false });
        } else {
            drawRouteLine(opt.routeA.coordinatesList, opt.routeA.color, { fitBounds: false });
        }
    }
    if (opt.type === 'transfer' && opt.routeB && opt.routeB.coordinatesList) {
        if (opt.travelCoordsB && opt.travelCoordsB.length >= 2) {
            drawRouteLine(opt.routeB.coordinatesList, opt.routeB.color, { weight: 3.5, opacity: 0.22, showArrows: false, fitBounds: false });
            drawRouteLine(opt.travelCoordsB, opt.routeB.color, { weight: 6, opacity: 0.96, showArrows: true, fitBounds: false });
        } else {
            drawRouteLine(opt.routeB.coordinatesList, opt.routeB.color, { fitBounds: false });
        }
    }

    // Mostrar específicamente las paradas de la(s) ruta(s) del viaje planeado / Voy a bordo
    const tripStops = collectStopsForTripOption(opt);
    if (typeof drawRouteStops === 'function' && tripStops.length > 0) {
        drawRouteStops(tripStops, opt.routeA ? opt.routeA.color : '#6366f1', { markEndpoints: false, minIconZoom: 14 });
    }

    // Líneas punteadas de caminata al punto de subida, transbordo y bajada
    addTripWalkLine(selectedOrigin.lat, selectedOrigin.lng, opt.origInfo.lat, opt.origInfo.lng);
    addTripWalkLine(opt.destInfo.lat, opt.destInfo.lng, selectedDestination.lat, selectedDestination.lng);

    addTripPin(selectedOrigin.lat, selectedOrigin.lng, '#059669', `Origen: ${selectedOrigin.name}`, 'A');

    if (opt.dirInfo && calculateDistanceMeters(selectedOrigin.lat, selectedOrigin.lng, opt.origInfo.lat, opt.origInfo.lng) >= 8) {
        addTripBoardMarker(opt.origInfo.lat, opt.origInfo.lng, opt.dirInfo, opt.routeA.name);
    }
    if (calculateDistanceMeters(opt.destInfo.lat, opt.destInfo.lng, selectedDestination.lat, selectedDestination.lng) >= 12) {
        const alightRoute = opt.type === 'transfer' ? opt.routeB : opt.routeA;
        addTripAlightMarker(opt.destInfo.lat, opt.destInfo.lng, opt.alightDirInfo, alightRoute ? alightRoute.name : '');
    }

    if (opt.type === 'transfer' && opt.transfer) {
        addTripWalkLine(opt.transfer.latA, opt.transfer.lngA, opt.transfer.latB, opt.transfer.lngB);
        addTripTransferMarker(opt.transfer.midLat, opt.transfer.midLng, `Transbordo a ${opt.transferLabel || opt.routeB.name}`);
    }
    addTripPin(selectedDestination.lat, selectedDestination.lng, '#E63E21', `Destino: ${selectedDestination.name}`, 'B');

    const points = [
        [selectedOrigin.lat, selectedOrigin.lng],
        [opt.origInfo.lat, opt.origInfo.lng],
        [opt.destInfo.lat, opt.destInfo.lng],
        [selectedDestination.lat, selectedDestination.lng]
    ];
    if (opt.type === 'transfer' && opt.transfer) {
        points.push([opt.transfer.midLat, opt.transfer.midLng]);
    }
    if (isMobileViewport()) setMobileSheetState('half');
    const tripFitOpts = typeof getResponsiveFitBoundsOptions === 'function'
        ? getResponsiveFitBoundsOptions(70, { maxZoom: 15 })
        : { padding: [70, 70], maxZoom: 15 };
    mapInstance.fitBounds(L.latLngBounds(points), tripFitOpts);

    if (opt.type === 'transfer' && opt.routeA && opt.routeB && typeof setMapRouteLegend === 'function') {
        setMapRouteLegend(tUi('legend_transfer_title'), [
            { routeId: opt.routeA.id, name: opt.routeA.name, color: opt.routeA.color },
            { routeId: opt.routeB.id, name: opt.routeB.name, color: opt.routeB.color }
        ]);
    }

    const toastText = opt.type === 'transfer'
        ? `Viaje con transbordo: ${opt.routeA.name} → ${opt.routeB.name}`
        : `Viaje directo en ${opt.routeA.name}`;
    showToast(toastText);
}

// ----------------------------------------------------------
// GEOLOCALIZACIÓN
// ----------------------------------------------------------

function setUserLocationMarker(lat, lng, label = 'Tu ubicación') {
    if (!mapInstance) return;
    if (window._userLocationMarker) {
        mapInstance.removeLayer(window._userLocationMarker);
    }
    const userIcon = L.divIcon({
        className: 'user-location-marker',
        html: `<div style="width:18px;height:18px;border-radius:50%;background:#005C97;border:3px solid white;box-shadow:0 0 12px rgba(0,92,151,0.5);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });
    window._userLocationMarker = L.marker([lat, lng], { icon: userIcon })
        .addTo(mapInstance)
        .bindPopup(`<b style="font-family:Inter,sans-serif;">${escapeUserHtml(label)}</b>`);
}

function getPositionOnce(options) {
    return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });
}

async function getReliableCurrentPosition() {
    if (!navigator.geolocation) {
        throw { code: 'UNSUPPORTED' };
    }
    if (window.isSecureContext === false) {
        throw { code: 'INSECURE_CONTEXT' };
    }

    let permState = 'prompt';
    try {
        if (navigator.permissions && navigator.permissions.query) {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            permState = status.state;
        }
    } catch (e) {}

    const attemptLookup = async () => {
        try {
            return await getPositionOnce({ enableHighAccuracy: false, timeout: 6000, maximumAge: 180000 });
        } catch (err) {
            // Reintentar con alta precisión si falló por timeout/señal (no si el SO/navegador bloqueó)
            if (err && err.code === 1) throw err;
            return await getPositionOnce({ enableHighAccuracy: true, timeout: 5500, maximumAge: 30000 });
        }
    };

    // Si el permiso ya está concedido, proteger contra navegadores de escritorio que cuelgan el callback
    if (permState === 'granted') {
        let timerId;
        const guard = new Promise((_, reject) => {
            timerId = setTimeout(() => reject({ code: 3 }), 11000);
        });
        try {
            return await Promise.race([attemptLookup(), guard]);
        } finally {
            clearTimeout(timerId);
        }
    }

    return await attemptLookup();
}

function getGeolocationErrorMessage(err) {
    if (!err || err.code === 'UNSUPPORTED') {
        return 'Tu navegador no soporta geolocalización GPS.';
    }
    if (err.code === 'INSECURE_CONTEXT' || window.isSecureContext === false) {
        return 'En celular por HTTP sin candado el navegador bloquea el GPS (requiere HTTPS o localhost).';
    }
    if (err.code === 1) {
        const msg = String(err.message || '').toLowerCase();
        if (msg.includes('secure')) {
            return 'El navegador exige HTTPS o localhost para usar el GPS.';
        }
        return 'Windows o el navegador bloqueó la ubicación (revisa Privacidad -> Ubicación).';
    }
    if (err.code === 2) {
        return 'Tu navegador/Windows no devolvió coordenadas GPS.';
    }
    if (err.code === 3) {
        return 'Tiempo de espera agotado buscando GPS.';
    }
    return 'No se pudo obtener tu ubicación GPS.';
}

async function geolocateUser() {
    if (!navigator.geolocation) {
        showToast('Tu navegador no soporta geolocalización', 'error');
        return;
    }
    showToast('Obteniendo tu ubicación...');
    try {
        const pos = await getReliableCurrentPosition();
        const { latitude, longitude } = pos.coords;
        const distFromMazatlan = calculateDistanceMeters(latitude, longitude, 23.2329, -106.4062);

        if (distFromMazatlan > 60000) {
            if (mapInstance && typeof MAP_CENTER !== 'undefined') {
                mapInstance.setView(MAP_CENTER, typeof DEFAULT_ZOOM !== 'undefined' ? DEFAULT_ZOOM : 13);
            }
            showToast('Tu navegador/Windows ubicó fuera de Mazatlán. Revisa "Ubicación predeterminada" o usa el buscador.', 'error');
            return;
        }

        if (mapInstance) {
            mapInstance.setView([latitude, longitude], 16);
            setUserLocationMarker(latitude, longitude, 'Tu ubicación');
        }
        showToast('Ubicación encontrada');
    } catch (err) {
        showToast(getGeolocationErrorMessage(err), 'error');
    }
}

// ----------------------------------------------------------
// EVENT LISTENERS
// ----------------------------------------------------------

let _googleGsiInitializedClientId = null;

async function handleGoogleCredentialResponse(response) {
    if (!response || !response.credential) return;
    const ok = await Auth.loginWithGoogle(response.credential);
    if (ok) {
        const loginModal = document.getElementById('login-modal');
        const registerModal = document.getElementById('register-modal');
        const loginErr = document.getElementById('login-error-banner');
        const regErr = document.getElementById('register-error-banner');
        if (loginErr) loginErr.style.display = 'none';
        if (regErr) regErr.style.display = 'none';
        if (loginModal) loginModal.style.display = 'none';
        if (registerModal) registerModal.style.display = 'none';
    }
}

function renderGoogleSignInButtons(clientId, retry = 0) {
    if (!clientId) return;
    const gId = window.google && window.google.accounts && window.google.accounts.id;
    if (!gId) {
        if (retry < 15) {
            setTimeout(() => renderGoogleSignInButtons(clientId, retry + 1), 300);
        }
        return;
    }
    if (_googleGsiInitializedClientId !== clientId) {
        gId.initialize({
            client_id: clientId,
            callback: handleGoogleCredentialResponse,
            auto_select: false
        });
        _googleGsiInitializedClientId = clientId;
    }
    ['google-signin-btn-login', 'google-signin-btn-register'].forEach((id) => {
        const el = document.getElementById(id);
        if (!el || el.dataset.renderedClientId === clientId) return;
        el.innerHTML = '';
        gId.renderButton(el, {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            locale: 'es_419',
            width: 310
        });
        el.dataset.renderedClientId = clientId;
    });
}

async function initGoogleAuthIntegration({ forceConfig = false } = {}) {
    try {
        if (forceConfig || !window._authConfigCache) {
            window._authConfigCache = await Api.getAuthConfig();
        }
        const cfg = window._authConfigCache || {};
        const hasGoogle = Boolean(cfg.googleEnabled && cfg.googleClientId);
        const forceClassicPwd = new URLSearchParams(window.location.search).get('passwordLogin') === '1';
        const googleOnlyMode = hasGoogle && !forceClassicPwd;
        window._googleOnlyAuthMode = googleOnlyMode;

        const loginSec = document.getElementById('google-login-section');
        const loginDivider = loginSec ? loginSec.querySelector('.auth-divider') : null;
        const loginFormEl = document.getElementById('login-form');
        const loginFooter = document.querySelector('#login-modal .form-footer');
        const loginSubtitle = document.querySelector('#login-modal .auth-subtitle');

        const regSec = document.getElementById('google-register-section');
        const regDivider = document.getElementById('google-register-divider');
        const regForm = document.getElementById('register-form');
        const regGoogleOnlyNote = document.getElementById('register-google-only-note');

        if (loginSec) loginSec.style.display = hasGoogle ? 'flex' : 'none';
        if (loginDivider) loginDivider.style.display = googleOnlyMode ? 'none' : 'flex';
        if (loginFormEl) loginFormEl.style.display = googleOnlyMode ? 'none' : 'flex';
        if (loginFooter) loginFooter.style.display = googleOnlyMode ? 'none' : 'block';
        if (loginSubtitle) {
            loginSubtitle.textContent = googleOnlyMode
                ? tUi('login_sub_google')
                : tUi('login_sub_default');
        }

        if (regSec) regSec.style.display = hasGoogle ? 'flex' : 'none';
        if (regDivider) regDivider.style.display = googleOnlyMode ? 'none' : 'flex';
        if (regForm) regForm.style.display = googleOnlyMode ? 'none' : 'flex';
        if (regGoogleOnlyNote) regGoogleOnlyNote.style.display = googleOnlyMode ? 'block' : 'none';

        if (hasGoogle) {
            renderGoogleSignInButtons(cfg.googleClientId);
        }
    } catch (_) {}
}

function setupEventListeners() {
    document.querySelectorAll('.lang-switch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (window.DonRuteroI18n && typeof window.DonRuteroI18n.setLang === 'function') {
                window.DonRuteroI18n.setLang(btn.dataset.lang);
                if (typeof window.updateFilterScrollHints === 'function') {
                    requestAnimationFrame(window.updateFilterScrollHints);
                }
            }
        });
    });

    // Sidebar toggle -> Abre el Menú Principal Drawer
    const sidebarToggle = document.getElementById('sidebar-toggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => toggleMainMenu(true));
    }

    const closeMenuBtn = document.getElementById('close-menu-btn');
    if (closeMenuBtn) closeMenuBtn.addEventListener('click', () => toggleMainMenu(false));

    const menuBackdrop = document.getElementById('menu-backdrop');
    if (menuBackdrop) menuBackdrop.addEventListener('click', () => toggleMainMenu(false));

    const menuAuthCard = document.getElementById('menu-auth-card');
    if (menuAuthCard) {
        menuAuthCard.addEventListener('click', () => {
            toggleMainMenu(false);
            if (Auth.user) {
                if (confirm('¿Deseas cerrar sesión?')) Auth.logout();
            } else {
                const lModal = document.getElementById('login-modal');
                if (lModal) lModal.style.display = 'flex';
            }
        });
    }

    const infoClose = document.getElementById('info-close');
    const infoBtn = document.getElementById('info-modal-btn');
    const infoModal = document.getElementById('info-modal');
    if (infoClose && infoModal) infoClose.addEventListener('click', () => { infoModal.style.display = 'none'; });
    if (infoBtn && infoModal) infoBtn.addEventListener('click', () => { infoModal.style.display = 'none'; });

    document.querySelectorAll('[data-legal-modal]').forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            showMenuModal(el.getAttribute('data-legal-modal'));
        });
    });

    const btnNotificaciones = document.getElementById('btn-notificaciones');
    const notificationsModal = document.getElementById('notifications-modal');
    const notificationsClose = document.getElementById('notifications-close');
    const notificationsReportBtn = document.getElementById('notifications-report-btn');
    
    if (btnNotificaciones && notificationsModal) {
        btnNotificaciones.addEventListener('click', () => {
            notificationsModal.style.display = 'flex';
            loadLivePulse();
        });
        notificationsModal.addEventListener('click', (e) => {
            if (e.target === notificationsModal) notificationsModal.style.display = 'none';
        });
    }
    if (notificationsClose && notificationsModal) {
        notificationsClose.addEventListener('click', () => notificationsModal.style.display = 'none');
    }

    const reportClose = document.getElementById('report-close');
    const reportModal = document.getElementById('report-modal');
    const reportForm = document.getElementById('report-form');
    if (notificationsReportBtn && notificationsModal && reportModal) {
        notificationsReportBtn.addEventListener('click', () => {
            notificationsModal.style.display = 'none';
            reportModal.style.display = 'flex';
        });
    }
    if (reportClose && reportModal) reportClose.addEventListener('click', () => { reportModal.style.display = 'none'; });
    if (reportForm) {
        reportForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const typeEl = document.getElementById('report-type');
            const routeEl = document.getElementById('report-route');
            const descEl = document.getElementById('report-desc');
            const submitBtn = reportForm.querySelector('button[type="submit"]');

            const type = typeEl ? typeEl.value : 'general';
            const route = routeEl ? routeEl.value.trim() : '';
            const description = descEl ? descEl.value.trim() : '';

            if (route.length < 2) {
                showToast('Indica la ruta, colonia o lugar del reporte.', 'error');
                return;
            }
            if (description.length < 5) {
                showToast('Describe un poco más el detalle (mínimo 5 caracteres).', 'error');
                return;
            }

            const prevLabel = submitBtn ? submitBtn.textContent : '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Enviando...';
            }

            try {
                await Api.submitReport({ type, route, description });
                if (reportModal) reportModal.style.display = 'none';
                reportForm.reset();
                showToast('¡Reporte guardado! Lo revisaremos en el panel de administración.');
            } catch (err) {
                showToast(err.message || 'Error al enviar el reporte', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = prevLabel || 'Enviar reporte';
                }
            }
        });
    }

    // Inicializar listeners del Planificador Inteligente ("¿Cómo Llego?")
    if (typeof setupTripPlannerListeners === 'function') setupTripPlannerListeners();

    // Search & Autocomplete
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('btn-clear-search');
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => clearSearchedLocation());
    }
    if (searchInput) {
        attachDebouncedInputListener(searchInput, {
            onImmediate: (val) => {
                window.currentSearchLocation = null;
                if (!val.trim() && window._tempColoniaMarker && mapInstance) {
                    mapInstance.removeLayer(window._tempColoniaMarker);
                    window._tempColoniaMarker = null;
                    if (typeof clearSearchRadiusCircle === 'function') clearSearchRadiusCircle();
                }
                updateClearSearchBtn();
            },
            onEmpty: () => filterRoutes(''),
            onDebounced: (val) => filterRoutes(val)
        });
        searchInput.addEventListener('focus', () => {
            if (isMobileViewport()) setMobileSheetState('full');
            if (searchInput.value.trim().length >= 1) renderSearchSuggestions(searchInput.value);
        });
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const dropdown = document.getElementById('search-suggestions');
                if (dropdown) dropdown.style.display = 'none';
            }
        });
    }
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            const dropdown = document.getElementById('search-suggestions');
            if (dropdown) dropdown.style.display = 'none';
        }
    });

    // Close detail
    const closeBtn = document.getElementById('close-detail-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeDetailPanel);

    // Multi-route compare bar
    const compareToggleBtn = document.getElementById('btn-toggle-compare-mode');
    const compareClearBtn = document.getElementById('btn-clear-compare');
    const compareExitBtn = document.getElementById('btn-exit-compare');
    if (compareToggleBtn) compareToggleBtn.addEventListener('click', () => toggleCompareMode());
    if (compareClearBtn) compareClearBtn.addEventListener('click', clearComparedRoutes);
    if (compareExitBtn) compareExitBtn.addEventListener('click', () => toggleCompareMode(false));

    // Filter pills + indicador de scroll horizontal
    const filterPillsEl = document.getElementById('filter-pills-list');
    const prevScrollBtn = document.getElementById('filter-scroll-prev');
    const nextScrollBtn = document.getElementById('filter-scroll-next');
    const updateFilterScrollHints = () => {
        if (!filterPillsEl) return;
        const maxScroll = filterPillsEl.scrollWidth - filterPillsEl.clientWidth;
        if (prevScrollBtn) prevScrollBtn.classList.toggle('visible', filterPillsEl.scrollLeft > 8);
        if (nextScrollBtn) nextScrollBtn.classList.toggle('visible', maxScroll > 8 && filterPillsEl.scrollLeft < maxScroll - 6);
    };
    window.updateFilterScrollHints = updateFilterScrollHints;
    if (filterPillsEl) {
        filterPillsEl.addEventListener('scroll', updateFilterScrollHints, { passive: true });
        window.addEventListener('resize', updateFilterScrollHints);
        if (prevScrollBtn) prevScrollBtn.addEventListener('click', () => filterPillsEl.scrollBy({ left: -140, behavior: 'smooth' }));
        if (nextScrollBtn) nextScrollBtn.addEventListener('click', () => filterPillsEl.scrollBy({ left: 140, behavior: 'smooth' }));
        requestAnimationFrame(updateFilterScrollHints);
    }

    document.querySelectorAll('.pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const dropdown = document.getElementById('search-suggestions');
            if (dropdown) dropdown.style.display = 'none';
            document.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            currentFilter = pill.dataset.filter || 'all';
            updateRouteDisplay();
        });
    });

    // Toggle Lugares
    const toggleLugares = document.getElementById('toggle-lugares-btn');
    if (toggleLugares) {
        toggleLugares.addEventListener('click', () => {
            toggleLugares.classList.toggle('active');
            const text = toggleLugares.querySelector('.toggle-text');
            if (text) text.textContent = toggleLugares.classList.contains('active') ? 'ON' : 'OFF';
            // Future: toggle POI markers on map
        });
    }

    const STRONG_PWD_MSG = 'La contraseña debe tener mínimo 8 caracteres, 1 mayúscula, 1 minúscula, 1 número y 1 símbolo.';

    function validateStrongPasswordClient(pwd) {
        const s = String(pwd || '');
        const checks = {
            len: s.length >= 8 && s.length <= 128,
            upper: /[A-ZÁÉÍÓÚÜÑ]/.test(s),
            lower: /[a-záéíóúüñ]/.test(s),
            digit: /\d/.test(s),
            symbol: /[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s]/.test(s)
        };
        return {
            ok: checks.len && checks.upper && checks.lower && checks.digit && checks.symbol,
            checks
        };
    }

    function renderPasswordChecklist(containerEl, pwd) {
        if (!containerEl) return;
        const { checks } = validateStrongPasswordClient(pwd);
        const rules = [
            { key: 'len', label: tUi('pwd_len', null, '8+ caracteres') },
            { key: 'upper', label: tUi('pwd_upper', null, '1 mayúscula') },
            { key: 'lower', label: tUi('pwd_lower', null, '1 minúscula') },
            { key: 'digit', label: tUi('pwd_digit', null, '1 número') },
            { key: 'symbol', label: tUi('pwd_symbol', null, '1 símbolo (!@#)') }
        ];
        containerEl.innerHTML = '';
        rules.forEach((rule) => {
            const chip = document.createElement('span');
            chip.className = `pwd-rule${checks[rule.key] ? ' ok' : ''}`;
            chip.textContent = `${checks[rule.key] ? '✓ ' : ''}${rule.label}`;
            containerEl.appendChild(chip);
        });
    }

    function bindPasswordChecklist(inputEl, containerEl) {
        if (!inputEl || !containerEl) return;
        renderPasswordChecklist(containerEl, inputEl.value);
        inputEl.addEventListener('input', () => renderPasswordChecklist(containerEl, inputEl.value));
    }

    function showAuthBanner(bannerEl, textEl, message, displayMode = 'flex') {
        if (textEl) textEl.textContent = message;
        if (bannerEl) {
            bannerEl.style.display = displayMode;
            if (typeof bannerEl.scrollIntoView === 'function') {
                bannerEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }

    async function withButtonLoading(btn, loadingText, asyncFn) {
        if (!btn) {
            return await asyncFn();
        }
        if (btn.dataset.loading === '1') return;
        const originalNodes = Array.from(btn.childNodes);
        const wasDisabled = btn.disabled;
        btn.dataset.loading = '1';
        btn.disabled = true;
        btn.classList.add('is-loading');

        const spinner = document.createElement('span');
        spinner.className = 'btn-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.textContent = loadingText || 'Cargando...';
        btn.innerHTML = '';
        btn.appendChild(spinner);
        btn.appendChild(label);

        try {
            return await asyncFn();
        } finally {
            delete btn.dataset.loading;
            btn.disabled = wasDisabled;
            btn.classList.remove('is-loading');
            btn.innerHTML = '';
            originalNodes.forEach((n) => btn.appendChild(n));
        }
    }

    async function handleResendWithCooldown(linkEl, asyncFn, cooldownSec = 20) {
        if (!linkEl || linkEl.dataset.busy === '1') return;
        const originalText = linkEl.dataset.origText || linkEl.textContent;
        linkEl.dataset.origText = originalText;
        linkEl.dataset.busy = '1';
        linkEl.classList.add('auth-resend-disabled');
        linkEl.textContent = 'Enviando nuevo código...';

        let ok = false;
        try {
            await asyncFn();
            ok = true;
        } finally {
            if (!ok) {
                delete linkEl.dataset.busy;
                linkEl.classList.remove('auth-resend-disabled');
                linkEl.textContent = originalText;
            }
        }

        let remaining = cooldownSec;
        linkEl.textContent = `Reenviar disponible en ${remaining}s`;
        const timer = setInterval(() => {
            remaining -= 1;
            if (!document.body.contains(linkEl) || remaining <= 0) {
                clearInterval(timer);
                delete linkEl.dataset.busy;
                linkEl.classList.remove('auth-resend-disabled');
                linkEl.textContent = originalText;
                return;
            }
            linkEl.textContent = `Reenviar disponible en ${remaining}s`;
        }, 1000);
    }

    const COMMON_EMAIL_DOMAIN_TYPOS = {
        'gmial.com': 'gmail.com',
        'gmal.com': 'gmail.com',
        'gamil.com': 'gmail.com',
        'gnail.com': 'gmail.com',
        'gmail.con': 'gmail.com',
        'gmail.comm': 'gmail.com',
        'gmail.com.mx': 'gmail.com',
        'gmail.mx': 'gmail.com',
        'hotmal.com': 'hotmail.com',
        'hotnail.com': 'hotmail.com',
        'hotmail.con': 'hotmail.com',
        'outlok.com': 'outlook.com',
        'outloo.com': 'outlook.com',
        'outlook.con': 'outlook.com',
        'yaho.com': 'yahoo.com',
        'yahoo.con': 'yahoo.com',
        'iclod.com': 'icloud.com',
        'icloud.con': 'icloud.com',
        'upsin.edu': 'upsin.edu.mx',
        'upsin.mx': 'upsin.edu.mx'
    };

    function detectEmailTypo(rawEmail) {
        const email = String(rawEmail || '').trim().toLowerCase();
        const atIdx = email.lastIndexOf('@');
        if (atIdx < 1 || atIdx === email.length - 1) return null;
        const local = email.slice(0, atIdx);
        const domain = email.slice(atIdx + 1);
        if (COMMON_EMAIL_DOMAIN_TYPOS[domain]) {
            return `${local}@${COMMON_EMAIL_DOMAIN_TYPOS[domain]}`;
        }
        if (domain.endsWith('.con')) {
            return `${local}@${domain.slice(0, -4)}.com`;
        }
        if (domain.endsWith('.comm')) {
            return `${local}@${domain.slice(0, -5)}.com`;
        }
        return null;
    }

    function bindEmailTypoHint(inputEl, hintEl, confirmEl = null) {
        if (!inputEl || !hintEl) return;
        const refresh = () => {
            const suggested = detectEmailTypo(inputEl.value);
            if (!suggested) {
                hintEl.style.display = 'none';
                hintEl.innerHTML = '';
                return;
            }
            hintEl.innerHTML = '';
            const span = document.createElement('span');
            span.textContent = `¿Quisiste decir ${suggested}?`;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'auth-typo-btn';
            btn.textContent = 'Corregir';
            btn.addEventListener('click', () => {
                inputEl.value = suggested;
                if (confirmEl && confirmEl.value.trim()) {
                    confirmEl.value = suggested;
                }
                hintEl.style.display = 'none';
                inputEl.focus();
            });
            hintEl.appendChild(span);
            hintEl.appendChild(btn);
            hintEl.style.display = 'flex';
        };
        inputEl.addEventListener('input', refresh);
        inputEl.addEventListener('blur', refresh);
    }

    // User badge (account modal & logout)
    const userBadge = document.getElementById('user-badge');
    const accountModal = document.getElementById('account-modal');
    const accountClose = document.getElementById('account-close');
    const accountLogoutBtn = document.getElementById('account-logout-btn');
    const btnToggleEditProfile = document.getElementById('btn-toggle-edit-profile');
    const editProfileForm = document.getElementById('edit-profile-form');
    const editProfileErr = document.getElementById('edit-profile-error');
    const editUsernameInput = document.getElementById('edit-username-input');
    const btnToggleChangePwd = document.getElementById('btn-toggle-change-pwd');
    const changePwdForm = document.getElementById('change-password-form');
    const changePwdErr = document.getElementById('change-pwd-error');
    const newPwdInput = document.getElementById('new-password-input');
    const changePwdRules = document.getElementById('change-pwd-rules');
    const btnToggleDeleteAccount = document.getElementById('btn-toggle-delete-account');
    const deleteAccountBox = document.getElementById('delete-account-box');
    const btnConfirmDeleteAccount = document.getElementById('btn-confirm-delete-account');
    const btnCancelDeleteAccount = document.getElementById('btn-cancel-delete-account');
    bindPasswordChecklist(newPwdInput, changePwdRules);
    
    function resetAccountModalForms() {
        if (editProfileForm) {
            editProfileForm.style.display = 'none';
        }
        if (editProfileErr) {
            editProfileErr.textContent = '';
            editProfileErr.style.display = 'none';
        }
        if (changePwdForm) {
            changePwdForm.reset();
            changePwdForm.style.display = 'none';
        }
        if (changePwdErr) {
            changePwdErr.textContent = '';
            changePwdErr.style.display = 'none';
        }
        if (deleteAccountBox) {
            deleteAccountBox.style.display = 'none';
        }
        renderPasswordChecklist(changePwdRules, '');
    }

    function populateAccountModalInfo() {
        const titleEl = document.getElementById('account-username');
        const rolePillEl = document.getElementById('account-role-pill');
        const emailEl = document.getElementById('account-email');
        const createdEl = document.getElementById('account-created-at');
        const u = Auth.user || {};

        if (titleEl && u.username) {
            titleEl.textContent = u.username;
        }
        if (rolePillEl) {
            rolePillEl.style.display = u.role === 'ROLE_ADMIN' ? 'inline-flex' : 'none';
        }
        if (emailEl) {
            emailEl.textContent = u.email || 'Sin correo vinculado';
        }
        if (createdEl) {
            if (u.createdAtMs) {
                try {
                    createdEl.textContent = new Date(Number(u.createdAtMs)).toLocaleDateString('es-MX', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                    });
                } catch (_) {
                    createdEl.textContent = 'Cuenta activa';
                }
            } else {
                createdEl.textContent = 'Cuenta activa';
            }
        }
        if (editUsernameInput && u.username) {
            editUsernameInput.value = u.username;
        }
        if (btnToggleEditProfile) {
            const isBaseAdmin = String(u.username || '').toLowerCase() === 'admin';
            btnToggleEditProfile.style.display = isBaseAdmin ? 'none' : 'flex';
        }
        if (btnToggleChangePwd) {
            btnToggleChangePwd.style.display = window._googleOnlyAuthMode ? 'none' : 'flex';
        }
        if (btnToggleDeleteAccount) {
            const isBaseAdmin = String(u.username || '').toLowerCase() === 'admin';
            btnToggleDeleteAccount.style.display = isBaseAdmin ? 'none' : 'inline-block';
        }
    }

    if (userBadge && accountModal) {
        userBadge.addEventListener('click', () => {
            resetAccountModalForms();
            populateAccountModalInfo();
            accountModal.style.display = 'flex';
        });
    }
    if (accountClose && accountModal) {
        accountClose.addEventListener('click', () => {
            resetAccountModalForms();
            accountModal.style.display = 'none';
        });
    }
    if (btnToggleEditProfile && editProfileForm) {
        btnToggleEditProfile.addEventListener('click', () => {
            const isOpen = editProfileForm.style.display === 'flex';
            editProfileForm.style.display = isOpen ? 'none' : 'flex';
            if (editProfileErr) editProfileErr.style.display = 'none';
            if (!isOpen && editUsernameInput && Auth.user?.username) {
                editUsernameInput.value = Auth.user.username;
                editUsernameInput.focus();
            }
        });
    }
    if (editProfileForm) {
        editProfileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (editProfileErr) editProfileErr.style.display = 'none';
            const nextUsername = editUsernameInput ? editUsernameInput.value.trim() : '';
            if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(nextUsername)) {
                showAuthBanner(
                    editProfileErr,
                    editProfileErr,
                    'El usuario debe tener entre 3 y 30 caracteres (solo letras, números, . _ o -, sin espacios ni acentos).',
                    'block'
                );
                return;
            }
            const submitBtn = editProfileForm.querySelector('button[type="submit"]');
            await withButtonLoading(submitBtn, 'Guardando...', async () => {
                try {
                    const res = await Api.updateProfile(nextUsername);
                    if (res.token) localStorage.setItem('token', res.token);
                    localStorage.setItem('username', res.username);
                    localStorage.setItem('role', res.role);
                    Auth.user = {
                        username: res.username,
                        role: res.role,
                        email: res.email || '',
                        createdAtMs: res.createdAtMs || null
                    };
                    Auth.updateUI();
                    populateAccountModalInfo();
                    editProfileForm.style.display = 'none';
                    showToast(res.message || 'Nombre de usuario actualizado');
                } catch (err) {
                    showAuthBanner(editProfileErr, editProfileErr, err.message || 'No se pudo actualizar tu nombre.', 'block');
                }
            });
        });
    }
    if (btnToggleChangePwd && changePwdForm) {
        btnToggleChangePwd.addEventListener('click', () => {
            const isOpen = changePwdForm.style.display === 'flex';
            changePwdForm.style.display = isOpen ? 'none' : 'flex';
            if (changePwdErr) changePwdErr.style.display = 'none';
            renderPasswordChecklist(changePwdRules, newPwdInput ? newPwdInput.value : '');
        });
    }
    if (changePwdForm) {
        changePwdForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (changePwdErr) changePwdErr.style.display = 'none';
            const curr = document.getElementById('current-password-input').value;
            const next = newPwdInput.value;
            const conf = document.getElementById('confirm-new-password-input').value;

            if (!validateStrongPasswordClient(next).ok) {
                showAuthBanner(changePwdErr, changePwdErr, STRONG_PWD_MSG, 'block');
                return;
            }
            if (next !== conf) {
                showAuthBanner(changePwdErr, changePwdErr, 'Las nuevas contraseñas no coinciden.', 'block');
                return;
            }
            const submitBtn = changePwdForm.querySelector('button[type="submit"]');
            await withButtonLoading(submitBtn, 'Guardando...', async () => {
                try {
                    await Api.changePassword(curr, next);
                    resetAccountModalForms();
                    accountModal.style.display = 'none';
                    showToast('Contraseña actualizada correctamente');
                } catch (err) {
                    showAuthBanner(changePwdErr, changePwdErr, err.message || 'No se pudo actualizar la contraseña.', 'block');
                }
            });
        });
    }
    if (btnToggleDeleteAccount && deleteAccountBox) {
        btnToggleDeleteAccount.addEventListener('click', () => {
            deleteAccountBox.style.display = deleteAccountBox.style.display === 'flex' ? 'none' : 'flex';
        });
    }
    if (btnCancelDeleteAccount && deleteAccountBox) {
        btnCancelDeleteAccount.addEventListener('click', () => {
            deleteAccountBox.style.display = 'none';
        });
    }
    if (btnConfirmDeleteAccount && accountModal) {
        btnConfirmDeleteAccount.addEventListener('click', async () => {
            await withButtonLoading(btnConfirmDeleteAccount, 'Eliminando...', async () => {
                try {
                    const res = await Api.deleteAccount();
                    resetAccountModalForms();
                    accountModal.style.display = 'none';
                    Auth.logout();
                    showToast(res.message || 'Cuenta eliminada');
                } catch (err) {
                    showToast(err.message || 'No se pudo eliminar la cuenta', 'error');
                }
            });
        });
    }
    if (accountLogoutBtn && accountModal) {
        accountLogoutBtn.addEventListener('click', () => {
            resetAccountModalForms();
            accountModal.style.display = 'none';
            Auth.logout();
        });
    }

    // Admin button
    const adminBtn = document.getElementById('admin-btn');
    if (adminBtn) adminBtn.addEventListener('click', () => { window.location.href = 'admin.html'; });

    // Geolocation FAB
    const fabLocation = document.getElementById('fab-location');
    if (fabLocation) fabLocation.addEventListener('click', geolocateUser);

    // Login modal
    const loginBtn = document.getElementById('login-btn');
    const loginModal = document.getElementById('login-modal');
    const loginClose = document.getElementById('login-close');
    const loginForm = document.getElementById('login-form');
    const loginErrorBanner = document.getElementById('login-error-banner');
    const loginErrorText = document.getElementById('login-error-text');

    if (loginBtn) loginBtn.addEventListener('click', () => { 
        if (loginErrorBanner) loginErrorBanner.style.display = 'none';
        loginModal.style.display = 'flex';
        initGoogleAuthIntegration();
    });
    if (loginClose) loginClose.addEventListener('click', () => { loginModal.style.display = 'none'; });

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (loginErrorBanner) loginErrorBanner.style.display = 'none';
            const u = document.getElementById('login-username').value.trim();
            const p = document.getElementById('login-password').value;
            if (!u || !p) {
                showAuthBanner(loginErrorBanner, loginErrorText, 'Por favor ingresa usuario o correo y contraseña');
                return;
            }
            const submitBtn = loginForm.querySelector('button[type="submit"]');
            await withButtonLoading(submitBtn, 'Iniciando sesión...', async () => {
                try {
                    const success = await Auth.login(u, p);
                    if (success) { 
                        loginModal.style.display = 'none'; 
                        loginForm.reset(); 
                    } else {
                        showAuthBanner(loginErrorBanner, loginErrorText, 'Usuario o contraseña incorrectos');
                    }
                } catch (err) {
                    showAuthBanner(loginErrorBanner, loginErrorText, err.message || 'Error al iniciar sesión');
                }
            });
        });
    }

    // Register modal (2 Pasos)
    const registerModal = document.getElementById('register-modal');
    const registerClose = document.getElementById('register-close');
    const registerForm = document.getElementById('register-form');
    const verifyForm = document.getElementById('verify-form');
    const openRegister = document.getElementById('open-register');
    const openLogin = document.getElementById('open-login');
    const step1Container = document.getElementById('register-step-1-form');
    const step2Container = document.getElementById('register-step-2-code');
    const regErrorBanner = document.getElementById('register-error-banner');
    const regErrorText = document.getElementById('register-error-text');
    const verifyErrorBanner = document.getElementById('verify-error-banner');
    const verifyErrorText = document.getElementById('verify-error-text');
    const regSubmitBtn = document.getElementById('register-submit-btn');
    const regEmailInput = document.getElementById('register-email');
    const regConfirmEmailInput = document.getElementById('register-confirm-email');
    const regEmailHint = document.getElementById('register-email-hint');
    const regUsernameInput = document.getElementById('register-username');
    const regUsernameNote = document.getElementById('register-username-note');
    const regPasswordInput = document.getElementById('register-password');
    const regPwdRules = document.getElementById('register-pwd-rules');

    bindEmailTypoHint(regEmailInput, regEmailHint, regConfirmEmailInput);
    bindPasswordChecklist(regPasswordInput, regPwdRules);
    if (regUsernameInput && regUsernameNote) {
        regUsernameInput.addEventListener('input', () => {
            const val = regUsernameInput.value;
            const hasInvalid = /\s|[^a-zA-Z0-9_.-]/.test(val);
            regUsernameNote.style.color = hasInvalid ? '#DC2626' : '';
            regUsernameNote.textContent = hasInvalid
                ? tUi('reg_user_invalid')
                : tUi('reg_user_note');
        });
    }

    function resetRegisterModal() {
        if (regErrorBanner) regErrorBanner.style.display = 'none';
        if (verifyErrorBanner) verifyErrorBanner.style.display = 'none';
        if (regEmailHint) { regEmailHint.style.display = 'none'; regEmailHint.innerHTML = ''; }
        if (regUsernameNote) {
            regUsernameNote.style.color = '';
            regUsernameNote.textContent = tUi('reg_user_note');
        }
        if (step1Container) step1Container.style.display = 'flex';
        if (step2Container) step2Container.style.display = 'none';
        if (registerForm) registerForm.reset();
        if (verifyForm) verifyForm.reset();
        renderPasswordChecklist(regPwdRules, '');
    }

    if (openRegister) openRegister.addEventListener('click', async (e) => { 
        e.preventDefault(); 
        loginModal.style.display = 'none'; 
        resetRegisterModal();
        registerModal.style.display = 'flex';
        await initGoogleAuthIntegration({ forceConfig: true });
        if (regSubmitBtn) {
            try {
                const cfg = window._authConfigCache || await Api.getAuthConfig();
                if (regSubmitBtn.dataset.loading !== '1') {
                    regSubmitBtn.textContent = (cfg && cfg.requireEmailVerification === false)
                        ? tUi('reg_submit_direct')
                        : tUi('reg_submit_btn');
                }
            } catch (_) {}
        }
    });

    window._refreshI18nDynamicForms = () => {
        if (regPwdRules && regPasswordInput) renderPasswordChecklist(regPwdRules, regPasswordInput.value || '');
        const chPwdRulesEl = document.getElementById('change-pwd-rules');
        const chNewPwdEl = document.getElementById('new-password-input');
        if (chPwdRulesEl && chNewPwdEl) renderPasswordChecklist(chPwdRulesEl, chNewPwdEl.value || '');
        const rstPwdRulesEl = document.getElementById('reset-pwd-rules');
        const rstNewPwdEl = document.getElementById('reset-new-password');
        if (rstPwdRulesEl && rstNewPwdEl) renderPasswordChecklist(rstPwdRulesEl, rstNewPwdEl.value || '');
        if (regUsernameNote && regUsernameInput) {
            const hasInvalid = /\s|[^a-zA-Z0-9_.-]/.test(regUsernameInput.value || '');
            regUsernameNote.textContent = hasInvalid ? tUi('reg_user_invalid') : tUi('reg_user_note');
        }
        if (regSubmitBtn && regSubmitBtn.dataset.loading !== '1') {
            const cfg = window._authConfigCache;
            regSubmitBtn.textContent = (cfg && cfg.requireEmailVerification === false)
                ? tUi('reg_submit_direct')
                : tUi('reg_submit_btn');
        }
        const incFormEl = document.getElementById('pulse-incident-form');
        const incToggleBtn = document.getElementById('toggle-pulse-incident-form');
        if (incFormEl && incToggleBtn) {
            const visible = incFormEl.style.display === 'flex';
            incToggleBtn.textContent = visible ? tUi('close_word') : tUi('notices_report_now');
        }
        const liveListEl = document.getElementById('notifications-live-list');
        if (liveListEl && typeof PulseState !== 'undefined' && Array.isArray(PulseState.activeNotices) && PulseState.activeNotices.length === 0) {
            liveListEl.innerHTML = `<div class="pulse-empty-hint">${escapeUserHtml(tUi('pulse_empty_notices'))}</div>`;
        }
    };
    initGoogleAuthIntegration();
    if (openLogin) openLogin.addEventListener('click', (e) => { 
        e.preventDefault(); 
        registerModal.style.display = 'none'; 
        if (loginErrorBanner) loginErrorBanner.style.display = 'none';
        loginModal.style.display = 'flex'; 
    });
    if (registerClose) registerClose.addEventListener('click', () => { registerModal.style.display = 'none'; });

    // PASO 1: Enviar formulario principal
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (regErrorBanner) regErrorBanner.style.display = 'none';

            const email = regEmailInput.value.trim().toLowerCase();
            const confirmEmail = regConfirmEmailInput ? regConfirmEmailInput.value.trim().toLowerCase() : email;
            const u = regUsernameInput.value.trim();
            const p = regPasswordInput.value;
            const confirmP = document.getElementById('register-confirm-password').value;

            // Validaciones
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
            if (!emailRegex.test(email)) {
                showAuthBanner(regErrorBanner, regErrorText, 'Ingresa un correo electrónico válido');
                return;
            }
            if (email !== confirmEmail) {
                showAuthBanner(regErrorBanner, regErrorText, 'Los correos electrónicos no coinciden. Verifica el dominio (ej. @gmail.com o @upsin.edu.mx).');
                return;
            }
            if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(u)) {
                showAuthBanner(regErrorBanner, regErrorText, 'El usuario debe tener entre 3 y 30 caracteres (sin espacios ni acentos; solo letras, números, . _ -)');
                return;
            }
            if (!validateStrongPasswordClient(p).ok) {
                showAuthBanner(regErrorBanner, regErrorText, STRONG_PWD_MSG);
                return;
            }
            if (p !== confirmP) {
                showAuthBanner(regErrorBanner, regErrorText, 'Las contraseñas no coinciden');
                return;
            }

            await withButtonLoading(regSubmitBtn, 'Enviando código...', async () => {
                try {
                    // Solicitar código de verificación al backend (en Beta sin correo, registra directo)
                    const res = await Api.sendVerificationCode(email);
                    if (res && res.skipVerification) {
                        await Api.register(email, u, p, '');
                        showToast('¡Cuenta creada con éxito! Ya puedes iniciar sesión.');
                        registerModal.style.display = 'none';
                        resetRegisterModal();
                        if (loginErrorBanner) loginErrorBanner.style.display = 'none';
                        loginModal.style.display = 'flex';
                        return;
                    }

                    window._tempRegEmail = email;
                    window._tempRegUsername = u;
                    window._tempRegPassword = p;

                    // Pasar al Paso 2
                    step1Container.style.display = 'none';
                    step2Container.style.display = 'flex';
                    const emailDisplay = document.getElementById('register-email-display');
                    if (emailDisplay) emailDisplay.textContent = email;

                    if (res && res.code) {
                        showToast(`📲 Local: Tu código para ${email} es ${res.code}`);
                    } else {
                        showToast('Código de verificación enviado a tu correo.');
                    }
                } catch (err) {
                    showAuthBanner(regErrorBanner, regErrorText, err.message || 'Error al validar el correo');
                }
            });
        });
    }

    // PASO 2: Verificar código en el servidor y crear cuenta
    if (verifyForm) {
        verifyForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (verifyErrorBanner) verifyErrorBanner.style.display = 'none';

            const codeInput = document.getElementById('register-code-input').value.trim();
            if (!/^\d{6}$/.test(codeInput)) {
                showAuthBanner(verifyErrorBanner, verifyErrorText, 'Ingresa un código de 6 dígitos');
                return;
            }

            const verifyBtn = verifyForm.querySelector('button[type="submit"]');
            await withButtonLoading(verifyBtn, 'Verificando...', async () => {
                try {
                    const res = await Api.register(
                        window._tempRegEmail,
                        window._tempRegUsername,
                        window._tempRegPassword,
                        codeInput
                    );
                    if (res) {
                        showToast('¡Cuenta creada y verificada con éxito! Ya puedes iniciar sesión.');
                        registerModal.style.display = 'none';
                        resetRegisterModal();
                        if (loginErrorBanner) loginErrorBanner.style.display = 'none';
                        loginModal.style.display = 'flex';
                    }
                } catch (err) {
                    showAuthBanner(verifyErrorBanner, verifyErrorText, err.message || 'Código incorrecto o error al crear la cuenta');
                }
            });
        });
    }

    const resendLink = document.getElementById('resend-code-link');
    if (resendLink) {
        resendLink.addEventListener('click', async (e) => {
            e.preventDefault();
            await handleResendWithCooldown(resendLink, async () => {
                try {
                    const res = await Api.sendVerificationCode(window._tempRegEmail);
                    if (res && res.code) {
                        showToast(`📲 Local: Nuevo código enviado: ${res.code}`);
                    } else {
                        showToast('Nuevo código enviado a tu correo.');
                    }
                } catch (err) {
                    showToast(err.message, 'error');
                    throw err;
                }
            });
        });
    }

    const backStep1 = document.getElementById('back-to-step-1');
    if (backStep1) {
        backStep1.addEventListener('click', (e) => {
            e.preventDefault();
            step2Container.style.display = 'none';
            step1Container.style.display = 'flex';
            if (regErrorBanner) regErrorBanner.style.display = 'none';
        });
    }

    // Forgot Password modal (2 pasos reales)
    const forgotModal = document.getElementById('forgot-modal');
    const forgotClose = document.getElementById('forgot-close');
    const forgotForm = document.getElementById('forgot-form');
    const resetPwdForm = document.getElementById('reset-password-form');
    const forgotStep1 = document.getElementById('forgot-step-1-email');
    const forgotStep2 = document.getElementById('forgot-step-2-reset');
    const forgotEmailInput = document.getElementById('forgot-email');
    const forgotEmailHint = document.getElementById('forgot-email-hint');
    const forgotEmailDisplay = document.getElementById('forgot-email-display');
    const resetNewPwdInput = document.getElementById('reset-new-password');
    const resetPwdRules = document.getElementById('reset-pwd-rules');
    const openForgot = document.getElementById('open-forgot');
    const forgotBackLogin = document.getElementById('forgot-back-login');
    const forgotResendLink = document.getElementById('forgot-resend-code');
    const forgotBackStep1 = document.getElementById('forgot-back-step-1');
    const forgotErrorBanner = document.getElementById('forgot-error-banner');
    const forgotErrorText = document.getElementById('forgot-error-text');
    const forgotSuccessBanner = document.getElementById('forgot-success-banner');
    const forgotSuccessText = document.getElementById('forgot-success-text');

    bindEmailTypoHint(forgotEmailInput, forgotEmailHint);
    bindPasswordChecklist(resetNewPwdInput, resetPwdRules);

    function resetForgotModal() {
        if (forgotErrorBanner) forgotErrorBanner.style.display = 'none';
        if (forgotSuccessBanner) forgotSuccessBanner.style.display = 'none';
        if (forgotEmailHint) { forgotEmailHint.style.display = 'none'; forgotEmailHint.innerHTML = ''; }
        if (forgotStep1) forgotStep1.style.display = 'flex';
        if (forgotStep2) forgotStep2.style.display = 'none';
        if (forgotForm) forgotForm.reset();
        if (resetPwdForm) resetPwdForm.reset();
        renderPasswordChecklist(resetPwdRules, '');
        window._tempResetEmail = '';
    }

    if (openForgot) {
        openForgot.addEventListener('click', (e) => {
            e.preventDefault();
            loginModal.style.display = 'none';
            resetForgotModal();
            forgotModal.style.display = 'flex';
        });
    }
    if (forgotClose) forgotClose.addEventListener('click', () => { forgotModal.style.display = 'none'; });
    if (forgotBackLogin) {
        forgotBackLogin.addEventListener('click', (e) => {
            e.preventDefault();
            forgotModal.style.display = 'none';
            if (loginErrorBanner) loginErrorBanner.style.display = 'none';
            loginModal.style.display = 'flex';
        });
    }
    if (forgotBackStep1) {
        forgotBackStep1.addEventListener('click', (e) => {
            e.preventDefault();
            if (forgotErrorBanner) forgotErrorBanner.style.display = 'none';
            if (forgotSuccessBanner) forgotSuccessBanner.style.display = 'none';
            if (forgotStep2) forgotStep2.style.display = 'none';
            if (forgotStep1) forgotStep1.style.display = 'flex';
        });
    }

    if (forgotForm) {
        forgotForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (forgotErrorBanner) forgotErrorBanner.style.display = 'none';
            if (forgotSuccessBanner) forgotSuccessBanner.style.display = 'none';

            const email = forgotEmailInput.value.trim().toLowerCase();
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
            if (!emailRegex.test(email)) {
                showAuthBanner(forgotErrorBanner, forgotErrorText, 'Ingresa un correo electrónico válido');
                return;
            }

            const forgotBtn = forgotForm.querySelector('button[type="submit"]');
            await withButtonLoading(forgotBtn, 'Enviando código...', async () => {
                try {
                    const res = await Api.forgotPassword(email);
                    window._tempResetEmail = email;
                    if (forgotEmailDisplay) forgotEmailDisplay.textContent = email;
                    if (forgotStep1) forgotStep1.style.display = 'none';
                    if (forgotStep2) forgotStep2.style.display = 'flex';
                    showAuthBanner(forgotSuccessBanner, forgotSuccessText, res.message || 'Código enviado a tu correo.');
                    if (res && res.code) {
                        showToast(`📲 Local: Código de recuperación para ${email}: ${res.code}`);
                    }
                } catch (err) {
                    showAuthBanner(forgotErrorBanner, forgotErrorText, err.message || 'No se pudo enviar el código de recuperación');
                }
            });
        });
    }

    if (forgotResendLink) {
        forgotResendLink.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!window._tempResetEmail) return;
            await handleResendWithCooldown(forgotResendLink, async () => {
                try {
                    const res = await Api.forgotPassword(window._tempResetEmail);
                    if (res && res.code) {
                        showToast(`📲 Local: Nuevo código de recuperación: ${res.code}`);
                    } else {
                        showToast('Nuevo código de recuperación enviado.');
                    }
                } catch (err) {
                    showToast(err.message, 'error');
                    throw err;
                }
            });
        });
    }

    if (resetPwdForm) {
        resetPwdForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (forgotErrorBanner) forgotErrorBanner.style.display = 'none';
            if (forgotSuccessBanner) forgotSuccessBanner.style.display = 'none';

            const code = document.getElementById('reset-code-input').value.trim();
            const newPwd = resetNewPwdInput.value;
            const confirmPwd = document.getElementById('reset-confirm-password').value;

            if (!/^\d{6}$/.test(code)) {
                showAuthBanner(forgotErrorBanner, forgotErrorText, 'Ingresa el código de 6 dígitos');
                return;
            }
            if (!validateStrongPasswordClient(newPwd).ok) {
                showAuthBanner(forgotErrorBanner, forgotErrorText, STRONG_PWD_MSG);
                return;
            }
            if (newPwd !== confirmPwd) {
                showAuthBanner(forgotErrorBanner, forgotErrorText, 'Las contraseñas nuevas no coinciden');
                return;
            }

            const resetBtn = resetPwdForm.querySelector('button[type="submit"]');
            await withButtonLoading(resetBtn, 'Restableciendo...', async () => {
                try {
                    await Api.resetPassword(window._tempResetEmail, code, newPwd);
                    forgotModal.style.display = 'none';
                    resetForgotModal();
                    showToast('Contraseña restablecida con éxito. Ya puedes iniciar sesión.');
                    if (loginErrorBanner) loginErrorBanner.style.display = 'none';
                    loginModal.style.display = 'flex';
                } catch (err) {
                    showAuthBanner(forgotErrorBanner, forgotErrorText, err.message || 'No se pudo restablecer la contraseña');
                }
            });
        });
    }
}

// ----------------------------------------------------------
// LÓGICA DEL MENÚ PRINCIPAL Y MODALES INFORMATIVOS
// ----------------------------------------------------------
const MODAL_SVG_ICONS = {
    guia_app: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.3" y1="15.3" x2="20" y2="20"/></svg>',
    faq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5"/><circle cx="12" cy="17.2" r="0.8" fill="currentColor"/></svg>',
    transporte_mzt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="10" rx="2"/><path d="M17 10h3l1.5 2.5V16H17"/><circle cx="7.5" cy="18" r="1.7"/><circle cx="17.5" cy="18" r="1.7"/></svg>',
    acerca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="9" r="2.3"/></svg>',
    terminos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    privacidad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    legal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
};

function renderHowToUseModalHtml(isEn) {
    if (isEn) {
        return `
            <div class="howto-steps-grid">
                <div class="howto-step-card">
                    <span class="howto-step-num">1</span>
                    <strong>Find a route or stop</strong>
                    <p>Search by neighborhood, place, or tap any stop on the map to see passing buses.</p>
                </div>
                <div class="howto-step-card">
                    <span class="howto-step-num">2</span>
                    <strong>Plan "How to Go"</strong>
                    <p>Set origin &amp; destination to get direct buses or 1-transfer routes with exact fares.</p>
                </div>
                <div class="howto-step-card">
                    <span class="howto-step-num">3</span>
                    <strong>Board right &amp; track</strong>
                    <p>Check whether to stay or cross the street, and turn on "Track onboard" alerts.</p>
                </div>
            </div>
            <details class="faq-accordion" open>
                <summary>Route tools: Favorites, Compare &amp; Guides</summary>
                <div class="faq-accordion-body">Use the star to save favorite routes locally (no account required), toggle <strong>Compare</strong> to view up to 3 routes and transfer corners (⇄), or browse <strong>Guides</strong> for tourist corridors.</div>
            </details>
            <details class="faq-accordion">
                <summary>Live Community Pulse &amp; Road Alerts</summary>
                <div class="faq-accordion-body">Inside a route card, tap <strong>"Just saw one!"</strong> so nearby riders know a bus passed (visible for 15 min). Use the top bell icon to report street closures or check live traffic conditions.</div>
            </details>
        `;
    }
    return `
        <div class="howto-steps-grid">
            <div class="howto-step-card">
                <span class="howto-step-num">1</span>
                <strong>Busca ruta o parada</strong>
                <p>Escribe tu colonia o lugar, toca "Cerca de mí" o pulsa una parada en el mapa.</p>
            </div>
            <div class="howto-step-card">
                <span class="howto-step-num">2</span>
                <strong>Usa "¿Cómo Llego?"</strong>
                <p>Elige origen y destino para ver rutas directas o con transbordo, caminata y tarifa.</p>
            </div>
            <div class="howto-step-card">
                <span class="howto-step-num">3</span>
                <strong>Sube bien y no te pases</strong>
                <p>Sigue las flechas de sentido (si quedas enfrente o de tu lado) y activa "Voy a bordo".</p>
            </div>
        </div>
        <details class="faq-accordion" open>
            <summary>Favoritas, Comparador y Guías rápidas</summary>
            <div class="faq-accordion-body">Guarda rutas en <strong>Favoritas</strong> directo en tu navegador (sin iniciar sesión), compara hasta 3 rutas a la vez para ver cruces (⇄) o abre el filtro <strong>Guías</strong> para traslados turísticos claros.</div>
        </details>
        <details class="faq-accordion">
            <summary>Pulso en vivo ("¡Vi pasar uno!" y Avisos)</summary>
            <div class="faq-accordion-body">En el detalle de cualquier camión puedes tocar <strong>"¡Vi pasar uno!"</strong> para avisar a otros pasajeros (dura 15 min). En la campana de <strong>Avisos</strong> puedes reportar cierres o desvíos: con 3 reportes similares se publica la alerta en el mapa.</div>
        </details>
    `;
}

function renderFaqModalHtml(isEn, rCount, sCount) {
    if (isEn) {
        return `
            <div class="faq-group-title">Routes, Fares &amp; Hours</div>
            <details class="faq-accordion" open>
                <summary>How many routes &amp; stops are mapped?</summary>
                <div class="faq-accordion-body">We cover <strong>${rCount} bus routes</strong> traced street by street and <strong>${sCount}+ verified stops</strong> across Downtown, Malecón, Golden Zone, Marina, Cerritos and neighborhoods.</div>
            </details>
            <details class="faq-accordion">
                <summary>How much is the bus fare in Mazatlán?</summary>
                <div class="faq-accordion-body">Regular cash fare ranges between <strong>$13.00 and $16.00 MXN</strong> (A/C green Alianza buses are usually $15–$16 MXN). Paid in cash directly to the driver—carry small bills or coins!</div>
            </details>
            <details class="faq-accordion">
                <summary>What are bus operating hours?</summary>
                <div class="faq-accordion-body">Most routes start around 5:30 AM and make their last runs between 9:30 PM and 10:30 PM (~8–20 min approx.). On Sundays and holidays, buses may run less frequently or end earlier.</div>
            </details>

            <div class="faq-group-title">Planner, Traffic &amp; Transfers</div>
            <details class="faq-accordion">
                <summary>What if there is no direct bus?</summary>
                <div class="faq-accordion-body">In <strong>How to Go</strong>, Don Rutero also finds 1-transfer options and shows exactly where to get off, whether to cross the street, and which second bus to board.</div>
            </details>
            <details class="faq-accordion">
                <summary>How does the live traffic layer work?</summary>
                <div class="faq-accordion-body">Tap <strong>Traffic</strong> on the map to see real-time corridor flow (Smooth, Moderate, Slow) and road closures/incidents from TomTom Traffic plus rider reports.</div>
            </details>

            <div class="faq-group-title">Accounts &amp; Privacy</div>
            <details class="faq-accordion">
                <summary>Do I need an account to save favorites or plan trips?</summary>
                <div class="faq-accordion-body">No account needed! Favorites, trip planning, live GPS tracking, and guides all work without signing in. Google Sign-In is completely optional.</div>
            </details>
        `;
    }
    return `
        <div class="faq-group-title">Rutas, Tarifas y Horarios</div>
        <details class="faq-accordion" open>
            <summary>¿Cuántas rutas y paradas tiene Don Rutero?</summary>
            <div class="faq-accordion-body">Contamos con <strong>${rCount} rutas trazadas calle por calle</strong> y más de <strong>${sCount} paradas verificadas</strong> en colonias, Centro, Zona Dorada, Marina y Cerritos de Mazatlán.</div>
        </details>
        <details class="faq-accordion">
            <summary>¿Cuánto cuesta el pasaje?</summary>
            <div class="faq-accordion-body">Tarifa general: entre <strong>$13.00 y $16.00 MXN</strong> según la ruta o unidad (tradicional o con aire acondicionado). Tarifa estudiantil: <strong>$3.50 MXN</strong> con credencial vigente o TIIE.</div>
        </details>
        <details class="faq-accordion">
            <summary>¿A qué hora pasan los camiones?</summary>
            <div class="faq-accordion-body">La mayoría inicia alrededor de las ~5:30 AM y realiza sus últimas vueltas entre las 9:30 PM y 10:30 PM, con frecuencias aproximadas de 8 a 20 minutos. En domingos o días festivos pueden espaciarse o terminar antes.</div>
        </details>

        <div class="faq-group-title">Planificador y Tráfico en vivo</div>
        <details class="faq-accordion">
            <summary>¿Qué hago si no hay un camión directo?</summary>
            <div class="faq-accordion-body">En <strong>¿Cómo Llego?</strong> el planificador calcula combinaciones con 1 transbordo e indica exactamente dónde bajar, si cruzar la calle y qué segundo camión tomar.</div>
        </details>
        <details class="faq-accordion">
            <summary>¿Cómo funcionan el tráfico en vivo, "¡Vi pasar uno!" y Avisos?</summary>
            <div class="faq-accordion-body">Activa <strong>Tráfico</strong> en el mapa para ver flujo e incidentes de TomTom y reportes GPS. Además, toca <strong>"¡Vi pasar uno!"</strong> en un camión (dura 15 min) o reporta bloqueos en la campana de Avisos (3 reportes similares activan alerta pública; 2 confirmaciones la retiran).</div>
        </details>

        <div class="faq-group-title">Cuenta y Uso sin registro</div>
        <details class="faq-accordion">
            <summary>¿Necesito iniciar sesión para guardar favoritas o usar la app?</summary>
            <div class="faq-accordion-body">No. Todas las rutas, paradas, Favoritas locales, Guías, el planificador y "Voy a bordo" funcionan gratis y sin cuenta. Iniciar sesión con Google es opcional en un clic.</div>
        </details>
    `;
}

const menuContentData = {
    'guia_app': {
        title: '¿Cómo usar Don Rutero?',
        icon: 'assets/icons/ui_buscar.svg',
        body: ''
    },
    'faq': {
        title: 'Preguntas Frecuentes (FAQ)',
        icon: 'assets/icons/ui_campana.svg',
        body: ''
    },
    'transporte_mzt': {
        title: 'Guía del Transporte en Mazatlán',
        icon: 'assets/icons/ui_camion.svg',
        body: 'En Mazatlán operan principalmente dos agrupaciones urbanas:\n\n• Alianza de Camiones (Verdes / "Puro Sinaloa"):\nUnidades modernas —gran parte con aire acondicionado— que cubren corredores costeros (Malecón, Zona Dorada, Sábalo, Cerritos), Centro y colonias en expansión.\n\n• Águilas del Pacífico (Rojos):\nAutobuses tradicionales con cobertura amplia hacia colonias populares, zona norte, sur, Juárez y Centro Histórico.\n\nConsejos útiles para moverte:\n- Sentido de circulación: muchas rutas regresan por calles paralelas. Activa la ruta y sigue las flechas del mapa para pararte en la acera correcta.\n- Guías turísticas y paradas: usa el filtro "Guías" para llegar directo a Malecón, Acuario, Faro, Centro Histórico o Cerritos, y acerca el mapa para ver paraderos.\n- Desvíos y bloqueos del día: revisa la campana de Avisos o el banner superior por si hay cierres por obras, lluvia o eventos.\n- Tarifas y horarios: lleva cambio exacto ($13–$16 MXN general; $3.50 MXN estudiante con credencial/TIIE). Horario habitual: ~5:30 AM a ~10:30 PM (aproximado en domingos y festivos).'
    },
    'acerca': {
        title: 'Acerca de Don Rutero',
        icon: 'assets/icons/ui_ubicacion.svg',
        body: 'Don Rutero es una plataforma web comunitaria y gratuita de movilidad urbana creada en Mazatlán, Sinaloa, para ayudar tanto a locales como a turistas a moverse en camión con claridad y sin perderse.\n\n¿Qué incluye hoy?\n• Catálogo activo de 40 rutas y más de 545 paradas georreferenciadas.\n• Trazados con flechas de dirección adaptativas y capa de tráfico vial en vivo de Mazatlán.\n• Planificador "¿Cómo Llego?" con rutas directas, transbordos, caminata, atajos personales (Casa / Chamba / Escuela) y Guías Turísticas.\n• Pulso comunitario en vivo: avistamientos "¡Vi pasar uno!" (15 min) y alertas ciudadanas por similitud (3 reportes = Alerta).\n• Modo "Voy a bordo" (simulación o GPS en vivo), códigos QR, compartir por WhatsApp, Favoritas y acceso rápido con Google.\n\nEste proyecto sigue creciendo gracias a la comunidad que usa el camión todos los días en el puerto.\n\n© 2026 Don Rutero · Todos los derechos reservados.'
    },
    'terminos': {
        title: 'Términos de Uso',
        icon: 'assets/icons/ui_escudo.svg',
        body: 'Última actualización: noviembre de 2026\n\n1. Carácter informativo del servicio\nDon Rutero es una plataforma comunitaria gratuita orientada a facilitar la consulta de rutas, paradas y transbordos aproximados del transporte público urbano en Mazatlán, Sinaloa. No está afiliada ni operada de manera oficial por concesionarios, alianzas de camiones ni autoridades de movilidad.\n\n2. Exactitud de rutas, tarifas, tráfico y avisos ciudadanos\nLos trazados, paraderos, tarifas (general y estudiante), frecuencias, estado del tráfico y reportes comunitarios en vivo ("¡Vi pasar uno!", bloqueos, desvíos o incidentes) son referenciales y pueden variar por condiciones viales, clima, desvíos o decisiones operativas sin previo aviso.\n\n3. Uso adecuado, cuentas e inicio de sesión con Google\nEl usuario se compromete a utilizar Don Rutero de forma lícita y respetuosa, sin publicar reportes falsos, ofensivos o automatizados (spam), sin suplantar identidad ni intentar vulnerar la seguridad del sitio. Si eliges iniciar sesión mediante Google, ese acceso se rige además por los Términos de Servicio de Google. Don Rutero puede retirar avisos erróneos o suspender cuentas que hagan mal uso de la plataforma.\n\n4. Aportaciones voluntarias\nEl uso completo de la aplicación es gratuito. Cualquier apoyo económico mediante la sección "Apoyar" es totalmente voluntario y no constituye pago por un servicio ni relación comercial.\n\n5. Propiedad intelectual y atribuciones\n© 2026 Don Rutero. Todos los derechos reservados. El nombre, diseño de interfaz y código de la plataforma pertenecen a sus autores. La cartografía base y geocodificación corresponden a OpenStreetMap / Nominatim y sus colaboradores.\n\n6. Limitación de responsabilidad\nLa plataforma se ofrece "tal cual" en fase Beta. Las decisiones de traslado corresponden únicamente al usuario.'
    },
    'privacidad': {
        title: 'Aviso de Privacidad',
        icon: 'assets/icons/ui_candado_check.svg',
        body: 'Última actualización: noviembre de 2026\n\n1. Datos personales que recopilamos\n• Navegación pública: puedes consultar rutas, paradas, tráfico y el planificador sin crear cuenta ni proporcionar datos personales.\n• Inicio de sesión con Google (Google Identity Services): cuando eliges "Continuar con Google", Google autentica tu identidad y comparte únicamente tu correo electrónico verificado y tu nombre de perfil (usado para generar tu nombre de usuario inicial). Don Rutero no recibe ni almacena tu contraseña de Google ni accede a tus archivos, contactos u otros servicios de tu cuenta.\n• Datos de perfil almacenados: conservamos en nuestra base de datos tu nombre de usuario (editable desde tu perfil), correo electrónico vinculado, rol de acceso y fecha/hora de registro. (Si existieran cuentas clásicas con contraseña, se almacenan con hash seguro BCrypt).\n\n2. Uso de tu ubicación (GPS) y reportes en vivo\n• Al usar "Mi ubicación" o "Voy a bordo (GPS)", tus coordenadas se procesan localmente en tu navegador para centrar el mapa o avisarte de tu bajada. No guardamos historial de tus traslados.\n• Si envías voluntariamente un avistamiento ("¡Vi pasar uno!") o un reporte de bloqueo/incidente, el sistema conserva temporalmente la referencia de zona o punto del evento en memoria (de 15 minutos a 3 horas) para mostrar el pulso ciudadano sin exponer públicamente tu correo ni identidad.\n\n3. Almacenamiento local del navegador\nGuardamos en tu dispositivo (localStorage) tu token de sesión JWT, rutas favoritas, atajos personales (Casa/Chamba/Escuela) y preferencias de tarifa.\n\n4. Servicios de terceros\nUtilizamos Google Identity Services (solo si decides iniciar sesión con Google, sujeto a la Política de Privacidad de Google) y OpenStreetMap / Nominatim para mostrar el mapa y buscar colonias o calles. Don Rutero no vende, alquila ni comparte tus datos personales con terceros con fines publicitarios.\n\n5. Control y eliminación de tu cuenta\nPuedes modificar tu nombre de usuario o eliminar permanentemente tu cuenta desde el botón de tu perfil en la barra superior, o escribirnos mediante "Reportar o Sugerir ruta".'
    },
    'legal': {
        title: 'Términos de Uso y Privacidad',
        icon: 'assets/icons/ui_escudo.svg',
        body: '© 2026 Don Rutero · Todos los derechos reservados.\nConsulta las secciones dedicadas de "Términos de uso" y "Aviso de privacidad" en el menú principal.'
    }
};

function toggleMainMenu(show) {
    const drawer = document.getElementById('main-menu-drawer');
    const backdrop = document.getElementById('menu-backdrop');
    if (!drawer || !backdrop) return;
    
    const isOpen = show !== undefined ? show : !drawer.classList.contains('open');
    if (isOpen) {
        drawer.classList.add('open');
        backdrop.classList.add('open');
    } else {
        drawer.classList.remove('open');
        backdrop.classList.remove('open');
    }
}

function showMenuModal(type) {
    toggleMainMenu(false);
    
    if (type === 'sugerir') {
        const reportModal = document.getElementById('report-modal');
        if (reportModal) reportModal.style.display = 'flex';
        return;
    }

    const data = menuContentData[type];
    if (!data) return;

    window._activeInfoModalType = type;

    const rCount = window._totalCatalogRoutes || (Array.isArray(allRoutes) && allRoutes.length > 0 ? allRoutes.length : 40);
    const sCount = window._totalCatalogStops || (Array.isArray(allPhysicalStopsList) && allPhysicalStopsList.length > 0 ? allPhysicalStopsList.length : 545);
    const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    const localized = (window.DonRuteroI18n && typeof window.DonRuteroI18n.getLocalizedMenuModal === 'function')
        ? window.DonRuteroI18n.getLocalizedMenuModal(type, rCount, sCount)
        : null;
    const resolvedTitle = localized ? localized.title : data.title;
    const resolvedBody = localized
        ? localized.body
        : String(data.body || '')
            .replace(/(?:27|38|40) rutas/g, `${rCount} rutas`)
            .replace(/(?:más de )?(?:420|470|545) paradas/g, `${sCount} paradas`);
    
    const modal = document.getElementById('info-modal');
    const titleEl = document.getElementById('info-modal-title');
    const bodyEl = document.getElementById('info-modal-body');
    const iconBox = document.getElementById('info-modal-icon');
    
    if (titleEl) titleEl.textContent = resolvedTitle;
    if (bodyEl) {
        if (type === 'guia_app') {
            bodyEl.style.whiteSpace = 'normal';
            bodyEl.innerHTML = renderHowToUseModalHtml(isEn);
        } else if (type === 'faq') {
            bodyEl.style.whiteSpace = 'normal';
            bodyEl.innerHTML = renderFaqModalHtml(isEn, rCount, sCount);
        } else {
            bodyEl.style.whiteSpace = 'pre-line';
            bodyEl.textContent = resolvedBody;
        }
        bodyEl.scrollTop = 0;
    }
    if (iconBox) {
        iconBox.innerHTML = MODAL_SVG_ICONS[type] || MODAL_SVG_ICONS.transporte_mzt;
    }
    
    if (modal) {
        modal.style.display = 'flex';
    }
}

// ----------------------------------------------------------
// GENERADOR DE CÓDIGO QR DE PARADERO Y ENLACES DIRECTOS
// ----------------------------------------------------------
let activeQrConfig = null;

function buildQrShareUrl(paramName, entityId) {
    const base = window.location.origin && window.location.origin !== 'null'
        ? `${window.location.origin}${window.location.pathname}`
        : `${window.location.pathname}`;
    return `${base}?${paramName}=${encodeURIComponent(String(entityId))}`;
}

function drawQrMatrixOnCanvas(canvas, qr, padding = 10) {
    const ctx = canvas.getContext('2d');
    const count = qr.getModuleCount();
    const size = canvas.width;
    const cellSize = (size - padding * 2) / count;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#0F172A';
    for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
            if (qr.isDark(r, c)) {
                const x = Math.floor(padding + c * cellSize);
                const y = Math.floor(padding + r * cellSize);
                const w = Math.ceil(padding + (c + 1) * cellSize) - x;
                const h = Math.ceil(padding + (r + 1) * cellSize) - y;
                ctx.fillRect(x, y, w, h);
            }
        }
    }
}

function createQrInstance(url) {
    if (typeof qrcode !== 'function') {
        throw new Error('La librería de QR no está cargada');
    }
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr;
}

function openQrModal(config) {
    const modal = document.getElementById('qr-modal');
    const canvas = document.getElementById('qr-preview-canvas');
    const accentBar = document.getElementById('qr-accent-bar');
    const kindEl = document.getElementById('qr-entity-kind');
    const titleEl = document.getElementById('qr-entity-title');
    const metaEl = document.getElementById('qr-entity-meta');
    const urlEl = document.getElementById('qr-url-preview');
    const localhostNote = document.getElementById('qr-localhost-note');
    if (!modal || !canvas) return;

    try {
        const qr = createQrInstance(config.url);
        activeQrConfig = { ...config, qr };

        if (accentBar) accentBar.style.background = config.color || '#E63E21';
        if (kindEl) kindEl.textContent = config.kindLabel;
        if (titleEl) titleEl.textContent = config.title;
        if (metaEl) metaEl.textContent = config.meta || '';
        if (urlEl) {
            urlEl.textContent = config.url;
            urlEl.href = config.url;
        }
        if (localhostNote) {
            const host = window.location.hostname;
            localhostNote.style.display = (host === 'localhost' || host === '127.0.0.1') ? 'block' : 'none';
        }

        drawQrMatrixOnCanvas(canvas, qr, 8);
        modal.style.display = 'flex';
    } catch (err) {
        console.error('Error al generar QR:', err);
        showToast('No se pudo generar el código QR', 'error');
    }
}

function openQrModalForRoute(routeId) {
    const route = allRoutes.find((r) => Number(r.id) === Number(routeId));
    if (!route) return;
    const freqText = route.frequencyMinutes ? tUi('detail_every_min', { m: route.frequencyMinutes }) : (window.DonRuteroI18n?.isEn() ? 'Regular frequency' : 'Frecuencia regular');
    const normalStr = `$${getRouteNormalPrice(route).toFixed(2)}`;
    const studentStr = `$${getRouteStudentPrice(route).toFixed(2)}`;
    const meta = `${tUi('fare_normal')} ${normalStr} · ${tUi('fare_student_short')} ${studentStr} · ${freqText}`;
    openQrModal({
        kindLabel: tUi('qr_kind_route'),
        title: route.name.trim(),
        meta,
        color: route.color || '#E63E21',
        url: buildQrShareUrl('ruta', route.id),
        filename: `QR-DonRutero-Ruta-${route.id}.png`
    });
}

function openQrModalForStop(stopId) {
    let stop = Array.isArray(allPhysicalStopsList)
        ? allPhysicalStopsList.find((s) => Number(s.id) === Number(stopId))
        : null;
    if (!stop && Array.isArray(allRoutes)) {
        for (const r of allRoutes) {
            const hit = (r.stopsList || []).find((rs) => rs.stop && Number(rs.stop.id) === Number(stopId));
            if (hit) {
                stop = hit.stop;
                break;
            }
        }
    }
    if (!stop) {
        showToast('Parada no encontrada para generar QR', 'error');
        return;
    }
    openQrModal({
        kindLabel: tUi('qr_kind_stop'),
        title: stop.name,
        meta: stop.address || `${stop.latitude.toFixed(4)}, ${stop.longitude.toFixed(4)}`,
        color: '#E63E21',
        url: buildQrShareUrl('parada', stop.id),
        filename: `QR-DonRutero-Parada-${stop.id}.png`
    });
}

function downloadQrTotemPng() {
    if (!activeQrConfig || !activeQrConfig.qr) return;
    const { kindLabel, title, meta, color, qr, filename } = activeQrConfig;

    const w = 520;
    const h = 680;
    const cardCanvas = document.createElement('canvas');
    cardCanvas.width = w;
    cardCanvas.height = h;
    const ctx = cardCanvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = color || '#E63E21';
    ctx.fillRect(0, 0, w, 24);

    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 16px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DON RUTERO · ${kindLabel}`, w / 2, 72);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 26px Inter, Arial, sans-serif';
    const titleTrim = title.length > 34 ? `${title.slice(0, 32)}…` : title;
    ctx.fillText(titleTrim, w / 2, 114);

    if (meta) {
        ctx.fillStyle = '#475569';
        ctx.font = '500 15px Inter, Arial, sans-serif';
        const metaTrim = meta.length > 56 ? `${meta.slice(0, 54)}…` : meta;
        ctx.fillText(metaTrim, w / 2, 144);
    }

    const qrBoxSize = 360;
    const qrCanvas = document.createElement('canvas');
    qrCanvas.width = qrBoxSize;
    qrCanvas.height = qrBoxSize;
    drawQrMatrixOnCanvas(qrCanvas, qr, 16);

    const qrX = (w - qrBoxSize) / 2;
    const qrY = 176;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.strokeRect(qrX - 10, qrY - 10, qrBoxSize + 20, qrBoxSize + 20);
    ctx.drawImage(qrCanvas, qrX, qrY);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 17px Inter, Arial, sans-serif';
    ctx.fillText('Escanea para ver mapa, paradas y horarios', w / 2, 588);

    ctx.fillStyle = '#64748B';
    ctx.font = '500 13px Inter, Arial, sans-serif';
    ctx.fillText('Movilidad urbana · Mazatlán, Sinaloa', w / 2, 620);

    const link = document.createElement('a');
    link.download = filename || 'QR-DonRutero.png';
    link.href = cardCanvas.toDataURL('image/png');
    link.click();
    showToast('Tarjeta QR descargada en PNG');
}

function setupQrModalListeners() {
    const modal = document.getElementById('qr-modal');
    const closeBtn = document.getElementById('qr-modal-close');
    const copyBtn = document.getElementById('btn-copy-qr-url');
    const downloadBtn = document.getElementById('btn-download-qr');

    if (closeBtn && modal) {
        closeBtn.addEventListener('click', () => { modal.style.display = 'none'; });
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });
    }
    if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
            if (!activeQrConfig || !activeQrConfig.url) return;
            try {
                await navigator.clipboard.writeText(activeQrConfig.url);
                showToast('Enlace del QR copiado al portapapeles');
            } catch (_) {
                showToast('No se pudo copiar automáticamente', 'error');
            }
        });
    }
    if (downloadBtn) {
        downloadBtn.addEventListener('click', downloadQrTotemPng);
    }
}

function handleDeepLinkParams() {
    setupQrModalListeners();
    setupDonationListeners();
    const params = new URLSearchParams(window.location.search);
    const rutaId = params.get('ruta');
    const paradaId = params.get('parada');

    if (rutaId) {
        const numericId = Number(rutaId);
        const route = allRoutes.find((r) => Number(r.id) === numericId);
        if (route) {
            switchSidebarMode('rutas');
            selectRoute(route.id);
            showToast(`Ruta "${route.name.trim()}" abierta desde QR`);
            return;
        }
    }

    if (paradaId) {
        const numericStopId = Number(paradaId);
        const stop = Array.isArray(allPhysicalStopsList)
            ? allPhysicalStopsList.find((s) => Number(s.id) === numericStopId)
            : null;
        if (stop) {
            switchSidebarMode('rutas');
            selectStopSuggestion(encodeURIComponent(JSON.stringify(stop)));
            showToast(`Paradero "${stop.name}" abierto desde QR`);
            return;
        }
    }

    const fromLat = parseFloat(params.get('fromLat'));
    const fromLng = parseFloat(params.get('fromLng'));
    const toLat = parseFloat(params.get('toLat'));
    const toLng = parseFloat(params.get('toLng'));
    if ([fromLat, fromLng, toLat, toLng].every((v) => isFinite(v))) {
        const fromName = params.get('fromName') || 'Origen compartido';
        const toName = params.get('toName') || 'Destino compartido';
        switchSidebarMode('planificador');
        selectedOrigin = { lat: fromLat, lng: fromLng, name: fromName };
        selectedDestination = { lat: toLat, lng: toLng, name: toName };
        const oIn = document.getElementById('origin-input');
        const dIn = document.getElementById('destination-input');
        if (oIn) oIn.value = fromName;
        if (dIn) dIn.value = toName;
        calculateTripRoute();
        showToast('Viaje compartido abierto en "¿Cómo Llego?"');
    }
}

window.openQrModalForRoute = openQrModalForRoute;
window.openQrModalForStop = openQrModalForStop;

// ----------------------------------------------------------
// MODO "VOY A BORDO" (SEGUIMIENTO EN RUTA Y SIMULACIÓN)
// ----------------------------------------------------------
const onboardState = {
    active: false,
    option: null,
    points: [],
    totalDistM: 0,
    legSplitM: null,
    stopsTimeline: [],
    source: 'sim', // 'sim' | 'gps'
    paused: false,
    speedMultiplier: 1,
    currentDistM: 0,
    timerId: null,
    watchId: null,
    bgPollTimerId: null,
    wakeLockSentinel: null,
    busMarker: null,
    notifiedNearLeg: false,
    notifiedNearEnd: false,
    notifiedFarFromRoute: false,
    corridorTrafficSpeedKmh: 22,
    liveBusSpeedKmh: null,
    lastGpsFix: null,
    lastTelemetrySentMs: 0,
    alarmEnabled: true,
    bgNotifEnabled: false,
    lastNotifSyncMs: 0,
    hudSnapshot: null,
    cachedRoundIconColor: null,
    cachedRoundIconUrl: null
};

function normalizeLatLngPoint(p) {
    if (!p) return null;
    if (Array.isArray(p) && p.length >= 2) return [Number(p[0]), Number(p[1])];
    if (typeof p.lat === 'number' && typeof p.lng === 'number') return [p.lat, p.lng];
    if (typeof p.latitude === 'number' && typeof p.longitude === 'number') return [p.latitude, p.longitude];
    return null;
}

function collectStopsAlongLeg(rawCoords, route, startCumM, legIdx) {
    if (!route || !Array.isArray(route.stopsList) || rawCoords.length === 0) return [];
    const results = [];
    const seenIds = new Set();

    // Precomputar distancias acumuladas locales sobre rawCoords
    const cumLocal = [0];
    for (let i = 1; i < rawCoords.length; i++) {
        cumLocal.push(cumLocal[i - 1] + calculateDistanceMeters(
            rawCoords[i - 1][0], rawCoords[i - 1][1],
            rawCoords[i][0], rawCoords[i][1]
        ));
    }

    route.stopsList.forEach((rs) => {
        const st = rs.stop;
        if (!st || st.latitude == null || st.longitude == null || seenIds.has(st.id)) return;
        let bestDist = Infinity;
        let bestIdx = 0;
        for (let i = 0; i < rawCoords.length; i++) {
            const d = calculateDistanceMeters(st.latitude, st.longitude, rawCoords[i][0], rawCoords[i][1]);
            if (d < bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        if (bestDist <= 280) {
            seenIds.add(st.id);
            results.push({
                name: st.name,
                cumM: startCumM + cumLocal[bestIdx],
                legIdx,
                routeName: route.name.trim()
            });
        }
    });

    results.sort((a, b) => a.cumM - b.cumM);
    return results;
}

function buildOnboardJourneyData(opt) {
    const legs = opt.type === 'transfer'
        ? [
            { coords: opt.travelCoordsA || [], route: opt.routeA, legIdx: 0 },
            { coords: opt.travelCoordsB || [], route: opt.routeB, legIdx: 1 }
        ]
        : [
            { coords: opt.travelCoords || [], route: opt.routeA, legIdx: 0 }
        ];

    const points = [];
    const stopsTimeline = [];
    let cumM = 0;
    let legSplitM = null;

    legs.forEach((leg, idx) => {
        const cleanCoords = leg.coords.map(normalizeLatLngPoint).filter(Boolean);
        if (cleanCoords.length === 0) return;

        if (idx === 1 && points.length > 0) {
            legSplitM = cumM;
            const prev = points[points.length - 1];
            cumM += calculateDistanceMeters(prev.lat, prev.lng, cleanCoords[0][0], cleanCoords[0][1]);
        }

        const legStartCum = cumM;
        cleanCoords.forEach(([lat, lng], pIdx) => {
            if (pIdx > 0) {
                const prevCoord = cleanCoords[pIdx - 1];
                cumM += calculateDistanceMeters(prevCoord[0], prevCoord[1], lat, lng);
            }
            points.push({
                lat,
                lng,
                cumM,
                legIdx: leg.legIdx,
                routeName: leg.route ? leg.route.name.trim() : 'Camión',
                routeColor: leg.route && leg.route.color ? leg.route.color : '#E63E21'
            });
        });

        stopsTimeline.push(...collectStopsAlongLeg(cleanCoords, leg.route, legStartCum, leg.legIdx));
    });

    return { points, totalDistM: cumM, legSplitM, stopsTimeline };
}

function interpolateOnboardPoint(points, targetCumM) {
    if (!points.length) return null;
    if (targetCumM <= 0) return points[0];
    const last = points[points.length - 1];
    if (targetCumM >= last.cumM) return last;

    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (targetCumM <= b.cumM) {
            const span = b.cumM - a.cumM;
            const t = span > 0 ? (targetCumM - a.cumM) / span : 0;
            return {
                lat: a.lat + (b.lat - a.lat) * t,
                lng: a.lng + (b.lng - a.lng) * t,
                cumM: targetCumM,
                legIdx: a.legIdx,
                routeName: a.routeName,
                routeColor: a.routeColor
            };
        }
    }
    return last;
}

function renderOnboardBusMarker(lat, lng, color) {
    if (!mapInstance || typeof L === 'undefined') return;
    if (!onboardState.busMarker) {
        onboardState.busMarker = L.marker([lat, lng], {
            zIndexOffset: 1400,
            icon: L.divIcon({
                className: 'onboard-bus-marker',
                html: `<div style="width:32px;height:32px;border-radius:50%;background:${color || '#0F172A'};border:3px solid #ffffff;box-shadow:0 4px 14px rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;">
                         <img src="assets/icons/ui_camion.svg" alt="" style="width:17px;height:17px;filter:brightness(0) invert(1);pointer-events:none;">
                       </div>`,
                iconSize: [32, 32],
                iconAnchor: [16, 16]
            })
        }).addTo(mapInstance);
    } else {
        onboardState.busMarker.setLatLng([lat, lng]);
    }
}

function formatOnboardDistance(meters) {
    if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
    return `${Math.max(10, Math.round(meters))} m`;
}

function updateOnboardHudAtDistance(distM) {
    const pt = interpolateOnboardPoint(onboardState.points, distM);
    if (!pt) return;

    renderOnboardBusMarker(pt.lat, pt.lng, pt.routeColor);

    const routeBar = document.getElementById('onboard-route-bar');
    const routeNameEl = document.getElementById('onboard-route-name');
    const nextStopEl = document.getElementById('onboard-next-stop');
    const alightEl = document.getElementById('onboard-alight-info');
    const fillEl = document.getElementById('onboard-progress-fill');
    const badgeEl = document.getElementById('onboard-mode-badge');

    const total = Math.max(1, onboardState.totalDistM);
    const pct = Math.min(100, Math.max(0, (distM / total) * 100));
    const opt = onboardState.option;
    const isTransfer = opt && opt.type === 'transfer' && onboardState.legSplitM != null;
    const inFirstLeg = isTransfer && distM < onboardState.legSplitM;

    const legTargetM = inFirstLeg ? onboardState.legSplitM : total;
    const remainToActionM = Math.max(0, Math.round(legTargetM - distM));
    const corridorKmh = onboardState.corridorTrafficSpeedKmh || 22;
    const effectiveEtaKmh = (onboardState.source === 'gps' && onboardState.liveBusSpeedKmh)
        ? Math.max(9, Math.min(30, onboardState.liveBusSpeedKmh * 0.5 + corridorKmh * 0.5))
        : corridorKmh;
    const etaMin = Math.max(1, Math.round((remainToActionM / 1000) / effectiveEtaKmh * 60));

    if (routeBar) routeBar.style.background = pt.routeColor;
    if (routeNameEl) routeNameEl.textContent = pt.routeName;
    if (badgeEl) badgeEl.textContent = onboardState.source === 'gps' ? 'GPS EN VIVO' : 'VOY A BORDO';
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;

    const upcomingStop = onboardState.stopsTimeline.find((s) => s.cumM > distM + 40 && s.legIdx === pt.legIdx);
    const isArrived = distM >= total - 35;
    const isNearAction = remainToActionM <= 300;
    const destLabel = inFirstLeg
        ? `Transbordo ${opt.transferLabel ? `${opt.transferLabel} ` : ''}(${opt.routeB.name.trim()})`
        : (opt.alightLabel || (selectedDestination ? selectedDestination.name : 'tu destino'));

    let nextStopText = '';
    if (isArrived) {
        nextStopText = `Llegaste cerca de ${opt.alightLabel || 'tu destino'}`;
    } else if (isNearAction) {
        nextStopText = inFirstLeg
            ? `Prepárate para transbordar (${remainToActionM} m)`
            : `¡Prepárate para bajar! (${remainToActionM} m)`;
    } else if (upcomingStop) {
        const toNext = Math.max(20, Math.round(upcomingStop.cumM - distM));
        nextStopText = `Próx: ${upcomingStop.name} (${formatOnboardDistance(toNext)})`;
    } else {
        nextStopText = inFirstLeg
            ? `Rumbo a transbordo (${formatOnboardDistance(remainToActionM)})`
            : `Rumbo a descenso (${formatOnboardDistance(remainToActionM)})`;
    }

    if (nextStopEl) {
        nextStopEl.classList.toggle('alert-near', isNearAction && !isArrived);
        nextStopEl.textContent = upcomingStop && !isArrived && !isNearAction
            ? nextStopText.replace('Próx:', 'Próx. parada:')
            : nextStopText;
    }

    if (alightEl) {
        if (isArrived) {
            alightEl.textContent = 'Recorrido completado · Puedes finalizar el seguimiento';
        } else if (inFirstLeg) {
            const trPlace = opt.transferLabel ? `${opt.transferLabel} · ` : '';
            alightEl.textContent = `Transbordo (${trPlace}${opt.routeB.name.trim()}) en ${formatOnboardDistance(remainToActionM)} (~${etaMin} min)`;
        } else {
            alightEl.textContent = `Tu bajada (${destLabel}) en ${formatOnboardDistance(remainToActionM)} (~${etaMin} min)`;
        }
    }

    onboardState.hudSnapshot = {
        routeName: pt.routeName,
        routeColor: pt.routeColor || '#E63E21',
        pct,
        remainToActionM,
        etaMin,
        nextStopShort: nextStopText,
        destLabel,
        isNearAction,
        isArrived,
        inFirstLeg
    };

    if (inFirstLeg && isNearAction && !onboardState.notifiedNearLeg) {
        onboardState.notifiedNearLeg = true;
        showToast('Próximo transbordo en menos de 300 m');
        if (onboardState.alarmEnabled) {
            if (navigator.vibrate) navigator.vibrate([160, 80, 160]);
            if (typeof playDropoffChime === 'function') playDropoffChime(false);
        }
    }
    if (!inFirstLeg && isNearAction && !isArrived && !onboardState.notifiedNearEnd) {
        onboardState.notifiedNearEnd = true;
        showToast('¡Prepárate para bajar! Tu parada está a menos de 300 m');
        if (onboardState.alarmEnabled) {
            if (navigator.vibrate) navigator.vibrate([220, 90, 220, 90, 280]);
            if (typeof playDropoffChime === 'function') playDropoffChime(true);
            if (typeof syncOnboardSystemNotification === 'function') {
                syncOnboardSystemNotification(true);
            }
        }
    }
    if (onboardState.bgNotifEnabled || document.hidden) {
        if (typeof syncOnboardSystemNotification === 'function') {
            syncOnboardSystemNotification(false);
        }
    }
    syncOnboardHudViewportOffset();
}

function clearOnboardTimers() {
    if (onboardState.timerId) {
        clearInterval(onboardState.timerId);
        onboardState.timerId = null;
    }
    if (onboardState.bgPollTimerId) {
        clearInterval(onboardState.bgPollTimerId);
        onboardState.bgPollTimerId = null;
    }
    if (onboardState.watchId != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(onboardState.watchId);
        onboardState.watchId = null;
    }
    if (onboardState.wakeLockSentinel) {
        onboardState.wakeLockSentinel.release().catch(() => {});
        onboardState.wakeLockSentinel = null;
    }
}

function canUseOnboardSimulation() {
    const host = window.location.hostname || '';
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
    const hasSimParam = new URLSearchParams(window.location.search).get('sim') === '1';
    const isAdmin = typeof Auth !== 'undefined' && Auth.user && Auth.user.role === 'ROLE_ADMIN';
    return isLocalHost || hasSimParam || isAdmin;
}

function shouldDefaultOnboardToSim() {
    const host = window.location.hostname || '';
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
    const hasSimParam = new URLSearchParams(window.location.search).get('sim') === '1';
    return isLocalHost || hasSimParam;
}

function startOnboardSimulationLoop() {
    clearOnboardTimers();
    const stepBaseM = Math.max(18, onboardState.totalDistM / 180);
    onboardState.timerId = setInterval(() => {
        if (!onboardState.active || onboardState.paused || onboardState.source !== 'sim') return;
        onboardState.currentDistM = Math.min(
            onboardState.totalDistM,
            onboardState.currentDistM + stepBaseM * onboardState.speedMultiplier
        );
        updateOnboardHudAtDistance(onboardState.currentDistM);
        if (onboardState.currentDistM >= onboardState.totalDistM) {
            onboardState.paused = true;
            const playBtn = document.getElementById('onboard-play-btn');
            if (playBtn) playBtn.textContent = 'Reiniciar';
        }
    }, 250);
}

function projectCoordOntoJourney(lat, lng) {
    let bestDist = Infinity;
    let bestCumM = 0;
    onboardState.points.forEach((p) => {
        const d = calculateDistanceMeters(lat, lng, p.lat, p.lng);
        if (d < bestDist) {
            bestDist = d;
            bestCumM = p.cumM;
        }
    });
    return { bestCumM, offsetM: bestDist };
}

let onboardHudResizeObserver = null;

function applyOnboardHudViewportOffsetNow() {
    const hud = document.getElementById('onboard-hud');
    if (!hud || hud.style.display === 'none') {
        document.body.classList.remove('onboard-active');
        document.documentElement.style.removeProperty('--onboard-hud-bottom');
        return;
    }
    document.body.classList.add('onboard-active');
    const rect = hud.getBoundingClientRect();
    if (rect && rect.bottom > 0) {
        document.documentElement.style.setProperty('--onboard-hud-bottom', `${Math.ceil(rect.bottom)}px`);
    }
}

function syncOnboardHudViewportOffset() {
    const hud = document.getElementById('onboard-hud');
    if (hud && typeof ResizeObserver === 'function' && !onboardHudResizeObserver) {
        onboardHudResizeObserver = new ResizeObserver(() => {
            applyOnboardHudViewportOffsetNow();
        });
        onboardHudResizeObserver.observe(hud);
    }
    applyOnboardHudViewportOffsetNow();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => applyOnboardHudViewportOffsetNow());
    }
}

function setOnboardWaitingGpsHud(message) {
    const nextStopEl = document.getElementById('onboard-next-stop');
    const alightEl = document.getElementById('onboard-alight-info');
    if (nextStopEl) {
        nextStopEl.classList.remove('alert-near');
        nextStopEl.textContent = message || 'Buscando tu ubicación GPS...';
    }
    if (alightEl) {
        alightEl.textContent = 'Activa el permiso de ubicación para seguir tu viaje en tiempo real';
    }
    syncOnboardHudViewportOffset();
}

function confirmStoppingActiveOnboardTrip(actionLabel = 'cambiar de ruta') {
    if (!onboardState.active) return true;
    if (onboardState.currentDistM >= Math.max(0, onboardState.totalDistM - 35)) return true;
    const activeRoute = document.getElementById('onboard-route-name')?.textContent || 'tu ruta actual';
    return window.confirm(`Vas a bordo de "${activeRoute}". ¿Deseas finalizar este seguimiento para ${actionLabel}?`);
}

function processOnboardGpsPosition(pos) {
    if (!onboardState.active || onboardState.source !== 'gps' || !pos || !pos.coords) return;
    const { latitude, longitude, speed, accuracy } = pos.coords;
    const distMazatlan = calculateDistanceMeters(latitude, longitude, 23.2329, -106.4062);
    if (distMazatlan > 60000) {
        if (!onboardState.notifiedFarFromRoute) {
            onboardState.notifiedFarFromRoute = true;
            showToast('Tu GPS ubicó fuera de Mazatlán; el seguimiento en ruta requiere estar dentro de la ciudad.', 'error');
        }
        setOnboardWaitingGpsHud('GPS fuera de Mazatlán');
        return;
    }

    const nowMs = Date.now();
    const proj = projectCoordOntoJourney(latitude, longitude);
    if (proj.offsetM > 8000 && !onboardState.notifiedFarFromRoute) {
        onboardState.notifiedFarFromRoute = true;
        showToast(`Tu ubicación está lejos de esta ruta (${formatOnboardDistance(proj.offsetM)}).`);
    }

    let measuredKmh = null;
    if (typeof speed === 'number' && isFinite(speed) && speed >= 0.6 && speed <= 20) {
        measuredKmh = speed * 3.6;
    } else if (onboardState.lastGpsFix) {
        const dtSec = (nowMs - onboardState.lastGpsFix.tsMs) / 1000;
        if (dtSec >= 5 && dtSec <= 90) {
            const stepM = calculateDistanceMeters(
                onboardState.lastGpsFix.lat,
                onboardState.lastGpsFix.lng,
                latitude,
                longitude
            );
            if (stepM >= 15) {
                const calcKmh = (stepM / dtSec) * 3.6;
                if (calcKmh >= 2 && calcKmh <= 68) {
                    measuredKmh = calcKmh;
                }
            }
        }
    }
    onboardState.lastGpsFix = { lat: latitude, lng: longitude, tsMs: nowMs };

    if (measuredKmh !== null && proj.offsetM <= 85) {
        const clamped = Math.max(9, Math.min(34, measuredKmh));
        onboardState.liveBusSpeedKmh = onboardState.liveBusSpeedKmh
            ? (onboardState.liveBusSpeedKmh * 0.55 + clamped * 0.45)
            : clamped;

        const hasGoodGpsAccuracy = typeof accuracy !== 'number' || !isFinite(accuracy) || accuracy <= 35;
        if (hasGoodGpsAccuracy && measuredKmh >= 5.5 && nowMs - onboardState.lastTelemetrySentMs >= 25000 && typeof Api.sendTrafficTelemetry === 'function') {
            onboardState.lastTelemetrySentMs = nowMs;
            Api.sendTrafficTelemetry(latitude, longitude, Math.round(measuredKmh * 10) / 10, accuracy);
        }
    }

    onboardState.currentDistM = proj.bestCumM;
    updateOnboardHudAtDistance(onboardState.currentDistM);
    renderOnboardBusMarker(latitude, longitude, '#005C97');
}

function startOnboardGpsWatch() {
    clearOnboardTimers();
    const simAllowed = canUseOnboardSimulation();
    if (!navigator.geolocation) {
        if (simAllowed) {
            showToast('Tu navegador no soporta GPS en vivo; usando simulación.', 'error');
            setOnboardTrackingSource('sim');
        } else {
            showToast('Tu navegador no soporta GPS en vivo.', 'error');
            setOnboardWaitingGpsHud('GPS no disponible en este navegador');
        }
        return;
    }
    if (window.isSecureContext === false) {
        if (simAllowed) {
            showToast('En celular sin HTTPS el GPS está bloqueado; puedes usar Simular.', 'error');
            setOnboardTrackingSource('sim');
        } else {
            showToast('Se requiere conexión segura (HTTPS) para usar GPS en vivo.', 'error');
            setOnboardWaitingGpsHud('GPS bloqueado sin HTTPS');
        }
        return;
    }
    if (navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
        navigator.wakeLock.request('screen').then((s) => {
            onboardState.wakeLockSentinel = s;
        }).catch(() => {});
    }
    setOnboardWaitingGpsHud('Buscando tu ubicación GPS...');
    showToast('GPS en vivo activado para tu viaje');
    onboardState.watchId = navigator.geolocation.watchPosition(
        processOnboardGpsPosition,
        (err) => {
            const msg = getGeolocationErrorMessage(err);
            showToast(simAllowed ? `${msg} Puedes usar Simular.` : `${msg} Revisa los permisos de ubicación.`, 'error');
            setOnboardWaitingGpsHud('Esperando señal GPS...');
        },
        { enableHighAccuracy: true, maximumAge: 4000, timeout: 7000 }
    );
    onboardState.bgPollTimerId = setInterval(() => {
        if (!onboardState.active || onboardState.source !== 'gps') return;
        const lastAge = onboardState.lastGpsFix ? (Date.now() - onboardState.lastGpsFix.tsMs) : Infinity;
        if (lastAge >= 6000) {
            navigator.geolocation.getCurrentPosition(
                processOnboardGpsPosition,
                () => {},
                { enableHighAccuracy: true, maximumAge: 4000, timeout: 5500 }
            );
        } else if (onboardState.bgNotifEnabled || document.hidden) {
            syncOnboardSystemNotification(false);
        }
    }, 8000);
}

function startOnboardTrip(optionIdx) {
    const opt = window._tripComputedOptions && window._tripComputedOptions[optionIdx];
    if (!opt) return;
    if (onboardState.active && !confirmStoppingActiveOnboardTrip('cambiar al nuevo recorrido')) {
        return;
    }

    viewTripOptionOnMap(opt);
    const journey = buildOnboardJourneyData(opt);
    if (!journey.points || journey.points.length < 2) {
        showToast('No hay trazo suficiente para iniciar el seguimiento a bordo', 'error');
        return;
    }

    stopOnboardTrip({ silent: true });

    const simAllowed = canUseOnboardSimulation();
    const initialSource = (simAllowed && shouldDefaultOnboardToSim()) ? 'sim' : 'gps';

    onboardState.active = true;
    onboardState.option = opt;
    onboardState.points = journey.points;
    onboardState.totalDistM = journey.totalDistM;
    onboardState.legSplitM = journey.legSplitM;
    onboardState.stopsTimeline = journey.stopsTimeline;
    onboardState.currentDistM = 0;
    onboardState.paused = false;
    onboardState.speedMultiplier = 1;
    onboardState.source = initialSource;
    onboardState.notifiedNearLeg = false;
    onboardState.notifiedNearEnd = false;
    onboardState.notifiedFarFromRoute = false;
    onboardState.corridorTrafficSpeedKmh = (opt.trafficInfo && opt.trafficInfo.effectiveSpeedKmh)
        ? opt.trafficInfo.effectiveSpeedKmh
        : 22;
    onboardState.liveBusSpeedKmh = null;
    onboardState.lastGpsFix = null;

    const hud = document.getElementById('onboard-hud');
    const playBtn = document.getElementById('onboard-play-btn');
    const speedBtn = document.getElementById('onboard-speed-btn');
    const controlsRow = document.querySelector('#onboard-hud .onboard-controls-row');
    if (playBtn) playBtn.textContent = 'Pausar';
    if (speedBtn) speedBtn.textContent = '1x';
    if (controlsRow) controlsRow.style.display = simAllowed ? 'flex' : 'none';
    if (hud) hud.style.display = 'block';

    setOnboardTrackingSource(initialSource);
    syncOnboardHudViewportOffset();
    if (isMobileViewport()) setMobileSheetState('peek');
}

function setOnboardTrackingSource(source) {
    const simAllowed = canUseOnboardSimulation();
    onboardState.source = (source === 'sim' && simAllowed) ? 'sim' : 'gps';
    const simPill = document.getElementById('onboard-src-sim');
    const gpsPill = document.getElementById('onboard-src-gps');
    const simCtrls = document.getElementById('onboard-sim-controls');
    const controlsRow = document.querySelector('#onboard-hud .onboard-controls-row');
    if (controlsRow) controlsRow.style.display = simAllowed ? 'flex' : 'none';
    if (simPill) simPill.classList.toggle('active', onboardState.source === 'sim');
    if (gpsPill) gpsPill.classList.toggle('active', onboardState.source === 'gps');
    if (simCtrls) simCtrls.style.display = (simAllowed && onboardState.source === 'sim') ? 'inline-flex' : 'none';

    if (!onboardState.active) return;
    if (onboardState.source === 'gps') {
        updateOnboardHudAtDistance(onboardState.currentDistM);
        startOnboardGpsWatch();
    } else {
        startOnboardSimulationLoop();
        updateOnboardHudAtDistance(onboardState.currentDistM);
    }
    syncOnboardHudViewportOffset();
}

function toggleOnboardPlayPause() {
    if (!onboardState.active || onboardState.source !== 'sim') return;
    const playBtn = document.getElementById('onboard-play-btn');
    if (onboardState.currentDistM >= onboardState.totalDistM) {
        onboardState.currentDistM = 0;
        onboardState.paused = false;
        onboardState.notifiedNearLeg = false;
        onboardState.notifiedNearEnd = false;
        updateOnboardHudAtDistance(0);
        if (playBtn) playBtn.textContent = 'Pausar';
        return;
    }
    onboardState.paused = !onboardState.paused;
    if (playBtn) playBtn.textContent = onboardState.paused ? 'Reanudar' : 'Pausar';
}

function cycleOnboardSpeed() {
    const order = [1, 2, 4];
    const nextIdx = (order.indexOf(onboardState.speedMultiplier) + 1) % order.length;
    onboardState.speedMultiplier = order[nextIdx];
    const speedBtn = document.getElementById('onboard-speed-btn');
    if (speedBtn) speedBtn.textContent = `${onboardState.speedMultiplier}x`;
}

function stopOnboardTrip({ silent = false } = {}) {
    clearOnboardTimers();
    const wasActive = onboardState.active;
    onboardState.active = false;
    onboardState.option = null;
    onboardState.points = [];
    if (typeof closeOnboardSystemNotification === 'function') closeOnboardSystemNotification();
    onboardState.bgNotifEnabled = false;
    const bgBtn = document.getElementById('onboard-bg-notif-btn');
    if (bgBtn) {
        bgBtn.classList.remove('active');
        bgBtn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg> Avisar en barra: OFF';
    }
    if (onboardState.busMarker && mapInstance) {
        mapInstance.removeLayer(onboardState.busMarker);
        onboardState.busMarker = null;
    }
    const hud = document.getElementById('onboard-hud');
    if (hud) hud.style.display = 'none';
    syncOnboardHudViewportOffset();
    if (!silent && wasActive) {
        showToast('Seguimiento a bordo finalizado');
    }
}

window.startOnboardTrip = startOnboardTrip;
window.stopOnboardTrip = stopOnboardTrip;
window.setOnboardTrackingSource = setOnboardTrackingSource;
window.toggleOnboardPlayPause = toggleOnboardPlayPause;
window.cycleOnboardSpeed = cycleOnboardSpeed;

// ----------------------------------------------------------
// APARTADO DE DONACIONES ("APOYAR A DON RUTERO")
// ----------------------------------------------------------
// Personaliza aquí tus datos reales antes de publicar en producción
const DONATION_CONFIG = {
    bankName: 'NU (ambas opciones)',
    beneficiary: 'Kevin Tirado · Don Rutero Mazatlán',
    clabe: '638180000143752374',
    cardNumber: '5101 2581 6612 8833',
    externalLabel: 'Donar en línea (Mercado Pago)',
    externalUrl: 'https://link.mercadopago.com.mx/donrutero'
};

function isPlaceholderDigits(val) {
    const digits = String(val || '').replace(/\s+/g, '');
    return !digits || /^0+$/.test(digits);
}

function openDonationModal({ fromMenu = false } = {}) {
    if (fromMenu && typeof toggleMainMenu === 'function') {
        toggleMainMenu(false);
    }
    const modal = document.getElementById('donation-modal');
    if (!modal) return;

    const bankEl = document.getElementById('donate-bank-name');
    const benEl = document.getElementById('donate-beneficiary');
    const clabeEl = document.getElementById('donate-clabe');
    const cardEl = document.getElementById('donate-card-number');
    const cardRow = document.getElementById('donate-card-row');
    const extLabelEl = document.getElementById('donate-external-label');
    const hintEl = document.getElementById('donate-config-hint');

    const isEnMode = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    if (bankEl) {
        bankEl.textContent = (isEnMode && DONATION_CONFIG.bankName === 'NU (ambas opciones)')
            ? 'NU (CLABE / Debit)'
            : DONATION_CONFIG.bankName;
    }
    if (benEl) benEl.textContent = DONATION_CONFIG.beneficiary;
    if (clabeEl) clabeEl.textContent = DONATION_CONFIG.clabe;
    if (cardRow) {
        cardRow.style.display = DONATION_CONFIG.cardNumber ? 'flex' : 'none';
    }
    if (cardEl) cardEl.textContent = DONATION_CONFIG.cardNumber || '';
    if (extLabelEl) {
        extLabelEl.textContent = (isEnMode && DONATION_CONFIG.externalLabel === 'Donar en línea (Mercado Pago)')
            ? 'Donate online (Mercado Pago)'
            : DONATION_CONFIG.externalLabel;
    }

    const hasRealClabe = !isPlaceholderDigits(DONATION_CONFIG.clabe);
    const hasRealUrl = typeof DONATION_CONFIG.externalUrl === 'string' && DONATION_CONFIG.externalUrl.startsWith('https://');
    if (hintEl) {
        hintEl.style.display = (!hasRealClabe && !hasRealUrl) ? 'block' : 'none';
    }

    modal.style.display = 'flex';
}

async function copyDonationDigits(rawVal, label) {
    if (isPlaceholderDigits(rawVal)) {
        showToast('Configura tu ' + label + ' real en DONATION_CONFIG (js/app.js)', 'error');
        return;
    }
    const clean = String(rawVal).replace(/\s+/g, '');
    try {
        await navigator.clipboard.writeText(clean);
        showToast(`${label} copiada al portapapeles`);
    } catch (_) {
        showToast('No se pudo copiar automáticamente', 'error');
    }
}

function setupDonationListeners() {
    const navBtn = document.getElementById('btn-donate-nav');
    const menuBtn = document.getElementById('menu-donate-btn');
    const modal = document.getElementById('donation-modal');
    const closeBtn = document.getElementById('donation-modal-close');
    const copyClabeBtn = document.getElementById('btn-copy-clabe');
    const copyCardBtn = document.getElementById('btn-copy-card');
    const extBtn = document.getElementById('btn-donate-external');

    if (navBtn) navBtn.addEventListener('click', () => openDonationModal());
    if (menuBtn) {
        menuBtn.addEventListener('click', () => openDonationModal({ fromMenu: true }));
        menuBtn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openDonationModal({ fromMenu: true });
            }
        });
    }
    if (closeBtn && modal) {
        closeBtn.addEventListener('click', () => { modal.style.display = 'none'; });
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });
    }

    if (copyClabeBtn) {
        copyClabeBtn.addEventListener('click', () => copyDonationDigits(DONATION_CONFIG.clabe, 'CLABE'));
    }
    if (copyCardBtn) {
        copyCardBtn.addEventListener('click', () => copyDonationDigits(DONATION_CONFIG.cardNumber, 'Tarjeta'));
    }
    if (extBtn) {
        extBtn.addEventListener('click', () => {
            const url = (DONATION_CONFIG.externalUrl || '').trim();
            if (!url.startsWith('https://')) {
                showToast('Agrega tu enlace https:// de Mercado Pago, PayPal o Ko-fi en DONATION_CONFIG (js/app.js)', 'error');
                return;
            }
            window.open(url, '_blank', 'noopener,noreferrer');
        });
    }
}

window.openDonationModal = openDonationModal;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initTrafficModule();
        initCommunityPulse();
        renderPlannerShortcuts();
        setupOnboardBackgroundListeners();
    });
} else {
    initTrafficModule();
    initCommunityPulse();
    renderPlannerShortcuts();
    setupOnboardBackgroundListeners();
}

// ----------------------------------------------------------
// MÓDULO DE TRÁFICO EN TIEMPO REAL Y AJUSTE DE TIEMPOS
// ----------------------------------------------------------
const TrafficState = {
    enabled: false,
    data: null,
    lastFetchMs: 0,
    refreshTimer: null
};

async function loadTrafficSummary({ force = false } = {}) {
    const now = Date.now();
    if (!force && TrafficState.data && (now - TrafficState.lastFetchMs) < 90000) {
        return TrafficState.data;
    }
    try {
        if (typeof Api !== 'undefined' && typeof Api.getLiveTraffic === 'function') {
            const payload = await Api.getLiveTraffic();
            TrafficState.data = payload;
            TrafficState.lastFetchMs = Date.now();
            updateTrafficUiControls();
            if (TrafficState.enabled && typeof renderTrafficOverlay === 'function') {
                renderTrafficOverlay(TrafficState.data, true);
            }
        }
    } catch (err) {
        console.warn('No se pudo obtener estado de tráfico:', err && err.message ? err.message : err);
    }
    return TrafficState.data;
}

function getTrafficSourceHumanLabel(data) {
    if (!data) return '';
    if (data.source === 'tomtom_y_gps') return tUi('traffic_src_tomtom_gps');
    if (data.source === 'tomtom') return tUi('traffic_src_tomtom');
    if (data.source === 'gps_comunitario' || data.source === 'pulso_comunitario') return tUi('traffic_src_gps');
    return tUi('traffic_src_est');
}

function updateTrafficUiControls() {
    const btn = document.getElementById('fab-traffic');
    const dot = document.getElementById('traffic-status-dot');
    const legend = document.getElementById('traffic-legend');
    const periodEl = document.getElementById('traffic-legend-period');
    const speedEl = document.getElementById('traffic-legend-speed');
    const srcEl = document.getElementById('traffic-legend-source');

    const data = TrafficState.data;
    const level = (data && data.overallLevel) || 'fluido';
    if (btn) {
        btn.classList.toggle('active', TrafficState.enabled);
        btn.setAttribute('aria-pressed', TrafficState.enabled ? 'true' : 'false');
    }
    if (dot) {
        dot.className = `traffic-status-dot level-${level === 'lento' ? 'lento' : level === 'moderado' ? 'moderado' : 'fluido'}`;
    }
    if (legend) {
        legend.style.display = TrafficState.enabled ? 'block' : 'none';
        if (TrafficState.enabled && data) {
            if (periodEl) periodEl.textContent = data.periodLabel || 'Flujo en Mazatlán';
            if (speedEl) speedEl.textContent = data.avgBusSpeedKmh ? `~${Number(data.avgBusSpeedKmh).toFixed(0)} km/h` : '';
            if (srcEl) srcEl.textContent = getTrafficSourceHumanLabel(data);
        }
    }
}

async function toggleTrafficLayer() {
    TrafficState.enabled = !TrafficState.enabled;
    if (TrafficState.enabled) {
        await loadTrafficSummary({ force: !TrafficState.data });
    }
    updateTrafficUiControls();
    if (typeof renderTrafficOverlay === 'function') {
        renderTrafficOverlay(TrafficState.data, TrafficState.enabled);
    }
    if (TrafficState.enabled && TrafficState.data) {
        showToast(`${TrafficState.data.periodLabel || 'Tráfico'} · ${getTrafficSourceHumanLabel(TrafficState.data)}`);
    }
}

function computeRouteTrafficMetrics(travelCoords, busMeters) {
    const baseBusKmh = 21.9;
    const data = TrafficState.data;
    if (!data || !Array.isArray(data.corridors) || data.corridors.length === 0) {
        return { effectiveSpeedKmh: baseBusKmh, delayMin: 0, level: 'fluido' };
    }

    const coords = Array.isArray(travelCoords) ? travelCoords : [];
    const corridors = data.corridors;
    const cells = Array.isArray(data.communityCells) ? data.communityCells : [];

    let weightedSpeedSum = 0;
    let weightedFreeSum = 0;
    let matchedSamples = 0;

    if (coords.length > 0) {
        const step = Math.max(1, Math.floor(coords.length / 26));
        for (let i = 0; i < coords.length; i += step) {
            const p = coords[i];
            if (!p || typeof p.latitude !== 'number' || typeof p.longitude !== 'number') continue;

            let bestCorr = null;
            let bestDist = Infinity;
            for (const c of corridors) {
                if (!Array.isArray(c.points)) continue;
                for (const cp of c.points) {
                    const d = calculateDistanceMeters(p.latitude, p.longitude, cp[0], cp[1]);
                    if (d < bestDist) {
                        bestDist = d;
                        bestCorr = c;
                    }
                }
            }
            if (bestCorr && bestDist <= 750) {
                weightedSpeedSum += Number(bestCorr.speedKmh) || baseBusKmh;
                weightedFreeSum += Number(bestCorr.freeFlowBusKmh) || 24;
                matchedSamples++;
            } else {
                for (const cell of cells) {
                    if (calculateDistanceMeters(p.latitude, p.longitude, cell.lat, cell.lng) <= 500) {
                        weightedSpeedSum += Number(cell.speedKmh) || baseBusKmh;
                        weightedFreeSum += 23;
                        matchedSamples++;
                        break;
                    }
                }
            }
        }
    }

    let effectiveKmh;
    let freeKmh;
    if (matchedSamples > 0) {
        const matchedAvg = weightedSpeedSum / matchedSamples;
        const matchedFree = weightedFreeSum / matchedSamples;
        const coverage = Math.min(1, matchedSamples / 5);
        effectiveKmh = matchedAvg * coverage + (Number(data.avgBusSpeedKmh) || baseBusKmh) * (1 - coverage);
        freeKmh = matchedFree * coverage + 23.5 * (1 - coverage);
    } else {
        effectiveKmh = (Number(data.avgBusSpeedKmh) || baseBusKmh) * 0.55 + baseBusKmh * 0.45;
        freeKmh = 23.0;
    }

    let incidentDelayMin = 0;
    const roadIncidents = Array.isArray(data.roadIncidents) ? data.roadIncidents : [];
    if (coords.length > 0 && roadIncidents.length > 0) {
        const step = Math.max(1, Math.floor(coords.length / 24));
        for (const inc of roadIncidents) {
            if (typeof inc.latitude !== 'number' || typeof inc.longitude !== 'number') continue;
            let hitsRoute = false;
            for (let i = 0; i < coords.length; i += step) {
                const p = coords[i];
                if (p && typeof p.latitude === 'number' && typeof p.longitude === 'number'
                    && calculateDistanceMeters(p.latitude, p.longitude, inc.latitude, inc.longitude) <= 350) {
                    hitsRoute = true;
                    break;
                }
            }
            if (hitsRoute) {
                incidentDelayMin += inc.severity === 'danger' ? 4 : 2;
                if (incidentDelayMin >= 8) {
                    incidentDelayMin = 8;
                    break;
                }
            }
        }
    }

    effectiveKmh = Math.max(9.0, Math.min(26.0, Math.round(effectiveKmh * 10) / 10));
    let delayMin = incidentDelayMin;
    if (busMeters && isFinite(busMeters) && busMeters > 200) {
        const freeMin = (busMeters / 1000) / Math.max(18, freeKmh) * 60;
        const currMin = (busMeters / 1000) / effectiveKmh * 60;
        delayMin += Math.max(0, Math.round(currMin - freeMin));
    }

    const level = (effectiveKmh < 14.5 || delayMin >= 5) ? 'lento'
        : (effectiveKmh < 18.5 || delayMin >= 2) ? 'moderado'
        : 'fluido';

    return { effectiveSpeedKmh: effectiveKmh, delayMin, incidentDelayMin, level };
}

function formatTripTrafficSummaryHtml() {
    const data = TrafficState.data;
    if (!data) return '';
    const dotColor = data.overallLevel === 'lento' ? '#EF4444'
        : data.overallLevel === 'moderado' ? '#F59E0B' : '#10B981';
    const srcText = getTrafficSourceHumanLabel(data);
    let periodLabel = data.periodLabel || tUi('traffic_live_fallback');
    if (window.DonRuteroI18n && window.DonRuteroI18n.isEn()) {
        if (data.overallLevel === 'lento') periodLabel = tUi('traffic_pill_slow');
        else if (data.overallLevel === 'moderado') periodLabel = `${tUi('traffic_pill_mod')} (${tUi('traffic_flow_title')})`;
        else periodLabel = `${tUi('traffic_pill_fluid')} (${tUi('traffic_flow_title')})`;
    }
    return `
        <div class="trip-traffic-summary">
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;color:var(--text-primary);">
                <span style="width:8px;height:8px;border-radius:50%;background:${dotColor};display:inline-block;"></span>
                ${escapeUserHtml(periodLabel)}
            </span>
            <span style="font-size:0.7rem;color:var(--text-muted);">${escapeUserHtml(srcText)}</span>
        </div>
    `;
}

function formatOptionTrafficBadgeHtml(trafficInfo) {
    if (!trafficInfo) return '';
    if (trafficInfo.level === 'lento') {
        const extra = trafficInfo.delayMin > 0 ? ` (+${trafficInfo.delayMin} min)` : '';
        return `<span class="trip-traffic-pill lento">${escapeUserHtml(tUi('traffic_pill_slow'))}${extra}</span>`;
    }
    if (trafficInfo.level === 'moderado') {
        const extra = trafficInfo.delayMin > 0 ? ` (+${trafficInfo.delayMin} min)` : '';
        return `<span class="trip-traffic-pill moderado">${escapeUserHtml(tUi('traffic_pill_mod'))}${extra}</span>`;
    }
    return TrafficState.enabled ? `<span class="trip-traffic-pill fluido">${escapeUserHtml(tUi('traffic_pill_fluid'))}</span>` : '';
}

function initTrafficModule() {
    loadTrafficSummary();
    if (TrafficState.refreshTimer) clearInterval(TrafficState.refreshTimer);
    TrafficState.refreshTimer = setInterval(() => {
        if (TrafficState.enabled || document.getElementById('tab-planificador')?.classList.contains('active')) {
            loadTrafficSummary({ force: true });
        }
    }, 120000);
}

window.toggleTrafficLayer = toggleTrafficLayer;

// ----------------------------------------------------------
// MÓDULO DE PULSO COMUNITARIO, AVISOS VIVOS Y GUÍAS MAZATLÁN
// ----------------------------------------------------------
const ZONE_CENTER_PRESETS = {
    malecon: { label: 'Malecón (Av. Del Mar)', lat: 23.2247, lng: -106.4259 },
    buelna: { label: 'Av. Rafael Buelna', lat: 23.2442, lng: -106.4345 },
    ejercito: { label: 'Av. Ejército Mexicano', lat: 23.2285, lng: -106.4205 },
    insurgentes: { label: 'Av. Insurgentes', lat: 23.2318, lng: -106.4092 },
    sabalo: { label: 'Zona Dorada / Sábalo', lat: 23.2655, lng: -106.4648 },
    leyva: { label: 'Av. Gabriel Leyva', lat: 23.2148, lng: -106.4060 },
    centro: { label: 'Centro / Mercado Pino Suárez', lat: 23.2041, lng: -106.4218 },
    colosio: { label: 'Blvd. Colosio', lat: 23.2452, lng: -106.3953 },
    mex15: { label: 'Carretera Internacional / MEX 15', lat: 23.2585, lng: -106.4182 },
    marina: { label: 'Av. de la Marina', lat: 23.2758, lng: -106.4487 },
    cerritos: { label: 'Cerritos / Av. Sábalo Cerritos', lat: 23.2725, lng: -106.4665 },
    reforma: { label: 'Av. Reforma / Gran Plaza', lat: 23.2401, lng: -106.4367 },
    gutierrez_najera: { label: 'Av. Gutiérrez Nájera', lat: 23.2111, lng: -106.4199 },
    munich: { label: 'Av. Múnich / Juan Pablo II', lat: 23.2545, lng: -106.3940 },
    juarez: { label: 'Col. Benito Juárez', lat: 23.2295, lng: -106.4054 },
    pradera_dorada: { label: 'Pradera Dorada / Villa Verde', lat: 23.2682, lng: -106.3745 },
    urias: { label: 'Urías / Sur', lat: 23.2175, lng: -106.3765 },
    escobosa: { label: 'Av. Óscar Pérez Escobosa', lat: 23.2923, lng: -106.4524 }
};

const PulseState = {
    data: null,
    sightings: {},
    activeNotices: [],
    incidents: [],
    dismissedBannerIds: new Set(),
    pollTimer: null
};

async function loadLivePulse() {
    try {
        if (typeof Api === 'undefined' || typeof Api.getLivePulse !== 'function') return null;
        const data = await Api.getLivePulse();
        PulseState.data = data;
        PulseState.activeNotices = Array.isArray(data.activeNotices) ? data.activeNotices : [];
        PulseState.incidents = Array.isArray(data.incidents) ? data.incidents : [];
        PulseState.sightings = data.sightingsByRoute || {};

        updateNotificationsBadgeAndFeed();
        renderCityLiveBanner();
        if (typeof renderPulseMarkers === 'function') {
            renderPulseMarkers(data);
        }
        if (typeof window._refreshActiveSightingStatus === 'function') {
            window._refreshActiveSightingStatus();
        }
        if (currentFilter !== 'guias' && Array.isArray(allRoutes) && allRoutes.length > 0 && !document.getElementById('detail-panel')?.classList.contains('visible')) {
            document.querySelectorAll('.route-card[data-id]').forEach((card) => {
                const rid = card.getAttribute('data-id');
                const sub = card.querySelector('.route-submeta');
                if (!sub) return;
                const oldBadge = sub.querySelector('.route-pulse-badge');
                const s = PulseState.sightings[String(rid)];
                if (s) {
                    const text = `● Pasó hace ${Number(s.minutesAgo) <= 0 ? '<1' : Number(s.minutesAgo)} min`;
                    if (oldBadge) {
                        oldBadge.textContent = text;
                    } else {
                        const span = document.createElement('span');
                        span.className = 'route-pulse-badge';
                        span.title = 'Reportado por pasajero de Don Rutero';
                        span.textContent = text;
                        const distBadge = sub.querySelector('.distance-badge');
                        if (distBadge) sub.insertBefore(span, distBadge);
                        else sub.appendChild(span);
                    }
                } else if (oldBadge) {
                    oldBadge.remove();
                }
            });
        }
        return data;
    } catch (err) {
        console.warn('No se pudo actualizar pulso comunitario:', err && err.message ? err.message : err);
        return null;
    }
}

function normalizeSafeNoticeUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '';
    let url = rawUrl.trim().replace(/[),.;!?]+$/, '');
    if (!url || /[\u0000-\u001F\u007F\\]/.test(url)) return '';
    if (/^(javascript|data|vbscript|file|about|blob):/i.test(url)) return '';
    if (url.startsWith('/')) {
        return (url.startsWith('//') || url.startsWith('/\\')) ? '' : url;
    }
    if (/^www\./i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\//i.test(url)) return '';
    try {
        const parsed = new URL(url);
        if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
                || !parsed.hostname
                || parsed.username
                || parsed.password) {
            return '';
        }
        return parsed.href;
    } catch {
        return '';
    }
}

function noticeHostMatches(host, domains) {
    return domains.some((d) => host === d || host.endsWith('.' + d));
}

function extractFirstNoticeUrl(text) {
    if (typeof text !== 'string' || !text) return '';
    const m = text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/i);
    return m ? normalizeSafeNoticeUrl(m[0]) : '';
}

function detectNoticeLinkMeta(safeUrl, customLabel) {
    const cleanCustom = typeof customLabel === 'string' ? customLabel.trim() : '';
    const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    let kind = 'external';
    let label = isEn ? 'Open link' : 'Abrir enlace';
    let shortLabel = isEn ? 'Open' : 'Abrir';

    let host = '';
    let path = '';
    if (safeUrl && !safeUrl.startsWith('/')) {
        try {
            const parsed = new URL(safeUrl);
            host = (parsed.hostname || '').toLowerCase();
            path = (parsed.pathname || '').toLowerCase();
        } catch {
            host = '';
        }
    }

    if (safeUrl.startsWith('/') || noticeHostMatches(host, ['don-rutero.onrender.com'])) {
        kind = 'donrutero';
        label = isEn ? 'Open in Don Rutero' : 'Abrir en Don Rutero';
        shortLabel = isEn ? 'Go' : 'Ir';
    } else if (noticeHostMatches(host, ['facebook.com', 'fb.com', 'fb.watch', 'fb.me'])) {
        kind = 'facebook';
        label = isEn ? 'View on Facebook' : 'Ver en Facebook';
        shortLabel = 'Facebook';
    } else if (noticeHostMatches(host, ['instagram.com', 'instagr.am'])) {
        kind = 'instagram';
        label = isEn ? 'View on Instagram' : 'Ver en Instagram';
        shortLabel = 'Instagram';
    } else if (noticeHostMatches(host, ['tiktok.com'])) {
        kind = 'tiktok';
        label = isEn ? 'View on TikTok' : 'Ver en TikTok';
        shortLabel = 'TikTok';
    } else if (noticeHostMatches(host, ['youtube.com', 'youtu.be'])) {
        kind = 'youtube';
        label = isEn ? 'View on YouTube' : 'Ver en YouTube';
        shortLabel = 'YouTube';
    } else if (noticeHostMatches(host, ['x.com', 'twitter.com'])) {
        kind = 'x';
        label = isEn ? 'View on X' : 'Ver en X';
        shortLabel = isEn ? 'View X' : 'Ver X';
    } else if (noticeHostMatches(host, ['wa.me', 'whatsapp.com'])) {
        kind = 'whatsapp';
        label = isEn ? 'Open in WhatsApp' : 'Abrir en WhatsApp';
        shortLabel = 'WhatsApp';
    } else if (noticeHostMatches(host, ['t.me', 'telegram.me'])) {
        kind = 'telegram';
        label = isEn ? 'Open in Telegram' : 'Abrir en Telegram';
        shortLabel = 'Telegram';
    } else if (noticeHostMatches(host, ['maps.app.goo.gl'])
            || (noticeHostMatches(host, ['google.com']) && path.startsWith('/maps'))
            || host.startsWith('maps.google.')) {
        kind = 'maps';
        label = isEn ? 'View in Google Maps' : 'Ver en Google Maps';
        shortLabel = 'Maps';
    } else if (noticeHostMatches(host, ['paypal.me', 'paypal.com', 'ko-fi.com', 'buymeacoffee.com'])) {
        kind = 'donate';
        label = isEn ? 'Support / Donate' : 'Apoyar / Donar';
        shortLabel = isEn ? 'Support' : 'Apoyar';
    }

    return {
        kind,
        label: cleanCustom || label,
        shortLabel: cleanCustom && cleanCustom.length <= 16 ? cleanCustom : shortLabel,
        isInternal: safeUrl.startsWith('/')
    };
}

function formatNoticeBodyHtml(rawBody) {
    const text = String(rawBody || '');
    const regex = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
    let out = '';
    let lastIdx = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIdx) {
            out += escapeUserHtml(text.slice(lastIdx, match.index));
        }
        const rawToken = match[0];
        const safeUrl = normalizeSafeNoticeUrl(rawToken);
        const trimmedRaw = rawToken.replace(/[),.;!?]+$/, '');
        const trailingPunct = rawToken.slice(trimmedRaw.length);
        if (safeUrl) {
            out += `<a class="live-notice-inline-link" href="${escapeUserHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeUserHtml(trimmedRaw)}</a>${escapeUserHtml(trailingPunct)}`;
        } else {
            out += escapeUserHtml(rawToken);
        }
        lastIdx = regex.lastIndex;
    }
    if (lastIdx < text.length) {
        out += escapeUserHtml(text.slice(lastIdx));
    }
    return out;
}

function stripUrlsForBanner(text) {
    return String(text || '').replace(/(?:https?:\/\/|www\.)[^\s<>"']+/gi, '').replace(/\s{2,}/g, ' ').trim();
}

function updateNotificationsBadgeAndFeed() {
    const badge = document.getElementById('notif-badge');
    const liveList = document.getElementById('notifications-live-list');
    const incList = document.getElementById('pulse-incidents-list');

    const totalAlertCount = PulseState.activeNotices.length;
    if (badge) {
        badge.textContent = totalAlertCount > 9 ? '9+' : String(totalAlertCount);
        badge.style.display = totalAlertCount > 0 ? 'inline-flex' : 'none';
    }

    if (liveList) {
        if (PulseState.activeNotices.length === 0) {
            liveList.innerHTML = `<div class="pulse-empty-hint">${escapeUserHtml(tUi('pulse_empty_notices'))}</div>`;
        } else {
            liveList.innerHTML = PulseState.activeNotices.map((n) => {
                const isAuto = n.origin === 'auto_comunidad';
                const sev = n.severity === 'danger' ? 'danger' : (n.severity === 'warning' ? 'warning' : 'info');
                const tag = isAuto ? `Comunidad · ${Number(n.reportCount || 3)} reportes` : 'Aviso Don Rutero';
                const allowLinks = !isAuto;
                const noticeUrl = allowLinks ? (normalizeSafeNoticeUrl(n.actionUrl || '') || extractFirstNoticeUrl(n.body)) : '';
                const linkMeta = noticeUrl ? detectNoticeLinkMeta(noticeUrl, n.actionLabel) : null;
                const actionLinkHtml = noticeUrl
                    ? `<a class="btn-notice-link kind-${escapeUserHtml(linkMeta.kind)}" href="${escapeUserHtml(noticeUrl)}"${linkMeta.isInternal ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escapeUserHtml(linkMeta.label)} ↗</a>`
                    : '';
                const clearTarget = Number(n.reportCount || 0) >= 5 ? 3 : 2;
                const clearBtn = isAuto
                    ? `<button type="button" class="btn-pulse-clear" onclick="confirmNoticeClearFromUi(${Number(n.id)})">Ya está todo bien${Number(n.clearCount || 0) > 0 ? ` (${Number(n.clearCount)}/${clearTarget})` : ''}</button>`
                    : '';
                const actionsHtml = (actionLinkHtml || clearBtn)
                    ? `<div class="live-notice-actions">${actionLinkHtml}${clearBtn}</div>`
                    : '';
                return `
                    <div class="live-notice-card sev-${sev}">
                        <div class="live-notice-top">
                            <span class="live-notice-origin">${escapeUserHtml(tag)}</span>
                            <span class="live-notice-zone">${escapeUserHtml(n.zoneLabel || 'Mazatlán')}</span>
                        </div>
                        <h4 class="live-notice-title">${escapeUserHtml(n.title)}</h4>
                        <p class="live-notice-body">${allowLinks ? formatNoticeBodyHtml(n.body) : escapeUserHtml(n.body)}</p>
                        ${actionsHtml}
                    </div>
                `;
            }).join('');
        }
    }

    if (incList) {
        if (!incList.dataset.pulseBound) {
            incList.dataset.pulseBound = '1';
            incList.addEventListener('click', (e) => {
                const btn = e.target.closest('button[data-pulse-action]');
                if (!btn) return;
                const key = btn.dataset.incidentKey || '';
                if (!key) return;
                if (btn.dataset.pulseAction === 'confirm-incident') {
                    confirmIncidentMatchFromUi(key);
                } else if (btn.dataset.pulseAction === 'clear-zone') {
                    confirmZoneClearFromUi(key);
                }
            });
        }
        const pendingIncidents = PulseState.incidents.filter((i) => !i.escalated);
        if (pendingIncidents.length === 0) {
            incList.innerHTML = '';
        } else {
            incList.innerHTML = pendingIncidents.map((inc) => {
                const actionKey = inc.incidentKey || inc.zoneKey || '';
                const typeTag = inc.typeLabel ? `<span>${escapeUserHtml(inc.typeLabel)}</span> · ` : '';
                return `
                <div class="pulse-pending-item">
                    <div style="min-width:0;">
                        <strong>${escapeUserHtml(inc.zoneLabel)}</strong> · ${typeTag}${escapeUserHtml(inc.description)}
                        <span class="pulse-progress-pill">${Number(inc.distinctReporters)}/${Number(inc.threshold || 3)}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                        <button type="button" class="pulse-mini-link" data-pulse-action="confirm-incident" data-incident-key="${escapeUserHtml(actionKey)}">+1 Yo igual</button>
                        <button type="button" class="pulse-mini-link" data-pulse-action="clear-zone" data-incident-key="${escapeUserHtml(actionKey)}">Ya está libre</button>
                    </div>
                </div>
            `;
            }).join('');
        }
    }
}

function renderCityLiveBanner() {
    const banner = document.getElementById('city-live-banner');
    const badgeEl = document.getElementById('city-live-banner-badge');
    const textEl = document.getElementById('city-live-banner-text');
    const linkEl = document.getElementById('city-live-banner-link');
    if (!banner || !textEl) return;

    const candidate = PulseState.activeNotices.find((n) => n.pinBanner && !PulseState.dismissedBannerIds.has(Number(n.id)));
    if (!candidate) {
        banner.style.display = 'none';
        return;
    }

    const isEn = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    banner.className = `city-live-banner sev-${candidate.severity === 'danger' ? 'danger' : (candidate.severity === 'warning' ? 'warning' : 'info')}`;
    if (badgeEl) {
        badgeEl.textContent = candidate.origin === 'auto_comunidad'
            ? (isEn ? 'CLOSURE' : 'BLOQUEO')
            : (isEn ? 'NOTICE' : 'AVISO');
    }
    const allowBannerLink = candidate.origin !== 'auto_comunidad';
    const bannerUrl = allowBannerLink ? (normalizeSafeNoticeUrl(candidate.actionUrl || '') || extractFirstNoticeUrl(candidate.body)) : '';
    const cleanBody = bannerUrl ? (stripUrlsForBanner(candidate.body) || candidate.body) : candidate.body;
    let displayTitle = candidate.title || '';
    let displayBody = cleanBody || '';
    if (isEn) {
        if (/grupo de facebook de don rutero/i.test(`${displayTitle} ${displayBody}`)) {
            displayTitle = 'New Don Rutero Facebook group!';
            displayBody = 'Join the Mazatlán bus riders community for live updates.';
        } else if (window.DonRuteroI18n && typeof window.DonRuteroI18n.translateRouteDescription === 'function') {
            displayTitle = window.DonRuteroI18n.translateRouteDescription(displayTitle);
            displayBody = window.DonRuteroI18n.translateRouteDescription(displayBody);
        }
    }
    textEl.textContent = displayBody ? `${displayTitle}: ${displayBody}` : displayTitle;
    if (linkEl) {
        if (bannerUrl) {
            const meta = detectNoticeLinkMeta(bannerUrl, candidate.actionLabel);
            linkEl.href = bannerUrl;
            linkEl.textContent = `${meta.shortLabel} ↗`;
            linkEl.title = meta.label;
            if (meta.isInternal) {
                linkEl.removeAttribute('target');
                linkEl.removeAttribute('rel');
            } else {
                linkEl.setAttribute('target', '_blank');
                linkEl.setAttribute('rel', 'noopener noreferrer');
            }
            linkEl.style.display = 'inline-flex';
        } else {
            linkEl.style.display = 'none';
            linkEl.removeAttribute('href');
        }
    }
    const moreBtn = document.getElementById('city-live-banner-more');
    const closeBtn = document.getElementById('city-live-banner-close');
    if (moreBtn) moreBtn.textContent = isEn ? 'View' : 'Ver';
    if (closeBtn) {
        const hideLabel = isEn ? 'Hide banner' : 'Ocultar banner';
        closeBtn.title = hideLabel;
        closeBtn.setAttribute('aria-label', hideLabel);
    }
    banner.dataset.noticeId = String(candidate.id);
    banner.style.display = 'flex';
}

async function confirmNoticeClearFromUi(noticeId) {
    try {
        const res = await Api.clearPulseNotice(noticeId);
        showToast(res.message || 'Confirmación enviada');
        await loadLivePulse();
    } catch (err) {
        showToast(err.message || 'No se pudo enviar confirmación', 'error');
    }
}

async function confirmZoneClearFromUi(zoneOrIncidentKey) {
    if (!zoneOrIncidentKey) return;
    try {
        const res = await Api.clearZoneIncident(zoneOrIncidentKey);
        showToast(res.message || 'Confirmación enviada');
        await loadLivePulse();
    } catch (err) {
        showToast(err.message || 'No se pudo confirmar despeje', 'error');
    }
}

async function confirmIncidentMatchFromUi(incidentKey) {
    if (!incidentKey) return;
    try {
        const res = await Api.confirmPulseIncident(incidentKey);
        showToast(res.message || 'Confirmación registrada');
        await loadLivePulse();
    } catch (err) {
        showToast(err.message || 'No se pudo confirmar el reporte', 'error');
    }
}

function isInsideMazatlanClientCoords(lat, lng) {
    return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)
        && lat >= 23.12 && lat <= 23.38 && lng >= -106.56 && lng <= -106.30;
}

function resolveQuickSightingLocation(routeId) {
    return new Promise((resolve) => {
        const fallback = () => {
            if (window.currentSearchLocation && isInsideMazatlanClientCoords(window.currentSearchLocation.lat, window.currentSearchLocation.lng)) {
                resolve({ lat: window.currentSearchLocation.lat, lng: window.currentSearchLocation.lng, source: 'search' });
                return;
            }
            if (window._lastFocusedRouteStop && Number(window._lastFocusedRouteStop.routeId) === Number(routeId)) {
                resolve({ lat: window._lastFocusedRouteStop.lat, lng: window._lastFocusedRouteStop.lng, source: 'stop', stopName: window._lastFocusedRouteStop.name });
                return;
            }
            resolve(null);
        };

        if (window._lastKnownGpsLocation && (Date.now() - window._lastKnownGpsLocation.ts) < 45000) {
            resolve({ lat: window._lastKnownGpsLocation.lat, lng: window._lastKnownGpsLocation.lng, source: 'gps' });
            return;
        }
        if (!('geolocation' in navigator)) {
            fallback();
            return;
        }
        let settled = false;
        const timer = setTimeout(() => {
            if (!settled) { settled = true; fallback(); }
        }, 3500);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                const lat = pos?.coords?.latitude;
                const lng = pos?.coords?.longitude;
                if (isInsideMazatlanClientCoords(lat, lng)) {
                    window._lastKnownGpsLocation = { lat, lng, ts: Date.now() };
                    resolve({ lat, lng, source: 'gps' });
                } else {
                    fallback();
                }
            },
            () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                fallback();
            },
            { enableHighAccuracy: true, timeout: 3200, maximumAge: 45000 }
        );
    });
}

function computePolylineSegmentMeters(coords, startIdx, endIdx) {
    if (!Array.isArray(coords) || coords.length < 2) return 0;
    const a = Math.max(0, Math.min(startIdx, endIdx));
    const b = Math.min(coords.length - 1, Math.max(startIdx, endIdx));
    let total = 0;
    for (let i = a; i < b; i++) {
        total += calculateDistanceMeters(coords[i].latitude, coords[i].longitude, coords[i + 1].latitude, coords[i + 1].longitude);
    }
    return total;
}

function computeSightingRelativeHint(sighting, route, coords) {
    if (!sighting || typeof sighting.latitude !== 'number' || typeof sighting.longitude !== 'number') return '';
    if (!Array.isArray(coords) || coords.length < 2) return '';

    const gpsValid = window._lastKnownGpsLocation && (Date.now() - window._lastKnownGpsLocation.ts) < 180000
        ? window._lastKnownGpsLocation : null;
    const ref = gpsValid
        || (window.currentSearchLocation && isInsideMazatlanClientCoords(window.currentSearchLocation.lat, window.currentSearchLocation.lng) ? window.currentSearchLocation : null)
        || (window._lastFocusedRouteStop && Number(window._lastFocusedRouteStop.routeId) === Number(route.id) ? window._lastFocusedRouteStop : null);
    if (!ref) return '';

    const sightPt = findClosestPointOnRoute({ coordinatesList: coords }, sighting.latitude, sighting.longitude);
    const userPt = findClosestPointOnRoute({ coordinatesList: coords }, ref.lat, ref.lng);
    if (!sightPt || !userPt || sightPt.segIdx < 0 || userPt.segIdx < 0 || userPt.dist > 2500) return '';

    const directGap = calculateDistanceMeters(sightPt.lat, sightPt.lng, userPt.lat, userPt.lng);
    if (Math.abs(sightPt.segIdx - userPt.segIdx) <= 2 || directGap < 180) {
        return 'muy cerca de tu punto';
    }

    if (!isRouteClosedLoop(coords)) {
        const distM = computePolylineSegmentMeters(coords, sightPt.segIdx, userPt.segIdx);
        return sightPt.segIdx < userPt.segIdx
            ? `~${formatDistanceInfo(distM)} antes de tu punto`
            : `ya pasó (~${formatDistanceInfo(distM)} después)`;
    }

    const totalM = computePolylineSegmentMeters(coords, 0, coords.length - 1);
    const forwardM = sightPt.segIdx <= userPt.segIdx
        ? computePolylineSegmentMeters(coords, sightPt.segIdx, userPt.segIdx)
        : computePolylineSegmentMeters(coords, sightPt.segIdx, coords.length - 1) + computePolylineSegmentMeters(coords, 0, userPt.segIdx);
    const behindM = Math.max(0, totalM - forwardM);
    if (forwardM <= behindM) {
        return `~${formatDistanceInfo(forwardM)} antes de tu punto`;
    }
    return `ya pasó (~${formatDistanceInfo(behindM)} después)`;
}

function updateDetailPulseActions(route, routeStops, coords = []) {
    const statusEl = document.getElementById('detail-sighting-status');
    const sightingBtn = document.getElementById('detail-sighting-btn');
    const shareBtn = document.getElementById('detail-share-btn');
    if (!route) return;

    const renderStatus = () => {
        const s = PulseState.sightings[String(route.id)];
        if (statusEl) {
            if (s) {
                const isEnMode = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
                const minsText = Number(s.minutesAgo) <= 0
                    ? (isEnMode ? 'under 1 min' : 'menos de 1 min')
                    : `${Number(s.minutesAgo)} min`;
                const stopPart = s.stopName ? (isEnMode ? ` near ${s.stopName}` : ` cerca de ${s.stopName}`) : '';
                const relHint = computeSightingRelativeHint(s, route, coords);
                const relPart = relHint ? ` · ${relHint}` : '';
                const locateBtn = (typeof s.latitude === 'number' && typeof s.longitude === 'number')
                    ? `<button type="button" class="pulse-locate-link" onclick="focusBusSightingOnMap(${Number(route.id)})">${escapeUserHtml(tUi('sighting_locate'))}</button>`
                    : '';
                statusEl.innerHTML = `<span class="pulse-live-dot-inline"></span> ${escapeUserHtml(tUi('sighting_seen_ago', { t: minsText }))}${escapeUserHtml(stopPart)}${escapeUserHtml(relPart)}${locateBtn}`;
            } else {
                statusEl.textContent = tUi('sighting_empty');
            }
        }
    };
    window._refreshActiveSightingStatus = renderStatus;
    renderStatus();

    if (sightingBtn) {
        sightingBtn.disabled = false;
        sightingBtn.onclick = async () => {
            sightingBtn.disabled = true;
            try {
                const loc = await resolveQuickSightingLocation(route.id);
                let nearStop = (loc && loc.stopName) ? loc.stopName : '';
                let postLat = null;
                let postLng = null;
                let dirHint = 'IDA';

                if (loc) {
                    const closest = findClosestPointOnRoute({ coordinatesList: coords, stopsList: routeStops }, loc.lat, loc.lng);
                    if (closest && closest.dist <= 750 && closest.lat != null) {
                        postLat = closest.lat;
                        postLng = closest.lng;
                        if (Array.isArray(coords) && coords.length > 4 && closest.segIdx > coords.length / 2) {
                            dirHint = 'VUELTA';
                        }
                    } else if (!closest || closest.dist <= 3000) {
                        postLat = loc.lat;
                        postLng = loc.lng;
                    }
                    if (!nearStop && Array.isArray(routeStops) && routeStops.length > 0) {
                        let bestD = 900;
                        routeStops.forEach((rs) => {
                            if (!rs.stop) return;
                            const d = calculateDistanceMeters(loc.lat, loc.lng, rs.stop.latitude, rs.stop.longitude);
                            if (d < bestD) { bestD = d; nearStop = rs.stop.name; }
                        });
                    }
                }

                const res = await Api.postBusSighting(route.id, route.name, dirHint, nearStop, postLat, postLng);
                if (res && res.summary) {
                    PulseState.sightings[String(route.id)] = res.summary;
                }
                showToast(postLat != null
                    ? '¡Aviso publicado por 15 min con punto en el mapa!'
                    : (res.message || '¡Aviso publicado por 15 min!'));
                renderStatus();
                if (typeof renderPulseMarkers === 'function') {
                    renderPulseMarkers(PulseState);
                }
                loadLivePulse();
            } catch (err) {
                showToast(err.message || 'Espera un momento antes de reportar otra vez', 'error');
            } finally {
                setTimeout(() => { sightingBtn.disabled = false; }, 3000);
            }
        };
    }

    if (shareBtn) {
        shareBtn.onclick = () => shareSingleRoute(route);
    }
}

function initCommunityPulse() {
    loadLivePulse();
    if (PulseState.pollTimer) clearInterval(PulseState.pollTimer);
    PulseState.pollTimer = setInterval(() => loadLivePulse(), 45000);

    const toggleFormBtn = document.getElementById('toggle-pulse-incident-form');
    const incForm = document.getElementById('pulse-incident-form');
    const typeSel = document.getElementById('pulse-inc-type');
    const customTypeIn = document.getElementById('pulse-inc-custom-type');
    const zoneSel = document.getElementById('pulse-inc-zone');
    const customZoneIn = document.getElementById('pulse-inc-custom-zone');

    if (toggleFormBtn && incForm) {
        toggleFormBtn.addEventListener('click', () => {
            const visible = incForm.style.display === 'flex';
            incForm.style.display = visible ? 'none' : 'flex';
            toggleFormBtn.textContent = visible ? tUi('notices_report_now') : tUi('close_word');
        });
    }
    if (typeSel && customTypeIn) {
        typeSel.addEventListener('change', () => {
            customTypeIn.style.display = typeSel.value === 'otro' ? 'block' : 'none';
            if (typeSel.value === 'otro') customTypeIn.focus();
        });
    }
    if (zoneSel && customZoneIn) {
        zoneSel.addEventListener('change', () => {
            customZoneIn.style.display = zoneSel.value === 'custom' ? 'block' : 'none';
            if (zoneSel.value === 'custom') customZoneIn.focus();
        });
    }
    if (incForm) {
        incForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const type = typeSel?.value || 'bloqueo';
            const customType = customTypeIn?.value.trim() || '';
            const zoneVal = zoneSel?.value || 'malecon';
            const customLabel = customZoneIn?.value.trim() || '';
            const desc = document.getElementById('pulse-inc-desc')?.value.trim() || '';

            if (type === 'otro' && !customType) {
                showToast('Escribe qué incidente está pasando en la calle.', 'error');
                customTypeIn?.focus();
                return;
            }
            const preset = ZONE_CENTER_PRESETS[zoneVal];
            const zoneKey = zoneVal === 'custom' ? customLabel : zoneVal;
            const zoneLabel = zoneVal === 'custom' ? customLabel : (preset ? preset.label : zoneVal);
            if (!zoneKey) {
                showToast('Escribe la avenida, calle o colonia afectada.', 'error');
                customZoneIn?.focus();
                return;
            }
            const recentGps = (window._lastKnownGpsLocation && (Date.now() - window._lastKnownGpsLocation.ts) < 180000
                && isInsideMazatlanClientCoords(window._lastKnownGpsLocation.lat, window._lastKnownGpsLocation.lng))
                ? window._lastKnownGpsLocation : null;
            const center = (mapInstance && typeof mapInstance.getCenter === 'function') ? mapInstance.getCenter() : null;
            const centerInside = center && isInsideMazatlanClientCoords(center.lat, center.lng) ? center : null;
            const lat = preset ? preset.lat : (recentGps ? recentGps.lat : (centerInside ? centerInside.lat : null));
            const lng = preset ? preset.lng : (recentGps ? recentGps.lng : (centerInside ? centerInside.lng : null));

            try {
                const res = await Api.postPulseIncident({
                    type, customType, zoneKey, zoneLabel, description: desc, latitude: lat, longitude: lng
                });
                showToast(res.message || 'Reporte enviado');
                if (customTypeIn) customTypeIn.value = '';
                if (customZoneIn) customZoneIn.value = '';
                if (document.getElementById('pulse-inc-desc')) document.getElementById('pulse-inc-desc').value = '';
                incForm.style.display = 'none';
                if (toggleFormBtn) toggleFormBtn.textContent = '+ Reportar ahora';
                await loadLivePulse();
            } catch (err) {
                showToast(err.message || 'No se pudo enviar el reporte', 'error');
            }
        });
    }

    const bannerClose = document.getElementById('city-live-banner-close');
    const bannerMore = document.getElementById('city-live-banner-more');
    const banner = document.getElementById('city-live-banner');
    if (bannerClose && banner) {
        bannerClose.addEventListener('click', () => {
            const nid = Number(banner.dataset.noticeId);
            if (nid) PulseState.dismissedBannerIds.add(nid);
            banner.style.display = 'none';
        });
    }
    if (bannerMore) {
        bannerMore.addEventListener('click', () => {
            const nm = document.getElementById('notifications-modal');
            if (nm) nm.style.display = 'flex';
        });
    }
}

// ----------------------------------------------------------
// MODO TURISTA CURADO, ATAJOS, AHORRO Y COMPARTIR WHATSAPP
// ----------------------------------------------------------
const CURATED_TOURIST_GUIDES = [
    {
        title: 'Centro Histórico → Zona Dorada',
        titleEn: 'Historic Center → Golden Zone',
        badge: 'Ahorras ~$120 vs app/taxi',
        badgeEn: 'Save ~$6 USD vs taxi',
        fare: '$13–$16 MXN',
        tip: 'Sube por Av. Ejército Mexicano o Malecón (Sábalo Centro / Cerritos). Bájate frente a Plaza Laguna o Las Flores.',
        tipEn: 'Board along Av. del Mar (Malecón) on "Sábalo Centro" or "Cerritos". Get off across from Plaza Laguna / Las Flores.',
        from: { lat: 23.2041, lng: -106.4218, name: 'Centro / Mercado Pino Suárez' },
        to: { lat: 23.2555, lng: -106.4581, name: 'Zona Dorada' }
    },
    {
        title: 'Terminal de Cruceros → Malecón / Acuario',
        titleEn: 'Cruise Port → Malecón / Aquarium',
        badge: 'Ahorras ~$140 vs taxi puerto',
        badgeEn: 'Save ~$7 USD vs port taxi',
        fare: '$13–$16 MXN',
        tip: 'Camina hacia Av. Gabriel Leyva / Miguel Alemán afuera del puerto y toma ruta al Norte hacia Av. Del Mar.',
        tipEn: 'Walk 2 blocks out to Av. Gabriel Leyva / Miguel Alemán and take any northbound bus to Av. del Mar.',
        from: { lat: 23.1920, lng: -106.4160, name: 'Terminal de Cruceros' },
        to: { lat: 23.2279, lng: -106.4275, name: 'Gran Acuario Mazatlán' }
    },
    {
        title: 'Zona Dorada → El Faro Mazatlán',
        titleEn: 'Golden Zone → El Faro Lighthouse',
        badge: 'Ahorras ~$130 vs taxi',
        badgeEn: 'Save ~$6.50 USD vs taxi',
        fare: '$13–$16 MXN',
        tip: 'Toma Sábalo Centro hacia el Sur por toda la bahía; bájate en la glorieta de Olas Altas / Escollera y camina 6 min.',
        tipEn: 'Board "Sábalo Centro" southbound along the bay; get off at the Olas Altas / breakwater roundabout and walk 6 min.',
        from: { lat: 23.2555, lng: -106.4581, name: 'Zona Dorada' },
        to: { lat: 23.1825, lng: -106.4282, name: 'El Faro Mazatlán' }
    },
    {
        title: 'Central Camionera → Zona Dorada',
        titleEn: 'Main Bus Terminal → Golden Zone',
        badge: 'Ahorras ~$110 vs taxi central',
        badgeEn: 'Save ~$5.50 USD vs taxi',
        fare: '$13–$16 MXN',
        tip: 'Sal a Av. Ejército Mexicano (a 2 cuadras); casi todas las rutas al Norte cruzan Rafael Buelna y Zona Dorada.',
        tipEn: 'Walk 2 blocks out to Av. Ejército Mexicano; most northbound buses cross Rafael Buelna & Golden Zone.',
        from: { lat: 23.2194, lng: -106.4158, name: 'Central Camionera' },
        to: { lat: 23.2555, lng: -106.4581, name: 'Zona Dorada' }
    },
    {
        title: 'Centro → Playas de Cerritos',
        titleEn: 'Downtown → Cerritos Beaches',
        badge: 'Ahorras ~$170 vs app/taxi',
        badgeEn: 'Save ~$8.50 USD vs taxi',
        fare: '$13–$16 MXN',
        tip: 'Busca camiones con letrero "Sábalo Cerritos" o "Cerritos Juárez"; te llevan directo hasta la zona norte de hoteles.',
        tipEn: 'Look for buses marked "Sábalo Cerritos" or "Cerritos Juárez"—they run straight up to the north resort zone.',
        from: { lat: 23.2041, lng: -106.4218, name: 'Centro Mazatlán' },
        to: { lat: 23.2980, lng: -106.4840, name: 'Playa Cerritos' }
    }
];

function renderTouristGuidesList() {
    const list = document.getElementById('route-list');
    if (!list) return;
    const isEnMode = Boolean(window.DonRuteroI18n && window.DonRuteroI18n.isEn());
    list.innerHTML = `
        <div class="guides-intro-banner">
            <strong>${escapeUserHtml(tUi('guides_intro_title'))}</strong>
            <span>${escapeUserHtml(tUi('guides_intro_sub'))}</span>
        </div>
    `;
    CURATED_TOURIST_GUIDES.forEach((g, idx) => {
        const card = document.createElement('div');
        card.className = 'guide-card';
        const title = isEnMode && g.titleEn ? g.titleEn : g.title;
        const badge = isEnMode && g.badgeEn ? g.badgeEn : g.badge;
        const tip = isEnMode && g.tipEn ? g.tipEn : g.tip;
        const activeFare = fareMode === 'student'
            ? (isEnMode ? '$3.50 MXN (Student)' : '$3.50 MXN (Est.)')
            : g.fare;
        card.innerHTML = `
            <div class="guide-card-top">
                <span class="guide-fare-pill">${escapeUserHtml(activeFare)}</span>
                <span class="guide-save-pill">${escapeUserHtml(badge)}</span>
            </div>
            <h4 class="guide-title">${escapeUserHtml(title)}</h4>
            <p class="guide-tip">${escapeUserHtml(tip)}</p>
            <button type="button" class="btn-guide-launch" onclick="launchCuratedGuide(${idx})">${escapeUserHtml(tUi('guides_launch_btn'))}</button>
        `;
        list.appendChild(card);
    });
}

function launchCuratedGuide(idx) {
    const g = CURATED_TOURIST_GUIDES[idx];
    if (!g) return;
    switchSidebarMode('planificador');
    selectedOrigin = { lat: g.from.lat, lng: g.from.lng, name: g.from.name };
    selectedDestination = { lat: g.to.lat, lng: g.to.lng, name: g.to.name };
    const oIn = document.getElementById('origin-input');
    const dIn = document.getElementById('destination-input');
    if (oIn) oIn.value = g.from.name;
    if (dIn) dIn.value = g.to.name;
    calculateTripRoute({ autoSelectFirst: true });
    if (isMobileViewport()) setMobileSheetState('half');
}
window.launchCuratedGuide = launchCuratedGuide;

const SHORTCUTS_STORAGE_KEY = 'donrutero_user_shortcuts_v1';
const SHORTCUT_DEFS = [
    {
        key: 'casa',
        label: 'Casa',
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"></path><path d="M5 9.5V20h14V9.5"></path></svg>'
    },
    {
        key: 'chamba',
        label: 'Chamba',
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>'
    },
    {
        key: 'escuela',
        label: 'Escuela',
        svg: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10l-10-5-10 5 10 5 10-5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>'
    }
];

function getSavedShortcuts() {
    try {
        const raw = localStorage.getItem(SHORTCUTS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch (_) {
        return {};
    }
}

function saveShortcutsMap(obj) {
    try { localStorage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(obj)); } catch (_) {}
}

function renderPlannerShortcuts() {
    const row = document.getElementById('planner-shortcuts-row');
    if (!row) return;
    const saved = getSavedShortcuts();
    row.innerHTML = SHORTCUT_DEFS.map((s) => {
        const localizedLabel = tUi(`shortcut_${s.key}`, null, s.label);
        const item = saved[s.key];
        if (item && item.lat && item.lng) {
            return `
                <div class="shortcut-chip-wrap">
                    <button type="button" class="shortcut-chip is-saved" onclick="usePlannerShortcut('${s.key}')" title="${escapeUserHtml(tUi('shortcut_goto', { name: item.name }))}">
                        ${s.svg} ${escapeUserHtml(localizedLabel)}
                    </button>
                    <button type="button" class="shortcut-clear-btn" onclick="clearPlannerShortcut('${s.key}')" title="${escapeUserHtml(localizedLabel)}">&times;</button>
                </div>
            `;
        }
        return `
            <button type="button" class="shortcut-chip" onclick="saveCurrentAsShortcut('${s.key}')" title="${escapeUserHtml(tUi('shortcut_save_hint', { label: localizedLabel }))}">
                ${s.svg} + ${escapeUserHtml(localizedLabel)}
            </button>
        `;
    }).join('');
}

function saveCurrentAsShortcut(key) {
    const target = selectedDestination || selectedOrigin;
    if (!target || !target.lat || !target.lng) {
        showToast(`Primero elige un Destino en el cuadro de abajo y luego toca "+ ${key}" para guardarlo.`);
        return;
    }
    const saved = getSavedShortcuts();
    saved[key] = { lat: target.lat, lng: target.lng, name: target.name || key };
    saveShortcutsMap(saved);
    renderPlannerShortcuts();
    showToast(`Guardado "${target.name}" como tu atajo de ${key}`);
}

async function usePlannerShortcut(key) {
    const saved = getSavedShortcuts();
    const item = saved[key];
    if (!item) return;
    selectedDestination = { lat: item.lat, lng: item.lng, name: item.name };
    const dIn = document.getElementById('destination-input');
    if (dIn) dIn.value = item.name;

    if (!selectedOrigin && window.currentSearchLocation) {
        selectedOrigin = {
            lat: window.currentSearchLocation.lat,
            lng: window.currentSearchLocation.lng,
            name: window.currentSearchLocation.name || 'Mi ubicación'
        };
        const oIn = document.getElementById('origin-input');
        if (oIn) oIn.value = selectedOrigin.name;
    }
    if (selectedOrigin && selectedDestination) {
        calculateTripRoute();
    } else {
        showToast(`Destino fijado en ${item.name}. Ahora indica tu origen o toca el botón GPS.`);
    }
}

function clearPlannerShortcut(key) {
    const saved = getSavedShortcuts();
    delete saved[key];
    saveShortcutsMap(saved);
    renderPlannerShortcuts();
}

window.saveCurrentAsShortcut = saveCurrentAsShortcut;
window.usePlannerShortcut = usePlannerShortcut;
window.clearPlannerShortcut = clearPlannerShortcut;

function formatTripSavingsHtml(opt) {
    if (!opt || !opt.busMeters) return '';
    const km = Math.max(1.5, opt.busMeters / 1000);
    const estTaxiMxn = Math.round(Math.max(70, Math.min(240, 48 + km * 11)));
    const busCost = (typeof fareMode !== 'undefined' && fareMode === 'student') ? 3.5 : (opt.type === 'transfer' ? 26 : 13);
    const saved = Math.max(45, Math.round(estTaxiMxn - busCost));
    return `<div class="trip-savings-pill">Ahorras ~$${saved} MXN aprox. vs taxi o app en este tramo</div>`;
}

async function shareTextOrWhatsapp(text, url) {
    const full = `${text}\n${url}`;
    if (navigator.share) {
        try {
            await navigator.share({ title: 'Don Rutero · Mazatlán', text, url });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(full)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
}

function shareSingleRoute(route) {
    if (!route) return;
    const shareUrl = `${window.location.origin}/?ruta=${encodeURIComponent(route.id)}`;
    const text = `Así te vas en el camión ${route.name.trim()} en Mazatlán (Don Rutero):`;
    shareTextOrWhatsapp(text, shareUrl);
}

function shareTripOption(idx) {
    const opt = Array.isArray(window._tripComputedOptions) ? window._tripComputedOptions[idx] : null;
    if (!opt || !selectedOrigin || !selectedDestination) return;
    const params = new URLSearchParams({
        fromLat: String(Number(selectedOrigin.lat).toFixed(5)),
        fromLng: String(Number(selectedOrigin.lng).toFixed(5)),
        fromName: selectedOrigin.name || 'Origen',
        toLat: String(Number(selectedDestination.lat).toFixed(5)),
        toLng: String(Number(selectedDestination.lng).toFixed(5)),
        toName: selectedDestination.name || 'Destino'
    });
    const shareUrl = `${window.location.origin}/?${params.toString()}`;
    const text = opt.type === 'transfer'
        ? `Cómo llegar en camión (${selectedOrigin.name} -> ${selectedDestination.name}): Toma ${opt.routeA.name.trim()} y transborda a ${opt.routeB.name.trim()}. Checa dónde subir en Don Rutero:`
        : `Cómo llegar en camión (${selectedOrigin.name} -> ${selectedDestination.name}): Toma el ${opt.routeA.name.trim()} (sube cerca de ${opt.boardLabel || 'tu origen'}). Ve el trazado en Don Rutero:`;
    shareTextOrWhatsapp(text, shareUrl);
}
window.shareTripOption = shareTripOption;

// ----------------------------------------------------------
// ALARMA DE BAJADA Y NOTIFICACIÓN EN BARRA (VOY A BORDO)
// ----------------------------------------------------------
function toggleOnboardAlarm() {
    onboardState.alarmEnabled = !onboardState.alarmEnabled;
    const btn = document.getElementById('onboard-alarm-btn');
    if (btn) {
        btn.classList.toggle('active', onboardState.alarmEnabled);
        btn.innerHTML = onboardState.alarmEnabled
            ? '<img src="assets/icons/ui_campana.svg" alt="" style="width:13px;height:13px;vertical-align:-2px;"> Alarma bajada: ON'
            : '<img src="assets/icons/ui_campana.svg" alt="" style="width:13px;height:13px;vertical-align:-2px;opacity:0.5;"> Alarma: OFF';
    }
    if (onboardState.alarmEnabled && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
    }
    showToast(onboardState.alarmEnabled ? 'Alarma de bajada activada (~300 m antes)' : 'Alarma de bajada silenciada');
}
window.toggleOnboardAlarm = toggleOnboardAlarm;

function playDropoffChime(isFinalStop) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const notes = isFinalStop ? [587.33, 783.99, 987.77] : [523.25, 659.25];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
            gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.14 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + i * 0.14);
            osc.stop(ctx.currentTime + i * 0.14 + 0.26);
        });
        setTimeout(() => ctx.close().catch(() => {}), 1200);
    } catch (_) {}
}

let _onboardSwRegPromise = null;
function ensureOnboardServiceWorker() {
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    const isSecureOrigin = window.location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (!isSecureOrigin) return Promise.resolve(null);
    if (!_onboardSwRegPromise) {
        _onboardSwRegPromise = navigator.serviceWorker.register('sw.js')
            .then(() => navigator.serviceWorker.ready)
            .catch(() => null);
    }
    return _onboardSwRegPromise;
}

function getSafeNotifHexColor(color, fallback = '#E63E21') {
    const val = String(color || '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
}

function buildOnboardNotifRoundIconUrl(routeColor) {
    const color = getSafeNotifHexColor(routeColor, '#E63E21');
    if (onboardState.cachedRoundIconColor === color && onboardState.cachedRoundIconUrl) {
        return onboardState.cachedRoundIconUrl;
    }
    try {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        if (!ctx) return 'assets/icon-192.png';
        ctx.clearRect(0, 0, 128, 128);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(64, 64, 58, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(38, 30, 52, 50, 10);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(45, 38, 38, 19, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(49, 68, 4, 0, Math.PI * 2);
        ctx.arc(79, 68, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(44, 78, 10, 10, 3);
        ctx.roundRect(74, 78, 10, 10, 3);
        ctx.fill();

        const dataUrl = c.toDataURL('image/png');
        onboardState.cachedRoundIconColor = color;
        onboardState.cachedRoundIconUrl = dataUrl;
        return dataUrl;
    } catch (_) {
        return 'assets/icon-192.png';
    }
}

function buildOnboardNotifBannerDataUrl(snap) {
    if (!snap) return null;
    try {
        const W = 640;
        const H = 166;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');
        if (!ctx) return null;

        const accentColor = snap.isNearAction && !snap.isArrived
            ? '#DC2626'
            : getSafeNotifHexColor(snap.routeColor, '#E63E21');
        const fillBarColor = snap.isNearAction && !snap.isArrived ? '#DC2626' : '#10B981';
        const pct = Math.max(0, Math.min(100, Number(snap.pct || 0)));

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = accentColor;
        ctx.fillRect(0, 0, W, 6);

        ctx.fillStyle = fillBarColor;
        ctx.beginPath();
        ctx.arc(30, 34, 5.5, 0, Math.PI * 2);
        ctx.fill();

        const routeUpper = String(snap.routeName || 'EN RUTA').toUpperCase();
        const headerLabel = `VOY A BORDO · ${routeUpper}`;
        ctx.fillStyle = '#0F172A';
        ctx.font = '800 17px system-ui, -apple-system, Roboto, sans-serif';
        let clippedHeader = headerLabel;
        while (ctx.measureText(clippedHeader).width > W - 180 && clippedHeader.length > 10) {
            clippedHeader = clippedHeader.slice(0, -2) + '…';
        }
        ctx.fillText(clippedHeader, 44, 40);

        const etaText = snap.isArrived ? 'Llegada' : `~${Math.max(1, Number(snap.etaMin || 1))} min`;
        ctx.font = '800 18px system-ui, -apple-system, Roboto, sans-serif';
        const etaW = Math.max(82, ctx.measureText(etaText).width + 26);
        const pillX = W - 22 - etaW;
        ctx.fillStyle = snap.isNearAction && !snap.isArrived ? '#DC2626' : '#0F172A';
        ctx.beginPath();
        ctx.roundRect(pillX, 18, etaW, 32, 8);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText(etaText, pillX + etaW / 2, 40);
        ctx.textAlign = 'left';

        const rightMeta = `${formatOnboardDistance(snap.remainToActionM || 0)} · ${Math.round(pct)}%`;
        ctx.font = '700 18px system-ui, -apple-system, Roboto, sans-serif';
        const rightW = ctx.measureText(rightMeta).width;
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.fillText(rightMeta, W - 22, 84);
        ctx.textAlign = 'left';

        const destText = `${snap.inFirstLeg ? 'Transbordo' : 'Bajada'}: ${snap.destLabel || 'tu destino'}`;
        ctx.fillStyle = '#0F172A';
        ctx.font = '700 20px system-ui, -apple-system, Roboto, sans-serif';
        let clippedDest = destText;
        const maxDestW = W - 44 - rightW - 20;
        while (ctx.measureText(clippedDest).width > maxDestW && clippedDest.length > 8) {
            clippedDest = clippedDest.slice(0, -2) + '…';
        }
        ctx.fillText(clippedDest, 22, 84);

        const trackX = 22;
        const trackY = 104;
        const trackW = W - 44;
        const trackH = 12;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(trackX, trackY, trackW, trackH, 6);
        ctx.fill();

        const fillW = Math.max(trackH, Math.round((pct / 100) * trackW));
        ctx.fillStyle = fillBarColor;
        ctx.beginPath();
        ctx.roundRect(trackX, trackY, Math.min(trackW, fillW), trackH, 6);
        ctx.fill();

        ctx.fillStyle = '#64748B';
        ctx.font = '600 15px system-ui, -apple-system, Roboto, sans-serif';
        ctx.fillText('Subida', trackX, 144);
        ctx.textAlign = 'center';
        ctx.fillText('En ruta', W / 2, 144);
        ctx.textAlign = 'right';
        ctx.fillText('Bajada (aviso 300 m)', W - 22, 144);
        ctx.textAlign = 'left';

        return c.toDataURL('image/png');
    } catch (_) {
        return null;
    }
}

async function syncOnboardSystemNotification(forceUrgent = false) {
    if (!onboardState.active || !('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    if (!forceUrgent && (now - onboardState.lastNotifSyncMs) < 3000) return;
    onboardState.lastNotifSyncMs = now;

    const snap = onboardState.hudSnapshot;
    const routeName = (snap && snap.routeName) || document.getElementById('onboard-route-name')?.textContent || 'En ruta';
    const nextStop = (snap && snap.nextStopShort) || document.getElementById('onboard-next-stop')?.textContent || 'Siguiendo viaje';
    const etaLabel = snap
        ? (snap.isArrived ? 'Llegada' : (snap.isNearAction ? '¡Prepárate para bajar!' : `~${Math.max(1, snap.etaMin)} min`))
        : '';
    const title = etaLabel ? `${routeName} · ${etaLabel}` : routeName;
    const bodySecondLine = snap
        ? (snap.isArrived ? 'Recorrido completado' : `Bajada: ${snap.destLabel} · faltan ${formatOnboardDistance(snap.remainToActionM)}`)
        : (document.getElementById('onboard-alight-info')?.textContent || '');
    const iconUrl = buildOnboardNotifRoundIconUrl(snap && snap.isNearAction && !snap.isArrived ? '#DC2626' : (snap && snap.routeColor));
    const bannerUrl = buildOnboardNotifBannerDataUrl(snap);

    try {
        const reg = await ensureOnboardServiceWorker();
        if (reg && typeof reg.showNotification === 'function') {
            const opts = {
                body: `${nextStop}${bodySecondLine ? `\n${bodySecondLine}` : ''}`,
                icon: iconUrl,
                badge: 'assets/badge-bus.png',
                tag: 'donrutero-onboard',
                renotify: forceUrgent,
                silent: !forceUrgent,
                actions: [{ action: 'stop-onboard', title: 'Finalizar viaje' }]
            };
            if (bannerUrl) opts.image = bannerUrl;
            await reg.showNotification(title, opts);
        } else {
            new Notification(title, {
                body: `${nextStop}${bodySecondLine ? ` · ${bodySecondLine}` : ''}`,
                icon: iconUrl,
                tag: 'donrutero-onboard',
                silent: !forceUrgent
            });
        }
    } catch (_) {}
}

function updateBgNotifButtonUi() {
    const btn = document.getElementById('onboard-bg-notif-btn');
    if (!btn) return;
    btn.classList.toggle('active', onboardState.bgNotifEnabled);
    btn.innerHTML = onboardState.bgNotifEnabled
        ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg> En barra: ON'
        : '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg> Avisar en barra: OFF';
}

async function toggleOnboardBackgroundNotification() {
    if (!onboardState.active) return;
    if (!('Notification' in window)) {
        showToast('Tu navegador no admite notificaciones del sistema en esta conexión.', 'error');
        return;
    }

    if (onboardState.bgNotifEnabled) {
        onboardState.bgNotifEnabled = false;
        closeOnboardSystemNotification();
        updateBgNotifButtonUi();
        showToast('Notificación en barra desactivada');
        return;
    }

    let perm = Notification.permission;
    if (perm === 'default') {
        try { perm = await Notification.requestPermission(); } catch (_) {}
    }
    if (perm !== 'granted') {
        showToast('Activa los permisos de notificación (requiere HTTPS o localhost).', 'error');
        return;
    }

    onboardState.bgNotifEnabled = true;
    onboardState.lastNotifSyncMs = 0;
    updateBgNotifButtonUi();
    await syncOnboardSystemNotification(false);
    showToast('Notificación en vivo activada en tu barra del sistema');
}
window.toggleOnboardBackgroundNotification = toggleOnboardBackgroundNotification;

function setupOnboardBackgroundListeners() {
    document.addEventListener('visibilitychange', () => {
        if (!onboardState.active) return;
        if (onboardState.source === 'gps' && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                processOnboardGpsPosition,
                () => {},
                { enableHighAccuracy: true, maximumAge: 3000, timeout: 4500 }
            );
        }
        if (document.hidden && (onboardState.bgNotifEnabled || Notification.permission === 'granted')) {
            syncOnboardSystemNotification(false);
        }
    });
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data && event.data.type === 'STOP_ONBOARD') {
                stopOnboardTrip();
            }
        });
    }
}

function closeOnboardSystemNotification() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then((reg) => reg.getNotifications({ tag: 'donrutero-onboard' }))
            .then((list) => list.forEach((n) => n.close()))
            .catch(() => {});
    }
}

window.confirmNoticeClearFromUi = confirmNoticeClearFromUi;
window.confirmZoneClearFromUi = confirmZoneClearFromUi;



// ----------------------------------------------------------
// AVISO DE HORARIO NOCTURNO (MAZATLÁN, AMERICA/MAZATLAN) & PWA
// ----------------------------------------------------------
function getMazatlanClockMinutes() {
    try {
        const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
        if (isLocal) {
            const param = new URLSearchParams(window.location.search).get('time');
            if (param && /^([01]?\d|2[0-3]):([0-5]\d)$/.test(param.trim())) {
                const [hh, mm] = param.trim().split(':').map(Number);
                return hh * 60 + mm;
            }
        }
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Mazatlan',
            hour: 'numeric',
            minute: 'numeric',
            hour12: false
        }).formatToParts(new Date());
        const hour = Number(parts.find(p => p.type === 'hour')?.value || 12) % 24;
        const minute = Number(parts.find(p => p.type === 'minute')?.value || 0);
        return hour * 60 + minute;
    } catch (_) {
        const d = new Date();
        return d.getHours() * 60 + d.getMinutes();
    }
}

function getMazatlanServiceScheduleNotice() {
    const mins = getMazatlanClockMinutes();
    // Horario habitual en Mazatlán: ~5:30 AM (330 min) a ~10:30 PM (1350 min)
    if (mins < 330 || mins >= 1350) {
        return {
            level: 'closed',
            title: tUi('night_closed_title', null, 'Horario habitual finalizado (5:30 AM – 10:30 PM)'),
            text: tUi('night_closed_text', null, 'A esta hora es muy probable que la mayoría de los camiones ya no esté circulando en Mazatlán.')
        };
    }
    if (mins >= 1290) {
        return {
            level: 'closing',
            title: tUi('night_closing_title', null, 'Últimas vueltas del día'),
            text: tUi('night_closing_text', null, 'El servicio urbano suele concluir entre 9:30 PM y 10:30 PM; confirma antes de esperar mucho tiempo.')
        };
    }
    return null;
}

function formatNightScheduleBannerHtml(notice) {
    if (!notice) return '';
    const cls = notice.level === 'closed' ? 'is-closed' : 'is-closing';
    const icon = notice.level === 'closed' ? '⏰' : '⚠️';
    return `<div class="service-schedule-banner ${cls}" role="status"><span aria-hidden="true">${icon}</span><div><strong>${escapeUserHtml(notice.title)}:</strong> ${escapeUserHtml(notice.text)}</div></div>`;
}

function setupPwaInstallAndServiceWorker() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(window.location.hostname))) {
        navigator.serviceWorker.register('sw.js').catch((err) => {
            console.warn('No se pudo registrar Service Worker PWA:', err);
        });
    }

    let deferredPrompt = null;
    const installBtn = document.getElementById('menu-install-pwa-btn');
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (installBtn) {
            installBtn.style.display = 'flex';
        }
    });

    if (installBtn) {
        const triggerInstall = async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            await deferredPrompt.userChoice.catch(() => {});
            deferredPrompt = null;
            installBtn.style.display = 'none';
            const drawer = document.getElementById('main-menu-drawer');
            const backdrop = document.getElementById('menu-backdrop');
            if (drawer) drawer.classList.remove('open');
            if (backdrop) backdrop.classList.remove('open');
        };
        installBtn.addEventListener('click', triggerInstall);
        installBtn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerInstall();
            }
        });
    }

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        if (installBtn) installBtn.style.display = 'none';
        showToast('Don Rutero instalada en tu pantalla de inicio');
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupPwaInstallAndServiceWorker);
} else {
    setupPwaInstallAndServiceWorker();
}
