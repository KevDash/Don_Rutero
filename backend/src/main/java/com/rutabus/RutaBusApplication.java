package com.rutabus;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RutaBusApplication {
    public static void main(String[] args) {
        SpringApplication.run(RutaBusApplication.class, args);
    }
}
