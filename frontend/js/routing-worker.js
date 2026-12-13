/* =========================================================
   DON RUTERO — Web Worker de Ruteo y Transbordos
   Descarga cálculos geométricos pesados fuera del hilo UI.
   ========================================================= */

let workerRoutes = [];

function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 999999;
    const R = 6371e3;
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

function findClosestPointOnCoords(coords, lat, lng) {
    let best = { lat: null, lng: null, dist: Infinity, segIdx: -1, t: 0 };
    if (!Array.isArray(coords) || coords.length === 0) return best;

    if (coords.length === 1 && coords[0].latitude != null && coords[0].longitude != null) {
        const d = calculateDistanceMeters(lat, lng, coords[0].latitude, coords[0].longitude);
        if (d < best.dist) best = { lat: coords[0].latitude, lng: coords[0].longitude, dist: d, segIdx: 0, t: 0 };
        return best;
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

function isRouteClosedLoop(coords) {
    if (!Array.isArray(coords) || coords.length < 3) return false;
    const first = coords[0];
    const last = coords[coords.length - 1];
    return calculateDistanceMeters(first.latitude, first.longitude, last.latitude, last.longitude) <= 450;
}

function findRouteCandidates(coords, lat, lng, maxDist = 1100) {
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

function findCandidateTransferPoints(coordsA, boxA, coordsB, boxB, maxCandidates = 6) {
    if (!coordsA.length || !coordsB.length) return [];
    const pad = 0.005;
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

function computeTripGraph(origLat, origLng, destLat, destLng, maxBoardWalk) {
    const MAX_BOARD_WALK = maxBoardWalk || 1000;
    const directWalkDist = calculateDistanceMeters(origLat, origLng, destLat, destLng);

    const routeMetrics = workerRoutes.map(r => {
        const origInfo = findClosestPointOnCoords(r.coords, origLat, origLng);
        const destInfo = findClosestPointOnCoords(r.coords, destLat, destLng);
        const origCandidates = origInfo.dist <= MAX_BOARD_WALK
            ? findRouteCandidates(r.coords, origLat, origLng, MAX_BOARD_WALK)
            : [];
        const destCandidates = destInfo.dist <= MAX_BOARD_WALK
            ? findRouteCandidates(r.coords, destLat, destLng, MAX_BOARD_WALK)
            : [];
        return { route: r, origInfo, destInfo, origCandidates, destCandidates };
    });

    const directCandidates = routeMetrics
        .filter(m => m.origInfo.dist <= MAX_BOARD_WALK && m.destInfo.dist <= MAX_BOARD_WALK)
        .map(m => {
            const coords = m.route.coords;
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
                const transfers = findCandidateTransferPoints(
                    candA.route.coords, candA.route.bbox,
                    candB.route.coords, candB.route.bbox,
                    6
                );
                if (transfers.length === 0) continue;

                const oCandsA = candA.origCandidates.length > 0 ? candA.origCandidates : [candA.origInfo];
                const dCandsB = candB.destCandidates.length > 0 ? candB.destCandidates : [candB.destInfo];
                let bestPairOption = null;

                for (const transfer of transfers) {
                    const transferPtA = { lat: transfer.latA, lng: transfer.lngA, segIdx: transfer.segA, t: transfer.tA };
                    const transferPtB = { lat: transfer.latB, lng: transfer.lngB, segIdx: transfer.segB, t: transfer.tB };

                    let bestOrigA = candA.origInfo;
                    let bestSegA = null;
                    let bestDistA = Infinity;
                    let bestCostA = Infinity;
                    for (const oc of oCandsA) {
                        const loopA = getForwardLoopMetrics(candA.route.coords, oc, transferPtA);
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
                        const loopB = getForwardLoopMetrics(candB.route.coords, transferPtB, dc);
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

    const nearestSummary = routeMetrics.map(m => ({
        routeId: m.route.id,
        origDist: m.origInfo.dist,
        destDist: m.destInfo.dist
    }));

    return {
        directWalkDist,
        maxWalk: MAX_BOARD_WALK,
        nearestSummary,
        directCandidates: directCandidates.slice(0, 6),
        transferCandidates: transferCandidates.slice(0, 5)
    };
}

self.addEventListener('message', (event) => {
    const msg = event.data || {};
    if (msg.type === 'SET_CATALOG') {
        const list = Array.isArray(msg.routes) ? msg.routes : [];
        workerRoutes = list
            .filter(r => Array.isArray(r.coords) && r.coords.length > 0)
            .map(r => {
                const coords = r.coords.map(pair => ({ latitude: pair[0], longitude: pair[1] }));
                return {
                    id: r.id,
                    coords,
                    bbox: getRouteBoundingBox(coords)
                };
            });
        return;
    }

    if (msg.type === 'CALCULATE_TRIP') {
        try {
            const payload = computeTripGraph(msg.origLat, msg.origLng, msg.destLat, msg.destLng, msg.maxBoardWalk);
            self.postMessage({ type: 'TRIP_RESULT', requestId: msg.requestId, ok: true, payload });
        } catch (err) {
            self.postMessage({ type: 'TRIP_RESULT', requestId: msg.requestId, ok: false, error: String(err && err.message || err) });
        }
    }
});
