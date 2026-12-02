package com.rutabus.service;

import com.rutabus.entity.Route;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RouteSortingTest {

    private static Route route(long id, String name) {
        Route r = new Route();
        r.setId(id);
        r.setName(name);
        return r;
    }

    @Test
    void sortRoutesAlphabeticallyHandlesSpanishAccentsAndIds() {
        List<Route> routes = new ArrayList<>(List.of(
                route(5L, "Pradera Directo"),
                route(20L, "Alarcón Sabalo"),
                route(16L, "Centro Colonias"),
                route(10L, "San Joaquin Sabalo"),
                route(27L, "San Joaquín Juárez"),
                route(90039L, "Vía Zaragoza"),
                route(9L, "Villa Galaxia-Mañanitas"),
                route(8L, "Sabalo Centro ")
        ));

        PublicCatalogService.sortRoutesAlphabetically(routes);

        List<String> actual = routes.stream().map(r -> r.getName().trim()).toList();
        assertEquals(List.of(
                "Alarcón Sabalo",
                "Centro Colonias",
                "Pradera Directo",
                "Sabalo Centro",
                "San Joaquín Juárez",
                "San Joaquin Sabalo",
                "Vía Zaragoza",
                "Villa Galaxia-Mañanitas"
        ), actual);
    }
}
