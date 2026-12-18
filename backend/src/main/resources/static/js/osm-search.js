/**
 * Buscador híbrido OpenStreetMap (Nominatim + Photon) optimizado para Mazatlán.
 * Renderizado progresivo rápido: devuelve anclas curadas al instante (0 ms),
 * muestra Photon (~180 ms) sin esperar a Nominatim, y enriquece en segundo plano.
 */
(function (global) {
    'use strict';

    const MAZATLAN_OSM_VIEWBOX = '-106.54,23.38,-106.28,23.13';
    const MAZATLAN_PHOTON_BBOX = '-106.54,23.13,-106.28,23.38';
    const MAZATLAN_CENTER = { lat: 23.2494, lng: -106.4111 };

    const OSM_QUERY_REWRITES = [
        [/^(?:col|col\.|colonia|fracc|fracc\.|fraccionamiento)\s+/i, ''],
        [/^(?:av|av\.|ave|ave\.|avda|avda\.|calz|calz\.|blvd|blvd\.)\s+/i, 'Avenida '],
        [/^(?:priv|priv\.)\s+/i, 'Privada '],
        [/^(?:prol|prol\.)\s+/i, 'Prolongacion '],
        [/\blibramiento\s*(?:iii|3)\b/i, 'Avenida Oscar Perez Escobosa'],
        [/\blibramiento\s*(?:ii|2)\b/i, 'Avenida Munich'],
        [/\bmexico\s*15\b/i, 'Carretera Internacional'],
        [/\bmalecon\b/i, 'Avenida del Mar'],
        [/\bcamaron\s*sabalo\b/i, 'Avenida Camaron Sabalo'],
        [/\bcolosio\b/i, 'Luis Donaldo Colosio'],
        [/\bejer(?:cito)?\s*mex(?:icano)?\b/i, 'Avenida Ejercito Mexicano'],
        [/\bgabriel\s*leyva\b/i, 'Calzada Gabriel Leyva'],
        [/\bsabalo\s*cerritos\b/i, 'Avenida Sabalo Cerritos']
    ];

    // Zonas urbanas de referencia para contextualizar colonias/calles ambiguas cuando OSM omite macro-zona
    const MAZATLAN_AREA_HINTS = [
        { name: 'Zona Dorada / Sábalo', lat: 23.2455, lng: -106.4530, radiusM: 2200 },
        { name: 'Cerritos', lat: 23.2960, lng: -106.4840, radiusM: 2600 },
        { name: 'La Marina', lat: 23.2710, lng: -106.4560, radiusM: 2200 },
        { name: 'Sánchez Celis / Gran Plaza', lat: 23.2455, lng: -106.4335, radiusM: 1500 },
        { name: 'Lomas de Mazatlán', lat: 23.2375, lng: -106.4435, radiusM: 1300 },
        { name: 'Centro / Malecón', lat: 23.2045, lng: -106.4215, radiusM: 2200 },
        { name: 'Benito Juárez', lat: 23.2285, lng: -106.4040, radiusM: 1600 },
        { name: 'Urías / Zona Sur', lat: 23.2055, lng: -106.3780, radiusM: 2600 },
        { name: 'Villa Galaxia / López Mateos', lat: 23.2515, lng: -106.4130, radiusM: 1700 },
        { name: 'Pradera Dorada / Valle del Ejido', lat: 23.2740, lng: -106.3920, radiusM: 2600 },
        { name: 'El Conchi / Santa Fe', lat: 23.2320, lng: -106.3720, radiusM: 2400 },
        { name: 'El Castillo', lat: 23.1865, lng: -106.3250, radiusM: 2600 }
    ];

    // Tramos clave verificados en OSM para vialidades famosas que Nominatim suele omitir o mandar a colonias periféricas
    const MAZATLAN_CURATED_ANCHORS = [
        {
            place_id: 'curated_rafael_buelna_sanchez_celis',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Rafael Buelna Tenorio',
            lat: '23.2472299',
            lon: '-106.4315179',
            importance: 0.72,
            address: { road: 'Avenida Rafael Buelna Tenorio', neighbourhood: 'Sánchez Celis', suburb: 'López Mateos', city: 'Mazatlán' },
            display_name: 'Avenida Rafael Buelna Tenorio, Sánchez Celis, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_rafael_buelna_zona_dorada',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Rafael Buelna Tenorio',
            lat: '23.2413981',
            lon: '-106.4433348',
            importance: 0.72,
            address: { road: 'Avenida Rafael Buelna Tenorio', neighbourhood: 'Hacienda Las Cruces', suburb: 'Lomas de Mazatlán / Zona Dorada', city: 'Mazatlán' },
            display_name: 'Avenida Rafael Buelna Tenorio, Hacienda Las Cruces, Lomas de Mazatlán / Zona Dorada, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_rafael_buelna_infonavit',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Rafael Buelna Tenorio',
            lat: '23.2494259',
            lon: '-106.4224876',
            importance: 0.68,
            address: { road: 'Avenida Rafael Buelna Tenorio', neighbourhood: 'Infonavit Playas', suburb: 'López Mateos', city: 'Mazatlán' },
            display_name: 'Avenida Rafael Buelna Tenorio, Infonavit Playas, López Mateos, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_av_reforma_flamingos',
            class: 'highway',
            type: 'secondary',
            name: 'Avenida Reforma',
            lat: '23.2391237',
            lon: '-106.4398048',
            importance: 0.66,
            address: { road: 'Avenida Reforma', neighbourhood: 'Flamingos', suburb: 'López Mateos', city: 'Mazatlán' },
            display_name: 'Avenida Reforma, Flamingos, López Mateos, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_col_benito_juarez',
            class: 'place',
            type: 'suburb',
            name: 'Colonia Benito Juárez',
            lat: '23.2302618',
            lon: '-106.4049188',
            importance: 0.62,
            address: { suburb: 'Benito Juárez', city: 'Mazatlán' },
            display_name: 'Benito Juárez, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_camaron_sabalo',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Camarón Sábalo',
            lat: '23.2515068',
            lon: '-106.4553615',
            importance: 0.70,
            address: { road: 'Avenida Camarón Sábalo', neighbourhood: 'El Dorado', suburb: 'Zona Dorada', city: 'Mazatlán' },
            display_name: 'Avenida Camarón Sábalo, El Dorado, Zona Dorada, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_av_del_mar',
            class: 'highway',
            type: 'primary',
            name: 'Avenida del Mar',
            lat: '23.2276542',
            lon: '-106.4292769',
            importance: 0.70,
            address: { road: 'Avenida del Mar', suburb: 'López Mateos / Malecón', city: 'Mazatlán' },
            display_name: 'Avenida del Mar, Malecón, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_ejercito_mexicano',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Ejército Mexicano',
            lat: '23.2154313',
            lon: '-106.416025',
            importance: 0.68,
            address: { road: 'Avenida Ejército Mexicano', neighbourhood: 'Ferrocarrilera', suburb: 'Los Pinos', city: 'Mazatlán' },
            display_name: 'Avenida Ejército Mexicano, Ferrocarrilera, Los Pinos, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_insurgentes',
            class: 'highway',
            type: 'primary',
            name: 'Avenida Insurgentes',
            lat: '23.2353544',
            lon: '-106.4196841',
            importance: 0.68,
            address: { road: 'Avenida Insurgentes', neighbourhood: 'Rubén Jaramillo', suburb: 'López Mateos', city: 'Mazatlán' },
            display_name: 'Avenida Insurgentes, Rubén Jaramillo, López Mateos, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_gabriel_leyva',
            class: 'highway',
            type: 'primary',
            name: 'Calzada Gabriel Leyva Solano',
            lat: '23.2333807',
            lon: '-106.3940874',
            importance: 0.68,
            address: { road: 'Calzada Gabriel Leyva Solano', neighbourhood: 'Jesús García', suburb: 'Benito Juárez', city: 'Mazatlán' },
            display_name: 'Calzada Gabriel Leyva Solano, Jesús García, Benito Juárez, Mazatlán, Sinaloa, México',
            _source: 'curated'
        },
        {
            place_id: 'curated_la_marina',
            class: 'highway',
            type: 'primary',
            name: 'Avenida de la Marina',
            lat: '23.2973357',
            lon: '-106.4612749',
            importance: 0.66,
            address: { road: 'Avenida de la Marina', suburb: 'La Marina', city: 'Mazatlán' },
            display_name: 'Avenida de la Marina, La Marina, Mazatlán, Sinaloa, México',
            _source: 'curated'
        }
    ];

    const STREET_PREFIX_TOKENS = new Set([
        'avenida', 'av', 'ave', 'avda', 'calle', 'c', 'privada', 'priv',
        'andador', 'and', 'calzada', 'calz', 'boulevard', 'blvd',
        'prolongacion', 'prol', 'cerrada', 'cto', 'circuito',
        'carretera', 'carr', 'glorieta', 'paseo', 'plaza',
        'colonia', 'col', 'fraccionamiento', 'fracc', 'ejido',
        'gral', 'general', 'lic', 'licenciado', 'dr', 'doctor', 'ing', 'ingeniero',
        'de', 'del', 'la', 'las', 'los', 'el'
    ]);

    const _rawCache = new Map();

    function normalizeText(value) {
        return String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function stripStreetPrefixes(text) {
        const tokens = normalizeText(text).split(' ').filter(Boolean);
        const filtered = tokens.filter(t => !STREET_PREFIX_TOKENS.has(t));
        return (filtered.length > 0 ? filtered : tokens).join(' ');
    }

    function expandOsmQuery(rawQuery) {
        let q = String(rawQuery || '').trim();
        for (const [pattern, replacement] of OSM_QUERY_REWRITES) {
            if (pattern.test(q)) {
                q = q.replace(pattern, replacement).trim();
            }
        }
        return q || String(rawQuery || '').trim();
    }

    function distMeters(lat1, lng1, lat2, lng2) {
        const R = 6371000;
        const toRad = d => d * Math.PI / 180;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function isInsideMazatlanBounds(lat, lng) {
        return Number.isFinite(lat) && Number.isFinite(lng)
            && lat >= 23.13 && lat <= 23.38 && lng >= -106.54 && lng <= -106.28;
    }

    function inferAreaHint(lat, lng) {
        let best = null;
        let bestDist = Infinity;
        for (const area of MAZATLAN_AREA_HINTS) {
            const d = distMeters(lat, lng, area.lat, area.lng);
            if (d <= area.radiusM && d < bestDist) {
                bestDist = d;
                best = area.name;
            }
        }
        return best || '';
    }

    function normalizePhotonFeature(feature) {
        if (!feature || !feature.geometry || !Array.isArray(feature.geometry.coordinates)) return null;
        const lon = parseFloat(feature.geometry.coordinates[0]);
        const lat = parseFloat(feature.geometry.coordinates[1]);
        if (!isInsideMazatlanBounds(lat, lon)) return null;

        const p = feature.properties || {};
        const name = String(p.name || p.street || '').trim();
        if (!name) return null;

        const address = {};
        if (p.street) address.road = p.street;
        if (p.locality) address.neighbourhood = p.locality;
        if (p.district) address.suburb = p.district;
        if (p.city) address.city = p.city;
        if (p.postcode) address.postcode = p.postcode;

        const displayParts = [name, p.locality, p.district, p.city || 'Mazatlán']
            .filter((v, idx, arr) => v && arr.indexOf(v) === idx);

        return {
            place_id: `ph_${p.osm_type || 'N'}_${p.osm_id || `${lat}_${lon}`}`,
            class: String(p.osm_key || '').toLowerCase(),
            type: String(p.osm_value || '').toLowerCase(),
            name,
            lat: String(lat),
            lon: String(lon),
            importance: p.osm_key === 'highway' && (p.osm_value === 'primary' || p.osm_value === 'trunk') ? 0.45 : 0.25,
            address,
            display_name: displayParts.join(', '),
            _source: 'photon'
        };
    }

    function extractTitle(item) {
        const fullName = item.display_name || '';
        const shortName = fullName.split(',')[0].trim();
        return (item.name && String(item.name).trim())
            ? String(item.name).trim()
            : (isNaN(shortName) ? shortName : (fullName.split(',')[1]?.trim() || shortName));
    }

    function extractZoneInfo(item, title) {
        const addr = item && item.address ? item.address : {};
        const nTitle = normalizeText(title);
        const candidates = [
            addr.neighbourhood,
            addr.quarter,
            addr.residential,
            addr.suburb,
            addr.village,
            addr.town
        ];
        const distinct = [];
        for (const c of candidates) {
            const val = String(c || '').trim();
            if (!val) continue;
            const nVal = normalizeText(val);
            if (!nVal || nVal === 'mazatlan' || nVal === nTitle) continue;
            if (!distinct.some(existing => normalizeText(existing) === nVal)) {
                distinct.push(val);
            }
        }
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        const hint = distinct.length === 0 ? inferAreaHint(lat, lng) : '';
        return {
            primary: distinct[0] || hint || '',
            secondary: distinct[1] || '',
            all: distinct,
            zoneKey: normalizeText(distinct[0] || hint || '')
        };
    }

    function formatOsmSubtitle(item) {
        const title = extractTitle(item);
        const addr = item && item.address ? item.address : {};
        const zone = extractZoneInfo(item, title);
        const road = String(addr.road || '').trim();
        const nTitle = normalizeText(title);
        const parts = [];

        if (road && normalizeText(road) !== nTitle) parts.push(road);
        if (zone.primary) parts.push(zone.primary);
        if (zone.secondary && normalizeText(zone.secondary) !== normalizeText(zone.primary)) {
            parts.push(zone.secondary);
        }
        if (addr.postcode && parts.length <= 1 && (item.class === 'place' || item.type === 'neighbourhood' || item.type === 'suburb')) {
            parts.push(`C.P. ${addr.postcode}`);
        }
        if (parts.length > 0) return `${parts.join(' · ')} · Mazatlán`;

        const cleanFull = (item.display_name || '').replace(/,\s*(?:Sinaloa|México).*$/i, '').trim();
        return cleanFull || 'Mazatlán, Sinaloa';
    }

    function getOsmKindBadge(item, fallbackCategory) {
        const cls = String(item.class || item.category || '').toLowerCase();
        const t = String(item.type || '').toLowerCase();
        if (cls === 'highway') {
            if (t === 'trunk' || t === 'primary' || t === 'secondary') return 'Avenida principal';
            if (t === 'tertiary') return 'Vialidad';
            return 'Calle / Privada';
        }
        if (cls === 'place' || t === 'suburb' || t === 'neighbourhood' || t === 'quarter') {
            return 'Colonia / Zona';
        }
        if (fallbackCategory && fallbackCategory !== 'Parada Oficial del Sistema' && fallbackCategory !== 'Calle / Avenida' && fallbackCategory !== 'Colonia / Fracc.') {
            return `${fallbackCategory} · OSM`;
        }
        return fallbackCategory || 'Lugar · OSM';
    }

    function shouldQueryAvenidaVariant(rawQuery, expandedQuery) {
        const nRaw = normalizeText(rawQuery);
        if (!nRaw || nRaw.length < 4 || /\d/.test(nRaw)) return false;
        const firstWord = nRaw.split(' ')[0];
        if (STREET_PREFIX_TOKENS.has(firstWord)) return false;
        if (/(aeropuerto|hospital|clinica|plaza|parque|escuela|playa|mercado|acuario|estadio|hotel|puerto|terminal|iglesia)/i.test(nRaw)) {
            return false;
        }
        return normalizeText(expandedQuery) === nRaw;
    }

    function scoreOsmCandidate(item, rawQuery, options = {}) {
        const title = extractTitle(item);
        const nTitle = normalizeText(title);
        const coreTitle = stripStreetPrefixes(title);
        const nQuery = normalizeText(rawQuery);
        const coreQuery = stripStreetPrefixes(rawQuery);
        const queryTokens = coreQuery.split(' ').filter(t => t.length >= 2);
        const zone = extractZoneInfo(item, title);
        const subtitleNorm = normalizeText(zone.all.join(' ') + ' ' + (item.display_name || ''));

        let score = 0;

        if (coreTitle && coreQuery) {
            if (coreTitle === coreQuery) {
                score += 56;
            } else if (coreTitle.startsWith(coreQuery + ' ') || (coreTitle.endsWith('s') && coreTitle.slice(0, -1) === coreQuery)) {
                score += 42;
            } else if (coreTitle.includes(coreQuery)) {
                score += 34;
            } else if (queryTokens.length > 0 && queryTokens.every(tok => coreTitle.includes(tok) || coreTitle.includes(tok.replace(/s$/, '')))) {
                score += 28;
            } else if (nTitle.includes(nQuery)) {
                score += 24;
            } else if (subtitleNorm.includes(coreQuery)) {
                score += 6;
            } else {
                return -100;
            }
        }

        if (nTitle === nQuery) score += 6;
        else if (nTitle.startsWith(nQuery)) score += 4;

        const cls = String(item.class || item.category || '').toLowerCase();
        const t = String(item.type || '').toLowerCase();
        const wantsColonia = /^(?:col|colonia|fracc|fraccionamiento)\b/.test(nQuery);
        const wantsAvenida = /^(?:av|ave|avda|avenida|blvd|boulevard|calz|calzada)\b/.test(nQuery);
        const wantsPrivada = /^(?:priv|privada)\b/.test(nQuery);
        const wantsCalle = /^(?:calle)\b/.test(nQuery);

        if (cls === 'aeroway' && !/aeropuerto|vuelo|walamo|avion/.test(nQuery)) {
            score -= 48;
        } else if (cls === 'highway') {
            if (t === 'trunk' || t === 'primary') score += 46;
            else if (t === 'secondary') score += 38;
            else if (t === 'tertiary') score += 30;
            else if (t === 'residential' || t === 'unclassified') score += 20;
            else score += 10;
            if (wantsAvenida && (/^avenida\b/.test(nTitle) || t === 'primary' || t === 'secondary' || t === 'trunk')) score += 16;
            if (wantsPrivada && /^privada\b/.test(nTitle)) score += 16;
            if (wantsCalle && /^calle\b/.test(nTitle)) score += 14;
        } else if (cls === 'amenity' || cls === 'shop' || cls === 'tourism' || cls === 'healthcare') {
            score += 32;
        } else if (cls === 'leisure') {
            score += (t === 'pitch') ? 6 : 26;
        } else if (cls === 'place' || t === 'suburb' || t === 'neighbourhood' || t === 'quarter') {
            score += wantsColonia ? 64 : 24;
        } else if (cls === 'landuse') {
            score += 8;
        }

        if (zone.primary) score += 6;
        if (item._source === 'curated') score += 4;
        else if (item._source === 'nominatim') score += 2;

        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        if (typeof options.getMinRouteDistMeters === 'function' && Number.isFinite(lat) && Number.isFinite(lng)) {
            const minDist = options.getMinRouteDistMeters(lat, lng);
            if (Number.isFinite(minDist)) {
                if (minDist <= 250) score += 28;
                else if (minDist <= 650) score += 16;
                else if (minDist <= 1200) score += 4;
                else score -= 22;
            }
        }

        return score;
    }

    function rankAndDeduplicateOsmResults(rawItems, rawQuery, options = {}) {
        const limit = Number.isFinite(options.limit) ? options.limit : 6;
        const physicalStops = Array.isArray(options.physicalStops) ? options.physicalStops : [];

        const scored = [];
        for (const item of (Array.isArray(rawItems) ? rawItems : [])) {
            const lat = parseFloat(item.lat);
            const lng = parseFloat(item.lon);
            if (!isInsideMazatlanBounds(lat, lng)) continue;

            const title = extractTitle(item);
            if (!title) continue;

            const score = scoreOsmCandidate(item, rawQuery, options);
            if (score <= 0) continue;

            const zone = extractZoneInfo(item, title);
            scored.push({
                item,
                title,
                nTitle: normalizeText(title),
                coreTitle: stripStreetPrefixes(title),
                zoneKey: zone.zoneKey,
                lat,
                lng,
                score
            });
        }

        scored.sort((a, b) => (b.score - a.score) || ((b.item.importance || 0) - (a.item.importance || 0)));

        const accepted = [];
        const seenKeys = new Set();

        for (const cand of scored) {
            if (accepted.length >= limit) break;

            const dedupKey = `${cand.coreTitle}|${cand.zoneKey}`;
            if (cand.zoneKey && seenKeys.has(dedupKey)) continue;

            if (accepted.some(p =>
                (p.coreTitle === cand.coreTitle || p.nTitle === cand.nTitle)
                && distMeters(cand.lat, cand.lng, p.lat, p.lng) < 340
            )) {
                continue;
            }

            if (physicalStops.some(s =>
                normalizeText(s.name) === cand.nTitle
                && s.latitude != null && s.longitude != null
                && distMeters(cand.lat, cand.lng, Number(s.latitude), Number(s.longitude)) < 70
            )) {
                continue;
            }

            if (cand.zoneKey) seenKeys.add(dedupKey);
            accepted.push(cand);
        }

        return accepted.map(c => c.item);
    }

    function getInstantCuratedCandidates(rawQuery) {
        const coreQ = stripStreetPrefixes(rawQuery);
        if (!coreQ || coreQ.length < 3) return [];
        return MAZATLAN_CURATED_ANCHORS.filter(item => {
            const coreT = stripStreetPrefixes(item.name);
            return coreT === coreQ || coreT.includes(coreQ);
        });
    }

    async function fetchRawMazatlanPlaces(rawQuery, signal, onProgress) {
        const trimmed = String(rawQuery || '').trim();
        const expanded = expandOsmQuery(trimmed);
        const cacheKey = `${normalizeText(trimmed)}|${normalizeText(expanded)}`;
        if (cacheKey && _rawCache.has(cacheKey)) {
            const cached = _rawCache.get(cacheKey);
            if (typeof onProgress === 'function') onProgress(cached, true);
            return cached;
        }

        const curatedHits = getInstantCuratedCandidates(trimmed);
        if (curatedHits.length > 0 && typeof onProgress === 'function') {
            onProgress(curatedHits, false);
        }

        const nomParams = new URLSearchParams({
            q: `${expanded}, Mazatlán, Sinaloa, México`,
            format: 'jsonv2',
            limit: '10',
            addressdetails: '1',
            viewbox: MAZATLAN_OSM_VIEWBOX,
            bounded: '1',
            countrycodes: 'mx',
            'accept-language': 'es'
        });

        const photonParams = new URLSearchParams({
            q: `${expanded} Mazatlán`,
            lat: String(MAZATLAN_CENTER.lat),
            lon: String(MAZATLAN_CENTER.lng),
            bbox: MAZATLAN_PHOTON_BBOX,
            limit: '14'
        });

        let nomResults = [];
        let photonResults = [];
        let nomDone = false;
        let photonDone = false;

        const emitCurrent = (isFinal) => {
            if (signal && signal.aborted) return;
            if (typeof onProgress === 'function') {
                onProgress([...curatedHits, ...nomResults, ...photonResults], isFinal);
            }
        };

        const photonPromise = fetch(`https://photon.komoot.io/api/?${photonParams.toString()}`, signal ? { signal } : undefined)
            .then(r => (r.ok ? r.json() : null))
            .then(json => {
                photonResults = (json && Array.isArray(json.features))
                    ? json.features.map(normalizePhotonFeature).filter(Boolean)
                    : [];
            })
            .catch(err => {
                if (err && err.name === 'AbortError') throw err;
                photonResults = [];
            })
            .finally(() => {
                photonDone = true;
                if (!nomDone && (photonResults.length > 0 || curatedHits.length > 0)) {
                    emitCurrent(false);
                }
            });

        const nomPromise = fetch(`https://nominatim.openstreetmap.org/search?${nomParams.toString()}`, signal ? { signal } : undefined)
            .then(r => (r.ok ? r.json() : []))
            .then(list => {
                nomResults = Array.isArray(list) ? list.map(x => ({ ...x, _source: 'nominatim' })) : [];
            })
            .catch(err => {
                if (err && err.name === 'AbortError') throw err;
                nomResults = [];
            })
            .finally(() => {
                nomDone = true;
                if (!photonDone && nomResults.length > 0) {
                    emitCurrent(false);
                }
            });

        await Promise.all([photonPromise, nomPromise]);

        let extraAvResults = [];
        // Solo pedir variante "Avenida <texto>" si entre Photon + Nominatim hubo muy pocos resultados (< 3)
        if ((nomResults.length + photonResults.length + curatedHits.length) < 3 && shouldQueryAvenidaVariant(trimmed, expanded)) {
            if (!(signal && signal.aborted)) {
                const avParams = new URLSearchParams({
                    q: `Avenida ${expanded}, Mazatlán, Sinaloa, México`,
                    format: 'jsonv2',
                    limit: '8',
                    addressdetails: '1',
                    viewbox: MAZATLAN_OSM_VIEWBOX,
                    bounded: '1',
                    countrycodes: 'mx',
                    'accept-language': 'es'
                });
                extraAvResults = await fetch(`https://nominatim.openstreetmap.org/search?${avParams.toString()}`, signal ? { signal } : undefined)
                    .then(r => (r.ok ? r.json() : []))
                    .then(list => (Array.isArray(list) ? list.map(x => ({ ...x, _source: 'nominatim' })) : []))
                    .catch(err => {
                        if (err && err.name === 'AbortError') throw err;
                        return [];
                    });
            }
        }

        const merged = [...curatedHits, ...nomResults, ...extraAvResults, ...photonResults];

        if (cacheKey && merged.length > 0) {
            if (_rawCache.size >= 80) {
                const oldestKey = _rawCache.keys().next().value;
                _rawCache.delete(oldestKey);
            }
            _rawCache.set(cacheKey, merged);
        }
        if (typeof onProgress === 'function') {
            onProgress(merged, true);
        }
        return merged;
    }

    global.DonRuteroOsmSearch = {
        MAZATLAN_OSM_VIEWBOX,
        expandOsmQuery,
        stripStreetPrefixes,
        formatOsmSubtitle,
        getOsmKindBadge,
        getInstantCuratedCandidates,
        rankAndDeduplicateOsmResults,
        fetchRawMazatlanPlaces,
        hasCachedQuery(rawQuery) {
            const trimmed = String(rawQuery || '').trim();
            const expanded = expandOsmQuery(trimmed);
            const cacheKey = `${normalizeText(trimmed)}|${normalizeText(expanded)}`;
            return Boolean(cacheKey && _rawCache.has(cacheKey));
        }
    };
})(window);
