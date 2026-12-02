package com.rutabus.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rutabus.entity.Route;
import com.rutabus.entity.RouteCoordinate;
import com.rutabus.entity.RouteStop;
import com.rutabus.entity.Stop;
import com.rutabus.repository.RouteCoordinateRepository;
import com.rutabus.repository.RouteRepository;
import com.rutabus.repository.RouteStopRepository;
import com.rutabus.repository.StopRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.text.Collator;
import java.util.*;
import java.util.zip.CRC32;
import java.util.zip.GZIPOutputStream;

@Service
public class PublicCatalogService {

    private static final Collator ROUTE_NAME_COLLATOR = createRouteNameCollator();

    private static Collator createRouteNameCollator() {
        Collator collator = Collator.getInstance(Locale.forLanguageTag("es-MX"));
        collator.setStrength(Collator.PRIMARY);
        collator.setDecomposition(Collator.CANONICAL_DECOMPOSITION);
        return collator;
    }

    /** Ordena rutas alfabéticamente en español (ignorando tildes y mayúsculas) con desempate por ID. */
    public static int compareRoutesByName(Route a, Route b) {
        String nameA = a != null && a.getName() != null ? a.getName().trim() : "";
        String nameB = b != null && b.getName() != null ? b.getName().trim() : "";
        int cmp;
        synchronized (ROUTE_NAME_COLLATOR) {
            cmp = ROUTE_NAME_COLLATOR.compare(nameA, nameB);
        }
        if (cmp != 0) return cmp;
        cmp = nameA.compareToIgnoreCase(nameB);
        if (cmp != 0) return cmp;
        long idA = a != null && a.getId() != null ? a.getId() : 0L;
        long idB = b != null && b.getId() != null ? b.getId() : 0L;
        return Long.compare(idA, idB);
    }

    public static void sortRoutesAlphabetically(List<Route> routes) {
        if (routes != null && routes.size() > 1) {
            routes.sort(PublicCatalogService::compareRoutesByName);
        }
    }

    public record BootstrapSnapshot(Map<String, Object> payload, byte[] rawJson, byte[] gzipJson, String etag) {
    }

    @Autowired
    private RouteRepository routeRepository;

    @Autowired
    private StopRepository stopRepository;

    @Autowired
    private RouteCoordinateRepository routeCoordinateRepository;

    @Autowired
    private RouteStopRepository routeStopRepository;

    @Autowired
    private ObjectMapper objectMapper;

    private volatile BootstrapSnapshot cachedSnapshot;

    public Map<String, Object> getBootstrapPayload() {
        return getBootstrapSnapshot().payload();
    }

    public BootstrapSnapshot getBootstrapSnapshot() {
        BootstrapSnapshot snapshot = this.cachedSnapshot;
        if (snapshot != null) {
            return snapshot;
        }
        synchronized (this) {
            if (this.cachedSnapshot != null) {
                return this.cachedSnapshot;
            }
            List<Route> activeRoutes = new ArrayList<>(routeRepository.findByActiveTrue());
            sortRoutesAlphabetically(activeRoutes);

            Set<Long> activeIds = new HashSet<>(activeRoutes.size());
            for (Route r : activeRoutes) {
                activeIds.add(r.getId());
            }

            List<Stop> allStops = stopRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));

            Map<Long, List<double[]>> coordsByRoute = new LinkedHashMap<>();
            for (RouteCoordinate rc : routeCoordinateRepository.findAllByOrderByRouteIdAscSequenceOrderAsc()) {
                Long rid = rc.getRoute().getId();
                if (activeIds.contains(rid)) {
                    coordsByRoute.computeIfAbsent(rid, k -> new ArrayList<>())
                            .add(new double[]{rc.getLatitude(), rc.getLongitude()});
                }
            }

            Map<Long, List<Long>> stopIdsByRoute = new LinkedHashMap<>();
            for (RouteStop rs : routeStopRepository.findAllByOrderByRouteIdAscStopOrderAsc()) {
                Long rid = rs.getRoute().getId();
                if (activeIds.contains(rid)) {
                    stopIdsByRoute.computeIfAbsent(rid, k -> new ArrayList<>())
                            .add(rs.getStop().getId());
                }
            }

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("routes", activeRoutes);
            payload.put("stops", allStops);
            payload.put("coordsByRoute", coordsByRoute);
            payload.put("stopIdsByRoute", stopIdsByRoute);

            Map<String, Object> immutable = Collections.unmodifiableMap(payload);
            byte[] rawJson = serializeJson(immutable);
            byte[] gzipJson = gzipBytes(rawJson);

            CRC32 crc = new CRC32();
            crc.update(rawJson);
            String etag = "\"bs-" + rawJson.length + "-" + Long.toHexString(crc.getValue()) + "\"";

            BootstrapSnapshot built = new BootstrapSnapshot(immutable, rawJson, gzipJson, etag);
            this.cachedSnapshot = built;
            return built;
        }
    }

    private byte[] serializeJson(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsBytes(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("No se pudo serializar el catálogo bootstrap.", e);
        }
    }

    private byte[] gzipBytes(byte[] raw) {
        ByteArrayOutputStream baos = new ByteArrayOutputStream(Math.max(1024, raw.length / 4));
        try (GZIPOutputStream gzip = new GZIPOutputStream(baos)) {
            gzip.write(raw);
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo comprimir GZIP el catálogo bootstrap.", e);
        }
        return baos.toByteArray();
    }

    public void invalidateCache() {
        this.cachedSnapshot = null;
    }
}
