package com.rutabus.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class TrafficService {

    private static final Logger log = LoggerFactory.getLogger(TrafficService.class);
    private static final ZoneId MAZATLAN_ZONE = ZoneId.of("America/Mazatlan");

    // Bounding box estricta de Mazatlán y zona conurbada
    public static final double MIN_LAT = 23.12;
    public static final double MAX_LAT = 23.38;
    public static final double MIN_LNG = -106.55;
    public static final double MAX_LNG = -106.25;

    private static final long TELEMETRY_TTL_MS = 15 * 60_000L; // 15 min
    private static final double TELEMETRY_DECAY_HALF_MINUTES = 5.0;
    private static final double MAX_ACCEPTED_GPS_ACCURACY_M = 45.0;
    private static final int MAX_SAMPLES_PER_BUCKET = 40;
    private static final int MAX_TELEMETRY_CELLS = 1500;
    private static final int MAX_CACHED_TILES = 250;

    public record CorridorDef(
            String id,
            String name,
            double midLat,
            double midLng,
            double freeFlowBusKmh,
            boolean coastalTourist,
            List<double[]> points
    ) {
    }

    private static final List<CorridorDef> FALLBACK_CORRIDORS = List.of(
            new CorridorDef("ejercito", "Av. Ejército Mexicano", 23.2335, -106.4238, 24.0, false, List.of(
                    new double[]{23.2232, -106.4194},
                    new double[]{23.2335, -106.4239},
                    new double[]{23.2450, -106.4255}
            )),
            new CorridorDef("buelna", "Av. Rafael Buelna", 23.2448, -106.4367, 25.0, true, List.of(
                    new double[]{23.2385, -106.4452},
                    new double[]{23.2448, -106.4367},
                    new double[]{23.2450, -106.4255}
            ))
    );

    private volatile List<CorridorDef> mazatlanCorridors = FALLBACK_CORRIDORS;

    @PostConstruct
    public void loadCorridorsFromResource() {
        try {
            ClassPathResource res = new ClassPathResource("mazatlan_corridors.json");
            if (!res.exists()) return;
            try (InputStream is = res.getInputStream()) {
                JsonNode arr = objectMapper.readTree(is);
                if (!arr.isArray() || arr.isEmpty()) return;
                List<CorridorDef> loaded = new ArrayList<>();
                for (JsonNode n : arr) {
                    List<double[]> pts = new ArrayList<>();
                    for (JsonNode pt : n.path("points")) {
                        if (pt.isArray() && pt.size() >= 2) {
                            pts.add(new double[]{pt.get(0).asDouble(), pt.get(1).asDouble()});
                        }
                    }
                    if (pts.size() >= 2) {
                        loaded.add(new CorridorDef(
                                n.path("id").asText(),
                                n.path("name").asText(),
                                n.path("midLat").asDouble(),
                                n.path("midLng").asDouble(),
                                n.path("freeFlowBusKmh").asDouble(24.0),
                                n.path("coastalTourist").asBoolean(false),
                                Collections.unmodifiableList(pts)
                        ));
                    }
                }
                if (!loaded.isEmpty()) {
                    this.mazatlanCorridors = Collections.unmodifiableList(loaded);
                    log.info("Cargados {} corredores viales exactos de Mazatlán para tráfico.", loaded.size());
                }
            }
        } catch (Exception e) {
            log.warn("No se pudo cargar mazatlan_corridors.json, usando respaldo: {}", e.getMessage());
        }
    }

    private record TelemetrySample(double lat, double lng, double speedKmh, long tsMs) {
    }

    private static class TelemetryBucket {
        final List<TelemetrySample> recentSamples = new ArrayList<>();
        long updatedAtMs;

        synchronized void add(double lat, double lng, double speedKmh, long nowMs) {
            recentSamples.removeIf(s -> nowMs - s.tsMs() > TELEMETRY_TTL_MS);
            if (recentSamples.size() >= MAX_SAMPLES_PER_BUCKET) {
                recentSamples.remove(0);
            }
            recentSamples.add(new TelemetrySample(lat, lng, speedKmh, nowMs));
            updatedAtMs = nowMs;
        }

        synchronized Map<String, Object> toDtoIfFresh(long nowMs) {
            recentSamples.removeIf(s -> nowMs - s.tsMs() > TELEMETRY_TTL_MS);
            if (recentSamples.isEmpty()) {
                return null;
            }
            double wLatSum = 0.0;
            double wLngSum = 0.0;
            double wSpeedSum = 0.0;
            double weightTotal = 0.0;
            for (TelemetrySample s : recentSamples) {
                double ageMin = Math.max(0.0, (nowMs - s.tsMs()) / 60_000.0);
                double w = Math.exp(-ageMin / TELEMETRY_DECAY_HALF_MINUTES);
                wLatSum += s.lat() * w;
                wLngSum += s.lng() * w;
                wSpeedSum += s.speedKmh() * w;
                weightTotal += w;
            }
            if (weightTotal <= 0.0) {
                return null;
            }
            double avgLat = wLatSum / weightTotal;
            double avgLng = wLngSum / weightTotal;
            double avgSpeed = Math.round((wSpeedSum / weightTotal) * 10.0) / 10.0;
            String level = avgSpeed >= 21.0 ? "fluido" : (avgSpeed >= 13.0 ? "moderado" : "lento");
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("lat", Math.round(avgLat * 100000.0) / 100000.0);
            dto.put("lng", Math.round(avgLng * 100000.0) / 100000.0);
            dto.put("speedKmh", avgSpeed);
            dto.put("samples", recentSamples.size());
            dto.put("weight", Math.round(weightTotal * 100.0) / 100.0);
            dto.put("level", level);
            return dto;
        }
    }

    private record CachedTile(byte[] bytes, long expiresAtMs) {
    }

    private record TomTomFlowReading(double currentSpeed, double freeFlowSpeed, long fetchedAtMs) {
    }

    @Value("${app.traffic.tomtom-api-key:}")
    private String tomtomApiKey;

    @Value("${app.traffic.tomtom-tile-ttl-ms:300000}")
    private long tomtomTileTtlMs;

    @Value("${app.traffic.tomtom-flow-ttl-ms:480000}")
    private long tomtomFlowTtlMs;

    @Value("${app.traffic.tomtom-incidents-ttl-ms:600000}")
    private long tomtomIncidentsTtlMs;

    @Value("${app.traffic.tomtom-tiles-enabled:false}")
    private boolean tomtomTilesEnabled;

    @Value("${app.traffic.tomtom-daily-budget:2350}")
    private int tomtomDailyBudget;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired(required = false)
    private CommunityPulseService communityPulseService;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofMillis(3500))
            .build();

    private final Map<String, TelemetryBucket> telemetryCells = new ConcurrentHashMap<>();
    private final Map<String, TomTomFlowReading> tomtomFlowCache = new ConcurrentHashMap<>();
    private volatile List<Map<String, Object>> tomtomIncidentsCache = List.of();
    private final AtomicBoolean tomtomRefreshInFlight = new AtomicBoolean(false);
    private volatile long lastTomTomFlowRefreshMs = 0L;
    private volatile long lastTomTomIncidentsRefreshMs = 0L;
    private volatile LocalDate quotaBudgetDay = LocalDate.now(MAZATLAN_ZONE);
    private final AtomicInteger dailyTomTomCalls = new AtomicInteger(0);

    private final Map<String, CachedTile> tileCache = Collections.synchronizedMap(
            new LinkedHashMap<>(MAX_CACHED_TILES + 16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, CachedTile> eldest) {
                    return size() > MAX_CACHED_TILES;
                }
            }
    );

    public boolean isTomTomEnabled() {
        return tomtomApiKey != null && !tomtomApiKey.trim().isEmpty();
    }

    public boolean isTomTomTilesEnabled() {
        return isTomTomEnabled() && tomtomTilesEnabled;
    }

    private synchronized boolean tryConsumeTomTomQuota() {
        LocalDate today = LocalDate.now(MAZATLAN_ZONE);
        if (!today.equals(quotaBudgetDay)) {
            quotaBudgetDay = today;
            dailyTomTomCalls.set(0);
        }
        return dailyTomTomCalls.getAndIncrement() < Math.max(50, tomtomDailyBudget);
    }

    public boolean isInsideMazatlan(double lat, double lng) {
        return Double.isFinite(lat) && Double.isFinite(lng)
                && lat >= MIN_LAT && lat <= MAX_LAT
                && lng >= MIN_LNG && lng <= MAX_LNG;
    }

    public boolean recordTelemetryPing(double lat, double lng, double speedKmh) {
        return recordTelemetryPing(lat, lng, speedKmh, null);
    }

    public boolean recordTelemetryPing(double lat, double lng, double speedKmh, Double accuracyMeters) {
        if (!isInsideMazatlan(lat, lng) || !Double.isFinite(speedKmh) || speedKmh < 2.0 || speedKmh > 70.0) {
            return false;
        }
        if (accuracyMeters != null && (!Double.isFinite(accuracyMeters) || accuracyMeters < 0.0 || accuracyMeters > MAX_ACCEPTED_GPS_ACCURACY_M)) {
            return false;
        }
        long now = System.currentTimeMillis();
        long latCell = Math.round(lat * 440.0);
        long lngCell = Math.round(lng * 400.0);
        String key = latCell + ":" + lngCell;
        telemetryCells.computeIfAbsent(key, k -> new TelemetryBucket()).add(lat, lng, speedKmh, now);

        if (telemetryCells.size() > MAX_TELEMETRY_CELLS) {
            telemetryCells.entrySet().removeIf(e -> now - e.getValue().updatedAtMs > TELEMETRY_TTL_MS);
        }
        return true;
    }

    public boolean isTileInMazatlan(int z, int x, int y) {
        if (z < 10 || z > 18) return false;
        int maxIdx = (1 << z) - 1;
        if (x < 0 || x > maxIdx || y < 0 || y > maxIdx) return false;

        double n = 1 << z;
        double westLng = x / n * 360.0 - 180.0;
        double eastLng = (x + 1) / n * 360.0 - 180.0;
        double northLat = tileYToLat(y, n);
        double southLat = tileYToLat(y + 1, n);

        boolean latOverlaps = southLat <= (MAX_LAT + 0.08) && northLat >= (MIN_LAT - 0.08);
        boolean lngOverlaps = westLng <= (MAX_LNG + 0.08) && eastLng >= (MIN_LNG - 0.08);
        return latOverlaps && lngOverlaps;
    }

    private double tileYToLat(int y, double n) {
        double rad = Math.PI - (2.0 * Math.PI * y) / n;
        return Math.toDegrees(Math.atan(Math.sinh(rad)));
    }

    public byte[] getTrafficFlowTile(int z, int x, int y) {
        if (!isTomTomTilesEnabled() || !isTileInMazatlan(z, x, y)) {
            return null;
        }
        String cacheKey = z + "/" + x + "/" + y;
        long now = System.currentTimeMillis();
        CachedTile cached = tileCache.get(cacheKey);
        if (cached != null && cached.expiresAtMs() > now) {
            return cached.bytes();
        }
        if (!tryConsumeTomTomQuota()) {
            return cached != null ? cached.bytes() : null;
        }
        try {
            String url = "https://api.tomtom.com/traffic/map/4/tile/flow/relative0/"
                    + z + "/" + x + "/" + y + ".png?tileSize=256&thickness=8&key=" + tomtomApiKey.trim();
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofMillis(4000))
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() == 200 && resp.body() != null && resp.body().length > 0) {
                tileCache.put(cacheKey, new CachedTile(resp.body(), now + Math.max(60_000L, tomtomTileTtlMs)));
                return resp.body();
            }
        } catch (Exception e) {
            log.warn("TomTom tile fetch fallback ({}/{}/{}): {} - {}", z, x, y, e.getClass().getSimpleName(), redactApiKey(e.getMessage()));
        }
        return cached != null ? cached.bytes() : null;
    }

    public Map<String, Object> getLiveTrafficSummary() {
        long nowMs = System.currentTimeMillis();
        ZonedDateTime mztNow = ZonedDateTime.now(MAZATLAN_ZONE);

        List<Map<String, Object>> communityCells = collectFreshCommunityCells(nowMs);
        List<Map<String, Object>> pulseDisruptions = communityPulseService != null
                ? communityPulseService.getActiveDisruptionsForTraffic()
                : List.of();
        List<Map<String, Object>> tomtomIncidents = (nowMs - lastTomTomIncidentsRefreshMs <= tomtomIncidentsTtlMs * 2L)
                ? this.tomtomIncidentsCache
                : List.of();
        List<Map<String, Object>> combinedIncidents = new ArrayList<>(pulseDisruptions.size() + tomtomIncidents.size());
        combinedIncidents.addAll(pulseDisruptions);
        combinedIncidents.addAll(tomtomIncidents);

        double[] timeProfile = computeMazatlanTimeFactors(mztNow);
        double urbanFactor = timeProfile[0];
        double touristFactor = timeProfile[1];
        String periodLabel = classifyPeriodLabel(mztNow);

        List<Map<String, Object>> corridorList = new ArrayList<>();
        double speedSum = 0.0;
        boolean usedTomTom = !tomtomIncidents.isEmpty();
        boolean usedCommunity = false;
        boolean usedPulse = false;

        List<CorridorDef> corridors = this.mazatlanCorridors;
        for (CorridorDef c : corridors) {
            double freeBusKmh = c.freeFlowBusKmh();
            double baseFactor = c.coastalTourist() ? touristFactor : urbanFactor;
            double effectiveBusKmh = freeBusKmh * baseFactor;
            String corrSource = "estimacion_horaria";

            TomTomFlowReading tt = tomtomFlowCache.get(c.id());
            if (tt != null && (nowMs - tt.fetchedAtMs()) <= (tomtomFlowTtlMs * 2L) && tt.freeFlowSpeed() > 5.0) {
                double ratio = Math.max(0.25, Math.min(1.05, tt.currentSpeed() / tt.freeFlowSpeed()));
                effectiveBusKmh = freeBusKmh * ratio;
                corrSource = "tomtom";
                usedTomTom = true;
            }

            // Mezclar telemetría comunitaria GPS real cercana a la polilínea del corredor (<= 450 m)
            double nearbyGpsSum = 0.0;
            double nearbyWeight = 0.0;
            for (Map<String, Object> cell : communityCells) {
                double clat = ((Number) cell.get("lat")).doubleValue();
                double clng = ((Number) cell.get("lng")).doubleValue();
                if (isPointNearCorridor(c, clat, clng, 450.0)) {
                    double cellWeight = cell.get("weight") instanceof Number w ? w.doubleValue() : ((Number) cell.get("samples")).doubleValue();
                    double gpsSpeed = ((Number) cell.get("speedKmh")).doubleValue();
                    nearbyGpsSum += gpsSpeed * cellWeight;
                    nearbyWeight += cellWeight;
                }
            }
            if (nearbyWeight > 0.0) {
                double gpsAvg = nearbyGpsSum / nearbyWeight;
                double gpsBlend = Math.min(0.75, 0.35 + nearbyWeight * 0.12);
                effectiveBusKmh = effectiveBusKmh * (1.0 - gpsBlend) + gpsAvg * gpsBlend;
                corrSource = "tomtom".equals(corrSource) ? "tomtom_y_gps" : "gps_comunitario";
                usedCommunity = true;
            }

            // Degradar velocidad si hay un incidente activo de Pulso Comunitario o TomTom cerca del corredor (<= 450 m)
            String incidentImpact = null;
            for (Map<String, Object> inc : combinedIncidents) {
                Object latObj = inc.get("latitude");
                Object lngObj = inc.get("longitude");
                if (!(latObj instanceof Number latN) || !(lngObj instanceof Number lngN)) continue;
                if (!isPointNearCorridor(c, latN.doubleValue(), lngN.doubleValue(), 450.0)) continue;

                String sev = String.valueOf(inc.getOrDefault("severity", "warning"));
                boolean isSevere = "danger".equals(sev);
                if (isSevere) {
                    effectiveBusKmh = Math.min(effectiveBusKmh, 10.5);
                    incidentImpact = "severo";
                } else {
                    effectiveBusKmh = Math.min(effectiveBusKmh, freeBusKmh * 0.65);
                    if (incidentImpact == null) incidentImpact = "moderado";
                }
                if ("pulso_comunidad".equals(inc.get("source"))) {
                    usedPulse = true;
                    if ("estimacion_horaria".equals(corrSource)) corrSource = "pulso_comunitario";
                } else if ("tomtom_incidents".equals(inc.get("source"))) {
                    usedTomTom = true;
                    if ("estimacion_horaria".equals(corrSource)) corrSource = "tomtom";
                }
            }

            effectiveBusKmh = Math.max(8.0, Math.min(32.0, Math.round(effectiveBusKmh * 10.0) / 10.0));
            double ratio = effectiveBusKmh / freeBusKmh;
            String level = ratio >= 0.75 ? "fluido" : (ratio >= 0.52 ? "moderado" : "lento");

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", c.id());
            item.put("name", c.name());
            item.put("midLat", c.midLat());
            item.put("midLng", c.midLng());
            item.put("speedKmh", effectiveBusKmh);
            item.put("freeFlowBusKmh", freeBusKmh);
            item.put("ratio", Math.round(ratio * 100.0) / 100.0);
            item.put("level", level);
            item.put("source", corrSource);
            if (incidentImpact != null) {
                item.put("incidentImpact", incidentImpact);
            }
            item.put("points", c.points());
            corridorList.add(item);

            speedSum += effectiveBusKmh;
        }

        double avgBusSpeedKmh = Math.round((speedSum / corridors.size()) * 10.0) / 10.0;
        String overallLevel = avgBusSpeedKmh >= 19.5 ? "fluido" : (avgBusSpeedKmh >= 14.5 ? "moderado" : "lento");

        String sourceMode = usedTomTom && usedCommunity ? "tomtom_y_gps"
                : usedTomTom ? "tomtom"
                : usedCommunity ? "gps_comunitario"
                : usedPulse ? "pulso_comunitario"
                : "estimacion_horaria";

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("source", sourceMode);
        out.put("tomtomTilesEnabled", isTomTomTilesEnabled());
        out.put("mazatlanTime", String.format("%02d:%02d", mztNow.getHour(), mztNow.getMinute()));
        out.put("periodLabel", periodLabel);
        out.put("overallLevel", overallLevel);
        out.put("avgBusSpeedKmh", avgBusSpeedKmh);
        out.put("corridors", corridorList);
        out.put("communityCells", communityCells);
        out.put("roadIncidents", combinedIncidents);
        return out;
    }

    private boolean isPointNearCorridor(CorridorDef c, double lat, double lng, double maxMeters) {
        if (approxMeters(c.midLat(), c.midLng(), lat, lng) <= maxMeters) {
            return true;
        }
        List<double[]> pts = c.points();
        if (pts == null || pts.isEmpty()) return false;
        int step = Math.max(1, pts.size() / 12);
        for (int i = 0; i < pts.size(); i += step) {
            double[] p = pts.get(i);
            if (approxMeters(p[0], p[1], lat, lng) <= maxMeters) {
                return true;
            }
        }
        double[] last = pts.get(pts.size() - 1);
        return approxMeters(last[0], last[1], lat, lng) <= maxMeters;
    }

    private List<Map<String, Object>> collectFreshCommunityCells(long nowMs) {
        List<Map<String, Object>> cells = new ArrayList<>();
        Iterator<Map.Entry<String, TelemetryBucket>> it = telemetryCells.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, TelemetryBucket> entry = it.next();
            Map<String, Object> dto = entry.getValue().toDtoIfFresh(nowMs);
            if (dto == null) {
                it.remove();
            } else {
                cells.add(dto);
            }
        }
        return cells;
    }

    @Scheduled(fixedDelayString = "${app.traffic.tomtom-refresh-poll-ms:60000}", initialDelay = 5000)
    public void scheduledRefreshTomTomCorridors() {
        refreshTomTomCorridorsIfNeeded(System.currentTimeMillis(), ZonedDateTime.now(MAZATLAN_ZONE));
    }

    private void refreshTomTomCorridorsIfNeeded(long nowMs, ZonedDateTime mztNow) {
        if (!isTomTomEnabled()) return;
        // Evitar consumo de cuota en madrugada cuando casi no hay camiones (00:00 - 05:15)
        int mins = mztNow.getHour() * 60 + mztNow.getMinute();
        if (mins < 315 && !tomtomFlowCache.isEmpty()) return;

        boolean needFlow = (nowMs - lastTomTomFlowRefreshMs) >= tomtomFlowTtlMs;
        boolean needIncidents = (nowMs - lastTomTomIncidentsRefreshMs) >= tomtomIncidentsTtlMs;
        if (!needFlow && !needIncidents) return;
        if (!tomtomRefreshInFlight.compareAndSet(false, true)) return;

        try {
            if (needFlow) {
                lastTomTomFlowRefreshMs = nowMs;
                List<CorridorDef> corridors = this.mazatlanCorridors;
                for (CorridorDef c : corridors) {
                    if (!tryConsumeTomTomQuota()) break;
                    try {
                        String url = "https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/12/json?point="
                                + c.midLat() + "," + c.midLng() + "&key=" + tomtomApiKey.trim();
                        HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                                .timeout(Duration.ofMillis(3500))
                                .GET()
                                .build();
                        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                        if (resp.statusCode() == 200) {
                            JsonNode seg = objectMapper.readTree(resp.body()).path("flowSegmentData");
                            double current = seg.path("currentSpeed").asDouble(-1);
                            double free = seg.path("freeFlowSpeed").asDouble(-1);
                            if (current > 0 && free > 0) {
                                tomtomFlowCache.put(c.id(), new TomTomFlowReading(current, free, nowMs));
                            }
                        }
                    } catch (Exception e) {
                        log.debug("TomTom flow segment omitido para {}: {} - {}", c.id(), e.getClass().getSimpleName(), redactApiKey(e.getMessage()));
                    }
                }
            }

            if (needIncidents && tryConsumeTomTomQuota()) {
                lastTomTomIncidentsRefreshMs = nowMs;
                refreshTomTomIncidents();
            }
        } finally {
            tomtomRefreshInFlight.set(false);
        }
    }

    private void refreshTomTomIncidents() {
        try {
            String fields = java.net.URLEncoder.encode(
                    "{incidents{geometry{type,coordinates},properties{iconCategory,magnitudeOfDelay,events{description},from,to}}}",
                    java.nio.charset.StandardCharsets.UTF_8
            );
            String url = "https://api.tomtom.com/traffic/services/5/incidentDetails?key=" + tomtomApiKey.trim()
                    + "&bbox=" + MIN_LNG + "," + MIN_LAT + "," + MAX_LNG + "," + MAX_LAT
                    + "&fields=" + fields
                    + "&language=es-ES&timeValidityFilter=present";
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofMillis(4000))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200 || resp.body() == null) {
                return;
            }
            JsonNode incidents = objectMapper.readTree(resp.body()).path("incidents");
            if (!incidents.isArray()) return;

            List<Map<String, Object>> parsed = new ArrayList<>();
            for (JsonNode inc : incidents) {
                if (parsed.size() >= 20) break;
                JsonNode props = inc.path("properties");
                int iconCat = props.path("iconCategory").asInt(0);
                int magnitude = props.path("magnitudeOfDelay").asInt(0);
                if (magnitude <= 0 && iconCat != 8) continue;

                double[] latLng = extractIncidentCenter(inc.path("geometry"));
                if (latLng == null || !isInsideMazatlan(latLng[0], latLng[1])) continue;

                String eventDesc = "";
                JsonNode events = props.path("events");
                if (events.isArray() && !events.isEmpty()) {
                    eventDesc = events.get(0).path("description").asText("").trim();
                }
                if (eventDesc.isEmpty()) {
                    eventDesc = defaultTomTomEventTitle(iconCat);
                }
                String from = props.path("from").asText("").trim();
                String to = props.path("to").asText("").trim();
                String zoneLabel = (!from.isEmpty() && !to.isEmpty()) ? (from + " – " + to) : (!from.isEmpty() ? from : "Mazatlán");
                if (zoneLabel.length() > 110) zoneLabel = zoneLabel.substring(0, 107) + "...";

                String lowerDesc = eventDesc.toLowerCase(Locale.ROOT);
                String mappedType = mapTomTomCategoryToType(iconCat, lowerDesc);
                boolean severe = magnitude >= 3 || iconCat == 8 || iconCat == 1
                        || lowerDesc.contains("parado") || lowerDesc.contains("cerrad");
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("type", mappedType);
                item.put("iconCategory", iconCat);
                item.put("magnitude", magnitude);
                item.put("severity", severe ? "danger" : "warning");
                item.put("title", eventDesc);
                item.put("zoneLabel", zoneLabel);
                item.put("latitude", Math.round(latLng[0] * 100000.0) / 100000.0);
                item.put("longitude", Math.round(latLng[1] * 100000.0) / 100000.0);
                item.put("source", "tomtom_incidents");
                parsed.add(item);
            }
            this.tomtomIncidentsCache = Collections.unmodifiableList(parsed);
        } catch (Exception e) {
            log.debug("TomTom incidents omitido: {} - {}", e.getClass().getSimpleName(), redactApiKey(e.getMessage()));
        }
    }

    private String mapTomTomCategoryToType(int iconCat, String lowerDesc) {
        if (iconCat == 8 || lowerDesc.contains("cerrad")) return "bloqueo";
        if (iconCat == 1 || lowerDesc.contains("accidente") || lowerDesc.contains("choque")) return "accidente";
        if (iconCat == 7 || lowerDesc.contains("carril")) return "carril_cerrado";
        if (iconCat == 9 || lowerDesc.contains("obra")) return "obras";
        if (iconCat == 4 || iconCat == 5 || iconCat == 10 || iconCat == 11 || lowerDesc.contains("inund") || lowerDesc.contains("lluvia")) return "clima";
        if (iconCat == 14 || lowerDesc.contains("averiad")) return "unidad_averiada";
        if (iconCat == 2 || iconCat == 3) return "peligro";
        return "trafico_pesado";
    }

    private String defaultTomTomEventTitle(int iconCat) {
        return switch (iconCat) {
            case 8 -> "Calle cerrada";
            case 1 -> "Accidente vial";
            case 7 -> "Carril cerrado";
            case 9 -> "Obras en vía";
            case 4, 5, 10, 11 -> "Condición climática / agua";
            case 14 -> "Vehículo averiado";
            case 2, 3 -> "Precaución en vía";
            default -> "Congestión vial";
        };
    }

    private double[] extractIncidentCenter(JsonNode geom) {
        if (geom == null || geom.isMissingNode()) return null;
        String type = geom.path("type").asText("");
        JsonNode coords = geom.path("coordinates");
        if ("Point".equalsIgnoreCase(type) && coords.isArray() && coords.size() >= 2) {
            return new double[]{coords.get(1).asDouble(), coords.get(0).asDouble()};
        }
        if ("LineString".equalsIgnoreCase(type) && coords.isArray() && !coords.isEmpty()) {
            JsonNode mid = coords.get(coords.size() / 2);
            if (mid.isArray() && mid.size() >= 2) {
                return new double[]{mid.get(1).asDouble(), mid.get(0).asDouble()};
            }
        }
        return null;
    }

    private static String redactApiKey(String msg) {
        return msg == null ? "" : msg.replaceAll("([?&]key=)[^&\\s]+", "$1***");
    }

    /**
     * Modelo de congestión típico por horario en Mazatlán [urbanFactor, coastalTouristFactor].
     */
    private double[] computeMazatlanTimeFactors(ZonedDateTime mztNow) {
        int mins = mztNow.getHour() * 60 + mztNow.getMinute();
        DayOfWeek dow = mztNow.getDayOfWeek();
        boolean isWeekend = (dow == DayOfWeek.FRIDAY || dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY);

        double urban = 0.92;
        double tourist = 0.90;

        if (!isWeekend && mins >= 420 && mins < 540) {
            urban = 0.64;
            tourist = 0.78;
        } else if (mins >= 780 && mins < 915) {
            urban = 0.68;
            tourist = 0.74;
        } else if (mins >= 1050 && mins < 1200) {
            urban = isWeekend ? 0.76 : 0.63;
            tourist = isWeekend ? 0.56 : 0.62;
        } else if (isWeekend && mins >= 1200 && mins < 1350) {
            urban = 0.84;
            tourist = 0.64;
        } else if (mins >= 540 && mins < 780) {
            urban = 0.85;
            tourist = 0.84;
        } else if (mins >= 915 && mins < 1050) {
            urban = 0.82;
            tourist = 0.78;
        } else {
            urban = 0.98;
            tourist = 0.96;
        }

        return new double[]{urban, tourist};
    }

    private String classifyPeriodLabel(ZonedDateTime mztNow) {
        int mins = mztNow.getHour() * 60 + mztNow.getMinute();
        DayOfWeek dow = mztNow.getDayOfWeek();
        boolean isWeekend = (dow == DayOfWeek.FRIDAY || dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY);

        if (!isWeekend && mins >= 420 && mins < 540) return "Hora pico matutina";
        if (mins >= 780 && mins < 915) return "Hora pico mediodía";
        if (mins >= 1050 && mins < 1200) return isWeekend ? "Tráfico turístico vespertino" : "Hora pico vespertina";
        if (isWeekend && mins >= 1200 && mins < 1350) return "Zona turística concurrida";
        if (mins < 330 || mins >= 1350) return "Flujo nocturno ligero";
        return "Flujo regular";
    }

    private double approxMeters(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 6371000.0 * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
