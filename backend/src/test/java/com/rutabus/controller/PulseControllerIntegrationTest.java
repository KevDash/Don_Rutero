package com.rutabus.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.rutabus.entity.Route;
import com.rutabus.repository.RouteRepository;
import com.rutabus.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:rutabus_pulse_test;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never",
        "spring.mail.host="
})
class PulseControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private RouteRepository routeRepository;

    @Test
    void sightingIncidentAutoEscalateAndCommunityClearFlow() throws Exception {
        Route r1 = new Route();
        r1.setName("Sábalo Centro");
        r1.setColor("#007BFF");
        r1.setActive(true);
        r1 = routeRepository.save(r1);

        Route r2 = new Route();
        r2.setName("Pradera Directo");
        r2.setColor("#28A745");
        r2.setActive(true);
        r2 = routeRepository.save(r2);

        // Ruta inexistente o inactiva debe rechazarse con 400 (anti-inyección de rutas falsas)
        mockMvc.perform(post("/api/pulse/sightings")
                        .with(req -> { req.setRemoteAddr("10.0.0.9"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "routeId", 999999L,
                                "routeName", "RUTA FALSA",
                                "direction", "IDA"
                        ))))
                .andExpect(status().isBadRequest());

        // 1. Avistamiento de camión ("¡Vi pasar este camión!") con coordenadas de Mazatlán y nombre oficial del catálogo
        mockMvc.perform(post("/api/pulse/sightings")
                        .with(req -> { req.setRemoteAddr("10.0.0.10"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "routeId", r1.getId(),
                                "routeName", "Nombre Alterado",
                                "direction", "IDA",
                                "stopName", "Acuario",
                                "latitude", 23.2279,
                                "longitude", -106.4275
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.summary.count", is(1)))
                .andExpect(jsonPath("$.summary.routeName", is("Sábalo Centro")))
                .andExpect(jsonPath("$.summary.stopName", is("Acuario")))
                .andExpect(jsonPath("$.summary.latitude", closeTo(23.2279, 0.0001)))
                .andExpect(jsonPath("$.summary.longitude", closeTo(-106.4275, 0.0001)));

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sightingsByRoute['" + r1.getId() + "'].count", is(1)))
                .andExpect(jsonPath("$.sightingsByRoute['" + r1.getId() + "'].latitude", closeTo(23.2279, 0.0001)));

        // Coordenadas fuera de Mazatlán deben descartarse como null sin romper el reporte
        mockMvc.perform(post("/api/pulse/sightings")
                        .with(req -> { req.setRemoteAddr("10.0.0.11"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "routeId", r2.getId(),
                                "routeName", "Pradera Directo",
                                "direction", "VUELTA",
                                "stopName", "",
                                "latitude", 51.5,
                                "longitude", -0.12
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.summary.latitude").value(nullValue()))
                .andExpect(jsonPath("$.summary.longitude").value(nullValue()));

        // 2. Anti-spam: 3 reportes de bloqueo de la MISMA persona/IP no deben auto-escalar (se queda en 1/3)
        String incidentPayload = objectMapper.writeValueAsString(Map.of(
                "type", "bloqueo",
                "zoneKey", "malecon",
                "zoneLabel", "Av. Del Mar (Malecón)",
                "description", "Cierre frente al Acuario",
                "latitude", 23.2279,
                "longitude", -106.4275
        ));
        for (int i = 0; i < 3; i++) {
            mockMvc.perform(post("/api/pulse/incidents")
                            .with(req -> { req.setRemoteAddr("10.0.1.1"); return req; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(incidentPayload))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.distinctReporters", is(1)))
                    .andExpect(jsonPath("$.escalated", is(false)));
        }

        // 3. Reporte #2 y #3 de personas distintas -> al #3 auto-escala a Notificaciones de Don Rutero
        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.1.2"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(incidentPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(2)))
                .andExpect(jsonPath("$.escalated", is(false)));

        MvcResult escalatedRes = mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.1.3"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(incidentPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(3)))
                .andExpect(jsonPath("$.escalated", is(true)))
                .andExpect(jsonPath("$.escalatedNow", is(true)))
                .andExpect(jsonPath("$.noticeId", notNullValue()))
                .andReturn();

        long noticeId = objectMapper.readTree(escalatedRes.getResponse().getContentAsString())
                .get("noticeId").asLong();

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")]", hasSize(1)))
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")].pinBanner", contains(false)));

        // Un 4to reporte coincidente en la misma zona aumenta reportCount pero NO sobrescribe título/cuerpo ni activa pinBanner
        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.1.4"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "bloqueo",
                                "zoneKey", "malecon",
                                "zoneLabel", "Av. Del Mar (Malecón)",
                                "description", "Cierre frente al Acuario texto intruso",
                                "latitude", 23.2279,
                                "longitude", -106.4275
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(4)));

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")].reportCount", contains(4)))
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")].body", contains(not(containsString("intruso")))))
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")].pinBanner", contains(false)));

        // 4. Confirmación ciudadana de "Ya está todo bien": 1ra confirmación mantiene aviso; 2da lo quita
        mockMvc.perform(post("/api/pulse/notices/" + noticeId + "/clear")
                        .with(req -> { req.setRemoteAddr("10.0.2.1"); return req; }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cleared", is(false)));

        mockMvc.perform(post("/api/pulse/notices/" + noticeId + "/clear")
                        .with(req -> { req.setRemoteAddr("10.0.2.2"); return req; }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cleared", is(true)));

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + noticeId + ")]", hasSize(0)));
    }

    @Test
    void adminCanPublishAndDismissFalsePositiveNotices() throws Exception {
        String adminToken = jwtTokenProvider.generateToken("admin", "ROLE_ADMIN");

        // Bloquear acceso anónimo al endpoint admin
        mockMvc.perform(get("/api/admin/notices"))
                .andExpect(status().isForbidden());

        // Admin publica aviso manual con banner
        MvcResult created = mockMvc.perform(post("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Carnaval Mazatlán",
                                "body", "Malecón cerrado por desfile, baja por Av. Ejército Mexicano.",
                                "severity", "warning",
                                "zoneLabel", "Malecón",
                                "pinBanner", true,
                                "durationHours", 12
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title", is("Carnaval Mazatlán")))
                .andExpect(jsonPath("$.origin", is("admin")))
                .andReturn();

        long adminNoticeId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + adminNoticeId + ")]", hasSize(1)));

        // Un ciudadano NO puede quitar un aviso oficial creado por admin
        mockMvc.perform(post("/api/pulse/notices/" + adminNoticeId + "/clear")
                        .with(req -> { req.setRemoteAddr("10.0.8.8"); return req; }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cleared", is(false)));

        // Simular otro bloqueo falso escalado por 3 reportes y verificar que admin lo quita al instante
        for (int i = 1; i <= 3; i++) {
            final String ip = "10.0.9." + i;
            mockMvc.perform(post("/api/pulse/incidents")
                            .with(req -> { req.setRemoteAddr(ip); return req; })
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "type", "bloqueo",
                                    "zoneKey", "buelna_test",
                                    "zoneLabel", "Av. Rafael Buelna",
                                    "description", "Reporte falso"
                            ))))
                    .andExpect(status().isCreated());
        }

        MvcResult liveBefore = mockMvc.perform(get("/api/pulse/live")).andExpect(status().isOk()).andReturn();
        JsonNode active = objectMapper.readTree(liveBefore.getResponse().getContentAsString()).get("activeNotices");
        long falseNoticeId = -1;
        for (JsonNode n : active) {
            if ("buelna_test".equals(n.path("zoneKey").asText())) {
                falseNoticeId = n.path("id").asLong();
            }
        }
        org.junit.jupiter.api.Assertions.assertTrue(falseNoticeId > 0);

        mockMvc.perform(patch("/api/admin/notices/" + falseNoticeId + "/dismiss")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeNotices[?(@.id == " + falseNoticeId + ")]", hasSize(0)));
    }

    @Test
    void similarityMatchingCustomTypeAndZonesPreventFalseEscalation() throws Exception {
        // 1. Reportes "otro" completamente distintos en la misma zona NO deben mezclarse ni escalar a 3/3
        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.10.1"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "otro",
                                "customType", "Fuga de agua",
                                "zoneKey", "centro",
                                "zoneLabel", "Centro",
                                "description", "Fuga grande en Aquiles Serdán"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)))
                .andExpect(jsonPath("$.escalated", is(false)));

        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.10.2"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "otro",
                                "customType", "Cable caído",
                                "zoneKey", "centro",
                                "zoneLabel", "Centro",
                                "description", "Poste con cable tirado cerca del mercado"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)))
                .andExpect(jsonPath("$.escalated", is(false)));

        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.10.3"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "otro",
                                "customType", "Árbol caído",
                                "zoneKey", "centro",
                                "zoneLabel", "Centro",
                                "description", "Rama caída en Olas Altas"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)))
                .andExpect(jsonPath("$.escalated", is(false)));

        // 2. Reportes similares con colonia personalizada escrita distinto ("Col. Flores Magón" vs "flores magon") sí coinciden y escalan
        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.11.1"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "otro",
                                "customType", "Semáforo apagado",
                                "zoneKey", "Col. Flores Magón",
                                "zoneLabel", "Col. Flores Magón",
                                "description", "No sirve el semáforo en la entrada"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)));

        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.11.2"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "otro",
                                "customType", "Falla en semáforo",
                                "zoneKey", "flores magon",
                                "zoneLabel", "Flores Magón",
                                "description", "Semáforo descompuesto en el crucero"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(2)))
                .andExpect(jsonPath("$.escalated", is(false)));

        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.11.3"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "trafico_pesado",
                                "zoneKey", "Colonia Flores Magón",
                                "zoneLabel", "Colonia Flores Magón",
                                "description", "Mucho tráfico por el semáforo"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(3)))
                .andExpect(jsonPath("$.escalated", is(true)))
                .andExpect(jsonPath("$.noticeId", notNullValue()));

        // 3. En la misma avenida grande ("reforma_test"), dos puntos distintos no se mezclan y el endpoint /confirm suma solo al elegido
        MvcResult plazaRes = mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.12.1"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "bloqueo",
                                "zoneKey", "reforma_test",
                                "zoneLabel", "Av. Reforma",
                                "description", "Carrera frente a Gran Plaza",
                                "latitude", 23.2401,
                                "longitude", -106.4367
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)))
                .andReturn();

        String plazaKey = objectMapper.readTree(plazaRes.getResponse().getContentAsString())
                .get("incidentKey").asText();

        mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.12.2"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "bloqueo",
                                "zoneKey", "reforma_test",
                                "zoneLabel", "Av. Reforma",
                                "description", "Obras en Plaza de Toros",
                                "latitude", 23.2401,
                                "longitude", -106.4367
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.distinctReporters", is(1)));

        mockMvc.perform(post("/api/pulse/incidents/" + plazaKey + "/confirm")
                        .with(req -> { req.setRemoteAddr("10.0.12.3"); return req; }))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.distinctReporters", is(2)))
                .andExpect(jsonPath("$.escalated", is(false)));
    }

    @Test
    void adminNoticeActionLinksValidateAndAutoDetectPlatformLabel() throws Exception {
        String adminToken = jwtTokenProvider.generateToken("admin", "ROLE_ADMIN");

        // Link de Facebook auto-detecta etiqueta "Ver en Facebook"
        mockMvc.perform(post("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Nuevo recorrido publicado",
                                "body", "Revisa el aviso completo en nuestra página oficial.",
                                "severity", "info",
                                "zoneLabel", "Mazatlán",
                                "actionUrl", "https://www.facebook.com/donrutero/posts/123",
                                "pinBanner", true,
                                "durationHours", 24
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.actionUrl", is("https://www.facebook.com/donrutero/posts/123")))
                .andExpect(jsonPath("$.actionLabel", is("Ver en Facebook")));

        // Dominio WhatsApp sin https:// se normaliza a https://wa.me/... con etiqueta automática
        mockMvc.perform(post("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Canal directo",
                                "body", "Únete al canal para alertas rápidas.",
                                "severity", "info",
                                "zoneLabel", "Mazatlán",
                                "actionUrl", "wa.me/526690000000",
                                "pinBanner", false,
                                "durationHours", 12
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.actionUrl", is("https://wa.me/526690000000")))
                .andExpect(jsonPath("$.actionLabel", is("Abrir en WhatsApp")));

        // Esquema peligroso javascript: y engaños de host/ruta (@, /\) son rechazados con 400
        for (String badUrl : java.util.List.of(
                "javascript:alert(1)",
                "https://facebook.com@evil.com/login",
                "/\\evil.com",
                "//evil.com/phish"
        )) {
            mockMvc.perform(post("/api/admin/notices")
                            .header("Authorization", "Bearer " + adminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "title", "Enlace inválido",
                                    "body", "Prueba seguridad",
                                    "severity", "info",
                                    "zoneLabel", "Mazatlán",
                                    "actionUrl", badUrl,
                                    "pinBanner", false
                            ))))
                    .andExpect(status().isBadRequest());
        }

        // Un dominio externo con "/facebook.com" en la ruta NO se etiqueta como Facebook
        mockMvc.perform(post("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Aviso web externo",
                                "body", "Nota externa.",
                                "severity", "info",
                                "zoneLabel", "Mazatlán",
                                "actionUrl", "https://ejemplo-externo.com/facebook.com",
                                "pinBanner", false
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.actionLabel", is("Abrir enlace")));

        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeNotices[?(@.actionLabel == 'Ver en Facebook')]", hasSize(1)));
    }

    @Test
    void clearingOrDismissingNoticePreservesOtherIncidentsInSameZone() throws Exception {
        String adminToken = jwtTokenProvider.generateToken("admin", "ROLE_ADMIN");

        // Crear un incidente pendiente en la zona "zona_mixta_test"
        MvcResult incRes = mockMvc.perform(post("/api/pulse/incidents")
                        .with(req -> { req.setRemoteAddr("10.0.20.1"); return req; })
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "type", "inundacion",
                                "zoneKey", "zona_mixta_test",
                                "zoneLabel", "Zona Mixta Test",
                                "description", "Charco profundo en crucero"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String incidentKey = objectMapper.readTree(incRes.getResponse().getContentAsString())
                .get("incidentKey").asText();

        // Publicar y luego retirar un aviso oficial en la misma zona
        MvcResult noticeRes = mockMvc.perform(post("/api/admin/notices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Aviso temporal zona mixta",
                                "body", "Desvío breve por mantenimiento.",
                                "severity", "info",
                                "zoneLabel", "Zona Mixta Test",
                                "pinBanner", false
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long noticeId = objectMapper.readTree(noticeRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/admin/notices/" + noticeId + "/dismiss")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // El incidente comunitario distinto en la misma zona NO debe borrarse
        mockMvc.perform(get("/api/pulse/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incidents[?(@.incidentKey == '" + incidentKey + "')]", hasSize(1)));
    }
}
